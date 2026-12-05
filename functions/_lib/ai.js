// Llamadas a Workers AI. Reenvía al navegador solo el texto (nunca el razonamiento) en un SSE propio.
export const MODEL = '@cf/openai/gpt-oss-120b';
import { resetAtUTC } from './http.js';
import { today } from './limits.js';

const enc = new TextEncoder();

export const aiErrorCode = (e) => (/4006|daily free allocation|neurons/i.test(String(e?.message ?? e)) ? 'cupo_global' : 'modelo');

export const textOf = (r) => r?.choices?.[0]?.message?.content ?? r?.response ?? '';

export async function runModel(env, messages, maxTokens = 1500) {
  const r = await env.AI.run(MODEL, { messages, max_tokens: maxTokens, reasoning: { effort: 'low' } });
  return { text: textOf(r), neurons: r?.usage?.neurons || 0 };
}

export function streamModel(env, messages, { onNeurons = () => {}, maxTokens = 6000 } = {}) {
  const send = (c, ev) => c.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
  return new ReadableStream({
    async start(c) {
      let total = null;
      let summed = 0;
      try {
        const src = await env.AI.run(MODEL, { messages, stream: true, max_tokens: maxTokens, reasoning: { effort: 'low' } });
        const reader = src.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '';
        let finished = false;
        while (!finished) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value.replace(/\r/g, '');
          let i;
          while (!finished && (i = buf.indexOf('\n\n')) >= 0) {
            const line = buf.slice(0, i).replace(/^data: ?/, '').trim();
            buf = buf.slice(i + 2);
            if (line === '[DONE]') finished = true;
            if (!line || finished) continue;
            let ev;
            try { ev = JSON.parse(line); } catch { continue; }
            if ('response' in ev && ev.usage) total = ev.usage.neurons ?? total; // resumen final con el total
            else summed += ev.usage?.neurons || 0;
            const t = ev.choices?.[0]?.delta?.content;
            if (t) send(c, { t });
          }
        }
        send(c, finished ? { done: true } : { error: 'modelo' });
      } catch (e) {
        const code = aiErrorCode(e);
        send(c, code === 'cupo_global' ? { error: code, resetAt: resetAtUTC(today()) } : { error: code });
      } finally {
        onNeurons(total ?? summed);
        c.close();
      }
    },
  });
}
