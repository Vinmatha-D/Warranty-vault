import { Router } from 'express';
import { WarrantyController } from '../controllers/warrantyController';
import { authenticate, requireRole } from '../middleware/authMiddleware';
import { writeRateLimiter } from '../middleware/security';
import {
  validateBody,
  validateQuery,
  registerProductSchema,
  activateWarrantySchema,
  fileClaimSchema,
  transferWarrantySchema,
  emailQuerySchema,
} from '../middleware/validation';

const router = Router();

// All warranty write operations require authentication + role check + validation + rate limiting
router.post(
  '/register',
  authenticate,
  requireRole('manufacturer', 'admin'),
  writeRateLimiter,
  validateBody(registerProductSchema),
  WarrantyController.registerProduct
);

router.post(
  '/activate',
  authenticate,
  requireRole('retailer', 'admin'),
  writeRateLimiter,
  validateBody(activateWarrantySchema),
  WarrantyController.activateWarranty
);

router.post(
  '/claim',
  authenticate,
  requireRole('customer'),
  writeRateLimiter,
  validateBody(fileClaimSchema),
  WarrantyController.fileClaim
);

router.post(
  '/transfer',
  authenticate,
  requireRole('customer', 'admin'),
  writeRateLimiter,
  validateBody(transferWarrantySchema),
  WarrantyController.transferWarranty
);

// Customer warranty lookup — requires authentication + email validation
router.get(
  '/my-warranties',
  authenticate,
  validateQuery(emailQuerySchema),
  WarrantyController.getCustomerWarranties
);

export default router;

