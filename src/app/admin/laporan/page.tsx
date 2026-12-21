'use client';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Download,RefreshCw,FileSpreadsheet,CalendarRange} from 'lucide-react';

type Article={id:string;title:string|null;status:string;author_id:string|null;created_at:string;published_at:string|null};
type Profile={id:string;full_name:string|null};
const labels:Record<string,string>={draft:'Draft',in_review:'Menunggu review',revision:'Revisi',ready_to_publish:'Siap terbit',scheduled:'Terjadwal',published:'Terbit',archived:'Arsip'};
const csvCell=(v:unknown)=>{let value=String(v??'');const first=value[0];if(first==='='||first==='+'||first==='-'||first==='@'||first==='\t'||first==='\r')value="'"+value;return '"'+value.replace(/"/g,'""')+'"'};
export default function EditorialReportsPage(){
 const[articles,setArticles]=useState<Article[]>([]);const[profiles,setProfiles]=useState<Profile[]>([]);const[month,setMonth]=useState(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')});const[loading,setLoading]=useState(true);const[msg,setMsg]=useState('');
 async function load(){
  if(!supabase){setMsg('Koneksi database tidak tersedia.');setLoading(false);return}
  setLoading(true);setMsg('');
  const rows:Article[]=[];let offset=0;const batchSize=500;
  while(true){
   const{data,error}=await supabase.from('articles').select('id,title,status,author_id,created_at,published_at').order('created_at',{ascending:false}).range(offset,offset+batchSize-1);
   if(error){setMsg('Gagal memuat laporan: '+error.message);setArticles([]);setLoading(false);return}
   const batch=(data||[]) as Article[];rows.push(...batch);if(batch.length<batchSize)break;offset+=batchSize;
  }
  setArticles(rows);
  const ids=Array.from(new Set(rows.map(a=>a.author_id).filter((x):x is string=>!!x)));
  if(ids.length){const{data:people,error:profileError}=await supabase.from('profiles').select('id,full_name').in('id',ids);if(!profileError)setProfiles((people||[]) as Profile[])}
  else setProfiles([]);
  setLoading(false);
 }
 useEffect(()=>{void load()},[]);
 const [year,monthNum]=month.split('-').map(Number);
 const start=new Date(year,monthNum-1,1);const end=new Date(year,monthNum,1);
 const created=useMemo(()=>articles.filter(a=>{const d=new Date(a.created_at);return d>=start&&d<end}),[articles,month]);
 const published=useMemo(()=>articles.filter(a=>a.status==='published'&&a.published_at&&new Date(a.published_at)>=start&&new Date(a.published_at)<end),[articles,month]);
 const authorStats=useMemo(()=>{const ids=Array.from(new Set([...created,...published].map(a=>a.author_id).filter((x):x is string=>!!x)));return ids.map(id=>{const person=profiles.find(p=>p.id===id);const c=created.filter(a=>a.author_id===id);const p=published.filter(a=>a.author_id===id);return{id,name:person?.full_name||'Penulis tanpa nama',created:c.length,published:p.length,review:c.filter(a=>a.status==='in_review').length,revision:c.filter(a=>a.status==='revision').length,draft:c.filter(a=>a.status==='draft').length,ready:c.filter(a=>a.status==='ready_to_publish').length}}).sort((a,b)=>b.published-a.published||b.created-a.created)},[created,published,profiles]);
 const statusCounts=created.reduce<Record<string,number>>((acc,a)=>{acc[a.status]=(acc[a.status]||0)+1;return acc},{});
 function exportCsv(){
  const rows=[['Periode',month],['Ringkasan','Jumlah'],['Naskah dibuat',created.length],['Berita diterbitkan',published.length],[],['Nama penulis','Naskah dibuat','Berita diterbitkan','Menunggu review','Revisi','Draft','Siap terbit'],...authorStats.map(a=>[a.name,a.created,a.published,a.review,a.revision,a.draft,a.ready]),[],['Status naskah dibuat','Jumlah'],...Object.entries(statusCounts).map(([s,n])=>[labels[s]||s,n])];
  const content='\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='laporan-redaksi-'+month+'.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 }
 const metric=(label:string,value:number,desc:string)=><section style={card}><span style={{fontSize:13,color:'#64748b'}}>{label}</span><strong style={{display:'block',fontSize:30,margin:'7px 0'}}>{loading?'—':value.toLocaleString('id-ID')}</strong><small style={{color:'#64748b'}}>{desc}</small></section>;
 return <div className="admin-utility-page">
  <div className="eyebrow">Dokumentasi dan evaluasi kinerja</div>
  <div className="admin-utility-heading"><div><h1>Laporan Redaksi</h1><p>Rekap bulanan aktivitas penulisan dan penerbitan berita.</p></div><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Muat ulang</button><button type="button" onClick={exportCsv} disabled={loading}><Download size={15}/> Ekspor CSV</button></div></div>
  {msg&&<p className="admin-utility-message" role="status">{msg}</p>}
  <section style={{...card,display:'flex',alignItems:'center',gap:12,flexWrap:'wrap',margin:'18px 0'}}><CalendarRange size={19}/><label style={{fontWeight:650,fontSize:13}}>Periode laporan <input type="month" value={month} onChange={e=>setMonth(e.target.value)} style={{display:'block',marginTop:6,padding:'9px 11px',border:'1px solid #ddd',borderRadius:8,fontSize:15}}/></label><span style={{fontSize:12,color:'#64748b'}}>Pilih bulan untuk memperbarui seluruh rekap.</span></section>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12}}>{metric('Naskah dibuat',created.length,'Dibuat pada periode terpilih')}{metric('Berita diterbitkan',published.length,'Tanggal publikasi pada periode terpilih')}{metric('Kontributor aktif',authorStats.length,'Memiliki naskah atau publikasi pada periode ini')}</div>
  <section style={{...card,marginTop:14}}><div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}}><div><h2 style={h2}>Kinerja per penulis</h2><p style={sub}>Urutan berdasarkan jumlah berita diterbitkan, lalu jumlah naskah dibuat.</p></div><FileSpreadsheet size={20}/></div>
   {loading?<p>Memuat data laporan…</p>:authorStats.length?<div style={{overflowX:'auto',marginTop:12}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13,minWidth:650}}><thead><tr style={{textAlign:'left',borderBottom:'1px solid #ddd'}}>{['Penulis','Naskah dibuat','Terbit','Review','Revisi','Draft','Siap terbit'].map(x=><th key={x} style={{padding:'11px 8px',whiteSpace:'nowrap'}}>{x}</th>)}</tr></thead><tbody>{authorStats.map(a=><tr key={a.id} style={{borderBottom:'1px solid #eee'}}><td style={{padding:'12px 8px',fontWeight:650}}>{a.name}</td>{[a.created,a.published,a.review,a.revision,a.draft,a.ready].map((v,i)=><td key={i} style={{padding:'12px 8px'}}>{v}</td>)}</tr>)}</tbody></table></div>:<p style={sub}>Tidak ada aktivitas penulis pada periode ini.</p>}
  </section>
  <section style={{...card,marginTop:14}}><h2 style={h2}>Status naskah yang dibuat</h2><p style={sub}>Status terkini dari naskah yang tanggal pembuatannya berada pada periode terpilih.</p>{loading?<p>Memuat…</p>:Object.keys(statusCounts).length?Object.entries(statusCounts).sort((a,b)=>b[1]-a[1]).map(([s,n])=><div key={s} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #eee',fontSize:13}}><span>{labels[s]||s}</span><strong>{n}</strong></div>):<p style={sub}>Belum ada naskah dibuat pada periode ini.</p>}</section>
  <p style={{fontSize:12,color:'#64748b',marginTop:14}}>Catatan: laporan memuat seluruh artikel yang dapat diakses akun melalui pengambilan data bertahap. Status naskah mencerminkan status saat laporan dibuka, bukan riwayat perubahan status. Ekspor CSV berisi rekap yang sedang ditampilkan.</p>
 </div>
}
const card:React.CSSProperties={background:'#fff',border:'1px solid #ececec',borderRadius:12,padding:17};
const h2:React.CSSProperties={fontSize:17,fontWeight:750,margin:0};
const sub:React.CSSProperties={fontSize:12,color:'#64748b',margin:'5px 0 0'};
