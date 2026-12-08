import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { BRAND, COLLEGES, sublineFor } from '@bannerly/banner';
import { prisma, type User } from '../db';
import { env } from '../env';
import { parseOr400 } from '../lib/http';
import { saveDesign } from '../lib/banners';
import { emailAllowed, profileOf, publicUser, roleFor } from '../lib/users';
import {
  clearAuthCookie,
  clearOAuthStateCookie,
  OAUTH_STATE_COOKIE,
  setAuthCookie,
  setOAuthStateCookie,
  signOAuthState,
  signToken,
  verifyOAuthState,
} from './jwt';
import { requireAuth } from './middleware';
import { passport } from './passport';

export const authRouter = Router();

const sanitizeNext = (raw: unknown): string | null =>
  typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') ? raw : null;

const redirectSignInError = (res: Response, message: string) =>
  res.redirect(`${env.WEB_URL}/signin?error=${encodeURIComponent(message)}`);

function formatOAuthError(err: unknown) {
  const e = err as Error & { code?: unknown; statusCode?: unknown; data?: unknown; oauthError?: { statusCode?: unknown; data?: unknown } };
  return {
    name: e?.name,
    message: e?.message,
    code: e?.code,
    statusCode: e?.oauthError?.statusCode ?? e?.statusCode,
    data: e?.oauthError?.data ?? e?.data,
  };
}

const noncesMatch = (a: string, b: unknown): boolean => {
  if (typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};

const Email = z.string().trim().toLowerCase().email('Enter a valid email address.');
const RegisterSchema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(80), email: Email, password: z.string().min(8, 'Use at least 8 characters.').max(200) });
const LoginSchema = z.object({ email: Email, password: z.string().min(1, 'Enter your password.') });

authRouter.post('/register', async (req, res) => {
  const body = parseOr400(RegisterSchema, req.body, res);
  if (!body) return;
  if (!emailAllowed(body.email)) return res.status(400).json({ error: `That is not an @${env.ALLOWED_EMAIL_DOMAIN} address. Use your NetID email, for example netid@${env.ALLOWED_EMAIL_DOMAIN}.` });
  const existing = await prisma.user.findUnique({ where: { email: body.email } });
  if (existing) {
    const message = !existing.passwordHash && existing.googleId
      ? 'An account with that email already exists via Google. Continue with Google instead.'
      : 'An account with that email already exists. Sign in instead.';
    return res.status(409).json({ error: message });
  }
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
  if (!env.googleEnabled) {
    console.warn('[auth/google] Rejected: Google OAuth is not configured (missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET).');
    return redirectSignInError(res, 'Google sign-in is not configured on this server yet. Use email and password.');
  }
  const nextPath = sanitizeNext(req.query.next);
  const nonce = randomBytes(16).toString('hex');
  setOAuthStateCookie(res, nonce);
  const state = signOAuthState(nonce, nextPath);
  const hd = env.ALLOWED_EMAIL_DOMAIN && !env.ALLOWED_EMAIL_DOMAIN.includes('*') && !env.ALLOWED_EMAIL_DOMAIN.includes(',') ? env.ALLOWED_EMAIL_DOMAIN : undefined;
  console.info('[auth/google] Initiating OAuth flow', { callbackURL: `${env.API_URL}/api/auth/google/callback`, hd: hd ?? null, hasNext: !!nextPath });
  passport.authenticate('google', { scope: ['profile', 'email'], session: false, prompt: 'select_account', state, ...(hd ? { hd } : {}) })(req, res, next);
});

authRouter.get('/google/callback', (req: Request, res: Response, next: NextFunction) => {
  clearOAuthStateCookie(res);
  if (!env.googleEnabled) {
    console.warn('[auth/google/callback] Rejected: Google OAuth is not configured.');
    return redirectSignInError(res, 'Google sign-in is not configured on this server yet. Use email and password.');
  }

  const oauthError = typeof req.query.error === 'string' ? req.query.error : null;
  if (oauthError) {
    console.warn('[auth/google/callback] Google returned error:', { error: oauthError, description: req.query.error_description });
    const message = oauthError === 'access_denied' ? 'Google sign-in was canceled.' : 'Google sign-in failed. Please try again.';
    return redirectSignInError(res, message);
  }

  const stateParam = typeof req.query.state === 'string' ? req.query.state : '';
  const stateCookie = (req.cookies as Record<string, unknown> | undefined)?.[OAUTH_STATE_COOKIE];
  const statePayload = verifyOAuthState(stateParam);
  if (!statePayload || !noncesMatch(statePayload.nonce, stateCookie)) {
    console.warn('[auth/google/callback] State verification failed:', {
      hasStateParam: !!stateParam,
      stateJwtValid: !!statePayload,
      hasStateCookie: typeof stateCookie === 'string' && stateCookie.length > 0,
    });
    return redirectSignInError(res, 'Your Google sign-in session expired. Please try again.');
  }

  passport.authenticate('google', { session: false }, (err: Error | null, user: User | false, info?: { message?: string }) => {
    if (err) {
      console.error('[auth/google/callback] Strategy error:', formatOAuthError(err));
      return redirectSignInError(res, info?.message ?? 'Google sign-in failed.');
    }
    if (!user) {
      console.warn('[auth/google/callback] Sign-in rejected:', info?.message ?? 'No user returned');
      return redirectSignInError(res, info?.message ?? 'Google sign-in failed.');
    }
    setAuthCookie(res, signToken(user.id));
    const pu = publicUser(user);
    console.info('[auth/google/callback] Authenticated user:', { userId: user.id, profileComplete: pu.profileComplete });
    if (!pu.profileComplete) {
      const nextSuffix = statePayload.next ? `&next=${encodeURIComponent(statePayload.next)}` : '';
      return res.redirect(`${env.WEB_URL}/setup?via=google${nextSuffix}`);
    }
    res.redirect(`${env.WEB_URL}${statePayload.next ?? '/templates'}`);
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
