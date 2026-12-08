import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** تبدیل ارقام لاتین به فارسی */
export function toFaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/** تولید شناسه یکتا */
export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** سلام بر اساس ساعت روز */
export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'صبح بخیر';
  if (h >= 12 && h < 15) return 'ظهر بخیر';
  if (h >= 15 && h < 19) return 'عصر بخیر';
  return 'شب بخیر';
}

/** تاریخ کامل فارسی (مثلاً: دوشنبه ۱۸ آذر ۱۴۰۴) */
export function formatDateFa(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** ساعت فارسی (مثلاً: ۱۴:۳۲) */
export function formatTimeFa(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** کلید روز به فرمت YYYY-MM-DD بر اساس ساعت محلی */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** نمایش مدت به دقیقه/ساعت فارسی */
export function formatMinutes(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${toFaDigits(m)} دقیقه`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (rest === 0) return `${toFaDigits(h)} ساعت`;
  return `${toFaDigits(h)} ساعت و ${toFaDigits(rest)} دقیقه`;
}

/** نمایش ثانیه به صورت MM:SS با ارقام فارسی */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return toFaDigits(`${mm}:${ss}`);
}

/** درصد پیشرفت بین ۰ تا ۱۰۰ */
export function progressPercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

/** نام محیط‌ها */
export const ENVIRONMENT_NAMES: Record<string, string> = {
  modern: 'اتاق مدرن',
  library: 'کتابخانه کلاسیک',
  cafe: 'کافه آرام',
  forest: 'منظره جنگل',
  rainy: 'پنجره بارانی',
};

/** نام صداها */
export const SOUND_NAMES: Record<string, string> = {
  rain: 'باران',
  forest: 'جنگل',
  birds: 'پرندگان',
  cafe: 'کافه',
  wind: 'باد',
  fireplace: 'شومینه',
  music: 'موسیقی تمرکز',
};
