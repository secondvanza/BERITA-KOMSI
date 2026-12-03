import {supabase} from '@/lib/supabase';

export const runtime = 'nodejs';
export const revalidate = 3600;

type RouteContext = {params: Promise<{slug: string}>};

export async function GET(_request: Request, {params}: RouteContext) {
  const {slug} = await params;
  if (!supabase) return new Response('Not found', {status: 404});

  const {data, error} = await supabase
    .from('articles')
    .select('featured_image,published_at')
    .eq('slug', slug)
    .eq('status', 'published')
    .not('published_at', 'is', null)
    .lte('published_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data?.featured_image) {
    return new Response('Image not found', {status: 404});
  }

  let imageUrl: URL;
  try {
    imageUrl = new URL(data.featured_image);
  } catch {
    return new Response('Invalid image URL', {status: 404});
  }

  // Only proxy images stored in this project's Cloudinary account.
  if (
    imageUrl.protocol !== 'https:' ||
    imageUrl.hostname !== 'res.cloudinary.com' ||
    !imageUrl.pathname.startsWith('/duapdtk9y/image/upload/')
  ) {
    return new Response('Unsupported image source', {status: 404});
  }

  try {
    const upstream = await fetch(imageUrl.toString(), {
      headers: {Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8'},
      signal: AbortSignal.timeout(10000),
    });

    const contentType = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !upstream.body || !contentType.toLowerCase().startsWith('image/')) {
      return new Response('Image unavailable', {status: 502});
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Image fetch failed', {status: 502});
  }
}
