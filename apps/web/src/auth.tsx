import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { api, type User } from './api';
import { AppHeader } from './components/Shell';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api<{ user: User | null }>('/api/me')).user,
    staleTime: 60_000,
  });
}

export function useSetMe() {
  const qc = useQueryClient();
  return (user: User | null) => qc.setQueryData(['me'], user);
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted" role="status">{label}…</div>;
}

export function RequireAuth({ needProfile = true }: { needProfile?: boolean }) {
  const me = useMe();
  const loc = useLocation();
  if (me.isLoading) return <Spinner />;
  if (!me.data) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (needProfile && !me.data.profileComplete) return <Navigate to="/setup" replace />;
  return <Outlet />;
}

export function RequireAdmin() {
  const me = useMe();
  if (me.isLoading) return <Spinner />;
  if (!me.data) return <Navigate to="/signin?next=/admin" replace />;
  if (me.data.role !== 'ADMIN') return <><AppHeader user={me.data} /><div className="mx-auto max-w-xl p-10 text-center"><h1 className="text-2xl font-semibold">Administrators only</h1><p className="mt-2 text-muted">Your account does not have access to moderation.</p></div></>;
  return <Outlet />;
}
