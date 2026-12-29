// Validate the production graph before every Pages publish, then stamp its assets.
// Run: node tools/validate-stable-pages.js [--prepare <git SHA>]
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,c)=>fs.writeFileSync(path.join(root,p),c);
const source=read('index.html');
require('./validate-management-source.js');
require('./validate-public-security-source.js');
require('./validate-public-relations-source.js');
const bankMatch=source.match(/const SUBJECT_BANKS = (\{[\s\S]*?\});/);
assert.ok(bankMatch,'Missing canonical subject registry');
const banks=JSON.parse(bankMatch[1]),bySubject=new Map(),pages=new Set(['index.html','mindmap/index.html']);
// Test production explanation rendering with the real screenshot regression question.
function sourceBetween(start,end){
 const from=source.indexOf('function '+start+'('),to=source.indexOf('function '+end+'(',from+1);
 assert.ok(from>=0&&to>from,start+' missing from quiz renderer');return source.slice(from,to);
}
const {studyInline,studyExplanationLine,renderStudyDetail}=new Function(
 sourceBetween('escapeContentHtml','sanitizeMediaSrc')+
 sourceBetween('studyInline','quizVerdictGlyph')+
 sourceBetween('renderStudyDetail','renderStudyDispute')+
 'return {studyInline,studyExplanationLine,renderStudyDetail};'
)();
function readBank(url){
 return [].concat(url).flatMap(part=>{
  const rows=JSON.parse(read(local(part)));assert.ok(Array.isArray(rows)&&rows.length,'Empty bank file '+part);return rows;
 });
}
const regressionQuestion=readBank(banks['刑事诉讼法学']).find(q=>q.id==='zhonghe2026-005');
assert.ok(regressionQuestion,'Missing live highlight regression question');
const highlighted=renderStudyDetail(regressionQuestion.detail);
assert.match(highlighted,/<strong class="study-key">诉讼效率<\/strong>/);
assert.match(highlighted,/<strong class="study-key is-study-answer">BC<\/strong>/);
assert.match(highlighted,/<strong class="study-key is-study-warning">⚠ 核对提示<\/strong>/);
assert.match(highlighted,/<strong class="study-key is-study-source">来源<\/strong>/);
assert.equal(studyExplanationLine('没有标注的正文。'),'没有标注的正文。');
assert.match(studyInline('**<img src=x>**'),/&lt;img src=x&gt;/);
assert.doesNotMatch(studyExplanationLine('来源：<script>bad</script>'),/<script>/);

