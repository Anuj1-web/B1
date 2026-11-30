const menu=o=>{document.body.classList.toggle('menu-open',o);$('#menuBtn').setAttribute('aria-expanded',o)};
$('#menuBtn').onclick=()=>menu(true);$('#menuX').onclick=$('#scrim').onclick=()=>menu(false);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')menu(false)});
async function route(){
  const p=location.hash.replace(/^#\//,'').split('/');document.body.classList.toggle('is-home',!p[0]);menu(false);scrollTo(0,0);window.NAVN=(window.NAVN||0)+1;window.exCleanup&&exCleanup();window.pvCleanup&&pvCleanup();window.__gated=false;document.body.classList.remove('pv-mode');if(typeof settle==='function')settle();
  document.querySelectorAll('nav a').forEach(a=>a.classList.remove('on'));
  app.innerHTML=SK;app.classList.remove('pin');void app.offsetWidth;app.classList.add('pin');
  try{await AUTH_READY;const pubMode=p[0]!=='admin';if(pubMode!==PUBLIC_ONLY){PUBLIC_ONLY=pubMode;await loadCats()}if(!cats.length)await loadCats();
    if(p[0]==='c')await catPage(p[1]);else if(p[0]==='i')await viewer(p[1]);else if(p[0]==='x')await examPage(p[1]);else if(p[0]==='f')await folderPage(p[1]);else if(p[0]==='admin'){await need('admin');await need('admin-exams');await need('admin-tests');await need('admin-hub');await need('admin-library');await admin()}else if(p[0]==='exam'){await need('engine');await exam(p[1])}else if(p[0]==='saved')await saved();else if(p[0]==='me'){await need('profile');await mePage(p[1])}else if(p[0]==='attempt'){await need('engine');await attemptReview(p[1])}else await home()}
  catch(err){console.error(err);
    const why=[err?.message||String(err),err?.code,err?.hint].filter(Boolean).join(' · ').slice(0,220);
    app.innerHTML=`<div class="empty"><p>Something went wrong loading this page.</p><p class="sum">Check your connection and try again. If it keeps happening, tap “Reset app data”.</p><div class="acts" style="justify-content:center"><button class="btn acc" type="button" id="rtry">Try again</button><button class="btn ghost" type="button" id="rrst">Reset app data</button></div><p class="sum" style="font-size:.78rem;opacity:.7">Details: ${e(why)}</p></div>`;
    $('#rtry').onclick=()=>route();
    $('#rrst').onclick=async()=>{try{NC.clear()}catch{}try{(await caches.keys()).forEach(k=>caches.delete(k));(await navigator.serviceWorker.getRegistrations()).forEach(r=>r.unregister())}catch{}
      try{Object.keys(localStorage).filter(k=>/^li_(tab|stab|nc)/.test(k)).forEach(k=>localStorage.removeItem(k))}catch{}location.reload()}}}
window.addEventListener('hashchange',route);route();
/* the app files are kept on the device by a service worker: repeat visits start at once and use almost no data */
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{}));
