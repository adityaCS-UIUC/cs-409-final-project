import { chromium, type Browser } from 'playwright';
import { EXPORT_SIZES, type Design, type ExportSizeKey } from '@bannerly/banner';
import { env } from '../env';
import { HttpError } from '../lib/http';

// Screenshots the web app's /render page so the PNG matches the editor exactly
let browserPromise: Promise<Browser> | null = null;
const cache = new Map<string, Buffer>();
const CACHE_MAX = 64;

export type LaunchBrowser = () => Promise<Browser>;

function isMissingExecutableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("Executable doesn't exist") || msg.includes('Failed to launch') || msg.includes('browserType.launch');
}

function isTimeoutError(err: unknown): boolean {
  const e = err as { name?: string; message?: string };
  return e?.name === 'TimeoutError' || (typeof e?.message === 'string' && e.message.toLowerCase().includes('timeout'));
}

async function defaultLaunchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    // In local macOS dev, fall back to installed Google Chrome if Playwright's Chromium isn't downloaded yet.
    if (!env.isProd && isMissingExecutableError(err)) {
      try {
        console.warn('[render] Playwright Chromium not found; trying system Chrome channel.');
        return await chromium.launch({ headless: true, channel: 'chrome' });
      } catch {
        // Ignore fallback failure and throw the original error for clear diagnostics.
      }
    }
    throw err;
  }
}

async function browser(launch: LaunchBrowser = defaultLaunchBrowser): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = launch()
      .then((b) => {
        b.on('disconnected', () => { browserPromise = null; });
        return b;
      })
      .catch((err) => {
        browserPromise = null;
        console.error('[render] Could not launch headless browser:', err);
        if (isMissingExecutableError(err)) {
          console.error('[render] Hint: run "npx playwright install chromium" to install Playwright Chromium.');
        }
        throw new HttpError(503, 'PNG export is temporarily unavailable because the image renderer is not ready on the server.');
      });
  }
  return browserPromise;
}

export async function renderPng(
  design: Design,
  scale: 1 | 2,
  size: ExportSizeKey = 'linkedin',
  launch?: LaunchBrowser,
): Promise<Buffer> {
  const key = JSON.stringify([design, scale, size]);
  const hit = cache.get(key);
  if (hit) return hit;
  const dims = EXPORT_SIZES[size];
  const payload = Buffer.from(JSON.stringify({ design }), 'utf8').toString('base64url');
  const b = await browser(launch);
  const ctx = await b.newContext({ viewport: { width: dims.w, height: dims.h }, deviceScaleFactor: scale });
  try {
    const page = await ctx.newPage();
    await page.goto(`${env.renderBaseUrl}/render?d=${payload}&size=${size}`, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForSelector('#banner[data-ready="1"]', { timeout: 20_000 });
    const png = await page.locator('#banner').screenshot({ type: 'png' });
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, png);
    return png;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error('[render] Failed to render banner PNG:', err);
    if (isTimeoutError(err)) {
      throw new HttpError(504, 'PNG rendering timed out. Please try again in a moment.');
    }
    throw new HttpError(500, 'Could not render your banner image. Please try again.');
  } finally {
    await ctx.close();
  }
}

export async function closeRenderer() {
  if (browserPromise) { const b = await browserPromise; browserPromise = null; await b.close(); }
}
