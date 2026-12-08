import { createBrowserClient } from '@supabase/ssr';
import { supabaseAnonKey, supabaseUrl } from './config';

/** کلاینت Supabase برای سمت مرورگر */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
