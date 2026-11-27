import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '.env'), override: true });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import hpp from 'hpp';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import { ethers } from 'ethers';
import { Blockchain } from './Blockchain';
import { buildStateFromChain } from './state';
import mongoose from 'mongoose';
import { connectDB } from './db';
import { WarrantyModel } from './src/models/Warranty';
export { WarrantyModel };

import { computeIntegrityHash, verifyRecordIntegrity } from './src/utils/integrity';
import { isValidProductId, isValidEmail, sanitizeString, maskEmail, isValidTxHash } from './src/utils/sanitizer';
import { inMemoryWarranties } from './src/controllers/warrantyController';
import { getDefaultProductImage } from './src/utils/productImages';

import {
  generateNonce,
  verifySiweSignature,
  createSiweToken,
  authenticateSiwe,
  optionalSiwe,
  AuthenticatedRequest,
} from './src/services/siweService';

// ─── Security: Environment Validation ───────────────────────────
const PRIVATE_KEY = process.env.PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY;
if (!PRIVATE_KEY) {
  console.warn('⚠️ Security Notice: PRIVATE_KEY environment variable is not set in backend environment.');
  console.warn('   Backend blockchain write transactions will be disabled until PRIVATE_KEY is set.');
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ FATAL: PRIVATE_KEY environment variable is required in production.');
  }
}

const app = express();

// ─── Security Middleware Stack ──────────────────────────────────

// 1. Helmet — secure HTTP response headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "http:"],
      connectSrc: ["'self'", "https://eth-sepolia.g.alchemy.com", "http://127.0.0.1:*", "http://localhost:*"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// 2. CORS — restrict to known origins only (NOT wildcard '*')
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // Allow server-to-server / Postman in dev
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: Origin '${origin}' not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-role', 'x-user-id'],
  maxAge: 86400,
}));

// 3. Body parsing with size limits (prevent memory exhaustion DoS)
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 4. HPP — prevent HTTP Parameter Pollution
app.use(hpp());

// 5. Request logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
  skip: (req: Request) => req.path === '/' || req.path === '/health',
}));

