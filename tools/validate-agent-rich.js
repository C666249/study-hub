const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'map-agent-rich-'));
const src=p=>fs.readFileSync(path.join(root,p),'utf8');
const scripts=['src/ai-client-stable.js','mindmap/engine/agent-core.js','mindmap/engine/agent-presentation.js','mindmap/engine/agent-rich.js','mindmap/engine/agent-trace.js','mindmap/engine/agent-ui.js'];
const setup=String.raw`
window.KnowledgeChapter={title:'管理学测试',data:{t:'管理学',c:[{t:'泰勒',d:'科学管理',c:[]}]}};
window.StudyHubMapNavigation={focus:()=>true};localStorage.setItem('studyhub_agnes_key_cn','fixture-not-real-key');
localStorage.removeItem('studyhub_agent_workspace_v1');
const oldMapKey='studyhub_map_agent_sessions_v1:旧章节',oldQuizKey='studyhub_ai_history_stable_v2';
const oldMap=JSON.stringify({version:1,active:'old',sessions:[{id:'old',title:'旧知图记录',updated:1,turns:[{question:'旧知图问题',answer:'旧知图答案',state:'done',references:[]}]}]});
const oldQuiz=JSON.stringify([{id:2,subject:'管理学',preview:'旧刷题记录',messages:[{role:'user',content:'旧刷题问题'},{role:'assistant',content:'旧刷题答案'}]}]);
localStorage.setItem(oldMapKey,oldMap);localStorage.setItem(oldQuizKey,oldQuiz);
const delay=ms=>new Promise(r=>setTimeout(r,ms));let calls=0;
const fence=String.fromCharCode(96).repeat(3);
const rich='可以。\n<answer>\n**泰勒**\n\n| 人物 | 贡献 |\n|---|---|\n| 泰勒 | 科学管理 |\n\n'+fence+'composeview\n'+JSON.stringify({type:'cards',items:[{title:'法约尔',text:'一般管理'}]})+'\n'+fence+'\n'+fence+'composeview\n'+JSON.stringify({type:'bar',items:[{label:'真实测试值',value:2}]})+'\n'+fence+'\n</answer>';
window.fetch=async(_,opts)=>{
 calls++;const parts=calls===1?['可以。\n<answer>\n**泰勒**\n',rich.slice('可以。\n<answer>\n**泰勒**\n'.length)]:calls===2?['{"tool_calls":[','{"name":"read_nodes","arguments":{"ids":["root-0"]}}]}']:calls===3?['已读取泰勒。']:['# 管理学复习文档\n','泰勒提出科学管理。'];
 const enc=new TextEncoder();return new Response(new ReadableStream({async start(c){try{for(const p of parts){c.enqueue(enc.encode('data: '+JSON.stringify({choices:[{delta:{content:p}}]})+'\n\n'));await delay(220)}c.enqueue(enc.encode('data: [DONE]\n\n'));c.close()}catch(_){}}}),{headers:{'Content-Type':'text/event-stream'}});
};
`;
const verify=String.raw`
const check=(v,m)=>{if(!v)throw Error(m)};
async function until(f,m){for(let i=0;i<100;i++){if(f())return;await delay(25)}throw Error(m)}
(async()=>{try{
 document.querySelector('.map-agent-launch').click();const input=document.querySelector('.map-agent-input'),form=document.querySelector('.map-agent-form'),send=document.querySelector('.map-agent-send');
 const canonicalSendPath=send.querySelector('path').getAttribute('d');
 function submit(t){input.value=t;form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))}
 submit('比较人物');
 await until(()=>document.querySelector('.map-agent-copy strong'),'no live rich content');
 check(send.dataset.mode==='stop','answer not rendered before SSE end');check(document.querySelectorAll('.agent-lattice i').length===9,'missing lattice');
 await until(()=>send.dataset.mode==='send','stream never finished');
 const copy=document.querySelector('.map-agent-msg.is-ai .map-agent-copy');
 check(copy.querySelector('table th')&&copy.querySelector('table td'),'table missing');check(copy.querySelector('.agent-rich-card'),'card missing');check(copy.querySelector('.agent-rich-fill'),'chart missing');check(!copy.textContent.includes('<answer>')&&!copy.textContent.includes('composeview'),'protocol leakage');check(!copy.querySelector('script'),'unsafe node');
 submit('读取泰勒');await until(()=>calls===2,'tool call not started');await delay(80);
 check(!document.querySelector('.map-agent-log').textContent.includes('tool_calls'),'raw tool JSON exposed');
 await until(()=>send.dataset.mode==='send','tool cycle never finished');
 const traces=document.querySelectorAll('.agent-trace');const t=traces[traces.length-1];check(calls===3&&t.querySelector('.agent-tool-row[data-state=done]'),'real tool event missing');
 t.querySelector('button').click();check(t.querySelector('button').getAttribute('aria-expanded')==='true','trace not open');t.querySelector('button').click();check(t.querySelector('button').getAttribute('aria-expanded')==='false','trace not closed');
 const scratch=document.createElement('div');StudyHubAgentRich.render(scratch,'<img src=x onerror=alert(1)>',true);check(!scratch.querySelector('img'),'unsafe HTML executed');
 StudyHubAgentRich.render(scratch,fence+'composeview\n{"type":"unknown","script":"alert(1)"}\n'+fence,true);check(scratch.querySelector('.agent-rich-note')&&!scratch.textContent.includes('alert(1)'),'invalid visualization not contained');
 const doc={type:'artifact',format:'docx',title:'管理学文档',content:'# 科学管理\n泰勒 & 理论'};
 const payload=JSON.stringify(doc);
 StudyHubAgentRich.render(scratch,fence+'artifact\n'+payload,false);
 check(!scratch.querySelector('.agent-artifact'),'partial artifact prematurely rendered');
 StudyHubAgentRich.render(scratch,fence+'artifact\n'+payload+'\n'+fence,true);
 check(scratch.querySelector('.agent-artifact')&&scratch.textContent.includes('管理学文档.docx'),'document card missing');
 const f=StudyHubAgentRich.artifact(doc);
 check(f.bytes[0]===80&&f.bytes[1]===75&&f.mime.includes('wordprocessingml'),'docx bytes missing');
 const csv=StudyHubAgentRich.artifact({type:'artifact',format:'csv',title:'表格',rows:[['名称','内容'],['泰勒','=1+1']]});
 check(new TextDecoder().decode(csv.bytes).includes("'=1+1"),'CSV formula escaping missing');
 check(!StudyHubAgentRich.artifact({...doc,format:'exe'}),'unsupported file type accepted');
 StudyHubAgentRich.render(scratch,fence+'json\n'+JSON.stringify({type:'card',items:[{title:'泰勒',text:'科学管理'}]})+'\n'+fence,true);
 check(scratch.querySelector('.agent-rich-card')&&!scratch.querySelector('pre'),'singular card protocol not normalized');

 submit('我说的是给我一个文件，docx文件吧');
 await until(()=>send.dataset.mode==='send','document route never finished');
 check(calls===4&&document.querySelector('.map-agent-log .agent-artifact'),'explicit DOCX intent did not create real file card');
 const key='studyhub_agent_workspace_v1',stored=JSON.parse(localStorage.getItem(key));
 check(stored.sessions.length===3&&stored.sessions[0].turns.length===3&&stored.sessions[0].turns[2].state==='done','session not persisted');check(stored.sessions.some(s=>s.title==='旧知图记录')&&stored.sessions.some(s=>s.title==='旧刷题记录'),'legacy import missing');check(localStorage.getItem(oldMapKey)===oldMap&&localStorage.getItem(oldQuizKey)===oldQuiz,'legacy histories overwritten');
 document.querySelector('.map-agent-history-button').click();
 check(document.querySelector('.agent-session-open'),'history drawer missing');
 document.querySelector('.agent-session-new').click();
 await until(()=>!document.querySelector('.map-agent-history'),'history drawer failed to close');
 check(!document.querySelector('.map-agent-log .map-agent-msg'),'new session retained old messages');
 document.querySelector('.map-agent-history-button').click();
 document.querySelector('.agent-session-open').click();
 await until(()=>!document.querySelector('.map-agent-history'),'restored drawer failed to close');
 check(document.querySelector('.map-agent-log .agent-artifact'),'restored document card missing');
 check(calls===4,'restoring history made a model request');
 const search=document.querySelector('.map-agent-history-button');search.click();const field=document.querySelector('.agent-session-search');field.value='不存在的内容';field.dispatchEvent(new Event('input'));check(!document.querySelector('.agent-session-open'),'history search did not filter');field.value='科学管理';field.dispatchEvent(new Event('input'));check(document.querySelector('.agent-session-open'),'history body search missing');document.querySelector('.agent-session-head button').click();await until(()=>!document.querySelector('.map-agent-history'),'search drawer never closed');
 const grab=document.querySelector('.agent-panel-grab'),panel=document.querySelector('.map-agent-panel'),h=parseFloat(document.querySelector('.map-agent-host').style.getPropertyValue('--agent-height'));grab.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));await delay(350);check(panel.classList.contains('is-full')&&parseFloat(document.querySelector('.map-agent-host').style.getPropertyValue('--agent-height'))>h,'full-height toggle missing');grab.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));await delay(350);
 const card=document.querySelector('.map-agent-log .agent-artifact');[...card.querySelectorAll('button')].find(b=>b.textContent==='预览').click();check(document.querySelector('.agent-file-reader')?.textContent.includes('科学管理'),'file preview missing');document.querySelector('.agent-file-reader button').click();check(!document.querySelector('.agent-file-reader'),'reader did not close');
 const output=b=>StudyHubAgentRich.render(scratch,fence+'composeview\n'+JSON.stringify(b)+'\n'+fence,true);
 output({type:'chart',title:'真实测试',kind:'line',data:[{label:'A',value:1},{label:'B',value:3}]});check(scratch.querySelector('svg polyline'),'line chart missing');scratch.querySelector('.fmv-output-actions button').click();check(scratch.querySelector('svg circle[stroke-dasharray]'),'pie chart missing');scratch.querySelectorAll('.fmv-output-actions button')[1].click();check(scratch.querySelector('table'),'chart data table missing');
 output({type:'mindmap',title:'学习树',root:{label:'中心',children:[{label:'分支',children:[{label:'子节点'}]}]}});check(scratch.querySelectorAll('svg g').length===3,'mindmap missing');scratch.querySelector('svg g[role=button]').dispatchEvent(new MouseEvent('click',{bubbles:true}));check(scratch.querySelectorAll('svg g').length===1,'mindmap branch collapse missing');
 const abortFetch=window.fetch;window.fetch=(_,o)=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));submit('停止测试');await until(()=>!document.querySelector('.agent-stop').hidden,'stop unavailable');document.querySelector('.agent-stop').click();await until(()=>send.dataset.mode==='send','cancel never settled');check(document.querySelector('.map-agent-log').textContent.includes('已停止生成'),'cancel status missing');window.fetch=abortFetch;


 const effort=document.querySelector('.agent-effort-trigger'),popover=document.querySelector('.agent-effort-popover'),slider=document.querySelector('.agent-effort-slider');
 check(effort.textContent==='中'&&popover.hidden,'default compact medium level missing');
 effort.click();await until(()=>popover.classList.contains('is-open'),'effort popover did not open');
 const modes=[...popover.querySelectorAll('.agent-mode-button')];check(modes.length===3&&modes.map(b=>b.textContent).join('')==='低中高'&&modes[1].getAttribute('aria-pressed')==='true','default medium mode missing');
 check(!effort.querySelector('svg')&&!effort.querySelector('.agent-effort-chevron'),'level trigger still contains arrow');
 const fill=popover.querySelector('.agent-effort-fill'),thumb=fill.querySelector('.agent-effort-thumb'),rail=popover.querySelector('.agent-effort-rail');
 check(thumb&&getComputedStyle(thumb).width==='20px','smaller inset thumb missing');
 slider.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));
 for(const value of [0,.5,1,1.76,2]){
  slider.value=String(value);slider.dispatchEvent(new Event('input'));
  const f=fill.getBoundingClientRect(),t=thumb.getBoundingClientRect(),r=rail.getBoundingClientRect();
  check(t.left>f.left+1&&t.right<f.right-1&&t.top>f.top+1&&t.bottom<f.bottom-1,'thumb leaks outside fill at '+value);
  check(f.right<=r.right+1&&t.height<r.height*.8,'thumb exceeds rail at '+value)
 }
 slider.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerType:'touch'}));check(effort.textContent==='中'&&slider.value==='1','cancelled drag changed committed level');
 modes[0].click();check(localStorage.getItem('studyhub_ai_tokens')==='400','simple mode not persisted');
 let requestBody;
 window.fetch=async(_,opts)=>{requestBody=JSON.parse(opts.body);const enc=new TextEncoder();return new Response(new ReadableStream({async start(c){for(const part of ['{"answer":"## 结论\\n**紫色重点** 和 *斜体*、==高亮==','\\n\\n第二段。","references":[]}']){c.enqueue(enc.encode('data: '+JSON.stringify({choices:[{delta:{content:part}}]})+'\n\n'));await delay(220)}c.enqueue(enc.encode('data: [DONE]\n\n'));c.close()}}),{headers:{'Content-Type':'text/event-stream'}})};
 submit('简单模式流式测试');
 await until(()=>document.querySelector('.map-agent-log .map-agent-msg:last-child .agent-key-highlight'),'JSON answer did not stream before finish');
 check(send.dataset.mode==='stop','JSON answer was buffered until finish');
 check(requestBody.max_tokens===400&&requestBody.messages[0].content.includes('简单模式'),'simple budget/prompt missing');
 const live=document.querySelector('.map-agent-log .map-agent-msg:last-child .map-agent-copy');
 check(live.querySelector('h2')&&live.querySelector('strong')&&live.querySelector('em')&&live.querySelector('mark'),'rich inline emphasis missing');
 check(getComputedStyle(live.querySelector('strong')).color==='rgb(67, 56, 202)','original purple emphasis missing');
 check(!live.textContent.includes('{"answer"'),'raw JSON leaked');
 await until(()=>send.dataset.mode==='send','JSON stream never finished');
 check(live.textContent.includes('第二段。'),'final paragraph missing');
 check(popover.hidden,'popover remained open after sending');effort.click();await until(()=>popover.classList.contains('is-open'),'effort reopen failed');
 slider.value='1.76';slider.dispatchEvent(new Event('input'));check(popover.dataset.mode==='deep'&&localStorage.getItem('studyhub_ai_tokens')==='400','drag preview should not commit prematurely');
 slider.dispatchEvent(new Event('change'));check(slider.value==='2'&&localStorage.getItem('studyhub_ai_tokens')==='1000'&&effort.textContent==='高','slider failed to snap high');
 const flow=popover.querySelector('.fmv-energy-flow'),lanes=[...flow.querySelectorAll('.fmv-energy-lane')];
 check(flow.parentElement===popover.querySelector('.agent-effort-fill')&&flow.dataset.active==='true','full-charge flow missing');
 check(lanes.length===6&&flow.getAttribute('aria-hidden')==='true','sparse particle layer contract');
 check(getComputedStyle(flow).overflow==='hidden'&&getComputedStyle(flow).pointerEvents==='none','energy layer must be clipped and noninteractive');
 check(getComputedStyle(lanes[0]).animationName==='fmv-energy-spark'&&getComputedStyle(lanes[0]).animationDuration!==getComputedStyle(lanes[1]).animationDuration,'rightward particle animation or speed variation missing');
 check(!flow.querySelector('.fmv-energy-wash,.fmv-energy-current')&&getComputedStyle(lanes[0].querySelector('.fmv-energy-spark'),'::before').content==='none','unwanted sweep or long particle trail');

 modes[1].click();check(slider.value==='1'&&effort.textContent==='中','direct label selection failed');check(flow.dataset.active==='false'&&getComputedStyle(lanes[0]).animationName==='none','medium must stop particle animation');
 slider.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));check(localStorage.getItem('studyhub_ai_tokens')==='1000'&&modes[2].getAttribute('aria-pressed')==='true','high mode selection missing');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await until(()=>popover.hidden,'effort popover failed to close on Escape');check(flow.dataset.active==='false'&&getComputedStyle(lanes[0]).animationName==='none','closed popover must stop particle animation');check(document.querySelector('.map-agent-host').classList.contains('is-open'),'Escape closed entire agent');
 check(StudyHubMapAgent.modeFor('deep').tokens===1000&&StudyHubMapAgent.modeFor('normal').tokens===600,'mode budgets incorrect');
 check(StudyHubMapAgent.streamPreview('{"tool_calls":[{"name":"read_nodes"')==='','tool protocol leaked');
 window.fetch=abortFetch;

 // Nexa composer: same button and SVG through real cancellation, no focus stealing.
 check(document.querySelectorAll('.agent-composer-capsule .map-agent-send').length===1,'duplicate composer action');
 check(document.querySelector('.agent-composer-capsule').contains(input),'input is outside capsule');
 check(document.querySelector('.agent-composer-plus').nextElementSibling===effort&&form.contains(popover),'effort trigger not adjacent to plus');
 const plus=document.querySelector('.agent-composer-plus');plus.click();check(!document.querySelector('.map-agent-shortcuts').hidden,'shortcut disclosure missing');
 document.querySelector('.map-agent-shortcuts [data-tier=prompts] button').click();check(input.value.length>0&&plus.getAttribute('aria-expanded')==='false'&&!send.disabled,'shortcut did not fill draft');await until(()=>document.querySelector('.map-agent-shortcuts').hidden,'shortcut did not finish collapsing');
 input.focus();const initialInk=send.querySelector('path');await until(()=>initialInk.getAttribute('d')===canonicalSendPath,'send arrow did not settle before next request');
 window.fetch=(_,o)=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));
 submit('输入框焦点测试');await until(()=>send.dataset.mode==='stop','single send did not enter stop mode');
 check(document.activeElement===input,'send stole IME focus');check(send.querySelector('path')===initialInk,'icon node replaced');
 await until(()=>initialInk.getAttribute('d')==="M10.3 5 L10.3 5 Q12 5 13.7 5 L17.3 5 Q19 5 19 6.7 L19 8.3 Q19 10 19 11.52 L19 12.48 Q19 14 19 15.7 L19 17.3 Q19 19 17.3 19 L6.7 19 Q5 19 5 17.3 L5 15.7 Q5 14 5 12.48 L5 11.52 Q5 10 5 8.3 L5 6.7 Q5 5 6.7 5 Z",'stop icon did not reach its square terminal geometry');
 send.click();await until(()=>send.dataset.mode==='send','stop failed');await until(()=>initialInk.getAttribute('d')===canonicalSendPath,'send arrow did not return after cancellation');check(send.querySelector('path')===initialInk,'send icon replaced after cancellation');
 check(document.querySelectorAll('.agent-composer-capsule .map-agent-send').length===1,'composer button duplicated');
 document.querySelector('.map-agent-settings').click();await until(()=>document.querySelector('.agent-config-layer.is-open'),'settings overlay missing');
 document.querySelector('.map-agent-config-head button').click();await until(()=>!document.querySelector('.agent-config-layer'),'settings overlay never retired');
 window.fetch=abortFetch;
 // Two IME viewport models plus panning offset. Exercise actual panel bounds, not only CSS variables.
 const host=document.querySelector('.map-agent-host'),normalHeight=host.getBoundingClientRect().height,visible=Math.round(normalHeight*.60),offset=Math.round(normalHeight*.07);
 check(normalHeight>300,'fixture viewport too small');
 const vvDescriptor=Object.getOwnPropertyDescriptor(window,'visualViewport');
 const simulated={height:visible,offsetTop:offset,scale:1};
 const viewportPaint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 Object.defineProperty(window,'visualViewport',{configurable:true,value:simulated});
 input.focus();window.dispatchEvent(new Event('resize'));await viewportPaint();
 check(host.classList.contains('agent-ime'),'visual viewport IME not detected');
 let panelBounds=panel.getBoundingClientRect();
 check(Math.abs(panelBounds.bottom-(offset+visible))<2&&panelBounds.top>=offset-2,'layout viewport browser: keyboard gap or clipping');
 // Simulate a resize-content host that already excludes the keyboard.
 simulated.offsetTop=0;host.style.height=visible+'px';host.style.bottom='auto';
 window.dispatchEvent(new Event('resize'));await viewportPaint();
 panelBounds=panel.getBoundingClientRect();
 check(Math.abs(parseFloat(host.style.getPropertyValue('--agent-keyboard')))<1,'double keyboard compensation');
 check(Math.abs(panelBounds.bottom-host.getBoundingClientRect().bottom)<2&&panelBounds.top>=-2,'resized host: map leaked below composer');
 host.style.removeProperty('height');host.style.removeProperty('bottom');
 if(vvDescriptor)Object.defineProperty(window,'visualViewport',vvDescriptor);else delete window.visualViewport;
 input.blur();window.dispatchEvent(new Event('resize'));await viewportPaint();
 check(!host.classList.contains('agent-ime'),'keyboard dismissal did not restore normal geometry');
 // IME-open effort controls must not take composer focus or dismiss the popover.
 input.focus();input.value='保留输入草稿';input.setSelectionRange(2,2);
 const focusPointer=(target,type,x)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,isPrimary:true,pointerId:7,pointerType:'touch',button:0,clientX:x,clientY:rail.getBoundingClientRect().top+10}));
 const focusMouse=(target)=>target.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,button:0}));
 check(!focusPointer(effort,'pointerdown',0)&&!focusMouse(effort),'effort trigger should preserve composer focus');
 effort.click();await until(()=>popover.classList.contains('is-open'),'IME effort popover not open');
 check(!focusPointer(modes[0],'pointerdown',0)&&!focusMouse(modes[0]),'level button should preserve composer focus');
 modes[0].click();check(document.activeElement===input&&popover.classList.contains('is-open')&&slider.value==='0','IME level selection stole focus or closed popover');
 const bounds=rail.getBoundingClientRect();
 check(!focusPointer(slider,'pointerdown',bounds.left+bounds.width*.5),'IME slider gesture should prevent native focus');
 focusPointer(slider,'pointermove',bounds.right-1);focusPointer(slider,'pointerup',bounds.right-1);
 check(document.activeElement===input&&popover.classList.contains('is-open')&&slider.value==='2'&&effort.textContent==='高','IME slider drag lost focus or failed to snap');
 check(input.value==='保留输入草稿'&&input.selectionStart===2,'effort selection changed draft or cursor');
 input.dispatchEvent(new FocusEvent('focus'));check(popover.classList.contains('is-open'),'composer refocus unexpectedly dismissed effort');
 check(getComputedStyle(fill).backgroundImage.includes('rgb(52, 104, 223)')&&getComputedStyle(fill).backgroundImage.includes('rgb(57, 21, 174)'),'crisp deep gradient missing');
 check(getComputedStyle(fill).boxShadow.includes('inset')&&getComputedStyle(lanes[0].querySelector('.fmv-energy-spark')).boxShadow==='none','diffuse glow returned');
 focusPointer(document.querySelector('.map-agent-log'),'pointerdown',0);
 await until(()=>popover.hidden,'outside tap should still dismiss effort');
 input.value='';input.blur();

 {
 const imePlus=document.querySelector('.agent-composer-plus'),shortcutBox=document.querySelector('.map-agent-shortcuts');
 const noEditorFocus=()=>document.activeElement!==input;
 check(noEditorFocus(),'fixture editor unexpectedly focused');
 check(!focusPointer(effort,'pointerdown',0)&&!focusMouse(effort),'closed IME effort must prevent default focus');
 effort.click();await until(()=>popover.classList.contains('is-open'),'closed IME effort did not open');
 check(!focusPointer(modes[1],'pointerdown',0)&&!focusMouse(modes[1]),'closed IME mode tap must prevent focus');
 modes[1].click();check(noEditorFocus()&&popover.classList.contains('is-open'),'mode tap requested editor focus');
 check(!focusPointer(slider,'pointerdown',bounds.left+bounds.width*.5),'closed IME slider must also own pointer');
 focusPointer(slider,'pointerup',bounds.right-1);check(noEditorFocus()&&slider.value==='2','closed IME drag changed focus');
 check(!focusPointer(imePlus,'pointerdown',0)&&!focusMouse(imePlus),'plus must never use default focus');
 imePlus.click();check(!shortcutBox.hidden&&noEditorFocus(),'plus opened keyboard or failed to open menu');
 const shortcut=shortcutBox.querySelector('[data-tier=prompts] button');check(!focusPointer(shortcut,'pointerdown',0)&&!focusMouse(shortcut),'shortcut focus not prevented');shortcut.click();
 check(noEditorFocus()&&input.value.length>0&&imePlus.getAttribute('aria-expanded')==='false','shortcut must fill draft without requesting IME');await until(()=>shortcutBox.hidden,'IME shortcut failed to collapse');
 input.value='';input.focus();check(!focusPointer(imePlus,'pointerdown',0)&&!focusMouse(imePlus),'focused plus should preserve input');imePlus.click();
 check(document.activeElement===input&&!shortcutBox.hidden,'plus lost active editor');imePlus.click();input.blur();
 }
 // Native geometry samples win over a stale visualViewport. The solid dock
 // and header height are verified at intermediate frames, not just the endpoint.
 {
 const nativeRatio=window.devicePixelRatio||1,realHost=host.getBoundingClientRect(),h=realHost.bottom;
 const header=panel.querySelector('.map-agent-head'),dock=host.querySelector('.agent-ime-dock'),headH=header.getBoundingClientRect().height;
 Object.defineProperty(window,'visualViewport',{configurable:true,value:{height:realHost.height*.55,offsetTop:0,scale:1}});
 let previousTop=panel.getBoundingClientRect().top;
 window.studyHubAgentImeFrame('start',h*nativeRatio,false);
 for(const delta of [24,72,145,220]){
  window.studyHubAgentImeFrame('progress',(h-delta)*nativeRatio,true);await viewportPaint();
  const p=panel.getBoundingClientRect(),d=dock.getBoundingClientRect();
  const gap=parseFloat(host.style.getPropertyValue('--agent-dock-gap'));
  check(Math.abs(p.bottom-(h-delta))<2,'native frame did not own bottom '+delta);
  check(p.top<=previousTop+2,'header moved backward during opening');previousTop=p.top;
  check(Math.abs(d.height-delta)<2&&Math.abs(d.top-p.bottom)<2&&gap===0,'IME dock failed to bridge panel bottom');
  check(Math.abs(header.getBoundingClientRect().height-headH)<2,'header changed dimensions during IME motion');
 }
 window.studyHubAgentImeFrame('end',h*nativeRatio,false);await viewportPaint();
 check(parseFloat(host.style.getPropertyValue('--agent-keyboard'))===0,'stale visual viewport overrode native closed keyboard');
 if(vvDescriptor)Object.defineProperty(window,'visualViewport',vvDescriptor);else delete window.visualViewport;
 }


 // Exercise the TouchEvent path (not just PointerEvent/mouse): the tool surface
 // owns the entire contact and activates its control once on release.
 {
 const touchEvent=(target,type,x,y,id=9)=>{
  const t=new Touch({identifier:id,target,clientX:x,clientY:y,pageX:x,pageY:y,screenX:x,screenY:y});
  return target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'||type==='touchcancel'?[]:[t],changedTouches:[t],targetTouches:type==='touchend'||type==='touchcancel'?[]:[t]}))
 };
 function tap(target){const r=target.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;check(!touchEvent(target,'touchstart',x,y),'touch default not cancelled');check(!touchEvent(target,'touchend',x,y),'touch release default not cancelled')}
 const p=document.querySelector('.agent-composer-plus'),short=document.querySelector('.map-agent-shortcuts');
 // Simulate system Back dismissing native IME while editor retains DOM focus.
 input.focus();input.value='保留草稿';input.setSelectionRange(2,2);
 const fullBottom=host.getBoundingClientRect().bottom*(window.devicePixelRatio||1);
 window.studyHubAgentImeFrame('start',fullBottom,false);
 window.studyHubAgentImeFrame('progress',fullBottom-120,true);
 window.studyHubAgentImeFrame('end',fullBottom-120,true);
 check(document.activeElement===input,'opening IME retired focus');
 window.studyHubAgentImeFrame('start',fullBottom-120,true);
 window.studyHubAgentImeFrame('progress',fullBottom,false);
 window.studyHubAgentImeFrame('end',fullBottom,false);
 check(document.activeElement!==input,'native keyboard close left dormant editor focused');
 tap(effort);await until(()=>popover.classList.contains('is-open'),'real touch route did not open effort');
 check(document.activeElement!==input,'closed keyboard effort tap focused editor');
 tap(modes[0]);check(slider.value==='0'&&popover.classList.contains('is-open'),'touch level did not commit once');
 const railRect=rail.getBoundingClientRect(),y=railRect.top+railRect.height/2;
 check(!touchEvent(slider,'touchstart',railRect.left+16,y),'touch slider did not own contact');
 check(!touchEvent(slider,'touchmove',railRect.right-1,y),'touch slider movement default not prevented');
 check(!touchEvent(slider,'touchend',railRect.right-1,y),'touch slider release default not prevented');
 check(slider.value==='2'&&document.activeElement!==input,'touch slider failed to commit without focus');
 tap(p);check(!short.hidden&&document.activeElement!==input,'touch plus reopened keyboard or failed to open');
 tap(p);check(p.getAttribute('aria-expanded')==='false','touch plus double activation');await until(()=>short.hidden,'touch plus did not finish reverse animation');
 input.focus();tap(effort);check(document.activeElement===input&&popover.classList.contains('is-open'),'open keyboard touch effort lost focus');
 tap(modes[1]);check(document.activeElement===input&&slider.value==='1','touch selection stole focus');
 tap(p);check(document.activeElement===input&&!short.hidden,'touch plus stole active keyboard');
 tap(p);input.blur();input.value='';
 check(getComputedStyle(effort).boxShadow==='none'&&getComputedStyle(effort).backgroundImage==='none','trigger retained focus shadow or pill');
 }
 // Full reading-surface horizontal navigation; vertical ownership is irreversible.
 const chatLog=document.querySelector('.map-agent-log'),chatRect=chatLog.getBoundingClientRect(),startX=chatRect.left+chatRect.width*.4,startY=chatRect.top+Math.min(40,chatRect.height*.3);
 function historyPointer(target,type,x,y,id=23,primary=true){return target.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,isPrimary:primary,pointerId:id,pointerType:'touch',button:0,clientX:x,clientY:y}))}
 const drawer=()=>document.querySelector('.map-agent-history');
 async function gesture(target,points,interval=16){for(const [i,[x,y]] of points.entries()){if(i)await delay(interval);historyPointer(target,i===0?'pointerdown':i===points.length-1?'pointerup':'pointermove',x,y)}}
 await gesture(chatLog,[[startX,startY],[startX+12,startY+35],[startX+100,startY+40],[startX+110,startY+8]]);
 check(!drawer(),'vertical lock turned into history navigation');
 await gesture(chatLog,[[startX,startY],[startX+28,startY+19],[startX+100,startY+60]]);
 check(!drawer(),'diagonal scroll opened history');
 await gesture(chatLog,[[startX,startY],[startX+16,startY+1],[startX+40,startY+2]]);
 await until(()=>!drawer(),'short swipe opened history');
 await gesture(chatLog,[[startX,startY],[startX-18,startY],[startX+90,startY]]);
 check(!drawer(),'wrong-way swipe rearmed');
 historyPointer(chatLog,'pointerdown',startX,startY);historyPointer(chatLog,'pointermove',startX+22,startY);historyPointer(chatLog,'pointerdown',startX+30,startY+10,24,false);historyPointer(chatLog,'pointerup',startX+90,startY);
 await until(()=>!drawer(),'multi-touch opened history');
 await gesture(input,[[startX,startY],[startX+25,startY],[startX+100,startY]]);
 check(!drawer(),'input swipe opened history');
 const table=chatLog.querySelector('.agent-rich-table-scroll,.fmv-output-viewport');if(table){await gesture(table,[[startX,startY],[startX+30,startY],[startX+100,startY]]);check(!drawer(),'table swipe opened history')}
 await gesture(chatLog,[[startX,startY],[startX+21,startY+2],[startX+Math.min(chatRect.width*.45,155),startY+6]]);
 check(drawer()&&document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true','center chat right swipe failed');
 const dr=drawer(),drRect=dr.getBoundingClientRect(),x=drRect.left+drRect.width*.7,y=drRect.top+Math.min(100,drRect.height*.5);
 await gesture(dr,[[x,y],[x-14,y+30],[x-90,y+50]]);
 check(drawer()&&!dr.inert,'vertical drawer gesture closed history');await delay(400);
 await gesture(dr,[[x,y],[x-22,y+1],[x-drRect.width*.50,y+4]]);
 await until(()=>!drawer(),'left swipe did not close history');
 check(!chatLog.inert&&!form.inert,'history close did not restore reading surface');
 // Velocity-specific fixture: explicitly sample a reproducible 16ms gesture clock.
 // No fake production animation; only the synchronous test events use this clock.
 const savedNow=performance.now.bind(performance),ownNow=Object.getOwnPropertyDescriptor(performance,'now');let sampleTime=savedNow();
 function sampledGesture(target,points,interval){
  Object.defineProperty(performance,'now',{configurable:true,value:()=>sampleTime});
  try{for(const [i,[x,y]] of points.entries()){if(i)sampleTime+=interval;historyPointer(target,i===0?'pointerdown':i===points.length-1?'pointerup':'pointermove',x,y);}}
  finally{if(ownNow)Object.defineProperty(performance,'now',ownNow);else delete performance.now;sampleTime=savedNow();}
 }
 sampledGesture(chatLog,[[startX,startY],[startX+21,startY+1],[startX+80,startY+2]],240);
 await until(()=>!drawer(),'slow short drag should return');
 sampledGesture(chatLog,[[startX,startY],[startX+21,startY+1],[startX+80,startY+2]],16);
 check(drawer()&&document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true','fast short opening flick failed');
 await delay(400);
 const fastDrawer=drawer(),fastRect=fastDrawer.getBoundingClientRect(),fx=fastRect.left+fastRect.width*.7,fy=fastRect.top+Math.min(100,fastRect.height*.5);
 sampledGesture(fastDrawer,[[fx,fy],[fx-21,fy+1],[fx-80,fy+2]],16);
 await until(()=>!drawer(),'fast short closing flick failed');


 // Verify idle and running reopen preserve the active conversation; explicit new stays lazy.
 const before=JSON.parse(localStorage.getItem(key)).sessions.length;
 const workspace=window.StudyHubMapAgentUI,previousLog=chatLog.textContent;input.value='保留草稿';input.dispatchEvent(new Event('input'));workspace.hide();workspace.show();check(chatLog.textContent===previousLog&&input.value==='保留草稿','idle reopen lost history or draft');check(JSON.parse(localStorage.getItem(key)).sessions.length===before,'idle reopen created a session');
 document.querySelector('.map-agent-history-button').click();document.querySelector('.agent-session-new').click();await until(()=>!drawer(),'new chat drawer did not close');check(!chatLog.querySelector('.map-agent-msg'),'explicit new retained old messages');check(JSON.parse(localStorage.getItem(key)).sessions.length===before,'empty new chat created a session');
 let release;window.fetch=async()=>{await new Promise(r=>{release=r});return new Response(JSON.stringify({choices:[{message:{content:'收起后生成完成'}}]}),{headers:{'Content-Type':'application/json'}})};
 submit('后台恢复测试');await until(()=>typeof release==='function','request did not start');workspace.hide();check(workspace.isBusy()&&!workspace.isOpen(),'hide cancelled active request');workspace.show();check(workspace.isOpen()&&workspace.isBusy()&&chatLog.textContent.includes('后台恢复测试'),'busy reopen lost session');release();await until(()=>!workspace.isBusy(),'background request never completed');check(chatLog.textContent.includes('收起后生成完成'),'background answer lost');workspace.hide();workspace.show();check(chatLog.textContent.includes('收起后生成完成'),'idle reopen lost completed answer');check(JSON.parse(localStorage.getItem(key)).sessions.length===before+1,'session count incorrect');
 // Exercise the same quiz hero handoff in Chromium without changing the quiz DOM.
 const hostEl=document.querySelector('.map-agent-host'),shadeEl=hostEl.querySelector('.agent-workspace-shade');
 workspace.hide();await delay(360);hostEl.classList.add('is-hub-workspace');
 const background=document.createElement('div');background.id='quiz-question-card';background.textContent='题目保持不动';background.style.cssText='position:fixed;top:30px;left:10px;width:220px;height:60px';document.body.append(background);
 const origin=document.createElement('span');origin.textContent='AI';origin.style.cssText='position:fixed;bottom:12px;left:45%;font:700 16px system-ui';document.body.append(origin);
 const tools=StudyHubMapAgent.createTools(window.KnowledgeChapter,()=>false);workspace.setContext({kind:'quiz',id:'fixture-quiz',label:'测试题目'},tools);
 const initialRect=background.getBoundingClientRect(),layerStable=()=>getComputedStyle(panel).willChange.includes('transform')&&getComputedStyle(shadeEl).willChange.includes('opacity')&&getComputedStyle(shadeEl).transform!=='none';
 check(layerStable(),'quiz layers not retained when closed');workspace.show(origin);
 await until(()=>hostEl.hasAttribute('data-quiz-hero'),'quiz shared transition did not start');
 check(layerStable(),'quiz layers dropped during animation');
 await until(()=>!hostEl.hasAttribute('data-quiz-hero'),'quiz shared transition did not settle');
 check(layerStable()&&getComputedStyle(panel).transform!=='none'&&Number(getComputedStyle(shadeEl).opacity)===1,'quiz compositor handoff dropped layer or shade');
 check(background.isConnected&&background.getBoundingClientRect().top===initialRect.top,'quiz background moved');
 workspace.hide();await until(()=>!hostEl.hasAttribute('data-quiz-hero'),'quiz reverse transition did not settle');await until(()=>getComputedStyle(shadeEl).opacity==='0','quiz shade did not fade out');check(layerStable(),'quiz layers not retained after reverse');check(!origin.hasAttribute('data-quiz-hero-hidden'),'origin not restored');
 // The real top-bar shortcut resets the request context, not just the visible log.
 workspace.show(origin);await until(()=>!hostEl.hasAttribute('data-quiz-hero'),'quiz did not settle before new chat');
 const newChat=panel.querySelector('.map-agent-new'),gear=panel.querySelector('.map-agent-settings');
 check(gear.nextElementSibling===newChat&&gear.querySelector('svg')&&newChat.querySelector('svg'),'toolbar icons or order missing');
 const priorSessions=JSON.parse(localStorage.getItem(key)).sessions;
 input.value='旧草稿';newChat.click();
 check(!input.value&&!document.querySelector('.map-agent-log:not(.agent-session-wave-old) .map-agent-msg'),'top-bar new session carried over content');
 check(JSON.parse(localStorage.getItem(key)).active===null,'new session did not clear stored active ID');
 check(document.querySelector('.agent-session-wave-old')?.inert,'old transition frame is missing or interactive');
 await until(()=>!document.querySelector('.agent-session-wave-old'),'new-chat ripple did not clean up');
 let freshRequest,completeFresh,freshAborted=false,freshSettled=false;window.fetch=(_,o)=>{
   freshRequest=JSON.parse(o.body).messages;
   return new Promise((resolve,reject)=>{completeFresh=()=>{freshSettled=true;resolve(new Response(JSON.stringify({choices:[{message:{content:'旧任务后台完成'}}]}),{headers:{'Content-Type':'application/json'}}))};o.signal.addEventListener('abort',()=>{if(!freshSettled){freshAborted=true;reject(new DOMException('Aborted','AbortError'))}},{once:true})});
 };
 submit('新会话第一问');await until(()=>freshRequest,'new session never sent request');
 check(freshRequest.length===2&&freshRequest[1].content==='新会话第一问','old chat context leaked into new request');
 const ownedId=JSON.parse(localStorage.getItem(key)).active;
 newChat.click();await until(()=>send.dataset.mode==='send','new-chat view did not release original stop control');
 const afterNew=JSON.parse(localStorage.getItem(key));
 check(afterNew.active===null&&workspace.isBusy()&&!freshAborted&&send.disabled&&afterNew.sessions.length===priorSessions.length+1&&priorSessions.every(old=>afterNew.sessions.some(current=>current.id===old.id)),'new-chat view interrupted the running turn or removed older histories');
 check(!chatLog.querySelector('.map-agent-msg'),'new chat exposed original turn');
 completeFresh();await until(()=>!workspace.isBusy(),'original task did not finish after switching to new chat');
 const final=JSON.parse(localStorage.getItem(key)),completed=final.sessions.find(row=>row.id===ownedId);
 check(final.active===null,'new draft lost its empty session identity');check(!freshAborted,'background request aborted');check(completed?.turns[0].state==='done','background record state '+JSON.stringify(completed?.turns[0]));check(completed.turns[0].answer.includes('旧任务后台完成'),'background answer missing '+JSON.stringify(completed.turns[0]));check(final.sessions.length===priorSessions.length+1&&priorSessions.every(old=>final.sessions.some(current=>current.id===old.id)),'older histories were altered');check(!chatLog.textContent.includes('旧任务后台完成'),'new session displayed original answer');
 input.value='下一轮草稿';input.dispatchEvent(new Event('input'));check(!send.disabled,'new conversation still cannot send after old task completed');
 window.fetch=abortFetch;
 document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.dataset.error=e.message}})();
`;
async function evaluateFixture(file){
 const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--window-size=390,844','--remote-debugging-pipe','--user-data-dir='+path.join(tmp,'profile'),'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const pending=new Map();let messageId=0,buffer='';
 const rejectPending=err=>{for(const item of pending.values())item.reject(err);pending.clear()};
 chrome.on('error',rejectPending);chrome.on('exit',()=>rejectPending(Error('Chromium exited before fixture finished')));
 chrome.stdio[3].on('error',rejectPending);chrome.stdio[4].on('error',rejectPending);
 chrome.stdio[4].setEncoding('utf8');
 chrome.stdio[4].on('data',chunk=>{buffer+=chunk;let end;while((end=buffer.indexOf('\0'))>=0){
   const part=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!part)continue;const msg=JSON.parse(part);
   const item=pending.get(msg.id);if(item){pending.delete(msg.id);if(msg.error)item.reject(Error(msg.error.message));else item.resolve(msg.result)}
 }});
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++messageId;pending.set(id,{resolve,reject});chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')});
 const deadline=setTimeout(()=>{rejectPending(Error('Agent rich/stream check timed out'));chrome.kill()},40000);
 try{
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Page.navigate',{url:pathToFileURL(file).href},sessionId);
   for(let i=0;i<650;i++){
    const reply=await send('Runtime.evaluate',{expression:"[document.body?.dataset.result,document.body?.dataset.error]",returnByValue:true},sessionId);
    const [result,error]=reply.result?.value||[];
    if(result==='pass')return;
    if(result==='fail')throw Error('Agent rich/stream check '+error);
    await new Promise(resolve=>setTimeout(resolve,50));
   }
   throw Error('Agent rich/stream fixture did not report a result');
 }finally{clearTimeout(deadline);chrome.kill()}
}
async function main(){
try{
 // Execute the exact display-only badge preparation from renderQuiz.
 const html=src('index.html'),start=html.indexOf('    const hwLabels =',html.indexOf('function renderQuiz()')),end=html.indexOf('    const typeLabels =',start);
 if(start<0||end<0)throw Error('badge display preparation missing');
 const tags=['单元测验：治安勤务',' 单元测验: 治安勤务 ','学习通公布答案','学习通公布答案','知识点'];
 const q={homework:'单元测验：治安勤务',tags};const result=new Function('q',html.slice(start,end)+'return {hwLabel,displayTags}')(q);
 if(result.hwLabel!==q.homework||JSON.stringify(result.displayTags)!==JSON.stringify(['学习通公布答案','知识点'])||q.tags.length!==5)throw Error('quiz badges not deduplicated for display only');
 const file=path.join(tmp,'fixture.html');fs.writeFileSync(file,'<!doctype html><meta charset="utf-8"><style>'+src('mindmap/engine/agent.css')+'\n'+html.split('\n').filter(line=>line.startsWith('[data-quiz-hero-hidden]')||line.startsWith('.quiz-ai-hero-glyph')||line.startsWith('.map-agent-host[data-quiz-hero]')||line.startsWith('.map-agent-head .quiz-ai-title-mark')).join('\n')+'</style><body><script>'+setup+'</script>'+scripts.map(p=>'<script>'+src(p)+'</script>').join('')+'<script>'+verify+'</script>');
 // Use wall time so actual RAF and production watchdog timers advance together.
 await evaluateFixture(file);
 execFileSync(process.execPath,[path.join(__dirname,'validate-map-agent-motion.js')],{stdio:'inherit',timeout:65000});
 console.log('Real SSE deltas via mocked fetch, rich Markdown/table/cards/chart, tool buffering, trace disclosure and safe DOM passed');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
main().catch(error=>{console.error(error);process.exitCode=1});
