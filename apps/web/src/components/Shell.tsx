import { Link, NavLink, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { api, initials, type User } from '../api';
import { Wordmark } from './ui';

export function AppHeader({ user }: { user: User }) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const tab = ({ isActive }: { isActive: boolean }) => `inline-flex h-12 items-center px-1 text-[15px] transition-colors sm:h-16 ${isActive ? 'font-semibold text-ink shadow-[inset_0_-2px_0_#171512]' : 'text-muted hover:text-ink'}`;
  const signOut = async () => { await api('/api/auth/logout', { method: 'POST' }); qc.setQueryData(['me'], null); qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' }); nav('/'); };
  return (
    <header className="border-b border-line bg-paper">
      {/* Wraps to two rows below sm: wordmark + account controls on top, nav links on their own row,
          instead of overflowing past the right edge on a phone. */}
      <div className="mx-auto flex max-w-[1328px] flex-wrap items-center gap-x-6 gap-y-2.5 px-4 py-2.5 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0 lg:px-8">
        <Link to="/templates" className="order-1 shrink-0"><Wordmark /></Link>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-4 sm:order-3">
          <Link to="/setup?edit=1" className="flex items-center gap-2.5 text-[15px] font-medium hover:underline">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E4DFD6] text-[11px] font-semibold">{initials(user.name)}</span>
            <span className="hidden sm:inline">Edit my details</span>
          </Link>
          <button type="button" onClick={signOut} className="shrink-0 text-sm text-muted hover:text-ink">Sign out</button>
        </div>
        <nav className="order-3 flex w-full gap-5 border-t border-line pt-2.5 sm:order-2 sm:w-auto sm:border-0 sm:pt-0">
          <NavLink to="/templates" className={tab}>Templates</NavLink>
          <NavLink to="/library" className={tab}>Library</NavLink>
          {user.role === 'ADMIN' && <NavLink to="/admin" className={tab}>Moderate</NavLink>}
        </nav>
      </div>
    </header>
  );
}

// Header for the edit / preview / export flow
export function FlowHeader({ bannerId, templateName, step, back, right }: { bannerId: string; templateName: string; step: 'edit' | 'preview' | 'export'; back: { to: string; label: string }; right?: ReactNode }) {
  const steps: Array<[string, 'edit' | 'preview' | 'export']> = [['Edit', 'edit'], ['Preview', 'preview'], ['Export', 'export']];
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex flex-wrap items-center px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-3 sm:h-16">
          <Link to={back.to} className="shrink-0 text-[15px] font-medium hover:underline">← {back.label}</Link>
          <span className="hidden truncate text-sm text-muted sm:inline">{templateName}</span>
        </div>
        <nav className="order-3 flex basis-full justify-center gap-6 border-t border-line sm:order-2 sm:basis-auto sm:border-0">
          {steps.map(([label, s]) => (
            <Link key={s} to={`/banners/${bannerId}/${s}`} className={`inline-flex h-12 items-center text-[15px] transition-colors sm:h-16 ${s === step ? 'font-semibold shadow-[inset_0_-2px_0_#171512]' : 'text-muted hover:text-ink'}`}>{label}</Link>
          ))}
        </nav>
        <div className="order-2 flex h-14 flex-1 items-center justify-end gap-3 sm:order-3 sm:h-16">{right}</div>
      </div>
    </header>
  );
}

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto max-w-[1328px] px-4 py-8 sm:px-6 lg:px-8 ${className}`}>{children}</main>;
}
