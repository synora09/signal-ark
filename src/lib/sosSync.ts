import {
  getAllLocalSos,
  getQueuedSos,
  getResponderSosCache,
  saveResponderSosCache,
  updateLocalSosStatus,
  updateResponderSosCacheItem,
} from './db';
import { supabase } from './supabase';
import type { NeedType, SosRequest, SosStatus } from '../types/sos';

export interface SyncResult {
  syncedCount: number;
  failedCount: number;
  remainingQueued: number;
  errorMessage: string | null;
}

const NEED_PRIORITY: Record<NeedType, number> = {
  medical: 4,
  rescue: 3,
  shelter: 2,
  food_water: 1,
};

let syncInFlight: Promise<SyncResult> | null = null;

/**
 * Generates a UUID v4 using crypto.randomUUID when available, with a safe fallback.
 */
export function createSosId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

/**
 * Returns true if an SOS request was queued offline before syncing
 * (still queued locally, locally flagged `was_queued`, or synced >= 15s after creation).
 */
export function isDelayedByOutage(item: SosRequest): boolean {
  if (item.status === 'queued' || item.was_queued) return true;
  if (!item.synced_at || !item.created_at_client) return false;
  const createdMs = Date.parse(item.created_at_client);
  const syncedMs = Date.parse(item.synced_at);
  if (!Number.isFinite(createdMs) || !Number.isFinite(syncedMs)) return false;
  return syncedMs - createdMs >= 15_000;
}

/**
 * Ranks SOS requests for the Responder Dashboard:
 * 1. Unresolved requests before resolved ones
 * 2. Need priority: medical > rescue > shelter > food_water
 * 3. Higher people_count first
 * 4. Longest waiting time (older created_at_client first)
 */
export function rankSosRequests(items: SosRequest[]): SosRequest[] {
  return [...items].sort((a, b) => {
    const aResolved = a.status === 'resolved' ? 1 : 0;
    const bResolved = b.status === 'resolved' ? 1 : 0;
    if (aResolved !== bResolved) return aResolved - bResolved;

    const priorityDiff =
      NEED_PRIORITY[b.need_type] - NEED_PRIORITY[a.need_type];
    if (priorityDiff !== 0) return priorityDiff;

    const peopleDiff = (b.people_count || 1) - (a.people_count || 1);
    if (peopleDiff !== 0) return peopleDiff;

    return a.created_at_client.localeCompare(b.created_at_client);
  });
}

/**
 * Uploads queued SOS items to Supabase using upsert on `id`, then refreshes
 * statuses for local sent/acknowledged requests. Never runs when offline or
 * when Simulate Outage is enabled.
 */
export function syncQueuedSos(effectiveOnline: boolean): Promise<SyncResult> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = runSyncInternal(effectiveOnline).finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

async function runSyncInternal(effectiveOnline: boolean): Promise<SyncResult> {
  const queued = await getQueuedSos();

  if (!effectiveOnline) {
    return {
      syncedCount: 0,
      failedCount: 0,
      remainingQueued: queued.length,
      errorMessage: null,
    };
  }

  if (!supabase) {
    const missingMsg =
      queued.length > 0
        ? 'Supabase is not configured (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY).'
        : null;
    if (missingMsg) {
      console.error('Supabase sos_requests upsert skipped:', missingMsg);
    }
    return {
      syncedCount: 0,
      failedCount: queued.length,
      remainingQueued: queued.length,
      errorMessage: missingMsg,
    };
  }

  let syncedCount = 0;
  let failedCount = 0;
  let errorMessage: string | null = null;

  if (queued.length > 0) {
    const nowIso = new Date().toISOString();
    const payload = queued.map((item) => ({
      id: item.id,
      need_type: item.need_type,
      people_count: item.people_count,
      note: item.note,
      lat: item.lat,
      lng: item.lng,
      status: 'sent' as SosStatus,
      created_at_client: item.created_at_client,
    }));

    try {
      const { error } = await supabase
        .from('sos_requests')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        console.error('Supabase sos_requests upsert failed:', error);
        errorMessage = error.message;
        failedCount = queued.length;
        await Promise.all(
          queued.map((item) =>
            updateLocalSosStatus(item.id, 'queued', item.synced_at, error.message),
          ),
        );
      } else {
        syncedCount = queued.length;
        await Promise.all(
          queued.map((item) =>
            updateLocalSosStatus(item.id, 'sent', nowIso, null),
          ),
        );
      }
    } catch (err) {
      console.error('Supabase sos_requests upsert threw:', err);
      const message = err instanceof Error ? err.message : 'Network error';
      errorMessage = message;
      failedCount = queued.length;
      await Promise.all(
        queued.map((item) =>
          updateLocalSosStatus(item.id, 'queued', item.synced_at, message),
        ),
      );
    }
  }

  await refreshLocalStatusesFromServer();

  const remaining = await getQueuedSos();
  return {
    syncedCount,
    failedCount,
    remainingQueued: remaining.length,
    errorMessage,
  };
}

