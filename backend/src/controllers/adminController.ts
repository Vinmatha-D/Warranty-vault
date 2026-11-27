import { Request, Response } from 'express';
import { WarrantyModel } from '../models/Warranty';
import { VerificationLogModel } from '../models/VerificationLog';

export class AdminController {
  public static async getDashboardStats(req: Request, res: Response) {
    try {
      const totalRegistered = await WarrantyModel.countDocuments();
      const totalActive = await WarrantyModel.countDocuments({ warrantyStatus: 'ACTIVE' });
      const totalClaimed = await WarrantyModel.countDocuments({ warrantyStatus: 'CLAIMED' });
      const totalExpired = await WarrantyModel.countDocuments({ warrantyStatus: 'EXPIRED' });
      const totalVerifications = await VerificationLogModel.countDocuments();

      res.json({
        success: true,
        stats: {
          totalRegistered,
          totalActive,
          totalClaimed,
          totalExpired,
          totalVerifications
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
}
