// Encargo: une los pasos, llama a la API y guarda el historial.
import { initCompose } from './ui/compose.js';
import { initQuestions } from './ui/questions.js';
import { initResult } from './ui/result.js';
import { initHistoryPanel } from './ui/history-panel.js';
import { createHistory } from './lib/history.js';
import { readTextStream } from './lib/sse.js';
import { assemble, heading, normalizeSection, replaceSection } from './lib/sections.js';
import { countWords, toPlainText } from './lib/text.js';

const $ = (id) => document.getElementById(id);
const PASS_MS = 179 * 60 * 1000; // el pase del servidor dura 3 h

const state = {
  pedido: '', lang: 'es', pages: 3, tone: '',
  questions: [], answers: [], skipped: false,
  pass: '', passAt: 0,
  sections: ['', '', '', '', ''], status: Array(5).fill('wait'),
  busy: false, historyId: null,
};

// ---------- Utilidades ----------
const status = (msg) => ($('status').textContent = msg);
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
}
function show(step) {
  for (const id of ['step-compose', 'step-questions', 'step-result']) $(id).hidden = id !== step;
  window.scrollTo({ top: 0 });
  $(step).querySelector('h1').focus();
}
function safeStorage() {
  try {
    localStorage.setItem('encargo.test', '1');
    localStorage.removeItem('encargo.test');
    return localStorage;
  } catch {
    return null;
  }
}
const hour = (iso) => new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

function errorMessage(err) {
  const when = err.resetAt ? ` Vuelve a partir de las ${hour(err.resetAt)} (tu hora).` : '';
  switch (err.code) {
    case 'cupo_global': return `Se acabó el cupo gratis de hoy para toda la app.${when}`;
    case 'cupo_persona': return `Llegaste al límite de hoy en este dispositivo.${when}`;
    case 'pase': return 'La verificación venció (dura 3 horas). Para seguir editando, empieza un pedido nuevo con el mismo texto.';
    case 'turnstile': return 'No pudimos confirmar que eres una persona. Espera a que termine la verificación o recarga la página.';
    case 'red': return 'No hay conexión con el servidor. Revisa tu internet y prueba de nuevo.';
    case 'cortado': return 'La respuesta se cortó a la mitad. Prueba de nuevo.';
    case 'invalido': return err.message || 'Hay un dato que no es válido.';
    default: return 'La IA no respondió. Prueba de nuevo en un momento.';
  }
}

async function post(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('red'), { code: 'red' });
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw Object.assign(new Error(data.error || 'error'), { code: data.code || 'modelo', resetAt: data.resetAt, status: res.status });
  }
  return res;
}

// ---------- Paso 1 → 2 ----------
const compose = initCompose({
  async onSubmit(v) {
    const token = window.turnstile?.getResponse?.() || '';
    if (!token && document.querySelector('.cf-turnstile')) {
      compose.showError('Espera un segundo a que termine la verificación de abajo y vuelve a intentarlo.');
      return;
    }
    Object.assign(state, v);
    compose.setBusy(true);
    status('Preparando preguntas…');
    try {
      const res = await post('/api/questions', { pedido: v.pedido, lang: v.lang, pages: v.pages, turnstile: token });
      const data = await res.json();
      state.questions = data.questions;
      state.pass = data.pass;
      state.passAt = Date.now();
      questions.show(data.questions, { maxPages: data.maxPages, pages: v.pages });
      show('step-questions');
      status(`${data.questions.length} preguntas listas.`);
    } catch (err) {
      compose.showError(errorMessage(err));
      status(errorMessage(err));
    } finally {
      compose.setBusy(false);
      window.turnstile?.reset?.();
    }
  },
});

// ---------- Paso 2 → 3 ----------
const questions = initQuestions({
  onSubmit: (answers, allEmpty) => startPrompt(answers, allEmpty),
  onSkip: (answers) => startPrompt(answers, true),
  onBack: () => show('step-compose'),
  onPages(p) {
    state.pages = p;
    compose.setPages(p);
  },
});

function startPrompt(answers, skipped) {
  state.answers = answers;
  state.skipped = skipped;
  state.sections = ['', '', '', '', ''];
  state.status = Array(5).fill('wait');
  state.historyId = null;
  result.setup(state.lang);
  result.notice('');
  state.sections.forEach((_, i) => result.setSection(i, { state: 'wait' }));
  result.setTally(0);
  show('step-result');
  runQueue([0, 1, 2, 3, 4], 'generate');
}

// ---------- Generación ----------
// Texto completo de las secciones anteriores: así la IA no contradice cifras ya fijadas.
const previousSections = (index) => state.sections.slice(0, index).map((t, k) => `${heading(state.lang, k)}\n\n${t}`);

function refreshTally() {
  result.setTally(countWords(state.sections.join('\n')));
}

