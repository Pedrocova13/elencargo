// Las 5 secciones obligatorias del prompt. El cliente escribe los encabezados "## N. Título".
export const SECTION_TITLES = {
  es: ['Rol', 'Contexto', 'Instrucción', 'Restricciones y ejemplos', 'Formato de salida'],
  en: ['Role', 'Context', 'Instruction', 'Constraints and examples', 'Output format'],
  pt: ['Papel', 'Contexto', 'Instrução', 'Restrições e exemplos', 'Formato de saída'],
  fr: ['Rôle', 'Contexte', 'Instruction', 'Contraintes et exemples', 'Format de sortie'],
  it: ['Ruolo', 'Contesto', 'Istruzione', 'Vincoli ed esempi', 'Formato di output'],
  de: ['Rolle', 'Kontext', 'Anweisung', 'Einschränkungen und Beispiele', 'Ausgabeformat'],
};

export const heading = (lang, i) => `## ${i + 1}. ${(SECTION_TITLES[lang] || SECTION_TITLES.es)[i]}`;

export const assemble = (sections, lang) => sections.map((t, i) => `${heading(lang, i)}\n\n${t}`).join('\n\n');

const FENCE = /^\s*```/;

// Aplica fn solo a las líneas fuera de bloques de código: dentro de ``` un "## " no es encabezado.
function mapOutsideFences(text, fn) {
  let inFence = false;
  return text.split('\n').map((line) => {
    if (FENCE.test(line)) {
      inFence = !inFence;
      return line;
    }
    return inFence ? line : fn(line);
  });
}

const SECTION_HEADING = /^## (\d+)\./;

export function parseSections(md) {
  const sections = [];
  let inFence = false;
  for (const line of md.split('\n')) {
    if (FENCE.test(line)) inFence = !inFence;
    const m = inFence ? null : SECTION_HEADING.exec(line);
    if (m) {
      if (Number(m[1]) !== sections.length + 1) return { ok: false, error: `Falta la sección ${sections.length + 1} o está fuera de orden.` };
      sections.push([]);
    } else if (sections.length) sections.at(-1).push(line);
  }
  if (sections.length < 5) return { ok: false, error: `Falta la sección ${sections.length + 1}.` };
  if (sections.length > 5) return { ok: false, error: 'Hay más de 5 secciones.' };
  return { ok: true, sections: sections.map((lines) => lines.join('\n').trim()) };
}

// Lo que escribe el modelo para una sección: sin su propio "## N." y sin otros h2 (fuera de bloques de código).
export const normalizeSection = (text) =>
  mapOutsideFences(text.trim().replace(/^## \d+\.[^\n]*\n*/, ''), (line) => line.replace(/^## /, '### ')).join('\n').trim();

export const replaceSection = (sections, i, text) => sections.map((t, k) => (k === i ? text : t));
