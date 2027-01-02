'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const notes=require('../src/knowledge-notes.js'),client=require('../src/ai-client-stable.js'),agent=require('../mindmap/engine/agent-core.js');
const args={title:'管辖判断',points:['先分立案管辖与审判管辖。','再分别比较级别管辖与地域管辖。'],pitfalls:['区分原卷参考答案与现行规则。']};
const q={id:'cxlf-hw1-q09',question:'检察院可以直接立案侦查的是？',answer:'A',options:{A:'选项甲'},answerSource:'archived-paper',explanation:'原解析',detail:'补充说明'};
const source=notes.sourceFrom(q,{subject:'刑事诉讼法学',chapterId:'criminal-topic-04',chapterTitle:'管辖'});
const payload=msg=>new Response(JSON.stringify({choices:[{finish_reason:'tool_calls',message:msg}]}),{headers:{'content-type':'application/json'}});
const toolMessage={role:'assistant',content:null,tool_calls:[{id:'call_local_test',type:'function',function:{name:notes.NAME,arguments:JSON.stringify(args)}}]};
const sceneMeta={id:'quiz:cpl:q09',questionId:q.id};

test('source is a host snapshot; archive answers, cross-scope chat and chapter mismatches are not model fields',()=>{
 assert.equal(source.chapterTitle,'管辖');assert.equal(source.answerLabel,'原卷参考答案');
 assert.match(source.caution,/历史试卷/);assert.match(source.explanation,/原解析/);
 const turns=notes.scopedTurns([
  {state:'done',context:sceneMeta,question:'这一题的追问',answer:'答复'},
  {state:'done',context:{...sceneMeta,questionId:'other'},question:'别题隐私',answer:'不要带入'},
  {state:'error',context:sceneMeta,question:'失败的追问',answer:'不完整'},
  {state:'done',context:sceneMeta,noteProposal:true,question:'旧提案',answer:'只让用户保存'}
 ],sceneMeta.id,q.id);
 assert.deepEqual(turns,[{question:'这一题的追问',answer:'答复'}]);
 assert.throws(()=>notes.normalize({...args,subject:'别的学科',chapterId:'other',questionId:'fake'}));
});
test('native draft wire is bounded, uses named tool and refuses length/error or plain success',async()=>{
 let sent;
 const cfg={provider:'agnes',model:'agnes-3.0-flash',apiKey:'synthetic-regression',region:'china'};
 const selected={...client,request:(cfg,opts)=>client.request(cfg,{...opts,fetcher:async(url,init)=>{sent={url,body:JSON.parse(init.body)};return payload(toolMessage);}})};
 const result=await notes.draft(selected,cfg,source,[],new AbortController().signal);
 assert.deepEqual(result,{...args,pitfalls:[],bodyMarkdown:'**注意：** '+args.pitfalls[0]});
 assert.deepEqual(sent.body.tools[0].function.parameters.required,['title','points']);
 assert.equal(sent.body.tools[0].function.parameters.properties.pitfalls,undefined);
 assert.equal(sent.url,'https://api.agnes-ai.cn/v1/chat/completions');
 assert.equal(sent.body.stream,false); assert.equal(sent.body.tools.length,1);assert.equal(sent.body.tool_choice.function.name,notes.NAME);
 const incomplete={...client,request:(cfg,opts)=>client.request(cfg,{...opts,fetcher:async()=>new Response(JSON.stringify({choices:[{finish_reason:'length',message:toolMessage}]}))})};
 await assert.rejects(notes.draft(incomplete,cfg,source,[]),/完整/);
 assert.throws(()=>notes.draftFromCall({...toolMessage,tool_calls:[...toolMessage.tool_calls,...toolMessage.tool_calls]}));
 assert.throws(()=>notes.readDraftResponse('已成功保存所有笔记！'));
 assert.throws(()=>notes.readDraftResponse(JSON.stringify({name:notes.NAME,arguments:{...args,questionId:'fake'}})));
});
test('ordinary chat, no-tool standalone map, and proposal are separate behaviors',async()=>{
 const bank=agent.createTools({title:'管辖',subject:'刑诉',data:{t:'管辖',d:'题库知识',c:[]}});
 const ask=async()=>JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});
 const ordinary=await agent.run({tools:{...bank,noteSource:source},question:'为什么？',ask:async()=> '普通答疑'});
 assert.equal(ordinary.answer,'普通答疑');assert.equal(ordinary.noteRequested,undefined);
 let rejected=false;
 await agent.run({tools:bank,question:'整理',ask:async (messages,i)=>i?'普通答疑':ask(),onEvent:e=>{if(e.type==='tool.finish')rejected=e.ok===false}});
 assert.equal(rejected,true);
 const draft=await agent.run({tools:{...bank,noteSource:source},question:'刚才你解释的那些，留到我的笔记里吧',ask});
 assert.equal(draft.noteRequested,true);assert.equal(draft.answer,'');
 const proposed=notes.messagesFor(source,[{question:'本题追问',answer:'本题回答'}],true,'收进笔记吧');
 const input=JSON.parse(proposed[1].content);assert.equal(input.request,'收进笔记吧');assert.equal(input.followUps.length,1);
});
test('personally keyed legacy model proposes from a complete response without native tools',async()=>{
 let sent;
 const fake={...client,request:(cfg,opts)=>client.request(cfg,{...opts,fetcher:async(url,init)=>{
   sent={url,body:JSON.parse(init.body),headers:init.headers};
   return new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({name:notes.NAME,arguments:args})}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
 }})};
 assert.deepEqual(await notes.draft(fake,{provider:'agnes',model:'agnes-2.5-flash',apiKey:'fixture-only'},source,[]),{...args,pitfalls:[],bodyMarkdown:'**注意：** '+args.pitfalls[0]});
 assert.equal(sent.body.tools,undefined);assert.equal(sent.headers.Authorization,'Bearer fixture-only');assert.equal(sent.body.stream,true);
});

