import mongoose, { Schema, Document } from 'mongoose';

export interface IUserDocument extends Document {
  email?: string;
  passwordHash?: string;
  walletAddress?: string;
  role: 'manufacturer' | 'retailer' | 'service_center' | 'customer' | 'admin';
  name?: string;
  organization?: string;
  isVerified: boolean;
}

const UserSchema: Schema = new Schema(
  {
    email: { type: String, lowercase: true, unique: true, sparse: true, index: true },
    passwordHash: { type: String, select: false }, // Never returned in queries by default
    walletAddress: { type: String, lowercase: true, unique: true, sparse: true, index: true },
    role: {
      type: String,
      enum: ['manufacturer', 'retailer', 'service_center', 'customer', 'admin'],
      required: true,
      default: 'customer'
    },
    name: { type: String },
    organization: { type: String },
    isVerified: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<IUserDocument>('User', UserSchema);