async function refreshLocalStatusesFromServer(): Promise<void> {
  if (!supabase) return;
  try {
    const allLocal = await getAllLocalSos();
    const trackableIds = allLocal
      .filter((item) => item.status !== 'queued')
      .map((item) => item.id);

    if (trackableIds.length === 0) return;

    const { data, error } = await supabase
      .from('sos_requests')
      .select('id, status, synced_at')
      .in('id', trackableIds);

    if (error || !data) return;

    const localById = new Map<string, SosRequest>(
      allLocal.map((item) => [item.id, item]),
    );

    for (const row of data) {
      const current = localById.get(row.id);
      if (!current) continue;
      if (row.status !== current.status || row.synced_at !== current.synced_at) {
        await updateLocalSosStatus(
          row.id,
          row.status as SosStatus,
          row.synced_at ?? current.synced_at,
          null,
        );
      }
    }
  } catch {
    // Non-fatal: keep local statuses if refresh fails
  }
}

/**
 * Fetches all SOS requests for the Responder Dashboard by merging remote Supabase rows
 * with cached/local SOS requests, then ranking by emergency priority.
 */
export async function fetchResponderSos(
  effectiveOnline: boolean,
): Promise<SosRequest[]> {
  const [localDeviceSos, cachedSos] = await Promise.all([
    getAllLocalSos(),
    getResponderSosCache(),
  ]);

  const merged = new Map<string, SosRequest>();
  for (const item of cachedSos) {
    merged.set(item.id, item);
  }
  for (const item of localDeviceSos) {
    merged.set(item.id, item);
  }

  if (effectiveOnline && supabase) {
    try {
      const { data, error } = await supabase
        .from('sos_requests')
        .select(
          'id, need_type, people_count, note, lat, lng, status, created_at_client, synced_at',
        )
        .order('created_at_client', { ascending: false })
        .limit(200);

      if (!error && data) {
        const remoteRows: SosRequest[] = data.map((row) => {
          const existingLocal = merged.get(row.id);
          return {
            id: row.id,
            need_type: row.need_type,
            people_count: row.people_count ?? 1,
            note: row.note ?? '',
            lat: row.lat ?? null,
            lng: row.lng ?? null,
            status: row.status,
            created_at_client: row.created_at_client,
            synced_at: row.synced_at ?? null,
            was_queued: existingLocal?.was_queued,
          };
        });

        await saveResponderSosCache(remoteRows);
        for (const item of remoteRows) {
          // Keep unsynced local queued item intact until it uploads
          const localItem = merged.get(item.id);
          if (localItem?.status === 'queued') continue;
          merged.set(item.id, item);
        }
      }
    } catch {
      // Fall back to local + cached items cleanly
    }
  }

  return rankSosRequests(Array.from(merged.values()));
}

/**
 * Updates an SOS request status (acknowledged / resolved) in Supabase and local caches.
 */
export async function updateResponderSosStatus(
  id: string,
  nextStatus: 'acknowledged' | 'resolved',
  effectiveOnline: boolean,
): Promise<{ syncedToServer: boolean; errorMessage?: string }> {
  await Promise.all([
    updateLocalSosStatus(id, nextStatus, null, null),
    updateResponderSosCacheItem(id, nextStatus),
  ]);

  if (!effectiveOnline || !supabase) {
    return { syncedToServer: false };
  }

  try {
    const { error } = await supabase
      .from('sos_requests')
      .update({ status: nextStatus })
      .eq('id', id);

    if (error) {
      return { syncedToServer: false, errorMessage: error.message };
    }
    return { syncedToServer: true };
  } catch (err) {
    return {
      syncedToServer: false,
      errorMessage: err instanceof Error ? err.message : 'Network error',
    };
  }
}
