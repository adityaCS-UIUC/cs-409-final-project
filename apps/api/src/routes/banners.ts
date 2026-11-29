import { Router } from 'express';
import { z } from 'zod';
import { DesignSchema, designFor, type Design } from '@bannerly/banner';
import { prisma } from '../db';
import { env } from '../env';
import { requireAuth } from '../auth/middleware';
import { bannerInclude, bannerPublic, ownedBanner, sameDesign, saveDesign, shareCode } from '../lib/banners';
import { parseOr400 } from '../lib/http';
import { profileOf } from '../lib/users';
import { renderPng } from '../render/renderer';

export const bannersRouter = Router();
bannersRouter.use(requireAuth);

bannersRouter.get('/', async (req, res) => {
  const rows = await prisma.banner.findMany({ where: { userId: req.user!.id }, include: bannerInclude, orderBy: { updatedAt: 'desc' } });
  res.json({ banners: rows.map(bannerPublic) });
});

const CreateSchema = z.object({ templateId: z.string().min(1) });
bannersRouter.post('/', async (req, res) => {
  const body = parseOr400(CreateSchema, req.body, res);
  if (!body) return;
  const t = await prisma.template.findUnique({ where: { id: body.templateId } });
  if (!t || (t.status !== 'APPROVED' && t.status !== 'FEATURED')) return res.status(404).json({ error: 'Template not found' });
  const design = designFor(t, profileOf(req.user!));
  const [b] = await prisma.$transaction([
    prisma.banner.create({ data: { userId: req.user!.id, templateId: t.id, design, versions: { create: { n: 1, design } } }, include: bannerInclude }),
    prisma.template.update({ where: { id: t.id }, data: { useCount: { increment: 1 } } }),
  ]);
  res.status(201).json({ banner: bannerPublic(b) });
});

bannersRouter.get('/:id', async (req, res) => res.json({ banner: bannerPublic(await ownedBanner(req, req.params.id)) }));

const PatchSchema = z.object({ design: DesignSchema });
bannersRouter.patch('/:id', async (req, res) => {
  const body = parseOr400(PatchSchema, req.body, res);
  if (!body) return;
  const b = await ownedBanner(req, req.params.id);
  if (sameDesign(b.design, body.design)) return res.json({ banner: bannerPublic(b), changed: false });
  const updated = await saveDesign(b.id, body.design);
  res.json({ banner: bannerPublic(updated), changed: true });
});

bannersRouter.delete('/:id', async (req, res) => {
  const b = await ownedBanner(req, req.params.id);
  await prisma.banner.delete({ where: { id: b.id } });
  res.status(204).end();
});

bannersRouter.post('/:id/duplicate', async (req, res) => {
  const b = await ownedBanner(req, req.params.id);
  const copy = await prisma.banner.create({ data: { userId: b.userId, templateId: b.templateId, design: b.design as object, versions: { create: { n: 1, design: b.design as object } } }, include: bannerInclude });
  res.status(201).json({ banner: bannerPublic(copy) });
});

bannersRouter.post('/:id/versions/:n/restore', async (req, res) => {
  const b = await ownedBanner(req, req.params.id);
  const v = b.versions.find((x) => x.n === Number(req.params.n));
  if (!v) return res.status(404).json({ error: 'Version not found' });
  const updated = await saveDesign(b.id, v.design as object);
  res.json({ banner: bannerPublic(updated), restoredFrom: v.n, version: updated.versions.at(-1)?.n });
});

const ShareSchema = z.object({ access: z.enum(['view', 'remix']).default('view') });
bannersRouter.post('/:id/share', async (req, res) => {
  const body = parseOr400(ShareSchema, req.body, res);
  if (!body) return;
  const b = await ownedBanner(req, req.params.id);
  const code = b.shareCode ?? shareCode();
  const updated = await prisma.banner.update({ where: { id: b.id }, data: { shareCode: code, shareAccess: body.access === 'remix' ? 'REMIX' : 'VIEW' }, include: bannerInclude });
  res.json({ banner: bannerPublic(updated), url: `${env.WEB_URL}/b/${code}` });
});

bannersRouter.get('/:id/render.png', async (req, res) => {
  const b = await ownedBanner(req, req.params.id);
  const scale = req.query.scale === '2' ? 2 : 1;
  const png = await renderPng(b.design as Design, scale);
  const slug = (b.design as Design).headline.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'banner';
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="bannerly-${slug}-${b.template.slug}${scale === 2 ? '@2x' : ''}.png"`);
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.send(png);
});