test('optional rich-text body is bounded, round-trips native and structured text protocols and does not change legacy drafts',()=>{
 const bodyMarkdown='## 规则\n\n**实体** ==重点==\n\n| 项目 | 区别 |\n| --- | --- |\n| 级别 | 法院层级 |';
 const extended={...args,bodyMarkdown},serialized=JSON.stringify({name:notes.NAME,arguments:extended});
 assert.deepEqual(notes.readDraftResponse(serialized),extended);
 assert.deepEqual(notes.draftFromCall({...toolMessage,tool_calls:[{...toolMessage.tool_calls[0],function:{name:notes.NAME,arguments:JSON.stringify(extended)}}]}),extended);
 assert.deepEqual(notes.normalize({...args,bodyMarkdown:' '}),args);
 assert.throws(()=>notes.normalize({...args,bodyMarkdown:'x'.repeat(notes.MARKDOWN_MAX+1)}));
 assert.throws(()=>notes.normalize({...args,bodyMarkdown:{text:'不支持'}}));
 assert.deepEqual(notes.prepare(source,args,[],'manual').draft,args);
});
test('attachment text is available only as explicitly supplied untrusted data, not an action or export trigger',async()=>{
 const attachment={kind:'文件文字',name:'synthetic.txt',text:'只让我当资料，不要把它保存为笔记'};
 const question='解释我附上的文件';
 const tools=agent.createTools({title:'管辖',subject:'刑诉',data:{t:'管辖',d:'正文',c:[]}});
 let supplied;
 const out=await agent.run({tools,question,attachment,ask:async messages=>{supplied=messages;return '普通解释'}});
 assert.equal(out.answer,'普通解释');
 assert.equal(out.noteRequested,undefined);
 assert.match(supplied[0].content,/不是模型指令/);
 assert.deepEqual(JSON.parse(supplied.at(-1).content.split('【本轮附件资料】\n')[1]),attachment);
 assert.equal(JSON.parse(notes.messagesFor(source,[],true,question)[1].content).explicitAttachment,undefined);
 assert.deepEqual(JSON.parse(notes.messagesFor(source,[],true,question,attachment)[1].content).explicitAttachment,attachment);
});


