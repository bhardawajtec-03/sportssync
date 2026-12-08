import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { fail, ok } from './utils/response.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import sportsRoutes from './routes/sportsRoutes.js';
import trialsRoutes from './routes/trialsRoutes.js';
import tournamentsRoutes from './routes/tournamentsRoutes.js';
import teamsRoutes from './routes/teamsRoutes.js';
import performanceRoutes from './routes/performanceRoutes.js';
import facilitiesRoutes from './routes/facilitiesRoutes.js';
import adminAndNotificationsRoutes from './routes/adminAndNotificationsRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.clientOrigin === '*' ? true : [env.clientOrigin, 'http://localhost:5173', 'http://localhost:4173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/v1/health', (_req, res) => {
    return ok(res, { status: 'ok', service: 'sportsync-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', dashboardRoutes);
  app.use('/api/v1', sportsRoutes);
  app.use('/api/v1', trialsRoutes);
  app.use('/api/v1', tournamentsRoutes);
  app.use('/api/v1', teamsRoutes);
  app.use('/api/v1', performanceRoutes);
  app.use('/api/v1', facilitiesRoutes);
  app.use('/api/v1', adminAndNotificationsRoutes);

  app.use('/api/v1', (_req, res) => {
    return fail(res, 'NOT_FOUND', 'API endpoint not found.', 404);
  });

  // Serve built frontend in production if dist/ exists
  const distDir = path.resolve(__dirname, '../dist');
  if (fs.existsSync(distDir) && env.nodeEnv === 'production') {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
