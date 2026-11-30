/* Search — used on the home page (whole site) and on category / exam / folder pages (that section only).
   While a search is active the normal page content is hidden and only the matching results are shown. */
const sbar=(ph,hero)=>`<form class="search sbar${hero?' inhero':''}" id="sf" role="search"><input id="sq" type="search" placeholder="${e(ph)}" aria-label="Search" autocomplete="off" enterkeyhint="search"><button class="btn acc" type="submit">Search</button></form>`;
const subIds=(all,id)=>{const o=[id];for(let i=0;i<o.length;i++)all.filter(z=>z.parent_id===o[i]).forEach(z=>o.push(z.id));return o};

/* sc = {type:'all'} | {type:'cat',cat,exams:[ids]} | {type:'exam',exam,ids:[folder ids]} | {type:'folder',ids:[subtree incl. self],sub:[subtree excl. self]}
   Results use the same horizontal strips as the category pages (exams / test series, folders, lessons, tests), PAGE of each kind at first, then “See more”. */
const folderStrip=(f,where,k)=>`<a class="tcard xcard" href="#/f/${f.id}" style="--k:${k}"><span class="xlogo">${e(f.icon||'📁')}</span><div class="tc-head"><h3>${e(f.name)}</h3></div><div class="tc-meta"><span>${HIC.m}${e(where||'Folder')}</span></div><span class="btn acc tc-go">Open<i aria-hidden="true"> →</i></span></a>`;
async function searchAll(t,sc,lim={}){
  const z=t.replace(/[%,()\\*]/g,' ').replace(/\s+/g,' ').trim();
  if(!z)return'';
  if(z.length<2)return'<div class="empty">Type at least 2 letters to search.</div>';
  const L=k=>(lim[k]||PAGE)+1,pat='%'+z+'%',tx=`title.ilike.${pat},description.ilike.${pat}`,ids=sc.ids||[];
  const scoped=b=>sc.type==='all'?b:sc.type==='cat'?b.eq('category_id',sc.cat):ids.length?b.in('folder_id',ids):null;
  /* tests: also the ones attached straight to the exam (Tests hub), not only the ones inside its folders */
  const scopedA=b=>sc.type==='exam'?b.or(`exam_id.eq.${sc.exam}${ids.length?`,folder_id.in.(${ids.join(',')})`:''}`):scoped(b);
  const go=b=>b?q(b):Promise.resolve([]);
  const exB=sc.type==='all'?sb.from('exams').select(XCOLS).ilike('name',pat).limit(L('ex')):sc.type==='cat'?sb.from('exams').select(XCOLS).eq('category_id',sc.cat).ilike('name',pat).limit(L('ex')):null;
  const foB=sc.type==='all'?sb.from('folders').select('*').ilike('name',pat).limit(L('fo'))
    :sc.type==='cat'?(sc.exams.length?sb.from('folders').select('*').in('exam_id',sc.exams).ilike('name',pat).limit(L('fo')):null)
    :sc.type==='exam'?sb.from('folders').select('*').eq('exam_id',sc.exam).ilike('name',pat).limit(L('fo'))
    :(sc.sub.length?sb.from('folders').select('*').in('id',sc.sub).ilike('name',pat).limit(L('fo')):null);
  const[items,as,exs,fs]=await Promise.all([
    go(scoped(sb.from('items').select(LCOLS).or(tx).order('created_at',{ascending:false}).limit(L('it')))),
    go(scopedA(sb.from('assessments').select(ACOLS).or(tx).order('created_at',{ascending:false}).limit(L('as')))),
    go(exB),go(foB)]);
  /* where each matching folder lives: Exam › Batch › … */
  const exIds=[...new Set(fs.map(f=>f.exam_id))];
  const[exAll,fAll]=exIds.length?await Promise.all([q(sb.from('exams').select('id,name,category_id').in('id',exIds)),q(sb.from('folders').select('id,name,parent_id,exam_id').in('exam_id',exIds))]):[[],[]];
  const catOf=cid=>cats.find(c=>c.id===cid),kOf=cid=>kindAccent(catOf(cid)?.kind||'tests');
  const where=f=>{const ex=exAll.find(x=>x.id===f.exam_id),p=[];let cur=fAll.find(x=>x.id===f.parent_id);while(cur){p.unshift(cur.name);cur=fAll.find(x=>x.id===cur.parent_id)}return[ex?.name,...p].filter(Boolean).join(' › ')};
  const part=(key,title,list,render)=>{if(!list.length)return'';const more=list.length>(lim[key]||PAGE);
    return `<div class="sec chap"><h2>${title}</h2><small>${more?(lim[key]||PAGE)+'+':list.length}</small></div><div class="hub-list">${list.slice(0,lim[key]||PAGE).map(render).join('')}</div>${more?`<div class="seemore"><button type="button" class="btn ghost hub-more" data-more="${key}">See more</button></div>`:''}`};
  const total=items.length+as.length+exs.length+fs.length;
  const head=`<div class="sres-head"><h2>${total?'Results for':'No results for'} “${e(t)}”</h2><button class="btn ghost sm" type="button" id="sclr">✕ Clear</button></div>`;
  if(!total)return head+`<div class="empty">Nothing matched${sc.label?' in '+e(sc.label):''}. Try a different word or check the spelling.</div>`;
  return head
    +part('ex','Exams &amp; test series',exs,x=>exStrip(x,catOf(x.category_id)))
    +part('fo','Folders &amp; chapters',fs,f=>folderStrip(f,where(f),kOf(exAll.find(x=>x.id===f.exam_id)?.category_id)))
    +part('as','Quizzes &amp; tests',as,a=>tcardHTML(a,kOf(a.category_id)))
    +part('it','Videos, notes &amp; more',items,i=>istripHTML(i,kOf(i.category_id)))}

/* wires the search box on a page. scopeFn() returns the scope; hideSel = selector of the normal content to hide while searching */
function wireSearch(scopeFn,hideSel){
  const inp=$('#sq'),out=$('#sres');if(!inp||!out)return;
  const hide=[...document.querySelectorAll(hideSel)];let tmr,n=0,lim={};
  const show=on=>{hide.forEach(h=>h.hidden=on);out.hidden=!on;if(!on)out.innerHTML=''};
  const run=async()=>{
    const t=inp.value.trim(),my=++n;
    if(!t){show(false);return}
    show(true);if(!out.firstChild)out.innerHTML='<div class="load">Searching…</div>';
    let html;try{html=await searchAll(t,await scopeFn(),lim)}catch(err){console.error(err);html='<div class="empty">Search failed. Check your connection and try again.</div>'}
    if(my===n)out.innerHTML=html};
  $('#sf').onsubmit=ev=>{ev.preventDefault();clearTimeout(tmr);lim={};run()};
  inp.oninput=()=>{clearTimeout(tmr);lim={};tmr=setTimeout(run,320)};
  out.addEventListener('click',ev=>{if(ev.target.closest('#sclr')){inp.value='';run();inp.focus();return}
    const m=ev.target.closest('[data-more]');if(m){lim[m.dataset.more]=(lim[m.dataset.more]||PAGE)+PAGE;m.disabled=true;run()}});
  wireShare(out)}
