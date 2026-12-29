// Public Relations source-lock: peer compilation keys are authoritative.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),bank=JSON.parse(fs.readFileSync(path.join(root,'data/public-relations-finals.json'),'utf8')),src=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.equal(bank.length,147);assert.equal(new Set(bank.map(q=>q.id)).size,147);
const correct=[
 {single:'A A A A A B A A A A A A B A A A A A A B',multiple:'ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD ABCD',judge:'对 对 对 对 对 对 对 对 对 对'},
 {single:'A A A A A A A A A A A A A A A A A A A A',multiple:'AB ABC AC ABCD ABC ABC AB ABC AC ABCD',judge:'对 对 对 对 对 对 对 对 对 错'},
 {single:'D C A D D D D D D C D D D D D D D D D D',multiple:'ABD ABD ABC ABC ABC ABC ABC ABC ABC CD',judge:'错 错 错 错 错 错 错 错 错 错'}];
const grade=new Function(src.slice(src.indexOf('function isAnswerCorrect('),src.indexOf('function escapeContentHtml('))+src.slice(src.indexOf('const reviewOnly='),src.indexOf('const regularQuestions='))+'return {reviewOnly,isAnswerCorrect};')();
for(let j=0;j<3;j++){const group=bank.slice(j*49,j*49+49);assert.equal(new Set(group.map(q=>q.homework)).size,1);assert.deepEqual(group.map(q=>q.type),[...Array(20).fill('single'),...Array(10).fill('multiple'),...Array(10).fill('judge'),...Array(9).fill('short')]);for(const [type,key] of Object.entries(correct[j])){const items=group.filter(q=>q.type===type);assert.deepEqual(items.map(q=>q.answer),key.split(' '));items.forEach((q,i)=>{assert.equal(q.sourceQuestionNumber,i+1);assert.equal(q.answerSource,'peer-corrected-compilation');assert.ok(q.question&&q.explanation&&q.sourceNote);if(type!=='judge')assert.deepEqual(Object.keys(q.options),['A','B','C','D']);assert.equal(grade.reviewOnly(q),false);assert.ok(grade.isAnswerCorrect(q.answer,q.answer,q.type));let wrong=type==='judge'?(q.answer==='对'?'错':'对'):q.answer==='A'?'B':'A';assert.equal(grade.isAnswerCorrect(wrong,q.answer,q.type),false);});}
 group.filter(q=>q.type==='short').forEach(q=>{assert.ok(q.reviewOnly&&grade.reviewOnly(q));assert.ok(q.answer.length>10);assert.equal(grade.isAnswerCorrect('已复习',q.answer,q.type),false);});}
assert.equal(bank.filter(q=>q.originalAnswer&&q.originalAnswer!==q.answer).length,25);assert.equal(bank.filter(q=>q.dispute).length,39);
assert.ok(bank.every(q=>!JSON.stringify(q).includes('同学订正汇编')&&!q.sourceNote.includes('同学')&&!q.detail));
for(const q of bank.filter(q=>q.dispute)){assert.equal(q.dispute.headline,'有争议');assert.ok(q.dispute.body.length>=30&&q.dispute.examNote.length>=12);assert.notEqual(q.dispute.body,q.dispute.examNote);}
assert.match(src,/const notice=renderStudyDispute\(q.dispute\)/);
assert.equal(bank.find(q=>q.id==='pr-2026-p3-multiple-09').answer,'ABC');assert.match(bank.find(q=>q.id==='pr-2026-p3-multiple-09').question,/不包括/);
assert.equal(bank.find(q=>q.id==='pr-2026-p3-single-15').answer,'D');assert.match(bank.find(q=>q.id==='pr-2026-p3-single-15').question,/包括/);
assert.match(src,/['"]刑事诉讼法学['"],['"]治安管理学['"],['"]管理学['"],['"]公关['"],['"]统计学['"]/);
console.log('Public Relations: 147 original positions, 120 objective answers locked to peer compilation, 27 self-review, 25 corrections, 39 disputes; source and grading passed.');
