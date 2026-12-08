import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import { env } from '../env';

export const COOKIE = 'bannerly_token';
export const OAUTH_STATE_COOKIE = 'bannerly_oauth_state';
const WEEK = 7 * 24 * 3600;
const OAUTH_STATE_TTL = 10 * 60;

export const signToken = (userId: string) => jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: WEEK });

export function verifyToken(token: string): string | null {
  try {
    const p = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    return typeof p.sub === 'string' ? p.sub : null;
  } catch { return null; }
}

export interface OAuthStatePayload {
  nonce: string;
  next: string | null;
}

export function signOAuthState(nonce: string, next: string | null = null): string {
  return jwt.sign({ purpose: 'google-oauth', nonce, next }, env.JWT_SECRET, { expiresIn: OAUTH_STATE_TTL });
}

export function verifyOAuthState(token: string): OAuthStatePayload | null {
  try {
    const p = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload & { purpose?: unknown; nonce?: unknown; next?: unknown };
    if (p.purpose !== 'google-oauth' || typeof p.nonce !== 'string' || !p.nonce) return null;
    const next = typeof p.next === 'string' && p.next.startsWith('/') && !p.next.startsWith('//') ? p.next : null;
    return { nonce: p.nonce, next };
  } catch { return null; }
}

const cookieOpts = () => ({ httpOnly: true, sameSite: env.isProd ? ('none' as const) : ('lax' as const), secure: env.isProd, path: '/' });
export const setAuthCookie = (res: Response, token: string) => res.cookie(COOKIE, token, { ...cookieOpts(), maxAge: WEEK * 1000 });
export const clearAuthCookie = (res: Response) => res.clearCookie(COOKIE, cookieOpts());

const oauthStateCookieOpts = () => ({ httpOnly: true, sameSite: 'lax' as const, secure: env.isProd, path: '/api/auth/google' });
export const setOAuthStateCookie = (res: Response, nonce: string) => res.cookie(OAUTH_STATE_COOKIE, nonce, { ...oauthStateCookieOpts(), maxAge: OAUTH_STATE_TTL * 1000 });
export const clearOAuthStateCookie = (res: Response) => res.clearCookie(OAUTH_STATE_COOKIE, oauthStateCookieOpts());
