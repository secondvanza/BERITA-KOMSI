'use client';
import {useEffect,useMemo,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {logAdminActivity} from '@/lib/admin-audit';
import {Upload,Trash2,Copy,Search,Image as ImageIcon,HardDrive} from 'lucide-react';

const MAX_FILE_SIZE=10*1024*1024;
const ALLOWED_TYPES=['image/png','image/jpeg','image/webp','image/gif'];
const IMAGE_SIGNATURES:Record<string,(bytes:Uint8Array)=>boolean>={
 'image/png':bytes=>bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v),
 'image/jpeg':bytes=>bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff,
 'image/webp':bytes=>bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP',
 'image/gif':bytes=>bytes.length>=6&&['GIF87a','GIF89a'].includes(String.fromCharCode(...bytes.slice(0,6))),
};
async function inspectImageFile(candidate:File){
 if(!ALLOWED_TYPES.includes(candidate.type))throw new Error('Format file tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.');
 if(candidate.size<=0||candidate.size>MAX_FILE_SIZE)throw new Error('Ukuran file harus lebih dari 0 dan maksimal 10 MB.');
 const header=new Uint8Array(await candidate.slice(0,16).arrayBuffer());
 if(!IMAGE_SIGNATURES[candidate.type]?.(header))throw new Error('Isi file tidak sesuai dengan format gambar yang dipilih.');
 if(typeof createImageBitmap!=='undefined'){
  let bitmap:ImageBitmap|undefined;
  try{
   bitmap=await createImageBitmap(candidate);
   if(bitmap.width<1||bitmap.height<1||bitmap.width>12000||bitmap.height>12000||bitmap.width*bitmap.height>40000000){
    throw new Error('Dimensi gambar terlalu besar. Maksimal 12.000 px per sisi dan 40 megapiksel.');
   }
  }catch(error){
   if(error instanceof Error&&error.message.includes('Dimensi gambar'))throw error;
   throw new Error('Gambar rusak atau tidak dapat dibaca browser.');
  }finally{bitmap?.close()}
 }
 return candidate.type;
}
const formatBytes=(bytes:number)=>bytes<1024*1024?(bytes/1024).toFixed(0)+' KB':(bytes/1024/1024).toFixed(2)+' MB';

