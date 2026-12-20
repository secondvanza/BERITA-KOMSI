'use client';

import {useCallback,useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Eye,TrendingUp,Newspaper,CalendarDays,RefreshCw} from 'lucide-react';

type ViewRow={article_id:string;viewed_at:string;articles:{title?:string;slug?:string}|{title?:string;slug?:string}[]|null};
type Period=7|30|90;
export default function EditorialAnalytics(){
 const[period,setPeriod]=useState<Period>(30);
 const[rows,setRows]=useState<ViewRow[]>([]);
 const[loading,setLoading]=useState(true);
 const[error,setError]=useState('');
 const[updated,setUpdated]=useState<Date|null>(null);
 const load=useCallback(async()=>{
  if(!supabase){setError('Koneksi database tidak tersedia.');setLoading(false);return}
  setLoading(true);setError('');
  const since=new Date(Date.now()-period*24*60*60*1000).toISOString();
  const{data,error}=await supabase.from('article_views').select('article_id,viewed_at,articles(title,slug)').gte('viewed_at',since).order('viewed_at',{ascending:false}).limit(5000);
  if(error){setError('Data statistik tidak dapat dimuat: '+error.message);setRows([])}
  else{setRows((data||[]) as unknown as ViewRow[]);setUpdated(new Date())}
  setLoading(false);
 },[period]);
 useEffect(()=>{void load()},[load]);
 const summary=useMemo(()=>{
  const days=Array.from({length:period},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(period-1-i));return {key:d.toISOString().slice(0,10),label:d.toLocaleDateString('id-ID',{day:'2-digit',month:'short'}),count:0}});
  const dayMap=new Map(days.map(d=>[d.key,d]));
  const articles=new Map<string,{id:string;title:string;slug:string;views:number}>();
  rows.forEach(row=>{const key=new Date(row.viewed_at).toISOString().slice(0,10);const day=dayMap.get(key);if(day)day.count++;const rel=Array.isArray(row.articles)?row.articles[0]:row.articles;const old=articles.get(row.article_id);if(old)old.views++;else articles.set(row.article_id,{id:row.article_id,title:rel?.title||'Berita tanpa judul',slug:rel?.slug||'',views:1})});
  return {days,articles:[...articles.values()].sort((a,b)=>b.views-a.views).slice(0,8),unique:articles.size,peak:Math.max(1,...days.map(d=>d.count))};
 },[rows,period]);
 return <div style={{display:'grid',gap:20}}>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
   <div><div className="eyebrow">Analitik konten</div><h1 style={{margin:'6px 0'}}>Statistik Pembacaan</h1><p className="muted" style={{margin:0}}>Pantau pembacaan artikel dan performa konten portal KOMSI.</p></div>
   <button onClick={()=>void load()} disabled={loading} style={action}><RefreshCw size={16}/> Perbarui</button>
  </div>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{([7,30,90] as Period[]).map(n=><button key={n} onClick={()=>setPeriod(n)} aria-pressed={period===n} style={{...periodButton,background:period===n?'#c91f2c':'white',color:period===n?'white':'#333',borderColor:period===n?'#c91f2c':'#ddd'}}>{n} hari</button>)}</div>
  {error&&<div role="alert" style={{padding:13,border:'1px solid #f0c6c6',background:'#fff5f5',borderRadius:9,color:'#9d2020'}}>{error}</div>}
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:12}}>
   <Metric icon={<Eye size={19}/>} label="Total pembacaan" value={loading?'—':rows.length.toLocaleString('id-ID')} note={period+' hari terakhir'}/>
   <Metric icon={<Newspaper size={19}/>} label="Artikel dibaca" value={loading?'—':summary.unique.toLocaleString('id-ID')} note="Artikel dengan kunjungan tercatat"/>
   <Metric icon={<TrendingUp size={19}/>} label="Rata-rata harian" value={loading?'—':Math.round(rows.length/period).toLocaleString('id-ID')} note="Pembacaan per hari"/>
  </div>
  <section style={panel}>
   <div style={sectionHeading}><div><h2 style={{margin:0,fontSize:18}}>Tren pembacaan</h2><p className="muted" style={{margin:'5px 0 0'}}>Jumlah pembacaan harian selama {period} hari.</p></div><CalendarDays size={20}/></div>
   {loading?<p className="muted">Memuat statistik…</p>:<div style={{display:'flex',alignItems:'end',gap:Math.max(2,Math.min(9,Math.floor(420/period))),height:190,overflowX:'auto',paddingTop:16}}>{summary.days.map(day=><div key={day.key} title={day.label+': '+day.count+' pembacaan'} style={{minWidth:period===90?5:period===30?8:20,flex:1,height:'100%',display:'flex',flexDirection:'column',justifyContent:'end',alignItems:'center',gap:6}}><span style={{fontSize:10,color:'#666'}}>{day.count||''}</span><div style={{width:'100%',maxWidth:32,minHeight:day.count?3:1,height:(day.count/summary.peak*145)+'px',background:'#c91f2c',borderRadius:'5px 5px 0 0',opacity:day.count?1:.13}}/><small style={{fontSize:9,color:'#777',whiteSpace:'nowrap'}}>{period===7||period===30?day.label:day.label.split(' ')[0]}</small></div>)}</div>}
  </section>
  <section style={panel}>
   <div style={sectionHeading}><div><h2 style={{margin:0,fontSize:18}}>Artikel paling banyak dibaca</h2><p className="muted" style={{margin:'5px 0 0'}}>Peringkat berdasarkan pembacaan dalam periode terpilih.</p></div><TrendingUp size={20}/></div>
   {loading?<p className="muted">Memuat daftar artikel…</p>:summary.articles.length?<div>{summary.articles.map((a,i)=><div key={a.id} style={{display:'grid',gridTemplateColumns:'34px minmax(0,1fr) auto',gap:12,alignItems:'center',padding:'13px 0',borderTop:'1px solid #eee'}}><strong style={{color:'#c91f2c'}}>#{i+1}</strong><div style={{minWidth:0}}><strong style={{display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{a.title}</strong><small className="muted">{a.slug?'/berita/'+a.slug:'ID: '+a.id}</small></div><strong>{a.views.toLocaleString('id-ID')} <small className="muted">kali</small></strong></div>)}</div>:<p className="muted">Belum ada pembacaan yang tercatat pada periode ini.</p>}
  </section>
  <p className="muted" style={{fontSize:12,margin:0}}>Sumber: tabel article_views. Satu sesi pembaca dapat dihitung kembali sesuai mekanisme pencatatan kunjungan yang berlaku. {updated?'Diperbarui '+updated.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}):''}</p>
 </div>;
}
function Metric({icon,label,value,note}:{icon:React.ReactNode;label:string;value:string;note:string}){return <article style={panel}><div style={{display:'flex',justifyContent:'space-between',color:'#777'}}><span>{label}</span><span style={{color:'#c91f2c'}}>{icon}</span></div><strong style={{display:'block',fontSize:30,marginTop:10}}>{value}</strong><small className="muted">{note}</small></article>}
const panel:React.CSSProperties={background:'white',border:'1px solid #ececec',borderRadius:12,padding:18};
const action:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:8,padding:'10px 13px',border:'1px solid #ddd',borderRadius:8,background:'white',cursor:'pointer'};
const periodButton:React.CSSProperties={padding:'9px 14px',border:'1px solid',borderRadius:8,cursor:'pointer'};
const sectionHeading:React.CSSProperties={display:'flex',justifyContent:'space-between',alignItems:'center',gap:12};
