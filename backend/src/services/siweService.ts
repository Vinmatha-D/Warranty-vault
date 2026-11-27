import crypto from 'crypto';
import { ethers } from 'ethers';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';

// ─── Environment Configuration ──────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || process.env.SIWE_JWT_SECRET || crypto.randomBytes(32).toString('hex');
const EXPECTED_CHAIN_ID = parseInt(process.env.CHAIN_ID || "11155111", 10);
const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes validity

export interface NonceRecord {
  nonce: string;
  walletAddress?: string;
  chainId: number;
  issuedAt: number;
  expiresAt: number;
}

export interface SiweUser {
  walletAddress: string;
  chainId: number;
}

export interface AuthenticatedRequest extends Request {
  user?: SiweUser;
}

// ─── Nonce Memory Store (Single-use, anti-replay) ───────────────
// Keyed by nonce string
const activeNonces = new Map<string, NonceRecord>();

// Periodic cleanup of expired nonces every 60 seconds
setInterval(() => {
  const now = Date.now();
  for (const [nonce, record] of activeNonces.entries()) {
    if (now > record.expiresAt) {
      activeNonces.delete(nonce);
    }
  }
}, 60000).unref();

/**
 * Generate a cryptographically secure random 32-character hex nonce.
 */
export function generateNonce(walletAddress?: string, chainId?: number): NonceRecord {
  const nonce = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const record: NonceRecord = {
    nonce,
    walletAddress: walletAddress ? walletAddress.toLowerCase() : undefined,
    chainId: chainId || EXPECTED_CHAIN_ID,
    issuedAt: now,
    expiresAt: now + NONCE_TTL_MS,
  };

  activeNonces.set(nonce, record);
  return record;
}

/**
 * Parse an EIP-4361 SIWE message into a structured key-value map.
 */
export function parseSiweMessage(message: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  const lines = message.split('\n');

  // Line 0: ${domain} wants you to sign in with your Ethereum account:
  if (lines[0]) {
    const domainMatch = lines[0].match(/^(.+?)\s+wants you to sign in with your Ethereum account:/i);
    if (domainMatch) parsed.domain = domainMatch[1];
  }

  // Line 1: ${address}
  if (lines[1]) {
    parsed.address = lines[1].trim();
  }

  // Parse remaining key-value lines
  for (let i = 2; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.substring(0, colonIdx).trim().toLowerCase();
      const val = line.substring(colonIdx + 1).trim();
      if (key === 'uri') parsed.uri = val;
      else if (key === 'version') parsed.version = val;
      else if (key === 'chain id') parsed.chainId = val;
      else if (key === 'nonce') parsed.nonce = val;
      else if (key === 'issued at') parsed.issuedAt = val;
      else if (key === 'expiration time') parsed.expirationTime = val;
    } else if (!parsed.statement && line.length > 0 && !line.includes(':')) {
      parsed.statement = line;
    }
  }

  return parsed;
}

/**
 * Verify a SIWE signature & message according to EIP-4361 specifications.
 * Enforces single-use nonces, chain ID validation, and signer address equality.
 */
