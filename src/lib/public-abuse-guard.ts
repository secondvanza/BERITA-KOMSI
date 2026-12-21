import { createHmac } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(req.url).origin; }
  catch { return false; }
}

// Use Vercel's forwarded address and HMAC it with a server-only secret.
// For X-Forwarded-For, use the rightmost hop supplied by the platform proxy.
export async function allowPublicSubmission(
  req: Request,
  scope: 'comments' | 'newsletter',
  limit: number,
  windowMs: number,
  admin: SupabaseClient,
  hashSecret: string,
): Promise<{ allowed: boolean; available: boolean }> {
  const address = req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  const ip = address.split(',').at(-1)?.trim().slice(0, 80) || 'unknown';
  const ipHash = createHmac('sha256', hashSecret).update(ip).digest('hex');
  const { data, error } = await admin.rpc('consume_public_submission_limit', {
    p_scope: scope,
    p_ip_hash: ipHash,
    p_limit: limit,
    p_window_seconds: Math.ceil(windowMs / 1000),
  });
  if (error || typeof data !== 'boolean') return { allowed: false, available: false };
  return { allowed: data, available: true };
}

export function validHoneypot(value: unknown): boolean {
  return typeof value === 'string' && value.trim() === '';
}

export async function readJsonWithinLimit(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; value: any } | { ok: false; reason: 'too_large' | 'invalid' }> {
  const declaredLength = Number(req.headers.get('content-length') || 0);
  if (declaredLength > maxBytes) return { ok: false, reason: 'too_large' };
  if (!req.body) return { ok: false, reason: 'invalid' };

  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return { ok: false, reason: 'too_large' };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, reason: 'invalid' };
  } finally {
    reader.releaseLock();
  }
}
