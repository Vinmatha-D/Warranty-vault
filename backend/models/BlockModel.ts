import mongoose, { Schema, Document } from 'mongoose';

export interface IBlockData {
  type: string;
  actorRole?: string;
  actorId?: string;
  productId?: string;
  payload?: any;
}

export interface IBlockDocument extends Document {
  index: number;
  timestamp: number;
  data: IBlockData;
  previousHash: string;
  nonce: number;
  hash: string;
}

const BlockSchema: Schema = new Schema(
  {
    index: { type: Number, required: true, unique: true },
    timestamp: { type: Number, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    previousHash: { type: String, required: true },
    nonce: { type: Number, required: true, default: 0 },
    hash: { type: String, required: true }
  },
  { timestamps: true }
);

export const BlockModel = mongoose.model<IBlockDocument>('Block', BlockSchema);
