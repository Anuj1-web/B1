/* Full-screen PDF / revision-sheet reader inside the site (lazy; pdf.js is self-hosted and only downloaded when a PDF is opened).
   Same on phone and PC: pages are drawn on demand (only the ones near the screen); zoom with pinch (phone), touchpad pinch / Ctrl+wheel (laptop),
   + / − / Fit buttons or keys; page box; ⛶ full screen; ⬇ download.  Only the needed parts of the file are downloaded (HTTP range requests). */
const IC={
  back:'<path d="M15 5l-7 7 7 7"/><path d="M8 12h12" opacity="0"/>',prev:'<path d="M15 6l-6 6 6 6"/>',next:'<path d="M9 6l6 6-6 6"/>',
  minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  dl:'<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',fs:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',fsx:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'};
const ico=n=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
async function pdfView(i,trail,c){
  document.body.classList.add('pv-mode');
  const back=trail?'#/f/'+i.folder_id:c?'#/c/'+c.slug:'#/',key='li_pdfp_'+i.id;
  /* a Supabase storage link downloads (instead of opening) when ?download= is added */
  const dlUrl=/\/storage\/v1\/object\/public\//.test(i.url)?i.url+(i.url.includes('?')?'&':'?')+'download='+encodeURIComponent((i.title||'notes').replace(/[\\/:*?"<>|]+/g,'-')+'.pdf'):i.url;
  app.innerHTML=`<div class="pv" id="pv"><div class="pv-bar"><button class="pv-b" type="button" id="pvBack" aria-label="Back">${ico('back')}</button><div class="pv-title" title="${e(i.title)}">${e(i.title)}</div>
    <div class="pv-ctl"><button class="pv-b pv-pn" type="button" id="pvPrev" aria-label="Previous page">${ico('prev')}</button><span class="pv-pg"><input id="pvPg" type="number" min="1" inputmode="numeric" aria-label="Page number" value="1"><i>/</i><b id="pvN">–</b></span><button class="pv-b pv-pn" type="button" id="pvNext" aria-label="Next page">${ico('next')}</button>
    <span class="pv-sep"></span><button class="pv-b" type="button" id="pvZo" aria-label="Zoom out">${ico('minus')}</button><button class="pv-b pv-fit" type="button" id="pvFit" aria-label="Fit to width">Fit</button><button class="pv-b" type="button" id="pvZi" aria-label="Zoom in">${ico('plus')}</button>
    <a class="pv-b pv-dl" id="pvDl" href="${e(dlUrl)}" target="_blank" rel="noopener" download aria-label="Download PDF">${ico('dl')}</a><button class="pv-b" type="button" id="pvFs" aria-label="Full screen">${ico('fs')}</button></div></div>
    <div class="pv-prog"><i id="pvProg"></i></div><div class="pv-scroll" id="pvScroll" tabindex="0"><div class="pv-pages" id="pvPages"><div class="pv-load" id="pvLoad">Opening “${e(i.title)}”…</div></div></div></div>`;
  const $$=s=>document.querySelector(s),box=$$('#pv'),sc=$$('#pvScroll'),pages=$$('#pvPages');
  const FS=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const toggleFs=()=>{try{FS()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):(box.requestFullscreen||box.webkitRequestFullscreen).call(box)}catch{}};
  const fsIcon=()=>{const b=$$('#pvFs');if(b)b.innerHTML=ico(FS()?'fsx':'fs')};document.addEventListener('fullscreenchange',fsIcon);
  $$('#pvFs').onclick=toggleFs;
  $$('#pvBack').onclick=()=>{if(FS())toggleFs();(window.NAVN||0)>1?history.back():location.hash=back};
  try{const f=box.requestFullscreen||box.webkitRequestFullscreen;const p=f&&f.call(box,{navigationUI:'hide'});p&&p.catch&&p.catch(()=>{})}catch{}   /* only works right after a tap; harmless otherwise */
  let pdf=null,N=0,Z=1,ver=0,dead=false,base=null;const rendered=new Map(),busy=new Set(),queue=[],pv={s:1,cx:0,cy:0,t:0};
  window.pvCleanup=()=>{dead=true;try{pdf&&pdf.destroy()}catch{}document.body.classList.remove('pv-mode');sc.removeEventListener('scroll',tick);removeEventListener('resize',onResize);document.removeEventListener('keydown',onKey);document.removeEventListener('fullscreenchange',fsIcon);
    try{FS()&&(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch{}window.pvCleanup=null};
  const fail=m=>{pages.innerHTML=`<div class="pv-load"><b>This PDF can’t be shown here</b><p>${e(m||'The file could not be loaded.')}</p><a class="btn acc" href="${e(i.url)}" target="_blank" rel="noopener">Open in a new tab</a></div>`};
  try{
    const lib=await import(new URL(ASSETS.pdfjs,location.href).href);
    lib.GlobalWorkerOptions.workerSrc=new URL(ASSETS.pdfworker,location.href).href;
    const task=lib.getDocument({url:i.url,disableAutoFetch:true,disableStream:false,rangeChunkSize:131072,isEvalSupported:false});
    task.onProgress=p=>{if(p.total)$$('#pvProg').style.width=Math.min(100,p.loaded/p.total*100)+'%'};
    pdf=await task.promise;if(dead)return;
  }catch(err){console.error(err);if(!dead)fail('It may be protected, moved, or blocked by the browser.');return}
  N=pdf.numPages;$$('#pvN').textContent=N;$$('#pvPg').max=N;$$('#pvProg').style.width='0';
  const p1=await pdf.getPage(1);base=p1.getViewport({scale:1});
  const fitW=()=>Math.max(260,Math.min(sc.clientWidth-(innerWidth<700?8:32),1000));
  const cssW=()=>Math.round(fitW()*Z),cssH=()=>Math.round(cssW()*base.height/base.width);
  pages.innerHTML='';
  for(let n=1;n<=N;n++){const d=document.createElement('div');d.className='pv-p';d.dataset.n=n;pages.appendChild(d)}
  const els=[...pages.children];
  /* sets the size of every page; pages already drawn are stretched meanwhile (no blank flash) and redrawn sharp right after */
  const size=()=>{pages.style.setProperty('--gz',Z);const w=cssW(),h=cssH();els.forEach(d=>{d.style.width=w+'px';d.style.height=h+'px';const cv=d.firstChild;if(cv&&cv.tagName==='CANVAS'){cv.style.width=w+'px';cv.style.height=h+'px'}});pages.style.width=w+'px'};
  async function draw(n){
    if(busy.has(n)||rendered.get(n)===ver)return;busy.add(n);const my=ver;
    try{const page=await pdf.getPage(n);if(dead||my!==ver)return;const v1=page.getViewport({scale:1}),w=cssW(),h=Math.round(w*v1.height/v1.width);
      let dpr=Math.min(devicePixelRatio||1,2.5);const maxPx=innerWidth<700?8e6:1.4e7;dpr=Math.max(.6,Math.min(dpr,Math.sqrt(maxPx/(w*h))));
      const vp=page.getViewport({scale:w/v1.width*dpr}),cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);cv.style.width=w+'px';cv.style.height=h+'px';
      await page.render({canvasContext:cv.getContext('2d',{alpha:false}),viewport:vp}).promise;
      if(dead||my!==ver)return;const d=els[n-1];d.style.width=w+'px';d.style.height=h+'px';d.replaceChildren(cv);rendered.set(n,my);page.cleanup()}
    catch(err){if(err?.name!=='RenderingCancelledException')console.warn('page',n,err)}finally{busy.delete(n);pump()}}
  const pump=()=>{while(busy.size<2&&queue.length){const n=queue.shift();if(rendered.get(n)!==ver)draw(n)}};
  /* draw the pages near the screen, free the ones far away (memory on phones) */
  let raf=0;function tick(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;scan()})}
  function scan(){if(dead)return;const r=sc.getBoundingClientRect(),H=r.height;let cur=1,best=1e9;queue.length=0;
    els.forEach((d,k)=>{const b=d.getBoundingClientRect(),top=b.top-r.top,bot=b.bottom-r.top,n=k+1;
      if(bot>-H*1.2&&top<H*2.2){if(rendered.get(n)!==ver&&!busy.has(n))queue.push(n)}
      else if(rendered.has(n)&&(bot<-H*4||top>H*5)){rendered.delete(n);d.replaceChildren()}
      const dist=Math.abs((top+bot)/2-H*.4);if(bot>0&&top<H&&dist<best){best=dist;cur=n}});
    queue.sort((a,b)=>Math.abs(a-cur)-Math.abs(b-cur));pump();setCur(cur)}
  let curN=1;function setCur(n){if(n!==curN){curN=n;if(document.activeElement!==$$('#pvPg'))$$('#pvPg').value=n;ls.set(key,n)}}
  const go=n=>{n=Math.min(N,Math.max(1,n|0));const d=els[n-1];if(d){sc.scrollTo({top:d.offsetTop-pages.offsetTop-4,behavior:'auto'});$$('#pvPg').value=n;tick()}};
  /* zoom around a point of the screen: the spot under the fingers (or the pointer) stays under them.  The point is remembered as a FRACTION of the pages
     (so centring / page gaps do not matter) and put back under the fingers after the new size is applied. */
  const MINZ=.5,MAXZ=3,fitLabel=()=>{$$('#pvFit').textContent=Math.abs(Z-1)<.01?'Fit':Math.round(Z*100)+'%'};
  function zoomTo(nz,rx,ry,tx,ty){nz=Math.min(MAXZ,Math.max(MINZ,nz));if(Math.abs(nz-Z)<.005)return;
    Z=nz;ver++;size();const r=pages.getBoundingClientRect();
    sc.scrollLeft+=r.left+rx*r.width-tx;sc.scrollTop+=r.top+ry*r.height-ty;fitLabel();scan()}
  const frac=(cx,cy)=>{const r=pages.getBoundingClientRect();return[(cx-r.left)/(r.width||1),(cy-r.top)/(r.height||1)]};
  const zoomAt=(nz,cx,cy)=>{if(cx==null){const r=sc.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2}const[rx,ry]=frac(cx,cy);zoomTo(nz,rx,ry,cx,cy)};
  /* live preview while pinching: the pages are only scaled / moved (smooth); the sharp redraw happens when the fingers lift */
  function gstart(cx,cy){const r=pages.getBoundingClientRect();[pv.rx,pv.ry]=frac(cx,cy);pv.ox=cx;pv.oy=cy;pv.s=1;pv.tx=cx;pv.ty=cy;pv.on=true;pages.classList.add('zm');pages.style.transformOrigin=`${cx-r.left}px ${cy-r.top}px`}
  function preview(s,cx,cy){if(!pv.on)gstart(cx,cy);pv.s=Math.min(MAXZ/Z,Math.max(MINZ/Z,s));pv.tx=cx;pv.ty=cy;pages.style.transform=`translate3d(${cx-pv.ox}px,${cy-pv.oy}px,0) scale3d(${pv.s},${pv.s},1)`}
  function commit(){if(!pv.on)return;const s=pv.s;pv.on=false;pv.s=1;pages.style.transform='';pages.style.transformOrigin='';pages.classList.remove('zm');if(Math.abs(s-1)>.015)zoomTo(Z*s,pv.rx,pv.ry,pv.tx,pv.ty)}
  const mid=(a,b)=>[(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2],dist2=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  let pinch=null;
  sc.addEventListener('touchstart',ev=>{if(ev.touches.length===2){const[x,y]=mid(ev.touches[0],ev.touches[1]);pinch={d:dist2(ev.touches[0],ev.touches[1])||1};if(pv.on)commit();gstart(x,y)}},{passive:true});
  sc.addEventListener('touchmove',ev=>{if(pinch&&ev.touches.length===2){ev.preventDefault();const[x,y]=mid(ev.touches[0],ev.touches[1]);preview(dist2(ev.touches[0],ev.touches[1])/pinch.d,x,y)}},{passive:false});
  const endPinch=ev=>{if(pinch&&ev.touches.length<2){pinch=null;commit()}};sc.addEventListener('touchend',endPinch);sc.addEventListener('touchcancel',endPinch);
  /* laptop touchpad pinch arrives as Ctrl + wheel; Safari sends gesture events */
  box.addEventListener('wheel',ev=>{if(!(ev.ctrlKey||ev.metaKey))return;ev.preventDefault();const k=ev.deltaMode===1?.06:.012;if(!pv.on)gstart(ev.clientX,ev.clientY);preview(pv.s*Math.exp(-ev.deltaY*k),pv.ox,pv.oy);clearTimeout(pv.t);pv.t=setTimeout(commit,140)},{passive:false});
  ['gesturestart','gesturechange','gestureend'].forEach(t=>box.addEventListener(t,ev=>{ev.preventDefault();if(t==='gesturestart')gstart(ev.clientX||innerWidth/2,ev.clientY||innerHeight/2);else if(t==='gesturechange')preview(ev.scale,pv.ox,pv.oy);else commit()}));
  $$('#pvZi').onclick=()=>zoomAt(Z+.25);$$('#pvZo').onclick=()=>zoomAt(Z-.25);$$('#pvFit').onclick=()=>zoomAt(1);
  $$('#pvPrev').onclick=()=>go(curN-1);$$('#pvNext').onclick=()=>go(curN+1);
  $$('#pvPg').onchange=ev=>go(+ev.target.value||1);$$('#pvPg').onkeydown=ev=>{if(ev.key==='Enter')ev.target.blur()};
  sc.addEventListener('scroll',tick,{passive:true});
  const onResize=()=>{if(dead)return;const keep=curN;ver++;size();go(keep);scan()};addEventListener('resize',onResize);
  const onKey=ev=>{if(dead||ev.target.closest?.('input'))return;const k=ev.key;
    if(k==='+'||k==='=')zoomAt(Z+.25);else if(k==='-')zoomAt(Z-.25);else if(k==='0')zoomAt(1);else if(k==='ArrowRight')go(curN+1);else if(k==='ArrowLeft')go(curN-1);else if(k==='f'||k==='F')toggleFs();else if(k==='Escape'&&!FS())$$('#pvBack').click()};
  document.addEventListener('keydown',onKey);
  const ro=window.ResizeObserver?new ResizeObserver(()=>tick()):null;ro&&ro.observe(sc);const prevClean=window.pvCleanup;window.pvCleanup=()=>{ro&&ro.disconnect();prevClean&&prevClean()};
  size();const start=Math.min(N,Math.max(1,+ls.get(key,1)||1));requestAnimationFrame(()=>{go(start);scan();sc.focus({preventScroll:true});setTimeout(tick,200);setTimeout(tick,900)});
  $$('#pvProg').style.width='100%';setTimeout(()=>{const p=$$('#pvProg');p&&(p.parentElement.style.opacity=0)},700)}
