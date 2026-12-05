import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from '../scripts/build.mjs';

test('build copies static files and injects sitekey', async () => {
  process.env.TURNSTILE_SITEKEY = '0xTESTKEY';
  await build();
  const html = await readFile('dist/index.html', 'utf8');
  assert.ok(!html.includes('__TURNSTILE_SITEKEY__'));
  assert.ok(html.includes('0xTESTKEY'));
  await readFile('dist/styles.css', 'utf8');
});

test('default length is 3 pages in the form and in the app state', async () => {
  const html = await readFile('index.html', 'utf8');
  assert.match(html, /value="3" checked/);
  assert.doesNotMatch(html, /value="5" checked/);
  const app = await readFile('src/app.js', 'utf8');
  assert.match(app, /lang: 'es', pages: 3,/);
});

test('build falls back to the public Turnstile test sitekey', async () => {
  delete process.env.TURNSTILE_SITEKEY;
  await build();
  const html = await readFile('dist/index.html', 'utf8');
  assert.ok(html.includes('1x00000000000000000000AA'));
});
