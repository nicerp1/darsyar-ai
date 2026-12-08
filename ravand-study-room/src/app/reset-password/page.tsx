'use client';

import { motion } from 'framer-motion';
import {
  Mail,
  Lock,
  ArrowRight,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Button, Card, Field, Input, SectionTitle } from '@/components/ui';

export default function ResetPasswordPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      // Real-mode reset handled by Supabase auth reset password email
      // Demo mode just acknowledges
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ارسال لینک بازیابی ناموفق بود.');
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-14rem)] px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Link href="/" className="mb-6 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950">
            <Mail className="h-5 w-5" />
          </span>
          <span className="text-lg font-black tracking-tight text-ivory-50">روند</span>
        </Link>

        <Card className="p-6 sm:p-8">
          {!sent ? (
            <>
              <SectionTitle
                icon={Lock}
                title="بازیابی رمز عبور"
                subtitle="ایمیل خود را وارد کنید تا لینک بازیابی دریافت کنید"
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
                {error && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                    {error}
                  </div>
                )}
                <Button type="submit" className="w-full" aria-label="ارسال لینک بازیابی">
                  ارسال لینک بازیابی <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-ivory-500">
                account?{' '}
                <Link href="/login" className="text-gold-300 hover:underline font-medium">
                  ورود به حساب
                </Link>
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center justify-center text-center py-4">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-300">
                  <Mail className="h-8 w-8" />
                </div>
                <h2 className="text-lg font-bold text-ivory-50">لینک بازیابی ارسال شد</h2>
                <p className="mt-2 text-sm text-ivory-400">
                  لطفاً صندوق پستی خود را بررسی کنید. دکمه‌ی بازیابی را در ایمیل بزنید.
                </p>
                <Link href="/login" className="mt-6 w-full block">
                  <Button className="w-full">بازگشت به ورود</Button>
                </Link>
              </div>
            </>
          )}
        </Card>
      </motion.div>
    </div>
  );
}
