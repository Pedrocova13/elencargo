// Paso 3: las 5 secciones, el índice y el estado de cada una.
import { SECTION_TITLES } from '../lib/sections.js';
import { renderMarkdown } from '../lib/markdown.js';
import { countWords, toPages } from '../lib/text.js';

const $ = (id) => document.getElementById(id);
const n = (x) => x.toLocaleString('es');
const TOOLS = [
  ['copy', 'Copiar'],
  ['generate', 'Regenerar'],
  ['longer', 'Alargar'],
  ['shorter', 'Acortar'],
];

export function initResult({ onSectionAction, onAction }) {
  const toc = $('toc');
  const prompt = $('prompt');
  const notice = $('result-notice');
  const toneBox = $('tone-box');
  const toneBtn = document.querySelector('[data-act="tone"]');
  const parts = [];
  let observer;

  document.querySelector('.toolbar').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'tone') {
      toneBox.hidden = !toneBox.hidden;
      toneBtn.setAttribute('aria-expanded', String(!toneBox.hidden));
      if (!toneBox.hidden) $('tone-new').focus();
      return;
    }
    onAction(act);
  });
  toneBox.addEventListener('submit', (e) => {
    e.preventDefault();
    toneBox.hidden = true;
    toneBtn.setAttribute('aria-expanded', 'false');
    onAction('tone', $('tone-new').value.trim());
  });

  function setup(lang) {
    observer?.disconnect();
    const titles = SECTION_TITLES[lang] || SECTION_TITLES.es;
    parts.length = 0;
    toc.replaceChildren();
    prompt.replaceChildren();
    titles.forEach((title, i) => {
      const li = document.createElement('li');
      const a = Object.assign(document.createElement('a'), { href: `#sec-${i}` });
      a.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="t"></span><span class="words"></span>';
      a.querySelector('.t').textContent = `${i + 1}. ${title}`;
      a.querySelector('.t').lang = lang; // el prompt puede estar en otro idioma que la interfaz
      li.append(a);
      toc.append(li);

      const sec = Object.assign(document.createElement('section'), { className: 'sec', id: `sec-${i}` });
      sec.setAttribute('aria-labelledby', `sec-${i}-h`);
      const head = Object.assign(document.createElement('div'), { className: 'sec-head' });
      const h2 = Object.assign(document.createElement('h2'), { id: `sec-${i}-h`, textContent: `${i + 1}. ${title}`, tabIndex: -1, lang });
      const state = Object.assign(document.createElement('p'), { className: 'sec-state' });
      head.append(h2, state);
      const tools = Object.assign(document.createElement('div'), { className: 'sec-tools' });
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', `Acciones de la sección ${title}`);
      const buttons = {};
      for (const [act, label] of TOOLS) {
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm', textContent: label });
        b.addEventListener('click', () => onSectionAction(i, act));
        buttons[act] = b;
        tools.append(b);
      }
      const body = Object.assign(document.createElement('div'), { className: 'sec-body', lang });
      sec.append(head, tools, body);
      prompt.append(sec);
      parts.push({ a, sec, h2, state, body, buttons, words: a.querySelector('.words'), frame: 0 });
    });

    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number(e.target.id.slice(4));
          parts.forEach((p, k) => p.a.setAttribute('aria-current', String(k === i)));
          parts[i].a.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    parts.forEach((p) => observer.observe(p.sec));
  }

  // state: wait | writing | ready | error
  function setSection(i, { state, text = '', error = '' }) {
    const p = parts[i];
    if (!p) return;
    p.sec.dataset.state = state;
    p.a.dataset.state = state;
    const words = countWords(text);
    p.words.textContent = words ? n(words) : '';
    p.state.textContent =
      state === 'writing' ? `Escribiendo… ${n(words)} palabras` : state === 'ready' ? `${n(words)} palabras` : state === 'error' ? error : 'En espera';
    p.buttons.generate.textContent = state === 'error' ? 'Reintentar' : 'Regenerar';
    p.buttons.copy.disabled = !text || state === 'writing';
    p.buttons.longer.disabled = p.buttons.shorter.disabled = state !== 'ready';
    // Repinta como mucho una vez por cuadro mientras llega el texto.
    cancelAnimationFrame(p.frame);
    p.frame = requestAnimationFrame(() => (p.body.innerHTML = renderMarkdown(text)));
  }

  return {
    setup,
    setSection,
    setBusy(busy) {
      for (const p of parts) {
        p.buttons.generate.disabled = busy;
        if (busy) p.buttons.longer.disabled = p.buttons.shorter.disabled = true;
        else p.buttons.longer.disabled = p.buttons.shorter.disabled = p.sec.dataset.state !== 'ready';
      }
      toneBtn.disabled = busy;
    },
    setTally(words) {
      $('tally').textContent = `${n(words)} palabras · ${n(toPages(words))} ${toPages(words) === 1 ? 'página' : 'páginas'}`;
    },
    notice(message, actions = []) {
      notice.replaceChildren();
      notice.hidden = !message;
      notice.classList.toggle('is-bad', !!message);
      if (!message) return;
      notice.append(Object.assign(document.createElement('p'), { textContent: message }));
      if (actions.length) {
        const box = Object.assign(document.createElement('div'), { className: 'actions' });
        for (const [label, fn] of actions) {
          const b = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm', textContent: label });
          b.addEventListener('click', fn);
          box.append(b);
        }
        notice.append(box);
      }
    },
    focusSection: (i) => parts[i]?.h2.focus(),
  };
}
