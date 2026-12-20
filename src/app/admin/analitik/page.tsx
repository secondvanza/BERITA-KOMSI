'use client';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {RefreshCw,TrendingUp,Newspaper,Users,CalendarDays,CheckCircle2,Clock3} from 'lucide-react';

type Article={id:string;title:string|null;status:string;author_id:string|null;created_at:string;published_at:string|null};
type Profile={id:string;full_name:string|null};
const statusNames:Record<string,string>={draft:'Draft',in_review:'Menunggu review',revision:'Revisi',ready_to_publish:'Siap terbit',scheduled:'Terjadwal',published:'Terbit',archived:'Arsip'};
const dateLabel=(d:Date)=>d.toLocaleDateString('id-ID',{day:'2-digit',month:'short'});
export default function EditorialAnalyticsPage(){
 const[articles,setArticles]=useState<Article[]>([]);const[profiles,setProfiles]=useState<Profile[]>([]);const[monthlyTarget,setMonthlyTarget]=useState(5);const[loading,setLoading]=useState(true);const[msg,setMsg]=useState('');
 async function load(){
  if(!supabase){setMsg('Koneksi database tidak tersedia.');setLoading(false);return}
  setLoading(true);setMsg('');
  const{data,error}=await supabase.from('articles').select('id,title,status,author_id,created_at,published_at').order('created_at',{ascending:false}).limit(1000);
  if(error){setMsg('Gagal memuat data artikel: '+error.message);setArticles([]);setLoading(false);return}
  const rows=(data||[]) as Article[];setArticles(rows);
  const ids=Array.from(new Set(rows.map(a=>a.author_id).filter((x):x is string=>!!x)));
  if(ids.length){const{data:people,error:profileError}=await supabase.from('profiles').select('id,full_name').in('id',ids);if(!profileError)setProfiles((people||[]) as Profile[])}
  else setProfiles([]);
  setLoading(false);
 }
 useEffect(()=>{void load()},[]);
 const now=new Date();const monthStart=new Date(now.getFullYear(),now.getMonth(),1);const currentMonthPublished=articles.filter(a=>a.status==='published'&&a.published_at&&new Date(a.published_at)>=monthStart&&new Date(a.published_at)<=now);const start=new Date(now);start.setDate(now.getDate()-29);start.setHours(0,0,0,0);
 const published=articles.filter(a=>a.status==='published'&&a.published_at&&new Date(a.published_at)<=now);
 const review=articles.filter(a=>a.status==='in_review').length;
 const ready=articles.filter(a=>a.status==='ready_to_publish').length;
 const days=useMemo(()=>Array.from({length:30},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);const key=d.toLocaleDateString('en-CA');return{key,label:dateLabel(d),created:0,published:0}}),[articles.length]);
 const timeline=days.map(day=>{const created=articles.filter(a=>new Date(a.created_at).toLocaleDateString('en-CA')===day.key).length;const live=published.filter(a=>a.published_at&&new Date(a.published_at).toLocaleDateString('en-CA')===day.key).length;return{...day,created,published:live}});
 const maxDaily=Math.max(1,...timeline.map(d=>Math.max(d.created,d.published)));
 const byStatus=Object.entries(articles.reduce<Record<string,number>>((acc,a)=>{acc[a.status]=(acc[a.status]||0)+1;return acc},{})).sort((a,b)=>b[1]-a[1]);
 const authors=articles.reduce<Record<string,{name:string;total:number;published:number;review:number}>>((acc,a)=>{if(!a.author_id)return acc;const p=profiles.find(x=>x.id===a.author_id);const row=acc[a.author_id]||(acc[a.author_id]={name:p?.full_name||'Penulis tanpa nama',total:0,published:0,review:0});row.total++;if(a.status==='published')row.published++;if(a.status==='in_review')row.review++;return acc},{});const authorRows=Object.values(authors).sort((a,b)=>b.total-a.total).slice(0,10);const monthlyAuthorRows=Object.entries(authors).map(([id,a])=>({...a,monthCount:currentMonthPublished.filter(x=>x.author_id===id).length})).sort((a,b)=>b.monthCount-a.monthCount);const monthTotal=currentMonthPublished.length;const monthGoal=monthlyTarget*Math.max(1,monthlyAuthorRows.length);const monthProgress=Math.min(100,Math.round(monthTotal/Math.max(1,monthGoal)*100));
 const cards=[{label:'Total naskah',value:articles.length,desc:'Maksimal 1.000 artikel terbaru',Icon:Newspaper},{label:'Berita terbit',value:published.length,desc:'Status terbit dan tanggal tayang valid',Icon:CheckCircle2},{label:'Menunggu review',value:review,desc:'Perlu pemeriksaan editor',Icon:Clock3},{label:'Siap diterbitkan',value:ready,desc:'Menunggu tindakan penerbitan',Icon:TrendingUp},{label:'Kontributor',value:Object.keys(authors).length,desc:'Penulis dengan artikel tercatat',Icon:Users}];
 return <div className="admin-utility-page">
  <div className="eyebrow">Data dan produktivitas redaksi</div>
  <div className="admin-utility-heading"><div><h1>Analitik Redaksi</h1><p>Pantau produktivitas penulis, alur editorial, dan ritme penerbitan KOMINFO.</p></div><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/> Muat ulang</button></div>
  {msg&&<p className="admin-utility-message" role="status">{msg}</p>}
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12,margin:'18px 0'}}>
   {cards.map(c=><section key={c.label} style={card}><div style={{display:'flex',justifyContent:'space-between',color:'#64748b',fontSize:13}}>{c.label}<c.Icon size={17}/></div><strong style={{display:'block',fontSize:30,margin:'9px 0 3px'}}>{loading?'—':c.value.toLocaleString('id-ID')}</strong><small style={{color:'#64748b'}}>{c.desc}</small></section>)}
  </div>
  <section style={panel}><div style={head}><div><h2 style={h2}>Aktivitas 30 hari terakhir</h2><p style={sub}>Perbandingan naskah dibuat dan berita diterbitkan per hari.</p></div><CalendarDays size={18}/></div>
   {loading?<p>Memuat data…</p>:<><div style={{display:'flex',gap:16,fontSize:12,margin:'12px 0'}}><span>● Naskah dibuat</span><span style={{color:'#b91c2c'}}>● Berita diterbitkan</span></div><div style={{display:'grid',gridTemplateColumns:'repeat(30,minmax(3px,1fr))',gap:4,alignItems:'end',height:150,borderBottom:'1px solid #ddd',paddingTop:10}}>{timeline.map(d=><div key={d.key} title={d.label+': '+d.created+' dibuat, '+d.published+' terbit'} style={{height:'100%',display:'flex',alignItems:'end',gap:1}}><div style={{flex:1,minHeight:d.created?3:0,height:(d.created/maxDaily*100)+'%',background:'#94a3b8',borderRadius:'3px 3px 0 0'}}/><div style={{flex:1,minHeight:d.published?3:0,height:(d.published/maxDaily*100)+'%',background:'#b91c2c',borderRadius:'3px 3px 0 0'}}/></div>)}</div><div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'#64748b',marginTop:7}}><span>{timeline[0]?.label}</span><span>{timeline[14]?.label}</span><span>{timeline[29]?.label}</span></div></>}
  </section>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:14,marginTop:14}}>
   <section style={panel}><h2 style={h2}>Komposisi status naskah</h2><p style={sub}>Seluruh status dalam data yang berhasil dimuat.</p>{loading?<p>Memuat…</p>:byStatus.map(([status,count])=><div key={status} style={{marginTop:13}}><div style={{display:'flex',justifyContent:'space-between',fontSize:13,marginBottom:5}}><span>{statusNames[status]||status}</span><strong>{count}</strong></div><div style={{height:7,background:'#eee',borderRadius:10,overflow:'hidden'}}><div style={{height:'100%',width:(count/Math.max(1,articles.length)*100)+'%',background:status==='published'?'#16803c':status==='in_review'?'#d49a28':'#64748b'}}/></div></div>)}</section>
   <section style={panel}><h2 style={h2}>Produktivitas penulis</h2><p style={sub}>10 kontributor dengan jumlah naskah terbanyak.</p>{loading?<p>Memuat…</p>:authorRows.length?authorRows.map((a,i)=><div key={a.name+i} style={{padding:'11px 0',borderBottom:'1px solid #eee'}}><div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:13}}><strong>{i+1}. {a.name}</strong><strong>{a.total} naskah</strong></div><small style={{color:'#64748b'}}>Terbit {a.published} · Review {a.review}</small></div>):<p style={sub}>Belum ada data kontributor.</p>}</section>
  </div>
  <section style={{...panel,marginTop:14}}>
   <div style={head}><div><h2 style={h2}>Target dan evaluasi kinerja bulanan</h2><p style={sub}>Capaian dihitung dari berita berstatus terbit pada bulan berjalan.</p></div><TrendingUp size={18}/></div>
   <div style={{display:'flex',alignItems:'end',gap:12,flexWrap:'wrap',margin:'16px 0'}}>
    <label style={{display:'grid',gap:5,fontSize:13,fontWeight:650}}>Target terbit per penulis / bulan<input type="number" min="1" max="100" value={monthlyTarget} onChange={e=>setMonthlyTarget(Math.max(1,Math.min(100,Number(e.target.value)||1)))} style={{width:150,padding:'9px 11px',border:'1px solid #ddd',borderRadius:8,fontSize:16}}/></label>
    <div style={{flex:1,minWidth:170}}><div style={{display:'flex',justifyContent:'space-between',fontSize:13,marginBottom:6}}><strong>Total capaian bulan ini</strong><strong>{monthTotal} / {monthGoal} berita</strong></div><div style={{height:9,background:'#eee',borderRadius:10,overflow:'hidden'}}><div style={{height:'100%',width:monthProgress+'%',background:'#16803c'}}/></div><small style={{color:'#64748b'}}>{monthProgress}% dari target gabungan kontributor aktif</small></div>
   </div>
   {loading?<p>Memuat evaluasi…</p>:monthlyAuthorRows.length?<div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13,minWidth:460}}><thead><tr style={{textAlign:'left',borderBottom:'1px solid #ddd'}}><th style={{padding:'10px 6px'}}>Penulis</th><th style={{padding:'10px 6px'}}>Terbit bulan ini</th><th style={{padding:'10px 6px'}}>Target</th><th style={{padding:'10px 6px'}}>Capaian</th></tr></thead><tbody>{monthlyAuthorRows.map((a,i)=>{const pct=Math.round(a.monthCount/monthlyTarget*100);return <tr key={a.name+i} style={{borderBottom:'1px solid #eee'}}><td style={{padding:'11px 6px',fontWeight:650}}>{a.name}</td><td style={{padding:'11px 6px'}}>{a.monthCount}</td><td style={{padding:'11px 6px'}}>{monthlyTarget}</td><td style={{padding:'11px 6px',minWidth:110}}><strong>{pct}%</strong><div style={{height:5,background:'#eee',borderRadius:8,marginTop:5,overflow:'hidden'}}><div style={{height:'100%',width:Math.min(100,pct)+'%',background:pct>=100?'#16803c':'#b91c2c'}}/></div></td></tr>})}</tbody></table></div>:<p style={sub}>Belum ada data penulis untuk dievaluasi.</p>}
   <p style={{fontSize:11,color:'#64748b',marginTop:12}}>Target saat ini berlaku selama halaman dibuka dan belum disimpan permanen. Evaluasi ini bukan penilaian otomatis; editor tetap perlu mempertimbangkan kualitas, kompleksitas, dan pembagian tugas.</p>
  </section>
  <p style={{fontSize:12,color:'#64748b',marginTop:14}}>Catatan: laporan ini bersifat baca-saja, memakai maksimal 1.000 artikel terbaru yang dapat diakses akun. Jumlah artikel penulis dihitung berdasarkan author_id, bukan jumlah aktivitas login atau jam kerja.</p>
 </div>
}
const card:React.CSSProperties={background:'#fff',border:'1px solid #ececec',borderRadius:12,padding:16};
const panel:React.CSSProperties={background:'#fff',border:'1px solid #ececec',borderRadius:12,padding:17};
const head:React.CSSProperties={display:'flex',justifyContent:'space-between',alignItems:'start',gap:12};
const h2:React.CSSProperties={fontSize:17,fontWeight:750,margin:0};
const sub:React.CSSProperties={fontSize:12,color:'#64748b',margin:'5px 0 0'};
