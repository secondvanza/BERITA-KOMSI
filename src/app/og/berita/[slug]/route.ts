import {supabase} from '@/lib/supabase';

export const runtime = 'nodejs';
// Always resolve the current article image. The public CDN cache is controlled
// explicitly below; Next must not pin an old response to the slug-only route.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

type RouteContext = {params: Promise<{slug: string}>};

const CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';

async function serveImage(request: Request, {params}: RouteContext, headOnly = false) {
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
  const isKomsiStorage = imageUrl.protocol === 'https:' && !!supabaseOrigin &&
    imageUrl.origin === supabaseOrigin &&
    imageUrl.pathname.startsWith('/storage/v1/object/public/komsi-media/');
  const isKomsiCloudinary = imageUrl.protocol === 'https:' &&
    imageUrl.hostname === 'res.cloudinary.com' &&
    imageUrl.pathname.startsWith('/duapdtk9y/image/upload/');

  if (!isKomsiStorage && !isKomsiCloudinary) {
    return new Response('Unsupported image source', {status: 404, headers: {'Cache-Control': 'no-store'}});
  }

  try {
    const upstream = await fetch(imageUrl.toString(), {
      // Prefer universally supported formats; do not request AVIF for social crawlers.
      headers: {Accept: 'image/jpeg,image/png,image/webp,image/gif;q=0.8,*/*;q=0.5'},
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
      cache: 'no-store',
    });
    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const supportedType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType);
    if (!upstream.ok || !upstream.body || !supportedType) {
      await upstream.body?.cancel();
      return new Response('Image unavailable', {status: 502, headers: {'Cache-Control': 'no-store'}});
    }

    const headers = new Headers({
      'Content-Type': contentType,
      'Cache-Control': CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    });
    const length = upstream.headers.get('content-length');
    if (length) headers.set('Content-Length', length);

    if (headOnly) {
      await upstream.body.cancel();
      return new Response(null, {status: 200, headers});
    }
    return new Response(upstream.body, {status: 200, headers});
  } catch {
    return new Response('Image fetch failed', {status: 502, headers: {'Cache-Control': 'no-store'}});
  }
}

export async function GET(request: Request, context: RouteContext) {
  return serveImage(request, context);
}

export async function HEAD(request: Request, context: RouteContext) {
  return serveImage(request, context, true);
}
