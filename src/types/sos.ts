export type NeedType = 'medical' | 'food_water' | 'shelter' | 'rescue';

export type SosStatus = 'queued' | 'sent' | 'acknowledged' | 'resolved';

export interface SosRequest {
  id: string;
  need_type: NeedType;
  people_count: number;
  note: string;
  lat: number | null;
  lng: number | null;
  status: SosStatus;
  created_at_client: string;
  synced_at: string | null;
  /** Local-only flag indicating this request was queued during an outage before syncing. */
  was_queued?: boolean;
  /** Local-only hint if a sync attempt failed; never uploaded to Supabase. */
  last_error?: string | null;
}

export const NEED_TYPE_LABELS: Record<NeedType, string> = {
  medical: 'Medical',
  food_water: 'Food & Water',
  shelter: 'Shelter',
  rescue: 'Rescue',
};
