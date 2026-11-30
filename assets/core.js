/* this page is shown only on its own address (not inside another website's frame) */
if(top!==self){try{top.location=self.location}catch{document.documentElement.style.display='none'}}
const CFG={url:'https://qhqukohdvafmfavukknu.supabase.co',key:'sb_publishable_gMyJ6TfiY2d-Jh0Qk0btWA_vxlowVN0',
  /* Cloudflare Turnstile SITE key (public). Leave '' until the key is created; then also switch on Authentication → Attack Protection → Captcha in Supabase (see notes/ACCOUNTS-SETUP.md) */
  captcha:''};
let PUBLIC_ONLY=true;
/* ---------- data cache: a page opened before opens instantly, fewer bytes are downloaded, short network drops do not break pages ----------
   Only student-page reads are cached (GET /rest/v1/…, never attempts / admins / answer keys).  Fresh for 20 s, then shown at once while it
   is refreshed in the background (up to 10 min), after that fetched first; if the network fails an older copy (up to 7 days) is used.
   Any write (admin) wipes it.  Inside #/admin nothing is cached. */
const NC=(()=>{
  const TTL=20e3,SWR=10*60e3,OFF=7*864e5,KEY='li_nc1',MAXC=1.1e6,mem=new Map(),fly=new Map();let disk=null,dt=0;
  const dget=()=>{if(disk)return disk;try{disk=JSON.parse(localStorage.getItem(KEY)||'{}')}catch{disk={}}return disk};
  const dsave=()=>{clearTimeout(dt);dt=setTimeout(()=>{try{const out={};let n=0;for(const[k,v]of Object.entries(dget()).sort((a,b)=>b[1].t-a[1].t)){n+=v.b.length+k.length;if(n>MAXC)break;out[k]=v}disk=out;localStorage.setItem(KEY,JSON.stringify(out))}catch{disk={};try{localStorage.removeItem(KEY)}catch{}}},600)};
  const hv=(h,n)=>h?(h.get?h.get(n):(h[n]||h[n.toLowerCase()])):'';
  const respond=h=>{const hd={'content-type':h.ct||'application/json'};if(h.cr)hd['content-range']=h.cr;return new Response(h.b,{status:h.s,headers:hd})};
  const put=(k,url,r,b)=>{const h={t:Date.now(),s:r.status,ct:r.headers.get('content-type'),cr:r.headers.get('content-range'),b};mem.set(k,h);
    if(!/\/rest\/v1\/(questions|sections)/.test(url)&&b.length<2e5){dget()[k]=h;dsave()}};
  async function get(url,init,real){
    const k=url+'|'+(hv(init?.headers,'range')||'')+(hv(init?.headers,'prefer')||''),now=Date.now();
    let h=mem.get(k);if(!h){const d=dget()[k];if(d){h=d;mem.set(k,d)}}
    const age=h?now-h.t:Infinity;
    const net=()=>{if(fly.has(k))return fly.get(k).then(r=>r.clone());
      const p=real(url,init).then(async r=>{if(r.ok)put(k,url,r,await r.clone().text());return r});fly.set(k,p);const done=()=>fly.delete(k);p.then(done,done);return p.then(r=>r.clone())};
    if(h&&age<TTL)return respond(h);
    if(h&&age<SWR){net().catch(()=>{});return respond(h)}
    try{return await net()}catch(err){if(h&&age<OFF)return respond(h);throw err}}
  const clear=()=>{mem.clear();fly.clear();disk={};try{localStorage.removeItem(KEY)}catch{}};
  return{get,clear}})();
const NC_SKIP=/\/rest\/v1\/(attempts|admins|question_keys|profiles|entitlements)|\/rpc\/(my_|attempt_review)/,NC_WRITEFREE=/\/rest\/v1\/rpc\/(submit_attempt|check_answer|set_like|my_state|my_attempts|my_stats|attempt_review)/;
const cachedFetch=(input,init)=>{
  const url=typeof input==='string'?input:input.url,m=String(init?.method||input?.method||'GET').toUpperCase(),real=(a,b)=>fetch(a,b);
  if(url.includes('/rest/v1/')){
    if(m==='GET')return PUBLIC_ONLY&&!NC_SKIP.test(url)?NC.get(url,init,real):real(input,init);
    if(m!=='HEAD'&&!NC_WRITEFREE.test(url)){NC.clear();return real(input,init).finally(()=>NC.clear())}
  }else if(url.includes('/storage/v1/')&&m!=='GET'&&m!=='HEAD')NC.clear();
  return real(input,init)};
