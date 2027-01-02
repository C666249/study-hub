// Real mobile-sized Chromium, isolated model fixture, real IndexedDB and local Chinese OCR.
const {spawn}=require('node:child_process'),{createServer}=require('node:http');
const {readFile,mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.html':'text/html','.wasm':'application/wasm'};
const probe=String.raw`
async function probe({width,height,image,capture,dark}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function until(fn,message,max=160){for(let i=0;i<max;i++){const v=await fn();if(v)return v;await wait(35)}throw Error(message);}
 const testFailures=[];
 const assert=(ok,message)=>{if(!ok){testFailures.push(message);throw Error(message)}};
 const byText=(context,text)=>[...context.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
 const find=sel=>document.querySelector(sel);
 const tap=node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,view:window}));
 if(dark)applyHubTheme('dark',null);
 const shot=async stage=>{if(capture)await fetch('/__shot?stage='+stage+'-'+width+'x'+height);};
 const qid='cxlf-hw1-q09';
 await switchSubject('刑事诉讼法学');
 await until(()=>currentSubject==='刑事诉讼法学'&&!requestedSubject&&ALL_QUESTIONS.some(q=>q.id===qid),'production question not loaded');
 const oldId='cxlf-hw1-q08';
 startPractice({searchIds:oldId,startId:oldId});
 find('.quiz-c-ai').click();
 const app=find('.map-agent-host.is-open:not(.agent-map-mode)');
 const plus=find('.agent-composer-plus'),tray=find('.map-agent-shortcuts'),input=find('.map-agent-input');
 assert(app&&plus&&tray.hidden&&!find('.map-agent-subtitle .sh-note-agent-trigger'),'wrong placement or visibility for note action');
 await wait(515);
 await until(()=>!find('.map-agent-host').dataset.quizHero&&find('.quiz-ai-title-mark')?.getAttribute('data-quiz-hero-hidden')===null,'quiz AI transition did not settle');
 const offer=()=>{if(tray.hidden||plus.getAttribute('aria-expanded')==='false')tap(plus);};
 const chooseNote=async(prompt='')=>{const before=JSON.stringify(counter);offer();tap(find('.sh-note-agent-trigger'));await until(()=>!find('.agent-note-mode-chip').hidden,'note mode chip not shown');await wait(100);assert(JSON.stringify(counter)===before,'choosing note mode sent an unapproved request');input.value=prompt;input.dispatchEvent(new Event('input'));assert(!find('.map-agent-send').disabled,'empty explicit note send unavailable');find('.map-agent-form').requestSubmit();};
 assert(document.activeElement!==input,'extra unintended keyboard focus');
 input.focus({preventScroll:true});plus.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));
 const transcript=find('.map-agent-log'),beforeTray=transcript.getBoundingClientRect(),beforeScroll=transcript.scrollTop;
 offer();
 await until(()=>tray.style.height==='auto'&&!find('.quiz-popover-morph'),'three-tier drawer did not settle');
 const afterTray=transcript.getBoundingClientRect(),trayRect=tray.getBoundingClientRect();
 assert(Math.abs(afterTray.height-beforeTray.height)<1 && Math.abs(afterTray.bottom-beforeTray.bottom)<1 && transcript.scrollTop===beforeScroll,
  'the floating tray resized or scrolled the transcript: '+JSON.stringify({before:[beforeTray.height,beforeTray.bottom,beforeScroll],after:[afterTray.height,afterTray.bottom,transcript.scrollTop]}));
 const surface=getComputedStyle(tray);
 assert(surface.position==='absolute' && surface.backdropFilter.includes('blur') && trayRect.width<afterTray.width*.82,
  'menu is not a compact floating glass surface');
 const outside=document.elementFromPoint(afterTray.right-6,Math.max(afterTray.top+3,trayRect.top+12));
 assert(outside && transcript.contains(outside),'glass menu blocks content outside its bounds');
 const rows=[...tray.querySelectorAll('.agent-tray-tier')];
 assert(rows.map(r=>r.dataset.tier).join('|')==='note|prompts|attachments','wrong section order');
 const actions=rows.flatMap(row=>[...row.querySelectorAll('button')]);
 assert(actions.map(b=>b.textContent).join('|')==='整理笔记|解释本题|知识拓展|文件|图片','wrong menu order');
 let lastY=-1;
 for(const button of actions){
  const rect=button.getBoundingClientRect(),style=getComputedStyle(button);
  assert(rect.top>lastY && button.querySelector('.quiz-action-icon svg')&&style.backgroundColor==='rgba(0, 0, 0, 0)','row, icon or glass grouping incorrect');
  lastY=rect.top;
  const y=rect.top+rect.height/2;
  if(y>trayRect.top && y<trayRect.bottom)
   assert(button.contains(document.elementFromPoint(rect.left+rect.width/2,y)), 'visible row not clickable: '+button.textContent);
 }
 assert(document.activeElement===input,'plus moved the composer focus');
 await shot('01-quiz-plus-tray');
 const sizeBefore=tray.getBoundingClientRect(),modeKey=find('.agent-effort-trigger'),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
 tap(modeKey);
 if(!reduce){
  const transition=find('.quiz-popover-morph');
  assert(transition && transition.querySelectorAll('.quiz-morph-copy').length===2,'switch lacks same surface and two masked layers');
  const clips=[...transition.querySelectorAll('.quiz-morph-mask')].flatMap(x=>x.getAnimations()).map(x=>x.effect.getKeyframes());
  assert(clips.length===2&&clips.every(v=>v.some(k=>k.clipPath?.includes('polygon'))),'missing complementary diagonal wipe');
  const label=transition.querySelector('[data-layer="previous"] .sh-note-agent-trigger'),p0=label.getBoundingClientRect();
  await wait(65);
  const p1=label.getBoundingClientRect();
  assert(transition.isConnected && transition.querySelector('.quiz-morph-glass').getBoundingClientRect().width>sizeBefore.width,'shared glass width does not morph');
  assert(Math.abs(p0.top-p1.top)<.25 && Math.abs(p0.left-p1.left)<.25 && label.getAnimations().length===0,
   'diagonal handoff moves the existing text plane');
  assert(transition.querySelector('.quiz-morph-glass').getAnimations()[0].effect.getTiming().duration===230,'swap duration was not halved');
 }
 await until(()=>find('.agent-effort-popover.is-open')&&!find('.quiz-popover-morph'),'effort morph did not settle');
 assert(document.activeElement===input,'mode switch changed editor focus');
 const effort=find('.agent-effort-trigger'), effortText=find('.agent-effort-title').getBoundingClientRect();
 tap(find('.agent-effort-close'));
 if(!reduce){
  const folding=find('.quiz-popover-morph'), glass=folding?.querySelector('.quiz-morph-glass');
  assert(folding?.dataset.phase==='close'&&glass,'effort exit is not animated');
  const optics=folding.querySelector('.quiz-morph-liquid'), windowMask=folding.querySelector('.quiz-morph-window');
  const painted=optics.getAnimations()[0], contentMask=windowMask.getAnimations()[0];
  assert(getComputedStyle(optics).backgroundImage.includes('gradient')&&getComputedStyle(glass).visibility==='hidden',
    'moving outline must paint real contrast; tracker must be invisible');
  const stops=value=>value.match(/rgba?\([^)]+\)/g)?.join('|');
  const material=[surface,getComputedStyle(find('.agent-effort-popover')),getComputedStyle(optics)];
  const pigment=stops(material[0].backgroundImage);
  assert(pigment&&material.every(s=>stops(s.backgroundImage)===pigment&&s.backdropFilter===material[0].backdropFilter)
    &&material[0].filter===material[1].filter&&material[0].filter===getComputedStyle(optics.parentElement).filter,
    'add, effort and liquid animation must use the same pigment, blur and shadow');
  const offset=parseFloat(getComputedStyle(optics).getPropertyValue('--quiz-glass-inset'));
  assert(Math.abs((folding.getBoundingClientRect().bottom-offset)-trayRect.bottom)<1.5,
    'moving glass gradient drifts away from the settled panel baseline');
  const geometry=painted.effect.getKeyframes(), content=contentMask.effect.getKeyframes();
  assert(geometry.every((f,i)=>f.clipPath===content[i].clipPath),'paint and text use different outlines');
  const broad=geometry[21].clipPath.slice(8,-1).split(',').slice(0,9).map(p=>parseFloat(p.trim().split(/\s+/)[1]));
  assert(Math.max(...broad)-Math.min(...broad)>1.5,'lab liquid field collapsed to a straight upper edge');
  // Capture the production paint at mid-phase on screen, not just a final rounded box.
  const moving=folding.getAnimations({subtree:true});
  for(const animation of moving){animation.pause();animation.currentTime=105;}
  await shot('05-effort-liquid-mid-frame');
  for(const animation of moving)animation.play();
  const shape=glass.getAnimations()[0], target=shape.effect.getKeyframes().at(-1), frame=folding.getBoundingClientRect();
  const home=effort.getBoundingClientRect(), wrong=plus.getBoundingClientRect(), x=parseFloat(target.left)+frame.left+1.5, y=parseFloat(target.top)+frame.top+1.5;
  assert(Math.abs(x-home.left-home.width/2)<1.5&&Math.abs(y-home.top-home.height/2)<1.5
    &&Math.abs(x-wrong.left-wrong.width/2)>8,'effort exit misses its own trigger or is using plus');
  assert(shape.effect.getTiming().duration===250,'effort close does not use the faster default');
  const fade=folding.getAnimations().find(a=>a.effect.getKeyframes().at(-1).opacity==='0'), fadeKeys=fade?.effect.getKeyframes();
  assert(fade?.effect.getTiming().duration===250&&fadeKeys[0].opacity==='1'&&fadeKeys.some(k=>k.offset>=.88&&k.offset<=.90&&k.opacity==='1')
   &&fadeKeys.at(-1).offset===1,'dismiss must hold full opacity then fade by arrival');
  const frames=shape.effect.getKeyframes();
  assert(frames.filter(k=>k.offset>=.9).every(k=>parseFloat(k.width)===3&&parseFloat(k.height)===3&&k.clipPath===frames.at(-1).clipPath),'fade starts before the 3px dot');
  await wait(70);
  const text=folding.querySelector('.agent-effort-title').getBoundingClientRect();
  assert(Math.abs(text.left-effortText.left)<1.5&&Math.abs(text.top-effortText.top)<1.5,'effort exit shifts its text');
 }
 await until(()=>find('.agent-effort-popover').hidden&&!find('.quiz-popover-morph'),'effort close did not settle');
 tap(effort);
 if(!reduce){
  const shell=find('.quiz-popover-morph'), frame=shell.getBoundingClientRect(), target=shell.querySelector('.quiz-morph-glass').getAnimations()[0].effect.getKeyframes()[0];
  const r=effort.getBoundingClientRect();
  assert(Math.abs(parseFloat(target.left)+frame.left+1.5-r.left-r.width/2)<1.5&&Math.abs(parseFloat(target.top)+frame.top+1.5-r.top-r.height/2)<1.5,'effort did not open from its own trigger');
 }
 await until(()=>!find('.quiz-popover-morph'),'effort reopening did not settle');
 tap(plus);
 await until(()=>!tray.hidden&&!find('.quiz-popover-morph'),'opposite morph did not settle');
 const fixed=tray.querySelector('.sh-note-agent-trigger').getBoundingClientRect();
 tap(plus);
 if(!reduce){
  await wait(75);
  const folding=find('.quiz-popover-morph'),glass=folding?.querySelector('.quiz-morph-glass'),b=glass?.getBoundingClientRect();
  assert(b&&b.width<sizeBefore.width&&b.height<sizeBefore.height,'dismiss is not a four-sided shrink');
  const copy=folding.querySelector('.sh-note-agent-trigger').getBoundingClientRect(),shape=glass.getAnimations()[0];
  assert(shape.effect.getTiming().duration===250,'close duration is not 250ms');
  const fade=folding.getAnimations().find(a=>a.effect.getKeyframes().at(-1).opacity==='0'), fadeKeys=fade?.effect.getKeyframes();
  assert(fade?.effect.getTiming().duration===250&&fadeKeys[0].opacity==='1'&&fadeKeys.some(k=>k.offset>=.88&&k.offset<=.90&&k.opacity==='1')
   &&fadeKeys.at(-1).offset===1,'dismiss must hold full opacity then fade by arrival');
  assert(Math.abs(copy.left-fixed.left)<1.5&&Math.abs(copy.top-fixed.top)<1.5&&Math.abs(copy.width-fixed.width)<1.5,
   'closing moved or squeezed the content instead of masking it');
  const trigger=plus.getBoundingClientRect(), target=shape.effect.getKeyframes().at(-1), parent=folding.getBoundingClientRect();
  assert(Math.abs(parseFloat(target.left)+parent.left+1.5-(trigger.left+trigger.width/2))<1.5
   && Math.abs(parseFloat(target.top)+parent.top+1.5-(trigger.top+trigger.height/2))<1.5,'closing center misses the plus');
 }
 tap(plus);
 await until(()=>tray.style.height==='auto'&&!tray.hidden&&!find('.quiz-popover-morph'),'rapid reversal failed');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 await until(()=>tray.hidden,'Escape did not complete inverse closure');assert(find('.map-agent-host.is-open')&&document.activeElement===input,'Escape or reversal changed the panel/editor');
 input.blur();
 localStorage.setItem('studyhub_quiz_liquid_motion_ms','400');tap(plus);
 if(!reduce)assert(find('.quiz-morph-glass').getAnimations()[0].effect.getTiming().duration===250,'obsolete custom duration changed the fixed open timing');
 await until(()=>!find('.quiz-popover-morph'),'fixed duration did not settle');
 tap(plus);
 if(!reduce)assert(find('.quiz-morph-glass').getAnimations()[0].effect.getTiming().duration===250,'obsolete custom duration changed the fixed close timing');
 await until(()=>!find('.quiz-popover-morph'),'fixed exit did not settle');localStorage.removeItem('studyhub_quiz_liquid_motion_ms');
 tap(find('.map-agent-settings'));
 const configSheet=await until(()=>find('.agent-config-layer.is-open .map-agent-config'),'connection settings did not open');
 assert(!configSheet.querySelector('input[type=range]')&&!configSheet.textContent.includes('面板开合时长'),'obsolete motion slider still visible');
 assert(configSheet.textContent.includes('服务商')&&configSheet.textContent.includes('API Key')&&!!byText(configSheet,'保存'),'other settings were removed');
 assert(configSheet.querySelector('.map-agent-key').value===''&&!configSheet.querySelector('.map-agent-key').readOnly&&configSheet.querySelector('a').href==='https://platform.agnes-ai.cn/'&&configSheet.textContent.includes('② API Key → 创建并复制')&&configSheet.textContent.includes('③ 返回此处粘贴')&&!configSheet.textContent.includes('班级'),'fresh device must request a personal Key');
 tap(byText(configSheet,'返回'));
 await until(()=>!find('.agent-config-layer'),'connection settings close failed');
 localStorage.setItem('studyhub_agnes_key_cn','fixture-only-legacy');localStorage.setItem('studyhub_agnes_model','agnes-2.5-flash');
 const realFetch=window.fetch.bind(window);
 let counter={regular:0,natural:0,naturalDraft:0,shortcut:0,native:0,attachment:0},defer;
 const table='## 区分管辖\n\n**先看** ==法院层级==\n\n| 判断依据 | 级别管辖 | 地域管辖 | 附注 | 其他 |\n| --- | --- | --- | --- | --- |\n| 依据 | 法院层级 | 地点 | 核对教材 | 测试 |\n\n<script>window.noteInjected=true;<\/script>\n![外链图片](https://example.invalid/tracker)';
 const answer={title:'刑诉管辖辨析',bodyMarkdown:table,points:['先比较公检法的立案管辖。','审判管辖分级别与地域。'],pitfalls:['检察院直接立案是例外。']};
 window.fetch=async(url,init)=>{
  if(!String(url).includes('/chat/completions'))return realFetch(url,init);
  const body=JSON.parse(init.body),user=body.messages.at(-1).content;
  let result;
  if(body.tools){
   counter.native++;assert(body.stream===false&&body.tool_choice.function.name==='propose_knowledge_note','incorrect native transport');
   return new Response(JSON.stringify({choices:[{finish_reason:'tool_calls',message:{role:'assistant',content:null,tool_calls:[{id:'fixture-1',type:'function',function:{name:'propose_knowledge_note',arguments:JSON.stringify({...answer,title:'个人模型笔记'})}}]}}]}),{headers:{'content-type':'application/json'}});
  }
  if(body.messages[0].content.includes('你是 Study Hub 的复习编辑')){
   assert(body.tools===undefined,'legacy model used native tools');
   const supplied=JSON.parse(user);
   const throughChat=supplied.request.includes('收到我的学习笔记')||supplied.request.includes('只保存那个总结');
   if(supplied.request.includes('只保存那个总结')){assert(supplied.lengthPreference==='excerpt'&&supplied.focusExcerpt.includes('**级别**'),'summary scope not enforced in actual request');}
   if(throughChat)counter.naturalDraft++;else{counter.shortcut++;assert(supplied.lengthPreference==='brief','default shortcut should request brief note');}
   assert(!JSON.stringify(supplied).includes('OTHER_SCENE_ONLY'),'older question leaked into scoped draft');
   assert(supplied.currentQuestion.questionId===qid&&supplied.currentQuestion.chapterTitle==='管辖','wrong tool source');
   assert(supplied.followUps.some(x=>x.question.includes('级别管辖')),'prior quiz follow-up not included');
   if(defer)await defer;
   result=JSON.stringify({name:'propose_knowledge_note',arguments:{...answer,title:throughChat?answer.title:'快捷整理笔记'}});
  }else if(user.includes('【本轮附件资料】')){
   counter.attachment++;const packet=JSON.parse(user.split('【本轮附件资料】\n')[1]);
   assert(packet.kind==='文件文字'&&packet.text==='手动校对的文件文字'&&packet.name==='synthetic.txt','uploaded something other than reviewed user text');
   assert(!body.messages.slice(0,-1).some(m=>m.content.includes('手动校对的文件文字')),'attachment escaped current request');
   result='已读附加的文字。';
  }else if(user.includes('收到我的学习笔记')||user.includes('只保存那个总结')){
   counter.natural++;assert(body.messages[0].content.includes('prepare_knowledge_note'),'natural note tool missing');
   assert(body.messages.some(m=>m.content.includes('OTHER_SCENE_ONLY')),'history continuity unexpectedly removed');
   result=JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});
  }else{
   assert(!body.messages.some(m=>m.content.includes('手动校对的文件文字')),'older attached text leaked into later question');
   counter.regular++;result='普通答疑：这里比较级别与地域管辖。\n\n## 总结\n- **级别**：法院层级。\n- **地域**：地点。';
  }
  return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
 };
 function send(text){
  const input=find('.map-agent-input');input.value=text;input.dispatchEvent(new Event('input'));
  find('.map-agent-form').requestSubmit();
 }
 const filePicker=find('.agent-hidden-file');
 function choosePicked(input,name,body,type){
  const dt=new DataTransfer();dt.items.add(new File([body],name,{type}));input.files=dt.files;input.dispatchEvent(new Event('change'));
 }
 let fileClicks=0,photoClicks=0;filePicker.click=()=>fileClicks++;
 function simulatePhotoShell(modern,fn){
  const ua=Object.getOwnPropertyDescriptor(navigator,'userAgent'),bridge=window.StudyHubChrome;
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:navigator.userAgent+' StudyHubAndroid/'+(modern?'1.2.12':'1.2.11')});
  window.StudyHubChrome=modern?{supportsPhotoPicker:()=>true}:{};
  try{fn()}finally{
   if(ua)Object.defineProperty(navigator,'userAgent',ua);else delete navigator.userAgent;
   if(bridge===undefined)delete window.StudyHubChrome;else window.StudyHubChrome=bridge;
  }
 }
 offer();tap(find('.agent-pick-file'));assert(fileClicks===1&&getComputedStyle(filePicker).display==='none','file action missing native chooser');
 choosePicked(filePicker,'synthetic.txt','原始文字，仅在本机读入','text/plain');
 const fileText=await until(()=>find('.agent-attachment-text')?.value.includes('原始文字')&&find('.agent-attachment-text'),'UTF-8 document was not read locally');
 assert(counter.attachment===0&&counter.regular===0,'selection sent a model request before a user message');
 fileText.value='手动校对的文件文字';await shot('07-quiz-attachment-review');
 send('请解释一下这个附带材料');
 await until(()=>counter.attachment===1&&!window.StudyHubMapAgentUI.isBusy(),'confirmed text attachment did not reach the active turn');
 assert(find('.agent-attachment-preview').hidden,'attachment stayed attached to the next turn');
 offer();tap(find('.agent-pick-image'));
 const shelf=await until(()=>find('.sh-photo-panel'),'in-app AI photo shelf did not open');
 const imagePicker=shelf.querySelector('input[type=file]'),pickImage=shelf.querySelector('.sh-photo-browse');
 imagePicker.click=()=>photoClicks++;
 assert(photoClicks===0&&shelf.getAttribute('role')==='dialog','opening the AI shelf immediately launched the native chooser');
 simulatePhotoShell(false,()=>pickImage.click());
 assert(photoClicks===0&&shelf.querySelector('[role=status]').textContent.includes('更新'),'old Android AI did not explain why photos cannot open');
 simulatePhotoShell(true,()=>pickImage.click());
 assert(photoClicks===1&&!imagePicker.multiple,'Android must request a single photo');
 if(image){
  const picture=await realFetch('/study-hub/tests/fixtures/note-ocr-zh.png').then(r=>r.blob());
  choosePicked(imagePicker,'quiz-attachment.png',picture,'image/png');
  assert(shelf.querySelectorAll('.sh-photo-thumb').length===1&&find('.agent-attachment-preview').hidden,'selection started reading before confirmation');
  shelf.querySelector('.sh-photo-preview-button').click();
  assert(!shelf.querySelector('.sh-photo-preview').hidden,'selected photo cannot be previewed');
  await shot('09-quiz-photo-shelf');
  shelf.querySelector('.sh-photo-use').click();
  await until(()=>find('.agent-attachment-text')?.value.includes('级别管辖')&&!find('.sh-photo-panel'),'confirmed quiz image was not recognized locally',2050);
  assert(counter.attachment===1,'image selection/recognition made a network model request');
 }else{
  history.back();
  await until(()=>!find('.sh-photo-panel')&&find('.map-agent-host.is-open'),'system back should close the photo shelf, not the AI conversation');
 }
 tap(find('.agent-attachment-remove'));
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
 assert(!card.querySelector('.sh-note-sources').open&&card.querySelector('.sh-note-draft-content .agent-rich-table')&&!card.querySelector('.sh-note-draft-edit').open,'draft not concise rich-first with source and editor collapsed');
 const td=card.querySelector('input');td.value='我自己的管辖笔记';
 const save=byText(card,'保存到知识笔记');save.click();save.click();
 await until(()=>card.dataset.noteSaved==='true','actual IndexedDB readback did not succeed');
 assert((await StudyHubKnowledgeNotes.list()).length===1&&!card.querySelector('textarea'),'duplicate write or lingering completed editor');
 await chooseNote();
 const shortcut=await until(()=>[...document.querySelectorAll('.sh-note-preview')].find(x=>x.querySelector('input')?.value==='快捷整理笔记'),'shortcut note draft missing');
 byText(shortcut,'取消').click();
 assert((await StudyHubKnowledgeNotes.list()).length===1,'cancel wrote a note');
 await until(()=>!window.StudyHubMapAgentUI.isBusy(),'shortcut did not retire');
 const counts=JSON.stringify(counter);offer();tap(find('.sh-note-agent-trigger'));await wait(80);input.value='待保留的文字';input.dispatchEvent(new Event('input'));tap(find('.agent-note-mode-cancel'));assert(find('.agent-note-mode-chip').hidden&&input.value==='待保留的文字'&&JSON.stringify(counter)===counts,'cancel changed draft or sent a request');input.value='';input.dispatchEvent(new Event('input'));
 localStorage.setItem('studyhub_agnes_key_cn','fixture-only-does-not-leave-browser');localStorage.setItem('studyhub_agnes_model','agnes-3.0-flash');
 await chooseNote();
 const native=await until(()=>[...document.querySelectorAll('.sh-note-preview')].find(x=>x.querySelector('input')?.value==='个人模型笔记'),'private model native tool draft missing');
 byText(native,'取消').click();localStorage.setItem('studyhub_agnes_key_cn','fixture-only-legacy');localStorage.setItem('studyhub_agnes_model','agnes-2.5-flash');
 find('.map-agent-close').click();await until(()=>!history.state?.modal&&!find('.map-agent-host.is-open'),'close for history summary failed');
 startPractice({searchIds:oldId,startId:oldId});find('.quiz-c-ai').click();
 await until(()=>find('.map-agent-host.is-open'),'historical-summary current question failed to open');
 // The latest substantive answer came from qid, not the visible oldId.
 send('只保存那个总结即可，其他都不保存');
 const summaryCard=await until(()=>find('.sh-note-preview:not([data-note-saved])'),'historical summary draft not generated').catch(e=>{throw Error(e.message+': '+JSON.stringify(counter)+' '+testFailures.join('; ')+' '+find('.map-agent-log')?.textContent.slice(-1000));});
 assert(summaryCard.querySelector('.sh-note-draft-content').textContent.includes('法院层级')&&summaryCard.querySelector('.sh-note-draft-content').textContent.includes('地点')&&!summaryCard.querySelector('.sh-note-draft-content').textContent.includes('例外'),'explicit summary included unrelated content');
 assert(summaryCard.querySelector('.sh-note-sources').textContent.includes('级别管辖')&&questionList[currentQuestionIndex].id===oldId,'summary did not retain correct scope without navigating');
 await wait(160);
 const noteLog=find('.map-agent-log');noteLog.scrollTop=noteLog.scrollHeight;await wait(90);
 await shot('12-summary-draft');
 byText(summaryCard,'取消').click();
 find('.map-agent-close').click();await until(()=>!history.state?.modal&&!find('.map-agent-host.is-open'),'close history summary failed');
 startPractice({searchIds:qid,startId:qid});find('.quiz-c-ai').click();
 await until(()=>find('.map-agent-host.is-open'),'restore original quiz failed');

 const qLabel=find('#quiz-index-label').textContent;
 let releaseSlow;
 const requests=counter.shortcut;
 defer=new Promise(resolve=>{releaseSlow=resolve});
 await chooseNote();
 await until(()=>counter.shortcut===requests+1&&window.StudyHubMapAgentUI.isBusy(),'slow explicit draft state not shown');
 find('.map-agent-close').click();
 await until(()=>!history.state?.modal&&!find('.map-agent-host.is-open'),'AI did not close');
 releaseSlow();defer=null;await until(()=>!window.StudyHubMapAgentUI.isBusy(),'owner-bound note generation did not finish');
 assert((await StudyHubKnowledgeNotes.list()).length===1,'late result saved before explicit confirmation');
 assert(find('#quiz-index-label').textContent===qLabel,'lost original quiz position');
 goBack();await until(()=>currentView==='home','could not return to the quiz home');
 const psChapter=window.StudyHubPublicSecurityChapters.chapters.find(c=>c.label.includes('户政'))||window.StudyHubPublicSecurityChapters.chapters[0];
 const legacySource=StudyHubKnowledgeNotes.sourceFrom({id:psChapter.questionIds[0],question:'合成原题',answer:'A',explanation:'合成原解析'},{subject:'治安管理学',chapterId:'unclassified',chapterTitle:'未分类'});
 const legacy=StudyHubKnowledgeNotes.prepare(legacySource,{title:'存量治安笔记 · 居民身份证有效期',points:['**16—25 周岁**：10 年。','**26—45 周岁**：20 年。'],pitfalls:[]},[],'ai');await StudyHubKnowledgeNotes.save(legacy);
 find('#hub-mine').click();byText(document,'知识笔记把答疑和图片整理成可复习的知识点').click();
 const selectSubject=async subject=>{
  const b=await until(()=>[...document.querySelectorAll('.sh-note-subject-tab')].find(t=>t.dataset.subject===subject),'missing subject tab');
  b.click();await until(()=>b.getAttribute('aria-selected')==='true','tab failed to select');return b;
 };
 const psTab=await selectSubject('治安管理学');
 if(dark){
  assert(getComputedStyle(document.body).backgroundColor==='rgb(8, 12, 20)','dark notebook canvas remains light');
  const lum=rgb=>{const v=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
  const fg=lum(getComputedStyle(find('.sh-note-title-line h1')).color),bg=lum(getComputedStyle(document.body).backgroundColor);
  assert((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5,'dark note header has insufficient contrast');
 }

 const legacyRow=await until(()=>find('.sh-note-record'),'legacy note not displayed');
 assert(legacyRow.textContent.includes('存量治安笔记')&&find('.sh-note-folder').textContent.includes(psChapter.label),'old uncategorized note did not project into verified chapter');
 assert((await StudyHubKnowledgeNotes.read(legacy.id)).source.chapterId==='unclassified','read projection rewrote the old note');
 assert(document.querySelectorAll('.sh-note-document').length===1&&getComputedStyle(legacyRow).backgroundColor==='rgba(0, 0, 0, 0)','notebook is not one continuous paper');
 legacyRow.querySelector(':scope > summary').click();await wait(390);
 assert(legacyRow.open&&!legacyRow.querySelector('.sh-note-sources').open&&legacyRow.querySelector('.sh-note-body strong').textContent.includes('16—25'),'concise Markdown or default collapsed source missing');
 await shot('11-notebook-concise');

 const indicator=find('.sh-note-subject-underline');
 const previous=indicator.style.transform;const criminalTab=await selectSubject('刑事诉讼法学');
 if(!reduce){await wait(70);assert(indicator.style.transform!==previous,'underline did not move');await wait(450);}
 assert(indicator.style.width&&criminalTab.getAttribute('aria-selected')==='true','underline did not settle to selected subject');
 const uploadGlyph=find('.sh-note-new-image');assert(Math.abs(uploadGlyph.getBoundingClientRect().y-find('.sh-note-title-line').getBoundingClientRect().y)<1.5,'title, search and image not on one compact row');assert(uploadGlyph.querySelector('svg')&&uploadGlyph.textContent.trim()===''&&uploadGlyph.getAttribute('aria-label')==='从图片收录','image action must be one accessible icon');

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
 const rowSummary=book.querySelector(':scope > summary');rowSummary.click();
 if(!reduce){assert(book.querySelector('.sh-note-disclosure-shell').getAnimations().length>0,'no measured disclosure cascade');rowSummary.click();rowSummary.click();await wait(420);}
 await until(()=>book.open&&!book.querySelector('.sh-note-disclosure-shell').inert,'disclosure did not settle');
 assert(!book.querySelector('.sh-note-sources').open&&getComputedStyle(book.querySelector('.sh-note-sources .sh-note-source-body')).display!=='none','source detail default not closed');
 const rich=book.querySelector('.sh-note-rich table');
 assert(rich?.rows.length===2&&rich.textContent.includes('级别管辖')&&book.querySelector('.sh-note-rich mark')?.textContent==='法院层级','rich text or Markdown table did not render');
 const tableWrap=rich.closest('.agent-rich-table-scroll');
 assert(tableWrap.getBoundingClientRect().right<=width+.5&&(width>400||tableWrap.scrollWidth>tableWrap.clientWidth)&&!book.querySelector('script,img')&&!window.noteInjected,'mobile table lost its scroll or activated untrusted content: '+JSON.stringify({visible:tableWrap.clientWidth,scroll:tableWrap.scrollWidth,right:tableWrap.getBoundingClientRect().right,width,html:!!book.querySelector('script,img'),injected:!!window.noteInjected}));
 await shot('08-notebook-rich-text');
 book.querySelector('[aria-label="回到原题"]').click();await until(()=>currentView==='quiz','original question did not open');
 assert(questionList[currentQuestionIndex].id===qid,'reopened wrong quiz question');
 history.back();await until(()=>currentView==='notes'&&find('.sh-note-record'),'system back did not restore notes');
 const stored=(await StudyHubKnowledgeNotes.list()).find(n=>n.draft.title==='我自己的管辖笔记');
 assert(stored.draft.title==='我自己的管辖笔记'&&stored.draft.bodyMarkdown===table+'\n\n**注意：** 检察院直接立案是例外。'&&stored.draft.pitfalls.length===0&&stored.followUps.some(x=>x.question.includes('级别管辖')),'unexpected persisted draft, migrated warning or scope');
 assert(!find('.sh-note-record').textContent.includes('易混点 / 待核实'),'legacy separate pitfalls section leaked into minimal notebook');

 const search=find('.sh-notebook [aria-label="搜索知识笔记"]');
 const searchWell=search.closest('.sh-note-well');
 search.value='存量治安';search.dispatchEvent(new Event('input'));await until(()=>find('.sh-note-record')?.textContent.includes('存量治安笔记'),'cross-subject search did not reveal a match');
 search.value='';search.dispatchEvent(new Event('input'));await selectSubject('刑事诉讼法学');
 assert(searchWell&&getComputedStyle(searchWell).backgroundImage.includes('gradient')&&getComputedStyle(search).borderTopWidth==='0px','search is not inside the borderless FMV well');
 await shot('02-notebook-search');
 search.focus({preventScroll:true});tap(find('.sh-note-new-image'));
 const editor=find('.sh-note-image-editor'),type=editor.querySelector('input[type=file]');
 assert(editor.getAttribute('role')==='dialog'&&getComputedStyle(type).display==='none'&&!editor.querySelector('select')&&find('.sh-notebook').inert,'image editor exposes native input or lacks a single custom sheet');
 assert(document.activeElement!==editor.querySelector('textarea'),'opening image workflow summoned the keyboard');
 assert(editor.querySelector('.sh-note-copy-editor').hidden,'large editor rendered before photo selection');
 const pick=editor.querySelector('.sh-note-upload');let picker=0;type.click=()=>picker++;
 simulatePhotoShell(false,()=>pick.click());
 assert(picker===0&&editor.querySelector('[role=status]').textContent.includes('更新'),'old Android notebook did not provide an upgrade hint');
 simulatePhotoShell(true,()=>pick.click());
 assert(picker===1,'custom image button did not trigger file picker');
 await until(()=>Math.abs(editor.getBoundingClientRect().bottom-height)<3,'image sheet did not settle at bottom');
 await shot('03-image-acquire');
 const picture=await realFetch('/study-hub/tests/fixtures/note-ocr-zh.png').then(r=>r.blob());
 const dt=new DataTransfer();dt.items.add(new File([picture],'synthetic-note.png',{type:'image/png'}));dt.items.add(new File([picture],'second-note.png',{type:'image/png'}));type.files=dt.files;type.dispatchEvent(new Event('change'));
 assert(editor.querySelectorAll('.sh-photo-thumb').length===2&&editor.querySelector('.sh-note-image').hidden,'notebook must wait for a selected thumbnail and confirmation');
 const second=editor.querySelectorAll('.sh-photo-thumb')[1];second.click();
 assert(second.getAttribute('aria-pressed')==='true','switching thumbnails did not update selection');
 editor.querySelectorAll('.sh-photo-thumb')[0].click();editor.querySelector('.sh-photo-use').click();
 const scan=byText(editor,'识别文字');await until(()=>!scan.disabled,'sample did not decode');
 const before=counter.regular+counter.natural+counter.naturalDraft+counter.native+counter.shortcut;
 const text=editor.querySelector('textarea');
 if(image){
  scan.click();
  await until(()=>text.value||editor.querySelector('[role=status]').textContent.match(/未|失败|重试|过长/),'OCR did not finish',2050);
  assert(/级别管辖/.test(text.value.replace(/\s/g,''))&&/人民法院/.test(text.value.replace(/\s/g,'')),'local OCR text inaccurate: '+text.value+' '+editor.querySelector('[role=status]').textContent);
 }else{
  byText(editor,'手动录入').click();text.value='级别管辖\n本页为响应式布局文字夹具。';text.dispatchEvent(new Event('input'));
 }
 assert(counter.regular+counter.natural+counter.naturalDraft+counter.native+counter.shortcut===before,'image escaped to AI endpoint');
 const subjects=editor.querySelector('[data-category=subject]'),chapters=editor.querySelector('[data-category=chapter]');
 tap(subjects);
 await until(()=>history.state?.modal==='notes-image-choice'&&subjects.getAttribute('aria-expanded')==='true','subject chooser is not an in-sheet drawer');
 await wait(370);await shot('04-subject-chooser');
 editor.querySelector('[role=option][data-choice-value="刑事诉讼法学"]').click();
 await until(()=>history.state?.modal==='notes-image'&&subjects.textContent.includes('刑事诉讼法学'),'actual subject not selected or custom drawer did not close');
 tap(chapters);
 await until(()=>chapters.getAttribute('aria-expanded')==='true','chapter chooser did not open');
 await wait(360);
 const drawer=editor.querySelector('.sh-note-drawer');
 assert(drawer.clientHeight>60&&drawer.clientHeight<=181&&drawer.querySelectorAll('[role=option]').length===26,'chapter drawer lacks measured cap or real chapter options');
 await shot('05-chapter-chooser');
 history.back();
 await until(()=>history.state?.modal==='notes-image'&&chapters.getAttribute('aria-expanded')==='false','Android-style back should close choice, not sheet');
 assert(find('.sh-note-image-editor')===editor&&editor.closest('.sh-note-scrim').classList.contains('is-open'),'back incorrectly exited sheet');
 tap(chapters);editor.querySelector('[role=option][data-choice-value=criminal-topic-04]').click();
 await until(()=>history.state?.modal==='notes-image'&&chapters.textContent.includes('管辖'),'chapter selection did not return to the same sheet');
 assert(text===editor.querySelector('textarea')&&text.value.includes('级别管辖')&&getComputedStyle(text).borderTopWidth==='0px','category selection lost OCR or editable title/text styling');
 const summary=editor.querySelector('.sh-note-format-editor > summary');
 summary.focus({preventScroll:true});
 assert(document.activeElement===summary&&summary.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true})),'rich-text disclosure not reachable through the image sheet focus cycle');
 editor.querySelector('[data-note-markdown]').value='**图片笔记手写整理**';
 text.value+='\n〔已划掉〕用于校对的标注';text.dispatchEvent(new Event('input'));
 await wait(310);await shot('06-image-review');
 byText(editor,'保存图片笔记').click();
 const photo=await until(async()=> (await StudyHubKnowledgeNotes.list()).find(n=>n.origin==='image'),'image note did not persist');
 assert(photo.source.chapterTitle==='管辖'&&photo.source.question.includes('〔已划掉〕')&&photo.draft.bodyMarkdown==='**图片笔记手写整理**'&&!photo.source.dataURL,'image source verification or text-only rule failed');
 await until(()=>!find('.sh-note-image-editor'),'image sheet did not dismiss after save');
 find('.sh-note-new-image').click();const next=find('.sh-note-image-editor');
 next.querySelector('[aria-label="关闭图片收录"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 await until(()=>!find('.sh-note-image-editor'),'Escape did not close image sheet');

 return {counter,notes:(await StudyHubKnowledgeNotes.list()).length,image};
}
`;
async function main(){
 await require("./validate-subject-switch.js")();
 const tmp=await mkdtemp(path.join(tmpdir(),'studyhub-knowledge-notes-'));

 const captures=new Map();
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/__shot'){
    const key=url.searchParams.get('stage')||'';
    const session=captures.get(key.split('-').at(-1));
    if(process.env.NOTE_EVIDENCE_DIR&&session&&/^[0-9]{2}-[a-z-]+-[0-9]+x[0-9]+$/.test(key)){
     const cap=await send('Page.captureScreenshot',{format:'png'},session);
     await require('node:fs/promises').writeFile(path.join(process.env.NOTE_EVIDENCE_DIR,key+'.png'),Buffer.from(cap.data,'base64'));
    }
    res.end('ok');return;
   }
   const name=decodeURIComponent(url.pathname).replace(/^\/study-hub\//,'');
   if(!url.pathname.startsWith('/study-hub/')||name.includes('..')){res.writeHead(404);res.end();return;}
   const resource=name.endsWith('/')||!name?name+'index.html':name;
   const mime=types[path.extname(resource)]||'application/octet-stream';
   let body;
   if(resource==='__tailwind.js'&&process.env.NOTE_TAILWIND_PATH)body=await readFile(process.env.NOTE_TAILWIND_PATH);
   else{
    body=await readFile(path.join(root,resource));
    if(resource==='index.html'&&process.env.NOTE_TAILWIND_PATH)body=Buffer.from(body.toString('utf8').replace('https://cdn.tailwindcss.com','/study-hub/__tailwind.js'));
   }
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
 const deadline=setTimeout(()=>{stop(Error('Knowledge Notes Chromium test timed out'));chrome.kill()},165000);
 try{
  for(const [width,height,image,dark] of [[390,844,true,false],[320,720,false,false],[844,390,false,false],[390,820,false,true]]){
   // Preserve state across reloads inside a case, not across unrelated sizes.
   const {browserContextId}=await send('Target.createBrowserContext',{});
   const {targetId}=await send('Target.createTarget',{url:'about:blank',browserContextId});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   captures.set(width+'x'+height,sessionId);
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true},sessionId);
   await send('Emulation.setTouchEmulationEnabled',{enabled:true},sessionId);
   if(dark)await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]},sessionId);
   await send('Network.enable',{},sessionId);await send('Network.clearBrowserCookies',{},sessionId);
   await send('Network.setBlockedURLs',{urls:['https://*']},sessionId);
   const location='http://127.0.0.1:'+server.address().port+'/study-hub/';
   await send('Page.navigate',{url:location},sessionId);
   for(let i=0;i<140;i++){
    const out=await send('Runtime.evaluate',{expression:'document.readyState==="complete" && !!window.StudyHubMapAgentUI',returnByValue:true},sessionId);
    if(out.result?.value)break;await new Promise(r=>setTimeout(r,40));
   }
   await send('Runtime.evaluate',{expression:"new Promise(resolve=>{const x=indexedDB.deleteDatabase('studyhub-knowledge-notes');x.onsuccess=resolve;x.onerror=resolve})",awaitPromise:true},sessionId);
   const rsp=await send('Runtime.evaluate',{expression:probe+'\nprobe('+JSON.stringify({width,height,image,dark,capture:!!process.env.NOTE_EVIDENCE_DIR})+')',awaitPromise:true,returnByValue:true},sessionId);
   if(rsp.exceptionDetails||!rsp.result?.value)throw Error(width+'x'+height+': '+(rsp.exceptionDetails?.exception?.description||rsp.result?.description||JSON.stringify(rsp)));
   console.log(width+'x'+height+' real quiz-to-notebook and IndexedDB '+JSON.stringify(rsp.result.value));
   const dir=process.env.NOTE_EVIDENCE_DIR;
   if(dir){
    await send('Page.enable',{},sessionId);
    const cap=await send('Page.captureScreenshot',{format:'png'},sessionId);
    await require('node:fs/promises').writeFile(path.join(dir,'knowledge-notes-'+width+'x'+height+'.png'),Buffer.from(cap.data,'base64'));
   }
   await send('Page.reload',{ignoreCache:true},sessionId);
   let survived=false;
   for(let i=0;i<120;i++){
    const res=await send('Runtime.evaluate',{expression:`document.querySelectorAll('.sh-note-record').length === ${rsp.result.value.notes-1} && document.body.textContent.includes('我自己的管辖笔记') && !!document.querySelector('.sh-note-record .sh-note-rich table') && !document.querySelector('.sh-note-record script')`,returnByValue:true},sessionId);
    if(res.result.value){survived=true;break;}await new Promise(r=>setTimeout(r,35));
   }
   if(!survived)throw Error('Notes did not survive full page reload at width '+width);
   console.log(width+'px reload retained verified notes');
   await send('Target.closeTarget',{targetId});await send('Target.disposeBrowserContext',{browserContextId});
  }
 }finally{
  clearTimeout(deadline);chrome.kill();server.close();
  await new Promise(r=>setTimeout(r,120));await rm(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:50});
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
