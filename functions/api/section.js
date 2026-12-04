// POST /api/section → text/event-stream con el texto de UNA sección.
import { guard } from '../_lib/guard.js';
import { validateSectionBody } from '../_lib/validate.js';
import { json } from '../_lib/http.js';
import { verifyPass } from '../_lib/pass.js';
import { streamModel } from '../_lib/ai.js';
import { buildSectionMessages } from '../_lib/meta-prompt.js';

export async function onRequestPost(context) {
  const { env } = context;
  const g = await guard(context, validateSectionBody);
  if (g.res) return g.res;
  if (!(await verifyPass(env.TURNSTILE_SECRET, g.value.pass))) {
    return json({ code: 'pase', error: 'La sesión venció. Vuelve a empezar el pedido.' }, 401);
  }
  const limited = await g.limited();
  if (limited) return limited;
  const stream = streamModel(env, buildSectionMessages(g.value), { onNeurons: (n) => context.waitUntil(g.record(n)) });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' } });
}