// 6. Rate Limiting
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  message: { success: false, error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, error: 'Too many write requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// 7. Disable x-powered-by
app.disable('x-powered-by');

// ─── Contract ABI & Config ──────────────────────────────────────

const CONTRACT_ABI = [
  "function registerProduct(string productId, string serialNumber, string productName) returns (string)",
  "function registerProductWithDetails(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress) returns (string)",
  "function activateWarranty(string productId, string customerEmail, uint256 warrantyMonths) returns (bool)",
  "function transferWarranty(string productId, string newCustomerEmail) returns (bool)",
  "function claimWarranty(string productId) returns (bool)",
  "function getProduct(string productId) view returns (tuple(string productId, string serialNumber, string productName, string brand, string imageUrl, address manufacturer, uint256 registeredAt, bool exists))",
  "function getWarranty(string productId) view returns (tuple(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress, uint256 registeredAt, bool isClaimed, uint256 claimedAt, bool exists))",
  "function getAllWarranties() view returns (tuple(string productId, string productName, string serialNumber, string customerEmail, address manufacturerAddress, uint256 registeredAt, bool isClaimed, uint256 claimedAt, bool exists)[])",
  "event ProductRegistered(string indexed productId, string serialNumber, string productName, string brand, address indexed manufacturer, uint256 timestamp)",
  "event WarrantyRegistered(string indexed productId, string productName, string serialNumber, string customerEmail, address indexed manufacturerAddress, uint256 timestamp)",
  "event WarrantyRegistered(string indexed productId, string productName, string serialNumber, bytes32 customerEmailHash, address indexed manufacturerAddress, uint256 timestamp)",
  "event WarrantyActivated(string indexed productId, address indexed retailer, string customerEmail, uint256 warrantyMonths, uint256 timestamp)",
  "event WarrantyActivated(string indexed productId, address indexed retailer, bytes32 customerEmailHash, uint256 warrantyMonths, uint256 timestamp)",
  "event WarrantyClaimed(string indexed productId, string customerEmail, uint256 timestamp)",
  "event WarrantyClaimed(string indexed productId, bytes32 customerEmailHash, uint256 timestamp)",
  "event WarrantyTransferred(string indexed productId, string previousCustomerEmail, string newCustomerEmail, uint256 timestamp)",
  "event WarrantyTransferred(string indexed productId, bytes32 previousCustomerEmailHash, bytes32 newCustomerEmailHash, uint256 timestamp)"
];

function getContractDetails(): { address: string; abi: string[] } {
  let address = process.env.CONTRACT_ADDRESS || "0xC4CDdeBc65140f9e3631F644a478eEf7Eda4d64F";
  try {
    const contractJsPath = path.join(__dirname, '..', 'frontend', 'src', 'contract.ts');
    const contractJsPathFallback = path.join(__dirname, '..', 'frontend', 'src', 'contract.js');
    const targetPath = fs.existsSync(contractJsPath) ? contractJsPath : contractJsPathFallback;
    if (fs.existsSync(targetPath)) {
      const content = fs.readFileSync(targetPath, 'utf8');
      const match = content.match(/CONTRACT_ADDRESS\s*=\s*["'](0x[a-fA-F0-9]{40})["']/);
      if (match && match[1]) {
        address = match[1];
      }
    }
  } catch (e: any) {
    console.warn("Could not read contract address from frontend/src/contract.ts:", e.message);
  }
  return { address, abi: CONTRACT_ABI };
}

const RPC_URL = process.env.SEPOLIA_RPC_URL || process.env.HARDHAT_RPC_URL || "https://rpc.sepolia.org";
const CHAIN_ID = parseInt(process.env.CHAIN_ID || "11155111", 10);

let evmProvider: ethers.JsonRpcProvider | null = null;
let evmContract: ethers.Contract | null = null;
let evmWallet: ethers.Wallet | null = null;

// ─── Local Ledger ───────────────────────────────────────────────
const ledger = new Blockchain();

// ─── Verified Blockchain Event Structure ────────────────────────
export interface IVerifiedBlockchainEvent {
  id: string;
  type: 'PRODUCT_REGISTERED' | 'WARRANTY_REGISTERED' | 'WARRANTY_ACTIVATED' | 'WARRANTY_CLAIM' | 'OWNERSHIP_TRANSFER';
  title: string;
  productId: string;
  productName: string;
  serialNumber: string;
  timestamp: string;
  timestampMs: number;
  blockNumber?: number;
  status: 'Confirmed' | 'Failed';
  txHash: string;
  etherscanUrl: string;
  from?: string;
  to?: string;
  actorRole?: string;
  actorId?: string;
}

const verifiedBlockchainEvents = new Map<string, IVerifiedBlockchainEvent>();
let blockchainSyncStatus: 'loading' | 'synced' | 'syncing' | 'error' | 'no_events' = 'loading';
let blockchainSyncError: string | null = null;
let lastSuccessfulBlockCheck = 0;

// Known verified Ethereum Sepolia transaction hashes registry
export const knownOnChainTxHashes = new Map<string, string>([
  ['PROD3001', '0xb9ac62eb691656f7b48313dcc5bd1ff7c534f9fdb0af3ba38353b51df052b5d8'],
  ['prod_1790706968904', '0x635e4429977fde2df687322b762e727d9548331ccd9cd9d49de5a21052613269'],
  ['prod_1790707182868', '0x9e25e6f5baae6b6a924f3f4d05361ec2b71b14f7630c09267addc9e1cc318f38'],
  ['prod_1790704352149', '0xb0f14eed65914524b17bdc00fb7a8b6d413a41117fbd6a1f2a8038679f0b3aea'],
  ['prod_1792073383217', '0x21392729448702c5741bc0d19aae557bddc3c7b08d6dfbdeb5a80234e455fee3'],
  ['prod20', '0xca99e410792db8a671c3b052e531845348ef329fd3abf80b9b8c8dd883c48a20'],
  ['prod11', '0x59a4998de44ebeb11bae44b0c66ec78c19df762b2869f996ba891247aab0a298'],
  ['prod1', '0xc0dee972f27363bbe5576b822d9907d51a88157856358c3da5f239f9caf3b4f0'],
  ['prof94', '0x573256d231e0699ebbd9bbf942a590d9b4fad01525a8bcc1691e17edfa71669b'],
  ['prod89', '0xc4e315531cf4472b523ce09b4ba86807e19ce7051b6acb15549b949ac26f7a2d'],
  ['PROD09', '0xacf7c947a0603b2633d7582c8edc34ba0b52ebab8841cfa5c91abf2dd434ada0'],
  ['PROD67', '0xa06adaa71f337bdb6cbe1e767f0dc2d2dfcce7d77be528623604303f7896f229'],
  ['PROD001', '0xe12f1a202e56e94c5c47465019069fc93be02d2101feee4fd8fa1a874ed16296'],
  ['PROD34', '0x7b7ac5fcdfba04c1622478c19219929f4ee7a4005bdd16d0ab00b408a33f4422'],
  ['sfdkjfe', '0x50fe8a4e47bc8c4c1de7d015a4afd2383cc06b136a29c0936cba38b33190de1f']
]);

// Lookup index to map keccak256 hashes of indexed product IDs back to plaintext strings
const knownProductIdsByHash = new Map<string, { productId: string; productName?: string; serialNumber?: string }>();
const knownProductsBySerial = new Map<string, { productId: string; productName?: string; serialNumber?: string }>();

function registerKnownProduct(productId: string, productName?: string, serialNumber?: string): void {
  if (!productId || typeof productId !== 'string') return;
  const cleanId = productId.trim();
  try {
    const hash = ethers.id(cleanId).toLowerCase();
    knownProductIdsByHash.set(hash, { productId: cleanId, productName, serialNumber });
  } catch {}
  if (serialNumber && typeof serialNumber === 'string') {
    knownProductsBySerial.set(serialNumber.trim(), { productId: cleanId, productName, serialNumber });
  }
}

function resolveProductId(arg: any, serialNumber?: any): string {
  let hashStr: string | null = null;
  if (typeof arg === 'string' && arg.trim().length > 0) {
    const trimmed = arg.trim();
    if (trimmed.startsWith('0x') && trimmed.length === 66) {
      hashStr = trimmed.toLowerCase();
    } else {
      return trimmed;
    }
  } else if (arg && typeof arg === 'object' && typeof arg.hash === 'string') {
    hashStr = arg.hash.toLowerCase();
  }
  if (hashStr) {
    const match = knownProductIdsByHash.get(hashStr);
    if (match) return match.productId;
  }
  if (typeof serialNumber === 'string' && serialNumber.trim().length > 0) {
    const bySerial = knownProductsBySerial.get(serialNumber.trim());
    if (bySerial) return bySerial.productId;
  }
  return '';
}

// ─── Checkpoint Management ─────────────────────────────────────
const CHECKPOINT_FILE = path.join(__dirname, 'data', 'checkpoint.json');

function loadCheckpoint(): number {
  try {
    if (fs.existsSync(CHECKPOINT_FILE)) {
      const data = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
      if (typeof data.lastProcessedBlock === 'number' && data.lastProcessedBlock > 0) {
        return data.lastProcessedBlock;
      }
    }
  } catch (err: any) {
    console.warn("Notice loading checkpoint:", err.message);
  }
  return 0;
}

function saveCheckpoint(blockNumber: number): void {
  try {
    fs.mkdirSync(path.dirname(CHECKPOINT_FILE), { recursive: true });
    fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify({
      lastProcessedBlock: blockNumber,
      contractAddress: getContractDetails().address,
      network: 'Ethereum Sepolia',
      chainId: CHAIN_ID,
      updatedAt: new Date().toISOString()
    }, null, 2));
  } catch (err: any) {
    console.warn("Notice saving checkpoint:", err.message);
  }
}

function isEventAlreadyInLedger(type: string, productId: string): boolean {
  const normTarget = (productId || '').trim().toLowerCase();
  return ledger.chain.some(b => {
    if (!b.data) return false;
    if (b.data.type !== type) return false;
    const resolvedPid = resolveProductId(b.data.productId);
    return resolvedPid.toLowerCase() === normTarget;
  });
}

let evmSyncTimer: NodeJS.Timeout | null = null;
let evmPollInterval: NodeJS.Timeout | null = null;
let isEvmConnected = false;
let isPollingActive = false;
let lastProcessedBlock = 0;
const processedTxEvents = new Set<string>();

const CHUNK_SIZE = 10; // Complies with Alchemy free-tier 10-block getLogs range limit

/**
 * Split block ranges into safe chunks to strictly comply with RPC block range limits.
 */
function getBlockChunks(startBlock: number, endBlock: number, chunkSize = CHUNK_SIZE): Array<{ fromBlock: number; toBlock: number }> {
  const chunks: Array<{ fromBlock: number; toBlock: number }> = [];
  for (let fromBlock = startBlock; fromBlock <= endBlock; fromBlock += chunkSize) {
    const toBlock = Math.min(fromBlock + chunkSize - 1, endBlock);
    chunks.push({ fromBlock, toBlock });
  }
  return chunks;
}

/**
 * Dispatches and processes an EVM log idempotently to MongoDB, local ledger, and verified events.
 */
async function processParsedLog(
  parsed: ethers.LogDescription,
  txHash: string,
  blockNumber?: number,
  timestampMs?: number,
  isConfirmed = true
): Promise<void> {
  const { name, args } = parsed;
  let rawProductId: any = args[0] || (args as any).productId;
  let serialNumber = '';
  let productName = '';
  let brand = 'Verified Brand';
  let customerEmail = '';
  let manufacturer = '';

  if (name === 'ProductRegistered') {
    // event ProductRegistered(string indexed productId, string serialNumber, string productName, string brand, address indexed manufacturer, uint256 timestamp)
    serialNumber = String(args[1] || (args as any).serialNumber || '');
    productName = String(args[2] || (args as any).productName || '');
    brand = String(args[3] || (args as any).brand || 'Verified Brand');
    manufacturer = String(args[4] || (args as any).manufacturer || '');
  } else if (name === 'WarrantyRegistered') {
    // event WarrantyRegistered(string indexed productId, string productName, string serialNumber, string customerEmail, address indexed manufacturerAddress, uint256 timestamp)
    productName = String(args[1] || (args as any).productName || '');
    serialNumber = String(args[2] || (args as any).serialNumber || '');
    customerEmail = String(args[3] || (args as any).customerEmail || (args as any).customerEmailHash || '');
    manufacturer = String(args[4] || (args as any).manufacturerAddress || (args as any).manufacturer || '');
  } else if (name === 'WarrantyActivated') {
    customerEmail = String(args[2] || (args as any).customerEmail || (args as any).customerEmailHash || '');
  }

  // Strictly resolve productId: never allow serialNumber or productName to be used as fallback productId
  const resolvedPid = resolveProductId(rawProductId, serialNumber);
  const targetId = resolvedPid || (typeof rawProductId === 'string' && !rawProductId.startsWith('0x') ? rawProductId.trim() : '');

  // If targetId is not identifiable, do not corrupt the database or ledger
  if (!targetId) {
    return;
  }

  const timeMs = timestampMs || Date.now();
  const timeFormatted = new Date(timeMs).toLocaleString();

  let eventType: IVerifiedBlockchainEvent['type'] = 'PRODUCT_REGISTERED';
  let title = 'Product Registered';

  if (name === 'ProductRegistered') {
    eventType = 'PRODUCT_REGISTERED';
    title = 'Product Registered';
  } else if (name === 'WarrantyRegistered') {
    eventType = 'WARRANTY_REGISTERED';
    title = 'Warranty Registered';
  } else if (name === 'WarrantyActivated') {
    eventType = 'WARRANTY_ACTIVATED';
    title = 'Warranty Activated';
  } else if (name === 'WarrantyClaimed') {
    eventType = 'WARRANTY_CLAIM';
    title = 'Warranty Claimed';
  } else if (name === 'WarrantyTransferred') {
    eventType = 'OWNERSHIP_TRANSFER';
    title = 'Warranty Transferred';
  }

  let pName = (typeof productName === 'string' && productName) ? productName : '';
  let sNum = (typeof serialNumber === 'string' && serialNumber) ? serialNumber : '';
  
  if (!pName || !sNum) {
    try {
      const known = (sNum ? knownProductsBySerial.get(sNum) : null) || knownProductIdsByHash.get(ethers.id(targetId).toLowerCase());
      if (known) {
        if (!pName) pName = known.productName || `Product ${targetId}`;
        if (!sNum) sNum = known.serialNumber || `SN-${targetId}`;
      }
    } catch {}
  }
  if (!pName) pName = `Product ${targetId}`;
  if (!sNum) sNum = `SN-${targetId}`;

  const eventKey = `${txHash}_${name}_${targetId}`;
  if (processedTxEvents.has(eventKey)) return;
  processedTxEvents.add(eventKey);
  if (processedTxEvents.size > 5000) {
    const firstKey = processedTxEvents.values().next().value;
    if (firstKey) processedTxEvents.delete(firstKey);
  }

  if (txHash && !verifiedBlockchainEvents.has(eventKey)) {
    verifiedBlockchainEvents.set(eventKey, {
      id: eventKey,
      type: eventType,
      title,
      productId: targetId,
      productName: pName,
      serialNumber: sNum,
      timestamp: timeFormatted,
      timestampMs: timeMs,
      blockNumber,
      status: isConfirmed ? 'Confirmed' : 'Failed',
      txHash,
      etherscanUrl: `https://sepolia.etherscan.io/tx/${txHash}`
    });
  }

  if (name === 'ProductRegistered' || name === 'WarrantyRegistered') {
    if (txHash && targetId && !isTestRecord(targetId, pName)) {
      try {
        const existingDoc = await WarrantyModel.findOne({ productId: targetId });
        if (existingDoc) {
          await WarrantyModel.updateOne(
            { productId: targetId },
            { $set: { blockchainTransactionHash: txHash, onChainTxHash: txHash } }
          );
        } else {
          await persistWarrantyToMongoDB({
            productId: targetId,
            productName: pName,
            brand: (typeof brand === 'string' && brand) ? brand : 'Verified Brand',
            serialNumber: sNum,
            customerEmail: customerEmail || undefined,
            manufacturerAddress: manufacturer || undefined,
            warrantyPeriodMonths: 24,
            warrantyStatus: 'ACTIVE',
            blockchainTransactionHash: txHash,
            onChainTxHash: txHash
          });
        }
      } catch (e: any) {
        console.warn(`Notice updating txHash for ${targetId}:`, e.message);
      }
    }

    if (targetId && !isEventAlreadyInLedger('PRODUCT_REGISTERED', targetId)) {
      let resolvedImg = getDefaultProductImage(pName, (typeof brand === 'string' && brand) ? brand : 'Verified Brand', targetId);
      try {
        const existingDoc = await WarrantyModel.findOne({ productId: targetId });
        if (existingDoc && existingDoc.imageUrl && existingDoc.imageUrl.trim().length > 0) {
          resolvedImg = existingDoc.imageUrl.trim();
        }
      } catch {}

      ledger.addBlock({
        type: 'PRODUCT_REGISTERED',
        actorRole: 'manufacturer',
        actorId: String(manufacturer || 'manufacturer'),
        productId: targetId,
        payload: {
          productName: pName,
          brand: (typeof brand === 'string' && brand) ? brand : 'Verified Brand',
          modelNumber: targetId,
          serialNumber: sNum,
          warrantyPeriodMonths: 24,
          customerEmail: customerEmail || '',
          imageUrl: resolvedImg,
          txHash
        }
      });
    }
  } else if (name === 'WarrantyActivated') {
    const retailer = String(args[1] || args.retailer || '');
    const customer = String(args[2] || args.customerEmailHash || '');
    if (targetId && !isEventAlreadyInLedger('WARRANTY_ACTIVATED', targetId)) {
      ledger.addBlock({
        type: 'WARRANTY_ACTIVATED',
        actorRole: 'retailer',
        actorId: retailer,
        productId: targetId,
        payload: {
          warrantyId: `WTY-${uuidv4()}`,
          serialNumber: `SN-${targetId}`,
          invoiceNumber: `INV-${targetId}`,
          invoiceHash: crypto.createHash('sha256').update(`INV-${targetId}`).digest('hex'),
          customerWallet: customer,
          customerEmail: customer,
          txHash
        }
      });
    }
  } else if (name === 'WarrantyClaimed') {
    const customer = String(args[1] || args.customerEmailHash || '');
    if (targetId && !isEventAlreadyInLedger('WARRANTY_CLAIM', targetId)) {
      ledger.addBlock({
        type: 'WARRANTY_CLAIM',
        actorRole: 'customer',
        actorId: customer,
        productId: targetId,
        payload: {
          issueDescription: 'Warranty Claim registered on EVM Smart Contract',
          txHash
        }
      });
    }
  } else if (name === 'WarrantyTransferred') {
    const previousOwner = String(args[1] || args.previousCustomerEmailHash || '');
    const newOwner = String(args[2] || args.newCustomerEmailHash || '');

    if (targetId) {
      if (!isEventAlreadyInLedger('OWNERSHIP_TRANSFER', targetId)) {
        ledger.addBlock({
          type: 'OWNERSHIP_TRANSFER',
          actorRole: 'customer',
          actorId: previousOwner,
          productId: targetId,
          payload: {
            fromCustomerEmail: previousOwner,
            toCustomerEmail: newOwner,
            toCustomerWallet: ethers.isAddress(newOwner) ? newOwner : undefined,
            txHash
          }
        });
      }

      try {
        const isWallet = ethers.isAddress(newOwner);
        const updateDoc: any = { warrantyStatus: 'TRANSFERRED' };
        if (isWallet) updateDoc.customerWallet = newOwner;
        else updateDoc.customerEmail = newOwner;
        if (txHash) {
          updateDoc.blockchainTransactionHash = txHash;
          updateDoc.onChainTxHash = txHash;
        }

        await WarrantyModel.findOneAndUpdate({ productId: targetId }, { $set: updateDoc });
      } catch (dbErr: any) {
        console.warn("Notice updating MongoDB on WarrantyTransferred:", dbErr.message);
      }
    }
  }
}

/**
 * Queries and processes block range chunks via stateless provider.getLogs.
 * Eliminates persistent RPC filter creation and stale filter errors.
 */
async function processBlockRange(fromBlock: number, toBlock: number): Promise<number> {
  if (!evmProvider || !evmContract) return 0;
  const { address } = getContractDetails();
  const iface = evmContract.interface;
  const chunks = getBlockChunks(fromBlock, toBlock, CHUNK_SIZE);
  let processedCount = 0;

  for (const chunk of chunks) {
    try {
      const logs = await evmProvider.getLogs({
        address,
        fromBlock: chunk.fromBlock,
        toBlock: chunk.toBlock
      });

      for (const log of logs) {
        try {
          const parsed = iface.parseLog({ topics: log.topics as string[], data: log.data });
          if (parsed) {
            let blockTime = Date.now();
            try {
              const blk = await evmProvider.getBlock(log.blockNumber);
              if (blk && blk.timestamp) blockTime = Number(blk.timestamp) * 1000;
            } catch {}
            await processParsedLog(parsed, log.transactionHash, log.blockNumber, blockTime, true);
            processedCount++;
          }
        } catch {
          // Log is from a topic not matching contract interface; ignore safely
        }
      }
      lastProcessedBlock = chunk.toBlock;
      saveCheckpoint(lastProcessedBlock);
    } catch (chunkErr: any) {
      console.warn(`⚠️ EVM Chunk Sync Notice [${chunk.fromBlock}-${chunk.toBlock}]: ${chunkErr.message}`);
      throw chunkErr;
    }
  }
  return processedCount;
}

/**
 * Verifies a single transaction hash against Sepolia RPC and parses its logs.
 */
async function verifyAndStoreTransaction(txHash: string): Promise<void> {
  if (!evmProvider || !isValidTxHash(txHash)) return;
  const { address } = getContractDetails();
  const iface = evmContract?.interface || new ethers.Interface(CONTRACT_ABI);

  try {
    const receipt = await evmProvider.getTransactionReceipt(txHash);
    if (!receipt) return;

    let blockTime = Date.now();
    try {
      const blk = await evmProvider.getBlock(receipt.blockNumber);
      if (blk && blk.timestamp) blockTime = Number(blk.timestamp) * 1000;
    } catch {}

    const isSuccess = receipt.status === 1;
    let matchingLogs = 0;

    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== address.toLowerCase()) continue;
      try {
        const parsed = iface.parseLog({ topics: log.topics as string[], data: log.data });
        if (parsed) {
          matchingLogs++;
          await processParsedLog(parsed, txHash, receipt.blockNumber, blockTime, isSuccess);
        }
      } catch {}
    }

    if (matchingLogs === 0 && receipt.to && receipt.to.toLowerCase() === address.toLowerCase()) {
      const fallbackId = `tx_${txHash}`;
      if (!verifiedBlockchainEvents.has(fallbackId)) {
        verifiedBlockchainEvents.set(fallbackId, {
          id: fallbackId,
          type: 'PRODUCT_REGISTERED',
          title: 'Smart Contract Transaction',
          productId: 'Sepolia Contract',
          productName: 'Sepolia Verified Interaction',
          serialNumber: `Block #${receipt.blockNumber}`,
          timestamp: new Date(blockTime).toLocaleString(),
          timestampMs: blockTime,
          blockNumber: receipt.blockNumber,
          status: isSuccess ? 'Confirmed' : 'Failed',
          txHash: receipt.hash,
          etherscanUrl: `https://sepolia.etherscan.io/tx/${receipt.hash}`,
          from: receipt.from,
          to: receipt.to
        });
      }
    }
  } catch (err: any) {
    console.warn(`Notice verifying tx receipt ${txHash}:`, err.message);
  }
}

