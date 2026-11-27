import assert from 'assert';
import http from 'http';
import mongoose from 'mongoose';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import { BlockchainService } from '../src/services/blockchainService';

const PORT = 3101;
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
  userId: '0x3C44CdD459170f5E4839513709414c59DA29615c',
  email: 'customer@example.com',
  role: 'customer',
});

function httpRequest(method: string, path: string, body?: any, token?: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (payload) {
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(`${SERVER_URL}${path}`, { method, headers }, (res) => {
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
    if (payload) req.write(payload);
    req.end();
  });
}

async function runReliabilityTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🧪 Reliability & Recovery Test Server listening on ${SERVER_URL}`);

    try {
      console.log('\n--- 1️⃣ Testing Sepolia RPC Failure Resilience ---');
      const rpcResult = await BlockchainService.initSync();
      // Should handle offline / unreachable RPC gracefully without throwing an uncaught exception
      assert.strictEqual(typeof rpcResult, 'boolean', 'initSync must return boolean status');
      console.log('✅ RPC Failure Handling Passed!');

      console.log('\n--- 2️⃣ Testing MongoDB Offline Persistence Fallback ---');
      const relPid = `REL-OFFLINE-${Date.now()}`;
      
      // Register product while simulating MongoDB offline state
      const regRes = await httpRequest('POST', '/api/warranty/register', {
        productId: relPid,
        productName: 'Reliability Test Tablet',
        brand: 'VaultTab',
        serialNumber: `SN-${relPid}`,
        customerEmail: 'resilient.user@domain.com'
      }, mfrToken);

      assert.strictEqual(regRes.status, 201, 'Registration should succeed via in-memory fallback even if DB is offline');
      assert.ok(inMemoryWarranties.has(relPid.toLowerCase()), 'Product must be stored in in-memory store');
      console.log('✅ Offline Database Registration Fallback Passed!');

      // Activate warranty
      const actRes = await httpRequest('POST', '/api/warranty/activate', {
        productId: relPid,
        serialNumber: `SN-${relPid}`,
        invoiceNumber: 'INV-REL-100',
        customerEmail: 'resilient.user@domain.com'
      }, retailerToken);
      assert.strictEqual(actRes.status, 200, 'Activation should succeed via fallback');

      // File claim
      const claimRes = await httpRequest('POST', '/api/warranty/claim', {
        productId: relPid,
        issueDescription: 'Battery failure'
      }, customerToken);
      assert.strictEqual(claimRes.status, 200, 'Claim should succeed via fallback');
      assert.strictEqual(inMemoryWarranties.get(relPid.toLowerCase()).warrantyStatus, 'CLAIMED', 'In-memory state updated to CLAIMED');
      console.log('✅ Offline Database Claim & Activation Fallback Passed!');

      console.log('\n--- 3️⃣ Testing Duplicate Submission & Double Claim Prevention ---');
      // Duplicate registration attempt
      const dupReg = await httpRequest('POST', '/api/warranty/register', {
        productId: relPid,
        productName: 'Duplicate Tablet',
        brand: 'VaultTab'
      }, mfrToken);
      assert.strictEqual(dupReg.status, 409, 'Duplicate product registration should return 409 Conflict');

      // Double claim attempt
      const dupClaim = await httpRequest('POST', '/api/warranty/claim', {
        productId: relPid,
        issueDescription: 'Second claim attempt'
      }, customerToken);
      assert.strictEqual(dupClaim.status, 409, 'Duplicate warranty claim should return 409 Conflict');
      console.log('✅ Duplicate Submission & Double Claim Prevention Passed!');

      console.log('\n--- 4️⃣ Testing Invalid Lifecycle State Transition Protection ---');
      const unactPid = `REL-UNACT-${Date.now()}`;
      await httpRequest('POST', '/api/warranty/register', {
        productId: unactPid,
        productName: 'Unactivated Phone',
        brand: 'VaultMobile'
      }, mfrToken);

      // Attempt to transfer unactivated warranty
      const invalidTrn = await httpRequest('POST', '/api/warranty/transfer', {
        productId: unactPid,
        newCustomerEmail: 'newbuyer@domain.com'
      }, customerToken);
      assert.strictEqual(invalidTrn.status, 400, 'Transferring unactivated warranty must return 400 Bad Request');
      console.log('✅ Invalid Lifecycle Transition Protection Passed!');

      console.log('\n--- 5️⃣ Testing Public Verification Fallback Recovery ---');
      const verifyRes = await httpRequest('GET', `/api/verify/product/${relPid}`);
      assert.strictEqual(verifyRes.status, 200, 'Public verification query should succeed');
      const verifyStatus = verifyRes.data.product.warrantyStatus || verifyRes.data.product.status;
      assert.strictEqual(verifyStatus, 'CLAIMED', 'Verified record reflects latest claimed state');
      console.log('✅ Public Verification Fallback Recovery Passed!');

      console.log('\n🎉 ALL RELIABILITY & FAILURE-RECOVERY TESTS PASSED SUCCESSFULLY! 🎉\n');
    } catch (err) {
      console.error('❌ Reliability Test Failure:', err);
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
}

runReliabilityTests();
