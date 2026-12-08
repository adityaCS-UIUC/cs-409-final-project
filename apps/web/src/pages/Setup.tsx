import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { COLLEGES, profileDesign, type PaletteKey } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, ApiError, type User } from '../api';
import { useMe, useSetMe } from '../auth';
import { useToast } from '../components/Toast';
import { Wordmark } from '../components/ui';
import { Link } from 'react-router';

const YEARS = [2026, 2027, 2028, 2029, 2030];

export function Setup() {
  const me = useMe();
  const setMe = useSetMe();
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const editing = params.get('edit') === '1' && !!me.data?.profileComplete;
  const viaGoogle = params.get('via') === 'google';
  const rawNext = params.get('next');
  const safeNext = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null;
  const [name, setName] = useState(''), [college, setCollege] = useState(''), [major, setMajor] = useState(''), [year, setYear] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState(false);

  // Pre-fill from the account; Google sign-ups get the typing effect
  useEffect(() => {
    const u = me.data;
    if (!u || typed) return;
    setTyped(true);
    setCollege(u.profile.college ?? ''); setMajor(u.profile.major ?? ''); setYear(u.profile.gradYear);
    const full = u.name ?? '';
    if (!viaGoogle || editing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setName(full); return; }
    let i = 0;
    const tick = () => { i++; setName(full.slice(0, i)); if (i < full.length) window.setTimeout(tick, 45); };
    window.setTimeout(tick, 420);
  }, [me.data, typed, viaGoogle, editing]);

  const missing = !name.trim() ? 'your name' : !college ? 'your college' : !major.trim() ? 'your major' : !year ? 'your graduation year' : '';
  const design = profileDesign({ name, college: college || null, major: major || null, gradYear: year }, college ? undefined : ('paper' as PaletteKey));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (missing) return setErr(`Add ${missing} to continue.`);
    setBusy(true); setErr(null);
    try {
      const r = await api<{ user: User; updatedBanners: number }>('/api/me', { method: 'PATCH', json: { name: name.trim(), college, major: major.trim(), gradYear: year } });
      setMe(r.user);
      if (editing) toast(r.updatedBanners ? `${r.updatedBanners} saved banner${r.updatedBanners === 1 ? '' : 's'} updated with your new details` : 'Details updated');
      nav(!editing && safeNext ? safeNext : '/templates');
    } catch (ex) { setErr(ex instanceof ApiError ? ex.message : 'Could not save. Try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-[1328px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/"><Wordmark /></Link>
        {editing && <Link to="/templates" className="text-[15px] font-medium hover:underline">Cancel</Link>}
      </header>
      <main className="mx-auto max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-md"><BannerView design={design} live /></div>
        <h1 className="enter mt-9 text-[40px] leading-none font-semibold tracking-tight">{editing ? 'Update your details.' : 'Enter your details once.'}</h1>
        <p className="enter enter-1 mt-2 text-[15px] text-muted">{editing ? 'Saved banners that use these details will update.' : viaGoogle ? 'Name from your Google account. Edit if needed.' : 'One screen. You will not be asked again.'}</p>
        <form onSubmit={submit} className="enter enter-2 mt-6 grid gap-5 md:grid-cols-4" noValidate>
          <label className="label">Name<input className="field mt-1.5 font-normal" value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" maxLength={40} /></label>
          <label className="label">College
            <select className="field mt-1.5 font-normal" value={college} onChange={(e) => setCollege(e.target.value)}>
              <option value="">Choose your college</option>
              {COLLEGES.map((c) => <option key={c.key} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          <label className="label">Major<input className="field mt-1.5 font-normal" value={major} onChange={(e) => setMajor(e.target.value)} placeholder="Computer Science" maxLength={64} /></label>
          <div><span className="label">Graduation year</span>
            <div className="mt-1.5 grid grid-cols-5 overflow-hidden rounded-md border border-border bg-white">
              {YEARS.map((y) => <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)} className={`h-12 text-[15px] font-medium transition-colors ${year === y ? 'bg-ink text-paper' : 'hover:bg-paper-2'}`}>{y}</button>)}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 md:col-span-4">
            <button type="submit" disabled={!!missing || busy} className="btn-primary h-12 px-6">{busy ? 'Saving…' : editing ? 'Update my banners' : 'See my templates'}</button>
            <span className={`text-[13px] ${err ? 'text-danger' : 'text-muted'}`}>{err ?? (missing ? `Add ${missing} to continue.` : 'Every template will open with these details.')}</span>
          </div>
        </form>
      </main>
    </div>
  );
}
