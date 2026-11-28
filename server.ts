import fs from 'fs';
import path from 'path';
import express from 'express';
import { connectDatabase } from './server/config/db.ts';
import { env } from './server/config/env.ts';
import { createApp } from './server/app.ts';
import { seedDemoDataset } from './server/scripts/seedData.ts';

async function bootstrap() {
  await connectDatabase();
  await seedDemoDataset();

  const app = createApp();

  if (!env.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`MediMate server listening on http://0.0.0.0:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start MediMate server:', err);
  process.exit(1);
});
