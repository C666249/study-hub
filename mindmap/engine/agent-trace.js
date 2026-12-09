/* FMV Pro renderer, driven exclusively by the real turn events. */
(function(root){
'use strict';
const P=root.StudyHubAgentPresentation;
const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!==undefined)e.textContent=s;return e};
function createTrace(id,notify){
 let state=P.createTurn(id),expanded=false,anim=null,rowAnims=[],raf=0,settledAt=0,disposed=false;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const host=el('div','agent-trace'),head=el('button','agent-trace-head'),grid=el('span','agent-lattice'),dots=Array.from({length:9},()=>el('i'));
 grid.append(...dots);head.type='button';head.setAttribute('aria-expanded','false');head.disabled=true;
 const label=el('span','agent-trace-label'),elapsed=el('span','agent-trace-time'),arrow=el('span','agent-trace-arrow');
 arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
 head.append(grid,label,elapsed,arrow);
 const drawer=el('div','agent-trace-drawer'),rows=el('div','agent-trace-rows');drawer.inert=true;drawer.append(rows);host.append(head,drawer);
 const known=new Map();
 function frame(now){
  if(disposed)return;
  const working=state.phase==='working',phase=working?'working':state.phase==='done'?'done':'error',age=working?now-state.startedAt:now-settledAt;
  const ms=working?now-state.startedAt:state.finishedAt-state.startedAt;
  elapsed.textContent=(Math.max(0,ms)/1000).toFixed(1)+'s';
  P.latticeFrame(phase,age,{reduced}).forEach((x,i)=>{const d=dots[i];d.style.opacity=x.opacity;d.style.transform='scale('+x.scale+')';d.style.backgroundColor='rgb('+x.color.join(',')+')'});
  if(working||(!reduced&&age<640))raf=requestAnimationFrame(frame);
 }
 function toggle(){
  if(!state.tools.length)return;
  expanded=!expanded;const start=drawer.getBoundingClientRect().height;
  anim?.cancel();drawer.style.height=start+'px';drawer.inert=!expanded;head.setAttribute('aria-expanded',String(expanded));
  const plan=P.disclosurePlan(rows.children.length,expanded,{reduced}),target=expanded?rows.scrollHeight:0;
  if(reduced||!drawer.animate){drawer.style.height=expanded?'auto':'0px';return}
  const snapshots=[...rows.children].map(r=>({opacity:getComputedStyle(r).opacity,transform:getComputedStyle(r).transform}));
  rowAnims.forEach(a=>a.cancel());rowAnims=[];
  const a=drawer.animate([{height:start+'px'},{height:target+'px'}],{duration:plan.duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});anim=a;
  for(const p of plan.rows){const r=rows.children[p.index],old=snapshots[p.index];const next={opacity:p.opacity,transform:'translateY('+p.translateY+'px) scaleY('+p.scaleY+')'};r.style.opacity=String(next.opacity);r.style.transform=next.transform;rowAnims.push(r.animate([old,next],{duration:p.duration,delay:p.delay,fill:'backwards',easing:'ease-out'}))}
  a.onfinish=()=>{if(anim===a){drawer.style.height=expanded?'auto':'0px';a.cancel();anim=null;notify?.()}};
 }
 head.onclick=toggle;
 function row(t){
  let v=known.get(t.id);if(!v){const node=el('div','agent-tool-row'),icon=el('span','agent-tool-status'),info=el('div','agent-tool-info'),name=el('strong','',t.label),summary=el('small'),detail=el('div','agent-tool-detail');
   icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path class="agent-tool-check" pathLength="1" d="m6 12 4 4 8-9"/><path class="agent-tool-cross" pathLength="1" d="m7 7 10 10M17 7 7 17"/></svg>';
   info.append(name,summary,detail);node.append(icon,info);node.style.opacity=expanded?'1':'0';node.style.transform=expanded?'none':'translateY(-9px) scaleY(.84)';rows.append(node);v={node,summary,detail};known.set(t.id,v)}
  v.node.dataset.state=t.state;v.summary.textContent=t.state==='running'?'执行中':(t.state==='done'?'完成':t.state==='error'?'失败':'中断')+' · '+(Math.max(0,t.duration||0)/1000).toFixed(2)+'s';
  v.detail.textContent=t.resultPreview||t.argsPreview||'';
 }
 function dispatch(event){
  const old=state;state=P.applyEvent(state,{...event,turnId:id,at:performance.now()});if(old===state)return;
  if(event.type==='start'){raf=requestAnimationFrame(frame)}
  if(event.type.startsWith('tool.')||old.phase!==state.phase)state.tools.forEach(row);
  const count=state.tools.length;
  head.disabled=!count;host.classList.toggle('has-tools',!!count);
  host.dataset.phase=state.phase;
  label.textContent=state.phase==='working'?(state.status||'正在处理')+(count?' · '+count+' 个工具':''):state.phase==='done'?(count?'已处理 · '+count+' 个工具':'已完成'):state.phase==='cancelled'?'已取消':'处理未完成';
  if(old.phase==='working'&&state.phase!=='working'){settledAt=performance.now();cancelAnimationFrame(raf);frame(settledAt)}
  notify?.();
 }
 return {node:host,dispatch,dispose(){disposed=true;cancelAnimationFrame(raf);anim?.cancel();rowAnims.forEach(a=>a.cancel())}};
}
root.StudyHubAgentTrace=Object.freeze({createTrace});
})(globalThis);
