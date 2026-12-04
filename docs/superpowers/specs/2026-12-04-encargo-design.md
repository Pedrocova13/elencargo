# Encargo: generador de prompts largos (diseño)

Fecha: 2026-12-04 · Estado: aprobado por el dueño (2026-12-04)

## 1. Intención

Web pública y gratuita. Una persona escribe en lenguaje normal qué quiere que haga una IA; la app le hace de 3 a 6 preguntas cortas y le entrega un prompt largo y profesional (1, 3, 5 u 8 páginas; 5 por defecto) listo para pegar en ChatGPT, Claude, Gemini u otra. El prompt sigue siempre cinco secciones en orden: **Rol, Contexto, Instrucción, Restricciones y ejemplos, Formato de salida**.

Por qué importa: la mayoría escribe prompts de una línea y recibe respuestas genéricas. La app hace las preguntas que la persona no se hizo y convierte eso en instrucciones completas.

## 2. Objetivos, no objetivos, anti‑objetivos

**Objetivos**
- Prompt con las 5 secciones en orden, subtítulos, casos borde, criterios de calidad, lista de verificación final y preguntas que la IA debe hacer si le falta información.
- Largo elegido (1/3/5/8 páginas, 1 página ≈ 500 palabras) con contenido útil.
- Preguntas generadas según el pedido; se pueden saltar y la IA declara lo que asumió.
- Ver el texto aparecer mientras se genera.
- Copiar todo / por sección, regenerar una sección, alargar o acortar una sección, cambiar el tono, descargar .txt y .md, imprimir/guardar como PDF.
- Historial en el navegador con buscador. Plantillas de inicio (estudios, trabajo, deporte, redes sociales, código, correos formales).
- Idioma de salida elegible (español por defecto).
- Diseño de herramienta de escritura: lectura cómoda de textos largos, índice lateral en escritorio, navegación por secciones en móvil. WCAG AA y uso completo con teclado.
- Costo cero para el dueño.

**No objetivos (v1)**: cuentas de usuario, sincronizar historial entre dispositivos, exportar .docx (necesitaría una librería; el PDF sale gratis con imprimir), elegir modelo de IA.

**Anti‑objetivos (fracaso aunque “funcione”)**
- Prompts inflados: ideas repetidas con otras palabras o frases vacías para llegar al largo.
- Guardar en el servidor lo que escribe el usuario.
- Generar cargos en la cuenta de Cloudflare.
- Que la IA invente datos del usuario (lesiones, cifras, nombres) que nadie dio.

## 3. Restricciones

- Hosting: Cloudflare Pages + Pages Functions. Repo público nuevo `Pedrocova13/elencargo`, carpeta `C:\Users\Lenovo\Documents\elencargo`, despliegue con GitHub Actions copiando el patrón de `sintonia/.github/workflows/deploy.yml` (`npm test`, `npm run build`, `cloudflare/wrangler-action@v3`, `pages deploy dist --project-name elencargo --branch main`).
- Proyecto Pages `elencargo` → `elencargo.pages.dev` (parece libre; se confirma al crearlo).
- Sin framework (HTML + CSS + JS en módulos), igual que sintonia. Tests con `node --test`.
- Cupo gratis de Workers AI: 10.000 neuronas/día por cuenta, se reinicia a las 00:00 UTC. Si la cuenta está en Workers Paid, pasarse se cobra (US$0,011 por 1.000 neuronas), por eso el tope propio es obligatorio.
- Publicar: pedir permiso al dueño antes de desplegar.

## 4. Enfoques considerados

| Enfoque | A favor | En contra | Decisión |
|---|---|---|---|
| A. API de Claude (Opus 5.5 / Sonnet 5.5) | Mejor calidad y largo | ~US$0,07–0,15 por prompt de 5 páginas; pagado por el dueño | Descartado: el dueño quiere gratis |
| **B. Cloudflare Workers AI, `@cf/openai/gpt-oss-120b`** | Gratis, sirve a cualquiera, sin llaves | ~20 prompts de 5 páginas al día para toda la app; en la prueba quedó corto (1.806–2.153 palabras de 2.500) y cometió errores de fondo | **Elegido** |
| C. Artifact de Claude (`sample`) | Gratis, calidad Claude | Solo para quien tenga cuenta de Claude; no es “para cualquiera” | Descartado |

