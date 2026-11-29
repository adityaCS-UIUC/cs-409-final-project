import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../db';
import { COOKIE, verifyToken } from './jwt';

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
  const token = (req.cookies as Record<string, string> | undefined)?.[COOKIE] ?? bearer;
  if (token) {
    const id = verifyToken(token);
    if (id) {
      const user = await prisma.user.findUnique({ where: { id } });
      if (user) req.user = user;
    }
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Sign in required' });
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Sign in required' });
  if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Administrators only' });
  next();
}
