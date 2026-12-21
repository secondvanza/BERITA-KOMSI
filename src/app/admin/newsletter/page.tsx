'use client';

import {useCallback,useEffect,useState} from 'react';
import {Download,RefreshCw,Search,Trash2,Users} from 'lucide-react';
import {supabase} from '@/lib/supabase';

type Subscriber={id:string;email:string;created_at:string};
const PAGE_SIZE=50;
const panel:React.CSSProperties={background:'#fff',border:'1px solid #e8e8e8',borderRadius:12,padding:16};
const field:React.CSSProperties={border:'1px solid #ddd',borderRadius:8,padding:'10px 12px',minWidth:0};
const action:React.CSSProperties={display:'inline-flex',alignItems:'center',justifyContent:'center',gap:7,border:'1px solid #ddd',borderRadius:8,padding:'9px 12px',background:'#fff',cursor:'pointer'};

function csvCell(value:string){const safe=/^[=+\\-@\\t\\r]/.test(value)?"'"+value:value;return '"'+safe.replace(/"/g,'""')+'"'}

export default function Newsletter(){
 const[rows,setRows]=useState<Subscriber[]>([]);
 const[loading,setLoading]=useState(true);
 const[exporting,setExporting]=useState(false);
 const[message,setMessage]=useState('');
 const[query,setQuery]=useState('');
 const[appliedQuery,setAppliedQuery]=useState('');
 const[page,setPage]=useState(0);
 const[total,setTotal]=useState(0);

 const load=useCallback(async()=>{
  if(!supabase){setMessage('Koneksi database tidak tersedia.');setLoading(false);return}
  setLoading(true);setMessage('');
  let request=supabase.from('newsletter_subscribers').select('id,email,created_at',{count:'exact'}).order('created_at',{ascending:false}).range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1);
  if(appliedQuery.trim())request=request.ilike('email','%'+appliedQuery.trim()+'%');
  const{data,error,count}=await request;
  if(error){setMessage('Gagal memuat pelanggan newsletter: '+error.message);setRows([]);setTotal(0)}
  else{setRows((data||[]) as Subscriber[]);setTotal(count||0)}
  setLoading(false);
 },[page,appliedQuery]);

 useEffect(()=>{void load()},[load]);

 async function removeSubscriber(row:Subscriber){
  if(!supabase||!window.confirm('Hapus alamat '+row.email+' dari daftar newsletter?'))return;
  const{error}=await supabase.from('newsletter_subscribers').delete().eq('id',row.id);
  if(error){setMessage('Gagal menghapus pelanggan: '+error.message);return}
  setMessage('Alamat email berhasil dihapus dari daftar.');
  if(rows.length===1&&page>0)setPage(p=>p-1);else await load();
 }

 async function exportCsv(){
  if(!supabase)return;
  setExporting(true);setMessage('');
  const all:Subscriber[]=[];
  let from=0;
  while(true){
   let request=supabase.from('newsletter_subscribers').select('id,email,created_at').order('created_at',{ascending:false}).range(from,from+499);
   if(appliedQuery.trim())request=request.ilike('email','%'+appliedQuery.trim()+'%');
   const{data,error}=await request;
   if(error){setMessage('Ekspor gagal: '+error.message);setExporting(false);return}
   const batch=(data||[]) as Subscriber[];
   all.push(...batch);
   if(batch.length<500)break;
   from+=500;
  }
  const lines=[['Email','Tanggal berlangganan'].map(csvCell).join(','),...all.map(row=>[row.email,new Date(row.created_at).toISOString()].map(csvCell).join(','))];
  const blob=new Blob(['\\uFEFF'+lines.join('\\r\\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download='newsletter-komsi-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
  setMessage(all.length+' alamat email berhasil diekspor.');setExporting(false);
 }

 function search(event:React.FormEvent){event.preventDefault();setPage(0);setAppliedQuery(query.trim())}
 const pageCount=Math.max(1,Math.ceil(total/PAGE_SIZE));

 return <div style={{display:'grid',gap:18}}>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
   <div><div className="eyebrow">Pembaca</div><h1 style={{margin:'6px 0'}}>Newsletter</h1><p className="muted" style={{margin:0}}>Kelola daftar alamat email pembaca yang berlangganan informasi KOMSI.</p></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
    <button type="button" onClick={()=>void load()} disabled={loading} style={action}><RefreshCw size={16}/> Muat ulang</button>
    <button type="button" onClick={()=>void exportCsv()} disabled={exporting||loading||total===0} style={{...action,background:'#b91c2c',borderColor:'#b91c2c',color:'#fff'}}><Download size={16}/>{exporting?'Mengekspor…':'Ekspor CSV'}</button>
   </div>
  </div>

  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>
   <div style={panel}><div className="muted" style={{display:'flex',gap:7,alignItems:'center'}}><Users size={17}/> Total pelanggan</div><strong style={{display:'block',fontSize:28,marginTop:7}}>{loading?'—':total.toLocaleString('id-ID')}</strong></div>
   <div style={panel}><div className="muted">Ditampilkan di halaman ini</div><strong style={{display:'block',fontSize:28,marginTop:7}}>{loading?'—':rows.length.toLocaleString('id-ID')}</strong></div>
  </div>

  <form onSubmit={search} style={{display:'flex',gap:8,flexWrap:'wrap'}}>
   <div style={{...field,display:'flex',alignItems:'center',gap:8,flex:1}}><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari alamat email…" aria-label="Cari alamat email" style={{border:0,outline:0,width:'100%',background:'transparent'}}/></div>
   <button type="submit" style={action}>Cari</button>
   {appliedQuery&&<button type="button" style={action} onClick={()=>{setQuery('');setAppliedQuery('');setPage(0)}}>Hapus filter</button>}
  </form>

  {message&&<p role="status" className="muted" style={{margin:0}}>{message}</p>}
  <section style={panel}>
   <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap',marginBottom:10}}>
    <strong>Daftar pelanggan</strong><span className="muted" style={{fontSize:13}}>{total?((page*PAGE_SIZE)+1)+'–'+Math.min((page+1)*PAGE_SIZE,total)+' dari '+total.toLocaleString('id-ID'):'0 pelanggan'}</span>
   </div>
   {loading?<p className="muted">Memuat daftar pelanggan…</p>:rows.length===0?<p className="muted">{appliedQuery?'Tidak ditemukan alamat email yang cocok.':'Belum ada pelanggan newsletter.'}</p>:<div style={{overflowX:'auto'}}>
    <table style={{width:'100%',borderCollapse:'collapse',textAlign:'left',fontSize:14}}>
     <thead><tr><th style={{padding:'10px 8px',borderBottom:'1px solid #eee'}}>Alamat email</th><th style={{padding:'10px 8px',borderBottom:'1px solid #eee'}}>Tanggal berlangganan</th><th style={{padding:'10px 8px',borderBottom:'1px solid #eee',textAlign:'right'}}>Tindakan</th></tr></thead>
     <tbody>{rows.map(row=><tr key={row.id}><td style={{padding:'12px 8px',borderBottom:'1px solid #f0f0f0',fontWeight:600}}>{row.email}</td><td style={{padding:'12px 8px',borderBottom:'1px solid #f0f0f0',whiteSpace:'nowrap'}}>{new Date(row.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</td><td style={{padding:'12px 8px',borderBottom:'1px solid #f0f0f0',textAlign:'right'}}><button type="button" onClick={()=>void removeSubscriber(row)} aria-label={'Hapus '+row.email} title="Hapus pelanggan" style={{...action,color:'#b91c2c',padding:8}}><Trash2 size={16}/></button></td></tr>)}</tbody>
    </table>
   </div>}
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,marginTop:14,flexWrap:'wrap'}}>
    <span className="muted" style={{fontSize:12}}>Ekspor CSV mencakup seluruh hasil filter, bukan hanya halaman yang sedang dibuka.</span>
    <div style={{display:'flex',alignItems:'center',gap:8}}><button type="button" style={action} disabled={page===0||loading} onClick={()=>setPage(p=>Math.max(0,p-1))}>Sebelumnya</button><span className="muted" style={{fontSize:13}}>Halaman {page+1} / {pageCount}</span><button type="button" style={action} disabled={page+1>=pageCount||loading} onClick={()=>setPage(p=>p+1)}>Berikutnya</button></div>
   </div>
  </section>
 </div>;
}
