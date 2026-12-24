const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const all=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../data/public-security-hukou.json'),'utf8'));
const source=all.filter(q=>q.sourcePaper);
assert.equal(all.length,978);assert.equal(source.length,534);
assert.equal(all.length-source.length,444);
assert.equal(new Set(all.map(q=>q.id)).size,978);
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
const platform=all.filter(q=>q.platformSet);
assert.equal(platform.length,444);
const platformSnapshot=platform.map(q=>[q.id,q.platformSet,q.platformQuestionNumber,q.type,q.question,q.options??{},q.platformAnswer]);
assert.equal(crypto.createHash('sha256').update(JSON.stringify(platformSnapshot)).digest('hex'),'6d07a451dce9607c8b5dd18c6899b8e6dc9a3329df1061a94f8a12550042066d','LearningPass capture order / text / option / official key changed');
assert.equal(platform.filter(q=>q.answerSource==='platform').length,336);
assert.equal(platform.filter(q=>q.pendingPlatform).length,2);
assert.equal(platform.filter(q=>q.unpublishedPlatform).length,106);
for(const [set,count] of Object.entries({cases:90,emergency:46,danger:45,place:65,hukou:45,patrol:45,organization:51,intro:57})){
 const rows=platform.filter(q=>q.platformSet===set);
 assert.equal(rows.length,count,set);
 assert.deepEqual(rows.map(q=>q.platformQuestionNumber),Array.from({length:count},(_,i)=>i+1));
 for(const q of rows){
  if(q.pendingPlatform){assert.equal(q.platformAnswer,null);assert(q.type==='short'||q.answer==='');continue;}
  if(q.unpublishedPlatform){assert.equal(q.platformAnswer,null);assert.equal(q.answerSource,'platform-reference');assert.equal(q.dispute.headline,'学习通官方答案未公布');}else assert.equal(q.answer,q.platformAnswer);assert(q.explanation&&q.analysisSource);
  if(q.type==='judge')assert(['对','错'].includes(q.answer));
  else for(const key of q.answer)assert(Object.hasOwn(q.options,key),q.id);
 }
}
assert.equal(platform.filter(q=>q.analysisSource==='platform').length,22);
assert.equal(platform.filter(q=>q.analysisSource==='reference-unpublished').length,106);
assert(platform.filter(q=>q.analysisSource==='learningpass-ai').length>=46);
console.log('治安管理学: 444 platform questions (336 official keys, 108 without official publication (reference answers distinguished)) + 534 exact original rows, 531 source keys and 3 clearly labelled referenced keys; order, answer and option fingerprint passed');
