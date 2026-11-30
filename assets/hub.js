/* Tests hub — the page of ONE exam inside a "tests" category (loaded on demand by examPage).
   Banner  →  tab switch (Full Test / Sectional / PYQ / AI …)  →  section chips  →  one horizontal card per test.
   Only 10 tests are asked for at a time (hub_page), then “See more” asks for the next 10 — so a series with hundreds of tests costs a few KB.
   Which tabs exist, which are live, and which tests are live is controlled from  Admin → Tests Hub. */
async function hubPage(x,c){
  const ov=await hubOverview(x),tabs=(ov||[]).filter(t=>t.n>0);
  if(!tabs.length)return false;
  hl(c?.slug);
  const head=crumbs([['Home','#/'],...(c?[[c.name,'#/c/'+c.slug]]:[]),[x.name]]);
  const S={tab:null,sec:'',q:''},saved=ls.get('li_tab_'+x.id,null);S.tab=(tabs.find(t=>t.id===saved)||tabs[0]).id;
  const logo=x.cover_url?`<img src="${e(x.cover_url)}" alt="" loading="lazy">`:`<span>${e(x.icon||'🎯')}</span>`;
  app.innerHTML=head+banner({logo,name:x.name,sub:x.tagline||x.description,stats:tabs.map(t=>({n:t.n,l:t.label})),theme:x.theme})+`
    <div class="hub-bar"><div class="hub-tabs" id="htabs" role="tablist" aria-label="Test types"></div></div>
    <div class="hub-chips" id="hchips" role="group" aria-label="Filter by section"></div>
    <div class="hub-tools" id="htools"><input id="hq" type="search" placeholder="Search tests in ${e(x.name)}…" aria-label="Search tests" autocomplete="off"></div>
    <div class="hub-list" id="hlist" aria-live="polite"></div><div id="hmorew" class="seemore" hidden><button type="button" class="btn ghost hub-more" id="hmore">See more</button></div>`;
  const cur=()=>tabs.find(t=>t.id===S.tab),k=a=>a.section_name?secColor(a.section_name):'var(--acc)';
  let off=0,total=0,gen=0;
  const fetchPage=o=>q(sb.rpc('hub_page',{p_exam:x.id,p_tab:S.tab,p_section:S.sec,p_q:S.q,p_off:o,p_lim:PAGE},{get:true}));
  async function load(reset){
    const my=++gen,box=$('#hlist');
    if(reset){off=0;box.innerHTML='<div class="load">Loading tests…</div>'}
    $('#hmore').disabled=true;
    let r;try{r=await fetchPage(off)}catch{if(my===gen)box.innerHTML='<div class="empty">Could not load the tests. Check your connection and try again.</div>';return}
    if(my!==gen)return;
    total=r?.total||0;const rows=r?.rows||[];
    if(reset)box.innerHTML='';
    if(!rows.length&&reset)box.innerHTML=`<div class="empty">No tests match${S.q?' “'+e(S.q)+'”':''}.</div>`;
    else box.insertAdjacentHTML('beforeend',rows.map(a=>tcardHTML(a,k(a))).join(''));
    off+=rows.length;$('#hmorew').hidden=off>=total;$('#hmore').disabled=false;$('#hmore').innerHTML=`See more <small>(${total-off} left)</small>`}
  const drawBar=()=>{const t=cur();
    $('#htabs').innerHTML=tabs.map(z=>`<button type="button" role="tab" class="htab${z.id===S.tab?' on':''}" aria-selected="${z.id===S.tab}" data-t="${z.id}">${e(z.label)} <small>${z.n}</small></button>`).join('');
    const secs=t.sections||[];
    $('#hchips').innerHTML=secs.length>1?`<button type="button" class="hchip${S.sec?'':' on'}" data-s="">All</button>`+secs.map(s=>`<button type="button" class="hchip${S.sec===s?' on':''}" data-s="${e(s)}">${e(s)}</button>`).join(''):'';
    $('#htools').hidden=t.n<=PAGE};
  drawBar();load(true);
  $('#htabs').onclick=ev=>{const b=ev.target.closest('[data-t]');if(!b)return;S.tab=b.dataset.t;S.sec='';S.q='';$('#hq').value='';ls.set('li_tab_'+x.id,S.tab);drawBar();load(true)};
  $('#hchips').onclick=ev=>{const b=ev.target.closest('[data-s]');if(!b)return;S.sec=b.dataset.s;drawBar();load(true)};
  let tm;$('#hq').oninput=ev=>{clearTimeout(tm);tm=setTimeout(()=>{S.q=ev.target.value.trim();load(true)},300)};
  $('#hmore').onclick=()=>load(false);wireShare($('#hlist'));
  idle(()=>{if(!slowNet())need('engine').catch(()=>{})});   /* the test window is fetched while the list is read */
  return true}
