import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';

const PORT = 3099;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

// Generate valid auth token with manufacturer role
const token = generateToken({
  userId: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  email: 'manufacturer@example.com',
  role: 'manufacturer',
});

function makePostRequest(path: string, body: any): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request(
      `${SERVER_URL}${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
          'Authorization': `Bearer ${token}`,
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
    const req = http.get(`${SERVER_URL}${path}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
      }
    }, (res) => {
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

async function runTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🧪 Test server listening on ${SERVER_URL}`);

    const uniqueId = `DUP-TEST-${Date.now()}`;
    console.log(`\n1️⃣ Testing Registration of UNIQUE Product ID: '${uniqueId}'`);

    const reg1 = await makePostRequest('/api/warranty/register', {
      productId: uniqueId,
      productName: 'Duplicate Test Product',
      serialNumber: `SN-${uniqueId}`,
      customerEmail: 'test@example.com',
      brand: 'TestBrand',
      warrantyPeriodMonths: 24,
    });

    console.log(`   Status: ${reg1.status}`);
    console.log(`   Response:`, reg1.data);
    assert.strictEqual(reg1.status, 201, `Expected 201 for unique registration, got ${reg1.status}`);
    assert.strictEqual(reg1.data.success, true, 'Expected success: true');

    console.log(`\n2️⃣ Testing Pre-Check GET /api/verify/product/${uniqueId}`);
    const check1 = await makeGetRequest(`/api/verify/product/${encodeURIComponent(uniqueId)}`);
    console.log(`   Status: ${check1.status}`);
    console.log(`   Response:`, check1.data);
    assert.strictEqual(check1.status, 200, 'Expected 200 OK for registered product lookup');
    assert.strictEqual(check1.data.success, true, 'Expected success: true');

    console.log(`\n3️⃣ Testing Pre-Check GET with trimmed lowercase variant: '${uniqueId.toLowerCase()}'`);
    const checkVariant = await makeGetRequest(`/api/verify/product/${encodeURIComponent(`  ${uniqueId.toLowerCase()}  `.trim())}`);
    console.log(`   Status: ${checkVariant.status}`);
    console.log(`   Response:`, checkVariant.data);
    assert.strictEqual(checkVariant.status, 200, 'Expected 200 OK for normalized case-insensitive product lookup');
    assert.strictEqual(checkVariant.data.success, true, 'Expected success: true');

    console.log(`\n4️⃣ Testing Re-registration of EXACT SAME Product ID: '${uniqueId}' (Should FAIL with 409 Conflict)`);
    const reg2 = await makePostRequest('/api/warranty/register', {
      productId: uniqueId,
      productName: 'Duplicate Test Product 2',
      serialNumber: `SN-${uniqueId}-2`,
      customerEmail: 'test2@example.com',
      brand: 'TestBrand',
    });

    console.log(`   Status: ${reg2.status}`);
    console.log(`   Response:`, reg2.data);
    assert.strictEqual(reg2.status, 409, `Expected 409 Conflict for duplicate ID, got ${reg2.status}`);
    assert.strictEqual(reg2.data.success, false, 'Expected success: false');
    assert.strictEqual(reg2.data.error, 'Product ID already exists. Please use a unique Product ID.');

    console.log(`\n5️⃣ Testing Re-registration with LOWERCASE & WHITESPACE: '  ${uniqueId.toLowerCase()}  ' (Should FAIL with 409 Conflict)`);
    const reg3 = await makePostRequest('/api/warranty/register', {
      productId: `  ${uniqueId.toLowerCase()}  `,
      productName: 'Duplicate Test Product Variant',
      serialNumber: `SN-${uniqueId}-3`,
      customerEmail: 'test3@example.com',
      brand: 'TestBrand',
    });

    console.log(`   Status: ${reg3.status}`);
    console.log(`   Response:`, reg3.data);
    assert.strictEqual(reg3.status, 409, `Expected 409 Conflict for case-insensitive duplicate ID, got ${reg3.status}`);
    assert.strictEqual(reg3.data.success, false, 'Expected success: false');
    assert.strictEqual(reg3.data.error, 'Product ID already exists. Please use a unique Product ID.');

    console.log(`\n6️⃣ Testing Pre-Check GET for NON-EXISTENT Product ID: 'NONEXISTENT-${Date.now()}' (Should return 404)`);
    const checkNonExistent = await makeGetRequest(`/api/verify/product/NONEXISTENT-${Date.now()}`);
    console.log(`   Status: ${checkNonExistent.status}`);
    assert.strictEqual(checkNonExistent.status, 404, 'Expected 404 for non-existent product');
    assert.strictEqual(checkNonExistent.data.success, false, 'Expected success: false');

    console.log(`\n✅ ALL DUPLICATE PRODUCT ID TESTS PASSED SUCCESSFULLY! 🎉\n`);
    server.close();
    process.exit(0);
  });
}

runTests().catch((err) => {
  console.error(`❌ Test failed:`, err);
  process.exit(1);
});
