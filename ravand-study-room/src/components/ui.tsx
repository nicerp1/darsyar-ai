'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { useAppStore } from '@/lib/store';
import { cn, toFaDigits } from '@/lib/utils';

/* ---------------- دکمه ---------------- */

type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'danger' | 'soft';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  asChild?: boolean;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-l from-gold-400 to-gold-600 text-ink-950 font-bold shadow-[0_8px_24px_rgba(217,169,79,0.28)] hover:shadow-[0_10px_32px_rgba(217,169,79,0.4)] hover:brightness-110 active:scale-[0.98]',
  ghost:
    'text-ivory-100 hover:bg-white/8 active:scale-[0.98]',
  outline:
    'border border-white/15 text-ivory-50 hover:border-gold-500/60 hover:text-gold-300 active:scale-[0.98]',
  danger:
    'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25 active:scale-[0.98]',
  soft:
    'bg-white/6 text-ivory-100 hover:bg-white/10 active:scale-[0.98]',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl',
  md: 'h-11 px-5 text-sm rounded-xl',
  lg: 'h-13 px-7 text-base rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  className,
  children,
  disabled,
  asChild = false,
  ...rest
}: ButtonProps) {
  const Comp = asChild ? (({ className, ...props }: any) => (
    <span className={className} {...props} />
  )) : 'button';
  return (
    <Comp
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-2 font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </Comp>
  );
}

/* ---------------- کارت ---------------- */

export function Card({
  className,
  children,
  hover,
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      whileHover={hover ? { y: -4 } : undefined}
      className={cn('glass rounded-3xl p-5 sm:p-6', hover && 'transition-all duration-300', className)}
    >
      {children}
    </motion.section>
  );
}

export function SectionTitle({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gold-500/15 text-gold-400">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div>
          <h2 className="text-base font-bold text-ivory-50 sm:text-lg">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ivory-500 sm:text-sm">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

/* ---------------- ورودی‌ها ---------------- */

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ivory-300">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  'w-full rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-ivory-50 placeholder:text-ivory-500 outline-none transition-all focus:border-gold-500/70 focus:bg-white/8 focus:ring-2 focus:ring-gold-500/20';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(inputClass, 'min-h-24 resize-y', props.className)} />;
}

export function Select({
  children,
  className,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={cn(
        inputClass,
        'appearance-none [&>option]:bg-ink-800',
        className,
      )}
    >
      {children}
    </select>
  );
}

/* ---------------- نشان ---------------- */

export function Badge({
  children,
  tone = 'gold',
  className,
}: {
  children: ReactNode;
  tone?: 'gold' | 'green' | 'red' | 'gray' | 'blue';
  className?: string;
}) {
  const tones: Record<string, string> = {
    gold: 'bg-gold-500/15 text-gold-300 border-gold-500/30',
    green: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    red: 'bg-red-500/15 text-red-300 border-red-500/30',
    gray: 'bg-white/8 text-ivory-300 border-white/15',
    blue: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------- حالت‌های خالی / بارگذاری / خطا ---------------- */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white/5 text-ivory-500">
        <Icon className="h-8 w-8" />
      </span>
      <h3 className="text-base font-bold text-ivory-100">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-6 text-ivory-500">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-red-500/10 text-red-300">
        <AlertCircle className="h-8 w-8" />
      </span>
      <h3 className="text-base font-bold text-ivory-100">مشکلی پیش آمد</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-6 text-ivory-500">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          تلاش دوباره
        </Button>
      )}
    </div>
  );
}

export function LoadingState({ label = 'در حال بارگذاری…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-ivory-500">
      <Loader2 className="h-8 w-8 animate-spin text-gold-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

/* ---------------- حلقه‌ی پیشرفت ---------------- */

export function ProgressRing({
  percent,
  size = 120,
  stroke = 10,
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#goldGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * clamped) / 100 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
        <defs>
          <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f2d492" />
            <stop offset="100%" stopColor="#b9822f" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/* ---------------- مودال ---------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'glass-strong max-h-[92vh] w-full overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl',
              wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
            )}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ivory-50">{title}</h2>
              <button
                onClick={onClose}
                aria-label="بستن"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/6 text-ivory-300 transition hover:bg-white/12 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- اعلان‌های Toast ---------------- */

export function Toaster() {
  const { toasts, dismissToast } = useAppStore();
  const icons = {
    success: CheckCircle2,
    error: AlertCircle,
    info: Info,
  };
  const colors = {
    success: 'text-emerald-300',
    error: 'text-red-300',
    info: 'text-sky-300',
  };
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 right-4 z-[60] flex flex-col items-center gap-2 sm:items-end">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icons[t.kind];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className="glass-strong pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl p-4 shadow-2xl"
            >
              <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', colors[t.kind])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ivory-50">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs leading-5 text-ivory-500">{t.description}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                aria-label="بستن اعلان"
                className="cursor-pointer text-ivory-500 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/** نمایش درصد با ارقام فارسی */
export function FaNum({ value }: { value: number }) {
  return <span>{toFaDigits(value)}</span>;
}
