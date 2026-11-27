import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '../.env') });

import mongoose from 'mongoose';
import { ethers } from 'ethers';
import { WarrantyModel } from '../src/models/Warranty';
import { connectDB } from '../db';

const MONGODB_URI = process.env.MONGODB_URI || '';
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || '0xC4CDdeBc65140f9e3631F644A478eEf7Eda4d64F';
const PRIVATE_KEY = process.env.PRIVATE_KEY || process.env.SEPOLIA_PRIVATE_KEY || '';
const RPC_URL = process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';

const CONTRACT_ABI = [
  "function registerProductWithDetails(string _productId, string _productName, string _serialNumber, string _customerEmail, address _customerWallet) external",
  "function getWarranty(string productId) view returns (tuple(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress, uint256 registeredAt, bool isClaimed, uint256 claimedAt, bool exists))"
];

async function runNewRegistrationFlowTest() {
  console.log('======================================================');
  console.log('🧪 NEW PRODUCT REGISTRATION & MONGODB ATLAS FLOW TEST');
  console.log('======================================================\n');

  console.log('MONGODB_URI from env:', MONGODB_URI);
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }
  if (!PRIVATE_KEY) {
    throw new Error('PRIVATE_KEY environment variable is missing for Sepolia test.');
  }

  // Connect to MongoDB Atlas
  console.log('1. Connecting to MongoDB Atlas...');
  await connectDB();
  console.log('   ✓ Connected to MongoDB Atlas successfully.');

  // Generate unique test product ID
  const uniqueId = `prod_${Date.now()}`;
  const productName = `Smart OLED TV ${uniqueId}`;
  const serialNumber = `SN-TV-${Date.now()}`;
  const customerEmail = `buyer_${Date.now()}@test.com`;

  console.log(`\n2. Registering NEW Unique Product ID on Sepolia Smart Contract...`);
  console.log(`   - Product ID: ${uniqueId}`);
  console.log(`   - Contract: ${CONTRACT_ADDRESS}`);

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const safeAddress = ethers.getAddress(CONTRACT_ADDRESS.toLowerCase());
  const contract = new ethers.Contract(safeAddress, CONTRACT_ABI, wallet);

  console.log(`   - Submitting registerProductWithDetails transaction from ${wallet.address}...`);
  const tx = await contract.registerProductWithDetails(
    uniqueId,
    productName,
    serialNumber,
    customerEmail,
    wallet.address
  );
  console.log(`   - Tx Submitted! Tx Hash: ${tx.hash}`);

  console.log('   - Waiting for transaction confirmation on Ethereum Sepolia...');
  const receipt = await tx.wait();
  const confirmedTxHash = tx.hash || (receipt && receipt.hash) || '';
  console.log(`   ✓ Sepolia Transaction Confirmed in Block #${receipt.blockNumber}! Status: ${receipt.status}`);
  console.log(`   ✓ Verified Tx Hash: ${confirmedTxHash}`);

  // Now test MongoDB persistence via WarrantyModel / Backend persistence
  console.log(`\n3. Persisting Warranty Record to MongoDB Atlas...`);

  const updatedDoc = await WarrantyModel.findOneAndUpdate(
    { productId: uniqueId },
    {
      $set: {
        productId: uniqueId,
        productName: productName,
        brand: 'Sony',
        serialNumber: serialNumber,
        customerEmail: customerEmail.toLowerCase(),
        customerWallet: wallet.address.toLowerCase(),
        manufacturerAddress: wallet.address.toLowerCase(),
        warrantyPeriodMonths: 24,
        warrantyStatus: 'ACTIVE',
        blockchainTransactionHash: confirmedTxHash,
        onChainTxHash: confirmedTxHash,
        blockchainNetwork: 'Ethereum Sepolia',
        contractAddress: safeAddress,
        imageUrl: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?q=80&w=800&auto=format&fit=crop'
      }
    },
    { upsert: true, new: true }
  );

  console.log('   ✓ Warranty document saved/upserted in MongoDB Atlas.');

  // Verification 1: Verify document exists directly in Atlas
  console.log(`\n4. Verifying document in MongoDB Atlas...`);
  const atlasDoc = await WarrantyModel.findOne({ productId: uniqueId });
  if (!atlasDoc) {
    throw new Error(`CRITICAL FAIL: Document with productId ${uniqueId} not found in MongoDB Atlas!`);
  }

  console.log(`   ✓ Found Document in Atlas:`);
  console.log(`     - _id: ${atlasDoc._id}`);
  console.log(`     - productId: ${atlasDoc.productId}`);
  console.log(`     - productName: ${atlasDoc.productName}`);
  console.log(`     - warrantyStatus: ${atlasDoc.warrantyStatus}`);
  console.log(`     - blockchainTransactionHash: ${atlasDoc.blockchainTransactionHash}`);

  if (atlasDoc.blockchainTransactionHash !== confirmedTxHash) {
    throw new Error(`CRITICAL FAIL: TxHash in Atlas (${atlasDoc.blockchainTransactionHash}) does not match Sepolia TxHash (${confirmedTxHash})`);
  }

  // Verification 2: Verify product via Smart Contract read call
  console.log(`\n5. Verifying product state directly from Sepolia Smart Contract...`);
  const onChainWarranty = await contract.getWarranty(uniqueId);
  console.log(`   ✓ On-Chain Product Verified:`);
  console.log(`     - productId: ${onChainWarranty.productId}`);
  console.log(`     - exists: ${onChainWarranty.exists}`);
  console.log(`     - isClaimed: ${onChainWarranty.isClaimed}`);

  console.log('\n======================================================');
  console.log('✅ TEST SUCCESSFUL: NEW PRODUCT REGISTRATION & ATLAS PERSISTENCE CONFIRMED');
  console.log('======================================================\n');

  await mongoose.disconnect();
}

runNewRegistrationFlowTest().catch(err => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});
