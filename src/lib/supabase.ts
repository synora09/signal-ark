import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env?.VITE_SUPABASE_URL?.trim() ?? '';
const rawKey = import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

// Treat missing or template-bracketed values as unconfigured so the app never crashes
const hasValidUrl = rawUrl.startsWith('https://') || rawUrl.startsWith('http://');
const hasValidKey = rawKey.length > 0 && !rawKey.startsWith('<');

export const isSupabaseConfigured = hasValidUrl && hasValidKey;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;
