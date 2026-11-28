import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ephemeralAccessSecret = crypto.randomBytes(32).toString('hex');
const ephemeralRefreshSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || '',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || ephemeralAccessSecret,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || ephemeralRefreshSecret,
  accessTokenExpiresIn: '15m' as const,
  refreshTokenExpiresInDays: 7,
  adminSeedPassword: process.env.ADMIN_SEED_PASSWORD || '',
  demoUserPassword: process.env.DEMO_USER_PASSWORD || '',
};
