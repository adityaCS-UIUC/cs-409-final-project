import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import bcrypt from 'bcryptjs';
import { prisma } from '../db';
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

if (env.googleEnabled) {
  passport.use(new GoogleStrategy(
    { clientID: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET!, callbackURL: `${env.API_URL}/api/auth/google/callback` },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        if (!email) return done(null, false, { message: 'That Google account has no email address.' });
        if (!emailAllowed(email)) return done(null, false, { message: `Sign in with your @${env.ALLOWED_EMAIL_DOMAIN} Google account.` });
        let user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          user = await prisma.user.create({ data: { email, name: profile.displayName || email.split('@')[0], googleId: profile.id, role: roleFor(email) } });
        } else if (!user.googleId) {
          user = await prisma.user.update({ where: { id: user.id }, data: { googleId: profile.id } });
        }
        return done(null, user);
      } catch (err) { return done(err as Error); }
    },
  ));
}

export { passport };
