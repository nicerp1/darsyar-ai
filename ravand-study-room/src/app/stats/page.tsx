'use client';

import { motion } from 'framer-motion';
import {
  Activity,
  Clock,
  Flame,
  GraduationCap,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { getStats } from '@/lib/data';
import { toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  SectionTitle,
} from '@/components/ui';
import Link from 'next/link';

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
    daily: DailyStat[];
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

  const weeklyData = stats?.daily.slice(-7) || [];
  const total = stats?.totalMinutes || 0;

  const cardItems = [
    {
      label: 'مجموع ساعات مطالعه',
      value: toFaDigits(Math.floor(total / 60)),
      unit: 'ساعت',
      icon: 'activity',
      color: 'text-gold-400',
      bgColor: 'bg-gold-500/15',
    },
    {
      label: 'تعداد جلسات',
      value: toFaDigits(stats?.sessionsCount ?? sessionsToday),
      unit: 'جلسه',
      icon: 'clock',
      color: 'text-sky-400',
      bgColor: 'bg-sky-500/15',
    },
    {
      label: 'طولانی‌ترین جلسه',
      value: toFaDigits(Math.round((stats?.longestSeconds ?? 0) / 60)),
      unit: 'دقیقه',
      icon: 'flame',
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/15',
    },
    {
      label: 'رکورد روزهای متوالی',
      value: toFaDigits(stats?.streak ?? 0),
      unit: 'روز',
      icon: 'graduation',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/15',
    },
  ];

  const ICON_MAP: Record<string, any> = {
    activity: Activity,
    clock: Clock,
    flame: Flame,
    graduation: GraduationCap,
    pie: PieChartIcon,
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        icon={GraduationCap}
        title="پنل آمار مطالعه"
        subtitle="تمام اعداد و آمار از دیتابیس واقعی شما استخراج شده‌اند"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cardItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          return (
            <Card key={item.label}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-ivory-500">{item.label}</p>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className={`text-2xl font-black tabular-nums text-ivory-50 ${item.color}`}>
                      {item.value}
                    </span>
                    <span className="text-xs text-ivory-500">{item.unit}</span>
                  </div>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.bgColor}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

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
              <BarChart data={weeklyData}>
                <defs>
                  <linearGradient id="statsGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f2d492" />
                    <stop offset="100%" stopColor="#d9a94f" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" tick={{ fontSize: 11 }} />
                <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fontSize: 11 }} />
                <Tooltip
                  content={({ active, payload }: any) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="glass-strong p-2 rounded-xl">
                          <p className="text-sm text-ivory-50">{data.date}</p>
                          <p className="text-xs text-gold-400">{toFaDigits(data.minutes)} دقیقه</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="minutes" fill="url(#statsGold)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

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

      <Card className="lg:col-span-3">
        <SectionTitle
          icon={PieChartIcon}
          title="توزیع زمان مطالعه"
          subtitle="میزان تمرکز در دوره‌های مختلف"
        />
        <div className="h-[300px] w-full flex items-center justify-center">
          <PieChart width={300} height={300}>
            <Pie
              data={[
                { name: 'امروز', value: stats?.todayMinutes || 0 },
                { name: 'هفته', value: stats?.weekMinutes || 0 },
                { name: 'ماه', value: stats?.monthMinutes || 0 },
              ]}
              cx="50%"
              cy="50%"
              outerRadius={80}
              fill="#8884d8"

              label
            >
              <Cell fill="#f2d492" />
              <Cell fill="#e8c476" />
              <Cell fill="#d9a94f" />
            </Pie>
          </PieChart>
        </div>
      </Card>
    </div>
  );
}
