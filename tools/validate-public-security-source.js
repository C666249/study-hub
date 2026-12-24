const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const all=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../data/public-security-hukou.json'),'utf8'));
const source=all.filter(q=>q.sourcePaper);
assert.equal(all.length,703);assert.equal(source.length,534);
assert.equal(all.length-source.length,169);
assert.equal(new Set(all.map(q=>q.id)).size,703);
assert.deepEqual([...new Set(source.map(q=>q.sourcePaper))],['一','二','三','四','五','六','八','十','十一','十二']);
assert.deepEqual(['single','multiple','judge'].map(type=>source.filter(q=>q.type===type).length),[197,128,209]);
assert.deepEqual(source.map(q=>q.sourceOrdinal),Array.from({length:534},(_,i)=>i+1));
const entries=source.map(q=>[q.id,q.sourcePaper,q.sourceQuestionNumber,q.type,q.question,q.options??{},q.sourceAnswer]);
assert.equal(crypto.createHash('sha256').update(JSON.stringify(entries)).digest('hex'),'0917f87954760379a1b21efc2b15e6c53ee034a6bea1887732b1f436e0f30333','original order/question/options/key changed');
for(const q of source){
 assert(q.question&&q.answer&&q.explanation);
 if(q.sourceAnswer!==null)assert.equal(q.sourceAnswer,q.answer,q.id);
 else assert(q.incomplete&&q.answerSource==='reference',q.id);
 if(q.type==='judge')assert(['对','错'].includes(q.answer));
 else for(const k of q.answer)assert(Object.hasOwn(q.options,k),q.id+' missing keyed option '+k);
}
assert.equal(source.filter(q=>q.sourceAnswer===null).length,3);
const missingB=source.find(q=>q.id==='za-supplement-20261221-p0076');
assert.equal(missingB.options.B,'');assert.equal(missingB.answer,'D');assert(missingB.incomplete);
const missingD=source.find(q=>q.id==='za-supplement-20261221-p0376');
assert.equal(missingD.options.D,'');assert.equal(missingD.answer,'AD');assert(missingD.incomplete);
assert.equal(source.find(q=>q.id==='za-supplement-20261221-p1047').options.D,undefined);
console.log('治安管理学: 169 old platform questions + 534 exact original rows, 531 source keys and 3 clearly labelled referenced keys; order, answer and option fingerprint passed');
