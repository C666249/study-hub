/* Reusable message actions. Pointer hold, no system context menu, no automatic resend. */
(function(root){
'use strict';
let activeMenu=null;
const escape=e=>e?.closest?.('button,a,input,textarea,select,[contenteditable=true]');
function close(){if(!activeMenu)return;const m=activeMenu;activeMenu=null;m.layer.classList.remove('shown');m.layer.inert=true;m.layer.style.pointerEvents='none';setTimeout(()=>m.layer.remove(),m.layer.classList.contains('has-jump')?360:320)}
function svg(path){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',path);s.append(p);return s}
function notice(text){const e=document.createElement('div');e.className='chat-action-notice';e.textContent=text;document.body.append(e);setTimeout(()=>e.remove(),1600)}
async function copy(text){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true}}catch(_){}
 const area=document.createElement('textarea');area.value=text;area.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';area.readOnly=true;document.body.append(area);area.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}area.remove();return ok
}
function open(bubble,opts){
 close();const text=String(opts.text||'');if(!text.trim())return;
 const layer=document.createElement('div');layer.className='chat-action-layer';const box=document.createElement('div');box.className='chat-action-menu';if(bubble.closest('.agent-dark'))box.classList.add('is-dark');box.setAttribute('role','group');box.setAttribute('aria-label','消息操作');layer.append(box);
 const make=(label,path,fn)=>{const b=document.createElement('button');b.type='button';b.append(svg(path),document.createTextNode(label));b.onclick=()=>{close();fn()};box.append(b)};
 if(opts.jump){layer.classList.add('has-jump');make('跳转','M13 4.5h6.5V11 M19.5 4.5 9.5 14.5 M10 5.5H6.3Q4.5 5.5 4.5 7.3v10.4q0 1.8 1.8 1.8h10.4q1.8 0 1.8-1.8V14',async()=>{try{const result=await opts.jump();if(result!==true)notice(typeof result==='string'?result:'暂时无法定位此题')}catch(_){notice('暂时无法定位此题')}})}
 make('复制','M8 8h12v12H8z M16 8V4H4v12h4',async()=>notice(await copy(text)?'已复制':'复制失败，请检查浏览器权限'));
 if(opts.edit)make('编辑','M4 20h4L20 8l-4-4L4 16z M14 6l4 4',()=>opts.edit(text));
 document.body.append(layer);
 const rect=bubble.getBoundingClientRect(),b={width:box.offsetWidth,height:box.offsetHeight},vv=root.visualViewport,left=vv?.offsetLeft||0,top=vv?.offsetTop||0,width=vv?.width||innerWidth,height=vv?.height||innerHeight;
 const above=rect.top-top>b.height+12;
 box.style.left=Math.max(left+8,Math.min(left+width-b.width-8,opts.edit?rect.right-b.width:rect.left+(rect.width-b.width)/2))+'px';
 box.style.top=Math.max(top+8,Math.min(top+height-b.height-8,above?rect.top-b.height-8:rect.bottom+8))+'px';
 box.style.setProperty('--chat-action-rise',above?'8px':'-8px');
 box.style.setProperty('--chat-action-origin',above?'bottom':'top');
 layer.onclick=e=>{if(e.target===layer)close()};activeMenu={layer};
 // Commit the collapsed style first, then start the transition in the same task.
 // Avoid relying on a second animation frame (which a background WebView may throttle).
 void box.offsetWidth;layer.classList.add('shown');
}
function bind(container,{selector,resolve,onEdit,onJump,allowNativeSelection=false}){
 if(!container||container.dataset.chatActionsBound)return;container.dataset.chatActionsBound='1';let hold=null,timer=0,fired=false;
 const stop=()=>{clearTimeout(timer);timer=0;hold=null};
 const find=e=>{const b=e.target.closest?.(selector);return b&&container.contains(b)&&!escape(e.target)&&!(allowNativeSelection&&e.target.closest('.map-agent-msg.is-ai > .map-agent-copy'))?b:null};
 function invoke(b){const v=resolve(b);if(!v||!v.text)return;open(b,{text:v.text,edit:v.role==='user'&&onEdit?text=>onEdit(text,b):null,jump:v.role==='user'&&v.canJump&&onJump?()=>onJump(v.context,b):null});fired=true}
 container.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary){stop();return}stop();fired=false;const b=find(e);if(!b)return;hold={id:e.pointerId,x:e.clientX,y:e.clientY,b};timer=setTimeout(()=>{if(hold&&hold.b.isConnected){invoke(hold.b);stop()}},500)});
 container.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)stop()});
 for(const type of ['pointerup','pointercancel','pointerleave','scroll'])container.addEventListener(type,stop,{passive:true});
 container.addEventListener('contextmenu',e=>{const b=find(e);if(!b)return;e.preventDefault();if(!fired||!activeMenu){stop();invoke(b)}});
 container.addEventListener('click',e=>{if(fired){e.preventDefault();e.stopImmediatePropagation();fired=false}},true);
 container.addEventListener('keydown',e=>{if(e.key==='Escape'){close();return}if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){const b=find(e);if(b){e.preventDefault();invoke(b)}}});
}
// Custom, character-precise selection. No browser Selection API is used for the visual state.
function bindSelection(container,{toolbar,buttonCopy,buttonQuote,resolve,onQuote,enabled}){
 const overlay=document.createElement('div');overlay.className='agent-text-selection-layer';overlay.hidden=true;
 const ink=document.createElement('div');ink.className='agent-text-selection-ink';overlay.append(ink);
 const handle=(name)=>{const e=document.createElement('button');e.type='button';e.className='agent-text-selection-handle '+name;e.setAttribute('aria-label',name==='start'?'拖动选区起点':'拖动选区终点');e.append(document.createElement('span'));overlay.append(e);return e};
 const left=handle('start'),right=handle('end');
 document.body.append(overlay);overlay.append(toolbar);toolbar.hidden=false;
 let current=null,hold=null,holdTimer=0,drag=null,raf=0,last=null;
 const skip=e=>e?.closest?.('a,button,input,textarea,select,svg,.agent-rich-artifact,.agent-rich-code,.fmv-output-viewport');
 const body=n=>{const e=n?.nodeType===1?n:n?.parentElement;const b=e?.closest('.map-agent-msg.is-ai > .map-agent-copy');return b&&container.contains(b)&&resolve(b)&&!skip(e)?b:null};
 function map(b){
  const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeValue&&n.parentElement&&!skip(n.parentElement)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  const rows=[];let text='',previous=null;
  while(w.nextNode()){
   const node=w.currentNode;if(!node.length)continue;const g=document.createRange();g.selectNodeContents(node);if(![...g.getClientRects()].some(r=>r.width>.25&&r.height>.25))continue;
   const block=node.parentElement.closest('p,li,blockquote,h1,h2,h3,h4,td,th,pre')||b;
   if(previous&&block!==previous)text+='\n';
   rows.push({node,block,start:text.length,end:text.length+node.length});text+=node.data;previous=block;
  }
  return {rows,text}
 }
 // Fallback segmentation for WebViews missing Intl.Segmenter. It keeps
 // combining marks, variation selectors, emoji modifiers, ZWJ and flag pairs.
 function boundaries(text){
  if(typeof Intl.Segmenter==='function'){const a=[...new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text)].map(v=>v.index);a.push(text.length);return a}
  const out=[0];let index=0,join=false,flags=0;
  for(const c of text){const cp=c.codePointAt(0),flag=cp>=0x1f1e6&&cp<=0x1f1ff,ext=/\p{Mark}/u.test(c)||cp===0xfe0f||cp===0xfe0e||(cp>=0x1f3fb&&cp<=0x1f3ff),zwj=cp===0x200d;if(index&&!ext&&!join&&!zwj&&!(flag&&flags%2===1))out.push(index);join=zwj;flags=flag?flags+1:0;index+=c.length}
  if(out.at(-1)!==text.length)out.push(text.length);return out
 }
 function snap(c,i){i=Math.max(0,Math.min(c.text.length,i));const edges=c.edges||(c.edges=boundaries(c.text));let prev=0;for(const at of edges){if(at>=i)return i-prev<=at-i?prev:at;prev=at}return c.text.length}
 function fromPoint(c,x,y,skipCaret=false){
  const p=document.caretRangeFromPoint?.(x,y),pos=p?{offsetNode:p.startContainer,offset:p.startOffset}:document.caretPositionFromPoint?.(x,y);
  let row=c.rows.find(r=>r.node===pos?.offsetNode);
  if(row&&!skipCaret)return snap(c,row.start+pos.offset);
  // Pointer between paragraphs, beyond an edge or over a neighbouring reply.
  // Select the nearest actual glyph in this reply; never another message.
  let nearest=null,best=Infinity;const range=document.createRange();
  for(const r of c.rows){
   range.selectNodeContents(r.node);for(const rect of range.getClientRects()){
    const clip=container.getBoundingClientRect();if(rect.bottom<=clip.top||rect.top>=clip.bottom||rect.right<=clip.left||rect.left>=clip.right)continue;const dy=y<rect.top?rect.top-y:y>rect.bottom?y-rect.bottom:0,dx=x<rect.left?rect.left-x:x>rect.right?x-rect.right:0;
    const d=dy*dy*4+dx*dx;if(d<best){nearest=r;best=d}
   }
  }
  if(!nearest)return y<container.getBoundingClientRect().top?0:c.text.length;
  let at=nearest.start;best=Infinity;
  for(let i=0;i<=nearest.node.length;i++){
   range.setStart(nearest.node,i);range.collapse(true);const rect=range.getBoundingClientRect();if(!rect.height)continue;
   const dy=y<rect.top?rect.top-y:y>rect.bottom?y-rect.bottom:0,d=dy*dy*4+(rect.left-x)**2;
   if(d<best){best=d;at=nearest.start+i}
  }
  return snap(c,at)
 }
 function stopHold(){clearTimeout(holdTimer);holdTimer=0;hold=null}
 function releaseDrag(){drag=null;last=null;if(raf)cancelAnimationFrame(raf);raf=0}
 function clear(){stopHold();releaseDrag();current=null;overlay.hidden=true;ink.replaceChildren();left.hidden=right.hidden=true;toolbar.hidden=true}
 function words(c,i){
  let right=Math.max(0,Math.min(c.text.length-1,i));
  // The map inserts a logical newline between DOM blocks; it has no glyph.
  // A caret at the real end of a paragraph must select its last real grapheme,
  // never that separator (old WebView reported offset 8 for the final glyph).
  if(!c.rows.some(r=>right>=r.start&&right<r.end)){const preceding=c.rows.findLast?c.rows.findLast(r=>r.end<=right):c.rows.slice().reverse().find(r=>r.end<=right);const next=c.rows.find(r=>r.start>right);right=preceding?preceding.end-1:(next?.start??right)}
  let start=right,end=right+1;
  if(typeof Intl.Segmenter==='function'){const segment=new Intl.Segmenter('zh',{granularity:'word'}).segment(c.text).containing(right);if(segment){start=segment.index;end=segment.index+segment.segment.length}}
  else {while(start>0&&/[A-Za-z0-9]/.test(c.text[start-1])&&/[A-Za-z0-9]/.test(c.text[start]))start--;while(end<c.text.length&&/[A-Za-z0-9]/.test(c.text[end])&&/[A-Za-z0-9]/.test(c.text[right]))end++}
  const edges=c.edges||(c.edges=boundaries(c.text));start=edges.filter(v=>v<=start).at(-1)??0;end=edges.find(v=>v>=end)??c.text.length;
  if(end<=start){const pos=edges.indexOf(start);if(pos>0)start=edges[pos-1];else end=edges[1]??0}
  return [start,end]
 }
 function start(b,x,y){
  const c=map(b);if(!c.text.trim()||!enabled())return;
  const i=fromPoint(c,x,y),[lo,hi]=words(c,i);current={...c,body:b,lo,hi,origin:resolve(b)};
  overlay.classList.toggle('is-dark',!!b.closest('.map-agent-host.agent-dark')||document.body.classList.contains('dark'));
  overlay.hidden=false;paint();if(toolbar.hidden){const [a,z]=words(current,fromPoint(current,x,y,true));current.lo=a;current.hi=z;paint();}if(toolbar.hidden){clear();}
 }
 function rectAt(c,offset,end=false){
  let r=c.rows.find(r=>end?offset>r.start&&offset<=r.end:offset>=r.start&&offset<r.end);
  if(!r)r=end?c.rows.slice().reverse().find(r=>r.end<=offset):c.rows.find(r=>r.start>=offset);
  if(!r)return null;
  const i=Math.max(0,Math.min(r.node.length,offset-r.start)),range=document.createRange();range.setStart(r.node,i);range.collapse(true);return range.getBoundingClientRect()
 }
 function paint(){
  const c=current;if(!c||!c.body.isConnected||!enabled()){clear();return}
  const clip=container.getBoundingClientRect(),rects=[],range=document.createRange(),lines=[];
  const blockHeights=new Map();
  for(const r of c.rows){
   const a=Math.max(c.lo,r.start),z=Math.min(c.hi,r.end);if(a>=z)continue;
   range.setStart(r.node,a-r.start);range.setEnd(r.node,z-r.start);
   let lh=blockHeights.get(r.block);if(!lh){const style=getComputedStyle(r.block);lh=parseFloat(style.lineHeight)||parseFloat(style.fontSize)*1.2;blockHeights.set(r.block,lh)}
   for(const rect of range.getClientRects()){
    if(rect.width<.3||rect.height<.3)continue;
    const cy=(rect.top+rect.bottom)/2,half=Math.max(rect.height,lh)/2;
    // Merge only fragments on the same visual line in the same semantic block.
    let line=lines.find(x=>x.block===r.block&&Math.abs(x.cy-cy)<Math.max(3,lh*.34));
    if(!line){line={block:r.block,cy,t:cy-half,bb:cy+half,spans:[]};lines.push(line)}
    else {line.t=Math.min(line.t,cy-half);line.bb=Math.max(line.bb,cy+half)}
    line.spans.push([rect.left,rect.right]);
   }
  }
  lines.sort((a,b)=>a.t-b.t);
  // Two wrapped lines in a paragraph meet exactly at the visual line boundary.
  // Distinct paragraphs remain separate and keep their normal vertical space.
  for(let i=1;i<lines.length;i++){
   const a=lines[i-1],b=lines[i];
   if(a.block===b.block&&b.t-a.bb<3&&b.t-a.bb>-Math.max(5,(a.bb-a.t)*.4)){const seam=(a.bb+b.t)/2;a.bb=seam;b.t=seam}
  }
  for(const line of lines){
   const spans=line.spans.sort((a,b)=>a[0]-b[0]),merged=[];
   for(const span of spans){const last=merged.at(-1);if(last&&span[0]<=last[1]+.7)last[1]=Math.max(last[1],span[1]);else merged.push(span.slice())}
   for(const [x,y] of merged){const l=Math.max(clip.left,x),t=Math.max(clip.top,line.t),rr=Math.min(clip.right,y),bb=Math.min(clip.bottom,line.bb);if(rr-l>.3&&bb-t>.3)rects.push({l,t,rr,bb})}
  }
  const fragment=document.createDocumentFragment();
  for(const r of rects){const e=document.createElement('i');e.className='agent-text-selection-mark';Object.assign(e.style,{left:r.l+'px',top:r.t+'px',width:r.rr-r.l+'px',height:r.bb-r.t+'px'});fragment.append(e)}
  ink.replaceChildren(fragment);
  for(const [e,rect] of [[left,rectAt(c,c.lo)],[right,rectAt(c,c.hi,true)]]){
   const shown=rect&&rect.height&&rect.top>=clip.top-1&&rect.bottom<=clip.bottom+1&&rect.left>=clip.left-1&&rect.left<=clip.right+1;
   // During drag keep the captured DOM button mounted even when endpoint leaves view.
   e.hidden=!shown&&drag?.element!==e;
   if(rect){
    const line=lines.find(x=>(rect.top+rect.bottom)/2>=x.t-.5&&(rect.top+rect.bottom)/2<=x.bb+.5),edge=line?.bb??rect.bottom;
    const flip=edge+34>clip.bottom-2;
    e.classList.toggle('is-flipped',flip);
    e.style.left=Math.max(clip.left,Math.min(clip.right,rect.left))+'px';
    // Keep touchable handles inside the transcript rather than over composer actions.
    const top=flip?(line?.t??rect.top)-12:edge;
    e.style.top=Math.max(clip.top,Math.min(clip.bottom-35,top))+'px'
   }
  }
  overlay.dataset.geometry=JSON.stringify({lo:c.lo,hi:c.hi,length:c.text.length,rects:rects.length});toolbar.hidden=!!drag||!rects.length;
  if(!toolbar.hidden){
   let top=Math.min(...rects.map(r=>r.t))-toolbar.offsetHeight-12;
   if(top<clip.top+5)top=Math.max(...rects.map(r=>r.bb))+30;
   if(top+toolbar.offsetHeight>clip.bottom-6)top=clip.bottom-toolbar.offsetHeight-6;
   const center=(Math.min(...rects.map(r=>r.l))+Math.max(...rects.map(r=>r.rr)))/2;
   toolbar.style.left=Math.max(clip.left+6,Math.min(clip.right-toolbar.offsetWidth-6,center-toolbar.offsetWidth/2))+'px';toolbar.style.top=Math.max(clip.top+4,top)+'px';
  }
 }
 function move(x,y){
  if(!current||!drag)return;
  last={x,y};const clip=container.getBoundingClientRect(),focus=fromPoint(current,Math.max(clip.left+2,Math.min(clip.right-2,x)),Math.max(clip.top+2,Math.min(clip.bottom-2,y)));
  let lo=Math.min(drag.fixed,focus),hi=Math.max(drag.fixed,focus);
  if(lo===hi){if(focus<current.text.length)hi=snap(current,focus+1);else lo=snap(current,focus-1)}
  if(lo!==hi){current.lo=lo;current.hi=hi;paint()}
  if(!raf)raf=requestAnimationFrame(autoScroll)
 }
 function autoScroll(){
  raf=0;if(!current||!drag||!last)return;
  const box=container.getBoundingClientRect(),margin=29,dy=last.y<box.top+margin?-Math.min(18,(box.top+margin-last.y)*.33):last.y>box.bottom-margin?Math.min(18,(last.y-box.bottom+margin)*.33):0;
  if(dy){const old=container.scrollTop;container.scrollTop+=dy;if(old!==container.scrollTop)move(last.x,last.y)}
  if(!raf&&drag)raf=requestAnimationFrame(autoScroll)
 }
 // Track the actual touch separately: Android WebView may send pointercancel
 // for a stationary native long press before its contextmenu, with touch still down.
 let touch=null, cancelledTouch=null, lastTouch=-1000;
 function arm(b,x,y,id){if(current)clear();stopHold();hold={id,x,y,b};holdTimer=setTimeout(()=>{if(hold?.b.isConnected){const h=hold;stopHold();start(h.b,h.x,h.y)}},470)}
 container.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.isPrimary===false||!enabled())return;
  const b=body(e.target);if(!b){if(current)clear();return}
  if(e.pointerType==='touch'&&touch)return;
  arm(b,e.clientX,e.clientY,e.pointerId)
 },{passive:true});
 container.addEventListener('pointermove',e=>{if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)stopHold()},{passive:true});
 for(const event of ['pointerup','pointercancel','pointerleave'])container.addEventListener(event,e=>{if(e.pointerType==='touch'&&touch)return;stopHold()},{passive:true});
 container.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||!enabled()){touch=null;stopHold();return}
  const t=e.touches[0],b=body(e.target);if(!b){touch=null;stopHold();return}
  cancelledTouch=null;touch={id:t.identifier,x:t.clientX,y:t.clientY,b,moved:false,started:performance.now()};
  lastTouch=performance.now();
  // Pointer Events is primary. Only arm the fallback when there was no usable pointer hold.
  if(!hold||hold.b!==b)arm(b,t.clientX,t.clientY,'touch:'+t.identifier)
 },{passive:true});
 container.addEventListener('touchmove',e=>{
  if(!touch)return;const t=[...e.touches].find(x=>x.identifier===touch.id);
  if(e.touches.length!==1||!t||Math.hypot(t.clientX-touch.x,t.clientY-touch.y)>9){touch.moved=true;stopHold()}
 },{passive:true});
 for(const kind of ['touchend','touchcancel'])container.addEventListener(kind,e=>{
  if(touch&&[...e.changedTouches].some(t=>t.identifier===touch.id)){lastTouch=performance.now();cancelledTouch=kind==='touchcancel'&&!touch.moved?{...touch,at:lastTouch}:null;touch=null;stopHold()}
 },{passive:true});
 container.addEventListener('contextmenu',e=>{const b=body(e.target);if(!b)return;e.preventDefault();
  if(current||!enabled())return;
  if(touch){if(!touch.moved&&touch.b===b){const t=touch;stopHold();start(b,t.x,t.y)}}
  else if(hold){const h=hold;stopHold();start(h.b,h.x,h.y)}
  else if(cancelledTouch?.b===b&&performance.now()-cancelledTouch.at<600){const t=cancelledTouch;cancelledTouch=null;start(b,t.x,t.y)}
  else if(performance.now()-lastTouch>900)start(b,e.clientX,e.clientY)
 });
 for(const e of [left,right]){
  e.addEventListener('pointerdown',event=>{if(!current||!event.isPrimary)return;event.preventDefault();event.stopPropagation();stopHold();drag={id:event.pointerId,element:e,fixed:e===left?current.hi:current.lo,flipped:e.classList.contains('is-flipped')};e.setPointerCapture(event.pointerId);last={x:event.clientX,y:event.clientY};toolbar.hidden=true});
  e.addEventListener('pointermove',event=>{if(drag?.id!==event.pointerId)return;event.preventDefault();move(event.clientX,event.clientY+(drag.flipped?12:-12))});
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])e.addEventListener(kind,event=>{if(drag?.id!==event.pointerId)return;releaseDrag();paint()})
 }
 document.addEventListener('pointerdown',e=>{if(current&&!overlay.contains(e.target)&&!container.contains(e.target))clear()},{passive:true});
 container.addEventListener('scroll',()=>{if(touch)touch.moved=true;cancelledTouch=null;if(hold)stopHold();if(current)paint()},{passive:true});
 root.addEventListener('resize',()=>{if(current)paint()},{passive:true});
 root.visualViewport?.addEventListener('resize',()=>{if(current)paint()},{passive:true});
 // Do not depend on WebView synthesizing a click after cancelled pointerdown.
 const nativeWebView=/StudyHubAndroid\/|; wv\)/i.test(navigator.userAgent);
 let actionTouch=null;
 toolbar.addEventListener('pointerdown',e=>e.preventDefault());
 for(const b of [buttonQuote,buttonCopy]){
 b.addEventListener('pointerdown',e=>{if(!nativeWebView||e.pointerType!=='touch')return;actionTouch={id:e.pointerId,x:e.clientX,y:e.clientY,b};e.preventDefault()});
 b.addEventListener('pointerup',e=>{const t=actionTouch;actionTouch=null;if(t?.id!==e.pointerId||t.b!==b)return;const r=b.getBoundingClientRect();if(Math.hypot(e.clientX-t.x,e.clientY-t.y)<=9&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){e.preventDefault();b.click()}});
 b.addEventListener('pointercancel',()=>{actionTouch=null});
 }
 function selected(){return current?.text.slice(current.lo,current.hi)||''}
 buttonCopy.onclick=async()=>{const value=selected();if(!value.trim())return;clear();const ok=await copy(value);notice(ok?'已复制':'复制失败，请检查浏览器权限')};
 buttonQuote.onclick=()=>{const text=selected();if(!text.trim())return;if(text.length>6000){notice('请选择不超过 6000 字的片段');return}onQuote({text,origin:current.origin});clear()};
 return {clear,hasSelection:()=>!!current};
}
root.StudyHubChatActions=Object.freeze({bind,close,bindSelection});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeMenu){e.preventDefault();e.stopImmediatePropagation();close()}},true);
let viewport=[root.innerWidth,root.innerHeight,root.visualViewport?.width,root.visualViewport?.height];
function viewportChanged(){const next=[root.innerWidth,root.innerHeight,root.visualViewport?.width,root.visualViewport?.height];if(next.some((v,i)=>v!==viewport[i])){viewport=next;close()}}
root.addEventListener('resize',viewportChanged,{passive:true});root.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});
})(globalThis);
