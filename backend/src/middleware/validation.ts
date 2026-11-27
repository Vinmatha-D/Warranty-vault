import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

// ─── Reusable Field Schemas ─────────────────────────────────────

const productIdSchema = z.string()
  .min(1, 'Product ID is required')
  .max(100, 'Product ID must be 100 characters or less')
  .transform(val => val.trim())
  .refine(val => /^[A-Za-z0-9\-_\.]+$/.test(val), 'Product ID contains invalid characters');

const emailSchema = z.string()
  .email('Invalid email format')
  .max(254, 'Email must be 254 characters or less')
  .transform(val => val.trim().toLowerCase());

const walletAddressSchema = z.string()
  .regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum wallet address')
  .optional();

const safeStringSchema = (fieldName: string, maxLen = 200) =>
  z.string()
    .min(1, `${fieldName} is required`)
    .max(maxLen, `${fieldName} must be ${maxLen} characters or less`)
    .refine(val => !/<script/i.test(val), `${fieldName} contains disallowed content`);

// ─── Request Body Schemas ───────────────────────────────────────

export const registerWarrantySchema = z.object({
  productId: productIdSchema,
  productName: safeStringSchema('Product name').optional().default('Verified Product'),
  serialNumber: z.string().max(100, 'Serial number too long').optional(),
  customerEmail: emailSchema,
  manufacturerWallet: walletAddressSchema,
  brand: safeStringSchema('Brand', 100).optional().default('Verified Brand'),
  warrantyPeriodMonths: z.number().int().min(1).max(120).optional(),
  imageUrl: z.string().max(2048).refine(val => {
    if (!val || val.trim() === '') return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' || val.startsWith('data:image/');
    } catch {
      return false;
    }
  }, 'Invalid image URL format').optional().or(z.literal('')).or(z.null()),
}).strict();

const txHashSchema = z.string().max(128).optional();

export const registerProductSchema = z.object({
  productId: productIdSchema,
  productName: safeStringSchema('Product name'),
  brand: safeStringSchema('Brand', 100),
  modelNumber: z.string().max(100).optional(),
  warrantyPeriodMonths: z.number().int().min(1).max(120).default(24),
  customerEmail: emailSchema.optional(),
  serialNumber: z.string().max(100).optional(),
  imageUrl: z.string().max(2048).refine(val => {
    if (!val || val.trim() === '') return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' || val.startsWith('data:image/');
    } catch {
      return false;
    }
  }, 'Invalid image URL format').optional().or(z.literal('')).or(z.null()),
  txHash: txHashSchema,
  blockchainTransactionHash: txHashSchema,
}).strict();

export const activateWarrantySchema = z.object({
  productId: productIdSchema,
  serialNumber: safeStringSchema('Serial number', 100),
  invoiceNumber: safeStringSchema('Invoice number', 100),
  purchaseDate: z.string().refine(val => !isNaN(Date.parse(val)), 'Invalid date format').optional(),
  customerName: safeStringSchema('Customer name').optional(),
  customerEmail: emailSchema,
  customerPhone: z.string().max(20).optional(),
  customerAddress: z.string().max(500).optional(),
  customerWallet: walletAddressSchema,
  retailerName: safeStringSchema('Retailer name').optional(),
  retailerPhone: z.string().max(20).optional(),
  txHash: txHashSchema,
  blockchainTransactionHash: txHashSchema,
}).strict();

export const fileClaimSchema = z.object({
  productId: productIdSchema,
  issueDescription: safeStringSchema('Issue description', 1000),
  txHash: txHashSchema,
  blockchainTransactionHash: txHashSchema,
}).strict();

export const transferWarrantySchema = z.object({
  productId: productIdSchema,
  newCustomerEmail: emailSchema,
  newCustomerWallet: walletAddressSchema,
  txHash: txHashSchema,
  blockchainTransactionHash: txHashSchema,
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
}).strict();

export const signupSchema = z.object({
  email: emailSchema,
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  name: safeStringSchema('Name'),
  role: z.enum(['manufacturer', 'retailer', 'service_center', 'customer']).default('customer'),
  organization: z.string().max(200).optional(),
  walletAddress: walletAddressSchema,
}).strict();

export const emailQuerySchema = z.object({
  email: emailSchema,
});

// ─── Query Parameter Schemas ────────────────────────────────────

export const productIdParamSchema = z.object({
  productId: productIdSchema,
});

export const qrModeQuerySchema = z.object({
  mode: z.enum(['certificate', 'json', 'url']).default('certificate'),
});

// ─── Validation Middleware Factory ──────────────────────────────

/**
 * Creates Express middleware that validates request body against a Zod schema.
 * On failure, returns 400 with detailed field-level error messages.
 *
 * Usage:
 *   app.post('/api/register', validateBody(registerProductSchema), handler);
 */
export function validateBody(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const fieldErrors = result.error.issues.map(issue => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));

      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: fieldErrors,
      });
    }

    // Replace req.body with the validated & transformed data
    req.body = result.data;
    next();
  };
}

/**
 * Creates Express middleware that validates query parameters against a Zod schema.
 */
export function validateQuery(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      const fieldErrors = result.error.issues.map(issue => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));

      return res.status(400).json({
        success: false,
        error: 'Invalid query parameters',
        details: fieldErrors,
      });
    }

    // Attach validated query to req for downstream use
    (req as any).validatedQuery = result.data;
    next();
  };
}

/**
 * Creates Express middleware that validates route params against a Zod schema.
 */
export function validateParams(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      const fieldErrors = result.error.issues.map(issue => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));

      return res.status(400).json({
        success: false,
        error: 'Invalid route parameters',
        details: fieldErrors,
      });
    }

    next();
  };
}
