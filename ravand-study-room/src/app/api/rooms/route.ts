import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { z } from 'zod';

const createRoomSchema = z.object({
  name: z.string().min(2).max(60),
  capacity: z.number().int().min(1).max(50).default(4),
  is_public: z.boolean().default(true),
  password: z.string().max(64).optional().nullable(),
  owner_id: z.string().uuid(),
  owner_name: z.string().max(60),
  owner_avatar: z.string().max(30).default('gold'),
});

export async function GET() {
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const { data, error } = await supabase
    .from('rooms')
    .select('*, room_members(count)')
    .eq('is_public', true)
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(req: Request) {
  const supabase = createAdminClient();
  if (!supabase) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
  const body = await req.json();
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'اطلاعات نامعتبر است' }, { status: 400 });
  }
  const { name, capacity, is_public, password, owner_id, owner_name, owner_avatar } =
    parsed.data;

  // hash password if provided (server-side only)
  let passwordHash: string | null = null;
  if (password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + '|' + owner_id);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    passwordHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  const { data, error } = await supabase
    .from('rooms')
    .insert({
      name,
      capacity,
      is_public,
      password_hash: passwordHash,
      owner_id,
      owner_name,
      owner_avatar,
      member_count: 1,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // add owner as member
  await supabase.from('room_members').insert({
    room_id: data.id,
    user_id: owner_id,
    user_name: owner_name,
    user_avatar: owner_avatar,
    status: 'studying',
  });

  return NextResponse.json(data, { status: 201 });
}
