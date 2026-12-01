import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiRouter } from './backend/api/router';
import { attachMultiplayerServer } from './backend/multiplayer/index';
import { logEvent } from './backend/shared/security';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const allowedOriginsEnv = process.env.ALLOWED_ORIGINS;
  const allowedOrigins = allowedOriginsEnv
    ? allowedOriginsEnv.split(',').map((s) => s.trim())
    : true;

  const httpServer = http.createServer(app);
  const mpContext = attachMultiplayerServer(httpServer, allowedOrigins);

  // Versioned REST API
  app.use('/v1', createApiRouter(mpContext));

  // Vite Dev Middleware or Static Production Build
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    logEvent('INFO', 'server_listening', {
      port: PORT,
      mode: isProd ? 'production' : 'development',
    });
  });

  const gracefulShutdown = () => {
    logEvent('INFO', 'server_shutting_down');
    mpContext.shutdown();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start STREET RACING server:', err);
  process.exit(1);
});
