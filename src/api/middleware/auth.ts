import { Request, Response, NextFunction } from 'express';
import { getDb } from '../db';
import { User } from '../../types';
import { verifyAuthToken } from '../utils/jwt';

export interface AuthRequest extends Request {
  user?: User;
}

export function extractBearerOrCookieToken(req: Request): { token?: string; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookieToken = req.cookies?.token;
  if (cookieToken && typeof cookieToken === 'string') {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: undefined, viaCookie: false };
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractBearerOrCookieToken(req);

  if (!token) {
    return res.status(401).json({ message: 'Authentification requise.' });
  }

  // CSRF defense for cookie-only state-changing requests
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
    const hasAjaxHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const appUrl = process.env.APP_URL?.trim();

    let originAllowed = false;
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        if (host && originHost === String(host)) originAllowed = true;
        if (appUrl && new URL(appUrl).origin === origin) originAllowed = true;
      } catch {
        originAllowed = false;
      }
    }

    if (!hasAjaxHeader && !originAllowed) {
      return res.status(403).json({ message: 'Requête cross-origin non autorisée.' });
    }
  }

  const decoded = verifyAuthToken(token);
  if (!decoded) {
    return res.status(401).json({ message: 'Session expirée ou jeton invalide.' });
  }

  const db = getDb();
  const liveUser = db.data.users.find((u) => u.id === decoded.id);
  if (!liveUser) {
    return res.status(401).json({ message: 'Compte utilisateur introuvable.' });
  }

  if (liveUser.isBanned) {
    return res.status(403).json({ message: "Ce compte a été suspendu par l'administration." });
  }

  req.user = liveUser;
  next();
}

export function requireRole(roles: User['role'][]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Permissions insuffisantes.' });
    }
    next();
  };
}

export function requireApprovedPro(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentification requise.' });
  }
  if (req.user.role === 'admin') {
    return next();
  }
  if (req.user.role === 'seller' && !req.user.sellerApproved) {
    return res.status(403).json({
      message: "Votre compte producteur est en attente de validation par un administrateur."
    });
  }
  if (req.user.role === 'driver' && !req.user.driverProfile?.isApproved) {
    return res.status(403).json({
      message: "Votre compte livreur est en attente d'agrément par un administrateur."
    });
  }
  next();
}

// Simple sliding-window in-memory rate limiter for authentication routes
const rateBuckets = new Map<string, number[]>();

export function authRateLimiter(maxRequests = 25, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      return res.status(429).json({
        message: 'Trop de tentatives. Veuillez patienter une minute avant de réessayer.'
      });
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    next();
  };
}
