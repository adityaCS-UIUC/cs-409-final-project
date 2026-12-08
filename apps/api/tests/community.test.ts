import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApp } from '../src/app';
import { prisma } from '../src/db';
import { signToken } from '../src/auth/jwt';
import { saveDesign } from '../src/lib/banners';
import { env } from '../src/env';
import { closeRenderer } from '../src/render/renderer';

// Uses the configured development database, creates isolated fixtures, then removes them.
// PNG checks also require the web app and API proxy running (npm run dev).
test('community upload → moderation → editing → share/remix → PNG export', async () => {
  assert.equal(env.isProd, false, 'Integration fixtures require a development database.');
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}`;
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const student = await prisma.user.create({ data: { email: `test-student-${suffix}@illinois.edu`, name: 'Test Student', college: 'Grainger College of Engineering', major: 'Computer Science', gradYear: 2027 } });
  const admin = await prisma.user.create({ data: { email: `test-admin-${suffix}@illinois.edu`, name: 'Test Admin', role: 'ADMIN', college: 'College of Media', major: 'Journalism', gradYear: 2026 } });
  let templateId: string | undefined;
  const request = async (path: string, userId?: string, method = 'GET', body?: unknown) => {
    const res = await fetch(base + path, { method, headers: { ...(userId ? { Authorization: `Bearer ${signToken(userId)}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: res.headers.get('content-type')?.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  };
  try {
    assert.equal((await request('/api/assets', undefined, 'POST', { data: 'bad' })).status, 401);
    assert.equal((await request('/api/assets', student.id, 'POST', { data: 'data:image/png;base64,AAAA' })).status, 400);
    const png = await readFile(new URL('./fixtures/background.png', import.meta.url));
    const upload = await request('/api/assets', student.id, 'POST', { data: 'data:image/png;base64,' + png.toString('base64') });
    assert.equal(upload.status, 201);
    const submitted = await request('/api/templates', student.id, 'POST', { name: `Test ${suffix}`.slice(0, 40), art: 'quad', fonts: 'campus', pos: 'right', logo: true, college: 'Any college', style: 'Minimal', tag: 'RSO', backgroundId: upload.data.id, headlineLabel: 'Member name', sublineLabel: 'Organization', sublineDefault: 'Illini Robotics' });
    assert.equal(submitted.status, 201); templateId = submitted.data.template.id;
    assert.equal((await request('/api/templates', admin.id, 'POST', { name: 'Wrong owner', art: 'quad', fonts: 'campus', pos: 'right', college: 'Any college', style: 'Minimal', tag: 'RSO', backgroundId: upload.data.id })).status, 400);
    assert.equal((await request('/api/templates/' + templateId)).status, 404);
    assert.equal((await request('/api/banners', student.id, 'POST', { templateId })).status, 404);
    assert.equal((await request('/api/admin/templates/' + templateId, student.id, 'PATCH', { status: 'APPROVED' })).status, 403);
    assert.equal((await request('/api/admin/templates/' + templateId, admin.id, 'PATCH', { status: 'APPROVED' })).status, 200);
    const created = await request('/api/banners', student.id, 'POST', { templateId });
    assert.equal(created.status, 201);
    const banner = created.data.banner;
    assert.equal(banner.design.headline, 'Test Student');
    assert.equal(banner.design.subline, 'Illini Robotics');
    assert.equal(banner.design.backgroundId, upload.data.id);
    assert.equal((await request('/api/banners/' + banner.id, admin.id)).status, 403);
    const design = { ...banner.design, qr: true, qrUrl: 'https://example.org/portfolio' };
    assert.equal((await request('/api/banners/' + banner.id, student.id, 'PATCH', { design: { ...design, qrUrl: 'javascript:alert(1)' } })).status, 400);
    assert.equal((await request('/api/banners/' + banner.id, student.id, 'PATCH', { design })).status, 200);
    const noChange = await request('/api/banners/' + banner.id, student.id, 'PATCH', { design });
    assert.equal(noChange.data.changed, false); assert.equal(noChange.data.banner.versions.length, 2);
    assert.equal((await request('/api/banners/' + banner.id, student.id, 'PATCH', { design: { ...design, backgroundId: undefined } })).status, 400);
    const gallery = await request('/api/templates');
    assert.equal(gallery.data.templates.find((t: { id: string }) => t.id === templateId).weeklyUses, 1);
    await prisma.templateUse.updateMany({ where: { templateId }, data: { createdAt: new Date(Date.now() - 8 * 86400_000) } });
    const oldActivity = await request('/api/templates');
    assert.equal(oldActivity.data.templates.find((t: { id: string }) => t.id === templateId).weeklyUses, 0);
    const shared = await request('/api/banners/' + banner.id + '/share', student.id, 'POST', { access: 'view' });
    const code = shared.data.banner.shareCode;
    assert.equal((await request('/api/share/' + code)).status, 200);
    assert.equal((await request('/api/share/' + code + '/remix', admin.id, 'POST', {})).status, 403);
    await request('/api/banners/' + banner.id + '/share', student.id, 'POST', { access: 'remix' });
    const remixed = await request('/api/share/' + code + '/remix', admin.id, 'POST', {});
    assert.equal(remixed.status, 201); assert.equal(remixed.data.banner.design.qr, false);
    assert.equal(remixed.data.banner.design.qrUrl, undefined); assert.equal(remixed.data.banner.design.logoText, 'Media');
    assert.equal(remixed.data.banner.design.subline, 'Illini Robotics');
    for (const scale of [1, 2]) {
      const rendered = await request(`/api/banners/${banner.id}/render.png?scale=${scale}`, student.id);
      assert.equal(rendered.status, 200, JSON.stringify(rendered.data));
      assert.equal(rendered.data.readUInt32BE(16), 1584 * scale); assert.equal(rendered.data.readUInt32BE(20), 396 * scale);
    }
    // Non-4:1 export sizes letterbox onto their real platform canvas instead of stretching.
    for (const [size, w, h] of [['zoom', 1920, 1080], ['x', 1500, 500], ['email', 600, 150]] as const) {
      const rendered = await request(`/api/banners/${banner.id}/render.png?size=${size}`, student.id);
      assert.equal(rendered.status, 200, JSON.stringify(rendered.data));
      assert.equal(rendered.data.readUInt32BE(16), w, size); assert.equal(rendered.data.readUInt32BE(20), h, size);
    }
    assert.equal((await request(`/api/banners/${banner.id}/render.png?size=not-a-real-size`, student.id)).data.readUInt32BE(16), 1584);
    assert.equal((await request('/api/banners/' + banner.id + '/share', student.id, 'DELETE')).status, 200);
    assert.equal((await request('/api/share/' + code)).status, 404);
    assert.equal((await request('/api/banners/' + banner.id + '/versions/1/restore', student.id, 'POST', {})).data.banner.design.qr, false);
  } finally {
    await prisma.user.deleteMany({ where: { id: { in: [student.id, admin.id] } } });
    if (templateId) { await prisma.templateUse.deleteMany({ where: { templateId } }); await prisma.template.delete({ where: { id: templateId } }); }
    await prisma.asset.deleteMany({ where: { userId: student.id } });
    await closeRenderer(); await new Promise<void>((resolve) => server.close(() => resolve())); await prisma.$disconnect();
  }
});

