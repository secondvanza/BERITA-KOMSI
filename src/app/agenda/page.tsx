export const revalidate = 60;
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';

const dateLabel=(value:string|null,style:'long'|'full'='long')=>value?new Date(value).toLocaleDateString('id-ID',{dateStyle:style,timeZone:'Asia/Jakarta'}):'Jadwal menyusul';
const timeLabel=(value:string|null)=>value?new Date(value).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})+' WIB':'';

export default async function Agenda(){
 const{data:events,error}=supabase?await supabase.from('events').select('id,title,slug,location,starts_at,ends_at,description,cover_image').eq('status','published').order('starts_at',{ascending:true,nullsFirst:false}).limit(100):{data:[],error:null};
 const rows=events||[];
 const now=Date.now();
 const upcoming=rows.filter(e=>!e.starts_at||new Date(e.starts_at).getTime()>=now||(e.ends_at&&new Date(e.ends_at).getTime()>=now));
 const past=rows.filter(e=>e.starts_at&&new Date(e.starts_at).getTime()<now&&(!e.ends_at||new Date(e.ends_at).getTime()<now)).sort((a,b)=>new Date(b.starts_at).getTime()-new Date(a.starts_at).getTime());
 const card=(e:any,isPast=false)=><article className="agenda-card" key={e.id}>
  <Link className="agenda-card-media" href={'/agenda/'+e.slug}>{e.cover_image?<img src={e.cover_image} alt={e.title} loading="lazy" decoding="async"/>:<span className="agenda-card-placeholder"><strong>KOMINFO</strong><small>KOMSI INFO</small></span>}{isPast&&<span className="agenda-past-label">Telah berlangsung</span>}</Link>
  <div className="agenda-card-body">
   <div className="agenda-card-date"><span className="agenda-date-day">{e.starts_at?new Date(e.starts_at).toLocaleDateString('id-ID',{day:'2-digit',timeZone:'Asia/Jakarta'}):'—'}</span><span><strong>{e.starts_at?new Date(e.starts_at).toLocaleDateString('id-ID',{month:'short',year:'numeric',timeZone:'Asia/Jakarta'}):'Jadwal menyusul'}</strong><small>{timeLabel(e.starts_at)}</small></span></div>
   <h2><Link href={'/agenda/'+e.slug}>{e.title}</Link></h2>
   <p className="agenda-card-location"><span aria-hidden="true">⌖</span>{e.location||'Lokasi menyusul'}</p>
   {e.description&&<p className="agenda-card-description">{e.description.slice(0,170)}{e.description.length>170?'…':''}</p>}
   <Link className="agenda-card-link" href={'/agenda/'+e.slug}>Lihat detail kegiatan <span aria-hidden="true">→</span></Link>
  </div>
 </article>;
 return <><PublicHeader/><main className="container agenda-list-page">
  <header className="agenda-list-hero"><div><span className="eyebrow">Kalender komunitas</span><h1>Agenda KOMSI</h1><p>Temukan jadwal kegiatan, pertemuan, dan aktivitas warga KOMSI.</p><div className="agenda-hero-meta"><span>{upcoming.length} agenda mendatang</span><span>{past.length} kegiatan sebelumnya</span></div></div><div className="agenda-hero-mark" aria-hidden="true">K</div></header>
  {error&&<p role="status" className="muted">Agenda belum dapat dimuat. Silakan muat ulang halaman.</p>}
  <section className="agenda-list-section"><div className="agenda-section-heading"><div><span className="eyebrow">Jangan sampai terlewat</span><h2>Agenda Mendatang</h2></div><span>{upcoming.length} kegiatan</span></div>
   {upcoming.length?<div className="agenda-card-grid">{upcoming.map((e:any)=>card(e))}</div>:<div className="agenda-list-empty"><strong>Belum ada agenda mendatang</strong><p>Informasi kegiatan berikutnya akan ditampilkan di halaman ini.</p></div>}
  </section>
  {!!past.length&&<section className="agenda-list-section agenda-past-section"><div className="agenda-section-heading"><div><span className="eyebrow">Dokumentasi kegiatan</span><h2>Agenda Sebelumnya</h2></div><span>{past.length} kegiatan</span></div><div className="agenda-card-grid">{past.map((e:any)=>card(e,true))}</div></section>}
 </main><PublicFooter/></>;
}
