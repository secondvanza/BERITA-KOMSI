'use client';

import {useEffect} from 'react';

/**
 * When this page is embedded in Google Sites, let navigation leave the
 * iframe and load in the top-level tab. This also covers links added later.
 */
export default function EmbedTopNavigation(){
  useEffect(()=>{
    const applyTarget=(root:ParentNode)=>{
      root.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link)=>{
        if(!link.hasAttribute('target')) link.setAttribute('target','_top');
      });
      root.querySelectorAll<HTMLFormElement>('form').forEach((form)=>{
        if(!form.hasAttribute('target')) form.setAttribute('target','_top');
      });
    };
    applyTarget(document);
    const observer=new MutationObserver((records)=>{
      records.forEach((record)=>{
        record.addedNodes.forEach((node)=>{
          if(node instanceof Element){
            if(node.matches('a[href],form')) {
              if(node instanceof HTMLAnchorElement && !node.hasAttribute('target')) node.setAttribute('target','_top');
              if(node instanceof HTMLFormElement && !node.hasAttribute('target')) node.setAttribute('target','_top');
            }
            applyTarget(node);
          }
        });
      });
    });
    observer.observe(document.body,{childList:true,subtree:true});
    const handleClick=(event:MouseEvent)=>{
      const target=event.target;
      if(!(target instanceof Element)) return;
      const link=target.closest<HTMLAnchorElement>('a[href]');
      if(link && !link.hasAttribute('target')) link.setAttribute('target','_top');
    };
    const handleSubmit=(event:SubmitEvent)=>{
      const form=event.target;
      if(form instanceof HTMLFormElement && !form.hasAttribute('target')) form.setAttribute('target','_top');
    };
    document.addEventListener('click',handleClick,true);
    document.addEventListener('submit',handleSubmit,true);
    return ()=>{
      observer.disconnect();
      document.removeEventListener('click',handleClick,true);
      document.removeEventListener('submit',handleSubmit,true);
    };
  },[]);
  return null;
}
