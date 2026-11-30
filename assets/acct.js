/* Accounts (small part, in the main bundle): session, header Login button / profile menu, “See profile” in the mobile menu, access rules.
   The sign-in window and the profile / history pages are separate lazy files (auth.js, profile.js) so the home page stays light. */
let USER=null,PROF=ls.get('li_prof',null),AST=ls.get('li_st',null)||{admin:false,pass:false},MYN=new Set(ls.get('li_myn',[]));
const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
/* the same exam has different names in different sections (“SSC CGL Testseries”, “SSC CGL” …): compare them without words like test series / notes / videos */
const exKey=n=>norm(n).replace(/\b(test ?series|tests?|mock|mocks|notes?|pdfs?|videos?|lessons?|revision|sheets?|quizzes|quiz|series|batch|course|free)\b/g,' ').replace(/\s+/g,' ').trim()||norm(n);
/* ---------- access rules: open = everyone · login = signed-in · paid = needs a pass ---------- */
const accTag=a=>a==='paid'?'<span class="tpaid">Paid</span>':'<span class="tfree">Free</span>';
const canUse=a=>a==='paid'?!!(AST.pass||AST.admin):a==='login'?!!USER:true;
const needOf=a=>canUse(a)?'':a==='paid'?'paid':'login';
const gateAttr=a=>{const n=needOf(a);return n==='paid'?' data-paid="1"':n==='login'?' data-login="1"':''};   /* put on the link: tapping it opens the login window / the “premium” note */
const isMine=x=>MYN.size&&MYN.has(exKey(x.name));
const LOCK='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
/* the big button of a test strip: normal label for open + login content (a guest's tap opens the login window), 🔒 Locked for paid */
function goBtn(a,href,label,cls='acc'){
  if(needOf(a)==='paid')return `<a class="btn ghost tc-go locked" href="${href}" data-paid="1" title="Needs a pass">${LOCK}<i> Locked</i></a>`;
  return `<a class="btn ${cls} tc-go" href="${href}"${gateAttr(a)}>${label}<i aria-hidden="true"> →</i></a>`}
/* the same for a lesson / note strip (the whole strip is the link, so this is only the look of the button) */
function goSpan(a,label){return needOf(a)==='paid'?`<span class="btn ghost tc-go locked">${LOCK}<i> Locked</i></span>`:`<span class="btn acc tc-go">${label}<i aria-hidden="true"> →</i></span>`}
/* shown instead of a test / lesson the student may not open yet (direct link) */
function gateHTML(title,nd,back){window.__gated=true;
  return `<p><a href="${back}">← Back</a></p><div class="panel gate"><div class="gic">${nd==='paid'?'🔒':'🔑'}</div><h2>${e(title)}</h2>${nd==='paid'?'<p>This is premium content. It opens for students who have a pass — passes are coming soon.</p>':'<p>This is free, but you need to be logged in. It takes a minute and saves your marks, ranks and history.</p><div class="acts"><button class="btn acc" type="button" data-auth="login">Login / Sign up</button></div>'}</div>`}
let GOTO=null;const EXREG={};
/* “Add to my exams”: the exam (with the same exam in every section: Tests, Videos, Notes …) joins the student's list and then opens like the others */
async function addMyExam(x){
  if(!USER){openAuth('login','Login to add this exam to your list.');return}
  try{const all=await q(sb.from('exams').select('id,name'));const ids=all.filter(z=>exKey(z.name)===exKey(x.name)).map(z=>z.id);
    const exams=[...new Set([...(PROF?.exams||[]),...(ids.length?ids:[x.id])])];
    await q(sb.from('profiles').update({exams,onboarded:true}).eq('id',USER.id));
    PROF={...(PROF||{}),exams,onboarded:true};MYN.add(exKey(x.name));ls.set('li_prof',PROF);ls.set('li_myn',[...MYN]);NC.clear();toast('✅ '+x.name+' added to your exams');route()}
  catch(err){toast('Could not add the exam. Please try again.',1)}}
