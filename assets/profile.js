/* Student profile (lazy): #/me = profile & exams, #/me/h = history (every test attempted, marks, rank, review) */
const dur=s=>{s=+s||0;return s>=3600?`${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m`:`${Math.floor(s/60)}m ${String(s%60).padStart(2,'0')}s`};
const when=t=>{const d=new Date(t);return isNaN(d)?'':`${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};
async function mePage(sub){
  if(!USER){app.innerHTML=`<div class="panel gate"><div class="gic">👤</div><h2>Your profile</h2><p>Log in to see your profile, test history, marks and ranks.</p><div class="acts"><button class="btn acc" type="button" data-auth="login">Login / Sign up</button></div></div>`;window.__gated=true;return}
  const nm=PROF?.full_name||USER.email.split('@')[0],hist=sub==='h',since=PROF?.created_at||USER.created_at;
  app.innerHTML=`<div class="me-head"><span class="ava big">${avaHTML()}</span><div class="me-id"><h1>${e(nm)}</h1><p>${e(USER.email||'')}</p>${since?`<small>Member since ${e(new Date(since).toLocaleDateString(undefined,{month:'long',year:'numeric'}))}</small>`:''}</div>
      ${AST.admin?'<a class="btn acc me-admin" href="#/admin">🛠 Open admin panel</a>':''}</div>
    <div class="hub-bar"><div class="hub-tabs"><a class="htab${hist?'':' on'}" href="#/me">Profile</a><a class="htab${hist?' on':''}" href="#/me/h">Test history &amp; ranks</a></div></div><div id="mebody"></div>`;
  hist?history():settings()}

async function settings(){
  const box=$('#mebody');box.innerHTML='<div class="load">Loading…</div>';
  let list=[];try{list=await q(sb.from('exams').select('id,name,icon').order('sort_order'))}catch{}
  const by=new Map();list.forEach(x=>{const k=exKey(x.name),g=by.get(k)||{name:x.name,icon:x.icon||'🎯',ids:[]};if(x.name.length<g.name.length)g.name=x.name;g.ids.push(x.id);by.set(k,g)});
  const groups=[...by.values()],pick=new Set(groups.filter(g=>g.ids.some(i=>(PROF?.exams||[]).includes(i))).map(g=>exKey(g.name)));
  const viaPw=(USER.app_metadata?.providers||[USER.app_metadata?.provider]).includes('email');
  box.innerHTML=`<form class="panel mef" id="mf"><h3>Your details</h3><label>Full name<input name="nm" value="${e(PROF?.full_name||'')}" maxlength="60" required autocomplete="name"></label>
    <label>Email<input value="${e(USER.email||'')}" disabled></label>
    <label>Mobile number<span class="mobw"><i>+91</i><input name="mb" type="tel" value="${e(PROF?.phone||'')}" inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="10-digit mobile number"></span></label>
    <h3 style="margin-top:18px">Exams you are preparing for</h3><p class="sum">Every section (tests, videos, notes …) shows the content of these exams. Other exams stay under “See more exams”.</p>
    ${groups.length?`<div class="achips" id="ach">${groups.map(g=>`<button type="button" class="achip${pick.has(exKey(g.name))?' on':''}" data-k="${e(exKey(g.name))}"><span>${e(g.icon)}</span>${e(g.name)}</button>`).join('')}</div>`:'<p class="sum">No exams are live yet.</p>'}
    <div class="acts"><button class="btn acc" type="submit">Save changes</button></div></form>
    <div class="panel"><h3>Account</h3><div class="acts">${viaPw?'<button class="btn ghost" type="button" id="cpw">Change password</button>':''}<button class="btn ghost" type="button" data-out="1">Sign out</button></div></div>`;
  $('#ach')?.addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;pick.has(k)?pick.delete(k):pick.add(k);b.classList.toggle('on')});
  $('#cpw')&&($('#cpw').onclick=()=>openAuth('newpass'));
  $('#mf').onsubmit=async ev=>{ev.preventDefault();const btn=ev.submitter||$('#mf button[type=submit]'),name=new FormData(ev.target).get('nm').trim(),ids=groups.filter(g=>pick.has(exKey(g.name))).flatMap(g=>g.ids);
    if(name.length<2)return toast('Enter your name',1);btn.disabled=true;
    const phone=String(new FormData(ev.target).get('mb')||'').replace(/\D/g,'').slice(-10);
    if(phone&&!/^[6-9]\d{9}$/.test(phone)){btn.disabled=false;return toast('Enter a valid 10-digit mobile number',1)}
    const{error}=await sb.from('profiles').update({full_name:name,phone:phone||null,exams:ids,onboarded:true}).eq('id',USER.id);btn.disabled=false;if(error)return toast(error.code==='23505'?'This mobile number is already used by another account.':error.message,1);
    PROF={...PROF,full_name:name,phone:phone||null,exams:ids,onboarded:true};MYN=new Set(groups.filter(g=>pick.has(exKey(g.name))).map(g=>exKey(g.name)));ls.set('li_prof',PROF);ls.set('li_myn',[...MYN]);NC.clear();renderAcct();
    $('.me-id h1').textContent=name;toast('✅ Profile updated')}}

async function history(){
  const box=$('#mebody');box.innerHTML='<div class="load">Loading your history…</div>';
  let stt={},first;try{[stt,first]=await Promise.all([q(sb.rpc('my_stats')),q(sb.rpc('my_attempts',{p_off:0,p_lim:PAGE+1}))])}catch{box.innerHTML='<div class="empty">Could not load your history. Check your connection and try again.</div>';return}
  if(!stt?.attempts){box.innerHTML='<div class="empty"><p><b>No tests attempted yet.</b></p><p>Your marks, ranks and answers are saved here automatically after every test you take while logged in.</p><a class="btn acc" href="#/c/tests">Browse tests</a></div>';return}
  box.innerHTML=`<div class="stats"><div><b>${stt.attempts}</b>Attempts</div><div><b>${stt.tests}</b>Different tests</div><div><b>${stt.avg_pct}%</b>Average score</div><div><b>${stt.best_pct}%</b>Best score</div></div>
    <div class="sec chap"><h2>Your attempts</h2><small>latest first</small></div><div class="hub-list" id="hist"></div>`;
  const row=r=>{const pct=r.total>0?Math.max(0,Math.round(r.score/r.total*100)):0;
    return `<article class="tcard hrow" style="--k:${r.kind==='quiz'?'#e11d48':'var(--acc)'}"><div class="tc-main"><div class="tc-head"><span class="itype">${r.kind==='quiz'?'Quiz':'Test'}</span><h3>${e(r.title)}</h3></div>
      <div class="tc-meta"><span class="hs"><b>${+(+r.score).toFixed(2)}</b> / ${+(+r.total).toFixed(2)} · ${pct}%</span><span>✔ ${r.correct} · ✕ ${r.wrong} · ○ ${r.skipped}</span><span>${HIC.t}${dur(r.time_taken)}</span>${r.rank?`<span class="rk">Rank ${r.rank} / ${r.participants}</span>`:''}</div></div>
      <a class="btn acc tc-go" href="#/attempt/${r.id}">Review<i aria-hidden="true"> →</i></a>
      <div class="tc-foot"><span class="tc-l"><span>${HIC.d}${e(when(r.created_at))}</span></span>${r.live?`<a class="tc-share" href="#/exam/${r.assessment_id}">↻ Retake</a>`:'<span class="tc-share">No longer live</span>'}</div></article>`};
  pager($('#hist'),first.rows||[],p=>p.map(row).join(''),async off=>(await q(sb.rpc('my_attempts',{p_off:off,p_lim:PAGE+1}))).rows||[])}