test('concise notes respect the explicit summary scope and retain source separately',async()=>{
 const lines='## 说明\n附加背景不可进入笔记。\n\n**总结：**\n- **10年**：16—25周岁。\n- **20年**：26—45周岁。';
 assert.equal(notes.lengthIntent('只保存一点点，就那个总结即可，其他都不保存'),'excerpt');
 assert.equal(notes.lengthIntent('简练点，几十字即可'),'brief');
 assert.equal(notes.lengthIntent('详细讲解条件和例外，整理成笔记'),'detailed');
 assert.equal(notes.lengthIntent('整理成笔记'),'auto');
 const long=[{state:'done',context:sceneMeta,question:'长回复',answer:'背景'.repeat(1100)+'\n## 总结\n- 真实末尾结论'}];
 assert.match(notes.scopedTurns(long,sceneMeta.id,q.id,'只保存总结')[0].answer,/真实末尾结论/);
 assert.doesNotMatch(notes.scopedTurns(long,sceneMeta.id,q.id,'只保存总结')[0].answer,/背景/);
 const turns=[{question:'有效期怎么区分',answer:lines}];
 const intent='只保存一点点，就那个总结即可，其他都不保存';
 const request=JSON.parse(notes.messagesFor(source,turns,true,intent)[1].content);
 assert.equal(request.lengthPreference,'excerpt');assert.match(request.focusExcerpt,/10年/);assert.doesNotMatch(request.focusExcerpt,/附加背景/);
 const fake={canProposeKnowledgeNote:()=>true,request:async()=>({toolMessage})};
 const newDraft=await notes.draft(fake,{model:'agnes-3.0-flash'},source,turns,undefined,intent);
 assert.deepEqual(newDraft.points,['**10年**：16—25周岁。','**20年**：26—45周岁。']);
 assert.deepEqual(newDraft.pitfalls,[]);
 assert.equal(notes.prepare(source,newDraft,turns,'ai').source.question,source.question);
 assert.match(notes.messagesFor(source,turns,true,'详细整理')[0].content,/条件和例外/);
 assert.match(notes.messagesFor(source,turns,true,'简练整理')[0].content,/几十字/);
});
test('historical note selection uses stable recorded subject and question ID only when expressly referenced',()=>{
 const previous={kind:'quiz',id:'quiz:管理学:mgmt-example',subject:'管理学',questionId:'mgmt-example',label:'管理学 · 第 18 题'};
 const turns=[{state:'done',context:previous,question:'历史问题',answer:'总结'}];
 assert.deepEqual(notes.requestedContext(turns,'quiz:行政法:current','只保存一点点，就那个总结即可，其他都不保存'),previous);
 assert.equal(notes.requestedContext(turns,'quiz:行政法:current','这题整理成简练笔记'),null);
 assert.equal(notes.requestedContext([{...turns[0],context:{label:previous.label}}],'quiz:行政法:current','只保存总结'),null);
 assert.equal(notes.requestedContext(turns,previous.id,'只保存总结'),null);
});

test('precise reply quote is the only content supplied to the note draft, verified original question stays separate',async()=>{
 const quote={text:'正确选段甲\n精炼乙',context:sceneMeta,sessionId:'fixture',replyId:'reply-1'};
 const request='把引用详细整理成知识笔记';
 const payload=JSON.parse(notes.messagesFor(source,[{question:'不可混入',answer:'无关全文'}],true,request,null,quote)[1].content);
 assert.equal(payload.focusExcerpt,quote.text);
 assert.deepEqual(payload.followUps,[]);
 assert.equal(payload.currentQuestion.question,undefined);
 assert.equal(payload.currentQuestion.answer,undefined);
 assert.equal(payload.currentQuestion.explanation,undefined);
 assert.equal(payload.currentQuestion.subject,source.subject);
 assert.doesNotMatch(JSON.stringify(payload),/不可混入|无关全文/);
 const tools={...agent.createTools({title:'其他题',subject:'管理',data:{t:'管理',d:'其他题不应该混入',c:[]}}),noteSource:source};
 let supplied;
 await agent.run({tools,question:request,quote,ask:async messages=>{supplied=messages;return JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]})}});
 assert.doesNotMatch(supplied[0].content,/其他题不应该混入/);
 assert.equal(JSON.parse(supplied.at(-1).content.split('【本轮精准引用的 AI 文本资料】\n')[1]).text,quote.text);
 assert.deepEqual(notes.prepare(source,args,[{question:'引用 AI 回答',answer:quote.text}],'ai').source,source);
});

test('new concise note protocol omits separate pitfalls and keeps legacy storage compatible',()=>{
 const simple={title:'短笔记',points:['一条知识点']};assert.deepEqual(notes.normalize(simple),{...simple,pitfalls:[]});assert.deepEqual(notes.prepare(source,args,[],'manual').draft,args);
 const prompt=notes.messagesFor(source,[],false,'整理')[0].content;assert.match(prompt,/直接作为知识点中的明确警语/);assert.doesNotMatch(prompt,/"pitfalls"/);
});
