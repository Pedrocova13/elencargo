// Validación de lo que llega del navegador (frontera de confianza).
import { LANG_NAMES } from './meta-prompt.js';

const PAGES = [1, 3, 5, 8];
const MODES = ['generate', 'longer', 'shorter'];
const bad = (error) => ({ ok: false, error });
const str = (v) => (typeof v === 'string' ? v.trim() : null);

function common(b) {
  if (!b || typeof b !== 'object') return bad('Solicitud inválida.');
  const pedido = str(b.pedido);
  if (!pedido || pedido.length < 10) return bad('Escribe un poco más: el pedido necesita al menos 10 caracteres.');
  if (pedido.length > 2000) return bad('El pedido es muy largo: máximo 2.000 caracteres.');
  if (!(b.lang in LANG_NAMES)) return bad('Idioma no disponible.');
  if (!PAGES.includes(b.pages)) return bad('El largo debe ser 1, 3, 5 u 8 páginas.');
  return { ok: true, value: { pedido, lang: b.lang, pages: b.pages } };
}

export function validateQuestionsBody(b) {
  const c = common(b);
  if (!c.ok) return c;
  const turnstile = str(b.turnstile) ?? '';
  if (turnstile.length > 2048) return bad('Verificación inválida.');
  return { ok: true, value: { ...c.value, turnstile } };
}

export function validateSectionBody(b) {
  const c = common(b);
  if (!c.ok) return c;
  if (!Number.isInteger(b.index) || b.index < 0 || b.index > 4) return bad('Sección inválida.');
  if (!MODES.includes(b.mode)) return bad('Acción inválida.');
  const tone = str(b.tone ?? '');
  if (tone === null || tone.length > 60) return bad('El tono debe tener como máximo 60 caracteres.');
  if (!Array.isArray(b.answers) || b.answers.length > 6) return bad('Respuestas inválidas.');
  const answers = [];
  for (const x of b.answers) {
    const q = str(x?.q), a = str(x?.a ?? '');
    if (!q || q.length > 200 || a === null || a.length > 500) return bad('Cada respuesta puede tener como máximo 500 caracteres.');
    answers.push({ q, a });
  }
  // Texto completo de las secciones anteriores, para que la IA no contradiga lo ya escrito.
  const previousSections = Array.isArray(b.previousSections) ? b.previousSections.filter((t) => typeof t === 'string').slice(0, 4).map((t) => t.trim()) : [];
  if (previousSections.some((t) => t.length > 20000)) return bad('Una sección anterior es demasiado larga.');
  const currentText = str(b.currentText ?? '') ?? '';
  if (b.mode !== 'generate' && !currentText) return bad('Falta el texto actual de la sección.');
  if (currentText.length > 20000) return bad('La sección es demasiado larga.');
  return {
    ok: true,
    value: { ...c.value, index: b.index, mode: b.mode, tone, answers, skipped: b.skipped === true, previousSections, currentText, pass: str(b.pass) ?? '' },
  };
}
