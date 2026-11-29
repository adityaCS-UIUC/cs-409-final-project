import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import { env } from '../env';

export const COOKIE = 'bannerly_token';
const WEEK = 7 * 24 * 3600;

export const signToken = (userId: string) => jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: WEEK });

export function verifyToken(token: string): string | null {
  try {
    const p = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    return typeof p.sub === 'string' ? p.sub : null;
  } catch { return null; }
}

const cookieOpts = () => ({ httpOnly: true, sameSite: env.isProd ? ('none' as const) : ('lax' as const), secure: env.isProd, path: '/' });
export const setAuthCookie = (res: Response, token: string) => res.cookie(COOKIE, token, { ...cookieOpts(), maxAge: WEEK * 1000 });
export const clearAuthCookie = (res: Response) => res.clearCookie(COOKIE, cookieOpts());
