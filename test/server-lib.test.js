import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateQuestionsBody, validateSectionBody } from '../functions/_lib/validate.js';
import { ipKey, checkLimits, recordUsage } from '../functions/_lib/limits.js';
import { signPass, verifyPass } from '../functions/_lib/pass.js';
import { serverSecret } from '../functions/_lib/secret.js';
import { verifyTurnstile, json, resetAtUTC } from '../functions/_lib/http.js';

const fakeKV = () => {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => void m.set(k, String(v)) };
};
const q = { pedido: 'Un discurso de graduación', lang: 'es', pages: 5, turnstile: 'tok' };
const s = { pedido: 'Un discurso de graduación', lang: 'es', pages: 5, index: 0, mode: 'generate', tone: '', answers: [], skipped: true, previousSections: [], pass: 'p' };

test('validateQuestionsBody accepts a good body and trims the request', () => {
  const r = validateQuestionsBody({ ...q, pedido: '  Un discurso de graduación  ' });
  assert.equal(r.ok, true);
  assert.equal(r.value.pedido, 'Un discurso de graduación');
});

test('validateQuestionsBody rejects short requests, bad pages and unknown languages', () => {
  assert.equal(validateQuestionsBody({ ...q, pedido: '123456789' }).ok, false);
  assert.match(validateQuestionsBody({ ...q, pedido: '123456789' }).error, /10/);
  assert.equal(validateQuestionsBody({ ...q, pedido: 'x'.repeat(2001) }).ok, false);
  assert.equal(validateQuestionsBody({ ...q, pages: 4 }).ok, false);
  assert.equal(validateQuestionsBody({ ...q, lang: 'xx' }).ok, false);
  assert.equal(validateQuestionsBody(null).ok, false);
});

test('validateSectionBody rejects bad index, mode and oversized answers', () => {
  assert.equal(validateSectionBody(s).ok, true);
  assert.equal(validateSectionBody({ ...s, index: 5 }).ok, false);
  assert.equal(validateSectionBody({ ...s, mode: 'borrar' }).ok, false);
  assert.equal(validateSectionBody({ ...s, mode: 'longer' }).ok, false, 'longer needs currentText');
  assert.equal(validateSectionBody({ ...s, mode: 'longer', currentText: 'algo' }).ok, true);
  assert.equal(validateSectionBody({ ...s, answers: [{ q: 'a', a: 'x'.repeat(501) }] }).ok, false);
  assert.equal(validateSectionBody({ ...s, answers: Array(7).fill({ q: 'a', a: 'b' }) }).ok, false);
});

test('validateSectionBody keeps at most 4 earlier sections, as trimmed strings', () => {
  const r = validateSectionBody({ ...s, index: 4, previousSections: [' uno ', 2, 'dos', 'tres', 'cuatro', 'cinco'] });
  assert.deepEqual(r.value.previousSections, ['uno', 'dos', 'tres', 'cuatro']);
  assert.equal(validateSectionBody({ ...s, previousSections: ['x'.repeat(20001)] }).ok, false);
});

test('ipKey hides the IP and rotates daily', async () => {
  const a = await ipKey('203.0.113.9', 'sec', '2026-12-04');
  assert.ok(!a.includes('203.0.113.9'));
  assert.notEqual(a, await ipKey('203.0.113.9', 'sec', '2026-12-05'));
});

test('checkLimits enforces the global neuron cap and the per-IP calls', async () => {
  const kv = fakeKV();
  const o = { ipKey: 'h', cap: 9000, perIp: 30, today: '2026-12-04' };
  assert.deepEqual(await checkLimits(kv, o), { ok: true });
  kv.m.set('ip:2026-12-04:h', '29');
  assert.deepEqual(await checkLimits(kv, o), { ok: true });
  kv.m.set('ip:2026-12-04:h', '30');
  assert.deepEqual(await checkLimits(kv, o), { ok: false, code: 'cupo_persona' });
  kv.m.set('n:2026-12-04', '9000');
  assert.deepEqual(await checkLimits(kv, o), { ok: false, code: 'cupo_global' });
});

test('recordUsage adds neurons and one call', async () => {
  const kv = fakeKV();
  await recordUsage(kv, { ipKey: 'h', neurons: 300.5, today: '2026-12-04' });
  await recordUsage(kv, { ipKey: 'h', neurons: 100, today: '2026-12-04' });
  assert.equal(Number(kv.m.get('n:2026-12-04')), 400.5);
  assert.equal(kv.m.get('ip:2026-12-04:h'), '2');
});

test('signed pass is valid for 3 hours and rejects tampering', async () => {
  const t = await signPass('sec', 0);
  assert.equal(await verifyPass('sec', t, 179 * 60e3), true);
  assert.equal(await verifyPass('sec', t, 181 * 60e3), false);
  assert.equal(await verifyPass('otro', t, 0), false);
  const [exp, sig] = t.split('.');
  assert.equal(await verifyPass('sec', `${Number(exp) + 999999}.${sig}`, 0), false);
  assert.equal(await verifyPass('sec', 'basura', 0), false);
});

test('verifyTurnstile returns the siteverify verdict', async () => {
  let sent;
  const ok = await verifyTurnstile('sec', 'tok', '1.2.3.4', async (url, init) => ((sent = { url, init }), Response.json({ success: false })));
  assert.equal(ok, false);
  assert.equal(sent.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.equal(await verifyTurnstile('sec', 'tok', '1.2.3.4', async () => Response.json({ success: true })), true);
  assert.equal(await verifyTurnstile('sec', '', '1.2.3.4', async () => Response.json({ success: true })), false);
});

test('json responses are not cached', async () => {
  const r = json({ a: 1 }, 418);
  assert.equal(r.status, 418);
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await r.json(), { a: 1 });
});

test('resetAtUTC is the next UTC midnight', () => {
  assert.equal(resetAtUTC('2026-12-31'), '2027-01-01T00:00:00.000Z');
});

test('serverSecret is generated once on the server and reused from KV', async () => {
  const m = new Map();
  const kv = { get: async (k) => m.get(k) ?? null, put: async (k, v) => void m.set(k, v) };
  const a = await serverSecret(kv);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(await serverSecret(kv), a);
});
