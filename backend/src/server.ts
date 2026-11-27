import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

import app from './app';
import { connectDB } from './config/db';
import { BlockchainService } from './services/blockchainService';

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

async function bootstrap() {
  await connectDB();
  await BlockchainService.initSync();

  app.listen(PORT, HOST, () => {
    console.log(`🚀 Warranty Enterprise TypeScript API listening on http://127.0.0.1:${PORT}`);
  });
}

bootstrap().catch(err => {
  console.error('Fatal bootstrap error:', err);
});