Prueba real hecha el 2026‑12‑04 (3 pedidos): gpt-oss-120b dio la mejor relación largo/calidad; Llama 4 Scout (818 palabras) y Gemma 4 26B (1.246) quedaron muy cortos. gpt-oss gastó ~280–320 neuronas por respuesta de ~2.000 palabras.

Mitigaciones que salen de la prueba:
- **Largo**: generar **una sección por llamada** con una meta de palabras por sección. También es lo que permite regenerar una sección sin tocar las demás.
- **Errores de fondo**: el meta‑prompt prohíbe inventar datos del usuario (usa `[Completar: …]`), obliga a verificar cálculos y a marcar suposiciones. La app avisa que el prompt hay que revisarlo antes de usarlo.

## 5. Diseño decidido

### 5.1 Flujo
1. **Pedido**: textarea + selector de páginas (1/3/5/8, 5 por defecto) + idioma (español por defecto; inglés, portugués, francés, italiano, alemán) + tono opcional. Chips de plantillas rellenan el textarea con un pedido de ejemplo editable.
2. **Preguntas**: `POST /api/questions` devuelve 3–6 preguntas cortas (texto libre, cada una con 2–3 respuestas sugeridas que se tocan para rellenar) y un `maxPaginasRazonable` (1/3/5/8). Si el pedido no da para el largo elegido, la app lo dice (“Este tema da para unas 3 páginas sin rellenar”) y ofrece la versión más corta, con opción de mantener la elegida. Botón “Saltar preguntas”.
3. **Generación**: el cliente pide las 5 secciones en orden, una por llamada a `POST /api/section`, y muestra el texto a medida que llega. Si se saltaron preguntas, Contexto incluye un subapartado “Suposiciones” con lo asumido.
4. **Resultado**: documento con las 5 secciones marcadas, conteo de palabras y páginas aproximadas (palabras / 500, un decimal). Acciones globales: copiar todo, descargar .txt, descargar .md, imprimir/PDF, cambiar tono (regenera las 5), nuevo prompt. Acciones por sección: copiar, regenerar, alargar (+40 %), acortar (−40 %).
5. **Historial**: se guarda solo al terminar la generación, en `localStorage` (máx. 50; el más viejo sale). Buscador por texto del pedido y del prompt. Abrir, borrar uno, borrar todo.

### 5.2 Meta‑prompt (pieza central)
- Archivo aparte y versionado: `functions/_lib/meta-prompt.js` con `META_PROMPT_VERSION = "1.0.0"` y textos legibles (plantillas), más `docs/meta-prompt.md` generado o copiado para leerlo cómodo.
- Contiene: reglas comunes (no rellenar, no inventar datos, marcar suposiciones, segunda persona dirigida a la IA, idioma de salida, sin anglicismos innecesarios), una especificación por sección (qué debe cubrir y peso en el largo) y el prompt de preguntas.
- Pesos por sección sobre el total: Rol 12 %, Contexto 20 %, Instrucción 25 %, Restricciones y ejemplos 25 %, Formato 18 %.
- Dónde van los elementos obligatorios: casos borde y qué hacer si faltan datos → Restricciones; criterios de calidad, lista de verificación final y preguntas que la IA debe hacer si le falta información → al final de Formato de salida (lo último que la IA lee antes de responder).
- A cada llamada de sección se le pasa: pedido, respuestas, idioma, tono, páginas, número de sección y los subtítulos (no el texto) de las secciones ya hechas, para dar coherencia sin gastar neuronas.
- El dueño lo revisa antes de dar la app por terminada.

