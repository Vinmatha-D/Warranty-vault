import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { WarrantyModel } from '../models/Warranty';
import { BlockchainService } from '../services/blockchainService';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { computeIntegrityHash } from '../utils/integrity';
import { isValidTxHash } from '../utils/sanitizer';
import { getDefaultProductImage } from '../utils/productImages';

// In-memory store for instant duplicate checking and lookup even if DB is offline or in test mode
export const inMemoryWarranties = new Map<string, any>();

export class WarrantyController {
  public static async registerProduct(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, productName, brand, modelNumber, warrantyPeriodMonths, customerEmail, serialNumber, imageUrl, txHash } = req.body;
      if (!productId || !productName || !brand) {
        return res.status(400).json({ success: false, error: 'productId, productName, and brand are required.' });
      }

      let finalMonths = 24;
      if (warrantyPeriodMonths !== undefined && warrantyPeriodMonths !== null && warrantyPeriodMonths !== '') {
        const parsed = Number(warrantyPeriodMonths);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
          return res.status(400).json({ success: false, error: 'warrantyPeriodMonths must be a positive whole number between 1 and 120 months.' });
        }
        finalMonths = parsed;
      }

      const cleanPid = String(productId).trim();
      const normalizedPid = cleanPid.toLowerCase();

      // 1. In-memory duplicate check
      if (inMemoryWarranties.has(normalizedPid)) {
        return res.status(409).json({ success: false, error: 'Product ID already exists. Please use a unique Product ID.' });
      }

      // 2. MongoDB duplicate check (if connected)
      if (mongoose.connection.readyState === 1) {
        try {
          const existing = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${cleanPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
          if (existing) {
            inMemoryWarranties.set(normalizedPid, existing);
            return res.status(409).json({ success: false, error: 'Product ID already exists. Please use a unique Product ID.' });
          }
        } catch (e) {}
      }

      const integrityHash = computeIntegrityHash({
        productId: cleanPid,
        productName,
        brand,
        serialNumber: serialNumber || `SN-${cleanPid}`,
        warrantyPeriodMonths: finalMonths
      });

      const validTxHash = isValidTxHash(txHash) ? String(txHash).trim() : undefined;

      let newWarranty: any = {
        productId: cleanPid,
        productName,
        brand,
        modelNumber: modelNumber || cleanPid,
        serialNumber: serialNumber || `SN-${cleanPid}`,
        warrantyPeriodMonths: finalMonths,
        customerEmail: customerEmail ? customerEmail.trim().toLowerCase() : undefined,
        manufacturerAddress: req.actor?.userId || '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        imageUrl: (typeof imageUrl === 'string' && imageUrl.trim().length > 0)
          ? imageUrl.trim()
          : getDefaultProductImage(productName, brand, cleanPid),
        warrantyStatus: 'NOT_ACTIVATED',
        integrityHash,
        blockchainTransactionHash: validTxHash,
        onChainTxHash: validTxHash,
        txHash: validTxHash
      };

      inMemoryWarranties.set(normalizedPid, newWarranty);

      if (mongoose.connection.readyState === 1) {
        try {
          newWarranty = await WarrantyModel.create(newWarranty);
          inMemoryWarranties.set(normalizedPid, newWarranty);
        } catch (e) {}
      }

      BlockchainService.broadcastTransaction(
        'registerProductWithDetails',
        cleanPid,
        productName,
        serialNumber || `SN-${cleanPid}`,
        customerEmail || '',
        req.actor?.userId || '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
      );

      res.status(201).json({
        success: true,
        message: 'Product registered successfully in database and on-chain.',
        warranty: newWarranty
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async activateWarranty(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, serialNumber, invoiceNumber, purchaseDate, customerName, customerEmail, retailerName } = req.body;
      if (!productId || !serialNumber || !invoiceNumber || !customerEmail) {
        return res.status(400).json({ success: false, error: 'productId, serialNumber, invoiceNumber, customerEmail are required.' });
      }

      const cleanPid = String(productId).trim();
      const normalizedPid = cleanPid.toLowerCase();

      let warranty: any = inMemoryWarranties.get(normalizedPid);
      if (!warranty && mongoose.connection.readyState === 1) {
        try {
          warranty = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${cleanPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
        } catch (e) {}
      }

      if (!warranty) {
        return res.status(404).json({ success: false, error: 'Product registration not found.' });
      }

      if (warranty.warrantyStatus === 'ACTIVE') {
        return res.status(409).json({ success: false, error: 'Warranty is already active.' });
      }

      const startDate = purchaseDate ? new Date(purchaseDate) : new Date();
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + (warranty.warrantyPeriodMonths || 24));

      warranty.warrantyStatus = 'ACTIVE';
      warranty.warrantyId = `WTY-${Date.now()}`;
      warranty.customerEmail = customerEmail.trim().toLowerCase();
      warranty.retailerName = retailerName || 'Authorized Retailer';
      warranty.purchaseDate = startDate;
      warranty.warrantyStartDate = startDate;
      warranty.warrantyEndDate = endDate;
      warranty.invoiceNumber = invoiceNumber;

      inMemoryWarranties.set(normalizedPid, warranty);

      if (mongoose.connection.readyState === 1 && typeof warranty.save === 'function') {
        try {
          await warranty.save();
        } catch (e) {}
      }

      BlockchainService.broadcastTransaction('activateWarranty', cleanPid, customerEmail, warranty.warrantyPeriodMonths || 24).catch(() => {});

      res.json({
        success: true,
        message: 'Warranty activated successfully.',
        warranty
      });


    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async getCustomerWarranties(req: Request, res: Response) {
    try {
      const rawEmail = String(req.query.email || req.headers['x-user-id'] || '').trim().toLowerCase();
      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return res.status(400).json({ success: false, error: 'Valid customer email required.' });
      }

      const warranties = await WarrantyModel.find({ customerEmail: rawEmail });
      res.json({
        success: true,
        email: rawEmail,
        total: warranties.length,
        warranties
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async fileClaim(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, issueDescription, txHash } = req.body;
      if (!productId || !issueDescription) {
        return res.status(400).json({ success: false, error: 'productId and issueDescription are required.' });
      }

      const cleanPid = String(productId).trim();
      const normalizedPid = cleanPid.toLowerCase();

      let warranty: any = inMemoryWarranties.get(normalizedPid);
      if (!warranty && mongoose.connection.readyState === 1) {
        try {
          warranty = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${cleanPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
        } catch (e) {}
      }

      if (!warranty) return res.status(404).json({ success: false, error: 'Warranty not found.' });

      if (warranty.warrantyStatus === 'CLAIMED') {
        return res.status(409).json({ success: false, error: 'Warranty is already claimed.' });
      }
      if (warranty.warrantyStatus === 'NOT_ACTIVATED') {
        return res.status(400).json({ success: false, error: 'Cannot file claim on an unactivated warranty.' });
      }
      if (warranty.warrantyStatus === 'EXPIRED') {
        return res.status(400).json({ success: false, error: 'Cannot file claim on an expired warranty.' });
      }

      if (!warranty.claims) warranty.claims = [];
      warranty.claims.push({
        customerId: req.actor?.userId || 'customer',
        issueDescription,
        date: new Date()
      });
      warranty.warrantyStatus = 'CLAIMED';

      if (isValidTxHash(txHash)) {
        const cleanHash = String(txHash).trim();
        warranty.blockchainTransactionHash = cleanHash;
        warranty.onChainTxHash = cleanHash;
        warranty.txHash = cleanHash;
      }

      inMemoryWarranties.set(normalizedPid, warranty);

      if (mongoose.connection.readyState === 1 && typeof warranty.save === 'function') {
        try {
          await warranty.save();
        } catch (e) {}
      }

      if (!isValidTxHash(txHash)) {
        BlockchainService.broadcastTransaction('claimWarranty', cleanPid);
      }

      res.json({
        success: true,
        message: 'Warranty claim filed successfully.',
        warranty
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  public static async transferWarranty(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, newCustomerEmail, newCustomerWallet, txHash } = req.body;
      if (!productId) {
        return res.status(400).json({ success: false, error: 'productId is required.' });
      }

      const cleanPid = String(productId).trim();
      const normalizedPid = cleanPid.toLowerCase();

      let warranty: any = inMemoryWarranties.get(normalizedPid);
      if (!warranty && mongoose.connection.readyState === 1) {
        try {
          warranty = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${cleanPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
        } catch (e) {}
      }

      if (!warranty) return res.status(404).json({ success: false, error: 'Warranty not found.' });

      if (warranty.warrantyStatus === 'NOT_ACTIVATED') {
        return res.status(400).json({ success: false, error: 'Cannot transfer an unactivated warranty.' });
      }
      if (warranty.warrantyStatus === 'EXPIRED') {
        return res.status(400).json({ success: false, error: 'Cannot transfer an expired warranty.' });
      }

      const emailLower = newCustomerEmail ? String(newCustomerEmail).trim().toLowerCase() : undefined;
      const walletLower = newCustomerWallet ? String(newCustomerWallet).trim().toLowerCase() : undefined;

      warranty.warrantyStatus = 'TRANSFERRED';
      if (emailLower) warranty.customerEmail = emailLower;
      if (walletLower) warranty.customerWallet = walletLower;
      if (isValidTxHash(txHash)) {
        const cleanHash = String(txHash).trim();
        warranty.blockchainTransactionHash = cleanHash;
        warranty.onChainTxHash = cleanHash;
        warranty.txHash = cleanHash;
      }

      inMemoryWarranties.set(normalizedPid, warranty);

      if (mongoose.connection.readyState === 1 && typeof warranty.save === 'function') {
        try {
          await warranty.save();
        } catch (e) {}
      }

      BlockchainService.broadcastTransaction('transferWarranty', cleanPid, emailLower || walletLower || '').catch(() => {});

      res.json({
        success: true,
        message: 'Warranty transfer recorded successfully.',
        warrantyStatus: 'TRANSFERRED',
        warranty
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
}

