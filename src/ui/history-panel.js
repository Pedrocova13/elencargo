// Panel del historial: buscar, abrir, borrar y borrar todo.
import { countWords, toPages } from '../lib/text.js';

const $ = (id) => document.getElementById(id);
const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function initHistoryPanel(history, { onOpen }) {
  const dialog = $('history');
  const search = $('history-search');
  const list = $('history-list');
  const empty = $('history-empty');
  const clear = $('history-clear');
  const opener = $('open-history');
  let returnFocus = true;

  function render() {
    $('history-off').hidden = history.available;
    const items = history.search(search.value);
    empty.hidden = items.length > 0;
    empty.textContent = search.value.trim() ? 'Nada coincide con esa búsqueda.' : 'No hay prompts guardados.';
    clear.hidden = history.list().length === 0;
    list.replaceChildren(
      ...items.map((e) => {
        const li = document.createElement('li');
        const open = Object.assign(document.createElement('button'), { type: 'button', className: 'history-open' });
        const title = Object.assign(document.createElement('strong'), { textContent: e.pedido });
        const words = countWords((e.sections || []).join(' '));
        const meta = Object.assign(document.createElement('span'), {
          className: 'history-meta',
          textContent: `${date.format(new Date(e.createdAt))} · ${words.toLocaleString('es')} palabras · ${toPages(words).toLocaleString('es')} pág.`,
        });
        open.append(title, meta);
        open.addEventListener('click', () => {
          returnFocus = false;
          dialog.close();
          onOpen(e);
        });
        const del = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-quiet btn-sm', textContent: 'Borrar' });
        del.setAttribute('aria-label', `Borrar: ${e.pedido.slice(0, 60)}`);
        del.addEventListener('click', () => {
          history.remove(e.id);
          render();
          search.focus();
        });
        li.append(open, del);
        return li;
      }),
    );
  }

  opener.addEventListener('click', () => {
    render();
    returnFocus = true;
    dialog.showModal();
    search.focus();
  });
  $('close-history').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  dialog.addEventListener('close', () => returnFocus && opener.focus());
  search.addEventListener('input', render);
  clear.addEventListener('click', () => {
    if (!confirm('¿Borrar todo el historial de este navegador? No se puede deshacer.')) return;
    history.clear();
    render();
  });
  return { render };
}
