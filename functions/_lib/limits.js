// Topes de uso: neuronas por día (toda la app) y llamadas por día (por persona). Solo números, nunca contenido.
const TTL = 2 * 86400;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

export const ipKey = async (ip, secret, date) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${date}|${secret}`)));

const num = async (kv, k) => Number((await kv.get(k)) || 0);

export async function checkLimits(kv, { ipKey: key, cap, perIp, today: d }) {
  if ((await num(kv, `n:${d}`)) >= cap) return { ok: false, code: 'cupo_global' };
  if ((await num(kv, `ip:${d}:${key}`)) >= perIp) return { ok: false, code: 'cupo_persona' };
  return { ok: true };
}

// shortcut: KV no es atómico; con mucho tráfico simultáneo el conteo queda algo bajo. Si crece, usar un Durable Object.
export async function recordUsage(kv, { ipKey: key, neurons, today: d }) {
  await kv.put(`n:${d}`, String((await num(kv, `n:${d}`)) + (neurons || 0)), { expirationTtl: TTL });
  await kv.put(`ip:${d}:${key}`, String((await num(kv, `ip:${d}:${key}`)) + 1), { expirationTtl: TTL });
}
