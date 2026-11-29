import { Router } from 'express';
import { sublineFor, type Design } from '@bannerly/banner';
import { prisma } from '../db';
import { requireAuth } from '../auth/middleware';
import { bannerInclude, bannerPublic } from '../lib/banners';
import { profileOf } from '../lib/users';
import { renderPng } from '../render/renderer';

export const shareRouter = Router();

async function shared(code: string) {
  return prisma.banner.findUnique({ where: { shareCode: code }, include: { template: true, user: { select: { name: true } } } });
}

shareRouter.get('/:code', async (req, res) => {
  const b = await shared(String(req.params.code));
  if (!b) return res.status(404).json({ error: 'That link is not valid any more.' });
  res.json({ design: b.design, templateName: b.template.name, ownerFirstName: b.user.name.split(/\s+/)[0], access: b.shareAccess === 'REMIX' ? 'remix' : 'view', updatedAt: b.updatedAt });
});

shareRouter.get('/:code/render.png', async (req, res) => {
  const b = await shared(String(req.params.code));
  if (!b) return res.status(404).json({ error: 'Not found' });
  const png = await renderPng(b.design as Design, req.query.scale === '2' ? 2 : 1);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.send(png);
});

shareRouter.post('/:code/remix', requireAuth, async (req, res) => {
  const b = await shared(String(req.params.code));
  if (!b) return res.status(404).json({ error: 'Not found' });
  if (b.shareAccess !== 'REMIX') return res.status(403).json({ error: 'The owner shared this banner as view-only.' });
  const p = profileOf(req.user!);
  const design = { ...(b.design as Design), headline: p.name, subline: sublineFor(p) };
  const copy = await prisma.banner.create({ data: { userId: req.user!.id, templateId: b.templateId, design, versions: { create: { n: 1, design } } }, include: bannerInclude });
  res.status(201).json({ banner: bannerPublic(copy) });
});
