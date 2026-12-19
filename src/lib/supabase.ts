import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-')
);

// Use a safe placeholder URL only when unconfigured so the app boots gracefully
// and renders the friendly setup banner instead of crashing on load.
const effectiveUrl = isSupabaseConfigured ? supabaseUrl! : 'https://placeholder.invalid';
const effectiveKey = isSupabaseConfigured ? supabaseAnonKey! : 'placeholder-anon-key';

export const supabase: SupabaseClient = createClient(effectiveUrl, effectiveKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'our2026_supabase_auth',
  },
});

export const SUPABASE_URL = effectiveUrl;
export const SUPABASE_ANON_KEY = effectiveKey;