export default function Media(){
 const[rows,setRows]=useState<any[]>([]);
 const[file,setFile]=useState<File|null>(null);
 const[busy,setBusy]=useState(false);
 const[msg,setMsg]=useState('');
 const[role,setRole]=useState('');
 const[altDrafts,setAltDrafts]=useState<Record<string,string>>({});
 const[search,setSearch]=useState('');
 const[typeFilter,setTypeFilter]=useState('all');
 const[sort,setSort]=useState('newest');
 async function load(){
  if(!supabase)return;
  const{data:{user}}=await supabase.auth.getUser();
  const all:any[]=[];let offset=0;const batchSize=500;
  while(true){
   const{data,error}=await supabase.from('media').select('*').order('created_at',{ascending:false}).range(offset,offset+batchSize-1);
   if(error){setMsg('Gagal memuat pustaka media: '+error.message);break}
   const batch=data||[];all.push(...batch);if(batch.length<batchSize)break;offset+=batchSize;
  }
  if(all.length||!rows.length){setRows(all);setAltDrafts(Object.fromEntries(all.map((item:any)=>[item.id,item.alt_text||''])))}
  if(user){
   const{data:profile}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();
   setRole(profile?.role||'');
  }
 }
 useEffect(()=>{void load()},[]);
 const filteredRows=useMemo(()=>{
  const needle=search.trim().toLowerCase();
  return rows.filter(m=>{
   const matchesText=!needle||[m.file_name,m.alt_text,m.mime_type].filter(Boolean).join(' ').toLowerCase().includes(needle);
   const matchesType=typeFilter==='all'||(typeFilter==='image/jpeg'?(m.mime_type==='image/jpeg'):(m.mime_type===typeFilter));
   return matchesText&&matchesType;
  }).sort((a,b)=>sort==='oldest'?new Date(a.created_at).getTime()-new Date(b.created_at).getTime():sort==='largest'?(b.size_bytes||0)-(a.size_bytes||0):new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
 },[rows,search,typeFilter,sort]);
 const totalBytes=rows.reduce((sum,m)=>sum+(Number(m.size_bytes)||0),0);
 async function upload(){
  if(!file||!supabase)return;
  setBusy(true);setMsg('');
  let verifiedType:string;
  try{verifiedType=await inspectImageFile(file)}
  catch(error){setMsg(error instanceof Error?error.message:'File gambar tidak valid.');setBusy(false);return}
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setMsg('Sesi login berakhir. Silakan masuk kembali.');setBusy(false);return}
  const safeName=file.name.normalize('NFKC').replace(/[^a-zA-Z0-9._-]/g,'-').replace(/-+/g,'-').slice(-100)||'image';
  const safeDisplayName=file.name.replace(/[\\u0000-\\u001f\\u007f]/g,'').slice(0,255)||'image';
  const path=user.id+'/'+Date.now()+'-'+safeName;
  const{error:uploadError}=await supabase.storage.from('komsi-media').upload(path,file,{upsert:false,contentType:verifiedType});
  if(uploadError){setMsg('Upload gagal: '+uploadError.message);setBusy(false);return}
  const result=await supabase.from('media').insert({uploaded_by:user.id,file_path:path,file_name:safeDisplayName,mime_type:verifiedType,size_bytes:file.size}).select().single();
  if(result.error){
   await supabase.storage.from('komsi-media').remove([path]);
   setMsg('Metadata media gagal disimpan: '+result.error.message);
  }else{
   await logAdminActivity('media_uploaded','media',result.data.id,{file_name:safeDisplayName,mime_type:verifiedType,size_bytes:file.size});
   setMsg('File berhasil diunggah dan siap digunakan.');setFile(null);await load();
  }
  setBusy(false);
 }
 async function setAsLogo(m:any){
  if(!supabase||!['admin','super_admin'].includes(role)){setMsg('Hanya admin yang dapat mengganti logo website.');return}
  const url=supabase.storage.from('komsi-media').getPublicUrl(m.file_path).data.publicUrl;
  const{error}=await supabase.from('site_settings').upsert({key:'logo_url',value:url});
  if(!error)await logAdminActivity('site_logo_changed','settings',null,{media_id:m.id});
  setMsg(error?.message||'Logo KOMSI berhasil diterapkan pada website.');
 }
 async function saveAltText(m:any){
  if(!supabase)return;
  const altText=(altDrafts[m.id]||'').trim();
  const{error}=await supabase.from('media').update({alt_text:altText||null}).eq('id',m.id);
  setMsg(error?'Gagal menyimpan teks alternatif: '+error.message:'Teks alternatif berhasil disimpan.');
  if(!error){await logAdminActivity('media_alt_text_updated','media',m.id,{alt_text:altText});await load();}
 }
 async function copyUrl(m:any){
  if(!supabase)return;
  const url=supabase.storage.from('komsi-media').getPublicUrl(m.file_path).data.publicUrl;
  try{await navigator.clipboard.writeText(url);setMsg('URL media berhasil disalin.')}
  catch{setMsg('Browser tidak mengizinkan penyalinan otomatis. Buka gambar untuk menyalin URL.')}
 }
 async function remove(m:any){
  if(!supabase||!['admin','super_admin'].includes(role)){setMsg('Hanya admin yang dapat menghapus file media.');return}
  if(!confirm('Hapus file media ini?'))return;
  const publicUrl=supabase.storage.from('komsi-media').getPublicUrl(m.file_path).data.publicUrl;
  const[{data:articleRefs,error:articleRefError},{data:eventRefs,error:eventRefError},{data:logoRef,error:logoRefError},{data:relationRefs,error:relationRefError}]=await Promise.all([
   supabase.from('articles').select('id').in('featured_image',[publicUrl,m.file_path]).limit(1),
   supabase.from('events').select('id').in('cover_image',[publicUrl,m.file_path]).limit(1),
   supabase.from('site_settings').select('value').eq('key','logo_url').limit(1),
   supabase.from('article_media').select('article_id').eq('media_id',m.id).limit(1)
  ]);
  if(articleRefError||eventRefError||logoRefError||relationRefError){setMsg('Tidak dapat memeriksa penggunaan media. File tidak dihapus demi keamanan.');return}
  const logoInUse=(logoRef||[]).some((setting:any)=>setting.value===publicUrl);
  if(articleRefs?.length||eventRefs?.length||logoInUse||relationRefs?.length){setMsg('Media masih digunakan oleh berita, relasi media, agenda, atau logo website. Lepaskan media dari seluruh konten sebelum menghapus file.');return}
  const{error:storageError}=await supabase.storage.from('komsi-media').remove([m.file_path]);
  if(storageError){setMsg('File tidak dapat dihapus: '+storageError.message);return}
  const{error}=await supabase.from('media').delete().eq('id',m.id);
  if(error){setMsg('File terhapus, tetapi metadata gagal dihapus: '+error.message);return}
  await logAdminActivity('media_deleted','media',m.id,{file_name:m.file_name});setMsg('Media berhasil dihapus.');
  await load();
 }
 const isAdmin=['admin','super_admin'].includes(role);
 return <>
  <div className="eyebrow">Pustaka konten</div><h1>Media Library</h1>
  <p className="muted">Kelola foto dan gambar untuk publikasi KOMSI. Maksimal 10 MB per file.</p>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:12,marginBottom:16}}>
   <div style={stat}><span><ImageIcon size={17}/> Total media</span><strong>{rows.length.toLocaleString('id-ID')} file</strong></div>
   <div style={stat}><span><HardDrive size={17}/> Total ukuran file</span><strong>{formatBytes(totalBytes)}</strong></div>
  </div>
  <div style={panel}>
   <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>setFile(e.target.files?.[0]||null)}/>
   {file&&<p style={{fontSize:12,color:'#64748b'}}>{file.name} · {formatBytes(file.size)}</p>}
   <button disabled={!file||busy} onClick={()=>void upload()} style={primary}><Upload size={16}/> {busy?'Mengunggah…':'Upload media'}</button>
   {msg&&<p role="status" style={{fontSize:13,overflowWrap:'anywhere'}}>{msg}</p>}
  </div>
  <section style={{display:'flex',gap:10,flexWrap:'wrap',alignItems:'center',marginTop:18}}>
   <label style={searchBox}><Search size={16}/><input aria-label="Cari media" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama file atau alt text…" style={{border:0,outline:0,width:'100%'}}/></label>
   <select aria-label="Filter format" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)} style={selectStyle}><option value="all">Semua format</option><option value="image/jpeg">JPG / JPEG</option><option value="image/png">PNG</option><option value="image/webp">WEBP</option><option value="image/gif">GIF</option></select>
   <select aria-label="Urutkan media" value={sort} onChange={e=>setSort(e.target.value)} style={selectStyle}><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="largest">Ukuran terbesar</option></select>
   <span className="muted" style={{fontSize:12}}>{filteredRows.length} dari {rows.length} file</span>
  </section>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))',gap:14,marginTop:14}}>
   {filteredRows.map(m=><article key={m.id} style={panel}>
    <img src={supabase!.storage.from('komsi-media').getPublicUrl(m.file_path).data.publicUrl} alt={m.alt_text||m.file_name} loading="lazy" style={{width:'100%',height:135,objectFit:'cover',borderRadius:6}}/>
    <p style={{fontSize:12,overflowWrap:'anywhere',fontWeight:650}}>{m.file_name}</p>
    <p style={{fontSize:11,color:'#64748b',margin:'-6px 0 8px'}}>{m.mime_type||'Format tidak diketahui'} · {formatBytes(Number(m.size_bytes)||0)}</p>
    <label style={{display:'block',fontSize:11,color:'#666'}}>Teks alternatif (alt text)
     <input value={altDrafts[m.id]??''} maxLength={250} onChange={e=>setAltDrafts(v=>({...v,[m.id]:e.target.value}))} placeholder="Deskripsi singkat gambar" style={{width:'100%',padding:7,border:'1px solid #ddd',borderRadius:5,marginTop:4}}/>
    </label>
    <button type="button" onClick={()=>void saveAltText(m)} style={{fontSize:11}}>Simpan alt text</button>
    <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
     <button title="Salin URL" onClick={()=>void copyUrl(m)}><Copy size={15}/></button>
     {isAdmin&&<button title="Jadikan logo website" onClick={()=>void setAsLogo(m)} style={{fontSize:11,fontWeight:700}}>Jadikan logo</button>}
     {isAdmin&&<button title="Hapus" onClick={()=>void remove(m)} style={{color:'#c91f2c'}}><Trash2 size={15}/></button>}
    </div>
   </article>)}
   {!filteredRows.length&&<p className="muted">{rows.length?'Tidak ada media yang cocok dengan pencarian atau filter.':'Belum ada media di pustaka.'}</p>}
  </div>
 </>;
}
const panel:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10,padding:14};
const primary:React.CSSProperties={background:'#c91f2c',color:'white',border:0,padding:10,borderRadius:7,marginTop:10};
const stat:React.CSSProperties={background:'white',border:'1px solid #eee',borderRadius:10,padding:14,display:'grid',gap:8};
const searchBox:React.CSSProperties={display:'flex',alignItems:'center',gap:8,background:'white',border:'1px solid #ddd',padding:10,borderRadius:8,width:360,maxWidth:'100%'};
const selectStyle:React.CSSProperties={padding:10,border:'1px solid #ddd',borderRadius:8,background:'white'};
