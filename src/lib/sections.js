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

export function parseSections(md) {
  const parts = md.split(/^## (\d+)\.[^\n]*$/m);
  const sections = [];
  for (let k = 1; k < parts.length; k += 2) {
    const n = Number(parts[k]);
    if (n !== sections.length + 1) return { ok: false, error: `Falta la sección ${sections.length + 1} o está fuera de orden.` };
    sections.push(parts[k + 1].trim());
  }
  if (sections.length < 5) return { ok: false, error: `Falta la sección ${sections.length + 1}.` };
  if (sections.length > 5) return { ok: false, error: 'Hay más de 5 secciones.' };
  return { ok: true, sections };
}

// Lo que escribe el modelo para una sección: sin su propio "## N." y sin otros h2.
export const normalizeSection = (text) =>
  text.trim().replace(/^## \d+\.[^\n]*\n*/, '').replace(/^## /gm, '### ').trim();

export const replaceSection = (sections, i, text) => sections.map((t, k) => (k === i ? text : t));
