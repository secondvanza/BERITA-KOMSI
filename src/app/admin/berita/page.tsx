'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';
import {Plus,Search,Trash2,ExternalLink} from 'lucide-react';

const pageSize=10;
export default function Articles(){
 const[items,setItems]=useState<any[]>([]);
 const[q,setQ]=useState('');
 const[loading,setLoading]=useState(true);
 const[status,setStatus]=useState('all');
 const[categories,setCategories]=useState<any[]>([]);
 const[category,setCategory]=useState('all');
 const[sort,setSort]=useState('newest');
 const[role,setRole]=useState('');
 const[page,setPage]=useState(1);
 const[total,setTotal]=useState(0);
 const[message,setMessage]=useState('');

 useEffect(()=>{let active=true;(async()=>{
  if(!supabase)return;
  const{data:categoryRows}=await supabase.from('categories').select('id,name').order('name');
  if(active)setCategories(categoryRows||[]);
  const{data:{user}}=await supabase.auth.getUser();
  if(user){const{data:profile}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();if(active)setRole(profile?.role||'');}
 })();return()=>{active=false}},[]);

 useEffect(()=>{
  let active=true;
  const timer=window.setTimeout(async()=>{
   if(!supabase){setLoading(false);return}
   setLoading(true);setMessage('');
   let query=supabase.from('articles').select('id,title,slug,status,created_at,category_id,categories(name)',{count:'exact'}).order('created_at',{ascending:sort==='oldest'});
   if(status!=='all')query=query.eq('status',status);
   if(category!=='all')query=query.eq('category_id',category);
   if(q.trim())query=query.ilike('title','%'+q.trim()+'%');
   const{data,error,count}=await query.range((page-1)*pageSize,page*pageSize-1);
   if(!active)return;
   if(error){setMessage('Gagal memuat berita: '+error.message);setItems([]);setTotal(0)}
   else{setItems(data||[]);setTotal(count||0)}
   setLoading(false);
  },250);
  return()=>{active=false;window.clearTimeout(timer)}
 },[page,q,status,category,sort]);

 const pageCount=Math.max(1,Math.ceil(total/pageSize));
 async function remove(id:string){
  if(!['super_admin','admin','editor_in_chief'].includes(role)){setMessage('Hak akses tidak mencukupi untuk menghapus berita.');return}
  if(!confirm('Hapus berita ini secara permanen?'))return;
  const{error}=await supabase!.from('articles').delete().eq('id',id);
  if(error){setMessage('Gagal menghapus berita: '+error.message);return}
  await logAdminActivity('article_deleted','article',id);setMessage('Berita berhasil dihapus.');setItems(rows=>rows.filter(row=>row.id!==id));setTotal(n=>Math.max(0,n-1));setPage(p=>Math.max(1,p-(items.length===1&&p>1?1:0)));
  window.setTimeout(()=>setMessage(''),2500);
 }
 async function publish(id:string){
  if(!confirm('Terbitkan berita ini sekarang? Berita akan tampil kepada publik.'))return;
  if(!['super_admin','admin','editor','editor_in_chief'].includes(role)){setMessage('Hanya editor atau admin yang dapat menerbitkan berita.');return}
  const{error}=await supabase!.from('articles').update({status:'published',published_at:new Date().toISOString(),scheduled_at:null}).eq('id',id);
  if(error){setMessage('Gagal menerbitkan berita: '+error.message);return}
  await logAdminActivity('article_published','article',id);setMessage('Berita berhasil diterbitkan.');
  if(status==='all')setItems(rows=>rows.map(row=>row.id===id?{...row,status:'published'}:row));
  else{setItems(rows=>rows.filter(row=>row.id!==id));setTotal(n=>Math.max(0,n-1));}
 }
 return <>
  <div className="eyebrow">Manajemen konten</div>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap'}}><h1>Semua Berita</h1><Link href="/admin/berita/tambah" style={{background:'#c91f2c',color:'white',padding:12,borderRadius:7}}><Plus size={16} style={{verticalAlign:'middle'}}/> Tambah berita</Link></div>
  <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:15}}>
   <div style={search}><Search size={17}/><input placeholder="Cari judul berita…" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}} style={{border:0,outline:0,width:'100%'}}/></div>
   <select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}} style={{padding:10,border:'1px solid #ddd',borderRadius:8}}><option value="all">Semua status</option>{['draft','in_review','revision','ready_to_publish','published','scheduled','archived'].map(s=><option key={s} value={s}>{({draft:'Draft',in_review:'Menunggu Review',revision:'Revisi',ready_to_publish:'Siap Terbit',published:'Terbit',scheduled:'Terjadwal',archived:'Arsip'} as Record<string,string>)[s]}</option>)}</select>
   <select value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}} style={{padding:10,border:'1px solid #ddd',borderRadius:8}}><option value="all">Semua kategori</option>{categories.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>
   <select value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}} style={{padding:10,border:'1px solid #ddd',borderRadius:8}}><option value="newest">Terbaru</option><option value="oldest">Terlama</option></select>
  </div>
  {message&&<p role="status" className="muted">{message}</p>}
  <div style={{background:'white',border:'1px solid #eee',borderRadius:10,marginTop:20,overflowX:'auto'}}>
   <table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}><thead><tr>{['Judul','Kategori','Status','Dibuat','Aksi'].map(x=><th key={x} style={cell}>{x}</th>)}</tr></thead>
    <tbody>{loading?<tr><td colSpan={5} style={cell}>Memuat…</td></tr>:items.length?items.map(a=><tr key={a.id}><td style={cell}><b>{a.title}</b></td><td style={cell}>{(Array.isArray(a.categories)?a.categories[0]?.name:a.categories?.name)||'—'}</td><td style={cell}>{({draft:'Draft',in_review:'Menunggu Review',revision:'Revisi',ready_to_publish:'Siap Terbit',published:'Terbit',scheduled:'Terjadwal',archived:'Arsip'} as Record<string,string>)[a.status]||a.status}</td><td style={cell}>{new Date(a.created_at).toLocaleDateString('id-ID')}</td><td style={cell}><div style={{display:'flex',gap:9}}><Link href={'/admin/berita/'+a.id+'/edit'} title="Edit"><ExternalLink size={16}/></Link>{a.status==='ready_to_publish'&&['super_admin','admin','editor','editor_in_chief'].includes(role)&&<button onClick={()=>publish(a.id)}>Terbitkan</button>}{['super_admin','admin','editor_in_chief'].includes(role)&&<button onClick={()=>remove(a.id)} title="Hapus"><Trash2 size={16}/></button>}</div></td></tr>):<tr><td colSpan={5} style={cell}>Tidak ada berita yang cocok.</td></tr>}</tbody>
   </table>
  </div>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginTop:14,flexWrap:'wrap'}}>
   <span className="muted">Menampilkan {total?((page-1)*pageSize+1):0}–{Math.min(page*pageSize,total)} dari {total} berita</span>
   <div style={{display:'flex',gap:8,alignItems:'center'}}><button disabled={page<=1||loading} onClick={()=>setPage(p=>Math.max(1,p-1))}>Sebelumnya</button><span>Halaman {page} / {pageCount}</span><button disabled={page>=pageCount||loading} onClick={()=>setPage(p=>Math.min(pageCount,p+1))}>Berikutnya</button></div>
  </div>
 </>;
}
const cell:React.CSSProperties={padding:13,borderBottom:'1px solid #eee'};
const search:React.CSSProperties={display:'flex',alignItems:'center',gap:8,background:'white',border:'1px solid #ddd',padding:10,borderRadius:8,width:350,maxWidth:'100%'};
