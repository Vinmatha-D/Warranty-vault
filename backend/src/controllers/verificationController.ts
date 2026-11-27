import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { WarrantyModel } from '../models/Warranty';
import { VerificationLogModel } from '../models/VerificationLog';
import { QrService } from '../services/qrService';
import { BlockchainService } from '../services/blockchainService';
import { verifyRecordIntegrity } from '../utils/integrity';
import { isValidTxHash, getSepoliaEtherscanTxUrl, getSepoliaEtherscanAddressUrl, maskEmail } from '../utils/sanitizer';

import { inMemoryWarranties } from './warrantyController';

export class VerificationController {
  public static async getProductDetails(req: Request, res: Response) {
    try {
      const rawPid = String(req.params.productId).trim();
      let warranty: any = inMemoryWarranties.get(rawPid.toLowerCase()) || null;

      if (!warranty && mongoose.connection.readyState === 1) {
        try {
          warranty = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${rawPid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
        } catch (e) {}
      }

      if (!warranty) {
        return res.status(404).json({ success: false, error: 'Product not found.' });
      }

      const rawDoc = typeof warranty.toObject === 'function' ? warranty.toObject() : warranty;
      const integrity = verifyRecordIntegrity(rawDoc.integrityHash, {
        productId: rawDoc.productId,
        productName: rawDoc.productName,
        brand: rawDoc.brand,
        serialNumber: rawDoc.serialNumber,
        warrantyPeriodMonths: rawDoc.warrantyPeriodMonths
      });

      const contractDetails = BlockchainService.getContractDetails();
      const rawTxHash = rawDoc.blockchainTransactionHash || rawDoc.txHash || rawDoc.onChainTxHash || null;
      const validTxHash = isValidTxHash(rawTxHash) ? String(rawTxHash).trim() : null;
      const etherscanTxUrl = getSepoliaEtherscanTxUrl(validTxHash);
      const etherscanContractUrl = getSepoliaEtherscanAddressUrl(contractDetails.address);

      res.json({
        success: true,
        product: {
          ...rawDoc,
          customerEmail: maskEmail(rawDoc.customerEmail),
          integrityHash: rawDoc.integrityHash || integrity.computedHash,
          txHash: validTxHash,
          blockchainTransactionHash: validTxHash,
          onChainTxHash: validTxHash,
          contractAddress: contractDetails.address,
          network: 'Ethereum Sepolia',
          chainId: 11155111
        },
        integrity,
        blockchain: {
          network: 'Ethereum Sepolia',
          chainId: 11155111,
          contractAddress: contractDetails.address,
          txHash: validTxHash,
          hasValidTxHash: !!validTxHash,
          etherscanTxUrl,
          etherscanContractUrl,
          confirmations: validTxHash ? 1 : 0
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }


  public static async generateQrCode(req: Request, res: Response) {
    try {
      const productId = String(req.params.productId).trim();
      let warranty: any = inMemoryWarranties.get(productId.toLowerCase()) || null;

      if (!warranty && mongoose.connection.readyState === 1) {
        try {
          warranty = await WarrantyModel.findOne({
            productId: { $regex: new RegExp(`^${productId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
          });
        } catch (e) {}
      }

      const contractAddr = BlockchainService.getContractDetails().address;
      const mode = (req.query.mode as any) || 'certificate';

      const result = await QrService.generateCertificateQr(
        {
          productId,
          productName: warranty?.productName || 'Verified Product',
          brand: warranty?.brand || 'Verified Brand',
          serialNumber: warranty?.serialNumber || `SN-${productId}`,
          customerEmail: warranty?.customerEmail || 'Unassigned',
          status: warranty?.warrantyStatus || 'ACTIVE',
          warrantyPeriodMonths: warranty?.warrantyPeriodMonths || 24,
          contractAddress: contractAddr
        },
        mode
      );

      // Log verification scan in MongoDB audit log if connected
      if (mongoose.connection.readyState === 1) {
        try {
          await VerificationLogModel.create({
            productId,
            verificationMode: mode === 'json' ? 'SERIAL_LOOKUP' : 'QR_SCAN',
            status: (warranty?.warrantyStatus as any) || 'VALID'
          });
        } catch (e) {}
      }

      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  }
}
