import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { COLLEGES, designFor, TEMPLATE_STYLES, TEMPLATE_TAGS } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, type Banner, type Profile, type Template } from '../api';
import { useMe } from '../auth';
import { AppHeader, Page } from '../components/Shell';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/ui';

type Filters = { College: string; Style: string; Tag: string };
const GROUPS: Array<[keyof Filters, string[]]> = [
  ['College', ['All', ...COLLEGES.map((c) => c.key)]],
  ['Style', ['All', ...TEMPLATE_STYLES]],
  ['Tag', ['All', ...TEMPLATE_TAGS]],
];

function TemplateCard({ t, rank, profile, disabled, onOpen }: { t: Template; rank?: number; profile: Profile; disabled: boolean; onOpen: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(t.id)} disabled={disabled} className="card-lift enter group block w-full rounded-md text-left disabled:opacity-70" aria-label={`Open ${t.name}`}>
      <BannerView design={designFor(t, profile)} className="rounded-md outline outline-1 outline-ink/8" />
      <div className="mt-2.5 flex items-baseline justify-between gap-3">
        <span className="flex items-baseline gap-2 text-[15px] font-medium">{rank && <span className="text-[26px] leading-none font-semibold">{rank}</span>}{t.name}{t.status === 'FEATURED' && !rank && <span className="rounded-sm bg-paper-2 px-1.5 py-0.5 text-[11px] font-medium text-muted">Featured</span>}</span>
        <span className="text-[13px] text-muted">{rank ? `${t.weeklyUses} this week` : `${t.useCount.toLocaleString('en-US')} uses`}</span>
      </div>
      {!rank && <div className="mt-0.5 text-[13px] text-muted">{t.style} · {t.college} · {t.tag}</div>}
    </button>
  );
}

export function Gallery() {
  const me = useMe();
  const user = me.data!;
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState<Filters>({ College: 'All', Style: 'All', Tag: 'All' });
  const anyFilter = f.College !== 'All' || f.Style !== 'All' || f.Tag !== 'All';
  const q = useQuery({
    queryKey: ['templates', f],
    queryFn: () => api<{ templates: Template[]; total: number; trendingIds: string[] }>(`/api/templates?college=${encodeURIComponent(f.College)}&style=${encodeURIComponent(f.Style)}&tag=${encodeURIComponent(f.Tag)}`),
    placeholderData: (prev) => prev,
  });
  const open = useMutation({
    mutationFn: (templateId: string) => api<{ banner: Banner }>('/api/banners', { method: 'POST', json: { templateId } }),
    onSuccess: (r) => nav(`/banners/${r.banner.id}/edit`),
    onError: () => toast('Could not open that template. Try again.'),
  });
  const first = user.name.trim().split(/\s+/)[0] ?? '';
  const list = q.data?.templates ?? [];
  const trending = !anyFilter ? (q.data?.trendingIds ?? []).flatMap((id) => list.find((t) => t.id === id) ?? []) : [];
  const cards = list.filter((t) => !trending.some((trend) => trend.id === t.id));

  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <Page>
        <div className="enter flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h1 className="text-[clamp(34px,4.4vw,60px)] leading-none font-semibold tracking-[-.045em]">{first ? `Templates for ${first}` : 'Templates'}</h1>
          <span className="text-sm text-muted">{q.data ? `${list.length} of ${q.data.total} templates` : ' '}</span>
        </div>
        <div className="enter enter-1 mt-6 mb-9 border-y border-line py-1.5">
          {GROUPS.map(([label, opts]) => (
            <div key={label} className="flex flex-wrap items-center gap-x-5">
              <span className="w-16 text-[12px] text-muted">{label}</span>
              {opts.map((o) => (
                <button key={o} type="button" aria-pressed={f[label] === o} onClick={() => setF({ ...f, [label]: o })} className={`h-10 text-sm transition-colors ${f[label] === o ? 'font-semibold shadow-[inset_0_-2px_0_#171512]' : 'text-muted hover:text-ink'}`}>{o}</button>
              ))}
            </div>
          ))}
        </div>
        {q.isLoading && <p className="text-sm text-muted">Loading templates…</p>}
        {q.isError && <p className="text-sm text-danger">Could not load templates. Refresh to try again.</p>}
        {trending.length > 0 && (
          <section className="mb-10">
            <h2 className="mb-3 text-[13px] text-muted">Trending this week</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{trending.map((t, i) => <TemplateCard key={t.id} t={t} rank={i + 1} profile={user.profile} disabled={open.isPending} onOpen={open.mutate} />)}</div>
          </section>
        )}
        {cards.length > 0 && <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{cards.map((t) => <TemplateCard key={t.id} t={t} profile={user.profile} disabled={open.isPending} onOpen={open.mutate} />)}</div>}
        {q.data && list.length === 0 && (
          <EmptyState title="No templates match those filters." body="Try a different college, style or tag.">
            <button type="button" className="link" onClick={() => setF({ College: 'All', Style: 'All', Tag: 'All' })}>Clear filters</button>
          </EmptyState>
        )}
        <p className="mt-12 border-t border-line pt-5 text-sm text-muted">Design for an RSO or a studio class? <Link to="/submit" className="link text-ink">Submit a template</Link></p>
      </Page>
    </div>
  );
}
