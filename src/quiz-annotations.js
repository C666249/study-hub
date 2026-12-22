// Text-only, source-bound correction layer. No network/model calls or grading writes.
(function(root,factory){
 if(typeof module!=='undefined'&&module.exports)module.exports=factory(require('./quiz-annotation-evidence.js'),require('./quiz-annotation-expanded.js'));
 else root.StudyHubQuizAnnotations=factory(root.StudyHubQuizAnnotationEvidence||{},root.StudyHubQuizAnnotationExpanded||{});
})(typeof window!=='undefined'?window:globalThis,function(evidence,expanded){
 'use strict';
 const clean=s=>String(s||'').replace(/\*\*|==/g,'').replace(/\s+/g,' ').trim();
 const explicitNegative=q=>/(?:不正确|错误|有误|不恰当|不妥|违法|违反[^。？?]{0,12}规定)[^。？?]{0,16}(?:是|有|[？?])|(?:哪|哪些)[^。？?]{0,20}(?:违法|错误|不正确|违反[^。？?]{0,12}规定)/u.test(q.question||'');
 // A literal per-option heading is evidence. Do not split combined "A、B项"
 // comments or infer from an option's wording/answer letter which phrase is false.
 function directReason(q,key){
  let reason=q.optionAnalysis?.[key];
  if(typeof reason==='string'&&reason.trim()&&!/原书合并解析|^[A-E][、，,][A-E]项/.test(reason))return clean(reason);
  const text=String(q.explanation||'');
  const chunks=[...text.matchAll(/(?:^|[\n。；;])\s*(?:(?:选项\s*)?([A-E])\s*(?:选项|项)|选项\s*([A-E]))\s*[:：、.．]\s*/g)];
  const heading=chunks.findIndex(m=>(m[1]||m[2])===key);
  if(heading<0)return '';
  const row=chunks[heading];
  return clean(text.slice(row.index+row[0].length,chunks[heading+1]?.index??text.length));
 }
 function shorten(s){
  if(s.length<=115)return s;
  // Keep an actual original passage, not an inferred summary or claim.
  const cut=s.slice(0,115),stop=Math.max(cut.lastIndexOf('。'),cut.lastIndexOf('；'),cut.lastIndexOf('！'));
  return (stop>=38?cut.slice(0,stop+1):cut)+'…';
 }
 // Source identity check prevents stale authored annotations after edits.
 function sourceSignature(q){
   const norm=s=>String(s??'').trim();
   const ordered=o=>Object.keys(o||{}).sort().map(k=>[k,norm(o[k])]);
   const str=JSON.stringify([norm(q.question),ordered(q.options),norm(q.answer),ordered(q.optionAnalysis),norm(q.explanation),q.questionContent||null,q.optionContent||null]);
   let hash=2166136261;for(let i=0;i<str.length;i++){hash^=str.charCodeAt(i);hash=Math.imul(hash,16777619)}return (hash>>>0).toString(16).padStart(8,'0');
 }
 function get(q){
   if(!q||!['single','multiple','judge'].includes(q.type)||!q.answer)return {};
   const entry=expanded[q.id]||evidence[q.id];
   if(!entry||entry.answer!==q.answer||entry.sourceFingerprint&&entry.sourceFingerprint!==sourceSignature(q))return {};
   const fields=q.type==='judge'?(q.answer==='错'?{stem:q.question}:{}):(q.options||{});
   const out={};
   for(const [k,v] of Object.entries(fields)){
     const text=typeof v==='string'?v:'', researched=entry.options?.[k];
     if(!Array.isArray(researched))continue;
     const notes=researched.filter(n=>Array.isArray(n)&&n.length===2&&typeof n[0]==='string'&&n[0]&&typeof n[1]==='string'&&n[1]&&text.indexOf(n[0])>=0&&text.indexOf(n[0])===text.lastIndexOf(n[0]));
     if(notes.length)out[k]={kind:'exact',marks:notes.map(([phrase,correction])=>({phrase,correction,whole:phrase.trim().replace(/[。；，！？、.!?;,]+$/u,'')===text.trim().replace(/[。；，！？、.!?;,]+$/u,'')}))};
   }
   return out;
 }
 function segments(text,notes){
  const marks=(notes?.marks||[]).map(m=>({...m,at:text.indexOf(m.phrase)})).filter(m=>m.at>=0&&m.at===text.lastIndexOf(m.phrase)).sort((a,b)=>a.at-b.at);
  let offset=0,out=[];
  for(const m of marks){
   if(m.at<offset)continue;
   if(m.at>offset)out.push({text:text.slice(offset,m.at)});
   out.push({text:m.phrase,mark:true,correction:m.correction,whole:!!m.whole});offset=m.at+m.phrase.length;
  }
  if(offset<text.length)out.push({text:text.slice(offset)});
  return out;
 }
 return Object.freeze({get,segments,directReason,explicitNegative,sourceSignature});
});
