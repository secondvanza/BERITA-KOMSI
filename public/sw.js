self.addEventListener('push',event=>{
 let data={title:'Berita KOMSI',body:'Ada informasi terbaru dari KOMSI.',url:'/'};
 try{if(event.data)data={...data,...event.data.json()};}catch{}
 event.waitUntil(self.registration.showNotification(data.title||'Berita KOMSI',{
  body:data.body||'Ada informasi terbaru dari KOMSI.',
  icon:'/icon-192.png',
  badge:'/icon-192.png',
  data:{url:data.url||'/'},
  tag:data.tag||'komsi-update',
  renotify:false
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||'/',self.location.origin).href;
 event.waitUntil((async()=>{
  const clientsList=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of clientsList){if('focus' in client){await client.focus();if('navigate' in client)await client.navigate(target);return;}}
  if(self.clients.openWindow)await self.clients.openWindow(target);
 })());
});
