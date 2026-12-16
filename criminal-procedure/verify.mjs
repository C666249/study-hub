import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const dir=new URL(".",import.meta.url);
const files=["data.js","core.js","pages-home.js","pages-study.js","knowledge-links.js","pages-quiz.js","pages-review.js","app.js"];
const read=name=>fs.readFileSync(new URL(name,dir),"utf8");
for(const file of files){new vm.Script(read(file),{filename:file});console.log("syntax ok:",file)}
const context={window:{}};vm.runInNewContext(read("data.js"),context,{filename:"data.js"});
const data=context.window.LEXFLOW_DATA;
assert.ok(data&&Array.isArray(data.units)&&Array.isArray(data.questions));
assert.equal(data.units.length,10);
assert.equal(data.questions.length,54);
assert.equal(new Set(data.questions.map(x=>x.id)).size,data.questions.length);
const unitIds=new Set(data.units.map(x=>x.id));
for(const q of data.questions){
  assert.ok(unitIds.has(q.unit),"unknown unit: "+q.id);
  assert.ok(["single","multi"].includes(q.type),q.id);
  const keys=Object.keys(q.options),reasons=Object.keys(q.reasons);
  assert.deepEqual(keys,["A","B","C","D"],"four options: "+q.id);
  assert.deepEqual(reasons,keys,"explanation for each option: "+q.id);
  assert.ok(q.answer.length>=1&&q.answer.every(x=>keys.includes(x)),"answer keys: "+q.id);
  if(q.type==="single")assert.equal(q.answer.length,1,"single answer: "+q.id);
  for(const k of keys)assert.ok(q.reasons[k].trim().length>=8,"reason too short: "+q.id+" "+k);
  assert.ok(q.analysis&&q.analysis.length>=15,"detailed analysis: "+q.id);
  assert.ok(q.source&&q.stem,"source & stem: "+q.id);
}
const index=read("index.html");
for(const file of files)assert.ok(index.includes('src="./'+file+'?v='),"script not imported: "+file);
assert.ok(index.includes("styles.css"));
console.log("PASS 54 questions, 10 units, unique ids, all options explained, app scripts and CSS imported");
vm.runInNewContext(read("knowledge-links.js"),context,{filename:"knowledge-links.js"});
const links=context.window.LEXFLOW_KNOWLEDGE_LINKS;
assert.equal(Object.keys(links).length,data.questions.length);
const maps=new Map();
for(const q of data.questions){
  const h=links[q.id];assert.ok(h,q.id);
  assert.match(h.chapter,/^(book-p[0-9]{3}|past-paper-review|quiz-concept-review)$/);
  assert.match(h.node,/^root(?:-[0-9]+)+$/);
  if(!maps.has(h.chapter)){
    const context={window:{}};
    vm.runInNewContext(read("../mindmap/chapters/criminal-procedure/"+h.chapter+"/chapter.js"),context);
    maps.set(h.chapter,context.window.KnowledgeChapter);
    assert.match(read("../mindmap/chapters/criminal-procedure/"+h.chapter+"/v1/index.html"),/engine\/hub-bridge\.js/);
  }
  let dest=maps.get(h.chapter).data;
  for(const idx of h.node.slice(5).split("-").map(Number)){
    dest=dest.c[idx];assert.ok(dest,q.id+" "+h.node);
  }
  assert.equal(dest.t,h.title,q.id);
}
console.log("PASS 54 诉研 questions each target a real, exactly titled Knowledge Map node");
