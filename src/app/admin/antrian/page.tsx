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
 const[rows,setRows]=useState<any[]>([]);const[role,setRole]=useState('');const[userId,setUserId]=useState('');const[loading,setLoading]=useState(true);const[busy,setBusy]=useState<string|null>(null);const[msg,setMsg]=useState('');const[filter,setFilter]=useState<Stage>('in_review');const[search,setSearch]=useState('');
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
 const visible=rows.filter(r=>r.status===filter&&(role!=='journalist'||r.author_id===userId)&&(!search.trim()||(r.title||'').toLowerCase().includes(search.trim().toLowerCase())));
 const counts=stages.reduce((acc,s)=>({...acc,[s.id]:rows.filter(r=>r.status===s.id&&(role!=='journalist'||r.author_id===userId)).length}),{} as Record<Stage,number>);
 async function changeStatus(article:any,next:Stage|'published'){
  if(!supabase||busy)return;
  const journalist=role==='journalist';
  if(journalist&&(article.author_id!==userId||next!=='in_review')){setMsg('Jurnalis hanya dapat mengirim naskah miliknya untuk review.');return}
  if(!journalist&&!editors.includes(role)){setMsg('Hak akses tidak mencukupi.');return}
  if(next==='ready_to_publish'&&article.status!=='in_review'){setMsg('Hanya naskah yang sudah direview yang dapat ditandai siap terbit.');return}
  if(next==='published'&&article.status!=='ready_to_publish'){setMsg('Hanya naskah siap terbit yang dapat dipublikasikan.');return}
  if(next==='published'&&!window.confirm('Terbitkan berita ini sekarang? Berita akan tampil kepada publik.'))return;
  if(next==='revision'&&!window.confirm('Kirim berita ini kembali untuk direvisi?'))return;
  setBusy(article.id);setMsg('');
  const update:any={status:next};
  if(next==='published'){update.published_at=new Date().toISOString();update.scheduled_at=null}
  else {update.published_at=null;update.scheduled_at=null}
  const{error}=await supabase.from('articles').update(update).eq('id',article.id);
  if(error){setMsg('Perubahan status gagal: '+error.message);setBusy(null);return}
  await logAdminActivity(next==='published'?'article_published':'article_status_changed','article',article.id,{from:article.status,to:next});
  setMsg(next==='published'?'Berita berhasil diterbitkan.':next==='in_review'?'Berita dikirim untuk review.':next==='revision'?'Berita dikembalikan untuk revisi.':'Berita ditandai siap terbit.');
  setBusy(null);await load();
 }
 return <><div className="eyebrow">Alur kerja redaksi</div><h1>Antrean Editorial</h1><p className="muted">Pantau posisi setiap naskah dari draft hingga siap diterbitkan. Status publikasi hanya berubah setelah tindakan redaksi.</p>
 {msg&&<p role="status" style={{padding:12,background:'#fff7ed',borderRadius:8}}>{msg}</p>}
 <div style={{display:'flex',gap:9,alignItems:'center',flexWrap:'wrap',margin:'14px 0'}}><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari judul naskah dalam tahap ini…" aria-label="Cari judul naskah" style={{padding:10,border:'1px solid #ddd',borderRadius:8,width:340,maxWidth:'100%'}}/><button onClick={()=>void load()} disabled={loading||!!busy}>Muat ulang antrean</button></div>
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
 {editors.includes(role)&&a.status==='in_review'&&<><button disabled={!!busy} onClick={()=>void changeStatus(a,'revision')}>Minta revisi</button><button disabled={!!busy} onClick={()=>void changeStatus(a,'ready_to_publish')} style={{background:'#171717',color:'white',border:0,padding:'9px 12px',borderRadius:7}}>Setujui naskah</button></>}
 {editors.includes(role)&&a.status==='ready_to_publish'&&<><button disabled={!!busy} onClick={()=>void changeStatus(a,'revision')}>Kembalikan revisi</button><button disabled={!!busy} onClick={()=>void changeStatus(a,'published')} style={{background:'#c91f2c',color:'white',border:0,padding:'9px 12px',borderRadius:7}}>Terbitkan</button></>}
 </div></article>):<p className="muted" style={{padding:18}}>Belum ada naskah pada tahap ini.</p>}
 </div></>;
}
