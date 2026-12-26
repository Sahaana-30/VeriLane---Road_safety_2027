import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  apiCorsGuard,
  createRateLimiter,
  securityHeaders,
  validateImageDataUrl,
  validateReportPayload,
  verifyCaller,
  type AuthenticatedRequest,
} from './server/security.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

const generalApiLimiter = createRateLimiter(90, 60_000);
const writeApiLimiter = createRateLimiter(25, 60_000);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use('/api', apiCorsGuard);
  app.use('/api', generalApiLimiter);
  app.use(express.json({ limit: '768kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'VeriLane',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/cases/distance', (req, res) => {
    const { lat1, lng1, lat2, lng2 } = req.body ?? {};
    const nums = [lat1, lng1, lat2, lng2];
    if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) {
      res.status(400).json({ error: 'Invalid coordinates' });
      return;
    }
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const meters = Math.round(R * c);
    res.json({ meters, isDuplicate: meters <= 50 });
  });

  app.get('/api/me', verifyCaller, (req: AuthenticatedRequest, res) => {
    res.json({
      uid: req.caller!.uid,
      emailVerified: req.caller!.emailVerified,
      isAdminEmail: req.caller!.role === 'admin',
    });
  });

  app.post('/api/reports/validate', writeApiLimiter, verifyCaller, (req: AuthenticatedRequest, res) => {
    const result = validateReportPayload(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    let imageVerified = false;
    if (typeof req.body?.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0) {
      const imgCheck = validateImageDataUrl(req.body.photoDataUrl);
      if (!imgCheck.ok) {
        res.status(400).json({ error: imgCheck.error });
        return;
      }
      imageVerified = true;
    }
    res.json({ valid: true, imageVerified });
  });

  app.post('/api/uploads/verify', writeApiLimiter, verifyCaller, (req: AuthenticatedRequest, res) => {
    const check = validateImageDataUrl(req.body?.dataUrl);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    res.json({ valid: true, mime: check.mime, bytes: check.bytes });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VeriLane server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VeriLane server:', err);
  process.exit(1);
});