export function verifySiweSignature(
  message: string,
  signature: string
): { success: boolean; walletAddress?: string; error?: string; statusCode?: number } {
  if (!message || !signature) {
    return { success: false, error: 'Both message and signature are required.', statusCode: 400 };
  }

  // 1. Parse SIWE message fields
  const parsed = parseSiweMessage(message);
  const { address: messageAddress, nonce, chainId: messageChainId, issuedAt } = parsed;

  if (!nonce) {
    return { success: false, error: 'SIWE message is missing a valid nonce.', statusCode: 400 };
  }
  if (!messageAddress || !ethers.isAddress(messageAddress)) {
    return { success: false, error: 'SIWE message is missing a valid Ethereum wallet address.', statusCode: 400 };
  }

  // 2. Validate & Consume Nonce (Single-Use Anti-Replay Security)
  const storedRecord = activeNonces.get(nonce);
  
  // IMMEDIATELY DELETE THE NONCE TO PREVENT REPLAY ATTACKS
  activeNonces.delete(nonce);

  if (!storedRecord) {
    return {
      success: false,
      error: 'Invalid or consumed nonce. Signature replay rejected.',
      statusCode: 401
    };
  }

  if (Date.now() > storedRecord.expiresAt) {
    return { success: false, error: 'Authentication nonce has expired. Please request a new nonce.', statusCode: 401 };
  }

  // 3. Validate Chain ID (Prevent cross-chain replay)
  const chainIdNum = parseInt(messageChainId || '0', 10);
  const targetChainId = EXPECTED_CHAIN_ID;
  
  // Allow configured Sepolia (11155111) or local dev chain (31337)
  if (chainIdNum !== targetChainId && chainIdNum !== 31337 && targetChainId !== 31337) {
    return {
      success: false,
      error: `Invalid Chain ID ${chainIdNum}. Authentication expected network Chain ID ${targetChainId}.`,
      statusCode: 400
    };
  }

  // 4. Validate Message Freshness
  if (issuedAt) {
    const issuedTime = new Date(issuedAt).getTime();
    if (isNaN(issuedTime) || Date.now() - issuedTime > 10 * 60 * 1000) {
      return { success: false, error: 'SIWE message timestamp is stale or invalid.', statusCode: 400 };
    }
  }

  // 5. Cryptographically derive signer address using Ethers.js
  let recoveredAddress: string;
  try {
    recoveredAddress = ethers.verifyMessage(message, signature);
  } catch (err: any) {
    return { success: false, error: 'Cryptographic signature verification failed: Invalid signature format.', statusCode: 401 };
  }

  // 6. Compare verified signer address with the claimed address in the SIWE message
  const normalizedSigner = ethers.getAddress(recoveredAddress);
  const normalizedClaimed = ethers.getAddress(messageAddress);

  if (normalizedSigner !== normalizedClaimed) {
    return {
      success: false,
      error: 'Signer address mismatch. The wallet that signed the message does not match the claimed address.',
      statusCode: 401
    };
  }

  return {
    success: true,
    walletAddress: normalizedSigner,
  };
}

/**
 * Issue a JWT session token for an authenticated wallet address.
 */
export function createSiweToken(walletAddress: string, chainId = EXPECTED_CHAIN_ID): string {
  const normalized = ethers.getAddress(walletAddress);
  return jwt.sign(
    { walletAddress: normalized, chainId },
    JWT_SECRET,
    { expiresIn: '24h', issuer: 'warrantyvault-siwe', audience: 'warrantyvault-client' }
  );
}

/**
 * Verify a JWT session token and return the authenticated wallet identity.
 */
export function verifySiweToken(token: string): SiweUser | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'warrantyvault-siwe',
      audience: 'warrantyvault-client'
    }) as any;

    if (decoded && decoded.walletAddress && ethers.isAddress(decoded.walletAddress)) {
      return {
        walletAddress: ethers.getAddress(decoded.walletAddress),
        chainId: decoded.chainId || EXPECTED_CHAIN_ID,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Express Middleware: Require SIWE Authentication.
 * Checks HttpOnly Cookie `siwe_jwt` or `Authorization: Bearer <token>` header.
 */
export function authenticateSiwe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  let token: string | undefined;

  // 1. Check Cookies (siwe_jwt)
  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';').reduce((acc: Record<string, string>, c) => {
      const [k, v] = c.trim().split('=');
      if (k && v) acc[k] = decodeURIComponent(v);
      return acc;
    }, {});
    token = cookies['siwe_jwt'];
  }

  // 2. Fallback to Authorization Header (Bearer <token>)
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in with your MetaMask wallet.',
    });
  }

  const user = verifySiweToken(token);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired session. Please sign in again.',
    });
  }

  req.user = user;
  next();
}

/**
 * Express Middleware: Optional SIWE Authentication.
 * Attaches req.user if a valid session exists, but allows request to proceed if unauthenticated.
 */
export function optionalSiwe(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  let token: string | undefined;

  if (req.headers.cookie) {
    const cookies = req.headers.cookie.split(';').reduce((acc: Record<string, string>, c) => {
      const [k, v] = c.trim().split('=');
      if (k && v) acc[k] = decodeURIComponent(v);
      return acc;
    }, {});
    token = cookies['siwe_jwt'];
  }

  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    const user = verifySiweToken(token);
    if (user) {
      req.user = user;
    }
  }

  next();
}
