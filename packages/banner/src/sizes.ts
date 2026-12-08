// Export targets beyond the LinkedIn banner. Sizes that aren't 4:1 are centered on a
// palette-colored canvas at their platform's real pixel size, rather than stretching or cropping the design.
export const EXPORT_SIZE_KEYS = ['linkedin', 'email', 'x', 'github', 'zoom'] as const;
export type ExportSizeKey = (typeof EXPORT_SIZE_KEYS)[number];

export interface ExportSize { key: ExportSizeKey; label: string; w: number; h: number; note: string }

export const EXPORT_SIZES: Record<ExportSizeKey, ExportSize> = {
  linkedin: { key: 'linkedin', label: 'LinkedIn banner', w: 1584, h: 396, note: 'The size LinkedIn asks for' },
  email: { key: 'email', label: 'Email signature', w: 600, h: 150, note: 'Same shape, sized for an email footer' },
  x: { key: 'x', label: 'X header', w: 1500, h: 500, note: 'Centered on X’s 3:1 header, color-matched padding' },
  github: { key: 'github', label: 'GitHub social preview', w: 1280, h: 640, note: 'Centered on GitHub’s 2:1 preview card' },
  zoom: { key: 'zoom', label: 'Zoom background', w: 1920, h: 1080, note: 'Centered on a 16:9 virtual background' },
};

export const isExportSize = (v: string | null | undefined): v is ExportSizeKey => !!v && (EXPORT_SIZE_KEYS as readonly string[]).includes(v);

// Largest 4:1 rectangle that fits inside a w x h canvas, so the banner's own art and text keep their proportions.
export function fitBannerRect(w: number, h: number): { w: number; h: number } {
  const byWidth = { w, h: w / 4 };
  return byWidth.h <= h ? byWidth : { w: h * 4, h };
}
