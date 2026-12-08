'use client';

import { motion } from 'framer-motion';
import {
  Activity,
  Clock,
  Flame,
  GraduationCap,
  PieChart,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { getStats, listSessions } from '@/lib/data';
import { BarChart, Bar, ResponsiveContainer } from 'recharts';
import { cn, formatMinutes, toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SectionTitle,
} from '@/components/ui';

interface DailyStat {
  date: string;
  minutes: number;
}

export default function StatsPage() {
  const { user, profile } = useAuth();
  const { sessionsToday } = useAppStore();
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const s = await getStats(user.id);
      setStats(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری آمار ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user]);

  if (!user) return null;

  const ICONS: Record<string, LucideIcon> = {
    activity: Activity,
    clock: Clock,
    flame: Flame,
    graduation: GraduationCap,
    pie: PieChart,
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        icon={GraduationCap}
        title="پنل آمار مطالعه"
        subtitle="تمام اعداد و Statistik از دیتابیس واقعی شما استخراج شده‌اند"
      />

      {/* آمار کلی */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'مجموع ساعات مطالعه',
            value: toFaDigits(Math.floor((stats?.totalMinutes ?? 0) / 60)),
            unit: 'ساعت',
            icon: 'activity',
            color: 'text-gold-400 bg-gold-500/15',
          },
          {
            label: 'تعداد جلسات',
            value: toFaDigits(stats?.sessionsCount ?? sessionsToday),
            unit: 'جلسه',
            icon: 'clock',
            color: 'text-sky-400 bg-sky-500/15',
          },
          {
            label: 'طولانی‌ترین جلسه',
            value: toFaDigits(Math.round((stats?.longestSeconds ?? 0) / 60)),
            unit: 'دقیقه',
            icon: 'flame',
            color: 'text-rose-400 bg-rose-500/15',
          },
          {
            label: 'رکورد روزهای متوالی',
            value: toFaDigits(stats?.streak ?? 0),
            unit: 'روز',
            icon: 'graduation',
            color: 'text-emerald-400 bg-emerald-500/15',
          },
        ].map((item, i) => (
          <Card key={i}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-ivory-500">{item.label}</p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black tabular-nums text-ivory-50 {item.color}">
                    {item.value}
                  </span>
                  <span className="text-xs text-ivory-500">{item.unit}</span>
                </div>
              </div>
              <div className={"flex h-10 w-10 items-center justify-center rounded-xl " + item.color.replace('text-', 'bg-')}>
                {(() => { const Icon = ICONS[item.icon]; return <Icon className="h-5 w-5" />; })()}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* نمودار فعالیت هفتگی */}
      <Card className="lg:col-span-3">
        <SectionTitle
          icon={Activity}
          title="نمودار فعالیت هفتگی"
          subtitle="دقایق مطالعه در ۷ روز اخیر"
        />
        {loading ? (
          <LoadingState label="بارگذاری نمودار…" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.daily ?? []}>
                <defs>
                  <linearGradient id="statsGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f2d492" />
                    <stop offset="100%" stopColor="#d9a94f" />
                  </linearGradient>
                </defs>
                <Bar dataKey="minutes" fill="url(#statsGold)" radius={[4, 4, 0, 0]} />
                
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* جلسات اخیر */}
      <Card className="lg:col-span-3">
        <SectionTitle
          icon={Clock}
          title="جلسات اخیر"
          subtitle="آخرین Sessions ثبت‌شده"
        />
        <EmptyState
          icon={Clock}
          title="هنوز جلسه‌ای ثبت نشده"
          description="با شروع تایمر پومودورو، جلسات شما به‌صورت خودکار ذخیره می‌شوند."
          action={
            <Link href="/room">
              <Button variant="outline">ورود به اتاق شخصی</Button>
            </Link>
          }
        />
      </Card>
    </div>
  );
}
