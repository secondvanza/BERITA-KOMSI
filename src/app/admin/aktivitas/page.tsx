'use client';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Activity,RefreshCw,Search,Download} from 'lucide-react';

type LogRow={id:number;actor_id:string|null;action:string;entity_type:string|null;entity_id:string|null;details:Record<string,unknown>|null;created_at:string;profiles?:{full_name?:string|null}|{full_name?:string|null}[]|null};
export default function ActivityPage(){
 const[rows,setRows]=useState<LogRow[]>([]);const[loading,setLoading]=useState(true);const[msg,setMsg]=useState('');const[q,setQ]=useState('');
 async function load(){if(!supabase){setMsg('Koneksi database tidak tersedia.');setLoading(false);return}setLoading(true);const{data,error}=await supabase.from('activity_logs').select('id,actor_id,action,entity_type,entity_id,details,created_at,profiles(full_name)').order('created_at',{ascending:false}).limit(300);if(error){setMsg('Gagal memuat aktivitas: '+error.message);setRows([])}else{setRows((data||[]) as LogRow[]);setMsg('')}setLoading(false)}
 useEffect(()=>{void load()},[]);
 const filtered=useMemo(()=>{const needle=q.trim().toLowerCase();return rows.filter(r=>!needle||[r.action,r.entity_type,r.entity_id,JSON.stringify(r.details||{})].join(' ').toLowerCase().includes(needle))},[rows,q]);
 const actor=(r:LogRow)=>Array.isArray(r.profiles)?r.profiles[0]?.full_name:r.profiles?.full_name;
 function exportCsv(){
  if(!filtered.length)return;
  const cell=(value:unknown)=>{
   let valueText=value==null?'':String(value);
   if(['=','+','-','@'].includes(valueText.charAt(0))||valueText.charCodeAt(0)===9||valueText.charCodeAt(0)===13)valueText="'"+valueText;
   return '"'+valueText.replaceAll('"','""')+'"';
  };
  const header=['Waktu','Pelaku','Aksi','Jenis Entitas','ID Entitas','Detail'];
  const lines=[header,...filtered.map(r=>[
   new Date(r.created_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}),
   actor(r)||'Pengguna tidak diketahui',r.action,r.entity_type||'',r.entity_id||'',JSON.stringify(r.details||{})
  ])].map(row=>row.map(cell).join(','));
  const blob=new Blob([String.fromCharCode(0xfeff)+lines.join(String.fromCharCode(13,10))],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='aktivitas-admin-komsi-'+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(link);link.click();link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className="admin-utility-page"><div className="eyebrow">Keamanan dan transparansi</div><div className="admin-utility-heading"><div><h1>Aktivitas Admin</h1><p>Riwayat tindakan redaksi yang tercatat oleh sistem.</p></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" onClick={exportCsv} disabled={loading||!filtered.length}><Download size={15}/> Ekspor CSV</button><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Muat ulang</button></div></div>
 {msg&&<p className="admin-utility-message" role="status">{msg}</p>}
 <div className="admin-utility-toolbar"><label><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari aktivitas, modul, atau ID…"/></label><span>{filtered.length} aktivitas ditampilkan</span></div>
 <section className="admin-utility-list">{loading?<p className="admin-utility-empty">Memuat riwayat aktivitas…</p>:filtered.length?filtered.map(r=><article className="admin-activity-row" key={r.id}><span className="admin-activity-icon"><Activity size={17}/></span><div className="admin-activity-copy"><strong>{r.action.replaceAll('_',' ')}</strong><p>{actor(r)||'Pengguna tidak diketahui'} · {r.entity_type||'Aktivitas umum'}{r.entity_id?' · '+r.entity_id:''}</p>{r.details&&Object.keys(r.details).length>0&&<details><summary>Detail aktivitas</summary><pre>{JSON.stringify(r.details,null,2)}</pre></details>}</div><time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</time></article>):<p className="admin-utility-empty">Belum ada aktivitas yang cocok. Catatan yang tersedia bergantung pada tindakan yang sudah dicatat aplikasi.</p>}</section>
 <p className="admin-utility-footnote">Riwayat ini bersifat baca-saja. Sistem hanya menampilkan catatan yang sudah tersimpan pada tabel aktivitas.</p></div>
}
