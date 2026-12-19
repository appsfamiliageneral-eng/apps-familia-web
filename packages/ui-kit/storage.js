/**
 * Crea un almacenamiento aislado con prefijo seguro para navegador y Node.
 * @param {string} namespace
 * @param {{ getItem: Function, setItem: Function, removeItem: Function, length?: number, key?: Function }} [backend]
 */
export function createAppStore(namespace, backend) {
  const prefix = `${String(namespace || 'app').trim()}:`;
  const memoryMap = new Map();

  const resolvedBackend = (() => {
    if (backend && typeof backend.getItem === 'function' && typeof backend.setItem === 'function') {
      return backend;
    }
    try {
      if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null) {
        return globalThis.localStorage;
      }
    } catch {
      // Fallback en memoria si localStorage está bloqueado
    }
    return {
      getItem: (k) => (memoryMap.has(k) ? memoryMap.get(k) : null),
      setItem: (k, v) => {
        memoryMap.set(k, String(v));
      },
      removeItem: (k) => {
        memoryMap.delete(k);
      },
      get length() {
        return memoryMap.size;
      },
      key: (i) => Array.from(memoryMap.keys())[i] ?? null,
    };
  })();

  const fullKey = (key) => `${prefix}${key}`;

  return {
    get(key, fallback = null) {
      try {
        const raw = resolvedBackend.getItem(fullKey(key));
        if (raw === null || raw === undefined) {
          return fallback;
        }
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },

    set(key, value) {
      try {
        resolvedBackend.setItem(fullKey(key), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },

    remove(key) {
      try {
        if (typeof resolvedBackend.removeItem === 'function') {
          resolvedBackend.removeItem(fullKey(key));
        }
        return true;
      } catch {
        return false;
      }
    },

    keys() {
      const result = [];
      try {
        if (typeof resolvedBackend.length === 'number' && typeof resolvedBackend.key === 'function') {
          for (let i = 0; i < resolvedBackend.length; i += 1) {
            const k = resolvedBackend.key(i);
            if (typeof k === 'string' && k.startsWith(prefix)) {
              result.push(k.slice(prefix.length));
            }
          }
        }
      } catch {
        return [];
      }
      return result;
    },
  };
}

/**
 * PRNG determinista Mulberry32 sembrado con una fecha YYYY-MM-DD (o cadena).
 * Permite generar el mismo reto diario en toda la familia sin servidor.
 * @param {string} dateStr
 * @returns {() => number}
 */
export function createDailyPrng(dateStr) {
  const input = String(dateStr || '1970-01-01');
  let seed = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    seed ^= input.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  let state = seed >>> 0;
  if (state === 0) {
    state = 0x6d2b79f5;
  }

  return function nextFloat() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
