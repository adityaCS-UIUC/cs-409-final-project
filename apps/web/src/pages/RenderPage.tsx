import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { DesignSchema, EXPORT_SIZES, PALETTES, fitBannerRect, isExportSize, type Design } from '@bannerly/banner';
import { BannerView } from '@bannerly/banner/react';

function decode(param: string | null): Design | null {
  if (!param) return null;
  try {
    const b64 = param.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const parsed = DesignSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)).design);
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

// Loaded by the API's headless browser for PNG export
export function RenderPage() {
  const [params] = useSearchParams();
  const design = useMemo(() => decode(params.get('d')), [params]);
  const sizeParam = params.get('size');
  const size = EXPORT_SIZES[isExportSize(sizeParam) ? sizeParam : 'linkedin'];
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([document.fonts?.ready ?? Promise.resolve(), ...Array.from(document.images).map((img) => img.decode())]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (alive) setReady(true); }))).catch(() => { /* Keep data-ready false if the background failed to load. */ });
    return () => { alive = false; };
  }, [design]);
  if (!design) return <p style={{ padding: 20, fontFamily: 'sans-serif' }}>Missing or invalid design.</p>;
  const rect = fitBannerRect(size.w, size.h);
  const bg = PALETTES[design.palette]?.bg ?? '#fff';
  return (
    <div style={{ margin: 0, padding: 0, background: '#fff' }}>
      <style>{`html,body{margin:0;background:#fff} *{transition:none!important;animation:none!important}`}</style>
      {/* Non-4:1 targets (X, GitHub, Zoom) center the banner on their real canvas size, padded with its own
          palette color, instead of stretching or cropping the design. */}
      <div id="banner" data-ready={ready ? '1' : '0'} style={{ width: size.w, height: size.h, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg }}>
        <div style={{ width: rect.w, height: rect.h }}>
          <BannerView design={design} />
        </div>
      </div>
    </div>
  );
}
