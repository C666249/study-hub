/* Independent overlay. Existing map layout and content are not replaced. */
(function(){
'use strict';
const api=window.StudyHubMapAgent,client=window.StudyHubAiClient,nav=window.StudyHubMapNavigation;
if(!api||!client||!window.KnowledgeChapter||!nav)return;
const tools=api.createTools(window.KnowledgeChapter,id=>nav.focus(id));
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const host=el('aside','map-agent-host');host.setAttribute('aria-label','知图 AI 助手');
const launch=el('button','map-agent-launch');launch.type='button';launch.setAttribute('aria-label','打开知图 AI 助手');launch.setAttribute('aria-expanded','false');
launch.innerHTML='<svg viewBox="0 0 48 56" aria-hidden="true"><defs><linearGradient id="map-agent-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#e64d76"/><stop offset=".32" stop-color="#eab64b"/><stop offset=".62" stop-color="#438bed"/><stop offset="1" stop-color="#36b58e"/></linearGradient></defs><path fill="url(#map-agent-gradient)" stroke="none" d="M24 2 C27 17 32 23 45 28 C32 33 27 39 24 54 C21 39 16 33 3 28 C16 23 21 17 24 2Z"/></svg>';
const panel=el('section','map-agent-panel');panel.inert=true;panel.setAttribute('aria-label','知图 AI 助手');
const head=el('div','map-agent-head'),title=el('strong','','知图 AI 助手'),provider=el('button','map-agent-provider'),settings=el('button','map-agent-settings','设置'),close=el('button','map-agent-close');close.type=settings.type=provider.type='button';close.setAttribute('aria-label','关闭助手');close.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';const historyButton=el('button','map-agent-history-button');historyButton.type='button';historyButton.setAttribute('aria-label','历史会话');historyButton.setAttribute('aria-expanded','false');historyButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2"/></svg>';head.append(title,historyButton,provider,settings,close);
const subtitle=el('div','map-agent-subtitle','当前章节 · '+tools.rows.length+' 个知识节点');
const log=el('div','map-agent-log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.append(el('p','map-agent-welcome','可问整章知识点、比较不同分支，或让我定位到具体知识点。'));
const shortcuts=el('div','map-agent-shortcuts'),form=el('form','map-agent-form'),input=el('textarea','map-agent-input');input.rows=1;input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(80,input.scrollHeight)+'px'});input.placeholder='问知识点，或让我定位…';input.setAttribute('aria-label','向知图助手提问');
const send=el('button','map-agent-send');send.type='submit';send.setAttribute('aria-label','发送');send.innerHTML='<svg viewBox="0 0 24 24"><path d="m4 4 16 8-16 8 3-8zM7 12h13"/></svg>';form.append(input,send);
panel.append(head,subtitle,log,shortcuts,form);host.append(launch,panel);document.body.append(host);
let opened=false,busy=false,generation=0,history=[],settingsSheet=null,followLatest=true,activeTrace=null;
const rich=window.StudyHubAgentRich,traceUI=window.StudyHubAgentTrace;
if(!rich||!traceUI)return;
const jump=el('button','map-agent-jump','↓');jump.type='button';jump.setAttribute('aria-label','跳到最新消息');jump.hidden=true;panel.insertBefore(jump,shortcuts);
function distance(){return log.scrollHeight-log.scrollTop-log.clientHeight}
log.addEventListener('scroll',()=>{followLatest=distance()<22;jump.hidden=followLatest},{passive:true});
jump.onclick=()=>{followLatest=true;log.scrollTo({top:log.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
function storageGet(k){try{return localStorage.getItem(k)||''}catch(_){return ''}}
function storageSet(k,v){if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}
// Session state is chapter scoped; credentials and map state are never persisted here.
const sessionKey='studyhub_map_agent_sessions_v1:'+String(window.KnowledgeChapter.id||window.KnowledgeChapter.title);
let sessions=[],sessionId=null,historySheet=null,historyClosing=false,storageWarning=false;
function newId(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}
try{
 const saved=JSON.parse(storageGet(sessionKey)||'null');
 if(saved?.version===1&&Array.isArray(saved.sessions)){
  sessions=saved.sessions.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&Array.isArray(x.turns)).map(x=>({...x,turns:x.turns.filter(t=>t&&typeof t.question==='string'&&typeof t.answer==='string')}));
  sessionId=saved.active===null?null:sessions.some(x=>x.id===saved.active)?saved.active:sessions[0]?.id||null;
 }
}catch(_){storageWarning=true}
function saveSessions(){
 try{storageSet(sessionKey,JSON.stringify({version:1,active:sessionId,sessions}));storageWarning=false;return true}
 catch(_){storageWarning=true;return false}
}
function currentSession(){return sessions.find(x=>x.id===sessionId)}
function ensureSession(question){
 let session=currentSession();if(!session){session={id:newId(),title:question.replace(/\s+/g,' ').slice(0,36)||'新对话',updated:Date.now(),turns:[]};sessions.unshift(session);sessionId=session.id}
 return session;
}
function restoreSession(){
 const session=currentSession();history=[];followLatest=true;log.replaceChildren();
 if(!session?.turns.length){log.append(el('p','map-agent-welcome','可问整章知识点、比较不同分支，或让我定位到具体知识点。'));scroll();return}
 for(const t of session.turns){
  appendMessage(t.question,true);
  if(t.answer){const b=appendMessage('',false),copy=b.firstChild;copy.dataset.rawMessage=t.answer;rich.render(copy,t.answer,true);if(Array.isArray(t.references))references(b,t.references.filter(id=>tools.get(id)))}
  if(t.state==='done')history.push({role:'user',content:t.question},{role:'assistant',content:t.answer});
  else {const note=el('p','agent-rich-note',t.state==='error'?'该次回答未完成':'该次回答已中断');log.append(note)}
 }
 history=history.slice(-8);scroll();
}
function hideHistory(immediate=false){
 const sheet=historySheet;if(!sheet)return;
 if(historyClosing&&!immediate)return;
 historyClosing=true;sheet.inert=true;historyButton.setAttribute('aria-expanded','false');
 const done=()=>{if(historySheet!==sheet)return;sheet.remove();historySheet=null;historyClosing=false;log.inert=false;form.inert=false;shortcuts.inert=false};
 if(immediate||matchMedia('(prefers-reduced-motion:reduce)').matches||!sheet.animate){done();return}
 const rows=[...sheet.querySelectorAll('.agent-session-row')];rows.reverse().forEach((row,i)=>row.animate([{opacity:1,transform:'translateX(0)'},{opacity:0,transform:'translateX(-10px)'}],{duration:130,delay:Math.min(100,i*18),fill:'forwards',easing:'ease-in'}));
 const a=sheet.animate([{transform:'translateX(0)'},{transform:'translateX(-100%)'}],{duration:260,easing:'cubic-bezier(.4,0,.8,1)',fill:'forwards'});
 // WAAPI finish can be delayed in background tabs or throttled WebViews. The guarded fallback releases inert and scroll ownership.
 const watchdog=setTimeout(done,340);a.onfinish=()=>{clearTimeout(watchdog);done()};a.oncancel=()=>{clearTimeout(watchdog);done()};
}
function showHistory(){
 if(busy||historySheet)return;dismissSettings();input.blur();
 const sheet=el('section','map-agent-history');historySheet=sheet;sheet.setAttribute('aria-label','本章历史会话');historyButton.setAttribute('aria-expanded','true');
 const bar=el('div','agent-session-head'),label=el('strong','','历史会话'),back=el('button','','返回');back.type='button';back.onclick=()=>hideHistory();bar.append(label,back);
 const create=el('button','agent-session-new','新建对话');create.type='button';create.onclick=()=>{sessionId=null;saveSessions();restoreSession();hideHistory()};
 const search=el('input','agent-session-search');search.type='search';search.placeholder='搜索历史对话';search.setAttribute('aria-label','搜索历史对话');
 const status=el('p','agent-session-status',storageWarning?'本机存储不可用或已满，历史可能无法保存。':'仅保存在本机 · 当前章节');
 const list=el('div','agent-session-list');sheet.append(bar,create,search,status,list);panel.append(sheet);
 log.inert=true;form.inert=true;shortcuts.inert=true;
 function paint(){
  list.replaceChildren();const q=search.value.trim().toLowerCase();const shown=sessions.slice().sort((a,b)=>b.updated-a.updated).filter(x=>!q||x.title.toLowerCase().includes(q)||x.turns.some(t=>(t.question+' '+t.answer).toLowerCase().includes(q)));
  if(!shown.length){list.append(el('p','agent-session-status',q?'没有匹配的对话':'暂无历史对话'));return}
  for(const session of shown){
   const row=el('div','agent-session-row'),main=el('button','agent-session-open');main.type='button';main.setAttribute('aria-current',String(session.id===sessionId));main.append(el('strong','',session.title),el('small','',new Date(session.updated).toLocaleString()+' · '+session.turns.length+' 轮'));
   main.onclick=()=>{sessionId=session.id;saveSessions();restoreSession();hideHistory()};
   const menu=el('button','agent-session-more');menu.type='button';menu.setAttribute('aria-label','会话操作');menu.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>';
   const options=el('div','agent-session-options');options.hidden=true;
   const rename=el('button','','重命名'),remove=el('button','','删除');rename.type=remove.type='button';
   menu.onclick=()=>{const open=options.hidden;for(const n of list.querySelectorAll('.agent-session-options'))n.hidden=true;options.hidden=!open};
   rename.onclick=()=>{options.replaceChildren();const field=el('input','agent-session-search');field.value=session.title;field.maxLength=80;const ok=el('button','','保存'),cancel=el('button','','取消');ok.type=cancel.type='button';ok.onclick=()=>{const title=field.value.trim();if(!title)return;session.title=title;if(!saveSessions())status.textContent='保存失败，本机存储已满或不可用';paint()};cancel.onclick=paint;options.append(field,ok,cancel);field.focus()};
   remove.onclick=()=>{options.replaceChildren(el('span','','确认删除此会话？'));const yes=el('button','','删除'),no=el('button','','取消');yes.type=no.type='button';yes.onclick=()=>{sessions=sessions.filter(x=>x.id!==session.id);if(sessionId===session.id){sessionId=null;restoreSession()}if(!saveSessions())status.textContent='保存失败，请检查本机存储';paint()};no.onclick=paint;options.append(yes,no)};
   options.append(rename,remove);row.append(main,menu,options);list.append(row)
  }
 }
 search.oninput=paint;paint();
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&sheet.animate){sheet.animate([{transform:'translateX(-100%)'},{transform:'translateX(0)'}],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});[...list.querySelectorAll('.agent-session-row')].forEach((row,i)=>row.animate([{opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'translateX(0)'}],{duration:220,delay:Math.min(150,i*24),fill:'backwards'}))}
}
historyButton.onclick=()=>historySheet?hideHistory():showHistory();
function config(){
 const provider=storageGet('studyhub_ai_provider')==='deepseek'?'deepseek':'agnes',region=storageGet('studyhub_agnes_region')==='china'?'china':'international';
 return {provider,region,route:storageGet('studyhub_agnes_route')||'auto',model:client.modelFor(provider,storageGet(provider==='agnes'?'studyhub_agnes_model':'studyhub_deepseek_model')),apiKey:storageGet(provider==='deepseek'?'studyhub_deepseek_key':region==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key')};
}
function refresh(){provider.textContent=config().provider==='agnes'?'Agnes AI':'DeepSeek';provider.title='单击切换 · 长按设置'}
function viewport(){const vv=window.visualViewport,visible=vv?.height||innerHeight,offset=vv?.offsetTop||0;const bottom=Math.max(0,(document.documentElement.clientHeight||innerHeight)-visible-offset);host.style.setProperty('--agent-keyboard',bottom+'px');host.style.setProperty('--agent-height',Math.max(100,Math.min(visible*.58,visible-30,560))+'px')}
function show(){opened=true;panel.inert=false;host.classList.add('is-open');launch.setAttribute('aria-expanded','true');viewport();refresh();scroll()}
function hide(){window.StudyHubChatActions?.close();opened=false;hideHistory(true);dismissSettings();input.blur();panel.inert=true;host.classList.remove('is-open');launch.setAttribute('aria-expanded','false')}
function locate(id){if(!tools.get(id))return false;hide();return tools.focus(id)}
function scroll(){if(followLatest){log.scrollTop=log.scrollHeight;jump.hidden=true}else jump.hidden=distance()<22}
function appendMessage(text,user){const b=el('div','map-agent-msg '+(user?'is-user':'is-ai'));b.append(el('div','map-agent-copy',text));log.append(b);scroll();return b}
function references(b,ids){if(!ids.length)return;const wrap=el('div','map-agent-refs');for(const id of ids){const n=tools.get(id);if(!n)continue;const button=el('button','map-agent-ref');button.type='button';button.append(el('span','',n.title),el('small','',(n.pages?'P'+n.pages+' · ':'')+'定位'));button.onclick=()=>locate(id);wrap.append(button)}b.append(wrap)}
function dismissSettings(){if(settingsSheet){settingsSheet.remove();settingsSheet=null;log.inert=false;form.inert=false;shortcuts.inert=false}}
function showSettings(){
 if(busy)return;hideHistory(true);dismissSettings();const c=config(),sheet=el('div','map-agent-config');settingsSheet=sheet;
 const h=el('div','map-agent-config-head');h.append(el('strong','','连接设置'));const back=el('button','','返回');back.type='button';back.onclick=dismissSettings;h.append(back);sheet.append(h);
 function choice(label,options,value,change){const row=el('div','map-agent-field');row.append(el('span','',label));const opts=el('div','map-agent-options');let selected=value;const buttons=[];function paint(){buttons.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.value===selected));b.classList.toggle('selected',b.dataset.value===selected)})}for(const [v,t] of options){const b=el('button','',t);b.type='button';b.dataset.value=v;b.onclick=()=>{selected=v;paint();change?.(v)};buttons.push(b);opts.append(b)}row.append(opts);sheet.append(row);paint();return {get value(){return selected},row}}
 const p=choice('服务商',[['agnes','Agnes AI'],['deepseek','DeepSeek']],c.provider,()=>populate());
 const reg=choice('账户地区',[['international','国际站'],['china','中国站']],c.region,()=>populate());
 const route=choice('线路',[['auto','自动'],['primary','主线'],['alternate','备用优先']],c.route);
 const mA=choice('Agnes 模型',[['agnes-3.0-flash','3.0 Flash'],['agnes-2.0-flash','2.0 Flash'],['agnes-2.5-flash','2.5 Flash']],client.modelFor('agnes',storageGet('studyhub_agnes_model')));
 const mD=choice('DeepSeek 模型',[['deepseek-chat','Chat'],['deepseek-reasoner','Reasoner']],client.modelFor('deepseek',storageGet('studyhub_deepseek_model')));
 const keyLabel=el('label','map-agent-field','API Key'),key=el('input','map-agent-key');key.type='password';key.autocomplete='off';key.placeholder='本设备保存';keyLabel.append(key);sheet.append(keyLabel);
 const status=el('p','map-agent-config-status','与刷题答疑共用本设备配置，不会上传仓库。');sheet.append(status);
 const save=el('button','map-agent-save','保存');save.type='button';sheet.append(save);
 function populate(){const ag=p.value==='agnes';reg.row.hidden=!ag;route.row.hidden=!ag||reg.value==='china';mA.row.hidden=!ag;mD.row.hidden=ag;key.value=storageGet(ag?(reg.value==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key'):'studyhub_deepseek_key')}
 populate();save.onclick=()=>{try{storageSet('studyhub_ai_provider',p.value);if(p.value==='agnes'){storageSet('studyhub_agnes_region',reg.value);storageSet('studyhub_agnes_route',route.value);storageSet('studyhub_agnes_model',mA.value);storageSet(reg.value==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key',key.value.trim())}else{storageSet('studyhub_deepseek_model',mD.value);storageSet('studyhub_deepseek_key',key.value.trim())}dismissSettings();refresh()}catch(_){status.textContent='本地保存失败，请检查浏览器存储权限'}};
 log.inert=true;form.inert=true;shortcuts.inert=true;panel.append(sheet);
}
async function submit(question){
 question=String(question||'').trim();if(!question||busy)return;
 const cfg=config();if(!cfg.apiKey){input.value=question;showSettings();return;}
 input.value='';input.style.height='auto';input.blur();followLatest=true;busy=true;send.disabled=true;provider.disabled=true;settings.disabled=true;historyButton.disabled=true;const seq=++generation;
 const session=ensureSession(question),turn={question,answer:'',references:[],state:'pending'};session.turns.push(turn);session.updated=Date.now();saveSessions();const exportFormat=api.fileIntent(question);
 appendMessage(question,true);const reply=appendMessage('',false),copy=reply.firstChild;
 const names={search_nodes:'检索知识点',read_nodes:'读取节点正文',compare_nodes:'比较分支',chapter_outline:'读取章节结构',focus_node:'验证定位目标'};
 const trace=traceUI.createTrace('map-'+seq,scroll);activeTrace=trace;reply.prepend(trace.node);trace.dispatch({type:'start'});
 let pendingText='',rendered='',paintTimer=0;
 function paint(final=false){clearTimeout(paintTimer);paintTimer=0;const next=final?pendingText:api.streamPreview(pendingText);
   if(!next&&!final)return;if(next===rendered&&!final)return;rendered=next;copy.dataset.rawMessage=next;rich.render(copy,next,final);scroll()}
 function schedule(){if(!paintTimer)paintTimer=setTimeout(()=>{if(seq===generation)paint()},45)}
 try{
  const out=await api.run({tools,question,history,active:()=>seq===generation,
   ask:async messages=>{pendingText='';rendered='';rich.render(copy,'');const result=await client.request(cfg,{messages,maxTokens:cfg.model==='deepseek-reasoner'?8000:4000,timeout:25000,idle:90000,
     onRoute:(_,backup)=>{if(backup&&seq===generation)trace.dispatch({type:'status',summary:'正在尝试备用线路'})},
     onToken:token=>{if(seq!==generation)return;pendingText+=token;if(!exportFormat)schedule()}
   });clearTimeout(paintTimer);paintTimer=0;return result.text},
   onEvent:event=>{if(seq!==generation)return;if(event.type==='tool.start'){pendingText='';rendered='';rich.render(copy,'');event={...event,label:event.label||names[event.name]||'未知工具'}}trace.dispatch(event)}
  });
  if(seq!==generation)return;
  pendingText=out.answer;paint(true);trace.dispatch({type:'finish',answer:out.answer});
  references(reply,out.references);turn.answer=out.answer;turn.references=out.references;turn.state='done';session.updated=Date.now();if(!saveSessions())reply.append(el('p','agent-rich-note','本机历史保存失败，请检查存储空间。'));history.push({role:'user',content:question},{role:'assistant',content:out.answer});history=history.slice(-8);scroll();
  if(out.focus&&opened){const ok=locate(out.focus);if(!ok){reply.append(el('p','agent-rich-note','定位未成功，请点击引用重试。'))}}
 }catch(e){if(seq===generation){const partial=exportFormat?'':api.streamPreview(pendingText);pendingText=partial;paint(true);turn.answer=partial;turn.state='error';session.updated=Date.now();saveSessions();trace.dispatch({type:'error',message:e.message});reply.append(el('p','agent-rich-note','暂未完成：'+e.message));const retry=el('button','map-agent-ref','重新发送');retry.type='button';retry.onclick=()=>submit(question);reply.append(retry);scroll()}}
 finally{clearTimeout(paintTimer);if(seq===generation){busy=false;activeTrace=null;send.disabled=false;provider.disabled=false;settings.disabled=false;historyButton.disabled=false}}

}
for(const [label,q] of [['总结本章','总结本章核心知识和复习重点，给出相关节点。'],['关联对比','找出本章不同主分支中有联系或容易混淆的知识点，比较异同并列出节点。']]){const b=el('button','',label);b.type='button';b.onclick=()=>submit(q);shortcuts.append(b)}
form.onsubmit=e=>{e.preventDefault();submit(input.value)};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit(input.value)}};
window.StudyHubChatActions?.bind(log,{selector:'.map-agent-msg',resolve:b=>busy&&b===log.lastElementChild&&!b.classList.contains('is-user')?null:({text:b.querySelector('.map-agent-copy')?.dataset.rawMessage||b.querySelector('.map-agent-copy')?.textContent||'',role:b.classList.contains('is-user')?'user':'assistant'}),onEdit:text=>{input.value=text;input.focus();input.setSelectionRange(text.length,text.length)}});
launch.onclick=()=>opened?hide():show();close.onclick=hide;settings.onclick=showSettings;
const switchProvider=()=>{if(busy)return;try{storageSet('studyhub_ai_provider',config().provider==='agnes'?'deepseek':'agnes');refresh()}catch(_){}};
if(window.StudyHubAiControls)window.StudyHubAiControls.bindProvider(provider,{tap:switchProvider,hold:showSettings});else provider.onclick=switchProvider;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.stopPropagation();if(historySheet)hideHistory();else if(settingsSheet)dismissSettings();else hide()}});
window.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('scroll',viewport,{passive:true});
window.addEventListener('storage',refresh);window.addEventListener('pagehide',()=>{activeTrace?.dispose();generation++;busy=false;send.disabled=false;provider.disabled=false;settings.disabled=false;historyButton.disabled=false});refresh();viewport();restoreSession();host.dataset.agentReady='true';
window.StudyHubMapAgentUI=Object.freeze({isOpen:()=>opened,close:()=>{if(!opened)return false;if(settingsSheet)dismissSettings();else hide();return true}});
})();
