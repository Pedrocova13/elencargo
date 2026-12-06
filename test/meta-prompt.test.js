import { test } from 'node:test';
import assert from 'node:assert/strict';
import { META_PROMPT_VERSION, buildQuestionsMessages, buildSectionMessages, parseQuestions, FALLBACK_QUESTIONS } from '../functions/_lib/meta-prompt.js';
import { sectionTarget, promptTarget } from '../src/lib/text.js';

const base = { pedido: 'Un plan de entrenamiento de 1500 m', answers: [{ q: '¿Edad?', a: '17' }], skipped: false, lang: 'es', tone: '', pages: 5, previousSections: [], mode: 'generate' };
const all = (msgs) => msgs.map((m) => m.content).join('\n');

test('meta prompt has a semver version', () => assert.match(META_PROMPT_VERSION, /^\d+\.\d+\.\d+$/));

test('section 5 asks for the final checklist with its word target', () => {
  const txt = all(buildSectionMessages({ ...base, index: 4 }));
  assert.ok(txt.includes('Lista de verificación final'));
  assert.ok(txt.includes('Preguntas que debes hacer si falta información'));
  assert.ok(txt.includes(`unas ${promptTarget(5, 4)} palabras`));
});

test('skipped questions make the context section list its assumptions', () => {
  assert.ok(all(buildSectionMessages({ ...base, skipped: true, answers: [], index: 1 })).includes('Suposiciones'));
  assert.ok(!all(buildSectionMessages({ ...base, index: 1 })).includes('### Suposiciones'));
});

test('every section message carries the no-filler and no-invention rules and the user data', () => {
  const txt = all(buildSectionMessages({ ...base, index: 0 }));
  assert.ok(txt.includes('[Completar:'));
  assert.match(txt, /relleno/i);
  assert.ok(txt.includes('1500 m'));
  assert.ok(txt.includes('17'));
});

test('output language is named in the messages', () => {
  assert.ok(all(buildSectionMessages({ ...base, lang: 'en', index: 2 })).includes('English'));
});

test('longer and shorter modes include the current text and a ±40% target', () => {
  const cur = Array(100).fill('palabra').join(' ');
  const longer = all(buildSectionMessages({ ...base, index: 2, mode: 'longer', currentText: cur }));
  const shorter = all(buildSectionMessages({ ...base, index: 2, mode: 'shorter', currentText: cur }));
  assert.ok(longer.includes(cur) && longer.includes('140'));
  assert.ok(shorter.includes('60'));
});

test('earlier sections travel whole so numbers stay consistent', () => {
  const txt = all(buildSectionMessages({ ...base, index: 3, previousSections: ['### Quién eres\nSesiones de 90 min como máximo.'] }));
  assert.ok(txt.includes('Sesiones de 90 min como máximo.'));
  assert.match(txt, /no (las )?contradigas/i);
});

test('rules forbid formulaic openers and telling the AI to ask the AI', () => {
  const txt = all(buildSectionMessages({ ...base, index: 1 }));
  assert.ok(txt.includes('Eres informado de que'));
  assert.ok(!/pide a la IA que la calcule/.test(txt));
});

test('the word target is the prompt section length, never the answer length', () => {
  const txt = all(buildSectionMessages({ ...base, index: 4 }));
  assert.match(txt, /no la extensión de la respuesta/i);
});

test('format section asks for realistic lengths consistent with the restrictions', () => {
  assert.match(all(buildSectionMessages({ ...base, index: 4 })), /realista/i);
});

test('the total prompt length is not sent, so it is not mistaken for the answer length', () => {
  assert.ok(!all(buildSectionMessages({ ...base, index: 1 })).includes('2500'));
});

test('format section asks that part lengths add up to the total', () => {
  assert.match(all(buildSectionMessages({ ...base, index: 4 })), /sumar/i);
});

test('format section separates turns in interactive tasks', () => {
  assert.match(all(buildSectionMessages({ ...base, index: 4 })), /interactiva/i);
});

test('instruction steps are written as second-person commands', () => {
  assert.ok(all(buildSectionMessages({ ...base, index: 2 })).includes('«Analiza…», no «Analizar…»'));
});

test('meta prompt version is 1.3.0 after the third review', () => assert.equal(META_PROMPT_VERSION, '1.3.0'));

test('questions prompt includes the request and asks for JSON', () => {
  const txt = all(buildQuestionsMessages({ pedido: 'discurso de graduación', lang: 'es', pages: 5 }));
  assert.ok(txt.includes('discurso de graduación'));
  assert.match(txt, /JSON/);
});

test('parseQuestions extracts JSON surrounded by text', () => {
  const r = parseQuestions('texto {"questions":[{"q":"a","suggestions":["x"]},{"q":"b","suggestions":[]},{"q":"c","suggestions":["y","z"]}],"maxPages":3} fin');
  assert.equal(r.maxPages, 3);
  assert.deepEqual(r.questions[0], { q: 'a', suggestions: ['x'] });
});

test('parseQuestions falls back on garbage', () => {
  assert.deepEqual(parseQuestions('basura'), { questions: FALLBACK_QUESTIONS.es, maxPages: 5 });
});

test('parseQuestions caps at 6 questions and snaps invalid maxPages to 5', () => {
  const qs = Array.from({ length: 8 }, (_, i) => ({ q: `q${i}`, suggestions: ['s1', 's2', 's3', 's4'] }));
  const r = parseQuestions(JSON.stringify({ questions: qs, maxPages: 4 }));
  assert.equal(r.questions.length, 6);
  assert.equal(r.questions[0].suggestions.length, 3);
  assert.equal(r.maxPages, 5);
});
