'use client';

import { motion } from 'framer-motion';
import {
  Clock,
  Plus,
  Search,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { createRoom, joinRoom, listRooms } from '@/lib/data';
import type { Room } from '@/lib/types';
import { cn, toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  SectionTitle,
} from '@/components/ui';
import { Avatar } from '@/components/Avatar';

export default function RoomsPage() {
  const { user, profile } = useAuth();
  const { pushToast } = useAppStore();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openJoin, setOpenJoin] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setRooms(await listRooms());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری اتاق‌ها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const name = (formData.get('name') as string)?.trim() || '';
    const capacity = Number(formData.get('capacity') || 4);
    const isPublic = formData.get('is_public') === 'on';
    const password = (formData.get('password') as string) || undefined;
    if (!name) {
      pushToast({ title: 'نام اتاق را وارد کنید.', kind: 'error' });
      return;
    }
    setCreating(true);
    try {
      const room = await createRoom(user.id, {
        name,
        description: '',
        capacity: Math.min(50, Math.max(1, capacity)),
        environment: 'modern',
        is_private: !isPublic,
        password: password || undefined,
      });
      setOpenCreate(false);
      setRooms((r) => [room, ...r]);
      pushToast({ title: 'اتاق «' + room.name + '» ساخته شد.', kind: 'success' });
    } catch (e) {
      pushToast({ title: 'ساخت اتاق ناموفق بود.', kind: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async (roomId: string, password?: string) => {
    if (!user) return;
    setJoiningRoomId(roomId);
    setJoinPassword(password ?? '');
    setJoinLoading(false);
    setOpenJoin(true);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningRoomId) return;
    setJoinLoading(true);
    try {
      await joinRoom(joiningRoomId, user!.id, joinPassword || undefined);
      pushToast({ title: 'با موفقیت وارد اتاق شدید.', kind: 'success' });
      setOpenJoin(false);
      // Use router push instead of window.location.href for better UX
      // But we need router; import and use
      window.location.href = `/rooms/${joiningRoomId}`;
    } catch (e) {
      pushToast({
        title: 'ورود به اتاق ناموفق بود.',
        description: e instanceof Error ? e.message : '',
        kind: 'error',
      });
    } finally {
      setJoinLoading(false);
    }
  };

  const filtered = rooms.filter(
    (r) =>
      r.is_public &&
      r.name.toLowerCase().includes(search.toLowerCase()),
  );

  if (!user || !profile) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <SectionTitle
          icon={Users}
          title="اتاق‌های گروهی"
          subtitle="مطالعه با دیگران در فضای مشترک"
        />
        <div className="flex gap-2">
          <Button onClick={() => setOpenCreate(true)} aria-label="ساخت اتاق جدید">
            <Plus className="h-4 w-4 mr-1.5" />
            ساخت اتاق
          </Button>
        </div>
      </div>

      {/* جست‌وجو */}
      <Card className="py-0">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-3 py-2">
          <Search className="h-4 w-4 text-ivory-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجو در اتاق‌ها…"
            className="bg-transparent border-none focus:ring-0 pl-0 text-sm"
            
          />
        </div>
      </Card>

      {loading ? (
        <LoadingState label="بارگذاری اتاق‌ها…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="اتاقی یافت نشد"
          description={
            search ? 'هیچ اتاق عمومی با این نام یافت نشد.' : 'هنوز اتاق عمومی‌ای ساخته نشده.'
          }
          action={
            <Button variant="outline" onClick={() => setOpenCreate(true)} aria-label="ساخت اتاق جدید">
              ساخت اتاق جدید
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-white/8 bg-white/3 p-3 hover:border-gold-500/40 transition"
            >
              <div className="flex items-center gap-3 mb-3">
                <Avatar
                  name={r.owner_name ?? 'مالک'}
                  avatar={r.owner_avatar ?? 'gold'}
                  size="sm"
                  status={r.status}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ivory-50 truncate">{r.name}</p>
                  <div className="flex gap-2 mt-1">
                    <Badge
                      tone={r.is_public ? 'green' : 'gray'}
                      className="text-[10px]"
                    >
                      {r.is_public ? 'عمومی' : 'خصوصی'}
                    </Badge>
                    <Badge tone="blue" className="text-[10px]">
                      ظرفیت: {toFaDigits(r.capacity ?? 4)}
                    </Badge>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-bold text-gold-300">
                  {toFaDigits(r.member_count ?? 0)}
                </span>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/rooms/${r.id}`}
                  className="flex-1 cursor-pointer rounded-xl border border-white/8 flex items-center justify-center gap-2 px-2 text-[11px] font-medium text-gold-300 hover:bg-white/8 hover:border-gold-500/40 transition"
                  aria-label={`ورود به ${r.name}`}
                >
                  ورود
                </Link>
                {!r.is_public && (
                  <button
                    onClick={() => handleJoinRoom(r.id)}
                    aria-label="ورود با رمز"
                    className="cursor-pointer h-9 w-9 rounded-xl border border-white/8 flex items-center justify-center text-ivory-400 hover:bg-white/8 hover:text-white transition"
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* مودال ساخت اتاق */}
      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="ساخت اتاق جدید">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ivory-300">نام اتاق</span>
              <input
                name="name"
                type="text"
                required
                maxLength={60}
                className="w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-ivory-50 outline-none focus:border-gold-500/70"
                placeholder="مثال: مطالعه ریاضیات"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ivory-300">ظرفیت</span>
              <input
                name="capacity"
                type="number"
                min="1"
                max="50"
                defaultValue="4"
                className="w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-ivory-50 outline-none focus:border-gold-500/70"
              />
            </label>
          </div>
          <div className="flex items-start gap-2">
            <input
              name="is_public"
              type="checkbox"
              className="ravand-check mt-0.5"
              defaultChecked
            />
            <span className="text-sm text-ivory-300">
              اتاق عمومی (هر کسی می‌تواند بپیوندد)
            </span>
          </div>
          <div className="flex items-start gap-2">
            <input
              name="password"
              type="password"
              className="w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-ivory-50 outline-none focus:border-gold-500/70"
              placeholder="رمز ورود (اختیاری برای عمومی)"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setOpenCreate(false)} className="w-24">
              انصراف
            </Button>
            <Button type="submit" loading={creating} className="w-32">
              ساخت اتاق
            </Button>
          </div>
        </form>
      </Modal>

      {/* مودال ورود به اتاق خصوصی */}
      <Modal open={openJoin} onClose={() => setOpenJoin(false)} title="ورود به اتاق خصوصی">
        <form onSubmit={handleJoinSubmit} className="space-y-3">
          <div className="flex items-start gap-2">
            <input
              name="password"
              type="password"
              value={joinPassword}
              onChange={(e) => setJoinPassword(e.target.value)}
              placeholder="رمز ورود اتاق"
              className="w-full rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-ivory-50 outline-none focus:border-gold-500/70"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" type="button" onClick={() => setOpenJoin(false)} className="w-24">
              انصراف
            </Button>
            <Button type="submit" loading={joinLoading} className="w-32">
              ورود
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
