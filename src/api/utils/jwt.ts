import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Response } from 'express';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production' && !configured) {
    console.warn('[Security] JWT_SECRET is not set in production. Using ephemeral per-process secret; sessions will reset on restart.');
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

export interface TokenPayload {
  id: string;
  role: string;
  email: string;
}

export function signAuthToken(user: { id: string; role: string; email: string }): string {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie('token', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    ...( { partitioned: true } as any )
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie('token', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    ...( { partitioned: true } as any )
  });
}
