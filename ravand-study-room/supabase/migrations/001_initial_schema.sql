-- ============================================================
-- RAVAND STUDY ROOM — Initial Database Schema
-- ============================================================
-- Apply this migration in your Supabase project (SQL Editor).
-- Then enable Realtime for the tables you need live updates on.

-- Enable extensions
create extension if not exists pgcrypto;

-- ============================================================
-- profiles
-- ============================================================
create table profiles (
  id uuid references auth.users not null primary key,
  display_name text not null default 'کاربر روند',
  avatar text not null default 'gold',
  daily_goal_minutes integer not null default 120,
  environment text not null default 'modern',
  sound_mix jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- study_sessions
-- ============================================================
create table study_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  room_id uuid references rooms, -- nullable for personal sessions
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_seconds integer not null,
  mode text not null default 'focus',
  environment text not null default 'modern',
  created_at timestamptz not null default now()
);

create index study_sessions_user_id_idx on study_sessions(user_id);
create index study_sessions_started_at_idx on study_sessions(started_at);

-- ============================================================
-- tasks
-- ============================================================
create table tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_user_id_idx on tasks(user_id);

-- ============================================================
-- rooms
-- ============================================================
create table rooms (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  capacity integer not null default 4,
  is_public boolean not null default true,
  password_hash text, -- null for public rooms
  owner_id uuid references auth.users not null,
  owner_name text not null,
  owner_avatar text not null default 'gold',
  member_count integer not null default 1,
  created_at timestamptz not null default now()
);

create index rooms_owner_id_idx on rooms(owner_id);
create index rooms_is_public_idx on rooms(is_public);

-- ============================================================
-- room_members
-- ============================================================
create table room_members (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references rooms not null,
  user_id uuid references auth.users not null,
  user_name text not null,
  user_avatar text not null default 'gold',
  status text not null default 'studying', -- studying | break
  joined_at timestamptz not null default now(),
  unique(room_id, user_id)
);

create index room_members_room_id_idx on room_members(room_id);
create index room_members_user_id_idx on room_members(user_id);

-- ============================================================
-- messages
-- ============================================================
create table messages (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references rooms not null,
  sender_id uuid references auth.users not null,
  sender_name text not null,
  sender_avatar text not null default 'gold',
  content text not null,
  created_at timestamptz not null default now()
);

create index messages_room_id_idx on messages(room_id);
create index messages_created_at_idx on messages(created_at);

-- ============================================================
-- sound_presets
-- ============================================================
create table sound_presets (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  name text not null,
  mix jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index sound_presets_user_id_idx on sound_presets(user_id);

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
alter table profiles enable row level security;
alter table study_sessions enable row level security;
alter table tasks enable row level security;
alter table rooms enable row level security;
alter table room_members enable row level security;
alter table messages enable row level security;
alter table sound_presets enable row level security;

-- profiles: users can read own, upsert own
create policy "profiles_select_own" on profiles
  for select using (auth.uid() = id);
create policy "profiles_upsert_own" on profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on profiles
  for update using (auth.uid() = id);

-- study_sessions: users can read/insert own
create policy "sessions_select_own" on study_sessions
  for select using (auth.uid() = user_id);
create policy "sessions_insert_own" on study_sessions
  for insert with check (auth.uid() = user_id);

-- tasks: full CRUD for owner
create policy "tasks_select_own" on tasks for select using (auth.uid() = user_id);
create policy "tasks_insert_own" on tasks for insert with check (auth.uid() = user_id);
create policy "tasks_update_own" on tasks for update using (auth.uid() = user_id);
create policy "tasks_delete_own" on tasks for delete using (auth.uid() = user_id);

-- rooms: public read, owner manages
create policy "rooms_select_public" on rooms
  for select using (is_public = true);
create policy "rooms_select_owner" on rooms
  for select using (auth.uid() = owner_id);
create policy "rooms_insert_owner" on rooms
  for insert with check (auth.uid() = owner_id);
create policy "rooms_update_owner" on rooms
  for update using (auth.uid() = owner_id);
create policy "rooms_delete_owner" on rooms
  for delete using (auth.uid() = owner_id);

-- room_members: members read, insert when joining, leave/delete own
create policy "members_select_room" on room_members
  for select using (
    exists (select 1 from rooms where id = room_id and (is_public = true or owner_id = auth.uid()))
    or exists (select 1 from room_members rm2 where rm2.room_id = room_members.room_id and rm2.user_id = auth.uid())
  );
create policy "members_insert_join" on room_members
  for insert with check (auth.uid() = user_id);
create policy "members_update_own" on room_members
  for update using (auth.uid() = user_id);
create policy "members_delete_own" on room_members
  for delete using (auth.uid() = user_id);

-- messages: room members read, sender insert, moderation delete
create policy "messages_select_room" on messages
  for select using (
    exists (select 1 from rooms where id = room_id and is_public = true)
    or exists (select 1 from room_members where room_id = messages.room_id and user_id = auth.uid())
  );
create policy "messages_insert_send" on messages
  for insert with check (auth.uid() = sender_id);
create policy "messages_delete_own" on messages
  for delete using (auth.uid() = sender_id);

-- sound_presets: owner CRUD
create policy "presets_select_own" on sound_presets for select using (auth.uid() = user_id);
create policy "presets_insert_own" on sound_presets for insert with check (auth.uid() = user_id);
create policy "presets_update_own" on sound_presets for update using (auth.uid() = user_id);
create policy "presets_delete_own" on sound_presets for delete using (auth.uid() = user_id);

-- ============================================================
-- Realtime (optional — enable in Supabase Dashboard > Realtime)
-- ============================================================
-- alter publication supabase_realtime add table profiles, rooms, room_members, messages;
