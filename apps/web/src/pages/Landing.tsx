import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { collegeByName, DEMO_PROFILES, profileDesign, type PaletteKey } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { useMe } from '../auth';
import { initials } from '../api';
import { Wordmark } from '../components/ui';
import { LinkedInCard } from '../components/LinkedInCard';

interface Demo { name: string; major: string; college: string; year: number | null; pal: PaletteKey; card: boolean }
const EMPTY: Demo = { name: '', major: '', college: '', year: null, pal: 'paper', card: false };

// Hero demo: types in a profile, then drops the card over the banner
function useDemo(): Demo {
  const [demo, setDemo] = useState<Demo>(EMPTY);
  useEffect(() => {
    let i = -1, timer = 0, cancelled = false;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const run = () => {
      i = (i + 1) % DEMO_PROFILES.length;
      const S = DEMO_PROFILES[i], major = S.major ?? '', college = S.college ?? '';
      const pal = collegeByName(college)?.pal ?? 'paper';
      if (reduce) { setDemo({ name: S.name, major, college, year: S.gradYear, pal, card: true }); timer = window.setTimeout(run, 6000); return; }
      const steps: Array<[number, () => void]> = [[350, () => setDemo(EMPTY)]];
      for (let k = 1; k <= S.name.length; k++) steps.push([55, () => setDemo((d) => ({ ...d, name: S.name.slice(0, k) }))]);
      for (let k = 2; k <= major.length; k += 2) steps.push([k === 2 ? 220 : 40, () => setDemo((d) => ({ ...d, major: major.slice(0, k) }))]);
      steps.push([40, () => setDemo((d) => ({ ...d, major }))]);
      steps.push([260, () => setDemo((d) => ({ ...d, college, pal }))]);
      steps.push([260, () => setDemo((d) => ({ ...d, year: S.gradYear }))]);
      steps.push([420, () => setDemo((d) => ({ ...d, card: true }))]);
      steps.push([3800, () => {}]);
      let k = 0;
      const next = () => {
        if (cancelled) return;
        if (k >= steps.length) return run();
        const [ms, fn] = steps[k++];
        timer = window.setTimeout(() => { fn(); next(); }, ms);
      };
      next();
    };
    run();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);
  return demo;
}

export function Landing() {
  const me = useMe();
  const d = useDemo();
  const design = profileDesign({ name: d.name, major: d.major, college: d.college || null, gradYear: d.year }, d.pal);
  const cta = me.data ? (me.data.profileComplete ? '/templates' : '/setup') : '/signin';
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-[1328px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Wordmark />
        <Link to={cta} className="text-[15px] font-medium hover:underline">{me.data ? 'My templates' : 'Sign in'}</Link>
      </header>
      <main className="mx-auto max-w-[1328px] px-4 pb-24 sm:px-6 lg:px-8">
        <section className="pt-12 sm:pt-20">
          <h1 className="enter max-w-[14ch] text-[clamp(44px,8vw,112px)] leading-[.95] font-semibold tracking-[-.045em]">A LinkedIn banner with your name already on it.</h1>
          <p className="enter enter-2 mt-6 max-w-[38ch] text-[17px] leading-relaxed text-ink/80">Enter your name, college, major and class year once. Every template arrives filled in, checked against your profile photo, ready to download.</p>
          <div className="enter enter-3 mt-8 flex flex-wrap items-center gap-4">
            <Link to={cta} className="btn-primary h-12 px-7 text-base">Make mine</Link>
            <span className="text-[13px] text-muted">For University of Illinois students. Sign in with @illinois.edu.</span>
          </div>
        </section>
        <section className="mt-16 border-t border-line pt-5">
          <div className="grid grid-cols-2 gap-4 text-[15px] sm:grid-cols-4">
            {[['Name', d.name], ['Major', d.major], ['College', d.college], ['Class of', d.year ? String(d.year) : '']].map(([k, v]) => (
              <div key={k}><div className="text-[12px] text-muted">{k}</div><div className="min-h-6 font-medium">{v || <span className="text-border">—</span>}</div></div>
            ))}
          </div>
          <div className="relative mt-4 overflow-hidden rounded-md">
            <BannerView design={design} live />
          </div>
          <div className="relative mt-6 transition-opacity duration-300" style={{ opacity: d.card ? 1 : 0 }}>
            {d.card && <LinkedInCard design={design} name={d.name} headline={`${d.major} student at the University of Illinois Urbana-Champaign`} initials={initials(d.name)} mobile={false} dark={false} animate />}
          </div>
        </section>
        <section className="mt-20 grid gap-8 border-t border-line pt-10 sm:grid-cols-3">
          {[
            ['Curated, not blank', 'Pick a palette, a type pairing and a text position. The template does the rest, so it never looks home-made.'],
            ['Checked against your photo', 'See the banner behind a LinkedIn profile card, on desktop and in the mobile crop, before you download.'],
            ['Saved, versioned, shareable', 'Every banner lives in your library with history. Change majors and your banners update with you.'],
          ].map(([h, b]) => <div key={h}><h2 className="text-lg font-semibold">{h}</h2><p className="mt-2 text-[15px] leading-relaxed text-muted">{b}</p></div>)}
        </section>
      </main>
    </div>
  );
}