async function generate(index, mode) {
  const before = state.sections[index];
  const prevStatus = state.status[index];
  state.status[index] = 'writing';
  result.setSection(index, { state: 'writing', text: mode === 'generate' ? '' : before });
  status(`Escribiendo la sección ${index + 1} de 5…`);
  try {
    const res = await post('/api/section', {
      pedido: state.pedido, lang: state.lang, pages: state.pages, tone: state.tone,
      answers: state.answers, skipped: state.skipped, index, mode,
      previousSections: previousSections(index),
      currentText: mode === 'generate' ? '' : before, pass: state.pass,
    });
    const { text, complete } = await readTextStream(res, (t) => {
      result.setSection(index, { state: 'writing', text: normalizeSection(t) });
    });
    if (!complete) throw Object.assign(new Error('cortado'), { code: 'cortado' });
    state.sections = replaceSection(state.sections, index, normalizeSection(text));
    state.status[index] = 'ready';
    result.setSection(index, { state: 'ready', text: state.sections[index] });
    refreshTally();
    return true;
  } catch (err) {
    const msg = errorMessage(err);
    // Si había texto bueno, se conserva; solo se marca el error.
    if (before && prevStatus === 'ready') {
      state.status[index] = 'ready';
      result.setSection(index, { state: 'ready', text: before });
    } else {
      state.status[index] = 'error';
      result.setSection(index, { state: 'error', text: '', error: msg });
    }
    status(msg);
    throw err;
  }
}

async function runQueue(indices, mode) {
  if (state.busy || !indices.length) return;
  if (!state.pass || Date.now() - state.passAt > PASS_MS) {
    result.notice(errorMessage({ code: 'pase' }), [['Nuevo pedido', newRequest]]);
    return;
  }
  state.busy = true;
  result.setBusy(true);
  result.notice('');
  let k = 0;
  try {
    for (; k < indices.length; k++) await generate(indices[k], mode);
  } catch (err) {
    // La cola se detiene; Reintentar sigue desde la sección que falló.
    const rest = indices.slice(k);
    const stop = ['cupo_global', 'cupo_persona', 'pase'].includes(err.code);
    result.notice(errorMessage(err), stop ? [] : [['Reintentar', () => runQueue(rest, mode)]]);
  } finally {
    state.busy = false;
    result.setBusy(false);
  }
  if (state.status.every((s) => s === 'ready')) {
    const words = countWords(state.sections.join('\n'));
    status(`Prompt listo: ${words.toLocaleString('es')} palabras.`);
    saveHistory();
  }
}

function saveHistory() {
  if (state.historyId) history.remove(state.historyId);
  const entry = history.add({
    pedido: state.pedido, lang: state.lang, pages: state.pages, tone: state.tone,
    answers: state.answers, skipped: state.skipped, sections: state.sections,
  });
  state.historyId = entry?.id ?? null;
}

// ---------- Acciones ----------
const fullText = () => assemble(state.sections, state.lang);
async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('No se pudo copiar. Selecciona el texto y cópialo a mano.');
  }
}
function download(ext, text) {
  const slug = state.pedido.toLowerCase().normalize('NFD').replace(/[^\w\s-]/g, '').trim().split(/\s+/).slice(0, 6).join('-') || 'prompt';
  const blob = new Blob([text], { type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `encargo-${slug}.${ext}` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function newRequest() {
  if (state.busy) return;
  compose.reset();
  show('step-compose');
}

const result = initResult({
  onSectionAction(i, act) {
    if (act === 'copy') return copy(`${heading(state.lang, i)}\n\n${state.sections[i]}`, `Sección ${i + 1} copiada.`);
    runQueue([i], act);
  },
  onAction(act, value) {
    const ready = state.status.every((s) => s === 'ready');
    if (act === 'new') return newRequest();
    if (act === 'tone') {
      state.tone = value;
      return runQueue([0, 1, 2, 3, 4], 'generate');
    }
    if (!ready && !state.sections.some(Boolean)) return toast('Todavía no hay texto.');
    if (act === 'copy-all') return copy(fullText(), 'Prompt copiado.');
    if (act === 'md') return download('md', fullText());
    if (act === 'txt') return download('txt', toPlainText(fullText()));
    if (act === 'print') return window.print();
  },
});

// ---------- Historial ----------
const history = createHistory(safeStorage());
initHistoryPanel(history, {
  onOpen(e) {
    if (state.busy) return toast('Espera a que termine la sección en curso.');
    Object.assign(state, {
      pedido: e.pedido, lang: e.lang || 'es', pages: e.pages || 5, tone: e.tone || '',
      answers: e.answers || [], skipped: !!e.skipped, sections: [...e.sections],
      status: Array(5).fill('ready'), historyId: e.id, pass: '', passAt: 0,
    });
    result.setup(state.lang);
    result.notice('');
    state.sections.forEach((t, i) => result.setSection(i, { state: 'ready', text: t }));
    refreshTally();
    show('step-result');
  },
});

window.addEventListener('beforeunload', (e) => {
  if (state.busy) e.preventDefault();
});
