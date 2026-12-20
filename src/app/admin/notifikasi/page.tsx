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
 if(type==='article_approved'||type==='article_published')return CheckCircle2;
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
 const load=useCallback(async()=>{
  if(!supabase){setMessage('Layanan database belum tersedia.');setLoading(false);return}
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setItems([]);setLoading(false);return}
  const{data,error}=await supabase.from('notifications')
   .select('id,article_id,notification_type,title,message,href,is_read,created_at')
   .eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(100);
  if(error)setMessage('Notifikasi gagal dimuat: '+error.message);
  else {setItems((data||[]) as NotificationRow[]);setMessage('')}
  setLoading(false);
 },[]);
 useEffect(()=>{
  if(!supabase){void load();return}
  let active=true;
  let channel:ReturnType<NonNullable<typeof supabase>['channel']>|null=null;
  const connect=async()=>{
   await load();
   const{data:{user}}=await supabase.auth.getUser();
   if(!active||!user)return;
   channel=supabase.channel('admin-notifications-'+user.id)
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
   if(channel)void supabase.removeChannel(channel);
  };
 },[load]);
 const unread=items.filter(item=>!item.is_read).length;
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
  router.push(item.href||'/admin/antrian');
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
  <div style={{background:'white',border:'1px solid #eee',borderRadius:12,overflow:'hidden'}}>
   {loading?<p style={{padding:18}}>Memuat notifikasi…</p>:items.length?items.map(item=>{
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
   }):<div style={{padding:30,textAlign:'center'}}><Bell size={26} color="#999"/><h2 style={{fontSize:17,margin:'10px 0 5px'}}>Belum ada notifikasi</h2><p className="muted" style={{margin:0,fontSize:13}}>Pemberitahuan akan muncul saat naskah dikirim, direvisi, disetujui, atau diterbitkan.</p></div>}
  </div>
 </section>;
}
