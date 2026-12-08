import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BannerView } from '@bannerly/banner/react';
import { api, fmtAgo, type Banner } from '../api';
import { useMe } from '../auth';
import { AppHeader, Page } from '../components/Shell';
import { useToast } from '../components/Toast';
import { EmptyState, Seg } from '../components/ui';

export function Library() {
  const user = useMe().data!;
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['banners'], queryFn: () => api<{ banners: Banner[] }>('/api/banners').then((r) => r.banners) });
  const [histOpen, setHistOpen] = useState<Record<string, boolean>>({});
  const [share, setShare] = useState<Banner | null>(null);
  const [copied, setCopied] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ['banners'] });

  const dup = useMutation({ mutationFn: (id: string) => api<{ banner: Banner }>(`/api/banners/${id}/duplicate`, { method: 'POST' }), onSuccess: (r) => { refresh(); toast(`Duplicated ${r.banner.templateName}`); } });
  const del = useMutation({ mutationFn: (id: string) => api<void>(`/api/banners/${id}`, { method: 'DELETE' }), onSuccess: () => { refresh(); toast('Banner deleted'); } });
  const restore = useMutation({ mutationFn: ({ id, n }: { id: string; n: number }) => api<{ banner: Banner; version: number }>(`/api/banners/${id}/versions/${n}/restore`, { method: 'POST' }), onSuccess: (r, v) => { refresh(); qc.setQueryData(['banner', r.banner.id], r.banner); toast(`Restored version ${v.n} as version ${r.version}`); } });
  const shareMut = useMutation({ mutationFn: ({ id, access }: { id: string; access: 'view' | 'remix' }) => api<{ banner: Banner; url: string }>(`/api/banners/${id}/share`, { method: 'POST', json: { access } }), onSuccess: (r) => { setShare(r.banner); refresh(); } });

  const revoke = useMutation({ mutationFn: (id: string) => api(`/api/banners/${id}/share`, { method: 'DELETE' }), onSuccess: () => { setShare(null); refresh(); toast('Sharing turned off. The old link no longer works.'); }, onError: () => toast('Could not turn off sharing. Try again.') });
  const openShare = (b: Banner) => { setCopied(false); if (b.shareCode) setShare(b); else shareMut.mutate({ id: b.id, access: 'view' }); };
  const shareUrl = share?.shareCode ? `${window.location.origin}/b/${share.shareCode}${share.shareAccess === 'REMIX' ? '?remix=1' : ''}` : '';
  const copyLink = async () => { try { await navigator.clipboard.writeText(shareUrl); } catch { toast('Could not copy. Select and copy the link manually.'); return; } setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const list = q.data ?? [];

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <Page>
        <div className="enter flex items-baseline justify-between">
          <h1 className="text-[clamp(34px,4.4vw,60px)] leading-none font-semibold tracking-[-.045em]">Library</h1>
          <span className="text-sm text-muted">{list.length ? `${list.length} banner${list.length === 1 ? '' : 's'}` : ''}</span>
        </div>
        {q.isLoading && <p className="mt-8 text-sm text-muted">Loading…</p>}
        {q.data && list.length === 0 && (
          <div className="mt-8"><EmptyState title="Nothing saved yet." body="Any template you open is saved here automatically, with a version each time you change it."><Link to="/templates" className="btn-secondary">Browse templates</Link></EmptyState></div>
        )}
        <div className="mt-8 grid gap-x-8 gap-y-10 lg:grid-cols-2">
          {list.map((b, i) => {
            // The current version number (n) isn't the row count: old versions are pruned, so n can run ahead of it.
            const cur = b.versions.at(-1)?.n ?? 0, open = !!histOpen[b.id];
            return (
              <article key={b.id} className={`enter enter-${Math.min(i, 6)}`}>
                <button type="button" onClick={() => nav(`/banners/${b.id}/edit`)} className="card-lift block w-full rounded-md text-left" aria-label={`Edit ${b.templateName}`}><BannerView design={b.design} className="rounded-md" /></button>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="text-[15px] font-medium">{b.templateName}</span>
                  <span className="text-[13px] text-muted">v{cur} · Edited {fmtAgo(b.updatedAt)}</span>
                  <span className="ml-auto flex gap-4 text-[14px] font-medium">
                    <Link to={`/banners/${b.id}/edit`} className="hover:underline">Edit</Link>
                    <button type="button" onClick={() => dup.mutate(b.id)} className="hover:underline">Duplicate</button>
                    <button type="button" onClick={() => openShare(b)} className="hover:underline">Share</button>
                    <button type="button" onClick={() => setHistOpen({ ...histOpen, [b.id]: !open })} className="hover:underline">{open ? 'Hide history' : `History (${b.versions.length})`}</button>
                    <button type="button" onClick={() => { if (window.confirm('Delete this banner and its history?')) del.mutate(b.id); }} className="text-muted hover:text-danger hover:underline">Delete</button>
                  </span>
                </div>
                <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
                  <div className="overflow-hidden">
                    <ul className="mt-3 divide-y divide-line border-y border-line">
                      {[...b.versions].reverse().map((v) => (
                        <li key={v.n} className="flex items-center gap-4 py-2.5 text-[14px]">
                          <div className="w-32 shrink-0 overflow-hidden rounded-sm">{open && <BannerView design={v.design} />}</div>
                          <span className="font-medium">Version {v.n}</span><span className="text-muted">{fmtAgo(v.createdAt)}</span>
                          <button type="button" disabled={v.n === cur} onClick={() => restore.mutate({ id: b.id, n: v.n })} className="ml-auto font-medium disabled:text-muted">{v.n === cur ? 'Current' : 'Restore'}</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Page>
      {share && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Share this banner">
          <button type="button" aria-label="Close" onClick={() => setShare(null)} className="absolute inset-0 bg-ink/30" />
          <div className="toast-in absolute bottom-0 left-1/2 w-full max-w-[560px] -translate-x-1/2 rounded-t-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between"><h2 className="text-[20px] font-semibold">Share this banner</h2><button type="button" onClick={() => setShare(null)} className="text-[14px] font-medium">Done</button></div>
            <div className="mt-4 overflow-hidden rounded-md"><BannerView design={share.design} /></div>
            <div className="mt-4 flex gap-2.5">
              <input readOnly value={shareUrl} aria-label="Share link" className="field h-11 font-mono text-[14px]" onFocus={(e) => e.currentTarget.select()} />
              <button type="button" onClick={copyLink} className="btn-primary h-11 shrink-0 whitespace-nowrap px-4 text-sm">{copied ? 'Copied' : 'Copy link'}</button>
            </div>
            <div className="mt-4 flex items-center gap-3 text-[14px] text-muted">People with the link can
              <Seg value={share.shareAccess === 'REMIX' ? 'remix' : 'view'} options={[{ value: 'view', label: 'View' }, { value: 'remix', label: 'Remix' }]} onChange={(access) => shareMut.mutate({ id: share.id, access })} />
            </div>
            <button type="button" disabled={revoke.isPending} onClick={() => revoke.mutate(share.id)} className="link mt-4 text-sm text-danger">Turn off sharing</button>
          </div>
        </div>
      )}
    </div>
  );
}
