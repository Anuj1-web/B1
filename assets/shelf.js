/* Subject shelf — the page of ONE exam inside Video Lessons, Notes & PDFs or Revision Sheets (loaded on demand by examPage).
   Banner  →  subject tabs  →  chapter chips  →  strips grouped chapter by chapter, 10 at a time + “See more”.
   shelf_overview gives only the live folder tree with counts; shelf_items gives one page of items (in the chapter order worked out here). */
const byOrder=(a,b)=>(a.sort_order||0)-(b.sort_order||0)||String(a.name).localeCompare(String(b.name),undefined,{numeric:true})||String(a.created_at).localeCompare(String(b.created_at));
const bySubject=(a,b)=>(a.sort_order||0)-(b.sort_order||0)||String(a.created_at).localeCompare(String(b.created_at));

async function shelfPage(x,c){
  const shelf=await shelfQuery(x),fs=shelf?.folders||[];
  if(!fs.length)return false;
  hl(c?.slug);
  const kids={};fs.forEach(f=>{(kids[f.parent_id||'']=kids[f.parent_id||'']||[]).push(f)});Object.values(kids).forEach(l=>l.sort(byOrder));(kids['']||[]).sort(bySubject);
  /* each subject → groups (its own items first, then every chapter / sub-chapter in order) */
  const subjects=(kids['']||[]).map(s=>{const groups=[],own=s.n;
    if(own)groups.push({id:s.id,title:'',n:own});
    const walk=(f,path)=>{if(f.n)groups.push({id:f.id,title:path.join(' › '),n:f.n});(kids[f.id]||[]).forEach(ch=>walk(ch,[...path,ch.name]))};
    (kids[s.id]||[]).forEach(ch=>walk(ch,[ch.name]));
    return{id:s.id,name:s.name,icon:s.icon,groups,n:groups.reduce((t,g)=>t+g.n,0)}}).filter(s=>s.n);
  const th=x.theme||KIND_THEME[c.kind]||'indigo',k=(HUB_THEME[th]||HUB_THEME.indigo)[1],noun=NOUN[c.kind]||['item','items'],total=subjects.reduce((t,s)=>t+s.n,0);
  const logo=x.cover_url?`<img src="${e(x.cover_url)}" alt="" loading="lazy">`:`<span>${e(x.icon||c.icon||'📚')}</span>`;
  const head=crumbs([['Home','#/'],...(c?[[c.name,'#/c/'+c.slug]]:[]),[x.name]])+banner({logo,name:x.name,sub:x.tagline||x.description,stats:[{n:total,l:total===1?noun[0][0].toUpperCase()+noun[0].slice(1):noun[1][0].toUpperCase()+noun[1].slice(1)},{n:subjects.length,l:subjects.length===1?'Subject':'Subjects'}],theme:th});
  if(!subjects.length){app.innerHTML=head+`<div class="empty">No ${noun[1]} are live in this exam yet. Check back soon.</div>`;return true}
  const S={sub:null,chap:'',q:''},saved=ls.get('li_stab_'+x.id,null);S.sub=subjects.find(s=>s.id===saved)?.id||subjects[0].id;
  app.innerHTML=head+`<div class="hub-bar"><div class="hub-tabs" id="htabs" role="tablist" aria-label="Subjects"></div></div>
    <div class="hub-chips" id="hchips" role="group" aria-label="Filter by chapter"></div>
    <div class="hub-tools" id="htools"><input id="hq" type="search" placeholder="Search in ${e(x.name)}…" aria-label="Search" autocomplete="off"></div>
    <div id="hlist" aria-live="polite"></div><div id="hmorew" class="seemore" hidden><button type="button" class="btn ghost hub-more" id="hmore">See more</button></div>`;
  const cur=()=>subjects.find(s=>s.id===S.sub);
  let off=0,tot=0,gen=0,lastG=null,list=null;
  const gtitle={};subjects.forEach(s=>s.groups.forEach(g=>gtitle[g.id]=g.title||(s.groups.length>1?'General':s.name)));
  const folderIds=()=>{const s=cur();return S.chap?[S.chap]:s.groups.map(g=>g.id)};
  async function load(reset){
    const my=++gen,box=$('#hlist');
    if(reset){off=0;lastG=null;list=null;box.innerHTML='<div class="load">Loading…</div>'}
    $('#hmore').disabled=true;
    let r;try{r=await q(sb.rpc('shelf_items',{p_folders:folderIds(),p_q:S.q,p_off:off,p_lim:PAGE},{get:true}))}catch{if(my===gen)box.innerHTML='<div class="empty">Could not load. Check your connection and try again.</div>';return}
    if(my!==gen)return;
    tot=r?.total||0;const rows=r?.rows||[];if(reset)box.innerHTML='';
    if(!rows.length&&reset)box.innerHTML=`<div class="empty">Nothing matches${S.q?' “'+e(S.q)+'”':''}.</div>`;
    const multi=cur().groups.length>1;
    for(const i of rows){
      if(i.folder_id!==lastG||!list){lastG=i.folder_id;
        box.insertAdjacentHTML('beforeend',`<div class="sec chap"><h2>${e(gtitle[i.folder_id]||cur().name)}</h2></div><div class="hub-list"></div>`);list=box.lastElementChild}
      list.insertAdjacentHTML('beforeend',istripHTML(i,k))}
    off+=rows.length;$('#hmorew').hidden=off>=tot;$('#hmore').disabled=false;$('#hmore').innerHTML=`See more <small>(${tot-off} left)</small>`}
  const drawBar=()=>{const s=cur();
    $('#htabs').innerHTML=subjects.map(z=>`<button type="button" role="tab" class="htab${z.id===S.sub?' on':''}" aria-selected="${z.id===S.sub}" data-t="${z.id}">${e(z.name)} <small>${z.n}</small></button>`).join('');
    const chaps=s.groups.filter(g=>g.title);
    $('#hchips').innerHTML=chaps.length>1?`<button type="button" class="hchip${S.chap?'':' on'}" data-c="">All chapters</button>`+chaps.map(g=>`<button type="button" class="hchip${S.chap===g.id?' on':''}" data-c="${g.id}">${e(g.title)} <small>${g.n}</small></button>`).join(''):'';
    $('#htools').hidden=s.n<=PAGE};
  drawBar();load(true);
  $('#htabs').onclick=ev=>{const b=ev.target.closest('[data-t]');if(!b)return;S.sub=b.dataset.t;S.chap='';S.q='';$('#hq').value='';ls.set('li_stab_'+x.id,S.sub);drawBar();load(true)};
  $('#hchips').onclick=ev=>{const b=ev.target.closest('[data-c]');if(!b)return;S.chap=b.dataset.c;drawBar();load(true)};
  let tm;$('#hq').oninput=ev=>{clearTimeout(tm);tm=setTimeout(()=>{S.q=ev.target.value.trim();load(true)},300)};
  $('#hmore').onclick=()=>load(false);
  return true}
