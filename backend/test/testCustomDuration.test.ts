import assert from 'assert';
import http from 'http';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env'), override: true });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

import app from '../src/app';
import { generateToken } from '../src/middleware/authMiddleware';
import { WarrantyModel } from '../src/models/Warranty';
import { inMemoryWarranties } from '../src/controllers/warrantyController';
import { computeIntegrityHash, verifyRecordIntegrity } from '../src/utils/integrity';
import mongoose from 'mongoose';
import { connectDB } from '../db';

const PORT = 3105;
const SERVER_URL = `http://127.0.0.1:${PORT}`;

const manufacturerToken = generateToken({
  userId: '0x925ECf20B1a55bcC2695C58ba16FB37d819B0A4dc',
  email: 'manufacturer@example.com',
  role: 'manufacturer',
});

const retailerToken = generateToken({
  userId: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  email: 'retailer@example.com',
  role: 'retailer',
});

function makeRequest(method: string, path: string, body?: any, token?: string): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (body) {
      headers['Content-Length'] = String(Buffer.byteLength(payload));
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(
      `${SERVER_URL}${path}`,
      { method, headers },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let parsed: any = {};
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
    if (body) {
      req.write(payload);
    }
    req.end();
  });
}

async function runTestSuite() {
  console.log('\n================================================================');
  console.log('🧪 WARRANTYVAULT: CUSTOM DURATION & EXPIRATION TEST SUITE');
  console.log('================================================================\n');

  // Run test suite with isolated in-memory store so it never pollutes live Atlas database
  const createdTestPids: string[] = [];

  const server = app.listen(PORT, async () => {
    console.log(`🚀 Test server listening on ${SERVER_URL} (Isolated Test Mode)\n`);

    let passedTests = 0;
    let failedTests = 0;

    function report(testName: string, passed: boolean, extra = '') {
      if (passed) {
        passedTests++;
        console.log(`  ✅ [PASS] ${testName} ${extra}`);
      } else {
        failedTests++;
        console.error(`  ❌ [FAIL] ${testName} ${extra}`);
      }
    }

    try {
      // ─────────────────────────────────────────────────────────────
      // 1. Presets: 12, 24, 36, 60 Months
      // ─────────────────────────────────────────────────────────────
      console.log('--- 1️⃣ Testing Standard Preset Durations (12, 24, 36, 60 Months) ---');
      const presets = [12, 24, 36, 60];
      for (const months of presets) {
        const pId = `PRESET-${months}M-${Date.now()}`;
        createdTestPids.push(pId);
        const res = await makeRequest('POST', '/api/warranty/register', {
          productId: pId,
          productName: `Preset ${months}M Test Device`,
          brand: 'VaultBrand',
          serialNumber: `SN-${pId}`,
          customerEmail: `preset${months}@example.com`,
          warrantyPeriodMonths: months
        }, manufacturerToken);

        const ok = res.status === 201 && res.data.warranty?.warrantyPeriodMonths === months;
        report(`Preset ${months} Months acceptance`, ok, `(status=${res.status}, duration=${res.data.warranty?.warrantyPeriodMonths})`);
        assert.strictEqual(ok, true);
      }

      // ─────────────────────────────────────────────────────────────
      // 2. Custom Duration: Valid Positive Integers (1 - 120 Months)
      // ─────────────────────────────────────────────────────────────
      console.log('\n--- 2️⃣ Testing Custom Durations: Valid Numbers (1, 18, 48, 120 Months) ---');
      const validCustoms = [1, 18, 48, 120];
      for (const months of validCustoms) {
        const pId = `CUSTOM-${months}M-${Date.now()}`;
        createdTestPids.push(pId);
        const res = await makeRequest('POST', '/api/warranty/register', {
          productId: pId,
          productName: `Custom ${months}M Device`,
          brand: 'CustomBrand',
          serialNumber: `SN-${pId}`,
          customerEmail: `custom${months}@example.com`,
          warrantyPeriodMonths: months
        }, manufacturerToken);

        const ok = res.status === 201 && res.data.warranty?.warrantyPeriodMonths === months;
        report(`Custom duration ${months} Months acceptance`, ok, `(status=${res.status}, savedMonths=${res.data.warranty?.warrantyPeriodMonths})`);
        assert.strictEqual(ok, true);
      }

      // ─────────────────────────────────────────────────────────────
      // 3. Custom Duration: Invalid Value Rejection
      // ─────────────────────────────────────────────────────────────
      console.log('\n--- 3️⃣ Testing Custom Duration: Invalid Value Rejection (400 Bad Request) ---');
      const invalidCases = [
        { val: 0, label: 'Zero (0)' },
        { val: -12, label: 'Negative (-12)' },
        { val: 18.5, label: 'Decimal (18.5)' },
        { val: 121, label: 'Out of range (>120: 121)' },
        { val: 500, label: 'Out of range (>120: 500)' },
        { val: 'abc', label: 'Non-numeric string ("abc")' },
      ];

      for (const tc of invalidCases) {
        const pId = `INVALID-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const res = await makeRequest('POST', '/api/warranty/register', {
          productId: pId,
          productName: 'Invalid Duration Test',
          brand: 'InvalidBrand',
          serialNumber: `SN-${pId}`,
          customerEmail: 'invalid@example.com',
          warrantyPeriodMonths: tc.val
        }, manufacturerToken);

        const responseText = JSON.stringify(res.data);
        const ok = res.status === 400 && res.data.success === false && /warrantyPeriodMonths/i.test(responseText);
        report(`Rejection of ${tc.label}`, ok, `(status=${res.status}, response=${responseText.substring(0, 80)}...)`);
        assert.strictEqual(ok, true);
      }

      // ─────────────────────────────────────────────────────────────
      // 4. Persistence & Expiration Date Calculation Consistency
      // ─────────────────────────────────────────────────────────────
      console.log('\n--- 4️⃣ Testing Persistence & Expiration Date Calculation Consistency ---');
      const testMonths = 18;
      const testPid = `CALC-TEST-${Date.now()}`;
      createdTestPids.push(testPid);
      const regRes = await makeRequest('POST', '/api/warranty/register', {
        productId: testPid,
        productName: 'Calculation Validation Product',
        brand: 'AccuracyBrand',
        serialNumber: `SN-${testPid}`,
        customerEmail: 'calc@example.com',
        warrantyPeriodMonths: testMonths
      }, manufacturerToken);
      assert.strictEqual(regRes.status, 201);

      // Now activate warranty with a specific purchaseDate
      const purchaseDate = new Date('2026-03-15T00:00:00.000Z');
      const actRes = await makeRequest('POST', '/api/warranty/activate', {
        productId: testPid,
        serialNumber: `SN-${testPid}`,
        invoiceNumber: `INV-${Date.now()}`,
        purchaseDate: purchaseDate.toISOString(),
        customerName: 'Alice Smith',
        customerEmail: 'alice@example.com',
        retailerName: 'Official Retailer'
      }, retailerToken);

      assert.strictEqual(actRes.status, 200);
      const activatedDoc = actRes.data.warranty;
      const expectedEndDate = new Date(purchaseDate);
      expectedEndDate.setMonth(expectedEndDate.getMonth() + testMonths);

      const actualEndDate = new Date(activatedDoc.warrantyEndDate);
      const datesMatch = actualEndDate.toISOString() === expectedEndDate.toISOString();
      report('Expiration Date calculation (purchaseDate + 18 months)', datesMatch, `(expected=${expectedEndDate.toISOString()}, got=${actualEndDate.toISOString()})`);
      assert.strictEqual(datesMatch, true);

      // Verify SHA-256 integrity hash verification
      const integrityCheck = verifyRecordIntegrity(activatedDoc.integrityHash, {
        productId: testPid,
        productName: 'Calculation Validation Product',
        brand: 'AccuracyBrand',
        serialNumber: `SN-${testPid}`,
        warrantyPeriodMonths: testMonths
      });

      report('SHA-256 Record Integrity verification matches custom duration', integrityCheck.verified, `(hash=${activatedDoc.integrityHash?.substring(0, 16)}...)`);
      assert.strictEqual(integrityCheck.verified, true);

      console.log('\n================================================================');
      console.log(`🎉 ALL TESTS COMPLETED: ${passedTests} PASSED, ${failedTests} FAILED`);
      console.log('================================================================\n');

    } catch (err: any) {
      console.error('\n❌ Unhandled error during test execution:', err.message);
      failedTests++;
    } finally {
      if (mongoose.connection.readyState === 1 && createdTestPids.length > 0) {
        try {
          await WarrantyModel.deleteMany({ productId: { $in: createdTestPids } });
          console.log(`🧹 Cleaned up ${createdTestPids.length} test records from database.`);
        } catch (e) {}
      }
      for (const pid of createdTestPids) {
        inMemoryWarranties.delete(pid.toLowerCase());
      }
      server.close(() => {
        console.log('🔌 Test server closed.');
        process.exit(failedTests > 0 ? 1 : 0);
      });
    }
  });
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
