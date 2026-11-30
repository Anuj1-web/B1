/* Sign-in window (lazy): Login · Sign up · Forgot password · New password · “Which exams?” after the first login.
   Bot protection = Cloudflare Turnstile (only when CFG.captcha is set). Google sign-in has Google's own protection. */
const TS={p:null};
const loadTS=()=>TS.p||(TS.p=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;
  s.onload=()=>ok(window.turnstile);s.onerror=()=>{TS.p=null;no(new Error('captcha'))};document.head.appendChild(s)}));
const GICON='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.5 5.8c4.4-4.1 7-10.1 7-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
const EYE='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
const MOB=/^[6-9]\d{9}$/,mob10=v=>String(v||'').replace(/\D/g,'').slice(-10);   /* Indian 10-digit mobile number; +91 / spaces / dashes are ignored */
const friendly=m=>{m=String(m||'');
  if(/invalid login/i.test(m))return'Email or password is not correct.';
  if(/email not confirmed/i.test(m))return'Please verify your email first — open the link we sent you.';
  if(/already registered|already been registered/i.test(m))return'This email already has an account. Try logging in or use “Forgot password”.';
  if(/mobile.*(taken|used)|phone.*(taken|used)|profiles_phone_uniq|duplicate key/i.test(m))return'This mobile number is already used by another account. Try logging in with it instead.';
  if(/rate limit|too many|after \d+ seconds/i.test(m))return'Too many tries. Please wait a minute and try again.';
  if(/captcha/i.test(m))return'Verification failed. Please try the check again.';
  if(/error sending|sending (confirmation|recovery)|smtp/i.test(m))return'We could not send the email right now. Please try again in a few minutes.';
  if(/password/i.test(m)&&/(weak|short|least|characters)/i.test(m))return'Choose a stronger password (at least 8 characters, with letters and numbers).';
  if(/network|failed to fetch/i.test(m))return'No connection. Please check your internet and try again.';
  return m||'Something went wrong. Please try again.'};

