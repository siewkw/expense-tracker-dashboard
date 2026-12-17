import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { getSupabaseEnvironment } from './environment';

const environment = getSupabaseEnvironment();

if (!environment.ok) {
  throw new Error(environment.error);
}

export const supabase = createClient<Database>(environment.url, environment.anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
