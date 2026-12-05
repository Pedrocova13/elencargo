// Markdown mínimo y seguro: se escapa todo antes de dar formato.
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function inline(s) {
  const codes = [];
  return esc(s)
    .replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

export function renderMarkdown(md) {
  const out = [];
  const lines = md.replace(/\r/g, '').split('\n');
  let para = [];
  let list = null; // { tag, items: [{ text, sub: { tag, items } | null }], start }
  const li = (t) => `<li>${inline(t)}</li>`;
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join(' ')}</p>`), (para = []);
    if (list) {
      const start = list.start > 1 ? ` start="${list.start}"` : '';
      const items = list.items.map(({ text, sub }) => `<li>${inline(text)}${sub ? `<${sub.tag}>${sub.items.map(li).join('')}</${sub.tag}>` : ''}</li>`);
      out.push(`<${list.tag}${start}>${items.join('')}</${list.tag}>`);
      list = null;
    }
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) {
      flush();
      const code = [];
      while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    const h = /^(#{1,4}) (.+)$/.exec(l);
    const ul = /^\s*[-*] (.+)$/.exec(l);
    const ol = /^\s*(?:\d+)\. (.+)$/.exec(l);
    const num = ol && Number(/\d+/.exec(l)[0]);
    const quote = /^> ?(.*)$/.exec(l);
    if (h) { flush(); const n = Math.max(2, h[1].length); out.push(`<h${n}>${inline(h[2])}</h${n}>`); }
    else if (ul || ol) {
      const tag = ul ? 'ul' : 'ol';
      const text = (ul || ol)[1];
      if (/^ {2,}|^\t/.test(l) && list?.items.length) {
        // Sangrado: sub-lista dentro del último elemento (un solo nivel).
        const last = list.items.at(-1);
        (last.sub ??= { tag, items: [] }).items.push(text);
        continue;
      }
      if (para.length || (list && list.tag !== tag)) flush();
      list ??= { tag, items: [], start: num || 1 };
      list.items.push({ text, sub: null });
    }
    else if (quote) { flush(); out.push(`<blockquote>${inline(quote[1])}</blockquote>`); }
    else if (!l.trim()) { if (para.length) flush(); } // una línea en blanco no corta la lista
    else if (/^ {2,}\S/.test(l) && list?.items.length) list.items.at(-1).text += ` ${l.trim()}`; // texto sangrado sigue al elemento
    else { if (list) flush(); para.push(l); }
  }
  flush();
  return out.join('');
}
