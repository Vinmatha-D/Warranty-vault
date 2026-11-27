import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

// ─── Configuration ───────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('❌ FATAL: JWT_SECRET environment variable is required for security.');
  console.error('   Generate one with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"');
  // In development, fall back to a warning; in production, crash.
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const SALT_ROUNDS = 12;

// Use the env JWT_SECRET or a dev-only fallback (NEVER use fallback in production)
const getSecret = (): string => {
  return JWT_SECRET || 'DEV_ONLY_INSECURE_SECRET_REPLACE_IN_PRODUCTION';
};

// ─── Interfaces ──────────────────────────────────────────────────
export interface JwtPayload {
  userId: string;
  email: string;
  role: 'manufacturer' | 'retailer' | 'service_center' | 'customer' | 'admin';
  walletAddress?: string;
}

export interface AuthenticatedRequest extends Request {
  actor?: {
    userId: string;
    email: string;
    role: 'manufacturer' | 'retailer' | 'service_center' | 'customer' | 'admin';
    walletAddress?: string;
  };
}

// ─── Token Utilities ─────────────────────────────────────────────

/**
 * Generate a JWT token for a verified user.
 */
export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, getSecret(), {
    expiresIn: (JWT_EXPIRES_IN as any),
    issuer: 'warranty-guarantee-api',
    audience: 'warranty-guarantee-client',
  });
}

/**
 * Verify and decode a JWT token.
 */
export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, getSecret(), {
    issuer: 'warranty-guarantee-api',
    audience: 'warranty-guarantee-client',
  }) as JwtPayload;
}

// ─── Password Utilities ─────────────────────────────────────────

/**
 * Hash a password using bcrypt with configured salt rounds.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcryptjs.hash(password, SALT_ROUNDS);
}

/**
 * Compare a plain-text password against a bcrypt hash.
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(password, hash);
}

// ─── Authentication Middleware ───────────────────────────────────

/**
 * Middleware that verifies the JWT token from the Authorization header.
 * Attaches `req.actor` with verified user identity.
 * 
 * Usage:
 *   app.post('/api/protected', authenticate, (req, res) => { ... });
 */
export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please provide a valid Bearer token.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);
    req.actor = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      walletAddress: decoded.walletAddress,
    };
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Invalid authentication token.',
    });
  }
}

/**
 * Middleware that enforces role-based access control.
 * Must be used AFTER `authenticate` middleware.
 * 
 * Usage:
 *   app.post('/api/admin/action', authenticate, requireRole('admin'), handler);
 *   app.post('/api/manage', authenticate, requireRole('manufacturer', 'admin'), handler);
 */
export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.actor) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required before role authorization.',
      });
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.actor.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Role '${req.actor.role}' is not authorized. Required: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
}

/**
 * Optional authentication — attaches actor if token is present, but doesn't block.
 * Useful for endpoints that work for both authenticated and anonymous users.
 */
export function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = verifyToken(token);
      req.actor = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        walletAddress: decoded.walletAddress,
      };
    } catch {
      // Token invalid or expired — continue without auth (don't block)
    }
  }

  next();
}
