'use client';

import {useState} from 'react';
import {supabase} from '@/lib/supabase';

function decodeKey(value:string){
 const padded=value+'='.repeat((4-value.length%4)%4);
 const binary=atob(padded.replace(/-/g,'+').replace(/_/g,'/'));
 return Uint8Array.from(binary,c=>c.charCodeAt(0));
}

export default function NotificationSubscribe(){
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [enabled,setEnabled]=useState(false);

 async function toggle(){
  if(busy)return;
  setBusy(true);setMessage('');
  try{
   if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
    setMessage('Browser ini belum mendukung notifikasi. Di iPhone, gunakan Safari dan tambahkan website ke Layar Utama.');
    return;
   }
   if(!supabase){setMessage('Layanan notifikasi belum terhubung.');return;}
   const key=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
   if(!key){setMessage('Notifikasi belum dikonfigurasi oleh pengelola website.');return;}
   if(Notification.permission==='denied'){
    setMessage('Izin notifikasi diblokir. Ubah izin website melalui pengaturan browser.');
    return;
   }
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted'){setMessage('Izin notifikasi belum diberikan.');return;}
   const registration=await navigator.serviceWorker.register('/sw.js');
   const existing=await registration.pushManager.getSubscription();
   const subscription=existing||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(key)});
   if(!existing){
    const {error}=await supabase.from('push_subscriptions').insert({
     endpoint:subscription.endpoint,
     subscription:subscription.toJSON(),
     user_agent:navigator.userAgent
    });
    if(error)throw error;
   }
   setEnabled(true);
   setMessage('Berhasil! Perangkat ini sudah berlangganan notifikasi KOMSI.');
  }catch(error){
   setMessage(error instanceof Error?error.message:'Notifikasi belum dapat diaktifkan. Coba lagi.');
  }finally{setBusy(false);}
 }

 return <div style={{display:'flex',alignItems:'center',gap:9,flexWrap:'wrap'}}>
  <button type="button" onClick={toggle} disabled={busy||enabled} aria-label="Aktifkan notifikasi Berita KOMSI" style={{display:'inline-flex',alignItems:'center',gap:8,padding:'9px 12px',border:'1px solid #f0c9cd',borderRadius:9,background:enabled?'#eef8f2':'#fff5f5',color:enabled?'#187344':'#b51f2b',fontSize:12,fontWeight:800,cursor:busy?'wait':'pointer'}}>
   <span aria-hidden="true">{enabled?'✓':'♧'}</span>{busy?'Memproses…':enabled?'Notifikasi aktif':'Aktifkan Notifikasi'}
  </button>
  {message&&<span role="status" aria-live="polite" style={{maxWidth:300,color:'#666',fontSize:11,lineHeight:1.5}}>{message}</span>}
 </div>;
}
