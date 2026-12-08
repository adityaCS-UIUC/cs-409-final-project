import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Request } from 'express';
import { Strategy as PassportStrategy } from 'passport-strategy';

process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:5432/bannerly';
process.env.JWT_SECRET ??= 'test-jwt-secret-at-least-16-chars';
process.env.WEB_URL ??= 'http://localhost:5173';
process.env.API_URL ??= 'http://localhost:4000';
process.env.GOOGLE_CLIENT_ID ??= 'test-google-client-id';
process.env.GOOGLE_CLIENT_SECRET ??= 'test-google-client-secret';
process.env.ALLOWED_EMAIL_DOMAIN ??= 'illinois.edu';

const [{ createApp }, { env }, { passport, resolveGoogleUser }, { signOAuthState, verifyOAuthState, verifyToken }] = await Promise.all([
  import('../src/app'),
  import('../src/env'),
  import('../src/auth/passport'),
  import('../src/auth/jwt'),
]);

type DbUser = NonNullable<Awaited<ReturnType<typeof import('../src/db').prisma.user.findUnique>>>;

function makeMemoryUserDb(initial: DbUser[] = []) {
  const users = [...initial];
  let seq = 1;
  return {
    users,
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string; googleId?: string } }) =>
        users.find((u) =>
          (where.id !== undefined && u.id === where.id) ||
          (where.email !== undefined && u.email === where.email) ||
          (where.googleId !== undefined && u.googleId === where.googleId),
        ) ?? null,
      create: async ({ data }: { data: { email: string; name: string; googleId?: string | null; role?: 'STUDENT' | 'ADMIN' } }) => {
        const created: DbUser = {
          id: `user-${seq++}`,
          email: data.email,
          name: data.name,
          passwordHash: null,
          googleId: data.googleId ?? null,
          role: data.role ?? 'STUDENT',
          college: null,
          major: null,
          gradYear: null,
          createdAt: new Date(),
        };
        users.push(created);
        return created;
      },
      update: async ({ where, data }: { where: { id: string }; data: { googleId?: string } }) => {
        const found = users.find((u) => u.id === where.id);
        if (!found) throw new Error('User not found');
        if (data.googleId !== undefined) found.googleId = data.googleId;
        return found;
      },
    },
  };
}

class MockGoogleStrategy extends PassportStrategy {
  name = 'google';
  constructor(private readonly handler: (req: Request) => { user?: DbUser; info?: { message: string } }) {
    super();
  }
  authenticate(req: Request) {
    const res = this.handler(req);
    if (res.user) return this.success(res.user);
    return this.fail(res.info ?? { message: 'Mock Google auth failed.' });
  }
}

function cookieMap(setCookies: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const header of setCookies) {
    const [pair] = header.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) out[pair.slice(0, eq).trim()] = decodeURIComponent(pair.slice(eq + 1).trim());
  }
  return out;
}

test('resolveGoogleUser enforces domain, verification, provisioning, and linking', async () => {
  const mem = makeMemoryUserDb([
    {
      id: 'existing-pw',
      email: 'alex@illinois.edu',
      name: 'Alex',
      passwordHash: 'hash',
      googleId: null,
      role: 'STUDENT',
      college: 'Grainger College of Engineering',
      major: 'Computer Science',
      gradYear: 2027,
      createdAt: new Date(),
    },
  ]);
  const db = mem as unknown as Parameters<typeof resolveGoogleUser>[1];

  const noEmail = await resolveGoogleUser({ id: 'g0', displayName: 'No Email', emails: [] }, db);
  assert.deepEqual(noEmail, { errorMessage: 'That Google account has no email address.' });

  const unverified = await resolveGoogleUser(
    { id: 'g1', displayName: 'Unverified', emails: [{ value: 'u@illinois.edu', verified: false }] },
    db,
  );
  assert.deepEqual(unverified, { errorMessage: 'Verify your Google account email address before signing in.' });

  const wrongDomain = await resolveGoogleUser(
    { id: 'g2', displayName: 'Gmail User', emails: [{ value: 'user@gmail.com', verified: true }] },
    db,
  );
  assert.deepEqual(wrongDomain, { errorMessage: `Sign in with your @${env.ALLOWED_EMAIL_DOMAIN} Google account.` });

  const created = await resolveGoogleUser(
    { id: 'g-new', displayName: 'Maya Lin', emails: [{ value: 'Maya@illinois.edu', verified: true }] },
    db,
  );
  assert.ok('user' in created);
  assert.equal(created.user.email, 'maya@illinois.edu');
  assert.equal(created.user.googleId, 'g-new');

  // Re-login by googleId works even if the user's primary email string differs
  const byGoogleId = await resolveGoogleUser(
    { id: 'g-new', displayName: 'Maya Lin', emails: [{ value: 'maya-alias@illinois.edu', verified: true }] },
    db,
  );
  assert.ok('user' in byGoogleId);
  assert.equal(byGoogleId.user.id, created.user.id);

  // Links googleId to existing password user
  const linked = await resolveGoogleUser(
    { id: 'g-alex', displayName: 'Alex', emails: [{ value: 'alex@illinois.edu', verified: true }] },
    db,
  );
  assert.ok('user' in linked);
  assert.equal(linked.user.id, 'existing-pw');
  assert.equal(linked.user.googleId, 'g-alex');

  // Rejects mismatching googleId for the same email
  const conflict = await resolveGoogleUser(
    { id: 'g-other', displayName: 'Alex Impostor', emails: [{ value: 'alex@illinois.edu', verified: true }] },
    db,
  );
  assert.deepEqual(conflict, { errorMessage: 'This email is already linked to another Google account.' });
});

