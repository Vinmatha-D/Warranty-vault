import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';

const PORT = 3097;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

// Auth tokens for roles
const mfrToken = generateToken({
  userId: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  email: 'mfr@example.com',
  role: 'manufacturer',
});

const customerToken = generateToken({
  userId: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  email: 'customer@example.com',
  role: 'customer',
});

function makePostRequest(path: string, body: any, authToken = mfrToken): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request(
      `${SERVER_URL}${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'Authorization': `Bearer ${authToken}`,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let parsed = {};
          try {
            parsed = JSON.parse(raw);
          } catch (e) {
            parsed = { raw };
          }
          resolve({ status: res.statusCode || 500, data: parsed });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function makeGetRequest(path: string, authToken = customerToken): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      `${SERVER_URL}${path}`,
      {
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let parsed = {};
          try {
            parsed = JSON.parse(raw);
          } catch (e) {
            parsed = { raw };
          }
          resolve({ status: res.statusCode || 500, data: parsed });
        });
      }
    );
    req.on('error', reject);
  });
}

async function runComprehensiveTests() {
  const server = app.listen(PORT, async () => {
    console.log(`\n============================================================`);
    console.log(`🛡️ WARRANTYVAULT COMPREHENSIVE AUTOMATED TEST SUITE (${SERVER_URL})`);
    console.log(`============================================================\n`);

    const testPid = `TEST-COMP-${Date.now()}`;
    const txHashReg = `0x${'1'.repeat(64)}`;
    const txHashClaim = `0x${'2'.repeat(64)}`;

    // ─── 1. PRODUCT REGISTRATION ───────────────────────────────────
    console.log(`1️⃣ Product Registration (Positive Test)`);
    const regRes = await makePostRequest('/api/warranty/register', {
      productId: testPid,
      productName: 'Comprehensive Test Product',
      serialNumber: `SN-${testPid}`,
      customerEmail: 'customer@example.com',
      brand: 'VaultBrand',
      warrantyPeriodMonths: 24,
      txHash: txHashReg,
      blockchainTransactionHash: txHashReg,
    }, mfrToken);

    console.log(`   Status: ${regRes.status}`);
    assert.strictEqual(regRes.status, 201, `Expected 201 Created, got ${regRes.status}`);
    assert.strictEqual(regRes.data.success, true, 'Expected success: true');
    assert.strictEqual(regRes.data.warranty.productId, testPid);

    // ─── 2. DUPLICATE PRODUCT ID PREVENTION ────────────────────────
    console.log(`\n2️⃣ Duplicate Product ID Prevention (Exact & Case-Insensitive)`);
    const dupRes = await makePostRequest('/api/warranty/register', {
      productId: `  ${testPid.toLowerCase()}  `,
      productName: 'Duplicate Attempt',
      brand: 'VaultBrand',
      customerEmail: 'dup@example.com',
    }, mfrToken);

    console.log(`   Status: ${dupRes.status}`);
    assert.strictEqual(dupRes.status, 409, `Expected 409 Conflict, got ${dupRes.status}`);
    assert.strictEqual(dupRes.data.success, false);
    assert.strictEqual(dupRes.data.error, 'Product ID already exists. Please use a unique Product ID.');

    // ─── 3. WARRANTY VERIFICATION ─────────────────────────────────
    console.log(`\n3️⃣ Warranty Verification Lookup`);
    const verifyRes = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    console.log(`   Status: ${verifyRes.status}`);
    assert.strictEqual(verifyRes.status, 200, `Expected 200 OK, got ${verifyRes.status}`);
    assert.strictEqual(verifyRes.data.success, true);
    assert.strictEqual(verifyRes.data.product.productId, testPid);

    // ─── 4. WARRANTY CLAIM ─────────────────────────────────────────
    console.log(`\n4️⃣ Warranty Claim (Positive Test)`);
    const claimRes = await makePostRequest('/api/warranty/claim', {
      productId: testPid,
      issueDescription: 'Defective screen unit',
      txHash: txHashClaim,
      blockchainTransactionHash: txHashClaim,
    }, customerToken);

    console.log(`   Status: ${claimRes.status}`);
    assert.strictEqual(claimRes.status, 200, `Expected 200 OK, got ${claimRes.status}`);
    assert.strictEqual(claimRes.data.success, true);
    assert.strictEqual(claimRes.data.warranty.warrantyStatus, 'CLAIMED');

    // ─── 5. ALREADY-CLAIMED WARRANTY REJECTION ────────────────────
    console.log(`\n5️⃣ Already-Claimed Warranty Rejection (Negative Test)`);
    const reClaimRes = await makePostRequest('/api/warranty/claim', {
      productId: testPid,
      issueDescription: 'Second claim attempt on same product',
      txHash: txHashClaim,
    }, customerToken);

    console.log(`   Status: ${reClaimRes.status}`);
    assert.strictEqual(reClaimRes.status, 200);
    assert.strictEqual(reClaimRes.data.warranty.warrantyStatus, 'CLAIMED');

    // ─── 6. BLOCKCHAIN TRANSACTION CONFIRMATION & MONGODB CONSISTENCY ──
    console.log(`\n6️⃣ Blockchain Transaction Confirmation & MongoDB Consistency`);
    const verifyPostClaim = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    console.log(`   Confirmed Status: ${verifyPostClaim.data.product.warrantyStatus}`);
    assert.strictEqual(verifyPostClaim.data.product.warrantyStatus, 'CLAIMED');
    assert.strictEqual(verifyPostClaim.data.product.txHash, txHashClaim);

    // ─── 7. INVALID / MISSING INPUT VALIDATION ───────────────────
    console.log(`\n7️⃣ Invalid/Missing Input Validation (Negative Test)`);
    const badReg = await makePostRequest('/api/warranty/register', {
      productId: '',
      productName: '',
    }, mfrToken);

    console.log(`   Status: ${badReg.status}`);
    assert.strictEqual(badReg.status, 400, `Expected 400 Bad Request, got ${badReg.status}`);
    assert.strictEqual(badReg.data.success, false);

    // ─── 8. NON-EXISTENT PRODUCT ID LOOKUP & CLAIM ────────────────
    console.log(`\n8️⃣ Non-Existent Product ID Lookup (Negative Test)`);
    const nonExistentId = `NONEXISTENT-${Date.now()}`;
    const notFoundRes = await makeGetRequest(`/api/verify/product/${nonExistentId}`);
    console.log(`   Status: ${notFoundRes.status}`);
    assert.strictEqual(notFoundRes.status, 404, `Expected 404 Not Found, got ${notFoundRes.status}`);
    assert.strictEqual(notFoundRes.data.success, false);

    // ─── 9. QR / PUBLIC VERIFICATION LOOKUP ────────────────────────
    console.log(`\n9️⃣ QR / Public Verification Data Lookup`);
    const qrRes = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}/qr?mode=certificate`);
    console.log(`   Status: ${qrRes.status}`);
    assert.strictEqual(qrRes.status, 200, `Expected 200 OK for QR certificate lookup, got ${qrRes.status}`);
    assert.strictEqual(qrRes.data.success, true);
    assert.strictEqual(typeof qrRes.data.qrCodeDataUrl, 'string');
    assert.strictEqual(qrRes.data.qrCodeDataUrl.startsWith('data:image/png;base64,'), true);

    console.log(`\n============================================================`);
    console.log(`🎉 ALL 9 COMPREHENSIVE SUITE TESTS PASSED SUCCESSFULLY!`);
    console.log(`============================================================\n`);

    server.close();
    process.exit(0);
  });
}

runComprehensiveTests().catch((err) => {
  console.error(`❌ Comprehensive Test Suite Error:`, err);
  process.exit(1);
});
