'use client';

import { motion } from 'framer-motion';
import {
  Image as ImageIcon,
  Layout,
  Timer,
  Users,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { ENVIRONMENT_NAMES } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionTitle,
} from '@/components/ui';
import Pomodoro from '@/components/Pomodoro';
import SoundMixer from '@/components/SoundMixer';
import StudyScene from '@/components/Scene';

interface EnvChoice {
  id: string;
  label: string;
}

const ENV_CHOICES: EnvChoice[] = [
  { id: 'modern', label: 'مدرن' },
  { id: 'library', label: 'کتابخانه' },
  { id: 'cafe', label: 'کافه' },
  { id: 'forest', label: 'جنگل' },
  { id: 'rainy', label: 'بارانی' },
];

export default function RoomPage() {
  const { user, profile, updateProfile } = useAuth();
  const {
    environment,
    threeEnabled,
    quality,
    setEnvironment,
    setThreeEnabled,
    setQuality,
  } = useAppStore();

  if (!user || !profile) return null;

  const handleEnvChange = (id: string) => {
    setEnvironment(id as any);
    updateProfile({ environment: id as any }).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      {/* سربرگ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl p-5 sm:p-7 glass-strong"
      >
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ivory-50 sm:text-3xl">
            اتاق شخصی شما
          </h1>
          <p className="mt-1 text-ivory-400">
            محیط تمرکز خود را شخصی‌سازی کنید و زیر تایمر تمرکز کنید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setThreeEnabled(!threeEnabled)}
          >
            {threeEnabled ? 'غیرفعال‌سازی ۳D' : 'فعال‌سازی ۳D'}
          </Button>
          <Button variant="soft" size="sm" disabled>
            <Layout className="h-4 w-4 mr-1" />
            کیفیت: {quality === 'high' ? 'بالا' : 'کم'}
          </Button>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* ۳Dscene spans 8 cols */}
        <div className="lg:col-span-8">
          <Card>
            <SectionTitle
              icon={ImageIcon}
              title="محیط سه‌بعدی"
              subtitle="انتخاب محیط و منظره مورد علاقه"
              action={
                <Badge tone="blue">
                  {ENVIRONMENT_NAMES[environment as keyof typeof ENVIRONMENT_NAMES] || environment}
                </Badge>
              }
            />
            <div className="aspect-video rounded-3xl overflow-hidden border border-white/10 mb-4">
              <StudyScene
                environment={environment as any}
                quality={quality}
                enabled={threeEnabled}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-5">
              {ENV_CHOICES.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => handleEnvChange(e.id)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    environment === e.id
                      ? 'bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950 border-transparent shadow-lg'
                      : 'bg-white/6 text-ivory-300 border-white/8 hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* ابزارهای تمرکز spans 4 cols */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <SectionTitle
              icon={Timer}
              title="تایمر پومودورو"
              subtitle="جلسات تمرکز و استراحت"
            />
            <Pomodoro />
          </Card>
          <Card>
            <SectionTitle
              icon={Zap}
              title="صدای محیطی"
              subtitle="ترکیب صداها برای تمرکز بهتر"
            />
            <SoundMixer />
          </Card>
          <Card>
            <SectionTitle
              icon={Users}
              title="اتاق‌های گروهی"
              subtitle="مطالعه با دیگران در اتاق‌های لایو"
            />
            <p className="text-sm text-ivory-500">
              برای ورود به اتاق‌های گروهی به صفحه{' '}
              <Link href="/rooms" className="text-gold-300 hover:underline">
                اتاق‌ها
              </Link>
              reviews.
            </p>
            <Link href="/rooms" className="mt-3 block w-full">
              <Button variant="outline" className="w-full">مشاهده اتاق‌ها</Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
