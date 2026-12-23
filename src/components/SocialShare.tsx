'use client';
import {useState, type MouseEvent} from 'react';

type Props={title:string;url:string};

export default function SocialShare({title,url}:Props){
 const[copied,setCopied]=useState(false);

 // Give every share action a fresh URL so WhatsApp and other crawlers
 // fetch the current Open Graph metadata instead of reusing a failed preview.
 function createFreshShareUrl(){
  const target=new URL(url);
  const token=`komsi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
  target.searchParams.set('share',token);
  return target.toString();
 }

 async function copyLink(){
  const shareUrl=createFreshShareUrl();
  try{await navigator.clipboard.writeText(shareUrl);setCopied(true);window.setTimeout(()=>setCopied(false),2200);}
  catch{window.prompt('Salin tautan ini:',shareUrl);}
 }

 async function share(){
  const shareUrl=createFreshShareUrl();
  if(navigator.share){
   try{await navigator.share({title,url:shareUrl});return;}
   catch(error){if(error instanceof Error&&error.name==='AbortError')return;}
  }
  try{await navigator.clipboard.writeText(shareUrl);setCopied(true);window.setTimeout(()=>setCopied(false),2200);}
  catch{window.prompt('Salin tautan ini:',shareUrl);}
 }

 function openShare(event:MouseEvent<HTMLAnchorElement>,buildUrl:(shareUrl:string)=>string){
  event.preventDefault();
  const shareUrl=createFreshShareUrl();
  window.open(buildUrl(shareUrl),'_blank','noopener,noreferrer');
 }

 const fallbackUrl=encodeURIComponent(url);
 const encodedTitle=encodeURIComponent(title);
 const linkStyle={display:'inline-flex',alignItems:'center',gap:6,border:'1px solid #e5e7eb',borderRadius:999,padding:'8px 12px',fontSize:13,fontWeight:700,color:'#333',background:'#fff'};

 return <section className="article-share" aria-label="Bagikan konten" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',margin:'22px 0 28px'}}>
  <strong style={{fontSize:13,marginRight:4}}>Bagikan:</strong>
  <button type="button" onClick={share} style={{...linkStyle,cursor:'pointer',background:'#171717',color:'#fff',borderColor:'#171717'}}>↗ Bagikan</button>
  <a href={'https://wa.me/?text='+encodedTitle+'%20'+fallbackUrl} onClick={event=>openShare(event,shareUrl=>'https://wa.me/?text='+encodeURIComponent(title+' '+shareUrl))} target="_blank" rel="noopener noreferrer" style={linkStyle}>WhatsApp</a>
  <a href={'https://www.facebook.com/sharer/sharer.php?u='+fallbackUrl} onClick={event=>openShare(event,shareUrl=>'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareUrl))} target="_blank" rel="noopener noreferrer" style={linkStyle}>Facebook</a>
  <a href={'https://twitter.com/intent/tweet?text='+encodedTitle+'&url='+fallbackUrl} onClick={event=>openShare(event,shareUrl=>'https://twitter.com/intent/tweet?text='+encodedTitle+'&url='+encodeURIComponent(shareUrl))} target="_blank" rel="noopener noreferrer" style={linkStyle}>X</a>
  <a href={'https://t.me/share/url?url='+fallbackUrl+'&text='+encodedTitle} onClick={event=>openShare(event,shareUrl=>'https://t.me/share/url?url='+encodeURIComponent(shareUrl)+'&text='+encodedTitle)} target="_blank" rel="noopener noreferrer" style={linkStyle}>Telegram</a>
  <button type="button" onClick={copyLink} style={{...linkStyle,cursor:'pointer'}}>{copied?'✓ Tersalin':'Salin tautan'}</button>
 </section>;
}