function local(url){assert.ok(url.startsWith('/study-hub/'),'Stable bank must use an explicit site path: '+url);const p=url.slice('/study-hub/'.length);assert.ok(!p.split('/').includes('..'));return p;}
for(const [subject,url] of Object.entries(banks)){
 const q=readBank(url);assert.ok(Array.isArray(q)&&q.length,'Empty bank '+subject);
 const ids=new Set();for(const item of q){assert.ok(typeof item.id==='string'&&item.id,'Missing question ID '+subject);assert.ok(!ids.has(item.id),'Duplicate question ID '+subject+' '+item.id);ids.add(item.id);}
 bySubject.set(subject,ids);console.log(subject+': '+q.length+' questions');
}
function load(p,name){const w={};new Function('window',read(p))(w);assert.ok(w[name],p+' missing '+name);return w[name];}
const catalog=load('mindmap/catalog.js','KnowledgeCatalog'),links=load('mindmap/question-links.js','StudyHubKnowledgeLinks'),nodesByChapter=new Map(),metaByChapter=new Map(),subjects=new Map();
assert.equal(catalog.schema,1);
function checkPageAssets(p){const html=read(p);for(const m of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)){
 const url=m[1];if(/^(?:https?:|\/\/|data:|#)/.test(url))continue;
 const clean=url.split(/[?#]/)[0];if(!/\.(?:js|mjs|css)$/i.test(clean))continue;
 const resolved=clean.startsWith('/study-hub/')?local(clean):path.posix.normalize(path.posix.join(path.posix.dirname(p),clean));
 assert.ok(fs.existsSync(path.join(root,resolved)),p+' missing asset '+resolved);
 }for(const x of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(x[1].trim())new Function(x[1]);}
for(const s of catalog.subjects){
 assert.ok(!subjects.has(s.id),'Duplicate map subject '+s.id);subjects.set(s.id,s);
 for(const c of s.chapters){
  const key=s.id+'/'+c.id;assert.ok(!nodesByChapter.has(key),'Duplicate chapter '+key);
  assert.ok(/^chapters\/[a-z0-9_-]+\/[a-z0-9_-]+\/[a-z0-9_.-]+\/index\.html$/i.test(c.href),'Invalid chapter entry '+c.href);
  const p='mindmap/'+c.href;pages.add(p);checkPageAssets(p);
  assert.match(read(p),/engine\/hub-bridge\.js/,'Missing integration bridge '+p);
  assert.match(read(p),/engine\/agent-ui\.js/,'Missing knowledge agent '+p);
  assert.match(read(p),/engine\/map-chrome\.js/,'Missing map chrome '+p);
  const chapter=load(path.posix.join(path.posix.dirname(p),'../chapter.js'),'KnowledgeChapter');
  assert.equal(chapter.id,key,'Chapter ID mismatch');assert.equal(chapter.title,c.title,'Chapter title mismatch');
  if(read(p).includes('/engine/v3/map.js'))for(const field of ['titleTerms','studyTerms']){
   assert.ok(chapter[field]&&typeof chapter[field]==='object'&&!Array.isArray(chapter[field]),'Missing V3 '+field+' '+key);
  }
  const nodes=new Map(),meta=new Map();
  function walk(n,id){assert.ok(typeof n.t==='string'&&n.t.trim()&&Array.isArray(n.c),'Malformed map node '+key+' '+id);nodes.set(id,n.t);meta.set(id,n.p);n.c.forEach((v,i)=>walk(v,id+'-'+i));}
  walk(chapter.data,'root');assert.equal(nodes.size,c.nodes,'Chapter node count '+key);nodesByChapter.set(key,nodes);metaByChapter.set(key,meta);
  console.log(key+': '+nodes.size+' nodes');
 }
}
// Flowcharts are distinct from tree maps: validate their own stage data and page.
let flowCount=0;
for(const s of catalog.subjects){
 const seen=new Set(s.chapters.map(c=>c.id));
 for(const c of s.flows||[]){
  assert.ok(!seen.has(c.id),'Duplicate graphic '+s.id+'/'+c.id);seen.add(c.id);
  assert.equal(c.kind,'flowchart');
  assert.match(c.href,/^flows\/[a-z0-9_-]+\/[a-z0-9_-]+\/[a-z0-9_.-]+\/index\.html$/i);
  const p='mindmap/'+c.href;pages.add(p);checkPageAssets(p);
  const html=read(p),match=html.match(/const S=(.*?);const flow=/s);
  assert.ok(match,'Missing flow data '+p);
  const stages=JSON.parse(match[1]);assert.equal(stages.length,c.stages);
  let count=stages.length;
  for(const stage of stages){assert.ok(stage.t&&stage.start&&Array.isArray(stage.notes),'Malformed flow stage');assert.ok(stage.branches==null||Array.isArray(stage.branches));count+=(stage.branches||[]).length+stage.notes.length;}
  assert.equal(count,c.nodes,'Flow node count '+c.id);
  assert.ok(html.includes('id="flow"')&&html.includes('id="q"'),'Missing flow UI');
  console.log(s.id+'/'+c.id+': '+count+' flow nodes');flowCount++;
 }
}
for(const [id,link] of Object.entries(links)){
 const subject=subjects.get(link.subject);assert.ok(subject,'Unknown link subject '+id);
 assert.ok(bySubject.get(subject.bankSubject??subject.name)?.has(id),'Question ID missing in correct subject '+id);
 const title=nodesByChapter.get(link.subject+'/'+link.chapter)?.get(link.node);
 assert.equal(title,link.title,'Broken node/title link '+id);
}
// Require an exact node for every criminal-procedure question in the production registry.
const criminal=readBank(banks['刑事诉讼法学']);
const criminalLinks=criminal.map(q=>{
 const l=links[q.id];assert.equal(l?.subject,'criminal-procedure','Missing criminal map link '+q.id);
 assert.match(l.node,/^root(?:-\d+)+$/,'Do not send a question to a chapter root '+q.id);
 const key=l.subject+'/'+l.chapter;
 assert.equal(metaByChapter.get(key)?.get(l.node),l.pages,'Broken focus citation '+q.id);
 return l;
});
assert.equal(criminalLinks.length,bySubject.get('刑事诉讼法学').size);
console.log(criminalLinks.length+' / '+criminal.length+' criminal questions link to exact non-root knowledge nodes');
// Management chapters 1–13 are backed by course slides or explicitly labelled quiz supplement.
const management=readBank(banks['管理学']);
const coveredManagement=management.filter(q=>/^mgmt2026-ch(?:[1-9]|1[0-3])-/.test(q.id));
for(const q of coveredManagement){
 const l=links[q.id];assert.equal(l?.subject,'management','Missing management map link '+q.id);
 assert.match(l.node,/^root(?:-\d+)+$/,'Do not send management question to chapter root '+q.id);
 assert.equal(metaByChapter.get(l.subject+'/'+l.chapter)?.get(l.node),l.pages,'Broken management focus citation '+q.id);
}
assert.equal(coveredManagement.length,403);
console.log(coveredManagement.length+' / '+coveredManagement.length+' management questions (chapters 1–13) link to verified nodes; chapter 14 pending source');
// The textbook topic list is a curated, complete, stable ID partition, not a tag cloud.
const topics=load('src/criminal-procedure-topics.js','StudyHubCriminalTopics');
assert.equal(topics.schema,1);assert.equal(topics.bankSubject,'刑事诉讼法学');
assert.ok(source.includes('/study-hub/src/criminal-procedure-topics.js'),'Canonical site must load the verified topic partition');
const exactLabels=[
 '刑事诉讼法概述','刑事诉讼法的基本原则','刑事诉讼中的专门机关和诉讼参与人','管辖','回避','辩护与代理','刑事证据与证明','强制措施','附带民事诉讼','期间、送达',
 '立案','侦查','起诉','刑事审判概述','第一审程序','第二审程序','死刑复核程序','审判监督程序','执行','未成年人刑事案件诉讼程序',
 '当事人和解的公诉案件诉讼程序','缺席审判程序','逃匿、死亡案件违法所得的没收程序','依法不负刑事责任的精神病人的强制医疗程序','附录：监察法易考知识点'
];
assert.deepEqual(topics.chapters.map(ch=>ch.label),exactLabels,'Match the 25 textbook labels and order, no additional chapters');
const fullSet=new Set(criminal.map(q=>q.id)),assigned=new Map();
const guided=['003','009','023','034','045','050','065','082','099','105','111','116','133','143','152','182','194','199','207','221','231','235','240','243','249'];
for(const [i,ch] of topics.chapters.entries()){
 assert.equal(ch.id,String(i+1).padStart(2,'0'),'Stable topic number');
 assert.equal(ch.guide,'book-p'+guided[i],'Topic must correspond to its real textbook guide chapter');
 assert.ok(nodesByChapter.has('criminal-procedure/'+ch.guide),'Missing guide '+ch.guide);
 assert.ok(Array.isArray(ch.questionIds),'Missing topic list '+ch.id);
 for(const id of ch.questionIds){
  assert.ok(fullSet.has(id),'Unknown criminal question in topic '+id);
  assert.ok(!assigned.has(id),'Question assigned more than once '+id);
  assigned.set(id,ch.id);
 }
}
assert.deepEqual([...fullSet].filter(id=>!assigned.has(id)),[],'Every question must have one reviewed textbook topic');
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const duplicateTopics=new Map();
for(const q of criminal){
 const form=JSON.stringify([normalize(q.question),Object.values(q.options??{}).map(normalize).sort()]);
 const current=assigned.get(q.id),prior=duplicateTopics.get(form);
 if(prior)assert.equal(current,prior.topic,'Same normalized question + options split between topics: '+prior.id+' and '+q.id);
 duplicateTopics.set(form,{id:q.id,topic:current});
}
console.log('25 exact textbook topics · '+assigned.size+' one-topic IDs · '+duplicateTopics.size+' unique normalized question/option texts');

// Imported historical papers remain separate, complete, and linked by actual ID.
const archives=criminal.filter(q=>q.id.startsWith('cpl-finals-p'));
assert.equal(archives.length,295,'Expected five complete historical papers');
for(let i=1;i<=5;i++){
 const paper=archives.filter(q=>q.id.startsWith('cpl-finals-p'+i+'-'));
 for(const [type,count] of Object.entries({judge:15,single:25,multiple:10,short:9})){
  assert.equal(paper.filter(q=>q.type===type).length,count,'Paper '+i+' missing '+type);
 }
}
for(const q of archives){
 assert.equal(q.answerSource,'archived-paper',q.id);
 assert.ok(q.answer?.trim()&&q.explanation?.trim()&&q.detail?.trim(),'Missing answer or rationale '+q.id);
 assert.ok(links[q.id]?.subject==='criminal-procedure'&&links[q.id].node!=='root','Missing map focus '+q.id);
 assert.equal(q.reviewOnly, q.type==='short', 'Only subjective questions are self-review: '+q.id);
 if(q.type==='judge')assert.ok(['对','错'].includes(q.answer),q.id);
 if(q.type==='multiple'||q.type==='single'){
  assert.ok((q.type==='single'?/^[A-D]$/:/^[A-D]{2,4}$/).test(q.answer),q.id);
  assert.equal([...new Set(q.answer)].sort().join(''),q.answer,q.id);
  for(const letter of 'ABCD')assert.ok(q.options?.[letter]?.trim()&&q.optionAnalysis?.[letter]?.trim(),'Incomplete option '+q.id+' '+letter);
 }
}
// Evaluate the production grading predicate against every actual archived question,
// including stale historical objective flags from a cached bank.
const gradeScope=new Function(source.slice(source.indexOf('function isAnswerCorrect('),source.indexOf('function escapeContentHtml('))
    +source.slice(source.indexOf('const reviewOnly='),source.indexOf('const regularQuestions='))
    +'return {reviewOnly,isAnswerCorrect};')();
for(const q of archives){
 const self=q.type==='short';
 assert.equal(gradeScope.reviewOnly({...q,reviewOnly:true}),self,q.id);
 assert.equal(gradeScope.isAnswerCorrect(self?'已复习':q.answer,q.answer,q.type),!self,q.id);
}
assert.equal(archives.filter(q=>!gradeScope.reviewOnly(q)).length,250);
// Test the production page-link renderer and guard against treating slide or
// historical exam positions as printed textbook pages.
const renderBookTest=new Function('window','knowledgeChapter','escapeContentHtml','navigator','currentSubject',
 source.slice(source.indexOf('const quizBookIcon='),source.indexOf('function openKnowledgeMap('))+'return {quizBookPages,quizBookAction};'
)({StudyHubKnowledgeLinks:links},(subject,chapter)=>({c:catalog.subjects.find(s=>s.id===subject)?.chapters.find(c=>c.id===chapter)}),
 String,{userAgent:'Chromium'},'刑事诉讼法学');
assert.deepEqual(renderBookTest.quizBookPages('159–161、164–165'),[159,160,161,164,165]);
assert.deepEqual(renderBookTest.quizBookPages('卷三·单选21'),[]);
assert.deepEqual(renderBookTest.quizBookPages('256'),[]);
const textbookLinks=criminal.filter(q=>/^book-p\d{3}$/.test(links[q.id]?.chapter??''));
for(const q of textbookLinks)assert.ok(renderBookTest.quizBookAction(q),q.id);
for(const q of criminal)if(!/^book-p\d{3}$/.test(links[q.id]?.chapter??''))assert.equal(renderBookTest.quizBookAction(q),'',q.id);
assert.match(renderBookTest.quizBookAction({id:'cxlf-hw1-q11'}),/criminal-reader\/\?page=11/);
assert.match(read('v1.2/index.html'),/location\.replace\('\/study-hub\/'\+location\.search\+location\.hash\)/);
assert.equal(JSON.parse(read('manifest.webmanifest')).start_url,'/study-hub/');
assert.match(read('android/app/src/main/java/io/github/c666249/studyhub/MainActivity.kt'),/STUDY_HUB_URL = "https:\/\/c666249\.github\.io\/study-hub\/"/);
assert.match(source,/\(entry\.s\.bankSubject\?\?entry\.s\.name\)!==currentSubject/);
assert.match(source,/function refreshStudyContent\(/);
// Unstamped pages still revalidate. Immutable deployment URLs can use the browser cache.
assert.match(source,/if\(studyHubRevision&&url\.origin===location\.origin\)url\.searchParams\.set\('rev',studyHubRevision\)/);
assert.match(source,/const revision=studyHubBankRevisions\[path\]\|\|studyHubRevision/);
assert.match(source,/return \{url:url.href,cache:revision\?'default':'no-cache'\}/);
const legalCorrection=load('mindmap/chapters/criminal-procedure/book-p221/chapter.js','KnowledgeChapter');
assert.equal(nodesByChapter.get('criminal-procedure/book-p221').get('root-3-4'),'撤销附条件不起诉并起诉，或期满不起诉');
assert.ok(legalCorrection.nodeTitleAliases?.['root-3-4']?.includes('撤销起诉还是期满不起诉'),'Preserve bookmarked deep link to the exact corrected node');
console.log('Validated '+Object.keys(links).length+' precise question-to-node links and canonical entries');
// Keep source-grounded annotation checks in the existing Pages acceptance gate.
require('./validate-quiz-ink.js');
if(process.argv[2]==='--prepare'){
 const rev=process.argv[3];assert.match(rev,/^[a-f0-9]{40}$/);
 const {createHash}=require('node:crypto');
 const bankRevisions=Object.fromEntries(Object.values(banks).flat().map(url=>[
  url,createHash('sha256').update(fs.readFileSync(path.join(root,local(url)))).digest('hex').slice(0,20)
 ]));
 for(const p of pages){
  let html=read(p);
  html=html.replace(/<head(?:\s[^>]*)?>/i,m=>m+'<meta name="studyhub-revision" content="'+rev+'">');
  if(p==='index.html')html=html.replace('</head>',()=>'<script type="application/json" id="studyhub-bank-revisions">'+JSON.stringify(bankRevisions).replace(/</g,'\\u003c')+'</script>\n</head>');
  // Version only local JS/CSS. Historical demos and Lab are not touched.
  html=html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"]+)(")/g,(m,a,url,b)=>{
    if(/^(?:https?:|\/\/|data:|#)/.test(url)||!/\.(?:js|mjs|css)(?:[?#]|$)/i.test(url))return m;
    const hash=url.indexOf('#'),before=hash<0?url:url.slice(0,hash),after=hash<0?'':url.slice(hash);
    // The fixed quiz entry uses each directly loaded file's own digest:
    // a UI-only release must not invalidate 34 unchanged boot resources.
    // Other canonical knowledge pages keep the existing release-wide stamp.
    let assetRevision=rev;
    if(p==='index.html'){
      const pageUrl='https://c666249.github.io/study-hub/'+p;
      const declaredBase=html.match(/<base\b[^>]*\bhref="([^"]+)"/i)?.[1];
      const resolved=new URL(before,new URL(declaredBase||pageUrl,pageUrl));
      const file=local(decodeURIComponent(resolved.pathname));
      assetRevision=createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex').slice(0,20);
    }
    return a+before+(before.includes('?')?'&':'?')+'rev='+assetRevision+after+b;
  });
  write(p,html);
 }
 write('stable-release.json',JSON.stringify({revision:rev,banks:Object.fromEntries([...bySubject].map(([k,v])=>[k,v.size])),chapters:nodesByChapter.size,flowcharts:flowCount,links:Object.keys(links).length},null,2)+'\n');
 console.log('Stamped active Stable and Knowledge pages at '+rev);
}
