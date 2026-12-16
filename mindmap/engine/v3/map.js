// Pointer feedback must never leave a focus rectangle. Keyboard focus remains visible.
document.documentElement.dataset.inputMode='pointer';
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputMode='pointer'},true);
document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow')||e.key==='Enter'||e.key===' ')document.documentElement.dataset.inputMode='keyboard'},true);
document.addEventListener('click',e=>{if(e.detail===0||document.documentElement.dataset.inputMode==='keyboard')return;const control=e.target.closest('button,a[href]');if(control&&document.activeElement===control)control.blur()},true);

const data=structuredClone(window.KnowledgeChapter.data);
const isPracticeSupplement=['exam-review','quiz-review'].includes(window.KnowledgeChapter.sourceType);
const pageRef=d=>isPracticeSupplement?d.p:'P'+d.p;
const $=id=>document.getElementById(id),stage=$('stage'),world=$('world'),nodes=$('nodes'),edges=$('edges'),NS='http://www.w3.org/2000/svg',palette=['#526F94','#527C6C','#906F4D','#796985','#4E7480','#68735F'].map((fallback,i)=>getComputedStyle(document.documentElement).getPropertyValue('--map-branch-'+i).trim()||fallback);const index=new Map(),open=new Set(['root']),els=new Map(),lines=new Map();let searchTarget=null,searchAncestors=new Set(),searchHits=new Set(),cameraFrame=0,searchSeq=0,rootText=false,current=new Map(),selected=null,pan={x:0,y:0,z:1},raf=0,animation=0,pointers=new Map(),gesture=null,swallow=false;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function assign(d,id='root',parent=null,depth=0,side=0,color='#192c51'){
Object.assign(d,{id,parent,depth,side,color});index.set(id,d);
d.c.forEach((ch,i)=>assign(ch,id+'-'+i,d,depth+1,depth===0?(i<3?-1:1):side,depth===0?palette[i%palette.length]:color));
if(d.d)d.detail={id:id+'-text',parent:d,depth:depth+1,side:side||1,color,t:d.d,p:d.p,c:[],isText:true};
}
assign(data);
// Explicit semantic classifications: some intermediate nodes are concepts, not just folders.
const conceptsWithChildren=new Set(window.KnowledgeChapter.conceptsWithChildren||[]);
const overviewIds=new Set(window.KnowledgeChapter.overviewIds||['root',...data.c.map((_,i)=>'root-'+i)]);
function role(d){if(d.isText)return overviewIds.has(d.parent.id)?'overview':'explain';if(!d.depth)return 'root';if(d.depth===1)return 'main';return d.c.length&&!conceptsWithChildren.has(d.t)?'group':'concept'}
const studyTerms=window.KnowledgeChapter.studyTerms;
const titleTerms=window.KnowledgeChapter.titleTerms;
const formalTags=new Map([...index.values()].filter(d=>d.tag==='重点'||d.tag==='难点').map(d=>[d.id,d.tag]));
const reviewIds=new Set(window.KnowledgeChapter.reviewIds||[]);
function importance(d){return formalTags.get(d.id)||(reviewIds.has(d.id)?'复习提示':'')}
function highlighted(body,text,words){let at=0;const sorted=[...new Set(words||[])].sort((a,b)=>b.length-a.length);while(at<text.length){let best=null,pos=text.length;for(const w of sorted){const i=text.indexOf(w,at);if(i>=0&&i<pos){pos=i;best=w}}if(!best){body.append(document.createTextNode(text.slice(at)));break}if(pos>at)body.append(document.createTextNode(text.slice(at,pos)));body.append(el('mark','study-mark',best));at=pos+best.length}}
function populateText(box,d){const body=el('span','text-body');highlighted(body,d.t,studyTerms[d.parent.id]);if(role(d)==='overview'){box.append(el('span','note-caption','概述 · '+pageRef(d)),body)}else box.append(body)}
function emphasizeTitle(label,d){
 const terms=[...new Set(titleTerms[d.id]||[])].filter(Boolean).sort((a,b)=>b.length-a.length);
 let at=0;
 while(at<d.t.length){let best=null,pos=d.t.length;for(const w of terms){const i=d.t.indexOf(w,at);if(i>=0&&i<pos){pos=i;best=w}}if(!best){label.append(document.createTextNode(d.t.slice(at)));break}if(pos>at)label.append(document.createTextNode(d.t.slice(at,pos)));label.append(el('span','title-key',best));at=pos+best.length;}
}
function fillTitle(c,d){
 const title=el('strong','node-title'),tag=importance(d);
 if(tag==='重点'||tag==='难点'){
 const star=el('span','priority-star '+(tag==='重点'?'key':'hard'),tag==='重点'?'★':'☆');
 star.setAttribute('role','img');star.setAttribute('aria-label','课件'+tag);star.title='课件'+tag;title.append(star);
 }
 const label=el('span','title-ink');emphasizeTitle(label,d);title.append(label);c.append(title);
 const meta=el('small','node-meta');meta.append(el('span','meta-info',pageRef(d)));c.append(meta)
}


