'use client';

import {
  Bird,
  CloudRain,
  Coffee,
  Flame,
  Music,
  Save,
  Trash2,
  TreePine,
  Volume2,
  VolumeX,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { ambientEngine } from '@/lib/audio/engine';
import { deletePreset, listPresets, savePreset } from '@/lib/data';
import { useAppStore } from '@/lib/store';
import type { SoundId, SoundPreset } from '@/lib/types';
import { cn, SOUND_NAMES, toFaDigits } from '@/lib/utils';
import { Button, Card, EmptyState, Input, SectionTitle } from './ui';

const SOUNDS: Array<{ id: SoundId; icon: LucideIcon; hint: string }> = [
  { id: 'rain', icon: CloudRain, hint: 'صدای ملایم باران روی پنجره' },
  { id: 'forest', icon: TreePine, hint: 'جنگل با صدای پرندگان' },
  { id: 'birds', icon: Bird, hint: 'آواز پرندگان صبحگاهی' },
  { id: 'cafe', icon: Coffee, hint: 'همهمه‌ی آرام کافه' },
  { id: 'wind', icon: Waves, hint: 'نسیم ملایم' },
  { id: 'fireplace', icon: Flame, hint: 'ترق‌تروق شومینه' },
  { id: 'music', icon: Music, hint: 'پد موسیقی بدون کلام' },
];

export default function SoundMixer() {
  const { user } = useAuth();
  const { soundMix, setSoundMix, masterVolume, setMasterVolume, pushToast } =
    useAppStore();
  const [presets, setPresets] = useState<SoundPreset[]>([]);
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);

  // اعمال میکس ذخیره‌شده هنگام بارگذاری
  useEffect(() => {
    Object.entries(soundMix).forEach(([id, level]) => {
      if (level && level > 0) ambientEngine.setLevel(id as SoundId, level);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    listPresets(user.id)
      .then(setPresets)
      .catch(() => undefined);
  }, [user]);

  const anyPlaying = Object.values(soundMix).some((v) => (v ?? 0) > 0);

  const setLevel = (id: SoundId, value: number) => {
    const next = { ...soundMix, [id]: value / 100 };
    setSoundMix(next);
    ambientEngine.setLevel(id, value / 100);
  };

  const toggle = (id: SoundId) => {
    const current = soundMix[id] ?? 0;
    setLevel(id, current > 0 ? 0 : 60);
  };

  const stopAll = () => {
    const next: Partial<Record<SoundId, number>> = {};
    SOUNDS.forEach(({ id }) => {
      next[id] = 0;
      ambientEngine.setLevel(id, 0);
    });
    setSoundMix(next);
  };

  const handleSavePreset = async () => {
    if (!user) return;
    if (!presetName.trim()) {
      pushToast({ title: 'نام ترکیب را وارد کنید.', kind: 'error' });
      return;
    }
    setSaving(true);
    try {
      const preset = await savePreset(user.id, presetName, soundMix);
      setPresets((p) => [preset, ...p]);
      setPresetName('');
      pushToast({ title: 'ترکیب صدا ذخیره شد.', kind: 'success' });
    } catch {
      pushToast({ title: 'ذخیره‌ی ترکیب ناموفق بود.', kind: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const applyPreset = (preset: SoundPreset) => {
    stopAll();
    const next = { ...preset.mix };
    setSoundMix(next);
    Object.entries(next).forEach(([id, level]) => {
      if (level && level > 0) ambientEngine.setLevel(id as SoundId, level);
    });
    pushToast({ title: `ترکیب «${preset.name}» فعال شد.`, kind: 'success' });
  };

  const handleDeletePreset = async (preset: SoundPreset) => {
    if (!user) return;
    await deletePreset(user.id, preset.id).catch(() => undefined);
    setPresets((p) => p.filter((x) => x.id !== preset.id));
  };

  return (
    <Card>
      <SectionTitle
        icon={Volume2}
        title="پنل صدای محیطی"
        subtitle="ترکیب چند صدا به‌صورت هم‌زمان"
        action={
          anyPlaying ? (
            <Button variant="ghost" size="sm" onClick={stopAll}>
              <VolumeX className="h-4 w-4" />
              قطع همه
            </Button>
          ) : undefined
        }
      />

      {/* صدای اصلی */}
      <div className="mb-5 flex items-center gap-3 rounded-2xl bg-white/4 px-4 py-3">
        <Volume2 className="h-5 w-5 shrink-0 text-gold-400" />
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(masterVolume * 100)}
          onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
          className="ravand-range w-full"
          style={{ '--fill': `${Math.round(masterVolume * 100)}%` } as React.CSSProperties}
          aria-label="صدای اصلی"
        />
        <span className="w-10 shrink-0 text-left text-sm font-bold text-ivory-100">
          {toFaDigits(Math.round(masterVolume * 100))}
        </span>
      </div>

      {/* فهرست صداها */}
      <div className="space-y-2.5">
        {SOUNDS.map(({ id, icon: Icon, hint }) => {
          const level = Math.round((soundMix[id] ?? 0) * 100);
          const active = level > 0;
          return (
            <div
              key={id}
              className={cn(
                'flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-all',
                active
                  ? 'border-gold-500/40 bg-gold-500/8'
                  : 'border-white/8 bg-white/3 hover:border-white/15',
              )}
            >
              <button
                onClick={() => toggle(id)}
                aria-label={SOUND_NAMES[id]}
                className={cn(
                  'flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-all',
                  active
                    ? 'bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950'
                    : 'bg-white/6 text-ivory-300 hover:text-white',
                )}
              >
                <Icon className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-ivory-100">{SOUND_NAMES[id]}</p>
                  <span className="text-xs font-semibold text-ivory-500">
                    {toFaDigits(level)}
                  </span>
                </div>
                <p className="truncate text-[11px] text-ivory-500">{hint}</p>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={level}
                  onChange={(e) => setLevel(id, Number(e.target.value))}
                  className="ravand-range mt-1.5 w-full"
                  style={{ '--fill': `${level}%` } as React.CSSProperties}
                  aria-label={`شدت صدای ${SOUND_NAMES[id]}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* ذخیره‌ی ترکیب */}
      <div className="mt-5 border-t border-white/8 pt-4">
        <div className="flex gap-2">
          <Input
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="نام ترکیب موردعلاقه…"
            maxLength={60}
          />
          <Button onClick={handleSavePreset} loading={saving} className="shrink-0">
            <Save className="h-4 w-4" />
            ذخیره
          </Button>
        </div>

        {presets.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {presets.map((p) => (
              <span
                key={p.id}
                className="group inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 py-1 pl-1.5 pr-3 text-xs"
              >
                <button
                  onClick={() => applyPreset(p)}
                  className="cursor-pointer font-medium text-ivory-200 transition hover:text-gold-300"
                >
                  {p.name}
                </button>
                <button
                  onClick={() => handleDeletePreset(p)}
                  aria-label={`حذف ترکیب ${p.name}`}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-ivory-500 transition hover:bg-red-500/20 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs leading-5 text-ivory-500">
            ترکیب‌های ذخیره‌شده‌ی شما اینجا نمایش داده می‌شوند.
          </p>
        )}
      </div>

      <p className="mt-4 text-[11px] leading-5 text-ivory-500">
        صداها به‌صورت زنده با Web Audio ساخته می‌شوند؛ نیازی به دانلود فایل صوتی نیست.
      </p>
    </Card>
  );
}
