/* Increment APP_VERSION for every published app revision; DICT_VERSION only when the word list changes. */
const APP_VERSION='v1',DICT_VERSION='enable1-v1';
const APP_PREFIX='crossplay-solver-app-',DICT_PREFIX='crossplay-solver-dict-';
const APP=APP_PREFIX+APP_VERSION,DICT=DICT_PREFIX+DICT_VERSION;
const ROOT=self.registration.scope;
const PATHS=[
  "index.html",
  "manifest.webmanifest",
  "pwa.js",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png"
];
const URLS=PATHS.map(p=>new URL(p,ROOT).href),REQUIRED=new Set(URLS);
const HOME=new URL('index.html',ROOT).href;
const DICTIONARY=new URL('offline-data/enable1.txt',ROOT).href;
const MIRRORS=[
  "https://cdn.jsdelivr.net/gh/dolph/dictionary@master/enable1.txt",
  "https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt",
  "https://norvig.com/ngrams/enable1.txt"
];
let appPending,dictPending;
async function fillApp(){
 if(appPending)return appPending;
 appPending=(async()=>{
  const cache=await caches.open(APP);
  const missing=(await Promise.all(URLS.map(async url=>await cache.match(url)?null:url))).filter(Boolean);
  if(missing.length)await cache.addAll(missing.map(url=>new Request(url,{cache:'reload'})));
 })().finally(()=>{appPending=null;});
 return appPending;
}
function valid(text){return text.trimStart().startsWith('aa\n')&&text.includes('zyzzyva')&&text.split(/\r?\n/).length>=170000;}
async function downloadDictionary(){
 const cache=await caches.open(DICT),saved=await cache.match(DICTIONARY);
 if(saved&&valid(await saved.text()))return;
 for(const url of MIRRORS){
  try{
   const response=await fetch(url,{mode:'cors',credentials:'omit',cache:'default'});
   if(!response.ok)continue;
   const text=await response.text();
   if(!valid(text))continue;
   await cache.put(DICTIONARY,new Response(text,{headers:{'Content-Type':'text/plain; charset=utf-8'}}));
   return;
  }catch(error){}
 }
 throw Error('Could not download the complete ENABLE dictionary');
}
async function fillDictionary(){
 if(dictPending)return dictPending;
 dictPending=downloadDictionary().finally(()=>{dictPending=null;});
 return dictPending;
}
self.addEventListener('install',event=>event.waitUntil(fillApp()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>(k.startsWith(APP_PREFIX)&&k!==APP)||(k.startsWith(DICT_PREFIX)&&k!==DICT)).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==new URL(ROOT).origin||!url.href.startsWith(ROOT))return;
 if(url.href===DICTIONARY){
  event.respondWith((async()=>{try{await fillDictionary();const cache=await caches.open(DICT);return await cache.match(DICTIONARY)||new Response('Dictionary unavailable',{status:503});}catch{return new Response('Dictionary unavailable',{status:503});}})());return;
 }
 const isHome=request.mode==='navigate'&&(url.pathname===new URL(ROOT).pathname||url.pathname===new URL(HOME).pathname);
 const key=isHome?HOME:url.href;if(!REQUIRED.has(key))return;
 event.respondWith((async()=>{const cache=await caches.open(APP),saved=await cache.match(key);if(saved)return saved;const response=await fetch(new Request(key,{cache:'reload'}));if(response.ok)await cache.put(key,response.clone());return response;})());
});
self.addEventListener('message',event=>{
 if(event.data?.type!=='CROSSPLAY_OFFLINE_STATUS'||!event.ports[0])return;
 const port=event.ports[0];
 event.waitUntil((async()=>{
  try{
   await fillApp();port.postMessage({appReady:true,dictReady:false,pending:true});
   try{await fillDictionary();port.postMessage({appReady:true,dictReady:true,pending:false,version:APP+'-'+DICT,count:URLS.length+1});}
   catch(error){port.postMessage({appReady:true,dictReady:false,pending:false,reason:String(error)});}
  }catch(error){port.postMessage({appReady:false,dictReady:false,pending:false,reason:String(error)});}
 })());
});
