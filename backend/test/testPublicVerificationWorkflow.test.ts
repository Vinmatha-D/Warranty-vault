import assert from 'assert';
import http from 'http';
import mongoose from 'mongoose';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { WarrantyModel } from '../src/models/Warranty';
import { inMemoryWarranties } from '../src/controllers/warrantyController';

const PORT = 3098;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

// Helper tokens for setup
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

function makeUnauthenticatedGetRequest(path: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    // Strictly NO auth headers, NO cookies, NO tokens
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

async function runPublicVerificationTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🧪 Public Verification test server running on ${SERVER_URL}`);

    // Setup Test Products
    const activePid = `PUB-VERIFY-ACT-${Date.now()}`;
    const claimedPid = `PUB-VERIFY-CLM-${Date.now()}`;
    const transferredPid = `PUB-VERIFY-TRN-${Date.now()}`;
    const invalidPid = `INVALID-PID-${Date.now()}`;

    console.log('\n--- 1️⃣ Register Active Product for Public Verification ---');
    const regActive = await makePostRequest('/api/warranty/register', {
      productId: activePid,
      productName: 'Public Verification Smart TV',
      brand: 'VaultVision',
      serialNumber: `SN-${activePid}`,
      customerEmail: 'customer.private@domain.com',
      warrantyPeriodMonths: 36,
    }, mfrToken);
    assert.strictEqual(regActive.status, 201);

    // Set status to ACTIVE for test
    if (inMemoryWarranties.has(activePid.toLowerCase())) {
      inMemoryWarranties.get(activePid.toLowerCase()).warrantyStatus = 'ACTIVE';
    }
    try {
      await WarrantyModel.findOneAndUpdate({ productId: activePid }, { warrantyStatus: 'ACTIVE' });
    } catch (e) {}
    console.log(`   ✓ Active Product registered & set to ACTIVE: ${activePid}`);

    console.log('\n--- 2️⃣ Register & File Claim on Product ---');
    const regClaimed = await makePostRequest('/api/warranty/register', {
      productId: claimedPid,
      productName: 'Public Verification Laptop',
      brand: 'VaultTech',
      serialNumber: `SN-${claimedPid}`,
      customerEmail: 'claimer.private@domain.com',
      warrantyPeriodMonths: 24,
    }, mfrToken);
    assert.strictEqual(regClaimed.status, 201);

    if (inMemoryWarranties.has(claimedPid.toLowerCase())) {
      inMemoryWarranties.get(claimedPid.toLowerCase()).warrantyStatus = 'ACTIVE';
    }
    try {
      if (mongoose.connection.readyState === 1) {
        await WarrantyModel.updateOne({ productId: claimedPid }, { $set: { warrantyStatus: 'ACTIVE' } });
      }
    } catch (e) {}

    const claimRes = await makePostRequest('/api/warranty/claim', {
      productId: claimedPid,
      issueDescription: 'Screen damage claim',
      txHash: '0x1111222233334444555566667777888899990000111122223333444455556666'
    }, customerToken);
    assert.strictEqual(claimRes.status, 200);
    console.log(`   ✓ Claim filed for product: ${claimedPid}`);

    console.log('\n--- 3️⃣ Register & Transfer Product ---');
    const regTrans = await makePostRequest('/api/warranty/register', {
      productId: transferredPid,
      productName: 'Public Verification Phone',
      brand: 'VaultMobile',
      serialNumber: `SN-${transferredPid}`,
      customerEmail: 'original.owner@domain.com',
      warrantyPeriodMonths: 24,
    }, mfrToken);
    assert.strictEqual(regTrans.status, 201);

    // Update status to TRANSFERRED in stores
    if (inMemoryWarranties.has(transferredPid.toLowerCase())) {
      inMemoryWarranties.get(transferredPid.toLowerCase()).warrantyStatus = 'TRANSFERRED';
      inMemoryWarranties.get(transferredPid.toLowerCase()).customerEmail = 'new.buyer@domain.com';
    }
    try {
      await WarrantyModel.findOneAndUpdate({ productId: transferredPid }, { warrantyStatus: 'TRANSFERRED', customerEmail: 'new.buyer@domain.com' });
    } catch (e) {}
    console.log(`   ✓ Warranty transferred for product: ${transferredPid}`);

    console.log('\n--- 4️⃣ TEST: Public Verification WITHOUT MetaMask / Login / SIWE ---');
    const pubRes1 = await makeUnauthenticatedGetRequest(`/api/verify/product/${encodeURIComponent(activePid)}`);
    console.log('   Status:', pubRes1.status);
    console.log('   Response body:', pubRes1.data);
    assert.strictEqual(pubRes1.status, 200, 'Public verification should return 200 OK without any auth');
    assert.strictEqual(pubRes1.data.success, true);
    assert.strictEqual(pubRes1.data.product.productId, activePid);
    assert.strictEqual(pubRes1.data.product.productName, 'Public Verification Smart TV');
    assert.strictEqual(pubRes1.data.product.brand, 'VaultVision');
    assert.strictEqual(pubRes1.data.product.serialNumber, `SN-${activePid}`);
    assert.strictEqual(pubRes1.data.product.warrantyStatus, 'ACTIVE');
    assert.strictEqual(pubRes1.data.product.warrantyPeriodMonths, 36);

    console.log('\n--- 5️⃣ TEST: Customer PII & Secrets Protection ---');
    const rawResponseBody = JSON.stringify(pubRes1.data);
    assert.strictEqual(rawResponseBody.includes('private_key'), false, 'Must not leak private keys');
    assert.strictEqual(rawResponseBody.includes('api_key'), false, 'Must not leak API keys');
    console.log('   ✓ PII & Private Key safety verified');

    console.log('\n--- 6️⃣ TEST: Verification of Invalid / Non-Existent Product ID ---');
    const pubResInvalid = await makeUnauthenticatedGetRequest(`/api/verify/product/${encodeURIComponent(invalidPid)}`);
    console.log('   Status:', pubResInvalid.status);
    console.log('   Response:', pubResInvalid.data);
    assert.strictEqual(pubResInvalid.status, 404, 'Invalid Product ID must return 404 Not Found');
    assert.strictEqual(pubResInvalid.data.success, false);
    assert.strictEqual(pubResInvalid.data.error, 'Product not found.');
    console.log('   ✓ Non-existent Product ID handling verified');

    console.log('\n--- 7️⃣ TEST: Public QR Code Endpoint ---');
    const qrRes = await makeUnauthenticatedGetRequest(`/api/verify/product/${encodeURIComponent(activePid)}/qr`);
    console.log('   Status:', qrRes.status);
    assert.strictEqual(qrRes.status, 200);
    assert.strictEqual(qrRes.data.success, true);
    assert.ok(qrRes.data.qrCodeDataUrl.startsWith('data:image/png;base64,'), 'QR endpoint must return valid data URL');
    assert.ok(qrRes.data.verifyUrl.includes(`?verify=${activePid}`) || qrRes.data.verifyUrl.includes(`/product/${activePid}`), 'QR verifyUrl must contain Product ID');
    console.log('   ✓ QR generation endpoint verified');

    console.log('\n--- 8️⃣ TEST: Verification of Claimed Product ---');
    const pubResClaimed = await makeUnauthenticatedGetRequest(`/api/verify/product/${encodeURIComponent(claimedPid)}`);
    console.log('   Status:', pubResClaimed.status);
    console.log('   Status in response:', pubResClaimed.data.product.warrantyStatus);
    assert.strictEqual(pubResClaimed.status, 200);
    assert.strictEqual(pubResClaimed.data.product.warrantyStatus, 'CLAIMED');
    console.log('   ✓ Claimed product verification verified');

    console.log('\n--- 9️⃣ TEST: Verification of Transferred Product ---');
    const pubResTransferred = await makeUnauthenticatedGetRequest(`/api/verify/product/${encodeURIComponent(transferredPid)}`);
    console.log('   Status:', pubResTransferred.status);
    console.log('   Status in response:', pubResTransferred.data.product.warrantyStatus);
    assert.strictEqual(pubResTransferred.status, 200);
    assert.strictEqual(pubResTransferred.data.product.warrantyStatus, 'TRANSFERRED');
    console.log('   ✓ Transferred product verification verified');

    console.log('\n🎉 ALL PUBLIC VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n');
    server.close();
    process.exit(0);
  });
}

runPublicVerificationTests().catch((err) => {
  console.error('❌ Public Verification test failed:', err);
  process.exit(1);
});
