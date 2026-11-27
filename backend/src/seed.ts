import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

import { connectDB } from './config/db';
import { WarrantyModel } from './models/Warranty';

const SEED_WARRANTIES = [
  {
    productId: "PROD-IPH16-992014",
    productName: "iPhone 16 Pro Max 512GB (Space Black)",
    brand: "Apple Inc.",
    serialNumber: "APL-IPH16-992014",
    warrantyPeriodMonths: 24,
    customerEmail: "asha@example.com",
    warrantyStatus: "ACTIVE",
    retailerName: "Apple Store Regent St",
    purchaseDate: new Date(),
    invoiceNumber: "INV-992014"
  },
  {
    productId: "PROD-MBP16-883012",
    productName: "MacBook Pro 16\" M3 Max (64GB RAM)",
    brand: "Apple Inc.",
    serialNumber: "APL-MBP16-883012",
    warrantyPeriodMonths: 36,
    customerEmail: "john@example.com",
    warrantyStatus: "ACTIVE",
    retailerName: "Apple Store Fifth Ave",
    purchaseDate: new Date(),
    invoiceNumber: "INV-883012"
  },
  {
    productId: "PROD-S24U-774019",
    productName: "Samsung Galaxy S24 Ultra 1TB",
    brand: "Samsung Electronics",
    serialNumber: "SMG-S24U-774019",
    warrantyPeriodMonths: 24,
    customerEmail: "customer@example.com",
    warrantyStatus: "ACTIVE",
    retailerName: "Best Buy Store #102",
    purchaseDate: new Date(),
    invoiceNumber: "INV-774019"
  }
];

async function seed() {
  await connectDB();
  console.log("🌱 Seeding MongoDB initial warranties...");
  for (const w of SEED_WARRANTIES) {
    await WarrantyModel.updateOne({ productId: w.productId }, w, { upsert: true });
  }
  console.log("✅ Database seeding complete!");
  process.exit(0);
}

seed().catch(err => {
  console.error("Seed error:", err);
  process.exit(1);
});
