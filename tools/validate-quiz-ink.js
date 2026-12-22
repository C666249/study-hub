'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const evidence=require('../src/quiz-annotation-evidence.js'),api=require('../src/quiz-annotations.js');
const bank=[...JSON.parse(fs.readFileSync('v1.2/data/刑事诉讼法学.json')),...JSON.parse(fs.readFileSync('data/criminal-procedure-finals.json'))];
let count=0,marks=0;
for(const q of bank){
 const notes=api.get(q);
 if(!evidence[q.id]){assert.equal(Object.keys(notes).length,0,q.id+' unexpected fake note');continue;}
 assert.equal(evidence[q.id].answer,q.answer,q.id+' answer source');
 count++;
 for(const [k,v] of Object.entries(notes)){
  assert.equal(v.kind,'exact');
  assert.equal(api.segments(q.options[k],v).map(x=>x.text).join(''),q.options[k]);
  for(const mark of api.segments(q.options[k],v).filter(x=>x.mark)){assert.ok(mark.correction);marks++}
 }
}
assert.equal(count,Object.keys(evidence).length);
assert.equal(count,51);assert.equal(marks,90);
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/quizAnnotationLab&&isAns/);
assert.match(html,/get\("annotationLab"\)!=="off"/);
assert.doesNotMatch(html,/renderQuizAnnotationNote\(/);
console.log('51 exact questions, 90 source-anchored option corrections; non-reviewed questions stay clean; original text preserved; stable default enabled; diagnostic opt-out available.');
