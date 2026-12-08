import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { FONTS, PALETTES, ProfileUrlSchema, type Design } from './data';
import { artFor } from './art';
import { canvasMeasure, metricsFor, type MeasureFn } from './metrics';
import { BRAND } from './brand';
import { qrGrid } from './qr';

export const BannerAssetBase = createContext('');

// banner units -> container width
const u = (v: number) => (v / 15.84).toFixed(3) + 'cqw';
let measure: MeasureFn | null = null;

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded');
  useEffect(() => {
    if (ready || typeof document === 'undefined' || !document.fonts) return;
    let alive = true;
    document.fonts.ready.then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, [ready]);
  return ready;
}

export function QrSvg({ value, size = '100%' }: { value: string; size?: string }) {
  const g = useMemo(() => qrGrid(value), [value]);
  return (
    <svg viewBox="-4 -4 45 45" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="-4" y="-4" width="45" height="45" fill="#fff" />
      {g.map((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#111" /> : null)))}
    </svg>
  );
}

export interface BannerViewProps {
  design: Design;
  live?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function BannerView({ design: d, live = false, className, style, children }: BannerViewProps) {
  const fontsReady = useFontsReady();
  const assetBase = useContext(BannerAssetBase);
  const hasQr = d.qr && !!d.qrUrl && ProfileUrlSchema.safeParse(d.qrUrl).success;
  const P = PALETTES[d.palette] ?? PALETTES.navy;
  const F = FONTS[d.fonts] ?? FONTS.campus;
  if (!measure) measure = canvasMeasure();
  const m = useMemo(() => metricsFor(d, measure!), [d.headline, d.subline, d.fonts, d.pos, d.upper, d.headlineSize, fontsReady]);
  const flip = d.pos === 'right';
  const tx = d.pos === 'left' ? '0%' : d.pos === 'center' ? '-50%' : '-100%';
  const spring = 'cubic-bezier(.3,1.35,.5,1)';
  const move = `left 400ms ${spring}, transform 400ms ${spring}`;
  const logoText = d.logoText && d.logoText.trim() ? d.logoText : BRAND.wordmarkFallback;
  const chars = (text: string) =>
    !live ? text : Array.from(text).map((ch, i) => (
      <span key={i + ch} style={{ display: 'inline-block', whiteSpace: 'pre', animation: 'bnChar 300ms cubic-bezier(.2,.7,.2,1) both' }}>{ch}</span>
    ));
  const qp = flip ? { left: u(120), top: u(48) } : { left: u(1344), top: u(228) };

  return (
    <div className={className} style={{ containerType: 'inline-size', width: '100%', aspectRatio: '4 / 1', position: 'relative', overflow: 'hidden', background: P.bg, ...style }}>
      <div style={{ position: 'absolute', inset: 0, background: P.bg, overflow: 'hidden', transition: 'background 400ms ease-out' }}>
        {d.backgroundId && <img src={`${assetBase}/api/assets/${d.backgroundId}`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
        {!d.backgroundId && artFor(d.art).map((a, i) => {
          const col = P[a.c];
          if (a.kind === 'circle') {
            const cx = flip ? 1584 - a.cx : a.cx;
            return <div key={i} style={{ position: 'absolute', left: u(cx - a.r), top: u(a.cy - a.r), width: u(a.r * 2), height: u(a.r * 2), borderRadius: '50%', boxSizing: 'border-box', opacity: a.o, transition: 'left 400ms cubic-bezier(.2,.8,.2,1), background 400ms, border-color 400ms', ...(a.s ? { border: `${u(a.s)} solid ${col}` } : { background: col }) }} />;
          }
          const x = flip ? 1584 - a.x - a.w : a.x;
          return <div key={i} style={{ position: 'absolute', left: u(x), top: u(a.y), width: u(a.w), height: u(a.h), background: col, opacity: a.o, transform: a.rot ? `rotate(${flip ? -a.rot : a.rot}deg)` : undefined, transition: 'left 400ms cubic-bezier(.2,.8,.2,1), background 400ms' }} />;
        })}
        <div style={{ position: 'absolute', left: u(m.ax), top: u(48), transform: `translateX(${tx})`, display: 'flex', alignItems: 'center', gap: u(14), whiteSpace: 'nowrap', fontFamily: `"${F.b}",sans-serif`, fontSize: u(22), lineHeight: 1, letterSpacing: '.08em', color: P.fg, opacity: d.logo ? 1 : 0, transition: `${move}, opacity 250ms ease-out, color 400ms` }}>
          <b style={{ fontWeight: 700 }}>{BRAND.wordmark}</b>
          <span style={{ width: u(2), height: u(24), background: P.fg, opacity: 0.5 }} />
          <span>{logoText}</span>
        </div>
        <div style={{ position: 'absolute', left: u(m.ax), top: '50%', transform: `translate(${tx},-50%)`, textAlign: d.pos, whiteSpace: 'nowrap', color: P.fg, transition: `${move}, color 400ms` }}>
          <div style={{ fontFamily: `"${F.h}",sans-serif`, fontWeight: F.hw, fontSize: u(m.size), lineHeight: 1, letterSpacing: `${F.ls}em`, opacity: m.head ? 1 : 0.32, transition: 'font-size 200ms ease-out' }}>
            {m.head ? chars(m.head) : 'Your name'}
          </div>
          <div style={{ fontFamily: `"${F.b}",sans-serif`, fontWeight: F.bw, fontSize: u(34), lineHeight: 1.2, marginTop: u(18), minHeight: u(40.8), opacity: 0.88 }}>
            {chars(d.subline || '')}
          </div>
        </div>
        <div style={{ position: 'absolute', width: u(120), height: u(120), background: '#fff', padding: u(10), boxSizing: 'border-box', opacity: hasQr ? 1 : 0, transform: hasQr ? 'none' : 'scale(.8)', transition: 'opacity 250ms ease-out, transform 250ms cubic-bezier(.2,.8,.2,1), left 400ms cubic-bezier(.2,.8,.2,1), top 400ms cubic-bezier(.2,.8,.2,1)', ...qp }}>
          {hasQr && <QrSvg value={d.qrUrl!} />}
        </div>
      </div>
      {children}
    </div>
  );
}