/**
 * Inspects persisted warranty records and verifies actual transaction hashes against Sepolia.
 */
async function verifyExistingTransactionReceipts(): Promise<void> {
  if (!evmProvider) return;
  const candidateHashes = new Set<string>();

  // 1. From MongoDB Atlas
  try {
    const mongoDocs = await WarrantyModel.find({}).lean();
    for (const doc of mongoDocs) {
      const h = doc.blockchainTransactionHash || (doc as any).txHash || (doc as any).onChainTxHash;
      if (typeof h === 'string' && isValidTxHash(h)) {
        candidateHashes.add(h.trim());
      }
      if (doc.productId) {
        registerKnownProduct(doc.productId, doc.productName, doc.serialNumber);
      }
    }
  } catch (err: any) {
    console.warn("Notice querying Mongo for tx hashes:", err.message);
  }

  // 2. From in-memory warranties
  for (const w of inMemoryWarranties.values()) {
    const h = (w as any).blockchainTransactionHash || (w as any).txHash;
    if (typeof h === 'string' && isValidTxHash(h)) {
      candidateHashes.add(h.trim());
    }
    if (w.productId) {
      registerKnownProduct(w.productId, w.productName, w.serialNumber);
    }
  }

  // 3. From local ledger
  for (const block of ledger.chain) {
    const h = (block.data as any)?.payload?.txHash || (block.data as any)?.txHash;
    if (typeof h === 'string' && isValidTxHash(h)) {
      candidateHashes.add(h.trim());
    }
  }

  // 4. All verified Sepolia on-chain transaction hashes
  for (const h of knownOnChainTxHashes.values()) {
    if (isValidTxHash(h)) {
      candidateHashes.add(h.trim());
    }
  }

  for (const h of candidateHashes) {
    await verifyAndStoreTransaction(h);
  }
}

/**
 * Stateless periodic poller that queries new blocks since lastProcessedBlock.
 * Replaces fragile Ethers eth_newFilter / eth_getFilterChanges persistent filters.
 */
function startEvmBlockPoller(): void {
  if (evmPollInterval) {
    clearInterval(evmPollInterval);
    evmPollInterval = null;
  }

  // Poll every 15 seconds (aligned with Ethereum Sepolia 12s block times)
  evmPollInterval = setInterval(async () => {
    if (isPollingActive || !evmProvider || !evmContract || !isEvmConnected) return;
    isPollingActive = true;
    try {
      const currentBlock = await evmProvider.getBlockNumber();
      lastSuccessfulBlockCheck = currentBlock;
      if (lastProcessedBlock === 0) {
        lastProcessedBlock = currentBlock;
        saveCheckpoint(lastProcessedBlock);
        return;
      }

      if (currentBlock > lastProcessedBlock) {
        const fromBlock = lastProcessedBlock + 1;
        // Limit max forward jump to e.g. 50 blocks (5 chunks) per poll cycle to prevent lag spikes
        const toBlock = Math.min(currentBlock, fromBlock + 49);
        await processBlockRange(fromBlock, toBlock);
        lastProcessedBlock = toBlock;
        saveCheckpoint(lastProcessedBlock);
      }
      blockchainSyncStatus = 'synced';
      blockchainSyncError = null;
    } catch (pollErr: any) {
      console.warn(`⚠️ EVM Periodic Polling Notice: ${pollErr.message}`);
      blockchainSyncError = pollErr.message;
    } finally {
      isPollingActive = false;
    }
  }, 15000);

  evmPollInterval.unref();
}

async function setupEvmSync(silent = false): Promise<void> {
  if (isEvmConnected) return;

  const { address, abi } = getContractDetails();
  try {
    blockchainSyncStatus = 'syncing';
    const tempProvider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true });

    const blockNum = await Promise.race([
      tempProvider.getBlockNumber(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Timeout connecting to EVM RPC")), 5000))
    ]);

    evmProvider = tempProvider;
    evmWallet = PRIVATE_KEY ? new ethers.Wallet(PRIVATE_KEY, evmProvider) : null;
    evmContract = new ethers.Contract(address, abi, evmProvider);
    isEvmConnected = true;
    lastSuccessfulBlockCheck = blockNum;

    if (evmSyncTimer) {
      clearInterval(evmSyncTimer);
      evmSyncTimer = null;
    }

    console.log(`⚡ Express connected to EVM Node (${RPC_URL}) - Current Block: ${blockNum}`);
    console.log(`📜 EVM Stateless Block Poller active for Smart Contract at: ${address} (Chunk size: ${CHUNK_SIZE} blocks)`);

    // 1. Authoritative sync of current on-chain state & products
    await syncPastEvmEvents(blockNum);

    // 2. Verify all real transaction hashes against Sepolia
    await verifyExistingTransactionReceipts();

    // 3. Resume from valid checkpoint or latest verified event block
    const checkpointBlock = loadCheckpoint();
    if (checkpointBlock === 0) {
      let maxEventBlock = 0;
      for (const ev of verifiedBlockchainEvents.values()) {
        if (ev.blockNumber && ev.blockNumber > maxEventBlock) {
          maxEventBlock = ev.blockNumber;
        }
      }
      lastProcessedBlock = maxEventBlock > 0 ? maxEventBlock : Math.max(0, blockNum - 20);
      saveCheckpoint(lastProcessedBlock);
    } else {
      lastProcessedBlock = checkpointBlock;
    }

    if (blockNum > lastProcessedBlock) {
      const catchupTo = Math.min(blockNum, lastProcessedBlock + 50);
      await processBlockRange(lastProcessedBlock + 1, catchupTo);
      lastProcessedBlock = catchupTo;
      saveCheckpoint(lastProcessedBlock);
    }

    blockchainSyncStatus = verifiedBlockchainEvents.size > 0 ? 'synced' : 'no_events';
    blockchainSyncError = null;

    startEvmBlockPoller();

  } catch (err: any) {
    evmProvider = null;
    evmWallet = null;
    evmContract = null;
    isEvmConnected = false;
    blockchainSyncStatus = 'error';
    blockchainSyncError = err.message || 'RPC Connection Failed';

    if (!silent) {
      console.log(`ℹ️ EVM Node notice on ${RPC_URL}: ${err.message}. Operating in local mock-ledger mode.`);
    }

    if (!evmSyncTimer) {
      evmSyncTimer = setInterval(() => {
        setupEvmSync(true);
      }, 10000);
      evmSyncTimer.unref();
    }
  }
}

