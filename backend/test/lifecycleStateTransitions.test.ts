import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { WarrantyModel } from '../src/models/Warranty';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import { verifyRecordIntegrity } from '../src/utils/integrity';

const PORT = 3100;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

const mfrToken = generateToken({
  userId: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  email: 'manufacturer@example.com',
  role: 'manufacturer',
});

const retailerToken = generateToken({
  userId: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  email: 'retailer@example.com',
  role: 'retailer',
});

const customerToken = generateToken({
  userId: '0x3C44CdD47a368046888548101234567890abcdef',
  email: 'customer@example.com',
  role: 'customer',
});

function makePostRequest(path: string, body: any, authToken?: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(payload)),
    };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    const req = http.request(
      `${SERVER_URL}${path}`,
      { method: 'POST', headers },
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
    const req = http.get(`${SERVER_URL}${path}`, (res) => {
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
    });
    req.on('error', reject);
  });
}

async function runLifecycleStateTests() {
  console.log('🧪 Starting Warranty Vault Lifecycle & State Management Test Suite...\n');

  const server = app.listen(PORT, async () => {
    console.log(`✓ Test server running on ${SERVER_URL}\n`);

    const activePid = `LC-ACTIVE-${Date.now()}`;
    const unactivatedPid = `LC-UNACTIVATED-${Date.now()}`;
    const nonExistentPid = `LC-NONEXISTENT-${Date.now()}`;

    // -------------------------------------------------------------
    // 1️⃣ VALID TRANSITION: Registration -> Activation (NOT_ACTIVATED -> ACTIVE)
    // -------------------------------------------------------------
    console.log('--- 1️⃣ TEST: Registration -> Activation (NOT_ACTIVATED -> ACTIVE) ---');
    const regRes = await makePostRequest('/api/warranty/register', {
      productId: unactivatedPid,
      productName: 'Lifecycle Test OLED TV',
      brand: 'VaultDisplay',
      serialNumber: `SN-${unactivatedPid}`,
      warrantyPeriodMonths: 24,
    }, mfrToken);

    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.data.warranty.warrantyStatus, 'NOT_ACTIVATED');
    console.log('   ✓ Registered unactivated product. Status:', regRes.data.warranty.warrantyStatus);

    const initialHash = regRes.data.warranty.integrityHash;
    assert.ok(initialHash, 'Product registration must return an integrityHash');

    // Activate warranty
    const actRes = await makePostRequest('/api/warranty/activate', {
      productId: unactivatedPid,
      serialNumber: `SN-${unactivatedPid}`,
      invoiceNumber: 'INV-100200',
      purchaseDate: new Date().toISOString(),
      customerName: 'Alice Smith',
      customerEmail: 'alice@example.com',
      retailerName: 'BestElectronics'
    }, retailerToken);

    assert.strictEqual(actRes.status, 200);
    assert.strictEqual(actRes.data.warranty.warrantyStatus, 'ACTIVE');
    console.log('   ✓ Activated warranty successfully. Status:', actRes.data.warranty.warrantyStatus);

    // Verify SHA-256 integrity hash remains VALID after activation
    const postActIntegrity = verifyRecordIntegrity(initialHash, {
      productId: unactivatedPid,
      productName: 'Lifecycle Test OLED TV',
      brand: 'VaultDisplay',
      serialNumber: `SN-${unactivatedPid}`,
      warrantyPeriodMonths: 24
    });
    assert.strictEqual(postActIntegrity.status, 'VALID', 'Activation must preserve SHA-256 integrity hash');
    console.log('   ✓ SHA-256 Integrity status post-activation:', postActIntegrity.status);

    // Re-activating already ACTIVE warranty must fail with 409
    const actAgainRes = await makePostRequest('/api/warranty/activate', {
      productId: unactivatedPid,
      serialNumber: `SN-${unactivatedPid}`,
      invoiceNumber: 'INV-100200',
      purchaseDate: new Date().toISOString(),
      customerName: 'Alice Smith',
      customerEmail: 'alice@example.com',
      retailerName: 'BestElectronics'
    }, retailerToken);
    assert.strictEqual(actAgainRes.status, 409, 'Re-activating active warranty must return 409 Conflict');
    console.log('   ✓ Re-activation correctly rejected with 409 Conflict');


    // -------------------------------------------------------------
    // 2️⃣ VALID TRANSITION: ACTIVE -> TRANSFERRED
    // -------------------------------------------------------------
    console.log('\n--- 2️⃣ TEST: ACTIVE -> TRANSFERRED ---');
    const transferRes = await makePostRequest('/api/warranty/transfer', {
      productId: unactivatedPid,
      newCustomerEmail: 'bob.buyer@example.com'
    }, customerToken);


    assert.strictEqual(transferRes.status, 200);
    assert.strictEqual(transferRes.data.warrantyStatus, 'TRANSFERRED');
    console.log('   ✓ Warranty transferred. Status:', transferRes.data.warrantyStatus);

    // Verify public verification displays TRANSFERRED state
    const pubTransVerify = await makeGetRequest(`/api/verify/product/${encodeURIComponent(unactivatedPid)}`);
    assert.strictEqual(pubTransVerify.status, 200);
    assert.strictEqual(pubTransVerify.data.product.warrantyStatus, 'TRANSFERRED');
    assert.strictEqual(pubTransVerify.data.integrity.status, 'VALID', 'Transfer must preserve SHA-256 integrity hash');
    console.log('   ✓ Public verification status:', pubTransVerify.data.product.warrantyStatus);


    // -------------------------------------------------------------
    // 3️⃣ VALID TRANSITION: TRANSFERRED / ACTIVE -> CLAIMED
    // -------------------------------------------------------------
    console.log('\n--- 3️⃣ TEST: TRANSFERRED / ACTIVE -> CLAIMED ---');
    const claimRes = await makePostRequest('/api/warranty/claim', {
      productId: unactivatedPid,
      issueDescription: 'Display panel replacement',
      txHash: '0x3333444455556666777788889999000011112222333344445555666677778888'
    }, customerToken);

    assert.strictEqual(claimRes.status, 200);
    assert.strictEqual(claimRes.data.warranty.warrantyStatus, 'CLAIMED');
    console.log('   ✓ Claim filed successfully. Status:', claimRes.data.warranty.warrantyStatus);

    // Verify public verification displays CLAIMED state
    const pubClaimVerify = await makeGetRequest(`/api/verify/product/${encodeURIComponent(unactivatedPid)}`);
    assert.strictEqual(pubClaimVerify.status, 200);
    assert.strictEqual(pubClaimVerify.data.product.warrantyStatus, 'CLAIMED');
    assert.strictEqual(pubClaimVerify.data.integrity.status, 'VALID', 'Claim filing must preserve SHA-256 integrity hash');
    console.log('   ✓ Public verification status:', pubClaimVerify.data.product.warrantyStatus);

    // -------------------------------------------------------------
    // 4️⃣ INVALID TRANSITION: Re-claiming an already CLAIMED warranty -> REJECTED (409 Conflict)
    // -------------------------------------------------------------
    console.log('\n--- 4️⃣ TEST: Invalid Transition: CLAIMED -> CLAIMED (Prevent Double Claiming) ---');
    const doubleClaimRes = await makePostRequest('/api/warranty/claim', {
      productId: unactivatedPid,
      issueDescription: 'Second duplicate claim attempt'
    }, customerToken);

    assert.strictEqual(doubleClaimRes.status, 409, 'Claiming an already claimed warranty must return 409 Conflict');
    assert.strictEqual(doubleClaimRes.data.success, false);
    assert.strictEqual(doubleClaimRes.data.error, 'Warranty is already claimed.');
    console.log('   ✓ Double claim rejected with 409 Conflict:', doubleClaimRes.data.error);

    // -------------------------------------------------------------
    // 5️⃣ INVALID TRANSITION: Transfer / Claim on Non-Existent Product ID -> REJECTED (404 Not Found)
    // -------------------------------------------------------------
    console.log('\n--- 5️⃣ TEST: Invalid Operations on Non-Existent Product ID ---');
    const claimNonExistent = await makePostRequest('/api/warranty/claim', {
      productId: nonExistentPid,
      issueDescription: 'Ghost product claim'
    }, customerToken);
    assert.strictEqual(claimNonExistent.status, 404, 'Claim on non-existent product must return 404 Not Found');
    assert.strictEqual(claimNonExistent.data.success, false);
    console.log('   ✓ Claim on non-existent product rejected with 404 Not Found');

    const transferNonExistent = await makePostRequest('/api/warranty/transfer', {
      productId: nonExistentPid,
      newCustomerEmail: 'ghost@example.com'
    }, customerToken);
    assert.strictEqual(transferNonExistent.status, 404, 'Transfer on non-existent product must return 404 Not Found');
    assert.strictEqual(transferNonExistent.data.success, false);
    console.log('   ✓ Transfer on non-existent product rejected with 404 Not Found');

    // -------------------------------------------------------------
    // 6️⃣ INVALID TRANSITION: Transfer / Claim on UNACTIVATED product -> REJECTED (400 Bad Request)
    // -------------------------------------------------------------
    console.log('\n--- 6️⃣ TEST: Invalid Operations on UNACTIVATED Product ---');
    const unactOnlyPid = `LC-UNACT-ONLY-${Date.now()}`;
    await makePostRequest('/api/warranty/register', {
      productId: unactOnlyPid,
      productName: 'Unactivated Camera',
      brand: 'VaultCam',
      serialNumber: `SN-${unactOnlyPid}`,
    }, mfrToken);

    const claimUnact = await makePostRequest('/api/warranty/claim', {
      productId: unactOnlyPid,
      issueDescription: 'Premature claim attempt'
    }, customerToken);
    assert.strictEqual(claimUnact.status, 400, 'Claim on unactivated product must return 400 Bad Request');
    console.log('   ✓ Claim on unactivated product rejected:', claimUnact.data.error);

    const transferUnact = await makePostRequest('/api/warranty/transfer', {
      productId: unactOnlyPid,
      newCustomerEmail: 'buyer@example.com'
    }, customerToken);
    assert.strictEqual(transferUnact.status, 400, 'Transfer on unactivated product must return 400 Bad Request');
    console.log('   ✓ Transfer on unactivated product rejected:', transferUnact.data.error);


    console.log('\n🎉 ALL LIFECYCLE & STATE MANAGEMENT TESTS PASSED SUCCESSFULLY! 🎉\n');
    server.close();
    process.exit(0);
  });
}

runLifecycleStateTests().catch((err) => {
  console.error('❌ Lifecycle state management test failed:', err);
  process.exit(1);
});
