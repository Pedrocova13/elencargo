import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_TITLES, assemble, parseSections, normalizeSection, replaceSection } from '../src/lib/sections.js';

const s = ['rol', 'contexto', 'instrucción', 'restricciones', 'formato'];

test('every language has five section titles', () => {
  for (const lang of ['es', 'en', 'pt', 'fr', 'it', 'de']) assert.equal(SECTION_TITLES[lang].length, 5);
});

test('parseSections round-trips assemble', () => {
  const md = assemble(s, 'es');
  assert.ok(md.startsWith('## 1. Rol\n'));
  assert.deepEqual(parseSections(md), { ok: true, sections: s });
});

test('parseSections rejects sections out of order', () => {
  const md = '## 1. Rol\na\n## 3. Instrucción\nc\n## 2. Contexto\nb\n## 4. R\nd\n## 5. F\ne';
  const r = parseSections(md);
  assert.equal(r.ok, false);
  assert.match(r.error, /2/);
});

test('parseSections rejects a missing section', () => {
  const md = assemble(s, 'es').split('## 5.')[0];
  const r = parseSections(md);
  assert.equal(r.ok, false);
  assert.match(r.error, /5/);
});

test('normalizeSection drops a leading section heading and demotes other h2', () => {
  assert.equal(normalizeSection('## 1. Rol\n## Algo\ntexto'), '### Algo\ntexto');
  assert.equal(normalizeSection('  texto  '), 'texto');
});

test('replaceSection changes one section and leaves the others intact', () => {
  const objs = s.map((t) => t);
  const out = replaceSection(objs, 2, 'x');
  assert.equal(out[2], 'x');
  for (const i of [0, 1, 3, 4]) assert.equal(out[i], objs[i]);
  assert.deepEqual(objs, s);
});

test('headings inside code blocks are left alone', () => {
  const body = 'Plantilla:\n```markdown\n## 1. Apertura\ntexto\n```\nfin';
  assert.equal(normalizeSection(body), body);
  const sections = ['a', 'b', 'c', 'd', body];
  assert.deepEqual(parseSections(assemble(sections, 'es')), { ok: true, sections });
});
