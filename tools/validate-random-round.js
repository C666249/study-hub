// Exercise the production round/answer functions; deterministic storage and RNG.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function between(start,end){const a=source.indexOf(start),b=source.indexOf(end,a+1);assert.ok(a>=0&&b>a);return source.slice(a,b);}
const create=new Function('localStorage','Math',[
 between('function readStudyMap(','function wrongAttemptKey('),
 between('function redoScope(','function practiceWrongIds('),
 between('function shuffleArray(','// ============================================================'),
 "let currentSubject='管理学',currentRedoSession=null,questionList=[],currentQuestionIndex=0;",
 'return {openRedoRound,redoScope,redoStorageKey,randomRoundOrder,persistRedoRound,bind(s,qs,i){currentRedoSession=s;questionList=qs;currentQuestionIndex=i},subject(s){currentSubject=s}}'
].join('\n'));
const values=new Map(),localStorage={getItem:key=>values.get(key)??null,setItem:(key,val)=>values.set(key,String(val))};
const rng=Object.create(Math);rng.random=()=>.999; // pathological identical Fisher–Yates
const api=create(localStorage,rng);
const qs=['a','b','c','d'].map(id=>({id})),opts={hw:'一'};
values.set('studyhub_progress_管理学','{"a":"A"}');
const a=api.openRedoRound(opts,qs);
assert.deepEqual(a.round.ids,['b','a','c','d']);
api.bind(a,a.round.ids.map(id=>({id})),2);api.persistRedoRound('b','B');
const resumed=api.openRedoRound(opts,qs);
assert.equal(resumed.id,a.id);assert.deepEqual(resumed.round.ids,a.round.ids);assert.equal(resumed.round.cursor,'c');assert.equal(resumed.round.answers.b,'B');
assert.equal(values.get('studyhub_progress_管理学'),'{"a":"A"}');
const premature=api.openRedoRound({...opts,redoRestart:true},qs);assert.equal(premature.id,a.id);
const extended=api.openRedoRound(opts,[...qs,{id:'e'}]);assert.deepEqual(extended.round.ids,['b','a','c','d','e']);
const removed=api.openRedoRound(opts,qs.filter(q=>q.id!=='b'));assert.deepEqual(removed.round.ids,['a','c','d']);assert.equal(removed.round.answers.b,'B');assert.equal(removed.round.cursor,'c');
const key=api.redoStorageKey(),scope=api.redoScope(opts),rounds=JSON.parse(values.get(key));
rounds[scope]={id:'legacy',ids:qs.map(q=>q.id),answers:{a:'A'},cursor:'c'};
values.set(key,JSON.stringify(rounds));
const legacy=api.openRedoRound(opts,qs);assert.equal(legacy.id,'legacy');assert.deepEqual(legacy.round.ids,['a','b','c','d']);assert.deepEqual(legacy.round.answers,{a:'A'});assert.equal(legacy.round.cursor,'c');
api.bind(legacy,qs,3);for(const q of qs)api.persistRedoRound(q.id,'A');
const next=api.openRedoRound({...opts,redoRestart:true},qs);assert.notEqual(next.id,legacy.id);assert.notDeepEqual(next.round.ids,legacy.round.ids);assert.deepEqual(next.round.answers,{});assert.equal(next.round.cursor,next.round.ids[0]);
api.bind(legacy,qs,0);api.persistRedoRound('a','Z');assert.deepEqual(api.openRedoRound(opts,qs).round.answers,{});
const globalRound=api.openRedoRound({},qs);assert.notEqual(globalRound.scope,next.scope);
api.subject('统计学');assert.notEqual(api.openRedoRound(opts,qs).key,key);
console.log('PASS: changed order, exact resume, scope isolation, legacy progress migration, updated banks, premature/stale restarts, new round and main answers preserved');
