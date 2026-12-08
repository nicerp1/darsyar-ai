'use client';

import { motion } from 'framer-motion';
import {
  Edit,
  Image as ImageIcon,
  Lock,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { ENVIRONMENT_NAMES, toFaDigits } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  SectionTitle,
} from '@/components/ui';
import { Avatar, AvatarPicker } from '@/components/Avatar';

export default function ProfilePage() {
  const { user, profile, updateProfile, refreshProfile, signOut } = useAuth();
  const { environment, threeEnabled, quality, masterVolume } = useAppStore();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile?.display_name ?? '');
  const [openAvatar, setOpenAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!user || !profile) return null;

  const handleSaveName = async () => {
    const name = nameInput.trim();
    if (!name) return;
    setSaving(true);
    try {
      await updateProfile({ display_name: name });
      setEditingName(false);
      await refreshProfile();
    } catch {
      // handled by store
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionTitle
        icon={UserIcon}
        title="پروفایل شما"
        subtitle="مدیریت حساب کاربری و تنظیمات شخصی"
      />

      {/* کارت پروفایل */}
      <Card className="max-w-2xl">
        <div className="flex flex-col lg:flex-row lg:items-start gap-6 p-6">
          <div className="flex flex-col items-center gap-4 lg:items-start">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-[0_8px_24px_rgba(217,169,79,0.35)]">
              {profile.display_name?.[0]?.toUpperCase() ?? 'ر'}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-ivory-50">
                {profile.display_name}
              </span>
              {editingName ? (
                <>
                  <Input
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-40 text-sm border-none bg-transparent focus:ring-0"
                  />
                  <Button
                    size="sm"
                    onClick={handleSaveName}
                    loading={saving}
                    className="h-8 px-3"
                  >
                    ذخیره
                  </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNameInput(profile.display_name);
                    setEditingName(true);
                  }}
                >
                  <Edit className="h-4 w-4 mr-1.5" />
                  ویرایش نام
                </Button>
              )}
            </div>
            <p className="text-xs text-ivory-500">{user.email}</p>
            <Badge tone="blue">
              {user.id.slice(0, 8)}…
            </Badge>
          </div>

          <div className="flex-1 space-y-4 lg:pl-8 border-l border-white/8 lg:border-t-0 lg:border-l">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
                <p className="text-xs font-medium text-ivory-500">محیط انتخابی</p>
                <p className="mt-1 text-sm font-medium text-ivory-100">
                  {ENVIRONMENT_NAMES[environment as keyof typeof ENVIRONMENT_NAMES] || environment}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
                <p className="text-xs font-medium text-ivory-500">محیط سه‌بعدی</p>
                <p className="mt-1 text-sm font-medium text-ivory-100">
                  {threeEnabled ? 'فعال' : 'غیرفعال'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
                <p className="text-xs font-medium text-ivory-500">کیفیت رندر</p>
                <p className="mt-1 text-sm font-medium text-ivory-100">
                  {quality === 'high' ? 'بالا' : 'کم'}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/4 p-4">
                <p className="text-xs font-medium text-ivory-500">صدای اصلی</p>
                <p className="mt-1 text-sm font-medium text-ivory-100">
                  {toFaDigits(Math.round(masterVolume * 100))}%
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/4 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-ivory-300">تغییر آواتار</span>
                <Button size="sm" onClick={() => setOpenAvatar(true)} aria-label="تغییر آواتار">
                  انتخاب
                </Button>
              </div>
              <AvatarPicker value={profile.avatar} onChange={async (id) => {
                await updateProfile({ avatar: id }).catch(() => undefined);
                setOpenAvatar(false);
              }} />
            </div>

            <div className="pt-4 border-t border-white/8 flex items-center gap-3">
              <Badge tone="gray">
                عضویت: {/* date from profile */}
                جدید
              </Badge>
              <button
                onClick={signOut}
                className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/4 px-3 py-2 text-sm font-medium text-ivory-300 hover:bg-white/8 hover:text-white transition"
              >
                <LogOut className="h-4 w-4" />
                خروج از حساب
              </button>
            </div>
          </div>
        </div>
      </Card>

      <Modal open={openAvatar} onClose={() => setOpenAvatar(false)} title="انتخاب آواتار">
        <AvatarPicker value={profile.avatar} onChange={async (id) => {
          await updateProfile({ avatar: id }).catch(() => undefined);
          setOpenAvatar(false);
        }} />
      </Modal>
    </div>
  );
}

