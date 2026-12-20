import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { allowPublicSubmission, isSameOrigin, validHoneypot } from '@/lib/public-abuse-guard';

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  if (!req.headers.get('content-type')?.includes('application/json')) {
    return NextResponse.json({ error: 'Format permintaan tidak didukung.' }, { status: 415 });
  }
  const length = Number(req.headers.get('content-length') || 0);
  if (length > 2048) return NextResponse.json({ error: 'Permintaan terlalu besar.' }, { status: 413 });

  const body = await req.json().catch(() => null);
  if (!body || !validHoneypot(body.website)) return NextResponse.json({ ok: true });
  const startedAt = Number(body.started_at);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < 2500 || Date.now() - startedAt > 86400000) {
    return NextResponse.json({ error: 'Silakan coba kembali.' }, { status: 400 });
  }
  if (!allowPublicSubmission(req, 'newsletter', 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa saat.' }, { status: 429 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return NextResponse.json({ error: 'Alamat email tidak valid.' }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return NextResponse.json({ error: 'Layanan belum dikonfigurasi.' }, { status: 503 });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.from('newsletter_subscribers').insert({ email, is_active: true });
  if (error && error.code !== '23505') {
    return NextResponse.json({ error: 'Pendaftaran belum dapat diproses.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
