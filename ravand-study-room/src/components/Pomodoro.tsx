'use client';

import { motion } from 'framer-motion';
import { Bell, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { cn, formatClock, toFaDigits } from '@/lib/utils';
import { Button, Card, Field, Input, ProgressRing, SectionTitle } from './ui';

const PRESETS = [
  { label: '۲۵ / ۵', focus: 25, brk: 5 },
  { label: '۵۰ / ۱۰', focus: 50, brk: 10 },
  { label: '۹۰ / ۱۵', focus: 90, brk: 15 },
];

export default function Pomodoro() {
  const {
    mode,
    status,
    focusMinutes,
    breakMinutes,
    remainingSeconds,
    sessionsToday,
    setPreset,
    setCustom,
    start,
    pause,
    resume,
    reset,
    tick,
    pushToast,
  } = useAppStore();

  const [customFocus, setCustomFocus] = useState(30);
  const [customBreak, setCustomBreak] = useState(5);
  const [showCustom, setShowCustom] = useState(false);

  // تیک هر ثانیه
  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [status, tick]);

  const total = (mode === 'focus' ? focusMinutes : breakMinutes) * 60;
  const percent = total > 0 ? ((total - remainingSeconds) / total) * 100 : 0;
  const isRunning = status === 'running';

  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      pushToast({ title: 'مرورگر شما اعلان پشتیبانی نمی‌کند.', kind: 'error' });
      return;
    }
    const perm = await Notification.requestPermission();
    pushToast({
      title: perm === 'granted' ? 'اعلان‌ها فعال شد.' : 'اعلان‌ها فعال نشد.',
      kind: perm === 'granted' ? 'success' : 'info',
    });
  };

  return (
    <Card>
      <SectionTitle
        icon={Timer}
        title="پومودورو"
        subtitle={
          mode === 'focus' ? 'زمان تمرکز' : 'زمان استراحت'
        }
        action={
          <Button variant="ghost" size="sm" onClick={enableNotifications} aria-label="فعال‌سازی اعلان">
            <Bell className="h-4 w-4" />
          </Button>
        }
      />

      {/* پیش‌تنظیم‌ها */}
      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map((p) => {
          const active =
            focusMinutes === p.focus && breakMinutes === p.brk && !showCustom;
          return (
            <button
              key={p.label}
              onClick={() => {
                setShowCustom(false);
                setPreset(p.focus, p.brk);
              }}
              className={cn(
                'cursor-pointer rounded-xl px-3.5 py-2 text-sm font-semibold transition-all',
                active
                  ? 'bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950'
                  : 'bg-white/6 text-ivory-300 hover:bg-white/10 hover:text-white',
              )}
            >
              {toFaDigits(p.label)}
            </button>
          );
        })}
        <button
          onClick={() => setShowCustom((v) => !v)}
          className={cn(
            'cursor-pointer rounded-xl px-3.5 py-2 text-sm font-semibold transition-all',
            showCustom
              ? 'bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950'
              : 'bg-white/6 text-ivory-300 hover:bg-white/10 hover:text-white',
          )}
        >
          سفارشی
        </button>
      </div>

      {showCustom && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="mb-5 overflow-hidden"
        >
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white/4 p-3">
            <Field label="دقیقه‌ی مطالعه">
              <Input
                type="number"
                min={1}
                max={180}
                value={customFocus}
                onChange={(e) => setCustomFocus(Number(e.target.value))}
              />
            </Field>
            <Field label="دقیقه‌ی استراحت">
              <Input
                type="number"
                min={1}
                max={60}
                value={customBreak}
                onChange={(e) => setCustomBreak(Number(e.target.value))}
              />
            </Field>
            <Button
              size="sm"
              className="col-span-2"
              onClick={() => setCustom(customFocus, customBreak)}
            >
              اعمال تنظیم سفارشی
            </Button>
          </div>
        </motion.div>
      )}

      {/* حلقه‌ی پیشرفت */}
      <div className="flex flex-col items-center">
        <ProgressRing percent={percent} size={190} stroke={12}>
          <span
            className={cn(
              'text-4xl font-black tabular-nums tracking-tight',
              mode === 'focus' ? 'text-ivory-50' : 'text-emerald-300',
            )}
          >
            {formatClock(remainingSeconds)}
          </span>
          <span className="mt-1 text-xs font-medium text-ivory-500">
            {isRunning
              ? mode === 'focus'
                ? 'در حال مطالعه…'
                : 'در حال استراحت…'
              : status === 'paused'
                ? 'متوقف شده'
                : 'آماده‌ی شروع'}
          </span>
        </ProgressRing>

        {/* کنترل‌ها */}
        <div className="mt-5 flex items-center gap-2.5">
          {isRunning ? (
            <Button size="lg" variant="soft" onClick={pause}>
              <Pause className="h-5 w-5" />
              توقف
            </Button>
          ) : status === 'paused' ? (
            <Button size="lg" onClick={resume}>
              <Play className="h-5 w-5" />
              ادامه
            </Button>
          ) : (
            <Button size="lg" onClick={start}>
              <Play className="h-5 w-5" />
              شروع
            </Button>
          )}
          <Button size="lg" variant="outline" onClick={reset} aria-label="جلسه‌ی جدید">
            <RotateCcw className="h-5 w-5" />
            جلسه‌ی جدید
          </Button>
        </div>

        <p className="mt-4 text-sm text-ivory-500">
          جلسات کامل‌شده‌ی امروز:{' '}
          <span className="font-bold text-gold-300">{toFaDigits(sessionsToday)}</span>
        </p>
      </div>
    </Card>
  );
}
