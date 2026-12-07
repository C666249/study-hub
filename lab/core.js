// Study Hub Lab 0.1 — isolated storage and pure learning engine.
export const NS='studyhub-lab:v1:';
export const SUBJECTS=['马原','行政法','行测','管理学'];
export const DAY=86400000;
export const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(NS+k))??f}catch{return f}};
export const write=(k,v)=>localStorage.setItem(NS+k,JSON.stringify(v));
export const chapter=q=>typeof q.homework==='number'?'作业'+q.homework:String(q.homework??'未分类');
export const correct=(q,a)=>q.type==='short'?a==='已复习':q.type==='multiple'?[...String(a||'')].sort().join('')===[...String(q.answer||'')].sort().join(''):a===q.answer;
export const typeName=t=>({single:'单选',multiple:'多选',judge:'判断',short:'简答'}[t]||'练习');
export const group=qs=>{const m=new Map;for(const q of qs){const k=chapter(q);if(!m.has(k))m.set(k,[]);m.get(k).push(q)}return [...m]};
export const shuffle=qs=>{const a=[...qs];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
export const keyText=q=>[q.question,chapter(q),...Object.values(q.options||{}),...(q.tags||[]),q.explanation,q.detail,...Object.values(q.optionAnalysis||{}),JSON.stringify(q.questionContent||[])].join(' ').toLowerCase();
export const search=(qs,s)=>{const terms=s.trim().toLowerCase().split(/\s+/).filter(Boolean);return qs.filter(q=>terms.every(t=>keyText(q).includes(t)))};
export const empty=()=>({records:{},fav:[],history:[],last:null});
export function readProgress(s){const d=read('progress:'+s,empty());return {...empty(),...d,records:d.records||{},fav:d.fav||[],history:d.history||[]}}
export function attempt(record,ok,now=Date.now()){
 const old=record||{},streak=ok?(old.streak||0)+1:0,interval=ok?[1,3,7,14,30][Math.min(streak-1,4)]:0;
 return {...old,attempts:(old.attempts||0)+1,mistakes:(old.mistakes||0)+(ok?0:1),streak,due:now+interval*DAY,lastAt:now,mastery:ok?(streak>=3?'mastered':'learning'):'weak'};
}
export function recordAnswer(d,q,a,now=Date.now()){
 const ok=correct(q,a);d.records[q.id]={...attempt(d.records[q.id],ok,now),answer:a,correct:ok};
 d.history.push({id:q.id,at:now,ok});return ok;
}
export function metrics(qs,d,now=Date.now()){
 const r=qs.map(q=>d.records[q.id]).filter(Boolean),n=r.length;
 return {total:qs.length,answered:n,correct:r.filter(x=>x.correct).length,weak:r.filter(x=>x.mastery==='weak'||(x.mistakes>0&&x.mastery!=='mastered')).length,due:r.filter(x=>x.due<=now).length,mastered:r.filter(x=>x.mastery==='mastered').length,fav:qs.filter(q=>d.fav.includes(q.id)).length,pct:qs.length?Math.round(n/qs.length*100):0}
}
export function importStable(subject,qs,d){
 const get=(k,f)=>{try{return JSON.parse(localStorage.getItem('studyhub_'+k+'_'+subject))??f}catch{return f}};
 const answers=get('progress',{}),wrong=new Set(get('wrong',[])),fav=new Set(get('fav',[]));let count=0;
 for(const q of qs){if(fav.has(q.id)&&!d.fav.includes(q.id))d.fav.push(q.id);if(d.records[q.id]||!answers[q.id])continue;
 const ok=correct(q,answers[q.id]);d.records[q.id]={answer:answers[q.id],correct:ok,attempts:1,mistakes:wrong.has(q.id)||!ok?1:0,streak:ok?1:0,mastery:wrong.has(q.id)||!ok?'weak':'learning',due:Date.now(),lastAt:null,imported:true};count++}
 return count;
}
export async function loadBank(s){
 if(!SUBJECTS.includes(s))throw Error('未知科目');
 const r=await fetch('../v1.2/data/'+encodeURIComponent(s)+'.json',{cache:'no-cache'});
 if(!r.ok)throw Error('题库加载失败 HTTP '+r.status);
 const qs=await r.json();if(!Array.isArray(qs)||!qs.every(q=>q.id&&q.type))throw Error('题库格式无效');return qs;
}
