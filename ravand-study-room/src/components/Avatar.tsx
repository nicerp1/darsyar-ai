'use client';

import { cn } from '@/lib/utils';

export interface AvatarPreset {
  id: string;
  name: string;
  gradient: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'gold', name: 'طلایی', gradient: 'from-amber-300 to-orange-600' },
  { id: 'sunset', name: 'غروب', gradient: 'from-rose-400 to-red-600' },
  { id: 'ocean', name: 'اقیانوس', gradient: 'from-sky-400 to-blue-700' },
  { id: 'forest', name: 'جنگل', gradient: 'from-emerald-400 to-green-700' },
  { id: 'violet', name: 'بنفش', gradient: 'from-violet-400 to-purple-700' },
  { id: 'rose', name: 'رز', gradient: 'from-pink-400 to-fuchsia-700' },
  { id: 'teal', name: 'فیروزه‌ای', gradient: 'from-teal-300 to-cyan-700' },
  { id: 'night', name: 'شب', gradient: 'from-slate-500 to-slate-900' },
];

export function avatarGradient(id?: string): string {
  return (
    AVATAR_PRESETS.find((p) => p.id === id)?.gradient ??
    AVATAR_PRESETS[0].gradient
  );
}

export function Avatar({
  name,
  avatar,
  size = 'md',
  status,
  className,
}: {
  name: string;
  avatar?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  status?: 'studying' | 'break';
  className?: string;
}) {
  const sizes = {
    xs: 'h-7 w-7 text-[11px]',
    sm: 'h-9 w-9 text-sm',
    md: 'h-11 w-11 text-base',
    lg: 'h-16 w-16 text-2xl',
  };
  const initial = (name?.trim()?.[0] ?? 'ر').toUpperCase();
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className={cn(
          'flex items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-lg ring-2 ring-white/15',
          avatarGradient(avatar),
          sizes[size],
        )}
        aria-label={name}
      >
        {initial}
      </span>
      {status && (
        <span
          className={cn(
            'absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border-2 border-ink-900',
            status === 'studying' ? 'bg-emerald-400' : 'bg-amber-400',
          )}
          title={status === 'studying' ? 'در حال مطالعه' : 'در استراحت'}
        />
      )}
    </span>
  );
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      {AVATAR_PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChange(p.id)}
          aria-label={`آواتار ${p.name}`}
          className={cn(
            'flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br text-lg font-bold text-white transition-all',
            p.gradient,
            value === p.id
              ? 'scale-110 ring-4 ring-gold-500/70'
              : 'opacity-60 ring-2 ring-white/10 hover:scale-105 hover:opacity-100',
          )}
        >
          {p.name[0]}
        </button>
      ))}
    </div>
  );
}
