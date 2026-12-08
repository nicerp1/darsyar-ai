import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { z } from 'zod';

const joinSchema = z.object({
  room_id: z.string().uuid(),
  user_id: z.string().uuid(),
  password: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const body = await req.json();
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'اطلاعات نامعتبر است' }, { status: 400 });
  }
  const { room_id, user_id, password } = parsed.data;

  // fetch room
  const { data: room, error: roomErr } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', room_id)
    .single();
  if (roomErr || !room) {
    return NextResponse.json({ error: 'اتاق یافت نشد' }, { status: 404 });
  }

  // private room password check
  if (!room.is_public) {
    const provided = password ?? '';
    const encoder = new TextEncoder();
    const data = encoder.encode(provided + '|' + room.owner_id);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const providedHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    if (providedHash !== room.password_hash) {
      return NextResponse.json({ error: 'رمز اشتباه است' }, { status: 403 });
    }
  }

  // capacity check
  const { count } = await supabase
    .from('room_members')
    .select('*', { count: 'exact', head: true })
    .eq('room_id', room_id);
  if (count != null && count >= room.capacity) {
    return NextResponse.json({ error: 'اتاق پر است' }, { status: 403 });
  }

  // prevent duplicate membership
  const { data: existing } = await supabase
    .from('room_members')
    .select('*')
    .eq('room_id', room_id)
    .eq('user_id', user_id)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ error: 'قبلاً در این اتاق وارد شده‌اید' }, { status: 409 });
  }

  // fetch user profile for member info
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar')
    .eq('id', user_id)
    .single();

  const { data, error } = await supabase
    .from('room_members')
    .insert({
      room_id,
      user_id,
      user_name: profile?.display_name ?? 'کاربر',
      user_avatar: profile?.avatar ?? 'gold',
      status: 'studying',
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // increment member count
  await supabase
    .from('rooms')
    .update({ member_count: (room.member_count ?? 0) + 1 })
    .eq('id', room_id);

  return NextResponse.json(data, { status: 201 });
}
