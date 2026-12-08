'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createClient } from './supabase/client';
import { isSupabaseConfigured } from './supabase/config';
import { getProfile, upsertProfile } from './data';
import type { Profile, User } from './types';
import { uid } from './utils';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signInGuest: () => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_USER_KEY = 'ravand_demo_user';

function defaultProfile(user: User): Profile {
  return {
    id: user.id,
    display_name: user.displayName,
    avatar: 'gold',
    daily_goal_minutes: 120,
    environment: 'modern',
    sound_mix: {},
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (u: User) => {
    try {
      let p = await getProfile(u.id);
      if (!p) {
        p = await upsertProfile(defaultProfile(u));
      }
      setProfile(p);
    } catch {
      setProfile(defaultProfile(u));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!isSupabaseConfigured) {
      // حالت نمایشی: کاربر مهمان از localStorage
      try {
        const raw = localStorage.getItem(DEMO_USER_KEY);
        if (raw) {
          const u = JSON.parse(raw) as User;
          setUser(u);
          loadProfile(u);
        }
      } catch {
        /* نادیده بگیر */
      }
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const supabase = createClient();
    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return;
      const sessionUser = data.session?.user;
      if (sessionUser) {
        const u: User = {
          id: sessionUser.id,
          email: sessionUser.email ?? '',
          displayName:
            (sessionUser.user_metadata?.display_name as string) ?? 'کاربر روند',
        };
        setUser(u);
        await loadProfile(u);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (cancelled) return;
        const sessionUser = session?.user;
        if (sessionUser) {
          const u: User = {
            id: sessionUser.id,
            email: sessionUser.email ?? '',
            displayName:
              (sessionUser.user_metadata?.display_name as string) ?? 'کاربر روند',
          };
          setUser(u);
          await loadProfile(u);
        } else {
          setUser(null);
          setProfile(null);
        }
        setLoading(false);
      },
    );

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      // حالت نمایشی: ورود با هر ایمیل/رمز معتبر
      const u: User = {
        id: `demo-${email.replace(/[^a-z0-9]/gi, '').slice(0, 12) || uid().slice(0, 8)}`,
        email,
        displayName: email.split('@')[0] || 'کاربر روند',
      };
      localStorage.setItem(DEMO_USER_KEY, JSON.stringify(u));
      setUser(u);
      await loadProfile(u);
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  }, [loadProfile]);

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      if (!isSupabaseConfigured) {
        const u: User = {
          id: `demo-${email.replace(/[^a-z0-9]/gi, '').slice(0, 12) || uid().slice(0, 8)}`,
          email,
          displayName: name,
        };
        localStorage.setItem(DEMO_USER_KEY, JSON.stringify(u));
        setUser(u);
        await loadProfile(u);
        return true;
      }
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      });
      if (error) throw new Error(error.message);
      // اگر تأیید ایمیل فعال باشد، session برنمی‌گردد
      return Boolean(data.session);
    },
    [loadProfile],
  );

  const signInGuest = useCallback(() => {
    const u: User = {
      id: `guest-${uid().slice(0, 8)}`,
      email: 'guest@ravand.local',
      displayName: 'مهمان روند',
    };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(u));
    setUser(u);
    loadProfile(u);
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      const supabase = createClient();
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem(DEMO_USER_KEY);
    }
    setUser(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user);
  }, [user, loadProfile]);

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!user) return;
      const next: Profile = {
        ...(profile ?? defaultProfile(user)),
        ...patch,
        id: user.id,
      };
      const saved = await upsertProfile(next);
      setProfile(saved);
    },
    [user, profile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      isDemo: !isSupabaseConfigured,
      signIn,
      signUp,
      signInGuest,
      signOut,
      refreshProfile,
      updateProfile,
    }),
    [user, profile, loading, signIn, signUp, signInGuest, signOut, refreshProfile, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth باید داخل AuthProvider استفاده شود.');
  return ctx;
}
