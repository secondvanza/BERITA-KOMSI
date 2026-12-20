export const revalidate = 60;
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';
import SocialShare from '@/components/SocialShare';

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const{slug}=await params;
 const siteUrl=process.env.NEXT_PUBLIC_SITE_URL||'https://berita-komsi.vercel.app';
 const{data}=supabase?await supabase.from('events').select('title,description,cover_image').eq('slug',slug).eq('status','published').maybeSingle():{data:null};
 const title=data?.title?data.title+' | Agenda KOMSI':'Agenda KOMSI';
 const description=(data?.description||'Informasi kegiatan KOMSI').replace(/\s+/g,' ').slice(0,160);
 const canonical=new URL('/agenda/'+encodeURIComponent(slug),siteUrl).toString();
 const image=typeof data?.cover_image==='string'&&/^https?:\/\//i.test(data.cover_image)?data.cover_image:null;
 const previewImage=image||new URL('/logo-komsi.jpg',siteUrl).toString();
 const images=[{url:previewImage,alt:title,width:1200,height:630}];
 return {
  metadataBase:new URL(siteUrl),
  title,description,
  alternates:{canonical},
  openGraph:{type:'article',locale:'id_ID',title,description,url:canonical,images,siteName:'KOMINFO [KOMSI INFO]'},
  twitter:{card:previewImage?'summary_large_image':'summary',title,description,images:previewImage?[{url:previewImage,alt:title,width:1200,height:630}]:[]},
  robots:{index:true,follow:true,googleBot:{index:true,follow:true,'max-image-preview':'large'}}
 };
}
export default async function AgendaDetail({params}:{params:Promise<{slug:string}>}){
 const{slug}=await params;
 const{data:event}=supabase?await supabase.from('events').select('id,title,slug,location,starts_at,ends_at,description,cover_image').eq('slug',slug).eq('status','published').maybeSingle():{data:null};
 if(!event)notFound();
 return <><PublicHeader/><main className="container agenda-detail" style={{maxWidth:900,padding:'45px 0 70px'}}>
  <Link href="/agenda" style={{color:'#c91f2c',fontWeight:700}}>← Kembali ke agenda</Link>
  <div style={{marginTop:25}}><span className="eyebrow">Agenda KOMSI</span><h1 className="section-title">{event.title}</h1></div>
  <div style={{display:'flex',gap:18,flexWrap:'wrap',margin:'18px 0',color:'#666'}}>
   <span>{event.starts_at?new Date(event.starts_at).toLocaleString('id-ID',{dateStyle:'full',timeStyle:'short',timeZone:'Asia/Jakarta'}):'Jadwal menyusul'}</span>
   {event.ends_at&&<span>Sampai {new Date(event.ends_at).toLocaleString('id-ID',{dateStyle:'full',timeStyle:'short',timeZone:'Asia/Jakarta'})}</span>}
   <span>{event.location||'Lokasi menyusul'}</span>
  </div>
  <SocialShare title={event.title} url={(process.env.NEXT_PUBLIC_SITE_URL||'https://berita-komsi.vercel.app')+'/agenda/'+event.slug}/>
  {event.cover_image?<img src={event.cover_image} alt={'Dokumentasi '+event.title} style={{width:'100%',maxHeight:460,objectFit:'cover',borderRadius:12,marginBottom:22}}/>:<div className="agenda-detail-placeholder" role="img" aria-label={'Ilustrasi agenda '+event.title}><span>KOMINFO</span><small>KOMSI INFO · AGENDA KEGIATAN</small></div>}
  <article style={{background:'white',border:'1px solid #eee',borderRadius:10,padding:24,lineHeight:1.85,whiteSpace:'pre-wrap'}}>{event.description||'Informasi kegiatan akan diperbarui.'}</article>
 </main><PublicFooter/></>;
}
