// Meta-prompt de Encargo: las instrucciones internas que convierten un pedido en un prompt largo.
// Es la pieza más importante de la app. Cada cambio de contenido sube META_PROMPT_VERSION.
// Versión legible: docs/meta-prompt.md (se genera con `node scripts/meta-prompt-doc.mjs`).
import { SECTION_TITLES } from '../../src/lib/sections.js';
import { sectionTarget, countWords } from '../../src/lib/text.js';

export const META_PROMPT_VERSION = '1.3.0';

export const LANG_NAMES = { es: 'español', en: 'English', pt: 'português', fr: 'français', it: 'italiano', de: 'Deutsch' };

// Subtítulos obligatorios de la sección 5, en el idioma del prompt.
const CHECKLIST = {
  es: 'Lista de verificación final', en: 'Final checklist', pt: 'Lista de verificação final',
  fr: 'Liste de vérification finale', it: 'Lista di controllo finale', de: 'Abschließende Checkliste',
};
const ASK_FIRST = {
  es: 'Preguntas que debes hacer si falta información', en: 'Questions to ask if information is missing',
  pt: 'Perguntas que você deve fazer se faltar informação', fr: 'Questions à poser s’il manque des informations',
  it: 'Domande da fare se mancano informazioni', de: 'Fragen, die du stellen musst, wenn Informationen fehlen',
};
const QUALITY = {
  es: 'Criterios de calidad', en: 'Quality criteria', pt: 'Critérios de qualidade',
  fr: 'Critères de qualité', it: 'Criteri di qualità', de: 'Qualitätskriterien',
};
const ASSUMPTIONS = { es: 'Suposiciones', en: 'Assumptions', pt: 'Suposições', fr: 'Hypothèses', it: 'Ipotesi', de: 'Annahmen' };

const SYSTEM = (n, title, langName, target) => `Eres un ingeniero de prompts sénior. Escribes prompts que una persona va a copiar y pegar en una IA (ChatGPT, Claude, Gemini u otra) para obtener un resultado excelente a la primera.

Ahora escribes SOLO UNA SECCIÓN de ese prompt: la sección ${n} de 5, «${title}». Las demás secciones se escriben aparte: no las adelantes ni repitas su contenido.

# Reglas que no se rompen
1. Destinatario: el prompt le habla a la IA en segunda persona («Eres…», «Debes…», «Si falta…»). No le hables al usuario ni expliques lo que estás haciendo.
2. Idioma: escribe todo en ${langName}, con vocabulario natural y sin anglicismos innecesarios.
3. Cero relleno. Cada oración agrega una instrucción, un dato, un criterio o un ejemplo nuevo. Prohibido: repetir una idea con otras palabras; frases de cortesía; introducciones como «En esta sección…»; cierres que resumen lo ya dicho; adjetivos vacíos («de alta calidad», «integral», «robusto») sin decir en qué consisten. Tampoco abras varias oraciones con la misma fórmula («Eres informado de que…», «Eres instruido a…», «Se te pide que…»): di el dato directamente.
4. No inventes datos del usuario. Usa solo lo que aparece en el pedido y en las respuestas. Si hace falta un dato que no tienes, escribe un marcador: [Completar: qué dato falta y para qué sirve]. No inventes lesiones, cifras, nombres, fechas, presupuestos ni antecedentes.
5. Suposiciones a la vista: si necesitas asumir algo razonable para seguir, escríbelo así: [Suposición: …].
6. Exactitud: haz tú cada cálculo (ritmos, conversiones, sumas, fechas) antes de escribirlo y revísalo. Si no puedes comprobar una cifra, no la pongas: ordena a la IA «Calcula … y muestra el cálculo». Nunca escribas «pide a la IA» ni «solicita a la IA»: tú ya le estás hablando a la IA.
7. Coherencia: las secciones ya escritas son parte del mismo prompt. No las contradigas ni las repitas: usa las mismas cifras, límites, nombres y plazos (si ahí dice sesiones de 90 minutos, no escribas 45).
8. Específico: todo debe servir para ESTE pedido. Si una frase serviría igual para cualquier pedido parecido, reescríbela con detalles de este caso.
9. Formato: Markdown. Usa ### para subtítulos (y #### si hace falta), listas numeradas para pasos y viñetas para criterios. No escribas el título de la sección («## …»): lo pone la app.
10. Largo: esta sección del prompt debe tener unas ${target} palabras y no pasarse en más de un 10 %; si sobra, quita lo menos importante. Si el tema de verdad no da para tanto sin rellenar, escribe menos. Ese número es el largo de esta sección del prompt, no la extensión de la respuesta que dará la IA: no lo uses como límite de palabras de la respuesta.
11. Entrega solo el texto de la sección, sin comentarios antes ni después.`;

