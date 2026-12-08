import type { Request } from 'express';
import { prisma, type Banner, type BannerVersion, type Template } from '../db';
import { forbidden, notFound } from './http';

export const templatePublic = (t: Template) => ({
  id: t.id, slug: t.slug, name: t.name, art: t.art, style: t.style, college: t.college, tag: t.tag, palette: t.palette, fonts: t.fonts,
  backgroundId: t.backgroundId, headlineLabel: t.headlineLabel, sublineLabel: t.sublineLabel, headlineDefault: t.headlineDefault, sublineDefault: t.sublineDefault,
  pos: t.pos, logo: t.logo, upper: t.upper, headlineSize: t.headlineSize, status: t.status, useCount: t.useCount, createdAt: t.createdAt,
});

export const bannerPublic = (b: Banner & { template?: Template; versions?: BannerVersion[] }) => ({
  id: b.id, templateId: b.templateId, templateName: b.template?.name ?? null, design: b.design, shareCode: b.shareCode,
  shareAccess: b.shareAccess, createdAt: b.createdAt, updatedAt: b.updatedAt,
  versions: b.versions?.map((v) => ({ n: v.n, design: v.design, createdAt: v.createdAt })) ?? [],
});

export const bannerInclude = { template: true, versions: { orderBy: { n: 'asc' as const } } };

export async function ownedBanner(req: Request, id: string) {
  const b = await prisma.banner.findUnique({ where: { id }, include: bannerInclude });
  if (!b) throw notFound('Banner not found');
  if (b.userId !== req.user!.id) throw forbidden('That banner belongs to someone else');
  return b;
}

// jsonb reorders keys, so compare with sorted keys
const stable = (v: unknown): string =>
  Array.isArray(v) ? '[' + v.map(stable).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v as object).sort().map((k) => JSON.stringify(k) + ':' + stable((v as Record<string, unknown>)[k])).join(',') + '}'
  : JSON.stringify(v);
export const sameDesign = (a: unknown, b: unknown) => stable(a) === stable(b);
export const shareCode = () => Math.random().toString(36).slice(2, 8);

// Every distinct save is a real version (restoring to it should always be possible), but an active
// editing session can otherwise leave hundreds of rows behind. Keep the most recent MAX_VERSIONS and
// drop the rest; version numbers (n) are never reused, so they stay stable even once early ones are gone.
const MAX_VERSIONS = 30;

// next version number is picked inside the transaction; retried if two saves race
export async function saveDesign(bannerId: string, design: object) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const last = await tx.bannerVersion.findFirst({ where: { bannerId }, orderBy: { n: 'desc' }, select: { n: true } });
        const n = (last?.n ?? 0) + 1;
        await tx.bannerVersion.create({ data: { bannerId, n, design } });
        if (n > MAX_VERSIONS) await tx.bannerVersion.deleteMany({ where: { bannerId, n: { lte: n - MAX_VERSIONS } } });
        return tx.banner.update({ where: { id: bannerId }, data: { design }, include: bannerInclude });
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002' && attempt < 4) continue;
      throw e;
    }
  }
}
