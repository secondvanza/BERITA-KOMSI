export const revalidate = 60;
import {Fragment} from 'react';
import {createHash} from 'node:crypto';
import {notFound} from 'next/navigation';
import {supabase} from '@/lib/supabase';
import CommentForm from '@/components/CommentForm';
import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';
import SocialShare from '@/components/SocialShare';
import ArticleViewTracker from '@/components/ArticleViewTracker';
import EmbedTopNavigation from '@/components/EmbedTopNavigation';

export async function generateMetadata({params,searchParams}:{params:Promise<{slug:string}>,searchParams:Promise<{share?:string}>}){
 const[{slug},{share}]=await Promise.all([params,searchParams]);
 const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||'https://berita-komsi.vercel.app';
 if(!supabase)return {title:'Berita KOMSI',metadataBase:new URL(siteUrl)};
 const{data}=await supabase.from('articles').select('title,excerpt,featured_image,source_url,published_at').eq('slug',slug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle();
 if(!data)return {title:'Berita tidak ditemukan | KOMSI',metadataBase:new URL(siteUrl)};
 const title=data.title+' | KOMSI';
 const description=(data.excerpt||'Berita dan informasi terbaru dari KOMSI').replace(/\s+/g,' ').slice(0,160);
 const canonical=new URL('/berita/'+encodeURIComponent(slug),siteUrl).toString();
 // Keep the canonical article URL clean, but give each explicit share URL its own
 // Open Graph identity so social crawlers do not merge its preview with an older cache.
 const shareUrl=new URL(canonical);
 if(typeof share==='string'&&/^komsi-[a-z0-9-]{1,180}$/i.test(share))shareUrl.searchParams.set('share',share);
 // Gunakan endpoint same-origin non-API agar crawler sosial tidak diblokir robots.txt.
 // Route /api/ tidak boleh dipakai untuk og:image karena robots.txt mendisallow /api/.
 // Version the image URL from its source URL and publication timestamp.
 // When an editor replaces a featured image, social crawlers receive a new URL
 // instead of a previously cached preview for the same article slug.
 const imageVersion=createHash('sha256')
  .update(String(data.featured_image||'')+'|'+String(data.source_url||'')+'|'+String(data.published_at||''))
  .digest('hex').slice(0,16);
 const ogImage=new URL('/og/berita/'+encodeURIComponent(slug),siteUrl);
 ogImage.searchParams.set('v',imageVersion);
 const videoThumbnail=youtubeId(data.source_url);
 const images=data.featured_image
  ? [{url:ogImage.toString(),alt:data.title,width:1200,height:630}]
  : videoThumbnail
   ? [{url:'https://img.youtube.com/vi/'+videoThumbnail+'/hqdefault.jpg',alt:data.title,width:480,height:360}]
   : [];
 return {
  metadataBase:new URL(siteUrl),
  title,description,
  alternates:{canonical},
  openGraph:{type:'article',locale:'id_ID',title,description,url:shareUrl.toString(),images,publishedTime:data.published_at||undefined,siteName:'KOMINFO [KOMSI INFO]'},
  twitter:{card:'summary_large_image',title,description,images},
  robots:{index:true,follow:true,googleBot:{index:true,follow:true,'max-image-preview':'large'}}
 };
}
export default async function Detail({params,searchParams}:{params:Promise<{slug:string}>,searchParams:Promise<{embed?:string}>}){
 const[{slug},query]=await Promise.all([params,searchParams]);
 const embedded=query.embed==='archive'||query.embed==='home';
 const embedParam=embedded?'?embed='+query.embed:'';
 if(!supabase)notFound();
 // Ambil artikel tanpa embedded profile/category agar RLS pada tabel profil tidak menggagalkan halaman detail.
 const{data:a,error}=await supabase.from('articles').select('id,title,slug,excerpt,content,featured_image,published_at,category_id,author_id,source_name,source_url').eq('slug',slug).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).maybeSingle();
 if(error||!a)notFound();
 const [categoryResult,tagResult,commentResult,relatedResult]=await Promise.all([
  a.category_id?supabase.from('categories').select('name,slug').eq('id',a.category_id).maybeSingle():Promise.resolve({data:null}),
  supabase.from('article_tags').select('tags(name,slug)').eq('article_id',a.id).limit(30),
  supabase.from('comments').select('id,name,body,created_at').eq('article_id',a.id).eq('status','approved').order('created_at',{ascending:false}).limit(50),
  (a.category_id?supabase.from('articles').select('id,title,slug,excerpt,featured_image,source_url,published_at').eq('status','published').eq('category_id',a.category_id):supabase.from('articles').select('id,title,slug,excerpt,featured_image,source_url,published_at').eq('status','published')).neq('id',a.id).not('published_at','is',null).lte('published_at',new Date().toISOString()).order('published_at',{ascending:false}).limit(3),
 ]);
 const category=categoryResult.data;
 const tagLinks=tagResult.data||[];
 const comments=commentResult.data||[];
 const relatedArticles=relatedResult.data||[];
 return <>{embedded&&<EmbedTopNavigation/>}{!embedded&&<PublicHeader/>}<ArticleViewTracker articleId={a.id}/><main className={'container article-detail'+(embedded?' embed-article':'')} style={{maxWidth:850,padding:embedded?'20px 0 35px':'45px 0 80px'}}> 
   {embedded&&<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:14,flexWrap:'wrap',marginBottom:24,padding:'14px 16px',border:'1px solid #f0c7cc',borderRadius:16,background:'linear-gradient(110deg,#fff7f7 0%,#ffffff 75%)',boxShadow:'0 5px 18px rgba(80,20,28,.06)'}}>
    <div style={{display:'flex',alignItems:'center',gap:11,minWidth:0}}>
     <span aria-hidden="true" style={{display:'grid',placeItems:'center',flex:'0 0 40px',width:40,height:40,borderRadius:12,background:'#b91c2c',color:'#fff',fontSize:22}}>⌂</span>
     <div style={{minWidth:0}}>
      <div style={{fontSize:11,fontWeight:800,letterSpacing:'.09em',color:'#b91c2c',textTransform:'uppercase'}}>Portal Resmi KOMSI</div>
      <div style={{fontSize:14,fontWeight:650,color:'#252525',lineHeight:1.35}}>Jelajahi berita dan informasi lainnya</div>
     </div>
    </div>
    <a href="/" target="_blank" rel="noopener noreferrer" aria-label="Buka Beranda Berita KOMSI di tab baru" style={{display:'inline-flex',alignItems:'center',justifyContent:'center',gap:9,minHeight:42,padding:'10px 17px',borderRadius:10,background:'#b91c2c',color:'#fff',fontSize:13,fontWeight:800,textDecoration:'none',boxShadow:'0 3px 9px rgba(185,28,44,.2)',whiteSpace:'nowrap'}}>
     Buka Beranda Berita KOMSI <span aria-hidden="true" style={{fontSize:16}}>↗</span>
    </a>
   </div>}
 <span className="eyebrow">{category?.name||'Berita KOMSI'}</span>
  <h1 className="article-detail-title" style={{fontSize:'clamp(32px,5vw,52px)',lineHeight:1.08,letterSpacing:'-.04em'}}>{a.title}</h1>
  <p className="muted">Oleh Redaksi KOMSI · {a.published_at?new Date(a.published_at).toLocaleDateString('id-ID',{dateStyle:'long',timeZone:'Asia/Jakarta'}):''}</p>
  <SocialShare title={a.title} url={(process.env.NEXT_PUBLIC_SITE_URL||'https://berita-komsi.vercel.app')+'/berita/'+a.slug+'?share=komsi-og2-'+encodeURIComponent(a.slug)}/>
  {!youtubeId(a.source_url)&&a.featured_image&&<img src={a.featured_image} alt={a.title} style={{width:'100%',height:'auto',maxHeight:520,objectFit:'cover',borderRadius:12,margin:'22px 0'}}/>}
  {youtubeId(a.source_url)&&<div style={{position:'relative',width:'100%',aspectRatio:'16/9',margin:'22px 0',borderRadius:12,overflow:'hidden',background:'#000'}}><iframe src={'https://www.youtube-nocookie.com/embed/'+youtubeId(a.source_url)} title={'Video YouTube: '+a.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" style={{position:'absolute',inset:0,width:'100%',height:'100%',border:0}}/></div>}
  {a.excerpt&&<p style={{fontSize:19,lineHeight:1.7,fontWeight:600}}>{a.excerpt}</p>}
  {!!tagLinks.length&&<nav aria-label="Tag berita" style={{display:'flex',gap:8,flexWrap:'wrap',margin:'18px 0 24px'}}>{tagLinks.map((item:any)=><a key={item.tags?.slug||item.tags?.name} href={'/tag/'+item.tags?.slug} style={{border:'1px solid #e5e7eb',borderRadius:999,padding:'5px 12px',fontSize:13,color:'#b91c2c',textDecoration:'none'}}>#{item.tags?.name}</a>)}</nav>}
  <div className="article-content" style={{fontSize:17,lineHeight:1.9,overflowWrap:'anywhere'}}>{renderContent(a.content)}</div>
  {a.source_name&&<p className="muted" style={{marginTop:28,fontSize:13}}>Sumber: {a.source_url?<a href={a.source_url} target="_blank" rel="noopener noreferrer">{a.source_name}</a>:a.source_name}</p>}
  {!!relatedArticles.length&&<section className="related-articles" aria-label="Berita lainnya"><div className="related-heading"><span className="eyebrow">Baca juga</span><h2>Berita lainnya</h2></div><div className="related-grid">{relatedArticles.map((item:any)=><a className="related-card" href={'/berita/'+item.slug+embedParam} key={item.id}>{item.featured_image?<img src={item.featured_image} alt={item.title} loading="lazy" decoding="async"/>:youtubeId(item.source_url)?<img src={'https://img.youtube.com/vi/'+youtubeId(item.source_url)+'/hqdefault.jpg'} alt={'Thumbnail YouTube: '+item.title} loading="lazy" decoding="async"/>:<div className="related-placeholder">KOMINFO</div>}<div className="related-card-copy"><small>{item.published_at?new Date(item.published_at).toLocaleDateString('id-ID',{dateStyle:'medium',timeZone:'Asia/Jakarta'}):'Berita KOMSI'}</small><h3>{item.title}</h3>{item.excerpt&&<p>{item.excerpt}</p>}</div></a>)}</div></section>}
  <section style={{marginTop:38}}><h2>Komentar pembaca</h2>{comments.map((c:any)=><article key={c.id} style={{padding:'13px 0',borderBottom:'1px solid #eee'}}><b>{c.name}</b><p>{c.body}</p></article>)}{!comments.length&&<p className="muted">Belum ada komentar yang disetujui.</p>}</section>
  <CommentForm articleId={a.id}/>
 </main>{!embedded&&<PublicFooter/>}</>;
}
function renderContent(doc:any):any{
 if(!doc)return null;
 if(typeof doc==='string')return doc;
 if(Array.isArray(doc))return doc.map((n:any,i:number)=><Fragment key={i}>{renderContent(n)}</Fragment>);
 if(doc.type==='doc')return renderContent(doc.content);
 if(doc.type==='text'){let node:any=doc.text;for(const mark of doc.marks||[]){if(mark.type==='bold')node=<strong>{node}</strong>;else if(mark.type==='italic')node=<em>{node}</em>;else if(mark.type==='strike')node=<s>{node}</s>;else if(mark.type==='code')node=<code>{node}</code>;else if(mark.type==='link'&&(String(mark.attrs?.href||'').startsWith('https://')||String(mark.attrs?.href||'').startsWith('http://')))node=<a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">{node}</a>;}return node;}
 if(doc.type==='paragraph')return <p>{renderContent(doc.content)}</p>;
 if(doc.type==='heading'){const level=Math.min(6,Math.max(1,Number(doc.attrs?.level)||2));const Heading:any='h'+level;return <Heading>{renderContent(doc.content)}</Heading>;}
 if(doc.type==='blockquote')return <blockquote>{renderContent(doc.content)}</blockquote>;
 if(doc.type==='codeBlock')return <pre><code>{renderContent(doc.content)}</code></pre>;
 if(doc.type==='hardBreak')return <br/>;
 if(doc.type==='horizontalRule')return <hr/>;
 if(doc.type==='bulletList'||doc.type==='orderedList'){const Tag:any=doc.type==='bulletList'?'ul':'ol';return <Tag>{doc.content?.map((n:any,i:number)=><li key={i}>{renderContent(n.content)}</li>)}</Tag>;}
 if(doc.type==='listItem')return renderContent(doc.content);
 if(doc.type==='image')return <figure style={{margin:'22px 0'}}><img src={doc.attrs?.src} alt={doc.attrs?.alt||''} style={{display:'block',maxWidth:'100%',height:'auto',margin:'auto',borderRadius:8}}/></figure>;
 return doc.content?renderContent(doc.content):null;
}

function youtubeId(url:string|null|undefined):string|null{
 if(!url)return null;
 try{const parsed=new URL(url);if(!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtube-nocookie.com'].includes(parsed.hostname))return null;const id=parsed.hostname.includes('youtu.be')?parsed.pathname.split('/').filter(Boolean)[0]:parsed.pathname==='/watch'?parsed.searchParams.get('v'):parsed.pathname.split('/').filter(Boolean).at(-1);return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;}catch{return null;}
}
