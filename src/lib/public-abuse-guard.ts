type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(req.url).origin; }
  catch { return false; }
}

// Best-effort per-instance throttling. Use platform-provided client IP headers;
// durable cross-instance rate limiting should be added with an external store
// before the public forms become a high-volume target.
export function allowPublicSubmission(req: Request, scope: string, limit: number, windowMs: number): boolean {
  const forwarded = req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  const ip = forwarded.split(',')[0].trim().slice(0, 80) || 'unknown';
  const key = scope + ':' + ip;
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

export function validHoneypot(value: unknown): boolean {
  return typeof value === 'string' && value.trim() === '';
}
