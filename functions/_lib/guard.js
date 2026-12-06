// Lo común a los dos endpoints: leer el cuerpo, validar y aplicar los topes.
import { json, resetAtUTC } from './http.js';
import { ipKey, checkLimits, recordUsage, today } from './limits.js';
import { serverSecret } from './secret.js';

const MESSAGES = {
  cupo_global: 'Se acabó el cupo gratis de hoy para toda la app.',
  cupo_persona: 'Llegaste al límite de hoy en este dispositivo.',
};

export async function guard({ request, env }, validate) {
  const body = await request.json().catch(() => null);
  const v = validate(body);
  if (!v.ok) return { res: json({ code: 'invalido', error: v.error }, 400) };
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const d = today();
  const secret = await serverSecret(env.LIMITS);
  const key = await ipKey(ip, secret, d);
  return {
    value: v.value,
    ip,
    secret,
    async limited() {
      const lim = await checkLimits(env.LIMITS, { ipKey: key, cap: Number(env.DAILY_NEURON_CAP), perIp: Number(env.PER_IP_DAILY_CALLS), today: d });
      return lim.ok ? null : json({ code: lim.code, error: MESSAGES[lim.code], resetAt: resetAtUTC(d) }, 429);
    },
    record: (neurons) => recordUsage(env.LIMITS, { ipKey: key, neurons, today: d }),
  };
}
