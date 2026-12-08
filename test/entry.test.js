import test from 'node:test';
import assert from 'node:assert/strict';
import { demoUrl, loginUrl, resolveEntry, signupUrl } from '../src/lib/entry.js';

const entry = (url) => resolveEntry(new URL(url, 'https://shelf-sense-bgty.vercel.app'));

test('public pages, section links, and the /app workspace resolve independently', () => {
  assert.deepEqual(entry('/'), { workspace: false });
  assert.deepEqual(entry('/#features'), { workspace: false });
  assert.deepEqual(entry('/app#/inventory?new=batch'), { workspace: true });
  assert.deepEqual(entry('/app/'), { workspace: true });
  assert.deepEqual(entry(demoUrl), { workspace: true });
  assert.deepEqual(entry(loginUrl), { workspace: true });
  assert.deepEqual(entry(signupUrl), { workspace: true });
});

test('legacy links and email callbacks retain the exact query and fragment', () => {
  assert.deepEqual(entry('/#/login'), { workspace: true, canonical: '/app#/login' });
  assert.deepEqual(entry('/#/inventory?filter=attention'), {
    workspace: true, canonical: '/app#/inventory?filter=attention',
  });
  assert.deepEqual(entry('/?code=example'), { workspace: true, canonical: '/app?code=example' });
  assert.deepEqual(entry('/#access_token=example&refresh_token=example'), {
    workspace: true, canonical: '/app#access_token=example&refresh_token=example',
  });
});
