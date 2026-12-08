/** تایپ‌های اصلی پلتفرم RAVAND STUDY ROOM */

export type EnvironmentId =
  | 'modern'
  | 'library'
  | 'cafe'
  | 'forest'
  | 'rainy';

export type SoundId =
  | 'rain'
  | 'forest'
  | 'birds'
  | 'cafe'
  | 'wind'
  | 'fireplace'
  | 'music';

export type MemberStatus = 'studying' | 'break';

export interface User {
  id: string;
  email: string;
  displayName: string;
}

export interface Profile {
  id: string;
  display_name: string;
  avatar: string;
  daily_goal_minutes: number;
  environment: EnvironmentId;
  sound_mix: Partial<Record<SoundId, number>>;
  created_at?: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  room_id: string | null;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  mode: 'focus' | 'break';
  environment: EnvironmentId | string;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  done: boolean;
  due_date: string | null;
  created_at: string;
}

export interface Room {
  id: string;
  name: string;
  description: string;
  capacity: number;
  is_private: boolean;
  is_public: boolean;
  owner_id: string;
  owner_name: string;
  owner_avatar: string;
  member_count?: number;
  environment: EnvironmentId;
  status?: 'studying' | 'break';
  created_at: string;
}

export interface RoomMember {
  id: string;
  room_id: string;
  user_id: string;
  status: MemberStatus;
  display_name?: string;
  avatar?: string;
  last_seen: string;
}

export interface Message {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name?: string;
  sender_avatar?: string;
  content: string;
  created_at: string;
  is_flagged?: boolean;
}

export interface SoundPreset {
  id: string;
  user_id: string;
  name: string;
  mix: Partial<Record<SoundId, number>>;
  created_at?: string;
}

export interface DayStat {
  date: string; // YYYY-MM-DD
  minutes: number;
}

export interface ActivityItem {
  id: string;
  kind: 'session' | 'task';
  title: string;
  at: string;
}
