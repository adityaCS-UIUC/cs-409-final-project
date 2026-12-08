import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy, type Profile as GoogleProfile } from 'passport-google-oauth20';
import bcrypt from 'bcryptjs';
import { prisma, type User } from '../db';
import { env } from '../env';
import { emailAllowed, roleFor } from '../lib/users';

passport.use(new LocalStrategy({ usernameField: 'email', passwordField: 'password', session: false }, async (email, password, done) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user) return done(null, false, { message: 'No account with that email. Create one below.' });
    if (!user.passwordHash) return done(null, false, { message: 'This account uses Google sign-in.' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return done(null, false, { message: 'Wrong password.' });
    return done(null, user);
  } catch (err) { return done(err as Error); }
}));

export type GoogleResolveResult = { user: User } | { errorMessage: string };

/**
 * Resolve or provision a Bannerly user from a verified Google OAuth profile.
 */
export async function resolveGoogleUser(
  profile: Pick<GoogleProfile, 'id' | 'displayName' | 'emails'> & { _json?: { email_verified?: boolean } },
  db: Pick<typeof prisma, 'user'> = prisma,
): Promise<GoogleResolveResult> {
  const primaryEmail = profile.emails?.[0];
  const email = primaryEmail?.value?.trim().toLowerCase();
  if (!email) return { errorMessage: 'That Google account has no email address.' };

  const verified = primaryEmail?.verified ?? profile._json?.email_verified;
  if (verified === false) return { errorMessage: 'Verify your Google account email address before signing in.' };
  if (!emailAllowed(email)) return { errorMessage: `Sign in with your @${env.ALLOWED_EMAIL_DOMAIN} Google account.` };

  let user = await db.user.findUnique({ where: { googleId: profile.id } });
  if (user) {
    if (!emailAllowed(user.email)) return { errorMessage: `Sign in with your @${env.ALLOWED_EMAIL_DOMAIN} Google account.` };
    return { user };
  }

  user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const name = (profile.displayName || email.split('@')[0]).trim().slice(0, 80) || email.split('@')[0];
    user = await db.user.create({ data: { email, name, googleId: profile.id, role: roleFor(email) } });
    return { user };
  }

  if (user.googleId && user.googleId !== profile.id) {
    return { errorMessage: 'This email is already linked to another Google account.' };
  }
  if (!user.googleId) {
    user = await db.user.update({ where: { id: user.id }, data: { googleId: profile.id } });
  }
  return { user };
}

if (env.googleEnabled) {
  passport.use(new GoogleStrategy(
    { clientID: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, callbackURL: `${env.API_URL}/api/auth/google/callback` },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const result = await resolveGoogleUser(profile);
        if ('errorMessage' in result) {
          console.warn('[auth/google] Profile rejected:', result.errorMessage);
          return done(null, false, { message: result.errorMessage });
        }
        return done(null, result.user);
      } catch (err) {
        console.error('[auth/google] User resolution error:', err);
        return done(err as Error);
      }
    },
  ));
}

export { passport };
