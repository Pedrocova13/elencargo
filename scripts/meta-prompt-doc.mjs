// Genera docs/meta-prompt.md a partir de functions/_lib/meta-prompt.js (fuente única).
import { writeFile } from 'node:fs/promises';
import { META_PROMPT_VERSION, buildQuestionsMessages, buildSectionMessages } from '../functions/_lib/meta-prompt.js';

const demo = { pedido: '{pedido del usuario}', answers: [{ q: '{pregunta}', a: '{respuesta}' }], skipped: false, lang: 'es', tone: '', pages: 5, previousSections: ['{texto de las secciones ya escritas}'], mode: 'generate' };
const block = (m) => `**${m.role}**\n\n\`\`\`\`text\n${m.content}\n\`\`\`\`\n`;
let md = `# Meta-prompt de Encargo · v${META_PROMPT_VERSION}\n\nGenerado desde \`functions/_lib/meta-prompt.js\`. Ejemplo con 5 páginas en español; los valores entre llaves los pone la app.\n\n## 1. Preguntas\n\n${buildQuestionsMessages({ pedido: '{pedido del usuario}', lang: 'es', pages: 5 }).map(block).join('\n')}`;
for (let i = 0; i < 5; i++) md += `\n## ${i + 2}. Sección ${i + 1}\n\n${buildSectionMessages({ ...demo, index: i, skipped: i === 1 }).map(block).join('\n')}`;
md += `\n## 7. Alargar o acortar una sección\n\nSe agrega al final del mensaje del usuario la versión actual y la orden de reescribirla con ±40 % de palabras (ver \`buildSectionMessages\`, modos \`longer\` y \`shorter\`).\n`;
await writeFile('docs/meta-prompt.md', md);
