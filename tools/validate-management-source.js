'use strict';
// Golden source fingerprints were extracted from the supplied 43-page PDF,
// independently of the bank. Do not regenerate them from bank data.
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const bank=require('../v1.2/data/管理学.json');
const expected=require('./management-2026-merge-audit.json');
const norm=s=>Array.from(s.normalize('NFKC').replace(/[^\p{L}\p{N}<>=+\-/%]/gu,'')).map(c=>c.toLowerCase()).join('');
assert.equal(bank.length,expected.questionCount);
assert.equal(expected.questions.length,433);
const prior=require('./management-pdf-answer-audit.json');
assert.equal(expected.newSourceQuestions.length,425);
assert.deepEqual(bank.slice(0,425).map(q=>q.id),prior.questions.map(row=>row[0]));
assert.deepEqual(bank.slice(425).map(q=>q.id),expected.addedIds);
const byId=new Map(bank.map(q=>[q.id,q]));
assert.equal(byId.size,433);
for (const row of expected.newSourceQuestions) {
 const [id,key,hash]=row,q=byId.get(id);assert.ok(q,id);assert.equal(q.answer,key,id);
 assert.equal(createHash('sha256').update(norm(q.question+Object.entries(q.options).map(([k,v])=>k+v).join(''))).digest('hex'),hash,id);
}
assert.equal(bank.filter(q=>q.type==='single').length,286);
assert.equal(bank.filter(q=>q.type==='multiple').length,147);
for(const [i,[id,key,hash]] of expected.questions.entries()){
 const q=bank[i];assert.equal(q.id,id,'Source order/ID differs at '+i);
 assert.equal(q.answer,key,id+' scoring key');assert.equal(q.sourceAnswer,key,id+' source key');
 assert.ok(key.split('').every(k=>Object.hasOwn(q.options,k)),id+' invalid answer letters');
 assert.deepEqual(Object.keys(q.optionAnalysis),Object.keys(q.options),id+' explanation alignment');
 assert.ok(Object.values(q.optionAnalysis).every(r=>r.trim())&&q.detail.trim(),id+' incomplete explanation');
 const text=norm(q.question+Object.entries(q.options).map(([k,v])=>k+v).join(''));
 assert.equal(createHash('sha256').update(text).digest('hex'),hash,id+' stem/options differ from original');
}
console.log('Management PDFs: 425/425 2026 source items, 433 merged, preserves original 425 IDs/order, 286 single +147 multiple');
