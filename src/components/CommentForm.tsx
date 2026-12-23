'use client';
import {useState} from 'react';

export default function CommentForm({articleId}:{articleId:string}){
 const[name,setName]=useState('');
 const[email,setEmail]=useState('');
 const[body,setBody]=useState('');
 const[website,setWebsite]=useState('');
 const[startedAt]=useState(()=>Date.now());
 const[msg,setMsg]=useState('');
 const[busy,setBusy]=useState(false);

 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(busy)return;
  const cleanName=name.trim(),cleanBody=body.trim(),cleanEmail=email.trim();
  if(!cleanName||cleanName.length>100||!cleanEmail||cleanEmail.length>254||!/^\\S+@\\S+\\.\\S+$/.test(cleanEmail)||cleanBody.length<3||cleanBody.length>1500){
   setMsg('Nama, alamat email yang valid, dan komentar wajib diisi. Komentar harus terdiri dari 3–1.500 karakter.');return;
  }
  setBusy(true);setMsg('');
  try{
   const response=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    article_id:articleId,name:cleanName,email:cleanEmail,body:cleanBody,website,started_at:startedAt
   })});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.ok){setMsg(data.error||'Komentar belum dapat dikirim. Silakan coba lagi.');return}
   setName('');setEmail('');setBody('');setWebsite('');
   setMsg('Terima kasih. Komentar berhasil dipublikasikan.');
  }catch{setMsg('Koneksi gagal. Periksa internet lalu coba kembali.')}
  finally{setBusy(false)}
 }
 return <form onSubmit={submit} style={{background:'white',border:'1px solid #eee',padding:20,borderRadius:10,marginTop:35}}>
  <h3>Tinggalkan komentar</h3>
  <label style={{position:'absolute',left:'-10000px',width:1,height:1,overflow:'hidden'}} aria-hidden="true">
   Jangan isi kolom ini
   <input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/>
  </label>
  <input required maxLength={100} placeholder="Nama" value={name} onChange={e=>setName(e.target.value)} style={field}/>
  <input type="email" required maxLength={254} placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} style={field}/>
  <textarea required minLength={3} maxLength={1500} placeholder="Tulis komentar…" value={body} onChange={e=>setBody(e.target.value)} rows={4} style={field}/>
  <button type="submit" disabled={busy} style={button}>{busy?'Mengirim…':'Kirim komentar'}</button>
  {msg&&<p role="status" className="muted">{msg}</p>}
 </form>;
}
const field:React.CSSProperties={display:'block',width:'100%',padding:12,border:'1px solid #ddd',borderRadius:6,margin:'9px 0'};
const button:React.CSSProperties={background:'#c91f2c',color:'white',padding:'11px 16px',border:0,borderRadius:6};
