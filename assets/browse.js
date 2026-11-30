/* Student navigation: category → exam → folders (batch / chapter / group …) → content */
const crumbs=a=>`<div class="crumbs">${a.map(([l,h],i)=>i===a.length-1?`<b>${e(l)}</b>`:`<a href="${h}">${e(l)}</a><i>›</i>`).join('')}</div>`;
const hl=s=>document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.s===s));
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const metaOf=(f,i,a)=>[f&&plural(f,'folder'),i&&plural(i,'item'),a&&plural(a,'test')].filter(Boolean).join(' · ')||'Empty for now';
function tile(href,ic,cover,name,meta,k){
  return `<a class="cat frow" style="--k:${k||'#0e8f7e'}" href="${href}">${cover?`<div class="cov" style="background-image:url('${e(cover)}')"></div>`:`<div class="ic">${e(ic)}</div>`}<div class="ft"><h3>${e(name)}</h3><small>${e(meta)}</small></div><span class="chev2">›</span></a>`}

async function direct(ids){
  const c={f:{},i:{},a:{}};if(!ids.length)return c;
  const[it,as]=await Promise.all([q(sb.from('items').select('folder_id').in('folder_id',ids)),q(sb.from('assessments').select('folder_id').in('folder_id',ids))]);
  it.forEach(x=>c.i[x.folder_id]=(c.i[x.folder_id]||0)+1);as.forEach(x=>c.a[x.folder_id]=(c.a[x.folder_id]||0)+1);return c}

async function folderTrail(fid){
  const f=(await q(sb.from('folders').select('*').eq('id',fid).limit(1)))[0];if(!f)return null;
  const[x,all]=await Promise.all([q(sb.from('exams').select('*').eq('id',f.exam_id).limit(1)),q(sb.from('folders').select('id,name,parent_id').eq('exam_id',f.exam_id))]);
  const ex=x[0],c=cats.find(k=>k.id===ex?.category_id),chain=[];let cur=f;
  while(cur){chain.unshift(cur);cur=all.find(z=>z.id===cur.parent_id)}
  return{folder:f,exam:ex,cat:c,all,name:f.name,crumbs:[['Home','#/'],...(c?[[c.name,'#/c/'+c.slug]]:[]),...(ex?[[ex.name,'#/x/'+ex.id]]:[]),...chain.map(z=>[z.name,'#/f/'+z.id])]}}

async function examPage(id){
  const x=window.__exCache?.[id]?.x||(await q(sb.from('exams').select('*').eq('id',id).limit(1)))[0];   /* the category page already holds this row */
  if(!x){app.innerHTML='<div class="empty">This exam was not found or is not live.</div>';return}
  const c=cats.find(k=>k.id===x.category_id),k=KC[c?.kind]||'#0e8f7e';hl(c?.slug);
  /* exams in a "tests" category open the Tests hub (tabs + test cards); if the exam has no tests yet its folders are shown as before */
  if(c?.kind==='tests'){await need('hub');if(await hubPage(x,c))return}
  if(['videos','notes','revision'].includes(c?.kind)){await need('shelf');if(await shelfPage(x,c))return}
  const fs=await q(sb.from('folders').select('*').eq('exam_id',id).order('sort_order').order('created_at'));
  const tops=fs.filter(f=>!f.parent_id),cnt=await direct(tops.map(f=>f.id));
  const kk=kindAccent(c?.kind||'notes'),logo=x.cover_url?`<img src="${e(x.cover_url)}" alt="" loading="lazy">`:`<span>${e(x.icon||'🎯')}</span>`;
  app.innerHTML=crumbs([['Home','#/'],...(c?[[c.name,'#/c/'+c.slug]]:[]),[x.name]])+banner({logo,name:x.name,sub:x.tagline||x.description,stats:[{n:tops.length,l:tops.length===1?'Folder':'Folders'}],theme:x.theme||KIND_THEME[c?.kind]})+
  sbar('Search in '+x.name+' — chapters, videos, tests…')+`<div id="browse">${tops.length?`<div class="hub-list" id="tops"></div>`:'<div class="empty">Nothing has been added to this exam yet.</div>'}</div><div id="sres" class="sres" hidden></div>`;
  if(tops.length)pager($('#tops'),tops,p=>p.map(f=>folderStrip(f,metaOf(fs.filter(z=>z.parent_id===f.id).length,cnt.i[f.id],cnt.a[f.id]),kk)).join(''));
  wireSearch(()=>({type:'exam',exam:id,ids:fs.map(f=>f.id),label:x.name}),'#browse')}

