import mongoose, { Schema, Document } from 'mongoose';

export interface IVerificationLogDocument extends Document {
  productId: string;
  scannedBy?: string;
  ipAddress?: string;
  verificationMode: 'QR_SCAN' | 'SERIAL_LOOKUP' | 'PDF_CERTIFICATE';
  status: 'VALID' | 'EXPIRED' | 'CLAIMED' | 'INVALID';
}

const VerificationLogSchema: Schema = new Schema(
  {
    productId: { type: String, required: true, index: true },
    scannedBy: { type: String },
    ipAddress: { type: String },
    verificationMode: {
      type: String,
      enum: ['QR_SCAN', 'SERIAL_LOOKUP', 'PDF_CERTIFICATE'],
      default: 'QR_SCAN'
    },
    status: {
      type: String,
      enum: ['VALID', 'EXPIRED', 'CLAIMED', 'INVALID'],
      required: true
    }
  },
  { timestamps: true }
);

export const VerificationLogModel = mongoose.model<IVerificationLogDocument>('VerificationLog', VerificationLogSchema);
