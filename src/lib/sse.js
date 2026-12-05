// Lee el stream propio de /api/section: data: {"t":"…"} | {"error":"code"} | {"done":true}
const cut = () => Object.assign(new Error('cortado'), { code: 'cortado' });

export async function readTextStream(response, onText) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  let text = '';
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read(); // falla si se cae la conexión a mitad ("terminated")
    } catch {
      throw cut();
    }
    const { value, done } = chunk;
    if (done) return { text, complete: false };
    buf += value;
    let at;
    while ((at = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, at).replace(/^data: ?/, '');
      buf = buf.slice(at + 2);
      if (!line) continue;
      let ev;
      try {
        ev = JSON.parse(line);
      } catch {
        reader.cancel().catch(() => {});
        throw cut();
      }
      if (ev.error) {
        reader.cancel().catch(() => {});
        throw Object.assign(new Error(ev.error), { code: ev.error, resetAt: ev.resetAt });
      }
      // Un "done" sin texto (la IA gastó todo en razonar) no es una sección válida.
      if (ev.done) return { text, complete: !!text.trim() };
      if (ev.t) onText((text += ev.t));
    }
  }
}
