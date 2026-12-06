import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countWords, toPages, sectionTarget, promptTarget, toPlainText } from '../src/lib/text.js';

test('countWords ignores extra whitespace', () => {
  assert.equal(countWords('  hola  mundo\n x '), 3);
  assert.equal(countWords(''), 0);
});

test('toPages uses 500 words per page with one decimal', () => {
  assert.equal(toPages(2500), 5);
  assert.equal(toPages(1234), 2.5);
});

test('sectionTarget follows the section weights', () => {
  assert.equal(sectionTarget(5, 0), 280);
  assert.equal(sectionTarget(5, 4), 600); // la sección 5 trae plantilla, criterios, lista y preguntas
  const total = [0, 1, 2, 3, 4].reduce((s, i) => s + sectionTarget(5, i), 0);
  assert.ok(Math.abs(total - 2500) <= 20, `total ${total}`);
});

test('toPlainText strips markdown and uppercases section headings', () => {
  assert.equal(toPlainText('## 1. Rol\n**a**'), '1. ROL\na');
  assert.equal(toPlainText('### Sub\n- `x` y'), 'Sub\n- x y');
});

test('promptTarget asks the AI for less, because it overshoots (most in section 5)', () => {
  assert.equal(promptTarget(3, 0), 150); // 170 / 1,15
  assert.equal(promptTarget(3, 4), 230); // 360 / 1,55
  for (const i of [0, 1, 2, 3, 4]) assert.ok(promptTarget(3, i) < sectionTarget(3, i));
});
