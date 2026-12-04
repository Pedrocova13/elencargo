import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTextStream } from '../src/lib/sse.js';

const res = (...events) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''));

test('readTextStream joins text chunks and reports progress', async () => {
  const seen = [];
  const r = await readTextStream(res({ t: 'Ho' }, { t: 'la' }, { done: true }), (t) => seen.push(t));
  assert.deepEqual(r, { text: 'Hola', complete: true });
  assert.deepEqual(seen, ['Ho', 'Hola']);
});

test('readTextStream marks a stream cut before done as incomplete', async () => {
  const r = await readTextStream(res({ t: 'Ho' }), () => {});
  assert.deepEqual(r, { text: 'Ho', complete: false });
});

test('readTextStream rejects with the server error code', async () => {
  await assert.rejects(readTextStream(res({ t: 'a' }, { error: 'cupo_global' }), () => {}), (e) => e.code === 'cupo_global');
});

test('readTextStream handles events split across chunks', async () => {
  const body = new ReadableStream({
    start(c) {
      const enc = new TextEncoder();
      c.enqueue(enc.encode('data: {"t":"Hol'));
      c.enqueue(enc.encode('a"}\n\ndata: {"done":true}\n\n'));
      c.close();
    },
  });
  const r = await readTextStream(new Response(body), () => {});
  assert.deepEqual(r, { text: 'Hola', complete: true });
});
