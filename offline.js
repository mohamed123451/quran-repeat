'use strict';
// Saved recitations are kept separately from the app shell so updates do not erase them.
window.OfflineQuran = (() => {
  const AUDIO = 'quran-repeat-audio-v1', TEXT = 'quran-repeat-text-v1';
  const available = typeof caches !== 'undefined' && 'serviceWorker' in navigator;
  const key = url => new URL('./__audio/' + url.split('/').pop(), location.href).href;
  let ready = false, downloading = false, cancel = false;
  const getCache = name => caches.open(name);
  async function init(){
    if(!available) return false;
    try{
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      ready = true;
      return true;
    }catch{return false;}
  }
  async function text(url,signal){
    let cache;
    if(available) try{cache=await getCache(TEXT);}catch{}
    try{
      const response=await fetch(url,{signal});
      if(!response.ok)throw Error('Network');
      if(cache)try{await cache.put(url,response.clone());}catch{}
      return response;
    }catch(e){
      if(e.name==='AbortError')throw e;
      const saved=cache&&await cache.match(url);
      if(saved)return saved;
      throw e;
    }
  }
  async function entries(urls){
    if(!available)return [];
    try{const cache=await getCache(AUDIO);const found=await Promise.all(urls.map(async url=>({url,local:!!(await cache.match(key(url))),opaque:!!(await cache.match(url))})));return found;}catch{return [];}
  }
  async function download(urls,onProgress){
    if(!available||!ready)throw Error('Storage unavailable');
    if(downloading)return;
    downloading=true;cancel=false;
    const cache=await getCache(AUDIO);
    let saved=0;
    try{
      for(const url of urls){
        if(cancel)break;
        if(!await cache.match(key(url))&&!await cache.match(url)){
          let response;
          try{response=await fetch(url,{mode:'cors',credentials:'omit'});}catch{}
          if(response&&response.ok){
            // Cache a normal same-origin MP3 response, allowing the worker to supply ranges on iOS.
            const blob=await response.blob();
            if(!blob.size)throw Error('Empty audio');
            await cache.put(key(url),new Response(blob,{headers:{'Content-Type':'audio/mpeg','Content-Length':String(blob.size),'Accept-Ranges':'bytes'}}));
          }else{
            // Some audio hosts do not expose CORS headers. Keep their full opaque media response.
            response=await fetch(url,{mode:'no-cors',credentials:'omit'});
            if(response.type!=='opaque'&&!response.ok)throw Error('Audio download failed');
            await cache.put(url,response);
          }
        }
        saved++;onProgress(saved,urls.length);
      }
      return {saved,cancelled:cancel};
    }finally{downloading=false;}
  }
  async function remove(){if(!available)return;await caches.delete(AUDIO);}
  async function count(){if(!available)return 0;try{return (await (await getCache(AUDIO)).keys()).length;}catch{return 0;}}
  async function saveText(url,ayahs){const cache=await getCache(TEXT);await cache.put(url,new Response(JSON.stringify({data:{ayahs}}),{headers:{'Content-Type':'application/json'}}));}
  async function readAudio(url,signal){
    if(available){try{const saved=await (await getCache(AUDIO)).match(key(url));if(saved&&saved.ok&&saved.type!=='opaque')return await saved.arrayBuffer();}catch{}}
    const response=await fetch(url,{mode:'cors',credentials:'omit',signal});
    if(!response.ok||response.type==='opaque')throw Error('Audio unavailable');return response.arrayBuffer();
  }
  return {available,init,text,entries,download,cancel:()=>{cancel=true;},remove,count,key,saveText,readAudio,get ready(){return ready;},get downloading(){return downloading;}};
})();

