import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// server/.env takes precedence over the repository-root .env. Existing process env wins over both.
dotenv.config({ path: [path.join(serverRoot, '.env'), path.join(serverRoot, '..', '.env')], quiet: true });

export const config = {
  port: Number(process.env.PORT) || 4000,
  mongoUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/commerce_order_console?replicaSet=rs0',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
};
