import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DEMO_PROFILES, designFor } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';
import { api, fmtAgo, type Template } from '../api';
import { useMe } from '../auth';
import { AppHeader, Page } from '../components/Shell';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/ui';

type Status = Template['status'];
const TABS: Status[] = ['PENDING', 'APPROVED', 'FEATURED', 'REJECTED'];

export function Admin() {
  const user = useMe().data!;
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Status>('PENDING');
  const q = useQuery({ queryKey: ['admin-templates', tab], queryFn: () => api<{ templates: Template[] }>(`/api/admin/templates?status=${tab}`).then((r) => r.templates) });
  const set = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Status }) => api<{ template: Template }>(`/api/admin/templates/${id}`, { method: 'PATCH', json: { status } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['admin-templates'] }); qc.invalidateQueries({ queryKey: ['templates'] }); toast(`${r.template.name}: ${r.template.status.toLowerCase()}`); },
  });
  const list = q.data ?? [];
  return (
    <div className="min-h-screen">
      <AppHeader user={user} />
      <Page>
        <h1 className="enter text-[clamp(34px,4.4vw,60px)] leading-none font-semibold tracking-[-.045em]">Moderation</h1>
        <div className="enter enter-1 mt-6 flex gap-5 border-b border-line">
          {TABS.map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`h-11 text-[15px] ${tab === t ? 'font-semibold shadow-[inset_0_-2px_0_#171512]' : 'text-muted hover:text-ink'}`}>{t[0] + t.slice(1).toLowerCase()}</button>)}
        </div>
        {q.data && list.length === 0 && <div className="mt-8"><EmptyState title={tab === 'PENDING' ? 'The review queue is empty.' : 'Nothing here yet.'} body={tab === 'PENDING' ? 'New submissions from students appear here.' : ''} /></div>}
        <ul className="mt-8 grid gap-8 lg:grid-cols-2">
          {list.map((t) => (
            <li key={t.id} className="enter">
              <BannerView design={designFor(t, DEMO_PROFILES[0])} className="rounded-md" />
              <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[14px]">
                <span className="text-[15px] font-medium">{t.name}</span>
                <span className="text-muted">{t.style} · {t.college} · {t.tag} · {t.useCount.toLocaleString()} uses</span>
                {t.submittedBy && <span className="text-muted">by {t.submittedBy.name} · {fmtAgo(t.createdAt)}</span>}
                <span className="ml-auto flex gap-4 font-medium">
                  {t.status !== 'APPROVED' && <button type="button" onClick={() => set.mutate({ id: t.id, status: 'APPROVED' })} className="hover:underline">Approve</button>}
                  {t.status !== 'FEATURED' && <button type="button" onClick={() => set.mutate({ id: t.id, status: 'FEATURED' })} className="hover:underline">Feature</button>}
                  {t.status !== 'REJECTED' && <button type="button" onClick={() => set.mutate({ id: t.id, status: 'REJECTED' })} className="text-danger hover:underline">Reject</button>}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Page>
    </div>
  );
}