/* PKCE for Google sign-in (the answer comes back as ?code=… so it never clashes with the #/ routes); e-mail links use token_hash (see acct.js) */
const sb=supabase.createClient(CFG.url,CFG.key,{global:{fetch:cachedFetch},auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
/* Public pages show only what is LIVE: categories, exams, folders, items, tests with Live ticked, and tabs marked live.
   (An admin who is signed in sees everything inside #/admin; there PUBLIC_ONLY is off. Direct links used for preview use rawFrom.) */
const rawFrom=sb.from.bind(sb);
const LIVE_COL={categories:'is_published',exams:'is_published',folders:'is_published',items:'is_published',assessments:'is_published',exam_tabs:'is_visible'};
sb.from=t=>{const b=rawFrom(t),c=LIVE_COL[t];if(!PUBLIC_ONLY||!c)return b;
  return new Proxy(b,{get(o,k){if(k==='select')return(...a)=>o.select(...a).eq(c,true);const v=o[k];return typeof v==='function'?v.bind(o):v}})};
const $=s=>document.querySelector(s),app=$('#app');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KC={videos:'#ef5b5b',notes:'#0e8f7e',revision:'#e8b100',articles:'#3b6fd4',links:'#7a5af8',quizzes:'#d9468f',tests:'#10243a'};
const TI={video:'🎬',youtube:'▶️',pdf:'📄',article:'📰',link:'🔗'};
const ls={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const cid=(()=>{let c=ls.get('li_cid');if(!c){c=crypto.randomUUID();ls.set('li_cid',c)}return c})();
let cats=[],sess=null,adminOK=false,tab='cats',openQ=null;
function toast(m,err){const t=$('#toast');t.textContent=m;t.className=err?'err':'';t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',3200)}
async function q(p){const{data,error}=await p;if(error){toast(error.message,1);throw error}return data}
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const yt=u=>(u||'').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/)?.[1];
/* what kind of player a link needs: YouTube / Vimeo / Google Drive are embedded, everything else is a plain file */
const ytStart=u=>{const m=String(u||'').match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?(?:&|#|$)/);return m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0};
function embedOf(u){u=String(u||'').trim();if(!u)return null;
  const y=yt(u);if(y)return{kind:'youtube',id:y,start:ytStart(u),src:`https://www.youtube-nocookie.com/embed/${y}?rel=0&playsinline=1${ytStart(u)?'&start='+ytStart(u):''}`,watch:`https://www.youtube.com/watch?v=${y}`};
  let m=u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d{6,})/);if(m)return{kind:'embed',src:`https://player.vimeo.com/video/${m[1]}`,watch:u};
  m=u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);if(m)return{kind:'embed',src:`https://drive.google.com/file/d/${m[1]}/preview`,watch:u};
  return null}
/* the player to use for an item: the LINK decides (so a YouTube link saved under "Video file" still works) */
function mediaOf(i){const em=['video','youtube'].includes(i.type)?embedOf(i.url):null;if(em)return em;return{kind:i.type==='youtube'?'badlink':i.type}}
const thumbOf=i=>i.thumbnail_url||(['video','youtube'].includes(i.type)&&yt(i.url)?`https://i.ytimg.com/vi/${yt(i.url)}/hqdefault.jpg`:'');
const fd=f=>Object.fromEntries(new FormData(f));
$('#theme').onclick=()=>{const d=document.documentElement,dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;d.dataset.theme=dark?'light':'dark';ls.set('li_theme',d.dataset.theme)};
if(ls.get('li_theme'))document.documentElement.dataset.theme=ls.get('li_theme');


const need=n=>need.c[n]||(need.c[n]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=(window.ASSETS&&ASSETS[n])||('js/'+n+'.js');s.onload=ok;s.onerror=()=>{delete need.c[n];no(new Error('Could not load '+n))};document.head.appendChild(s)}));need.c={};
/* idle time (for warming the cache without slowing the page down) and a check for slow / data-saving connections */
const idle=f=>('requestIdleCallback' in window)?requestIdleCallback(f,{timeout:4000}):setTimeout(f,1200);
const slowNet=()=>{const c=navigator.connection;return !!(c&&(c.saveData||/^(slow-2g|2g|3g)$/.test(c.effectiveType||'')))};   /* no background warming on slow or data-saving connections */

