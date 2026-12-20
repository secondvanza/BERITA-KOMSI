'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {supabase} from '@/lib/supabase';
import {Newspaper,Eye,Clock3,Plus,CalendarDays,MessageSquare,ArrowUpRight,PenLine,AlertTriangle,ClipboardList} from 'lucide-react';
type Stats={articles:number;published:number;review:number;views:number;viewsWeek:number;events:number;comments:number};
type QueueItem={id:string;title:string|null;status:string;created_at:string;scheduled_at:string|null};
const statusLabel:Record<string,string>={in_review:'Menunggu review',revision:'Perlu revisi',ready_to_publish:'Siap terbit',scheduled:'Terjadwal'};
export default function Dashboard(){
 const router=useRouter();
 const[stats,setStats]=useState<Stats>({articles:0,published:0,review:0,views:0,viewsWeek:0,events:0,comments:0});
 const[recent,setRecent]=useState<any[]>([]);
 const[activity,setActivity]=useState<any[]>([]);
 const[queue,setQueue]=useState<QueueItem[]>([]);
 const[name,setName]=useState('Redaksi KOMSI');
 const[role,setRole]=useState('');
 const[msg,setMsg]=useState('');
 const[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;(async()=>{
  if(!supabase){router.replace('/admin/login');return}
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){router.replace('/admin/login');return}
  const{data:profile,error:profileError}=await supabase.from('profiles').select('full_name,role,is_active').eq('id',user.id).maybeSingle();
  if(profileError||!profile?.is_active){await supabase.auth.signOut();router.replace('/admin/login');return}
  if(!active)return;
  setName(profile.full_name||user.email||'Redaksi');setRole(profile.role||'');
  const weekStart=new Date(Date.now()-7*24*60*60*1000).toISOString();
  const[a,b,c,d,e,f,g]=await Promise.all([
   supabase.from('articles').select('*',{count:'exact',head:true}),
   supabase.from('articles').select('*',{count:'exact',head:true}).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()),
   supabase.from('articles').select('*',{count:'exact',head:true}).eq('status','in_review'),
   supabase.from('article_views').select('*',{count:'exact',head:true}),
   supabase.from('events').select('*',{count:'exact',head:true}),
   supabase.from('comments').select('*',{count:'exact',head:true}).eq('status','pending'),
   supabase.from('article_views').select('*',{count:'exact',head:true}).gte('viewed_at',weekStart)
  ]);
  if(!active)return;
  if([a,b,c,d,e,f,g].some(x=>x.error))setMsg('Sebagian statistik belum dapat dimuat. Periksa izin database atau muat ulang halaman.');
  setStats({articles:a.count||0,published:b.count||0,review:c.count||0,views:d.count||0,viewsWeek:g.count||0,events:e.count||0,comments:f.count||0});
  let pendingQuery=supabase.from('articles').select('id,title,status,created_at,scheduled_at,author_id').in('status',['in_review','revision','ready_to_publish','scheduled']).order('created_at',{ascending:false}).limit(12);
  if(profile.role==='journalist')pendingQuery=pendingQuery.eq('author_id',user.id);
  const[{data:articles,error:articleError},{data:logs,error:logError},{data:pending,error:pendingError}]=await Promise.all([
   supabase.from('articles').select('id,title,status,created_at').order('created_at',{ascending:false}).limit(7),
   supabase.from('activity_logs').select('id,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(8),
   pendingQuery
  ]);
  if(!active)return;
  if(articleError)setMsg('Gagal memuat berita terbaru: '+articleError.message);
  if(pendingError)setMsg('Daftar tindak lanjut belum dapat dimuat. Periksa izin database.');
  setRecent(articles||[]);setQueue((pending||[]) as QueueItem[]);
  if(!logError)setActivity(logs||[]);
  setLoading(false);
 })();return()=>{active=false}},[router]);
 const cards=[['Total berita',stats.articles,Newspaper,'Semua artikel'],['Berita terbit',stats.published,Eye,'Tayang di portal'],['Menunggu review',stats.review,Clock3,'Perlu ditinjau'],['Total pembacaan',stats.views,Eye,'Akumulasi kunjungan'],['Pembacaan 7 hari',stats.viewsWeek,Eye,'Aktivitas terbaru'],['Agenda',stats.events,CalendarDays,'Kegiatan redaksi'],['Komentar pending',stats.comments,MessageSquare,'Perlu moderasi']] as const;
 const overdue=(item:QueueItem)=>item.status==='scheduled'&&!!item.scheduled_at&&new Date(item.scheduled_at).getTime()<Date.now();
 const overdueCount=queue.filter(overdue).length;
 return <div className="admin-dashboard">
  <div className="admin-welcome"><div><div className="eyebrow">RINGKASAN REDAKSI</div><h1>Selamat datang, {name.split(' ')[0]}.</h1><p>Pantau aktivitas dan kelola konten KOMINFO dari satu tempat.</p></div><Link className="admin-primary-action" href="/admin/berita/tambah"><Plus size={18}/>Tulis berita baru</Link></div>
  {msg&&<div className="admin-notice" role="status">{msg}</div>}
  <div className="admin-section-heading"><div><h2>Ikhtisar portal</h2><p>Ringkasan performa dan aktivitas konten.</p></div></div>
  <div className="admin-stat-grid">{cards.filter(([label])=>role!=='journalist'||!['Agenda','Komentar pending'].includes(label)).map(([label,value,Icon,desc])=><article className="admin-stat-card" key={label}><div className="admin-stat-top"><span>{label}</span><span className="admin-stat-icon"><Icon size={19}/></span></div><strong>{loading?'—':value.toLocaleString('id-ID')}</strong><small>{desc}</small></article>)}</div>
  <section className="admin-panel admin-recent-panel">
   <div className="admin-panel-heading"><div><h2>Perlu tindak lanjut</h2><p>Antrian editorial yang membutuhkan perhatian redaksi.</p></div><Link href="/admin/antrian">Buka antrian <ArrowUpRight size={15}/></Link></div>
   {loading?<div className="admin-empty-state"><span className="admin-spinner"/>Memuat antrian editorial…</div>:queue.length?<><div className="admin-stat-top" style={{padding:'0 0 12px'}}><small>{queue.length} artikel dalam daftar tindak lanjut</small>{overdueCount>0&&<span className="admin-status admin-status-revision"><AlertTriangle size={13}/> {overdueCount} jadwal terlewat</span>}</div><div className="admin-recent-list">{queue.slice(0,8).map(item=><div className="admin-recent-row" key={item.id}><span className="admin-recent-icon">{overdue(item)?<AlertTriangle size={18}/>:<ClipboardList size={18}/>}</span><div className="admin-recent-copy"><strong>{item.title||'Tanpa judul'}</strong><small>{statusLabel[item.status]||item.status}{item.status==='scheduled'&&item.scheduled_at?' · '+new Date(item.scheduled_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):' · Dibuat '+new Date(item.created_at).toLocaleDateString('id-ID')}</small></div><span className={'admin-status admin-status-'+item.status}>{overdue(item)?'Jadwal terlewat':statusLabel[item.status]||item.status}</span><Link href={item.status==='in_review'||item.status==='revision'||item.status==='ready_to_publish'||item.status==='scheduled'?'/admin/antrian':`/admin/berita/${item.id}/edit`} aria-label={'Tindak lanjuti '+(item.title||'artikel')}><ArrowUpRight size={16}/></Link></div>)}</div></>:<div className="admin-empty-state"><ClipboardList size={25}/><strong>Tidak ada tindak lanjut</strong><span>Belum ada artikel yang menunggu proses editorial.</span></div>}
  </section>
  <section className="admin-panel admin-recent-panel"><div className="admin-panel-heading"><div><h2>Berita terbaru</h2><p>Konten yang terakhir dibuat di ruang redaksi.</p></div><Link href="/admin/berita">Lihat semua <ArrowUpRight size={15}/></Link></div>
   {loading?<div className="admin-empty-state"><span className="admin-spinner"/>Memuat berita terbaru…</div>:recent.length? <div className="admin-recent-list">{recent.map(a=><div className="admin-recent-row" key={a.id}><span className="admin-recent-icon"><Newspaper size={18}/></span><div className="admin-recent-copy"><strong>{a.title||'Tanpa judul'}</strong><small>{new Date(a.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</small></div><span className={'admin-status admin-status-'+a.status}>{a.status==='published'?'Terbit':a.status==='in_review'?'Review':a.status==='draft'?'Draft':a.status}</span></div>)}</div>:<div className="admin-empty-state"><PenLine size={25}/><strong>Belum ada berita</strong><span>Mulai dengan membuat berita pertama.</span><Link href="/admin/berita/tambah">Buat berita <ArrowUpRight size={14}/></Link></div>}
  </section>
  <section className="admin-panel admin-recent-panel"><div className="admin-panel-heading"><div><h2>Aktivitas admin terbaru</h2><p>Riwayat perubahan yang tercatat oleh sistem.</p></div><Link href="/admin/aktivitas">Lihat semua <ArrowUpRight size={15}/></Link></div>{activity.length?<div className="admin-recent-list">{activity.map(log=><div className="admin-recent-row" key={log.id}><span className="admin-recent-icon"><Clock3 size={18}/></span><div className="admin-recent-copy"><strong>{String(log.action).replace(/_/g,' ')} · {log.entity_type}</strong><small>{new Date(log.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</small></div></div>)}</div>:<div className="admin-empty-state"><span>Belum ada aktivitas admin yang tercatat.</span></div>}</section>
 </div>;
}
