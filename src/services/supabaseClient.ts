import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export const getSupabaseClient = (): SupabaseClient | null => {
  const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const rawKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

  if (!rawUrl || !rawKey) {
    return null;
  }

  const normalizedUrl = rawUrl.replace(/\/+$/, '');
  const compositeKey = `${normalizedUrl}::${rawKey}`;

  if (cachedClient && cachedKey === compositeKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(normalizedUrl, rawKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedKey = compositeKey;
    return cachedClient;
  } catch (error: unknown) {
    console.error('Gagal menginisialisasi Supabase client:', error);
    return null;
  }
};
