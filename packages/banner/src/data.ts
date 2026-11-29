import { z } from 'zod';

export const BANNER_W = 1584;
export const BANNER_H = 396;

// ---------- palettes ----------
export const PALETTE_KEYS = ['navy', 'orange', 'paper', 'industrial', 'prairie', 'berry'] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];
export interface Palette { name: string; bg: string; fg: string; accent: string; soft: string }
export const PALETTES: Record<PaletteKey, Palette> = {
  navy: { name: 'Navy', bg: '#13294B', fg: '#FFFFFF', accent: '#FF5F05', soft: '#1E3877' },
  orange: { name: 'Orange', bg: '#FF5F05', fg: '#13294B', accent: '#13294B', soft: '#E65200' },
  paper: { name: 'Paper', bg: '#F3EFE6', fg: '#13294B', accent: '#FF5F05', soft: '#E3DBCB' },
  industrial: { name: 'Industrial', bg: '#1D58A7', fg: '#FFFFFF', accent: '#FCB316', soft: '#174A8E' },
  prairie: { name: 'Prairie', bg: '#0B3B2A', fg: '#F3EFE6', accent: '#FCB316', soft: '#11503A' },
  berry: { name: 'Berry', bg: '#5C0E41', fg: '#FFFFFF', accent: '#F5821E', soft: '#741852' },
};

// ---------- font pairings ----------
export const FONT_KEYS = ['campus', 'editorial', 'technical', 'poster'] as const;
export type FontKey = (typeof FONT_KEYS)[number];
export interface FontPairing { name: string; h: string; hw: number; b: string; bw: number; ls: number }
export const FONTS: Record<FontKey, FontPairing> = {
  campus: { name: 'Campus', h: 'Montserrat', hw: 800, b: 'Source Sans 3', bw: 500, ls: -0.02 },
  editorial: { name: 'Editorial', h: 'Newsreader', hw: 500, b: 'Geist', bw: 400, ls: -0.02 },
  technical: { name: 'Technical', h: 'Space Grotesk', hw: 600, b: 'IBM Plex Mono', bw: 400, ls: -0.03 },
  poster: { name: 'Poster', h: 'Archivo Black', hw: 400, b: 'Archivo', bw: 500, ls: -0.01 },
};

export const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Montserrat:wght@800' +
  '&family=Source+Sans+3:wght@500;700&family=Newsreader:wght@500&family=Space+Grotesk:wght@600' +
  '&family=IBM+Plex+Mono:wght@400;700&family=Archivo+Black&family=Archivo:wght@500;700&display=swap';

// ---------- colleges ----------
export interface College { name: string; short: string; key: string; pal: PaletteKey }
export const COLLEGES: College[] = [
  { name: 'Grainger College of Engineering', short: 'Grainger Engineering', key: 'Grainger', pal: 'navy' },
  { name: 'Gies College of Business', short: 'Gies Business', key: 'Gies', pal: 'industrial' },
  { name: 'College of LAS', short: 'Liberal Arts & Sciences', key: 'LAS', pal: 'berry' },
  { name: 'College of ACES', short: 'ACES', key: 'ACES', pal: 'prairie' },
  { name: 'College of Fine and Applied Arts', short: 'Fine & Applied Arts', key: 'FAA', pal: 'paper' },
  { name: 'College of Media', short: 'Media', key: 'Media', pal: 'orange' },
];
export const collegeByName = (name?: string | null) => COLLEGES.find((c) => c.name === name);
export const collegeByKey = (key?: string | null) => COLLEGES.find((c) => c.key === key);
export const ANY_COLLEGE = 'Any college';

// ---------- templates ----------
export const TEXT_POSITIONS = ['left', 'center', 'right'] as const;
export type TextPos = (typeof TEXT_POSITIONS)[number];
export const ART_KEYS = ['quad', 'altgeld', 'enghall', 'wohlers', 'stacks', 'green', 'siebel', 'lincoln', 'bif', 'morrow', 'foellinger', 'boneyard'] as const;
export type ArtKey = (typeof ART_KEYS)[number];
export const ART_NAMES: Record<ArtKey, string> = {
  quad: 'Quad', altgeld: 'Altgeld', enghall: 'Engineering Hall', wohlers: 'Wohlers', stacks: 'Main Stacks', green: 'Green Street',
  siebel: 'Siebel', lincoln: 'Lincoln Hall', bif: 'BIF', morrow: 'Morrow Plots', foellinger: 'Foellinger', boneyard: 'Boneyard',
};
export const TEMPLATE_STYLES = ['Minimal', 'Bold', 'Graphic', 'Technical'] as const;
export type TemplateStyle = (typeof TEMPLATE_STYLES)[number];
export const TEMPLATE_TAGS = ['Career fair', 'Internship', 'Research', 'RSO'] as const;
export type TemplateTag = (typeof TEMPLATE_TAGS)[number];

