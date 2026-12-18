import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Bulletin } from '../types/bulletin';
import type { Checkin, CheckinSyncState } from '../types/checkin';
import type { SosRequest, SosStatus } from '../types/sos';

interface SignalArkDB extends DBSchema {
  sos_requests: {
    key: string;
    value: SosRequest;
    indexes: {
      'by-created': string;
      'by-status': SosStatus;
    };
  };
  checkins: {
    key: string;
    value: Checkin;
    indexes: {
      'by-created': string;
      'by-sync-state': CheckinSyncState;
    };
  };
  bulletins: {
    key: string;
    value: Bulletin;
    indexes: {
      'by-created': string;
    };
  };
  responder_sos_cache: {
    key: string;
    value: SosRequest;
  };
}

const DB_NAME = 'signal-ark-db';
const DB_VERSION = 2;

// In-memory fallbacks in case IndexedDB is blocked in restricted browser modes
const sosFallback = new Map<string, SosRequest>();
const checkinFallback = new Map<string, Checkin>();
const bulletinFallback = new Map<string, Bulletin>();
const responderSosFallback = new Map<string, SosRequest>();

let dbPromise: Promise<IDBPDatabase<SignalArkDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SignalArkDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SignalArkDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('sos_requests')) {
          const store = db.createObjectStore('sos_requests', { keyPath: 'id' });
          store.createIndex('by-created', 'created_at_client');
          store.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('checkins')) {
          const store = db.createObjectStore('checkins', { keyPath: 'id' });
          store.createIndex('by-created', 'created_at_client');
          store.createIndex('by-sync-state', 'sync_state');
        }
        if (!db.objectStoreNames.contains('bulletins')) {
          const store = db.createObjectStore('bulletins', { keyPath: 'id' });
          store.createIndex('by-created', 'created_at');
        }
        if (!db.objectStoreNames.contains('responder_sos_cache')) {
          db.createObjectStore('responder_sos_cache', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

function sortByFieldDesc<T>(items: T[], getKey: (item: T) => string): T[] {
  return [...items].sort((a, b) => getKey(b).localeCompare(getKey(a)));
}

/* ---------------- Local SOS Queue & Device List ---------------- */

export async function saveSosLocally(item: SosRequest): Promise<void> {
  sosFallback.set(item.id, item);
  try {
    const db = await getDb();
    await db.put('sos_requests', item);
  } catch {
    // Keep sosFallback copy
  }
}

export async function getAllLocalSos(): Promise<SosRequest[]> {
  try {
    const db = await getDb();
    const rows = await db.getAll('sos_requests');
    return sortByFieldDesc(rows, (r) => r.created_at_client);
  } catch {
    return sortByFieldDesc(
      Array.from(sosFallback.values()),
      (r) => r.created_at_client,
    );
  }
}

export async function getQueuedSos(): Promise<SosRequest[]> {
  const all = await getAllLocalSos();
  return all.filter((item) => item.status === 'queued');
}

export async function updateLocalSosStatus(
  id: string,
  status: SosStatus,
  syncedAt: string | null,
  lastError: string | null = null,
): Promise<void> {
  const mem = sosFallback.get(id);
  if (mem) {
    sosFallback.set(id, {
      ...mem,
      status,
      synced_at: syncedAt ?? mem.synced_at,
      last_error: lastError,
    });
  }

  try {
    const db = await getDb();
    const existing = await db.get('sos_requests', id);
    if (!existing) return;
    await db.put('sos_requests', {
      ...existing,
      status,
      synced_at: syncedAt ?? existing.synced_at,
      last_error: lastError,
    });
  } catch {
    // Fallback already updated
  }
}

/* ---------------- Responder SOS Cache (offline fallback) ---------------- */

export async function saveResponderSosCache(items: SosRequest[]): Promise<void> {
  for (const item of items) {
    responderSosFallback.set(item.id, item);
  }
  try {
    const db = await getDb();
    const tx = db.transaction('responder_sos_cache', 'readwrite');
    for (const item of items) {
      await tx.store.put(item);
    }
    await tx.done;
  } catch {
    // Fallback already updated
  }
}

export async function getResponderSosCache(): Promise<SosRequest[]> {
  try {
    const db = await getDb();
    const rows = await db.getAll('responder_sos_cache');
    return rows.length > 0 ? rows : Array.from(responderSosFallback.values());
  } catch {
    return Array.from(responderSosFallback.values());
  }
}

export async function updateResponderSosCacheItem(
  id: string,
  status: SosStatus,
): Promise<void> {
  const mem = responderSosFallback.get(id);
  if (mem) {
    responderSosFallback.set(id, { ...mem, status });
  }
  try {
    const db = await getDb();
    const existing = await db.get('responder_sos_cache', id);
    if (existing) {
      await db.put('responder_sos_cache', { ...existing, status });
    }
  } catch {
    // Fallback already updated
  }
}

/* ---------------- Community Check-ins Store ---------------- */

export async function saveCheckinLocally(item: Checkin): Promise<void> {
  checkinFallback.set(item.id, item);
  try {
    const db = await getDb();
    await db.put('checkins', item);
  } catch {
    // Keep checkinFallback copy
  }
}

export async function saveCheckinsCache(items: Checkin[]): Promise<void> {
  for (const item of items) {
    checkinFallback.set(item.id, item);
  }
  try {
    const db = await getDb();
    const tx = db.transaction('checkins', 'readwrite');
    for (const item of items) {
      const existing = await tx.store.get(item.id);
      // Do not overwrite an unsynced local queued check-in with stale server data
      if (existing?.sync_state === 'queued' && item.sync_state !== 'sent') {
        continue;
      }
      await tx.store.put(item);
    }
    await tx.done;
  } catch {
    // Fallback already updated
  }
}

export async function getAllCheckinsLocally(): Promise<Checkin[]> {
  try {
    const db = await getDb();
    const rows = await db.getAll('checkins');
    return sortByFieldDesc(rows, (c) => c.created_at_client);
  } catch {
    return sortByFieldDesc(
      Array.from(checkinFallback.values()),
      (c) => c.created_at_client,
    );
  }
}

export async function getQueuedCheckins(): Promise<Checkin[]> {
  const all = await getAllCheckinsLocally();
  return all.filter((item) => item.sync_state === 'queued');
}

export async function updateLocalCheckinSyncState(
  id: string,
  syncState: CheckinSyncState,
  syncedAt: string | null,
  lastError: string | null = null,
): Promise<void> {
  const mem = checkinFallback.get(id);
  if (mem) {
    checkinFallback.set(id, {
      ...mem,
      sync_state: syncState,
      synced_at: syncedAt ?? mem.synced_at,
      last_error: lastError,
    });
  }

  try {
    const db = await getDb();
    const existing = await db.get('checkins', id);
    if (!existing) return;
    await db.put('checkins', {
      ...existing,
      sync_state: syncState,
      synced_at: syncedAt ?? existing.synced_at,
      last_error: lastError,
    });
  } catch {
    // Fallback already updated
  }
}

/* ---------------- Bulletins Cache ---------------- */

export async function saveBulletinLocally(item: Bulletin): Promise<void> {
  bulletinFallback.set(item.id, item);
  try {
    const db = await getDb();
    await db.put('bulletins', item);
  } catch {
    // Keep bulletinFallback copy
  }
}

export async function saveBulletinsCache(items: Bulletin[]): Promise<void> {
  for (const item of items) {
    bulletinFallback.set(item.id, item);
  }
  try {
    const db = await getDb();
    const tx = db.transaction('bulletins', 'readwrite');
    for (const item of items) {
      await tx.store.put(item);
    }
    await tx.done;
  } catch {
    // Fallback already updated
  }
}

export async function getAllBulletinsLocally(): Promise<Bulletin[]> {
  try {
    const db = await getDb();
    const rows = await db.getAll('bulletins');
    return rows.length > 0 ? rows : Array.from(bulletinFallback.values());
  } catch {
    return Array.from(bulletinFallback.values());
  }
}
