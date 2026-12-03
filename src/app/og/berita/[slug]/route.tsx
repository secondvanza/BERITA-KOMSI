import {ImageResponse} from 'next/og';
import {supabase} from '@/lib/supabase';

export const runtime = 'edge';
export const revalidate = 3600;

type RouteContext = {params: Promise<{slug: string}>};

async function loadImageData(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : null;
    const allowedStorage = parsed.protocol === 'https:' &&
      !!supabaseOrigin &&
      parsed.origin === supabaseOrigin &&
      parsed.pathname.startsWith('/storage/v1/object/public/komsi-media/');
    const allowedCloudinary = parsed.protocol === 'https:' &&
      parsed.hostname === 'res.cloudinary.com' &&
      parsed.pathname.startsWith('/duapdtk9y/image/upload/');
    if (!allowedStorage && !allowedCloudinary) return null;

    const response = await fetch(parsed.toString(), {
      headers: {Accept: 'image/jpeg,image/png,image/webp,image/*;q=0.8'},
      signal: AbortSignal.timeout(7000),
    });
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !type.toLowerCase().startsWith('image/')) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) return null;

    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return 'data:' + type + ';base64,' + btoa(binary);
  } catch {
    return null;
  }
}

export async function GET(_request: Request, {params}: RouteContext) {
  const {slug} = await params;
  let title = 'KOMSI NEWS';
  let excerpt = 'Harmonis • Kritis • Kreatif';
  let imageSrc: string | null = null;

  if (supabase) {
    const {data} = await supabase
      .from('articles')
      .select('title,excerpt,featured_image,published_at')
      .eq('slug', slug)
      .eq('status', 'published')
      .not('published_at', 'is', null)
      .lte('published_at', new Date().toISOString())
      .maybeSingle();

    if (!data) return new Response('Article not found', {status: 404});
    title = data.title || title;
    excerpt = data.excerpt || 'Berita dan informasi terbaru dari KOMSI';
    imageSrc = await loadImageData(data.featured_image);
  } else {
    return new Response('Service unavailable', {status: 503});
  }

  return new ImageResponse(
    <div style={{width:'1200px',height:'630px',display:'flex',position:'relative',background:'#111827',color:'#fff',fontFamily:'Arial',overflow:'hidden'}}>
      {imageSrc ? <img src={imageSrc} style={{position:'absolute',inset:0,width:'1200px',height:'630px',objectFit:'cover'}} /> : null}
      <div style={{position:'absolute',inset:0,display:'flex',background:imageSrc?'linear-gradient(90deg,rgba(0,0,0,.92) 0%,rgba(0,0,0,.72) 55%,rgba(0,0,0,.18) 100%)':'linear-gradient(135deg,#111827 0%,#252525 60%,#7f1d1d 100%)'}} />
      <div style={{position:'relative',display:'flex',flexDirection:'column',justifyContent:'space-between',padding:'62px 72px',width:'100%',height:'100%'}}>
        <div style={{display:'flex',alignItems:'center',gap:16}}>
          <div style={{width:58,height:58,borderRadius:999,background:'#b91c2c',display:'flex',alignItems:'center',justifyContent:'center',fontSize:25,fontWeight:800}}>K</div>
          <div style={{display:'flex',flexDirection:'column'}}>
            <div style={{fontSize:27,fontWeight:800,letterSpacing:2}}>KOMSI NEWS</div>
            <div style={{fontSize:15,letterSpacing:3,color:'#fca5a5'}}>HARMONIS • KRITIS • KREATIF</div>
          </div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:20,maxWidth:930}}>
          <div style={{fontSize:18,fontWeight:700,color:'#fca5a5',letterSpacing:4}}>BERITA TERKINI</div>
          <div style={{fontSize:title.length>100?43:title.length>65?50:58,fontWeight:800,lineHeight:1.12,textShadow:'0 2px 12px rgba(0,0,0,.4)'}}>{title}</div>
          <div style={{fontSize:23,color:'#e5e7eb',lineHeight:1.35}}>{excerpt.slice(0,145)}</div>
        </div>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:18,color:'#d1d5db'}}>
          <span>Portal Informasi Organisasi KOMSI</span>
          <span>berita-komsi.vercel.app</span>
        </div>
      </div>
      <div style={{position:'absolute',right:0,top:0,width:14,height:'100%',background:'#b91c2c'}} />
    </div>,
    {width:1200,height:630,headers:{'Cache-Control':'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400'}},
  );
}
