import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { profileDesign } from '@bannerly/banner';

process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:5432/bannerly';
process.env.JWT_SECRET ??= 'test-jwt-secret-at-least-16-chars';

const [{ renderPng, closeRenderer }, { HttpError }] = await Promise.all([
  import('../src/render/renderer'),
  import('../src/lib/http'),
]);

const sampleDesign = profileDesign({
  name: 'Maya Lin',
  college: 'Grainger College of Engineering',
  major: 'Computer Science',
  gradYear: 2027,
});

test('renderPng maps missing Playwright executable errors to a clean 503 HttpError', async () => {
  await assert.rejects(
    () =>
      renderPng(sampleDesign, 1, 'linkedin', async () => {
        throw new Error("browserType.launch: Executable doesn't exist at /Users/test/Library/Caches/ms-playwright/chrome-headless-shell");
      }),
    (err: unknown) => {
      assert.ok(err instanceof HttpError);
      assert.equal(err.status, 503);
      assert.doesNotMatch(err.message, /Executable doesn't exist|\/Users\/|ms-playwright/);
      return true;
    },
  );
});

test('renderPng maps timeouts to 504 and generic render errors to 500 while closing context', async () => {
  let closed = 0;
  const makeMockBrowser = (failWith: Error) =>
    ({
      on: () => {},
      close: async () => {},
      newContext: async () => ({
        newPage: async () => ({
          goto: async () => {
            throw failWith;
          },
        }),
        close: async () => {
          closed++;
        },
      }),
    }) as unknown as Browser;

  const timeoutErr = Object.assign(new Error('page.goto: Timeout 30000ms exceeded.'), { name: 'TimeoutError' });
  await assert.rejects(
    () => renderPng(sampleDesign, 1, 'linkedin', async () => makeMockBrowser(timeoutErr)),
    (err: unknown) => err instanceof HttpError && err.status === 504,
  );
  assert.equal(closed, 1);
  await closeRenderer();

  await assert.rejects(
    () => renderPng(sampleDesign, 1, 'linkedin', async () => makeMockBrowser(new Error('net::ERR_CONNECTION_REFUSED'))),
    (err: unknown) => err instanceof HttpError && err.status === 500 && !err.message.includes('ERR_CONNECTION_REFUSED'),
  );
  assert.equal(closed, 2);
  await closeRenderer();
});
