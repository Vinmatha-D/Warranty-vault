import { Router, Request, Response } from 'express';
import { AuthController } from '../controllers/authController';
import { authenticate } from '../middleware/authMiddleware';
import { authRateLimiter } from '../middleware/security';
import { validateBody, loginSchema, signupSchema } from '../middleware/validation';
import {
  generateNonce,
  verifySiweSignature,
  createSiweToken,
  authenticateSiwe,
  AuthenticatedRequest,
} from '../services/siweService';

const router = Router();

// ─── Password / Admin Auth Endpoints ──────────────────────────────
router.post('/signup', authRateLimiter, validateBody(signupSchema), AuthController.signup);
router.post('/login', authRateLimiter, validateBody(loginSchema), AuthController.login);
router.get('/me', authenticate, AuthController.getProfile);

// ─── Sign-In with Ethereum (SIWE) Endpoints ───────────────────────

/**
 * POST /api/auth/nonce
 * Generate an EIP-4361 cryptographically secure single-use nonce for wallet sign-in.
 */
router.post('/nonce', authRateLimiter, (req: Request, res: Response) => {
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

/**
 * POST /api/auth/verify
 * Cryptographically verify SIWE EIP-4361 signature and issue JWT session.
 */
router.post('/verify', authRateLimiter, (req: Request, res: Response) => {
  const { message, signature } = req.body || {};
  const result = verifySiweSignature(message, signature);

  if (!result.success || !result.walletAddress) {
    return res.status(result.statusCode || 401).json({
      success: false,
      error: result.error || 'Authentication failed.',
    });
  }

  const token = createSiweToken(result.walletAddress);

  // Set HttpOnly Cookie
  res.cookie('siwe_jwt', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.json({
    success: true,
    message: 'Signed in successfully via Sign-In with Ethereum.',
    token,
    walletAddress: result.walletAddress,
  });
});

/**
 * POST /api/auth/logout
 * Invalidate session and clear auth cookie.
 */
router.post('/logout', (req: Request, res: Response) => {
  res.clearCookie('siwe_jwt');
  res.json({ success: true, message: 'Logged out successfully.' });
});

/**
 * GET /api/auth/siwe/me
 * Check current SIWE wallet session status.
 */
router.get('/siwe/me', authenticateSiwe, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    authenticated: true,
    walletAddress: req.user?.walletAddress,
    chainId: req.user?.chainId,
  });
});

export default router;
