'use client';
import {useState, type MouseEvent, type ReactNode} from 'react';

type Props={title:string;url:string};
function Icon({children,label}:{children:ReactNode;label:string}){
 return <span role="img" aria-label={label} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:19,height:19}}>{children}</span>;
}
function FacebookIcon(){return <Icon label="Facebook"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V21z"/></svg></Icon>}
function WhatsAppIcon(){return <Icon label="WhatsApp"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l5.9-1.5A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.7 9.7 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.7 9.7 0 1 1 12 21Zm5.3-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-1 1.1-.4.2-.7.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.5.1-.6l.5-.6.2-.5c.1-.2 0-.4 0-.6l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.2 3.7c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.7.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4s-.2-.2-.5-.4Z"/></svg></Icon>}
function XIcon(){return <Icon label="X"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.6 22H2.4l7.3-8.4L1.8 2h6.5l4.5 6.8L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z"/></svg></Icon>}
function TelegramIcon(){return <Icon label="Telegram"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="m21.7 3.3-3.2 17.1c-.2 1.2-.9 1.5-1.9.9l-5.3-3.9-2.6 2.5c-.3.3-.5.5-1 .5l.4-5.4 9.8-8.9c.4-.4-.1-.6-.6-.2L5.2 13.6.1 12c-1.1-.3-1.1-1 .2-1.5L20 2.9c.9-.3 1.9.2 1.7.4Z"/></svg></Icon>}
function CopyIcon(){return <Icon label="Salin tautan"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/></svg></Icon>}

export default function SocialShare({title,url}:Props){
 const[copied,setCopied]=useState(false);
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
 function openShare(event:MouseEvent<HTMLAnchorElement>,buildUrl:(shareUrl:string)=>string){
  event.preventDefault();
  const shareUrl=createFreshShareUrl();
  window.open(buildUrl(shareUrl),'_blank','noopener,noreferrer');
 }
 const fallbackUrl=encodeURIComponent(url);
 const encodedTitle=encodeURIComponent(title);
 const iconStyle={display:'inline-flex',alignItems:'center',justifyContent:'center',width:36,height:36,border:'1px solid #dbe1e8',borderRadius:8,background:'#fff',color:'#334155',textDecoration:'none',cursor:'pointer',padding:0};
 const shareLink=(label:string,href:string,onClick:(event:MouseEvent<HTMLAnchorElement>)=>void,icon:ReactNode)=><a href={href} onClick={onClick} target="_blank" rel="noopener noreferrer" aria-label={'Bagikan ke '+label} title={label} style={iconStyle}>{icon}</a>;
 return <section className="article-share" aria-label="Bagikan konten" style={{display:'flex',alignItems:'center',gap:7,flexWrap:'wrap',margin:'22px 0 28px'}}>
  <span style={{fontSize:11,fontWeight:700,letterSpacing:'.06em',color:'#64748b',marginRight:3}}>BAGIKAN:</span>
  {shareLink('Facebook','https://www.facebook.com/sharer/sharer.php?u='+fallbackUrl,event=>openShare(event,shareUrl=>'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareUrl)),<FacebookIcon/>)}
  {shareLink('WhatsApp','https://wa.me/?text='+encodedTitle+'%20'+fallbackUrl,event=>openShare(event,shareUrl=>'https://wa.me/?text='+encodeURIComponent(title+' '+shareUrl)),<WhatsAppIcon/>)}
  {shareLink('X','https://twitter.com/intent/tweet?text='+encodedTitle+'&url='+fallbackUrl,event=>openShare(event,shareUrl=>'https://twitter.com/intent/tweet?text='+encodedTitle+'&url='+encodeURIComponent(shareUrl)),<XIcon/>)}
  {shareLink('Telegram','https://t.me/share/url?url='+fallbackUrl+'&text='+encodedTitle,event=>openShare(event,shareUrl=>'https://t.me/share/url?url='+encodeURIComponent(shareUrl)+'&text='+encodedTitle),<TelegramIcon/>)}
  <button type="button" onClick={copyLink} aria-label={copied?'Tautan tersalin':'Salin tautan'} title={copied?'Tersalin':'Salin tautan'} style={{...iconStyle,color:copied?'#15803d':'#334155'}}><CopyIcon/></button>
 </section>;
}
