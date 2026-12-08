import { BRAND } from '@bannerly/banner';
import type { ReactNode } from 'react';

export function Seg<T extends string>({ value, options, onChange, className = '', ariaLabel }: { value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; className?: string; ariaLabel?: string }) {
  return (
    <div role="group" aria-label={ariaLabel} className={`inline-flex overflow-hidden rounded-md border border-border bg-white ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`h-11 px-4 text-sm font-medium transition-colors ${o.value === value ? 'bg-ink text-paper' : 'bg-white text-ink hover:bg-paper-2'}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex w-full items-center justify-between py-2 text-left text-[15px]">
      <span>{label}</span>
      <span className={`relative inline-block h-5 w-9 rounded-full transition-colors ${on ? 'bg-ink' : 'bg-[#CFC8BB]'}`}>
        <span className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform" style={{ transform: on ? 'translateX(16px)' : 'none' }} />
      </span>
    </button>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight ${className}`}><span className="inline-block h-1.5 w-6 bg-ink" />{BRAND.appName}</span>;
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="enter rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">{body}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
