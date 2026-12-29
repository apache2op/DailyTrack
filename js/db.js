// Tiny promise wrapper around IndexedDB. No external dependencies.
const DB_NAME = 'dailytrack';
const DB_VERSION = 1;

export const STORES = ['habits', 'entries', 'journal', 'meta'];

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local IndexedDB storage.'));
      return;
    }
    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('habits')) db.createObjectStore('habits', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: ['habitId', 'date'] });
      if (!db.objectStoreNames.contains('journal')) db.createObjectStore('journal', { keyPath: 'date' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Could not open local database.'));
    request.onblocked = () => reject(new Error('Local database is blocked by another tab. Please close other DailyTrack tabs and retry.'));
  });
  return dbPromise;
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Local database request failed.'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Local database transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('Local database transaction was aborted.'));
  });
}

async function store(name, mode = 'readonly') {
  const db = await openDB();
  const tx = db.transaction(name, mode);
  return { tx, objectStore: tx.objectStore(name) };
}

export async function getAll(name) {
  const { objectStore } = await store(name);
  return requestToPromise(objectStore.getAll());
}

export async function get(name, key) {
  const { objectStore } = await store(name);
  return requestToPromise(objectStore.get(key));
}

export async function put(name, value) {
  const { tx, objectStore } = await store(name, 'readwrite');
  objectStore.put(value);
  await txDone(tx);
}

export async function del(name, key) {
  const { tx, objectStore } = await store(name, 'readwrite');
  objectStore.delete(key);
  await txDone(tx);
}

export async function putMany(name, values) {
  if (!values || values.length === 0) return;
  const { tx, objectStore } = await store(name, 'readwrite');
  for (const value of values) objectStore.put(value);
  await txDone(tx);
}

export async function delMany(name, keys) {
  if (!keys || keys.length === 0) return;
  const { tx, objectStore } = await store(name, 'readwrite');
  for (const key of keys) objectStore.delete(key);
  await txDone(tx);
}

// Replace every object store in one atomic transaction (used by migration/import).
export async function replaceAll({ habits = [], entries = [], journal = [], meta = [] } = {}) {
  const db = await openDB();
  const tx = db.transaction(STORES, 'readwrite');
  const stores = Object.fromEntries(STORES.map((name) => [name, tx.objectStore(name)]));
  for (const name of STORES) stores[name].clear();
  for (const habit of habits) stores.habits.put(habit);
  for (const entry of entries) stores.entries.put(entry);
  for (const note of journal) stores.journal.put(note);
  for (const row of meta) stores.meta.put(row);
  await txDone(tx);
}

export async function estimateUsage() {
  try {
    if (navigator?.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      return { usage: estimate.usage || 0, quota: estimate.quota || 0 };
    }
  } catch {
    // ignore
  }
  return null;
}
