import sharp from 'sharp';
import {supabase} from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

type RouteContext = {params: Promise<{slug: string}>};

const CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';
const MAX_SOURCE_IMAGE_BYTES = 8 * 1024 * 1024;
// Meta's WhatsApp link-preview guidance asks for og:image below 600 KB.
// Keep a margin so CDN/proxy variations cannot push the response over it.
const MAX_SOCIAL_IMAGE_BYTES = 580 * 1024;

async function serveImage(_request: Request, {params}: RouteContext, headOnly = false) {
  const {slug} = await params;
  if (!supabase) return new Response('Service unavailable', {status: 503});

  const {data, error} = await supabase
    .from('articles')
    .select('featured_image,published_at')
    .eq('slug', slug)
    .eq('status', 'published')
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data?.featured_image) {
    return new Response('Image not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
  }

  let imageUrl: URL;
  try { imageUrl = new URL(data.featured_image); }
  catch { return new Response('Invalid image URL', {status: 404, headers: {'Cache-Control': 'no-store'}}); }

  const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
    ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : null;
  const isAllowedImageUrl = (url: URL) => {
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    // Accept public buckets belonging to this exact Supabase project. The
    // media library currently uses "komsi-media", but older/imported content
    // may reference another public bucket in the same project.
    const isKomsiStorage = !!supabaseOrigin &&
      url.origin === supabaseOrigin &&
      /^\/storage\/v1\/object\/public\/[A-Za-z0-9_-]+\//.test(url.pathname);
    // Cloudinary URLs are public image assets. Validate the Cloudinary host,
    // cloud-name path segment, and upload endpoint instead of hard-coding one
    // account so articles migrated from another KOMSI media workspace work too.
    const isKomsiCloudinary = url.hostname === 'res.cloudinary.com' &&
      url.port === '' &&
      /^\/[A-Za-z0-9_-]+\/image\/upload\//.test(url.pathname);
    // YouTube thumbnails are valid article featured images too. Allow only
    // the official thumbnail host and a strict video-ID/thumbnail filename.
    const isYouTubeThumbnail = url.hostname === 'img.youtube.com' &&
      url.port === '' &&
      /^\/vi\/[A-Za-z0-9_-]{11}\/(?:default|mqdefault|hqdefault|sddefault|maxresdefault)\.jpg$/.test(url.pathname);
    return isKomsiStorage || isKomsiCloudinary || isYouTubeThumbnail;
  };

  if (!isAllowedImageUrl(imageUrl)) {
    return new Response('Unsupported image source', {status: 404, headers: {'Cache-Control': 'no-store'}});
  }

  try {
    let currentUrl = imageUrl;
    let upstream: Response | null = null;
    const redirectStatuses = new Set([301, 302, 303, 307, 308]);

    for (let redirectCount = 0; redirectCount <= 3; redirectCount += 1) {
      if (!isAllowedImageUrl(currentUrl)) {
        return new Response('Unsupported image redirect', {status: 404, headers: {'Cache-Control': 'no-store'}});
      }

      upstream = await fetch(currentUrl.toString(), {
        headers: {Accept: 'image/jpeg,image/png,image/webp,image/gif;q=0.8,*/*;q=0.5'},
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
        cache: 'no-store',
      });

      if (!redirectStatuses.has(upstream.status)) break;

      const location = upstream.headers.get('location');
      await upstream.body?.cancel();
      if (!location || redirectCount === 3) {
        return new Response('Image redirect unavailable', {status: 502, headers: {'Cache-Control': 'no-store'}});
      }

      try {
        currentUrl = new URL(location, currentUrl);
      } catch {
        return new Response('Invalid image redirect', {status: 502, headers: {'Cache-Control': 'no-store'}});
      }
    }

    if (!upstream) {
      return new Response('Image unavailable', {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const supportedType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType);
    if (!upstream.ok || !upstream.body || !supportedType) {
      await upstream.body?.cancel();
      return new Response('Image unavailable', {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    const sourceBytes = Buffer.from(await upstream.arrayBuffer());
    if (sourceBytes.length === 0 || sourceBytes.length > MAX_SOURCE_IMAGE_BYTES) {
      return new Response('Image size is not supported', {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    // Convert every source (Cloudinary or Supabase Storage) to a standard,
    // progressive JPEG. Re-encode at progressively lower quality until the
    // final file is safely below WhatsApp's documented 600 KB threshold.
    let imageBytes: Buffer | null = null;
    for (const quality of [82, 76, 70, 64, 58, 52]) {
      const candidate = await sharp(sourceBytes, {limitInputPixels: 40_000_000})
        .rotate()
        .resize(1200, 630, {fit: 'cover', position: 'attention', withoutEnlargement: true})
        .jpeg({quality, progressive: true, mozjpeg: true})
        .toBuffer();
      if (candidate.length <= MAX_SOCIAL_IMAGE_BYTES) {
        imageBytes = candidate;
        break;
      }
    }

    // Extremely detailed photographs can still be large. Reduce dimensions
    // only as a last resort, retaining the same 1.91:1 preview shape.
    if (!imageBytes) {
      const candidate = await sharp(sourceBytes, {limitInputPixels: 40_000_000})
        .rotate()
        .resize(960, 504, {fit: 'cover', position: 'attention', withoutEnlargement: true})
        .jpeg({quality: 58, progressive: true, mozjpeg: true})
        .toBuffer();
      if (candidate.length <= MAX_SOCIAL_IMAGE_BYTES) imageBytes = candidate;
    }

    if (!imageBytes) {
      return new Response('Unable to compress social image', {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    const headers = new Headers({
      'Content-Type': 'image/jpeg',
      'Content-Length': String(imageBytes.length),
      'Cache-Control': CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline; filename="komsi-social-preview.jpg"',
    });

    const responseBody = headOnly ? null : new Uint8Array(imageBytes.length);
    if (responseBody) responseBody.set(imageBytes);
    return new Response(responseBody, {status: 200, headers});
  } catch {
    return new Response('Image render failed', {status: 502, headers: {'Cache-Control': 'no-store'}});
  }
}

export async function GET(request: Request, context: RouteContext) {
  return serveImage(request, context);
}

export async function HEAD(request: Request, context: RouteContext) {
  return serveImage(request, context, true);
}
