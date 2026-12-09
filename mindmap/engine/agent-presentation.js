/* FMV Pro FMV-AGENT-UI-001, fixed source d4527d76; classic-script adapter. */
(function(root){
// Portable UI math and observable event reducer. No network, model or tool execution.
const ORBIT=Object.freeze([0,1,2,7,-1,3,6,5,4]);
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*clamp(t);
function latticeFrame(phase,elapsed,{reduced=false,accent=[98,88,170],success=[45,164,98],error=[255,92,114]}={}){
 const ms=Math.max(0,Number(elapsed)||0);
 return ORBIT.map((unit,i)=>{
  let opacity=.15,scale=1,color=accent.slice();
  if(phase==='working'){
   if(unit<0)opacity=.07;
   else if(reduced)opacity=.7;
   else{const p=((ms-unit*108)%864+864)%864/864;opacity=p<.13?mix(.15,1,p/.13):p<.31?1:p<.45?mix(1,.15,(p-.31)/.14):.15;}
  }else if(phase==='done'||phase==='error'){
   const t=reduced?1:smooth((ms-i*34)/360),target=phase==='done'?success:error;
   color=accent.map((v,j)=>Math.round(mix(v,target[j],t)));opacity=mix(.22,1,t);scale=mix(.86,1,t);
  }
  return {index:i,opacity,scale,color};
 });
}
function disclosurePlan(count,open,{reduced=false}={}){
 const n=Math.max(0,Math.floor(Number(count)||0));if(n>10000)throw RangeError('row count');
 const step=n>1?Math.min(open?42:32,(open?180:120)/(n-1)):0;
 return {duration:reduced?0:open?Math.min(535,350+Math.min(n,7)*24):Math.min(420,270+Math.min(n,7)*18),
  chevron:{from:open?0:180,to:open?180:0,duration:reduced?0:420,easing:'cubic-bezier(.22,1.35,.36,1)'},
  rows:Array.from({length:n},(_,i)=>({index:open?i:n-1-i,delay:reduced?0:Math.round((open?58:0)+i*step),duration:reduced?0:open?245:175,opacity:open?1:0,translateY:open?0:-9,scaleY:open?1:.84}))};
}
function answerRevealDuration(count){return Math.max(620,Math.min(3800,Math.round(Math.max(0,count)*2.25)))}
function createTurn(id){return {id,phase:'idle',startedAt:null,finishedAt:null,status:'',tools:[],answer:'',error:''}}
function applyEvent(turn,event){
 if(!event||event.turnId!==turn.id||!Number.isFinite(event.at))return turn;
 const type=event.type,at=event.at;
 if(type==='start'){if(turn.phase!=='idle')return turn;return {...turn,phase:'working',startedAt:at,status:'正在处理'}}
 if(turn.phase!=='working')return turn;
 if(type==='status')return {...turn,status:String(event.summary||'')};
 if(type==='tool.start'){if(typeof event.callId!=='string'||!event.callId||turn.tools.some(t=>t.id===event.callId))return turn;
  return {...turn,tools:[...turn.tools,{id:event.callId,name:String(event.name||''),label:String(event.label||event.name||''),argsPreview:String(event.argsPreview||'').slice(0,950),state:'running',startedAt:at}]}}
 if(type==='tool.finish'){if(!turn.tools.some(t=>t.id===event.callId&&t.state==='running')||typeof event.ok!=='boolean')return turn;
  return {...turn,tools:turn.tools.map(t=>t.id===event.callId&&t.state==='running'?{...t,state:event.ok?'done':'error',duration:Math.max(0,at-t.startedAt),resultPreview:String(event.resultPreview||'').slice(0,950)}:t)}}
 if(type==='answer.delta')return {...turn,answer:turn.answer+String(event.text||'')};
 if(type==='finish'||type==='error'||type==='cancel'){
  const phase=type==='finish'?'done':type==='error'?'error':'cancelled';
  return {...turn,phase,finishedAt:at,answer:typeof event.answer==='string'?event.answer:turn.answer,error:type==='error'?String(event.message||''):'',tools:turn.tools.map(t=>t.state==='running'?{...t,state:'interrupted',duration:Math.max(0,at-t.startedAt)}:t)};
 }return turn;
}
function shouldFollow({followLatest,distancePx,dragging=false}){return !dragging&&!!followLatest&&Number(distancePx)>=0}

root.StudyHubAgentPresentation=Object.freeze({latticeFrame,disclosurePlan,createTurn,applyEvent,shouldFollow});
})(globalThis);