### 5.3 Servidor (Pages Functions)
- `POST /api/questions` y `POST /api/section`. Binding `AI`, modelo `@cf/openai/gpt-oss-120b`, esfuerzo de razonamiento bajo si el modelo lo admite (ahorra neuronas).
- Streaming (comprobado el 2026‑12‑04): con `stream: true` Workers AI devuelve SSE estilo OpenAI; cada chunk trae `choices[0].delta.reasoning` (pensamiento, no se muestra) o `choices[0].delta.content` (texto), y al final llega un evento `{"response":"","usage":{…,"neurons":N}}` con el total y luego `[DONE]`. El servidor reenvía solo el texto al cliente y usa el `neurons` final para el contador. `reasoning: {effort: "low"}` se acepta sin error.
- Validación de entrada: pedido 10–2.000 caracteres, respuestas ≤ 500 cada una, campos con listas cerradas (páginas, idioma, sección, modo).
- **Tope global**: contador diario de neuronas en KV (clave por fecha UTC), suma `usage.neurons` tras cada llamada; al llegar a `DAILY_NEURON_CAP` responde 429 con `{code:"cupo_global"}`. KV es eventualmente consistente: el tope es aproximado, por eso queda margen de 1.000.
- **Tope por persona**: 30 llamadas/día por IP (≈ 4–5 prompts completos con alguna regeneración), contador en KV con clave `sha256(ip + fecha + TURNSTILE_SECRET)`; nunca se guarda la IP en claro. 429 con `{code:"cupo_persona"}`.
- **Turnstile**: obligatorio en `/api/questions`; el cliente siempre pasa por ahí primero, también cuando el usuario salta las preguntas (las preguntas se piden igual, solo no se muestran). El servidor devuelve un pase firmado (HMAC con `TURNSTILE_SECRET`, 30 min) que autoriza las llamadas de sección de esa sesión.
- Mensajes claros: cupo global agotado (“Se acabó el cupo gratis de hoy. Vuelve a las 21:00 hora de Chile” calculado desde 00:00 UTC en la zona del navegador), cupo personal, error del modelo (reintentar la sección).
- **Privacidad**: no se registra ni guarda el contenido; solo contadores numéricos. La app lo dice en un texto visible junto al formulario y en una página/nota de privacidad.
- Secretos: `TURNSTILE_SECRET` lo crea y guarda el dueño con `wrangler pages secret put` (guía paso a paso); en local se usan las llaves de prueba públicas de Turnstile.

### 5.4 Lógica pura con tests (`src/lib/`)
- `parseSections(md)`: detecta los 5 encabezados `## ` en orden; devuelve secciones o error con cuál falta/está desordenada.
- `countWords(text)`, `toPages(words)`.
- `replaceSection(doc, i, text)`: cambia una sección y deja las otras idénticas byte a byte.
- `history`: guardar/listar/buscar/borrar con tope 50, sobre un `storage` inyectable.
- `sectionTarget(pages, i)`: palabras meta por sección.
- Exportar `.txt` (sin Markdown) y `.md`.
- Tests de servidor: validación de entrada, topes (con KV simulado), firma/verificación del pase.

### 5.5 Calidad
- Script `scripts/quality.mjs` que genera prompts reales para 5 pedidos (deporte, colegio, trabajo, redes sociales, código) contra el servidor local y comprueba: 5 secciones en orden, largo ±20 % de la meta, presencia de lista de verificación y preguntas. La revisión de relleno es manual (leerlos). Gasta ~3.000 neuronas: correrlo pocas veces.

## 6. Decisiones del redactor (revisar)
- El tope global es una variable `DAILY_NEURON_CAP` (por defecto 9.000) para poder ajustarlo sin tocar código. La cuenta de Cloudflare está en el plan gratis (confirmado por el dueño): pasarse del cupo da error, no cobra; el tope sirve para repartir el cupo y mostrar un mensaje claro. Las pruebas locales (`wrangler pages dev`, `quality.mjs`) gastan del mismo cupo de la cuenta y no pasan por el contador de producción: se corren lo mínimo.
- Todo lo que toca cuentas (crear el repo público, el proyecto Pages, el namespace KV y el widget Turnstile, y cargar los secretos) se hace en la fase de publicar, después de pedir permiso. El dueño pone él mismo los dos secretos (`TURNSTILE_SECRET` en Pages y `CLOUDFLARE_API_TOKEN` en GitHub), guiado paso a paso.
- `quality.mjs` no bloquea la publicación. Si falla, se ajusta el meta‑prompt hasta 2 rondas y el resultado se muestra al dueño tal como salió.

## 7. Lo que queda al constructor
- Estructura de carpetas, nombres internos, build (copiar a `dist/` como sintonia).
- Formato exacto de SSE y de los eventos de error.
- Detalle visual (lo definen las fases de diseño: ui-ux-pro-max, design-taste-frontend, impeccable).
- Textos de la interfaz (pasan por humanizer).
- Microanimaciones (improve-animations), respetando `prefers-reduced-motion`.
