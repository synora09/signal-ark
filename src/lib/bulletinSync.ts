import {
  getAllBulletinsLocally,
  saveBulletinLocally,
  saveBulletinsCache,
} from './db';
import { sortBulletins } from './bulletinConflicts';
import { supabase } from './supabase';
import type { Bulletin } from '../types/bulletin';

/**
 * Fetches bulletins from Supabase when online and caches them locally.
 * Falls back to local IndexedDB cache when offline or when Supabase fails.
 */
export async function fetchAllBulletins(
  effectiveOnline: boolean,
): Promise<Bulletin[]> {
  const local = await getAllBulletinsLocally();

  if (!effectiveOnline || !supabase) {
    return sortBulletins(local);
  }

  try {
    const { data, error } = await supabase
      .from('bulletins')
      .select('id, title, body, source, trust_level, topic, area, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error || !data) {
      return sortBulletins(local);
    }

    if (data.length > 0) {
      const remote: Bulletin[] = data.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        source: row.source,
        trust_level: row.trust_level,
        topic: row.topic ?? 'general',
        area: row.area ?? 'District',
        created_at: row.created_at,
      }));
      await saveBulletinsCache(remote);
      // Merge with any local-only injected bulletins so nothing vanishes offline
      const mergedMap = new Map<string, Bulletin>(
        local.map((b) => [b.id, b]),
      );
      for (const b of remote) {
        mergedMap.set(b.id, b);
      }
      return sortBulletins(Array.from(mergedMap.values()));
    }

    return sortBulletins(local);
  } catch {
    return sortBulletins(local);
  }
}

/**
 * Saves a newly injected bulletin locally and inserts it into Supabase when online.
 */
export async function publishBulletin(
  bulletin: Bulletin,
  effectiveOnline: boolean,
): Promise<{ syncedToServer: boolean; errorMessage: string | null }> {
  await saveBulletinLocally(bulletin);

  if (!effectiveOnline || !supabase) {
    return { syncedToServer: false, errorMessage: null };
  }

  try {
    const { error } = await supabase.from('bulletins').upsert(
      {
        id: bulletin.id,
        title: bulletin.title,
        body: bulletin.body,
        source: bulletin.source,
        trust_level: bulletin.trust_level,
        topic: bulletin.topic,
        area: bulletin.area,
        created_at: bulletin.created_at,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );
    if (error) {
      console.error('Supabase bulletins upsert failed:', error);
      return { syncedToServer: false, errorMessage: error.message };
    }
    return { syncedToServer: true, errorMessage: null };
  } catch (err) {
    console.error('Supabase bulletins upsert threw:', err);
    return {
      syncedToServer: false,
      errorMessage: err instanceof Error ? err.message : 'Network error',
    };
  }
}
