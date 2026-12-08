'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Home,
  LogIn,
  LogOut,
  Menu,
  User,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Avatar } from './Avatar';
import { Badge } from './ui';

const LINKS = [
  { href: '/', label: 'خانه', icon: Home },
  { href: '/room', label: 'اتاق شخصی', icon: BookOpen },
  { href: '/rooms', label: 'اتاق‌های گروهی', icon: Users },
  { href: '/stats', label: 'آمار', icon: BarChart3 },
  { href: '/profile', label: 'پروفایل', icon: User },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, isDemo, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    setOpen(false);
    router.push('/');
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div className="glass-strong mx-auto mt-3 flex h-16 w-[calc(100%-2rem)] max-w-7xl items-center justify-between gap-3 rounded-2xl px-4 sm:px-5">
        {/* برند */}
        <Link href="/" className="flex items-center gap-3" aria-label="روند — صفحه اصلی">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-[0_6px_18px_rgba(217,169,79,0.35)]">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-black tracking-tight text-ivory-50">
              روند
            </span>
            <span className="block text-[10px] font-semibold tracking-[0.22em] text-gold-400">
              RAVAND STUDY
            </span>
          </span>
          {isDemo && (
            <Badge tone="gray" className="mr-1 hidden sm:inline-flex">
              حالت نمایشی
            </Badge>
          )}
        </Link>

        {/* لینک‌های دسکتاپ */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="ناوبری اصلی">
          {LINKS.map(({ href, label, icon: Icon }) => {
            const active =
              href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                  active
                    ? 'bg-gold-500/15 text-gold-300'
                    : 'text-ivory-300 hover:bg-white/6 hover:text-white',
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* بخش کاربر */}
        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-2.5 rounded-xl py-1.5 pl-3 pr-1.5 transition hover:bg-white/6"
              >
                <Avatar name={profile?.display_name ?? user.displayName} avatar={profile?.avatar} size="sm" />
                <span className="hidden max-w-28 truncate text-sm font-medium text-ivory-100 sm:block">
                  {profile?.display_name ?? user.displayName}
                </span>
              </Link>
              <button
                onClick={handleSignOut}
                aria-label="خروج"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-ivory-300 transition hover:bg-red-500/15 hover:text-red-300"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-gold-400 to-gold-600 px-4 py-2.5 text-sm font-bold text-ink-950 shadow-[0_6px_18px_rgba(217,169,79,0.3)] transition hover:brightness-110"
            >
              <LogIn className="h-4 w-4" />
              ورود
            </Link>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="منو"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-ivory-100 transition hover:bg-white/8 lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* منوی موبایل */}
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="glass-strong mx-auto mt-2 w-[calc(100%-2rem)] max-w-7xl rounded-2xl p-2 lg:hidden"
            aria-label="ناوبری موبایل"
          >
            {LINKS.map(({ href, label, icon: Icon }) => {
              const active =
                href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition',
                    active
                      ? 'bg-gold-500/15 text-gold-300'
                      : 'text-ivory-200 hover:bg-white/6',
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </Link>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
