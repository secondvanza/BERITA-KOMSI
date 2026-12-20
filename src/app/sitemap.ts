import type {MetadataRoute} from 'next';
import {supabase} from '@/lib/supabase';

export const revalidate = 3600;
const base=process.env.NEXT_PUBLIC_SITE_URL||'https://berita-komsi.vercel.app';
const PAGE_SIZE=500;

async function fetchAll(query:any):Promise<any[]>{
 const rows:any[]=[];
 for(let from=0;from<100000;from+=PAGE_SIZE){
  const{data,error}=await query.range(from,from+PAGE_SIZE-1);
  if(error)throw new Error('Sitemap query failed: '+error.message);
  rows.push(...(data||[]));
  if(!data||data.length<PAGE_SIZE)break;
 }
 return rows;
}

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 if(!supabase)return [{url:base,lastModified:new Date()}];
 const[articles,categories,tags,events,pages]=await Promise.all([
  fetchAll(supabase.from('articles').select('slug,published_at,updated_at').eq('status','published').not('published_at','is',null).lte('published_at',new Date().toISOString()).order('published_at',{ascending:false})),
  fetchAll(supabase.from('categories').select('slug').order('slug')),
  fetchAll(supabase.from('tags').select('slug').order('slug')),
  fetchAll(supabase.from('events').select('slug,created_at').eq('status','published').order('created_at',{ascending:false})),
  fetchAll(supabase.from('pages').select('slug,updated_at').eq('is_published',true).order('updated_at',{ascending:false}))
 ]);
 return [
  {url:base,lastModified:new Date()},
  {url:base+'/berita',lastModified:new Date()},
  {url:base+'/agenda',lastModified:new Date()},
  ...articles.map(a=>({url:base+'/berita/'+a.slug,lastModified:a.updated_at?new Date(a.updated_at):a.published_at?new Date(a.published_at):new Date()})),
  ...categories.map(c=>({url:base+'/kategori/'+c.slug})),
  ...tags.map(t=>({url:base+'/tag/'+t.slug})),
  ...events.map(e=>({url:base+'/agenda/'+e.slug,lastModified:e.created_at?new Date(e.created_at):new Date()})),
  ...pages.map(p=>({url:base+'/halaman/'+p.slug,lastModified:p.updated_at?new Date(p.updated_at):new Date()}))
 ];
}