test('OAuth state JWT verifies nonce and sanitizes next redirect', () => {
  const token = signOAuthState('nonce-123', '/library?tab=saved');
  assert.deepEqual(verifyOAuthState(token), { nonce: 'nonce-123', next: '/library?tab=saved' });

  const unsafeToken = signOAuthState('nonce-123', '//evil.example');
  assert.deepEqual(verifyOAuthState(unsafeToken), { nonce: 'nonce-123', next: null });

  assert.equal(verifyOAuthState(token + 'tampered'), null);
});

test('Google OAuth HTTP routes handle state, cancellation, callback, and redirects', async () => {
  const app = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as { port: number };
  const base = `http://127.0.0.1:${port}`;
  const originalStrategy = (passport as unknown as { _strategy: (name: string) => unknown })._strategy('google');

  try {
    const cfgRes = await fetch(`${base}/api/auth/config`);
    assert.equal(cfgRes.status, 200);
    assert.deepEqual(await cfgRes.json(), { googleEnabled: true, emailDomain: env.ALLOWED_EMAIL_DOMAIN });

    // 1. Initiation redirects to Google with state + hd + prompt and sets state cookie
    const initRes = await fetch(`${base}/api/auth/google?next=%2Flibrary`, { redirect: 'manual' });
    assert.equal(initRes.status, 302);
    const location = initRes.headers.get('location') ?? '';
    const authUrl = new URL(location);
    assert.equal(authUrl.origin + authUrl.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
    assert.equal(authUrl.searchParams.get('prompt'), 'select_account');
    assert.equal(authUrl.searchParams.get('hd'), env.ALLOWED_EMAIL_DOMAIN);
    assert.equal(authUrl.searchParams.get('redirect_uri'), `${env.API_URL}/api/auth/google/callback`);
    const state = authUrl.searchParams.get('state') ?? '';
    assert.ok(state.length > 0);
    const initCookies = cookieMap(initRes.headers.getSetCookie());
    assert.ok(initCookies.bannerly_oauth_state);

    // 2. User cancels Google consent
    const cancelRes = await fetch(`${base}/api/auth/google/callback?error=access_denied`, {
      redirect: 'manual',
      headers: { Cookie: `bannerly_oauth_state=${initCookies.bannerly_oauth_state}` },
    });
    assert.equal(cancelRes.status, 302);
    assert.equal(cancelRes.headers.get('location'), `${env.WEB_URL}/signin?error=Google%20sign-in%20was%20canceled.`);

    // 3. Mismatched or missing state cookie is rejected
    const badStateRes = await fetch(`${base}/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
      headers: { Cookie: 'bannerly_oauth_state=wrong-nonce' },
    });
    assert.equal(badStateRes.status, 302);
    assert.match(badStateRes.headers.get('location') ?? '', /\/signin\?error=.*expired/);

    // 4. Successful callback for incomplete profile redirects to /setup?via=google&next=/library
    const incompleteUser: DbUser = {
      id: 'u-incomplete',
      email: 'new@illinois.edu',
      name: 'New Illini',
      passwordHash: null,
      googleId: 'g-u1',
      role: 'STUDENT',
      college: null,
      major: null,
      gradYear: null,
      createdAt: new Date(),
    };
    passport.use(new MockGoogleStrategy(() => ({ user: incompleteUser })));

    const cbIncomplete = await fetch(`${base}/api/auth/google/callback?code=ok&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
      headers: { Cookie: `bannerly_oauth_state=${initCookies.bannerly_oauth_state}` },
    });
    assert.equal(cbIncomplete.status, 302);
    assert.equal(cbIncomplete.headers.get('location'), `${env.WEB_URL}/setup?via=google&next=%2Flibrary`);
    const incompleteCookies = cookieMap(cbIncomplete.headers.getSetCookie());
    assert.equal(verifyToken(incompleteCookies.bannerly_token), 'u-incomplete');

    // 5. Successful callback for complete profile redirects directly to next (/library)
    const completeUser: DbUser = {
      ...incompleteUser,
      id: 'u-complete',
      college: 'Grainger College of Engineering',
      major: 'Computer Science',
      gradYear: 2027,
    };
    passport.use(new MockGoogleStrategy(() => ({ user: completeUser })));

    const cbComplete = await fetch(`${base}/api/auth/google/callback?code=ok&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
      headers: { Cookie: `bannerly_oauth_state=${initCookies.bannerly_oauth_state}` },
    });
    assert.equal(cbComplete.status, 302);
    assert.equal(cbComplete.headers.get('location'), `${env.WEB_URL}/library`);
    const completeCookies = cookieMap(cbComplete.headers.getSetCookie());
    assert.equal(verifyToken(completeCookies.bannerly_token), 'u-complete');

    // 6. Strategy rejection redirects with error message and sets no auth cookie
    passport.use(new MockGoogleStrategy(() => ({ info: { message: 'Sign in with your @illinois.edu Google account.' } })));
    const cbRejected = await fetch(`${base}/api/auth/google/callback?code=ok&state=${encodeURIComponent(state)}`, {
      redirect: 'manual',
      headers: { Cookie: `bannerly_oauth_state=${initCookies.bannerly_oauth_state}` },
    });
    assert.equal(cbRejected.status, 302);
    assert.equal(
      cbRejected.headers.get('location'),
      `${env.WEB_URL}/signin?error=${encodeURIComponent('Sign in with your @illinois.edu Google account.')}`,
    );
    const rejectedCookies = cookieMap(cbRejected.headers.getSetCookie());
    assert.equal(rejectedCookies.bannerly_token, undefined);
  } finally {
    if (originalStrategy) passport.use(originalStrategy as PassportStrategy);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
