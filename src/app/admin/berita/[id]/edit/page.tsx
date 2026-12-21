'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useParams,useRouter} from 'next/navigation';
import ArticleEditor from '@/components/ArticleEditor';
import {supabase} from '@/lib/supabase';


function contentText(value:any):string{if(!value)return '';if(typeof value==='string')return value;if(Array.isArray(value))return value.map(contentText).join(' ');if(typeof value==='object')return [value.text,contentText(value.content),contentText(value.children)].filter(Boolean).join(' ');return ''}
function reviewIssues(data:{title:string;excerpt:string;content:any;category:string}){const body=contentText(data.content).replace(/\\s+/g,' ').trim();return [
 {label:'Judul berita minimal 20 karakter',ok:data.title.trim().length>=20},
 {label:'Ringkasan minimal 60 karakter',ok:data.excerpt.trim().length>=60},
 {label:'Kategori sudah dipilih',ok:!!data.category},
 {label:'Isi berita minimal 100 karakter',ok:body.length>=100}
 ]}

const allStatuses=['draft','in_review','revision','ready_to_publish','scheduled','published','archived'];
const localDate=(value:string|null)=>{if(!value)return '';const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const localInput=(date:Date)=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
const publishers=['super_admin','admin','editor','editor_in_chief'];
const journalistStatuses=['draft','in_review','revision'];
const getYouTubeThumbnail=(url:string|null|undefined):string|null=>{if(!url)return null;try{const u=new URL(url);const rawHost=u.hostname.toLowerCase();const host=rawHost.startsWith('www.')?rawHost.slice(4):rawHost;if(!['youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return null;const parts=u.pathname.split('/').filter(Boolean);const id=host==='youtu.be'?parts[0]:u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(parts[0])?parts[1]:null;return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?'https://img.youtube.com/vi/'+id+'/hqdefault.jpg':null;}catch{return null;}};
export default function EditArticle(){
 const{id}=useParams<{id:string}>();
 const router=useRouter();
 const[title,setTitle]=useState('');
 const[excerpt,setExcerpt]=useState('');
 const[content,setContent]=useState<any>(null);
 const[category,setCategory]=useState('');
 const[image,setImage]=useState('');
 const autoThumbnailRef=useRef<string|null>(null);
 const[sourceUrl,setSourceUrl]=useState('');
 const[status,setStatus]=useState('draft');
 const[scheduledAt,setScheduledAt]=useState('');
 const[publishedAt,setPublishedAt]=useState<string|null>(null);
 const[categories,setCategories]=useState<any[]>([]);const[tags,setTags]=useState<any[]>([]);const[selectedTags,setSelectedTags]=useState<string[]>([]);
 const[role,setRole]=useState('');
 const[authorId,setAuthorId]=useState('');
 const[msg,setMsg]=useState('');
 const[forbidden,setForbidden]=useState(false);
 const[loading,setLoading]=useState(true);
 const[saving,setSaving]=useState(false);
 const[autoMessage,setAutoMessage]=useState('Perubahan otomatis tersimpan setelah jeda mengetik.');
 const[revisionNotes,setRevisionNotes]=useState<any[]>([]);
 const[hydrated,setHydrated]=useState(false);
 const autoBusy=useRef(false);

 useEffect(()=>{
  let active=true;
  (async()=>{
   if(!supabase){setMsg('Koneksi database tidak tersedia.');setLoading(false);return}
   const{data:{user}}=await supabase.auth.getUser();
   if(!user){router.replace('/admin/login');return}
   const[{data:a,error:articleError},{data:c},{data:profile},{data:tagRows},{data:articleTagRows},{data:revisionRows}]=await Promise.all([
    supabase.from('articles').select('*').eq('id',id).maybeSingle(),
    supabase.from('categories').select('id,name').order('sort_order'),
    supabase.from('profiles').select('role').eq('id',user.id).maybeSingle(),
    supabase.from('tags').select('id,name').order('name'),
    supabase.from('article_tags').select('tag_id').eq('article_id',id),
    supabase.from('revisions').select('id,note,created_at,editor_id,profiles(full_name)').eq('article_id',id).not('note','is',null).order('created_at',{ascending:false}).limit(10)
   ]);
   if(!active)return;
   setRole(profile?.role||'');
   if(articleError||!a){setMsg('Berita tidak ditemukan atau tidak dapat diakses.');setLoading(false);return}
   setAuthorId(a.author_id||'');
   if(profile?.role==='journalist'&&a.author_id!==user.id){setForbidden(true);setMsg('Anda hanya dapat menyunting berita milik sendiri.');setLoading(false);return}
   setTitle(a.title||'');setExcerpt(a.excerpt||'');setContent(a.content);
   setCategory(a.category_id||'');setImage(a.featured_image||'');setSourceUrl(a.source_url||'');setStatus(a.status||'draft');setScheduledAt(localDate(a.scheduled_at));setPublishedAt(a.published_at||null);
   setCategories(c||[]);setTags(tagRows||[]);setSelectedTags((articleTagRows||[]).map((x:any)=>x.tag_id));setRevisionNotes(revisionRows||[]);
   setLoading(false);setHydrated(true);
  })();
  return()=>{active=false};
 },[id,router]);

 useEffect(()=>{const next=getYouTubeThumbnail(sourceUrl);const previous=autoThumbnailRef.current;if(next){setImage(current=>!current||current===previous?next:current);autoThumbnailRef.current=next;}else{if(previous)setImage(current=>current===previous?'':current);autoThumbnailRef.current=null;}},[sourceUrl]);


 async function saveDraftAutomatically(){
  if(!supabase||!hydrated||saving||forbidden||!title.trim()||autoBusy.current)return;
  autoBusy.current=true;
  try{
   const{data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error('Sesi login berakhir.');
   if(role==='journalist'&&authorId!==user.id)throw new Error('Anda hanya dapat menyunting berita milik sendiri.');
   const{error}=await supabase.from('articles').update({
    title:title.trim(),excerpt,content:content||{type:'doc',content:[]},
    category_id:category||null,featured_image:image||null,source_url:sourceUrl.trim()||null
   }).eq('id',id);
   if(error)throw error;
   const{error:deleteError}=await supabase.from('article_tags').delete().eq('article_id',id);
   if(deleteError)throw deleteError;
   if(selectedTags.length){
    const{error:insertError}=await supabase.from('article_tags').insert(selectedTags.map(tag_id=>({article_id:id,tag_id})));
    if(insertError)throw insertError;
   }
   setAutoMessage('Perubahan tersimpan otomatis pukul '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}));
  }catch(error:any){setAutoMessage('Autosave gagal: '+(error?.message||'periksa koneksi'))}
  finally{autoBusy.current=false}
 }
 useEffect(()=>{
  if(!hydrated||loading||saving||forbidden||!title.trim())return;
  setAutoMessage('Ada perubahan yang belum tersimpan…');
  const timer=window.setTimeout(()=>void saveDraftAutomatically(),1400);
  return()=>window.clearTimeout(timer);
 },[hydrated,loading,saving,forbidden,title,excerpt,content,category,image,sourceUrl,selectedTags]);

 async function save(){
  if(!supabase||forbidden||!title.trim())return;
  if(status==='in_review'){const issues=reviewIssues({title,excerpt,content,category}).filter(x=>!x.ok);if(issues.length){setMsg('Naskah belum siap dikirim untuk review: '+issues.map(x=>x.label).join('; ')+'. Lengkapi bagian tersebut terlebih dahulu.');return}}
  if(status==='scheduled'&&(!publishers.includes(role)||!scheduledAt||new Date(scheduledAt).getTime()<=Date.now())){setMsg('Pilih waktu publikasi di masa depan.');return}
  setSaving(true);setMsg('');
  while(autoBusy.current)await new Promise(r=>window.setTimeout(r,100));
  const{data:{user}}=await supabase.auth.getUser();
  if(!user){setMsg('Sesi login berakhir. Silakan masuk kembali.');setSaving(false);return}
  if(role==='journalist'&&authorId!==user.id){setMsg('Anda hanya dapat menyunting berita milik sendiri.');setForbidden(true);setSaving(false);return}
  const{data:previous,error:previousError}=await supabase.from('articles').select('title,content').eq('id',id).single();
  if(previousError||!previous){setMsg('Gagal mengambil versi berita sebelumnya: '+(previousError?.message||'data tidak ditemukan'));setSaving(false);return}
  const{error:revisionError}=await supabase.from('revisions').insert({article_id:id,editor_id:user.id,title:previous.title,content:previous.content,note:'Snapshot otomatis sebelum penyuntingan'});
  if(revisionError){setMsg('Gagal membuat riwayat revisi: '+revisionError.message);setSaving(false);return}
  const publishFields=status==='scheduled'?{scheduled_at:new Date(scheduledAt).toISOString(),published_at:null}:status==='published'?{scheduled_at:null,published_at:publishedAt||new Date().toISOString()}:{scheduled_at:null,published_at:null};
  const{error}=await supabase.from('articles').update({title:title.trim(),excerpt,content,category_id:category||null,featured_image:image||null,source_url:sourceUrl.trim()||null,status,...publishFields}).eq('id',id);
  if(error){setMsg('Gagal menyimpan berita: '+error.message);setSaving(false);return}
  const{error:tagDeleteError}=await supabase.from('article_tags').delete().eq('article_id',id);
  if(tagDeleteError){setMsg('Berita tersimpan, tetapi tag gagal diperbarui: '+tagDeleteError.message);setSaving(false);return}
  if(selectedTags.length){const{error:tagInsertError}=await supabase.from('article_tags').insert(selectedTags.map(tag_id=>({article_id:id,tag_id})));if(tagInsertError){setMsg('Berita tersimpan, tetapi tag gagal diperbarui: '+tagInsertError.message);setSaving(false);return}}
  await supabase.from('activity_logs').insert({actor_id:user.id,action:'article_updated',entity_type:'article',entity_id:id,details:{title}});
  router.push('/admin/berita');
 }

 if(loading)return <p className="muted">Memuat berita…</p>;
 if(forbidden)return <><h1>Akses dibatasi</h1><p>{msg}</p><Link href="/admin/berita">Kembali ke daftar berita</Link></>;
 return <>
  <div className="eyebrow">Manajemen konten / Edit</div><h1>Edit Berita</h1>
  <label>Judul</label><input value={title} onChange={e=>setTitle(e.target.value)} style={field}/>
  <label>Ringkasan</label><textarea value={excerpt} onChange={e=>setExcerpt(e.target.value)} rows={3} style={field}/>
  <label>Kategori</label><select value={category} onChange={e=>setCategory(e.target.value)} style={field}><option value="">Pilih kategori</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
  <label>Tag berita</label><div style={tagBox}>{tags.length?tags.map(t=><label key={t.id} style={tagLabel}><input type="checkbox" checked={selectedTags.includes(t.id)} onChange={e=>setSelectedTags(v=>e.target.checked?[...v,t.id]:v.filter(x=>x!==t.id))}/>{t.name}</label>):<span className="muted">Belum ada tag.</span>}</div>
  <label>URL gambar utama</label><input value={image} onChange={e=>{autoThumbnailRef.current=null;setImage(e.target.value)}} style={field}/><p style={{fontSize:12,color:'#64748b',margin:'-12px 0 18px'}}>Jika gambar utama kosong dan tautan YouTube diisi, thumbnail YouTube akan terpasang otomatis sebagai gambar utama berita.</p>
  <label>Link embed YouTube (opsional)</label><input type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://youtu.be/xxxxxxxxxxx atau https://www.youtube.com/watch?v=xxxxxxxxxxx" style={field}/><p style={{fontSize:12,color:"#64748b",margin:"-12px 0 18px"}}>Tempel tautan video YouTube agar pemutar video tampil langsung di halaman berita.</p>
  <p aria-live="polite" style={{fontSize:13,color:'#64748b',margin:'4px 0 14px'}}>◉ {autoMessage}</p>
  {revisionNotes.length>0&&<section style={{margin:'14px 0 22px',padding:15,border:'1px solid #fed7aa',borderRadius:9,background:'#fffaf5'}}>
   <h2 style={{fontSize:17,margin:'0 0 10px'}}>Catatan dari editor</h2>
   <p style={{fontSize:12,color:'#7c5a37',margin:'0 0 12px'}}>Periksa arahan berikut sebelum mengirim ulang naskah untuk ditinjau.</p>
   {revisionNotes.map(note=><article key={note.id} style={{padding:'10px 0',borderTop:'1px solid #f3dfc9'}}>
    <p style={{whiteSpace:'pre-wrap',margin:'0 0 6px',lineHeight:1.55}}>{note.note}</p>
    <small style={{color:'#876b52'}}>{Array.isArray(note.profiles)?note.profiles[0]?.full_name||'Editor':note.profiles?.full_name||'Editor'} · {new Date(note.created_at).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}</small>
   </article>)}
  </section>}
  <label>Status</label><select value={status} onChange={e=>setStatus(e.target.value)} style={field}>{(role==='journalist'?journalistStatuses:allStatuses).map(s=><option key={s} value={s}>{({draft:'Draft',in_review:'Menunggu Review',revision:'Revisi',ready_to_publish:'Siap Terbit',scheduled:'Terjadwal',published:'Terbit',archived:'Arsip'} as Record<string,string>)[s]||s}</option>)}</select>
  <label>Isi berita</label>{status==='scheduled'&&publishers.includes(role)&&<><label>Waktu publikasi</label><input type='datetime-local' min={localInput(new Date(Date.now()+60000))} value={scheduledAt} onChange={e=>setScheduledAt(e.target.value)} style={field}/></>}<ArticleEditor value={content} onChange={setContent}/>
  {msg&&<p role="status">{msg}</p>}

  <section aria-label="Pemeriksaan sebelum review" style={{border:'1px solid #e5e5e5',borderRadius:9,padding:14,marginTop:18,background:'#fff'}}><strong>Pemeriksaan sebelum dikirim ke editor</strong><p className="muted" style={{fontSize:12,margin:'5px 0 10px'}}>Semua persyaratan wajib harus terpenuhi sebelum naskah dikirim untuk review.</p>{reviewIssues({title,excerpt,content,category}).map(item=><div key={item.label} style={{fontSize:13,padding:'4px 0',color:item.ok?'#287344':'#a15c00'}}>{item.ok?'✓':'○'} {item.label}</div>)}<div style={{fontSize:12,color:'#64748b',marginTop:8}}>Saran: tambahkan gambar utama dan periksa kembali ejaan sebelum mengirim.</div></section>

  <button disabled={saving||!title.trim()} onClick={save} style={primary}>{saving?'Menyimpan…':'Simpan perubahan'}</button>
 </>;
}
const field:React.CSSProperties={display:'block',width:'100%',padding:12,border:'1px solid #ddd',borderRadius:7,margin:'7px 0 18px'};
const primary:React.CSSProperties={background:'#c91f2c',color:'white',padding:12,border:0,borderRadius:7,marginTop:18};
const tagBox:React.CSSProperties={display:'flex',gap:12,flexWrap:'wrap',padding:12,border:'1px solid #ddd',borderRadius:7,margin:'7px 0 18px'};
const tagLabel:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:6,fontSize:14};
