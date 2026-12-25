export const revalidate = 60;
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';
import EmbedTopNavigation from '@/components/EmbedTopNavigation';

type SearchParams = {page?:string; kategori?:string; q?:string};
const PAGE_SIZE=9;
const categoryOf=(value:any)=>Array.isArray(value)?value[0]:value;

export default async function Berita({searchParams}:{searchParams:Promise<SearchParams & {embed?:string}>}){
 const params=await searchParams;
 const embedArchive=params.embed==='archive';
 const page=Math.max(1,Math.min(1000,Number.parseInt(params.page||'1',10)||1));
 const selectedCategory=(params.kategori||'').trim().slice(0,100);
 const term=(params.q||'').trim().slice(0,100);
 const safe=term.replace(/[%_,()."\\:*]/g,' ').replace(/\\s+/g,' ').trim();
 const [{data:categories},categoryResult]=await Promise.all([
  supabase?supabase.from('categories').select('id,name,slug').order('name',{ascending:true}):Promise.resolve({data:[]}),
  supabase&&selectedCategory?supabase.from('categories').select('id').eq('slug',selectedCategory).maybeSingle():Promise.resolve({data:null})
 ]);
 const categoryId=categoryResult.data?.id;
 let query:any=supabase?supabase.from('articles').select('id,title,slug,excerpt,featured_image,source_url,published_at,categories(name,slug)',{count:'exact'}).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()):null;
 if(query&&categoryId)query=query.eq('category_id',categoryId);
 if(query&&safe)query=query.or('title.ilike.%'+safe+'%,excerpt.ilike.%'+safe+'%');
 const {data,count,error}=query?await query.order('published_at',{ascending:false}).order('created_at',{ascending:false}).range((page-1)*PAGE_SIZE,page*PAGE_SIZE-1):{data:[],count:0,error:null};
 const totalPages=Math.max(1,Math.ceil((count||0)/PAGE_SIZE));
 const baseParams=new URLSearchParams();
 if(embedArchive)baseParams.set('embed','archive');
 if(selectedCategory)baseParams.set('kategori',selectedCategory);
 if(term)baseParams.set('q',term);
 const pageHref=(n:number)=>{const next=new URLSearchParams(baseParams);if(n>1)next.set('page',String(n));const suffix=next.toString();return '/berita'+(suffix?'?'+suffix:'');};
 return <>{embedArchive&&<EmbedTopNavigation/>}{!embedArchive&&<PublicHeader/>}<main className={'container public-listing archive-page'+(embedArchive?' embed-archive':'')} style={{padding:embedArchive?'18px 0 28px':'45px 0 70px'}}> 
  {embedArchive&&<Link href="/" target="_top" rel="noopener noreferrer" aria-label="Buka Beranda Berita KOMSI" style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'14px',flexWrap:'wrap',margin:'0 0 22px',padding:'16px 18px',border:'1px solid #f0c8cd',borderRadius:'18px',background:'linear-gradient(110deg,#fff5f6 0%,#fff 100%)',boxShadow:'0 5px 18px rgba(120,20,35,.07)',color:'#191919',textDecoration:'none'}}><span style={{display:'flex',alignItems:'center',gap:'12px'}}><span aria-hidden="true" style={{display:'grid',placeItems:'center',width:'44px',height:'44px',flex:'0 0 44px',borderRadius:'14px',background:'#c51f35',color:'#fff',fontSize:'23px'}}>⌂</span><span style={{display:'grid',gap:'3px'}}><strong style={{fontSize:'12px',letterSpacing:'1.5px',color:'#a51e32'}}>PORTAL RESMI KOMSI</strong><span style={{fontSize:'14px',color:'#686868'}}>Berita, karya, dan informasi terbaru KOMSI</span></span></span><span style={{display:'inline-flex',alignItems:'center',justifyContent:'center',gap:'7px',padding:'11px 15px',borderRadius:'11px',background:'#c51f35',color:'#fff',fontSize:'13px',fontWeight:700,whiteSpace:'nowrap'}}>Beranda Berita KOMSI <span aria-hidden="true">↗</span></span></Link>}
  <div className="public-page-heading"><span className="eyebrow">Arsip publikasi</span><h1 className="section-title">Semua Berita</h1><p className="muted">Kabar terbaru, karya, dan kegiatan warga KOMSI.</p></div>
  <div className="archive-toolbar">
   <form action="/berita" target={embedArchive?"_top":undefined} className="archive-search"><input name="q" defaultValue={term} maxLength={100} placeholder="Cari judul atau isi berita…" aria-label="Cari berita"/>{selectedCategory&&<input type="hidden" name="kategori" value={selectedCategory}/>}{embedArchive&&<input type="hidden" name="embed" value="archive"/>}<button type="submit">Cari berita</button></form>
   <span className="archive-count">{count||0} berita ditemukan</span>
  </div>
  <nav className="archive-categories" aria-label="Filter kategori"><Link target={embedArchive?"_top":undefined} className={!selectedCategory?'active':''} href={embedArchive?'/berita?embed=archive':'/berita'}>Semua</Link>{(categories||[]).map((c:any)=><Link target={embedArchive?"_top":undefined} key={c.id} className={selectedCategory===c.slug?'active':''} href={'/berita?kategori='+encodeURIComponent(c.slug)+(embedArchive?'&embed=archive':'')}>{c.name}</Link>)}</nav>
  {selectedCategory&&!categoryId&&<p className="muted">Kategori yang dipilih tidak ditemukan. Menampilkan semua berita.</p>}
  {error?<p className="muted" role="status">Berita belum dapat dimuat. Silakan coba kembali.</p>:<><div className="archive-grid">{(data||[]).map((a:any)=><article className="news-card" key={a.id}>
   <Link target={embedArchive?"_top":undefined} className="archive-card-image" href={'/berita/'+a.slug+(embedArchive?'?embed=archive':'')}>{a.featured_image?<img src={a.featured_image} alt={a.title} loading="lazy" decoding="async"/>:youtubeId(a.source_url)?<img src={"https://img.youtube.com/vi/"+youtubeId(a.source_url)+"/hqdefault.jpg"} alt={"Thumbnail YouTube: "+a.title} loading="lazy" decoding="async"/>:<span>KOMINFO</span>}</Link>
   <span className="eyebrow">{categoryOf(a.categories)?.name||'Berita'}</span>
   <h3><Link target={embedArchive?"_top":undefined} href={'/berita/'+a.slug+(embedArchive?'?embed=archive':'')}>{a.title}</Link></h3>
   {a.excerpt&&<p className="muted">{a.excerpt}</p>}
   <small className="archive-date">{a.published_at?new Date(a.published_at).toLocaleDateString('id-ID',{dateStyle:'long'}):''}</small>
  </article>)}</div>
  {!data?.length&&<div className="archive-empty"><strong>Belum ada berita ditemukan</strong><p>Coba kata kunci lain atau pilih kategori yang berbeda.</p><Link target={embedArchive?"_top":undefined} href="/berita">Lihat semua berita</Link></div>}
  {totalPages>1&&<nav className="archive-pagination" aria-label="Halaman berita">
   {page>1?<Link target={embedArchive?"_top":undefined} href={pageHref(page-1)} aria-label="Halaman sebelumnya">‹ Sebelumnya</Link>:<span className="disabled">‹ Sebelumnya</span>}
   <span>Halaman <strong>{page}</strong> dari {totalPages}</span>
   {page<totalPages?<Link target={embedArchive?"_top":undefined} href={pageHref(page+1)} aria-label="Halaman berikutnya">Berikutnya ›</Link>:<span className="disabled">Berikutnya ›</span>}
  </nav>}</>}
 </main>{!embedArchive&&<PublicFooter/>}</>;
}

function youtubeId(url:string|null|undefined):string|null{if(!url)return null;try{const parsed=new URL(url);if(!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(parsed.hostname))return null;const id=parsed.hostname.includes('youtu.be')?parsed.pathname.split('/').filter(Boolean)[0]:parsed.pathname==='/watch'?parsed.searchParams.get('v'):parsed.pathname.split('/').filter(Boolean).at(-1);return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;}catch{return null;}}
