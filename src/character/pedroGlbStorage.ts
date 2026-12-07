import type { YawQuarterTurns } from './pedroGlbAdapter';

const DB_NAME = 'visor-pedro-glb-storage';
const DB_VERSION = 1;
const STORE_NAME = 'glb_models';
const ACTIVE_KEY = 'active_pedro_glb';

export interface StoredPedroGlb {
  fileName: string;
  fileSizeBytes: number;
  buffer: ArrayBuffer;
  yawQuarterTurns: YawQuarterTurns;
  savedAt: number;
}

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error al abrir IndexedDB'));
  });
}

export async function saveStoredPedroGlb(record: StoredPedroGlb): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Error al guardar GLB'));
    });
    db.close();
  } catch {
    // Ignore storage quota or private-mode IndexedDB errors gracefully
  }
}

export async function loadStoredPedroGlb(): Promise<StoredPedroGlb | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openDatabase();
    const result = await new Promise<StoredPedroGlb | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
      req.onsuccess = () => {
        const value = req.result as StoredPedroGlb | undefined;
        if (
          value &&
          typeof value.fileName === 'string' &&
          value.buffer instanceof ArrayBuffer &&
          value.buffer.byteLength > 0
        ) {
          resolve(value);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error ?? new Error('Error al leer GLB'));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function updateStoredPedroGlbYaw(yawQuarterTurns: YawQuarterTurns): Promise<void> {
  const existing = await loadStoredPedroGlb();
  if (!existing) return;
  await saveStoredPedroGlb({
    ...existing,
    yawQuarterTurns,
  });
}

export async function clearStoredPedroGlb(): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Error al limpiar GLB'));
    });
    db.close();
  } catch {
    // Ignore errors on cleanup
  }
}