const ICOLS='id,category_id,folder_id,title,description,type,url,body,thumbnail_url,tags,is_published,created_at,duration,sort_order';
/* who may open a test / lesson: open = everyone, login = signed-in students, paid = students with a pass.  Both free levels show the “Free” tag. */
const ACCESS=[['open','Free — open to everyone'],['login','Free — login required'],['paid','Paid — pass / subscription needed']];
const PAGE=10;   /* every list shows this many at a time, then “See more” */
const SK='<div class="sk-wrap"><div class="sk h"></div><div class="sk r"></div><div class="sk r"></div></div>';

/* ---------- question text: bold / italic / underline and the question library's maths markup ----------
   Understands  [b] [i] [u]  tags, plain <b> <i> <u> <sub> <sup> <br> tags, the library's invisible style marks, and the maths markup
   \frac{a}{b}  \sqrt{x}  \sqrt[n]{x}  \overline{x}  x^{2}  x_{1}  (drawn as real fractions / roots).  Everything else is escaped. */
const _MS={'\\times':'×','\\div':'÷','\\pm':'±','\\circ':'°','\\degree':'°','\\leq':'≤','\\le':'≤','\\geq':'≥','\\ge':'≥','\\neq':'≠','\\ne':'≠','\\pi':'π','\\theta':'θ','\\infty':'∞','\\cdot':'·','\\angle':'∠','\\triangle':'△','\\therefore':'∴','\\approx':'≈','\\alpha':'α','\\beta':'β','\\gamma':'γ','\\Delta':'Δ','\\rightarrow':'→','\\Rightarrow':'⇒'};
function parseMath(s){const n=s.length;
  const grp=i=>parse(i+1,true);
  function parse(i,stop){const nodes=[];let buf='';const flush=()=>{if(buf){nodes.push(['t',buf]);buf=''}};
    while(i<n){const ch=s[i];
      if(ch==='}'&&stop){flush();return[nodes,i+1]}
      if(ch==='\\'){
        if(s.startsWith('\\frac{',i)){flush();let a,b=[];[a,i]=grp(i+5);if(i<n&&s[i]==='{')[b,i]=grp(i);nodes.push(['frac',a,b]);continue}
        if(s.startsWith('\\overline{',i)){flush();let a;[a,i]=grp(i+9);nodes.push(['over',a]);continue}
        if(s.startsWith('\\sqrt',i)){flush();i+=5;let idx=null,a=[];if(i<n&&s[i]==='['){let j=s.indexOf(']',i);if(j<0)j=n;idx=parseMath(s.slice(i+1,j));i=j+1}if(i<n&&s[i]==='{')[a,i]=grp(i);nodes.push(['sqrt',a,idx]);continue}
        const m=/^\\[A-Za-z]+/.exec(s.slice(i,i+12));if(m&&_MS[m[0]]!==undefined){buf+=_MS[m[0]];i+=m[0].length;continue}
        if(i+1<n&&'\\{}%$'.includes(s[i+1])){buf+=s[i+1];i+=2;continue}
        buf+='\\';i++;continue}
      if((ch==='^'||ch==='_')&&s[i+1]==='{'){flush();let a;[a,i]=grp(i+1);nodes.push([ch==='^'?'sup':'sub',a]);continue}
      buf+=ch;i++}
    flush();return[nodes,i]}
  return parse(0,false)[0]}
const SQRT_SVG='<svg class="mr" viewBox="0 0 12 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0.6 11.5 L3 10 L6 18.6 L11.4 0.8" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const mathHTML=nodes=>nodes.map(nd=>nd[0]==='t'?e(nd[1]):nd[0]==='sup'?`<sup>${mathHTML(nd[1])}</sup>`:nd[0]==='sub'?`<sub>${mathHTML(nd[1])}</sub>`
  :nd[0]==='frac'?`<span class="mf"><span class="mn">${mathHTML(nd[1])}</span><span class="md">${mathHTML(nd[2])}</span></span>`
  :nd[0]==='over'?`<span class="mo">${mathHTML(nd[1])}</span>`
  :`<span class="ms">${nd[2]?`<sup class="mi">${mathHTML(nd[2])}</sup>`:''}${SQRT_SVG}<span class="mb">${mathHTML(nd[1])}</span></span>`).join('');
