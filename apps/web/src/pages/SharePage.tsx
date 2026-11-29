import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { BannerView } from '@bannerly/banner/react';
import { api, apiUrl, type Banner, type SharedBanner } from '../api';
import { useMe } from '../auth';
import { useToast } from '../components/Toast';
import { Wordmark } from '../components/ui';

export function SharePage() {
  const { code } = useParams();
  const me = useMe();
  const nav = useNavigate();
  const toast = useToast();
  const q = useQuery({ queryKey: ['share', code], queryFn: () => api<SharedBanner>(`/api/share/${code}`) });
  const remix = useMutation({ mutationFn: () => api<{ banner: Banner }>(`/api/share/${code}/remix`, { method: 'POST' }), onSuccess: (r) => nav(`/banners/${r.banner.id}/edit`), onError: () => toast('Could not remix this banner.') });
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-[1328px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/"><Wordmark /></Link>
        <Link to={me.data ? '/templates' : '/signin'} className="text-[15px] font-medium hover:underline">{me.data ? 'My templates' : 'Sign in'}</Link>
      </header>
      <main className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6 lg:px-8">
        {q.isLoading && <p className="text-muted">Loading…</p>}
        {q.isError && <div className="text-center"><h1 className="text-2xl font-semibold">That link is not valid any more.</h1><p className="mt-2 text-muted">The owner may have turned sharing off.</p></div>}
        {q.data && (
          <>
            <h1 className="enter text-[34px] leading-none font-semibold tracking-tight">{q.data.ownerFirstName}'s banner</h1>
            <p className="enter enter-1 mt-2 text-[15px] text-muted">{q.data.templateName} · {q.data.access === 'remix' ? 'You can remix this with your own details.' : 'View only.'}</p>
            <div className="enter enter-2 mt-6 overflow-hidden rounded-md"><BannerView design={q.data.design} /></div>
            <div className="enter enter-3 mt-6 flex flex-wrap gap-3">
              <a href={apiUrl(`/api/share/${code}/render.png`)} download className="btn-secondary">Download PNG</a>
              {q.data.access === 'remix' && (me.data
                ? <button type="button" disabled={remix.isPending} onClick={() => remix.mutate()} className="btn-primary">{remix.isPending ? 'Remixing…' : 'Remix with my details'}</button>
                : <Link to={`/signin?next=/b/${code}`} className="btn-primary">Sign in to remix</Link>)}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
