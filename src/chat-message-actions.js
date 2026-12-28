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
function bind(container,{selector,resolve,onEdit,onJump}){
 if(!container||container.dataset.chatActionsBound)return;container.dataset.chatActionsBound='1';let hold=null,timer=0,fired=false;
 const stop=()=>{clearTimeout(timer);timer=0;hold=null};
 const find=e=>{const b=e.target.closest?.(selector);return b&&container.contains(b)&&!escape(e.target)?b:null};
 function invoke(b){const v=resolve(b);if(!v||!v.text)return;open(b,{text:v.text,edit:v.role==='user'&&onEdit?text=>onEdit(text,b):null,jump:v.role==='user'&&v.canJump&&onJump?()=>onJump(v.context,b):null});fired=true}
 container.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary){stop();return}stop();fired=false;const b=find(e);if(!b)return;hold={id:e.pointerId,x:e.clientX,y:e.clientY,b};timer=setTimeout(()=>{if(hold&&hold.b.isConnected){invoke(hold.b);stop()}},500)});
 container.addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)stop()});
 for(const type of ['pointerup','pointercancel','pointerleave','scroll'])container.addEventListener(type,stop,{passive:true});
 container.addEventListener('contextmenu',e=>{const b=find(e);if(!b)return;e.preventDefault();if(!fired||!activeMenu){stop();invoke(b)}});
 container.addEventListener('click',e=>{if(fired){e.preventDefault();e.stopImmediatePropagation();fired=false}},true);
 container.addEventListener('keydown',e=>{if(e.key==='Escape'){close();return}if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){const b=find(e);if(b){e.preventDefault();invoke(b)}}});
}
root.StudyHubChatActions=Object.freeze({bind,close});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeMenu){e.preventDefault();e.stopImmediatePropagation();close()}},true);
let viewport=[root.innerWidth,root.innerHeight,root.visualViewport?.width,root.visualViewport?.height];
function viewportChanged(){const next=[root.innerWidth,root.innerHeight,root.visualViewport?.width,root.visualViewport?.height];if(next.some((v,i)=>v!==viewport[i])){viewport=next;close()}}
root.addEventListener('resize',viewportChanged,{passive:true});root.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});
})(globalThis);
