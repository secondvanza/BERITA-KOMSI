'use client';
import InviteStaffForm from '@/components/InviteStaffForm';
import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';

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
export default function Users(){
 const[rows,setRows]=useState<any[]>([]);
 const[msg,setMsg]=useState('');
 const[actorRole,setActorRole]=useState('');
 const[actorId,setActorId]=useState('');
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
 useEffect(()=>{load()},[]);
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
  if(target.role==='super_admin'&&!value){
   const{count,error}=await supabase.from('profiles').select('id',{count:'exact',head:true}).eq('role','super_admin').eq('is_active',true);
   if(error){setMsg('Tidak dapat memeriksa jumlah super admin aktif: '+error.message);return}
   if((count??0)<=1){setMsg('Super admin aktif terakhir tidak boleh dinonaktifkan.');return}
  }
  if(actorRole==='admin'&&['admin','super_admin'].includes(target.role)){
   setMsg('Admin tidak dapat mengubah status akun admin atau super admin.');return
  }
  const{error}=await supabase.from('profiles').update({is_active:value}).eq('id',target.id);
  if(!error)await logAdminActivity('user_status_changed','user',target.id,{is_active:value});setMsg(error?.message||'Status akun diperbarui.');
  if(!error)await load();
 }
 const isSelf=(u:any)=>u.id===actorId;
 const protectedTarget=(u:any)=>actorRole==='admin'&&['admin','super_admin'].includes(u.role);
 return <>
  <div className="eyebrow">Tim redaksi</div><h1>Manajemen Pengguna</h1>
  <p className="muted">Undang anggota melalui email dan atur peran tim redaksi.</p>
  <InviteStaffForm onDone={load}/>
  {msg&&<p role="status">{msg}</p>}
  <div style={{...panel,overflowX:'auto'}}>
   <table style={{width:'100%',borderCollapse:'collapse',textAlign:'left'}}>
    <thead><tr>{['Nama / Email','Peran','Status','Aksi'].map(x=><th key={x} style={cell}>{x}</th>)}</tr></thead>
    <tbody>{rows.map(u=><tr key={u.id}>
     <td style={cell}><b>{u.full_name||'Tanpa nama'}</b><div className="muted">{u.email}</div></td>
     <td style={cell}><select disabled={isSelf(u)||protectedTarget(u)} value={u.role} onChange={e=>changeRole(u,e.target.value)}>{roles.filter(r=>actorRole==='super_admin'||!['admin','super_admin'].includes(r)).map(r=><option key={r} value={r}>{r}</option>)}</select></td>
     <td style={cell}>{u.is_active?'Aktif':'Nonaktif'}</td>
     <td style={cell}><button disabled={isSelf(u)||protectedTarget(u)} onClick={()=>changeActive(u,!u.is_active)}>{u.is_active?'Nonaktifkan':'Aktifkan'}</button>{actorRole==='super_admin'&&<button disabled={isSelf(u)} onClick={()=>deleteUser(u)} style={{marginLeft:8,background:'#fff',color:'#b42318',border:'1px solid #b42318',borderRadius:5,padding:'6px 9px'}}>Hapus</button>}</td>
    </tr>)}</tbody>
   </table>
  </div>
 </>;
}
const panel:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10};
const cell:React.CSSProperties={padding:12,borderBottom:'1px solid #eee'};