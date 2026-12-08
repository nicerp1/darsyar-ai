'use client';

import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  SectionTitle,
} from '@/components/ui';

export default function LoginPage() {
  const { signIn, signInGuest, loading, isDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ورود ناموفق بود.');
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-14rem)] px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950">
              <UserIcon className="h-5 w-5" />
            </span>
            <span className="text-lg font-black tracking-tight text-ivory-50">روند</span>
          </Link>
          {isDemo && <Badge tone="gray" className="text-[10px]">نمایشی</Badge>}
        </div>

        <Card className="p-6 sm:p-8">
          <SectionTitle
            icon={Lock}
            title="ورود به حساب"
            subtitle="به فضای مطالعه‌ی شخصی خود بازگردید"
            action={undefined}
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="پست الکترونیک">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </Field>
            <Field label="رمز عبور">
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" loading={loading} aria-label="ورود">
              ورود <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          </form>

          <div className="mt-6 flex items-center gap-3">
            <button
              onClick={signInGuest}
              className="flex items-center gap-2 text-xs text-ivory-500 hover:text-white transition"
            >
              <Mail className="h-3.5 w-3.5" />
              ورود به‌عنوان مهمان
            </button>
          </div>

          <p className="mt-6 text-center text-xs text-ivory-500">
            حساب ندارید؟{' '}
            <Link href="/register" className="text-gold-300 hover:underline font-medium">
              ثبت‌نام کنید
            </Link>
          </p>
          <p className="mt-1 text-center text-xs text-ivory-500">
            فراموش رمز عبور؟{' '}
            <Link href="/reset-password" className="text-gold-300 hover:underline font-medium">
              بازیابی
            </Link>
          </p>
        </Card>
      </motion.div>
    </div>
  );
}