const openAuth=(mode,note)=>need('auth').then(()=>showAuth(mode,note));
function paidNote(){const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div class="dbox"><h3>🔒 Premium content</h3><p>This lesson / test is part of the paid pass, which is coming soon. All the Free content stays free for everyone.</p><div class="acts"><button class="btn acc" type="button">OK</button></div></div>`;d.onclick=ev=>{if(ev.target===d||ev.target.closest('button'))d.remove()};document.body.appendChild(d)}

/* ---------- session ---------- */
let authDone;const AUTH_READY=new Promise(r=>authDone=r);
async function loadState(){
  if(!USER){PROF=null;AST={admin:false,pass:false};MYN=new Set();ls.set('li_prof',null);ls.set('li_st',null);ls.set('li_myn',[]);return}
  try{
    const[st,pr]=await Promise.all([sb.rpc('my_state'),sb.from('profiles').select('id,email,full_name,avatar_url,phone,exams,onboarded,created_at').eq('id',USER.id).maybeSingle()]);
    AST=st.data||{admin:false,pass:false};PROF=pr.data||{id:USER.id,email:USER.email,exams:[],onboarded:true};
    const ids=PROF.exams||[];let names=[];
    if(ids.length){const{data}=await sb.from('exams').select('name').in('id',ids);names=(data||[]).map(r=>exKey(r.name))}
    MYN=new Set(names);ls.set('li_prof',PROF);ls.set('li_st',AST);ls.set('li_myn',names)}catch(err){console.warn('account state',err)}}
/* the first paint uses the saved copy of this device (same account only); the real values arrive a moment later */
async function initAuth(){
  /* e-mail links: ?token_hash=…&type=signup|recovery|email_change|magiclink */
  const u=new URL(location.href),th=u.searchParams.get('token_hash'),ty=u.searchParams.get('type');let recovery=false,verified=false;
  if(th&&ty){try{const{error}=await sb.auth.verifyOtp({token_hash:th,type:ty});if(error)throw error;recovery=ty==='recovery';verified=!recovery}catch(err){setTimeout(()=>toast('This link has expired or was already used. Please request a new one.',1),400)}
    ['token_hash','type'].forEach(k=>u.searchParams.delete(k));history.replaceState(null,'',u.pathname+(u.search||'')+location.hash)}
  /* Never touch ?code=… here: supabase-js reads it on its own start-up and swaps it for a session. Removing it first (as v14 did) threw the login away. */
  const hadCode=u.searchParams.has('code'),oerr=u.searchParams.get('error_description')||u.searchParams.get('error');
  const{data}=await sb.auth.getSession();USER=data.session?.user||null;   /* waits until the code exchange is finished */
  if(hadCode||oerr){['code','error','error_code','error_description'].forEach(k=>u.searchParams.delete(k));history.replaceState(null,'',u.pathname+(u.search||'')+location.hash);
    if(oerr&&!USER)setTimeout(()=>toast('Sign-in did not finish. Please log in again.',1),400)}
  if(!USER||(PROF&&PROF.id!==USER.id)){PROF=null;AST={admin:false,pass:false};MYN=new Set()}
  renderAcct();authDone();
  if(USER)idle(async()=>{await loadState();renderAcct();if(PROF&&!PROF.onboarded&&!AST.admin)openAuth('onboard')});
  if(recovery)setTimeout(()=>openAuth('newpass'),300);else if(verified)setTimeout(()=>toast('✅ Email verified. Welcome!'),400)}
sb.auth.onAuthStateChange((ev,s)=>setTimeout(async()=>{
  const nu=s?.user||null,changed=(nu?.id||null)!==(USER?.id||null);
  if(ev==='INITIAL_SESSION')return;
  if(ev==='PASSWORD_RECOVERY'){USER=nu;renderAcct();openAuth('newpass');return}
  if(!changed)return;
  USER=nu;NC.clear();await loadState();renderAcct();
  if(USER&&PROF&&!PROF.onboarded&&!AST.admin)openAuth('onboard');
  const h=location.hash;if(USER&&GOTO){const g=GOTO;GOTO=null;if(h!==g){location.hash=g;return}}
  if(window.__gated||!/^#\/(exam|me|attempt)/.test(h))route()},0));

/* ---------- header: Login / Sign up  →  profile menu;  mobile menu: “See profile” comes first ---------- */
const initial=()=>String((PROF?.full_name||USER?.email||'?').trim()[0]||'?').toUpperCase();
const avaHTML=()=>PROF?.avatar_url?`<img src="${e(PROF.avatar_url)}" alt="" referrerpolicy="no-referrer">`:`<span>${e(initial())}</span>`;
/* a profile photo that fails to load falls back to the first letter (no inline handler: the page's security policy forbids them) */
document.addEventListener('error',ev=>{const i=ev.target;if(i&&i.tagName==='IMG'&&i.closest('.ava')){const s=document.createElement('span');s.textContent=initial();i.replaceWith(s)}},true);
function renderAcct(){
  const h=$('#acct'),m=$('#macct');if(!h)return;
  if(!USER){h.innerHTML='<button class="btn acc sm lgn" id="loginBtn" type="button">Login<span class="lgn2"> / Sign up</span></button>';
    if(m)m.innerHTML='<div class="mcard guest"><b>Welcome 👋</b><p>Log in to save your marks, ranks and test history.</p><button class="btn acc" data-auth="login" type="button">Login / Sign up</button></div>'}
  else{const nm=PROF?.full_name||USER.email.split('@')[0];
    h.innerHTML=`<button class="ava" id="avaBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Account menu">${avaHTML()}</button>
      <div class="amenu" id="amenu" role="menu" hidden><div class="ami"><b>${e(nm)}</b><small>${e(USER.email||'')}</small></div>
      <a role="menuitem" href="#/me">👤 See profile</a><a role="menuitem" href="#/me/h">📊 Test history &amp; ranks</a><a role="menuitem" href="#/saved">🔖 Saved items</a>${AST.admin?'<a role="menuitem" href="#/admin">🛠 Admin panel</a>':''}
      <button role="menuitem" type="button" data-out="1">↩ Sign out</button></div>`;
    if(m)m.innerHTML=`<a class="mcard me" href="#/me"><span class="ava mini">${avaHTML()}</span><span class="mi"><b>${e(nm)}</b><small>${e(USER.email||'')}</small></span><span class="msee">See profile →</span></a>`}
  if(typeof paintInstall==='function')paintInstall()}
document.addEventListener('click',ev=>{
  const t=ev.target;
  if(t.closest('#loginBtn,[data-auth]')){ev.preventDefault();document.body.classList.remove('menu-open');openAuth(t.closest('[data-auth]')?.dataset.auth||'login');return}
  const lg=t.closest('[data-login]');if(lg&&lg.tagName==='A'){ev.preventDefault();GOTO=lg.getAttribute('href');openAuth('login','Login to access this content. It is free — and your marks and history get saved.');return}
  const ad=t.closest('[data-add]');if(ad){ev.preventDefault();const x=EXREG[ad.dataset.add];if(x){ad.disabled=true;addMyExam(x)}return}
  const pd=t.closest('[data-paid]');if(pd){ev.preventDefault();paidNote();return}
  if(t.closest('[data-out]')){ev.preventDefault();document.body.classList.remove('menu-open');signOut();return}
  const av=t.closest('#avaBtn'),mn=$('#amenu');
  if(av&&mn){const o=mn.hidden;mn.hidden=!o;av.setAttribute('aria-expanded',o);return}
  if(mn&&!mn.hidden&&!t.closest('#amenu'))mn.hidden=true;
  if(mn&&t.closest('#amenu a'))mn.hidden=true});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){const mn=$('#amenu');if(mn)mn.hidden=true}});
async function signOut(){try{await sb.auth.signOut()}catch{}USER=null;NC.clear();try{['li_prof','li_st','li_myn'].forEach(k=>localStorage.removeItem(k))}catch{}
  PROF=null;AST={admin:false,pass:false};MYN=new Set();renderAcct();toast('Signed out');location.hash='#/';route()}
initAuth();
