// Desat automàtic a localStorage. Un sol registre JSON per partida (escriptura atòmica per clau)
// i una còpia de seguretat de l'estat anterior per si el principal arribés malmès.
// Si el navegador bloqueja localStorage, el joc continua amb memòria i ho avisa.

export function createSaveSystem({ key, backupKey, version, storage }) {
  let store = storage;
  let available = true;
  const memory = new Map();

  if (!store) {
    try {
      store = globalThis.localStorage;
      const probe = `${key}:probe`;
      store.setItem(probe, '1');
      store.removeItem(probe);
    } catch {
      store = null;
    }
  }
  if (!store) {
    available = false;
    store = {
      getItem: (k) => (memory.has(k) ? memory.get(k) : null),
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: (k) => memory.delete(k),
    };
  }

  function parse(raw) {
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || data.version !== version || !data.state) return null;
      return data;
    } catch {
      return null;
    }
  }

  return {
    get persistent() {
      return available;
    },

    /** Desa l'estat sencer. Retorna true si s'ha pogut verificar l'escriptura. */
    save(state) {
      const payload = JSON.stringify({ version, savedAt: Date.now(), state });
      try {
        const previous = store.getItem(key);
        if (previous) store.setItem(backupKey, previous);
        store.setItem(key, payload);
        return store.getItem(key) === payload;
      } catch {
        // Quota plena o mode privat: no fem caure el joc.
        return false;
      }
    },

    /** Carrega l'estat; si el principal està malmès, prova la còpia de seguretat. */
    load(validate = () => true) {
      for (const k of [key, backupKey]) {
        let raw = null;
        try {
          raw = store.getItem(k);
        } catch {
          raw = null;
        }
        const data = parse(raw);
        if (data && validate(data.state)) return { state: data.state, savedAt: data.savedAt, from: k };
      }
      return null;
    },

    clear() {
      try {
        store.removeItem(key);
        store.removeItem(backupKey);
      } catch {
        /* res */
      }
    },
  };
}
