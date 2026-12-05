// Paso 1: el pedido, las plantillas y las opciones.
import { TEMPLATES } from '../templates.js';

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('es');

export function initCompose({ onSubmit }) {
  const form = $('compose-form');
  const pedido = $('pedido');
  const count = $('pedido-count');
  const error = $('pedido-error');
  const submit = $('compose-submit');

  const updateCount = () => (count.textContent = `${fmt.format(pedido.value.length)} / 2.000`);
  pedido.addEventListener('input', () => {
    updateCount();
    if (error.textContent && pedido.value.trim().length >= 10) showError('');
  });

  const chips = $('templates');
  for (const t of TEMPLATES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = t.label;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      pedido.value = t.pedido;
      chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      updateCount();
      pedido.focus();
      // Deja seleccionado el primer [hueco] para escribir encima.
      const at = t.pedido.indexOf('[');
      if (at >= 0) pedido.setSelectionRange(at, t.pedido.indexOf(']', at) + 1);
    });
    chips.append(b);
  }

  function showError(msg) {
    error.textContent = msg; // role=alert: el lector lo anuncia al cambiar
    pedido.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  const values = () => ({
    pedido: pedido.value.trim(),
    pages: Number(form.elements.pages.value),
    lang: $('lang').value,
    tone: $('tone').value.trim(),
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = values();
    if (v.pedido.length < 10) {
      showError('Escribe un poco más: el pedido necesita al menos 10 caracteres.');
      pedido.focus();
      return;
    }
    if (/\[[^\]]*\]/.test(v.pedido)) {
      showError('Completa los espacios entre corchetes, por ejemplo [materia], antes de seguir.');
      pedido.focus();
      return;
    }
    onSubmit(v);
  });

  updateCount();
  return {
    showError,
    setBusy(busy) {
      submit.disabled = busy;
      submit.setAttribute('aria-busy', String(busy));
      submit.textContent = busy ? 'Preparando preguntas…' : 'Preparar preguntas';
    },
    setPages(n) {
      const r = form.querySelector(`input[name="pages"][value="${n}"]`);
      if (r) r.checked = true;
    },
    reset() {
      form.reset();
      chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
      showError('');
      updateCount();
    },
  };
}
