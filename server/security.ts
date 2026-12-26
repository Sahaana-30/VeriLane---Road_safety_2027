import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export type ServerUserRole = 'citizen' | 'measurer' | 'officer' | 'admin';

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: ServerUserRole;
}

export const ADMIN_EMAIL = 'sahaanamoorthy2008@gmail.com';
export const ALLOWED_HAZARDS = [
  'pothole',
  'faded_crossing',
  'blind_turn',
  'poor_lighting',
  'speeding_zone',
  'waterlogging',
  'encroachment',
  'broken_signal',
] as const;

export const ALLOWED_ROAD_USERS = [
  'two_wheelers',
  'pedestrians',
  'cyclists',
  'all_vulnerable',
] as const;

export const MAX_UPLOAD_BYTES = 512000; // 500 KB
export const GENESIS_HASH = '0'.repeat(64);

function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return typeof parsed.projectId === 'string' ? parsed.projectId : '';
  } catch {
    return '';
  }
}

const projectId = loadFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : projectId
  ? initializeApp({ projectId })
  : null;

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

// ---- Security Headers middleware (iframe-safe: no X-Frame-Options) ----
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

// ---- Same-origin CORS guard (ALLOWED_ORIGINS is optional; when empty, same-origin ONLY) ----
export function apiCorsGuard(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const envAllow = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let allowed = false;
  try {
    const parsed = new URL(origin);
    allowed = parsed.host === host || (envAllow.length > 0 && envAllow.includes(origin));
  } catch {
    allowed = false;
  }

  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(allowed ? 204 : 403).end();
    return;
  }
  next();
}

// ---- Sliding-window in-memory rate limiter ----
interface Bucket {
  timestamps: number[];
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const bucket = buckets.get(key) || { timestamps: [] };
    const fresh = bucket.timestamps.filter((t) => now - t < windowMs);
    if (fresh.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - fresh[0])) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSec,
      });
      return;
    }
    fresh.push(now);
    buckets.set(key, { timestamps: fresh });
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.timestamps.every((t) => now - t >= windowMs)) {
          buckets.delete(k);
        }
      }
    }
    next();
  };
}

// ---- IAM-free Firebase ID Token Verification ----
export interface AuthenticatedRequest extends Request {
  caller?: VerifiedCaller;
}

export async function verifyCaller(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Token verification unavailable' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sign-in token required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty bearer token' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    const email = typeof decoded.email === 'string' ? decoded.email : '';
    const emailVerified = Boolean(decoded.email_verified);
    if (!emailVerified) {
      res.status(403).json({ error: 'Verified email required' });
      return;
    }
    req.caller = {
      uid: decoded.uid,
      email,
      emailVerified: true,
      role: email === ADMIN_EMAIL ? 'admin' : 'citizen',
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

// ---- Strict Server-Side Input Validators ----
export function validateReportPayload(
  body: unknown,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid JSON body' };
  }
  const b = body as Record<string, unknown>;
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const city = typeof b.city === 'string' ? b.city.trim() : '';
  const area = typeof b.area === 'string' ? b.area.trim() : '';
  const hazardType = b.hazardType;
  const roadUsers = b.roadUsers;
  const lat = b.lat;
  const lng = b.lng;

  if (title.length < 4 || title.length > 120) {
    return { ok: false, error: 'Headline must be 4 to 120 characters.' };
  }
  if (description.length < 10 || description.length > 1000) {
    return { ok: false, error: 'Description must be 10 to 1000 characters.' };
  }
  if (city.length < 2 || city.length > 60 || area.length < 2 || area.length > 120) {
    return { ok: false, error: 'Valid city and road/landmark are required.' };
  }
  if (
    typeof hazardType !== 'string' ||
    !ALLOWED_HAZARDS.includes(hazardType as (typeof ALLOWED_HAZARDS)[number])
  ) {
    return { ok: false, error: 'Invalid hazard type.' };
  }
  if (
    !Array.isArray(roadUsers) ||
    roadUsers.length < 1 ||
    roadUsers.length > 4 ||
    roadUsers.some(
      (u) =>
        typeof u !== 'string' ||
        !ALLOWED_ROAD_USERS.includes(u as (typeof ALLOWED_ROAD_USERS)[number]),
    )
  ) {
    return { ok: false, error: 'Select 1 to 4 valid road user groups.' };
  }
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { ok: false, error: 'Latitude must be between -90 and 90.' };
  }
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { ok: false, error: 'Longitude must be between -180 and 180.' };
  }
  return {
    ok: true,
    data: { title, description, city, area, hazardType, roadUsers, lat, lng },
  };
}

// ---- Magic-byte image verification ----
export function validateImageDataUrl(
  dataUrl: unknown,
): { ok: true; mime: string; bytes: number } | { ok: false; error: string } {
  if (typeof dataUrl !== 'string' || dataUrl.length === 0) {
    return { ok: false, error: 'Empty image payload.' };
  }
  const match = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return { ok: false, error: 'Only JPEG, PNG, or WebP images are accepted.' };
  }
  const mime = match[1];
  const buffer = Buffer.from(match[3], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'Image exceeds the 500 KB upload limit.' };
  }
  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'File contents do not match declared image type.' };
  }
  return { ok: true, mime, bytes: buffer.length };
}
