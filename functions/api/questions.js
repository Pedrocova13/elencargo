// POST /api/questions → { questions, maxPages, pass }
import { guard } from '../_lib/guard.js';
import { validateQuestionsBody } from '../_lib/validate.js';
import { json, verifyTurnstile, resetAtUTC } from '../_lib/http.js';
import { today } from '../_lib/limits.js';
import { signPass } from '../_lib/pass.js';
import { runModel, aiErrorCode } from '../_lib/ai.js';
import { buildQuestionsMessages, parseQuestions } from '../_lib/meta-prompt.js';

export async function onRequestPost(context) {
  const { env } = context;
  const g = await guard(context, validateQuestionsBody);
  if (g.res) return g.res;
  // Turnstile es opcional: sin TURNSTILE_SECRET quedan solo los topes por persona y por día.
  if (env.TURNSTILE_SECRET && !(await verifyTurnstile(env.TURNSTILE_SECRET, g.value.turnstile, g.ip))) {
    return json({ code: 'turnstile', error: 'No pudimos confirmar que eres una persona. Recarga la página e intenta de nuevo.' }, 403);
  }
  const limited = await g.limited();
  if (limited) return limited;
  try {
    const { text, neurons } = await runModel(env, buildQuestionsMessages(g.value));
    context.waitUntil(g.record(neurons));
    return json({ ...parseQuestions(text), pass: await signPass(g.secret) });
  } catch (e) {
    const code = aiErrorCode(e);
    return code === 'cupo_global'
      ? (await g.limited()) ?? json({ code, error: 'Se acabó el cupo gratis de hoy para toda la app.', resetAt: resetAtUTC(today()) }, 429)
      : json({ code, error: 'La IA no respondió. Intenta de nuevo en un momento.' }, 502);
  }
}
