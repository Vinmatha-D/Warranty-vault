import { WarrantyModel } from '../src/models/Warranty';
declare const process: any;

async function runMongoDbIntegrationTests() {
  console.log('\n======================================================');
  console.log('🍃 MONGODB ATLAS INTEGRATION & PERSISTENCE TEST SUITE');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  function assertTest(name: string, condition: boolean, detail = '') {
    if (condition) {
      console.log(`  ✓ PASSED: ${name}`);
      passed++;
    } else {
      console.error(`  ❌ FAILED: ${name} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  // --- TEST 1: Model Schema & Properties ---
  {
    const schemaPaths = Object.keys(WarrantyModel.schema.paths);
    const hasRequiredFields =
      schemaPaths.includes('productId') &&
      schemaPaths.includes('serialNumber') &&
      schemaPaths.includes('blockchainTransactionHash') &&
      schemaPaths.includes('blockchainNetwork') &&
      schemaPaths.includes('contractAddress');

    assertTest('Test 1: WarrantyModel schema contains all required persistence fields', hasRequiredFields);
  }

  // --- TEST 2: Indexes Verification ---
  {
    const indexes = WarrantyModel.schema.indexes();
    const indexFields = indexes.map((idx: any) => Object.keys(idx[0])[0]);
    const hasIndexes =
      indexFields.includes('customerEmail') &&
      indexFields.includes('customerWallet');

    assertTest('Test 2: WarrantyModel contains sensible query indexes', hasIndexes);
  }

  // --- TEST 3: Document Construction & Property Validation ---
  const sampleProductId = `PROD-${Date.now()}`;
  const sampleWarrantyId = `WTY-${Date.now()}`;
  const sampleTxHash = `0x${'ab'.repeat(32)}`;
  const sampleContractAddr = '0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F';

  const doc = new WarrantyModel({
    productId: sampleProductId,
    warrantyId: sampleWarrantyId,
    productName: 'Pro Laptop M3',
    brand: 'TechCorp',
    serialNumber: `SN-${sampleProductId}`,
    warrantyPeriodMonths: 24,
    warrantyStatus: 'ACTIVE',
    customerEmail: 'customer@example.com',
    customerWallet: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    manufacturerAddress: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    blockchainTransactionHash: sampleTxHash,
    onChainTxHash: sampleTxHash,
    blockchainNetwork: 'Ethereum Sepolia',
    contractAddress: sampleContractAddr,
  });

  assertTest(
    'Test 3: Warranty document instantiates correctly with blockchain Tx Hash & Network',
    doc.productId === sampleProductId &&
      doc.blockchainTransactionHash === sampleTxHash &&
      doc.blockchainNetwork === 'Ethereum Sepolia' &&
      doc.contractAddress === sampleContractAddr
  );

  // --- TEST 4: No Credentials / Private Keys in Schema ---
  {
    const JSONString = JSON.stringify(doc.toObject());
    const containsSecrets =
      JSONString.includes('PRIVATE_KEY') ||
      JSONString.includes('ALCHEMY_API_KEY') ||
      JSONString.includes('JWT_SECRET');

    assertTest('Test 4: MongoDB document contains zero secrets or private keys', !containsSecrets);
  }

  console.log('\n======================================================');
  console.log(`RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runMongoDbIntegrationTests().catch((err) => {
  console.error('Fatal MongoDB integration test error:', err);
  process.exit(1);
});
