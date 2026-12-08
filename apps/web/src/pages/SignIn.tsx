import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BRAND, profileDesign } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, apiUrl, ApiError, type User } from '../api';
import { useSetMe } from '../auth';
import { Wordmark } from '../components/ui';

export function SignIn() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const setMe = useSetMe();
  const config = useQuery({ queryKey: ['auth-config'], queryFn: () => api<{ googleEnabled: boolean; emailDomain: string }>('/api/auth/config') });
  const domain = config.data?.emailDomain ?? BRAND.emailDomain;
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(params.get('error'));
  const [busy, setBusy] = useState(false);
  const next = params.get('next');

  const finish = (user: User) => { setMe(user); nav(user.profileComplete ? (next && next.startsWith('/') ? next : '/templates') : '/setup', { replace: true }); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const em = email.trim().toLowerCase();
    if (!em) return setErr('Enter your school email address.');
    if (!new RegExp(`^[a-z0-9._-]+@${domain.replace('.', '\\.')}$`, 'i').test(em)) return setErr(`That is not an @${domain} address. Use your NetID email, for example netid@${domain}.`);
    if (!password) return setErr('Enter your password.');
    if (mode === 'register' && !name.trim()) return setErr('Enter your name.');
    setBusy(true);
    try {
      const r = await api<{ user: User }>(mode === 'register' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', json: mode === 'register' ? { name, email: em, password } : { email: em, password } });
      finish(r.user);
    } catch (ex) {
      setErr(ex instanceof ApiError ? ex.message : 'Could not reach the server. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-[1328px] items-center px-4 sm:px-6 lg:px-8"><Link to="/"><Wordmark /></Link></header>
      <main className="mx-auto grid max-w-[1328px] gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[380px_1fr] lg:px-8 lg:py-20">
        <form onSubmit={submit} className="enter" noValidate>
          <h1 className="text-[34px] leading-[1.05] font-semibold tracking-tight">{mode === 'register' ? `Create your ${BRAND.accountLabel} account` : `Sign in with your ${BRAND.accountLabel} account`}</h1>
          <a href={apiUrl('/api/auth/google')} className="btn-secondary mt-7 w-full">Continue with Google</a>
          <div className="my-5 flex items-center gap-3 text-[12px] text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          {mode === 'register' && (
            <label className="label">Name<input className="field mt-1.5 font-normal" value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" autoComplete="name" /></label>
          )}
          <label className="label mt-4">{BRAND.accountLabel} email
            <input className={`field mt-1.5 font-normal ${err ? 'border-danger' : ''}`} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} placeholder={`netid@${domain}`} autoComplete="email" />
          </label>
          <label className="label mt-4">Password
            <input className="field mt-1.5 font-normal" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
          </label>
          {err && <p role="alert" className="mt-2 text-[13px] leading-snug text-danger">{err}</p>}
          <button type="submit" disabled={busy} className="btn-ghost mt-5 w-full">{busy ? 'One moment…' : mode === 'register' ? 'Create account' : 'Continue with email'}</button>
          <p className="mt-4 text-[13px] text-muted">
            {mode === 'register' ? 'Already have an account? ' : 'First time here? '}
            <button type="button" className="link text-ink" onClick={() => { setMode(mode === 'register' ? 'signin' : 'register'); setErr(null); }}>{mode === 'register' ? 'Sign in' : 'Create an account'}</button>
          </p>
        </form>
        <div className="enter enter-2 self-center">
          <BannerView design={profileDesign({ name: '', college: null, major: null, gradYear: null })} className="rounded-md" />
          <p className="mt-3 text-[13px] text-muted">Your banner. It fills in on the next screen.</p>
        </div>
      </main>
    </div>
  );
}
