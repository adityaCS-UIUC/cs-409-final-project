import { Router } from 'express';
import { z } from 'zod';
import { ANY_COLLEGE, ART_KEYS, COLLEGES, FONT_KEYS, PALETTE_KEYS, TEMPLATE_STYLES, TEMPLATE_TAGS, TEXT_POSITIONS } from '@bannerly/banner';
import { prisma } from '../db';
import { requireAdmin, requireAuth } from '../auth/middleware';
import { parseOr400 } from '../lib/http';
import { templatePublic } from '../lib/banners';

export const templatesRouter = Router();

const LIVE = ['APPROVED', 'FEATURED'] as const;

templatesRouter.get('/', async (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const where: Record<string, unknown> = { status: { in: [...LIVE] } };
  if (q.college && q.college !== 'All') where.college = { in: [q.college, ANY_COLLEGE] };
  if (q.style && q.style !== 'All') where.style = q.style;
  if (q.tag && q.tag !== 'All') where.tag = q.tag;
  const rows = await prisma.template.findMany({ where, orderBy: [{ status: 'desc' }, { useCount: 'desc' }] });
  const uses = await prisma.templateUse.groupBy({ by: ['templateId'], where: { createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, _count: { _all: true } });
  const weekly = new Map(uses.map((u) => [u.templateId, u._count._all]));
  const templates = rows.map((t) => ({ ...templatePublic(t), weeklyUses: weekly.get(t.id) ?? 0 }));
  const trendingIds = [...templates].sort((a, b) => b.weeklyUses - a.weeklyUses || b.useCount - a.useCount).filter((t) => t.weeklyUses > 0).slice(0, 3).map((t) => t.id);
  res.json({ templates, trendingIds, total: await prisma.template.count({ where: { status: { in: [...LIVE] } } }) });
});

templatesRouter.get('/mine', requireAuth, async (req, res) => {
  const rows = await prisma.template.findMany({ where: { submittedById: req.user!.id }, orderBy: { createdAt: 'desc' } });
  res.json({ templates: rows.map(templatePublic) });
});

templatesRouter.get('/:id', async (req, res) => {
  const t = await prisma.template.findUnique({ where: { id: req.params.id } });
  if (!t || (t.status !== 'APPROVED' && t.status !== 'FEATURED')) return res.status(404).json({ error: 'Template not found' });
  res.json({ template: templatePublic(t) });
});

const SubmitSchema = z.object({
  name: z.string().trim().min(2).max(40),
  backgroundId: z.string().regex(/^c[a-z0-9]{20,30}$/).nullable().optional(),
  headlineLabel: z.string().trim().min(1).max(30).default('Headline'),
  sublineLabel: z.string().trim().min(1).max(30).default('Subline'),
  headlineDefault: z.string().trim().max(40).nullable().optional(),
  sublineDefault: z.string().trim().max(64).nullable().optional(),
  art: z.enum(ART_KEYS),
  palette: z.enum(PALETTE_KEYS).nullable().optional(),
  fonts: z.enum(FONT_KEYS),
  pos: z.enum(TEXT_POSITIONS),
  logo: z.boolean().default(false),
  upper: z.boolean().default(false),
  college: z.string().refine((c) => c === ANY_COLLEGE || COLLEGES.some((x) => x.key === c), 'Pick a college or Any college'),
  style: z.enum(TEMPLATE_STYLES),
  tag: z.enum(TEMPLATE_TAGS),
});

templatesRouter.post('/', requireAuth, async (req, res) => {
  const body = parseOr400(SubmitSchema, req.body, res);
  if (!body) return;
  if (body.backgroundId) {
    const asset = await prisma.asset.findUnique({ where: { id: body.backgroundId } });
    if (!asset || asset.userId !== req.user!.id) return res.status(400).json({ error: 'Upload your own background before submitting.' });
  }
  const base = body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'template';
  const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  const t = await prisma.template.create({ data: { ...body, palette: body.palette ?? null, slug, status: 'PENDING', submittedById: req.user!.id } });
  res.status(201).json({ template: templatePublic(t) });
});

// ---------- moderation ----------
export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get('/templates', async (req, res) => {
  const status = (req.query.status as string | undefined)?.toUpperCase();
  const where = status && ['PENDING', 'APPROVED', 'FEATURED', 'REJECTED'].includes(status) ? { status: status as 'PENDING' } : {};
  const rows = await prisma.template.findMany({ where, orderBy: { createdAt: 'desc' }, include: { submittedBy: { select: { name: true, email: true } } } });
  res.json({ templates: rows.map((t) => ({ ...templatePublic(t), submittedBy: t.submittedBy })) });
});

const StatusSchema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'FEATURED', 'REJECTED']) });
adminRouter.patch('/templates/:id', async (req, res) => {
  const body = parseOr400(StatusSchema, req.body, res);
  if (!body) return;
  const t = await prisma.template.update({ where: { id: req.params.id }, data: { status: body.status } });
  res.json({ template: templatePublic(t) });
});
