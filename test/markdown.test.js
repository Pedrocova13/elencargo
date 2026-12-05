import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../src/lib/markdown.js';

test('renderMarkdown escapes raw HTML', () => {
  const html = renderMarkdown('<script>alert(1)</script> <img src=x onerror=y>');
  assert.ok(!html.includes('<script'));
  assert.ok(!html.includes('<img'));
});

test('renderMarkdown renders bold, code and headings', () => {
  assert.ok(renderMarkdown('**a**').includes('<strong>a</strong>'));
  assert.ok(renderMarkdown('`x<y`').includes('<code>x&lt;y</code>'));
  assert.ok(renderMarkdown('### Sub').includes('<h3>Sub</h3>'));
});

test('renderMarkdown renders lists and code blocks', () => {
  const html = renderMarkdown('- a\n- b\n\n1. uno\n2. dos\n\n```\n<b>\n```');
  assert.match(html, /<ul><li>a<\/li><li>b<\/li><\/ul>/);
  assert.match(html, /<ol><li>uno<\/li><li>dos<\/li><\/ol>/);
  assert.match(html, /<pre><code>&lt;b&gt;\n?<\/code><\/pre>/);
});

test('renderMarkdown wraps plain lines in paragraphs', () => {
  assert.equal(renderMarkdown('hola\nmundo\n\notro'), '<p>hola mundo</p><p>otro</p>'); // salto simple = espacio, como en Markdown
});

test('numbered steps keep counting across blank lines and nested bullets', () => {
  assert.equal(renderMarkdown('1. a\n\n2. b'), '<ol><li>a</li><li>b</li></ol>');
  assert.equal(renderMarkdown('1. a\n- x\n2. b'), '<ol><li>a</li></ol><ul><li>x</li></ul><ol start="2"><li>b</li></ol>');
});

test('indented bullets nest inside the previous step', () => {
  assert.equal(renderMarkdown('1. a\n   - x\n   - y\n2. b'), '<ol><li>a<ul><li>x</li><li>y</li></ul></li><li>b</li></ol>');
});

test('indented text continues the list item', () => {
  assert.equal(renderMarkdown('1. a\n   sigue\n2. b'), '<ol><li>a sigue</li><li>b</li></ol>');
});
