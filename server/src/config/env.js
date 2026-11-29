import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// server/.env takes precedence over the repository-root .env. Existing process env wins over both.
dotenv.config({ path: [path.join(serverRoot, '.env'), path.join(serverRoot, '..', '.env')], quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';

// In production the connection string must be supplied explicitly (e.g. MongoDB Atlas via
// the hosting provider's secret env vars) — never silently fall back to localhost.
if (nodeEnv === 'production' && !process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be set when NODE_ENV=production');
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  mongoUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/commerce_order_console?replicaSet=rs0',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  nodeEnv,
  // Directory of the built React app. When it exists, the API also serves the UI (single-origin deploy).
  clientDist: process.env.CLIENT_DIST || path.join(serverRoot, '..', 'client', 'dist'),
  // Runs the idempotent catalogue seed on boot (safe: never resets stock).
  seedOnStart: process.env.SEED_ON_START === 'true',
};
