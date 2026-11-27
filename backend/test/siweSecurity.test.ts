import {
  generateNonce,
  verifySiweSignature,
  createSiweToken,
  verifySiweToken,
  parseSiweMessage,
} from '../src/services/siweService';
import { ethers } from 'ethers';

async function runSiweSecurityTests() {
  console.log('\n======================================================');
  console.log('🛡️ SIWE (EIP-4361) AUTHENTICATION & SECURITY TEST SUITE');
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

  // Generate test wallet
  const walletA = ethers.Wallet.createRandom();
  const walletB = ethers.Wallet.createRandom();
  const chainId = 11155111;
  const domain = 'localhost:5173';
  const uri = 'http://localhost:5173';

  // Helper to build SIWE message
  function buildMessage(addr: string, nonceStr: string, cId = chainId, issuedAt = new Date().toISOString()) {
    return `${domain} wants you to sign in with your Ethereum account:
${addr}

Sign-In with Ethereum to verify your wallet ownership on WarrantyVault.

URI: ${uri}
Version: 1
Chain ID: ${cId}
Nonce: ${nonceStr}
Issued At: ${issuedAt}`;
  }

  // --- TEST 1: Valid wallet signature -> login succeeds ---
  {
    const nonceRec = generateNonce(walletA.address, chainId);
    const msg = buildMessage(walletA.address, nonceRec.nonce);
    const sig = await walletA.signMessage(msg);
    const result = verifySiweSignature(msg, sig);
    assertTest(
      'Test 1: Valid wallet signature -> login succeeds',
      result.success && result.walletAddress?.toLowerCase() === walletA.address.toLowerCase()
    );
  }

  // --- TEST 2: Invalid signature -> login fails ---
  {
    const nonceRec = generateNonce(walletA.address, chainId);
    const msg = buildMessage(walletA.address, nonceRec.nonce);
    const bogusSig = '0x' + '12'.repeat(65);
    const result = verifySiweSignature(msg, bogusSig);
    assertTest('Test 2: Invalid signature -> login fails', !result.success && result.statusCode === 401);
  }

  // --- TEST 3: Signature from a different wallet -> login fails ---
  {
    const nonceRec = generateNonce(walletA.address, chainId);
    const msg = buildMessage(walletA.address, nonceRec.nonce); // Claims Wallet A
    const sigB = await walletB.signMessage(msg); // Signed by Wallet B
    const result = verifySiweSignature(msg, sigB);
    assertTest('Test 3: Signature from a different wallet -> login fails', !result.success);
  }

  // --- TEST 4: Modified authentication message -> login fails ---
  {
    const nonceRec = generateNonce(walletA.address, chainId);
    const msg = buildMessage(walletA.address, nonceRec.nonce);
    const sig = await walletA.signMessage(msg);
    const tamperedMsg = msg.replace('WarrantyVault', 'HackedVault');
    const result = verifySiweSignature(tamperedMsg, sig);
    assertTest('Test 4: Tampered authentication message -> login fails', !result.success);
  }

  // --- TEST 5: Invalid nonce -> login fails ---
  {
    const msg = buildMessage(walletA.address, 'bogusnonce12345678901234567890');
    const sig = await walletA.signMessage(msg);
    const result = verifySiweSignature(msg, sig);
    assertTest('Test 5: Invalid/Unregistered nonce -> login fails', !result.success && result.statusCode === 401);
  }

  // --- TEST 6 & 7: Reused nonce & Replayed login message -> login fails ---
  {
    const nonceRec = generateNonce(walletA.address, chainId);
    const msg = buildMessage(walletA.address, nonceRec.nonce);
    const sig = await walletA.signMessage(msg);

    // First attempt consumes nonce
    const firstResult = verifySiweSignature(msg, sig);
    assertTest('Test 6a: First authentication consumes nonce', firstResult.success);

    // Second attempt using same message & signature (Replay)
    const secondResult = verifySiweSignature(msg, sig);
    assertTest('Test 6b & 7: Reused nonce/Replayed message -> login fails', !secondResult.success && secondResult.statusCode === 401);
  }

  // --- TEST 8: Wrong chain ID -> login fails ---
  {
    const nonceRec = generateNonce(walletA.address, 1); // Chain ID 1 (Ethereum Mainnet instead of Sepolia 11155111)
    const msg = buildMessage(walletA.address, nonceRec.nonce, 1);
    const sig = await walletA.signMessage(msg);
    const result = verifySiweSignature(msg, sig);
    assertTest('Test 8: Wrong chain ID (Mainnet 1 vs Sepolia 11155111) -> login fails', !result.success);
  }

  // --- TEST 9 & 10: JWT Session Generation & Verification ---
  {
    const token = createSiweToken(walletA.address, chainId);
    const decoded = verifySiweToken(token);
    assertTest(
      'Test 9 & 10: JWT session generation & verification -> succeeds with verified wallet',
      decoded !== null && decoded.walletAddress.toLowerCase() === walletA.address.toLowerCase()
    );

    const bogusToken = token.slice(0, -5) + 'fake1';
    const decodedBogus = verifySiweToken(bogusToken);
    assertTest('Test 10b: Invalid/Tampered JWT session -> rejected', decodedBogus === null);
  }

  // --- TEST 11 & 12: Impersonation Protection ---
  {
    const nonceRec = generateNonce(walletB.address, chainId);
    const msg = buildMessage(walletB.address, nonceRec.nonce); // Claims Wallet B
    const sigA = await walletA.signMessage(msg); // Signed by Wallet A (Impersonator)
    const result = verifySiweSignature(msg, sigA);
    assertTest(
      'Test 11 & 12: User signs with Wallet A but claims Wallet B -> rejected',
      !result.success && result.error?.includes('Signer address mismatch') === true
    );
  }

  console.log('\n======================================================');
  console.log(`RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runSiweSecurityTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
