import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import NotificationSubscribe from '@/components/NotificationSubscribe';

export default async function PublicHeader(){
 const [{data:settingsRows},{data:categories}]=supabase?await Promise.all([
  supabase.from('site_settings').select('key,value').in('key',['site_name','tagline','logo_url']),
  supabase.from('categories').select('name,slug').order('sort_order').limit(8)
 ]):[{data:[]},{data:[]}];
 const cleanSetting=(value:any)=>typeof value==='string'?value.replace(/^\\"|\\"$/g,''):value;
 const settings=Object.fromEntries((settingsRows||[]).map((row:any)=>[row.key,cleanSetting(row.value)]));
 return <header className="public-header">
  <div className="public-topline"><div className="container public-topline-inner"><span>PORTAL INFORMASI KOMUNITAS SENI KOMSI</span><span>HARMONIS • KRITIS • KREATIF</span></div></div>
  <div className="container public-masthead">
   <Link href="/" className="public-brand" aria-label="KOMINFO, kembali ke beranda">
    <span className="public-brand-logo">{settings.logo_url?<img src={String(settings.logo_url)} alt="Logo KOMSI"/>:'K'}</span>
    <span className="public-brand-copy"><strong>{String(settings.site_name||'KOMINFO')} <em>[KOMSI INFO]</em></strong><small>{String(settings.tagline||'HARMONIS • KRITIS • KREATIF')}</small></span>
   </Link>
   <div style={{display:'flex',alignItems:'center',justifyContent:'flex-end',gap:12,flexWrap:'wrap'}}><NotificationSubscribe/><form action="/cari" className="public-search"><input name="q" placeholder="Cari berita KOMSI…" aria-label="Cari berita"/><button type="submit">Cari</button></form></div>
  </div>
  <nav className="public-nav" aria-label="Navigasi utama"><div className="container public-nav-inner">
   <Link href="/" className="public-nav-home">Beranda</Link><Link href="/berita">Berita</Link>
   {(categories||[]).map((category:any)=><Link key={category.slug} href={'/kategori/'+category.slug}>{category.name}</Link>)}
   <Link href="/agenda">Agenda</Link><Link href="/tentang-kami">Tentang Kami</Link>
  </div></nav>
 </header>;
}