import mongoose from 'mongoose';
import dns from 'dns';

// Configure Node.js DNS resolver to use Google Public DNS servers (8.8.8.8, 8.8.4.4)
// to resolve MongoDB Atlas SRV records correctly across system network configurations.
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (dnsErr: any) {
  console.warn('⚠️ Notice: Could not override DNS servers:', dnsErr.message);
}

let isConnected = false;

export async function connectDB(): Promise<typeof mongoose | null> {
  if (isConnected) {
    return mongoose;
  }

  const mongodbUri = process.env.MONGODB_URI;

  if (!mongodbUri) {
    console.warn('⚠️ MONGODB_URI environment variable is not set. Operating with memory/blockchain ledger fallback.');
    if (process.env.NODE_ENV === 'production') {
      console.error('❌ FATAL: MONGODB_URI environment variable is required in production.');
    }
    return null;
  }

  try {
    const conn = await mongoose.connect(mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    isConnected = true;
    const dbName = conn.connection.name || 'test';
    console.log(`🍃 MongoDB Atlas Connected Successfully [Database: ${dbName}, Collection: warranties]`);
    return conn;
  } catch (error: any) {
    console.warn(`⚠️ MongoDB Connection Notice: Could not connect to database. (${error.message})`);
    return null;
  }
}