function annotation(d){if(d.isText||!d.detail||role(d.detail)!=='overview')return null;return (d.depth?open.has(d.id):rootText)?d.detail:null}
function kids(d){if(d.isText)return [];if(!d.depth)return d.c;return open.has(d.id)?[...d.c,...(d.detail&&role(d.detail)!=='overview'?[d.detail]:[])]:[]}
function hasNext(d){return !d.isText&&(d.c.length>0||!!d.detail)}
function size(d){if(d._size)return d._size;let box,w;
if(d.isText){const note=role(d)==='overview';w=note?Math.max(100,size(d.parent).w-16):d.t.length<=33?Math.max(166,Math.min(420,d.t.length*15+38)):d.t.length<=100?400:520;box=el('div','tile text-node '+role(d));box.style.cssText='position:fixed;visibility:hidden;left:-9999px;top:0;width:'+w+'px;height:auto;';box.style.setProperty('--branch',d.color);box.dataset.side=d.side;box.dataset.depth=d.depth;populateText(box,d);}
else{w=!d.depth?224:d.depth===1?215:Math.min(300,Math.max(144,d.t.length*15+60));box=el('div','tile '+role(d));box.style.cssText='position:fixed;visibility:hidden;left:-9999px;top:0;width:'+w+'px;height:auto;min-height:0;';box.style.setProperty('--branch',d.color);box.dataset.side=d.side;box.dataset.depth=d.depth;const tag=importance(d);if(tag)box.dataset.priority=tag;const c=el('span','copy');fillTitle(c,d);box.append(c);if(hasNext(d)&&d.depth)box.append(el('span','chev'));}
document.body.append(box);const h=Math.max(d.isText?role(d)==='overview'?30:48:!d.depth?86:d.depth===1?60:46,Math.ceil(box.getBoundingClientRect().height)+3);box.remove();return d._size={w,h}}
const gapY=24,gapX=70,noteGap=8;
function block(d){const s=size(d),note=annotation(d);if(!note)return s;const n=size(note);return {w:Math.max(s.w,n.w),h:s.h+noteGap+n.h}}
function span(d){const b=block(d),arr=kids(d);return Math.max(b.h,arr.length?arr.reduce((a,c)=>a+span(c),0)+gapY*(arr.length-1):0)}
function calculate(){const map=new Map();
function place(d,x,y){const s=size(d),b=block(d),note=annotation(d),dy=note?y-b.h/2+s.h/2:y;map.set(d.id,{d,x,y:dy,...s});if(note){const n=size(note);map.set(note.id,{d:note,x,y:dy+s.h/2+noteGap+n.h/2,...n})}return b}
const rootBlock=place(data,0,0);
function put(d,x,y){const b=place(d,x,y),arr=kids(d);if(!arr.length)return;let start=y-(arr.reduce((a,c)=>a+span(c),0)+gapY*(arr.length-1))/2;for(const c of arr){const cb=block(c),h=span(c);put(c,x+c.side*(b.w/2+(c.isText?45:gapX)+cb.w/2),start+h/2);start+=h+gapY}}
for(const side of [-1,1]){const arr=kids(data).filter(c=>c.side===side),total=arr.reduce((a,c)=>a+span(c),0)+gapY*(arr.length-1);let y=-total/2;for(const c of arr){const h=span(c),b=block(c);put(c,side*(rootBlock.w/2+gapX+b.w/2),y+h/2);y+=h+gapY}}return map}