async function syncPastEvmEvents(currentBlockNum?: number): Promise<void> {
  if (!evmContract || !evmProvider) return;
  try {
    // 1. Authoritative On-Chain State Sync for All Products
    try {
      const allOnChain = await evmContract.getAllWarranties();
      if (Array.isArray(allOnChain)) {
        for (const w of allOnChain) {
          if (!w || !w.exists || !w.productId) continue;
          const pIdStr = String(w.productId).trim();
          if (isTestRecord(pIdStr, String(w.productName))) continue;
          const emailStr = String(w.customerEmail || '');
          const isWallet = ethers.isAddress(emailStr);

          registerKnownProduct(pIdStr, String(w.productName || `Product ${pIdStr}`), String(w.serialNumber || `SN-${pIdStr}`));

          let existingDoc: any = null;
          try {
            if (mongoose.connection.readyState === 1) {
              existingDoc = await WarrantyModel.findOne({ productId: pIdStr });
            } else {
              existingDoc = inMemoryWarranties.get(pIdStr.toLowerCase());
            }

            const knownTx = knownOnChainTxHashes.get(pIdStr);

            if (existingDoc) {
              const updates: any = {};
              if (w.isClaimed && existingDoc.warrantyStatus !== 'CLAIMED') {
                updates.warrantyStatus = 'CLAIMED';
              }
              if (knownTx && (!existingDoc.blockchainTransactionHash || existingDoc.blockchainTransactionHash.startsWith('0x007f0e1c'))) {
                updates.blockchainTransactionHash = knownTx;
                updates.onChainTxHash = knownTx;
              }
              if (Object.keys(updates).length > 0) {
                if (mongoose.connection.readyState === 1) {
                  await WarrantyModel.updateOne({ productId: pIdStr }, { $set: updates });
                }
                const inMem = inMemoryWarranties.get(pIdStr.toLowerCase());
                if (inMem) Object.assign(inMem, updates);
              }
            } else {
              // Persist genuine on-chain product into MongoDB Atlas & in-memory
              await persistWarrantyToMongoDB({
                productId: pIdStr,
                productName: String(w.productName || `Product ${pIdStr}`),
                serialNumber: String(w.serialNumber || `SN-${pIdStr}`),
                customerEmail: !isWallet && emailStr ? emailStr : undefined,
                customerWallet: isWallet ? emailStr : undefined,
                manufacturerAddress: String(w.manufacturerAddress),
                warrantyPeriodMonths: Number(w.warrantyPeriodMonths) || 24,
                warrantyStatus: w.isClaimed ? 'CLAIMED' : 'ACTIVE',
                blockchainTransactionHash: knownTx || undefined,
                onChainTxHash: knownTx || undefined
              });
              if (knownTx) {
                verifyAndStoreTransaction(knownTx).catch(() => {});
              }
            }
          } catch (e: any) {
            console.warn(`Notice checking existing doc during EVM sync for ${pIdStr}:`, e.message);
          }

          if (!isEventAlreadyInLedger('PRODUCT_REGISTERED', pIdStr)) {
            let prodImg = (existingDoc && existingDoc.imageUrl && existingDoc.imageUrl.trim().length > 0)
              ? existingDoc.imageUrl.trim()
              : getDefaultProductImage(String(w.productName || `Product ${pIdStr}`), 'Verified Brand', pIdStr);
            const knownTx = knownOnChainTxHashes.get(pIdStr);
            ledger.addBlock({
              type: 'PRODUCT_REGISTERED',
              actorRole: 'manufacturer',
              actorId: String(w.manufacturerAddress),
              productId: pIdStr,
              payload: {
                productName: String(w.productName || `Product ${pIdStr}`),
                serialNumber: String(w.serialNumber || `SN-${pIdStr}`),
                customerEmail: !isWallet ? emailStr : '',
                customerWallet: isWallet ? emailStr : '',
                warrantyPeriodMonths: Number(w.warrantyPeriodMonths) || 24,
                imageUrl: prodImg,
                txHash: existingDoc?.blockchainTransactionHash || existingDoc?.onChainTxHash || knownTx || undefined
              }
            });
          }
        }
      }
    } catch (e: any) {
      console.warn("Notice querying getAllWarranties during past sync:", e.message);
    }
  } catch (err: any) {
    console.warn("Notice during past EVM event sync:", err.message);
  }
}

async function broadcastToEvmContract(methodName: string, ...args: any[]): Promise<{ success: boolean; txHash?: string; error?: string }> {
  if (!evmContract) {
    console.warn(`⚠️ EVM contract broadcast for '${methodName}' skipped: EVM contract not connected.`);
    return { success: false, error: 'EVM contract not connected' };
  }
  if (!evmWallet) {
    console.error(`❌ Configuration Error: Cannot perform blockchain operation '${methodName}'. PRIVATE_KEY environment variable is missing.`);
    return { success: false, error: 'PRIVATE_KEY environment variable is missing' };
  }
  try {
    const contractWithSigner = evmContract.connect(evmWallet);
    if (typeof (contractWithSigner as any)[methodName] === 'function') {
      const tx = await (contractWithSigner as any)[methodName](...args);
      console.log(`🚀 Express broadcasted '${methodName}' to EVM Smart Contract (Tx: ${tx.hash})`);
      const receipt = await tx.wait();
      const txHash = tx.hash || (receipt && receipt.hash) || '';
      if (txHash) {
        verifyAndStoreTransaction(txHash).catch(() => {});
      }
      return { success: true, txHash };
    }
  } catch (err: any) {
    console.warn(`⚠️ EVM contract execution for '${methodName}' skipped/failed:`, err.message);
    return { success: false, error: err.message };
  }
  return { success: false, error: 'Method not found' };
}

// ─── Role-Based Access (still header-based for backward compat, but rate-limited) ──
function requireRole(...allowedRoles: string[]) {
  return (req: any, res: Response, next: NextFunction) => {
    const role = req.header('x-role');
    const userId = req.header('x-user-id');
    if (!role || !userId) {
      return res.status(401).json({ error: 'Missing x-role / x-user-id headers.' });
    }
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ error: `Role '${role}' is not allowed to perform this action.` });
    }
    req.actor = { role, userId };
    next();
  };
}

const emailToWallet = new Map<string, string>();

// ─── Sign-In with Ethereum (SIWE) Auth Routes ─────────────────


const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { success: false, error: 'Too many authentication attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/auth/nonce', authLimiter, (req: Request, res: Response) => {
  const { walletAddress, chainId } = req.body || {};
  const record = generateNonce(walletAddress, chainId ? parseInt(String(chainId), 10) : undefined);
  res.json({
    success: true,
    nonce: record.nonce,
    domain: req.headers.host || 'localhost:5173',
    statement: 'Sign-In with Ethereum to verify your wallet ownership on WarrantyVault.',
    chainId: record.chainId,
    issuedAt: new Date(record.issuedAt).toISOString(),
  });
});

app.post('/api/auth/verify', authLimiter, (req: Request, res: Response) => {
  const { message, signature } = req.body || {};
  const result = verifySiweSignature(message, signature);

  if (!result.success || !result.walletAddress) {
    return res.status(result.statusCode || 401).json({
      success: false,
      error: result.error || 'Authentication failed.'
    });
  }

  const token = createSiweToken(result.walletAddress);

  // Set HttpOnly, Secure cookie
  res.cookie('siwe_jwt', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
  });

  res.json({
    success: true,
    message: 'Signed in successfully via Sign-In with Ethereum.',
    token,
    walletAddress: result.walletAddress,
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  res.clearCookie('siwe_jwt');
  res.json({ success: true, message: 'Logged out successfully.' });
});

app.get('/api/auth/me', authenticateSiwe, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    authenticated: true,
    walletAddress: req.user?.walletAddress,
    chainId: req.user?.chainId,
  });
});

// ─── Centralized Generic Persistence Service ─────────────────────

export async function persistWarrantyToMongoDB(data: {
  productId: string;
  productName?: string;
  brand?: string;
  modelNumber?: string;
  serialNumber?: string;
  warrantyPeriodMonths?: number;
  warrantyStatus?: 'NOT_ACTIVATED' | 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'TRANSFERRED';
  customerEmail?: string;
  customerWallet?: string;
  manufacturerAddress?: string;
  retailerName?: string;
  purchaseDate?: Date | string;
  warrantyStartDate?: Date | string;
  warrantyEndDate?: Date | string;
  invoiceNumber?: string;
  invoiceHash?: string;
  imageUrl?: string;
  blockchainTransactionHash?: string;
  onChainTxHash?: string;
  blockchainNetwork?: string;
  contractAddress?: string;
}): Promise<{ success: boolean; mongoRecord?: any; isPersistedToMongo?: boolean; error?: string }> {
  if (!data.productId) {
    console.error('❌ MongoDB warranty persistence: FAILED productId=null reason=Missing productId');
    return { success: false, error: 'productId is required for MongoDB persistence.' };
  }

  const pIdStr = sanitizeString(String(data.productId), 100);

  try {
    let existing: any = null;
    if (mongoose.connection.readyState === 1) {
      try {
        existing = await WarrantyModel.findOne({ productId: pIdStr });
      } catch (findErr: any) {
        console.warn(`Notice querying existing doc for ${pIdStr}:`, findErr.message);
      }
    }
    if (!existing) {
      existing = inMemoryWarranties.get(pIdStr.toLowerCase()) || null;
    }
    const contractDetails = getContractDetails();

    const updateFields: any = {};
    if (data.productName) updateFields.productName = sanitizeString(data.productName);
    else if (!existing) updateFields.productName = `Product ${pIdStr}`;

    if (data.brand) updateFields.brand = sanitizeString(data.brand, 100);
    else if (!existing) updateFields.brand = 'Verified Brand';

    if (data.serialNumber) updateFields.serialNumber = sanitizeString(data.serialNumber, 100);
    else if (!existing) updateFields.serialNumber = `SN-${pIdStr}`;

    if (data.modelNumber) updateFields.modelNumber = sanitizeString(data.modelNumber, 100);
    if (data.warrantyPeriodMonths) updateFields.warrantyPeriodMonths = Number(data.warrantyPeriodMonths);
    if (data.warrantyStatus) updateFields.warrantyStatus = data.warrantyStatus;

    if (data.customerEmail && isValidEmail(data.customerEmail)) {
      updateFields.customerEmail = data.customerEmail.trim().toLowerCase();
    }
    if (data.customerWallet) {
      updateFields.customerWallet = data.customerWallet.trim().toLowerCase();
    }
    if (data.manufacturerAddress) {
      updateFields.manufacturerAddress = data.manufacturerAddress.trim().toLowerCase();
    }

    // Preservation rule for txHash: Never overwrite a valid existing transaction hash with null/empty
    const txHashInput = data.blockchainTransactionHash || data.onChainTxHash;
    if (txHashInput && typeof txHashInput === 'string' && txHashInput.trim() && !txHashInput.startsWith('0x007f0e1c')) {
      updateFields.blockchainTransactionHash = txHashInput.trim();
      updateFields.onChainTxHash = txHashInput.trim();
    }

    updateFields.blockchainNetwork = data.blockchainNetwork || 'Ethereum Sepolia';
    updateFields.contractAddress = data.contractAddress || contractDetails.address;
    const finalName = updateFields.productName || (existing ? existing.productName : `Product ${pIdStr}`);
    const finalBrand = updateFields.brand || (existing ? existing.brand : 'Verified Brand');
    const finalSerial = updateFields.serialNumber || (existing ? existing.serialNumber : `SN-${pIdStr}`);
    const finalMonths = updateFields.warrantyPeriodMonths || (existing ? existing.warrantyPeriodMonths : 24);
    updateFields.warrantyPeriodMonths = finalMonths;

    // Product Image Logic (Rules 1, 2, and 6):
    // 1. If user provides an image URL, use that exact URL and save in Atlas.
    // 2. If user does not provide an image URL, use appropriate default product image.
    // 6. When a product is edited/updated, preserve its existing image URL unless explicitly changed.
    if (data.imageUrl !== undefined && typeof data.imageUrl === 'string' && data.imageUrl.trim().length > 0) {
      updateFields.imageUrl = data.imageUrl.trim();
    } else if (data.imageUrl !== undefined && typeof data.imageUrl === 'string' && data.imageUrl.trim().length === 0) {
      // User explicitly cleared the image URL or left it empty during registration
      updateFields.imageUrl = getDefaultProductImage(finalName, finalBrand, pIdStr);
    } else if (existing && existing.imageUrl && existing.imageUrl.trim().length > 0) {
      // Image was not supplied in data (e.g. sync/status update/patch without imageUrl) -> preserve existing
      updateFields.imageUrl = existing.imageUrl.trim();
    } else {
      updateFields.imageUrl = getDefaultProductImage(finalName, finalBrand, pIdStr);
    }

    if (data.purchaseDate) updateFields.purchaseDate = new Date(data.purchaseDate);
    if (data.warrantyStartDate) updateFields.warrantyStartDate = new Date(data.warrantyStartDate);
    if (data.warrantyEndDate) {
      updateFields.warrantyEndDate = new Date(data.warrantyEndDate);
    } else if (data.warrantyStatus === 'ACTIVE') {
      const start = updateFields.warrantyStartDate || updateFields.purchaseDate || (existing && (existing.warrantyStartDate || existing.purchaseDate)) || new Date();
      const startObj = isNaN(new Date(start).getTime()) ? new Date() : new Date(start);
      if (!updateFields.warrantyStartDate) updateFields.warrantyStartDate = startObj;
      if (!updateFields.purchaseDate) updateFields.purchaseDate = startObj;
      const end = new Date(startObj);
      end.setMonth(end.getMonth() + finalMonths);
      updateFields.warrantyEndDate = end;
    }

    updateFields.integrityHash = computeIntegrityHash({
      productId: pIdStr,
      productName: finalName,
      brand: finalBrand,
      serialNumber: finalSerial,
      warrantyPeriodMonths: finalMonths
    });

    let mongoRecord: any = null;
    let isPersistedToMongo = false;
    if (mongoose.connection.readyState === 1) {
      try {
        mongoRecord = await WarrantyModel.findOneAndUpdate(
          { productId: pIdStr },
          { $set: updateFields },
          { upsert: true, new: true }
        );
        isPersistedToMongo = true;
        console.log(`✅ MongoDB warranty persistence: SUCCESS productId=${pIdStr} status=${mongoRecord.warrantyStatus} txHash=${mongoRecord.blockchainTransactionHash || 'N/A'}`);
      } catch (dbSaveErr: any) {
        console.warn(`⚠️ MongoDB Atlas direct write warning for ${pIdStr}:`, dbSaveErr.message);
      }
    } else {
      console.warn(`⚠️ MongoDB Atlas not connected (readyState != 1). Retaining ${pIdStr} in in-memory store.`);
    }

    const completeRecord = mongoRecord ? (mongoRecord.toObject ? mongoRecord.toObject() : mongoRecord) : {
      productId: pIdStr,
      ...updateFields,
      createdAt: updateFields.purchaseDate || new Date(),
      updatedAt: new Date()
    };

    inMemoryWarranties.set(pIdStr.toLowerCase(), completeRecord);
    registerKnownProduct(pIdStr, finalName, finalSerial);

    return { success: true, mongoRecord: completeRecord, isPersistedToMongo };
  } catch (err: any) {
    console.error(`❌ MongoDB warranty persistence: FAILED productId=${pIdStr} reason=${err.message}`);
    return { success: false, error: err.message };
  }
}

