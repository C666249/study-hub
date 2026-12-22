'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const old=require('../src/quiz-annotation-evidence.js'),expanded=require('../src/quiz-annotation-expanded.js'),api=require('../src/quiz-annotations.js');
const audit=JSON.parse(read('docs/quiz-annotation-bank-audit.json'));
const banks=[['管理学','v1.2/data/管理学.json'],['刑事诉讼法学','v1.2/data/刑事诉讼法学.json'],['刑事诉讼法学','data/criminal-procedure-finals.json']];
const norm=s=>String(s||'').normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const actual={};
for(const [subject,p] of banks){
 for(const q of JSON.parse(read(p))){
  const entry=expanded[q.id],notes=api.get(q),c=actual[subject]??={questions:0,marks:0,judge:0,choice:0};
  if(!entry){assert.equal(Object.keys(notes).length,0,q.id+' unreviewed question must remain clean');continue;}
  assert.equal(entry.answer,q.answer,q.id+' original answer changed');
  assert.equal(entry.sourceFingerprint,api.sourceSignature(q),q.id+' stale source');
  assert.deepEqual(api.get({...q,question:q.question+'附加内容'}),{},q.id+' stale source should not annotate');
  c.questions++;c[q.type==='judge'?'judge':'choice']++;
  for(const [k,v] of Object.entries(notes)){
   const text=k==='stem'?q.question:q.options[k];
   if(k==='stem'){assert.equal(q.type,'judge');assert.equal(q.answer,'错')}
   assert.equal(v.kind,'exact');
   assert.equal(api.segments(text,v).map(x=>x.text).join(''),text);
   const sourceKind=audit.provenance[q.id+':'+k].source,sourceText=sourceKind==='optionAnalysis'?q.optionAnalysis?.[k]:[q.optionAnalysis?.[k],q.explanation,q.detail].join(' ');
   for(const mark of api.segments(text,v).filter(x=>x.mark)){
    assert.ok(mark.correction);c.marks++;
    const prior=old[q.id]?.options?.[k]?.some(([p,n])=>p===mark.text&&n===mark.correction);
    if(!prior&&k!=='stem'&&sourceKind!=='reviewed-optionAnalysis-paraphrase')assert.ok(norm(sourceText).includes(norm(mark.correction)),q.id+':'+k+' absent source excerpt');
   }
  }
 }
}
assert.deepEqual(actual,audit.counts);
assert.equal(Object.keys(expanded).length,Object.values(audit.counts).reduce((n,c)=>n+c.questions,0));
assert.ok(Object.keys(expanded).length>=862,'Do not silently regress validated annotation coverage');
const html=read('index.html');
assert.match(html,/quizAnnotationLab&&isAns/);assert.match(html,/get\("annotationLab"\)!=="off"/);assert.doesNotMatch(html,/renderQuizAnnotationNote\(/);
console.log('Verified exact original text, answer and source signatures:',actual);