function el(tag,cl,t){const e=document.createElement(tag);if(cl)e.className=cl;if(t!=null)e.textContent=t;return e}
function make(d){
const b=el(d.isText?'div':'button','tile '+(d.isText?'text-node ':'fmv-clean-focus ')+role(d));b.dataset.id=d.id;b.dataset.side=d.side;b.dataset.depth=d.depth;b.style.setProperty('--branch',d.color);
if(d.isText){populateText(b,d);nodes.append(b);els.set(d.id,b);return b}
const c=el('span','copy');fillTitle(c,d);b.append(c);const tag=importance(d);if(tag)b.dataset.priority=tag;
if(d.detail)b.dataset.hasText='true';
if(hasNext(d)&&d.depth){b.append(el('span','chev'));b.setAttribute('aria-expanded',String(open.has(d.id)))}
b.onclick=()=>{if(swallow)return;clearHighlight();selected=d.id;if(!d.depth){rootText=!rootText;render(d.id,true,rootText?d.detail?.id:null);return}if(hasNext(d)){const expanding=!open.has(d.id);expanding?open.add(d.id):open.delete(d.id);render(d.id,true,expanding&&!d.c.length?d.detail?.id:null)}else paint(current)};
nodes.append(b);els.set(d.id,b);return b}
// V10: geometry, ink growth and card emergence use a common interruptible timeline.
const clamp=v=>Math.max(0,Math.min(1,v)),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)},out=t=>1-Math.pow(1-clamp(t),3);
function ink(a,b,progress=1){
 const side=b.d.side,ax=a.x+side*a.w/2,bx=b.x-side*b.w/2,ay=a.y,by=b.y;
 const p0=[ax,ay],p1=[lerp(ax,bx,.46),ay],p2=[lerp(ax,bx,.54),by],p3=[bx,by];
 const t=clamp(progress),pt=(u,v)=>[lerp(u[0],v[0],t),lerp(u[1],v[1],t)];
 if(t<.001)return '';
 // de Casteljau split: precisely the visible prefix of the same Bezier, not a new short curve.
 const q0=pt(p0,p1),q1=pt(p1,p2),q2=pt(p2,p3),r0=pt(q0,q1),r1=pt(q1,q2),tip=pt(r0,r1);
 const sw=b.d.depth===1?4.8:b.d.isText?2.1:role(b.d)==='group'?3.5:2.8;
 const ew=b.d.depth===1?2.6:b.d.isText?1.25:1.55;
 const end=lerp(sw,ew,t),w1=lerp(sw,end,.33),w2=lerp(sw,end,.67);
 return 'M'+ax+' '+(ay-sw/2)+' C'+q0[0]+' '+(q0[1]-w1/2)+' '+r0[0]+' '+(r0[1]-w2/2)+' '+tip[0]+' '+(tip[1]-end/2)+' L'+tip[0]+' '+(tip[1]+end/2)+' C'+r0[0]+' '+(r0[1]+w2/2)+' '+q0[0]+' '+(q0[1]+w1/2)+' '+ax+' '+(ay+sw/2)+' Z'
}
function paint(map){
 for(const [id,p] of map){
 const b=els.get(id)||make(p.d),v=p.reveal??1,op=p.opacity??1,side=p.d.side;
 b.style.width=p.w+'px';b.style.height=p.h+'px';b.style.left=(p.x-p.w/2)+'px';b.style.top=(p.y-p.h/2)+'px';
 b.style.opacity=op;b.style.visibility=v<.005?'hidden':'visible';
 b.style.pointerEvents=p.d.isText||v<.85?'none':'';
 b.style.transformOrigin=role(p.d)==='overview'?'top center':side<0?'right center':'left center';
 b.style.transform=v>=.999?'none':role(p.d)==='overview'?'scaleY('+Math.max(.02,v)+')':'scale('+Math.max(.015,v)+','+lerp(.76,1,v)+')';
 b.classList.remove('selected');b.classList.toggle('search-hit',searchHits.has(id));b.classList.toggle('search-ancestor',searchAncestors.has(id));
 if(hasNext(p.d)&&p.d.depth)b.setAttribute('aria-expanded',String(open.has(id)));
 if(p.d.parent&&role(p.d)!=='overview'){
 const a=map.get(p.d.parent.id);if(!a)continue;
 let line=lines.get(id);if(!line){line=document.createElementNS(NS,'path');line.setAttribute('class','edge');line.style.setProperty('--edge-color',p.d.color);edges.append(line);lines.set(id,line)}
 line.setAttribute('d',ink(a,p,p.ink??1));line.classList.toggle('search-route',searchAncestors.has(id));line.classList.toggle('search-target-edge',searchHits.has(id));line.style.opacity=searchHits.has(id)||searchAncestors.has(id)?1:.87;
 }
 }
}
function cleanup(map){for(const [id,b] of els)if(!map.has(id)){b.remove();els.delete(id)}for(const [id,p] of lines)if(!map.has(id)){p.remove();lines.delete(id)}}
// The order of the final layout, not DOM insertion order, drives cascade.
// When retargeting mid-flight, keep the exact previous presentation geometry and ink fraction.
function motionPlan(before,next){
 const additions=[...next.values()].filter(p=>!before.has(p.d.id)||(before.get(p.d.id).reveal??1)<.999||(before.get(p.d.id).ink??1)<.999);
 const removals=[...before.values()].filter(p=>!next.has(p.d.id));
 const sort=(a,b)=>a.d.depth-b.d.depth||a.y-b.y;
 additions.sort(sort);removals.sort((a,b)=>b.d.depth-a.d.depth||b.y-a.y);
 const plans=new Map();const addStep=additions.length>1?Math.min(44,160/(additions.length-1)):0,remStep=removals.length>1?Math.min(30,110/(removals.length-1)):0;
 additions.forEach((p,i)=>plans.set(p.d.id,{enter:true,delay:i*addStep}));
 removals.forEach((p,i)=>plans.set(p.d.id,{enter:false,delay:i*remStep}));
 return {plans,duration:Math.max(330,additions.length?430+(additions.length-1)*addStep:0,removals.length?290+(removals.length-1)*remStep:0)};
}
function visual(a,b,plan,ms,isNote=false){
 const av=a?.reveal??(a?1:0),ai=a?.ink??(a?1:0),ao=a?.opacity??(a?1:0);
 if(!plan)return {reveal:1,ink:1,opacity:1};
 const t=ms-plan.delay;
 if(plan.enter){
 const edge=lerp(ai,1,out(t/235));
 // Card starts as the pen approaches the destination, never before the line has started.
 const lag=isNote?35:Math.min(155,155*(1-ai));
 const v=lerp(av,1,out((t-lag)/245)),opacity=lerp(ao,1,smooth((t-lag)/180));
 return {ink:edge,reveal:v,opacity};
 }
 const v=av*(1-smooth(t/145)),opacity=ao*(1-smooth(t/115));
 const edge=ai*(1-smooth((t-105)/175));
 return {ink:edge,reveal:v,opacity};
}
function render(anchor=null,animate=false,focusId=null){
 cancelAnimationFrame(cameraFrame);cancelAnimationFrame(animation);
 const next=calculate(),before=current,old=anchor&&before.get(anchor),target=anchor&&next.get(anchor),startPan={...pan},endPan={...pan};
 if(old&&target){endPan.x+=(old.x-target.x)*pan.z;endPan.y+=(old.y-target.y)*pan.z}
 if(focusId&&next.has(focusId)){const p=next.get(focusId),z=pan.z,w=stage.clientWidth,h=stage.clientHeight,margin=22;const left=endPan.x+(p.x-p.w/2)*z,right=endPan.x+(p.x+p.w/2)*z,top=endPan.y+(p.y-p.h/2)*z,bottom=endPan.y+(p.y+p.h/2)*z;if(right-left>w-2*margin)endPan.x=w/2-p.x*z;else if(left<margin)endPan.x+=margin-left;else if(right>w-margin)endPan.x-=right-w+margin;if(bottom-top>h-2*margin)endPan.y=h/2-p.y*z;else if(top<margin)endPan.y+=margin-top;else if(bottom>h-margin)endPan.y-=bottom-h+margin}
 if(!animate||reduced()||!before.size){current=next;pan=endPan;cleanup(next);paint(next);transform();return}
 const {plans,duration}=motionPlan(before,next),union=new Set([...before.keys(),...next.keys()]),start=performance.now();let lastT=0;
 function frame(now){
 const ms=Math.min(duration,Math.max(0,now-start)),t=out(ms/duration),m=new Map();
 for(const id of union){const a=before.get(id),b=next.get(id),p=b||a,from=a||b,to=b||a;
 // Newly born nodes are already positioned at the intended end of their ink. Existing nodes flow to new positions.
 let x=lerp(from.x,to.x,t),y=lerp(from.y,to.y,t);
 if(!b&&a.d.parent&&next.has(a.d.parent.id)&&before.has(a.d.parent.id)){
 const ap=before.get(a.d.parent.id),bp=next.get(a.d.parent.id);x=a.x+(bp.x-ap.x)*t;y=a.y+(bp.y-ap.y)*t;
 }
 m.set(id,{...p,x,y,...visual(a,b,plans.get(id),ms,role(p.d)==='overview')});
 }
 current=m;if(!gesture){pan.x+=(endPan.x-startPan.x)*(t-lastT);pan.y+=(endPan.y-startPan.y)*(t-lastT)}lastT=t;paint(m);transform();
 if(ms<duration)animation=requestAnimationFrame(frame);else{current=next;cleanup(next);paint(next);transform()}
 }
 // Draw the zero-progress frame immediately, avoiding a one-frame flash of full nodes.
 frame(start)
}

