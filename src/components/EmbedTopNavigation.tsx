'use client';

import {useEffect} from 'react';

/**
 * Google Sites may sandbox top-level navigation from embedded content.
 * Open internal KOMINFO destinations in a new tab using native link targets,
 * which preserves the user's click activation and avoids intercepting Next.js.
 */
export default function EmbedTopNavigation(){
  useEffect(()=>{
    const setTargets=(root:ParentNode)=>{
      root.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link)=>{
        try{
          const destination=new URL(link.href,window.location.href);
          if(destination.origin===window.location.origin){
            link.setAttribute('target','_blank');
            link.setAttribute('rel','noopener noreferrer');
          }
        }catch{}
      });
      root.querySelectorAll<HTMLFormElement>('form').forEach((form)=>{
        try{
          const destination=new URL(form.action||window.location.href,window.location.href);
          if(destination.origin===window.location.origin)form.setAttribute('target','_blank');
        }catch{}
      });
    };
    setTargets(document);
    const observer=new MutationObserver((records)=>{
      for(const record of records){
        for(const node of record.addedNodes){
          if(node instanceof Element){
            if(node.matches('a[href],form'))setTargets(node.parentNode||document);
            else setTargets(node);
          }
        }
      }
    });
    observer.observe(document.body,{childList:true,subtree:true});
    return ()=>observer.disconnect();
  },[]);
  return null;
}
