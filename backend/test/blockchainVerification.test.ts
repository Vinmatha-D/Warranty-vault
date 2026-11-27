import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import {
  isValidTxHash,
  getSepoliaEtherscanTxUrl,
  getSepoliaEtherscanAddressUrl,
} from '../src/utils/sanitizer';
import { BlockchainService } from '../src/services/blockchainService';

const PORT = 3099;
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

    const req = http.request(`${SERVER_URL}${path}`, { method: 'POST', headers }, (res) => {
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
    req.write(payload);
    req.end();
  });
}

function makeUnauthenticatedGetRequest(path: string): Promise<{ status: number; data: any }> {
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

async function runBlockchainVerificationTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🧪 Blockchain Verification test server running on ${SERVER_URL}`);

    try {
      console.log('\n--- 1️⃣ Testing Sepolia Etherscan URL Generation Utilities ---');
      const validHash = '0xa6c466479f67a216bd4283da16709403d17964b4c7bbca5e9668d277d33b5c4f';
      assert.strictEqual(isValidTxHash(validHash), true, 'Valid txHash hex check failed');
      assert.strictEqual(isValidTxHash('0xBADHASH'), false, 'Invalid txHash hex check failed');
      assert.strictEqual(isValidTxHash(null), false, 'Null txHash check failed');

      const expectedTxUrl = `https://sepolia.etherscan.io/tx/${validHash}`;
      assert.strictEqual(getSepoliaEtherscanTxUrl(validHash), expectedTxUrl, 'Tx URL generation mismatch');
      assert.strictEqual(getSepoliaEtherscanTxUrl('0x123'), null, 'Invalid Tx URL should return null');

      const expectedAddrUrl = 'https://sepolia.etherscan.io/address/0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F';
      assert.strictEqual(getSepoliaEtherscanAddressUrl('0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F'), expectedAddrUrl, 'Address URL generation mismatch');
      console.log('✅ Sepolia Etherscan URL Utilities Passed!');

      console.log('\n--- 2️⃣ Testing Valid Registration Transaction Hash ---');
      const regPid = `REG-TX-${Date.now()}`;
      const regTxHash = '0x1111111111111111111111111111111111111111111111111111111111111111';
      const regRes = await makePostRequest('/api/warranty/register', {
        productId: regPid,
        productName: 'Blockchain Verified Laptop',
        brand: 'VaultTech',
        serialNumber: `SN-${regPid}`,
        customerEmail: 'reg.user@domain.com',
        txHash: regTxHash
      }, mfrToken);
      assert.strictEqual(regRes.status, 201, 'Registration status code should be 201');

      const verifyReg = await makeUnauthenticatedGetRequest(`/api/verify/product/${regPid}`);
      assert.strictEqual(verifyReg.status, 200, 'Verify status should be 200');
      assert.strictEqual(verifyReg.data.blockchain.hasValidTxHash, true, 'hasValidTxHash should be true');
      assert.strictEqual(verifyReg.data.blockchain.txHash, regTxHash, 'txHash mismatch');
      assert.strictEqual(verifyReg.data.blockchain.etherscanTxUrl, `https://sepolia.etherscan.io/tx/${regTxHash}`, 'Etherscan Tx URL mismatch');
      console.log('✅ Registration Tx Hash Verification Passed!');

      console.log('\n--- 3️⃣ Testing Valid Claim Transaction Hash ---');
      // Activate warranty first
      await makePostRequest('/api/warranty/activate', {
        productId: regPid,
        serialNumber: `SN-${regPid}`,
        invoiceNumber: 'INV-CLAIM-101',
        customerEmail: 'reg.user@domain.com'
      }, retailerToken);

      const claimTxHash = '0x2222222222222222222222222222222222222222222222222222222222222222';
      const claimRes = await makePostRequest('/api/warranty/claim', {
        productId: regPid,
        issueDescription: 'Screen flickering',
        txHash: claimTxHash
      }, customerToken);
      assert.strictEqual(claimRes.status, 200, 'Claim status code should be 200');

      const verifyClaim = await makeUnauthenticatedGetRequest(`/api/verify/product/${regPid}`);
      const claimStatus = verifyClaim.data.product.warrantyStatus || verifyClaim.data.product.status;
      assert.strictEqual(claimStatus, 'CLAIMED', 'Status should be CLAIMED');
      assert.strictEqual(verifyClaim.data.blockchain.txHash, claimTxHash, 'Claim Tx Hash mismatch');
      assert.strictEqual(verifyClaim.data.blockchain.etherscanTxUrl, `https://sepolia.etherscan.io/tx/${claimTxHash}`, 'Claim Etherscan URL mismatch');
      console.log('✅ Claim Tx Hash Verification Passed!');

      console.log('\n--- 4️⃣ Testing Valid Transfer Transaction Hash ---');
      const trnPid = `TRN-TX-${Date.now()}`;
      await makePostRequest('/api/warranty/register', {
        productId: trnPid,
        productName: 'Transferred Device',
        brand: 'VaultMobile',
        serialNumber: `SN-${trnPid}`,
        customerEmail: 'seller@domain.com'
      }, mfrToken);

      await makePostRequest('/api/warranty/activate', {
        productId: trnPid,
        serialNumber: `SN-${trnPid}`,
        invoiceNumber: 'INV-TRN-202',
        customerEmail: 'seller@domain.com'
      }, retailerToken);

      const trnTxHash = '0x3333333333333333333333333333333333333333333333333333333333333333';
      const trnRes = await makePostRequest('/api/warranty/transfer', {
        productId: trnPid,
        newCustomerEmail: 'buyer@domain.com',
        txHash: trnTxHash
      }, customerToken);
      assert.strictEqual(trnRes.status, 200, 'Transfer status should be 200');

      const verifyTrn = await makeUnauthenticatedGetRequest(`/api/verify/product/${trnPid}`);
      const trnStatus = verifyTrn.data.product.warrantyStatus || verifyTrn.data.product.status;
      assert.strictEqual(trnStatus, 'TRANSFERRED', 'Status should be TRANSFERRED');
      assert.strictEqual(verifyTrn.data.blockchain.txHash, trnTxHash, 'Transfer Tx Hash mismatch');
      assert.strictEqual(verifyTrn.data.blockchain.etherscanTxUrl, `https://sepolia.etherscan.io/tx/${trnTxHash}`, 'Transfer Etherscan URL mismatch');
      console.log('✅ Transfer Tx Hash Verification Passed!');

      console.log('\n--- 5️⃣ Testing Missing / Invalid Transaction Hash Handling ---');
      const invPid = `INV-TX-${Date.now()}`;
      await makePostRequest('/api/warranty/register', {
        productId: invPid,
        productName: 'Pending On-Chain Device',
        brand: 'VaultGadget',
        serialNumber: `SN-${invPid}`,
        txHash: '0xINVALID_DUMMY_HASH'
      }, mfrToken);

      const verifyInv = await makeUnauthenticatedGetRequest(`/api/verify/product/${invPid}`);
      assert.strictEqual(verifyInv.status, 200, 'Verify status should be 200');
      assert.strictEqual(verifyInv.data.blockchain.hasValidTxHash, false, 'hasValidTxHash should be false for dummy hash');
      assert.strictEqual(verifyInv.data.blockchain.txHash, null, 'txHash should be null for invalid hash');
      assert.strictEqual(verifyInv.data.blockchain.etherscanTxUrl, null, 'etherscanTxUrl should be null for invalid hash');
      console.log('✅ Missing / Invalid Tx Hash Graceful Handling Passed!');

      console.log('\n--- 6️⃣ Testing Public Verification Displaying Blockchain Info ---');
      const pubVerify = await makeUnauthenticatedGetRequest(`/api/verify/product/${regPid}`);
      assert.strictEqual(pubVerify.status, 200, 'Public verification should respond with 200 OK');
      assert.strictEqual(pubVerify.data.blockchain.network, 'Ethereum Sepolia', 'Network should be Ethereum Sepolia');
      assert.strictEqual(pubVerify.data.blockchain.chainId, 11155111, 'Chain ID should be 11155111');
      assert.ok(pubVerify.data.blockchain.contractAddress.startsWith('0x'), 'Contract address should be valid hex');
      assert.strictEqual(
        pubVerify.data.blockchain.etherscanContractUrl,
        `https://sepolia.etherscan.io/address/${pubVerify.data.blockchain.contractAddress}`,
        'Etherscan Contract URL mismatch'
      );
      console.log('✅ Public Verification Blockchain Info Passed!');

      console.log('\n🎉 ALL 6 BLOCKCHAIN VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n');
    } catch (err) {
      console.error('❌ Blockchain Verification Test Failure:', err);
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
}

runBlockchainVerificationTests();
