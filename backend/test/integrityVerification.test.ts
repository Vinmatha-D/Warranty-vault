import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { WarrantyModel } from '../src/models/Warranty';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import { computeIntegrityHash, verifyRecordIntegrity, CANONICAL_FIELDS } from '../src/utils/integrity';

const PORT = 3099;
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

async function runIntegrityTests() {
  console.log('🧪 Starting Warranty Record Integrity Verification Test Suite...\n');

  // -------------------------------------------------------------
  // UNIT TEST 1: Same record → same hash (Deterministic hashing)
  // -------------------------------------------------------------
  console.log('--- 1️⃣ UNIT TEST: Same record → same hash ---');
  const recordA = {
    productId: 'PROD-INTEGRITY-001',
    productName: 'Quantum Audio Headset',
    brand: 'AudioVault',
    serialNumber: 'SN-QA-99120',
    warrantyPeriodMonths: 24,
  };

  const hashA1 = computeIntegrityHash(recordA);
  const hashA2 = computeIntegrityHash(recordA);
  const hashA3 = computeIntegrityHash({
    ...recordA,
    productId: '  PROD-INTEGRITY-001  ', // Whitespace/case variations should normalize
    productName: 'Quantum Audio Headset ',
  });

  assert.strictEqual(hashA1, hashA2, 'Hash of identical record data must match exactly');
  assert.strictEqual(hashA1, hashA3, 'Normalized whitespace/case variations must match');
  assert.strictEqual(typeof hashA1, 'string');
  assert.strictEqual(hashA1.length, 64, 'SHA-256 hex string must be 64 characters long');
  console.log('   ✓ Deterministic SHA-256 Hash:', hashA1);
  console.log('   ✓ Same record consistently yields identical hash');

  // -------------------------------------------------------------
  // UNIT TEST 2: Changed product data → hash mismatch
  // -------------------------------------------------------------
  console.log('\n--- 2️⃣ UNIT TEST: Changed product data → hash mismatch ---');
  const recordB = {
    ...recordA,
    productName: 'Quantum Audio Headset Pro Edition', // Modified product name
  };
  const recordC = {
    ...recordA,
    serialNumber: 'SN-QA-99999', // Modified serial number
  };
  const recordD = {
    ...recordA,
    warrantyPeriodMonths: 36, // Modified warranty duration
  };

  const hashB = computeIntegrityHash(recordB);
  const hashC = computeIntegrityHash(recordC);
  const hashD = computeIntegrityHash(recordD);

  assert.notStrictEqual(hashA1, hashB, 'Changed productName must produce different hash');
  assert.notStrictEqual(hashA1, hashC, 'Changed serialNumber must produce different hash');
  assert.notStrictEqual(hashA1, hashD, 'Changed warrantyPeriodMonths must produce different hash');
  console.log('   ✓ Hash for changed productName:', hashB);
  console.log('   ✓ Hash for changed serialNumber:', hashC);
  console.log('   ✓ Any change in canonical fields correctly causes a hash mismatch');

  // -------------------------------------------------------------
  // UNIT TEST 3: Valid stored hash → integrity verified (VALID)
  // -------------------------------------------------------------
  console.log('\n--- 3️⃣ UNIT TEST: Valid stored hash → integrity verified ---');
  const validVerification = verifyRecordIntegrity(hashA1, recordA);
  assert.strictEqual(validVerification.status, 'VALID');
  assert.strictEqual(validVerification.verified, true);
  assert.strictEqual(validVerification.computedHash, hashA1);
  assert.strictEqual(validVerification.storedHash, hashA1);
  assert.deepStrictEqual(validVerification.canonicalFields, [...CANONICAL_FIELDS]);
  console.log('   ✓ Verification status:', validVerification.status);
  console.log('   ✓ Valid stored hash successfully verified');

  // -------------------------------------------------------------
  // UNIT TEST 4: Tampered database value → integrity mismatch (MISMATCHED)
  // -------------------------------------------------------------
  console.log('\n--- 4️⃣ UNIT TEST: Tampered database value → integrity mismatch ---');
  const tamperedDataRecord = {
    ...recordA,
    serialNumber: 'SN-TAMPERED-999', // Database record was maliciously modified
  };
  const tamperedVerification = verifyRecordIntegrity(hashA1, tamperedDataRecord);
  assert.strictEqual(tamperedVerification.status, 'MISMATCHED');
  assert.strictEqual(tamperedVerification.verified, false);
  assert.notStrictEqual(tamperedVerification.computedHash, tamperedVerification.storedHash);
  console.log('   ✓ Verification status for tampered record:', tamperedVerification.status);
  console.log('   ✓ Stored Hash :', tamperedVerification.storedHash);
  console.log('   ✓ Computed Hash:', tamperedVerification.computedHash);
  console.log('   ✓ Tampered database value correctly detected as MISMATCHED');

  // -------------------------------------------------------------
  // INTEGRATION TEST: HTTP API endpoints & Mongoose integration
  // -------------------------------------------------------------
  console.log('\n--- 5️⃣ INTEGRATION TEST: API & Database Integrity Workflow ---');

  const server = app.listen(PORT, async () => {
    console.log(`   ✓ Test server listening on ${SERVER_URL}`);

    const testPid = `INTEGRITY-TEST-${Date.now()}`;

    console.log('\n   A) Registering new product record via POST /api/warranty/register...');
    const regRes = await makePostRequest('/api/warranty/register', {
      productId: testPid,
      productName: 'Integrity Shield Monitor',
      brand: 'VaultVision',
      serialNumber: `SN-${testPid}`,
      customerEmail: 'test.customer@domain.com',
      warrantyPeriodMonths: 24,
    }, mfrToken);

    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.data.success, true);
    assert.ok(regRes.data.warranty.integrityHash, 'Registered warranty must contain integrityHash');
    const storedHashFromReg = regRes.data.warranty.integrityHash;
    console.log('      ✓ Created record with stored integrityHash:', storedHashFromReg);

    console.log('\n   B) Public verification of original record via GET /api/verify/product/:productId...');
    const verifyRes1 = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    assert.strictEqual(verifyRes1.status, 200);
    assert.strictEqual(verifyRes1.data.success, true);
    assert.ok(verifyRes1.data.integrity, 'Response must contain integrity object');
    assert.strictEqual(verifyRes1.data.integrity.status, 'VALID');
    assert.strictEqual(verifyRes1.data.integrity.verified, true);
    console.log('      ✓ Public verification status:', verifyRes1.data.integrity.status);
    console.log('      ✓ Integrity hash verified intact');

    console.log('\n   C) Activating warranty before claim...');
    if (inMemoryWarranties.has(testPid.toLowerCase())) {
      inMemoryWarranties.get(testPid.toLowerCase()).warrantyStatus = 'ACTIVE';
    }

    const claimRes = await makePostRequest('/api/warranty/claim', {
      productId: testPid,
      issueDescription: 'Screen flickering defect',
      txHash: '0xabc123def4567890abc123def4567890abc123def4567890abc123def4567890'
    }, customerToken);

    assert.strictEqual(claimRes.status, 200);

    console.log('\n   D) Public verification AFTER warranty claim (Lifecycle test)...');
    const verifyResAfterClaim = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    assert.strictEqual(verifyResAfterClaim.status, 200);
    assert.strictEqual(verifyResAfterClaim.data.product.warrantyStatus, 'CLAIMED');
    assert.strictEqual(verifyResAfterClaim.data.integrity.status, 'VALID', 'Warranty claim must NOT invalidate canonical product integrity');
    console.log('      ✓ Post-claim warrantyStatus:', verifyResAfterClaim.data.product.warrantyStatus);
    console.log('      ✓ Post-claim record integrity:', verifyResAfterClaim.data.integrity.status, '(VALID)');

    console.log('\n   E) Simulating tampered database value in memory / MongoDB...');
    if (inMemoryWarranties.has(testPid.toLowerCase())) {
      inMemoryWarranties.get(testPid.toLowerCase()).productName = 'MALICIOUSLY TAMPERED PRODUCT NAME';
    }
    try {
      await WarrantyModel.updateOne({ productId: testPid }, { $set: { productName: 'MALICIOUSLY TAMPERED PRODUCT NAME' } });
    } catch (e) {}

    console.log('\n   F) Public verification AFTER database tampering...');
    const verifyResTampered = await makeGetRequest(`/api/verify/product/${encodeURIComponent(testPid)}`);
    assert.strictEqual(verifyResTampered.status, 200);
    assert.strictEqual(verifyResTampered.data.integrity.status, 'MISMATCHED', 'Tampered database record MUST return MISMATCHED status');
    assert.strictEqual(verifyResTampered.data.integrity.verified, false);
    console.log('      ✓ Tampered verification status:', verifyResTampered.data.integrity.status);
    console.log('      ✓ Tampered stored hash:', verifyResTampered.data.integrity.storedHash);
    console.log('      ✓ Recomputed hash    :', verifyResTampered.data.integrity.computedHash);

    console.log('\n🎉 ALL RECORD INTEGRITY VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n');
    server.close();
    process.exit(0);
  });
}

runIntegrityTests().catch((err) => {
  console.error('❌ Integrity verification test suite failed:', err);
  process.exit(1);
});
