import { BookOpen, Github, Heart } from 'lucide-react';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-white/8">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="text-base font-black text-ivory-50">روند</p>
            <p className="text-[10px] font-semibold tracking-[0.22em] text-gold-400">
              RAVAND STUDY ROOM
            </p>
          </div>
        </div>
        <p className="max-w-md text-center text-sm leading-7 text-ivory-500">
          فضای مطالعه‌ی آنلاین فارسی؛ با محیط سه‌بعدی، پومودورو، صدای محیطی
          و همراهی گروهی، تمرکز را به عادت تبدیل کن.
        </p>
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ivory-300">
          <Link href="/" className="transition hover:text-gold-300">خانه</Link>
          <Link href="/room" className="transition hover:text-gold-300">اتاق شخصی</Link>
          <Link href="/rooms" className="transition hover:text-gold-300">اتاق‌های گروهی</Link>
          <Link href="/stats" className="transition hover:text-gold-300">آمار</Link>
          <Link href="/profile" className="transition hover:text-gold-300">پروفایل</Link>
        </nav>
        <div className="flex items-center gap-2 text-xs text-ivory-500">
          <span>ساخته‌شده با</span>
          <Heart className="h-3.5 w-3.5 fill-red-400 text-red-400" />
          <span>برای تمرکز بهتر</span>
          <span className="mx-1 text-ivory-600">|</span>
          <Github className="h-3.5 w-3.5" />
          <span>RAVAND STUDY ROOM © ۱۴۰۴</span>
        </div>
      </div>
    </footer>
  );
}
