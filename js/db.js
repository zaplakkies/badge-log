// All of a scout's data lives in IndexedDB on their own device.
// Nothing here is ever sent to a server.

const DB_NAME = 'badge-log';
const DB_VERSION = 1;
const STORES = {
  kv: { keyPath: 'key' },            // profile, settings, unlocked achievements
  badges: { keyPath: 'title' },      // badges and advancement levels the scout is working on
  photos: { keyPath: 'id' },         // photo evidence (Blob) linked to a badge/requirement
  plans: { keyPath: 'id' },          // scout-made plans with deadlines
  meetings: { keyPath: 'id' },       // meeting log entries
  wiki: { keyPath: 'key' },          // cached wiki responses for offline use
};

let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const [name, opts] of Object.entries(STORES)) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, opts);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const wrap = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => wrap(s.get(key))),
  all: (store) => tx(store, 'readonly', (s) => wrap(s.getAll())),
  put: (store, value) => tx(store, 'readwrite', (s) => wrap(s.put(value))),
  del: (store, key) => tx(store, 'readwrite', (s) => wrap(s.delete(key))),
  clear: (store) => tx(store, 'readwrite', (s) => wrap(s.clear())),
  STORES: Object.keys(STORES),
};

export async function getKV(key, fallback = null) {
  const row = await db.get('kv', key);
  return row ? row.value : fallback;
}

export function setKV(key, value) {
  return db.put('kv', { key, value });
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Ask the browser not to clear our storage when the device runs low on space. */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch { /* not supported */ }
  return false;
}