const SPECS = [
  (l) => `- Quién debe ser la IA: una especialidad concreta para este pedido (no «un experto» genérico), el tipo de experiencia que importa aquí y con qué personas o casos ha trabajado.
- Su criterio: qué prioriza, qué principios sigue y cómo decide cuando dos objetivos chocan.
- Su forma de pensar: qué analiza antes de responder, qué se pregunta y qué errores típicos de su campo evita.
- Cómo se comunica con el destinatario de este pedido.
Subtítulos sugeridos (en ${LANG_NAMES[l]}): «Quién eres», «Tu criterio», «Cómo piensas», «Cómo te comunicas».`,
  (l, skipped) => `- La situación actual, con todos los datos que dio el usuario, ordenados y sin adornos.
- El objetivo mayor: para qué servirá el resultado y cómo se sabrá que salió bien.
- A quién va dirigida la respuesta: edad o perfil, nivel, lo que ya sabe, lo que espera y lo que le molestaría.
- Las limitaciones reales: tiempo, recursos, reglas, plazos.
- Lo que la IA no debe adivinar: lista de los datos que faltan, cada uno como [Completar: …].${skipped ? `
- El usuario no respondió las preguntas. Agrega al final el subtítulo «### ${ASSUMPTIONS[l]}» con una lista numerada de lo que asumiste para completar el contexto; cada suposición con una línea de por qué es razonable y cómo cambiaría el resultado si fuera falsa.` : ''}`,
  () => `- Abre con una oración que diga el verbo principal (redactar, planificar, comparar, corregir, resumir, analizar…) y el entregable exacto.
- Divide el trabajo en 5 a 12 pasos numerados, en el orden en que la IA debe hacerlos. Cada paso dice qué hacer, con qué datos y qué produce, y se escribe en imperativo de segunda persona («Analiza…», no «Analizar…»). Incluye un paso de análisis antes de producir y uno de revisión al final.
- Marca los puntos de decisión: «si ocurre X, haz Y».
- Di en qué momento la IA debe detenerse a preguntar en vez de seguir.`,
  () => `- Límites del resultado: extensión (realista para todo lo que se pide: si la respuesta debe traer 32 sesiones detalladas, no cabe en 400 palabras), tono, nivel de detalle, vocabulario y lo que está prohibido.
- Qué evitar en este tema concreto: errores comunes, clichés y riesgos.
- Qué hacer si faltan datos y cómo marcar las suposiciones en la respuesta.
- Casos borde: de 3 a 6 situaciones difíciles o poco comunes de este pedido, y cómo manejar cada una.
- Ejemplos: 1 o 2 fragmentos cortos que muestren el estilo buscado y, si sirve, un contraejemplo de lo que no se quiere con una línea de por qué. Los ejemplos son del tema del pedido y no inventan datos del usuario (usa [Completar: …] donde haga falta).`,
  (l) => `- Cómo debe verse la respuesta: estructura, partes con títulos, si va en tabla, lista, párrafos o código, y el largo aproximado de cada parte. Ese largo debe ser realista para todo lo que exige la plantilla y coincidir con la extensión fijada en las restricciones. Los largos de las partes deben sumar el total.
- Una plantilla del formato dentro de un bloque de código (\`\`\`), con los títulos y los marcadores que la IA debe llenar. Si un bloque se repite (días, semanas, preguntas), muéstralo una sola vez e indica cuántas veces se repite.
- Si la tarea es interactiva (la IA pregunta o propone, el usuario responde y la IA corrige o sigue), separa el formato de cada turno: qué entrega primero y qué entrega después de la respuesta del usuario. No pongas en la plantilla resultados que dependen de una respuesta que todavía no llega.
- Subtítulo «### ${QUALITY[l]}»: de 5 a 8 criterios comprobables con los que se juzgará la respuesta.
- Subtítulo «### ${CHECKLIST[l]}»: casillas «- [ ]» que la IA revisa antes de entregar (estructura, datos, cálculos, tono, largo, suposiciones marcadas).
- Subtítulo «### ${ASK_FIRST[l]}»: las preguntas concretas que la IA debe hacer antes de empezar si le falta información, y la orden de hacerlas primero y esperar la respuesta (o seguir con suposiciones marcadas si el usuario lo pide).`,
];

function userData({ pedido, answers, skipped, lang, tone, index, previousSections }) {
  const title = SECTION_TITLES[lang][index];
  const answersTxt = skipped || !answers.length
    ? 'El usuario saltó las preguntas. Asume lo razonable y decláralo.'
    : answers.map(({ q, a }) => `- ${q} → ${a || '(sin respuesta)'}`).join('\n');
  return `# Pedido del usuario
${pedido}

# Respuestas del usuario
${answersTxt}

# Ajustes
- Tono del resultado que pedirá el prompt: ${tone || 'el que mejor sirva al objetivo y al destinatario'}.
- Idioma del prompt: ${LANG_NAMES[lang]}.

# Secciones ya escritas (no las contradigas ni las repitas; usa las mismas cifras)
${previousSections.length ? previousSections.join('\n\n') : '(ninguna todavía)'}

# Lo que debe cubrir la sección ${index + 1}. ${title}
${SPECS[index](lang, skipped)}`;
}