function transform(){world.style.transform='translate3d('+pan.x+'px,'+pan.y+'px,0) scale('+pan.z+')';$('scale').value=Math.round(pan.z*100)+'%'}
function bounds(map=current){let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;for(const p of map.values()){x1=Math.min(x1,p.x-p.w/2);x2=Math.max(x2,p.x+p.w/2);y1=Math.min(y1,p.y-p.h/2);y2=Math.max(y2,p.y+p.h/2)}return {x1,x2,y1,y2}}
function fit(){cancelAnimationFrame(cameraFrame);const b=bounds(calculate()),w=stage.clientWidth,h=stage.clientHeight;pan.z=Math.max(.08,Math.min(1.25,(w-28)/(b.x2-b.x1),(h-26)/(b.y2-b.y1)));pan.x=w/2-(b.x1+b.x2)/2*pan.z;pan.y=h/2-(b.y1+b.y2)/2*pan.z;transform()}
function zoomAt(z,x=stage.clientWidth/2,y=stage.clientHeight/2){cancelAnimationFrame(cameraFrame);z=Math.min(3,Math.max(.08,z));pan.x=x-(x-pan.x)*z/pan.z;pan.y=y-(y-pan.y)*z/pan.z;pan.z=z;transform()}
function clearHighlight(){searchTarget=null;searchAncestors.clear();searchHits.clear();cancelAnimationFrame(cameraFrame);searchSeq++;paint(current)}
function setHighlight(d){searchTarget=d.id;searchAncestors=new Set();searchHits=new Set([d.id]);if(d.detail)searchHits.add(d.detail.id);let p=d.parent;while(p){searchAncestors.add(p.id);p=p.parent}}
function focusSearch(d){cancelAnimationFrame(cameraFrame);const item=current.get(d.id),target=d.detail&&current.get(d.detail.id);if(!item)return;
const w=stage.clientWidth,h=stage.clientHeight,margin=24,usableH=Math.max(70,h-62);
let x1=item.x-item.w/2,x2=item.x+item.w/2,y1=item.y-item.h/2,y2=item.y+item.h/2;
if(target){x1=Math.min(x1,target.x-target.w/2);x2=Math.max(x2,target.x+target.w/2);y1=Math.min(y1,target.y-target.h/2);y2=Math.max(y2,target.y+target.h/2)}
let z=Math.max(.08,Math.min(1.2,(w-2*margin)/(x2-x1),usableH/(y2-y1)));let cx=(x1+x2)/2,cy=(y1+y2)/2;
if(target&&z<.78){z=Math.max(.08,Math.min(1.1,(w-2*margin)/target.w,usableH/target.h));cx=target.x;cy=target.y}
const from={...pan},to={z,x:w/2-cx*z,y:Math.max(35,(h-35)/2)-cy*z},start=performance.now();
function arrive(){for(const id of searchHits){const b=els.get(id);if(b&&!reduced()){b.classList.remove('hit-arrive');void b.offsetWidth;b.classList.add('hit-arrive')}}}
if(reduced()){pan=to;transform();arrive();return}function tick(now){const p=Math.min(1,(now-start)/460),t=1-Math.pow(1-p,3);pan={x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,z:from.z+(to.z-from.z)*t};transform();if(p<1)cameraFrame=requestAnimationFrame(tick);else arrive()}cameraFrame=requestAnimationFrame(tick)}
function reveal(d){let p=d.parent;while(p){open.add(p.id);p=p.parent}if(d.depth&&hasNext(d))open.add(d.id);else if(!d.depth)rootText=true;selected=d.id;setHighlight(d);render();const seq=++searchSeq;requestAnimationFrame(()=>{if(seq===searchSeq)focusSearch(d)})}
$('reset').onclick=()=>{clearSearch(false);open.clear();open.add('root');rootText=false;selected=null;render();fit()};$('all').onclick=()=>{clearHighlight();index.forEach(d=>{if(hasNext(d))open.add(d.id)});rootText=true;render();fit()};$('fit').onclick=fit;$('plus').onclick=()=>zoomAt(pan.z*1.2);$('minus').onclick=()=>zoomAt(pan.z/1.2);$('theme').onclick=()=>document.body.classList.toggle('dark');
const query=$('query'),results=$('results'),status=$('searchcount'),clearBtn=$('clearsearch');
let matches=[];
function hideResults(){results.hidden=true;query.setAttribute('aria-expanded','false')}
function clearSearch(focus=true){query.value='';matches=[];results.replaceChildren();hideResults();status.textContent='';clearBtn.hidden=true;clearHighlight();if(focus)query.focus()}
function matchPage(d,q){if(isPracticeSupplement)return false;const m=q.match(/^(?:p\.?\s*|第\s*)?(\d+)(?:\s*页)?$/i);if(!m)return false;const page=Number(m[1]);return d.p.split(/[、,，]/).some(part=>{const a=part.match(/\d+/g);return a&&page>=Number(a[0])&&page<=Number(a[a.length-1])})}
function markText(parent,t,q){const start=t.toLowerCase().indexOf(q);if(start<0){parent.textContent=t;return}parent.append(document.createTextNode(t.slice(0,start)),el('mark','',t.slice(start,start+q.length)),document.createTextNode(t.slice(start+q.length)))}
function search(){const q=query.value.trim().toLowerCase();results.replaceChildren();clearBtn.hidden=!query.value&&!searchTarget;matches=[];if(!q){hideResults();status.textContent='';return}
matches=[...index.values()].map(d=>{const t=d.t.toLowerCase(),desc=d.d.toLowerCase();return {d,score:t===q?5:t.startsWith(q)?4:t.includes(q)?3:(desc.includes(q)||(isPracticeSupplement&&d.p.includes(q)))?2:matchPage(d,q)?1:0}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.d);
status.textContent=matches.length+' 项结果';results.hidden=false;query.setAttribute('aria-expanded','true');if(!matches.length){results.append(el('span','empty','未找到匹配知识点'));return}
matches.forEach(d=>{const b=el('button','fmv-press fmv-clean-focus');b.style.setProperty('--result-branch',d.color);const t=el('strong');markText(t,d.t,q);b.append(t,el('small','',(d.parent?.t||'第三章')+' · '+pageRef(d)));b.onclick=()=>choose(d);results.append(b)});results.scrollLeft=0}
function choose(d){hideResults();query.blur();status.textContent='已定位 · '+d.t;clearBtn.hidden=false;reveal(d)}
query.addEventListener('input',()=>{clearHighlight();search()});query.addEventListener('focus',()=>{if(query.value.trim())search()});query.addEventListener('keydown',e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();choose(matches[0])}if(e.key==='Escape'){hideResults();query.blur()}});clearBtn.onclick=()=>clearSearch();document.addEventListener('keydown',e=>{if(e.key==='Escape')hideResults()});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.searchbar')&&!results.hidden)hideResults()});

