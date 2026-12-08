import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5050),
  mongoUri: process.env.MONGO_URI || '',
  mongoDbName: process.env.MONGO_DB_NAME || 'sportsync',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'sportsync_dev_access_secret_change_in_prod_32chars',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'sportsync_dev_refresh_secret_change_in_prod_32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  facilityApprovalThresholdHours: Number(process.env.FACILITY_APPROVAL_THRESHOLD_HOURS || 2),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
};
