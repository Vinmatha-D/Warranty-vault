import assert from 'assert';
import http from 'http';
import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';

const PORT = 3100;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

const mfrToken = generateToken({
  userId: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  email: 'manufacturer@example.com',
  role: 'manufacturer',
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

async function runSecurityAuditTests() {
  const server = app.listen(PORT, async () => {
    console.log(`🔒 Security Hardening Test Server listening on ${SERVER_URL}`);

    try {
      console.log('\n--- 1️⃣ Testing Authorization Enforcement (Role Checks) ---');
      // Customer attempting to register a product (Requires manufacturer/admin)
      const unauthorizedReg = await httpRequest('POST', '/api/warranty/register', {
        productId: `SEC-PROD-${Date.now()}`,
        productName: 'Unauthorized Product',
        brand: 'HackerCorp'
      }, customerToken);
      assert.strictEqual(unauthorizedReg.status, 403, 'Customer role should be forbidden from registering products');
      console.log('✅ Role-based Authorization Enforcement Passed!');

      console.log('\n--- 2️⃣ Testing Input Validation & Sanitization ---');
      // Invalid product ID with disallowed injection characters
      const invalidInputReg = await httpRequest('POST', '/api/warranty/register', {
        productId: 'PROD<script>alert(1)</script>',
        productName: 'XSS Attack Vector',
        brand: 'EvilBrand'
      }, mfrToken);
      assert.strictEqual(invalidInputReg.status, 400, 'Malicious characters in productId should return 400 Validation Error');
      console.log('✅ Input Validation & XSS Sanitization Passed!');

      console.log('\n--- 3️⃣ Testing Query Parameter Email Injection Prevention ---');
      // Malformed / injection query on /my-warranties
      const malformedQuery = await httpRequest('GET', '/api/warranty/my-warranties?email=invalid_email_no_at_sign', undefined, customerToken);
      assert.strictEqual(malformedQuery.status, 400, 'Malformed query email should return 400 Bad Request');
      console.log('✅ Query Injection & Format Validation Passed!');

      console.log('\n--- 4️⃣ Testing Public Verification PII Masking ---');
      const testPid = `PII-TEST-${Date.now()}`;
      await httpRequest('POST', '/api/warranty/register', {
        productId: testPid,
        productName: 'Privacy Protected TV',
        brand: 'SafeVision',
        customerEmail: 'vinmatha.d@mscsa.christuniversity.in'
      }, mfrToken);

      const pubVerify = await httpRequest('GET', `/api/verify/product/${testPid}`);
      assert.strictEqual(pubVerify.status, 200, 'Public verify should return 200');
      assert.ok(pubVerify.data.product.customerEmail.includes('***'), 'Customer email MUST be masked in public verification response');
      assert.strictEqual(pubVerify.data.product.customerEmail, 'v***d@mscsa.christuniversity.in', 'Masked email output mismatch');
      console.log('✅ Public Verification PII Protection Passed!');

      console.log('\n--- 5️⃣ Testing CORS Headers Security Configuration ---');
      const optionsRes = await httpRequest('OPTIONS', '/api/verify/product/test', undefined);
      assert.strictEqual(optionsRes.status, 204, 'Preflight OPTIONS should return 204');
      console.log('✅ CORS Security Configuration Passed!');

      console.log('\n🎉 ALL SECURITY AUDIT & HARDENING TESTS PASSED SUCCESSFULLY! 🎉\n');
    } catch (err) {
      console.error('❌ Security Audit Test Failure:', err);
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
}

runSecurityAuditTests();