export interface TemplateSeed {
  slug: string; name: string; art: ArtKey; style: TemplateStyle; college: string; tag: TemplateTag; uses: number;
  palette?: PaletteKey; fonts: FontKey; pos: TextPos; logo?: boolean; upper?: boolean; headlineSize?: number;
}
export const TEMPLATE_SEEDS: TemplateSeed[] = [
  { slug: 'quad', name: 'Quad', art: 'quad', style: 'Minimal', college: ANY_COLLEGE, tag: 'Career fair', uses: 4812, fonts: 'campus', pos: 'left', logo: true },
  { slug: 'altgeld', name: 'Altgeld', art: 'altgeld', style: 'Bold', college: ANY_COLLEGE, tag: 'Career fair', uses: 3940, fonts: 'campus', pos: 'right', logo: true },
  { slug: 'enghall', name: 'Engineering Hall', art: 'enghall', style: 'Technical', college: 'Grainger', tag: 'Internship', uses: 3317, palette: 'navy', fonts: 'technical', pos: 'right' },
  { slug: 'wohlers', name: 'Wohlers', art: 'wohlers', style: 'Graphic', college: 'Gies', tag: 'Internship', uses: 2764, palette: 'industrial', fonts: 'campus', pos: 'center' },
  { slug: 'stacks', name: 'Main Stacks', art: 'stacks', style: 'Graphic', college: 'LAS', tag: 'Research', uses: 2208, palette: 'paper', fonts: 'editorial', pos: 'right' },
  { slug: 'green', name: 'Green Street', art: 'green', style: 'Bold', college: ANY_COLLEGE, tag: 'RSO', uses: 1986, fonts: 'poster', pos: 'right', upper: true, headlineSize: 76 },
  { slug: 'siebel', name: 'Siebel', art: 'siebel', style: 'Technical', college: 'Grainger', tag: 'Research', uses: 1742, palette: 'navy', fonts: 'technical', pos: 'left' },
  { slug: 'lincoln', name: 'Lincoln Hall', art: 'lincoln', style: 'Minimal', college: 'LAS', tag: 'Career fair', uses: 1508, palette: 'berry', fonts: 'editorial', pos: 'right' },
  { slug: 'bif', name: 'BIF', art: 'bif', style: 'Bold', college: 'Gies', tag: 'Career fair', uses: 1321, palette: 'orange', fonts: 'poster', pos: 'right', upper: true, headlineSize: 76 },
  { slug: 'morrow', name: 'Morrow Plots', art: 'morrow', style: 'Graphic', college: ANY_COLLEGE, tag: 'Research', uses: 1094, palette: 'prairie', fonts: 'editorial', pos: 'center' },
  { slug: 'foellinger', name: 'Foellinger', art: 'foellinger', style: 'Graphic', college: ANY_COLLEGE, tag: 'RSO', uses: 876, palette: 'orange', fonts: 'campus', pos: 'left' },
  { slug: 'boneyard', name: 'Boneyard', art: 'boneyard', style: 'Minimal', college: ANY_COLLEGE, tag: 'Internship', uses: 655, palette: 'paper', fonts: 'technical', pos: 'right' },
];

// ---------- profile + design ----------
export interface Profile { name: string; college: string | null; major: string | null; gradYear: number | null }
export const sublineFor = (p: Profile) => [p.major, p.gradYear ? `Class of ${p.gradYear}` : ''].filter(Boolean).join(' · ');
export const logoTextFor = (p: Pick<Profile, 'college'>) => collegeByName(p.college)?.short ?? 'Urbana-Champaign';
export const profileComplete = (p: Profile) => !!(p.name?.trim() && p.college && p.major?.trim() && p.gradYear);

export const DesignSchema = z.object({
  art: z.enum(ART_KEYS),
  headline: z.string().max(40),
  subline: z.string().max(64),
  palette: z.enum(PALETTE_KEYS),
  fonts: z.enum(FONT_KEYS),
  pos: z.enum(TEXT_POSITIONS),
  logo: z.boolean(),
  qr: z.boolean(),
  upper: z.boolean().optional(),
  headlineSize: z.number().int().min(40).max(120).optional(),
  logoText: z.string().max(40).optional(),
});
export type Design = z.infer<typeof DesignSchema>;

export interface TemplateLike {
  art: string; palette?: string | null; fonts: string; pos: string; logo: boolean; upper: boolean; headlineSize?: number | null;
}
export function designFor(t: TemplateLike, p: Profile): Design {
  const c = collegeByName(p.college);
  return {
    art: t.art as ArtKey,
    headline: p.name ?? '',
    subline: sublineFor(p),
    palette: (t.palette as PaletteKey | null | undefined) ?? c?.pal ?? 'navy',
    fonts: t.fonts as FontKey,
    pos: t.pos as TextPos,
    logo: !!t.logo,
    qr: false,
    upper: t.upper || undefined,
    headlineSize: t.headlineSize ?? undefined,
    logoText: logoTextFor(p),
  };
}
export function profileDesign(p: Profile, paletteOverride?: PaletteKey): Design {
  const c = collegeByName(p.college);
  return {
    art: 'altgeld', headline: p.name ?? '', subline: sublineFor(p), palette: paletteOverride ?? c?.pal ?? 'paper',
    fonts: 'campus', pos: 'right', logo: !!c, qr: false, logoText: c ? c.short : ' ',
  };
}
export const DEMO_PROFILES: Profile[] = [
  { name: 'Maya Okafor', major: 'Computer Science', college: 'Grainger College of Engineering', gradYear: 2027 },
  { name: 'Daniel Reyes', major: 'Finance', college: 'Gies College of Business', gradYear: 2028 },
  { name: 'Hannah Lindqvist', major: 'Molecular and Cellular Biology', college: 'College of LAS', gradYear: 2027 },
];
