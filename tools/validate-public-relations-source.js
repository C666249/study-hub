// Public Relations source-lock: peer compilation keys are authoritative.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),bank=JSON.parse(fs.readFileSync(path.join(root,'data/public-relations-finals.json'),'utf8')),src=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.equal(bank.length,115);assert.equal(new Set(bank.map(q=>q.id)).size,115);
const correct=[
 {single:'A A A A A B A A A A A A B A A A A A A B',multiple:'ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD',judge:'对 对 对 对 对 对 对 对 对 对'},
 {single:'A A A A A A A A A A A A A A A A A A A A',multiple:'AB ABC AC ABCD ABC ABC AB ABC AC ABCD',judge:'对 对 对 对 对 对 对 对 对 错'},
 {single:'D C A D D D D D D C D D D D D D D D D D',multiple:'ABD ABD ABC ABC ABC ABC ABC ABC ABC CD',judge:'错 错 错 错 错 错 错 错 错 错'}];
const grade=new Function(src.slice(src.indexOf('function isAnswerCorrect('),src.indexOf('function escapeContentHtml('))+src.slice(src.indexOf('const reviewOnly='),src.indexOf('const regularQuestions='))+'return {reviewOnly,isAnswerCorrect};')();
// Exact original positions retained after the user's per-paper dedup instruction.
const removed=Object.freeze({"pr-2026-p1-single-11":"pr-2026-p1-single-04","pr-2026-p1-single-12":"pr-2026-p1-single-05","pr-2026-p1-single-13":"pr-2026-p1-single-06","pr-2026-p1-single-14":"pr-2026-p1-single-07","pr-2026-p1-single-15":"pr-2026-p1-single-08","pr-2026-p1-single-16":"pr-2026-p1-single-09","pr-2026-p1-single-17":"pr-2026-p1-single-10","pr-2026-p1-single-18":"pr-2026-p1-single-04","pr-2026-p1-single-19":"pr-2026-p1-single-05","pr-2026-p1-single-20":"pr-2026-p1-single-06","pr-2026-p1-multiple-06":"pr-2026-p1-multiple-02","pr-2026-p1-multiple-07":"pr-2026-p1-multiple-03","pr-2026-p1-multiple-08":"pr-2026-p1-multiple-04","pr-2026-p1-multiple-09":"pr-2026-p1-multiple-05","pr-2026-p1-multiple-10":"pr-2026-p1-multiple-02","pr-2026-p2-single-10":"pr-2026-p2-single-03","pr-2026-p2-single-11":"pr-2026-p2-single-04","pr-2026-p2-single-12":"pr-2026-p2-single-05","pr-2026-p2-single-13":"pr-2026-p2-single-06","pr-2026-p2-single-14":"pr-2026-p2-single-07","pr-2026-p2-single-15":"pr-2026-p2-single-08","pr-2026-p2-single-16":"pr-2026-p2-single-09","pr-2026-p2-single-17":"pr-2026-p2-single-03","pr-2026-p2-single-18":"pr-2026-p2-single-04","pr-2026-p2-single-19":"pr-2026-p2-single-05","pr-2026-p2-single-20":"pr-2026-p2-single-06","pr-2026-p2-multiple-07":"pr-2026-p2-multiple-01","pr-2026-p2-multiple-08":"pr-2026-p2-multiple-02","pr-2026-p2-multiple-09":"pr-2026-p2-multiple-03","pr-2026-p2-multiple-10":"pr-2026-p2-multiple-04","pr-2026-p3-single-18":"pr-2026-p3-single-11","pr-2026-p3-single-20":"pr-2026-p3-single-13"});
assert.equal(Object.keys(removed).length,32);
const expectedIds=[],paperCounts=[34,34,47],paperNames=['江西警察学院（A卷）','中国人民公安大学（A卷）','中国人民警察大学'];
for(let j=0;j<3;j++){
 const prefix='pr-2026-p'+(j+1)+'-';
 const group=bank.filter(q=>q.sourcePaper===paperNames[j]);assert.equal(group.length,paperCounts[j]);assert.equal(new Set(group.map(q=>q.homework)).size,1);
 for(const [type,count] of [['single',20],['multiple',10],['judge',10],['short',9]])for(let i=1;i<=count;i++){
  const id=prefix+type+'-'+String(i).padStart(2,'0');if(!Object.hasOwn(removed,id))expectedIds.push(id);
 }
 for(const [type,key] of Object.entries(correct[j])){
  const items=group.filter(q=>q.type===type);
  for(const q of items){
   assert.equal(q.answer,key.split(' ')[q.sourceQuestionNumber-1]);assert.equal(q.answerSource,'peer-corrected-compilation');
   assert.ok(q.question&&q.explanation&&q.sourceNote);if(type!=='judge')assert.deepEqual(Object.keys(q.options),['A','B','C','D']);
   assert.equal(grade.reviewOnly(q),false);assert.ok(grade.isAnswerCorrect(q.answer,q.answer,q.type));
   const wrong=type==='judge'?(q.answer==='对'?'错':'对'):q.answer==='A'?'B':'A';assert.equal(grade.isAnswerCorrect(wrong,q.answer,q.type),false);
  }
 }
 const unique=new Set(group.map(q=>JSON.stringify([q.type,q.question,q.options])));assert.equal(unique.size,group.length);
 for(const q of group.filter(q=>q.type==='short')){assert.ok(q.reviewOnly&&grade.reviewOnly(q));assert.ok(q.answer.length>10);assert.equal(grade.isAnswerCorrect('已复习',q.answer,q.type),false);}
}
assert.deepEqual(bank.map(q=>q.id),expectedIds);
for(const [old,first] of Object.entries(removed)){assert.ok(!bank.some(q=>q.id===old)&&bank.some(q=>q.id===first));}
assert.equal(bank.filter(q=>q.type!=='short').length,88);assert.equal(bank.filter(q=>q.type==='short').length,27);
assert.equal(bank.filter(q=>q.originalAnswer&&q.originalAnswer!==q.answer).length,21);assert.equal(bank.filter(q=>q.dispute).length,27);
assert.ok(bank.every(q=>!JSON.stringify(q).includes('同学订正汇编')&&!q.sourceNote.includes('同学')&&!q.detail));
for(const q of bank.filter(q=>q.dispute)){assert.equal(q.dispute.headline,'有争议');assert.ok(q.dispute.body.length>=30&&q.dispute.examNote.length>=12);assert.notEqual(q.dispute.body,q.dispute.examNote);}
assert.match(src,/const notice=renderStudyDispute\(q.dispute\)/);
assert.equal(bank.find(q=>q.id==='pr-2026-p3-multiple-09').answer,'ABC');assert.match(bank.find(q=>q.id==='pr-2026-p3-multiple-09').question,/不包括/);
assert.equal(bank.find(q=>q.id==='pr-2026-p3-single-15').answer,'D');assert.match(bank.find(q=>q.id==='pr-2026-p3-single-15').question,/包括/);
assert.match(src,/['"]刑事诉讼法学['"],['"]治安管理学['"],['"]管理学['"],['"]公关['"],['"]统计学['"]/);
console.log('Public Relations: 115 original retained positions, 32 exact duplicates removed, 88 objective answers locked to compilation, 27 self-review, 21 corrections, 27 distinct disputed questions; source and grading passed.');
