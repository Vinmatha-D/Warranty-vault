import mongoose from 'mongoose';
import dns from 'dns';

// Ensure Node.js uses Google and Cloudflare DNS to bypass local Windows DNS SRV resolver timeouts
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (dnsErr: any) {
  console.warn('Notice setting custom DNS servers:', dnsErr.message);
}

let isConnected = false;

function maskUri(uri: string): string {
  return (uri || '').replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
}

function getDirectMongoUri(uri: string): string {
  const cleanUri = (uri || '').trim();
  if (cleanUri.includes('mongodb+srv://')) {
    const match = cleanUri.match(/^mongodb\+srv:\/\/([^:]+):([^@]+)@([^/]+)\/?(.*)$/);
    if (match) {
      const user = match[1];
      const pass = match[2];
      const host = match[3];
      if (host.includes('w175xyh.mongodb.net')) {
        // Connect to the full replica set across all 3 shards
        return `mongodb://${user}:${pass}@ac-7avi1qs-shard-00-00.w175xyh.mongodb.net:27017,ac-7avi1qs-shard-00-01.w175xyh.mongodb.net:27017,ac-7avi1qs-shard-00-02.w175xyh.mongodb.net:27017/warrantyDB?ssl=true&replicaSet=atlas-los90m-shard-0&authSource=admin`;
      }
    }
  }
  return cleanUri;
}

export async function connectDB(): Promise<typeof mongoose | null> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }
  isConnected = false;

  const mongodbUri = process.env.MONGODB_URI;

  if (!mongodbUri) {
    console.warn('⚠️ MONGODB_URI environment variable is not set. Operating with memory/blockchain ledger fallback.');
    if (process.env.NODE_ENV === 'production') {
      console.error('❌ FATAL: MONGODB_URI environment variable is required in production.');
    }
    return null;
  }

  // Attempt 1: Standard SRV connection with Google/Cloudflare DNS and explicit warrantyDB database
  try {
    const conn = await mongoose.connect(mongodbUri, {
      dbName: 'warrantyDB',
      serverSelectionTimeoutMS: 8000,
    } as any);
    isConnected = true;
    const dbName = conn.connection.name || 'warrantyDB';
    console.log(`🍃 MongoDB Atlas Connected Successfully [Database: ${dbName}, Collection: warranties]`);
    return conn;
  } catch (firstError: any) {
    const maskedError = firstError.message ? maskUri(firstError.message) : 'Unknown error';
    console.warn(`⚠️ MongoDB SRV Connection Attempt Notice: ${maskedError}. Trying direct replica set fallback...`);

    // Attempt 2: Direct replica set connection fallback
    try {
      const directUri = getDirectMongoUri(mongodbUri);
      const conn = await mongoose.connect(directUri, {
        dbName: 'warrantyDB',
        serverSelectionTimeoutMS: 8000,
      } as any);
      isConnected = true;
      const dbName = conn.connection.name || 'warrantyDB';
      console.log(`🍃 MongoDB Atlas Connected Successfully (Replica Set) [Database: ${dbName}, Collection: warranties]`);
      return conn;
    } catch (secondErr: any) {
      isConnected = false;
      const maskedSecond = secondErr.message ? maskUri(secondErr.message) : 'Unknown error';
      console.warn(`⚠️ MongoDB Atlas Connection Notice: Could not connect to database (${maskedSecond}). Operating with in-memory store and blockchain ledger fallback.`);
      if (process.env.NODE_ENV === 'production') {
        throw secondErr;
      }
      return null;
    }
  }
}