function local(e){const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
function begin(){const pts=[...pointers.values()];if(pts.length===1){gesture={kind:'drag',p:pts[0],x:pan.x,y:pan.y}}else if(pts.length>=2){const a=pts[0],b=pts[1],x=(a.x+b.x)/2,y=(a.y+b.y)/2;gesture={kind:'pinch',dist:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),z:pan.z,wx:(x-pan.x)/pan.z,wy:(y-pan.y)/pan.z};swallow=true}}
stage.addEventListener('pointerdown',e=>{if(e.target.closest('.hud,.results'))return;if(e.pointerType==='mouse'&&e.button!==0)return;cancelAnimationFrame(cameraFrame);searchSeq++;if(pointers.size===0)swallow=false;pointers.set(e.pointerId,local(e));begin()});stage.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,local(e));const pts=[...pointers.values()];if(!gesture)return;if(gesture.kind==='drag'&&pts.length===1){const p=pts[0],dx=p.x-gesture.p.x,dy=p.y-gesture.p.y;if(Math.hypot(dx,dy)>5||swallow){swallow=true;stage.classList.add('drag');if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);pan.x=gesture.x+dx;pan.y=gesture.y+dy;transform()}}else if(gesture.kind==='pinch'&&pts.length>=2){const a=pts[0],b=pts[1],x=(a.x+b.x)/2,y=(a.y+b.y)/2;pan.z=Math.max(.08,Math.min(3,gesture.z*Math.hypot(a.x-b.x,a.y-b.y)/gesture.dist));pan.x=x-gesture.wx*pan.z;pan.y=y-gesture.wy*pan.z;transform()}});
function end(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(pointers.size)begin();else{gesture=null;stage.classList.remove('drag')}}window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);stage.addEventListener('wheel',e=>{if(e.target.closest('.results,.hud'))return;e.preventDefault();const p=local(e);zoomAt(pan.z*Math.exp(-e.deltaY*.0015),p.x,p.y)},{passive:false});
let prevW=0,prevH=0;new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!prevW||Math.abs(w-prevW)>150)fit();else{pan.x+=(w-prevW)/2;pan.y+=(h-prevH)/2;transform()}prevW=w;prevH=h}).observe(stage);render();fit();
