'use client';
import InviteStaffForm from '@/components/InviteStaffForm';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';
import {Search,Users,UserCheck,UserX} from 'lucide-react';

const roles=['journalist','editor','editor_in_chief','admin','super_admin'];
async function functionErrorMessage(error:any){
 let detail=error?.message||'Permintaan gagal diproses.';
 const response=error?.context;
 if(response&&typeof response.clone==='function'){
  const payload=await response.clone().json().catch(()=>null);
  if(payload?.error)detail=String(payload.error);
  else if(payload?.message)detail=String(payload.message);
 }
 return detail;
}
export default function UserManagementPage(){
 const[rows,setRows]=useState<any[]>([]);
 const[msg,setMsg]=useState('');
 const[actorRole,setActorRole]=useState('');
 const[actorId,setActorId]=useState('');
 const[query,setQuery]=useState('');
 const[roleFilter,setRoleFilter]=useState('all');
 const[statusFilter,setStatusFilter]=useState('all');
 async function load(){
  if(!supabase)return;
  const{data:{user}}=await supabase.auth.getUser();
  if(user){
   setActorId(user.id);
   const{data:profile}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();
   setActorRole(profile?.role||'');
  }
  const{data,error}=await supabase.from('profiles').select('id,full_name,email,role,is_active,created_at').order('created_at',{ascending:false});
  if(error)setMsg('Gagal memuat pengguna: '+error.message);
  else setRows(data||[]);
 }
 useEffect(()=>{void load()},[]);
 const filtered=useMemo(()=>{
  const needle=query.trim().toLowerCase();
  return rows.filter(u=>{
   const textMatch=!needle||[u.full_name,u.email,u.role].filter(Boolean).join(' ').toLowerCase().includes(needle);
   const roleMatch=roleFilter==='all'||u.role===roleFilter;
   const statusMatch=statusFilter==='all'||(statusFilter==='active'?u.is_active:!u.is_active);
   return textMatch&&roleMatch&&statusMatch;
  });
 },[rows,query,roleFilter,statusFilter]);
 const activeCount=rows.filter(u=>u.is_active).length;
 const inactiveCount=rows.length-activeCount;
 async function changeRole(target:any,newRole:string){
  if(!supabase)return;
  if(target.id===actorId){setMsg('Peran akun sendiri tidak dapat diubah.');return}
  if(actorRole==='admin'&&(['admin','super_admin'].includes(target.role)||['admin','super_admin'].includes(newRole))){
   setMsg('Hanya super admin yang dapat mengelola akun admin dan super admin.');return
  }
  const{data,error}=await supabase.functions.invoke('admin-set-profile-role',{body:{target_user_id:target.id,new_role:newRole}});
  if(error){setMsg(await functionErrorMessage(error));return}if(data?.error){setMsg(data.error);return}
  await logAdminActivity('user_role_changed','user',target.id,{from:target.role,to:newRole});setMsg(data?.message||'Peran berhasil diperbarui.');
  await load();
 }
 async function deleteUser(target:any){
  if(!supabase)return;
  if(actorRole!=='super_admin'){setMsg('Hanya super admin yang dapat menghapus pengguna.');return}
  if(target.id===actorId){setMsg('Anda tidak dapat menghapus akun sendiri.');return}
  const label=target.full_name||target.email||'pengguna ini';
  if(!window.confirm(`Hapus akun ${label}? Tindakan ini permanen dan tidak dapat dibatalkan.`))return;
  setMsg('Menghapus pengguna…');
  const{data,error}=await supabase.functions.invoke('super-admin-delete-user',{body:{target_user_id:target.id}});
  if(error){setMsg(await functionErrorMessage(error));await load();return}
  if(data?.error){setMsg(data.error);await load();return}
  await logAdminActivity('user_deleted','user',target.id,{email:target.email,full_name:target.full_name});setMsg(data?.warning||data?.message||'Pengguna berhasil dihapus.');
  await load();
 }
 async function changeActive(target:any,value:boolean){
  if(!supabase)return;
  if(target.id===actorId){setMsg('Anda tidak dapat menonaktifkan akun sendiri.');return}
  if(actorRole==='admin'&&['admin','super_admin'].includes(target.role)){
   setMsg('Admin tidak dapat mengubah status akun admin atau super admin.');return
  }
  const{data,error}=await supabase.functions.invoke('admin-set-profile-status',{body:{target_user_id:target.id,is_active:value}});
  if(error){setMsg(await functionErrorMessage(error));return}
  if(data?.error){setMsg(data.error);return}
  await logAdminActivity('user_status_changed','user',target.id,{is_active:value});
  setMsg(data?.message||'Status akun diperbarui.');
  await load();
 }
 const isSelf=(u:any)=>u.id===actorId;
 const protectedTarget=(u:any)=>actorRole==='admin'&&['admin','super_admin'].includes(u.role);
 return <>
  <div className="eyebrow">Tim redaksi</div><h1>Manajemen Pengguna</h1>
  <p className="muted">Undang anggota melalui email dan atur peran tim redaksi.</p>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:10,marginBottom:16}}>
   <div style={stat}><span><Users size={16}/> Total pengguna</span><strong>{rows.length}</strong></div>
   <div style={stat}><span><UserCheck size={16}/> Akun aktif</span><strong>{activeCount}</strong></div>
   <div style={stat}><span><UserX size={16}/> Akun nonaktif</span><strong>{inactiveCount}</strong></div>
  </div>
  <InviteStaffForm onDone={load}/>
  {msg&&<p role="status">{msg}</p>}
  <section style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',padding:'12px 0'}}>
   <label style={searchBox}><Search size={16}/><input aria-label="Cari pengguna" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nama atau email…" style={{border:0,outline:0,width:'100%'}}/></label>
   <select aria-label="Filter peran" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)} style={filterStyle}><option value="all">Semua peran</option>{roles.map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select>
   <select aria-label="Filter status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} style={filterStyle}><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
   <span className="muted" style={{fontSize:12}}>{filtered.length} dari {rows.length} pengguna</span>
  </section>
  <div className="user-management-table" style={{...panel,overflowX:'auto'}}>
   <table style={{width:'100%',borderCollapse:'collapse',textAlign:'left',minWidth:720}}>
    <thead><tr>{['Nama / Email','Peran','Status','Aksi'].map(x=><th key={x} style={cell}>{x}</th>)}</tr></thead>
    <tbody>{filtered.map(u=><tr key={u.id}>
     <td style={cell}><b>{u.full_name||'Tanpa nama'}</b><div className="muted">{u.email}</div></td>
     <td style={cell}><select aria-label={`Peran ${u.full_name||u.email||'pengguna'}`} disabled={isSelf(u)||protectedTarget(u)} value={u.role} onChange={e=>void changeRole(u,e.target.value)}>{roles.filter(r=>actorRole==='super_admin'||!['admin','super_admin'].includes(r)).map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select></td>
     <td style={cell}>{u.is_active?'Aktif':'Nonaktif'}</td>
     <td style={cell}><button disabled={isSelf(u)||protectedTarget(u)} onClick={()=>void changeActive(u,!u.is_active)}>{u.is_active?'Nonaktifkan':'Aktifkan'}</button>{actorRole==='super_admin'&&<button disabled={isSelf(u)} onClick={()=>void deleteUser(u)} style={{marginLeft:8,background:'#fff',color:'#b42318',border:'1px solid #b42318',borderRadius:5,padding:'6px 9px'}}>Hapus</button>}</td>
    </tr>)}
     {!filtered.length&&<tr><td colSpan={4} style={{...cell,textAlign:'center',color:'#64748b'}}>Tidak ada pengguna yang cocok dengan filter.</td></tr>}
    </tbody>
   </table>
  </div>
  <div className="user-management-cards">
   {!filtered.length&&<p className="muted">Tidak ada pengguna yang cocok dengan filter.</p>}
   {filtered.map(u=><article className="user-management-card" key={u.id}>
    <div className="user-management-identity"><strong>{u.full_name||'Tanpa nama'}</strong><span>{u.email||'Email tidak tersedia'}</span></div>
    <label>Peran
     <select aria-label={`Peran ${u.full_name||u.email||'pengguna'}`} disabled={isSelf(u)||protectedTarget(u)} value={u.role} onChange={e=>void changeRole(u,e.target.value)}>{roles.filter(r=>actorRole==='super_admin'||!['admin','super_admin'].includes(r)).map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select>
    </label>
    <div className="user-management-status"><span>Status akun</span><strong className={u.is_active?'is-active':'is-inactive'}>{u.is_active?'Aktif':'Nonaktif'}</strong></div>
    <div className="user-management-actions">
     <button disabled={isSelf(u)||protectedTarget(u)} onClick={()=>void changeActive(u,!u.is_active)}>{u.is_active?'Nonaktifkan':'Aktifkan'}</button>
     {actorRole==='super_admin'&&<button disabled={isSelf(u)} onClick={()=>void deleteUser(u)} className="user-management-delete">Hapus</button>}
    </div>
   </article>)}
  </div>
 </>;
}
const panel:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10};
const cell:React.CSSProperties={padding:12,borderBottom:'1px solid #eee'};
const stat:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10,padding:13,display:'grid',gap:8};
const searchBox:React.CSSProperties={display:'flex',alignItems:'center',gap:8,background:'white',border:'1px solid #ddd',padding:10,borderRadius:8,width:340,maxWidth:'100%'};
const filterStyle:React.CSSProperties={padding:10,border:'1px solid #ddd',borderRadius:8,background:'white'};
