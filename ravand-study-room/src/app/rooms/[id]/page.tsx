'use client';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  Clock,
  MessageCircle,
  Send,
  ShieldCheck,
  User,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import {
  createClient,
} from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  getRoom,
  listMembers,
  listMessages,
  sendMessage,
  leaveRoom,
  updateMemberStatus,
} from '@/lib/data';
import type { Room, Message, RoomMember } from '@/lib/types';
import { cn, toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  SectionTitle,
} from '@/components/ui';
import { Avatar } from '@/components/Avatar';

const STATUS_ICONS: Record<string, LucideIcon> = {
  studying: Zap,
  break: Clock,
};

export default function RoomDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();
  if (!user || !profile) return null;
  const { pushToast } = useAppStore();
  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [myStatus, setMyStatus] = useState<'studying' | 'break'>('studying');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  const roomId = params?.id ?? '';

  const load = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [r, msgs, mems] = await Promise.all([
        getRoom(roomId, user.id),
        listMessages(roomId),
        listMembers(roomId),
      ]);
      setRoom(r);
      setMessages(msgs);
      setMembers(mems);
      if (r) {
        setMyStatus((r.status ?? 'studying') as 'studying' | 'break');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'بارگذاری اتاق ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();

    // Subscribe to realtime updates for messages and members
    if (isSupabaseConfigured) {
      const supabase = createClient();
      const channel = supabase
        .channel(`room:${roomId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `room_id=eq.${roomId}`,
          },
          (payload: any) => {
            const newMsg = payload.new as Message;
            setMessages((prev) => {
              if (prev.find((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
          },
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'room_members',
            filter: `room_id=eq.${roomId}`,
          },
          (payload: any) => {
            const updated = payload.new as RoomMember;
            setMembers((prev) =>
              prev.map((m) => (m.user_id === updated.user_id ? { ...m, status: updated.status, last_seen: updated.last_seen } : m)),
            );
          },
        )
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'room_members',
            filter: `room_id=eq.${roomId}`,
          },
          (payload: any) => {
            const newMember = payload.new as RoomMember;
            setMembers((prev) =>
              prev.find((m) => m.user_id === newMember.user_id)
                ? prev
                : [...prev, newMember],
            );
            setRoom((r) =>
              r ? { ...r, member_count: (r.member_count ?? 0) + 1 } : r,
            );
          },
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'room_members',
            filter: `room_id=eq.${roomId}`,
          },
          (payload: any) => {
            const removed = payload.old as RoomMember;
            setMembers((prev) => prev.filter((m) => m.user_id !== removed.user_id));
            setRoom((r) =>
              r ? { ...r, member_count: Math.max(0, (r.member_count ?? 0) - 1) } : r,
            );
          },
        )
        .subscribe();

      channelRef.current = channel;

      return () => {
        if (channelRef.current) {
          supabase.removeChannel(channelRef.current);
          channelRef.current = null;
        }
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, user]);

  const scrollBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };
  useEffect(() => {
    scrollBottom();
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text) return;
    setSending(true);
    try {
      const msg = await sendMessage(roomId, user.id, text);
      setMessages((m) => [...m, msg]);
      setContent('');
    } catch (e) {
      pushToast({ title: 'ارسال پیام ناموفق بود.', kind: 'error' });
    } finally {
      setSending(false);
    }
  };

  const handleLeave = async () => {
    if (!confirm('خروج از اتاق؟')) return;
    try {
      await leaveRoom(roomId, user.id);
      pushToast({ title: 'از اتاق خارج شدید.', kind: 'info' });
      router.push('/rooms');
    } catch (e) {
      pushToast({ title: 'خروج ناموفق بود.', kind: 'error' });
    }
  };

  const handleStatus = async (status: 'studying' | 'break') => {
    setMyStatus(status);
    try {
      await updateMemberStatus(roomId, user.id, status);
    } catch {
      /* silently ignore */
    }
  };

  if (loading) return <LoadingState label="بارگذاری اتاق…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!room) return <ErrorState message="اتاق یافت نشد." onRetry={load} />;

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-14rem)]">
      {/* Sidebar: اعضاء و وضعیت */}
      <aside className="lg:w-72 flex-shrink-0">
        <Card>
          <div className="p-4 border-b border-white/8">
            <div className="flex items-center gap-3 mb-3">
              <Avatar name={room.name} avatar={room.owner_avatar ?? 'gold'} size="md" />
              <div>
                <p className="text-sm font-bold text-ivory-50 truncate w-32">
                  {room.name}
                </p>
                <span className="text-[10px] text-ivory-500">
                  {room.is_public ? 'عمومی' : 'خصوصی'} ・{' '}
                  {toFaDigits(room.member_count ?? members.length)} نفر
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={handleLeave} className="w-full">
                خروج از اتاق
              </Button>
            </div>
          </div>

          <div className="p-4">
            <p className="text-xs font-bold text-ivory-400 mb-3 uppercase tracking-wider">اعضاء</p>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {members.length === 0 ? (
                <p className="text-xs text-ivory-500">هیچ عضوی</p>
              ) : (
                members.map((m) => {
                  const isMe = m.user_id === user.id;
                  const status = m.status ?? 'studying';
                  const Icon = STATUS_ICONS[status] || User;
                  return (
                    <div
                      key={m.user_id}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 cursor-pointer transition-all',
                        isMe
                          ? 'bg-gold-500/10 border border-gold-500/30'
                          : 'bg-white/4 hover:bg-white/8',
                      )}
                      onClick={isMe
                        ? () =>
                            handleStatus(
                              myStatus === 'studying' ? 'break' : 'studying',
                            )
                        : undefined
                      }
                    >
                      <Avatar
                        name={m.display_name ?? 'کاربر'}
                        avatar={m.avatar ?? 'gold'}
                        size="sm"
                        status={status as any}
                      />
                      <span className="flex-1 truncate text-sm text-ivory-200">
                        {m.display_name ?? 'کاربر'}
                      </span>
                      <span className="shrink-0">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-4 border-t border-white/8">
            <p className="text-xs font-bold text-ivory-400 mb-3 uppercase tracking-wider">
            وضعیت من
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={myStatus === 'studying' ? 'soft' : 'outline'}
                onClick={() => handleStatus('studying')}
                className="flex-1 flex items-center gap-2 text-xs text-emerald-300"
              >
                <Zap className="h-3.5 w-3.5" />
                مطالعه
              </Button>
              <Button
                size="sm"
                variant={myStatus === 'break' ? 'soft' : 'outline'}
                onClick={() => handleStatus('break')}
                className="flex-1 flex items-center gap-2 text-xs text-amber-300"
              >
                <Clock className="h-3.5 w-3.5" />
                استراحت
              </Button>
            </div>
          </div>
        </Card>
      </aside>

      {/* Main: چت */}
      <main className="flex-1 flex flex-col min-w-0 bg-white/4 rounded-3xl border border-white/8 overflow-hidden">
        <div className="p-4 border-b border-white/8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/rooms')}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/6 text-ivory-300 hover:bg-white/10 hover:text-white transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-sm font-bold text-ivory-50">{room.name}</p>
              <p className="text-[11px] text-ivory-500">چت گروهی</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="green" className="text-[10px]">
              لحظه‌ای
            </Badge>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 scroll-smooth">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <EmptyState
                icon={MessageCircle}
                title="هنوز پیامی ندارد"
                description="اولین پیام را در اتاق بفرستید."
              />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((msg) => {
                const isMe = msg.sender_id === user.id;
                return (
                  <motion.div
                    key={msg.id}
                    layout
                    initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      'flex max-w-[80%]',
                      isMe ? 'justify-end' : 'justify-start',
                    )}
                  >
                    <div className={cn(
                      'rounded-2xl px-3 py-2 text-sm leading-5 break-words shadow-sm',
                      isMe
                        ? 'bg-gradient-to-br from-gold-400 to-gold-600 text-ink-950 rounded-tr-none'
                        : 'bg-white/6 text-ivory-100 rounded-tl-none',
                    )}>
                      {msg.content}
                    </div>
                    <div className={cn(
                      'flex items-center gap-1.5 mt-0.5',
                      isMe ? 'justify-end' : 'justify-start',
                    )}>
                      {!isMe && (
                        <Avatar
                          name={msg.sender_name ?? 'کاربر'}
                          avatar={msg.sender_avatar ?? 'gold'}
                          size="xs"
                        />
                      )}
                      <span className={cn(
                        'text-[10px]',
                        isMe ? 'text-gold-400/70' : 'text-ivory-400',
                      )}>
                        {msg.sender_name ?? 'کاربر'}
                      </span>
                      <span className="text-[10px] text-ivory-500">
                        {new Date(msg.created_at).toLocaleTimeString('fa-IR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-4 border-t border-white/8 bg-white/5"
        >
          <div className="flex gap-2">
            <Input
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="پیام خود را بنویسید…"
              className="flex-1"
            />
            <Button type="submit" loading={sending} aria-label="ارسال پیام">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
