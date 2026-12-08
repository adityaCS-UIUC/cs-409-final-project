import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { EXPORT_SIZE_KEYS, EXPORT_SIZES, type ExportSizeKey } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { ApiError } from '../api';
import { Spinner } from '../auth';
import { fetchPng, fmtBytes, useBanner } from '../hooks';
import { FlowHeader } from '../components/Shell';

type Phase =
  | { kind: 'idle' }
  | { kind: 'rendering'; what: 'download' | 'copy' }
  | { kind: 'done'; what: 'download' | 'copy'; name: string; size: number }
  | { kind: 'error'; what: 'download' | 'copy'; why: 'clipboard' | 'render' | 'auth'; message: string };

function exportErrorMessage(err: unknown): { why: 'render' | 'auth'; message: string } {
  if (err instanceof ApiError) {
    if (err.status === 401) return { why: 'auth', message: err.message };
    return { why: 'render', message: err.message };
  }
  if (err instanceof TypeError) {
    return { why: 'render', message: 'Could not reach the server. Check that the API is running and try again.' };
  }
  return { why: 'render', message: 'The image could not be rendered. Please try again.' };
}

export function Export() {
  const { id } = useParams();
  const banner = useBanner(id);
  const [size, setSize] = useState<ExportSizeKey>('linkedin');
  const [scale, setScale] = useState<1 | 2>(1);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [tray, setTray] = useState<{ name: string; size: number } | null>(null);
  if (banner.isError) {
    const loadMessage = banner.error instanceof ApiError ? banner.error.message : 'That banner could not be loaded.';
    return (
      <main className="mx-auto max-w-xl px-6 py-20 text-center">
        <h1 className="text-2xl font-semibold text-danger">Unable to open export</h1>
        <p className="mt-2 text-muted">{loadMessage}</p>
        <Link to="/library" className="btn-secondary mt-6">Back to Library</Link>
      </main>
    );
  }
  if (!banner.data) return <Spinner label="Opening export" />;
  const b = banner.data;
  const dims = EXPORT_SIZES[size];
  const effectiveScale = size === 'linkedin' ? scale : 1;
  const sizeLabel = `${dims.w * effectiveScale} × ${dims.h * effectiveScale}`;

  const run = async (what: 'download' | 'copy') => {
    setPhase({ kind: 'rendering', what });
    try {
      const { blob, filename } = await fetchPng(`/api/banners/${b.id}/render.png?scale=${effectiveScale}&size=${size}`);
      if (what === 'copy') {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        } catch {
          return setPhase({
            kind: 'error',
            what,
            why: 'clipboard',
            message: 'This browser blocked clipboard access for images. Your banner is unchanged. Download the PNG instead.',
          });
        }
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setTray({ name: filename, size: blob.size });
      }
      setPhase({ kind: 'done', what, name: filename, size: blob.size });
    } catch (err) {
      const { why, message } = exportErrorMessage(err);
      setPhase({ kind: 'error', what, why, message });
    }
  };
  const busy = phase.kind === 'rendering';

  return (
    <div className="min-h-screen">
      <FlowHeader bannerId={b.id} templateName={b.templateName ?? ''} step="export" back={{ to: `/banners/${b.id}/preview`, label: 'Preview' }}
        right={<Link to="/library" className="text-[15px] font-medium hover:underline">Library</Link>} />
      <main className="mx-auto grid max-w-[1328px] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_400px] lg:px-8">
        <div className="enter"><BannerView design={b.design} className="rounded-sm" /></div>
        <div className="enter enter-2">
          <h1 className="text-[40px] leading-none font-semibold tracking-tight">Export</h1>
          <div role="radiogroup" aria-label="Platform" className="mt-6 grid gap-2.5">
            {EXPORT_SIZE_KEYS.map((key) => {
              const s = EXPORT_SIZES[key];
              return (
                <button key={key} type="button" role="radio" aria-checked={size === key} disabled={busy} onClick={() => { setSize(key); if (phase.kind !== 'rendering') setPhase({ kind: 'idle' }); }}
                  className="flex items-center gap-3.5 rounded-md border bg-white px-4 py-3 text-left transition-colors" style={{ borderColor: size === key ? '#171512' : '#D9D3C8' }}>
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-ink"><span className="h-2 w-2 rounded-full bg-ink transition-transform" style={{ transform: size === key ? 'scale(1)' : 'scale(0)' }} /></span>
                  <span><span className="block text-[15px] font-medium">{s.label} · {s.w} × {s.h}</span><span className="block text-[13px] text-muted">{s.note}</span></span>
                </button>
              );
            })}
          </div>
          {size === 'linkedin' && (
            <div role="radiogroup" aria-label="Resolution" className="mt-2.5 flex gap-2.5">
              {([[1, '1x'], [2, '2x, sharper on high-density screens']] as const).map(([n, label]) => (
                <button key={n} type="button" role="radio" aria-checked={scale === n} disabled={busy} onClick={() => { setScale(n); if (phase.kind !== 'rendering') setPhase({ kind: 'idle' }); }}
                  className="rounded-md border bg-white px-3.5 py-2 text-[13px] font-medium transition-colors" style={{ borderColor: scale === n ? '#171512' : '#D9D3C8' }}>{label}</button>
              ))}
            </div>
          )}
          <div className="mt-5 flex gap-2.5">
            <button type="button" disabled={busy} onClick={() => run('download')} className="btn-primary h-12 px-5 text-base">Download PNG</button>
            <button type="button" disabled={busy} onClick={() => run('copy')} className="btn-ghost h-12">Copy to clipboard</button>
          </div>
          <div className="mt-6 border-t border-line pt-5" aria-live="polite">
            {phase.kind === 'rendering' && (
              <div className="flex items-center gap-3"><span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-orange" /><span className="text-[15px]">Rendering {sizeLabel}…</span></div>
            )}
            {phase.kind === 'done' && (
              <div>
                <h2 className="text-[22px] font-semibold">{phase.what === 'copy' ? 'Copied to clipboard' : 'Downloaded'}</h2>
                <p className="mt-1 text-[13px] text-muted">{phase.what === 'copy' ? `PNG, ${sizeLabel}, ${fmtBytes(phase.size)}. ${size === 'linkedin' ? 'Paste it into the banner upload on LinkedIn.' : 'Paste it wherever you need it.'}` : `${phase.name} · ${fmtBytes(phase.size)}`}</p>
                <div className="mt-4 flex items-center gap-4">
                  {size === 'linkedin' && <a href="https://www.linkedin.com/in/me/" target="_blank" rel="noreferrer" className="btn-secondary">Open LinkedIn</a>}
                  <Link to="/library" className="link">Go to Library</Link>
                </div>
              </div>
            )}
            {phase.kind === 'error' && (
              <div role="alert" className="rounded-md border border-danger/25 bg-danger/5 p-4">
                <h2 className="text-[17px] font-semibold text-danger">
                  {phase.why === 'clipboard' ? 'Could not copy to the clipboard' : phase.why === 'auth' ? 'Sign in required' : 'Export failed'}
                </h2>
                <p className="mt-1 text-[14px] text-ink/85">{phase.message}</p>
                {phase.why === 'render' && <p className="mt-1.5 text-[13px] text-muted">Your banner is still saved in the Library.</p>}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {phase.why === 'auth' ? (
                    <Link to={`/signin?next=${encodeURIComponent(`/banners/${b.id}/export`)}`} className="btn-primary h-10 px-4 text-sm">Sign in</Link>
                  ) : (
                    <button type="button" onClick={() => run(phase.why === 'clipboard' ? 'download' : phase.what)} className="btn-ghost h-10">
                      {phase.why === 'clipboard' ? 'Download PNG instead' : 'Try again'}
                    </button>
                  )}
                  <Link to="/library" className="link text-sm">Go to Library</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
      {tray && (
        <div className="enter fixed right-5 bottom-5 flex w-80 items-center gap-3 rounded-lg border border-border bg-white p-3 shadow-xl">
          <div className="w-24 shrink-0 overflow-hidden rounded-sm"><BannerView design={b.design} /></div>
          <div className="min-w-0 flex-1"><div className="text-[12px] text-muted">Downloads</div><div className="truncate text-[14px] font-medium">{tray.name}</div><div className="text-[12px] text-muted">{fmtBytes(tray.size)}</div></div>
          <button type="button" aria-label="Close" onClick={() => setTray(null)} className="text-muted hover:text-ink">×</button>
        </div>
      )}
    </div>
  );
}
