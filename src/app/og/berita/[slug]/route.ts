import {createElement} from 'react';
import {ImageResponse} from 'next/og';
import {supabase} from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

type RouteContext = {params: Promise<{slug: string}>};

const CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';
const MAX_SOURCE_IMAGE_BYTES = 8 * 1024 * 1024;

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
    const isKomsiStorage = !!supabaseOrigin &&
      url.origin === supabaseOrigin &&
      url.pathname.startsWith('/storage/v1/object/public/komsi-media/');
    const isKomsiCloudinary = url.hostname === 'res.cloudinary.com' &&
      url.port === '' &&
      url.pathname.startsWith('/duapdtk9y/image/upload/');
    return isKomsiStorage || isKomsiCloudinary;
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

    // Re-render the source as a real 1200x630 social card. This keeps the
    // binary dimensions aligned with og:image:width and og:image:height and
    // avoids passing oversized portrait/landscape originals to social crawlers.
    const imageDataUri = `data:${contentType};base64,${sourceBytes.toString('base64')}`;
    const rendered = new ImageResponse(
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            width: '1200px',
            height: '630px',
            overflow: 'hidden',
            backgroundColor: '#ffffff',
          },
        },
        createElement('img', {
          src: imageDataUri,
          alt: '',
          style: {
            width: '1200px',
            height: '630px',
            objectFit: 'cover',
          },
        }),
      ),
      {width: 1200, height: 630},
    );

    const imageBytes = Buffer.from(await rendered.arrayBuffer());
    const headers = new Headers({
      'Content-Type': 'image/png',
      'Content-Length': String(imageBytes.length),
      'Cache-Control': CACHE_CONTROL,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    });

    return new Response(headOnly ? null : imageBytes, {status: 200, headers});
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
