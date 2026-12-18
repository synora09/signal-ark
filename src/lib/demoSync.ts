import {
  getAllBulletinsLocally,
  getAllCheckinsLocally,
  getResponderSosCache,
  saveBulletinsCache,
  saveCheckinsCache,
  saveResponderSosCache,
} from './db';
import { buildDemoScenario } from './demoData';
import { supabase } from './supabase';

const DEMO_INIT_KEY = 'signal-ark:demo-initialized-v1';

function markDemoInitialized(): void {
  try {
    window.localStorage.setItem(DEMO_INIT_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
}

function isDemoInitialized(): boolean {
  try {
    return window.localStorage.getItem(DEMO_INIT_KEY) === 'true';
  } catch {
    return false;
  }
}

async function getRemoteCounts(): Promise<{
  sosCount: number;
  bulCount: number;
  chkCount: number;
} | null> {
  if (!supabase) return null;
  try {
    const [sosRes, bulRes, chkRes] = await Promise.all([
      supabase.from('sos_requests').select('id', { count: 'exact', head: true }),
      supabase.from('bulletins').select('id', { count: 'exact', head: true }),
      supabase.from('checkins').select('id', { count: 'exact', head: true }),
    ]);

    if (sosRes.error || bulRes.error || chkRes.error) return null;

    return {
      sosCount: sosRes.count ?? 0,
      bulCount: bulRes.count ?? 0,
      chkCount: chkRes.count ?? 0,
    };
  } catch {
    return null;
  }
}

/**
 * Seeds the realistic flood demo scenario into local IndexedDB caches
 * and into Supabase (when online & configured).
 * When `force` is false, seeds any empty dataset automatically on first visit.
 */
export async function ensureDemoScenarioLoaded(
  effectiveOnline: boolean,
  force = false,
): Promise<{ loaded: boolean; syncedToServer: boolean }> {
  const [localSos, localBulletins, localCheckins] = await Promise.all([
    getResponderSosCache(),
    getAllBulletinsLocally(),
    getAllCheckinsLocally(),
  ]);

  const localAllPopulated =
    localSos.length > 0 && localBulletins.length > 0 && localCheckins.length > 0;

  if (!force && isDemoInitialized() && localAllPopulated) {
    return { loaded: false, syncedToServer: false };
  }

  const demo = buildDemoScenario();
  const remoteCounts =
    !force && effectiveOnline ? await getRemoteCounts() : null;

  const needSos =
    force || (remoteCounts ? remoteCounts.sosCount === 0 : localSos.length === 0);
  const needBulletins =
    force ||
    (remoteCounts ? remoteCounts.bulCount === 0 : localBulletins.length === 0);
  const needCheckins =
    force ||
    (remoteCounts ? remoteCounts.chkCount === 0 : localCheckins.length === 0);

  if (!needSos && !needBulletins && !needCheckins) {
    markDemoInitialized();
    return { loaded: false, syncedToServer: false };
  }

  // Always populate local IndexedDB cache for needed datasets
  await Promise.all([
    needSos ? saveResponderSosCache(demo.sosRequests) : Promise.resolve(),
    needBulletins ? saveBulletinsCache(demo.bulletins) : Promise.resolve(),
    needCheckins ? saveCheckinsCache(demo.checkins) : Promise.resolve(),
  ]);

  let syncedToServer = false;
  if (effectiveOnline && supabase) {
    try {
      const tasks: PromiseLike<{ error: unknown }>[] = [];

      if (needSos) {
        const sosPayload = demo.sosRequests.map((item) => ({
          id: item.id,
          need_type: item.need_type,
          people_count: item.people_count,
          note: item.note,
          lat: item.lat,
          lng: item.lng,
          status: item.status === 'queued' ? 'sent' : item.status,
          created_at_client: item.created_at_client,
        }));
        tasks.push(
          supabase
            .from('sos_requests')
            .upsert(sosPayload, { onConflict: 'id', ignoreDuplicates: true }),
        );
      }

      if (needBulletins) {
        const bulletinPayload = demo.bulletins.map((b) => ({
          id: b.id,
          title: b.title,
          body: b.body,
          source: b.source,
          trust_level: b.trust_level,
          topic: b.topic,
          area: b.area,
          created_at: b.created_at,
        }));
        tasks.push(
          supabase
            .from('bulletins')
            .upsert(bulletinPayload, { onConflict: 'id', ignoreDuplicates: true }),
        );
      }

      if (needCheckins) {
        const checkinPayload = demo.checkins.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          note: c.note,
          created_at_client: c.created_at_client,
        }));
        tasks.push(
          supabase
            .from('checkins')
            .upsert(checkinPayload, { onConflict: 'id', ignoreDuplicates: true }),
        );
      }

      const results = await Promise.all(tasks);
      for (const res of results) {
        if (res.error) {
          console.error('Supabase demo scenario upsert failed:', res.error);
        }
      }
      syncedToServer = results.every((r) => !r.error);
    } catch (err) {
      console.error('Supabase demo scenario upsert threw:', err);
      syncedToServer = false;
    }
  }

  markDemoInitialized();
  return { loaded: true, syncedToServer };
}
