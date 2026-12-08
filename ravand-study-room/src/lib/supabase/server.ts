import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { supabaseAnonKey, supabaseUrl } from './config';

/** کلاینت Supabase برای سمت سرور (با کوکی نشست کاربر) */
export async function createServerSupabase() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // در Route Handler نیازی به ست کردن کوکی نیست
      },
    },
  });
}

/**
 * کلاینت ادمین با Service Role Key — فقط در API Routes سمت سرور.
 * برای خواندن هش رمز اتاق‌های خصوصی و عملیات مدیریتی.
 */
export function createAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return null;
  return createSupabaseClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
