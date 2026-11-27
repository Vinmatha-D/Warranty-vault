import { Router } from 'express';
import { VerificationController } from '../controllers/verificationController';
import { validateParams, productIdParamSchema } from '../middleware/validation';

const router = Router();

// Verification endpoints are public (anyone can verify a product) but input is validated
router.get(
  '/product/:productId',
  validateParams(productIdParamSchema),
  VerificationController.getProductDetails
);

router.get(
  '/product/:productId/qr',
  validateParams(productIdParamSchema),
  VerificationController.generateQrCode
);

export default router;
