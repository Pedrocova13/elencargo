import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as section } from '../functions/api/section.js';
import { onRequestPost as questions } from '../functions/api/questions.js';
import { signPass, verifyPass } from '../functions/_lib/pass.js';
import { serverSecret } from '../functions/_lib/secret.js';
import { readTextStream } from '../src/lib/sse.js';
import { today } from '../functions/_lib/limits.js';
import { resetAtUTC } from '../functions/_lib/http.js';

// Formato real de Workers AI con gpt-oss-120b y stream:true (grabado el 2026-12-04, recortado).
const chunk = (delta, neurons) => `data: ${JSON.stringify({ object: 'chat.completion.chunk', choices: [{ index: 0, delta }], usage: { neurons } })}\n\n`;
const RECORDED = [
  chunk({ role: 'assistant', content: '' }, 2.6),
  chunk({ reasoning: 'Pienso', reasoning_content: 'Pienso' }, 0.07),
  chunk({ content: '### Quién ' }, 0.07),
  chunk({ content: 'eres' }, 0.07),
  `data: ${JSON.stringify({ response: '', usage: { prompt_tokens: 70, completion_tokens: 51, neurons: 5.7 } })}\n\n`,
  'data: [DONE]\n\n',
].join('');
const sseStream = (text) => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } });

let calls, kv, waits;
const env = () => ({
  TURNSTILE_SECRET: 'sec', DAILY_NEURON_CAP: '9000', PER_IP_DAILY_CALLS: '30',
  LIMITS: kv,
  AI: { run: async (model, inputs) => { calls.push({ model, inputs }); return inputs.stream ? sseStream(RECORDED) : { choices: [{ message: { content: '{"questions":[{"q":"¿Edad?","suggestions":["17"]},{"q":"¿Marca?","suggestions":[]},{"q":"¿Días?","suggestions":["4"]}],"maxPages":5}' } }], usage: { neurons: 40 } }; } },
});
const ctx = (body, e = env()) => ({
  request: new Request('https://x/api', { method: 'POST', body: JSON.stringify(body), headers: { 'CF-Connecting-IP': '203.0.113.9' } }),
  env: e,
  waitUntil: (p) => waits.push(p),
});
const sectionBody = async (extra = {}) => ({ pedido: 'Un discurso de graduación', lang: 'es', pages: 5, index: 0, mode: 'generate', tone: '', answers: [], skipped: true, previousSections: [], pass: await signPass(await serverSecret(kv)), ...extra });

beforeEach(() => {
  calls = [];
  waits = [];
  const m = new Map();
  kv = { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => void m.set(k, String(v)) };
  globalThis.fetch = async () => Response.json({ success: true });
});

test('section streams only the text and records the final neurons', async () => {
  const res = await section(ctx(await sectionBody()));
  assert.equal(res.headers.get('Content-Type'), 'text/event-stream; charset=utf-8');
  const r = await readTextStream(res, () => {});
  assert.deepEqual(r, { text: '### Quién eres', complete: true });
  await Promise.all(waits);
  assert.equal(Number(kv.m.get(`n:${today()}`)), 5.7);
  assert.equal(calls[0].model, '@cf/openai/gpt-oss-120b');
  assert.equal(calls[0].inputs.stream, true);
});

test('section without a valid pass is 401 and never calls the model', async () => {
  assert.equal((await section(ctx(await sectionBody({ pass: '' })))).status, 401);
  assert.equal((await section(ctx(await sectionBody({ pass: await signPass(await serverSecret(kv), Date.now() - 181 * 60e3) })))).status, 401);
  assert.equal(calls.length, 0);
});

test('section returns 429 cupo_global when the daily cap is used up', async () => {
  kv.m.set(`n:${today()}`, '9000');
  const res = await section(ctx(await sectionBody()));
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.equal(body.code, 'cupo_global');
  assert.ok(body.resetAt.endsWith('T00:00:00.000Z'));
  assert.equal(calls.length, 0);
});

test('section reports a model error inside the stream', async () => {
  const e = env();
  e.AI.run = async () => { throw new Error('boom'); };
  await assert.rejects(readTextStream(await section(ctx(await sectionBody(), e)), () => {}), (err) => err.code === 'modelo');
});

test('section maps the Workers AI daily allocation error to cupo_global', async () => {
  const e = env();
  e.AI.run = async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); };
  await assert.rejects(readTextStream(await section(ctx(await sectionBody(), e)), () => {}), (err) => err.code === 'cupo_global' && err.resetAt === resetAtUTC(today()));
});

test('section rejects an invalid body with 400 and a message', async () => {
  const res = await section(ctx(await sectionBody({ index: 9 })));
  assert.equal(res.status, 400);
  assert.ok((await res.json()).error);
});

test('questions needs Turnstile', async () => {
  globalThis.fetch = async () => Response.json({ success: false });
  const res = await questions(ctx({ pedido: 'Un discurso de graduación', lang: 'es', pages: 5, turnstile: 'x' }));
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test('questions returns parsed questions and a valid pass', async () => {
  const res = await questions(ctx({ pedido: 'Un discurso de graduación', lang: 'es', pages: 5, turnstile: 'x' }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.questions.length, 3);
  assert.equal(body.maxPages, 5);
  assert.equal(await verifyPass(await serverSecret(kv), body.pass), true);
  await Promise.all(waits);
  assert.equal(Number(kv.m.get(`n:${today()}`)), 40);
});

test('questions sends the reset time when Workers AI runs out of neurons', async () => {
  const e = env();
  e.AI.run = async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); };
  const res = await questions(ctx({ pedido: 'Un discurso de graduación', lang: 'es', pages: 5, turnstile: 'x' }, e));
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.equal(body.code, 'cupo_global');
  assert.equal(body.resetAt, resetAtUTC(today()));
});

test('questions skips Turnstile when no TURNSTILE_SECRET is set', async () => {
  let fetched = 0;
  globalThis.fetch = async () => (fetched++, Response.json({ success: false }));
  const e = env();
  delete e.TURNSTILE_SECRET;
  const res = await questions(ctx({ pedido: 'Un discurso de graduación', lang: 'es', pages: 3, turnstile: '' }, e));
  assert.equal(res.status, 200);
  assert.equal(fetched, 0);
  assert.equal(await verifyPass(await serverSecret(kv), (await res.json()).pass), true);
});
