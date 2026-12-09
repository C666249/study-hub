/* Stable custom AI controls: no native selects, no system dialogs. */
(function(root){
'use strict';
function bindProvider(button,{tap,hold,delay=500}){
 if(button.dataset.aiGestureBound)return;
 button.dataset.aiGestureBound='1';
 let active=null,timer=0,blockClick=false;
 function stop(){clearTimeout(timer);timer=0;active=null;button.classList.remove('ai-provider-holding')}
 function suppress(){blockClick=true}
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;stop();blockClick=false;
  active={id:e.pointerId,x:e.clientX,y:e.clientY};button.classList.add('ai-provider-holding');
  try{button.setPointerCapture(e.pointerId)}catch(_){}
  timer=setTimeout(()=>{if(!active||!button.isConnected)return;suppress();stop();hold()},delay);
 });
 button.addEventListener('pointermove',e=>{if(active&&active.id===e.pointerId&&Math.hypot(e.clientX-active.x,e.clientY-active.y)>10){suppress();stop()}});
 button.addEventListener('pointerup',stop);
 button.addEventListener('pointercancel',()=>{suppress();stop()});
 button.addEventListener('lostpointercapture',stop);
 button.addEventListener('contextmenu',e=>{e.preventDefault();if(active){suppress();stop();hold()}else if(!blockClick){suppress();hold()}});
 button.addEventListener('keydown',e=>{if((e.shiftKey&&e.key==='F10')||(e.altKey&&e.key==='Enter')){e.preventDefault();stop();blockClick=false;hold()}});
 button.addEventListener('click',e=>{if(blockClick&&e.detail!==0){e.preventDefault();e.stopPropagation();blockClick=false;return}blockClick=false;tap()});
}
function createChoice(host,options,initial,onChange,closeOthers){
 let value='',choices=[],open=false,disabled=false;
 host.classList.add('ai-choice');
 const trigger=document.createElement('button');trigger.type='button';trigger.className='ai-choice-trigger';trigger.setAttribute('aria-label',host.dataset.label||'选择');trigger.setAttribute('aria-expanded','false');
 const label=document.createElement('span');label.className='ai-choice-value';
 const arrow=document.createElement('span');arrow.className='ai-choice-arrow';arrow.setAttribute('aria-hidden','true');trigger.append(label,arrow);
 const panel=document.createElement('div');panel.className='ai-choice-options';panel.inert=true;
 const inner=document.createElement('div');inner.className='ai-choice-inner';inner.setAttribute('role','group');inner.setAttribute('aria-label',host.dataset.label||'选项');panel.append(inner);host.replaceChildren(trigger,panel);
 function setOpen(next){open=!!next&&!disabled;if(open)closeOthers?.(api);host.classList.toggle('is-open',open);trigger.setAttribute('aria-expanded',String(open));panel.inert=!open}
 function sync(){label.textContent=choices.find(x=>x[0]===value)?.[1]||'';for(const b of inner.children){const checked=b.dataset.value===value;b.setAttribute('aria-pressed',String(checked));b.classList.toggle('is-selected',checked);b.disabled=disabled}}
 function setOptions(next,selected=value){setOpen(false);choices=next.slice();value=choices.some(x=>x[0]===selected)?selected:choices[0]?.[0]||'';inner.replaceChildren();for(const [id,name] of choices){const b=document.createElement('button');b.type='button';b.className='ai-choice-option';b.dataset.value=id;
  const text=document.createElement('span');text.textContent=name;
  const tick=document.createElementNS('http://www.w3.org/2000/svg','svg');tick.setAttribute('viewBox','0 0 20 20');tick.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M4 10.5 8 14.5 16 5.5');path.setAttribute('pathLength','1');tick.append(path);b.append(text,tick);
  b.addEventListener('click',()=>{const changed=id!==value;value=id;sync();setOpen(false);trigger.focus({preventScroll:true});if(changed)onChange?.(value)});inner.append(b)}sync()}
 const api={get value(){return value},set value(v){if(choices.some(x=>x[0]===v)){value=v;sync()}},get disabled(){return disabled},set disabled(v){disabled=!!v;trigger.disabled=disabled;if(disabled)setOpen(false);sync()},setOptions,close:()=>setOpen(false)};
 trigger.onclick=()=>setOpen(!open);host.addEventListener('keydown',e=>{if(e.key==='Escape'&&open){e.stopPropagation();setOpen(false);trigger.focus({preventScroll:true})}});
 setOptions(options,initial);return api;
}
function makeInvite(cfg,origin){
 const region=cfg.region==='china'?'china':'international',route=['auto','primary','alternate'].includes(cfg.route)?cfg.route:'auto';
 const model=['agnes-3.0-flash','agnes-2.0-flash','agnes-2.5-flash'].includes(cfg.model)?cfg.model:'agnes-3.0-flash';
 const key=String(cfg.apiKey||'').trim();if(!key||key.length>512)throw Error('请输入有效的 Agnes Key');
 return origin+'/study-hub/#agnes-setup='+encodeURIComponent(JSON.stringify({region,route,model,key}));
}
function readInvite(hash){
 if(!hash.startsWith('#agnes-setup=')||hash.length>5000)return null;
 try{const obj=JSON.parse(decodeURIComponent(hash.slice('#agnes-setup='.length)));
 if(!obj||!['international','china'].includes(obj.region)||!['auto','primary','alternate'].includes(obj.route)||!['agnes-3.0-flash','agnes-2.0-flash','agnes-2.5-flash'].includes(obj.model)||typeof obj.key!=='string'||!obj.key.trim()||obj.key.length>512)return null;
 return {region:obj.region,route:obj.route,model:obj.model,apiKey:obj.key.trim()}}catch(_){return null}
}
const api={bindProvider,createChoice,makeInvite,readInvite};if(typeof module==='object'&&module.exports)module.exports=api;else root.StudyHubAiControls=api;
})(globalThis);
