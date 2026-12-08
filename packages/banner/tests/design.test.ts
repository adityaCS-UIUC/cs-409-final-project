import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { designFor, DesignSchema, ProfileUrlSchema, DEMO_PROFILES } from '../src/index';
import { qrGrid } from '../src/qr';

const template = { art: 'quad', fonts: 'campus', pos: 'right', logo: true, upper: false };

test('legacy templates remain profile-aware with optional new fields', () => {
  const design = designFor(template, DEMO_PROFILES[0]);
  assert.equal(design.headline, 'Maya Okafor');
  assert.equal(design.subline, 'Computer Science · Class of 2027');
  assert.ok(DesignSchema.safeParse(design).success);
});

test('community templates preserve uploaded art and organization slot defaults', () => {
  const design = designFor({ ...template, backgroundId: 'cmxctvgn100009wxp2vlth8tu', sublineDefault: 'Illini Robotics' }, DEMO_PROFILES[0]);
  assert.equal(design.headline, DEMO_PROFILES[0].name);
  assert.equal(design.subline, 'Illini Robotics');
  assert.equal(design.backgroundId, 'cmxctvgn100009wxp2vlth8tu');
  assert.ok(DesignSchema.safeParse(design).success);
});

test('QR links accept public web URLs and reject executable or oversized payloads', () => {
  for (const url of ['https://www.linkedin.com/in/maya-okafor', 'https://example.org/portfolio', '']) assert.ok(ProfileUrlSchema.safeParse(url).success);
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'https://user:pass@example.org', 'not a URL', 'https:example.org', 'https://exa\nmple.org', 'https://example.org/' + 'a'.repeat(100), 'https://example.org/' + '文'.repeat(40)]) assert.equal(ProfileUrlSchema.safeParse(url).success, false, url);
});

test('QR encoder preserves a matrix independently decoded by macOS Core Image', () => {
  const matrix = qrGrid('https://www.linkedin.com/in/maya-okafor');
  assert.equal(createHash('sha256').update(JSON.stringify(matrix)).digest('hex'), '80356540203319a8964ed5228ae6b8972a0bf2b12e09d402e8c60d7079f78fa1');
  assert.notDeepEqual(qrGrid('https://example.org/portfolio'), matrix);
  assert.throws(() => qrGrid(''));
  assert.throws(() => qrGrid('a'.repeat(107)));
});
