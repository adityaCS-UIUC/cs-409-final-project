import { chromium, type Browser } from 'playwright';
import { EXPORT_SIZES, type Design, type ExportSizeKey } from '@bannerly/banner';
import { env } from '../env';

// Screenshots the web app's /render page so the PNG matches the editor exactly
let browserPromise: Promise<Browser> | null = null;
const cache = new Map<string, Buffer>();
const CACHE_MAX = 64;

async function browser() {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true }).catch((err) => { browserPromise = null; throw err; });
  }
  return browserPromise;
}

export async function renderPng(design: Design, scale: 1 | 2, size: ExportSizeKey = 'linkedin'): Promise<Buffer> {
  const key = JSON.stringify([design, scale, size]);
  const hit = cache.get(key);
  if (hit) return hit;
  const dims = EXPORT_SIZES[size];
  const payload = Buffer.from(JSON.stringify({ design }), 'utf8').toString('base64url');
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: dims.w, height: dims.h }, deviceScaleFactor: scale });
  try {
    const page = await ctx.newPage();
    await page.goto(`${env.renderBaseUrl}/render?d=${payload}&size=${size}`, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForSelector('#banner[data-ready="1"]', { timeout: 20_000 });
    const png = await page.locator('#banner').screenshot({ type: 'png' });
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, png);
    return png;
  } finally {
    await ctx.close();
  }
}

export async function closeRenderer() {
  if (browserPromise) { const b = await browserPromise; browserPromise = null; await b.close(); }
}
