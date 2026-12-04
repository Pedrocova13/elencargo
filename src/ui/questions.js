// Paso 2: preguntas con sugerencias tocables y el aviso de largo.
const $ = (id) => document.getElementById(id);

export function initQuestions({ onSubmit, onSkip, onBack, onPages }) {
  const list = $('questions-list');
  const notice = $('pages-notice');
  let questions = [];

  $('questions-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const answers = questions.map((q, i) => ({ q: q.q, a: $(`answer-${i}`).value.trim() }));
    onSubmit(answers, answers.every((a) => !a.a));
  });
  $('skip-questions').addEventListener('click', () => onSkip(questions.map((q) => ({ q: q.q, a: '' }))));
  $('back-compose').addEventListener('click', onBack);

  function renderNotice(maxPages, pages) {
    notice.replaceChildren();
    notice.hidden = !(maxPages < pages);
    if (notice.hidden) return;
    const p = document.createElement('p');
    p.textContent = `Este tema da para unas ${maxPages} ${maxPages === 1 ? 'página' : 'páginas'} sin relleno. Con ${pages} es probable que la IA repita ideas.`;
    const actions = document.createElement('div');
    actions.className = 'actions';
    const use = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-primary btn-sm', textContent: `Usar ${maxPages} ${maxPages === 1 ? 'página' : 'páginas'}` });
    const keep = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm', textContent: `Mantener ${pages}` });
    use.addEventListener('click', () => {
      onPages(maxPages);
      notice.hidden = true;
    });
    keep.addEventListener('click', () => (notice.hidden = true));
    actions.append(use, keep);
    notice.append(p, actions);
  }

  return {
    show(qs, { maxPages, pages }) {
      questions = qs;
      list.replaceChildren(
        ...qs.map((q, i) => {
          const li = document.createElement('li');
          const label = Object.assign(document.createElement('label'), { className: 'label', htmlFor: `answer-${i}`, textContent: q.q });
          const input = Object.assign(document.createElement('input'), { type: 'text', id: `answer-${i}`, maxLength: 500, autocomplete: 'off' });
          li.append(label, input);
          if (q.suggestions?.length) {
            const box = document.createElement('div');
            box.className = 'suggestions';
            box.setAttribute('role', 'group');
            box.setAttribute('aria-label', `Sugerencias para la pregunta ${i + 1}`);
            for (const s of q.suggestions) {
              const b = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: s });
              b.addEventListener('click', () => {
                input.value = s;
                input.focus();
              });
              box.append(b);
            }
            li.append(box);
          }
          return li;
        }),
      );
      renderNotice(maxPages, pages);
    },
  };
}