const _STY={};['[b]','[/b]','[i]','[/i]','[u]','[/u]'].forEach((v,i)=>{_STY[String.fromCharCode(i+1)]=v});   /* keys are control characters; built at run time so the file stays plain text */
const rich=s=>{s=String(s??'').replace(/[\x01-\x06]/g,m=>_STY[m]);
  let h=/\\[A-Za-z{}%$\\]|[\^_]\{/.test(s)?mathHTML(parseMath(s)):e(s);
  const o={};
  h=h.replace(/\[(\/?)([biu])\]|&lt;(\/?)(b|i|u|sub|sup|strong|em|br)\s*\/?&gt;/gi,(m,c1,t1,c2,t2)=>{
    const t=(t1||t2).toLowerCase(),c=c1||c2;if(t==='br')return c?'':'<br>';
    if(c){if(!o[t])return'';o[t]--;return`</${t}>`}o[t]=(o[t]||0)+1;return`<${t}>`});
  for(const t in o)while(o[t]>0){h+=`</${t}>`;o[t]--}
  return h};
/* A written solution (Markdown-style: "- " bullets, indented sub-points, **bold**, # headings, 1. steps, emoji notes) shown step by step:
   every point on its own line, sub-points indented, headings bold, 💡 / ⚠️ / ✅ lines highlighted.  Works for English and Hindi text and keeps the maths formatting of rich(). */
const _EMO=/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F]/u;
function sol(src){
  let t=String(src??'').replace(/\r\n?/g,'\n').replace(/\t/g,'    ').trim();if(!t)return'';
  if(!t.includes('\n')&&/\s[•●▪■◆▶➤]\s/.test(t))t=t.replace(/\s*[•●▪■◆▶➤]\s*/g,'\n- ').trim();   /* one long line with inline bullets */
  const inl=x=>rich(x.replace(/\*\*(.+?)\*\*/g,'[b]$1[/b]').replace(/__(.+?)__/g,'[b]$1[/b]').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g,'$1[i]$2[/i]').replace(/`([^`]+)`/g,'$1'));
  const BUL=/^(\s*)([-*•●▪◦‣–]|\d{1,2}[.)]|\([a-zA-Z0-9]{1,4}\)|[a-zA-Z][.)])\s+(.*)$/;
  const out=[],st=[];let open=false;
  const closeTo=ind=>{while(st.length&&(ind==null||ind<st[st.length-1].ind)){const l=st.pop();out.push((l.open?'</li>':'')+`</${l.tag}>`)}};
  for(const raw of t.split('\n')){
    if(!raw.trim()){closeTo(null);out.push('<div class="sgap"></div>');continue}
    const m=raw.match(BUL);
    if(m){const ind=m[1].length,tag=/^\d|^\(|^[a-zA-Z][.)]$/.test(m[2])?'ol':'ul';
      closeTo(ind+1);                                   /* leave deeper levels */
      const top=st[st.length-1];
      if(!top||ind>top.ind){out.push(`<${tag} class="sl">`);st.push({ind,tag,open:false})}
      const L=st[st.length-1];if(L.open)out.push('</li>');out.push('<li>'+(tag==='ol'&&!/^\d/.test(m[2])?`<b class="sn0">${e(m[2])}</b> `:'')+inl(m[3]));L.open=true;continue}
    const ind=raw.match(/^\s*/)[0].length,body=raw.trim();
    const top=st[st.length-1];
    if(top&&ind>top.ind){out.push('<br>'+inl(body));continue}   /* continuation line of the point above */
    closeTo(null);
    let h;
    if(/^#{1,4}\s+/.test(body))h=`<div class="sh">${inl(body.replace(/^#{1,4}\s+/,''))}</div>`;
    else if(/^\*\*[^*]+\*\*:?$/.test(body)||(/[:：]$/.test(body)&&body.length<70))h=`<div class="sh2">${inl(body.replace(/^\*\*([^*]+)\*\*(:?)$/,'$1$2'))}</div>`;
    else if(_EMO.test(body))h=`<div class="snote">${inl(body)}</div>`;
    else if(/^[=≈→⇒]/.test(body))h=`<div class="seq">${inl(body)}</div>`;
    else h=`<div class="sln">${inl(body)}</div>`;
    out.push(h)}
  closeTo(null);
  return `<div class="sol">${out.join('').replace(/(<div class="sgap"><\/div>)+/g,'<div class="sgap"></div>').replace(/^<div class="sgap"><\/div>|<div class="sgap"><\/div>$/g,'')}</div>`}
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmtDate=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${+m[3]} ${MON[+m[2]-1]} ${m[1]}`:''};
/* where "back" goes from a test: its exam hub, else its folder, else home */
const backOf=a=>a.exam_id?'#/x/'+a.exam_id:a.folder_id?'#/f/'+a.folder_id:'#/';