const fItems=(id,off)=>q(sb.from('items').select(LCOLS).eq('folder_id',id).order('sort_order').order('created_at').range(off,off+PAGE));
const fTests=(id,off)=>q(sb.from('assessments').select(ACOLS).eq('folder_id',id).order('sort_order').order('created_at').range(off,off+PAGE));
async function folderPage(id){
  const t=await folderTrail(id);
  if(!t){app.innerHTML='<div class="empty">This folder was not found or is not live.</div>';return}
  const f=t.folder,k=KC[t.cat?.kind]||'#0e8f7e';hl(t.cat?.slug);
  const kids=t.all.filter(z=>z.parent_id===id);
  const[full,items,as]=await Promise.all([kids.length?q(sb.from('folders').select('*').in('id',kids.map(z=>z.id)).order('sort_order').order('created_at')):[],
    fItems(id,0),fTests(id,0)]);
  const cnt=await direct(full.map(z=>z.id)),subs=full.length?await q(sb.from('folders').select('parent_id').in('parent_id',full.map(z=>z.id))):[];
  const kk=kindAccent(t.cat?.kind||'notes'),nm=NOUN[t.cat?.kind]||['item','items'];
  const subMeta=z=>metaOf(subs.filter(s=>s.parent_id===z.id).length,cnt.i[z.id],cnt.a[z.id]);
  app.innerHTML=crumbs(t.crumbs)+banner({logo:`<span>${e(f.icon||'📁')}</span>`,name:f.name,sub:'',stats:[...(full.length?[{n:full.length,l:full.length===1?'Folder':'Folders'}]:[]),...(items.length?[{n:items.length>PAGE?PAGE+'+':items.length,l:items.length===1?nm[0][0].toUpperCase()+nm[0].slice(1):nm[1][0].toUpperCase()+nm[1].slice(1)}]:[]),...(as.length?[{n:as.length>PAGE?PAGE+'+':as.length,l:as.length===1?'Test':'Tests'}]:[])],theme:KIND_THEME[t.cat?.kind]})+
  sbar('Search in '+f.name+'…')+`<div id="browse">${full.length?`<div class="sec"><h2>Chapters &amp; folders</h2></div><div class="hub-list" id="fsub"></div>`:''}
  ${as.length?`<div class="sec"><h2>Tests</h2></div><div class="hub-list" id="fatests"></div>`:''}
  ${items.length?`<div class="sec"><h2>${full.length||as.length?'In this folder':'All '+nm[1]}</h2></div><div class="hub-list" id="flist"></div>`:''}
  ${full.length||items.length||as.length?'':'<div class="empty">Nothing here yet. Check back soon.</div>'}</div><div id="sres" class="sres" hidden></div>`;
  if(full.length)pager($('#fsub'),full,p=>p.map(z=>folderStrip(z,subMeta(z),kk)).join(''));
  if(as.length)pager($('#fatests'),as,p=>p.map(a=>tcardHTML(a,kk)).join(''),off=>fTests(id,off));
  if(items.length)pager($('#flist'),items,p=>p.map(i=>istripHTML(i,kk)).join(''),off=>fItems(id,off));
  wireShare($('#browse'));
  const sub=subIds(t.all,id);
  wireSearch(()=>({type:'folder',ids:sub,sub:sub.filter(x=>x!==id),label:f.name}),'#browse')}
