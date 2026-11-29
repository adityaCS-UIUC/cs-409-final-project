import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { DesignSchema, type Design } from '@bannerly/banner';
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
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    (document.fonts?.ready ?? Promise.resolve()).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { if (alive) setReady(true); })));
    return () => { alive = false; };
  }, [design]);
  if (!design) return <p style={{ padding: 20, fontFamily: 'sans-serif' }}>Missing or invalid design.</p>;
  return (
    <div style={{ margin: 0, padding: 0, background: '#fff' }}>
      <style>{`html,body{margin:0;background:#fff} *{transition:none!important;animation:none!important}`}</style>
      <div id="banner" data-ready={ready ? '1' : '0'} style={{ width: 1584, height: 396, overflow: 'hidden' }}>
        <BannerView design={design} />
      </div>
    </div>
  );
}
