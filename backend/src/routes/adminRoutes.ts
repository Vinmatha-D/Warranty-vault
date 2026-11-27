import { Router } from 'express';
import { AdminController } from '../controllers/adminController';
import { authenticate, requireRole } from '../middleware/authMiddleware';

const router = Router();

// Admin endpoints require authentication + admin role
router.get('/stats', authenticate, requireRole('admin'), AdminController.getDashboardStats);

export default router;
