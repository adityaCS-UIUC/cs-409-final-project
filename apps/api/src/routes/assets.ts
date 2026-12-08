import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth/middleware';
import { prisma } from '../db';
import { parseOr400 } from '../lib/http';

export const assetsRouter = Router();
const Upload = z.object({ data: z.string().max(2_800_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, 'Upload a PNG background.') });

assetsRouter.post('/', requireAuth, async (req, res) => {
  const body = parseOr400(Upload, req.body, res);
  if (!body) return;
  const data = Buffer.from(body.data.slice('data:image/png;base64,'.length), 'base64');
  // Browser upload normalizes to a fixed-size PNG. Check the signature and IHDR
  // before storing; no SVG, external URLs, or executable markup is accepted.
  if (data.length > 2 * 1024 * 1024 || data.length < 33 || data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || data.toString('ascii', 12, 16) !== 'IHDR' || data.readUInt32BE(16) !== 1584 || data.readUInt32BE(20) !== 396) {
    return res.status(400).json({ error: 'Use a 1584 × 396 PNG smaller than 2 MB.' });
  }
  const asset = await prisma.asset.create({ data: { userId: req.user!.id, data } });
  res.status(201).json({ id: asset.id });
});

assetsRouter.get('/:id', async (req, res) => {
  const asset = await prisma.asset.findUnique({ where: { id: String(req.params.id) } });
  if (!asset) return res.status(404).json({ error: 'Background not found' });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(Buffer.from(asset.data));
});
