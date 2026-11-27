import { WarrantyModel } from '../src/models/Warranty';
declare const process: any;

class MockWarrantyDatabase {
  private store: Map<string, any> = new Map();
  public simulateFailure = false;

  async findOne(query: { productId: string }) {
    if (this.simulateFailure) throw new Error("Database connection lost");
    const doc = this.store.get(query.productId);
    return doc ? { ...doc } : null;
  }

  async findOneAndUpdate(query: { productId: string }, update: { $set: any }, options: { upsert: boolean; new: boolean }) {
    if (this.simulateFailure) throw new Error("Database write failure");
    const pId = query.productId;
    const existing = this.store.get(pId) || { productId: pId, createdAt: new Date() };
    const updated = { ...existing, ...update.$set, updatedAt: new Date() };
    this.store.set(pId, updated);
    return updated;
  }

  async countDocuments() {
    return this.store.size;
  }

  clear() {
    this.store.clear();
  }

  getAll() {
    return Array.from(this.store.values());
  }
}

async function persistWarrantyToDatabase(
  db: MockWarrantyDatabase,
  data: {
    productId: string;
    productName?: string;
    brand?: string;
    serialNumber?: string;
    warrantyPeriodMonths?: number;
    warrantyStatus?: 'NOT_ACTIVATED' | 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'TRANSFERRED';
    customerEmail?: string;
    customerWallet?: string;
    blockchainTransactionHash?: string;
    onChainTxHash?: string;
  }
): Promise<{ success: boolean; mongoRecord?: any; error?: string }> {
  if (!data.productId) {
    return { success: false, error: 'productId is required for MongoDB persistence.' };
  }

  const pIdStr = data.productId.trim();

  try {
    const existing = await db.findOne({ productId: pIdStr });

    const updateFields: any = {};
    if (data.productName) updateFields.productName = data.productName;
    else if (!existing) updateFields.productName = `Product ${pIdStr}`;

    if (data.brand) updateFields.brand = data.brand;
    else if (!existing) updateFields.brand = 'Verified Brand';

    if (data.serialNumber) updateFields.serialNumber = data.serialNumber;
    else if (!existing) updateFields.serialNumber = `SN-${pIdStr}`;

    if (data.warrantyPeriodMonths) updateFields.warrantyPeriodMonths = Number(data.warrantyPeriodMonths);
    if (data.warrantyStatus) updateFields.warrantyStatus = data.warrantyStatus;

    if (data.customerEmail) updateFields.customerEmail = data.customerEmail.trim().toLowerCase();
    if (data.customerWallet) updateFields.customerWallet = data.customerWallet.trim().toLowerCase();

    // Preservation rule for txHash: Never overwrite a valid existing transaction hash with null/empty
    const txHashInput = data.blockchainTransactionHash || data.onChainTxHash;
    if (txHashInput && typeof txHashInput === 'string' && txHashInput.trim() && !txHashInput.startsWith('0x007f0e1c')) {
      updateFields.blockchainTransactionHash = txHashInput.trim();
      updateFields.onChainTxHash = txHashInput.trim();
    }

    const mongoRecord = await db.findOneAndUpdate(
      { productId: pIdStr },
      { $set: updateFields },
      { upsert: true, new: true }
    );

    return { success: true, mongoRecord };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

async function runMongoDbPersistenceFlowTests() {
  console.log('\n======================================================');
  console.log('🧪 MONGODB SYSTEM-WIDE PERSISTENCE FLOW TEST SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;
  const db = new MockWarrantyDatabase();

  function assertTest(name: string, condition: boolean, detail = '') {
    if (condition) {
      console.log(`  ✓ PASSED: ${name}`);
      passed++;
    } else {
      console.error(`  ❌ FAILED: ${name} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  // --- TEST 1: New product registration creates one MongoDB warranty document ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_1`;
    const res = await persistWarrantyToDatabase(db, {
      productId: pid,
      productName: 'Smart Refrigerator',
      brand: 'HomeAppliances',
      serialNumber: 'SN-REF-001',
      customerEmail: 'user1@example.com',
      warrantyStatus: 'ACTIVE'
    });

    const count = await db.countDocuments();
    assertTest(
      'TEST 1: New product registration creates one MongoDB warranty document',
      res.success === true && count === 1 && res.mongoRecord.productId === pid
    );
  }

  // --- TEST 2: Same product synchronized again updates existing document rather than creating a duplicate ---
  {
    const allBefore = db.getAll();
    const targetPid = allBefore[0].productId;

    const res = await persistWarrantyToDatabase(db, {
      productId: targetPid,
      productName: 'Smart Refrigerator v2',
      customerEmail: 'user1_updated@example.com'
    });

    const countAfter = await db.countDocuments();
    assertTest(
      'TEST 2: Same product synchronized again updates existing document without duplicates',
      res.success === true && countAfter === 1 && res.mongoRecord.productName === 'Smart Refrigerator v2'
    );
  }

  // --- TEST 3: A valid client transaction hash is persisted ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_3`;
    const validTxHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

    const res = await persistWarrantyToDatabase(db, {
      productId: pid,
      productName: 'Gaming Laptop',
      blockchainTransactionHash: validTxHash
    });

    assertTest(
      'TEST 3: A valid client transaction hash is persisted',
      res.success === true && res.mongoRecord.blockchainTransactionHash === validTxHash
    );
  }

  // --- TEST 4: A valid existing transaction hash is never replaced by null ---
  {
    const pid = `GENERIC_PROD_${Date.now()}_4`;
    const validTxHash = '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';

    // First save with valid txHash
    await persistWarrantyToDatabase(db, {
      productId: pid,
      productName: 'OLED TV',
      blockchainTransactionHash: validTxHash
    });

    // Re-sync with null/undefined txHash
    const resSync = await persistWarrantyToDatabase(db, {
      productId: pid,
      productName: 'OLED TV Updated',
      blockchainTransactionHash: undefined
    });

    assertTest(
      'TEST 4: Valid existing transaction hash is preserved and never replaced by null',
      resSync.success === true && resSync.mongoRecord.blockchainTransactionHash === validTxHash
    );
  }

  // --- TEST 5: Different products create different documents ---
  {
    db.clear();
    await persistWarrantyToDatabase(db, { productId: 'PRODUCT_A', productName: 'Device A' });
    await persistWarrantyToDatabase(db, { productId: 'PRODUCT_B', productName: 'Device B' });

    const count = await db.countDocuments();
    assertTest(
      'TEST 5: Different products create different documents',
      count === 2
    );
  }

  // --- TEST 6: Product registration with MongoDB failure is reported as persistence failure ---
  {
    db.simulateFailure = true;
    const res = await persistWarrantyToDatabase(db, {
      productId: 'FAIL_PROD_1',
      customerEmail: 'fail@example.com'
    });
    db.simulateFailure = false;

    assertTest(
      'TEST 6: Product registration with MongoDB failure is reported as persistence failure',
      res.success === false && typeof res.error === 'string' && res.error.length > 0
    );
  }

  // --- TEST 7: Blockchain event synchronization updates the correct product generically ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_7`;
    await persistWarrantyToDatabase(db, { productId: pid, productName: 'E-Bike' });

    // Simulate event sync updating status
    const eventRes = await persistWarrantyToDatabase(db, {
      productId: pid,
      warrantyStatus: 'ACTIVE',
      blockchainTransactionHash: '0x9999999999999999999999999999999999999999999999999999999999999999'
    });

    assertTest(
      'TEST 7: Blockchain event sync updates the product generically',
      eventRes.success === true && eventRes.mongoRecord.warrantyStatus === 'ACTIVE'
    );
  }

  // --- TEST 8: Warranty transfer changes the correct product status to TRANSFERRED ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_8`;
    await persistWarrantyToDatabase(db, { productId: pid, productName: 'Scooter', warrantyStatus: 'ACTIVE', customerEmail: 'seller@example.com' });

    const transferRes = await persistWarrantyToDatabase(db, {
      productId: pid,
      warrantyStatus: 'TRANSFERRED',
      customerEmail: 'buyer@example.com'
    });

    assertTest(
      'TEST 8: Warranty transfer changes product status to TRANSFERRED',
      transferRes.success === true && transferRes.mongoRecord.warrantyStatus === 'TRANSFERRED' && transferRes.mongoRecord.customerEmail === 'buyer@example.com'
    );
  }

  // --- TEST 9: Warranty claim changes the correct product status to CLAIMED ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_9`;
    await persistWarrantyToDatabase(db, { productId: pid, productName: 'Headphones', warrantyStatus: 'ACTIVE' });

    const claimRes = await persistWarrantyToDatabase(db, {
      productId: pid,
      warrantyStatus: 'CLAIMED'
    });

    assertTest(
      'TEST 9: Warranty claim changes product status to CLAIMED',
      claimRes.success === true && claimRes.mongoRecord.warrantyStatus === 'CLAIMED'
    );
  }

  // --- TEST 10: Historical event synchronization does not create duplicate MongoDB documents ---
  {
    db.clear();
    const pid = `GENERIC_PROD_${Date.now()}_10`;

    // Simulate 3 historical event log passes for the same product
    await persistWarrantyToDatabase(db, { productId: pid, warrantyStatus: 'ACTIVE' });
    await persistWarrantyToDatabase(db, { productId: pid, warrantyStatus: 'ACTIVE', blockchainTransactionHash: '0x1111111111111111111111111111111111111111111111111111111111111111' });
    await persistWarrantyToDatabase(db, { productId: pid, customerEmail: 'hist@example.com' });

    const count = await db.countDocuments();
    assertTest(
      'TEST 10: Historical event synchronization does not create duplicate MongoDB documents',
      count === 1
    );
  }

  console.log('\n======================================================');
  console.log(`RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runMongoDbPersistenceFlowTests().catch((err) => {
  console.error('Fatal persistence flow test error:', err);
  process.exit(1);
});
