import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, apiUrl, type Banner, type Template } from './api';

export function useBanner(id: string | undefined) {
  return useQuery({ queryKey: ['banner', id], queryFn: () => api<{ banner: Banner }>(`/api/banners/${id}`).then((r) => r.banner), enabled: !!id });
}
export function useTemplate(id: string | undefined) {
  return useQuery({ queryKey: ['template', id], queryFn: () => api<{ template: Template }>(`/api/templates/${id}`).then((r) => r.template), enabled: !!id, staleTime: 5 * 60_000 });
}
export function useSetBanner() {
  const qc = useQueryClient();
  return useCallback((b: Banner) => { qc.setQueryData(['banner', b.id], b); qc.invalidateQueries({ queryKey: ['banners'] }); }, [qc]);
}

function pngErrorFallback(status: number, statusText: string): string {
  if (status === 401) return 'Your session expired. Sign in again to export your banner.';
  if (status === 404) return 'This banner could not be found.';
  if (status === 503 || status === 504) return 'The image renderer is temporarily unavailable. Please try again.';
  return statusText || `Render failed (${status})`;
}

export async function fetchPng(path: string): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(apiUrl(path), { credentials: 'include' });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, data.error?.trim() || pngErrorFallback(res.status, res.statusText));
  }
  const ct = res.headers.get('Content-Type') ?? '';
  if (!ct.includes('image/png')) {
    throw new ApiError(502, 'The server returned an invalid image response. Please try again.');
  }
  const cd = res.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(cd)?.[1] ?? 'bannerly.png';
  return { blob: await res.blob(), filename };
}
export const fmtBytes = (n: number) => (n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB');
