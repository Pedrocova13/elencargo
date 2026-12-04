// Historial de prompts en el navegador (nunca sale del dispositivo).
export const HISTORY_KEY = 'encargo.history.v1';
const MAX = 50;
const fold = (s) => String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function createHistory(storage) {
  const api = { available: !!storage };
  const read = () => {
    try {
      const v = JSON.parse(storage?.getItem(HISTORY_KEY) ?? '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const write = (list) => {
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch {
      api.available = false;
    }
  };
  api.list = read;
  api.add = (entry) => {
    if (!storage) return null;
    const full = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...entry };
    write([full, ...read()].slice(0, MAX));
    return full;
  };
  api.search = (q) => {
    const needle = fold(q.trim());
    return read().filter((e) => !needle || fold([e.pedido, ...(e.sections || [])].join(' ')).includes(needle));
  };
  api.remove = (id) => write(read().filter((e) => e.id !== id));
  api.clear = () => write([]);
  return api;
}