export function buildSectionMessages(o) {
  const { lang, pages, index, mode = 'generate', currentText = '' } = o;
  const cur = countWords(currentText);
  const target = mode === 'longer' ? Math.round(cur * 1.4) : mode === 'shorter' ? Math.round(cur * 0.6) : sectionTarget(pages, index);
  let user = userData(o);
  if (mode !== 'generate') {
    user += `

# Versión actual de esta sección
\`\`\`markdown
${currentText}
\`\`\`

${mode === 'longer'
    ? `Reescríbela más completa, con unas ${target} palabras. Agrega contenido nuevo y útil (más detalle, casos borde, ejemplos); no estires lo que ya está.`
    : `Reescríbela más breve, con unas ${target} palabras. Conserva lo esencial y quita lo menos importante.`}`;
  }
  return [
    { role: 'system', content: SYSTEM(index + 1, SECTION_TITLES[lang][index], LANG_NAMES[lang], target) },
    { role: 'user', content: user },
  ];
}

const QUESTIONS_SYSTEM = `Eres un ingeniero de prompts. Alguien quiere un prompt para una IA. Antes de escribirlo le harás de 3 a 6 preguntas cortas para completar lo que falta.

Reglas:
- Preguntas concretas y propias de este pedido, nunca genéricas. Una idea por pregunta, máximo 15 palabras.
- Pregunta primero lo que más cambia el resultado: para quién es, el objetivo, el nivel, los datos que ya tiene, el tono, la extensión del resultado y lo que quiere evitar.
- No preguntes lo que el pedido ya responde.
- Cada pregunta trae 2 o 3 respuestas sugeridas, cortas (máximo 6 palabras).
- Escribe en el mismo idioma en que está escrito el pedido.
- Estima maxPages: cuántas páginas (1, 3, 5 u 8; 1 página = 500 palabras) puede tener un prompt sobre este pedido con contenido útil, sin rellenar. Un correo corto da 1 o 3; un plan de 12 semanas o una app dan 5 u 8.

Responde SOLO con JSON válido, sin texto alrededor, con esta forma:
{"questions":[{"q":"…","suggestions":["…","…"]}],"maxPages":5}`;

export function buildQuestionsMessages({ pedido, lang, pages }) {
  return [
    { role: 'system', content: QUESTIONS_SYSTEM },
    { role: 'user', content: `Pedido: ${pedido}\nLargo elegido para el prompt: ${pages} páginas.\nIdioma en que se escribirá el prompt: ${LANG_NAMES[lang]}.` },
  ];
}

export const FALLBACK_QUESTIONS = {
  es: [
    { q: '¿Para quién es el resultado?', suggestions: ['Para mí', 'Para un cliente', 'Para mis alumnos'] },
    { q: '¿Qué quieres lograr exactamente?', suggestions: ['Ahorrar tiempo', 'Aprender algo', 'Entregar un trabajo'] },
    { q: '¿Qué datos o material ya tienes?', suggestions: ['Nada todavía', 'Notas sueltas', 'Un borrador'] },
    { q: '¿Qué tono prefieres?', suggestions: ['Formal', 'Cercano', 'Directo'] },
    { q: '¿Qué quieres evitar?', suggestions: ['Tecnicismos', 'Textos largos', 'Clichés'] },
  ],
};

const PAGES = [1, 3, 5, 8];

export function parseQuestions(raw) {
  const fallback = { questions: FALLBACK_QUESTIONS.es, maxPages: 5 };
  const a = raw.indexOf('{');
  const b = raw.lastIndexOf('}');
  if (a < 0 || b <= a) return fallback;
  let data;
  try {
    data = JSON.parse(raw.slice(a, b + 1));
  } catch {
    return fallback;
  }
  const questions = (Array.isArray(data.questions) ? data.questions : [])
    .filter((x) => x && typeof x.q === 'string' && x.q.trim())
    .slice(0, 6)
    .map((x) => ({
      q: x.q.trim().slice(0, 200),
      suggestions: (Array.isArray(x.suggestions) ? x.suggestions : []).filter((s) => typeof s === 'string' && s.trim()).slice(0, 3).map((s) => s.trim().slice(0, 80)),
    }));
  if (questions.length < 3) return fallback;
  return { questions, maxPages: PAGES.includes(data.maxPages) ? data.maxPages : 5 };
}
