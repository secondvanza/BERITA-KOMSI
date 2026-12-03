'use client';
import {useEffect,useRef} from 'react';
import {supabase} from '@/lib/supabase';

export default function ArticleViewTracker({articleId}:{articleId:string}){
 const sent=useRef(false);
 useEffect(()=>{
  if(!supabase||!articleId||sent.current)return;
  sent.current=true;
  const key='komsi:article-view:'+articleId;
  try{
   if(window.sessionStorage.getItem(key))return;
   window.sessionStorage.setItem(key,'pending');
  }catch{}
  void supabase.from('article_views').insert({article_id:articleId}).then(({error})=>{
   if(error){
    try{window.sessionStorage.removeItem(key)}catch{}
   }else{
    try{window.sessionStorage.setItem(key,'recorded')}catch{}
   }
  });
 },[articleId]);
 return null;
}
