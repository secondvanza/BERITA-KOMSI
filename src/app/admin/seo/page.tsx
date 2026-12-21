'use client';

import {useCallback,useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {Search,RefreshCw,CheckCircle2,AlertTriangle,ExternalLink,Image as ImageIcon,FileText,Tags} from 'lucide-react';

type Article={id:string;title:string|null;slug:string|null;excerpt:string|null;featured_image:string|null;source_url:string|null;status:string;published_at:string|null;category_id:string|null;categories:{name?:string}|{name?:string}[]|null};
type TagLink={article_id:string};
function youtubeId(value:string|null){if(!value)return null;try{const u=new URL(value);const host=u.hostname.replace(/^www\\./,'').toLowerCase();if(!['youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return null;const p=u.pathname.split('/').filter(Boolean);const id=host==='youtu.be'?p[0]:u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(p[0])?p[1]:null;return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null}catch{return null}}
function checks(a:Article,tagCount:number){const title=(a.title||'').trim();const excerpt=(a.excerpt||'').trim();const image=!!a.featured_image||!!youtubeId(a.source_url);return [
 {label:'Judul SEO',ok:title.length>=30&&title.length<=70,detail:title.length<30?'Judul terlalu pendek (target 30–70 karakter).':title.length>70?'Judul terlalu panjang (target 30–70 karakter).':'Panjang judul sesuai rekomendasi.'},
 {label:'Deskripsi / ringkasan',ok:excerpt.length>=80&&excerpt.length<=160,detail:!excerpt?'Ringkasan belum diisi.':excerpt.length<80?'Ringkasan terlalu pendek (target 80–160 karakter).':excerpt.length>160?'Ringkasan melebihi 160 karakter.':'Panjang ringkasan sesuai rekomendasi.'},
 {label:'Gambar pratinjau',ok:image,detail:image?'Gambar utama atau thumbnail YouTube tersedia.':'Gambar utama belum tersedia; tautan sosial dapat tampil tanpa gambar.'},
 {label:'Kategori',ok:!!a.category_id,detail:a.category_id?'Kategori sudah dipilih.':'Artikel belum memiliki kategori.'},
 {label:'Tag',ok:tagCount>0,detail:tagCount?tagCount+' tag terpasang.':'Belum ada tag untuk membantu pengelompokan konten.'},
 {label:'URL artikel',ok:!!a.slug,detail:a.slug?'Slug artikel tersedia.':'Slug artikel belum tersedia.'},
 {label:'Status publikasi',ok:a.status!=='published'||!!a.published_at,detail:a.status!=='published'?'Belum berstatus terbit.':a.published_at?'Waktu publikasi tercatat.':'Artikel terbit belum memiliki tanggal publikasi.'}
 ]}
export default function SeoQualityCenter(){
 const[articles,setArticles]=useState<Article[]>([]);const[tagCounts,setTagCounts]=useState<Record<string,number>>({});
 const[loading,setLoading]=useState(true);const[error,setError]=useState('');const[q,setQ]=useState('');const[filter,setFilter]=useState('all');const[updated,setUpdated]=useState('');
 const load=useCallback(async()=>{if(!supabase){setError('Koneksi database tidak tersedia.');setLoading(false);return}setLoading(true);setError('');
  const{data,error}=await supabase.from('articles').select('id,title,slug,excerpt,featured_image,source_url,status,published_at,category_id,categories(name)').order('created_at',{ascending:false}).limit(300);
  if(error){setError('Gagal memuat pemeriksaan artikel: '+error.message);setArticles([]);setLoading(false);return}
  const rows=(data||[]) as unknown as Article[];setArticles(rows);
  const ids=rows.map(a=>a.id);if(ids.length){const{data:links,error:tagError}=await supabase.from('article_tags').select('article_id').in('article_id',ids);if(!tagError){const counts:Record<string,number>={};(links||[] as TagLink[]).forEach((x:any)=>{counts[x.article_id]=(counts[x.article_id]||0)+1});setTagCounts(counts)}else setTagCounts({})}else setTagCounts({});
  setUpdated(new Date().toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}));setLoading(false);
 },[]);
 useEffect(()=>{void load()},[load]);
 const rows=useMemo(()=>articles.map(a=>{const items=checks(a,tagCounts[a.id]||0);return {...a,items,score:Math.round(items.filter(x=>x.ok).length/items.length*100)}}).filter(a=>(filter==='all'||(filter==='issues'?a.score<100:a.status===filter))&&(!q.trim()||a.title?.toLowerCase().includes(q.toLowerCase()))).sort((a,b)=>a.score-b.score),[articles,tagCounts,filter,q]);
 const average=articles.length?Math.round(articles.reduce((sum,a)=>sum+checks(a,tagCounts[a.id]||0).filter(x=>x.ok).length/7*100,0)/articles.length):0;
 const issues=articles.reduce((n,a)=>n+checks(a,tagCounts[a.id]||0).filter(x=>!x.ok).length,0);
 return <div style={{display:'grid',gap:18}}>
  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><div><div className="eyebrow">Kualitas konten & optimasi mesin pencari</div><h1 style={{margin:'6px 0'}}>Pusat SEO & Kualitas Berita</h1><p className="muted" style={{margin:0}}>Periksa kelengkapan artikel dan kesiapan pratinjau saat dibagikan.</p></div><button onClick={()=>void load()} disabled={loading} style={action}><RefreshCw size={16}/> Periksa ulang</button></div>
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))',gap:12}}><Metric icon={<FileText size={18}/>} label="Artikel diperiksa" value={loading?'—':articles.length.toLocaleString('id-ID')}/><Metric icon={<CheckCircle2 size={18}/>} label="Rata-rata kelengkapan" value={loading?'—':average+'%'}/><Metric icon={<AlertTriangle size={18}/>} label="Temuan perbaikan" value={loading?'—':issues.toLocaleString('id-ID')}/></div>
  {error&&<p role="alert" style={{color:'#a11',padding:12,background:'#fff4f4',borderRadius:8}}>{error}</p>}
  <div style={{display:'flex',gap:9,flexWrap:'wrap'}}><div style={search}><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari judul berita…" style={{border:0,outline:0,width:'100%'}}/></div><select value={filter} onChange={e=>setFilter(e.target.value)} style={select}><option value="all">Semua artikel</option><option value="issues">Perlu perbaikan</option><option value="published">Sudah terbit</option><option value="draft">Draft</option><option value="in_review">Menunggu review</option><option value="ready_to_publish">Siap terbit</option><option value="scheduled">Terjadwal</option></select></div>
  <section style={panel}><div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap',alignItems:'center'}}><div><h2 style={{margin:0,fontSize:18}}>Hasil pemeriksaan</h2><p className="muted" style={{margin:'5px 0 0'}}>Pemeriksaan bersifat baca-saja; tidak mengubah atau menerbitkan berita.</p></div><span className="muted" style={{fontSize:12}}>Diperbarui: {updated||'—'}</span></div>
   {loading?<p className="muted">Memeriksa artikel…</p>:rows.length?rows.map(a=><article key={a.id} style={{padding:'15px 0',borderTop:'1px solid #eee',display:'grid',gap:10}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'start',flexWrap:'wrap'}}><div style={{minWidth:0,flex:1}}><strong>{a.title||'Tanpa judul'}</strong><div className="muted" style={{fontSize:12,marginTop:5}}>{a.status.replace(/_/g,' ')} · {a.slug?'/berita/'+a.slug:'slug kosong'}</div></div><div style={{fontWeight:800,color:a.score===100?'#16803c':a.score>=70?'#a66a00':'#b91c2c'}}>{a.score}%</div></div>
    <div style={{height:7,background:'#eee',borderRadius:20,overflow:'hidden'}}><div style={{width:a.score+'%',height:'100%',background:a.score===100?'#16803c':a.score>=70?'#d49a28':'#c91f2c'}}/></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:7}}>{a.items.map(item=><div key={item.label} style={{display:'flex',gap:7,alignItems:'start',fontSize:12,color:item.ok?'#287344':'#9a5a00'}}>{item.ok?<CheckCircle2 size={14}/>:<AlertTriangle size={14}/>}<span><b>{item.label}:</b> {item.detail}</span></div>)}</div>
    <ImageQualityCheck source={a.featured_image||youtubeThumbnail(a.source_url)} slug={a.slug} published={a.status==='published'}/>
    <div style={{display:'flex',gap:14,flexWrap:'wrap',fontSize:13}}><Link href={'/admin/berita/'+a.id+'/edit'} style={{color:'#b91c2c',fontWeight:700}}>Perbaiki artikel</Link>{a.status==='published'&&a.slug&&<a href={'/berita/'+a.slug} target="_blank" rel="noreferrer" style={{display:'inline-flex',alignItems:'center',gap:5}}>Lihat artikel <ExternalLink size={13}/></a>}{a.status==='published'&&a.slug&&<a href={'/berita/'+a.slug+'?share=komsi-seo-check'} target="_blank" rel="noreferrer">Cek URL berbagi</a>}</div>
   </article>):<p className="muted">Tidak ada artikel yang sesuai dengan filter.</p>}
  </section>
  <p className="muted" style={{fontSize:12,margin:0}}>Catatan: skor merupakan panduan editorial, bukan jaminan peringkat Google atau keberhasilan thumbnail WhatsApp. Data dibatasi hingga 300 artikel terbaru.</p>
 </div>;
}

