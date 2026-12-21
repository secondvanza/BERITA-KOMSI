'use client';
import {useCallback,useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Bell,CheckCheck,RefreshCw,FileText,Clock3,CheckCircle2,AlertCircle,Radio} from 'lucide-react';
import {supabase} from '@/lib/supabase';

type NotificationRow={
 id:string;article_id:string|null;notification_type:string;title:string;message:string;
 href:string;is_read:boolean;created_at:string;
};
const iconFor=(type:string)=>{
 if(type==='article_revision')return AlertCircle;
 if(type==='article_approved')return CheckCircle2;
 if(type==='article_published')return CheckCircle2;
 if(type==='article_submitted')return FileText;
 return Bell;
};
export default function NotificationsPage(){
 const router=useRouter();
 const[items,setItems]=useState<NotificationRow[]>([]);
 const[loading,setLoading]=useState(true);
 const[busy,setBusy]=useState(false);
 const[message,setMessage]=useState('');
 const[realtimeStatus,setRealtimeStatus]=useState('Menghubungkan…');
 const client=supabase;
 const[filter,setFilter]=useState('all');
 const[search,setSearch]=useState('');
 const load=useCallback(async()=>{
  if(!client){setMessage('Layanan database belum tersedia.');setLoading(false);return}
  const{data:{user}}=await client.auth.getUser();
  if(!user){setItems([]);setLoading(false);return}
  const{data,error}=await client.from('notifications')
   .select('id,article_id,notification_type,title,message,href,is_read,created_at')
   .eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(100);
  if(error)setMessage('Notifikasi gagal dimuat: '+error.message);
  else {setItems((data||[]) as NotificationRow[]);setMessage('')}
  setLoading(false);
 },[client]);
 useEffect(()=>{
  if(!client){void load();return}
  let active=true;
  let channel:ReturnType<typeof client.channel>|null=null;
  const connect=async()=>{
   await load();
   const{data:{user}}=await client.auth.getUser();
   if(!active||!user)return;
   channel=client.channel('admin-notifications-'+user.id)
    .on('postgres_changes',{
     event:'INSERT',schema:'public',table:'notifications',
     filter:'recipient_id=eq.'+user.id,
    },()=>{if(active)void load()})
    .subscribe(status=>{
     if(!active)return;
     if(status==='SUBSCRIBED')setRealtimeStatus('Real-time aktif');
     else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')setRealtimeStatus('Koneksi terputus — mencoba kembali');
     else if(status==='CLOSED')setRealtimeStatus('Koneksi ditutup');
     else setRealtimeStatus('Menghubungkan…');
    });
  };
  void connect();
  return()=>{
   active=false;
   if(channel)void client.removeChannel(channel);
  };
 },[client,load]);
 const unread=items.filter(item=>!item.is_read).length;
 const visible=items.filter(item=>(filter==='all'||(filter==='unread'?!item.is_read:item.is_read))&&(!search.trim()||(item.title+' '+item.message).toLowerCase().includes(search.trim().toLowerCase())));
 async function markAllRead(){
  if(!supabase||busy||!unread)return;
  setBusy(true);setMessage('');
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setBusy(false);return}
  const{error}=await supabase.from('notifications').update({is_read:true})
   .eq('recipient_id',user.id).eq('is_read',false);
  if(error)setMessage('Gagal menandai notifikasi: '+error.message);
  else setItems(current=>current.map(item=>({...item,is_read:true})));
  setBusy(false);
 }
 async function openNotification(item:NotificationRow){
  if(!supabase)return;
  if(!item.is_read){
   const{error}=await supabase.from('notifications').update({is_read:true}).eq('id',item.id);
   if(error){setMessage('Notifikasi tidak dapat diperbarui: '+error.message);return}
   setItems(current=>current.map(row=>row.id===item.id?{...row,is_read:true}:row));
  }
  const safeHref =
   item.href === '/admin/antrian' || item.href === '/admin/notifikasi'
    ? item.href
    : /^\/admin\/berita\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/edit$/i.test(item.href)
      ? item.href
      : '/admin/antrian';
  router.push(safeHref);
 }
 return <section>
  <div className="eyebrow">Pusat informasi redaksi</div>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:14,flexWrap:'wrap'}}>
   <div><h1 style={{marginBottom:6}}>Notifikasi</h1><p className="muted" style={{marginTop:0}}>Pemberitahuan perubahan status naskah dan aktivitas alur editorial.</p></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
    <button onClick={()=>void load()} disabled={loading||busy} style={{display:'inline-flex',alignItems:'center',gap:7,padding:'9px 12px',border:'1px solid #ddd',borderRadius:8,background:'white'}}><RefreshCw size={15}/> Muat ulang</button>
    <button onClick={()=>void markAllRead()} disabled={!unread||busy} style={{display:'inline-flex',alignItems:'center',gap:7,padding:'9px 12px',border:0,borderRadius:8,background:'#171717',color:'white'}}><CheckCheck size={15}/> Tandai semua dibaca</button>
   </div>
  </div>
  <div style={{display:'flex',alignItems:'center',gap:7,fontSize:12,color:'#666',margin:'8px 0 14px'}}><Radio size={14} color={realtimeStatus==='Real-time aktif'?'#15803d':'#888'}/><span>{realtimeStatus}</span></div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:10,margin:'16px 0 20px'}}>
   <div style={{padding:15,border:'1px solid #eee',borderRadius:10,background:'white'}}><span className="muted" style={{fontSize:12}}>Belum dibaca</span><strong style={{display:'block',fontSize:26,marginTop:4}}>{unread}</strong></div>
   <div style={{padding:15,border:'1px solid #eee',borderRadius:10,background:'white'}}><span className="muted" style={{fontSize:12}}>Total tersimpan</span><strong style={{display:'block',fontSize:26,marginTop:4}}>{items.length}</strong></div>
  </div>
  {message&&<p role="status" style={{padding:12,background:'#fff7ed',borderRadius:8}}>{message}</p>}
  <div style={{display:'flex',gap:9,flexWrap:'wrap',marginBottom:12}}><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari notifikasi…" aria-label="Cari notifikasi" style={{padding:10,border:'1px solid #ddd',borderRadius:8,flex:'1 1 230px'}}/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter notifikasi" style={{padding:10,border:'1px solid #ddd',borderRadius:8,background:'white'}}><option value="all">Semua notifikasi</option><option value="unread">Belum dibaca</option><option value="read">Sudah dibaca</option></select></div>
  <div style={{background:'white',border:'1px solid #eee',borderRadius:12,overflow:'hidden'}}>
   {loading?<p style={{padding:18}}>Memuat notifikasi…</p>:visible.length?visible.map(item=>{
    const Icon=iconFor(item.notification_type);
    return <button key={item.id} onClick={()=>void openNotification(item)} style={{width:'100%',display:'flex',alignItems:'flex-start',gap:13,textAlign:'left',padding:16,border:0,borderBottom:'1px solid #eee',background:item.is_read?'white':'#fff8f8',cursor:'pointer'}}>
     <span style={{width:38,height:38,flex:'0 0 38px',display:'grid',placeItems:'center',borderRadius:10,background:item.is_read?'#f3f4f6':'#fee2e2',color:item.is_read?'#555':'#b91c1c'}}><Icon size={18}/></span>
     <span style={{flex:1,minWidth:0}}>
      <strong style={{display:'block',fontSize:14}}>{item.title}</strong>
      <span style={{display:'block',fontSize:13,color:'#555',marginTop:4,lineHeight:1.5}}>{item.message}</span>
      <span style={{display:'flex',alignItems:'center',gap:5,fontSize:11,color:'#888',marginTop:8}}><Clock3 size={12}/>{new Date(item.created_at).toLocaleString('id-ID')}</span>
     </span>
     {!item.is_read&&<span aria-label="Belum dibaca" style={{width:9,height:9,marginTop:6,borderRadius:99,background:'#c91f2c',flex:'0 0 9px'}}/>}
    </button>
   }):<div style={{padding:30,textAlign:'center'}}><Bell size={26} color="#999"/><h2 style={{fontSize:17,margin:'10px 0 5px'}}>Tidak ada notifikasi</h2><p className="muted" style={{margin:0,fontSize:13}}>Notifikasi baru akan muncul saat ada aktivitas redaksi atau ubah filter pencarian.</p></div>}
  </div>
 </section>;
}
