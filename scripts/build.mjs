// Copia el sitio estático a dist/ e inyecta la sitekey pública de Turnstile.
import { cp, rm, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const FILES = ['index.html', 'privacidad.html', 'styles.css', 'robots.txt', 'sitemap.xml', 'src', 'assets'];
const TEST_SITEKEY = '1x00000000000000000000AA'; // llave de prueba pública de Cloudflare

const exists = (p) => access(p).then(() => true, () => false);

export async function build() {
  await rm('dist', { recursive: true, force: true });
  await mkdir('dist');
  for (const f of FILES) if (await exists(f)) await cp(f, `dist/${f}`, { recursive: true });
  const key = process.env.TURNSTILE_SITEKEY || TEST_SITEKEY;
  for (const f of ['index.html', 'privacidad.html']) {
    if (!(await exists(`dist/${f}`))) continue;
    let html = await readFile(`dist/${f}`, 'utf8');
    // NO_TURNSTILE=1: sin widget. Se quitan el script, la caja y su texto en privacidad; el servidor no lo exige si no tiene la llave secreta.
    if (process.env.NO_TURNSTILE) {
      html = html
        .replace(/\s*<script src="https:\/\/challenges\.cloudflare\.com[^>]*><\/script>/, '')
        .replace(/\s*<div class="cf-turnstile"[^>]*><\/div>/, '')
        .replace(/\s*<!-- turnstile -->[\s\S]*?<!-- \/turnstile -->/, '');
    }
    await writeFile(`dist/${f}`, html.replaceAll('__TURNSTILE_SITEKEY__', key));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await build();
