// @ts-nocheck
/**
 * لایه‌ی دسترسی به داده.
 *
 * - اگر Supabase پیکربندی شده باشد: همه‌ی عملیات روی دیتابیس واقعی انجام می‌شود.
 * - در غیر این صورت: «حالت نمایشی» با localStorage فعال است تا اپ بدون سرور
 *   هم قابل استفاده و تست باشد. داده‌های نمایشی فقط برای محیط توسعه‌اند.
 */
import { createClient } from './supabase/client';
import { isSupabaseConfigured } from './supabase/config';
import type {
  ActivityItem,
  DayStat,
  EnvironmentId,
  Message,
  Profile,
  Room,
  RoomMember,
  SoundId,
  SoundPreset,
  StudySession,
  Task,
} from './types';
import { dayKey, uid } from './utils';

export const isDemo = !isSupabaseConfigured;

/* ------------------------------------------------------------------ */
/* ابزارهای حالت نمایشی (localStorage)                                 */
/* ------------------------------------------------------------------ */

function demoRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`ravand_demo_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function demoWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(`ravand_demo_${key}`, JSON.stringify(value));
  } catch {
    /* فضای ذخیره‌سازی پر است؛ نادیده بگیر */
  }
}

/** تولید قطعی داده‌ی نمایشی برای آمار (فقط محیط توسعه) */
function seedDemoSessions(userId: string): StudySession[] {
  const existing = demoRead<StudySession[]>(`sessions_${userId}`, []);
  if (existing.length > 0) return existing;
  const sessions: StudySession[] = [];
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let d = 29; d >= 0; d--) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const count = Math.floor(rand() * 4); // ۰ تا ۳ جلسه
    for (let i = 0; i < count; i++) {
      const start = new Date(date);
      start.setHours(8 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
      const dur = [25, 25, 50, 30][Math.floor(rand() * 4)] * 60;
      const end = new Date(start.getTime() + dur * 1000);
      sessions.push({
        id: uid(),
        user_id: userId,
        room_id: null as unknown as string,
        started_at: start.toISOString(),
        ended_at: end.toISOString(),
        duration_seconds: dur,
        mode: 'focus',
        environment: 'modern',
      });
    }
  }
  demoWrite(`sessions_${userId}`, sessions);
  return sessions;
}

function seedDemoRooms(): Room[] {
  const existing = demoRead<Room[]>('rooms', []);
  if (existing.length > 0) return existing;
  const now = new Date().toISOString();
  const rooms: Room[] = [
    {
      id: 'demo-room-1',
      name: 'اتاق مطالعه کنکور',
      description: 'تمرکز عمیق برای داوطلبان کنکور؛ پومودوروی ۵۰ دقیقه‌ای.',
      capacity: 12,
      is_private: false,
      owner_id: null,
      environment: 'library',
      created_at: now,
      member_count: 9,
    },
    {
      id: 'demo-room-2',
      name: 'کافه‌ی آرامش',
      description: 'فضای دوستانه برای مطالعه‌ی سبک و نوشتن.',
      capacity: 8,
      is_private: false,
      owner_id: null,
      environment: 'cafe',
      created_at: now,
      member_count: 5,
    },
    {
      id: 'demo-room-3',
      name: 'جنگل و تمرکز',
      description: 'صدای پرندگان و باد؛ مناسب مطالعه‌ی طولانی.',
      capacity: 10,
      is_private: false,
      owner_id: null,
      environment: 'forest',
      created_at: now,
      member_count: 7,
    },
    {
      id: 'demo-room-4',
      name: 'گروه خصوصی پژوهشگران',
      description: 'اتاق خصوصی برای تیم تحقیقاتی.',
      capacity: 6,
      is_private: true,
      owner_id: null,
      environment: 'rainy',
      created_at: now,
      member_count: 3,
    },
  ];
  demoWrite('rooms', rooms);
  return rooms;
}

function seedDemoMessages(roomId: string): Message[] {
  const existing = demoRead<Message[]>(`messages_${roomId}`, []);
  if (existing.length > 0) return existing;
  const now = Date.now();
  const msgs: Message[] = [
    {
      id: uid(),
      room_id: roomId,
      user_id: 'demo-user-2',
      content: 'سلام به همه! جلسه‌ی امروز ساعت ۹ شروع می‌شه.',
      created_at: new Date(now - 1000 * 60 * 42).toISOString(),
      is_flagged: false,
      display_name: 'سارا محمدی',
      avatar: 'sunset',
    },
    {
      id: uid(),
      room_id: roomId,
      user_id: 'demo-user-3',
      content: 'من امروز فصل سوم رو تموم می‌کنم. موفق باشید!',
      created_at: new Date(now - 1000 * 60 * 18).toISOString(),
      is_flagged: false,
      display_name: 'امیر رضایی',
      avatar: 'ocean',
    },
  ];
  demoWrite(`messages_${roomId}`, msgs);
  return msgs;
}

/* ------------------------------------------------------------------ */
/* جلسات مطالعه                                                       */
/* ------------------------------------------------------------------ */

export async function listSessions(
  userId: string,
  from?: Date,
  to?: Date,
): Promise<StudySession[]> {
  if (isDemo) {
    const all = seedDemoSessions(userId);
    return all.filter((s) => {
      const t = new Date(s.started_at).getTime();
      if (from && t < from.getTime()) return false;
      if (to && t > to.getTime()) return false;
      return true;
    });
  }
  const supabase = createClient();
  let query = supabase
    .from('study_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false });
  if (from) query = query.gte('started_at', from.toISOString());
  if (to) query = query.lte('started_at', to.toISOString());
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as StudySession[];
}

export async function addSession(
  input: Omit<StudySession, 'id'>,
): Promise<StudySession> {
  const session: StudySession = { ...input, id: uid() };
  if (isDemo) {
    const all = seedDemoSessions(input.user_id);
    all.push(session);
    demoWrite(`sessions_${input.user_id}`, all);
    return session;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('study_sessions')
    .insert({
      user_id: input.user_id,
      room_id: input.room_id,
      started_at: input.started_at,
      ended_at: input.ended_at,
      duration_seconds: input.duration_seconds,
      mode: input.mode,
      environment: input.environment,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as StudySession;
}

/* ------------------------------------------------------------------ */
/* آمار                                                               */
/* ------------------------------------------------------------------ */

export async function getStats(userId: string) {
  const sessions = await listSessions(userId);
  const focus = sessions.filter((s) => s.mode === 'focus');
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - ((now.getDay() + 1) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const sum = (list: StudySession[]) =>
    list.reduce((acc, s) => acc + s.duration_seconds, 0) / 60;

  const today = focus.filter((s) => new Date(s.started_at) >= startOfDay);
  const week = focus.filter((s) => new Date(s.started_at) >= startOfWeek);
  const month = focus.filter((s) => new Date(s.started_at) >= startOfMonth);

  // سری ۳۰ روز اخیر برای نمودار
  const daily: DayStat[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = dayKey(d);
    const minutes = sum(
      focus.filter((s) => dayKey(new Date(s.started_at)) === key),
    );
    daily.push({ date: key, minutes: Math.round(minutes) });
  }

  // روزهای متوالی (streak)
  const activeDays = new Set(focus.map((s) => dayKey(new Date(s.started_at))));
  let streak = 0;
  const cursor = new Date(now);
  if (!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (activeDays.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const longest = focus.reduce(
    (max, s) => Math.max(max, s.duration_seconds),
    0,
  );

  return {
    totalMinutes: Math.round(sum(focus)),
    todayMinutes: Math.round(sum(today)),
    weekMinutes: Math.round(sum(week)),
    monthMinutes: Math.round(sum(month)),
    sessionsCount: focus.length,
    sessionsToday: today.length,
    longestSeconds: longest,
    streak,
    daily,
  };
}

export async function getRecentActivity(
  userId: string,
  limit = 8,
): Promise<ActivityItem[]> {
  const [sessions, tasks] = await Promise.all([
    listSessions(userId, undefined, undefined).catch(() => [] as StudySession[]),
    listTasks(userId).catch(() => [] as Task[]),
  ]);
  const items: ActivityItem[] = [
    ...sessions
      .filter((s) => s.mode === 'focus')
      .map((s) => ({
        id: s.id,
        kind: 'session' as const,
        title: `جلسه‌ی مطالعه ${Math.round(s.duration_seconds / 60)} دقیقه‌ای`,
        at: s.ended_at,
      })),
    ...tasks
      .filter((t) => t.done)
      .map((t) => ({
        id: t.id,
        kind: 'task' as const,
        title: `وظیفه‌ی «${t.title}» انجام شد`,
        at: t.created_at,
      })),
  ];
  return items
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* وظایف                                                               */
/* ------------------------------------------------------------------ */

export async function listTasks(userId: string): Promise<Task[]> {
  if (isDemo) {
    const tasks = demoRead<Task[]>(`tasks_${userId}`, []);
    if (tasks.length === 0) {
      const seed: Task[] = [
        {
          id: uid(),
          user_id: userId,
          title: 'مرور فصل اول کتاب ریاضی',
          done: true,
          due_date: null,
          created_at: new Date().toISOString(),
        },
        {
          id: uid(),
          user_id: userId,
          title: 'حل ۲۰ تست زبان',
          done: false,
          due_date: null,
          created_at: new Date().toISOString(),
        },
      ];
      demoWrite(`tasks_${userId}`, seed);
      return seed;
    }
    return tasks;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Task[];
}

export async function addTask(userId: string, title: string): Promise<Task> {
  const task: Task = {
    id: uid(),
    user_id: userId,
    title: title.trim().slice(0, 200),
    done: false,
    due_date: null,
    created_at: new Date().toISOString(),
  };
  if (isDemo) {
    const tasks = demoRead<Task[]>(`tasks_${userId}`, []);
    tasks.unshift(task);
    demoWrite(`tasks_${userId}`, tasks);
    return task;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('tasks')
    .insert({ user_id: userId, title: task.title })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Task;
}

export async function toggleTask(
  userId: string,
  taskId: string,
  done: boolean,
): Promise<void> {
  if (isDemo) {
    const tasks = demoRead<Task[]>(`tasks_${userId}`, []).map((t) =>
      t.id === taskId ? { ...t, done } : t,
    );
    demoWrite(`tasks_${userId}`, tasks);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase
    .from('tasks')
    .update({ done })
    .eq('id', taskId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function updateTaskTitle(
  userId: string,
  taskId: string,
  title: string,
): Promise<void> {
  const clean = title.trim().slice(0, 200);
  if (!clean) throw new Error('عنوان وظیفه نمی‌تواند خالی باشد.');
  if (isDemo) {
    const tasks = demoRead<Task[]>(`tasks_${userId}`, []).map((t) =>
      t.id === taskId ? { ...t, title: clean } : t,
    );
    demoWrite(`tasks_${userId}`, tasks);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase
    .from('tasks')
    .update({ title: clean })
    .eq('id', taskId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  if (isDemo) {
    demoWrite(
      `tasks_${userId}`,
      demoRead<Task[]>(`tasks_${userId}`, []).filter((t) => t.id !== taskId),
    );
    return;
  }
  const supabase = createClient();
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* اتاق‌های گروهی                                                      */
/* ------------------------------------------------------------------ */

export async function listRooms(userId?: string): Promise<Room[]> {
  if (isDemo) {
    const rooms = seedDemoRooms();
    const memberships = demoRead<Record<string, string[]>>('memberships', {});
    return rooms.map((r) => ({
      ...r,
      is_member: userId ? (memberships[userId] ?? []).includes(r.id) : false,
    }));
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('rooms')
    .select('*, room_members(count)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  let memberRoomIds = new Set<string>();
  if (userId) {
    const { data: memberships } = await supabase
      .from('room_members')
      .select('room_id')
      .eq('user_id', userId);
    memberRoomIds = new Set((memberships ?? []).map((m) => m.room_id));
  }
  return ((data ?? []) as Array<Room & { room_members?: Array<{ count: number }> }>).map(
    (r) => ({
      ...r,
      member_count: r.room_members?.[0]?.count ?? 0,
      is_member: memberRoomIds.has(r.id),
    }),
  );
}

export async function getRoom(roomId: string, userId?: string): Promise<Room | null> {
  const rooms = await listRooms(userId);
  return rooms.find((r) => r.id === roomId) ?? null;
}

export interface CreateRoomInput {
  name: string;
  description: string;
  capacity: number;
  is_private: boolean;
  password?: string;
  environment: EnvironmentId;
}

export async function createRoom(
  userId: string,
  input: CreateRoomInput,
): Promise<Room> {
  if (isDemo) {
    const room: Room = {
      id: uid(),
      name: input.name.trim().slice(0, 80),
      description: input.description.trim().slice(0, 300),
      capacity: Math.min(50, Math.max(2, input.capacity)),
      is_private: input.is_private,
      owner_id: userId,
      environment: input.environment,
      created_at: new Date().toISOString(),
      member_count: 1,
      is_member: true as unknown as boolean,
    };
    const rooms = seedDemoRooms();
    rooms.unshift(room);
    demoWrite('rooms', rooms);
    const memberships = demoRead<Record<string, string[]>>('memberships', {});
    memberships[userId] = [...(memberships[userId] ?? []), room.id];
    demoWrite('memberships', memberships);
    return room;
  }
  // در حالت واقعی، ساخت اتاق از طریق API انجام می‌شود تا رمز اتاق خصوصی
  // سمت سرور هش شود و هرگز به فرانت‌اند نرسد.
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    content: JSON.stringify(input),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? 'ساخت اتاق ناموفق بود.');
  return body.room as Room;
}

export async function joinRoom(
  userId: string,
  roomId: string,
  password?: string,
): Promise<void> {
  if (isDemo) {
    const memberships = demoRead<Record<string, string[]>>('memberships', {});
    const mine = memberships[userId] ?? [];
    if (!mine.includes(roomId)) {
      memberships[userId] = [...mine, roomId];
      demoWrite('memberships', memberships);
    }
    return;
  }
  const res = await fetch('/api/rooms/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    content: JSON.stringify({ roomId, password }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? 'ورود به اتاق ناموفق بود.');
}

export async function leaveRoom(userId: string, roomId: string): Promise<void> {
  if (isDemo) {
    const memberships = demoRead<Record<string, string[]>>('memberships', {});
    memberships[userId] = (memberships[userId] ?? []).filter((id) => id !== roomId);
    demoWrite('memberships', memberships);
    return;
  }
  const supabase = createClient();
  const { error } = await supabase
    .from('room_members')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function listMembers(roomId: string): Promise<RoomMember[]> {
  if (isDemo) {
    const demoMembers: RoomMember[] = [
      {
        id: 'm1',
        room_id: roomId,
        user_id: 'demo-user-2',
        status: 'studying',
        display_name: 'سارا محمدی',
        avatar: 'sunset',
        last_seen: new Date().toISOString(),
      },
      {
        id: 'm2',
        room_id: roomId,
        user_id: 'demo-user-3',
        status: 'break',
        display_name: 'امیر رضایی',
        avatar: 'ocean',
        last_seen: new Date().toISOString(),
      },
      {
        id: 'm3',
        room_id: roomId,
        user_id: 'demo-user-4',
        status: 'studying',
        display_name: 'نگار کریمی',
        avatar: 'forest',
        last_seen: new Date().toISOString(),
      },
    ];
    return demoMembers;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('room_members')
    .select('*')
    .eq('room_id', roomId)
    .order('last_seen', { ascending: false });
  if (error) throw new Error(error.message);
  const members = (data ?? []) as RoomMember[];
  // نام و آواتار اعضا از جدول پروفایل‌ها
  const ids = members.map((m) => m.user_id);
  if (ids.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, avatar')
      .in('id', ids);
    const map = new Map(
      (profiles ?? []).map((p) => [p.id, p]),
    );
    members.forEach((m) => {
      const p = map.get(m.user_id);
      if (p) {
        m.display_name = p.display_name;
        m.avatar = p.avatar;
      }
    });
  }
  return members;
}

export async function updateMemberStatus(
  userId: string,
  roomId: string,
  status: 'studying' | 'break',
): Promise<void> {
  if (isDemo) return;
  const supabase = createClient();
  await supabase
    .from('room_members')
    .update({ status, last_seen: new Date().toISOString() })
    .eq('room_id', roomId)
    .eq('user_id', userId);
}

/* ------------------------------------------------------------------ */
/* چت گروهی                                                            */
/* ------------------------------------------------------------------ */

const BAD_WORDS = ['spam', 'توهین', 'فحش', 'testbadword'];

export function containsBadWords(text: string): boolean {
  const lower = text.toLowerCase();
  return BAD_WORDS.some((w) => lower.includes(w));
}

export async function listMessages(roomId: string, limit = 100): Promise<Message[]> {
  if (isDemo) {
    return seedDemoMessages(roomId).slice(-limit);
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  const messages = (data ?? []) as Message[];
  const ids = [...new Set(messages.map((m) => m.user_id))];
  if (ids.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, display_name, avatar')
      .in('id', ids);
    const map = new Map((profiles ?? []).map((p) => [p.id, p]));
    messages.forEach((m) => {
      const p = map.get(m.user_id);
      if (p) {
        m.display_name = p.display_name;
        m.avatar = p.avatar;
      }
    });
  }
  return messages;
}

export async function sendMessage(
  roomId: string,
  userId: string,
  content: string,
  displayName?: string,
  avatar?: string,
): Promise<Message> {
  const clean = body.trim().slice(0, 500);
  if (!clean) throw new Error('پیام خالی نمی‌تواند ارسال شود.');
  const flagged = containsBadWords(clean);
  const message: Message = {
    id: uid(),
    room_id: roomId,
    user_id: userId,
    content: clean,
    created_at: new Date().toISOString(),
    is_flagged: flagged,
    display_name: displayName,
    avatar,
  };
  if (isDemo) {
    const all = seedDemoMessages(roomId);
    all.push(message);
    demoWrite(`messages_${roomId}`, all);
    return message;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('messages')
    .insert({
      room_id: roomId,
      user_id: userId,
      content: clean,
      is_flagged: flagged,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return { ...(data as Message), display_name: displayName, avatar };
}

export async function deleteMessage(messageId: string): Promise<void> {
  if (isDemo) {
    // در حالت نمایشی، پیام را از همه‌ی اتاق‌ها حذف می‌کنیم
    const keys = Object.keys(localStorage).filter((k) =>
      k.startsWith('ravand_demo_messages_'),
    );
    keys.forEach((k) => {
      const list = demoRead<Message[]>(k.replace('ravand_demo_', ''), []);
      demoWrite(
        k.replace('ravand_demo_', ''),
        list.filter((m) => m.id !== messageId),
      );
    });
    return;
  }
  const supabase = createClient();
  const { error } = await supabase.from('messages').delete().eq('id', messageId);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* پروفایل و پیش‌تنظیم‌های صدا                                          */
/* ------------------------------------------------------------------ */

export async function getProfile(userId: string): Promise<Profile | null> {
  if (isDemo) {
    return demoRead<Profile | null>(`profile_${userId}`, null);
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Profile | null;
}

export async function upsertProfile(profile: Profile): Promise<Profile> {
  if (isDemo) {
    demoWrite(`profile_${profile.id}`, profile);
    return profile;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('profiles')
    .upsert({
      id: profile.id,
      display_name: profile.display_name,
      avatar: profile.avatar,
      daily_goal_minutes: profile.daily_goal_minutes,
      environment: profile.environment,
      sound_mix: profile.sound_mix,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Profile;
}

export async function listPresets(userId: string): Promise<SoundPreset[]> {
  if (isDemo) return demoRead<SoundPreset[]>(`presets_${userId}`, []);
  const supabase = createClient();
  const { data, error } = await supabase
    .from('sound_presets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SoundPreset[];
}

export async function savePreset(
  userId: string,
  name: string,
  mix: Partial<Record<SoundId, number>>,
): Promise<SoundPreset> {
  const preset: SoundPreset = {
    id: uid(),
    user_id: userId,
    name: name.trim().slice(0, 60),
    mix,
    created_at: new Date().toISOString(),
  };
  if (isDemo) {
    const list = demoRead<SoundPreset[]>(`presets_${userId}`, []);
    list.unshift(preset);
    demoWrite(`presets_${userId}`, list);
    return preset;
  }
  const supabase = createClient();
  const { data, error } = await supabase
    .from('sound_presets')
    .insert({ user_id: userId, name: preset.name, mix })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as SoundPreset;
}

export async function deletePreset(userId: string, presetId: string): Promise<void> {
  if (isDemo) {
    demoWrite(
      `presets_${userId}`,
      demoRead<SoundPreset[]>(`presets_${userId}`, []).filter((p) => p.id !== presetId),
    );
    return;
  }
  const supabase = createClient();
  const { error } = await supabase
    .from('sound_presets')
    .delete()
    .eq('id', presetId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** تعداد کاربران آنلاین (تقریبی در حالت نمایشی) */
export function demoOnlineCount(): number {
  const h = new Date().getHours();
  const base = 40 + Math.round(30 * Math.sin((h / 24) * Math.PI));
  return base + ((new Date().getMinutes() * 7) % 23);
}
