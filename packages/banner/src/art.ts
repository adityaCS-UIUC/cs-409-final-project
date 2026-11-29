import type { ArtKey, Palette } from './data';

export type ColorRole = keyof Palette;
export type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; c: ColorRole; o: number; rot: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; c: ColorRole; s: number; o: number };

const cache = new Map<ArtKey, Shape[]>();

// Background shapes per template, in banner units (1584 x 396)
export function artFor(id: ArtKey): Shape[] {
  const hit = cache.get(id);
  if (hit) return hit;
  const A: Shape[] = [];
  const r = (x: number, y: number, w: number, h: number, c: ColorRole, o?: number, rot?: number) =>
    A.push({ kind: 'rect', x, y, w, h, c, o: o == null ? 1 : o, rot: rot || 0 });
  const ci = (cx: number, cy: number, rad: number, c: ColorRole, s?: number, o?: number) =>
    A.push({ kind: 'circle', cx, cy, r: rad, c, s: s || 0, o: o == null ? 1 : o });

  if (id === 'quad') r(0, 372, 1584, 24, 'accent');
  if (id === 'altgeld') { r(1120, 0, 464, 396, 'soft'); r(1104, 0, 16, 396, 'accent'); }
  if (id === 'stacks') {
    const w = [28, 44, 20, 56, 32, 24, 48, 36, 20, 60, 28, 40], hh = [250, 310, 200, 340, 280, 230, 320, 260, 210, 350, 290, 240];
    let x = 1040;
    w.forEach((ww, i) => { r(x, 396 - hh[i], ww, hh[i], i % 5 === 3 ? 'accent' : i % 2 ? 'soft' : 'fg', i % 5 === 3 ? 1 : i % 2 ? 1 : 0.14); x += ww + 8; });
  }
  if (id === 'morrow') for (let i = 0; i < 11; i++) r(1010, 36 + i * 32, 574, 8, i === 6 ? 'accent' : 'soft');
  if (id === 'enghall') {
    for (let k = 1; k < 24; k++) r(66 * k, 0, 2, 396, 'fg', 0.09);
    for (let k = 1; k < 6; k++) r(0, 66 * k, 1584, 2, 'fg', 0.09);
    r(1386, 66, 66, 66, 'accent'); r(1320, 132, 66, 66, 'soft'); r(1452, 198, 66, 66, 'soft');
  }
  if (id === 'foellinger') for (let i = 0; i < 6; i++) ci(1420, 396, 90 + i * 62, i === 2 ? 'accent' : 'soft', i === 2 ? 10 : 6);
  if (id === 'green') { r(1130, -220, 130, 840, 'soft', 1, 28); r(1320, -220, 56, 840, 'accent', 1, 28); r(1440, -220, 180, 840, 'soft', 1, 28); }
  if (id === 'wohlers') for (let i = 0; i < 8; i++) r(1030 + i * 68, 396 - (52 + i * 40), 46, 52 + i * 40, i === 7 ? 'accent' : 'soft');
  if (id === 'boneyard') { r(0, 316, 1584, 44, 'soft'); r(0, 360, 1584, 8, 'accent'); }
  if (id === 'lincoln') { ci(1430, 198, 300, 'soft'); ci(1120, 318, 34, 'accent'); }
  if (id === 'siebel') for (let gx = 0; gx < 16; gx++) for (let gy = 0; gy < 10; gy++) {
    const ac = (gx * 7 + gy * 3) % 11 === 0;
    r(1010 + gx * 36, 24 + gy * 36, 10, 10, ac ? 'accent' : 'fg', ac ? 1 : 0.08 + (gx / 15) * 0.5);
  }
  if (id === 'bif') { r(1170, -60, 300, 300, 'soft'); r(1330, 150, 300, 300, 'accent'); }
  cache.set(id, A);
  return A;
}
