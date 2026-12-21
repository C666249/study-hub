// Real mobile-sized Chromium, isolated model fixture, real IndexedDB and local Chinese OCR.
const {spawn}=require('node:child_process'),{createServer}=require('node:http');
const {readFile,mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.html':'text/html','.wasm':'application/wasm'};
const probe=String.raw`
async function probe({width,image}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function until(fn,message,max=160){for(let i=0;i<max;i++){const v=await fn();if(v)return v;await wait(35)}throw Error(message);}
 const testFailures=[];
 const assert=(ok,message)=>{if(!ok){testFailures.push(message);throw Error(message)}};
 const byText=(context,text)=>[...context.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
 const find=sel=>document.querySelector(sel);
 const qid='cxlf-hw1-q09';
 await switchSubject('刑事诉讼法学');
 assert(ALL_QUESTIONS.some(q=>q.id===qid),'production question not loaded');
 const oldId='cxlf-hw1-q08';
 startPractice({searchIds:oldId,startId:oldId});
 find('.quiz-c-ai').click();
 const app=find('.map-agent-host.is-open:not(.agent-map-mode)');
 assert(app&&find('.sh-note-agent-trigger')?.closest('[hidden]')==null,'AI or organize action missing');
 const realFetch=window.fetch.bind(window);
 let counter={regular:0,natural:0,naturalDraft:0,shortcut:0,native:0},defer;
 const answer={title:'刑诉管辖辨析',points:['先比较公检法的立案管辖。','审判管辖分级别与地域。'],pitfalls:['检察院直接立案是例外。']};
 window.fetch=async(url,init)=>{
  if(!String(url).includes('/chat/completions'))return realFetch(url,init);
  const body=JSON.parse(init.body),user=body.messages.at(-1).content;
  let result;
  if(body.tools){
   counter.native++;assert(body.stream===false&&body.tool_choice.function.name==='propose_knowledge_note','incorrect native transport');
   return new Response(JSON.stringify({choices:[{finish_reason:'tool_calls',message:{role:'assistant',content:null,tool_calls:[{id:'fixture-1',type:'function',function:{name:'propose_knowledge_note',arguments:JSON.stringify({...answer,title:'个人模型笔记'})}}]}}]}),{headers:{'content-type':'application/json'}});
  }
  if(body.messages[0].content.includes('你是 Study Hub 的复习编辑')){
   assert(body.tools===undefined,'class route used native tools');
   const supplied=JSON.parse(user);
   const throughChat=supplied.request.includes('收到我的学习笔记');
   if(throughChat)counter.naturalDraft++;else counter.shortcut++;
   assert(!JSON.stringify(supplied).includes('OTHER_SCENE_ONLY'),'older question leaked into scoped draft');
   assert(supplied.currentQuestion.questionId===qid&&supplied.currentQuestion.chapterTitle==='管辖','wrong tool source');
   assert(supplied.followUps.some(x=>x.question.includes('级别管辖')),'prior quiz follow-up not included');
   if(defer)await defer;
   result=JSON.stringify({name:'propose_knowledge_note',arguments:{...answer,title:throughChat?answer.title:'快捷整理笔记'}});
  }else if(user.includes('收到我的学习笔记')){
   counter.natural++;assert(body.messages[0].content.includes('prepare_knowledge_note'),'natural note tool missing');
   assert(body.messages.some(m=>m.content.includes('OTHER_SCENE_ONLY')),'history continuity unexpectedly removed');
   result=JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});
  }else{
   counter.regular++;result='普通答疑：这里比较级别与地域管辖。';
  }
  return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
 };
 function send(text){
  const input=find('.map-agent-input');input.value=text;input.dispatchEvent(new Event('input'));
  find('.map-agent-form').requestSubmit();
 }
 send('OTHER_SCENE_ONLY：假设这里是另一个问题');
 await until(()=>find('.map-agent-log').textContent.includes('普通答疑')&&!window.StudyHubMapAgentUI.isBusy(),'previous quiz did not complete');
 find('.map-agent-close').click();
 await until(()=>!history.state?.modal&&!find('.map-agent-host.is-open'),'previous quiz AI did not close');
 startPractice({searchIds:qid,startId:qid});find('.quiz-c-ai').click();
 await until(()=>find('.map-agent-host.is-open'),'current quiz AI did not open');
 send('可以给我区分一下级别管辖和地域管辖吗？');
 await until(()=>find('.map-agent-log').textContent.includes('普通答疑'),'ordinary Q&A missing');
 await until(()=>!window.StudyHubMapAgentUI.isBusy(),'ordinary turn did not retire');
 assert((await StudyHubKnowledgeNotes.list()).length===0,'ordinary Q&A wrote a note');
 send('刚刚这两个概念方便帮我收进我的学习笔记吗？'.replace('收进','收到'));
 const card=await until(()=>find('.sh-note-preview'),'natural-language note proposal missing').catch(e=>{throw Error(e.message+': '+JSON.stringify(counter)+' '+testFailures.join('; ')+' '+find('.map-agent-log')?.textContent.slice(-500));});
 assert(counter.natural===1&&counter.naturalDraft===1&&(await StudyHubKnowledgeNotes.list()).length===0,'natural proposal saved without confirmation');
 assert(card.textContent.includes('管辖')&&card.textContent.includes('题库原解析'),'preview categorized incorrectly or lacks source');
 const td=card.querySelector('input');td.value='我自己的管辖笔记';
 const save=byText(card,'保存到知识笔记');save.click();save.click();
 await until(()=>card.dataset.noteSaved==='true','actual IndexedDB readback did not succeed');
 assert((await StudyHubKnowledgeNotes.list()).length===1&&!card.querySelector('textarea'),'duplicate write or lingering completed editor');
 find('.sh-note-agent-trigger').click();
 const shortcut=await until(()=>[...document.querySelectorAll('.sh-note-preview')].find(x=>x.querySelector('input')?.value==='快捷整理笔记'),'shortcut note draft missing');
 byText(shortcut,'取消').click();
 assert((await StudyHubKnowledgeNotes.list()).length===1,'cancel wrote a note');
 localStorage.setItem('studyhub_agnes_key_cn','fixture-only-does-not-leave-browser');
 find('.sh-note-agent-trigger').click();
 const native=await until(()=>[...document.querySelectorAll('.sh-note-preview')].find(x=>x.querySelector('input')?.value==='个人模型笔记'),'private model native tool draft missing');
 byText(native,'取消').click();localStorage.removeItem('studyhub_agnes_key_cn');
 const qLabel=find('#quiz-index-label').textContent;
 let releaseSlow;
 const requests=counter.shortcut;
 defer=new Promise(resolve=>{releaseSlow=resolve});
 find('.sh-note-agent-trigger').click();
 await until(()=>counter.shortcut===requests+1&&find('[data-note-pending]'),'slow draft state not shown');
 find('.map-agent-close').click();
 await until(()=>!history.state?.modal&&!find('.map-agent-host.is-open'),'AI did not close');
 releaseSlow();defer=null;await wait(80);
 assert(!find('[data-note-pending]')&&!find('[data-note-preview]')&&(await StudyHubKnowledgeNotes.list()).length===1,'late result wrote or kept an obsolete pending draft');
 assert(find('#quiz-index-label').textContent===qLabel,'lost original quiz position');
 goBack();await until(()=>currentView==='home','could not return to the quiz home');
 find('#hub-mine').click();byText(document,'知识笔记把答疑和图片整理成可复习的知识点').click();
 const book=await until(()=>find('.sh-notebook .sh-note-record'),'notebook route did not display saved note');
 function widthState(){
  const box=find('.sh-notebook').getBoundingClientRect();
  return {expected:width,viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:innerWidth,box:[box.left,box.right],
    notes:find('.sh-notebook').scrollWidth,client:find('.sh-notebook').clientWidth};
 }
 await until(()=>{const m=widthState();return m.box[0]>=-1&&m.box[1]<=width+1&&m.notes<=m.client+1&&m.scroll<=width+1;},'notebook horizontal overflow',36)
  .catch(e=>{
    const overflow=[...document.querySelectorAll('*')].map(el=>{const b=el.getBoundingClientRect(),c=getComputedStyle(el);return {element:el.localName+'.'+el.getAttribute('class'),id:el.id,min:Math.round(b.left),max:Math.round(b.right),display:c.display,position:c.position};}).filter(v=>v.max>width+1&&v.display!=='none').sort((a,b)=>b.max-a.max).slice(0,12);
    throw Error(e.message+' '+JSON.stringify({...widthState(),overflow}));
  });
 assert(find('.sh-note-group').textContent.includes('刑事诉讼法学')&&find('.sh-note-folder').textContent.includes('管辖'),'grouping wrong');
 book.open=true;byText(book,'回到原题').click();await until(()=>currentView==='quiz','original question did not open');
 assert(questionList[currentQuestionIndex].id===qid,'reopened wrong quiz question');
 history.back();await until(()=>currentView==='notes'&&find('.sh-note-record'),'system back did not restore notes');
 const stored=(await StudyHubKnowledgeNotes.list())[0];
 assert(stored.draft.title==='我自己的管辖笔记'&&stored.followUps.some(x=>x.question.includes('级别管辖')),'unexpected persisted draft or scope');

 if(image){
  byText(document,'从图片收录').click();
  const editor=find('.sh-note-image-editor'),type=editor.querySelector('input[type=file]');
  const picture=await realFetch('/study-hub/tests/fixtures/note-ocr-zh.png').then(r=>r.blob());
  const dt=new DataTransfer();dt.items.add(new File([picture],'synthetic-note.png',{type:'image/png'}));type.files=dt.files;type.dispatchEvent(new Event('change'));
  const scan=byText(editor,'识别文字');await until(()=>!scan.disabled,'sample did not decode');
  editor.querySelectorAll('select')[0].value='刑事诉讼法学';editor.querySelectorAll('select')[0].dispatchEvent(new Event('change'));
  editor.querySelectorAll('select')[1].value='criminal-topic-04';
  const before=counter.regular+counter.natural+counter.naturalDraft+counter.native+counter.shortcut;
  scan.click();
  const text=editor.querySelector('textarea');
  await until(()=>text.value||editor.querySelector('[role=status]').textContent.match(/未|失败|重试|过长/),'OCR did not finish',2050);
  assert(/级别管辖/.test(text.value.replace(/\s/g,''))&&/人民法院/.test(text.value.replace(/\s/g,'')),'local OCR text inaccurate: '+text.value+' '+editor.querySelector('[role=status]').textContent);
  assert(counter.regular+counter.natural+counter.naturalDraft+counter.native+counter.shortcut===before,'image escaped to AI endpoint');
  text.value+='\n〔已划掉〕用于校对的标注';
  byText(editor,'保存图片笔记').click();
  const photo=await until(async()=> (await StudyHubKnowledgeNotes.list()).find(n=>n.origin==='image'),'image note did not persist');
  assert(photo.source.chapterTitle==='管辖'&&photo.source.question.includes('〔已划掉〕')&&!photo.source.dataURL,'image source verification or text-only rule failed');
 }
 return {counter,notes:(await StudyHubKnowledgeNotes.list()).length,image};
}
`;
async function main(){
 const tmp=await mkdtemp(path.join(tmpdir(),'studyhub-knowledge-notes-'));

 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname).replace(/^\/study-hub\//,'');
   if(!url.pathname.startsWith('/study-hub/')||name.includes('..')){res.writeHead(404);res.end();return;}
   const resource=name.endsWith('/')||!name?name+'index.html':name;
   const mime=types[path.extname(resource)]||'application/octet-stream';
   const body=await readFile(path.join(root,resource));
   res.writeHead(200,{'content-type':name.endsWith('/')||!name?'text/html':mime});res.end(body);
  }catch(_){res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-pipe','--user-data-dir='+tmp,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const pipe=chrome.stdio[4],pending=new Map();let serial=0,buffer='';
 const stop=error=>{for(const {reject} of pending.values())reject(error);pending.clear()};
 chrome.on('error',stop);chrome.on('exit',()=>stop(Error('Chromium exited')));chrome.stdio[3].on('error',stop);pipe.on('error',stop);
 function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')})}
 pipe.setEncoding('utf8').on('data',chunk=>{buffer+=chunk;let i;while((i=buffer.indexOf('\0'))>=0){
  const msg=JSON.parse(buffer.slice(0,i));buffer=buffer.slice(i+1);const entry=pending.get(msg.id);
  if(entry){pending.delete(msg.id);if(msg.error)entry.reject(Error(msg.error.message));else entry.resolve(msg.result)}
 }});
 const deadline=setTimeout(()=>{stop(Error('Knowledge Notes Chromium test timed out'));chrome.kill()},125000);
 try{
  for(const [width,height,image] of [[390,844,true],[320,720,false]]){
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true},sessionId);
   await send('Emulation.setTouchEmulationEnabled',{enabled:true},sessionId);
   await send('Network.enable',{},sessionId);await send('Network.clearBrowserCookies',{},sessionId);
   await send('Network.setBlockedURLs',{urls:['https://*']},sessionId);
   const location='http://127.0.0.1:'+server.address().port+'/study-hub/';
   await send('Page.navigate',{url:location},sessionId);
   for(let i=0;i<140;i++){
    const out=await send('Runtime.evaluate',{expression:'document.readyState==="complete" && !!window.StudyHubMapAgentUI',returnByValue:true},sessionId);
    if(out.result?.value)break;await new Promise(r=>setTimeout(r,40));
   }
   await send('Runtime.evaluate',{expression:"new Promise(resolve=>{const x=indexedDB.deleteDatabase('studyhub-knowledge-notes');x.onsuccess=resolve;x.onerror=resolve})",awaitPromise:true},sessionId);
   const rsp=await send('Runtime.evaluate',{expression:probe+'\nprobe('+JSON.stringify({width,image})+')',awaitPromise:true,returnByValue:true},sessionId);
   if(rsp.exceptionDetails||!rsp.result?.value)throw Error(width+'x'+height+': '+(rsp.exceptionDetails?.exception?.description||rsp.result?.description||JSON.stringify(rsp)));
   console.log(width+'x'+height+' real quiz-to-notebook and IndexedDB '+JSON.stringify(rsp.result.value));
   const dir=process.env.NOTE_EVIDENCE_DIR;
   if(dir){
    await send('Page.enable',{},sessionId);
    const cap=await send('Page.captureScreenshot',{format:'png'},sessionId);
    await require('node:fs/promises').writeFile(path.join(dir,'knowledge-notes-'+width+'.png'),Buffer.from(cap.data,'base64'));
   }
   await send('Page.reload',{ignoreCache:true},sessionId);
   let survived=false;
   for(let i=0;i<120;i++){
    const res=await send('Runtime.evaluate',{expression:`document.querySelectorAll('.sh-note-record').length === ${rsp.result.value.notes} && document.body.textContent.includes('我自己的管辖笔记')`,returnByValue:true},sessionId);
    if(res.result.value){survived=true;break;}await new Promise(r=>setTimeout(r,35));
   }
   if(!survived)throw Error('Notes did not survive full page reload at width '+width);
   console.log(width+'px reload retained verified notes');
   await send('Target.closeTarget',{targetId});
  }
 }finally{
  clearTimeout(deadline);chrome.kill();server.close();
  await new Promise(r=>setTimeout(r,120));await rm(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:50});
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
