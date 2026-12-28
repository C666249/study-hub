const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const agent=require('../mindmap/engine/agent-core.js'),root=path.resolve(__dirname,'..');
const load=(p,k)=>{const w={};new Function('window',fs.readFileSync(path.join(root,p),'utf8'))(w);return w[k]};
(async()=>{
 const catalog=load('mindmap/catalog.js','KnowledgeCatalog');let n=0;
 for(const s of catalog.subjects)for(const c of s.chapters){
  const p=path.posix.join('mindmap',c.href),chapter=load(path.posix.join(path.posix.dirname(p),'../chapter.js'),'KnowledgeChapter');
  const focused=[],tools=agent.createTools(chapter,id=>focused.push(id));
  assert.equal(tools.rows.length,c.nodes);assert.equal(JSON.parse(tools.context).nodes.length,c.nodes);
  const node=tools.rows.at(-1);assert.equal(tools.execute('read_nodes',{ids:[node.id]}).nodes[0].text,node.text);
  assert.ok(tools.search(node.title,20).some(r=>r.title===node.title));
  assert.throws(()=>tools.execute('eval',{code:'alert(1)'}));assert.throws(()=>tools.execute('focus_node',{id:'root-invalid'}));
  const other=tools.rows.find(r=>r.id==='root-0');assert.ok(tools.execute('compare_nodes',{ids:[other.id,node.id]}).relations.length);
  const result=await agent.run({tools,question:'定位最后一个节点',ask:async(msgs,step)=>step===0?JSON.stringify({tool_calls:[{name:'read_nodes',arguments:{ids:[node.id]}},{name:'focus_node',arguments:{id:node.id}}]}):JSON.stringify({answer:'定位知识点',references:[node.id,'made-up']})});
  assert.equal(result.focus,node.id);assert.deepEqual(result.references,[node.id]);assert.equal(focused.length,0);
  assert.ok(tools.focus(result.focus));assert.deepEqual(focused,[node.id]);
  const html=fs.readFileSync(path.join(root,p),'utf8');assert.ok(html.includes('engine/agent-ui.js'));assert.ok(html.includes('engine/agent-core.js'));n+=c.nodes;
 }
 assert.equal(agent.parse('泰勒、法约尔、韦伯分别代表科学管理、一般管理和科层制理论。').answer,'泰勒、法约尔、韦伯分别代表科学管理、一般管理和科层制理论。');assert.throws(()=>agent.parse('{bad json'));assert.throws(()=>agent.parse('{"tool_calls":[1,2,3,4,5]}'));
 assert.equal(agent.streamPreview('{"tool_calls":['),'');assert.equal(agent.parse('<answer>**泰勒**</answer>').answer,'**泰勒**');assert.equal(agent.parse('<think>private</think>正常').answer,'正常');
 const chapter={title:'test',data:{t:'root',p:'1',d:'content',c:[]}};
 const ordinary=await agent.run({tools:agent.createTools(chapter,()=>{}),question:'泰勒 法约尔 韦伯的贡献地位对比',ask:async(msgs)=>{assert.ok(msgs[0].content.includes('通识知识'));return '泰勒：科学管理；法约尔：一般管理；韦伯：科层制理论。'}});assert.ok(ordinary.answer.includes('韦伯'));assert.equal(ordinary.focus,null);
 await assert.rejects(agent.run({tools:agent.createTools(chapter,()=>{}),question:'loop',ask:async()=>JSON.stringify({tool_calls:[{name:'chapter_outline',arguments:{}}]})}),/上限/);

 // Host adapter fixture uses actual chapter/catalog/link identities; no network or model.
 const vm=require('node:vm');
 const actual=load('mindmap/chapters/management/chapter-03/chapter.js','KnowledgeChapter');
 const actualLinks=load('mindmap/question-links.js','StudyHubKnowledgeLinks');
 const q={id:'mgmt2026-ch3-single-1',question:'测试题干',options:['甲','乙'],answer:'A',explanation:'测试解析'};
 const entry={s:catalog.subjects.find(x=>x.id==='management'),c:catalog.subjects.find(x=>x.id==='management').chapters.find(x=>x.id==='chapter-03')};
 const calls=[],listeners=[],classes=new Set();
 const classList={contains:k=>classes.has(k),add:k=>classes.add(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k);return on;}};
 let releaseChapter,chapterFetches=0;
 const ctx={console,AbortController,setTimeout,clearTimeout,currentView:'quiz',currentSubject:'管理学',currentTheme:'light',currentQuestionIndex:0,questionList:[q],ALL_QUESTIONS:[q],knowledgeOverlay:null,aiChatOpen:false,
  StudyHubMapAgent:agent,StudyHubKnowledgeLinks:actualLinks,document:{querySelector:()=>({classList})},
  versionStudyUrl:x=>x,knowledgeChapter:(a,b)=>a==='management'&&b==='chapter-03'?entry:null,
  fetch:(u,{signal})=>{chapterFetches++;return new Promise((resolve,reject)=>{
   signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true});
   releaseChapter=()=>resolve({ok:true,text:async()=>fs.readFileSync(path.join(root,u.replace('/study-hub/','')),'utf8')});
  })},
  history:{state:{modal:null},pushState(s){this.state=s},back(){calls.push('back')}},
  routeState:modal=>({modal}),openRouteOverlay(kind){ctx.history.state={modal:kind}},
  turnQuizQuestion(i){calls.push(['quiz',i])},startPractice(opts){calls.push(['practice',opts.startId])},
  openKnowledgeMap(e,l){calls.push(['map',l.node])},closeRouteOverlay(){calls.push('close-map')},
  addEventListener(t,f){if(t==='popstate')listeners.push(f)}
 };
 let shown=false,busy=false,activeScene,activeTools;
 ctx.StudyHubMapAgentUI={isOpen:()=>shown,isBusy:()=>busy,setContext(s,t){activeScene=s;activeTools=t;return true},offerContext(s,t,replace){activeScene=s;activeTools=t},show(){shown=true},hide(){shown=false},close(){shown=false;ctx.StudyHubAgentHost.onClose()}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'src/unified-study-agent.js'),'utf8'),ctx);
 ctx.StudyHubUnifiedAgent.toggleQuiz();
 assert.ok(shown,'quiz panel must open even while the chapter request is pending');
 assert.equal(activeScene.kind,'quiz');assert.equal(activeScene.chapterId,null);assert.equal(JSON.parse(activeTools.context).currentQuestion.id,q.id);assert.ok(activeTools.get('question:'+q.id));
 assert.equal(chapterFetches,1);releaseChapter();await new Promise(setImmediate);
 assert.ok(activeTools.get(actualLinks[q.id].node));
 const retained=activeTools;busy=true;ctx.StudyHubMapAgentUI.close();ctx.history.state={modal:null};ctx.StudyHubUnifiedAgent.routeClosed();await ctx.StudyHubUnifiedAgent.toggleQuiz();assert.ok(shown,'busy quiz must reopen');assert.notEqual(activeTools,retained,'visible context must refresh while the request retains its own immutable tools');assert.equal(JSON.parse(activeTools.context).currentQuestion.id,q.id);await new Promise(setImmediate);busy=false;
 const realNode=activeTools.get(actualLinks[q.id].node);
 assert.ok(ctx.StudyHubAgentHost.openReference({id:realNode.id,title:realNode.title,context:{chapterId:actual.id,subject:'管理学'}}));
 ctx.StudyHubAgentHost.onClose();ctx.history.state={modal:null};ctx.StudyHubUnifiedAgent.routeClosed();listeners.splice(0).forEach(f=>f());assert.ok(calls.some(x=>Array.isArray(x)&&x[0]==='map'));
 const frame={KnowledgeChapter:actual,StudyHubMapNavigation:{focus(id){calls.push(['focus',id]);return true}}};
 ctx.knowledgeOverlay={frame:{contentWindow:frame},shell:{dataset:{theme:'light'}}};ctx.history.state={modal:'knowledge'};
 assert.equal(ctx.StudyHubUnifiedAgent.openMap({}),false);
 assert.equal(ctx.StudyHubUnifiedAgent.openMap(frame),true);assert.ok(shown);assert.ok(classes.has('agent-map-mode')&&classes.has('agent-map-arming'));assert.equal(activeScene.kind,'map');assert.equal(JSON.parse(activeTools.context).currentQuestion,null);assert.ok(activeTools.get('question:'+q.id));
 assert.ok(ctx.StudyHubAgentHost.openReference({id:realNode.id,title:realNode.title,context:{chapterId:actual.id,subject:'管理学'}}));assert.ok(calls.some(x=>Array.isArray(x)&&x[0]==='focus'));
 ctx.StudyHubAgentHost.onClose();assert.equal(ctx.StudyHubUnifiedAgent.isMapOpen(),true,'nested map marker must survive until popstate');
 ctx.history.state={modal:'knowledge'};ctx.StudyHubUnifiedAgent.routeClosed();assert.equal(shown,false);assert.equal(ctx.StudyHubUnifiedAgent.isMapOpen(),false);assert.ok(ctx.knowledgeOverlay);
 console.log('Unified Agent host: quiz context, actual linked node, same shell, map context, validated frame, precise navigation and nested back route passed.');
 console.log('All registered chapters, full context, search/read/compare, validated focus and bounded tool loop passed; '+n+' nodes');
})().catch(e=>{console.error(e);process.exitCode=1});
