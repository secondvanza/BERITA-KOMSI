'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {CalendarClock,Clock3,RefreshCw,Search,CalendarX,ExternalLink,AlertCircle} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';

type ScheduledArticle={id:string;title:string;slug:string;scheduled_at:string;created_at:string;author_id:string|null;categories?:{name:string}|{name:string}[]|null};
const editors=['super_admin','admin','editor','editor_in_chief'];
const dateLabel=(value:string)=>new Date(value).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'});
export default function ScheduledArticlesPage(){
 const[items,setItems]=useState<ScheduledArticle[]>([]);
 const[loading,setLoading]=useState(true);
 const[busy,setBusy]=useState<string|null>(null);
 const[query,setQuery]=useState('');
 const[message,setMessage]=useState('');
 const[role,setRole]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setMessage('Layanan database belum tersedia.');setLoading(false);return}
  setLoading(true);
  const{data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user){setMessage('Sesi login tidak ditemukan. Silakan masuk kembali.');setItems([]);setLoading(false);return}
  const[{data:profile},{data,error}]=await Promise.all([
   supabase.from('profiles').select('role').eq('id',user.id).maybeSingle(),
   supabase.from('articles').select('id,title,slug,scheduled_at,created_at,author_id,categories(name)').eq('status','scheduled').not('scheduled_at','is',null).order('scheduled_at',{ascending:true}).limit(200)
  ]);
  setRole(profile?.role||'');
  if(error){setMessage('Gagal memuat jadwal: '+error.message);setItems([])}
  else{setItems((data||[]) as ScheduledArticle[]);setMessage('')}
  setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const visible=useMemo(()=>items.filter(item=>item.title.toLowerCase().includes(query.trim().toLowerCase())),[items,query]);
 const now=Date.now();
 const overdue=items.filter(item=>new Date(item.scheduled_at).getTime()<=now).length;
 async function cancelSchedule(item:ScheduledArticle){
  if(!supabase||busy)return;
  if(!editors.includes(role)){setMessage('Hak akses tidak mencukupi.');return}
  if(!window.confirm('Batalkan jadwal "'+item.title+'" dan kembalikan naskah ke Draft? Berita tidak akan diterbitkan.'))return;
  setBusy(item.id);setMessage('');
  const{error}=await supabase.from('articles').update({status:'draft',scheduled_at:null,published_at:null}).eq('id',item.id).eq('status','scheduled');
  if(error){setMessage('Jadwal gagal dibatalkan: '+error.message);setBusy(null);return}
  await logAdminActivity('article_schedule_cancelled','article',item.id,{scheduled_at:item.scheduled_at});
  setItems(current=>current.filter(row=>row.id!==item.id));
  setMessage('Jadwal dibatalkan. Naskah kembali menjadi draft.');
  setBusy(null);
 }
 if(!editors.includes(role)&&!loading)return <section><h1>Akses dibatasi</h1><p>Halaman jadwal terbit hanya dapat diakses oleh editor dan admin.</p></section>;
 return <section>
  <div className="eyebrow">Manajemen publikasi</div>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,flexWrap:'wrap'}}>
   <div><h1 style={{marginBottom:6}}>Jadwal Terbit</h1><p className="muted" style={{marginTop:0}}>Pantau naskah yang sudah dijadwalkan untuk terbit otomatis.</p></div>
   <button onClick={()=>void load()} disabled={loading||!!busy} style={button}><RefreshCw size={15}/> Muat ulang</button>
  </div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,margin:'16px 0'}}>
   <div style={stat}><span style={muted}>Total terjadwal</span><strong style={number}>{items.length}</strong></div>
   <div style={stat}><span style={muted}>Waktu terbit terlewati</span><strong style={number}>{overdue}</strong></div>
  </div>
  <div style={{display:'flex',alignItems:'center',gap:8,maxWidth:420,padding:10,border:'1px solid #ddd',borderRadius:8,background:'white',marginBottom:14}}>
   <Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari judul berita terjadwal…" style={{border:0,outline:0,width:'100%'}}/>
  </div>
  {message&&<p role="status" style={{padding:12,background:'#fff7ed',borderRadius:8}}>{message}</p>}
  <div style={{background:'white',border:'1px solid #eee',borderRadius:12,overflow:'hidden'}}>
   {loading?<p style={{padding:18}}>Memuat jadwal publikasi…</p>:visible.length?visible.map(item=>{
    const isOverdue=new Date(item.scheduled_at).getTime()<=now;
    const category=Array.isArray(item.categories)?item.categories[0]?.name:item.categories?.name;
    return <article key={item.id} style={{padding:16,borderBottom:'1px solid #eee',display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap'}}>
     <div style={{flex:'1 1 260px',minWidth:220}}>
      <strong style={{display:'block',lineHeight:1.45}}>{item.title||'Tanpa judul'}</strong>
      <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',fontSize:12,color:'#666',marginTop:8}}>
       <CalendarClock size={14}/><span>{dateLabel(item.scheduled_at)} WIB</span>
       {category&&<><span>·</span><span>{category}</span></>}
      </div>
      {isOverdue&&<span style={{display:'inline-flex',alignItems:'center',gap:5,color:'#b45309',fontSize:12,marginTop:8}}><AlertCircle size={13}/> Waktu terbit sudah terlewati; periksa status cron publikasi.</span>}
     </div>
     <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <Link href={'/admin/berita/'+item.id+'/edit'} style={linkButton}><ExternalLink size={14}/> Buka / ubah jadwal</Link>
      <button onClick={()=>void cancelSchedule(item)} disabled={!!busy} style={cancelButton}><CalendarX size={14}/>{busy===item.id?'Memproses…':'Batalkan jadwal'}</button>
     </div>
    </article>
   }):<div style={{padding:32,textAlign:'center'}}><Clock3 size={26} color="#999"/><h2 style={{fontSize:17,margin:'10px 0 5px'}}>Tidak ada jadwal terbit</h2><p className="muted" style={{fontSize:13,margin:0}}>Naskah yang dijadwalkan akan tampil di halaman ini.</p></div>}
  </div>
  <p className="muted" style={{fontSize:12,marginTop:12}}>Catatan: publikasi otomatis tetap mengikuti jadwal database. Membatalkan jadwal hanya mengembalikan naskah ke Draft dan tidak menghapus isi berita.</p>
 </section>;
}
const button:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:7,padding:'9px 12px',border:'1px solid #ddd',borderRadius:8,background:'white',cursor:'pointer'};
const linkButton:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:6,padding:'8px 11px',border:'1px solid #ddd',borderRadius:7,fontSize:12,textDecoration:'none',color:'inherit'};
const cancelButton:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:6,padding:'8px 11px',border:'1px solid #fecaca',borderRadius:7,fontSize:12,background:'#fff7f7',color:'#991b1b',cursor:'pointer'};
const stat:React.CSSProperties={padding:15,border:'1px solid #eee',borderRadius:10,background:'white'};
const muted:React.CSSProperties={display:'block',fontSize:12,color:'#666'};
const number:React.CSSProperties={display:'block',fontSize:26,marginTop:4};
