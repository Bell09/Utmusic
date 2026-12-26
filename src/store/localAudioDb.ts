import type { Track } from '../types/music';

const DB_NAME = 'usic-local-audio';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

export interface StoredLocalAudioRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: number;
  durationMs: number;
  accent: string;
  accentSecondary: string;
  coverGradient: string;
  qualityLabel: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  addedAt: number;
  blob: Blob;
}

export interface HydratedLocalTrack {
  track: Track;
  objectUrl: string;
  sizeBytes: number;
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openLocalAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open local audio database.'));
  });
}

function recordToTrack(record: StoredLocalAudioRecord, objectUrl: string): Track {
  return {
    id: record.id,
    title: record.title,
    artist: record.artist || 'Local File',
    album: record.album || 'Device Library',
    year: record.year || new Date().getFullYear(),
    durationMs: record.durationMs || 180000,
    moods: ['autoplay'],
    genre: 'Local',
    accent: record.accent,
    accentSecondary: record.accentSecondary,
    coverGradient: record.coverGradient,
    audioUrl: objectUrl,
    source: 'local',
    isLocal: true,
    qualityLabel: record.qualityLabel || 'Local Audio',
  };
}

export function probeAudioFileDurationMs(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(180000);
      return;
    }
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';

    let settled = false;
    const finish = (ms: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      probe.src = '';
      URL.revokeObjectURL(tempUrl);
      resolve(ms);
    };

    const timeoutId = window.setTimeout(() => finish(180000), 2500);

    probe.onloadedmetadata = () => {
      const dur = probe.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finish(Math.round(dur * 1000));
      } else {
        finish(180000);
      }
    };
    probe.onerror = () => finish(180000);
    probe.src = tempUrl;
  });
}

export async function saveLocalAudioRecord(
  record: StoredLocalAudioRecord
): Promise<void> {
  const db = await openLocalAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save local audio file.'));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error('Local audio save aborted.'));
    };
  });
}

export async function loadAllLocalAudioTracks(): Promise<HydratedLocalTrack[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const db = await openLocalAudioDb();
    const records = await new Promise<StoredLocalAudioRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalAudioRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read local audio store.'));
    });
    db.close();

    records.sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    return records.map((record) => {
      const objectUrl = URL.createObjectURL(record.blob);
      return {
        track: recordToTrack(record, objectUrl),
        objectUrl,
        sizeBytes: record.sizeBytes ?? record.blob.size ?? 0,
      };
    });
  } catch {
    return [];
  }
}

export async function deleteLocalAudioTrack(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLocalAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete local audio file.'));
    };
  });
}

export async function clearAllLocalAudioTracks(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = await openLocalAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear local audio store.'));
    };
  });
}

export async function getLocalAudioStats(): Promise<{
  count: number;
  totalBytes: number;
}> {
  if (!isIndexedDbAvailable()) return { count: 0, totalBytes: 0 };
  try {
    const db = await openLocalAudioDb();
    const records = await new Promise<StoredLocalAudioRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalAudioRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const totalBytes = records.reduce(
      (sum, r) => sum + (r.sizeBytes ?? r.blob?.size ?? 0),
      0
    );
    return { count: records.length, totalBytes };
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}
