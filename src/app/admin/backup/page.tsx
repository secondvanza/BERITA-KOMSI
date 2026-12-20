'use client';
import {useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Download,ShieldCheck,Database,Info} from 'lucide-react';

const TABLES=['articles','categories','tags','article_tags','pages','events','media','site_settings','revisions'] as const;
async function fetchAll(table:string){
 if(!supabase)throw new Error('Koneksi database tidak tersedia.');
 const rows:any[]=[];const size=500;
 for(let from=0;;from+=size){const{data,error}=await supabase.from(table).select('*').range(from,from+size-1);if(error)throw new Error(table+': '+error.message);rows.push(...(data||[]));if(!data||data.length<size)break;if(from>=50000)throw new Error('Data '+table+' melebihi batas ekspor aman 50.000 baris.');}
 return rows;
}
export default function BackupPage(){
 const[busy,setBusy]=useState(false);const[msg,setMsg]=useState('');
 async function exportBackup(){
  if(!supabase||busy)return;setBusy(true);setMsg('Mengumpulkan data konten…');
  try{
   const{data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Sesi login berakhir. Silakan masuk kembali.');
   const{data:profile,error:profileError}=await supabase.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();
   if(profileError||!profile?.is_active||!['super_admin','admin'].includes(profile.role||''))throw new Error('Hanya admin aktif yang dapat membuat backup.');
   const entries=await Promise.all(TABLES.map(async table=>[table,await fetchAll(table)] as const));
   const payload={product:'KOMINFO [KOMSI INFO]',kind:'content-backup',version:1,created_at:new Date().toISOString(),created_by:user.email||user.id,includes_storage_files:false,tables:Object.fromEntries(entries)};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='kominfo-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
   const total=entries.reduce((sum,[,data])=>sum+data.length,0);setMsg('Backup konten berhasil dibuat: '+total.toLocaleString('id-ID')+' baris dari '+TABLES.length+' tabel.');
  }catch(error){setMsg(error instanceof Error?error.message:'Backup gagal dibuat.');}
  finally{setBusy(false)}
 }
 return <div className="admin-utility-page"><div className="eyebrow">Perlindungan data</div><div className="admin-utility-heading"><div><h1>Backup Konten</h1><p>Ekspor salinan data editorial KOMINFO ke perangkat lokal.</p></div></div>
 <section className="admin-backup-card"><span className="admin-backup-icon"><ShieldCheck size={23}/></span><h2>Backup data portal</h2><p>File JSON berisi berita, kategori, tag, halaman, agenda, metadata media, pengaturan website, dan riwayat revisi.</p><button type="button" onClick={()=>void exportBackup()} disabled={busy}><Download size={17}/>{busy?'Menyiapkan backup…':'Unduh backup konten'}</button>{msg&&<p className="admin-utility-message" role="status">{msg}</p>}</section>
 <section className="admin-backup-notes"><h2><Info size={17}/> Informasi penting</h2><ul><li>Backup ini hanya mengekspor data konten dan metadata; file foto/video di Supabase Storage tidak disalin.</li><li>Data akun autentikasi, profil pengguna, komentar, pelanggan newsletter, dan catatan kunjungan mentah tidak disertakan.</li><li>File backup dapat berisi draf dan materi internal. Simpan di tempat aman dan jangan membagikannya secara publik.</li><li>Fitur ini membuat salinan unduhan saja, bukan pemulihan otomatis ke database.</li></ul></section></div>
}
