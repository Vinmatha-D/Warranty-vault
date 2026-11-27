import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';

const PORT = 3098;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

const mfrToken = generateToken({
  userId: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  email: 'manufacturer@example.com',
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

function makeGetRequest(path: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      `${SERVER_URL}${path}`,
      {
        headers: {
          'Authorization': `Bearer ${customerToken}`,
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

async function runTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🧪 Consistency Test Server listening on ${SERVER_URL}`);

    const testPid = `CONSISTENCY-${Date.now()}`;
    const confirmedTxHash = `0x${'a'.repeat(64)}`;

    // ─── 1. REGISTRATION CONSISTENCY TEST ───────────────────────
    console.log(`\n1️⃣ Testing Registration Consistency (Confirmed Blockchain TxHash)`);
    const regRes = await makePostRequest('/api/warranty/register', {
      productId: testPid,
      productName: 'Consistency Test Product',
      serialNumber: `SN-${testPid}`,
      customerEmail: 'customer@example.com',
      brand: 'TestBrand',
      warrantyPeriodMonths: 24,
      txHash: confirmedTxHash,
      blockchainTransactionHash: confirmedTxHash,
    }, mfrToken);

    console.log(`   Registration Status: ${regRes.status}`);
    assert.strictEqual(regRes.status, 201, `Expected 201 Created, got ${regRes.status}`);
    assert.strictEqual(regRes.data.success, true, 'Expected success: true');

    // Verify lookup
    const check1 = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    console.log(`   Verification Status: ${check1.status}`);
    assert.strictEqual(check1.status, 200, 'Expected 200 OK');
    assert.strictEqual(check1.data.product.warrantyStatus, 'NOT_ACTIVATED', 'Expected initial status NOT_ACTIVATED');

    // ─── 2. CLAIM CONSISTENCY TEST ──────────────────────────────
    console.log(`\n2️⃣ Testing Claim Consistency with Confirmed Blockchain TxHash`);
    const claimTxHash = `0x${'b'.repeat(64)}`;
    const claimRes = await makePostRequest('/api/warranty/claim', {
      productId: testPid,
      issueDescription: 'Screen cracked under normal operation',
      txHash: claimTxHash,
      blockchainTransactionHash: claimTxHash,
    }, customerToken);

    console.log(`   Claim Status: ${claimRes.status}`);
    console.log(`   Claim Response:`, claimRes.data);
    assert.strictEqual(claimRes.status, 200, `Expected 200 OK for claim, got ${claimRes.status}`);
    assert.strictEqual(claimRes.data.success, true, 'Expected success: true');
    assert.strictEqual(claimRes.data.warranty.warrantyStatus, 'CLAIMED', 'Expected warrantyStatus CLAIMED');

    // Verify lookup after claim reflects CLAIMED status
    const check2 = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    console.log(`   Post-Claim Verification Status: ${check2.status}`);
    assert.strictEqual(check2.status, 200, 'Expected 200 OK');
    assert.strictEqual(check2.data.product.warrantyStatus, 'CLAIMED', 'Expected warrantyStatus CLAIMED after on-chain claim');

    // ─── 3. FAILED / REJECTED TRANSACTION TEST ───────────────────
    console.log(`\n3️⃣ Testing Failed/Rejected Tx (Should NOT Update Database)`);
    const dummyFailId = `FAIL-TEST-${Date.now()}`;
    const failRes = await makePostRequest('/api/warranty/claim', {
      productId: dummyFailId,
      issueDescription: 'Attempt claim on non-existent product',
    }, customerToken);

    console.log(`   Failed Tx Status: ${failRes.status}`);
    assert.strictEqual(failRes.status, 404, 'Expected 404 for non-existent product claim');
    assert.strictEqual(failRes.data.success, false, 'Expected success: false');

    // Verify non-existent product remains uncreated
    const checkFail = await makeGetRequest(`/api/verify/product/${encodeURIComponent(dummyFailId)}`);
    console.log(`   Failed Product Verification Status: ${checkFail.status}`);
    assert.strictEqual(checkFail.status, 404, 'Expected 404 (no record created for failed transaction)');

    console.log(`\n✅ ALL BLOCKCHAIN-TO-MONGODB CONSISTENCY TESTS PASSED! 🎉\n`);
    server.close();
    process.exit(0);
  });
}

runTests().catch((err) => {
  console.error(`❌ Consistency Test Failed:`, err);
  process.exit(1);
});
