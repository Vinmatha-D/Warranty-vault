import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import morgan from 'morgan';
import hpp from 'hpp';
import express, { Application, Request, Response, NextFunction } from 'express';

// ─── Environment Validation ────────────────────────────────────

/**
 * Validate that all required environment variables are set.
 * Fails hard in production; warns in development.
 */
export function validateEnvironment(): void {
  const required: Record<string, string | undefined> = {
    PRIVATE_KEY: process.env.PRIVATE_KEY,
    JWT_SECRET: process.env.JWT_SECRET,
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    const msg = `⚠️ Missing required environment variables: ${missing.join(', ')}`;
    if (process.env.NODE_ENV === 'production') {
      console.error(`❌ FATAL: ${msg}`);
      process.exit(1);
    } else {
      console.warn(`${msg} — backend running in dev mode with read-only/unauthenticated defaults`);
    }
  }
}

// ─── CORS Configuration ────────────────────────────────────────

export function configureCors(): cors.CorsOptions {
  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map(origin => origin.trim());

  return {
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman in dev)
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(new Error(`CORS: Origin '${origin}' is not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    maxAge: 86400, // Cache preflight for 24 hours
  };
}

// ─── Rate Limiting ──────────────────────────────────────────────

/**
 * General API rate limiter — 100 requests per 15 minutes per IP.
 */
export const apiRateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  message: {
    success: false,
    error: 'Too many requests from this IP address. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Strict rate limiter for authentication endpoints — 10 attempts per 15 minutes.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    error: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter for write operations (register, activate, claim) — 30 per 15 minutes.
 */
export const writeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    success: false,
    error: 'Too many write requests. Please slow down.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Apply All Security Middleware ──────────────────────────────

/**
 * Apply all security middleware to an Express application.
 * Call this once during app initialization.
 */
export function applySecurityMiddleware(app: Application): void {
  // 1. Helmet — sets secure HTTP headers (CSP, HSTS, X-Frame-Options, etc.)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https://images.unsplash.com"],
        connectSrc: ["'self'", "https://eth-sepolia.g.alchemy.com", "http://127.0.0.1:*", "http://localhost:*"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false, // Allow loading images from unsplash
  }));

  // 2. CORS — restrict to allowed origins only
  app.use(cors(configureCors()));

  // 3. Body parsing with size limits (prevents memory exhaustion DoS)
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // 4. HPP — prevent HTTP Parameter Pollution
  app.use(hpp());

  // 5. Request logging (use 'combined' format in production for full details)
  const logFormat = process.env.NODE_ENV === 'production' ? 'combined' : 'dev';
  app.use(morgan(logFormat, {
    // Skip logging for health checks to reduce noise
    skip: (req: Request) => req.path === '/health' || req.path === '/',
  }));

  // 6. General API rate limiting
  app.use('/api/', apiRateLimiter);

  // 7. Disable x-powered-by header (already done by helmet, but explicit)
  app.disable('x-powered-by');

  // 8. Trust proxy if behind a reverse proxy (nginx, load balancer)
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }
}

// ─── Secure Error Handler ───────────────────────────────────────

/**
 * Global error handler that never leaks internal details to clients.
 * Logs the full error server-side, returns a generic message to the client.
 */
export function secureErrorHandler(err: any, req: Request, res: Response, next: NextFunction): void {
  // Log full error details server-side
  console.error(`❌ [${new Date().toISOString()}] ${req.method} ${req.path}:`, {
    message: err.message,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
    ip: req.ip,
    userId: (req as any).actor?.userId,
  });

  // CORS error
  if (err.message && err.message.startsWith('CORS:')) {
    res.status(403).json({
      success: false,
      error: 'Cross-origin request blocked.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Validation errors (from Zod or other validators)
  if (err.name === 'ZodError') {
    res.status(400).json({
      success: false,
      error: 'Request validation failed.',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Default: return generic error (never expose internals)
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    success: false,
    error: statusCode === 500
      ? 'An internal server error occurred. Please try again later.'
      : err.message || 'Request failed.',
    timestamp: new Date().toISOString(),
  });
}
