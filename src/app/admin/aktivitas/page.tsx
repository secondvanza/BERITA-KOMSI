'use client';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Activity,RefreshCw,Search,Download} from 'lucide-react';

type LogRow={id:number;actor_id:string|null;action:string;entity_type:string|null;entity_id:string|null;details:Record<string,unknown>|null;created_at:string;profiles?:{full_name?:string|null}|{full_name?:string|null}[]|null};
export default function ActivityPage(){
 const[rows,setRows]=useState<LogRow[]>([]);
 const[loading,setLoading]=useState(true);
 const[msg,setMsg]=useState('');
 const[q,setQ]=useState('');
 const[action,setAction]=useState('all');
 const[fromDate,setFromDate]=useState('');
 const[toDate,setToDate]=useState('');
 async function load(){
  if(!supabase){setMsg('Koneksi database tidak tersedia.');setLoading(false);return}
  setLoading(true);
  const{data,error}=await supabase.from('activity_logs').select('id,actor_id,action,entity_type,entity_id,details,created_at,profiles(full_name)').order('created_at',{ascending:false}).limit(1000);
  if(error){setMsg('Gagal memuat aktivitas: '+error.message);setRows([])}
  else{setRows((data||[]) as LogRow[]);setMsg('')}
  setLoading(false);
 }
 useEffect(()=>{void load()},[]);
 const actions=useMemo(()=>Array.from(new Set(rows.map(r=>r.action))).sort(),[rows]);
 const filtered=useMemo(()=>{
  const needle=q.trim().toLowerCase();
  return rows.filter(r=>{
   const matchText=!needle||[r.action,r.entity_type,r.entity_id,JSON.stringify(r.details||{}),actor(r)].join(' ').toLowerCase().includes(needle);
   const day=r.created_at.slice(0,10);
   return matchText&&(action==='all'||r.action===action)&&(!fromDate||day>=fromDate)&&(!toDate||day<=toDate);
  });
 },[rows,q,action,fromDate,toDate]);
 function actor(r:LogRow){return Array.isArray(r.profiles)?r.profiles[0]?.full_name:r.profiles?.full_name}
 function exportCsv(){
  if(!filtered.length)return;
  const cell=(value:unknown)=>{
   let v=value==null?'':String(value);
   if(['=','+','-','@'].includes(v.charAt(0))||v.charCodeAt(0)===9||v.charCodeAt(0)===13)v="'"+v;
   return '"'+v.replaceAll('"','""')+'"';
  };
  const header=['Waktu WIB','Pelaku','Aksi','Jenis Entitas','ID Entitas','Detail'];
  const lines=[header,...filtered.map(r=>[
   new Date(r.created_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}),
   actor(r)||'Pengguna tidak diketahui',r.action,r.entity_type||'',r.entity_id||'',JSON.stringify(r.details||{})
  ])].map(row=>row.map(cell).join(','));
  const blob=new Blob([String.fromCharCode(0xfeff)+lines.join(String.fromCharCode(13,10))],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;
  link.download='aktivitas-admin-komsi-'+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className="admin-utility-page">
  <div className="eyebrow">Keamanan dan transparansi</div>
  <div className="admin-utility-heading"><div><h1>Aktivitas Admin</h1><p>Telusuri tindakan redaksi, saring berdasarkan jenis dan tanggal, lalu ekspor hasilnya.</p></div>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button type="button" onClick={exportCsv} disabled={loading||!filtered.length}><Download size={15}/> Ekspor CSV</button><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Muat ulang</button></div>
  </div>
  {msg&&<p className="admin-utility-message" role="status">{msg}</p>}
  <div className="admin-utility-toolbar"><label><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari pelaku, aktivitas, modul, atau ID…"/></label><span>{filtered.length} dari {rows.length} catatan</span></div>
  <section style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end',padding:14,background:'#fff',border:'1px solid #e5e7eb',borderRadius:10,marginBottom:14}}>
   <label style={{display:'grid',gap:5,fontSize:13}}>Jenis aktivitas<select value={action} onChange={e=>setAction(e.target.value)} style={field}><option value="all">Semua aktivitas</option>{actions.map(a=><option key={a} value={a}>{a.replaceAll('_',' ')}</option>)}</select></label>
   <label style={{display:'grid',gap:5,fontSize:13}}>Dari tanggal<input type="date" value={fromDate} max={toDate||undefined} onChange={e=>setFromDate(e.target.value)} style={field}/></label>
   <label style={{display:'grid',gap:5,fontSize:13}}>Sampai tanggal<input type="date" value={toDate} min={fromDate||undefined} onChange={e=>setToDate(e.target.value)} style={field}/></label>
   <button type="button" onClick={()=>{setQ('');setAction('all');setFromDate('');setToDate('')}}>Reset filter</button>
  </section>
  <section className="admin-utility-list">{loading?<p className="admin-utility-empty">Memuat riwayat aktivitas…</p>:filtered.length?filtered.map(r=><article className="admin-activity-row" key={r.id}><span className="admin-activity-icon"><Activity size={17}/></span><div className="admin-activity-copy"><strong>{r.action.replaceAll('_',' ')}</strong><p>{actor(r)||'Pengguna tidak diketahui'} · {r.entity_type||'Aktivitas umum'}{r.entity_id?' · '+r.entity_id:''}</p>{r.details&&Object.keys(r.details).length>0&&<details><summary>Detail aktivitas</summary><pre>{JSON.stringify(r.details,null,2)}</pre></details>}</div><time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})} WIB</time></article>):<p className="admin-utility-empty">Belum ada aktivitas yang cocok dengan filter ini.</p>}</section>
  <p className="admin-utility-footnote">Riwayat bersifat baca-saja. Ekspor CSV hanya menyertakan catatan yang sedang cocok dengan pencarian dan filter. Data yang dimuat dibatasi hingga 1.000 catatan terbaru.</p>
 </div>;
}
const field:React.CSSProperties={padding:'9px 10px',border:'1px solid #d1d5db',borderRadius:7,background:'#fff',minWidth:160};
