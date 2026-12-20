'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {supabase} from '@/lib/supabase';
import {Newspaper,Eye,Clock3,Plus,CalendarDays,MessageSquare,ArrowUpRight,PenLine} from 'lucide-react';
type Stats={articles:number;published:number;review:number;views:number;viewsWeek:number;events:number;comments:number};
export default function Dashboard(){
 const router=useRouter();const[stats,setStats]=useState<Stats>({articles:0,published:0,review:0,views:0,viewsWeek:0,events:0,comments:0});
 const[recent,setRecent]=useState<any[]>([]);const[name,setName]=useState('Redaksi KOMSI');const[role,setRole]=useState('');const[msg,setMsg]=useState('');const[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;(async()=>{if(!supabase){router.replace('/admin/login');return}const{data:{user}}=await supabase.auth.getUser();if(!user){router.replace('/admin/login');return}
  const{data:profile,error:profileError}=await supabase.from('profiles').select('full_name,role,is_active').eq('id',user.id).maybeSingle();if(profileError||!profile?.is_active){await supabase.auth.signOut();router.replace('/admin/login');return}if(!active)return;
  setName(profile.full_name||user.email||'Redaksi');setRole(profile.role||'');const weekStart=new Date(Date.now()-7*24*60*60*1000).toISOString();
  const[a,b,c,d,e,f,g]=await Promise.all([supabase.from('articles').select('*',{count:'exact',head:true}),supabase.from('articles').select('*',{count:'exact',head:true}).eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()),supabase.from('articles').select('*',{count:'exact',head:true}).eq('status','in_review'),supabase.from('article_views').select('*',{count:'exact',head:true}),supabase.from('events').select('*',{count:'exact',head:true}),supabase.from('comments').select('*',{count:'exact',head:true}).eq('status','pending'),supabase.from('article_views').select('*',{count:'exact',head:true}).gte('viewed_at',weekStart)]);
  if(!active)return;if([a,b,c,d,e,f,g].some(x=>x.error))setMsg('Sebagian statistik belum dapat dimuat. Periksa izin database atau muat ulang halaman.');
  setStats({articles:a.count||0,published:b.count||0,review:c.count||0,views:d.count||0,viewsWeek:g.count||0,events:e.count||0,comments:f.count||0});
  const{data,error}=await supabase.from('articles').select('id,title,status,created_at').order('created_at',{ascending:false}).limit(7);if(!active)return;if(error)setMsg('Gagal memuat berita terbaru: '+error.message);setRecent(data||[]);setLoading(false)})();return()=>{active=false}},[router]);
 const cards=[['Total berita',stats.articles,Newspaper,'Semua artikel'],['Berita terbit',stats.published,Eye,'Tayang di portal'],['Menunggu review',stats.review,Clock3,'Perlu ditinjau'],['Total pembacaan',stats.views,Eye,'Akumulasi kunjungan'],['Pembacaan 7 hari',stats.viewsWeek,Eye,'Aktivitas terbaru'],['Agenda',stats.events,CalendarDays,'Kegiatan redaksi'],['Komentar pending',stats.comments,MessageSquare,'Perlu moderasi']] as const;
 return <div className="admin-dashboard">
  <div className="admin-welcome"><div><div className="eyebrow">RINGKASAN REDAKSI</div><h1>Selamat datang, {name.split(' ')[0]}.</h1><p>Pantau aktivitas dan kelola konten KOMINFO dari satu tempat.</p></div><Link className="admin-primary-action" href="/admin/berita/tambah"><Plus size={18}/>Tulis berita baru</Link></div>
  {msg&&<div className="admin-notice" role="status">{msg}</div>}
  <div className="admin-section-heading"><div><h2>Ikhtisar portal</h2><p>Ringkasan performa dan aktivitas konten.</p></div></div>
  <div className="admin-stat-grid">{cards.filter(([label])=>role!=='journalist'||!['Agenda','Komentar pending'].includes(label)).map(([label,value,Icon,desc])=><article className="admin-stat-card" key={label}><div className="admin-stat-top"><span>{label}</span><span className="admin-stat-icon"><Icon size={19}/></span></div><strong>{loading?'—':value.toLocaleString('id-ID')}</strong><small>{desc}</small></article>)}</div>
  <section className="admin-panel admin-recent-panel"><div className="admin-panel-heading"><div><h2>Berita terbaru</h2><p>Konten yang terakhir dibuat di ruang redaksi.</p></div><Link href="/admin/berita">Lihat semua <ArrowUpRight size={15}/></Link></div>
   {loading?<div className="admin-empty-state"><span className="admin-spinner"/>Memuat berita terbaru…</div>:recent.length? <div className="admin-recent-list">{recent.map(a=><div className="admin-recent-row" key={a.id}><span className="admin-recent-icon"><Newspaper size={18}/></span><div className="admin-recent-copy"><strong>{a.title||'Tanpa judul'}</strong><small>{new Date(a.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</small></div><span className={'admin-status admin-status-'+a.status}>{a.status==='published'?'Terbit':a.status==='in_review'?'Review':a.status==='draft'?'Draft':a.status}</span></div>)}</div>:<div className="admin-empty-state"><PenLine size={25}/><strong>Belum ada berita</strong><span>Mulai dengan membuat berita pertama.</span><Link href="/admin/berita/tambah">Buat berita <ArrowUpRight size={14}/></Link></div>}
  </section>
 </div>;
}
