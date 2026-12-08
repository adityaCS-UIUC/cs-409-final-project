import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestTaglines } from '../src/taglines';
import { EXPORT_SIZES, fitBannerRect } from '../src/sizes';

test('tagline suggestions match the student’s major and always include a fallback', () => {
  const cs = suggestTaglines('Computer Science');
  assert.ok(cs.includes('Building things that ship'));
  const bio = suggestTaglines('Molecular and Cellular Biology');
  assert.ok(bio.includes('Future clinician in training'));
  const unknown = suggestTaglines('Underwater Basket Weaving');
  assert.deepEqual(unknown, suggestTaglines(null));
  assert.ok(suggestTaglines(undefined).length > 0);
});

test('fitBannerRect keeps the banner’s 4:1 shape inside every export canvas', () => {
  for (const key of Object.keys(EXPORT_SIZES) as (keyof typeof EXPORT_SIZES)[]) {
    const { w, h } = EXPORT_SIZES[key];
    const rect = fitBannerRect(w, h);
    assert.ok(rect.w <= w && rect.h <= h, `${key} rect exceeds its canvas`);
    assert.equal(Math.round((rect.w / rect.h) * 1000), 4000, `${key} rect is not 4:1`);
  }
  // Wider-than-4:1 canvases (Zoom, X, GitHub) use the full width and letterbox top/bottom.
  assert.deepEqual(fitBannerRect(1920, 1080), { w: 1920, h: 480 });
  assert.deepEqual(fitBannerRect(1584, 396), { w: 1584, h: 396 });
});
