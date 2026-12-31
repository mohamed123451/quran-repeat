'use strict';
const SHELL='quran-repeat-shell-v3',AUDIO='quran-repeat-audio-v1',TEXT='quran-repeat-text-v1';
const root=new URL('./',self.registration.scope), shell=['./','./index.html','./app.js','./continuous.js','./offline.js','./manifest.json','./icon.svg'].map(p=>new URL(p,root).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(SHELL);await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('quran-repeat-shell-')&&name!==SHELL)await caches.delete(name);await self.clients.claim();})()));
// Serve byte ranges from readable complete files, including Safari's initial two-byte probe.
async function rangeResponse(request,response){
  const range=request.headers.get('Range');if(!range||response.type==='opaque')return response;
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m)return response;
  const bytes=await response.arrayBuffer(),size=bytes.byteLength;
  let start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
  let end=m[1]&&m[2]?Math.min(Number(m[2]),size-1):size-1;
  if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${size}`,'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET')return;
  if(url.origin===root.origin&&url.pathname.startsWith(root.pathname+'__audio/')){
    event.respondWith((async()=>{const cached=await (await caches.open(AUDIO)).match(url.href);if(!cached)return new Response(null,{status:404});return rangeResponse(request,cached);})());return;
  }
  if(url.origin==='https://everyayah.com'&&url.pathname.startsWith('/data/mahmoud_ali_al_banna_32kbps/')){
    event.respondWith((async()=>{const cache=await caches.open(AUDIO);const local=await cache.match(new URL('./__audio/'+url.pathname.split('/').pop(),root).href);if(local)return rangeResponse(request,local);const saved=await cache.match(url.href);if(saved&&request.mode==='no-cors'&&saved.type==='opaque')return saved;return fetch(request);})());return;
  }
  if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)){
    if(request.mode==='navigate'){
      event.respondWith((async()=>{try{const res=await fetch(request);if(res.ok){const cache=await caches.open(SHELL);await cache.put(shell[1],res.clone());return res;}throw Error('Network');}catch{return await (await caches.open(SHELL)).match(shell[1])||Response.error();}})());return;
    }
    if(shell.some(p=>new URL(p).pathname===url.pathname))event.respondWith((async()=>{const cache=await caches.open(SHELL);return await cache.match(request,{ignoreSearch:true})||fetch(request);})());
  }
});

