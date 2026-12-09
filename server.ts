import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';

// API Routes
import authRoutes from './src/api/routes/auth';
import productRoutes from './src/api/routes/products';
import orderRoutes from './src/api/routes/orders';
import userRoutes from './src/api/routes/users';
import { settingsRouter, logsRouter } from './src/api/routes/settings';

import { initDb, getDb } from './src/api/db';
import { getJwtSecret } from './src/api/utils/jwt';
import { setupWebSocketServer } from './src/api/websocket';

const PORT = Number(process.env.PORT) || 3000;

function isOriginAllowed(origin: string | undefined, hostHeader?: string): boolean {
  if (!origin) return true; // Same-origin or server-to-server requests without Origin header
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1') {
      return true;
    }
    const appUrl = process.env.APP_URL?.trim();
    if (appUrl && new URL(appUrl).origin === parsedOrigin.origin) {
      return true;
    }
    if (hostHeader && parsedOrigin.host === hostHeader) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function startServer() {
  getJwtSecret();
  await initDb();

  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  // Initialize WebSocket handler with HTTP server
  setupWebSocketServer(httpServer);

  const isProd = process.env.NODE_ENV === 'production';

  // Security headers (keep CSP enabled in production while allowing iframe embedding inside AI Studio / host)
  app.use(
    helmet({
      contentSecurityPolicy: isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", "'unsafe-inline'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
              imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
              connectSrc: ["'self'", 'ws:', 'wss:', 'https://nominatim.openstreetmap.org'],
              frameAncestors: ["'self'", 'https://*.google.com', 'https://*.run.app']
            }
          }
        : false,
      crossOriginEmbedderPolicy: false,
      frameguard: false
    })
  );

  // Strict origin-checked CORS middleware
  app.use((req, res, next) => {
    const hostHeader = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin, hostHeader)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS'));
        }
      },
      credentials: true
    })(req, res, next);
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // API Routes MUST be registered BEFORE Vite / SPA fallback
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/settings', settingsRouter);
  app.use('/api/logs', logsRouter);

  app.get('/api/health', (_req, res) => {
    try {
      const db = getDb();
      res.json({
        status: 'ok',
        dbEngine: 'SQLite (libSQL)',
        dbConnected: true,
        ordersCount: db.data.orders.length,
        productsCount: db.data.products.length,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      });
    } catch {
      res.status(503).json({
        status: 'error',
        dbEngine: 'SQLite (libSQL)',
        dbConnected: false,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
      });
    }
  });

  // Ensure unmatched /api/* endpoints return JSON 404 rather than HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ message: 'Point de terminaison API introuvable.' });
  });

  // Vite middleware for development
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer, path: '/__vite_hmr' }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running with WebSockets on http://localhost:${PORT}`);
  });
}

startServer();
