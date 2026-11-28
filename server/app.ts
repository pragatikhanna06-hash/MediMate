import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { sanitizeNoSql } from './middleware/auth.ts';
import { errorHandler } from './middleware/common.ts';
import apiRoutes from './routes/index.ts';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
      const requestHost = forwardedHost || req.headers.host;

      let allowed = false;
      try {
        const originUrl = new URL(origin);
        const appHost = env.appUrl ? new URL(env.appUrl).host : '';
        if (
          originUrl.hostname === 'localhost' ||
          originUrl.hostname === '127.0.0.1' ||
          (appHost && originUrl.host === appHost) ||
          (requestHost && originUrl.host === requestHost)
        ) {
          allowed = true;
        }
      } catch {
        allowed = false;
      }

      if (allowed) {
        callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
        });
        return;
      }

      const err: any = new Error('Not allowed by CORS');
      err.statusCode = 403;
      callback(err);
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeNoSql);

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, service: 'MediMate API', timestamp: new Date().toISOString() });
  });

  app.use('/api', apiRoutes);
  app.use(errorHandler);

  return app;
}
