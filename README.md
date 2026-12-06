# Encargo

Generador de prompts largos ordenados en 5 secciones: Rol, Contexto, Instrucción, Restricciones y ejemplos, y Formato de salida. Es una web pública y gratuita en Cloudflare Pages con Workers AI (`@cf/openai/gpt-oss-120b`).

Funciona así: escribes el pedido, respondes o saltas de 3 a 6 preguntas y la IA escribe el prompt sección por sección (1, 3, 5 u 8 páginas). Después puedes copiarlo, descargarlo en .txt o .md, imprimirlo, regenerar, alargar o acortar una sección y cambiar el tono. El historial queda en el navegador.

## Desarrollo

```bash
npm install
cp .dev.vars.example .dev.vars   # llave de prueba pública de Turnstile
npm test
npm run dev                      # http://127.0.0.1:8790 (la IA es remota y gasta del cupo diario)
```

- `node scripts/quality.mjs`: corre 5 pedidos reales contra el servidor local y guarda los resultados en `quality-out/`. Son 30 llamadas, justo el límite diario por persona. Si ya usaste llamadas hoy, borra el contador local con `npx wrangler kv key list --binding LIMITS --local` y `npx wrangler kv key delete "<clave ip:…>" --binding LIMITS --local` (en local, `.dev.vars` no logró subir ese límite).
- `node scripts/meta-prompt-doc.mjs`: regenera `docs/meta-prompt.md` a partir de `functions/_lib/meta-prompt.js`.

## Estructura

- `functions/api/questions.js` y `functions/api/section.js`: la API. Una ruta da las preguntas y el pase; la otra hace el streaming de una sección.
- `functions/_lib/`: meta-prompt versionado, validación, límites (KV), pase HMAC, Turnstile y el cliente de la IA.
- `src/lib/`: lógica pura con pruebas (secciones, Markdown seguro, conteos, historial y lector SSE).
- `src/ui/` y `src/app.js`: la interfaz, en JavaScript sin framework.

## Límites y privacidad

- Hay un cupo global de 9.000 neuronas al día (el plan gratis trae 10.000) y 30 llamadas por persona al día.
- En la prueba, el cupo real de Workers AI se acabó antes que nuestro contador: un prompt de 5 páginas gasta unas 1.000 neuronas o más, así que alcanzan unos 9 al día para toda la app. Por eso el largo por defecto es 3 páginas (estimado: unos 15 al día).
- La IP se guarda solo como hash, con fecha y una clave secreta, durante 2 días. Esa clave (y la que firma el pase de 3 horas) la genera el servidor la primera vez y queda en KV (`secret:v1`); nadie la escribe ni la ve.
- Turnstile es opcional. Sin `TURNSTILE_SECRET` el servidor no lo pide, y con `NO_TURNSTILE=1` el build quita el widget. Así está publicada hoy: la protegen solo los topes de arriba.
- Publicar a mano: `NO_TURNSTILE=1 npm run build` y luego `npx wrangler pages deploy dist --project-name elencargo --branch main`. El workflow de GitHub solo publica si existe el secreto `CLOUDFLARE_API_TOKEN`.
- El texto del usuario no se guarda en el servidor.
