import express, { Application, Request, Response } from 'express';
import warrantyRoutes from './routes/warrantyRoutes';
import verificationRoutes from './routes/verificationRoutes';
import adminRoutes from './routes/adminRoutes';
import authRoutes from './routes/authRoutes';
import { applySecurityMiddleware, secureErrorHandler, validateEnvironment } from './middleware/security';

// Validate environment variables on startup
validateEnvironment();

const app: Application = express();

// ─── Apply Security Middleware ──────────────────────────────────
// Applies: helmet, CORS whitelist, body size limits, HPP, morgan logging,
//          rate limiting, and disables x-powered-by
applySecurityMiddleware(app);

// ─── Register Routes ────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/warranty', warrantyRoutes);
app.use('/api/verify', verificationRoutes);
app.use('/api/admin', adminRoutes);

// Health Check Endpoint (public, no auth needed)
app.get('/', (req: Request, res: Response) => {
  res.json({
    success: true,
    message: '🛡️ Warranty & Guarantee Blockchain & MongoDB API Layer',
    version: '1.1.0',
    security: 'JWT authentication enabled',
    endpoints: [
      'POST /api/auth/signup',
      'POST /api/auth/login',
      'GET  /api/auth/me',
      'POST /api/warranty/register    (auth: manufacturer)',
      'POST /api/warranty/activate    (auth: retailer)',
      'POST /api/warranty/claim       (auth: customer)',
      'GET  /api/warranty/my-warranties (auth: any)',
      'GET  /api/verify/product/:productId',
      'GET  /api/verify/product/:productId/qr',
      'GET  /api/admin/stats          (auth: admin)'
    ]
  });
});

// ─── Secure Error Handler ───────────────────────────────────────
// Must be registered LAST — catches all unhandled errors
// Never leaks internal error details to clients
app.use(secureErrorHandler);

export default app;
