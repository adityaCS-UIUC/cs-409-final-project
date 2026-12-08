import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiUrl, type Banner, type Template } from './api';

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
export async function fetchPng(path: string): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch(apiUrl(path), { credentials: 'include' });
  if (!res.ok) throw new Error(`Render failed (${res.status})`);
  const cd = res.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(cd)?.[1] ?? 'bannerly.png';
  return { blob: await res.blob(), filename };
}
export const fmtBytes = (n: number) => (n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB');
