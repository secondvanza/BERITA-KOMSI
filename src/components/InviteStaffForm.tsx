'use client';
import {useState} from 'react';
import {supabase} from '@/lib/supabase';

export default function InviteStaffForm({onDone}:{onDone:()=>void}){
 const[email,setEmail]=useState('');
 const[name,setName]=useState('');
 const[role,setRole]=useState('journalist');
 const[msg,setMsg]=useState('');
 const[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!supabase){setMsg('Koneksi Supabase belum tersedia.');return}
  setBusy(true);setMsg('');
  try{
   const{data,error}=await supabase.functions.invoke('invite-staff',{body:{email:email.trim().toLowerCase(),full_name:name.trim(),role}});
   if(error){
    let detail=error.message;
    const response=(error as any).context;
    const status=Number(response?.status||0);
    if(status===429){
     detail='Batas pengiriman email undangan sedang tercapai. Undangan belum terkirim. Tunggu hingga batas email pulih atau gunakan SMTP khusus Supabase.';
    }
    if(response&&typeof response.clone==='function'){
     const payload=await response.clone().json().catch(()=>null);
     if(payload?.error)detail=String(payload.error);
     else if(payload?.message)detail=String(payload.message);
    }
    setMsg(detail||'Undangan gagal diproses.');return;
   }
   if(data?.error){setMsg(String(data.error));return}
   setMsg(data?.message||'Undangan diproses.');
   if(data?.ok){setEmail('');setName('');setRole('journalist');onDone()}
  }catch(error){
   setMsg(error instanceof Error?error.message:'Koneksi gagal. Periksa internet lalu coba lagi.');
  }finally{setBusy(false)}
 }
 return <form onSubmit={submit} style={{background:'white',border:'1px solid #eee',padding:18,borderRadius:10,margin:'20px 0'}}>
  <h3>Undang anggota redaksi</h3>
  <input required type="text" maxLength={100} placeholder="Nama lengkap" value={name} onChange={e=>setName(e.target.value)} style={field}/>
  <input required type="email" placeholder="Email anggota" value={email} onChange={e=>setEmail(e.target.value)} style={field}/>
  <p className="muted" style={{fontSize:13,lineHeight:1.6}}>Anggota akan membuat password sendiri setelah membuka tautan undangan dan memverifikasi email. Ini mencegah token undangan menjadi tidak berlaku.</p>
  <select value={role} onChange={e=>setRole(e.target.value)} style={field}><option value="journalist">Jurnalis</option><option value="editor">Editor</option><option value="editor_in_chief">Pemimpin redaksi</option></select>
  <button disabled={busy} style={button}>{busy?'Mengirim…':'Kirim undangan email'}</button>
  {msg&&<p role="status" className="muted">{msg}</p>}
 </form>
}
const field:React.CSSProperties={display:'block',width:'100%',padding:11,border:'1px solid #ddd',borderRadius:6,margin:'8px 0'};
const button:React.CSSProperties={background:'#c91f2c',color:'white',padding:11,border:0,borderRadius:6};