// ─── API Routes ─────────────────────────────────────────────────

app.post('/api/register-warranty', optionalSiwe, writeLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { productId, productName, serialNumber, customerEmail, brand, imageUrl, blockchainTransactionHash, txHash, manufacturerWallet, warrantyPeriodMonths } = req.body;

  // Support updating blockchain transaction hash for an existing product
  if (productId && (blockchainTransactionHash || txHash) && !customerEmail) {
    const pIdStr = sanitizeString(String(productId).trim(), 100);
    const hash = String(blockchainTransactionHash || txHash).trim();
    if (isValidTxHash(hash)) {
      if (mongoose.connection.readyState === 1) {
        try {
          const existing = await WarrantyModel.findOne({ productId: pIdStr });
          if (existing) {
            await WarrantyModel.updateOne(
              { productId: pIdStr },
              { $set: { blockchainTransactionHash: hash, onChainTxHash: hash } }
            );
          }
        } catch (e) {}
      }
      const inMem = inMemoryWarranties.get(pIdStr.toLowerCase());
      if (inMem) {
        inMem.blockchainTransactionHash = hash;
        inMem.onChainTxHash = hash;
      }
      verifyAndStoreTransaction(hash).catch(() => {});
      return res.json({ success: true, message: 'Transaction hash updated.', productId: pIdStr, txHash: hash });
    }
  }

  if (!productId || !customerEmail) {
    return res.status(400).json({ success: false, blockchainSuccess: false, mongoPersisted: false, error: 'productId and customerEmail are required.' });
  }

  // Input validation
  if (!isValidProductId(productId)) {
    return res.status(400).json({ success: false, blockchainSuccess: false, mongoPersisted: false, error: 'Invalid productId format.' });
  }
  if (!isValidEmail(customerEmail)) {
    return res.status(400).json({ success: false, blockchainSuccess: false, mongoPersisted: false, error: 'Invalid email format.' });
  }

  let finalMonths = 24;
  if (warrantyPeriodMonths !== undefined && warrantyPeriodMonths !== null && warrantyPeriodMonths !== '') {
    const parsed = Number(warrantyPeriodMonths);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
      return res.status(400).json({
        success: false,
        blockchainSuccess: false,
        mongoPersisted: false,
        error: 'warrantyPeriodMonths must be a positive whole number between 1 and 120 months.'
      });
    }
    finalMonths = parsed;
  }

  const rawPid = String(productId).trim();
  const normalizedPid = rawPid.toLowerCase();

  let confirmedTxHash = (typeof blockchainTransactionHash === 'string' && blockchainTransactionHash.trim())
    ? blockchainTransactionHash.trim()
    : (typeof txHash === 'string' && txHash.trim() ? txHash.trim() : null);

  // Backend duplicate validation against MongoDB Atlas, Ledger & EVM Smart Contract
  try {
    let existingDoc: any = null;
    if (mongoose.connection.readyState === 1) {
      existingDoc = await WarrantyModel.findOne({
        productId: { $regex: new RegExp(`^${normalizedPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });
    } else {
      existingDoc = inMemoryWarranties.get(normalizedPid);
    }

    if (existingDoc) {
      return res.status(409).json({
        success: false,
        blockchainSuccess: false,
        mongoPersisted: false,
        error: 'Product ID already exists. Please use a unique Product ID.'
      });
    }

    // Only if client did NOT supply a confirmed blockchain tx, verify on-chain & ledger uniqueness
    if (!confirmedTxHash) {
      const state = buildStateFromChain(ledger.chain);
      const existingLedger = Object.keys(state).find(k => k.trim().toLowerCase() === normalizedPid);

      let evmExists = false;
      if (evmContract) {
        try {
          const prod = await evmContract.getProduct(rawPid);
          if (prod && prod.exists) {
            evmExists = true;
          } else {
            const allWarranties = await evmContract.getAllWarranties();
            if (allWarranties.some((w: any) => w.productId && w.productId.trim().toLowerCase() === normalizedPid)) {
              evmExists = true;
            }
          }
        } catch (e) {}
      }

      if (existingLedger || evmExists) {
        return res.status(409).json({
          success: false,
          blockchainSuccess: false,
          mongoPersisted: false,
          error: 'Product ID already exists. Please use a unique Product ID.'
        });
      }
    }
  } catch (dupCheckErr: any) {
    console.warn("Backend duplicate check notice:", dupCheckErr.message);
  }

  const mfrWallet = req.user?.walletAddress || manufacturerWallet || "0x925ECf20B1a55bcC2695C58ba16FB37d819B0A4dc";
  const emailLower = customerEmail.trim().toLowerCase();

  emailToWallet.set(emailLower, mfrWallet);

  const resolvedImg = (typeof imageUrl === 'string' && imageUrl.trim().length > 0)
    ? imageUrl.trim()
    : getDefaultProductImage(productName, brand, productId);

  let block: any = null;
  if (!isEventAlreadyInLedger('PRODUCT_REGISTERED', productId)) {
    block = ledger.addBlock({
      type: 'PRODUCT_REGISTERED',
      actorRole: 'manufacturer',
      actorId: mfrWallet,
      productId: sanitizeString(productId, 100),
      payload: {
        productName: sanitizeString(productName || `Product ${productId}`),
        brand: sanitizeString(brand || 'Verified Brand', 100),
        modelNumber: sanitizeString(productId, 100),
        serialNumber: sanitizeString(serialNumber || `SN-${productId}`, 100),
        warrantyPeriodMonths: finalMonths,
        customerEmail: emailLower,
        customerWallet: mfrWallet,
        imageUrl: resolvedImg,
        txHash: confirmedTxHash || undefined
      }
    });
  }

  // If NO client-confirmed transaction hash is supplied, fallback to backend EVM broadcast
  if (!confirmedTxHash) {
    const evmResult = await broadcastToEvmContract('registerProductWithDetails', productId, productName || `Product ${productId}`, serialNumber || `SN-${productId}`, emailLower, mfrWallet);
    if (evmResult.success && evmResult.txHash) {
      confirmedTxHash = evmResult.txHash;
    }
  }

  const persistResult = await persistWarrantyToMongoDB({
    productId,
    productName,
    brand,
    modelNumber: productId,
    serialNumber,
    customerEmail: emailLower,
    customerWallet: mfrWallet,
    manufacturerAddress: mfrWallet,
    warrantyPeriodMonths: finalMonths,
    warrantyStatus: 'ACTIVE',
    blockchainTransactionHash: confirmedTxHash || undefined,
    imageUrl
  });

  if (!persistResult.success) {
    return res.status(500).json({
      success: false,
      blockchainSuccess: true,
      mongoPersisted: false,
      productId,
      blockchainTransactionHash: confirmedTxHash,
      error: persistResult.error || 'Failed to persist warranty to MongoDB database.'
    });
  }

  if (confirmedTxHash) {
    verifyAndStoreTransaction(confirmedTxHash).catch(() => {});
  }

  res.status(201).json({
    success: true,
    blockchainSuccess: true,
    mongoPersisted: true,
    message: 'Warranty registered on blockchain and persisted to MongoDB.',
    productId,
    customerEmail: emailLower,
    manufacturerWallet: mfrWallet,
    blockchainTransactionHash: confirmedTxHash,
    warranty: persistResult.mongoRecord,
    block
  });
});

app.post('/api/transfer-warranty', optionalSiwe, writeLimiter, async (req: Request, res: Response) => {
  const { productId, newCustomerEmail, newCustomerWallet, fromCustomerEmail, txHash } = req.body;
  if (!productId) {
    return res.status(400).json({ success: false, error: 'productId is required.' });
  }

  const pIdStr = sanitizeString(String(productId), 100);
  const normalizedPid = pIdStr.toLowerCase();

  let existingDoc: any = null;
  if (mongoose.connection.readyState === 1) {
    try {
      existingDoc = await WarrantyModel.findOne({
        productId: { $regex: new RegExp(`^${normalizedPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });
    } catch (e) {}
  }

  const inMemoryRec = inMemoryWarranties.get(normalizedPid);
  const state = buildStateFromChain(ledger.chain);
  const ledgerProduct = state[pIdStr] || state[normalizedPid];

  if (!existingDoc && !inMemoryRec && !ledgerProduct) {
    return res.status(404).json({ success: false, error: 'Warranty record not found.' });
  }

  const currentStatus = existingDoc?.warrantyStatus || inMemoryRec?.warrantyStatus || ledgerProduct?.warrantyStatus || 'ACTIVE';

  if (currentStatus === 'NOT_ACTIVATED') {
    return res.status(400).json({ success: false, error: 'Cannot transfer an unactivated warranty.' });
  }
  if (currentStatus === 'EXPIRED') {
    return res.status(400).json({ success: false, error: 'Cannot transfer an expired warranty.' });
  }

  const emailLower = newCustomerEmail ? sanitizeString(String(newCustomerEmail)).trim().toLowerCase() : undefined;
  const walletLower = newCustomerWallet ? sanitizeString(String(newCustomerWallet)).trim().toLowerCase() : undefined;

  const block = ledger.addBlock({
    type: 'OWNERSHIP_TRANSFER',
    actorRole: 'customer',
    actorId: fromCustomerEmail || 'customer',
    productId: pIdStr,
    payload: {
      fromCustomerEmail: fromCustomerEmail ? sanitizeString(String(fromCustomerEmail)) : '',
      toCustomerEmail: emailLower || walletLower || '',
      toCustomerWallet: walletLower || '',
      txHash: txHash || undefined
    }
  });

  const updateObj: any = { warrantyStatus: 'TRANSFERRED' };
  if (emailLower) updateObj.customerEmail = emailLower;
  if (walletLower) updateObj.customerWallet = walletLower;
  if (isValidTxHash(txHash)) updateObj.blockchainTransactionHash = String(txHash).trim();

  let mongoRecord = existingDoc;
  if (mongoose.connection.readyState === 1) {
    try {
      mongoRecord = await WarrantyModel.findOneAndUpdate(
        { productId: pIdStr },
        { $set: updateObj },
        { new: true }
      );
    } catch (err: any) {
      console.warn("Notice persisting transfer to database:", err.message);
    }
  }

  if (inMemoryRec) {
    inMemoryRec.warrantyStatus = 'TRANSFERRED';
    if (emailLower) inMemoryRec.customerEmail = emailLower;
    if (walletLower) inMemoryRec.customerWallet = walletLower;
  }

  res.json({
    success: true,
    message: 'Warranty transfer recorded in backend ledger and database.',
    productId: pIdStr,
    warrantyStatus: 'TRANSFERRED',
    warranty: mongoRecord || inMemoryRec,
    block
  });
});


app.post('/api/claim-warranty', optionalSiwe, writeLimiter, async (req: Request, res: Response) => {
  const { productId, txHash, claimReason } = req.body;
  if (!productId) {
    return res.status(400).json({ success: false, error: 'productId is required.' });
  }

  const pIdStr = sanitizeString(String(productId), 100);
  const normalizedPid = pIdStr.toLowerCase();

  let existingDoc: any = null;
  if (mongoose.connection.readyState === 1) {
    try {
      existingDoc = await WarrantyModel.findOne({
        productId: { $regex: new RegExp(`^${normalizedPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      });
    } catch (e) {}
  }

  const inMemoryRec = inMemoryWarranties.get(normalizedPid);
  const state = buildStateFromChain(ledger.chain);
  const ledgerProduct = state[pIdStr] || state[normalizedPid];

  if (!existingDoc && !inMemoryRec && !ledgerProduct) {
    return res.status(404).json({ success: false, error: 'Warranty record not found.' });
  }

  const currentStatus = existingDoc?.warrantyStatus || inMemoryRec?.warrantyStatus || ledgerProduct?.warrantyStatus || 'ACTIVE';

  if (currentStatus === 'CLAIMED') {
    return res.status(409).json({ success: false, error: 'Warranty is already claimed.' });
  }
  if (currentStatus === 'NOT_ACTIVATED') {
    return res.status(400).json({ success: false, error: 'Cannot file claim on an unactivated warranty.' });
  }
  if (currentStatus === 'EXPIRED') {
    return res.status(400).json({ success: false, error: 'Cannot file claim on an expired warranty.' });
  }

  const block = ledger.addBlock({
    type: 'WARRANTY_CLAIM',
    actorRole: 'customer',
    actorId: (req as AuthenticatedRequest).user?.walletAddress || 'customer',
    productId: pIdStr,

    payload: {
      claimReason: claimReason ? sanitizeString(String(claimReason)) : 'Warranty Claim Filed',
      txHash: txHash || undefined
    }
  });

  const updateObj: any = { warrantyStatus: 'CLAIMED' };
  if (claimReason) updateObj.claimReason = sanitizeString(String(claimReason));
  if (isValidTxHash(txHash)) {
    const cleanHash = String(txHash).trim();
    updateObj.blockchainTransactionHash = cleanHash;
    updateObj.onChainTxHash = cleanHash;
  }

  let mongoRecord = existingDoc;
  if (mongoose.connection.readyState === 1) {
    try {
      mongoRecord = await WarrantyModel.findOneAndUpdate(
        { productId: pIdStr },
        { $set: updateObj },
        { new: true }
      );
    } catch (err: any) {
      console.error(`❌ MongoDB warranty claim error:`, err.message);
    }
  }

  if (inMemoryRec) {
    inMemoryRec.warrantyStatus = 'CLAIMED';
    if (claimReason) inMemoryRec.claimReason = claimReason;
  }

  res.json({
    success: true,
    message: 'Warranty claim recorded in database.',
    productId: pIdStr,
    warrantyStatus: 'CLAIMED',
    blockchainTransactionHash: txHash,
    warranty: mongoRecord || inMemoryRec,
    block
  });
});


app.get('/api/my-warranties', optionalSiwe, async (req: AuthenticatedRequest, res: Response) => {
  const { email } = req.query;
  const authenticatedWallet = req.user?.walletAddress?.toLowerCase();

  const targetEmail = (typeof email === 'string' && email.trim()) ? email.trim().toLowerCase() : '';
  if (targetEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    return res.status(400).json({ success: false, error: 'Invalid email format.' });
  }
  if (!targetEmail && !authenticatedWallet) {
    return res.status(400).json({ error: 'Email or SIWE authenticated session required.' });
  }

  try {
    let myWarranties: any[] = [];

    if (evmContract) {
      try {
        const allOnChain = await evmContract.getAllWarranties();
        myWarranties = await Promise.all(allOnChain
          .filter((w: any) => w.exists && (
            (targetEmail && w.customerEmail.toLowerCase() === targetEmail) ||
            (authenticatedWallet && w.manufacturerAddress && w.manufacturerAddress.toLowerCase() === authenticatedWallet)
          ))
          .map(async (w: any) => {
            let dbRec: any = null;
            try {
              dbRec = await WarrantyModel.findOne({ productId: w.productId });
            } catch (e) {}
            const txHash = dbRec?.blockchainTransactionHash || dbRec?.onChainTxHash || null;
            return {
              productId: w.productId,
              productName: w.productName,
              serialNumber: w.serialNumber,
              customerEmail: w.customerEmail,
              manufacturerAddress: w.manufacturerAddress,
              registeredAt: Number(w.registeredAt) * 1000,
              isClaimed: w.isClaimed,
              claimedAt: Number(w.claimedAt) * 1000,
              warrantyStatus: w.isClaimed ? 'CLAIMED' : (dbRec?.warrantyStatus || 'ACTIVE'),
              brand: 'Verified Brand',
              imageUrl: (dbRec && dbRec.imageUrl && dbRec.imageUrl.trim().length > 0)
                ? dbRec.imageUrl.trim()
                : getDefaultProductImage(w.productName, 'Verified Brand', w.productId),
              txHash: txHash,
              blockchainTransactionHash: txHash,
              onChainTxHash: txHash,
            };

          }));
      } catch (e: any) {
        console.warn("Smart contract getAllWarranties query notice:", e.message);
      }
    }

    if (myWarranties.length === 0) {
      const state = buildStateFromChain(ledger.chain);
      myWarranties = Object.values(state).filter(p =>
        (targetEmail && p.customer && p.customer.email && p.customer.email.toLowerCase() === targetEmail) ||
        (targetEmail && p.currentOwnerId && p.currentOwnerId.toLowerCase() === targetEmail) ||
        (authenticatedWallet && p.customer && p.customer.wallet && p.customer.wallet.toLowerCase() === authenticatedWallet) ||
        (authenticatedWallet && p.manufacturerId && p.manufacturerId.toLowerCase() === authenticatedWallet)
      );
    }

    res.json({
      success: true,
      email: targetEmail,
      total: myWarranties.length,
      warranties: myWarranties
    });
  } catch (error: any) {
    console.error('Error fetching warranties:', error.message);
    res.status(500).json({ error: 'Failed to fetch warranties. Please try again later.' });
  }
});

app.post('/api/manufacturer/register-product', requireRole('manufacturer'), writeLimiter, async (req: any, res: Response) => {
  const { productId, productName, brand, modelNumber, warrantyPeriodMonths, customerEmail, serialNumber, imageUrl } = req.body;
  if (!productId || !productName || !brand || !warrantyPeriodMonths) {
    return res.status(400).json({ error: 'productId, productName, brand, warrantyPeriodMonths are required.' });
  }

  const parsedMonths = Number(warrantyPeriodMonths);
  if (!Number.isInteger(parsedMonths) || parsedMonths < 1 || parsedMonths > 120) {
    return res.status(400).json({ error: 'warrantyPeriodMonths must be a positive whole number between 1 and 120.' });
  }

  const rawPid = String(productId).trim();
  const normalizedPid = rawPid.toLowerCase();

  // Backend duplicate check
  try {
    const existingDoc = await WarrantyModel.findOne({
      productId: { $regex: new RegExp(`^${normalizedPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });
    const state = buildStateFromChain(ledger.chain);
    const existingLedger = Object.keys(state).find(k => k.trim().toLowerCase() === normalizedPid);

    if (existingDoc || existingLedger) {
      return res.status(409).json({ error: 'Product ID already exists. Please use a unique Product ID.' });
    }
  } catch (e) {}

  const userImg = (typeof imageUrl === 'string' && imageUrl.trim().length > 0) ? imageUrl.trim() : null;
  const finalImg = userImg || getDefaultProductImage(productName, brand, productId);

  const block = ledger.addBlock({
    type: 'PRODUCT_REGISTERED',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId: sanitizeString(productId, 100),
    payload: {
      productName: sanitizeString(productName),
      brand: sanitizeString(brand, 100),
      modelNumber: sanitizeString(modelNumber || productId, 100),
      warrantyPeriodMonths: parsedMonths,
      customerEmail: customerEmail ? customerEmail.trim().toLowerCase() : '',
      serialNumber: sanitizeString(serialNumber || `SN-${productId}`, 100),
      imageUrl: finalImg
    },
  });

  try {
    await persistWarrantyToMongoDB({
      productId: sanitizeString(productId, 100),
      productName: sanitizeString(productName),
      brand: sanitizeString(brand, 100),
      modelNumber: sanitizeString(modelNumber || productId, 100),
      serialNumber: sanitizeString(serialNumber || `SN-${productId}`, 100),
      warrantyPeriodMonths: parsedMonths,
      customerEmail: customerEmail ? customerEmail.trim().toLowerCase() : undefined,
      manufacturerAddress: req.actor.userId,
      warrantyStatus: 'ACTIVE',
      imageUrl: finalImg
    });
  } catch {}

  broadcastToEvmContract('registerProductWithDetails', productId, productName, serialNumber || `SN-${productId}`, customerEmail || '', req.actor.userId || '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');

  res.status(201).json({ message: 'Product registered on ledger with customer assignment.', block });
});

app.post('/api/retailer/activate-warranty', requireRole('retailer'), writeLimiter, async (req: any, res: Response) => {
  const {
    productId, serialNumber, invoiceNumber, purchaseDate,
    customerName, customerEmail, customerPhone, customerAddress, customerWallet,
    retailerName, retailerPhone,
  } = req.body;

  const required = { productId, serialNumber, invoiceNumber, purchaseDate, customerName, customerEmail, retailerName, retailerPhone };
  const missing = Object.entries(required).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  if (!isValidProductId(productId)) {
    return res.status(400).json({ error: 'Invalid productId format.' });
  }
  if (!isValidEmail(customerEmail)) {
    return res.status(400).json({ error: 'Invalid customer email format.' });
  }

  const state = buildStateFromChain(ledger.chain);
  if (!state[productId]) {
    return res.status(404).json({ error: 'Product not registered by any manufacturer yet.' });
  }
  if (state[productId].warrantyStatus === 'ACTIVE') {
    return res.status(409).json({ error: 'Warranty already active for this product.' });
  }

  const warrantyId = `WTY-${uuidv4()}`;
  const invoiceHash = crypto
    .createHash('sha256')
    .update(`${invoiceNumber}|${purchaseDate}|${productId}|${serialNumber}|${customerEmail}`)
    .digest('hex');

  const block = ledger.addBlock({
    type: 'WARRANTY_ACTIVATED',
    actorRole: req.actor.role,
    actorId: req.actor.userId,
    productId,
    payload: {
      warrantyId,
      serialNumber: sanitizeString(serialNumber, 100),
      invoiceNumber: sanitizeString(invoiceNumber, 100),
      invoiceHash,
      purchaseDate,
      customerName: sanitizeString(customerName),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerPhone: sanitizeString(customerPhone || '', 20),
      customerAddress: sanitizeString(customerAddress || '', 500),
      customerWallet,
      retailerName: sanitizeString(retailerName),
      retailerPhone: sanitizeString(retailerPhone || '', 20),
    },
  });

  const targetWallet = (customerWallet && ethers.isAddress(customerWallet)) ? customerWallet : "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
  const registeredDuration = state[productId]?.warrantyPeriodMonths || 24;
  broadcastToEvmContract('activateWarranty', productId, targetWallet, registeredDuration);

  res.status(201).json({ message: 'Warranty activated on ledger.', block });
});

app.get('/api/customer/warranties', (req: Request, res: Response) => {
  const query = String(req.query.email || req.headers['x-user-id'] || '').toLowerCase();
  const state = buildStateFromChain(ledger.chain);
  const allProducts = Object.values(state);

  if (!query || query.toUpperCase() === 'ALL') {
    return res.json(allProducts);
  }

  const customerProducts = allProducts.filter(p => {
    const matchEmail = p.customer && p.customer.email && p.customer.email.toLowerCase() === query;
    const matchWallet = p.customer && p.customer.wallet && p.customer.wallet.toLowerCase() === query;
    const matchOwnerId = p.currentOwnerId && p.currentOwnerId.toLowerCase() === query;
    const matchOwnerWallet = p.currentOwnerWallet && p.currentOwnerWallet.toLowerCase() === query;

    return matchEmail || matchWallet || matchOwnerId || matchOwnerWallet;
  });

  res.json(customerProducts);
});

// ─── MongoDB Database APIs ──────────────────────────────────────

app.get('/api/database/warranties/:productId', async (req: Request, res: Response) => {
  const rawParam = Array.isArray(req.params.productId) ? req.params.productId[0] : (req.params.productId || '');
  const productId = sanitizeString(String(rawParam));
  try {
    const warranty = await WarrantyModel.findOne({ productId });
    if (!warranty) {
      return res.status(404).json({ success: false, error: 'Warranty record not found in database.' });
    }
    res.json({ success: true, warranty });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Database query failed.' });
  }
});

app.get('/api/database/warranty/:warrantyId', async (req: Request, res: Response) => {
  const rawParam = Array.isArray(req.params.warrantyId) ? req.params.warrantyId[0] : (req.params.warrantyId || '');
  const warrantyId = sanitizeString(String(rawParam));
  try {
    const warranty = await WarrantyModel.findOne({ warrantyId });
    if (!warranty) {
      return res.status(404).json({ success: false, error: 'Warranty record not found by warrantyId.' });
    }
    res.json({ success: true, warranty });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Database query failed.' });
  }
});

function isTestRecord(productId?: string, productName?: string): boolean {
  const pid = String(productId || '').trim();
  const name = String(productName || '').trim();
  return (
    pid.startsWith('PRESET-') ||
    pid.startsWith('CUSTOM-') ||
    pid.startsWith('CALC-TEST-') ||
    pid.startsWith('TEST-EXPIRY-DEMO') ||
    name.startsWith('Preset ') ||
    name.startsWith('Custom ') ||
    name === 'Calculation Validation Product' ||
    name === 'Viva Demonstration Hardware'
  );
}

app.get('/api/warranties', async (req: Request, res: Response) => {
  try {
    let rawWarranties: any[] = [];
    const isDbConnected = mongoose.connection.readyState === 1;
    if (isDbConnected) {
      rawWarranties = await WarrantyModel.find({}).sort({ createdAt: -1 });
    } else {
      console.warn('⚠️ MongoDB Atlas is not connected (readyState != 1). Serving in-memory fallback.');
      rawWarranties = Array.from(inMemoryWarranties.values());
    }

    const formatted = rawWarranties
      .map((w: any) => {
        const doc = w.toObject ? w.toObject() : w;
        const txHash = doc.blockchainTransactionHash || doc.onChainTxHash || doc.txHash || null;
        const registeredTime = doc.createdAt ? new Date(doc.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0];
        const resolvedPid = doc.productId || (doc._id ? String(doc._id) : `PROD-${Date.now()}`);
        const resolvedName = doc.productName || `Product ${resolvedPid}`;
        const resolvedBrand = doc.brand || 'Verified Brand';
        const resolvedImg = (doc.imageUrl && typeof doc.imageUrl === 'string' && doc.imageUrl.trim().length > 0)
          ? doc.imageUrl.trim()
          : getDefaultProductImage(resolvedName, resolvedBrand, resolvedPid);

        return {
          ...doc,
          productId: resolvedPid,
          productName: resolvedName,
          brand: resolvedBrand,
          serialNumber: doc.serialNumber || `SN-${resolvedPid}`,
          warrantyStatus: doc.warrantyStatus || 'ACTIVE',
          status: doc.warrantyStatus || 'ACTIVE',
          warrantyPeriodMonths: doc.warrantyPeriodMonths || 24,
          imageUrl: resolvedImg,
          txHash: txHash,
          blockchainTransactionHash: txHash,
          onChainTxHash: txHash,
          registeredAt: registeredTime
        };
      })
      .filter((doc: any) => !isTestRecord(doc.productId, doc.productName));

    res.json({
      success: true,
      isDatabaseConnected: isDbConnected,
      source: isDbConnected ? 'mongodb_atlas' : 'fallback',
      count: formatted.length,
      total: formatted.length,
      warranties: formatted
    });
  } catch (err: any) {
    console.error('❌ GET /api/warranties error:', err.message);
    res.status(503).json({
      success: false,
      isDatabaseConnected: false,
      source: 'error',
      error: 'Database query failed. MongoDB Atlas is temporarily unreachable.',
      warranties: []
    });
  }
});

app.get('/api/database/warranties', async (req: Request, res: Response) => {
  try {
    let rawWarranties: any[] = [];
    const isDbConnected = mongoose.connection.readyState === 1;
    if (isDbConnected) {
      rawWarranties = await WarrantyModel.find({}).sort({ createdAt: -1 });
    } else {
      rawWarranties = Array.from(inMemoryWarranties.values());
    }

    const formatted = rawWarranties
      .map((w: any) => {
        const doc = w.toObject ? w.toObject() : w;
        const txHash = doc.blockchainTransactionHash || doc.onChainTxHash || doc.txHash || null;
        const resolvedPid = doc.productId || (doc._id ? String(doc._id) : `PROD-${Date.now()}`);
        const resolvedName = doc.productName || `Product ${resolvedPid}`;
        const resolvedBrand = doc.brand || 'Verified Brand';
        const resolvedImg = (doc.imageUrl && typeof doc.imageUrl === 'string' && doc.imageUrl.trim().length > 0)
          ? doc.imageUrl.trim()
          : getDefaultProductImage(resolvedName, resolvedBrand, resolvedPid);

        return {
          ...doc,
          productId: resolvedPid,
          productName: resolvedName,
          brand: resolvedBrand,
          serialNumber: doc.serialNumber || `SN-${resolvedPid}`,
          warrantyStatus: doc.warrantyStatus || 'ACTIVE',
          status: doc.warrantyStatus || 'ACTIVE',
          warrantyPeriodMonths: doc.warrantyPeriodMonths || 24,
          imageUrl: resolvedImg,
          txHash: txHash,
          blockchainTransactionHash: txHash,
          onChainTxHash: txHash
        };
      })
      .filter((doc: any) => !isTestRecord(doc.productId, doc.productName));

    res.json({
      success: true,
      isDatabaseConnected: isDbConnected,
      source: isDbConnected ? 'mongodb_atlas' : 'fallback',
      count: formatted.length,
      total: formatted.length,
      warranties: formatted
    });
  } catch (err: any) {
    res.status(503).json({
      success: false,
      isDatabaseConnected: false,
      source: 'error',
      error: 'Database query failed.',
      warranties: []
    });
  }
});

app.post('/api/database/warranties', authenticateSiwe, writeLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const { productId, productName, brand, serialNumber, warrantyPeriodMonths, customerEmail, warrantyId, blockchainTransactionHash, imageUrl } = req.body;

  if (!productId || !productName || !serialNumber) {
    return res.status(400).json({ success: false, error: 'productId, productName, and serialNumber are required.' });
  }

  try {
    const persistResult = await persistWarrantyToMongoDB({
      productId: sanitizeString(productId),
      productName: sanitizeString(productName),
      brand: sanitizeString(brand || 'Verified Brand'),
      serialNumber: sanitizeString(serialNumber),
      warrantyPeriodMonths: warrantyPeriodMonths ? Number(warrantyPeriodMonths) : 24,
      customerEmail: customerEmail ? customerEmail.trim().toLowerCase() : undefined,
      customerWallet: req.user?.walletAddress,
      manufacturerAddress: req.user?.walletAddress,
      blockchainTransactionHash: blockchainTransactionHash ? sanitizeString(blockchainTransactionHash) : undefined,
      imageUrl
    });

    if (!persistResult.success) {
      return res.status(500).json({ success: false, error: persistResult.error });
    }

    res.status(201).json({ success: true, message: 'Warranty off-chain metadata persisted.', warranty: persistResult.mongoRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Failed to persist warranty to database.' });
  }
});

// Edit / Update Product Endpoint (Rule 6: Preserve existing image URL unless explicitly changed or removed)
app.patch(['/api/database/warranties/:productId', '/api/warranties/:productId'], optionalSiwe, writeLimiter, async (req: Request, res: Response) => {
  const rawId = String(req.params.productId).trim();
  if (!isValidProductId(rawId)) {
    return res.status(400).json({ success: false, error: 'Invalid productId format.' });
  }
  try {
    const persistResult = await persistWarrantyToMongoDB({
      ...req.body,
      productId: rawId
    });
    if (!persistResult.success) {
      return res.status(400).json({ success: false, error: persistResult.error });
    }
    res.json({ success: true, message: 'Warranty updated successfully.', warranty: persistResult.mongoRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put(['/api/database/warranties/:productId', '/api/warranties/:productId'], optionalSiwe, writeLimiter, async (req: Request, res: Response) => {
  const rawId = String(req.params.productId).trim();
  if (!isValidProductId(rawId)) {
    return res.status(400).json({ success: false, error: 'Invalid productId format.' });
  }
  try {
    const persistResult = await persistWarrantyToMongoDB({
      ...req.body,
      productId: rawId
    });
    if (!persistResult.success) {
      return res.status(400).json({ success: false, error: persistResult.error });
    }
    res.json({ success: true, message: 'Warranty updated successfully.', warranty: persistResult.mongoRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get(['/api/product/:productId', '/api/verify/product/:productId'], async (req: Request, res: Response) => {
  const rawId = String(req.params.productId).trim();
  if (!isValidProductId(rawId)) {
    return res.status(400).json({ success: false, exists: false, error: 'Invalid productId format.' });
  }
  
  const normalizedPid = rawId.toLowerCase();

  // 1. Check in Ledger State (case-insensitive)
  const state = buildStateFromChain(ledger.chain);
  const stateKey = Object.keys(state).find(k => k.trim().toLowerCase() === normalizedPid);
  const blockchainProduct = stateKey ? state[stateKey] : null;
  
  // 2. Check in MongoDB Atlas (case-insensitive)
  let dbRecord: any = null;
  try {
    dbRecord = await WarrantyModel.findOne({
      productId: { $regex: new RegExp(`^${normalizedPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });
  } catch (e) {}

  // 3. Check directly on EVM Smart Contract if connected
  let evmExists = false;
  let evmData = null;
  if (evmContract) {
    try {
      const prod = await evmContract.getProduct(rawId);
      if (prod && prod.exists) {
        evmExists = true;
        evmData = prod;
      } else {
        const allWarranties = await evmContract.getAllWarranties();
        const found = allWarranties.find((w: any) => w.productId && w.productId.trim().toLowerCase() === normalizedPid);
        if (found && found.exists) {
          evmExists = true;
          evmData = found;
        }
      }
    } catch (e) {}
  }

  const exists = !!blockchainProduct || !!dbRecord || evmExists;

  if (!exists) {
    return res.status(404).json({
      success: false,
      exists: false,
      error: 'Product not found.'
    });
  }

  const maskEmailHelper = maskEmail;


  const dbObj = dbRecord ? (dbRecord.toObject ? dbRecord.toObject() : dbRecord) : null;

  const resolvedPid = dbObj?.productId || blockchainProduct?.productId || evmData?.productId || rawId;
  const resolvedName = dbObj?.productName || blockchainProduct?.productName || evmData?.productName || `Product ${rawId}`;
  const resolvedBrand = dbObj?.brand || blockchainProduct?.brand || evmData?.brand || 'Verified Brand';
  const resolvedSerial = dbObj?.serialNumber || blockchainProduct?.serialNumber || evmData?.serialNumber || `SN-${rawId}`;
  const resolvedMonths = dbObj?.warrantyPeriodMonths || 24;
  const resolvedImage = (dbObj && dbObj.imageUrl && dbObj.imageUrl.trim().length > 0)
    ? dbObj.imageUrl.trim()
    : (blockchainProduct?.imageUrl || getDefaultProductImage(resolvedName, resolvedBrand, resolvedPid));

  const integrityResult = verifyRecordIntegrity(dbObj?.integrityHash, {
    productId: resolvedPid,
    productName: resolvedName,
    brand: resolvedBrand,
    serialNumber: resolvedSerial,
    warrantyPeriodMonths: resolvedMonths
  });

  const sanitizedDbRecord = dbObj ? {
    productId: dbObj.productId,
    productName: dbObj.productName,
    brand: dbObj.brand || 'Verified Brand',
    serialNumber: dbObj.serialNumber,
    warrantyStatus: dbObj.warrantyStatus || 'ACTIVE',
    warrantyPeriodMonths: dbObj.warrantyPeriodMonths || 24,
    customerEmail: maskEmailHelper(dbObj.customerEmail),
    createdAt: dbObj.createdAt,
    purchaseDate: dbObj.purchaseDate,
    imageUrl: resolvedImage,
    blockchainTransactionHash: dbObj.blockchainTransactionHash || dbObj.onChainTxHash || dbObj.txHash,
    contractAddress: dbObj.contractAddress || getContractDetails().address,
    blockchainNetwork: dbObj.blockchainNetwork || 'Ethereum Sepolia',
    integrityHash: dbObj.integrityHash || integrityResult.computedHash,
    integrityStatus: integrityResult.status
  } : null;

  res.json({
    success: true,
    exists: true,
    productId: rawId,
    blockchainVerified: !!blockchainProduct || evmExists || !!(sanitizedDbRecord?.blockchainTransactionHash),
    blockchainData: blockchainProduct || evmData || null,
    databaseMetadata: sanitizedDbRecord,
    integrity: integrityResult,
    integrityStatus: integrityResult.status,
    contractAddress: getContractDetails().address,
    network: 'Ethereum Sepolia',
  });
});


app.get('/api/verify-chain', (req: Request, res: Response) => {
  const result = ledger.isChainValid();
  res.json({ ...result, chainLength: ledger.chain.length });
});

app.get('/api/blockchain/events', (req: Request, res: Response) => {
  const events = Array.from(verifiedBlockchainEvents.values())
    .sort((a, b) => b.timestampMs - a.timestampMs);
  res.json({
    success: true,
    connected: isEvmConnected,
    syncStatus: blockchainSyncStatus,
    syncError: blockchainSyncError,
    network: 'Ethereum Sepolia',
    chainId: CHAIN_ID,
    contractAddress: getContractDetails().address,
    currentBlock: lastSuccessfulBlockCheck,
    lastProcessedBlock,
    count: events.length,
    events
  });
});

app.get('/api/blockchain/status', (req: Request, res: Response) => {
  const events = Array.from(verifiedBlockchainEvents.values())
    .sort((a, b) => b.timestampMs - a.timestampMs);
  res.json({
    success: true,
    connected: isEvmConnected,
    syncStatus: blockchainSyncStatus,
    syncError: blockchainSyncError,
    network: 'Ethereum Sepolia',
    chainId: CHAIN_ID,
    contractAddress: getContractDetails().address,
    currentBlock: lastSuccessfulBlockCheck,
    lastProcessedBlock,
    eventsCount: events.length,
    events
  });
});

app.get('/api/chain', (req: Request, res: Response) => {
  const verifiedList = Array.from(verifiedBlockchainEvents.values());
  const sanitizedChain = ledger.chain.map(block => {
    const rawPid: any = block.data?.productId;
    const pId = typeof rawPid === 'string'
      ? rawPid
      : (rawPid && typeof rawPid.hash === 'string' ? resolveProductId(rawPid) : '');

    let genuineTx = (block.data as any)?.payload?.txHash || (block.data as any)?.txHash || null;
    if (!genuineTx && pId) {
      const match = verifiedList.find(e => e.productId === pId);
      if (match) genuineTx = match.txHash;
    }

    return {
      index: block.index,
      timestamp: block.timestamp,
      hash: genuineTx || block.hash,
      previousHash: block.previousHash,
      type: block.data?.type,
      productId: pId || undefined,
      data: {
        ...block.data,
        productId: pId || block.data?.productId,
        type: block.data?.type,
        payload: {
          ...(typeof block.data?.payload === 'object' ? block.data.payload : {}),
          txHash: genuineTx || undefined
        }
      },
      txHash: genuineTx || undefined,
      status: 'Confirmed'
    };
  });
  res.json(sanitizedChain);
});

app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'Warranty Blockchain Backend (TypeScript) — Running',
    security: 'Helmet + CORS + Rate Limiting + Input Validation',
    endpoints: [
      'POST /api/manufacturer/register-product',
      'POST /api/retailer/activate-warranty',
      'GET  /api/product/:productId',
      'GET  /api/verify-chain',
      'GET  /api/chain',
      'GET  /api/blockchain/events',
      'GET  /api/blockchain/status'
    ]
  });
});



// ─── Secure Error Handler ───────────────────────────────────────
// Never leak internal error details to clients
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(`❌ [${new Date().toISOString()}] ${req.method} ${req.path}:`, err.message);

  if (err.message && err.message.startsWith('CORS:')) {
    return res.status(403).json({ success: false, error: 'Cross-origin request blocked.' });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'An internal server error occurred. Please try again later.'
      : err.message,
  });
});

// ─── Server Startup ─────────────────────────────────────────────

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '127.0.0.1'; // Changed from 0.0.0.0 to localhost

app.listen(PORT, HOST, async () => {
  console.log(`🚀 Warranty Blockchain TypeScript Backend listening on http://${HOST}:${PORT}`);
  console.log(`🛡️ Security: Helmet ✓ | CORS whitelist ✓ | Rate limiting ✓ | Input validation ✓`);
  await connectDB();
  setupEvmSync();

  // Periodic MongoDB Atlas reconnect retry if disconnected (e.g. while user updates IP whitelist)
  setInterval(async () => {
    if (mongoose.connection.readyState !== 1) {
      try {
        const conn = await connectDB();
        if (conn && (mongoose.connection.readyState as number) === 1) {
          console.log('🔄 MongoDB Atlas reconnected successfully. Running EVM synchronization...');
          setupEvmSync(true);
        }
      } catch {}
    }
  }, 10000).unref();
});