test('version history is capped: old rows are pruned but version numbers keep climbing', async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const student = await prisma.user.create({ data: { email: `test-versions-${suffix}@illinois.edu`, name: 'Test Student', college: 'Grainger College of Engineering', major: 'Computer Science', gradYear: 2027 } });
  const template = await prisma.template.create({ data: { slug: `test-versions-${suffix}`, name: 'Test', art: 'quad', style: 'Minimal', college: 'Any college', tag: 'Career fair', fonts: 'campus', pos: 'right' } });
  const banner = await prisma.banner.create({ data: { userId: student.id, templateId: template.id, design: { art: 'quad', headline: 'v1', subline: '', palette: 'navy', fonts: 'campus', pos: 'right', logo: false, qr: false }, versions: { create: { n: 1, design: { headline: 'v1' } } } } });
  try {
    for (let i = 2; i <= 35; i++) await saveDesign(banner.id, { art: 'quad', headline: `v${i}`, subline: '', palette: 'navy', fonts: 'campus', pos: 'right', logo: false, qr: false });
    const rows = await prisma.bannerVersion.findMany({ where: { bannerId: banner.id }, orderBy: { n: 'asc' } });
    assert.equal(rows.length, 30, 'old versions beyond the cap should be pruned');
    assert.equal(rows[0].n, 6, 'the oldest surviving version is n - MAX_VERSIONS + 1');
    assert.equal(rows.at(-1)?.n, 35, 'version numbers are never reused or reset by pruning');
    assert.ok(await prisma.banner.findUnique({ where: { id: banner.id } }), 'the banner row itself survives pruning');
  } finally {
    await prisma.banner.delete({ where: { id: banner.id } });
    await prisma.template.delete({ where: { id: template.id } });
    await prisma.user.delete({ where: { id: student.id } });
  }
});