function youtubeThumbnail(url:string|null){if(!url)return null;try{const u=new URL(url);const host=u.hostname.replace(/^www\\./,'').toLowerCase();if(!['youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return null;const p=u.pathname.split('/').filter(Boolean);const id=host==='youtu.be'?p[0]:u.pathname==='/watch'?u.searchParams.get('v'):['embed','shorts','live'].includes(p[0])?p[1]:null;return id&&/^[A-Za-z0-9_-]{11}$/.test(id)?'https://img.youtube.com/vi/'+id+'/hqdefault.jpg':null}catch{return null}}
function inspectImage(url:string):Promise<{width:number;height:number}>{return new Promise((resolve,reject)=>{const img=new window.Image();img.onload=()=>resolve({width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(new Error('Gambar gagal dimuat atau server menolak permintaan.'));img.src=url;})}
function ImageQualityCheck({source,slug,published}:{source:string|null;slug:string|null;published:boolean}){
 const[busy,setBusy]=useState(false);const[result,setResult]=useState('');
 async function run(){
  if(!source){setResult('Belum ada gambar utama atau thumbnail YouTube.');return}
  setBusy(true);setResult('');
  try{
   const original=await inspectImage(source);
   const ratio=original.width/original.height;
   const warnings:string[]=[];
   if(original.width<1200||original.height<630)warnings.push('Resolusi sumber di bawah rekomendasi 1200 × 630 px');
   if(Math.abs(ratio-(1200/630))>0.18)warnings.push('Rasio sumber bukan 1,91:1; hasil crop dapat berbeda');
   if(published&&slug){
    const preview=await inspectImage('/og/berita/'+encodeURIComponent(slug));
    if(preview.width<600||preview.height<315)warnings.push('Endpoint thumbnail sosial menghasilkan gambar beresolusi rendah');
    setResult('Sumber '+original.width+' × '+original.height+' px. Thumbnail sosial berhasil dimuat: '+preview.width+' × '+preview.height+' px.'+(warnings.length?' Catatan: '+warnings.join('; ')+'.':' Ukuran sumber memenuhi rekomendasi.'));
   }else setResult('Gambar berhasil dimuat: '+original.width+' × '+original.height+' px.'+(warnings.length?' Catatan: '+warnings.join('; ')+'.':' Ukuran sumber memenuhi rekomendasi.'));
  }catch(e:any){setResult('Pemeriksaan gagal: '+(e?.message||'gambar tidak dapat dimuat.'))}
  finally{setBusy(false)}
 }
 return <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',padding:'10px 12px',border:'1px solid #eee',borderRadius:8,background:'#fafafa'}}>
  <button type="button" onClick={()=>void run()} disabled={busy||!source} style={{...action,padding:'7px 10px',fontSize:12}}><ImageIcon size={14}/>{busy?'Memeriksa gambar…':'Uji gambar & thumbnail'}</button>
  {published&&slug&&<a href={'/og/berita/'+encodeURIComponent(slug)} target="_blank" rel="noreferrer" style={{fontSize:12,color:'#b91c2c'}}>Buka thumbnail sosial</a>}
  {result&&<span role="status" style={{fontSize:12,color:result.startsWith('Pemeriksaan gagal')?'#b91c2c':'#475569',flexBasis:'100%'}}>{result}</span>}
 </div>
}

function Metric({icon,label,value}:{icon:React.ReactNode;label:string;value:string}){return <div style={panel}><div style={{display:'flex',justifyContent:'space-between',color:'#777'}}><span>{label}</span><span style={{color:'#c91f2c'}}>{icon}</span></div><strong style={{display:'block',fontSize:28,marginTop:10}}>{value}</strong></div>}
const panel:React.CSSProperties={background:'white',border:'1px solid #ececec',borderRadius:12,padding:17};
const action:React.CSSProperties={display:'inline-flex',alignItems:'center',gap:8,padding:'10px 13px',border:'1px solid #ddd',borderRadius:8,background:'white',cursor:'pointer'};
const search:React.CSSProperties={display:'flex',alignItems:'center',gap:8,background:'white',border:'1px solid #ddd',padding:10,borderRadius:8,width:330,maxWidth:'100%'};
const select:React.CSSProperties={padding:10,border:'1px solid #ddd',borderRadius:8,background:'white'};
