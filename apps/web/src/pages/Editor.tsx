import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { designFor, FONTS, ProfileUrlSchema, PALETTES, suggestTaglines, type Design, type FontKey, type PaletteKey, type TextPos } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, type Banner } from '../api';
import { Spinner, useMe } from '../auth';
import { useBanner, useSetBanner, useTemplate } from '../hooks';
import { FlowHeader } from '../components/Shell';
import { useToast } from '../components/Toast';
import { Seg, Switch } from '../components/ui';

type SectionKey = 'text' | 'palette' | 'type' | 'pos' | 'extras';

// Kept outside Editor so inputs keep focus between renders
function Section({ title, open, summary, onToggle, children }: { title: string; open: boolean; summary: string; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="border-b border-line py-4">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <span className="text-[15px] font-semibold">{title}</span>
        <span className="truncate pl-4 text-[13px] text-muted">{summary}</span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="overflow-hidden"><div className="pt-3">{children}</div></div>
      </div>
    </section>
  );
}

export function Editor() {
  const { id } = useParams();
  const me = useMe();
  const nav = useNavigate();
  const toast = useToast();
  const banner = useBanner(id);
  const template = useTemplate(banner.data?.templateId);
  const setBanner = useSetBanner();
  const [design, setDesign] = useState<Design | null>(null);
  const [hist, setHist] = useState<Design[]>([]), [future, setFuture] = useState<Design[]>([]);
  const [open, setOpen] = useState<Record<SectionKey, boolean>>({ text: true, palette: true, type: false, pos: true, extras: false });
  const designRef = useRef<Design | null>(null), histRef = useRef<Design[]>([]), futureRef = useRef<Design[]>([]);
  const [qrError, setQrError] = useState('');
  const [taglineOffset, setTaglineOffset] = useState(0);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error' | 'invalid'>('saved');
  const [versionsOpen, setVersionsOpen] = useState(false);
  const lastKey = useRef<{ key: string; at: number } | null>(null);
  const saveTimer = useRef<number>(0);
  const pending = useRef<Design | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);

  useEffect(() => { if (banner.data && !designRef.current) { designRef.current = banner.data.design; setDesign(banner.data.design); } }, [banner.data]);

  const save = useCallback(async (d: Design) => {
    if (!id) return false;
    setStatus('saving');
    try { const r = await api<{ banner: Banner }>(`/api/banners/${id}`, { method: 'PATCH', json: { design: d } }); setBanner(r.banner); setStatus('saved'); return true; }
    catch { setStatus('error'); return false; }
  }, [id, setBanner]);

  // Drain all queued edits before Preview. Keep a failed draft available to retry.
  const flush = useCallback((): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const task = async () => {
      try {
        while (pending.current) {
          const next = pending.current; pending.current = null;
          if (!await save(next)) { pending.current ??= next; return false; }
        }
        return true;
      } finally { inFlight.current = null; }
    };
    // Defer the drain so inFlight is assigned before its finally can run.
    inFlight.current = Promise.resolve().then(task);
    return inFlight.current;
  }, [save]);
  const queueSave = useCallback((d: Design) => {
    pending.current = d;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void flush(), 700);
  }, [flush]);
  useEffect(() => () => { window.clearTimeout(saveTimer.current); void flush(); }, [flush]);

  // Keep event state in refs so StrictMode can replay renders without replaying saves.
  // 'invalid' (a bad QR link, caught before any request is sent) is kept distinct from 'error'
  // (the save itself failed) so the status text never blames the network for a typo.
  const update = useCallback((next: Design) => {
    designRef.current = next; setDesign(next);
    if (ProfileUrlSchema.safeParse(next.qrUrl ?? '').success) { setStatus('saving'); queueSave(next); }
    else { window.clearTimeout(saveTimer.current); pending.current = null; setStatus('invalid'); }
  }, [queueSave]);
  const edit = useCallback((patch: Partial<Design>, key?: string) => {
    const cur = designRef.current; if (!cur) return;
    const now = Date.now();
    const coalesce = key && lastKey.current?.key === key && now - lastKey.current.at < 900;
    if (!coalesce) { histRef.current = [...histRef.current.slice(-49), cur]; setHist(histRef.current); }
    lastKey.current = key ? { key, at: now } : null;
    futureRef.current = []; setFuture([]); update({ ...cur, ...patch });
  }, [update]);
  const replace = useCallback((next: Design) => {
    const cur = designRef.current;
    if (cur) { histRef.current = [...histRef.current.slice(-49), cur]; setHist(histRef.current); }
    futureRef.current = []; setFuture([]); lastKey.current = null; update(next);
  }, [update]);
  const undo = useCallback(() => {
    const prev = histRef.current.at(-1), cur = designRef.current; if (!prev || !cur) return;
    histRef.current = histRef.current.slice(0, -1); setHist(histRef.current);
    futureRef.current = [...futureRef.current, cur]; setFuture(futureRef.current);
    lastKey.current = null; update(prev);
  }, [update]);
  const redo = useCallback(() => {
    const next = futureRef.current.at(-1), cur = designRef.current; if (!next || !cur) return;
    futureRef.current = futureRef.current.slice(0, -1); setFuture(futureRef.current);
    histRef.current = [...histRef.current, cur]; setHist(histRef.current);
    lastKey.current = null; update(next);
  }, [update]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault(); if (e.shiftKey) redo(); else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  if (banner.isError) return <div className="p-10 text-center text-danger">That banner could not be loaded.</div>;
  if (!banner.data || !design || !me.data) return <Spinner label="Opening editor" />;
  const b = banner.data, d = design, user = me.data;
  const toggle = (k: SectionKey) => () => setOpen({ ...open, [k]: !open[k] });
  const summary: Record<SectionKey, string> = { text: open.text ? '' : d.headline, palette: PALETTES[d.palette].name, type: FONTS[d.fonts].name, pos: d.pos[0].toUpperCase() + d.pos.slice(1), extras: [d.logo && 'Logo', d.qr && 'QR'].filter(Boolean).join(', ') || 'Off' };
  // Not b.versions.length: old versions are pruned server-side, so the row count can lag behind n.
  const version = b.versions.at(-1)?.n ?? 0;
  const goPreview = async () => {
    if (!ProfileUrlSchema.safeParse(d.qrUrl ?? '').success) { setQrError('Fix the profile link before previewing.'); return; }
    window.clearTimeout(saveTimer.current); if (await flush()) nav(`/banners/${b.id}/preview`);
  };
  const restore = (n: number) => { setVersionsOpen(false); const v = b.versions.find((x) => x.n === n); if (v) { replace(v.design); toast(`Restored version ${n}`); } };
  // Suggestions are personal ("Major · Class of Year" ideas); hide them when a community template
  // has repurposed the subline for something else, like an RSO's "Organization" field.
  const sublineIsPersonal = (template.data?.sublineLabel ?? 'Subline') === 'Subline';
  const taglinePool = suggestTaglines(user.profile.major);
  const taglines = Array.from({ length: Math.min(3, taglinePool.length) }, (_, i) => taglinePool[(taglineOffset + i) % taglinePool.length]);
  const reset = () => { if (template.data) { replace(designFor(template.data, user.profile)); toast('Reset to the template defaults'); } };

  return (
    <div className="flex min-h-screen flex-col">
      <FlowHeader bannerId={b.id} templateName={b.templateName ?? ''} step="edit" back={{ to: '/templates', label: 'Templates' }} right={
        <>
          <span className="hidden text-[13px] text-muted lg:inline">{status === 'saving' ? 'Saving…' : status === 'error' ? 'Not saved. Check your connection.' : status === 'invalid' ? 'Not saved. Fix the profile link.' : 'Saved to Library'}</span>
          {status === 'error' && <button type="button" className="link text-sm text-danger" onClick={() => { pending.current = d; void flush(); }}>Retry save</button>}
          {status === 'invalid' && <button type="button" className="link text-sm text-danger" onClick={() => setOpen({ ...open, extras: true })}>Fix link</button>}
          <div className="relative">
            <button type="button" onClick={() => setVersionsOpen(!versionsOpen)} className="h-9 rounded-md border border-border bg-white px-2.5 font-mono text-[13px]" aria-haspopup="menu" aria-expanded={versionsOpen}>v{version}</button>
            {versionsOpen && (
              <div role="menu" className="absolute right-0 z-20 mt-1 w-56 rounded-md border border-border bg-white p-1 shadow-lg">
                {[...b.versions].reverse().map((v) => <button key={v.n} role="menuitem" type="button" onClick={() => restore(v.n)} className="flex w-full justify-between rounded px-2.5 py-2 text-left text-sm hover:bg-paper-2"><span>Version {v.n}</span><span className="text-muted">{v.n === version ? 'Current' : 'Restore'}</span></button>)}
              </div>
            )}
          </div>
          <button type="button" onClick={undo} disabled={!hist.length} aria-label="Undo" className="text-[15px] font-medium disabled:text-[#B5AFA4]"><span className="sm:hidden">↶</span><span className="hidden sm:inline">Undo</span></button>
          <button type="button" onClick={redo} disabled={!future.length} aria-label="Redo" className="text-[15px] font-medium disabled:text-[#B5AFA4]"><span className="sm:hidden">↷</span><span className="hidden sm:inline">Redo</span></button>
          <button type="button" onClick={() => void goPreview()} className="btn-primary h-10 px-4 text-sm">Preview</button>
        </>
      } />
      <div className="grid flex-1 lg:grid-cols-[400px_1fr]">
        <aside className="order-2 border-t border-line px-6 py-4 lg:order-1 lg:border-t-0 lg:border-r">
          <Section title="Text" open={open.text} summary={summary.text} onToggle={toggle('text')}>
            <label className="label">{template.data?.headlineLabel ?? 'Headline'}<input className="field mt-1.5 h-11 font-normal" value={d.headline} maxLength={40} onChange={(e) => edit({ headline: e.target.value }, 'headline')} /></label>
            <label className="label mt-3">{template.data?.sublineLabel ?? 'Subline'}<input className="field mt-1.5 h-11 font-normal" value={d.subline} maxLength={64} onChange={(e) => edit({ subline: e.target.value }, 'subline')} /></label>
            {user.profile.major && sublineIsPersonal && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-muted">Tagline ideas:</span>
                {taglines.map((t) => (
                  <button key={t} type="button" onClick={() => edit({ subline: t }, 'subline')} className="rounded-full border border-line px-2.5 py-1 text-[12px] hover:border-ink hover:bg-paper-2">{t}</button>
                ))}
                {taglinePool.length > 3 && (
                  <button type="button" onClick={() => setTaglineOffset((o) => (o + 3) % taglinePool.length)} className="text-[12px] text-muted underline hover:text-ink">More ideas</button>
                )}
              </div>
            )}
          </Section>
          <Section title="Palette" open={open.palette} summary={summary.palette} onToggle={toggle('palette')}>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Palette">
              {(Object.keys(PALETTES) as PaletteKey[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={d.palette === k} aria-label={PALETTES[k].name} title={PALETTES[k].name} onClick={() => edit({ palette: k })}
                  className="h-12 w-12 overflow-hidden rounded-md transition-transform hover:scale-105" style={{ outline: d.palette === k ? '2px solid #171512' : '1px solid rgba(23,21,18,.12)', outlineOffset: 1 }}>
                  <span className="block h-2/3" style={{ background: PALETTES[k].bg }} /><span className="block h-1/3" style={{ background: PALETTES[k].accent }} />
                </button>
              ))}
            </div>
          </Section>
          <Section title="Type" open={open.type} summary={summary.type} onToggle={toggle('type')}>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Type pairing">
              {(Object.keys(FONTS) as FontKey[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={d.fonts === k} onClick={() => edit({ fonts: k })} className="h-14 rounded-md border bg-white px-3 text-left text-[19px] leading-none" style={{ fontFamily: `"${FONTS[k].h}",sans-serif`, fontWeight: FONTS[k].hw, borderColor: d.fonts === k ? '#171512' : '#D9D3C8' }}>{FONTS[k].name}</button>
              ))}
            </div>
          </Section>
          <Section title="Text position" open={open.pos} summary={summary.pos} onToggle={toggle('pos')}>
            <Seg<TextPos> ariaLabel="Text position" className="w-full [&>button]:flex-1" value={d.pos} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} onChange={(pos) => edit({ pos })} />
            <p className="mt-2 text-[13px] text-muted">{d.pos === 'left' ? 'Left text sits under the profile photo. Check it in Preview.' : 'Clear of the profile photo on desktop.'}</p>
          </Section>
          <Section title="Logo and QR" open={open.extras} summary={summary.extras} onToggle={toggle('extras')}>
            <Switch on={d.logo} label="College wordmark" onToggle={() => edit({ logo: !d.logo })} />
            <label className="label mt-3">Profile or portfolio link
              <input className="field mt-1.5 h-11 font-normal" type="url" placeholder="https://www.linkedin.com/in/your-name" value={d.qrUrl ?? ''} onChange={(e) => {
                const qrUrl = e.target.value;
                setQrError(''); edit({ qrUrl, qr: false }, 'qrUrl');
              }} onBlur={() => {
                const result = ProfileUrlSchema.safeParse(designRef.current?.qrUrl ?? '');
                if (!result.success) setQrError(result.error.issues[0].message);
              }} />
            </label>
            <Switch on={d.qr} label="QR code to your link" onToggle={() => {
              const result = ProfileUrlSchema.safeParse(d.qrUrl ?? '');
              if (!result.success || !d.qrUrl) { setQrError('Add a complete http or https link, up to 106 bytes.'); return; }
              setQrError(''); edit({ qr: !d.qr });
            }} />
            {qrError && <p role="alert" className="text-[13px] text-danger">{qrError}</p>}
            <p className="mt-2 text-[13px] text-muted">Use a short public link. Scan the exported QR code before publishing.</p>
          </Section>
        </aside>
        <main className="order-1 bg-paper-2 px-6 py-10 lg:order-2 lg:px-14">
          <div className="mx-auto max-w-[920px]">
            <BannerView design={d} live className="rounded-sm shadow-[0_1px_2px_rgba(0,0,0,.06)]" />
            <div className="mt-3 flex items-center justify-between text-[13px] text-muted">
              <span>1584 × 396 px</span>
              <button type="button" onClick={reset} className="link text-ink">Reset to template</button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
