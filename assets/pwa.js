/* “Install the app” popup + menu link, and the colour of the installed app's title bar / phone status bar (light, follows light / dark mode). */
let DIP=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: window-controls-overlay)').matches||navigator.standalone===true;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();DIP=ev;paintInstall();showPwa()});
addEventListener('appinstalled',()=>{DIP=null;hidePwa();paintInstall();toast('✅ App installed')});
async function installApp(){
  if(DIP){DIP.prompt();try{await DIP.userChoice}catch{}DIP=null;hidePwa();paintInstall();return}
  if(isIOS)return iosHelp();
  toast('Use your browser menu (⋮) → “Install The Little Info” / “Add to Home screen”.')}
function iosHelp(){const d=document.createElement('div');d.className='dlg';d.innerHTML='<div class="dbox"><h3>Install on iPhone / iPad</h3><p>1. Open this site in <b>Safari</b>.<br>2. Tap the <b>Share</b> button (square with an arrow).<br>3. Choose <b>Add to Home Screen</b>, then <b>Add</b>.</p><div class="acts"><button class="btn acc" type="button">Got it</button></div></div>';d.onclick=ev=>{if(ev.target===d||ev.target.closest('button'))d.remove()};document.body.appendChild(d)}
const canShowInstall=()=>!standalone()&&(DIP||isIOS);
function paintInstall(){const m=$('#mnav');if(!m)return;m.querySelector('.minst')?.remove();
  if(canShowInstall())m.insertAdjacentHTML('beforeend','<a href="#" class="minst" data-install="1">📲 Install app</a>')}
function showPwa(){const b=$('#pwa');if(!b||standalone()||sessionStorage.getItem('li_pwa_x')||!canShowInstall())return;
  b.querySelector('.pwa-t small').textContent=DIP?'Opens like an app, loads faster, works with weak internet.':'Tap Share, then “Add to Home Screen”.';
  b.hidden=false;requestAnimationFrame(()=>b.classList.add('on'));document.body.classList.add('has-pwa')}
function hidePwa(){const b=$('#pwa');if(!b)return;b.classList.remove('on');document.body.classList.remove('has-pwa');setTimeout(()=>b.hidden=true,300)}
document.addEventListener('click',ev=>{if(ev.target.closest('[data-install]')){ev.preventDefault();document.body.classList.remove('menu-open');installApp()}});
$('#pwaGo')?.addEventListener('click',installApp);
$('#pwaX')?.addEventListener('click',()=>{try{sessionStorage.setItem('li_pwa_x','1')}catch{}hidePwa()});
if(isIOS)setTimeout(showPwa,1500);
/* title-bar / status-bar colour: soft lavender (light) / deep navy (dark) instead of strong blue */
const TC={light:'#f3f0ff',dark:'#0b1020'};
function paintTheme(){const d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
  document.querySelectorAll('meta[name=theme-color]').forEach(m=>m.remove());const m=document.createElement('meta');m.name='theme-color';m.content=dark?TC.dark:TC.light;document.head.appendChild(m)}
new MutationObserver(paintTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',paintTheme);paintTheme();
