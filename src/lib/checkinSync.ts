import {
  getAllCheckinsLocally,
  getQueuedCheckins,
  saveCheckinsCache,
  updateLocalCheckinSyncState,
} from './db';
import { supabase } from './supabase';
import type { Checkin } from '../types/checkin';

export interface CheckinSyncResult {
  syncedCount: number;
  failedCount: number;
  remainingQueued: number;
  errorMessage: string | null;
}

let checkinSyncInFlight: Promise<CheckinSyncResult> | null = null;

/**
 * Uploads queued community check-ins to Supabase (`checkins` table) using upsert on `id`.
 * Never runs while offline or while Simulate Outage is active.
 */
export function syncQueuedCheckins(
  effectiveOnline: boolean,
): Promise<CheckinSyncResult> {
  if (checkinSyncInFlight) return checkinSyncInFlight;

  checkinSyncInFlight = runCheckinSyncInternal(effectiveOnline).finally(() => {
    checkinSyncInFlight = null;
  });
  return checkinSyncInFlight;
}

async function runCheckinSyncInternal(
  effectiveOnline: boolean,
): Promise<CheckinSyncResult> {
  const queued = await getQueuedCheckins();

  if (!effectiveOnline) {
    return {
      syncedCount: 0,
      failedCount: 0,
      remainingQueued: queued.length,
      errorMessage: null,
    };
  }

  if (!supabase || queued.length === 0) {
    const missingMsg =
      !supabase && queued.length > 0
        ? 'Supabase is not configured (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY).'
        : null;
    if (missingMsg) {
      console.error('Supabase checkins upsert skipped:', missingMsg);
    }
    return {
      syncedCount: 0,
      failedCount: supabase ? 0 : queued.length,
      remainingQueued: queued.length,
      errorMessage: missingMsg,
    };
  }

  const nowIso = new Date().toISOString();
  const payload = queued.map((item) => ({
    id: item.id,
    name: item.name,
    status: item.status,
    note: item.note,
    created_at_client: item.created_at_client,
  }));

  try {
    const { error } = await supabase
      .from('checkins')
      .upsert(payload, { onConflict: 'id', ignoreDuplicates: true });

    if (error) {
      console.error('Supabase checkins upsert failed:', error);
      await Promise.all(
        queued.map((item) =>
          updateLocalCheckinSyncState(
            item.id,
            'queued',
            item.synced_at,
            error.message,
          ),
        ),
      );
      return {
        syncedCount: 0,
        failedCount: queued.length,
        remainingQueued: queued.length,
        errorMessage: error.message,
      };
    }

    await Promise.all(
      queued.map((item) =>
        updateLocalCheckinSyncState(item.id, 'sent', nowIso, null),
      ),
    );
    return {
      syncedCount: queued.length,
      failedCount: 0,
      remainingQueued: 0,
      errorMessage: null,
    };
  } catch (err) {
    console.error('Supabase checkins upsert threw:', err);
    const message = err instanceof Error ? err.message : 'Network error';
    await Promise.all(
      queued.map((item) =>
        updateLocalCheckinSyncState(item.id, 'queued', item.synced_at, message),
      ),
    );
    return {
      syncedCount: 0,
      failedCount: queued.length,
      remainingQueued: queued.length,
      errorMessage: message,
    };
  }
}

/**
 * Fetches community check-ins from Supabase when online and merges with local queued items.
 * Falls back cleanly to IndexedDB cache when offline or unconfigured.
 */
export async function fetchAllCheckins(
  effectiveOnline: boolean,
): Promise<Checkin[]> {
  const local = await getAllCheckinsLocally();

  if (!effectiveOnline || !supabase) {
    return local;
  }

  try {
    const { data, error } = await supabase
      .from('checkins')
      .select('id, name, status, note, created_at_client, synced_at')
      .order('created_at_client', { ascending: false })
      .limit(200);

    if (error || !data) {
      return local;
    }

    const remoteItems: Checkin[] = data.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      note: row.note ?? '',
      created_at_client: row.created_at_client,
      synced_at: row.synced_at ?? null,
      sync_state: 'sent',
      last_error: null,
    }));

    await saveCheckinsCache(remoteItems);
    return getAllCheckinsLocally();
  } catch {
    return local;
  }
}
