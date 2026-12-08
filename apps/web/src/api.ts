import type { Design } from '@bannerly/banner';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
export const apiUrl = (path: string) => BASE + path;

export class ApiError extends Error {
  constructor(public status: number, message: string, public issues?: Array<{ path: string; message: string }>) { super(message); }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(apiUrl(path), {
    credentials: 'include',
    ...rest,
    headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: ApiError['issues'] } & T;
  if (!res.ok) throw new ApiError(res.status, data.error ?? res.statusText, data.issues);
  return data;
}

// ---------- shared API types ----------
export interface Profile { name: string; college: string | null; major: string | null; gradYear: number | null }
export interface User { id: string; email: string; name: string; role: 'STUDENT' | 'ADMIN'; profile: Profile; profileComplete: boolean; hasPassword: boolean; hasGoogle: boolean }
export interface Template { backgroundId?: string | null; headlineLabel: string; sublineLabel: string; headlineDefault?: string | null; sublineDefault?: string | null; weeklyUses: number; id: string; slug: string; name: string; art: string; style: string; college: string; tag: string; palette: string | null; fonts: string; pos: string; logo: boolean; upper: boolean; headlineSize: number | null; status: 'PENDING' | 'APPROVED' | 'FEATURED' | 'REJECTED'; useCount: number; createdAt: string; submittedBy?: { name: string; email: string } | null }
export interface Version { n: number; design: Design; createdAt: string }
export interface Banner { id: string; templateId: string; templateName: string | null; design: Design; shareCode: string | null; shareAccess: 'VIEW' | 'REMIX'; createdAt: string; updatedAt: string; versions: Version[] }
export interface SharedBanner { design: Design; templateName: string; ownerFirstName: string; access: 'view' | 'remix'; updatedAt: string }

export const fmtAgo = (iso: string) => {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 6e4) return 'just now';
  if (ms < 36e5) return Math.floor(ms / 6e4) + ' min ago';
  if (ms < 864e5) return Math.floor(ms / 36e5) + ' hr ago';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
export const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '·';
