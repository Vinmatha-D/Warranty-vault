import mongoose, { Schema, Document } from 'mongoose';
import { computeIntegrityHash } from '../utils/integrity';

export interface IWarrantyDocument extends Document {
  productId: string;
  warrantyId?: string;
  productName: string;
  brand: string;
  modelNumber?: string;
  serialNumber: string;
  warrantyPeriodMonths: number;
  warrantyStatus: 'NOT_ACTIVATED' | 'ACTIVE' | 'EXPIRED' | 'CLAIMED' | 'TRANSFERRED';
  customerEmail?: string;
  customerWallet?: string;
  manufacturerAddress?: string;
  retailerName?: string;
  purchaseDate?: Date;
  warrantyStartDate?: Date;
  warrantyEndDate?: Date;
  invoiceNumber?: string;
  invoiceHash?: string;
  integrityHash?: string;
  imageUrl?: string;
  blockchainTransactionHash?: string;
  onChainTxHash?: string;
  blockchainNetwork?: string;
  contractAddress?: string;
  serviceHistory: Array<{
    serviceCenterId: string;
    description: string;
    date: Date;
    blockHash?: string;
  }>;
  claims: Array<{
    customerId: string;
    issueDescription: string;
    date: Date;
    blockHash?: string;
  }>;
  ownershipHistory: Array<{
    fromEmail?: string;
    fromWallet?: string;
    toEmail?: string;
    toWallet?: string;
    date: Date;
    blockHash?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const WarrantySchema: Schema = new Schema(
  {
    productId: { type: String, required: true, unique: true, index: true },
    warrantyId: { type: String, sparse: true, index: true },
    productName: { type: String, required: true },
    brand: { type: String, required: true, default: 'Verified Brand' },
    modelNumber: { type: String },
    serialNumber: { type: String, required: true, index: true },
    warrantyPeriodMonths: { type: Number, required: true, default: 24 },
    warrantyStatus: {
      type: String,
      enum: ['NOT_ACTIVATED', 'ACTIVE', 'EXPIRED', 'CLAIMED', 'TRANSFERRED'],
      default: 'ACTIVE'
    },
    customerEmail: { type: String, lowercase: true, index: true },
    customerWallet: { type: String, lowercase: true, index: true },
    manufacturerAddress: { type: String, lowercase: true },
    retailerName: { type: String },
    purchaseDate: { type: Date, default: Date.now },
    warrantyStartDate: { type: Date, default: Date.now },
    warrantyEndDate: { type: Date },
    invoiceNumber: { type: String },
    invoiceHash: { type: String },
    integrityHash: { type: String },
    imageUrl: { type: String },
    blockchainTransactionHash: { type: String, index: true },
    onChainTxHash: { type: String },
    blockchainNetwork: { type: String, default: 'Ethereum Sepolia' },
    contractAddress: { type: String },
    serviceHistory: [
      {
        serviceCenterId: String,
        description: String,
        date: { type: Date, default: Date.now },
        blockHash: String
      }
    ],
    claims: [
      {
        customerId: String,
        issueDescription: String,
        date: { type: Date, default: Date.now },
        blockHash: String
      }
    ],
    ownershipHistory: [
      {
        fromEmail: String,
        fromWallet: String,
        toEmail: String,
        toWallet: String,
        date: { type: Date, default: Date.now },
        blockHash: String
      }
    ]
  },
  { timestamps: true, bufferCommands: false }
);

// Sensible compound & secondary indexes
WarrantySchema.index({ customerEmail: 1, warrantyStatus: 1 });
WarrantySchema.index({ customerWallet: 1, warrantyStatus: 1 });

// Pre-save hook: Ensure deterministic integrityHash is present and synchronized
WarrantySchema.pre('save', function () {
  const doc = this as any;
  if (
    !doc.integrityHash ||
    doc.isModified('productId') ||
    doc.isModified('productName') ||
    doc.isModified('brand') ||
    doc.isModified('serialNumber') ||
    doc.isModified('warrantyPeriodMonths')
  ) {
    doc.integrityHash = computeIntegrityHash({
      productId: doc.productId,
      productName: doc.productName,
      brand: doc.brand || 'Verified Brand',
      serialNumber: doc.serialNumber,
      warrantyPeriodMonths: doc.warrantyPeriodMonths || 24
    });
  }
});


export const WarrantyModel = mongoose.model<IWarrantyDocument>('Warranty', WarrantySchema);

