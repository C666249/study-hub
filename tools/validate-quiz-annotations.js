'use strict';
const assert=require('node:assert/strict');
const api=require('../src/quiz-annotations.js'),evidence=require('../src/quiz-annotation-evidence.js');
const bank=[...require('../v1.2/data/刑事诉讼法学.json'),...require('../data/criminal-procedure-finals.json')];
const byId=new Map(bank.map(q=>[q.id,q]));
let precise=0,source=0,unresolved=0;
for(const [id,entry] of Object.entries(evidence)){
 const q=byId.get(id);assert.ok(q,id);assert.equal(entry.answer,q.answer);
 for(const [k,list] of Object.entries(entry.options)){
  for(const [phrase,correction] of list){
   assert.ok(phrase&&correction&&q.options[k].indexOf(phrase)>=0,id+' '+k);
   assert.equal(q.options[k].indexOf(phrase),q.options[k].lastIndexOf(phrase),id+' ambiguous phrase');
   const parts=api.segments(q.options[k],api.get(q)[k]);
   assert.equal(parts.map(x=>x.text).join(''),q.options[k],id+' modified original text');
   assert.ok(parts.some(x=>x.mark&&x.text===phrase),id+' missing exact mark');
  }
 }
}
for(const q of bank)for(const [k,note] of Object.entries(api.get(q))){
 assert.ok(Object.hasOwn(q.options,k));
 if(note.kind==='exact')precise++;
 else if(note.kind==='source'){source++;assert.ok(note.summary&&note.reason&&!note.marks);}
 else{unresolved++;assert.equal(note.kind,'unresolved');assert.ok(!note.marks);}
}
for(const id of ['wen2026-154','xiang2026-133']){
 const q=byId.get(id),notes=api.get(q);
 assert.deepEqual(Object.keys(notes),['A','C','D']);
 assert.equal(notes.D.marks[0].phrase,'检察院');assert.match(notes.D.marks[0].correction,/公安机关/);
 assert.equal(q.answer,'B');
}
const q=byId.get('wen2026-170');assert.ok(api.get(q).C.marks[0].phrase);
assert.deepEqual(api.get({id:q.id,answer:'D',type:q.type,question:q.question,options:q.options}).C?.marks,undefined,'stale answer must not keep exact annotation');
assert.equal(api.get({question:'下列错误的是？',type:'single',options:{A:'合理',B:'错误'},answer:'B',explanation:'B项：在本情形不成立。'}).B.reason,'在本情形不成立。');
console.log('Criminal bank annotations: '+Object.keys(evidence).length+' exact question instances, '+precise+' precise option corrections; '+source+' source-only, '+unresolved+' unresolved (not marked as exact)');
