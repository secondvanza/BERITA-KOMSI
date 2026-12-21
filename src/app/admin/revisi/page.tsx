'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';

const canRestore=['super_admin','admin','editor','editor_in_chief'];
export default function Revisions(){
 const[rows,setRows]=useState<any[]>([]);
 const[role,setRole]=useState('');
 const[loading,setLoading]=useState(true);
 const[busy,setBusy]=useState<string|null>(null);
 const[msg,setMsg]=useState('');
 const[selected,setSelected]=useState<any|null>(null);
 const[compareA,setCompareA]=useState('');
 const[compareB,setCompareB]=useState('');
 const[query,setQuery]=useState('');
 async function load(){
  if(!supabase){setLoading(false);return}
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setLoading(false);return}
  const[{data:profile},{data,error}]=await Promise.all([
   supabase.from('profiles').select('role').eq('id',user.id).maybeSingle(),
   supabase.from('revisions').select('id,article_id,editor_id,title,content,note,created_at,articles(title),profiles(full_name)').order('created_at',{ascending:false}).limit(200)
  ]);
  setRole(profile?.role||'');
  if(error)setMsg('Gagal memuat riwayat: '+error.message);
  setRows(data||[]);setLoading(false);
 }
 useEffect(()=>{void load()},[]);
 const filtered=useMemo(()=>rows.filter(r=>(r.title||'').toLowerCase().includes(query.toLowerCase())||(r.articles?.title||r.articles?.[0]?.title||'').toLowerCase().includes(query.toLowerCase())),[rows,query]);
 const first=rows.find(r=>r.id===compareA);
 const second=rows.find(r=>r.id===compareB);
 const sameArticle=!!first&&!!second&&first.article_id===second.article_id;
 async function restore(revision:any){
  if(!supabase||!canRestore.includes(role)||busy)return;
  if(!window.confirm('Pulihkan versi “'+revision.title+'”? Isi berita saat ini akan disimpan dahulu sebagai revisi baru.'))return;
  setBusy(revision.id);setMsg('');
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setMsg('Sesi login berakhir.');setBusy(null);return}
  const{data:current,error:readError}=await supabase.from('articles').select('title,content').eq('id',revision.article_id).maybeSingle();
  if(readError||!current){setMsg('Berita asal tidak ditemukan atau tidak dapat diakses.');setBusy(null);return}
  const{error:snapshotError}=await supabase.from('revisions').insert({article_id:revision.article_id,editor_id:user.id,title:current.title,content:current.content,note:'Snapshot otomatis sebelum pemulihan revisi'});
  if(snapshotError){setMsg('Tidak dapat menyimpan snapshot saat ini: '+snapshotError.message);setBusy(null);return}
  const{error:updateError}=await supabase.from('articles').update({title:revision.title,content:revision.content}).eq('id',revision.article_id);
  if(updateError){setMsg('Gagal memulihkan revisi: '+updateError.message);setBusy(null);return}
  await supabase.from('activity_logs').insert({actor_id:user.id,action:'article_revision_restored',entity_type:'article',entity_id:revision.article_id,details:{revision_id:revision.id}});
  setMsg('Versi berita berhasil dipulihkan. Status publikasi tidak diubah.');
  setBusy(null);setSelected(null);setCompareA('');setCompareB('');await load();
 }
 return <><div className="eyebrow">Riwayat redaksi</div><h1>Riwayat Revisi</h1>
  <p className="muted">Telusuri versi naskah, bandingkan dua snapshot dari berita yang sama, dan pulihkan versi bila diperlukan.</p>
  {msg&&<p role="status">{msg}</p>}
  <section style={{...panel,padding:14,marginBottom:16}}>
   <b>Perbandingan versi</b>
   <p className="muted" style={{fontSize:13}}>Pilih versi A dan B pada daftar di bawah. Perbandingan hanya tersedia untuk berita yang sama.</p>
   {first&&<p style={{fontSize:13,margin:'6px 0'}}>Versi A: <b>{first.title}</b> · {new Date(first.created_at).toLocaleString('id-ID')}</p>}
   {second&&<p style={{fontSize:13,margin:'6px 0'}}>Versi B: <b>{second.title}</b> · {new Date(second.created_at).toLocaleString('id-ID')}</p>}
   {compareA&&compareB&&!sameArticle&&<p role="alert" style={{color:'#b42318'}}>Kedua versi berasal dari berita berbeda. Pilih dua versi dari berita yang sama.</p>}
   {sameArticle&&<div style={{marginTop:12}}>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:12}}>
     {[first,second].map((r,i)=><div key={r.id} style={{border:'1px solid #e5e7eb',borderRadius:8,padding:12,minWidth:0}}>
      <strong>Versi {i?'B':'A'}</strong><h3 style={{fontSize:15,margin:'8px 0'}}>{r.title}</h3>
      <div style={{whiteSpace:'pre-wrap',maxHeight:360,overflow:'auto',fontSize:13,lineHeight:1.6}}>{extractText(r.content)||'Tidak ada teks.'}</div>
     </div>)}
    </div>
    <p style={{fontSize:12,color:'#64748b',marginTop:10}}>Perubahan judul: {first.title===second.title?'Tidak ada':'Berbeda'}. Perubahan isi: {extractText(first.content)===extractText(second.content)?'Tidak ada':'Terdapat perbedaan teks'}.</p>
   </div>}
   {(compareA||compareB)&&<button type="button" onClick={()=>{setCompareA('');setCompareB('')}} style={{marginTop:8}}>Hapus pilihan perbandingan</button>}
  </section>
  <label htmlFor="revision-search">Cari judul versi atau berita</label>
  <input id="revision-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ketik judul berita…" style={field}/>
  <div style={panel}>
   {loading&&<p className="muted" style={{padding:14}}>Memuat riwayat…</p>}
   {!loading&&!filtered.length&&<p className="muted" style={{padding:14}}>Tidak ada riwayat yang cocok.</p>}
   {filtered.map(r=><article key={r.id} style={{padding:14,borderBottom:'1px solid #eee'}}>
    <b>{r.title}</b><p className="muted">{r.articles?.title||r.articles?.[0]?.title||'Berita dihapus'} · {r.profiles?.full_name||r.profiles?.[0]?.full_name||'Redaksi'} · {new Date(r.created_at).toLocaleString('id-ID')}</p>
    <small>{r.note||'Snapshot revisi'}</small>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:9}}>
     <button type="button" onClick={()=>setCompareA(r.id)} aria-pressed={compareA===r.id}>Pilih versi A</button>
     <button type="button" onClick={()=>setCompareB(r.id)} aria-pressed={compareB===r.id}>Pilih versi B</button>
     <button type="button" onClick={()=>setSelected(selected?.id===r.id?null:r)}>{selected?.id===r.id?'Tutup pratinjau':'Pratinjau versi'}</button>
     {canRestore.includes(role)&&<button type="button" disabled={!!busy} onClick={()=>void restore(r)}>{busy===r.id?'Memulihkan…':'Pulihkan versi ini'}</button>}
     <Link href={'/admin/berita/'+r.article_id+'/edit'}>Buka berita</Link>
    </div>
    {selected?.id===r.id&&<div style={{marginTop:12,padding:14,background:'#fafafa',borderRadius:7}}>
     <b>Pratinjau isi versi tersimpan</b>
     <div style={{whiteSpace:'pre-wrap',maxHeight:280,overflow:'auto',marginTop:8}}>{extractText(r.content)||'Versi ini tidak memiliki teks.'}</div>
    </div>}
   </article>)}
  </div>
 </>;
}
function extractText(node:any):string{
 if(!node)return '';
 if(typeof node==='string')return node;
 if(Array.isArray(node))return node.map(extractText).join('\n');
 if(node.type==='text')return node.text||'';
 return extractText(node.content);
}
const panel:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10};
const field:React.CSSProperties={width:'100%',padding:'11px 12px',border:'1px solid #d1d5db',borderRadius:8,margin:'6px 0 16px'};
