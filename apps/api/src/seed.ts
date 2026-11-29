import bcrypt from 'bcryptjs';
import { TEMPLATE_SEEDS } from '@bannerly/banner';
import { prisma } from './db';
import { env } from './env';

async function main() {
  for (const t of TEMPLATE_SEEDS) {
    await prisma.template.upsert({
      where: { slug: t.slug },
      create: { slug: t.slug, name: t.name, art: t.art, style: t.style, college: t.college, tag: t.tag, useCount: t.uses, palette: t.palette ?? null, fonts: t.fonts, pos: t.pos, logo: !!t.logo, upper: !!t.upper, headlineSize: t.headlineSize ?? null, status: t.uses > 3000 ? 'FEATURED' : 'APPROVED' },
      update: { name: t.name, art: t.art, style: t.style, college: t.college, tag: t.tag, palette: t.palette ?? null, fonts: t.fonts, pos: t.pos, logo: !!t.logo, upper: !!t.upper, headlineSize: t.headlineSize ?? null },
    });
  }
  console.log(`templates: ${TEMPLATE_SEEDS.length} upserted`);

  if (!env.isProd) {
    const demo = [
      { email: 'maya@illinois.edu', name: 'Maya Okafor', password: 'illinois2027', role: 'STUDENT' as const, college: 'Grainger College of Engineering', major: 'Computer Science', gradYear: 2027 },
      { email: 'admin@illinois.edu', name: 'Bannerly Admin', password: 'admin-illinois', role: 'ADMIN' as const, college: 'College of Media', major: 'Journalism', gradYear: 2026 },
    ];
    for (const d of demo) {
      await prisma.user.upsert({
        where: { email: d.email },
        create: { email: d.email, name: d.name, passwordHash: await bcrypt.hash(d.password, 10), role: d.role, college: d.college, major: d.major, gradYear: d.gradYear },
        update: { role: d.role },
      });
    }
    console.log('demo accounts: maya@illinois.edu / illinois2027, admin@illinois.edu / admin-illinois');
  }
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
