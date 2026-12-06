// Clave interna para firmar pases y ocultar IPs. Se genera en el servidor y vive en KV: nadie la escribe a mano.
const KEY = 'secret:v1';

export async function serverSecret(kv) {
  const have = await kv.get(KEY);
  if (have) return have;
  const s = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  // shortcut: si las dos primeras llamadas llegan a la vez pueden crear claves distintas; ese pase falla una vez y el usuario reintenta.
  await kv.put(KEY, s);
  return s;
}
