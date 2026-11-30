/* Installation status; never blocks solver controls or reloads a puzzle. */
(()=>{
 if(!('serviceWorker' in navigator))return;
 const bar=document.createElement('div');bar.setAttribute('role','status');
 bar.style.cssText='position:fixed;z-index:30;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);max-width:90vw;background:#162337;color:white;border-radius:8px;padding:9px 13px;font:14px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;pointer-events:none;box-shadow:0 2px 8px #0004;display:none';
 document.body.appendChild(bar);
 let reg,checking=false,timer;
 function show(message,ms=0){clearTimeout(timer);bar.textContent=message;bar.style.display='block';if(ms)timer=setTimeout(()=>bar.style.display='none',ms);}
 function verify(worker){
  return new Promise((resolve,reject)=>{
   const ch=new MessageChannel();const timeout=setTimeout(()=>{ch.port1.close();reject(Error('Offline setup timed out'));},180000);
   ch.port1.onmessage=e=>{const result=e.data;if(result.pending){show('Downloading offline word dictionary…');return;}clearTimeout(timeout);ch.port1.close();resolve(result);};
   worker.postMessage({type:'CROSSPLAY_OFFLINE_STATUS'},[ch.port2]);
  });
 }
 async function check(){
  if(checking||!reg?.active||!navigator.serviceWorker.controller)return;
  checking=true;
  try{
   const result=await verify(navigator.serviceWorker.controller);
   if(result.appReady&&result.dictReady){
    let prior=null;try{prior=localStorage.getItem('crossplay.offlineReady');localStorage.setItem('crossplay.offlineReady',result.version);}catch{}
    if(reg.waiting)show('Update ready. Close and reopen after your puzzle.',7000);
    else if(prior!==result.version||bar.style.display!=='none')show('Ready for offline play — including dictionary',6500);
    if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
   }else if(result.appReady)show('Board recognition ready offline. Reconnect to finish dictionary setup.',10000);
   else show('Offline setup incomplete. Reconnect and reopen.');
  }catch{show('Offline setup incomplete. Reconnect and reopen.',10000);}
  finally{checking=false;}
 }
 function watch(worker){if(!worker)return;const state=()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)show('Update ready. Close and reopen after your puzzle.',7000);if(worker.state==='activated')check();if(worker.state==='redundant'&&!reg?.active)show('Offline setup failed. Reconnect and reopen.');};worker.addEventListener('statechange',state);state();}
 navigator.serviceWorker.addEventListener('controllerchange',check);
 if(!navigator.serviceWorker.controller)show('Preparing offline play…');
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{
  reg=r;watch(reg.installing);watch(reg.waiting);reg.addEventListener('updatefound',()=>watch(reg.installing));
  navigator.serviceWorker.ready.then(check);check();
  if(navigator.onLine)reg.update().catch(()=>{});
  window.addEventListener('online',()=>{reg.update().catch(()=>{});check();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine){reg.update().catch(()=>{});check();}});
 }).catch(()=>show('Offline setup unavailable. Reconnect and reopen.'));
})();
