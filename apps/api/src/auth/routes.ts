import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { BRAND, COLLEGES, sublineFor } from '@bannerly/banner';
import { prisma, type User } from '../db';
import { env } from '../env';
import { parseOr400 } from '../lib/http';
import { saveDesign } from '../lib/banners';
import { emailAllowed, profileOf, publicUser, roleFor } from '../lib/users';
import { clearAuthCookie, setAuthCookie, signToken } from './jwt';
import { requireAuth } from './middleware';
import { passport } from './passport';

export const authRouter = Router();

const Email = z.string().trim().toLowerCase().email('Enter a valid email address.');
const RegisterSchema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(80), email: Email, password: z.string().min(8, 'Use at least 8 characters.').max(200) });
const LoginSchema = z.object({ email: Email, password: z.string().min(1, 'Enter your password.') });

authRouter.post('/register', async (req, res) => {
  const body = parseOr400(RegisterSchema, req.body, res);
  if (!body) return;
  if (!emailAllowed(body.email)) return res.status(400).json({ error: `That is not an @${env.ALLOWED_EMAIL_DOMAIN} address. Use your NetID email, for example netid@${env.ALLOWED_EMAIL_DOMAIN}.` });
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) return res.status(409).json({ error: 'An account with that email already exists. Sign in instead.' });
  const user = await prisma.user.create({ data: { email: body.email, name: body.name, passwordHash: await bcrypt.hash(body.password, 10), role: roleFor(body.email) } });
  setAuthCookie(res, signToken(user.id));
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post('/login', (req, res, next) => {
  if (!parseOr400(LoginSchema, req.body, res)) return;
  passport.authenticate('local', { session: false }, (err: Error | null, user: User | false, info?: { message?: string }) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: info?.message ?? 'Sign in failed.' });
    setAuthCookie(res, signToken(user.id));
    res.json({ user: publicUser(user) });
  })(req, res, next);
});

authRouter.post('/logout', (_req, res) => { clearAuthCookie(res); res.json({ ok: true }); });

authRouter.get('/google', (req: Request, res: Response, next: NextFunction) => {
  if (!env.googleEnabled) return res.redirect(`${env.WEB_URL}/signin?error=${encodeURIComponent('Google sign-in is not configured on this server yet. Use email and password.')}`);
  passport.authenticate('google', { scope: ['profile', 'email'], session: false, prompt: 'select_account', hd: env.ALLOWED_EMAIL_DOMAIN } as Record<string, unknown>)(req, res, next);
});

authRouter.get('/google/callback', (req: Request, res: Response, next: NextFunction) => {
  passport.authenticate('google', { session: false }, (err: Error | null, user: User | false, info?: { message?: string }) => {
    if (err || !user) return res.redirect(`${env.WEB_URL}/signin?error=${encodeURIComponent(info?.message ?? 'Google sign-in failed.')}`);
    setAuthCookie(res, signToken(user.id));
    const pu = publicUser(user);
    res.redirect(`${env.WEB_URL}/${pu.profileComplete ? 'templates' : 'setup?via=google'}`);
  })(req, res, next);
});

authRouter.get('/config', (_req, res) => res.json({ googleEnabled: env.googleEnabled, emailDomain: env.ALLOWED_EMAIL_DOMAIN }));

// ---------- me ----------
export const meRouter = Router();

meRouter.get('/', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

const ProfileSchema = z.object({
  name: z.string().trim().min(1, 'Add your name to continue.').max(40),
  college: z.string().refine((c) => COLLEGES.some((x) => x.name === c), 'Choose your college.'),
  major: z.string().trim().min(1, 'Add your major to continue.').max(64),
  gradYear: z.number().int().min(2024).max(2035),
});

// also updates saved banners that still use the old name or subline
meRouter.patch('/', requireAuth, async (req, res) => {
  const body = parseOr400(ProfileSchema, req.body, res);
  if (!body) return;
  const me = req.user!;
  const oldProfile = profileOf(me), oldSub = sublineFor(oldProfile);
  const user = await prisma.user.update({ where: { id: me.id }, data: body });
  const newSub = sublineFor(profileOf(user));
  let updated = 0;
  const banners = await prisma.banner.findMany({ where: { userId: me.id } });
  for (const b of banners) {
    const d = { ...(b.design as Record<string, unknown>) } as { headline: string; subline: string; logoText?: string };
    let changed = false;
    if (d.headline === oldProfile.name && body.name !== oldProfile.name) { d.headline = body.name; changed = true; }
    if (d.subline === oldSub && newSub !== oldSub) { d.subline = newSub; changed = true; }
    if (oldProfile.college !== body.college) { changed = true; }
    if (!changed) continue;
    const c = COLLEGES.find((x) => x.name === body.college);
    d.logoText = c ? c.short : BRAND.wordmarkFallback;
    await saveDesign(b.id, d);
    updated++;
  }
  res.json({ user: publicUser(user), updatedBanners: updated });
});
