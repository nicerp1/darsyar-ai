/**
 * پیکربندی Supabase.
 * اگر متغیرهای محیطی تنظیم نشده باشند، اپ در «حالت نمایشی» (localStorage)
 * اجرا می‌شود تا بدون نیاز به سرور قابل استفاده و تست باشد.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
