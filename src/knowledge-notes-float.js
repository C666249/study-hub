/* FMV: floating notebook is a retained presentation object, not a new page.
   Native single-pointer scrolling and pinch zoom keep priority outside a positively
   recognized, parallel two-finger downward gesture. */
(()=>{
'use strict';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function create({canOpen,requestOpen,requestClose,mount,unmount}){
 let root=null,panel=null,host=null,backdrop=null,phase='closed',timer=0,raf=0,previousFocus=null,locked=[];
 let gesture=null,first=null,singleSeen=false,suppressUntil=0;
 const eligible=target=>target instanceof Element&&!target.closest('input,textarea,select,[contenteditable],a[href],.option-image-zoom,.content-image,.sh-note-scrim,.map-agent-host,#ai-chat-panel,#image-viewer,#qnav-overlay,.sh-note-floating-overlay,[role=dialog]')&&canOpen();
 const point=t=>({id:t.identifier,x:t.clientX,y:t.clientY});
 function setViewport(){
  if(!root)return;
  const v=window.visualViewport, h=v?.height||innerHeight;
  root.style.setProperty('--note-float-vh',h+'px');
  root.style.setProperty('--note-float-top',(v?.offsetTop||0)+'px');
  root.style.setProperty('--note-float-vw',(v?.width||innerWidth)+'px');
  root.style.setProperty('--note-float-right',Math.max(0,innerWidth-(v?.offsetLeft||0)-(v?.width||innerWidth))+'px');
 }
 function lock(){
  // Inert underlying controls without removing or repainting the quiz tree.
  locked=[...document.querySelectorAll('#app,#hub-tabs,#subject-rail')].map(e=>[e,e.inert]);
  locked.forEach(([e])=>{e.inert=true;});
 }
 function unlock(){locked.forEach(([e,v])=>{if(e.isConnected)e.inert=v;});locked=[];}
 function finish(restoreFocus=true){
  clearTimeout(timer);cancelAnimationFrame(raf);timer=raf=0;
  if(!root)return;unmount();root.remove();root=panel=host=backdrop=null;phase='closed';unlock();
  if(restoreFocus&&previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus?.({preventScroll:true});
  previousFocus=null;
 }
 function close(instant=false){
  if(!root)return false;
  clearTimeout(timer);cancelAnimationFrame(raf);timer=raf=0;phase='closing';
  root.classList.remove('is-open');root.dataset.state='closing';panel.inert=true;
  if(instant||reduced()){finish(!instant);return true;}
  timer=setTimeout(()=>{if(phase==='closing')finish();},280);return true;
 }
 function open(options={}){
  if(phase==='open')return false;
  if(root){clearTimeout(timer);timer=0;phase='open';root.dataset.state='open';panel.inert=false;root.classList.add('is-open');return true;}
  previousFocus=document.activeElement; if(previousFocus?.matches?.('input,textarea,[contenteditable]'))previousFocus.blur();
  root=document.createElement('div');root.className='sh-note-floating-overlay';root.dataset.state='opening';
  backdrop=document.createElement('div');backdrop.className='sh-note-floating-backdrop';backdrop.setAttribute('aria-hidden','true');
  backdrop.addEventListener('click',()=>requestClose());root.append(backdrop);
  panel=document.createElement('section');panel.className='sh-note-floating-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','知识笔记浮窗');
  host=document.createElement('div');host.className='sh-note-floating-host';panel.append(host);root.append(panel);document.body.append(root);
  setViewport();lock();phase='open';mount(host,options);
  panel.addEventListener('transitionend',e=>{if(e.target!==panel||e.propertyName!=='transform')return;if(phase==='closing')finish();});
  // Retarget from presentation state, never replace the paper surface during motion.
  if(reduced()){root.dataset.state='open';root.classList.add('is-open');}
  else{const node=root;requestAnimationFrame(()=>{if(root===node&&phase==='open'){root.dataset.state='open';root.classList.add('is-open');}});}
  if(options.keyboard)raf=requestAnimationFrame(()=>{if(phase==='open')panel.querySelector('.sh-note-back')?.focus({preventScroll:true});});
  // A notebook nested photo sheet has its own focus and Escape handling.
  root.addEventListener('keydown',e=>{
   if(!panel||panel.querySelector('.sh-notebook')?.inert)return;
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();requestClose();return;}
   if(e.key!=='Tab')return;
   const nodes=[...panel.querySelectorAll('button,input,textarea,summary,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length&&!n.closest('[inert]')&&(!n.closest('details:not([open])')||n.closest('details:not([open])').querySelector(':scope > summary')===n));
   const i=nodes.indexOf(document.activeElement);
   if(nodes.length&&(i<0||(!e.shiftKey&&i===nodes.length-1)||(e.shiftKey&&i===0))){
    e.preventDefault();nodes[e.shiftKey?nodes.length-1:0].focus({preventScroll:true});
   }
  });
  return true;
 }
 function reset(){gesture=null;first=null;singleSeen=false;}
 function start(e){
  if(e.touches.length===1){singleSeen=true;first=eligible(e.target)?{...point(e.touches[0]),time:performance.now()}:null;gesture=null;return;}
  if(e.touches.length!==2||(singleSeen&&!first)||!eligible(e.target)||(first&&performance.now()-first.time>450)){reset();return;}
  const [a,b]=Array.from(e.touches,point);
  if(first){const seed=a.id===first.id?a:b;if(Math.hypot(seed.x-first.x,seed.y-first.y)>11){reset();return;}}
  const distance=Math.hypot(a.x-b.x,a.y-b.y);
  if(distance<25){reset();return;}
  gesture={points:[a,b],distance,locked:false,time:performance.now()};first=null;
 }
 function move(e){
  if(!gesture||e.touches.length!==2){if(e.touches.length===1&&first&&Math.hypot(e.touches[0].clientX-first.x,e.touches[0].clientY-first.y)>11)first=null;return;}
  const g=gesture;if(!canOpen()||performance.now()-g.time>1250){reset();return;}
  const touches=Array.from(e.touches,point),a=touches.find(t=>t.id===g.points[0].id),b=touches.find(t=>t.id===g.points[1].id);
  if(!a||!b){reset();return;}
  const dx0=a.x-g.points[0].x,dy0=a.y-g.points[0].y,dx1=b.x-g.points[1].x,dy1=b.y-g.points[1].y;
  const spread=Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-g.distance);
  // Pinch, rotation, horizontal swipe, or one stationary finger is not the gesture.
  if(spread>Math.max(13,g.distance*.17)||dy0< -8||dy1< -8||Math.abs(dx0-dx1)>Math.max(13,g.distance*.19)||Math.abs(dy0-dy1)>25||
    (Math.max(Math.abs(dx0),Math.abs(dx1))>13&&Math.max(Math.abs(dx0),Math.abs(dx1))>Math.max(dy0,dy1)*.70)){reset();return;}
  if(dy0>=7&&dy1>=7&&Math.abs(dx0)<=dy0*.70+3&&Math.abs(dx1)<=dy1*.70+3)g.locked=true;
  // Cancel the native scroll only once parallel downward intent is established.
  if(g.locked&&e.cancelable)e.preventDefault();
  if(!g.locked||Math.min(dy0,dy1)<55||(dy0+dy1)/2<64)return;
  if(Math.max(Math.abs(dx0),Math.abs(dx1))>Math.min(dy0,dy1)*.56){reset();return;}
  reset();suppressUntil=performance.now()+450;
  requestOpen({keyboard:false});
 }
 document.addEventListener('touchstart',start,{capture:true,passive:true});
 document.addEventListener('touchmove',move,{capture:true,passive:false});
 document.addEventListener('touchend',reset,{capture:true,passive:true});document.addEventListener('touchcancel',reset,{capture:true,passive:true});
 document.addEventListener('click',e=>{if(performance.now()<suppressUntil&&!root?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
 document.addEventListener('keydown',e=>{
  if(e.altKey&&e.key.toLowerCase()==='n'&&eligible(e.target instanceof Element?e.target:document.body)){e.preventDefault();requestOpen({keyboard:true});}
 });
 window.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('scroll',setViewport);
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
 return Object.freeze({open,close,isOpen:()=>phase==='open',isAttached:()=>!!root});
}
window.StudyHubFloatingNotes=Object.freeze({create});
})();
