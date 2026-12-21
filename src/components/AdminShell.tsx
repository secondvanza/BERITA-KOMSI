'use client';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {LayoutDashboard,Newspaper,FolderOpen,Image,CalendarDays,Users,Settings,LogOut,MessageSquare,Menu,X,ExternalLink,Clock3,Database,Bell,SearchCheck,BarChart3,FileSpreadsheet,CalendarRange,ClipboardList,ChartNoAxesCombined} from 'lucide-react';

const nav=[['Dashboard','/admin/dashboard',LayoutDashboard],['Analitik Redaksi','/admin/analitik',BarChart3],['Laporan Redaksi','/admin/laporan',FileSpreadsheet],['Kalender Editorial','/admin/kalender',CalendarRange],['Papan Kerja Redaksi','/admin/papan-kerja',ClipboardList],['Kinerja Kategori','/admin/kinerja-kategori',ChartNoAxesCombined],['SEO & Kualitas','/admin/seo',SearchCheck],['Berita','/admin/berita',Newspaper],['Antrean Editorial','/admin/antrian',Clock3],['Notifikasi','/admin/notifikasi',Bell],['Jadwal Terbit','/admin/terjadwal',Clock3],['Kategori','/admin/kategori',FolderOpen],['Tag','/admin/tag',FolderOpen],['Halaman','/admin/halaman',FolderOpen],['Media','/admin/media',Image],['Agenda','/admin/agenda',CalendarDays],['Komentar','/admin/komentar',MessageSquare],['Revisi','/admin/revisi',Newspaper],['Newsletter','/admin/newsletter',MessageSquare],['Aktivitas Admin','/admin/aktivitas',Clock3],['Backup Konten','/admin/backup',Database],['Pengguna','/admin/pengguna',Users],['Pengaturan','/admin/pengaturan',Settings]] as const;
const publicPaths=['/admin/login','/admin/accept-invitation','/admin/accept-password-reset','/admin/reset-password'];
function canAccessAdminPath(role:string,path:string){
 if(['super_admin','admin'].includes(role))return true;
 if(path==='/admin/pengguna'||path.startsWith('/admin/pengguna/')||path==='/admin/pengaturan'||path.startsWith('/admin/pengaturan/'))return false;
 if(path==='/admin/backup'||path.startsWith('/admin/backup/'))return ['super_admin','admin'].includes(role);
 if(path==='/admin/aktivitas'||path.startsWith('/admin/aktivitas/'))return ['super_admin','admin','editor_in_chief'].includes(role);
 if(role==='journalist')return ['/admin/dashboard','/admin/berita','/admin/antrian','/admin/notifikasi','/admin/media','/admin/revisi'].some(root=>path===root||path.startsWith(root+'/'));
 if(role==='editor'||role==='editor_in_chief')return true;
 return false;
}
export default function AdminShell({children}:{children:React.ReactNode}){
 const path=usePathname();const router=useRouter();const isPublic=publicPaths.includes(path);
 const[checking,setChecking]=useState(!isPublic);const[name,setName]=useState('Redaksi KOMSI');const[role,setRole]=useState('');const[mobileOpen,setMobileOpen]=useState(false);
 useEffect(()=>{if(isPublic){setChecking(false);return}let alive=true;setChecking(true);
  const verify=async()=>{if(!supabase){router.replace('/admin/login');return}const{data:{user},error:userError}=await supabase.auth.getUser();if(userError||!user){router.replace('/admin/login');return}
   const{data:profile,error}=await supabase.from('profiles').select('full_name,role,is_active').eq('id',user.id).maybeSingle();if(!alive)return;
   if(error||!profile||!profile.is_active||!['super_admin','admin','editor','editor_in_chief','journalist'].includes(profile.role||'')){await supabase.auth.signOut();router.replace('/admin/login');return}
   setName(profile.full_name||user.email||'Redaksi KOMSI');setRole(profile.role||'');setChecking(false)};
  verify();const{data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||!session){router.replace('/admin/login');return}
   if(['SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED'].includes(event))void verify();
  });
  return()=>{alive=false;subscription.unsubscribe()};
 },[isPublic,path,router]);
 useEffect(()=>{setMobileOpen(false)},[path]);
 if(isPublic)return <>{children}</>;
 if(checking)return <main className="admin-auth-loading"><div className="admin-loading-mark">K</div><strong>Menyiapkan ruang redaksi</strong><span>Memeriksa akses akun Anda…</span></main>;
 if(!canAccessAdminPath(role,path))return <main className="admin-auth-loading"><div className="admin-denied"><h1>Akses dibatasi</h1><p>Akun Anda tidak memiliki izin untuk membuka halaman ini.</p><Link href="/admin/dashboard">Kembali ke dashboard</Link></div></main>;
 async function logout(){await supabase?.auth.signOut();router.replace('/admin/login')}
 const allowed=(href:string)=>canAccessAdminPath(role,href);
 return <div className="admin-shell">
  <aside className={mobileOpen?'admin-side mobile-open':'admin-side'}>
   <Link href="/admin/dashboard" className="admin-brand"><span className="admin-brand-mark">K</span><span><strong>KOMINFO</strong><small>PANEL REDAKSI</small></span></Link>
   <div className="admin-nav-label">MENU UTAMA</div>
   <button className="admin-mobile-toggle" onClick={()=>setMobileOpen(v=>!v)} aria-expanded={mobileOpen} aria-label={mobileOpen?'Tutup menu':'Buka menu'}>{mobileOpen?<X size={19}/>:<Menu size={19}/>}<span>Menu redaksi</span></button>
   <nav className="admin-nav">{nav.filter(([label,href])=>allowed(href)).map(([label,href,Icon])=><Link className={path===href||path.startsWith(href+'/')?'active':''} href={href} key={href} aria-current={path===href?'page':undefined}><Icon size={18}/><span>{label}</span></Link>)}</nav>
   <div className="admin-side-bottom"><div className="admin-profile"><span className="admin-avatar">{name.trim().charAt(0).toUpperCase()||'R'}</span><span className="admin-profile-copy"><strong>{name}</strong><small>{role.replaceAll('_',' ')}</small></span></div><button className="admin-logout" onClick={logout}><LogOut size={17}/><span>Keluar dari panel</span></button></div>
  </aside>
  {mobileOpen&&<button className="admin-backdrop" aria-label="Tutup menu" onClick={()=>setMobileOpen(false)}/>}
  <section className="admin-workspace"><header className="admin-topbar"><button className="admin-topbar-menu" onClick={()=>setMobileOpen(v=>!v)} aria-label={mobileOpen?"Tutup menu":"Buka menu"} aria-expanded={mobileOpen}>{mobileOpen?<X size={19}/>:<Menu size={19}/>}</button><div className="admin-topbar-title"><span className="admin-topbar-dot"/><span>Ruang Redaksi</span><span className="admin-topbar-sep">/</span><strong>{nav.find(([,href])=>path===href||path.startsWith(href+'/'))?.[0]||'Panel'}</strong></div><Link href="/" target="_blank" rel="noreferrer" className="admin-site-link"><span>Lihat website</span><ExternalLink size={15}/></Link></header><main className="admin-main">{children}</main></section>
 </div>;
}
