'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import ArticleEditor from '@/components/ArticleEditor';
import {supabase} from '@/lib/supabase';

const slugify=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'');
const publishers=['super_admin','admin','editor','editor_in_chief'];
const localInput=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
const getYouTubeThumbnail=(url:string|null|undefined):string|null=>{if(!url)return null;try{const u=new URL(url);const rawHost=u.hostname.toLowerCase();const host=rawHost.startsWith('www.')?rawHost.slice(4):rawHost;if(!['youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return null;const parts=u.pathname.split('/').filter(Boolean);const id=host==='youtu.be'?parts[0]:u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(parts[0])?parts[1]:null;return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?'https://img.youtube.com/vi/'+id+'/hqdefault.jpg':null;}catch{return null;}};

function contentText(value:any):string{if(!value)return '';if(typeof value==='string')return value;if(Array.isArray(value))return value.map(contentText).join(' ');if(typeof value==='object')return [value.text,contentText(value.content),contentText(value.children)].filter(Boolean).join(' ');return ''}
function reviewIssues(data:{title:string;excerpt:string;content:any;category:string}){const body=contentText(data.content).replace(/\\s+/g,' ').trim();return [
 {label:'Judul berita minimal 20 karakter',ok:data.title.trim().length>=20},
 {label:'Ringkasan minimal 60 karakter',ok:data.excerpt.trim().length>=60},
 {label:'Kategori sudah dipilih',ok:!!data.category},
 {label:'Isi berita minimal 100 karakter',ok:body.length>=100}
 ]}

type Snapshot={title:string;excerpt:string;content:any;category:string;image:string;source:string;sourceUrl:string;tags:string[]};
export default function NewArticle(){
 const router=useRouter();
 const[title,setTitle]=useState('');const[excerpt,setExcerpt]=useState('');const[content,setContent]=useState<any>(null);
 const[category,setCategory]=useState('');const[image,setImage]=useState('');const[source,setSource]=useState('');const[sourceUrl,setSourceUrl]=useState('');
 const[imageUploading,setImageUploading]=useState(false);const[imageMessage,setImageMessage]=useState('');
 const[scheduled,setScheduled]=useState('');const[categories,setCategories]=useState<any[]>([]);const[tags,setTags]=useState<any[]>([]);const[selectedTags,setSelectedTags]=useState<string[]>([]);
 const[role,setRole]=useState('');const[busy,setBusy]=useState(false);const[message,setMessage]=useState('');const[autoMessage,setAutoMessage]=useState('Draft otomatis akan aktif setelah judul diisi.');
 const[autoDraftId,setAutoDraftId]=useState<string|null>(null);
 const fileInputRef=useRef<HTMLInputElement>(null);
 const autoThumbnailRef=useRef<string|null>(null);
 const autoBusy=useRef(false);const autoPending=useRef(false);const draftIdRef=useRef<string|null>(null);const finalizing=useRef(false);
 const latest=useRef<Snapshot>({title:'',excerpt:'',content:null,category:'',image:'',source:'',sourceUrl:'',tags:[]});
 latest.current={title,excerpt,content,category,image,source,sourceUrl,tags:selectedTags};

 useEffect(()=>{let active=true;(async()=>{
  if(!supabase)return;
  const[{data:{user}},{data:c},{data:t}]=await Promise.all([supabase.auth.getUser(),supabase.from('categories').select('id,name').order('sort_order'),supabase.from('tags').select('id,name').order('name')]);
  if(!active)return;setCategories(c||[]);setTags(t||[]);
  if(user){
   const{data:p}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();
   if(active)setRole(p?.role||'');
   const storageKey='komsi:article-draft:'+user.id;
   const savedId=window.localStorage.getItem(storageKey);
   if(savedId){
    const{data:draft}=await supabase.from('articles').select('id,title,excerpt,content,category_id,featured_image,source_name,source_url').eq('id',savedId).eq('author_id',user.id).eq('status','draft').maybeSingle();
    if(!active)return;
    if(draft){
     const[{data:links}]=await Promise.all([supabase.from('article_tags').select('tag_id').eq('article_id',draft.id)]);
     setTitle(draft.title||'');setExcerpt(draft.excerpt||'');setContent(draft.content);setCategory(draft.category_id||'');setImage(draft.featured_image||'');setSource(draft.source_name||'');setSourceUrl(draft.source_url||'');setSelectedTags((links||[]).map((x:any)=>x.tag_id));draftIdRef.current=draft.id;setAutoDraftId(draft.id);setAutoMessage('Draft sebelumnya dipulihkan. Perubahan berikutnya akan tersimpan otomatis.');
    }else{window.localStorage.removeItem(storageKey);}
   }
  }
 })();return()=>{active=false}},[]);

 useEffect(()=>{const next=getYouTubeThumbnail(sourceUrl);const previous=autoThumbnailRef.current;if(next){setImage(current=>!current||current===previous?next:current);autoThumbnailRef.current=next;}else{if(previous)setImage(current=>current===previous?'':current);autoThumbnailRef.current=null;}},[sourceUrl]);

 async function compressImage(file:File):Promise<File>{
  if(file.type==='image/gif')throw new Error('GIF animasi belum didukung untuk kompresi otomatis. Ubah ke JPG, PNG, atau WEBP terlebih dahulu agar hasilnya tetap sesuai.');
  if(!('createImageBitmap' in window))throw new Error('Browser ini tidak mendukung kompresi gambar otomatis. Coba gunakan Chrome atau Edge terbaru.');
  const bitmap=await createImageBitmap(file);
  try{
   const canvas=document.createElement('canvas');
   let scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
   const encode=(type:string,quality:number)=>new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Browser gagal memproses gambar.')),type,quality);
   });
   let best:Blob|null=null;
   for(let attempt=0;attempt<10;attempt++){
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Canvas gambar tidak tersedia.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const quality=[0.86,0.78,0.70,0.62,0.54][Math.min(attempt,4)];
    let blob=await encode('image/webp',quality);
    let type='image/webp';
    if(blob.type!=='image/webp'){blob=await encode('image/jpeg',quality);type='image/jpeg'}
    if(!best||blob.size<best.size)best=blob;
    if(blob.size<950*1024){
     const ext=type==='image/webp'?'webp':'jpg';
     const base=file.name.replace(/\\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'-').slice(-100)||'gambar-berita';
     return new File([blob],base+'.'+ext,{type,lastModified:Date.now()});
    }
    scale*=0.82;
   }
   if(best&&best.size<1024*1024){
    const ext=best.type==='image/webp'?'webp':'jpg';
    const base=file.name.replace(/\\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'-').slice(-100)||'gambar-berita';
    return new File([best],base+'.'+ext,{type:best.type,lastModified:Date.now()});
   }
   throw new Error('Gambar belum bisa dikompres hingga di bawah 1 MB. Coba gunakan gambar dengan resolusi lebih kecil.');
  }finally{bitmap.close()}
 }
 async function uploadFeaturedImage(file:File|null){
  if(!file||!supabase)return;
  const allowed=['image/jpeg','image/png','image/webp','image/gif'];
  if(!allowed.includes(file.type)){setImageMessage('Format tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.');return}
  if(file.size>10*1024*1024){setImageMessage('Ukuran gambar maksimal 10 MB.');return}
  setImageUploading(true);setImageMessage('Mengompres gambar agar berukuran di bawah 1 MB…');
  try{
   const compressed=await compressImage(file);
   setImageMessage('Kompresi selesai ('+(compressed.size/1024).toFixed(0)+' KB). Mengunggah…');
   const{data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error('Sesi login berakhir. Silakan masuk kembali.');
   const safeName=compressed.name.replace(/[^a-zA-Z0-9._-]/g,'-').slice(-120);
   const filePath=user.id+'/berita/'+Date.now()+'-'+safeName;
   const{error}=await supabase.storage.from('komsi-media').upload(filePath,compressed,{upsert:false,contentType:compressed.type});
   if(error)throw error;
   const{error:metadataError}=await supabase.from('media').insert({uploaded_by:user.id,file_path:filePath,file_name:compressed.name,mime_type:compressed.type,size_bytes:compressed.size});
   if(metadataError){
    await supabase.storage.from('komsi-media').remove([filePath]);
    throw new Error('File terunggah, tetapi metadata Media Library gagal disimpan: '+metadataError.message);
   }
   const publicUrl=supabase.storage.from('komsi-media').getPublicUrl(filePath).data.publicUrl;
   if(!publicUrl)throw new Error('URL publik gambar tidak berhasil dibuat.');
   setImage(publicUrl);
   setImageMessage('Berhasil dikompres menjadi '+(compressed.size/1024).toFixed(0)+' KB dan diunggah. URL otomatis terisi.');
  }catch(error:any){setImageMessage('Upload gagal: '+(error?.message||'Terjadi kesalahan.'))}
  finally{setImageUploading(false)}
 }
 async function syncTags(articleId:string,ids:string[]){const del=await supabase!.from('article_tags').delete().eq('article_id',articleId);if(del.error)throw del.error;if(ids.length){const ins=await supabase!.from('article_tags').insert(ids.map(tag_id=>({article_id:articleId,tag_id})));if(ins.error)throw ins.error;}}
 async function saveAuto(snapshot:Snapshot):Promise<boolean>{
  if(!supabase||!snapshot.title.trim()||finalizing.current)return false;
  if(autoBusy.current){autoPending.current=true;return false}
  autoBusy.current=true;
  try{
   const{data:{user}}=await supabase.auth.getUser();if(!user)return false;
   const row={title:snapshot.title.trim(),excerpt:snapshot.excerpt.trim(),content:snapshot.content||{type:'doc',content:[]},category_id:snapshot.category||null,featured_image:snapshot.image.trim()||null,source_name:snapshot.source.trim()||null,source_url:snapshot.sourceUrl.trim()||null,author_id:user.id,status:'draft',scheduled_at:null,published_at:null};
   let id=draftIdRef.current;
   if(id){const{error}=await supabase.from('articles').update(row).eq('id',id);if(error)throw error;}
   else{const{data,error}=await supabase.from('articles').insert({...row,slug:slugify(snapshot.title)+'-'+Date.now().toString().slice(-6)}).select('id').single();if(error)throw error;id=data.id;draftIdRef.current=id;setAutoDraftId(id);if(id)window.localStorage.setItem('komsi:article-draft:'+user.id,id);}
   if(!id)throw new Error('ID draft tidak tersedia setelah penyimpanan.');
   await syncTags(id,snapshot.tags);
   setAutoMessage('Draft tersimpan otomatis pukul '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}));
   return true;
  }catch(e:any){setAutoMessage('Draft otomatis belum tersimpan: '+(e?.message||'periksa koneksi'));return false;}
  finally{autoBusy.current=false;if(autoPending.current){autoPending.current=false;window.setTimeout(()=>void saveAuto(latest.current),500);}}
 }
 useEffect(()=>{if(!title.trim())return;const timer=window.setTimeout(()=>void saveAuto(latest.current),1200);return()=>window.clearTimeout(timer)},[title,excerpt,content,category,image,source,sourceUrl,selectedTags]);

 async function save(status:'draft'|'in_review'|'scheduled'){
  if(!supabase)return;if(!title.trim()){setMessage('Judul berita wajib diisi.');return}
  if(status==='in_review'){const issues=reviewIssues(latest.current).filter(x=>!x.ok);if(issues.length){setMessage('Naskah belum siap dikirim untuk review: '+issues.map(x=>x.label).join('; ')+'. Lengkapi bagian tersebut terlebih dahulu.');return}}
  if(status==='scheduled'&&(!publishers.includes(role)||!scheduled||new Date(scheduled).getTime()<=Date.now())){setMessage('Pilih waktu publikasi di masa depan.');return}
  setBusy(true);setMessage('');
  const{data:{user}}=await supabase.auth.getUser();if(!user){setMessage('Sesi login berakhir. Silakan masuk kembali.');setBusy(false);router.push('/admin/login');return}
  while(autoBusy.current)await new Promise(r=>window.setTimeout(r,100));
  const draftSaved=await saveAuto(latest.current);while(autoBusy.current)await new Promise(r=>window.setTimeout(r,100));
  const id=draftIdRef.current;
  if(!draftSaved||!id){setMessage('Draft belum dapat disimpan. Periksa koneksi lalu coba lagi.');setBusy(false);return}
  finalizing.current=true;
  const{error}=await supabase.from('articles').update({status,scheduled_at:status==='scheduled'?new Date(scheduled).toISOString():null,published_at:null}).eq('id',id);
  setBusy(false);if(error){finalizing.current=false;setMessage('Gagal menyimpan berita: '+error.message);return}window.localStorage.removeItem('komsi:article-draft:'+user.id);router.push('/admin/berita');
 }
 return <div className="admin-page admin-article-form" style={{maxWidth:1000}}>
  <div className="eyebrow">Redaksi / Berita</div><h1>Tulis berita baru</h1>
  <label>Judul berita</label><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Masukkan judul berita" style={input}/>
  <label>Ringkasan berita</label><textarea value={excerpt} onChange={e=>setExcerpt(e.target.value)} rows={3} style={input}/>
  <label>Kategori</label><select value={category} onChange={e=>setCategory(e.target.value)} style={input}><option value="">Pilih kategori</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
  <label>Tag berita</label><div style={tagBox}>{tags.length?tags.map(t=><label key={t.id} style={tagLabel}><input type="checkbox" checked={selectedTags.includes(t.id)} onChange={e=>setSelectedTags(v=>e.target.checked?[...v,t.id]:v.filter(x=>x!==t.id))}/>{t.name}</label>):<span className="muted">Belum ada tag. Tambahkan melalui menu Tag Berita.</span>}</div>
  <label>Gambar utama berita</label>
  <div style={{border:'1px solid #ddd',borderRadius:8,padding:14,margin:'7px 0 18px',background:'white'}}>
   <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={imageUploading} onChange={e=>{void uploadFeaturedImage(e.target.files?.[0]||null);e.currentTarget.value=''}} style={{display:'none'}}/>
   <button type="button" disabled={imageUploading} onClick={()=>fileInputRef.current?.click()} style={filePickerButton}>
    <span aria-hidden="true" style={{fontSize:23,lineHeight:1}}>＋</span>
    <span style={{display:'flex',flexDirection:'column',alignItems:'flex-start',gap:3}}>
     <strong>{imageUploading?'Sedang memproses gambar…':'Pilih File Gambar'}</strong>
     <span style={{fontSize:12,fontWeight:500,opacity:.85}}>{imageUploading?'Mohon tunggu hingga upload selesai':'Klik untuk memilih gambar dari perangkat'}</span>
    </span>
   </button>
   <p style={{fontSize:12,color:'#64748b',margin:'9px 0 0'}}>Format JPG, PNG, atau WEBP · Maksimal 10 MB · Otomatis dikompres di bawah 1 MB. GIF animasi belum didukung.</p>
   {imageMessage&&<p role="status" style={{fontSize:13,color:imageMessage.startsWith('Upload gagal')?'#b91c1c':'#475569'}}>{imageMessage}</p>}
   {imageUploading&&<p style={{fontSize:13}}>Sedang mengunggah gambar…</p>}
   <label style={{display:'block',marginTop:12}}>URL gambar (terisi otomatis setelah upload)</label>
   <input value={image} onChange={e=>{autoThumbnailRef.current=null;setImage(e.target.value)}} placeholder="URL gambar akan muncul di sini" style={input}/><p style={{fontSize:12,color:'#64748b',margin:'-12px 0 18px'}}>Jika gambar utama belum diunggah dan tautan YouTube diisi, thumbnail YouTube akan terpasang otomatis di sini dan digunakan pada seluruh kartu berita.</p>
   {image&&<div style={{marginTop:8}}><img src={image} alt="Pratinjau gambar utama berita" style={{display:'block',maxWidth:'100%',width:360,maxHeight:220,objectFit:'cover',borderRadius:7}}/><button type="button" onClick={()=>{setImage('');setImageMessage('Gambar utama dihapus dari formulir. File di Media Library tetap tersimpan.')}} style={{marginTop:8}}>Hapus pilihan gambar</button></div>}
  </div>
  <label>Sumber berita (opsional)</label><input value={source} onChange={e=>setSource(e.target.value)} placeholder="Nama sumber" style={input}/>
  <label>Link embed YouTube (opsional)</label><input type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://youtu.be/xxxxxxxxxxx atau https://www.youtube.com/watch?v=xxxxxxxxxxx" style={input}/><p style={{fontSize:12,color:"#64748b",margin:"-12px 0 18px"}}>Tempel tautan video YouTube. Video akan ditampilkan sebagai pemutar yang bisa diputar langsung pada halaman berita.</p>
  <label>Isi berita</label><div style={{marginTop:8}}><ArticleEditor value={content} onChange={setContent}/></div>
  <p aria-live="polite" style={{fontSize:13,color:'#64748b',marginTop:12}}>◉ {autoMessage}</p>
  {publishers.includes(role)&&<div style={{background:'white',padding:15,border:'1px solid #eee',borderRadius:8,marginTop:18}}><b>Jadwalkan publikasi</b><input type="datetime-local" min={localInput(new Date(Date.now()+60000))} value={scheduled} onChange={e=>setScheduled(e.target.value)} style={input}/></div>}
  {message&&<p role="status" style={{color:'#b91c1c'}}>{message}</p>}

  <section aria-label="Pemeriksaan sebelum review" style={{border:'1px solid #e5e5e5',borderRadius:9,padding:14,marginTop:18,background:'#fff'}}><strong>Pemeriksaan sebelum dikirim ke editor</strong><p className="muted" style={{fontSize:12,margin:'5px 0 10px'}}>Semua persyaratan wajib harus terpenuhi sebelum naskah dikirim untuk review.</p>{reviewIssues(latest.current).map(item=><div key={item.label} style={{fontSize:13,padding:'4px 0',color:item.ok?'#287344':'#a15c00'}}>{item.ok?'✓':'○'} {item.label}</div>)}<div style={{fontSize:12,color:'#64748b',marginTop:8}}>Saran: tambahkan gambar utama dan periksa kembali ejaan sebelum mengirim.</div></section>

  <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:20}}>
   <button disabled={busy||!title.trim()} onClick={()=>save('draft')} style={button}>{busy?'Menyimpan…':'Simpan draft'}</button>
   <button disabled={busy||!title.trim()} onClick={()=>save('in_review')} style={{...button,background:'#c91f2c',color:'white'}}>Kirim untuk review</button>
   {publishers.includes(role)&&<button disabled={busy||!title.trim()||!scheduled} onClick={()=>save('scheduled')} style={{...button,background:'#171717',color:'white'}}>Jadwalkan</button>}
  </div>
 </div>;
}
const input:React.CSSProperties={display:'block',width:'100%',padding:12,border:'1px solid #ddd',borderRadius:7,margin:'7px 0 18px'};
const button:React.CSSProperties={padding:'12px 18px',border:'1px solid #ddd',borderRadius:7,fontWeight:800,cursor:'pointer'};
const filePickerButton:React.CSSProperties={display:'flex',alignItems:'center',gap:12,width:'100%',maxWidth:360,padding:'15px 18px',border:'1px solid #b91c1c',borderRadius:10,background:'#fff7f7',color:'#991b1b',fontWeight:800,cursor:'pointer',textAlign:'left',transition:'background .15s ease,border-color .15s ease',};
const tagBox:React.CSSProperties={display:'flex',gap:12,flexWrap:'wrap',padding:12,border:'1px solid #ddd',borderRadius:7,margin:'7px 0 18px'};
const tagLabel:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:6,fontSize:14};
