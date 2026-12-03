import {supabase} from '@/lib/supabase';

export const runtime = 'nodejs';
export const revalidate = 3600;

type RouteContext = {params: Promise<{slug: string}>};

export async function GET(_request: Request, {params}: RouteContext) {
  const {slug} = await params;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabase || !supabaseUrl) return new Response('Not found', {status: 404});

  const {data, error} = await supabase
    .from('events')
    .select('cover_image')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error || !data?.cover_image) {
    return new Response('Image not found', {status: 404});
  }

  let imageUrl: URL;
  let storageOrigin: string;
  try {
    imageUrl = new URL(data.cover_image);
    storageOrigin = new URL(supabaseUrl).origin;
  } catch {
    return new Response('Invalid image URL', {status: 404});
  }

  // Only proxy public files from this project's KOMSI media bucket.
  if (
    imageUrl.protocol !== 'https:' ||
    imageUrl.origin !== storageOrigin ||
    !imageUrl.pathname.startsWith('/storage/v1/object/public/komsi-media/')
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
