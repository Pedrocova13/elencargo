// Lee el stream propio de /api/section: data: {"t":"…"} | {"error":"code"} | {"done":true}
export async function readTextStream(response, onText) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  let text = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return { text, complete: false };
    buf += value;
    let cut;
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, cut).replace(/^data: ?/, '');
      buf = buf.slice(cut + 2);
      if (!line) continue;
      const ev = JSON.parse(line);
      if (ev.error) {
        reader.cancel().catch(() => {});
        throw Object.assign(new Error(ev.error), { code: ev.error, resetAt: ev.resetAt });
      }
      if (ev.done) return { text, complete: true };
      if (ev.t) onText((text += ev.t));
    }
  }
}
