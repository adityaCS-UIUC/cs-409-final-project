import { FONTS, type Design } from './data';

// text width in px; canvas in the browser, estimate on the server
export type MeasureFn = (text: string, font: string, letterSpacingPx: number) => number;

export const approxMeasure: MeasureFn = (text, font, ls) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '16');
  return text.length * size * 0.58 + ls * text.length;
};

type Ctx = { font: string; letterSpacing?: string; measureText(text: string): { width: number } };
type DocLike = { createElement(tag: string): { getContext(kind: string): Ctx | null } };

export function canvasMeasure(): MeasureFn {
  const doc = (globalThis as unknown as { document?: DocLike }).document;
  if (!doc) return approxMeasure;
  let ctx: Ctx | null | undefined;
  return (text, font, ls) => {
    if (ctx === undefined) ctx = doc.createElement('canvas').getContext('2d');
    if (!ctx) return approxMeasure(text, font, ls);
    ctx.font = font;
    try { ctx.letterSpacing = ls + 'px'; } catch { /* older browsers */ }
    return ctx.measureText(text).width;
  };
}

export interface Metrics { head: string; size: number; hw: number; sw: number; ax: number; top: number }

export function metricsFor(d: Design, measure: MeasureFn): Metrics {
  const F = FONTS[d.fonts];
  const head = d.upper ? (d.headline || '').toUpperCase() : d.headline || '';
  const base = d.headlineSize ?? 84;
  const w0 = measure(head || 'Your name', `${F.hw} ${base}px "${F.h}"`, base * F.ls);
  const size = w0 > 880 ? Math.max(40, Math.floor((base * 880) / w0)) : base;
  const sw = measure(d.subline || '', `${F.bw} 34px "${F.b}"`, 0);
  const ax = d.pos === 'left' ? 120 : d.pos === 'center' ? 792 : 1464;
  return { head, size, hw: (w0 * size) / base, sw, ax, top: 198 - (size + 18 + 40.8) / 2 };
}

// which text block the profile photo would cover, if any
export function overlapCheck(d: Design, mobile: boolean, measure: MeasureFn): 'name' | 'subline' | null {
  const m = metricsFor(d, measure);
  const span = (w: number): [number, number] =>
    d.pos === 'left' ? [m.ax, m.ax + w] : d.pos === 'center' ? [m.ax - w / 2, m.ax + w / 2] : [m.ax - w, m.ax];
  const rects: Array<['name' | 'subline', [number, number], [number, number]]> = [
    ['name', span(m.hw), [m.top, m.top + m.size]],
    ['subline', span(m.sw), [m.top + m.size + 18, m.top + m.size + 58.8]],
  ];
  const c = mobile ? { x: 341, y: 395, r: 195 } : { x: 200, y: 352, r: 160 };
  for (const [what, xs, ys] of rects) {
    if (xs[1] - xs[0] < 1) continue;
    const nx = Math.max(xs[0], Math.min(c.x, xs[1])), ny = Math.max(ys[0], Math.min(c.y, ys[1]));
    if (Math.hypot(nx - c.x, ny - c.y) < c.r) return what;
  }
  return null;
}
