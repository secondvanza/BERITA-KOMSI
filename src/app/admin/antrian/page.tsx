'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';

type Stage='draft'|'in_review'|'revision'|'ready_to_publish';
const stages: {id:Stage;label:string;help:string}[]=[
 {id:'draft',label:'Draft',help:'Naskah yang masih disusun penulis.'},
 {id:'in_review',label:'Menunggu Review',help:'Naskah yang dikirim untuk diperiksa editor.'},
 {id:'revision',label:'Revisi',help:'Naskah yang perlu diperbaiki oleh penulis.'},
 {id:'ready_to_publish',label:'Siap Terbit',help:'Naskah yang sudah disetujui editor dan menunggu keputusan publikasi.'}
];
const editors=['super_admin','admin','editor','editor_in_chief'];
export default function EditorialQueue(){
 const[rows,setRows]=useState<any[]>([]);const[role,setRole]=useState('');const[userId,setUserId]=useState('');const[loading,setLoading]=useState(true);const[busy,setBusy]=useState<string|null>(null);const[msg,setMsg]=useState('');const[filter,setFilter]=useState<Stage>('in_review');const[revisionTarget,setRevisionTarget]=useState<any|null>(null);const[revisionNote,setRevisionNote]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return}
  const{data:{user}}=await supabase.auth.getUser();if(!user){setLoading(false);return}setUserId(user.id);
  const[{data:profile},{data,error}]=await Promise.all([
   supabase.from('profiles').select('role').eq('id',user.id).maybeSingle(),
   supabase.from('articles').select('id,title,status,created_at,updated_at,author_id').in('status',stages.map(s=>s.id)).order('updated_at',{ascending:false}).limit(200)
  ]);
  setRole(profile?.role||'');if(error)setMsg('Gagal memuat antrean: '+error.message);setRows(data||[]);setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const visible=rows.filter(r=>r.status===filter&&(role!=='journalist'||r.author_id===userId));
 const counts=stages.reduce((acc,s)=>({...acc,[s.id]:rows.filter(r=>r.status===s.id&&(role!=='journalist'||r.author_id===userId)).length}),{} as Record<Stage,number>);
 async function changeStatus(article:any,next:Stage|'published',note?:string){
  if(!supabase||busy)return;
  const journalist=role==='journalist';
  if(journalist&&(article.author_id!==userId||next!=='in_review')){setMsg('Jurnalis hanya dapat mengirim naskah miliknya untuk review.');return}
  if(!journalist&&!editors.includes(role)){setMsg('Hak akses tidak mencukupi.');return}
  if(next==='ready_to_publish'&&article.status!=='in_review'){setMsg('Hanya naskah yang sudah direview yang dapat ditandai siap terbit.');return}
  if(next==='published'&&article.status!=='ready_to_publish'){setMsg('Hanya naskah siap terbit yang dapat dipublikasikan.');return}
  if(next==='published'&&!window.confirm('Terbitkan berita ini sekarang? Berita akan tampil kepada publik.'))return;
  if(next==='revision'&&!note?.trim()){setMsg('Catatan revisi wajib diisi agar penulis memahami perbaikan yang diperlukan.');return}
  setBusy(article.id);setMsg('');
  let revisionNoteId:string|null=null;
  if(next==='revision'){
   const{data:{user}}=await supabase.auth.getUser();
   if(!user){setMsg('Sesi login berakhir. Silakan masuk kembali.');setBusy(null);return}
   const{data:articleSnapshot,error:snapshotError}=await supabase.from('articles').select('title,content').eq('id',article.id).single();
   if(snapshotError||!articleSnapshot){setMsg('Gagal mengambil naskah untuk catatan revisi: '+(snapshotError?.message||'naskah tidak ditemukan'));setBusy(null);return}
   const{data:noteRow,error:noteError}=await supabase.from('revisions').insert({article_id:article.id,editor_id:user.id,title:articleSnapshot.title,content:articleSnapshot.content,note:note!.trim()}).select('id').single();
   if(noteError){setMsg('Catatan revisi gagal disimpan: '+noteError.message);setBusy(null);return}
   revisionNoteId=noteRow.id;
  }
  const update:any={status:next};
  if(next==='published'){update.published_at=new Date().toISOString();update.scheduled_at=null}
  else {update.published_at=null;update.scheduled_at=null}
  const{error}=await supabase.from('articles').update(update).eq('id',article.id);
  if(error){if(revisionNoteId)await supabase.from('revisions').delete().eq('id',revisionNoteId);setMsg('Perubahan status gagal: '+error.message);setBusy(null);return}
  await logAdminActivity(next==='published'?'article_published':'article_status_changed','article',article.id,{from:article.status,to:next});
  setMsg(next==='published'?'Berita berhasil diterbitkan.':next==='in_review'?'Berita dikirim untuk review.':next==='revision'?'Berita dikembalikan untuk revisi.':'Berita ditandai siap terbit.');
  setBusy(null);setRevisionTarget(null);setRevisionNote('');await load();
 }
 return <><div className="eyebrow">Alur kerja redaksi</div><h1>Antrean Editorial</h1><p className="muted">Pantau posisi setiap naskah dari draft hingga siap diterbitkan. Status publikasi hanya berubah setelah tindakan redaksi.</p>
 {msg&&<p role="status" style={{padding:12,background:'#fff7ed',borderRadius:8}}>{msg}</p>}
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10,margin:'18px 0'}}>
 {stages.map(s=><button key={s.id} onClick={()=>setFilter(s.id)} aria-pressed={filter===s.id} style={{textAlign:'left',padding:14,border:'1px solid '+(filter===s.id?'#c91f2c':'#e5e5e5'),borderRadius:10,background:filter===s.id?'#fff5f5':'white',cursor:'pointer'}}><span style={{display:'block',fontSize:12,color:'#666'}}>{s.label}</span><strong style={{display:'block',fontSize:24,marginTop:4}}>{counts[s.id]||0}</strong></button>)}
 </div>
 <div style={{background:'white',border:'1px solid #eee',borderRadius:10,overflow:'hidden'}}>
 <div style={{padding:15,borderBottom:'1px solid #eee'}}><h2 style={{margin:0,fontSize:18}}>{stages.find(s=>s.id===filter)?.label}</h2><p className="muted" style={{margin:'5px 0 0',fontSize:13}}>{stages.find(s=>s.id===filter)?.help}</p></div>
 {loading?<p style={{padding:18}}>Memuat antrean…</p>:visible.length?visible.map(a=><article key={a.id} style={{padding:16,borderBottom:'1px solid #eee',display:'flex',justifyContent:'space-between',gap:14,flexWrap:'wrap'}}>
 <div style={{minWidth:220,flex:'1 1 260px'}}><strong>{a.title||'Tanpa judul'}</strong><p className="muted" style={{fontSize:12,margin:'6px 0'}}>Diperbarui {new Date(a.updated_at||a.created_at).toLocaleString('id-ID')}</p><span style={{fontSize:11,color:'#777'}}>Status: {stages.find(s=>s.id===a.status)?.label}</span></div>
 <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
 <Link href={'/admin/berita/'+a.id+'/edit'} style={{padding:'8px 11px',border:'1px solid #ddd',borderRadius:7,fontSize:12}}>Buka naskah</Link>
 {role==='journalist'&&(a.status==='draft'||a.status==='revision')&&<button disabled={!!busy} onClick={()=>void changeStatus(a,'in_review')}>Kirim untuk review</button>}
 {editors.includes(role)&&a.status==='in_review'&&<><button disabled={!!busy} onClick={()=>{setRevisionTarget(a);setRevisionNote('')}}>Minta revisi</button><button disabled={!!busy} onClick={()=>void changeStatus(a,'ready_to_publish')} style={{background:'#171717',color:'white',border:0,padding:'9px 12px',borderRadius:7}}>Setujui naskah</button></>}
 {editors.includes(role)&&a.status==='ready_to_publish'&&<><button disabled={!!busy} onClick={()=>{setRevisionTarget(a);setRevisionNote('')}}>Kembalikan revisi</button><button disabled={!!busy} onClick={()=>void changeStatus(a,'published')} style={{background:'#c91f2c',color:'white',border:0,padding:'9px 12px',borderRadius:7}}>Terbitkan</button></>}
 </div></article>):<p className="muted" style={{padding:18}}>Belum ada naskah pada tahap ini.</p>}
 </div>
 {revisionTarget&&<div role="dialog" aria-modal="true" aria-labelledby="revision-dialog-title" style={{position:'fixed',inset:0,zIndex:1000,background:'rgba(0,0,0,.45)',display:'grid',placeItems:'center',padding:16}}>
  <div style={{width:'min(560px,100%)',background:'white',borderRadius:12,padding:20,boxShadow:'0 18px 50px rgba(0,0,0,.2)'}}>
   <h2 id="revision-dialog-title" style={{marginTop:0,fontSize:20}}>Catatan revisi</h2>
   <p style={{fontSize:13,color:'#666'}}>Tuliskan bagian yang perlu diperbaiki pada naskah: <strong>{revisionTarget.title}</strong></p>
   <textarea value={revisionNote} onChange={e=>setRevisionNote(e.target.value)} rows={5} maxLength={3000} placeholder="Contoh: Perjelas kronologi kegiatan, lengkapi nama narasumber, dan tambahkan keterangan waktu pelaksanaan." style={{width:'100%',padding:12,border:'1px solid #ddd',borderRadius:8,resize:'vertical'}}/>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,marginTop:8,fontSize:12,color:'#777'}}><span>{revisionNote.length}/3000 karakter</span><span>Catatan akan terlihat oleh penulis.</span></div>
   <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:16}}>
    <button onClick={()=>{setRevisionTarget(null);setRevisionNote('')}} disabled={!!busy}>Batal</button>
    <button onClick={()=>void changeStatus(revisionTarget,'revision',revisionNote)} disabled={!!busy||!revisionNote.trim()} style={{background:'#c91f2c',color:'white',border:0,padding:'9px 13px',borderRadius:7}}>{busy===revisionTarget.id?'Menyimpan…':'Kirim catatan revisi'}</button>
   </div>
  </div>
 </div>}
 </div></>;
}
