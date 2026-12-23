import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { allowPublicSubmission, isSameOrigin, readJsonWithinLimit, validHoneypot } from '@/lib/public-abuse-guard';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  if (!req.headers.get('content-type')?.includes('application/json')) {
    return NextResponse.json({ error: 'Format permintaan tidak didukung.' }, { status: 415 });
  }
  const parsed = await readJsonWithinLimit(req, 4096);
  if (!parsed.ok && parsed.reason === 'too_large') return NextResponse.json({ error: 'Permintaan terlalu besar.' }, { status: 413 });
  if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) return NextResponse.json({ error: 'Data komentar tidak valid.' }, { status: 400 });
  const body = parsed.value;
  if (!validHoneypot(body.website)) return NextResponse.json({ ok: true });
  const startedAt = Number(body.started_at);
  if (!Number.isFinite(startedAt) || Date.now() - startedAt < 2500 || Date.now() - startedAt > 86400000) {
    return NextResponse.json({ error: 'Silakan tunggu sebentar sebelum mengirim komentar.' }, { status: 400 });
  }

  const articleId = typeof body.article_id === 'string' ? body.article_id : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const comment = typeof body.body === 'string' ? body.body.trim() : '';
  if (!UUID_PATTERN.test(articleId)) return NextResponse.json({ error: 'Berita tidak valid.' }, { status: 400 });
  if (!name || name.length > 100 || !email || email.length > 254 || !EMAIL_PATTERN.test(email) || comment.length < 3 || comment.length > 1500) {
    return NextResponse.json({ error: 'Nama, alamat email, dan komentar wajib diisi dengan benar.' }, { status: 400 });
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: 'Alamat email tidak valid.' }, { status: 400 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: 'Layanan komentar belum tersedia.' }, { status: 503 });
  // Public comments use narrowly-scoped database RPCs; no service-role secret is needed here.
  const publicClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const rateLimit = await allowPublicSubmission(req, 'comments', 5, 10 * 60 * 1000, publicClient, anonKey);
  if (!rateLimit.available) return NextResponse.json({ error: 'Layanan perlindungan formulir sedang tidak tersedia.' }, { status: 503 });
  if (!rateLimit.allowed) return NextResponse.json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa saat.' }, { status: 429 });

  const { error } = await publicClient.rpc('submit_public_article_comment', {
    p_article_id: articleId,
    p_name: name,
    p_email: email,
    p_body: comment,
  });
  if (error) return NextResponse.json({ error: 'Komentar belum dapat dikirim. Silakan coba lagi.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
