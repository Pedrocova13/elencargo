// Corre 5 pedidos reales contra el servidor local y revisa estructura y largo.
// Uso: npm run dev (en otra terminal) y luego: node scripts/quality.mjs [baseUrl]
import { mkdir, writeFile } from 'node:fs/promises';
import { readTextStream } from '../src/lib/sse.js';
import { assemble, heading, normalizeSection, parseSections } from '../src/lib/sections.js';
import { countWords } from '../src/lib/text.js';

const BASE = process.argv[2] || 'http://127.0.0.1:8790';
const ONLY = process.argv[3]; // opcional: correr un solo caso (deporte, colegio, …) para ahorrar cupo
const TEST_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX'; // la llave secreta de prueba de Turnstile acepta cualquier token
const PAGES = Number(process.env.PAGES) || 3; // largo por defecto de la app
const TARGET = PAGES * 500;

const CASES = [
  { id: 'deporte', pedido: 'Quiero que la IA me arme un plan de entrenamiento de 8 semanas para bajar mi tiempo en 800 metros de 2:20 a 2:12, con 4 días por semana. Tengo pista de atletismo y un gimnasio básico.' },
  { id: 'colegio', pedido: 'Quiero que la IA me ayude a preparar la prueba de historia de 2º medio sobre la Revolución Francesa: que me explique los temas, me haga preguntas de práctica y corrija mis respuestas.' },
  { id: 'trabajo', pedido: 'Quiero que la IA me ayude a preparar un informe para mi jefa sobre por qué subieron las devoluciones de la tienda online este trimestre, con datos, causas probables y una recomendación.' },
  { id: 'redes', pedido: 'Quiero que la IA me escriba un mes de publicaciones de Instagram para una pastelería de barrio que vende tortas por encargo, dirigidas a familias jóvenes, con ideas, textos y horarios.' },
  { id: 'codigo', pedido: 'Quiero que la IA me ayude a programar en Python un script que lea un Excel de notas de un curso, calcule promedios por alumno y genere un PDF con el ranking, explicando cada paso y con pruebas.' },
];

async function post(path, body) {
  const res = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path} ${res.status} ${await res.text()}`);
  return res;
}

async function runCase({ id, pedido }) {
  const t0 = Date.now();
  const q = await (await post('/api/questions', { pedido, lang: 'es', pages: PAGES, turnstile: TEST_TOKEN })).json();
  // Responde con la primera sugerencia de cada pregunta, como haría alguien apurado.
  const answers = q.questions.map((x) => ({ q: x.q, a: x.suggestions?.[0] || '' }));
  const sections = [];
  for (let index = 0; index < 5; index++) {
    const previousSections = sections.map((s, k) => `${heading('es', k)}\n\n${s}`);
    const res = await post('/api/section', { pedido, lang: 'es', pages: PAGES, tone: '', answers, skipped: false, index, mode: 'generate', previousSections, currentText: '', pass: q.pass });
    const { text, complete } = await readTextStream(res, () => {});
    if (!complete) throw new Error(`${id}: sección ${index + 1} cortada`);
    sections.push(normalizeSection(text));
  }
  const md = assemble(sections, 'es');
  const words = countWords(sections.join('\n'));
  const checks = {
    estructura: parseSections(md).ok,
    largo: Math.abs(words - TARGET) <= TARGET * 0.2,
    checklist: md.includes('Lista de verificación final'),
    preguntas: md.includes('Preguntas que debes hacer'),
  };
  await writeFile(`quality-out/${id}.md`, `<!-- ${pedido} -->\n<!-- maxPages: ${q.maxPages} · preguntas: ${q.questions.map((x) => x.q).join(' | ')} -->\n\n${md}\n`);
  return { id, words, perSection: sections.map(countWords), seconds: Math.round((Date.now() - t0) / 1000), maxPages: q.maxPages, ...checks };
}

{
  await mkdir('quality-out', { recursive: true });
  const rows = [];
  for (const c of CASES.filter((x) => !ONLY || x.id === ONLY)) {
    try {
      const r = await runCase(c);
      rows.push(r);
      console.log(JSON.stringify(r));
    } catch (e) {
      rows.push({ id: c.id, error: e.message });
      console.log(JSON.stringify({ id: c.id, error: e.message }));
    }
  }
  const failed = rows.filter((r) => r.error || !r.estructura || !r.largo || !r.checklist || !r.preguntas);
  console.log(failed.length ? `FALLAN: ${failed.map((r) => r.id).join(', ')}` : 'Todo OK');
  process.exitCode = failed.length ? 1 : 0;
}
