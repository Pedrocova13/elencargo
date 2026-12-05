// Conteos y conversiones de texto. 1 página ≈ 500 palabras.
export const WORDS_PER_PAGE = 500;
export const SECTION_WEIGHTS = [0.11, 0.17, 0.24, 0.24, 0.24]; // ajustado tras las rondas de calidad: la sección 5 es la más cargada

export const countWords = (s) => (s.match(/\S+/g) || []).length;

export const toPages = (words) => Math.round((words / WORDS_PER_PAGE) * 10) / 10;

export const sectionTarget = (pages, i) => Math.round((pages * WORDS_PER_PAGE * SECTION_WEIGHTS[i]) / 10) * 10;

export function toPlainText(md) {
  return md
    .split('\n')
    .filter((l) => !/^```/.test(l))
    .map((l) => {
      const h2 = /^## (.*)$/.exec(l);
      if (h2) return h2[1].toUpperCase();
      return l.replace(/^#{1,6} /, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
    })
    .join('\n');
}
