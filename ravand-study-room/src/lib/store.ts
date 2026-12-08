'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addSession } from './data';
import { ambientEngine } from './audio/engine';
import type { EnvironmentId, SoundId } from './types';

export type TimerMode = 'focus' | 'break';
export type TimerStatus = 'idle' | 'running' | 'paused';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  kind: 'success' | 'error' | 'info';
}

interface SettingsState {
  environment: EnvironmentId;
  threeEnabled: boolean;
  quality: 'high' | 'low';
  masterVolume: number;
  soundMix: Partial<Record<SoundId, number>>;
  dailyGoalMinutes: number;
  setEnvironment: (e: EnvironmentId) => void;
  setThreeEnabled: (v: boolean) => void;
  setQuality: (q: 'high' | 'low') => void;
  setMasterVolume: (v: number) => void;
  setSoundMix: (mix: Partial<Record<SoundId, number>>) => void;
  setDailyGoalMinutes: (m: number) => void;
}

interface TimerState {
  mode: TimerMode;
  status: TimerStatus;
  focusMinutes: number;
  breakMinutes: number;
  remainingSeconds: number;
  endsAt: number | null;
  sessionsToday: number;
  sessionStartedAt: string | null;
  setPreset: (focus: number, brk: number) => void;
  setCustom: (focus: number, brk: number) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  tick: () => void;
  bumpSessionsToday: () => void;
}

interface ToastState {
  toasts: Toast[];
  pushToast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: string) => void;
}

type AppState = SettingsState & TimerState & ToastState;

let toastSeq = 0;

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      /* ---------------- تنظیمات ---------------- */
      environment: 'modern',
      threeEnabled: true,
      quality: 'high',
      masterVolume: 0.8,
      soundMix: {},
      dailyGoalMinutes: 120,
      setEnvironment: (environment) => set({ environment }),
      setThreeEnabled: (threeEnabled) => set({ threeEnabled }),
      setQuality: (quality) => set({ quality }),
      setMasterVolume: (masterVolume) => {
        set({ masterVolume });
        ambientEngine.setMaster(masterVolume);
      },
      setSoundMix: (soundMix) => set({ soundMix }),
      setDailyGoalMinutes: (dailyGoalMinutes) => set({ dailyGoalMinutes }),

      /* ---------------- تایمر پومودورو ---------------- */
      mode: 'focus',
      status: 'idle',
      focusMinutes: 25,
      breakMinutes: 5,
      remainingSeconds: 25 * 60,
      endsAt: null,
      sessionsToday: 0,
      sessionStartedAt: null,
      setPreset: (focusMinutes, breakMinutes) =>
        set({
          focusMinutes,
          breakMinutes,
          mode: 'focus',
          status: 'idle',
          remainingSeconds: focusMinutes * 60,
          endsAt: null,
          sessionStartedAt: null,
        }),
      setCustom: (focusMinutes, breakMinutes) =>
        set({
          focusMinutes: Math.min(180, Math.max(1, focusMinutes)),
          breakMinutes: Math.min(60, Math.max(1, breakMinutes)),
          mode: 'focus',
          status: 'idle',
          remainingSeconds: Math.min(180, Math.max(1, focusMinutes)) * 60,
          endsAt: null,
          sessionStartedAt: null,
        }),
      start: () => {
        const s = get();
        const now = Date.now();
        set({
          status: 'running',
          endsAt: now + s.remainingSeconds * 1000,
          sessionStartedAt: s.sessionStartedAt ?? new Date(now).toISOString(),
        });
      },
      pause: () => {
        const s = get();
        if (s.endsAt) {
          set({
            status: 'paused',
            remainingSeconds: Math.max(0, Math.round((s.endsAt - Date.now()) / 1000)),
            endsAt: null,
          });
        }
      },
      resume: () => get().start(),
      reset: () => {
        const s = get();
        set({
          status: 'idle',
          mode: 'focus',
          remainingSeconds: s.focusMinutes * 60,
          endsAt: null,
          sessionStartedAt: null,
        });
      },
      tick: () => {
        const s = get();
        if (s.status !== 'running' || !s.endsAt) return;
        const left = Math.round((s.endsAt - Date.now()) / 1000);
        if (left > 0) {
          set({ remainingSeconds: left });
          return;
        }
        // پایان زمان: ذخیره‌ی جلسه (در حالت مطالعه) و تغییر حالت
        const finishedMode = s.mode;
        const startedAt = s.sessionStartedAt ?? new Date(Date.now() - s.focusMinutes * 60000).toISOString();
        const endedAt = new Date().toISOString();
        const duration = s.focusMinutes * 60;

        if (finishedMode === 'focus') {
          set((state) => ({
            sessionsToday: state.sessionsToday + 1,
          }));
          // ذخیره‌ی ناهمگام؛ خطا نباید تایمر را خراب کند
          const userId =
            typeof window !== 'undefined'
              ? (JSON.parse(localStorage.getItem('ravand_demo_user') ?? 'null')?.id as string | undefined)
              : undefined;
          if (userId) {
            addSession({
              user_id: userId,
              room_id: null,
              started_at: startedAt,
              ended_at: endedAt,
              duration_seconds: duration,
              mode: 'focus',
              environment: s.environment,
            }).catch(() => undefined);
          }
          ambientEngine.beep();
          notify('زمان مطالعه تمام شد', 'وقت استراحت است. نفس عمیق بکشید.');
          get().pushToast({
            title: 'جلسه‌ی مطالعه کامل شد',
            description: 'جلسه ذخیره شد. حالا زمان استراحت است.',
            kind: 'success',
          });
          set({
            mode: 'break',
            status: 'paused',
            remainingSeconds: s.breakMinutes * 60,
            endsAt: null,
            sessionStartedAt: null,
          });
        } else {
          ambientEngine.beep();
          notify('استراحت تمام شد', 'آماده‌ی جلسه‌ی بعدی هستید؟');
          get().pushToast({
            title: 'استراحت تمام شد',
            description: 'می‌توانید جلسه‌ی جدیدی را شروع کنید.',
            kind: 'info',
          });
          set({
            mode: 'focus',
            status: 'paused',
            remainingSeconds: s.focusMinutes * 60,
            endsAt: null,
            sessionStartedAt: null,
          });
        }
      },
      bumpSessionsToday: () =>
        set((state) => ({ sessionsToday: state.sessionsToday + 1 })),

      /* ---------------- اعلان‌ها ---------------- */
      toasts: [],
      pushToast: (t) => {
        const id = `toast-${++toastSeq}`;
        set((state) => ({ toasts: [...state.toasts.slice(-3), { ...t, id }] }));
        setTimeout(() => get().dismissToast(id), 5000);
      },
      dismissToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'ravand-settings',
      // فقط تنظیمات ذخیره می‌شوند؛ وضعیت تایمر بین رفرش‌ها زنده نمی‌ماند
      partialize: (state) => ({
        environment: state.environment,
        threeEnabled: state.threeEnabled,
        quality: state.quality,
        masterVolume: state.masterVolume,
        soundMix: state.soundMix,
        dailyGoalMinutes: state.dailyGoalMinutes,
        focusMinutes: state.focusMinutes,
        breakMinutes: state.breakMinutes,
      }),
    },
  ),
);

function notify(title: string, body: string) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    /* نادیده بگیر */
  }
}
