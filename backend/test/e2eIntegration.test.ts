import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import { isValidTxHash, getSepoliaEtherscanTxUrl } from '../src/utils/sanitizer';

const PORT = 3102;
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

async function runE2EIntegrationTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🌐 E2E Integration Test Server listening on ${SERVER_URL}`);

    try {
      const e2ePid = `E2E-FLOW-${Date.now()}`;
      const regTxHash = '0x1111111111111111111111111111111111111111111111111111111111111111';
      const trnTxHash = '0x3333333333333333333333333333333333333333333333333333333333333333';
      const claimTxHash = '0x2222222222222222222222222222222222222222222222222222222222222222';

      console.log('\n--- 1️⃣ STEP 1: Manufacturer Registers Product on Chain & DB ---');
      const regRes = await httpRequest('POST', '/api/warranty/register', {
        productId: e2ePid,
        productName: 'VaultBook Pro 16 Laptop',
        brand: 'VaultTech',
        serialNumber: `SN-${e2ePid}`,
        customerEmail: 'initial.owner@domain.com',
        txHash: regTxHash
      }, mfrToken);

      assert.strictEqual(regRes.status, 201, 'Product registration status should be 201 Created');
      assert.strictEqual(regRes.data.warranty.productId, e2ePid, 'Product ID mismatch');
      console.log('✅ Manufacturer Registration Passed!');

      console.log('\n--- 2️⃣ STEP 2: Retailer Activates Warranty ---');
      const actRes = await httpRequest('POST', '/api/warranty/activate', {
        productId: e2ePid,
        serialNumber: `SN-${e2ePid}`,
        invoiceNumber: 'INV-E2E-888',
        customerEmail: 'initial.owner@domain.com'
      }, retailerToken);

      assert.strictEqual(actRes.status, 200, 'Warranty activation status should be 200 OK');
      assert.strictEqual(actRes.data.warranty.warrantyStatus, 'ACTIVE', 'Status should be ACTIVE');
      console.log('✅ Warranty Activation Passed!');

      console.log('\n--- 3️⃣ STEP 3: Public Verification & QR Generation ---');
      const verify1 = await httpRequest('GET', `/api/verify/product/${e2ePid}`);
      assert.strictEqual(verify1.status, 200, 'Public verify status should be 200');
      assert.strictEqual(verify1.data.product.warrantyStatus, 'ACTIVE', 'Status should be ACTIVE');
      assert.strictEqual(verify1.data.integrity.status, 'VALID', 'Record SHA-256 integrity hash must be VALID');
      assert.strictEqual(verify1.data.blockchain.network, 'Ethereum Sepolia', 'Network should be Ethereum Sepolia');

      const qrRes = await httpRequest('GET', `/api/verify/product/${e2ePid}/qr?mode=certificate`);
      assert.strictEqual(qrRes.status, 200, 'QR endpoint should return 200');
      assert.ok(qrRes.data.qrCodeDataUrl, 'QR code base64 payload should be present');
      console.log('✅ Public Verification & QR Generation Passed!');

      console.log('\n--- 4️⃣ STEP 4: Warranty Ownership Transfer ---');
      const trnRes = await httpRequest('POST', '/api/warranty/transfer', {
        productId: e2ePid,
        newCustomerEmail: 'new.buyer@domain.com',
        newCustomerWallet: '0x925ECf20B1a55bcC2695C58ba16FB37d819B0A4d',
        txHash: trnTxHash
      }, customerToken);

      assert.strictEqual(trnRes.status, 200, 'Transfer status should be 200 OK');
      assert.strictEqual(trnRes.data.warrantyStatus, 'TRANSFERRED', 'Status should be TRANSFERRED');

      const verify2 = await httpRequest('GET', `/api/verify/product/${e2ePid}`);
      const trnStatus = verify2.data.product.warrantyStatus || verify2.data.product.status;
      assert.strictEqual(trnStatus, 'TRANSFERRED', 'Status after transfer must be TRANSFERRED');
      assert.strictEqual(verify2.data.product.customerEmail, 'n***r@domain.com', 'Masked customer email mismatch');
      assert.strictEqual(verify2.data.blockchain.txHash, trnTxHash, 'Transfer Tx Hash mismatch');
      assert.strictEqual(verify2.data.blockchain.etherscanTxUrl, `https://sepolia.etherscan.io/tx/${trnTxHash}`, 'Etherscan link mismatch');
      console.log('✅ Warranty Transfer & PII Protection Passed!');

      console.log('\n--- 5️⃣ STEP 5: Customer Files Claim ---');
      const claimRes = await httpRequest('POST', '/api/warranty/claim', {
        productId: e2ePid,
        issueDescription: 'Keyboard key unresponsible',
        txHash: claimTxHash
      }, customerToken);

      assert.strictEqual(claimRes.status, 200, 'Claim status should be 200 OK');

      const verify3 = await httpRequest('GET', `/api/verify/product/${e2ePid}`);
      const finalStatus = verify3.data.product.warrantyStatus || verify3.data.product.status;
      assert.strictEqual(finalStatus, 'CLAIMED', 'Final status must be CLAIMED');
      assert.strictEqual(verify3.data.integrity.status, 'VALID', 'Integrity hash MUST remain VALID after lifecycle state changes');
      assert.strictEqual(verify3.data.blockchain.txHash, claimTxHash, 'Claim Tx Hash mismatch');
      console.log('✅ Customer Claim & Final Lifecycle State Passed!');

      console.log('\n--- 6️⃣ STEP 6: Edge Case & Failure Protections ---');
      // Duplicate product registration
      const dupReg = await httpRequest('POST', '/api/warranty/register', {
        productId: e2ePid,
        productName: 'Duplicate Book',
        brand: 'VaultTech'
      }, mfrToken);
      assert.strictEqual(dupReg.status, 409, 'Duplicate Product ID registration must return 409 Conflict');

      // Double claim on already claimed warranty
      const doubleClaim = await httpRequest('POST', '/api/warranty/claim', {
        productId: e2ePid,
        issueDescription: 'Second claim'
      }, customerToken);
      assert.strictEqual(doubleClaim.status, 409, 'Double claim on already claimed warranty must return 409 Conflict');

      // Non-existent product verification
      const notFoundVerify = await httpRequest('GET', '/api/verify/product/NON-EXISTENT-ID-999');
      assert.strictEqual(notFoundVerify.status, 404, 'Non-existent product query must return 404 Not Found');

      console.log('✅ Edge Case & Failure Protections Passed!');

      console.log('\n🎉 E2E INTEGRATION LIFECYCLE WORKFLOW TEST SUITE PASSED SUCCESSFULLY! 🎉\n');
    } catch (err) {
      console.error('❌ E2E Integration Test Failure:', err);
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
}

runE2EIntegrationTests();
