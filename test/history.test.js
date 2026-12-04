import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, HISTORY_KEY } from '../src/lib/history.js';

const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const entry = (pedido, sections = ['a', 'b', 'c', 'd', 'e']) => ({ pedido, lang: 'es', pages: 5, tone: '', answers: [], sections });

test('history keeps the 50 newest entries, newest first', () => {
  const h = createHistory(memStorage());
  for (let i = 0; i < 51; i++) h.add(entry(`p${i}`));
  const list = h.list();
  assert.equal(list.length, 50);
  assert.equal(list[0].pedido, 'p50');
  assert.ok(!list.some((e) => e.pedido === 'p0'));
  assert.ok(list[0].id && list[0].createdAt);
});

test('search ignores case and accents in pedido and sections', () => {
  const h = createHistory(memStorage());
  h.add(entry('Plan de MEDIO fóndo'));
  h.add(entry('otro', ['x', 'y', 'discurso de graduación', 'z', 'w']));
  assert.equal(h.search('medio fondo').length, 1);
  assert.equal(h.search('GRADUACION')[0].pedido, 'otro');
  assert.equal(h.search('').length, 2);
});

test('remove and clear', () => {
  const h = createHistory(memStorage());
  h.add(entry('a'));
  h.add(entry('b'));
  h.remove(h.list()[0].id);
  assert.deepEqual(h.list().map((e) => e.pedido), ['a']);
  h.clear();
  assert.equal(h.list().length, 0);
});

test('a full storage does not throw and marks history unavailable', () => {
  const s = memStorage();
  s.setItem = () => { throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); };
  const h = createHistory(s);
  assert.doesNotThrow(() => h.add(entry('a')));
  assert.equal(h.available, false);
});

test('missing storage marks history unavailable', () => {
  const h = createHistory(null);
  assert.equal(h.available, false);
  assert.deepEqual(h.list(), []);
});

test('corrupt data reads as empty', () => {
  const s = memStorage();
  s.setItem(HISTORY_KEY, '{nope');
  assert.deepEqual(createHistory(s).list(), []);
});
