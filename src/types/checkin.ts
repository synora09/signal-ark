export type CheckinStatus = 'safe' | 'need_help';

export type CheckinSyncState = 'queued' | 'sent';

export interface Checkin {
  id: string;
  name: string;
  status: CheckinStatus;
  note: string;
  created_at_client: string;
  synced_at: string | null;
  /** Local-only sync tracking; stripped before Supabase upsert. */
  sync_state?: CheckinSyncState;
  last_error?: string | null;
}