function showAuth(mode='login',note=''){
  document.querySelector('.authwin')?.remove();
  const d=document.createElement('div');d.className='dlg authwin';document.body.appendChild(d);
  let token='',wid=null;const locked=()=>mode==='onboard'||mode==='newpass';
  const close=()=>{d.remove();document.removeEventListener('keydown',esc,true)};
  const esc=ev=>{if(ev.key==='Escape'&&!locked()){ev.stopPropagation();close()}};document.addEventListener('keydown',esc,true);
  const msg=(t,ok)=>{const m=d.querySelector('#am');if(m){m.textContent=t||'';m.className='am'+(t?(ok?' ok':' bad'):'')}};
  const busy=b=>{d.querySelectorAll('button,input').forEach(x=>{if(b)x.dataset.was=x.disabled?'1':'';x.disabled=b?true:x.dataset.was==='1'})};
  async function mountCaptcha(){const box=d.querySelector('#cap');if(!box||!CFG.captcha)return;
    try{const t=await loadTS();if(!d.isConnected)return;wid=t.render(box,{sitekey:CFG.captcha,theme:'auto',size:'flexible',callback:k=>{token=k},'expired-callback':()=>{token=''},'error-callback':()=>{token=''}})}
    catch{box.innerHTML='<small class="am bad">Could not load the verification. Check your connection and reload.</small>'}}
  const resetCap=()=>{token='';try{wid!==null&&window.turnstile?.reset(wid)}catch{}};
  const needCap=()=>{if(CFG.captcha&&!token){msg('Please complete the “I am human” check first.');return true}return false};
  const shell=(title,sub,body)=>{d.innerHTML=`<div class="dbox abox" role="dialog" aria-modal="true" aria-label="${e(title)}">${locked()?'':'<button class="ib ax" type="button" id="ax" aria-label="Close">✕</button>'}
    <div class="abrand"><span class="alogo">💡</span><b>The Little <i>Info</i></b></div><h3>${title}</h3>${note&&mode==='login'?`<p class="anote">🔑 ${e(note)}</p>`:''}<p class="asub">${sub}</p>${body}</div>`;
    d.querySelector('#ax')?.addEventListener('click',close);d.onclick=ev=>{if(ev.target===d&&!locked())close()}};
  const pw=(id,ph,ac)=>`<label class="pwl">Password<span class="pww"><input id="${id}" name="${id}" type="password" required minlength="8" autocomplete="${ac}" placeholder="${ph}"><button type="button" class="pws" data-eye="${id}" aria-label="Show password">${EYE}</button></span></label>`;
  const tabs=()=>`<div class="atabs" role="tablist"><button type="button" role="tab" class="${mode==='login'?'on':''}" data-m="login">Login</button><button type="button" role="tab" class="${mode==='signup'?'on':''}" data-m="signup">Sign up</button></div>`;
  const google=`<button type="button" class="gbtn" id="gbtn">${GICON}<span>Continue with Google</span></button><div class="aor"><span>or with email / mobile</span></div>`;
  const wire=()=>{d.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;draw()});
    d.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const i=d.querySelector('#'+b.dataset.eye);i.type=i.type==='password'?'text':'password'});
    d.querySelector('#gbtn')?.addEventListener('click',async()=>{msg('');const{error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});if(error)msg(friendly(error.message))});
    d.querySelector('#fg')?.addEventListener('click',()=>{mode='forgot';draw()})};

  async function draw(arg){
    token='';wid=null;
    if(mode==='login'){
      shell('Welcome back','Log in to save your tests, marks and ranks.',`${tabs()}${google}<form id="af" novalidate><label>Email or mobile number<input id="em" name="em" type="text" required autocomplete="username" inputmode="email" placeholder="you@example.com or 9876543210"></label>${pw('pw','Your password','current-password')}
        <div class="afg"><button type="button" class="lnk" id="fg">Forgot password?</button></div><div id="cap" class="cap"></div><p id="am" class="am" role="alert" aria-live="polite"></p><button class="btn acc abig" type="submit">Login</button></form>`);
      wire();mountCaptcha();
      d.querySelector('#af').onsubmit=async ev=>{ev.preventDefault();const id=d.querySelector('#em').value.trim(),pw1=d.querySelector('#pw').value,isMail=id.includes('@');
        if(!id)return msg('Enter your email or mobile number.');
        if(isMail&&!/^\S+@\S+\.\S+$/.test(id))return msg('Enter a valid email address.');
        if(!isMail&&!MOB.test(mob10(id)))return msg('Enter a valid email or a 10-digit mobile number.');
        if(!pw1)return msg('Enter your password.');if(needCap())return;
        busy(true);msg('Logging in…',true);
        let error=null;
        if(isMail){({error}=await sb.auth.signInWithPassword({email:id,password:pw1,options:CFG.captcha?{captchaToken:token}:undefined}))}
        else{try{const r=await fetch(CFG.url+'/functions/v1/mobile-login',{method:'POST',headers:{'Content-Type':'application/json',apikey:CFG.key,Authorization:'Bearer '+CFG.key},body:JSON.stringify({mobile:mob10(id),password:pw1})}),b=await r.json().catch(()=>({}));
            if(r.ok&&b.access_token){({error}=await sb.auth.setSession({access_token:b.access_token,refresh_token:b.refresh_token}))}
            else error={message:b.error==='unconfirmed'?'Email not confirmed':'Mobile number or password is not correct.'}}
          catch{error={message:'Failed to fetch'}}}
        busy(false);
        if(error){msg(friendly(error.message));resetCap();return}close();toast('Welcome back!')}}
    else if(mode==='signup'){
      shell('Create your free account','Takes a minute. Your test history, marks and ranks are saved automatically.',`${tabs()}${google}<form id="af" novalidate><label>Full name<input id="nm" name="nm" required autocomplete="name" maxlength="60" placeholder="Your name"></label>
        <label>Mobile number<span class="mobw"><i>+91</i><input id="mb" name="mb" type="tel" required autocomplete="tel-national" inputmode="numeric" maxlength="14" placeholder="10-digit mobile number"></span></label>
        <label>Email<input id="em" name="em" type="email" required autocomplete="email" inputmode="email" placeholder="you@example.com"></label>${pw('pw','At least 8 characters, letters + numbers','new-password')}
        <div id="cap" class="cap"></div><p id="am" class="am" role="alert" aria-live="polite"></p><button class="btn acc abig" type="submit">Create account</button><p class="afine">By signing up you agree to use the site for learning only.</p></form>`);
      wire();mountCaptcha();
      d.querySelector('#af').onsubmit=async ev=>{ev.preventDefault();const nm=d.querySelector('#nm').value.trim(),mb=mob10(d.querySelector('#mb').value),em=d.querySelector('#em').value.trim(),pw1=d.querySelector('#pw').value;
        if(nm.length<2)return msg('Enter your name.');if(!MOB.test(mb))return msg('Enter a valid 10-digit mobile number.');if(!/^\S+@\S+\.\S+$/.test(em))return msg('Enter a valid email address.');
        if(pw1.length<8||!/[A-Za-z]/.test(pw1)||!/\d/.test(pw1))return msg('Password needs at least 8 characters, with letters and numbers.');if(needCap())return;
        busy(true);msg('Creating your account…',true);
        try{const{data:taken}=await sb.rpc('mobile_taken',{p_mobile:mb});if(taken){busy(false);return msg(friendly('mobile taken'))}}catch{}
        const{data,error}=await sb.auth.signUp({email:em,password:pw1,options:{data:{full_name:nm,mobile:mb},captchaToken:CFG.captcha?token:undefined}});busy(false);
        if(error){msg(friendly(error.message));resetCap();return}
        if(data.session){close();toast('Account created. Welcome!');return}
        if(data.user&&data.user.identities&&!data.user.identities.length){msg(friendly('already registered'));resetCap();return}
        mode='sent';draw(em)}}
    else if(mode==='sent'){
      const em=arg||'';
      shell('Check your inbox ✉️',`We sent a verification link to <b>${e(em)}</b>. Open it to activate your account, then log in.`,`<p class="afine">Can’t see it? Check the Spam / Promotions folder.</p><div class="acts"><button class="btn acc" type="button" id="goLogin">Go to Login</button></div>`);
      d.querySelector('#goLogin').onclick=()=>{mode='login';draw()}}
    else if(mode==='forgot'){
      shell('Reset your password','Enter your email and we will send you a link to choose a new password.',`<form id="af" novalidate><label>Email<input id="em" name="em" type="email" required autocomplete="email" inputmode="email" placeholder="you@example.com"></label>
        <div id="cap" class="cap"></div><p id="am" class="am" role="alert" aria-live="polite"></p><button class="btn acc abig" type="submit">Send reset link</button><div class="afg c"><button type="button" class="lnk" data-m="login">← Back to login</button></div></form>`);
      wire();mountCaptcha();
      d.querySelector('#af').onsubmit=async ev=>{ev.preventDefault();const em=d.querySelector('#em').value.trim();if(!/^\S+@\S+\.\S+$/.test(em))return msg('Enter a valid email address.');if(needCap())return;
        busy(true);msg('Sending…',true);const{error}=await sb.auth.resetPasswordForEmail(em,{captchaToken:CFG.captcha?token:undefined});busy(false);
        if(error){msg(friendly(error.message));resetCap();return}
        msg('If this email has an account, a reset link is on its way. It is valid for a short time.',true);d.querySelector('button[type=submit]').disabled=true}}
    else if(mode==='newpass'){
      shell('Choose a new password','Pick something you have not used before.',`<form id="af" novalidate>${pw('pw','At least 8 characters','new-password')}<p id="am" class="am" role="alert" aria-live="polite"></p><button class="btn acc abig" type="submit">Save password</button></form>`);
      wire();d.querySelector('#af').onsubmit=async ev=>{ev.preventDefault();const p=d.querySelector('#pw').value;
        if(p.length<8||!/[A-Za-z]/.test(p)||!/\d/.test(p))return msg('Password needs at least 8 characters, with letters and numbers.');
        busy(true);const{error}=await sb.auth.updateUser({password:p});busy(false);if(error)return msg(friendly(error.message));close();toast('✅ Password changed');if(!/^#\/me/.test(location.hash))location.hash='#/'}}
    else if(mode==='onboard')return onboard(d,shell,close,locked)}
  draw()}

/* after the first login: “Which exams are you preparing for?” → those test series come first everywhere */
async function onboard(d,shell,close){
  const T='Which exams are you preparing for?',S='Pick one or more. Each section (Tests, Video Lessons, Notes …) will show these exams first; every other exam waits under “See more exams”, where you can add it later.';
  shell(T,S,'<div class="load">Loading exams…</div>');
  let list=[];try{list=await q(sb.from('exams').select('id,name,icon,category_id').order('sort_order'))}catch{}
  /* the same exam can exist in several sections (Tests, Videos, Notes …): show it once, keep all its ids */
  const by=new Map();list.forEach(x=>{const k=exKey(x.name),g=by.get(k)||{name:x.name,icon:x.icon||'🎯',ids:[]};if(x.name.length<g.name.length)g.name=x.name;g.ids.push(x.id);by.set(k,g)});
  const groups=[...by.values()],pick=new Set(groups.filter(g=>g.ids.some(i=>(PROF?.exams||[]).includes(i))).map(g=>exKey(g.name)));
  const body=groups.length?`<div class="achips" id="ach">${groups.map(g=>`<button type="button" class="achip${pick.has(exKey(g.name))?' on':''}" data-k="${e(exKey(g.name))}"><span>${e(g.icon)}</span>${e(g.name)}</button>`).join('')}</div>`:'<p class="afine">No exams are live yet — you can choose later from your profile.</p>';
  const needMob=!PROF?.phone;
  shell(T,S,`${needMob?'<label class="pwl">Your mobile number<span class="mobw"><i>+91</i><input id="mb" type="tel" autocomplete="tel-national" inputmode="numeric" maxlength="14" placeholder="10-digit mobile number"></span></label>':''}${body}<p id="am" class="am" role="alert"></p><div class="acts"><button class="btn ghost" type="button" id="skip">Skip for now</button><button class="btn acc" type="button" id="save">Save &amp; continue</button></div>`);
  d.querySelector('#ach')?.addEventListener('click',ev=>{const b=ev.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;pick.has(k)?pick.delete(k):pick.add(k);b.classList.toggle('on')});
  const done=async ids=>{const m=d.querySelector('#am'),bad=t=>{m.textContent=t;m.className='am bad'};let phone=PROF?.phone||null;
    if(needMob){phone=mob10(d.querySelector('#mb').value);if(!MOB.test(phone))return bad('Enter your 10-digit mobile number to continue.')}
    const{error}=await sb.from('profiles').update({exams:ids,onboarded:true,...(needMob?{phone}:{})}).eq('id',USER.id);if(error)return bad(friendly(error.message+(error.code==='23505'?' duplicate key':'')));
    PROF={...(PROF||{}),exams:ids,onboarded:true,phone};ls.set('li_prof',PROF);MYN=ids.length?new Set(groups.filter(g=>pick.has(exKey(g.name))).map(g=>exKey(g.name))):new Set();ls.set('li_myn',[...MYN]);close();NC.clear();renderAcct();if(!/^#\/(exam|me)/.test(location.hash))route()};
  d.querySelector('#skip').onclick=()=>done([]);   /* “Skip” skips the exams, not the mobile number */
  d.querySelector('#save').onclick=()=>done(groups.filter(g=>pick.has(exKey(g.name))).flatMap(g=>g.ids))}
