export const revalidate = 60;
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';
import EmbedTopNavigation from '@/components/EmbedTopNavigation';

type Article={id:string;title:string;slug:string;excerpt:string|null;featured_image:string|null;source_url:string|null;published_at:string|null;categories:any};
const categoryOf=(value:any)=>Array.isArray(value)?value[0]:value;
const dateLabel=(value:string|null)=>value?new Date(value).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}):'';
const eventDate=(value:string|null)=>value?new Date(value).toLocaleString('id-ID',{dateStyle:'long',timeStyle:'short',timeZone:'Asia/Jakarta'}):'Jadwal menyusul';
const youtubeId=(value:string|null)=>{if(!value)return null;try{const u=new URL(value);const id=u.hostname.includes('youtu.be')?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];return id&&/^[a-zA-Z0-9_-]{11}$/.test(id)?id:null}catch{return null}};
const articleImage=(a:Article)=>a.featured_image||(youtubeId(a.source_url)?`https://img.youtube.com/vi/${youtubeId(a.source_url)}/hqdefault.jpg`:null);
const plainText=(value:string|null)=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();

export default async function Home({searchParams}:{searchParams:Promise<{embed?:string}>}){
 const params=await searchParams;
 const embedHome=params.embed==='home';
 const now=new Date().toISOString();
 const [{data:articles},{data:categories},{data:events}]=supabase?await Promise.all([
  supabase.from('articles').select('id,title,slug,excerpt,featured_image,source_url,published_at,categories(name,slug)').eq('status','published').not('published_at','is',null).lte('published_at',now).order('published_at',{ascending:false}).order('created_at',{ascending:false}).limit(9),
  supabase.from('categories').select('id,name,slug').order('sort_order',{ascending:true}).limit(12),
  supabase.from('events').select('id,title,slug,location,starts_at,ends_at,description,cover_image').eq('status','published').or('starts_at.gte.'+now+',starts_at.is.null,ends_at.gte.'+now).order('starts_at',{ascending:true,nullsFirst:false}).limit(3)
 ]):[{data:[]},{data:[]},{data:[]}];
 const news=(articles||[]) as Article[];
 const hero=news[0];
 const secondary=news.slice(1,4);
 const latest=news.slice(4,9);
 const upcoming=events||[];
 if(embedHome){
  const embedNews=news.slice(0,4);
  return <><EmbedTopNavigation/><main className="container embed-home">
   <div className="embed-home-heading"><div><span className="eyebrow">KOMINFO · HARMONIS • KRITIS • KREATIF</span><h1>Kabar terbaru KOMSI</h1><p>Berita, karya, dan kegiatan terbaru dari Komunitas Seni KOMSI.</p></div><Link target="_top" href="/berita">Semua berita ↗</Link></div>
   {embedNews.length?<div className="embed-home-grid">{embedNews.map((a,i)=><article className={i===0?'embed-home-card embed-home-featured':'embed-home-card'} key={a.id}><Link target="_top" href={'/berita/'+a.slug+'?embed=home'} className="embed-home-image">{articleImage(a)?<img src={articleImage(a)!} alt={a.title} loading={i===0?'eager':'lazy'}/>:<span>KOMSI</span>}</Link><div className="embed-home-copy"><small>{categoryOf(a.categories)?.name||'Berita KOMSI'} · {dateLabel(a.published_at)}</small><h2><Link target="_top" href={'/berita/'+a.slug+'?embed=home'}>{a.title}</Link></h2>{i===0&&<p>{plainText(a.excerpt)||'Baca kabar terbaru dari KOMSI.'}</p>}<Link className="home-card-link" href={'/berita/'+a.slug+'?embed=home'}>Baca selengkapnya ↗</Link></div></article>)}</div>:<div className="home-empty">Belum ada berita yang diterbitkan.</div>}
   <div className="embed-home-bottom"><span>Informasi terbaru dari KOMINFO [KOMSI INFO]</span><Link target="_top" href="/berita">Jelajahi seluruh arsip berita ↗</Link></div>
  </main></>;
 }
 return <><PublicHeader/><main className="container public-homepage home-page">
  <section className="home-intro"><div><span className="eyebrow">HARMONIS • KRITIS • KREATIF</span><h1>Suara, karya, dan cerita<br/><span>dari KOMSI.</span></h1><p>Mengikuti kabar kegiatan, gagasan, prestasi, dan kreativitas komunitas dalam satu ruang informasi.</p></div><div className="home-intro-side"><span className="home-live-dot"/> <span>MEDIA INFORMASI KOMUNITAS</span><strong>KOMINFO</strong><small>[ KOMSI INFO ]</small></div></section>
  <div className="home-section-kicker"><span>01 / PILIHAN REDAKSI</span><span>INFORMASI TERKINI KOMSI</span></div>
  {hero?<section className="home-feature-layout">
   <Link target="_top" href={'/berita/'+hero.slug} className="home-feature-main" aria-label={'Baca '+hero.title}>
    {articleImage(hero)?<img src={articleImage(hero)!} alt={hero.title} fetchPriority="high"/>:<div className="home-feature-fallback">KOMSI</div>}
    <div className="home-feature-shade"/><div className="home-feature-copy"><span className="home-feature-tag">BERITA UTAMA</span><span className="home-feature-category">{categoryOf(hero.categories)?.name||'Kabar KOMSI'}</span><h2>{hero.title}</h2><p>{hero.excerpt||'Baca informasi selengkapnya dari KOMINFO [KOMSI INFO].'}</p><span className="home-feature-meta">{dateLabel(hero.published_at)} <b>·</b> Baca selengkapnya ↗</span></div>
   </Link>
   <aside className="home-feature-side"><div className="home-side-heading"><span className="eyebrow">CERITA LAINNYA</span><Link target="_top" href="/berita">Semua berita ↗</Link></div>
    {secondary.length?secondary.map((a)=> <Link target="_top" href={'/berita/'+a.slug} className="home-side-story" key={a.id}><span className="home-side-thumb">{articleImage(a)?<img src={articleImage(a)!} alt="" loading="lazy"/>:<b>K</b>}</span><span className="home-side-story-copy"><small>{categoryOf(a.categories)?.name||'KOMSI'} · {dateLabel(a.published_at)}</small><strong>{a.title}</strong><em>Baca berita ↗</em></span></Link>):<p className="home-muted">Belum ada berita lainnya.</p>}
   </aside>
  </section>:<section className="home-no-news"><span className="eyebrow">KOMINFO [KOMSI INFO]</span><h2>Ruang cerita dan kreativitas KOMSI.</h2><p>Belum ada berita yang diterbitkan. Informasi terbaru akan hadir di sini.</p></section>}
  <section className="home-category-section"><div className="home-section-heading"><div><span className="eyebrow">JELAJAHI INFORMASI</span><h2>Kategori pilihan</h2></div><p>Temukan cerita berdasarkan topik yang kamu minati.</p></div><div className="home-category-list">{(categories||[]).map((c:any,i:number)=><Link key={c.id} href={'/kategori/'+c.slug}><span>0{i+1}</span><strong>{c.name}</strong><b>↗</b></Link>)}</div></section>
  <section className="home-latest-section"><div className="home-section-heading"><div><span className="eyebrow">DARI REDAKSI KOMINFO</span><h2>Berita terbaru</h2></div><Link target="_top" href="/berita" className="home-text-link">Jelajahi semua berita ↗</Link></div>
   {latest.length?<div className="home-latest-grid">{latest.map(a=><article className="home-news-card" key={a.id}><Link target="_top" href={'/berita/'+a.slug} className="home-news-image">{articleImage(a)?<img src={articleImage(a)!} alt={a.title} loading="lazy" decoding="async"/>:<span>KOMSI</span>}</Link><div className="home-news-copy"><small>{categoryOf(a.categories)?.name||'Berita KOMSI'} <i>·</i> {dateLabel(a.published_at)}</small><h3><Link target="_top" href={'/berita/'+a.slug}>{a.title}</Link></h3><p>{plainText(a.excerpt)||'Simak informasi selengkapnya dalam berita KOMINFO.'}</p><Link target="_top" href={'/berita/'+a.slug} className="home-card-link">Baca selengkapnya ↗</Link></div></article>)}</div>:<div className="home-empty"><strong>Belum ada berita lainnya.</strong><p>Berita yang baru diterbitkan akan tampil di bagian ini.</p></div>}
  </section>
  <section className="home-agenda-section"><div className="home-agenda-heading"><div><span className="eyebrow">CATAT TANGGALNYA</span><h2>Agenda KOMSI</h2><p>Ikuti kegiatan, pertemuan, dan aktivitas komunitas berikutnya.</p></div><Link target="_top" href="/agenda">Lihat seluruh agenda ↗</Link></div>
   {upcoming.length?<div className="home-agenda-grid">{upcoming.map((e:any)=>{const d=e.starts_at?new Date(e.starts_at):null;return <article className="home-agenda-card" key={e.id}><Link target="_top" href={'/agenda/'+e.slug} className="home-agenda-media">{e.cover_image?<img src={e.cover_image} alt={e.title} loading="lazy"/>:<span>KOMSI<br/><small>AGENDA</small></span>}</Link><div className="home-agenda-copy"><small>{eventDate(e.starts_at)}</small><h3><Link target="_top" href={'/agenda/'+e.slug}>{e.title}</Link></h3><p>⌖ {e.location||'Lokasi menyusul'}</p><Link target="_top" href={'/agenda/'+e.slug} className="home-card-link">Detail kegiatan ↗</Link></div></article>})}</div>:<div className="home-empty"><strong>Belum ada agenda mendatang.</strong><p>Pantau halaman agenda untuk mengetahui kegiatan terbaru KOMSI.</p><Link target="_top" href="/agenda">Buka halaman agenda ↗</Link></div>}
  </section>
  <section className="home-bottom-cta"><div><span className="eyebrow">TETAP TERHUBUNG</span><h2>Selalu ada cerita baru dari KOMSI.</h2><p>Jangan lewatkan kabar kegiatan, karya, dan informasi komunitas.</p></div><div><Link target="_top" href="/berita">Baca berita terbaru ↗</Link><Link target="_top" href="/tentang-kami">Kenali KOMSI ↗</Link></div></section>
 </main><PublicFooter/></>;
}
