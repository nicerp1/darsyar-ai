'use client';

import { motion } from 'framer-motion';
import {
  Clock,
  GraduationCap,
  Home,
  LucideIcon,
  Timer,
  Users,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { getStats, getRecentActivity, listRooms } from '@/lib/data';
import type { Room } from '@/lib/types';
import { cn, formatDateFa, formatTimeFa, toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  EmptyState,
  LoadingState,
  SectionTitle,
} from '@/components/ui';
import { Avatar } from '@/components/Avatar';
import Pomodoro from '@/components/Pomodoro';
import SoundMixer from '@/components/SoundMixer';
import StudyScene from '@/components/Scene';

const ENV_CHOICES: Array<[string, string]> = [
  ['modern', 'مدرن'],
  ['library', 'کتابخانه'],
  ['cafe', 'کافه'],
  ['forest', 'جنگل'],
  ['rainy', 'بارانی'],
];

export default function HomePage() {
  const { user, loading: authLoading, profile } = useAuth();
  const {
    environment,
    threeEnabled,
    quality,
    sessionsToday,
    setThreeEnabled,
  } = useAppStore();

  const [stats, setStats] = useState<{
    totalMinutes: number;
    todayMinutes: number;
    weekMinutes: number;
    monthMinutes: number;
    sessionsCount: number;
    sessionsToday: number;
    longestSeconds: number;
    streak: number;
    daily: Array<{ date: string; minutes: number }>;
  } | null>(null);
  const [activity, setActivity] = useState<Array<{
    id: string;
    kind: 'session' | 'task';
    title: string;
    at: string;
  }>>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [s, a, r] = await Promise.all([
        getStats(user.id),
        getRecentActivity(user.id),
        listRooms(),
      ]);
      setStats(s);
      setActivity(a);
      setRooms(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری صفحه اصلی ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const onlineCount = demoOnlineCount();

  const [hydrated, setHydrated] = useState(false);
  if (user && !hydrated && !authLoading) {
    setHydrated(true);
    load();
  }

  if (!user) {
    return (
      <Card className="text-center py-16 sm:py-24">
        <SectionTitle
          icon={GraduationCap}
          title="به روند خوش آمدید"
          subtitle="فضای تمرکز، مطالعه و افکرتان"
          action={undefined}
        />
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center mt-8">
          <Link href="/login" className="h-11 px-6 text-sm font-bold rounded-xl bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950 shadow-lg hover:brightness-105 transition">
            ورود به حساب
          </Link>
          <Link href="/register" className="h-11 px-6 text-sm font-bold rounded-xl bg-white/6 text-ivory-300 border border-white/10 hover:bg-white/10 hover:text-white transition">
            ثبت‌نام
          </Link>
        </div>
        <p className="mt-8 max-w-md px-4 text-sm text-ivory-500">
          برای بهره‌مندی از اتاق شخصی، پومودورو و آمار ثبت‌شده، لطفاً وارد شوید.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-4 rounded-3xl p-5 sm:p-7 lg:px-8 lg:py-9 glass-strong"
      >
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-ivory-50 sm:text-3xl">
              سلام، <span className="text-gold-400">{profile?.display_name ?? 'کاربر عزیز'}</span>
            </h1>
            <p className="mt-1 flex items-center gap-2 text-ivory-300">
              {formatDateFa(new Date())} &middot; {formatTimeFa(new Date())}
            </p>
          </div>
          <div className="flex gap-2">
            <Badge tone="gold">
              {'دقیقه امروز: '}
              <span className="font-black tabular-nums text-ivory-50">
                {toFaDigits(stats?.todayMinutes ?? 0)}
              </span>
            </Badge>
            <Badge tone="blue">
              {'جلسات امروز: '}
              <span className="font-black tabular-nums text-ivory-50">
                {toFaDigits(sessionsToday)}
              </span>
            </Badge>
          </div>
        </div>
        <div className="hidden sm:block">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-lg">
            <Home className="h-5 w-5" />
          </span>
        </div>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card hover>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-500/15 text-gold-400">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-ivory-500">زمان مطالعه امروز</p>
              <p className="text-2xl font-black tabular-nums text-ivory-50">
                {toFaDigits(stats?.todayMinutes ?? 0)} دقیقه
              </p>
            </div>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8">
            <div
              className="h-full rounded-full bg-gradient-to-l from-gold-400 to-gold-600"
              style={{
                width: Math.min(100, ((stats?.todayMinutes ?? 0) / (profile?.daily_goal_minutes ?? 120)) * 100) + '%',
              }}
            />
          </div>
          <p className="mt-1 text-[11px] text-ivory-500">
            هدف: <span className="font-medium text-gold-400">{toFaDigits(profile?.daily_goal_minutes ?? 120)} دقیقه</span>
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
              <Timer className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-ivory-500">تعداد جلسات پومودورو</p>
              <p className="text-2xl font-black tabular-nums text-ivory-50">
                {toFaDigits(stats?.sessionsCount ?? sessionsToday)}
              </p>
            </div>
          </div>
          <Badge tone="green" className="mt-4">
            گروه فعال
          </Badge>
        </Card>

        <Card hover>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-ivory-500">کاربران آنلاین</p>
              <p className="text-2xl font-black tabular-nums text-ivory-50">
                {toFaDigits(onlineCount)}
              </p>
            </div>
          </div>
          <Badge tone="blue">
            {'اتاق عمومی: '}
            <span className="font-black tabular-nums text-ivory-50">
              {toFaDigits(rooms.filter((r) => r.is_public).length)}
            </span>
          </Badge>
        </Card>

        <Card hover>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-ivory-500">طولانی‌ترین جلسه</p>
              <p className="text-2xl font-black tabular-nums text-ivory-50">
                {toFaDigits(Math.round((stats?.longestSeconds ?? 0) / 60))} دقیقه
              </p>
            </div>
          </div>
          <Badge tone="red">رکورد شخصی</Badge>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-1">
          <Pomodoro />
        </Card>
        <Card className="lg:col-span-1">
          <SoundMixer />
        </Card>
      </div>

      <Card className="lg:col-span-2">
        <SectionTitle
          icon={Home}
          title="اتاق شخصی سه‌بعدی"
          subtitle="یک فضای فکری برای تمرکز عمیق — پنج محیط مختلف"
          action={undefined}
        />
        <div className="grid gap-3 sm:grid-cols-5 mb-4">
          {ENV_CHOICES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setThreeEnabled(true)}
              className={cn(
                'cursor-pointer rounded-2xl border px-3 py-2.5 text-sm font-medium transition-all',
                environment === id
                  ? 'bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950 border-transparent shadow-lg'
                  : 'bg-white/6 text-ivory-300 border-white/8 hover:bg-white/10 hover:border-white/20',
              )}
              title={label}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="aspect-video rounded-3xl overflow-hidden border border-white/10">
          <StudyScene
            environment={environment as any}
            quality={quality}
            enabled={threeEnabled}
          />
        </div>
      </Card>

      <Card>
        <SectionTitle
          icon={Users}
          title="اتاق‌های محبوب و فعال"
          subtitle="اتاق‌های عمومی برای مطالعه با دیگران"
          action={undefined}
        />
        {loading ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white/5 skeleton">
                <div className="shrink-0 h-8 w-8 rounded-full bg-white/8" />
                <div className="flex-1 flex flex-col gap-1">
                  <div className="h-3 w-16 skeleton" />
                  <div className="h-2 w-24 skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : rooms.length === 0 ? (
          <EmptyState
            icon={Users}
            title="هنوز اتاق گروهی‌ای ساخته نشده"
            description="اولین اتاق مطالعه گروهی خود را بسازید و دیگران را دعوت کنید."
            action={
              <Link href="/rooms">
                <Button variant="outline">ساخت اتاق جدید</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {rooms.map((r) => (
              <div key={r.id} className="rounded-2xl border border-white/8 bg-white/3 p-3">
                <div className="flex items-center gap-3 mb-2">
                  <Avatar
                    name={r.owner_name ?? 'مالک'}
                    avatar={r.owner_avatar ?? 'gold'}
                    size="sm"
                    status={r.status}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ivory-50 truncate">{r.name}</p>
                    <p className="text-[11px] text-ivory-500">
                      {toFaDigits(r.member_count ?? 0)} نفر
                    </p>
                  </div>
                  <span className="shrink-0">
                    <Badge
                      tone={r.is_public ? 'green' : 'gray'}
                      className="min-w-[52px] text-center"
                    >
                      {r.is_public ? 'عمومی' : 'خصوصی'}
                    </Badge>
                  </span>
                </div>
                <Link
                  href={`/rooms/${r.id}`}
                  className="block cursor-pointer h-9 w-full rounded-xl border border-white/8 flex items-center justify-center gap-2 px-2 text-[11px] font-medium text-gold-300 hover:bg-white/8 hover:border-gold-500/40 transition"
                >
                  ورود
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="lg:col-span-2">
        <SectionTitle
          icon={Clock}
          title="فعالیت‌های اخیر"
          subtitle="آخرین رویدادهای مطالعه‌ی شما"
          action={undefined}
        />
        {loading ? (
          <LoadingState label="بارگذاری فعالیت‌ها…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : activity.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="هنوز فعالیتی ثبت نشده"
            description="با شروع اولین جلسه مطالعه، فعالیت‌های خود را در اینجا ببینید."
          />
        ) : (
          <ul className="space-y-3">
            {activity.map((item) => (
              <li key={item.id} className="flex items-start gap-3 p-2 rounded-xl bg-white/4 hover:bg-white/8 transition">
                <span className="shrink-0 h-8 w-8 flex items-center justify-center rounded-lg text-gold-400 bg-gold-500/10">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ivory-100 truncate">{item.title}</p>
                  <p className="text-[11px] text-ivory-500">
                    {new Date(item.at).toLocaleString('fa-IR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function demoOnlineCount(): number {
  try {
    const raw = localStorage.getItem('ravand_online_count');
    return raw ? Number(raw) : 3;
  } catch {
    return 3;
  }
}
