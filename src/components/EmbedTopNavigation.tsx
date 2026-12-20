'use client';

import {useEffect} from 'react';

/**
 * Google Sites embeds run inside an iframe. Next.js client-side navigation
 * can otherwise keep the reader inside that iframe, so route internal links
 * through the top-level browsing context on the actual user click.
 */
export default function EmbedTopNavigation(){
  useEffect(()=>{
    const isModifiedClick=(event:MouseEvent)=>event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0;

    const handleClick=(event:MouseEvent)=>{
      if(isModifiedClick(event))return;
      const target=event.target;
      if(!(target instanceof Element))return;
      const link=target.closest<HTMLAnchorElement>('a[href]');
      if(!link)return;
      if(link.hasAttribute('download'))return;
      if(link.target&&link.target!=='_self'&&link.target!=='_top')return;

      let destination:URL;
      try{destination=new URL(link.href,window.location.href)}catch{return}
      if(destination.origin!==window.location.origin)return;

      // Prevent Next.js Link from consuming the click for iframe-local routing.
      event.preventDefault();
      event.stopPropagation();
      try{
        window.open(destination.toString(),'_top');
      }catch{
        // Keep a direct top-level navigation fallback for browsers that
        // reject window.open in an embedded browsing context.
        try{window.top?.location.assign(destination.toString())}catch{}
      }
    };

    const handleSubmit=(event:SubmitEvent)=>{
      const form=event.target;
      if(!(form instanceof HTMLFormElement))return;
      const action=new URL(form.action||window.location.href,window.location.href);
      if(action.origin!==window.location.origin)return;
      event.preventDefault();
      const target=form.target;
      form.target='_top';
      try{form.submit()}finally{form.target=target}
    };

    document.addEventListener('click',handleClick,true);
    document.addEventListener('submit',handleSubmit,true);
    return ()=>{
      document.removeEventListener('click',handleClick,true);
      document.removeEventListener('submit',handleSubmit,true);
    };
  },[]);
  return null;
}
