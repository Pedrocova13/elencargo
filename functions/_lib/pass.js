// Pase firmado (HMAC-SHA256) que autoriza las llamadas de sección tras pasar Turnstile. Dura 3 horas; el límite por persona sigue aplicando.
const TTL_MS = 3 * 60 * 60e3;
const enc = new TextEncoder();
const key = (secret) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function signPass(secret, nowMs = Date.now()) {
  const exp = String(nowMs + TTL_MS);
  return `${exp}.${b64u(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(exp)))}`;
}

export async function verifyPass(secret, token, nowMs = Date.now()) {
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig || !(Number(exp) > nowMs)) return false;
  try {
    return await crypto.subtle.verify('HMAC', await key(secret), unb64u(sig), enc.encode(exp)); // comparación en tiempo constante
  } catch {
    return false;
  }
}
