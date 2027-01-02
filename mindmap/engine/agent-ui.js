/* Independent overlay. Existing map layout and content are not replaced. */
(function(){
'use strict';
const api=window.StudyHubMapAgent,client=window.StudyHubAiClient,nav=window.StudyHubMapNavigation;
const adapter=window.StudyHubAgentHost;
if(!api||!client||(!adapter&&(!window.KnowledgeChapter||!nav)))return;
let scene=adapter?null:{kind:'map',id:window.KnowledgeChapter.id||window.KnowledgeChapter.title,label:window.KnowledgeChapter.title,chapter:window.KnowledgeChapter};
let tools=adapter?null:api.createTools(window.KnowledgeChapter,id=>nav.focus(id));
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const host=el('aside','map-agent-host');host.setAttribute('aria-label','知图 AI 助手');
const launch=el('button','map-agent-launch');launch.type='button';launch.setAttribute('aria-label','打开知图 AI 助手');launch.setAttribute('aria-expanded','false');
launch.innerHTML='<svg viewBox="0 0 48 56" aria-hidden="true"><defs><linearGradient id="map-agent-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#e64d76"/><stop offset=".32" stop-color="#eab64b"/><stop offset=".62" stop-color="#438bed"/><stop offset="1" stop-color="#36b58e"/></linearGradient></defs><path fill="url(#map-agent-gradient)" stroke="none" d="M24 2 C27 17 32 23 45 28 C32 33 27 39 24 54 C21 39 16 33 3 28 C16 23 21 17 24 2Z"/></svg>';
const panel=el('section','map-agent-panel');panel.inert=true;panel.setAttribute('aria-label','知图 AI 助手');
const head=el('div','map-agent-head'),title=el('strong','','知图 AI 助手'),provider=el('button','map-agent-provider');
const inkIcon=(cls,label,paths)=>{
 const b=el('button',cls);b.type='button';b.title=label;b.setAttribute('aria-label',label);
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>';return b;
};
const historyButton=inkIcon('map-agent-history-button','历史会话','<path d="M3.8 9a8.6 8.6 0 1 1-.5 5.1M3.4 4.7l.2 4.6 4.6-.2"/><path d="M12 7.6 11.9 12l3.3 2.1"/>');
historyButton.setAttribute('aria-expanded','false');
const settings=inkIcon('map-agent-settings map-agent-icon','连接设置','<path d="m10 3.3 3.8-.1.6 2.2 1.8.8 2-.9 2.6 2.7-1 2 .7 1.9 1.8.6-.1 3.1-2.2.6-.8 1.8.8 1.9-2.5 2-2-1-1.8.7-.5 1.6-3.6-.1-.6-2-1.7-.7-2.1.9-2.4-2.5.9-2-.7-1.8-2.2-.6.1-3.2 2.2-.6.8-1.8-.8-1.9 2.5-2.3 1.9 1 1.8-.7z" transform="translate(1 .3) scale(.9)"/><path d="M14.8 12a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0Z"/>');
settings.setAttribute('aria-haspopup','dialog');
const newChat=inkIcon('map-agent-new map-agent-icon','新建会话','<path d="M13 5.1c-2.4-.1-5.3-.2-7.6.2C4 5.5 3.3 6.6 3.3 8v7.2c0 1.5 1.1 2.5 2.4 2.6h.9l-.2 3.1 4-3.1h6.4c1.4 0 2.5-1 2.5-2.4l.1-4.2"/><path d="M18.2 2.9c.1 2.2-.1 4.2 0 6.4M15 6.1c2.1.1 4.4-.1 6.5 0"/>');
const close=inkIcon('map-agent-close','关闭助手','<path d="m6 6 12 12M18 6 6 18"/>');
// The capsule stays put; only two perpendicular label faces rotate.
const providerWindow=el('span','agent-provider-window'),providerCube=el('span','agent-provider-cube');
providerWindow.setAttribute('aria-hidden','true');
providerCube.append(el('span','agent-provider-face is-agnes','Agnes AI'),el('span','agent-provider-face is-deepseek','DeepSeek'));
providerWindow.append(providerCube);
provider.type='button';provider.append(providerWindow);head.append(title,historyButton,provider,settings,newChat,close);
const subtitle=el('div','map-agent-subtitle');
const subtitleText=el('span','',tools?'当前章节 · '+tools.rows.length+' 个知识节点':'学习工作台');subtitle.append(subtitleText);
const log=el('div','map-agent-log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');log.append(el('p','map-agent-welcome','可问整章知识点、比较不同分支，或让我定位到具体知识点。'));
const shortcuts=el('div','map-agent-shortcuts'),form=el('form','map-agent-form'),input=el('textarea','map-agent-input');input.rows=1;input.placeholder='问知识点，或让我定位…';input.setAttribute('aria-label','向知图助手提问');
const send=el('button','map-agent-send');send.type='submit';send.setAttribute('aria-label','发送');send.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="agent-composer-ink"/></svg>';
const plus=el('button','agent-composer-plus');plus.type='button';plus.setAttribute('aria-label','学习快捷操作');plus.setAttribute('aria-expanded','false');plus.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const notesAPI=window.StudyHubKnowledgeNotes, notesUI=window.StudyHubKnowledgeNotesView;
const ICONS={
 file:'<path d="M13.8 3.5H7.3c-1.2 0-2 .8-2 2.1l-.1 13c0 1.2.7 1.9 2.1 1.9l9.1-.1c1.3 0 2-.6 2-2l.1-10.2-4.7-4.7Z"/><path d="m13.8 3.6 0 4.4 4.4.2M8.4 12.3l6.6-.1m-6.6 3.7 5.2-.1"/>',
 image:'<path d="M4.1 6.4c0-1 .9-1.8 1.9-1.8h12c1.1 0 1.9.8 1.9 1.9l.1 11.2c0 1.1-.8 2-1.9 2H6c-1 0-1.8-.9-1.9-1.9Z"/><path d="m4.6 16.8 4.1-4.3 3.4 3.5 2.2-2.4 5.2 4.5M14.7 9.4h.2"/>',
 explain:'<path d="M5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z"/><path d="m7.3 9.2 8.6-.1m-8.6 3.1h8.6m-8.6 3.1h5.1"/>',
 expand:'<path d="M12 3.2c.5 4.9 2.5 7.2 7.8 8.8-5.3 1.6-7.3 3.9-7.8 8.8-.7-4.9-2.7-7.2-7.8-8.8 5.1-1.6 7.1-3.9 7.8-8.8Z"/>',
 note:'<path d="M8 4.8 17.4 4.5q2.1.1 2.2 2.2l-.1 11.2q0 2.1-2.2 2.1L8 19.9Q6 19.9 6 18.1L6.2 6.7Q6.3 4.8 8 4.8Z"/><path d="M3.8 8.2 7.8 8m-4 4.2 4-.2m-4.1 4.3 4.1-.2m2.4-6.3 5.1-.2m-5.2 4.2 3.9-.2"/>'
};
const trayButton=(kind,label,cls)=>{
 const button=el('button',cls);button.type='button';
 button.innerHTML='<span class="quiz-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24">'+ICONS[kind]+'</svg></span>';
 button.append(el('span','',label));return button;
};
const noteButton=trayButton('note','整理笔记','sh-note-agent-trigger');
const attachFile=trayButton('file','文件','agent-pick-file'),attachImage=trayButton('image','图片','agent-pick-image');
const filePicker=el('input','agent-hidden-file');filePicker.type='file';filePicker.hidden=true;filePicker.tabIndex=-1;
filePicker.accept='.txt,.md,.csv,.json,text/plain,text/markdown,text/csv,application/json';
const trayRows=el('div','agent-tray-rows');
shortcuts.id='studyhub-quiz-plus-actions';shortcuts.setAttribute('role','group');shortcuts.setAttribute('aria-label','答疑快捷操作');plus.setAttribute('aria-controls',shortcuts.id);shortcuts.append(trayRows);
const attachmentRow=el('section','agent-attachment-preview'),attachmentEditor=el('textarea','agent-attachment-text');
attachmentEditor.rows=3;attachmentEditor.maxLength=6000;attachmentEditor.setAttribute('aria-label','仅本轮的附件文字');attachmentRow.hidden=true;
const attachmentTitle=el('strong',''),attachmentHint=el('small',''),attachmentStatus=el('span','agent-attachment-status');
attachmentStatus.setAttribute('role','status');
const detach=inkIcon('agent-attachment-remove','移除此附件','<path d="m7 7 10 10m0-10L7 17"/>');
const attachmentHead=el('div','agent-attachment-head'),attachmentLabel=el('div','agent-attachment-label');
attachmentLabel.append(attachmentTitle,attachmentHint);attachmentHead.append(attachmentLabel,detach);
attachmentRow.append(attachmentHead,attachmentEditor,attachmentStatus);
const noteModeChip=el('span','agent-note-mode-chip');noteModeChip.hidden=true;
noteModeChip.append(el('span','','整理笔记'));
const noteModeCancel=inkIcon('agent-note-mode-cancel','取消整理笔记','<path d="m7 7 10 10m0-10L7 17"/>');
noteModeChip.append(noteModeCancel);
const capsule=el('div','agent-composer-capsule');capsule.append(plus,noteModeChip,input,send);form.append(filePicker,attachmentRow,capsule);shortcuts.hidden=true;
const logShell=el('div','agent-log-shell');logShell.append(log);panel.append(head,subtitle,logShell,shortcuts,form);const shade=el('div','agent-workspace-shade');shade.setAttribute('aria-hidden','true');const imeDock=el('div','agent-ime-dock');imeDock.setAttribute('aria-hidden','true');host.append(launch,shade,imeDock,panel);document.body.append(host);if(adapter){host.classList.add('is-hub-workspace');launch.hidden=true;}else host.classList.add('agent-map-mode');
let opened=false,busy=false,generation=0,history=[],settingsSheet=null,followLatest=true,activeTrace=null;
const messageContexts=new WeakMap(),replyOrigins=new WeakMap();
let selectedQuote=null,selectionUI=null,editedQuote=null,quoteFlight=null;
let pendingContext=null,sessionWave=null,noteComposeMode=false;
function setNoteComposeMode(active){noteComposeMode=!!active;noteModeChip.hidden=!noteComposeMode;capsule.classList.toggle('has-note-mode',noteComposeMode);noteButton.setAttribute('aria-pressed',String(noteComposeMode));syncComposer()}
noteModeCancel.onclick=()=>setNoteComposeMode(false);
let activeRun=null,nextRoundToast=null,nextRoundToastTimer=0;
const browsingDrafts=new Map(),ownedNotePreviews=new Map();
const ownsRun=(run=activeRun)=>!!run&&sessionId===run.owner.sessionId;
const runningSession=id=>!!activeRun&&activeRun.owner.sessionId===id;
function nextRoundNotice(message='下一轮对话生效'){if(!opened)return;clearTimeout(nextRoundToastTimer);nextRoundToast?.remove();const node=el('div','chat-action-notice',message);node.setAttribute('role','status');document.body.append(node);nextRoundToast=node;nextRoundToastTimer=setTimeout(()=>{node.remove();if(nextRoundToast===node)nextRoundToast=null},1450);}
function saveBrowsingDraft(id){browsingDrafts.set(id,editedQuote?(parseEditedQuote(input.value)?.prompt||''):input.value);}
function loadBrowsingDraft(id){input.value=browsingDrafts.get(id)||'';input.dispatchEvent(new Event('input'));}
function recordNoteReceipt(ownerId,afterTurn,inline,record){
 const target=sessions.find(s=>s.id===ownerId);if(!target)return false;
 const entries=receiptRows(target);if(!entries.some(r=>r.id===record.id))target.noteReceipts=[...entries,{id:record.id,title:record.draft.title,subject:record.source.subject,chapterTitle:record.source.chapterTitle,origin:record.origin,afterTurn,inline}];
 return saveSessions();
}
function attachOwnedNotePreview(parent,session,turn,source,args,followUps,origin='ai'){
 let item=ownedNotePreviews.get(turn.id);
 if(!item){
  const afterTurn=session.turns.indexOf(turn);
  const node=notesUI.preview({source,args,followUps,origin,onOpen:openSavedNote,onSaved:record=>{if(recordNoteReceipt(session.id,afterTurn,true,record))ownedNotePreviews.delete(turn.id)},active:()=>opened&&sessionId===session.id&&node.isConnected});
  item={sessionId:session.id,node};ownedNotePreviews.set(turn.id,item);node.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b&&['取消','收起'].includes(b.textContent.trim()))ownedNotePreviews.delete(turn.id)},true);
 }
 parent.append(item.node);
}
function persistOwnedRun(run){const owner=sessions.find(s=>s.id===run.owner.sessionId),turn=owner?.turns.find(t=>t.id===run.owner.turnId);if(!turn)return false;if(turn!==run.turn)Object.assign(turn,run.turn);owner.updated=Date.now();return saveSessions();}
let selectedAttachment=null,attachmentRead=null,pickOwner=null,shortcutsOpen=false,trayMotion=[],trayEpoch=0;
const quoteToolbar=el('div','agent-selection-toolbar');quoteToolbar.hidden=true;quoteToolbar.setAttribute('role','group');quoteToolbar.setAttribute('aria-label','选中文字操作');
const quoteChoice=inkIcon('agent-selection-action','引用','<path d="M7.8 11c-2 .4-2.7 2.3-1.4 3.8 1.4 1.6 4.4.8 4.4-2V6.8Q6.1 7.2 5 11m12.6 0c-2 .4-2.7 2.3-1.4 3.8 1.4 1.6 4.4.8 4.4-2V6.8Q15.9 7.2 14.8 11"/>');
quoteChoice.append(el('span','','引用'));
const quoteCopy=inkIcon('agent-selection-action','复制选中文字','<path d="M8 8h12v12H8z M16 8V4H4v12h4"/>');quoteCopy.append(el('span','','复制'));
quoteToolbar.append(quoteChoice,quoteCopy);form.append(quoteToolbar);
const quoteRow=el('div','agent-quote-row');quoteRow.hidden=true;
const quotePreview=el('div','agent-quote-preview'),quoteCaption=el('strong','','引用 AI 回答'),quoteText=el('p','');
quotePreview.append(quoteCaption,quoteText);
const quoteEdit=inkIcon('agent-quote-edit','编辑引用','<path d="M5 19.2h4L20 8.1l-4.1-4.2L5 15zM13.7 6l4.2 4.2"/>');
const quoteRemove=inkIcon('agent-quote-remove','取消引用','<path d="m7 7 10 10m0-10L7 17"/>');quoteRow.append(quotePreview,quoteEdit,quoteRemove);capsule.before(quoteRow);
function parseEditedQuote(value){
 if(!editedQuote||!selectedQuote)return null;
 const original='「'+editedQuote.original+'」\n';
 if(value.startsWith(original))return {text:editedQuote.original,prompt:value.slice(original.length).trim(),edited:false,prefix:original};
 // An edited boundary is accepted only if there is exactly one closing marker.
 // If removed/ambiguous, no source may be attributed to the new text.
 if(!value.startsWith('「'))return null;
 const matches=[...value.matchAll(/」\n/g)];if(matches.length!==1)return null;
 const i=matches[0].index,body=value.slice(1,i);if(!body.trim()||body.length>6000)return null;
 return {text:body,prompt:value.slice(i+2).trim(),edited:true,prefix:value.slice(0,i+2)}
}
function finishQuoteFlight(){if(quoteFlight){quoteFlight.remove();quoteFlight=null}input.classList.remove('agent-quote-inflight')}
function clearQuote(){
 finishQuoteFlight();
 if(editedQuote){const packet=parseEditedQuote(input.value);if(packet){input.value=input.value.slice(packet.prefix.length)}else input.value='';input.dispatchEvent(new Event('input'))}
 editedQuote=null;selectedQuote=null;quoteRow.hidden=true;quoteText.textContent='';selectionUI?.clear()
}
quoteRemove.onclick=clearQuote;
function setQuote(value){
 const {text,origin}=value;if(!origin||origin.sessionId!==sessionId||!text.trim())return;
 clearQuote();selectedQuote={text,context:origin.context||null,sessionId:origin.sessionId,replyId:origin.replyId,...(origin.edited?{edited:true,originalText:origin.originalText}:{})};
 quoteCaption.textContent='引用 AI 回答'+(origin.context?.label?' · '+origin.context.label:'');quoteText.textContent=text;quoteText.title=text;quoteRow.hidden=false;
}
quoteEdit.onclick=()=>{
 if(!selectedQuote||quoteRow.hidden)return;
 finishQuoteFlight();const from=quoteText.getBoundingClientRect(),prior=input.value;
 const prefix='「'+selectedQuote.text+'」\n';
 editedQuote={original:selectedQuote.text};quoteRow.hidden=true;input.value=prefix+prior;input.dispatchEvent(new Event('input'));
 input.focus({preventScroll:true});input.setSelectionRange(prefix.length,prefix.length);
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!input.animate)return;
 const to=targetComposerRect(),flight=el('div','agent-quote-flight','「'+selectedQuote.text+'」');
 flight.setAttribute('aria-hidden','true');Object.assign(flight.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'});
 flight.style.setProperty('--quote-ink',getComputedStyle(input).color);document.body.append(flight);quoteFlight=flight;if(!prior.trim())input.classList.add('agent-quote-inflight');
 const anim=flight.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:'translate('+(to.left-from.left+5)+'px,'+(to.top-from.top+6)+'px) scale('+Math.min(1.15,(to.width-10)/Math.max(1,from.width))+',1)',opacity:1,offset:.65},{transform:'translate('+(to.left-from.left+5)+'px,'+(to.top-from.top+6)+'px)',opacity:0}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
 anim.onfinish=()=>{if(quoteFlight===flight)finishQuoteFlight()};setTimeout(()=>{if(quoteFlight===flight)finishQuoteFlight()},320)
};
function markReply(copy,t,session,index){if(t.state!=='done'||!t.answer.trim()||!copy?.classList.contains('map-agent-copy'))return;replyOrigins.set(copy,{context:t.context||null,sessionId:session.id,replyId:t.id||session.id+':'+index})}
function showTurnQuote(b,t){if(t.quote?.text){const q=el('div','agent-message-quote');q.append(el('strong','',t.quote.edited?'引用 AI 回答 · 已编辑':'引用 AI 回答'),el('span','',t.quote.text));b.prepend(q)}}
const rich=window.StudyHubAgentRich,traceUI=window.StudyHubAgentTrace;
if(!rich||!traceUI)return;
const jump=el('button','map-agent-jump','↓');jump.type='button';jump.setAttribute('aria-label','跳到最新消息');jump.hidden=true;panel.insertBefore(jump,shortcuts);
function distance(){return log.scrollHeight-log.scrollTop-log.clientHeight}
// A real pointer owns an already-visible note control until its trusted click.
// Don't let automatic following, focus scrolling or in-flight layout animation
// relocate the target during the press. This never synthesizes a click or blocks
// native pan: a drag/cancel releases the lease and hands scrolling back.
let notePress=null;
function endNotePress(resume=true){
 const p=notePress;if(!p)return;notePress=null;clearTimeout(p.timer);cancelAnimationFrame(p.frame);
 log.style.overflowAnchor=p.anchor;
 for(const a of p.paused)if(a.playState==='paused')try{a.play()}catch(_){}
 if(!resume||!p.button.isConnected||!opened)return;
 if(p.deferredViewport)scheduleViewport();
 if(p.deferredComposer)layoutComposer();
 if(p.follow)scroll();else{followLatest=distance()<22;jump.hidden=followLatest}
}
function notePressStart(e){
 if(e.button!==0||!e.isPrimary)return;
 const button=e.target.closest?.('.sh-note-preview button:not(:disabled)');
 if(!button||!log.contains(button))return;
 endNotePress(false);
 const r=button.getBoundingClientRect();if(!r.width||!r.height)return;
 const p={id:e.pointerId,button,x:e.clientX,y:e.clientY,top:r.top,follow:followLatest,anchor:log.style.overflowAnchor,paused:[],frame:0,timer:0};notePress=p;
 // Stop any smooth jump at its current position; disable scroll anchoring so
 // late content reflow has just one scroll owner.
 try{log.scrollTo({top:log.scrollTop,behavior:'instant'})}catch(_){log.scrollTop=log.scrollTop}log.style.overflowAnchor='none';
 const candidates=new Set();
 for(let n=button.parentElement;n&&n!==host.parentElement;n=n.parentElement)for(const a of n.getAnimations?.()||[])candidates.add(a);
 for(const a of log.getAnimations?.({subtree:true})||[])candidates.add(a);
 for(const a of candidates){
  if(a.playState!=='running')continue;
  const target=a.effect?.target;if(!target||target===button)continue;
  const frames=a.effect?.getKeyframes?.()||[];
  const geometry=frames.some(k=>Object.keys(k).some(name=>/^(?:height|minHeight|maxHeight|width|minWidth|maxWidth|padding.*|margin.*|top|bottom|left|right|flexBasis|gridTemplate.*)$/.test(name)||
    (target.contains?.(button)&&/^(?:transform|translate|scale)$/.test(name))));
  if(geometry){try{a.pause();p.paused.push(a)}catch(_){}}
 }
 const settle=()=>{
  if(notePress!==p)return;
  if(!button.isConnected||!opened){endNotePress(false);return;}
  const delta=button.getBoundingClientRect().top-p.top;
  if(Math.abs(delta)>.5)log.scrollTop+=delta;
  p.frame=requestAnimationFrame(settle);
 };
 settle();
}
log.addEventListener('pointerdown',notePressStart,true);
// Prevent the browser's implicit mouse focus scroll for an already pressed
// button; keyboard users and programmatic/native clicks keep their own focus.
log.addEventListener('mousedown',e=>{if(notePress?.button.contains(e.target))e.preventDefault()},true);
window.addEventListener('pointermove',e=>{const p=notePress;if(p&&e.pointerId===p.id&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>10){p.follow=false;followLatest=false;endNotePress()}},{capture:true,passive:true});
window.addEventListener('pointercancel',e=>{if(notePress?.id===e.pointerId){notePress.follow=false;followLatest=false;endNotePress()}},true);
window.addEventListener('pointerup',e=>{const p=notePress;if(p&&e.pointerId===p.id){p.timer=setTimeout(()=>{if(notePress===p)endNotePress()},320)}},true);
window.addEventListener('click',e=>{const p=notePress;if(p&&p.button.contains(e.target)){clearTimeout(p.timer);p.timer=setTimeout(()=>{if(notePress===p)endNotePress()},0)}},true);
window.addEventListener('blur',()=>endNotePress(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden)endNotePress(false)});
log.addEventListener('scroll',()=>{if(notePress)return;followLatest=distance()<22;jump.hidden=followLatest},{passive:true});
jump.onclick=()=>{followLatest=true;log.scrollTo({top:log.scrollHeight,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
function storageGet(k){try{return localStorage.getItem(k)||''}catch(_){return ''}}
function storageSet(k,v){if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}
// Unified session records keep source identity per turn; credentials and page state stay separate.
// Retain the earlier quiz user's saved response-level preference.
const modeKey='studyhub_ai_tokens';
let responseMode=({'400':'simple','600':'normal','1000':'deep'})[storageGet(modeKey)]||'normal';
// A single anchored effort control, independent of provider/model selection.
const levels=['simple','normal','deep'],levelLabels=['低','中','高'],levelDescriptions=['快速结论 · 适合日常刷题','均衡分析 · 兼顾速度与完整性','深入分析 · 逐项解释与知识拓展'];
const modeTrigger=el('button','agent-effort-trigger');modeTrigger.type='button';modeTrigger.setAttribute('aria-haspopup','dialog');modeTrigger.setAttribute('aria-expanded','false');modeTrigger.setAttribute('aria-controls','studyhub-effort-popover');
const modeLabel=el('span','agent-effort-label');modeTrigger.append(modeLabel);
plus.after(modeTrigger);
const modeRow=el('section','agent-effort-popover');modeRow.id='studyhub-effort-popover';modeRow.setAttribute('role','dialog');modeRow.setAttribute('aria-label','思考等级');modeRow.hidden=true;modeRow.inert=true;
const effortHead=el('div','agent-effort-head'),bolt=el('span','agent-effort-bolt');bolt.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 10-13h-8z"/></svg>';
const effortCenter=el('div','agent-effort-center'),effortTitle=el('strong','agent-effort-title'),effortDescription=el('small','agent-effort-description');effortCenter.append(effortTitle,effortDescription);
const effortClose=el('button','agent-effort-close');effortClose.type='button';effortClose.setAttribute('aria-label','关闭思考等级');effortClose.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg>';effortHead.append(bolt,effortCenter,effortClose);
const rail=el('div','agent-effort-rail'),fill=el('div','agent-effort-fill'),thumb=el('span','agent-effort-thumb'),slider=el('input','agent-effort-slider');thumb.setAttribute('aria-hidden','true');
// FMV Energy Flow: decorative, reusable layer. Business state stays with the host.
function createEnergyFlow(){
 const flow=el('span','fmv-energy-flow');flow.setAttribute('aria-hidden','true');flow.dataset.active='false';
 const particles=[[25,1.3,1.62,-.18,.58],[67,2.1,2.18,-1.41,.78],[42,1.4,1.36,-.83,.65],[75,1.6,2.45,-1.02,.48],[33,2.3,1.85,-1.2,.86],[54,1.2,1.48,-.56,.55]];
 for(const [y,size,duration,delay,opacity] of particles){
  const lane=el('span','fmv-energy-lane'),spark=el('i','fmv-energy-spark');
  lane.style.setProperty('--spark-y',y+'%');lane.style.setProperty('--spark-size',size+'px');
  lane.style.setProperty('--spark-duration',duration+'s');lane.style.setProperty('--spark-delay',delay+'s');lane.style.setProperty('--spark-alpha',String(opacity));
  lane.append(spark);flow.append(lane)
 }
 return flow
}
const energyFlow=createEnergyFlow();fill.append(energyFlow,thumb);slider.type='range';slider.min='0';slider.max='2';slider.step='0.01';slider.setAttribute('aria-label','思考等级滑条');rail.append(fill,slider);
const tabs=el('div','agent-effort-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','选择思考等级');const modeButtons={};
let effortOpen=false,effortPreview=null,effortDragging=false,effortRetire=0,effortEpoch=0,effortPointer=null;
function setEffort(key){if(!levels.includes(key))return;const changed=responseMode!==key;responseMode=key;effortPreview=null;try{storageSet(modeKey,String(api.modeFor(key).tokens))}catch(_){}paintMode();if(changed&&busy)nextRoundNotice()}
for(const [i,key] of levels.entries()){const b=el('button','agent-mode-button',levelLabels[i]);b.type='button';b.dataset.mode=key;b.title=api.modeFor(key).instruction;b.onclick=()=>setEffort(key);modeButtons[key]=b;tabs.append(b)}
modeRow.append(effortHead,rail,tabs);form.append(modeRow);
function paintMode(){
 const index=Math.max(0,levels.indexOf(responseMode)),position=effortPreview??index,preview=Math.round(position);
 modeLabel.textContent=levelLabels[index];modeTrigger.dataset.mode=responseMode;modeTrigger.disabled=false;modeTrigger.setAttribute('aria-label','思考等级：'+levelLabels[index]);
 modeRow.dataset.mode=levels[preview];const fraction=position/2;energyFlow.dataset.active=String(effortOpen&&fraction>=.995);modeRow.style.setProperty('--effort-fill-width',`calc(${fraction*100}% + ${29*(1-fraction)}px)`);effortTitle.textContent=levelLabels[preview]+' · 思考等级';effortDescription.textContent=levelDescriptions[preview];
 slider.value=String(position);slider.disabled=false;slider.setAttribute('aria-valuetext',levelLabels[preview]);for(const [key,b] of Object.entries(modeButtons)){b.setAttribute('aria-pressed',String(key===levels[preview]));b.disabled=false}
}
function closeEffort(immediate=false){
 if(shortcuts.classList.contains('quiz-plus-tray')){if(effortOpen)setQuizPopover(null,immediate);return;}
 if(!effortOpen&&modeRow.hidden)return;effortOpen=false;effortPreview=null;effortDragging=false;const pointer=effortPointer;effortPointer=null;if(pointer!==null){try{if(slider.hasPointerCapture(pointer))slider.releasePointerCapture(pointer)}catch(_){}}modeRow.classList.remove('is-dragging','is-open');modeRow.inert=true;modeTrigger.setAttribute('aria-expanded','false');paintMode();clearTimeout(effortRetire);const epoch=++effortEpoch;const done=()=>{if(epoch===effortEpoch&&!effortOpen)modeRow.hidden=true};if(immediate||matchMedia('(prefers-reduced-motion:reduce)').matches)done();else effortRetire=setTimeout(done,220)
}
function openEffort(){if(effortOpen)return;if(shortcuts.classList.contains('quiz-plus-tray')){setQuizPopover('effort');return;}toggleShortcuts(false);clearTimeout(effortRetire);++effortEpoch;effortOpen=true;modeRow.hidden=false;modeRow.inert=false;modeTrigger.setAttribute('aria-expanded','true');paintMode();void modeRow.offsetWidth;modeRow.classList.add('is-open')}
modeTrigger.onclick=e=>{e.preventDefault();e.stopPropagation();effortOpen?closeEffort():openEffort()};effortClose.onclick=e=>{e.preventDefault();e.stopPropagation();closeEffort()};
// Keep the composer focus/IME while manipulating the effort popover. A genuine
// outside pointer dismisses it; a focus event caused by keyboard relayout must not.
function retainComposerFocus(e){if(e.button===0||e.button===undefined)e.preventDefault()}
for(const event of ['pointerdown','mousedown']){
 modeTrigger.addEventListener(event,retainComposerFocus);
 modeRow.addEventListener(event,retainComposerFocus);
 // The inline note cancel is a composer action, not a new text-focus target.
 noteModeCancel.addEventListener(event,retainComposerFocus);
}
modeRow.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
slider.addEventListener('mousedown',e=>e.preventDefault());
function previewEffortAt(x){
 const r=rail.getBoundingClientRect(),cap=Math.min(r.height/2,r.width/2);
 effortPreview=2*Math.max(0,Math.min(1,(x-r.left-cap)/Math.max(1,r.width-2*cap)));paintMode()
}
slider.addEventListener('pointerdown',e=>{
 if(!effortOpen||e.button!==0||(e.isTrusted&&e.pointerType==='touch'))return;
 effortDragging=true;modeRow.classList.add('is-dragging');
 // Pointer gestures always stay independent of IME. Tab/arrow keys retain
 // native range semantics without requesting text-editor focus.
 if(e.isPrimary){
  e.preventDefault();effortPointer=e.pointerId;
  try{slider.setPointerCapture(e.pointerId)}catch(_){}
  previewEffortAt(e.clientX)
 }
});
slider.addEventListener('pointermove',e=>{if(effortPointer===null||e.pointerId!==effortPointer)return;e.preventDefault();previewEffortAt(e.clientX)});
slider.addEventListener('input',()=>{if(effortPointer!==null)return;effortPreview=Math.max(0,Math.min(2,Number(slider.value)||0));paintMode()});
function snapEffort(){if(!effortOpen)return;const value=effortPreview??Number(slider.value);effortDragging=false;modeRow.classList.remove('is-dragging');setEffort(levels[Math.round(Math.max(0,Math.min(2,value)))]);}
function cancelEffortDrag(){effortPointer=null;effortDragging=false;effortPreview=null;modeRow.classList.remove('is-dragging');paintMode()}
slider.addEventListener('change',()=>{if(effortPointer===null)snapEffort()});
slider.addEventListener('pointerup',e=>{
 if(e.isTrusted&&e.pointerType==='touch')return;
 if(effortPointer!==null){if(e.pointerId!==effortPointer)return;e.preventDefault();previewEffortAt(e.clientX);effortPointer=null;try{if(slider.hasPointerCapture(e.pointerId))slider.releasePointerCapture(e.pointerId)}catch(_){}}
 snapEffort()
});
slider.addEventListener('pointercancel',e=>{if(!(e.isTrusted&&e.pointerType==='touch'))cancelEffortDrag()});
slider.addEventListener('lostpointercapture',e=>{if(effortPointer===e.pointerId)cancelEffortDrag()});
slider.addEventListener('keydown',e=>{const i=levels.indexOf(responseMode);let target;if(e.key==='ArrowRight'||e.key==='ArrowUp')target=i+1;else if(e.key==='ArrowLeft'||e.key==='ArrowDown')target=i-1;else if(e.key==='Home')target=0;else if(e.key==='End')target=2;else return;e.preventDefault();setEffort(levels[Math.max(0,Math.min(2,target))])});
document.addEventListener('pointerdown',e=>{if(shortcuts.classList.contains('quiz-plus-tray')&&(plus.contains(e.target)||modeTrigger.contains(e.target)))return;if(effortOpen&&!modeRow.contains(e.target)&&!modeTrigger.contains(e.target))closeEffort();if(shortcutsOpen&&!shortcuts.contains(e.target)&&!plus.contains(e.target))toggleShortcuts(false)},{capture:true,passive:true});
// Own real touch sequences before WebView creates compatibility mouse clicks or
// reactivates a dormant IME editor. Keyboard activation still uses normal click.
let toolbarTouch=null,suppressToolbarClickUntil=0;
function toolbarSurface(target){return target instanceof Element&&(modeTrigger.contains(target)||plus.contains(target)||modeRow.contains(target)||shortcuts.contains(target))}
panel.addEventListener('touchstart',e=>{
 if(!toolbarSurface(e.target)){toolbarTouch=null;return}
 if(e.cancelable)e.preventDefault();e.stopPropagation();
 if(e.touches.length!==1){toolbarTouch=null;return}
 const t=e.changedTouches[0],target=e.target,range=slider.contains(target);
 toolbarTouch={id:t.identifier,x:t.clientX,y:t.clientY,button:target.closest('button'),range,cancelled:false};
 if(range&&effortOpen){effortDragging=true;modeRow.classList.add('is-dragging');previewEffortAt(t.clientX)}
},{capture:true,passive:false});
panel.addEventListener('touchmove',e=>{
 const g=toolbarTouch;if(!g)return;
 if(e.cancelable)e.preventDefault();e.stopPropagation();
 const t=Array.from(e.touches).find(t=>t.identifier===g.id);
 if(!t||e.touches.length!==1){g.cancelled=true;return}
 if(g.range&&effortOpen)previewEffortAt(t.clientX);
 else if(Math.hypot(t.clientX-g.x,t.clientY-g.y)>12)g.cancelled=true;
},{capture:true,passive:false});
function endToolbarTouch(e,cancel=false){
 const g=toolbarTouch;if(!g)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(!t&&!cancel)return;
 toolbarTouch=null;if(e.cancelable)e.preventDefault();e.stopPropagation();suppressToolbarClickUntil=performance.now()+500;
 if(g.range){if(cancel||g.cancelled||!effortOpen)cancelEffortDrag();else{previewEffortAt(t.clientX);snapEffort()}return}
 if(!cancel&&!g.cancelled&&t&&Math.hypot(t.clientX-g.x,t.clientY-g.y)<=12&&g.button?.isConnected&&!g.button.disabled)g.button.click();
}
panel.addEventListener('touchend',e=>endToolbarTouch(e),{capture:true,passive:false});
panel.addEventListener('touchcancel',e=>endToolbarTouch(e,true),{capture:true,passive:false});
panel.addEventListener('click',e=>{
 if(e.isTrusted&&e.detail>0&&performance.now()<suppressToolbarClickUntil&&toolbarSurface(e.target)){e.preventDefault();e.stopImmediatePropagation()}
},{capture:true});
paintMode();
const sessionKey='studyhub_agent_workspace_v1';
let importedLegacy=false;
const legacyMapPrefix='studyhub_map_agent_sessions_v1:';
const legacyQuizKeys=['studyhub_ai_history_stable_v2','studyhub_ai_history'];
let sessions=[],sessionId=null,historySheet=null,historyClosing=false,storageWarning=false;
function newId(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)}
try{
 const saved=JSON.parse(storageGet(sessionKey)||'null');
 if(saved?.version===1&&Array.isArray(saved.sessions)){
  sessions=saved.sessions.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&Array.isArray(x.turns)).map(x=>({...x,turns:x.turns.filter(t=>t&&typeof t.question==='string'&&typeof t.answer==='string')}));
  sessionId=saved.active===null?null:sessions.some(x=>x.id===saved.active)?saved.active:sessions[0]?.id||null;importedLegacy=saved.importedLegacy===true;
 }
}catch(_){storageWarning=true}
if(!importedLegacy){
 try{
  const known=new Set(sessions.map(x=>x.id));
  for(let i=0;i<localStorage.length;i++){
   const k=localStorage.key(i);if(!k?.startsWith(legacyMapPrefix))continue;
   const old=JSON.parse(storageGet(k)||'null');if(!Array.isArray(old?.sessions))continue;
   for(const x of old.sessions){if(!x||typeof x.id!=='string'||!Array.isArray(x.turns))continue;const id='map:'+k.slice(legacyMapPrefix.length)+':'+x.id;if(known.has(id))continue;known.add(id);const ctx={kind:'map',id:k.slice(legacyMapPrefix.length),label:k.slice(legacyMapPrefix.length)};
    sessions.push({id,title:String(x.title||'历史会话'),updated:Number(x.updated)||0,turns:x.turns.filter(t=>t&&typeof t.question==='string'&&typeof t.answer==='string').map(t=>({...t,context:ctx,legacyReferences:true}))})}
  }
  const old=JSON.parse(storageGet(legacyQuizKeys[0])||storageGet(legacyQuizKeys[1])||'[]');
  if(Array.isArray(old))for(const x of old){if(!x||!Array.isArray(x.messages))continue;const id='quiz:'+String(x.id);if(known.has(id))continue;known.add(id);const turns=[];let q=null;for(const m of x.messages){if(m?.role==='user'&&typeof m.content==='string'&&!m.content.startsWith('【当前题目】'))q=m.content;else if(m?.role==='assistant'&&typeof m.content==='string'&&q){turns.push({question:q,answer:m.content,state:'done',references:[],context:{kind:'quiz',label:String(x.subject||'刷题历史')}});q=null}}
   if(turns.length)sessions.push({id,title:String(x.preview||turns[0].question).slice(0,80),updated:Number(x.id)||0,turns});
  }
  importedLegacy=true;if(!saveSessions())importedLegacy=false;
 }catch(_){storageWarning=true}
}
function saveSessions(){
 try{storageSet(sessionKey,JSON.stringify({version:1,active:sessionId,sessions,importedLegacy}));storageWarning=false;return true}
 catch(_){storageWarning=true;return false}
}
function currentSession(){return sessions.find(x=>x.id===sessionId)}
function ensureSession(question){
 let session=currentSession();if(!session){session={id:newId(),title:question.replace(/\s+/g,' ').slice(0,36)||'新对话',updated:Date.now(),turns:[]};sessions.unshift(session);sessionId=session.id}
 return session;
}
function openSavedNote(noteId){
 if(!opened)return false;
 return adapter?.openSavedNote?.(noteId,captureJumpState())||false;
}
function receiptRows(session){
 return (Array.isArray(session?.noteReceipts)?session.noteReceipts:[]).filter(r=>r&&typeof r.id==='string'&&r.id&&typeof r.title==='string'&&typeof r.subject==='string'&&typeof r.chapterTitle==='string'&&Number.isInteger(r.afterTurn));
}
function appendSavedReceipt(record,parent){
 if(!notesUI?.savedReceipt)return;
 (parent||log).append(notesUI.savedReceipt(record,openSavedNote));
}
function restoreSession(){
 endNotePress(false);
 clearAttachment();clearQuote();retireNoteDraft();
 const session=currentSession();history=[];followLatest=true;log.replaceChildren();
 const receipts=receiptRows(session);
 if(!session?.turns.length){log.append(el('p','map-agent-welcome',scene?.kind==='quiz'?'可以问这道题、各选项的理由，或拓展相关知识点。':'可问整章知识点、比较不同分支，或让我定位到具体知识点。'));for(const record of receipts)appendSavedReceipt(record);scroll();return}
 for(const record of receipts.filter(r=>r.afterTurn<0))appendSavedReceipt(record);
 for(const [index,t] of session.turns.entries()){
  if(activeRun?.owner.sessionId===session.id&&activeRun.owner.turnId===t.id){log.append(activeRun.user,activeRun.reply);continue;}
  const user=appendMessage(t.question,true,t.context);if(t.noteMode)user.prepend(el('small','agent-context-label','整理笔记'));if(t.context?.label)user.prepend(el('small','agent-context-label',t.context.label));showTurnQuote(user,t);
  let b=null;
  if(t.answer){b=appendMessage('',false);const copy=b.firstChild;copy.dataset.rawMessage=t.answer;rich.render(copy,t.answer,true);markReply(copy,t,session,index);if(Array.isArray(t.references))references(b,t.references,t.context,t.legacyReferences)}
  const saved=receipts.filter(r=>r.afterTurn===index),inline=saved.filter(r=>r.inline);
  for(const record of inline)appendSavedReceipt(record,b);
  const draft=ownedNotePreviews.get(t.id);if(draft?.sessionId===session.id&&!inline.length)(b||log).append(draft.node);
  if(t.noteProposal&&!inline.length&&!draft&&notesUI?.savedNoteLink){
   // Legacy proposal text has no proof it was saved. Link without inventing
   // a saved status, and only use an explicit recorded note identity.
   const id=typeof t.savedNoteId==='string'?t.savedNoteId:typeof t.noteId==='string'?t.noteId:typeof t.noteReceipt?.id==='string'?t.noteReceipt.id:null;
   (b||log).append(notesUI.savedNoteLink(id,openSavedNote));
  }
  for(const record of saved.filter(r=>!r.inline))appendSavedReceipt(record);
  if(t.state==='done'){if(!t.noteMode)history.push({role:'user',content:(t.context?.label?'【当时场景：'+t.context.label+'】\n':'')+t.question+(t.quote?.text?'\n【当时引用的 AI 文本资料】\n'+t.quote.text:'')},{role:'assistant',content:t.answer});}
  else {const note=el('p','agent-rich-note',t.failureMessage||(t.state==='error'?'该次回答未完成':'该次回答已中断'));log.append(note)}
 }
 history=history.slice(-8);scroll();
}
function stopSessionWave(){
 if(!sessionWave)return;const {animation,old,timer}=sessionWave;sessionWave=null;
 clearTimeout(timer);animation.cancel();old.remove();log.classList.remove('agent-session-wave-new');
}
function startNewSession(event,trigger){
 finishHistoryDissolve();stopSessionWave();
 const fromHistory=!!historySheet;
 if(!fromHistory&&!currentSession()&&!input.value.trim()&&!selectedAttachment&&!attachmentRead&&!selectedQuote)return;
 const motion=!fromHistory&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&log.animate&&window.CSS?.supports('clip-path','circle(1px at 1px 1px)');
 let old,rect,button;
 if(motion){
  rect=log.getBoundingClientRect();button=trigger.getBoundingClientRect();
  if(rect.width&&rect.height){
   old=el('div','map-agent-log agent-session-wave-old');old.inert=true;old.setAttribute('aria-hidden','true');
   Object.assign(old.style,{left:log.offsetLeft+'px',top:log.offsetTop+'px',width:log.offsetWidth+'px',height:log.offsetHeight+'px'});
   // Snapshot only visible rows; long histories must not be cloned or replayed.
   for(let i=0;i<log.children.length;i++){
    const row=log.children[i],box=row.getBoundingClientRect(),top=box.top-rect.top;
    if(top+box.height<0||top>rect.height)continue;
    const item=el('div','agent-session-wave-row'),clone=row.cloneNode(true);
    clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
    Object.assign(item.style,{top:top+'px',left:(box.left-rect.left)+'px',width:box.width+'px'});
    item.append(clone);old.append(item);
   }
   log.before(old);
  }
 }
 saveBrowsingDraft(sessionId);
 window.StudyHubChatActions?.close();closeEffort(true);toggleShortcuts(false);
 if(fromHistory)hideHistory(true);
 input.blur();input.value='';
 sessionId=null;browsingDrafts.set(null,'');saveSessions();restoreSession();loadBrowsingDraft(null);syncComposer();
 if(!old)return;
 const x=(event?.detail?event.clientX:button.left+button.width/2)-rect.left;
 const y=(event?.detail?event.clientY:button.top+button.height/2)-rect.top;
 const r=Math.ceil(Math.hypot(Math.max(Math.abs(x),Math.abs(rect.width-x)),Math.max(Math.abs(y),Math.abs(rect.height-y))))+2;
 const clip=radius=>`circle(${radius}px at ${x}px ${y}px)`;
 log.classList.add('agent-session-wave-new');
 const animation=log.animate([{clipPath:clip(0)},{clipPath:clip(r)}],{duration:520,easing:'cubic-bezier(.22,.74,.24,1)',fill:'both'});
 const finish=()=>{if(sessionWave?.animation===animation)stopSessionWave()};
 sessionWave={animation,old,timer:setTimeout(finish,650)};animation.onfinish=finish;
}
newChat.onclick=e=>startNewSession(e,newChat);

/* Nexa Stable 169 history port: UI/interaction only, StudyHub workspace identity unchanged.
   Source f09af9c58db84f48ecb48ebcd9cabb94b21fdf99, ui/nexa-agent.js and ui/nexa.css. */
let historyDissolve=null;
function finishHistoryDissolve(){historyDissolve?.();}
function dissolveHistoryLog(){
 finishHistoryDissolve();const r=log.getBoundingClientRect(),s=panel.getBoundingClientRect();
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!r.width||!r.height||!log.children.length){restoreSession();return;}
 const canvas=el('canvas','agent-history-paper-particles');
 canvas.setAttribute('aria-hidden','true');const scale=Math.min(2,window.devicePixelRatio||1),w=r.width,h=r.height;
 canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);Object.assign(canvas.style,{left:(r.left-s.left)+'px',top:(r.top-s.top)+'px',width:w+'px',height:h+'px'});
 panel.append(canvas);const ctx=canvas.getContext('2d');
 if(!ctx){canvas.remove();restoreSession();return;}
 ctx.scale(scale,scale);log.inert=true;form.inert=true;input.blur();input.value='';clearAttachment();
 const oldMask=log.style.maskImage,oldWebkitMask=log.style.webkitMaskImage,oldOpacity=log.style.opacity,oldTranslate=log.style.translate;
 let frame=0,finished=false,timer=0;
 const finish=()=>{if(finished)return;finished=true;historyDissolve=null;clearTimeout(timer);cancelAnimationFrame(frame);canvas.remove();
  Object.assign(log.style,{maskImage:oldMask,webkitMaskImage:oldWebkitMask,translate:oldTranslate,opacity:oldOpacity});
  log.inert=false;form.inert=false;restoreSession();syncComposer();};
 historyDissolve=finish;
 const particles=Array.from({length:112},(_,i)=>{const x=((i*73+19)%113)/113*w,y=((i*47+31)%127)/127*h;return {x,y,at:(x/w+y/h)/2,dx:12+(i*11%31),dy:9+(i*17%35),size:1.2+(i%5)*.58,angle:i*1.7,ink:i%4===0?'#77747d':i%3===0?'#b9b3b7':'#d9d5d1'};});
 const start=performance.now()+95,duration=760;
 function draw(now){if(finished)return;const t=Math.max(0,Math.min(1,(now-start)/duration)),p=t*t*(3-2*t),edge=-9+118*p;
  const mask='linear-gradient(135deg,transparent '+(edge-7)+'%,#000 '+(edge+5)+'%)';log.style.maskImage=mask;log.style.webkitMaskImage=mask;log.style.translate=(p*7)+'px '+(p*5)+'px';log.style.opacity=String(1-.18*p);
  ctx.clearRect(0,0,w,h);for(const q of particles){const age=(p-q.at+.08)/.30;if(age<=0||age>=1)continue;ctx.save();ctx.globalAlpha=Math.sin(Math.PI*age)*.58;ctx.fillStyle=q.ink;ctx.translate(q.x+q.dx*age,q.y+q.dy*age);ctx.rotate(q.angle+age*1.8);ctx.fillRect(-q.size/2,-q.size/2,q.size,q.size*.72);ctx.restore();}
  if(t<1)frame=requestAnimationFrame(draw);else finish();
 }
 timer=setTimeout(finish,1050);frame=requestAnimationFrame(draw);
}
function activateHistory(sheet){
 if(sheet!==historySheet||!sheet._preview)return;
 sheet._preview=false;sheet._layer.inert=false;sheet._layer.classList.remove('is-preview');sheet._layer.classList.add('is-open');sheet._layer.setAttribute('aria-hidden','false');
 stopSessionWave();closeEffort(true);toggleShortcuts(false);dismissSettings();input.blur();adapter?.onLayerOpen('history');historyButton.setAttribute('aria-expanded','true');
 head.inert=true;subtitle.inert=true;log.inert=true;form.inert=true;shortcuts.inert=true;modeRow.inert=true;
}
function clearHistoryDrag(sheet){if(!sheet)return;sheet._layer.classList.remove('is-dragging');void sheet.offsetWidth;sheet.style.removeProperty('transform');sheet._shade.style.removeProperty('opacity');}
function hideHistory(immediate=false){
 const sheet=historySheet;if(!sheet)return;
 if(historyClosing&&!immediate)return;
 if(!historyClosing){historyClosing=true;sheet._cleanupUI?.();if(!sheet._preview)adapter?.onLayerClose('history');historyButton.setAttribute('aria-expanded','false');}
 sheet._layer.inert=true;sheet._layer.setAttribute('aria-hidden','true');sheet._layer.classList.remove('is-open');clearHistoryDrag(sheet);
 const done=()=>{if(historySheet!==sheet)return;clearTimeout(sheet._retire);sheet._layer.remove();historySheet=null;historyClosing=false;head.inert=false;subtitle.inert=false;log.inert=false;form.inert=false;shortcuts.inert=false;modeRow.inert=false};
 if(immediate||matchMedia('(prefers-reduced-motion:reduce)').matches){done();return}
 sheet._retire=setTimeout(done,350);
}
// FMV-STATUS-001: a bounded, owner-scoped visual receipt, never a persisted
// history field. Keep the title in the same row and collapse only the icon slot.
function historyRunIndicator(run){
 const indicator=el('span','agent-session-running');indicator.dataset.runId=run.owner.turnId;indicator.setAttribute('aria-label','正在生成');indicator.setAttribute('role','status');
 indicator.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle class="agent-run-ring" cx="10" cy="10" r="7.2"/><path class="agent-run-check" pathLength="1" d="M5.5 10.2 8.6 13.3 14.8 6.8"/></svg>';
 return indicator;
}
function retireHistoryIndicator(run,success){
 const sheet=historySheet;if(!sheet||historyClosing)return;
 for(const indicator of sheet.querySelectorAll('.agent-session-running')){
  if(indicator.dataset.runId!==run.owner.turnId)continue;
  const done=()=>{indicator.removeEventListener('animationend',finish);indicator.remove();};
  const finish=e=>{if(e.target===indicator&&e.animationName==='agentRunSlotRetire')done()};
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){done();continue;}
  indicator.setAttribute('aria-label',success?'生成完成':run.turn.state==='cancelled'?'生成已停止':'生成未完成');
  indicator.classList.add(success?'is-success':'is-incomplete');indicator.addEventListener('animationend',finish);
  // Backstop is local to the old DOM node: cannot retire the next run's slot.
  setTimeout(done,success?830:340);
 }
}
function showHistory(preview=false){
 if(historySheet||historyDissolve)return;selectionUI?.clear();
 const reduceMotion=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 const button=(label,action)=>{const b=el('button','',label);b.type='button';b.onclick=action;return b};
 const drawerLayer=el('div','nexa-agent-history-layer'),drawerShade=button('',()=>hideHistory());drawerShade.className='nexa-agent-history-shade';drawerShade.setAttribute('aria-label','关闭历史会话');
 const sheet=el('aside','map-agent-history nexa-agent-history');historySheet=sheet;sheet._layer=drawerLayer;sheet._shade=drawerShade;sheet._preview=true;sheet.setAttribute('aria-label','对话历史');
 const bar=el('header','agent-session-head'),label=el('strong','','对话历史'),back=button('关闭',()=>hideHistory());bar.append(label,back);
 const create=button('',e=>startNewSession(e,create));create.className='nexa-agent-history-new agent-session-new';create.setAttribute('aria-label','新建对话');create.title='新建对话';create.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.2 4.5Q11.5 11 12 19.5M4.5 12Q12 11.5 19.5 12.2"/></svg>';bar.append(create);
 const search=el('div','nexa-agent-history-search'),historyInput=el('input','agent-session-search');historyInput.type='search';historyInput.placeholder='搜索标题或聊天内容';historyInput.autocomplete='off';historyInput.setAttribute('aria-label','搜索历史对话');
 const icon=el('span');icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
 const historyClear=button('',()=>{historyInput.value='';paintHistory(false);historyInput.focus({preventScroll:true})});historyClear.className='nexa-agent-history-clear';historyClear.setAttribute('aria-label','清空搜索');historyClear.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';historyClear.hidden=true;
 search.append(icon,historyInput,historyClear);
 const historyCount=el('small','nexa-agent-history-count');historyCount.setAttribute('aria-live','polite');
 const feedback=m=>{historyCount.textContent=m||'本机历史保存失败，请检查存储空间。'};
 const historyList=el('div','nexa-agent-history-list agent-session-list');
 sheet.append(bar,search,historyCount,historyList);drawerLayer.append(drawerShade,sheet);panel.append(drawerLayer);drawerLayer.setAttribute('aria-hidden','true');
 function persistHistoryArchive(next){const old=sessions;sessions=next;if(saveSessions())return true;sessions=old;return false}
 function switchSession(id,query=''){
  if(historyClosing)return;finishHistoryRename(true);const previous=sessionId;
  if(id!==previous){saveBrowsingDraft(previous);sessionId=id;if(!saveSessions()){sessionId=previous;feedback();return;}restoreSession();loadBrowsingDraft(id);syncComposer();}
  hideHistory();if(query)requestAnimationFrame(()=>{if(sessionId===id)locateHistory(query)});
 }
 function deleteSession(id){
  if(historyClosing||historyDissolve)return;if(runningSession(id)){feedback('正在生成的会话暂不可删除');return;}
  const remaining=sessions.filter(x=>x.id!==id);if(remaining.length===sessions.length)return;
  const oldId=sessionId,wasActive=sessionId===id;if(wasActive)sessionId=null;
  if(!persistHistoryArchive(remaining)){sessionId=oldId;feedback();return;}
  browsingDrafts.delete(id);for(const [key,item] of ownedNotePreviews)if(item.sessionId===id)ownedNotePreviews.delete(key);
  if(wasActive){window.StudyHubChatActions?.close();hideHistory(true);dissolveHistoryLog();syncComposer();}
  else paintHistory(false,{scrollTop:historyList.scrollTop});
 }
 function historyDateLabel(timestamp,now=new Date()){
  if(timestamp==null||timestamp===''||!Number.isFinite(Number(timestamp)))return '日期未知';
  const d=new Date(Number(timestamp));if(!Number.isFinite(d.getTime()))return '日期未知';
  const day=(d.getMonth()+1)+'/'+d.getDate();return d.getFullYear()===now.getFullYear()?day:d.getFullYear()+'/'+day;
 }
 function groupHistoryDates(hits,now=new Date()){
  const pinned=hits.filter(h=>h.session.pinned).sort((a,b)=>(Number(b.session.pinnedAt)||Number(b.session.updated)||0)-(Number(a.session.pinnedAt)||Number(a.session.updated)||0));
  const ordinary=hits.filter(h=>!h.session.pinned),out=[];
  for(const partition of [pinned,ordinary]){
   const groups=new Map();for(const hit of partition){const label=historyDateLabel(hit.session.updated,now);if(!groups.has(label))groups.set(label,{label,hits:[]});groups.get(label).hits.push(hit);}
   for(const group of groups.values()){const last=out.at(-1);if(last?.label===group.label)last.hits.push(...group.hits);else out.push(group);}
  }
  return out;
 }

 function historyMatches(records,query){
  const fold=v=>String(v??'').normalize('NFKC').toLocaleLowerCase();
  const terms=fold(query).trim().split(/\s+/).filter(Boolean);
  const ordered=records.slice().sort((a,b)=>(Number(b.updated)||0)-(Number(a.updated)||0));if(!terms.length)return ordered.map(session=>({session,snippet:''}));
  const hits=[];
  for(const session of ordered){
   const texts=[session.title,...session.turns.flatMap(t=>[t.question,t.answer,t.context?.label||''])].map(String),folded=texts.map(fold);
   if(!terms.every(t=>folded.some(v=>v.includes(t))))continue;
   const index=folded.findIndex((v,i)=>i>0&&terms.some(t=>v.includes(t)));
   let snippet='';if(index>0){const value=texts[index].replace(/\s+/g,' '),lower=fold(value),pos=Math.max(0,lower.indexOf(terms.find(t=>lower.includes(t))||'')),from=Math.max(0,pos-24);snippet=(from?'…':'')+value.slice(from,from+85)+(value.length>from+85?'…':'');}
   hits.push({session,snippet,rank:terms.every(t=>folded[0].includes(t))?0:1});
  }
  return hits.sort((a,b)=>a.rank-b.rank||Number(!!b.session.pinned)-Number(!!a.session.pinned)||Number(b.session.updated)-Number(a.session.updated));
 }
 function locateHistory(query){const terms=String(query).normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);if(!terms.length)return;
  const nodes=[...log.querySelectorAll('.map-agent-msg')],node=nodes.find(n=>terms.every(t=>n.textContent.normalize('NFKC').toLocaleLowerCase().includes(t)))||nodes.find(n=>terms.some(t=>n.textContent.normalize('NFKC').toLocaleLowerCase().includes(t)));
  if(node){followLatest=false;node.scrollIntoView({block:'center',behavior:'auto'});node.classList.add('nexa-history-hit');setTimeout(()=>node.classList.remove('nexa-history-hit'),1400);}
 }
 // FMV-DISCLOSURE-CASCADE-001: actual drawer height, bounded stagger, reverse from presentation.
 const historyMotion=new WeakMap();
 function animateHistoryMenu(menu,opening){
  const previous=historyMotion.get(menu),rows=[...menu.firstElementChild.children];
  const height=menu.getBoundingClientRect().height;
  const states=rows.map(r=>{const style=getComputedStyle(r);return {opacity:style.opacity,transform:style.transform};});
  if(previous){previous.height?.cancel();previous.rows.forEach(x=>x.cancel());cancelAnimationFrame(previous.reveal||0);}
  const state={opening,height:null,rows:[],reveal:0};historyMotion.set(menu,state);menu.inert=!opening;
  const more=menu.parentElement.querySelector('.nexa-history-more');more?.setAttribute('aria-expanded',String(opening));
  const reveal=()=>{if(!opening||historyMotion.get(menu)!==state||!menu.isConnected||historyClosing)return;const bounds=historyList.getBoundingClientRect(),end=menu.getBoundingClientRect().bottom;const difference=end-bounds.bottom+10;if(difference>0.5)historyList.scrollTop+=difference;};
  const follow=()=>{if(historyMotion.get(menu)!==state||!menu.isConnected||historyClosing)return;reveal();state.reveal=requestAnimationFrame(follow);};
  const finish=()=>{if(historyMotion.get(menu)!==state)return;cancelAnimationFrame(state.reveal);menu.style.height=opening?'auto':'0px';state.height?.cancel();state.rows.forEach(x=>x.cancel());for(const r of rows){r.style.opacity=opening?'1':'0';r.style.transform=opening?'none':'translateY(-7px) scaleY(.86)';}if(!opening){historyMotion.delete(menu);menu.remove();}else reveal();};
  if(reduceMotion()||!menu.animate){finish();return;}
  menu.style.height=height+'px';const target=opening?menu.firstElementChild.getBoundingClientRect().height:0;
  const duration=opening?422:324;
  state.height=menu.animate([{height:height+'px'},{height:target+'px'}],{duration,easing:opening?'cubic-bezier(.18,.82,.22,1)':'cubic-bezier(.28,.62,.30,1)',fill:'forwards'});
  const order=opening?rows:rows.slice().reverse();
  state.rows=order.map((r,i)=>{const from=states[rows.indexOf(r)];return r.animate([{opacity:from.opacity,transform:from.transform==='none'?'translateY(0) scaleY(1)':from.transform},{opacity:opening?1:0,transform:opening?'translateY(0) scaleY(1)':'translateY(-7px) scaleY(.86)'}],{duration:opening?245:175,delay:(opening?58:0)+i*(opening?42:32),easing:opening?'cubic-bezier(.18,.86,.25,1)':'cubic-bezier(.36,0,.70,.34)',fill:'both'});});
  state.height.onfinish=finish;if(opening)state.reveal=requestAnimationFrame(follow);
 }
 function dismissHistoryMenus(except=null){for(const m of historyList.querySelectorAll('.nexa-history-manage'))if(m!==except&&historyMotion.get(m)?.opening!==false)animateHistoryMenu(m,false);}
 let historyRename=null,historyRevealTimer=0,historyRevealFrame=0;
 function revealHistoryCaret(smooth=false){
  const edit=historyRename?.edit;if(!edit?.isConnected||document.activeElement!==edit)return;
  const row=edit.getBoundingClientRect(),bounds=historyList.getBoundingClientRect(),vv=window.visualViewport;
  const bottom=Math.min(bounds.bottom,vv?vv.offsetTop+vv.height:bounds.bottom)-12,top=Math.max(bounds.top,vv?.offsetTop||0)+8;
  const delta=row.bottom>bottom?row.bottom-bottom:row.top<top?row.top-top:0;
  if(Math.abs(delta)<2)return;const target=Math.max(0,historyList.scrollTop+delta);
  if(smooth&&!reduceMotion())historyList.scrollTo({top:target,behavior:'smooth'});else historyList.scrollTop=target;
 }
 function scheduleHistoryCaret(){
  if(!historyRename)return;clearTimeout(historyRevealTimer);if(historyRevealFrame)cancelAnimationFrame(historyRevealFrame);
  historyRevealTimer=setTimeout(()=>{historyRevealFrame=requestAnimationFrame(()=>{historyRevealFrame=0;revealHistoryCaret(true);});},70);
 }
 // Note editor's reflow-first geometry rule, also triggered by native IME resizing the sheet.
 const historyObserver=typeof ResizeObserver==='function'?new ResizeObserver(scheduleHistoryCaret):null;historyObserver?.observe(historyList);
 window.visualViewport?.addEventListener('resize',scheduleHistoryCaret);
 window.visualViewport?.addEventListener('scroll',scheduleHistoryCaret);
 function finishHistoryRename(commit=true){
  const state=historyRename;if(!state)return;historyRename=null;clearTimeout(historyRevealTimer);if(historyRevealFrame)cancelAnimationFrame(historyRevealFrame);historyRevealFrame=0;
  const {edit,host,b,sessionId}=state,current=sessions.find(x=>x.id===sessionId),value=edit.value.trim();
  if(commit&&current&&value&&value!==current.title){
   const next=sessions.map(x=>x.id===sessionId?{...x,title:value,renamed:true}:x);
   if(persistHistoryArchive(next))sessions=next;else feedback();
  }else if(commit&&!value)feedback('名称不能为空，已保留原名称');
  const saved=sessions.find(x=>x.id===sessionId)||current;
  if(saved){b.firstElementChild.textContent=saved.title;b.setAttribute('aria-label',(saved.pinned?'已置顶：':'')+saved.title);host.querySelector('.nexa-history-more')?.setAttribute('aria-label','管理会话 '+saved.title);}
  edit.remove();b.hidden=false;host.classList.remove('history-renaming');
 }
 function beginHistoryRename(s,host){
  finishHistoryRename(true);dismissHistoryMenus();const current=sessions.find(x=>x.id===s.id);if(!current)return;
  const b=host.querySelector('.nexa-agent-history-item'),edit=document.createElement('input');
  edit.type='text';edit.className='nexa-history-inline-title';edit.maxLength=80;edit.value=current.title;edit.autocomplete='off';edit.setAttribute('aria-label','编辑会话名称');edit.setAttribute('enterkeyhint','done');
  host.classList.add('history-renaming');b.hidden=true;b.after(edit);historyRename={edit,host,b,sessionId:s.id};
  edit.addEventListener('blur',()=>{if(historyRename?.edit===edit)finishHistoryRename(true);});
  edit.addEventListener('keydown',e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();finishHistoryRename(e.key==='Enter');}});
  // Focus synchronously inside the click so Android opens its actual keyboard.
  edit.focus({preventScroll:true});try{edit.setSelectionRange(edit.value.length,edit.value.length);}catch(_){}scheduleHistoryCaret();
 }
 // FMV-HERO-CONTINUITY-001 + FMV-LIST-LEDGER-REFLOW-001: a single shared pin and stable-ID reflow.
 const historyPinInk='<path d="M8 3H16Q17 3 17 4L16 9.5 19 13.5Q19.5 14.3 19 15.2Q18.6 16 17.5 16H6.5Q5.4 16 5 15.2Q4.5 14.3 5 13.5L8 9.5 7 4Q7 3 8 3Z"/><path d="M12 16V21"/>';
 function makeHistoryPin(s=null,host=null){
  const marker=document.createElement(s&&host?'button':'span');marker.className='nexa-history-pin-marker';
  if(s&&host){marker.type='button';marker.setAttribute('aria-label','取消置顶 '+s.title);marker.onclick=e=>{e.preventDefault();e.stopPropagation();if(sessions.find(x=>x.id===s.id)?.pinned)changeHistoryPin(s,host);};}
  else marker.setAttribute('aria-hidden','true');
  marker.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+historyPinInk+'</svg>';return marker;
 }
 // The solid color grows upward in the original pin coordinate space.
 function historyPinFillStops(t){t=Math.max(0,Math.min(1,t));const p=t*1.16-.08;return [Math.max(0,Math.min(1,p-.08)),Math.max(0,Math.min(1,p+.08))];}
 // Concurrent 620ms timeline. Stable row and pin travel together, exact SVG handoff.
 let historyPinFlight=null;
 function clearHistoryPinMotion(){const cleanup=historyPinFlight;historyPinFlight=null;cleanup?.();}
 const HISTORY_PIN_TOTAL=620,HISTORY_PIN_ATTACH=620;
 function historyPinEase(u){u=Math.max(0,Math.min(1,u));return u*u*u*(10+u*(-15+6*u));}
 function captureHistoryRows(){return new Map([...historyList.querySelectorAll('.nexa-history-wrap')].map(row=>[row.dataset.sessionId,row.getBoundingClientRect()]));}
 function historyPinSize(svg){return parseFloat(getComputedStyle(svg).width)||svg.clientWidth||16;}
 function changeHistoryPin(s,host){
  const current=sessions.find(x=>x.id===s.id);if(!current||historyPinFlight)return;
  const pinning=!current.pinned,source=host.querySelector('[data-action="pin"] svg'),sourceRect=source?.getBoundingClientRect(),sourceSize=source?historyPinSize(source):19,scrollTop=historyList.scrollTop;
  const newest=Math.max(Date.now(),...sessions.filter(x=>x.pinned).map(x=>(Number(x.pinnedAt)||Number(x.updated)||0)+1));
  const next=sessions.map(x=>x.id===s.id?{...x,pinned:pinning,pinnedAt:pinning?newest:0}:x);
  if(!persistHistoryArchive(next)){feedback();return;}
  sessions=next;
  if(reduceMotion()||!host.isConnected){paintHistory(false,{scrollTop:pinning?0:scrollTop});return;}
  const before=captureHistoryRows(),oldLine=host.querySelector('.nexa-history-line'),menu=host.querySelector('.nexa-history-manage');
  if(!oldLine){paintHistory(false,{scrollTop:pinning?0:scrollTop});return;}
  const oldRect=oldLine.getBoundingClientRect(),root=drawerLayer.getBoundingClientRect();
  let marker=null,svg=null,body=null,pinStops=null,curtain=null,frame=0,done=false,moves=[],moving=null,anchor=null,curtainOpacity=null;
  // Keep the real outgoing menu alive in a temporary layer during the reflow.
  if(menu){
   const rect=menu.getBoundingClientRect();curtain=document.createElement('div');curtain.className='nexa-agent-history nexa-history-curtain-flight';curtain.setAttribute('aria-hidden','true');curtain.inert=true;
   Object.assign(curtain.style,{left:(rect.left-root.left)+'px',top:(rect.top-root.top)+'px',width:rect.width+'px'});
   drawerLayer.append(curtain);curtain.append(menu);if(pinning&&source)source.style.visibility='hidden';
   menu.style.height=rect.height+'px';animateHistoryMenu(menu,false);
  }
  historyList.classList.add('history-pin-transition');historyList.inert=true;
  function restoreRow(m){
   if(m.dy!==0)m.row.style.transform='';
   if(m.pinOpacity!==1)m.row.style.opacity='';
   m.row.classList.remove('pin-row-travel','pin-row-shift');
  }
  function cleanup(){
   if(done)return;done=true;cancelAnimationFrame(frame);if(pinning&&svg)settleHistoryPin();
   if(curtain){const state=historyMotion.get(menu);if(state){historyMotion.delete(menu);state.height?.cancel();state.rows.forEach(x=>x.cancel());}curtain.remove();}
   if(source)source.style.visibility='';if(marker){marker.style.opacity='';marker.style.width='';marker.style.marginLeft='';if(!pinning)marker.remove();}
   for(const m of moves)restoreRow(m);historyList.inert=false;historyList.classList.remove('history-pin-transition');if(historyPinFlight===cleanup)historyPinFlight=null;
  }
  historyPinFlight=cleanup;
  paintHistory(false,{scrollTop:pinning?0:scrollTop,keepPinMotion:true});
  moves=[...historyList.querySelectorAll('.nexa-history-wrap')].map(row=>{const old=before.get(row.dataset.sessionId),now=row.getBoundingClientRect();const dy=old?old.top-now.top:0;return {row,now,dy,pinOpacity:1};});
  for(const m of moves)if(m.dy!==0)m.row.classList.add('pin-row-shift');
  moving=moves.find(m=>m.row.dataset.sessionId===s.id);const line=moving?.row.querySelector('.nexa-history-line');
  if(!line){cleanup();return;}
  moving.row.classList.add('pin-row-travel');
  marker=line.querySelector('.nexa-history-pin-marker');
  if(!pinning){marker=makeHistoryPin();line.prepend(marker);}
  if(pinning&&marker){
   const targetSvg=marker.querySelector('svg'),target=targetSvg.getBoundingClientRect(),lr=line.getBoundingClientRect();
   // Measure the full slot once: its growing width must not steer the flight backwards.
   anchor={x:target.left+target.width/2-lr.left,y:target.top+target.height/2-lr.top,size:historyPinSize(targetSvg)};
   marker.style.width='0px';marker.style.marginLeft='0px';
   if(sourceRect?.width>0){
    // Animate the actual destination SVG, not a disposable proxy. Its origin
    // stays fixed in the row even while the slot width grows.
    svg=targetSvg;body=svg.firstElementChild;
    svg.insertAdjacentHTML('beforeend','<defs><linearGradient id="nexa-history-pin-ink-flight" gradientUnits="userSpaceOnUse" x1="0" y1="16" x2="0" y2="0"><stop offset="0" stop-color="currentColor"/><stop offset="0" stop-color="currentColor"/><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>');body.style.fill='url(#nexa-history-pin-ink-flight)';pinStops=svg.querySelectorAll('stop');
   }else marker.style.opacity='0';
  }
  function move(t){
   // Measure the collapsing menu before updating any transforms or widths this frame.
   const menuRect=curtain&&menu.isConnected?menu.getBoundingClientRect():null;
   const remaining=1-t,movingTop=moving.now.top+moving.dy*remaining,movingBottom=movingTop+moving.now.height;
   let cover=0;
   for(const m of moves){
    const dy=m.dy*remaining,y=m.now.top+dy;
    if(m.dy!==0)m.row.style.transform='translate3d(0,'+dy+'px,0)';
    if(m!==moving){
     const overlap=Math.max(0,Math.min(y+m.now.height,movingBottom)-Math.max(y,movingTop));
     const k=Math.min(1,overlap/Math.max(1,Math.min(m.now.height,moving.now.height)));
     const opacity=1-historyPinEase(Math.min(1,k*2));
     if(opacity!==m.pinOpacity){m.row.style.opacity=opacity===1?'':String(opacity);m.pinOpacity=opacity;}
    }
    if(menuRect){
     const overlap=Math.max(0,Math.min(y+m.now.height,menuRect.bottom)-Math.max(y,menuRect.top));
     cover=Math.max(cover,overlap/Math.max(1,Math.min(m.now.height,menuRect.height)));
    }
   }
   if(menuRect){
    const opacity=1-historyPinEase(Math.min(1,cover*.7));
    if(opacity!==curtainOpacity){curtain.style.opacity=String(opacity);curtainOpacity=opacity;}
   }
  }
  function settleHistoryPin(){
   // Keep the identical SVG, gradient, compositing transform and final pixels.
   // Do not clear transform or replace the gradient at normal completion.
   svg.style.transform='translate3d(0px,0px,0) rotate(0deg) scale(1)';
   pinStops[1].setAttribute('offset','1');pinStops[2].setAttribute('offset','1');body.style.fillOpacity='1';
  }
  function attach(t){
   if(!marker)return;
   marker.style.width=(32*(pinning?t:1-t))+'px';marker.style.marginLeft='0px';
   if(!pinning){marker.style.opacity=String(1-t);return;}
   if(!svg||!sourceRect||!anchor){marker.style.opacity=String(t);return;}
   const sourceX=sourceRect.left+sourceRect.width/2,sourceY=sourceRect.top+sourceRect.height/2;
   // Parent row already moves by the shared eased progress. The child only
   // moves its remaining local offset, so world-space position is monotone.
   const dx=(sourceX-oldRect.left-anchor.x)*(1-t),dy=(sourceY-oldRect.top-anchor.y)*(1-t);
   const size=sourceSize+(anchor.size-sourceSize)*t;
   svg.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+(45*(1-t))+'deg) scale('+(size/anchor.size)+')';
   const [lo,hi]=historyPinFillStops(t);pinStops[1].setAttribute('offset',String(lo));pinStops[2].setAttribute('offset',String(hi));body.style.fillOpacity=String(Math.min(1,t*5));
   if(t===1)settleHistoryPin();
  }
  function paint(p){const t=historyPinEase(p);move(t);attach(t);}
  const started=performance.now();
  function step(now){
   if(done)return;if(historySheet!==sheet||historyClosing){cleanup();return;}
   const elapsed=Math.min(HISTORY_PIN_TOTAL,Math.max(0,now-started));paint(elapsed/HISTORY_PIN_TOTAL);
   if(elapsed<HISTORY_PIN_TOTAL)frame=requestAnimationFrame(step);else cleanup();
  }
  paint(0);frame=requestAnimationFrame(step);
 }
 function historyActions(s,host){
  finishHistoryRename(true);s=sessions.find(x=>x.id===s.id)||s;
  const existing=host.querySelector('.nexa-history-manage');
  if(existing){const opening=historyMotion.get(existing)?.opening===false;if(opening)dismissHistoryMenus(existing);animateHistoryMenu(existing,opening);return;}
  dismissHistoryMenus();
  const m=document.createElement('div');m.className='nexa-history-manage';const body=document.createElement('div');body.className='nexa-history-manage-body';m.append(body);
  const menuInk={
   pin:historyPinInk,
   rename:'<path d="M4 20 5.1 14.5 15.7 3.9Q17.2 2.4 18.8 4L20 5.2Q21.6 6.8 20.1 8.3L9.5 18.9 4 20Z"/><path d="m13.5 6.1 4.4 4.4"/>',
   delete:'<path d="M4.2 6.5h15.6M9 6.5V4.4Q9 3.4 10 3.4h4q1 0 1 1v2.1M6.3 6.5l1 12.9q.1 1.2 1.4 1.2h6.6q1.3 0 1.4-1.2l1-12.9M10 10v6.5M14 10v6.5"/>'
  };
  function action(kind,label,fn,danger=false){const b=button('',fn);b.className='nexa-history-menu-action';b.dataset.action=kind;if(danger)b.classList.add('danger');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+menuInk[kind]+'</svg>';const text=document.createElement('span');text.textContent=label;b.append(text);b.style.opacity='0';b.style.transform='translateY(-7px) scaleY(.86)';return b;}
  const remove=()=>{if(historyDissolve||runningSession(s.id)){feedback('正在生成的会话暂不可删除');return;}
   const confirmLabel=document.createElement('div');confirmLabel.className='nexa-history-confirm-label';confirmLabel.textContent=s.id===sessionId?'确认删除当前会话并开启新对话？':'确认删除这条会话？';
   const confirmRow=document.createElement('div');confirmRow.className='nexa-history-confirm-row';confirmRow.append(button('取消',()=>animateHistoryMenu(m,false)),button('确认删除',()=>deleteSession(s.id)));
   const prev=historyMotion.get(m),height=m.getBoundingClientRect().height;prev?.height?.cancel();prev?.rows.forEach(x=>x.cancel());m.style.height=height+'px';body.replaceChildren(confirmLabel,confirmRow);animateHistoryMenu(m,true);
  };
  body.append(action('pin',s.pinned?'取消置顶':'置顶',()=>changeHistoryPin(s,host)),action('rename','重命名',()=>beginHistoryRename(s,host)),action('delete','删除',remove,true));host.append(m);animateHistoryMenu(m,true);
 }
 function paintHistory(animate=true,options={}){
  if(!options.keepPinMotion)clearHistoryPinMotion();finishHistoryRename(true);const q=historyInput.value.trim(),hits=historyMatches(sessions,q);historyList.replaceChildren();historyClear.hidden=!q;historyCount.textContent=(storageWarning?'本机历史保存失败，请检查存储空间。':'')||(q?'找到 '+hits.length+' 个会话':'共 '+sessions.length+' 个会话');
  let i=0;for(const group of groupHistoryDates(hits)){const heading=document.createElement('div');heading.className='nexa-agent-history-date';heading.textContent=group.label;heading.setAttribute('role','heading');heading.setAttribute('aria-level','3');historyList.append(heading);
  for(const hit of group.hits){const s=hit.session,b=button('',()=>switchSession(s.id,q));b.className='nexa-agent-history-item agent-session-open';b.style.setProperty('--history-delay',animate?Math.min(i++*35,175)+'ms':'0ms');b.setAttribute('aria-current',String(s.id===sessionId));
   const title=el('span','agent-session-title',s.title),titleRow=el('span','agent-session-title-row');b.setAttribute('aria-label',(s.pinned?'已置顶：':'')+s.title);if(runningSession(s.id))titleRow.append(historyRunIndicator(activeRun));titleRow.append(title);b.append(titleRow);
   if(hit.snippet){const detail=document.createElement('span');detail.className='nexa-agent-history-snippet';detail.textContent=hit.snippet;b.append(detail);b.classList.add('has-snippet');}const item=document.createElement('div');item.className='nexa-history-wrap agent-session-row';item.dataset.sessionId=s.id;const line=document.createElement('div');line.className='nexa-history-line';line.dataset.current=String(s.id===sessionId);const more=button('',()=>historyActions(s,item));more.className='nexa-history-more agent-session-more';more.setAttribute('aria-label','管理会话 '+s.title);more.setAttribute('aria-expanded','false');more.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="19" cy="12" r="1.65"/></svg>';line.append(b,more);if(s.pinned)line.prepend(makeHistoryPin(s,item));item.append(line);historyList.append(item);
  }}if(!hits.length){const empty=document.createElement('p');empty.textContent=q?'没有匹配的历史对话':'暂无历史对话';historyList.append(empty);}
  if(!animate)historyList.scrollTop=options.scrollTop??0;
 }

 historyInput.addEventListener('input',()=>{if(historySheet===sheet&&!historyClosing)paintHistory(false)});
 historyInput.addEventListener('compositionend',()=>paintHistory(false));
 sheet._cleanupUI=()=>{clearHistoryPinMotion();finishHistoryRename(true);dismissHistoryMenus();historyInput.blur();historyObserver?.disconnect();window.visualViewport?.removeEventListener('resize',scheduleHistoryCaret);window.visualViewport?.removeEventListener('scroll',scheduleHistoryCaret);};
 paintHistory(!preview);void drawerLayer.offsetWidth;drawerLayer.classList.add('is-present');if(preview){drawerLayer.classList.add('is-preview');drawerLayer.inert=true;}else activateHistory(sheet);return sheet;
}
historyButton.onclick=()=>historySheet?hideHistory():showHistory();
// FMV gesture-driven, cancelable drawer: preview and business ownership are separate.
const HISTORY_SLOP=12,HISTORY_COMMIT=56,HISTORY_SLOPE=Math.tan(Math.PI/10);
let historyGesture=null,suppressHistoryClick=0;
const historyExcluded='input,textarea,[contenteditable],a,button,.agent-rich-table-scroll,.agent-math-display,.fmv-output-viewport,.agent-rich-code,pre,.agent-panel-grab,.map-agent-form,.agent-effort-popover,.agent-effort-trigger';
function historySelection(){return selectionUI?.hasSelection()||String(window.getSelection?.()||'').trim()}
function settleHistoryGesture(g,commit=false){
 if(!g||g.axis!=='x'||!g.sheet||g.sheet!==historySheet)return;
 suppressHistoryClick=performance.now()+300;
 const sheet=g.sheet;
 if(g.closing){if(commit)hideHistory();else clearHistoryDrag(sheet)}
 else if(commit){activateHistory(sheet);clearHistoryDrag(sheet)}
 else hideHistory();
 try{if(panel.hasPointerCapture(g.id))panel.releasePointerCapture(g.id)}catch(_){}
}
function cancelHistoryGesture(){const g=historyGesture;historyGesture=null;settleHistoryGesture(g,false)}
panel.addEventListener('pointerdown',e=>{
 if(!e.isPrimary){cancelHistoryGesture();return}
 suppressHistoryClick=0;cancelHistoryGesture();
 if(e.pointerType==='mouse'||settingsSheet||readerSheet||effortOpen||historyClosing||!opened||historySelection())return;
 const closing=!!historySheet;
 const excluded=closing?historyExcluded.replace(',button,',',button:not(.agent-session-open),'):historyExcluded;
 if(e.target.closest?.(excluded))return;
 if(closing?!historySheet.contains(e.target):!log.contains(e.target))return;
 historyGesture={id:e.pointerId,x:e.clientX,y:e.clientY,axis:null,closing,time:performance.now(),last:0,lastTime:performance.now(),velocity:0,text:!!e.target.closest?.(".map-agent-msg.is-ai > .map-agent-copy")};
},{passive:true});
function historyAxis(e){
 const g=historyGesture;if(!g||g.id!==e.pointerId)return null;
 const dx=e.clientX-g.x,dy=e.clientY-g.y,forward=g.closing?-dx:dx,now=performance.now();
 if(!g.axis&&(historySelection()||(g.text&&now-g.time>380))){g.axis='y';return g}
 if(!g.axis&&Math.hypot(dx,dy)>=HISTORY_SLOP){
  if(forward<=0||Math.abs(dy)>forward*HISTORY_SLOPE){g.axis='y';return g}
  g.axis='x';g.sheet=g.closing?historySheet:showHistory(true);
  if(!g.sheet){g.axis='y';return g}
  g.width=g.sheet.getBoundingClientRect().width;
  g.sheet._layer.classList.add('is-dragging');
  try{panel.setPointerCapture(g.id)}catch(_){}
 }
 if(g.axis==='x'){
  const progress=Math.min(1,Math.max(0,forward/g.width));
  const shown=g.closing?1-progress:progress;
  g.sheet.style.transform='translate3d('+(-g.width*(1-shown))+'px,0,0)';
  g.sheet._shade.style.opacity=String(shown);
  if(now-g.lastTime>0&&forward!==g.last){g.velocity=(forward-g.last)/Math.max(1,now-g.lastTime);g.last=forward;g.lastTime=now}
  g.forward=forward;g.progress=progress;
 }
 return g;
}
panel.addEventListener('pointermove',historyAxis,{passive:true});
panel.addEventListener('pointercancel',e=>{if(historyGesture?.id===e.pointerId)cancelHistoryGesture()},{passive:true});
panel.addEventListener('lostpointercapture',e=>{if(e.target===panel&&historyGesture?.id===e.pointerId)cancelHistoryGesture()},{passive:true});
panel.addEventListener('pointerup',e=>{
 const g=historyAxis(e);if(historyGesture?.id===e.pointerId)historyGesture=null;
 if(!g||g.axis!=='x')return;
 const fast=performance.now()-g.lastTime<120&&g.velocity>.45;
 const commit=!settingsSheet&&!readerSheet&&!effortOpen&&opened&&g.forward>=HISTORY_COMMIT&&(g.progress>=.42||fast);
 settleHistoryGesture(g,commit);
},{passive:true});
panel.addEventListener('click',e=>{if(e.detail&&performance.now()<suppressHistoryClick){suppressHistoryClick=0;e.preventDefault();e.stopImmediatePropagation()}},true);

function config(){
 const provider=storageGet('studyhub_ai_provider')==='deepseek'?'deepseek':'agnes',region=client.regionFor(storageGet('studyhub_agnes_region'));
 return {provider,region,route:storageGet('studyhub_agnes_route')||'auto',model:client.modelFor(provider,storageGet(provider==='agnes'?'studyhub_agnes_model':'studyhub_deepseek_model')),apiKey:storageGet(provider==='deepseek'?'studyhub_deepseek_key':region==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key')};
}
function refresh(){const service=config().provider==='agnes'?'agnes':'deepseek';provider.dataset.provider=service;provider.setAttribute('aria-label',service==='agnes'?'Agnes AI':'DeepSeek');provider.title='单击切换 · 长按设置'}
// Single viewport owner. Native animation samples bridge unresized frames;
// measured live browser geometry wins once the WebView itself has resized.
let viewportBase=0,viewportWidth=0,viewportFrame=0,viewportSettle=0,lastViewportIme=false;
let quizBackdrop=null;
function freezeQuizBackdrop(){
 if(scene?.kind!=='quiz'||quizBackdrop)return;
 const screen=document.getElementById('quiz-screen');if(!screen)return;
 quizBackdrop={screen,width:innerWidth,scroll:window.scrollY};
 screen.style.setProperty('--quiz-agent-background-min',document.documentElement.clientHeight+'px');
 document.documentElement.classList.add('quiz-agent-backdrop');
 // The backdrop lock can remove a scrollbar. Capture the final width before
 // the IME starts; subsequent height-only events cannot be mistaken for it.
 window.StudyHubQuizInkResizeBaseline?.();
}
function releaseQuizBackdrop(){
 if(!quizBackdrop)return;const old=quizBackdrop;quizBackdrop=null;
 old.screen.style.removeProperty('--quiz-agent-background-min');document.documentElement.classList.remove('quiz-agent-backdrop');
 window.StudyHubQuizInkResizeBaseline?.();
 if(old.screen.isConnected&&Math.abs(window.scrollY-old.scroll)>1)window.scrollTo({top:old.scroll,behavior:'instant'});
}
function editableActive(){return !!document.activeElement?.closest?.('.map-agent-host textarea,.map-agent-host input:not([type=range]):not([type=file]),.map-agent-host [contenteditable=true]')}
function holdImeTracking(){return opened&&(nativeImeMoving||nativeImeActive||lastViewportIme||editableActive())}
let nativeImeKnown=false,nativeImeMoving=false,nativeImeVisibleBottom=0,nativeImeActive=false,nativeImeWasVisible=false,nativeImeViewportOwned=false;
function viewport(){
 if(notePress){notePress.deferredViewport=true;return;}
 const vv=window.visualViewport;if(vv&&Math.abs(vv.scale-1)>.025&&!nativeImeKnown)return;
 const rect=host.getBoundingClientRect(),visible=vv?.height||innerHeight,offset=Math.max(0,vv?.offsetTop||0),width=innerWidth;
 if(!rect.height||!visible)return;
 if(viewportWidth&&Math.abs(width-viewportWidth)>40){viewportBase=0;nativeImeKnown=false;nativeImeMoving=false;nativeImeActive=false;nativeImeWasVisible=false;nativeImeViewportOwned=false}
 viewportWidth=width;
 // Native WebView may have already resized its fixed viewport (or its
 // visualViewport) before an Android IME callback arrives. Its physical
 // coordinate can then contain the keyboard offset a second time. Trust
 // measurable browser geometry whenever it already accounts for the IME;
 // use the native animation edge only while the WebView is still unresized.
 const browserBottom=Math.min(rect.bottom,offset+visible),browserTop=Math.max(rect.top,offset);
 const browserUsable=Math.max(1,browserBottom-browserTop);
 const browserOcclusion=Math.max(0,rect.bottom-browserBottom);
 const hostShrink=Math.max(0,viewportBase-rect.height);
 // During native animation an unresized host can have a stale visualViewport
 // snapshot from the keyboard's final frame. A genuinely resized host is the
 // independent evidence of already-consumed IME insets. At a settled open
 // frame the live visualViewport may also be the resize owner.
 const browserOwnsIme=hostShrink>18||(!nativeImeMoving&&nativeImeActive&&browserOcclusion>48);
 const nativeOwnsIme=nativeImeKnown&&!browserOwnsIme;
 // Native shell >=1.2.13 consumes IME and physically resizes the WebView.
 // Its notification carries lifecycle only; even an inconsistent vendor
 // visualViewport or transient native sample cannot move the panel again.
 const visibleBottom=nativeImeViewportOwned?rect.bottom:nativeOwnsIme?
     (nativeImeActive||nativeImeMoving?Math.min(rect.bottom,nativeImeVisibleBottom):rect.bottom):browserBottom;
 const visibleTop=nativeImeViewportOwned||nativeOwnsIme?rect.top:browserTop;
 const bottom=Math.max(0,rect.bottom-visibleBottom);
 const usable=Math.max(1,Math.min(rect.bottom,visibleBottom)-visibleTop);
 if(!viewportBase)viewportBase=Math.max(rect.height,usable);
 const shrink=Math.max(0,viewportBase-usable);
 const ime=(nativeImeKnown&&(nativeImeActive||nativeImeMoving))||(!nativeOwnsIme&&Math.max(bottom,shrink)>48);
 if(!ime&&shrink<40)viewportBase=Math.max(rect.height,usable);
 lastViewportIme=ime;host.classList.toggle('agent-ime',ime);
 const full=heightRatio>=.93,mobile=width<=480;panel.classList.toggle('is-full',full);
 // One bottom edge and one height calculation; no keyboard-triggered width,
 // padding or header transform switch at an arbitrary inset threshold.
 const gap=full||mobile?0:Math.max(0,10-Math.max(bottom,shrink));
 const height=Math.max(1,Math.min(viewportBase*heightRatio,usable-gap));
 let geometryChanged=false;
 for(const [key,value] of [['--agent-keyboard',bottom],['--agent-dock-gap',gap],['--agent-visible-height',usable],['--agent-height',height]]){
  // Snap layout geometry to a physical pixel; subpixel IME callback noise
  // must not invalidate the composer's paint when the viewport is unchanged.
  const dpr=Math.max(1,devicePixelRatio||1),v=(Math.round(value*dpr)/dpr).toFixed(3)+'px';
  if(host.style.getPropertyValue(key)!==v){host.style.setProperty(key,v);geometryChanged=true}
 }
 if(geometryChanged&&followLatest&&opened)scroll()
}
function scheduleViewport(){
 // Focus, visualViewport.resize/scroll, and the native IME bridge frequently
 // arrive in the same display frame. Commit only the latest geometry once,
 // never synchronous + RAF writes to the same input surface.
 if(holdImeTracking()&&!host.classList.contains('agent-ime-tracking'))host.classList.add('agent-ime-tracking');
 if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;viewport();if(holdImeTracking())host.classList.add('agent-ime-tracking')});
 clearTimeout(viewportSettle);viewportSettle=setTimeout(()=>{if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;viewport();host.classList.toggle('agent-ime-tracking',holdImeTracking())})},180)
}
// Physical pixels relative to the WebView top. Never add the native inset
// to visualViewport compensation, and discard duplicate offsets when the viewport has resized.
window.studyHubAgentImeFrame=function(phase,visibleBottomPx,visible,nativeViewportOwned=false){
 const next=Number(visibleBottomPx);if(!Number.isFinite(next)||next<=0)return;
 if(viewportWidth&&Math.abs(innerWidth-viewportWidth)>40){viewportBase=0;viewportWidth=innerWidth}
 nativeImeKnown=true;nativeImeViewportOwned=nativeViewportOwned===true;nativeImeMoving=phase==='start'||phase==='progress';nativeImeActive=!!visible;
 nativeImeVisibleBottom=next/Math.max(1,Number(window.devicePixelRatio)||1);
 if(visible)nativeImeWasVisible=true;
 // Android Back can hide the keyboard yet leave a live text-editor focus.
 // Retire that dormant focus only on a genuine native IME close, never when
 // a tool button opens and never during an intermediate animation frame.
 if(phase==='end'&&!visible&&nativeImeWasVisible){nativeImeWasVisible=false;if(document.activeElement===input)input.blur()}
 scheduleViewport();
};
let heightRatio=.78,lastHeight=.78,drag=null,controller=null,readerSheet=null;
const grab=el('button','agent-panel-grab');grab.type='button';grab.setAttribute('aria-label','双击全屏或恢复，拖动调整高度');grab.append(el('span'));panel.prepend(grab);
function toggleFull(){if(heightRatio>.93)heightRatio=lastHeight;else{lastHeight=heightRatio;heightRatio=.98}viewport()}
grab.ondblclick=toggleFull;grab.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleFull()}};
grab.onpointerdown=e=>{if(!e.isPrimary)return;grab.setPointerCapture?.(e.pointerId);drag={id:e.pointerId,y:e.clientY,ratio:heightRatio};panel.classList.add('is-resizing')};
grab.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;heightRatio=Math.max(.32,Math.min(.98,drag.ratio+(drag.y-e.clientY)/(window.visualViewport?.height||innerHeight)));viewport()};
function endDrag(){if(!drag)return;drag=null;panel.classList.remove('is-resizing');viewport()}grab.onpointerup=endDrag;grab.onpointercancel=endDrag;
// Nexa Stable source ui/nexa-agent-core.js: continuous arrow–blob–stop path.
function composerMorphPath(progress){
  const p=Math.max(0,Math.min(1,Number(progress)||0)),arrow=[[12,3.5],[20,11.5],[17.7,14],[13.7,10],[13.7,20.5],[10.3,20.5],[10.3,10],[6.3,14],[4,11.5]],square=[[12,5],[19,5],[19,10],[19,14],[19,19],[5,19],[5,14],[5,10],[5,5]];
  const blob=arrow.map((_,i)=>[12+3.5*Math.sin(i*2*Math.PI/9),12-3.5*Math.cos(i*2*Math.PI/9)]);
  const q=p<.48?p/.48:(p-.48)/.52,from=p<.48?arrow:blob,to=p<.48?blob:square;
  const u=q*q*(3-2*q),points=from.map((v,i)=>v.map((x,j)=>x+(to[i][j]-x)*u));
  const radius=.7+1.0*p,fmt=n=>Number(n.toFixed(3)),toward=(v,w)=>{const d=Math.hypot(w[0]-v[0],w[1]-v[1])||1,step=Math.min(radius,d*.38);return v.map((x,j)=>fmt(x+(w[j]-x)*step/d));};
  const corners=points.map((v,i)=>({v:v.map(fmt),a:toward(v,points[(i+8)%9]),b:toward(v,points[(i+1)%9])}));
  return 'M'+corners[0].a.join(' ')+' '+corners.map(x=>'L'+x.a.join(' ')+' Q'+x.v.join(' ')+' '+x.b.join(' ')).join(' ')+' Z';
 }
// Measure the same textarea at compact and full widths (no DOM text copy, no focus).
// Controls remain bottom-anchored; the editor and real capsule grow upward.
const composerMeasure=el('textarea','agent-composer-measure');
composerMeasure.setAttribute('aria-hidden','true');composerMeasure.tabIndex=-1;composerMeasure.rows=1;
document.body.append(composerMeasure);
let composerLayout={height:48,editor:36,left:82,right:45},composerWidth=0;
function layoutComposer(){
 if(notePress){notePress.deferredComposer=true;return;}
 const width=capsule.clientWidth;if(width<100)return;
 composerWidth=width;
 const style=getComputedStyle(input),line=parseFloat(style.lineHeight)||20.72,pad=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
 const effortWidth=modeTrigger.offsetWidth||32,baseLeft=5+36+4+effortWidth+4,chipWidth=noteComposeMode?noteModeChip.offsetWidth+5:0,left=baseLeft+chipWidth,right=45,fullInset=10,expandedLeft=fullInset;
 Object.assign(composerMeasure.style,{font:style.font,letterSpacing:style.letterSpacing,lineHeight:style.lineHeight,padding:style.padding,boxSizing:'border-box'});
 composerMeasure.value=input.value;
 const heightAt=w=>{composerMeasure.style.width=Math.max(40,w)+'px';return composerMeasure.scrollHeight};
 const one=line+pad,compact=heightAt(width-left-right);
 const expanded=input.value.includes('\n')||compact>one+2;
 const editorHeight=expanded?Math.max(36,Math.min(Math.ceil(line*5+pad),heightAt(width-expandedLeft-fullInset))):36;
 const h=expanded?editorHeight+48:48;
 composerLayout={height:h,editor:editorHeight,left:expanded?expandedLeft:left,right:expanded?fullInset:right};
 capsule.classList.toggle('is-expanded',expanded);
 for(const [key,value] of [['--composer-compact-left',left],['--composer-note-left',baseLeft],['--composer-expanded-left',expandedLeft],['--composer-editor-height',editorHeight],['--composer-height',h]]){
  const next=value+'px';if(capsule.style.getPropertyValue(key)!==next)capsule.style.setProperty(key,next);
 }
}
function targetComposerRect(){
 layoutComposer();const r=capsule.getBoundingClientRect(),l=composerLayout;
 return {left:r.left+l.left,top:r.bottom-l.height+input.offsetTop,width:r.width-l.left-l.right,height:l.editor}
}
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(capsule.clientWidth>100&&capsule.clientWidth!==composerWidth)layoutComposer()}).observe(capsule);
const ink=send.querySelector('path');let composerProgress=0,composerTarget=0,composerFrame=0,composerWatchdog=0;
ink.setAttribute('d',composerMorphPath(0));
function syncComposer(){
 layoutComposer();
 const ownerBusy=busy&&ownsRun(),target=ownerBusy?1:0;send.dataset.mode=ownerBusy?'stop':'send';send.type=busy?'button':'submit';send.setAttribute('aria-label',ownerBusy?'停止生成':busy?'另一个会话正在生成':'发送');send.title=busy&&!ownerBusy?'另一个会话正在生成，任务完成后可发送':'';send.classList.toggle('agent-stop',ownerBusy);send.disabled=busy?!ownerBusy:((!input.value.trim()&&!noteComposeMode)||!!attachmentRead||(selectedAttachment&&!attachmentEditor.value.trim()));plus.disabled=busy;noteButton.disabled=busy;
 if(target===composerTarget)return;composerTarget=target;clearTimeout(composerWatchdog);if(composerFrame)cancelAnimationFrame(composerFrame);composerFrame=0;const from=composerProgress,started=performance.now(),duration=360*Math.max(.35,Math.abs(target-from));const paint=p=>{composerProgress=p;ink.setAttribute('d',composerMorphPath(p))};
 if(matchMedia('(prefers-reduced-motion:reduce)').matches){paint(target);return}
 const step=now=>{const u=Math.min(1,(now-started)/duration),e=u*u*u*(10-15*u+6*u*u);paint(from+(target-from)*e);composerFrame=u<1?requestAnimationFrame(step):0};composerFrame=requestAnimationFrame(step);
 // Ensure the actual terminal path is committed even in a throttled WebView.
 composerWatchdog=setTimeout(()=>{if(composerTarget===target){if(composerFrame)cancelAnimationFrame(composerFrame);composerFrame=0;paint(target)}},duration+40);
}
function limitQuizTray(){
 if(shortcuts.classList.contains('quiz-plus-tray'))
  shortcuts.style.setProperty('--quiz-tray-max',Math.max(46,log.clientHeight-8)+'px');
}
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(shortcutsOpen)limitQuizTray();}).observe(log);
function settleTray(open,epoch){
 if(epoch!==trayEpoch)return;
 shortcuts.style.height=open?'auto':'0px';
 shortcuts.classList.toggle('is-settled',open);
 for(const run of trayMotion)run.cancel();trayMotion=[];
 shortcuts.hidden=!open;shortcuts.inert=!open;
}
function toggleShortcuts(open,instant=false){
 if(shortcuts.classList.contains('quiz-plus-tray')){
  if(open||shortcutsOpen||instant)setQuizPopover(open?'actions':null,instant);
  return;
 }
 if(open===shortcutsOpen&&!instant)return;
 if(open){closeEffort(true);limitQuizTray();}
 shortcuts.classList.remove('is-settled');
 const from=shortcuts.hidden?0:shortcuts.getBoundingClientRect().height;
 const animationRows=Array.from(trayRows.children).filter(row=>!row.hidden),states=new Map();
 if(!shortcuts.hidden)for(const row of animationRows){const style=getComputedStyle(row);states.set(row,{opacity:style.opacity,transform:style.transform});}
 for(const run of trayMotion)run.cancel();trayMotion=[];
 shortcutsOpen=open;plus.setAttribute('aria-expanded',String(open));capsule.classList.toggle('has-actions',open);
 if(!open&&shortcuts.contains(document.activeElement))plus.focus({preventScroll:true});
 shortcuts.inert=!open;
 const epoch=++trayEpoch;
 if(instant||!shortcuts.classList.contains('quiz-plus-tray')||matchMedia('(prefers-reduced-motion:reduce)').matches||!shortcuts.animate||!animationRows.length){settleTray(open,epoch);return;}
 shortcuts.hidden=false;shortcuts.style.height=from+'px';
 const maxHeight=parseFloat(shortcuts.style.getPropertyValue('--quiz-tray-max'));
 const to=open?Math.min(trayRows.getBoundingClientRect().height,maxHeight||Infinity):0;
 // FMV-DISCLOSURE-CASCADE-001 inverted: the hinged edge is at the bottom;
 // nearest tier first, farthest tier first on collapse, retarget from current pixels.
 const duration=open?364:252;
 const h=shortcuts.animate([{height:from+'px'},{height:to+'px'}],{duration,easing:open?'cubic-bezier(.18,.82,.22,1)':'cubic-bezier(.28,.62,.30,1)',fill:'both'});
 trayMotion.push(h);
 const hidden={opacity:0,transform:'translateY(7px) scaleY(.88)'},visible={opacity:1,transform:'none'};
 const ordered=open?animationRows.slice().reverse():animationRows;
 ordered.forEach((row,index)=>trayMotion.push(row.animate([states.get(row)||(open?hidden:visible),open?visible:hidden],
  {duration:open?230:167,delay:(open?38:0)+index*(open?42:31),
   easing:open?'cubic-bezier(.18,.86,.25,1)':'cubic-bezier(.36,0,.70,.34)',fill:'both'})));
 h.finished.then(()=>settleTray(open,epoch),()=>{});
}

let quizPopover=null,quizMorph=null,quizFocusAfter=false;
const quizVisual=(id)=>id==='actions'?shortcuts:id==='effort'?modeRow:null;
// FMV-POPOVER-HOME-001: a panel owns its own entry point, including on exit.
const quizTrigger=(id)=>id==='effort'?modeTrigger:id==='actions'?plus:null;
// Fixed approved quiz popover timing; ignore obsolete customized values.
function quizMotionMs(){return 250}
const quadMix=(a,b,t)=>a+(b-a)*t;
const quadClamp=(x)=>Math.max(0,Math.min(1,x));
const quadSmooth=x=>x*x*(3-2*x);
// Exact v1.4 lab geometry; only its rendering adapters differ from the stand-alone lab.
const quizClampRange=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function quizLabRing(w,h){
 const rad=Math.min(20,w/4,h/4),out=[];
 for(let side=0;side<4;side++){
  const v=side%2===0?w:h;
  for(let i=0;i<=8;i++){
   const u=i/8,d=quadMix(rad,v-rad,u),pick=[[d,0,0,1],[w,d,-1,0],[w-d,h,0,-1],[0,h-d,1,0]][side];
   out.push({x:pick[0]/w,y:pick[1]/h,nx:pick[2],ny:pick[3],side,u});
  }
  const center=[[w-rad,rad],[w-rad,h-rad],[rad,h-rad],[rad,rad]][side];
  for(let j=1;j<=3;j++){
   const angle=(side-1+j/4)*Math.PI/2;
   out.push({x:(center[0]+Math.cos(angle)*rad)/w,y:(center[1]+Math.sin(angle)*rad)/h,nx:-Math.cos(angle),ny:-Math.sin(angle),side,u:1});
  }
 }
 return out;
}

function quizLabOutline(source,home,t,kind,seed,points){
 const q=quadSmooth(t);
 const w0=source.w,h0=source.h;
 const bump=Math.pow(Math.max(0,Math.sin(Math.PI*q)),.78);
 const small=5;
 const pinch=quadSmooth(quizClampRange((t-.79)/.09,0,1));
 return points.map(({x,y,nx,ny,side,u},i)=>{
  const phase=kind==='liquid'?x*2.9+y*2.5+seed.phase:(side+.5)*1.55+seed.phase;
  // Different edges travel at different rates; the same field is traversed in reverse.
  const sway=kind==='flat'?0:kind==='paper'?.18:.24;
  const qx=quizClampRange(q+bump*sway*Math.sin(phase+x*2.3-y*.5+seed.skew),0,1);
  const qy=quizClampRange(q+bump*sway*Math.sin(phase+.8+y*2.5+x*.32-seed.skew),0,1);
  const w=quadMix(w0,small,q),h=quadMix(h0,small,q);
  const px=quadMix(source.l+w0*x,home.x+small*(x-.5),qx);
  const py=quadMix(source.t+h0*y,home.y+small*(y-.5),qy);
  const max=Math.min(kind==='paper'?40:33,Math.min(w,h)*(kind==='paper'?.32:.25));
  const ripple=kind==='paper'
   ? .18+.53*Math.sin(i*.83+seed.phase+t*3.6)+.26*Math.sin(i*1.44-seed.phase-t*2.1)
   : .38+.68*Math.sin(x*6.2+y*3.1+seed.phase+t*5.2)+.20*Math.cos(y*3.4-x*2.8-t*3);
  const edgeWeight=.52+.48*Math.sin(Math.PI*u);
  const dent=kind==='flat'?0:max*bump*edgeWeight*ripple*seed.relief;
  if (kind==='flat') return [px,py];
  // Finish with an actual small circle at the button, not a tiny irregular box.
  // As pinch approaches one the same ordered perimeter becomes this circle.
  const angle=Math.atan2(y-.5,x-.5);
  const dotX=home.x+1.5*Math.cos(angle),dotY=home.y+1.5*Math.sin(angle);
  return [quadMix(px+nx*dent,dotX,pinch),quadMix(py+ny*dent,dotY,pinch)];
 });
}

const quizLabBox=r=>({l:r.left,t:r.top,w:r.width,h:r.height});
const quizLabHome=r=>({x:r.left+r.width*.5,y:r.top+r.height*.5});
function quizPolygon(pts,x=0,y=0){
 return 'polygon('+pts.map(([a,b])=>(a+x).toFixed(2)+'px '+(b+y).toFixed(2)+'px').join(',')+')';
}
function quizReadPolygon(node){
 const clip=getComputedStyle(node).clipPath;
 if(!clip.startsWith('polygon('))return null;
 const points=clip.slice(8,-1).split(',').map(v=>v.trim().split(/\s+/).map(parseFloat));
 return points.every(v=>v.length===2&&v.every(Number.isFinite))?points:null;
}
function quizBox(node,tiny=false){
 const parent=form.getBoundingClientRect(),r=node.getBoundingClientRect();
 const sx=parent.width/Math.max(1,form.offsetWidth),sy=parent.height/Math.max(1,form.offsetHeight);
 const w=tiny?3:r.width/sx,h=tiny?3:r.height/sy;
 return {left:((tiny?r.left+r.width/2:r.left)-parent.left)/sx-(tiny?w/2:0),
  top:((tiny?r.top+r.height/2:r.top)-parent.top)/sy-(tiny?h/2:0),width:w,height:h};
}
function quizSnapshot(view){
 if(!view||view.hidden)return null;
 const clone=view.cloneNode(true),w=view.offsetWidth,h=view.offsetHeight;
 clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
 clone.classList.remove('quiz-morph-ghost');clone.classList.add('quiz-morph-copy');clone.inert=true;
 Object.assign(clone.style,{width:w+'px',height:h+'px'});
 clone.scrollTop=view.scrollTop;
 return clone;
}
function quizMaskCoverage(mask){
 const wipe=mask?._quizWipe;
 if(!wipe)return Number(mask?.dataset.visible||0);
 const time=wipe.anim.effect?.getComputedTiming().progress||0;
 return wipe.from===0?time:1-time;
}
function stopQuizMorph(){
 if(!quizMorph)return;
 const m=quizMorph;quizMorph=null;
 for(const anim of m.animations)anim.cancel();
 m.shell.remove();shortcuts.classList.remove('quiz-morph-ghost');modeRow.classList.remove('quiz-morph-ghost');
}
function setQuizPopover(next,immediate=false){
 if(next===quizPopover&&!immediate)return;
 const old=quizPopover,fromView=quizVisual(old),target=quizVisual(next);
 const running=quizMorph;
 const runningShell=running?quizBox(running.shell):null;
 const carry=running?quizReadPolygon(running.windowMask)?.map(([x,y])=>[x+runningShell.left,y+runningShell.top]):null;
 const owner=next||old||running?.owner;
 const anchor=quizTrigger(owner);
 const visibility=running?Number(getComputedStyle(running.shell).opacity):1;
 const from=running?quizBox(running.edge):fromView&&!fromView.hidden?quizBox(fromView):anchor?quizBox(anchor,true):null;
 let outgoing=quizSnapshot(fromView),outBox=from;
 if(running){
  // Use the currently revealed layer, not the stale destination, on a rapid reversal.
  const visible=[...running.shell.querySelectorAll('.quiz-morph-copy')]
   .sort((a,b)=>quizMaskCoverage(b.parentElement)-quizMaskCoverage(a.parentElement))[0];
  if(visible){outgoing=visible.cloneNode(true);outBox=quizBox(visible);}
 }
 stopQuizMorph();quizPopover=next;
 if(fromView&&fromView.contains(document.activeElement))(old==='effort'?modeTrigger:plus).focus({preventScroll:true});
 clearTimeout(effortRetire);++effortEpoch;effortOpen=next==='effort';shortcutsOpen=next==='actions';
 if(!effortOpen){
  effortPreview=null;effortDragging=false;
  const pointer=effortPointer;effortPointer=null;
  if(pointer!==null){try{if(slider.hasPointerCapture(pointer))slider.releasePointerCapture(pointer)}catch(_){}}
 }
 modeRow.hidden=!effortOpen;modeRow.inert=!effortOpen;modeRow.classList.toggle('is-open',effortOpen);
 modeRow.classList.remove('is-dragging');modeTrigger.setAttribute('aria-expanded',String(effortOpen));paintMode();
 if(shortcutsOpen)limitQuizTray();
 settleTray(shortcutsOpen,++trayEpoch);plus.setAttribute('aria-expanded',String(shortcutsOpen));capsule.classList.toggle('has-actions',shortcutsOpen);
 const finish=()=>{
  stopQuizMorph();
  if(quizFocusAfter&&shortcutsOpen)trayRows.querySelector('button:not([disabled]):not([hidden])')?.focus({preventScroll:true});
  quizFocusAfter=false;
 };
 if(immediate||matchMedia('(prefers-reduced-motion:reduce)').matches||!form.animate||(!old&&!next&&!running)){finish();return;}
 const to=target?quizBox(target):anchor?quizBox(anchor,true):null;
 if(!from?.width||!to?.width){finish();return}
 const incoming=quizSnapshot(target);
 const shell=el('div','quiz-popover-morph');shell.setAttribute('aria-hidden','true');shell.inert=true;
 const edge=el('span','quiz-morph-glass'),windowMask=el('div','quiz-morph-window');
 const optics=el('span','quiz-morph-optics'),liquid=el('span','quiz-morph-liquid');
 optics.append(liquid);
 shell.append(edge,optics,windowMask);
 const swap=!!old&&!!next&&old!==next;
 shell.dataset.phase=next?(swap?'swap':'open'):'close';
 const pad=27; // allow the lab outline to pull outwards instead of clipping it inside a moving rectangle
 const left=Math.floor(Math.min(from.left,to.left)-pad),top=Math.floor(Math.min(from.top,to.top)-pad);
 const width=Math.ceil(Math.max(from.left+from.width,to.left+to.width)+pad-left);
 const height=Math.ceil(Math.max(from.top+from.height,to.top+to.height)+pad-top);
 const px=r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v+'px']));
 Object.assign(shell.style,px({left,top,width,height}));
 // Sample one fixed form-relative gradient, including when the shell changes size.
 const gap=parseFloat(getComputedStyle(form).getPropertyValue('--quiz-panel-gap'))||4;
 shell.style.setProperty('--quiz-glass-inset',(top+height+gap)+'px');
 const layer=(copy,role,box)=>{
  if(!copy)return null;
  const n=el('div','quiz-morph-mask');n.dataset.layer=role;
  Object.assign(copy.style,px({left:Math.round(box.left-left),top:Math.round(box.top-top)}));
  n.append(copy);windowMask.append(n);return n;
 };
 const oldMask=layer(outgoing,'previous',outBox),newMask=layer(incoming,'next',to);
 form.append(shell);target?.classList.add('quiz-morph-ghost');
 const baseMs=quizMotionMs(),duration=swap?Math.round(baseMs*.92):baseMs;
 const options={duration,fill:'both'};
 const edgeFrames=[],clipFrames=[],opacityFrames=[];
 const seed=running?.seed??{phase:Math.random()*Math.PI*2,relief:.86+Math.random()*.31,skew:(Math.random()-.5)*.28};
 const fr=quizLabRing(from.width,from.height),tr=quizLabRing(to.width,to.height);
 const opening=!!next&&!swap, closing=!next;
 const mid=quizLabHome(to),entry=quizLabHome(from),dest=quizLabBox(to),source=quizLabBox(from);
 const firstOutline=quizLabOutline(source,mid,0,'flat',seed,fr);
 const endOutline=quizLabOutline(dest,entry,0,'flat',seed,tr);
 for(let i=0;i<=50;i++){
  const offset=i/50;
  const t=closing?quadSmooth(quadClamp(offset/.88)):opening?1-quadSmooth(quadClamp((1-offset)/.88)):quadSmooth(offset);
  const r=Object.fromEntries(Object.keys(from).map(k=>[k,quadMix(from[k],to[k],t)]));
  let points;
  if(swap){
   const swell=8*Math.pow(Math.sin(Math.PI*offset),1.3);
   points=endOutline.map(([x,y],j)=>{
    const u=fr[j],dent=swell*Math.sin(u.x*5+u.y*3.1+seed.phase+offset*2);
    return [quadMix(firstOutline[j][0],x,t)+u.nx*dent,quadMix(firstOutline[j][1],y,t)+u.ny*dent];
   });
  }else if(opening){
   points=quizLabOutline(dest,entry,1-offset,'liquid',seed,tr);
  }else{
   points=quizLabOutline(source,mid,offset,'liquid',seed,fr);
  }
  const blend=carry?.length===points.length?1-quadSmooth(quadClamp(offset/.30)):0;
  if(blend>0)points=points.map(([x,y],j)=>[
   quadMix(x,carry[j][0],blend),quadMix(y,carry[j][1],blend)
  ]);
  edgeFrames.push({offset,...px({...r,left:r.left-left,top:r.top-top}),clipPath:quizPolygon(points,-r.left,-r.top)});
  clipFrames.push({offset,clipPath:quizPolygon(points,-left,-top)});
  const alpha=next?quadMix(visibility,1,quadSmooth(quadClamp(offset/.36))):visibility*(1-quadSmooth(quadClamp((offset-.90)/.10)));
  opacityFrames.push({offset,opacity:alpha});
 }
 const shape=edge.animate(edgeFrames,options);
 // The optics are an unscaled plane, like the lab. Do not clip into a shrinking rectangle.
 // Render the shape itself and the fixed text through identical stencils.
 const glassShape=liquid.animate(clipFrames,options);
 const mask=windowMask.animate(clipFrames,options);
 const animations=[shape,glassShape,mask,shell.animate(opacityFrames,options)];
 if(swap&&oldMask&&newMask){
  // Complementary polygons share the same mask boundary, in opposite directions.
  const forward=next==='effort',startTop=forward?0:135,startBottom=forward?-35:100;
  const endTop=forward?135:0,endBottom=forward?100:-35;
  const west=(x,y)=>'polygon(0 0, '+x+'% 0, '+y+'% 100%, 0 100%)';
  const east=(x,y)=>'polygon('+x+'% 0, 100% 0, 100% 100%, '+y+'% 100%)';
  const left=forward?newMask:oldMask,right=forward?oldMask:newMask;
  const animOptions={duration:Math.round(duration*.83),delay:Math.round(duration*.17),easing:'cubic-bezier(.25,.72,.25,1)',fill:'both'};
  const leftWipe=left.animate([{clipPath:west(startTop,startBottom)},{clipPath:west(endTop,endBottom)}],animOptions);
  const rightWipe=right.animate([{clipPath:east(startTop,startBottom)},{clipPath:east(endTop,endBottom)}],animOptions);
  animations.push(leftWipe,rightWipe);
  left.dataset.visible=forward?'0':'1';right.dataset.visible=forward?'1':'0';
  // An interruption reads each animation's phase and retains the more visible side.
  left._quizWipe={anim:leftWipe,from:forward?0:1};
  right._quizWipe={anim:rightWipe,from:forward?1:0};
 }else if(newMask&&oldMask){
  oldMask.remove();newMask.dataset.visible='1';
 }else if(newMask)newMask.dataset.visible='1';
 else if(oldMask)oldMask.dataset.visible='1';
 const active={shell,edge,windowMask,animations,owner,seed};quizMorph=active;
 shape.finished.then(()=>{if(quizMorph===active)finish()},()=>{});
}
function clearAttachment(){
 attachmentRead?.abort();attachmentRead=null;selectedAttachment=null;pickOwner=null;
 filePicker.value='';attachmentRow.hidden=true;attachmentEditor.value='';attachmentStatus.textContent='';
 syncComposer();
}
let photoSheet=null;
function closePhotoSheet(fromRoute=false,instant=false){
 if(!photoSheet)return;
 const current=photoSheet;photoSheet=null;current.dispose(instant);panel.inert=!opened;
 if(!fromRoute)adapter?.onLayerClose('photos');
 if(opened&&!instant)plus.focus({preventScroll:true});
}
function chooseAttachment(type,focusByKeyboard=false){
 if(busy||!opened||scene?.kind!=='quiz')return;
 if(type==='image'){
  if(photoSheet||!notesUI?.openPhotoSheet)return;
  const owner={sceneId:scene.id,sessionId};toggleShortcuts(false);
  photoSheet=notesUI.openPhotoSheet({focusByKeyboard,onClose:()=>closePhotoSheet(),onUse:file=>{
   closePhotoSheet();attachmentChanged(file,'image',owner);
  }});
  panel.inert=true;adapter?.onLayerOpen('photos');return;
 }
 pickOwner={picker:filePicker,sceneId:scene.id,sessionId};
 filePicker.value='';toggleShortcuts(false);filePicker.click();
}
async function attachmentChanged(file,type,owner){
 if(!file||!owner||owner.sceneId!==scene?.id||owner.sessionId!==sessionId||!opened||busy)return;
 clearAttachment();
 const ctl=new AbortController();attachmentRead=ctl;
 const valid=()=>attachmentRead===ctl&&!ctl.signal.aborted&&opened&&scene?.id===owner.sceneId&&sessionId===owner.sessionId;
 attachmentTitle.textContent=file.name.slice(0,120);
 attachmentHint.textContent=type==='image'?'本机识图 · 图片不会发送':'本机读文件 · 仅发送下方文字';
 attachmentEditor.hidden=true;attachmentRow.hidden=false;attachmentStatus.textContent='正在本机读取…';syncComposer();
 try{
  let text;
  if(type==='image'){
   if(!notesUI?.transcribeAttachment)throw Error('本地识图尚未加载，请刷新后重试。');
   text=await notesUI.transcribeAttachment(file,msg=>{if(valid())attachmentStatus.textContent=msg;},ctl.signal);
  }else{
   if(!/\.(?:txt|md|csv|json)$/i.test(file.name)||file.size>512*1024)throw Error('支持不超过 512 KB 的 TXT、Markdown、CSV 和 JSON。');
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}
   catch(_){throw Error('文件不是有效的 UTF-8 文字，请转换编码后重试。');}
   if(text.includes('\0'))throw Error('不是可读取的文字文件。');
  }
  if(!valid())return;
  if(!text.trim())throw Error('没有可附上的文字。');
  selectedAttachment={type,name:file.name.slice(0,120),sceneId:owner.sceneId,sessionId:owner.sessionId};
  attachmentEditor.value=text.trim().slice(0,6000);attachmentEditor.hidden=false;
  attachmentStatus.textContent=text.trim().length>6000?'仅保留前 6000 字，可先校对。发送前只在本机。':'可校对或删改，点发送前只在本机。';
 }catch(e){if(valid())attachmentStatus.textContent=e.message||'读取未完成，请重试。';}
 finally{if(valid()){attachmentRead=null;syncComposer();}}
}
detach.onclick=clearAttachment;
attachmentEditor.addEventListener('input',syncComposer);
attachFile.onclick=()=>chooseAttachment('file');attachImage.onclick=e=>chooseAttachment('image',e.detail===0);
filePicker.onchange=()=>{const owner=pickOwner;if(owner?.picker===filePicker)attachmentChanged(filePicker.files?.[0],'file',owner);};
for(const event of ['pointerdown','mousedown']){
 plus.addEventListener(event,e=>{e.preventDefault();e.stopPropagation()});
 shortcuts.addEventListener(event,retainComposerFocus);
 detach.addEventListener(event,retainComposerFocus);
}
plus.onclick=e=>{e.preventDefault();e.stopPropagation();toggleShortcuts(!shortcutsOpen)};
plus.addEventListener('keydown',e=>{
 if(e.key!=='ArrowUp'||busy)return;
 e.preventDefault();toggleShortcuts(true);
 if(quizMorph){quizFocusAfter=true;return;}
 trayRows.querySelector('.agent-tray-tier:not([hidden]) button:not([disabled])')?.focus({preventScroll:true});
});
send.onclick=e=>{if(busy){e.preventDefault();if(ownsRun())activeRun.controller.abort()}};
for(const event of ['pointerdown','mousedown'])send.addEventListener(event,e=>{if(document.activeElement===input)e.preventDefault()});
input.addEventListener('input',syncComposer);
input.addEventListener('focus',()=>{
 // Establish the pre-IME frame synchronously before the user can open a
 // neighboring tray. Subsequent OS/visualViewport events remain batched.
 viewport();if(followLatest&&opened)scroll();scheduleViewport();
});
input.addEventListener('blur',scheduleViewport);
syncComposer();
// An actual shared letter, tracked against the final title in the mounted panel.
const quizHeroMotion=matchMedia('(prefers-reduced-motion: reduce)');
let quizHero=null,quizHeroOrigin=null;
function finishQuizHero(record){
 if(quizHero!==record)return;
 quizHero=null;
 if(!opened){host.classList.remove('is-open');}
 // Commit the resting layout while the panel and shade retain their layers.
 // Only then remove the animation effect; its open endpoint matches the 3D CSS transform.
 void panel.offsetWidth;
 for(const a of record.animations)a.cancel();
 if(!opened||quizHeroMotion.matches||record.from!==quizHeroOrigin)record.from.removeAttribute('data-quiz-hero-hidden');
 record.to.removeAttribute('data-quiz-hero-hidden');
 record.glyph.remove();
 delete host.dataset.quizHero;
 if(!opened)releaseQuizBackdrop();
 if(record.dockReceipt){window.StudyHubQuizAiStatus?.finish(record.dockReceipt,!opened);record.dockReceipt=null;}
}
function runQuizHero(from,initial,closing=false){
 const to=title.querySelector('.quiz-ai-title-mark');
 if(!to||!from?.isConnected||!initial?.width||!panel.animate){delete host.dataset.quizHero;return}
 const end=to.getBoundingClientRect();
 if(!end.width||!end.height){delete host.dataset.quizHero;return}
 const glyph=el('span','quiz-ai-hero-glyph','AI');glyph.setAttribute('aria-hidden','true');
 const suffix=title.querySelector('.quiz-ai-title-suffix'),target=getComputedStyle(to);
 Object.assign(glyph.style,{left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px',fontFamily:target.fontFamily,fontWeight:target.fontWeight,fontSize:target.fontSize});
 document.body.append(glyph);
 from.setAttribute('data-quiz-hero-hidden','');to.setAttribute('data-quiz-hero-hidden','');
 const shear=Math.tan(13*Math.PI/180)*initial.height;
 const startWidth=Math.max(1,initial.width-shear);
 const timing={duration:500,easing:'cubic-bezier(.32,0,.18,1)',fill:'both',direction:closing?'reverse':'normal'};
 // Slide the actual sheet through the visible bottom edge, at constant opacity.
 const visibleBottom=(window.visualViewport?.offsetTop||0)+(window.visualViewport?.height||document.documentElement.clientHeight);
 const panelRect=panel.getBoundingClientRect();
 const rise=Math.max(1,Math.ceil(visibleBottom-panelRect.top)+8);
 const animations=[
  panel.animate([{transform:`translate3d(0,${rise}px,0)`},{transform:'translate3d(0,0,0)'}],timing),
  glyph.animate([
    {color:getComputedStyle(from).fill,transform:`translate(${initial.left-end.left+shear}px,${initial.top-end.top}px) skewX(-13deg) scale(${startWidth/end.width},${initial.height/end.height})`},
    {color:target.color,transform:'translate(0px,0px) scale(1,1) skewX(0deg)'}
  ],timing),
  suffix.animate([{opacity:0,offset:0},{opacity:0,offset:.58},{opacity:1,offset:1}],timing)
 ];
 const start=document.timeline.currentTime;
 if(start!=null)for(const a of animations)a.startTime=start;
 const record=quizHero={from,to,glyph,animations};
 animations[0].onfinish=()=>finishQuizHero(record);
}
function show(origin){
 // Reopening preserves the active conversation and draft, including a running turn.
 if(quizHero){
  if(!opened&&origin===quizHeroOrigin&&quizHero.to.isConnected&&!quizHeroMotion.matches){
   opened=true;panel.inert=false;launch.setAttribute('aria-expanded','true');
   for(const a of quizHero.animations)a.reverse();
   return;
  }
  finishQuizHero(quizHero);
 }
 freezeQuizBackdrop();
 quizHeroOrigin?.removeAttribute('data-quiz-hero-hidden');quizHeroOrigin=origin;
 const initial=scene?.kind==='quiz'&&origin?.isConnected&&!quizHeroMotion.matches?origin.getBoundingClientRect():null;
 if(initial?.width){host.dataset.quizHero='';void panel.offsetWidth;}
 viewportBase=0;
 const mapMotion=host.classList.contains('agent-map-mode');
 // Resolve the dock, viewport and IME geometry before the first moving frame.
 if(mapMotion){
  viewport();
  if(host.classList.contains('agent-map-arming')){
   void panel.offsetWidth;
   host.classList.remove('agent-map-arming');
  }
 }
 opened=true;panel.inert=false;host.classList.add('is-open');layoutComposer();
 launch.setAttribute('aria-expanded','true');if(!mapMotion)viewport();refresh();scroll();
 if(initial?.width)runQuizHero(origin,initial);
}
function settleInterruptedQuizHero(){
 if(quizHero)finishQuizHero(quizHero);
 if(quizHeroMotion.matches)quizHeroOrigin?.removeAttribute('data-quiz-hero-hidden');
}
function retractQuizHero(){
 if(quizHero){for(const a of quizHero.animations)a.reverse();return;}
 const from=quizHeroOrigin,to=title.querySelector('.quiz-ai-title-mark');
 const initial=from?.isConnected&&!quizHeroMotion.matches?from.getBoundingClientRect():null;
 if(initial?.width&&to?.isConnected){
  host.dataset.quizHero='';void panel.offsetWidth;runQuizHero(from,initial,true);
  if(quizHero)return;
 }
 from?.removeAttribute('data-quiz-hero-hidden');host.classList.remove('is-open');releaseQuizBackdrop();
}
let priorMotionWidth=innerWidth;
window.addEventListener('resize',()=>{
 // A height-only keyboard resize must not terminate a session transition.
 // Settle the shared element only when it is actually in flight; a genuine
 // width change is a different layout (rotation or desktop resizing).
 if(quizHero)settleInterruptedQuizHero();
 if(Math.abs(innerWidth-priorMotionWidth)>1){priorMotionWidth=innerWidth;stopSessionWave();if(quizBackdrop){quizBackdrop.width=innerWidth;quizBackdrop.screen.style.setProperty('--quiz-agent-background-min',document.documentElement.clientHeight+'px')}}
},{passive:true});
quizHeroMotion.addEventListener?.('change',settleInterruptedQuizHero);
function hide(fromRoute=false){if(!opened)return;endNotePress(false);finishHistoryDissolve();closePhotoSheet(true,true);clearAttachment();clearQuote();retireNoteDraft();stopSessionWave();pendingContext=null;window.StudyHubChatActions?.close();closeReader();opened=false;closeEffort(true);toggleShortcuts(false,true);hideHistory(true);dismissSettings();input.blur();panel.inert=true;retractQuizHero();launch.setAttribute('aria-expanded','false');if(!fromRoute)adapter?.onClose?.()}
function locate(id){if(!tools?.get(id))return false;const ref=makeRef(id);return openRef(ref)}
function scroll(){if(notePress)return;if(followLatest){log.scrollTop=log.scrollHeight;jump.hidden=true}else jump.hidden=distance()<22}
function appendMessage(text,user,context){const b=el('div','map-agent-msg '+(user?'is-user':'is-ai'));if(user&&context)messageContexts.set(b,context);b.append(el('div','map-agent-copy',text));log.append(b);scroll();return b}
function retireNoteDraft(){
 // A pending composer mode belongs to the current scene/session. Do not
 // accidentally carry a write intent into another quiz or history session.
 if(noteComposeMode)setNoteComposeMode(false);
}
noteButton.onclick=()=>{
 if(!tools?.noteSource||!notesAPI||!notesUI||!opened||busy)return;
 toggleShortcuts(false);
 setNoteComposeMode(true);
};
function sceneMeta(){return scene?{kind:scene.kind,id:scene.id,label:scene.label,chapterId:scene.chapterId||scene.chapter?.id,questionId:scene.questionId,subject:scene.subject}:null}
function makeRef(id,sourceTools=tools,sourceScene=sceneMeta()){const n=sourceTools?.get(id);return n?{id,title:n.title,pages:n.pages||'',context:sourceScene}:null}
function openRef(ref){if(!ref)return false;if(adapter){const ok=adapter.openReference?.(ref);if(ok){hide();return true}return false}if(ref.context?.id!==scene?.id&&ref.context?.chapterId!==scene?.id)return false;if(!tools?.get(ref.id)||tools.get(ref.id).title!==ref.title)return false;hide();return tools.focus(ref.id)}
function references(b,ids,ctx,legacy=false){if(!ids.length)return;const wrap=el('div','map-agent-refs');for(const v of ids){let ref=typeof v==='object'?v:null;if(!ref&&(!ctx||ctx.id===scene?.id))ref=makeRef(v);if(!ref)continue;const button=el('button','map-agent-ref');button.type='button';button.append(el('span','',ref.title),el('small','',(ref.pages?'P'+ref.pages+' · ':'')+'定位'));button.onclick=()=>{if(!openRef(ref)){button.title='来源不在当前可用场景';button.querySelector('small').textContent='暂不可定位'}};wrap.append(button)}if(wrap.children.length)b.append(wrap)}
function closeReader(){if(!readerSheet)return;adapter?.onLayerClose('reader');readerSheet.remove();readerSheet=null;log.inert=false;form.inert=false;shortcuts.inert=false;modeRow.inert=false}
function openReader(file,body){closeEffort(true);closeReader();const sheet=el('section','agent-file-reader');readerSheet=sheet;const h=el('div','agent-session-head'),label=el('strong','',file.filename),back=el('button','','返回');back.type='button';back.onclick=closeReader;h.append(label,back);const note=el('p','agent-session-status','正文预览 · 非 Word 精确版式');const content=el('div','agent-file-body');rich.render(content,body,true);sheet.append(h,note,content);panel.append(sheet);adapter?.onLayerOpen('reader');log.inert=true;form.inert=true;shortcuts.inert=true;modeRow.inert=true}
window.StudyHubArtifactPreview=openReader;

function dismissSettings(){if(settingsSheet){adapter?.onLayerClose('settings');const layer=settingsSheet;settingsSheet=null;layer.inert=true;layer.classList.remove('is-open');const retire=()=>layer.remove();if(matchMedia('(prefers-reduced-motion:reduce)').matches)retire();else setTimeout(retire,250);log.inert=false;form.inert=false;shortcuts.inert=false;modeRow.inert=false}}
function showSettings(){
 selectionUI?.clear();
 stopSessionWave();closeEffort(true);toggleShortcuts(false);hideHistory(true);dismissSettings();input.blur();const c=config(),layer=el('div','agent-config-layer'),sheet=el('section','map-agent-config');settingsSheet=layer;layer.setAttribute('role','dialog');layer.setAttribute('aria-label','连接设置');layer.setAttribute('aria-modal','true');const backdrop=el('div','agent-config-shade');backdrop.onclick=dismissSettings;layer.append(backdrop,sheet);
 const h=el('div','map-agent-config-head');h.append(el('strong','','连接设置'));const back=el('button','','返回');back.type='button';back.onclick=dismissSettings;h.append(back);sheet.append(h);
 function choice(label,options,value,change){const row=el('div','map-agent-field');row.append(el('span','',label));const opts=el('div','map-agent-options');let selected=value;const buttons=[];function paint(){buttons.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.value===selected));b.classList.toggle('selected',b.dataset.value===selected)})}for(const [v,t] of options){const b=el('button','',t);b.type='button';b.dataset.value=v;b.onclick=()=>{selected=v;paint();change?.(v)};buttons.push(b);opts.append(b)}row.append(opts);sheet.append(row);paint();return {get value(){return selected},row}}
 function chooseProvider(v){const before=config().provider;try{storageSet('studyhub_ai_provider',v);refresh();if(busy&&before!==v)nextRoundNotice()}catch(_){}populate()}
 function chooseModel(service,v){const key=service==='agnes'?'studyhub_agnes_model':'studyhub_deepseek_model',before=client.modelFor(service,storageGet(key));try{storageSet(key,v);refresh();if(busy&&before!==v){const current=config();nextRoundNotice(service==='agnes'&&current.provider==='agnes'&&!current.apiKey?'班级线路固定 3.0 Flash，个人 Key 配置后生效':undefined)}}catch(_){}}
 const p=choice('服务商',[['agnes','Agnes AI'],['deepseek','DeepSeek']],c.provider,chooseProvider);
 const reg=choice('账户地区',[['international','国际站'],['china','中国站']],c.region,()=>populate());
 const route=choice('线路',[['auto','自动'],['primary','主线'],['alternate','备用优先']],c.route);
 const mA=choice('Agnes 模型',[['agnes-3.0-flash','3.0 Flash'],['agnes-2.0-flash','2.0 Flash'],['agnes-2.5-flash','2.5 Flash']],client.modelFor('agnes',storageGet('studyhub_agnes_model')),v=>chooseModel('agnes',v));
 const mD=choice('DeepSeek 模型',[['deepseek-chat','Chat'],['deepseek-reasoner','Reasoner']],client.modelFor('deepseek',storageGet('studyhub_deepseek_model')),v=>chooseModel('deepseek',v));
 const keyLabel=el('label','map-agent-field','API Key'),key=el('input','map-agent-key');key.type='password';key.autocomplete='off';key.placeholder='本设备保存';keyLabel.append(key);sheet.append(keyLabel);
 const status=el('p','map-agent-config-status','与刷题答疑共用本设备配置，不会上传仓库。');sheet.append(status);
 const ownKey=el('button','map-agent-save','使用个人 Key');ownKey.type='button';ownKey.hidden=true;sheet.append(ownKey);
 let classCheck=0;
 ownKey.onclick=()=>{key.readOnly=false;key.placeholder='本设备保存';key.setAttribute('aria-label','API Key');ownKey.hidden=true;status.textContent='不填个人 Key 则默认使用班级 Agnes AI。';key.focus()};
 const save=el('button','map-agent-save','保存');save.type='button';sheet.append(save);
 function populate(){
  const seq=++classCheck,ag=p.value==='agnes';reg.row.hidden=!ag;route.row.hidden=!ag||reg.value==='china';mA.row.hidden=!ag;mD.row.hidden=ag;
  key.readOnly=false;key.placeholder='本设备保存';key.removeAttribute('aria-label');ownKey.hidden=true;status.textContent='与刷题答疑共用本设备配置，不会上传仓库。';
  key.value=storageGet(ag?(reg.value==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key'):'studyhub_deepseek_key');
  if(ag&&!key.value&&client.classConfigured)client.classConfigured({provider:p.value,apiKey:key.value}).then(configured=>{
   if(!configured||seq!==classCheck||settingsSheet!==layer||key.value||document.activeElement===key)return;
   key.readOnly=true;key.placeholder='••••••••';key.setAttribute('aria-label','班级 Agnes AI 已配置');ownKey.hidden=false;
   status.textContent='班级 Agnes AI 已配置，无需填 Key。';
  });
 }
 populate();save.onclick=()=>{try{storageSet('studyhub_ai_provider',p.value);if(p.value==='agnes'){storageSet('studyhub_agnes_region',reg.value);storageSet('studyhub_agnes_route',route.value);storageSet('studyhub_agnes_model',mA.value);storageSet(reg.value==='china'?'studyhub_agnes_key_cn':'studyhub_agnes_key',key.value.trim())}else{storageSet('studyhub_deepseek_model',mD.value);storageSet('studyhub_deepseek_key',key.value.trim())}dismissSettings();refresh()}catch(_){status.textContent='本地保存失败，请检查浏览器存储权限'}};
 log.inert=true;form.inert=true;shortcuts.inert=true;modeRow.inert=true;panel.append(layer);adapter?.onLayerOpen('settings');void layer.offsetWidth;if(settingsSheet===layer)layer.classList.add('is-open');
}
async function submit(question,useAttachment=true,explicitNote=false){
 const forceNote=explicitNote||(useAttachment&&noteComposeMode);
 const rawQuestion=String(question||'');const editedPacket=useAttachment?parseEditedQuote(rawQuestion):null;
 if(forceNote&&useAttachment&&editedQuote&&!editedPacket){nextRoundNotice('引用边界已改变，请重新选择或取消引用');return;}
 question=editedPacket?editedPacket.prompt:rawQuestion.trim();
 if(forceNote&&!question)question=selectedQuote&&useAttachment?'只整理引用片段，简练总结核心重点':'简练整理本题核心知识点，突出关键概念与条件';
 if(!question||busy||historyDissolve||!tools||useAttachment&&(attachmentRead||selectedAttachment&&!attachmentEditor.value.trim()))return;
 if(forceNote&&!tools.noteSource&&!selectedQuote){nextRoundNotice('请先进入有明确来源的题目');return;}
 const cfg=Object.freeze({...config()});if(!(client.canRequest?client.canRequest(cfg):cfg.apiKey)){input.value=rawQuestion;input.dispatchEvent(new Event('input'));showSettings();return;}
 const attachment=useAttachment&&selectedAttachment?.sceneId===scene?.id&&selectedAttachment.sessionId===sessionId?{kind:selectedAttachment.type==='image'?'图片识别转写':'文件文字',name:selectedAttachment.name,text:attachmentEditor.value.trim().slice(0,6000)}:null;
 const quote=useAttachment&&selectedQuote?.sessionId===sessionId&&(!editedQuote||editedPacket)?{...selectedQuote,...(editedPacket?{text:editedPacket.text,...(editedPacket.edited?{edited:true,originalText:selectedQuote.text}:{})}:{})}:null;
 if(quote&&attachment){const hint=el('p','agent-rich-note','请先移除附件或引用，本轮只处理一份明确的资料。');log.append(hint);setTimeout(()=>hint.remove(),3000);scroll();return}
 if(useAttachment){clearAttachment();clearQuote()}
 if(noteComposeMode)setNoteComposeMode(false);
 input.value='';closeEffort(true);toggleShortcuts(false);followLatest=true;busy=true;provider.disabled=false;settings.disabled=false;historyButton.disabled=false;controller=new AbortController();const signal=controller.signal,seq=++generation;
 let noteSource=tools.noteSource;const notebookContext=scene?.id;
 const session=ensureSession(question),priorNoteTurns=session.turns.slice();let noteTurns=noteSource?notesAPI.scopedTurns(priorNoteTurns,notebookContext,noteSource.questionId,question):[];
 const quoteContext=quote?.context?.kind==='quiz'&&quote.context.questionId&&quote.context.subject?quote.context:null;
 const turn={id:newId(),question,answer:'',references:[],state:'pending',context:quoteContext||sceneMeta(),...(quote?{quote}: {}),...(forceNote?{noteMode:true}:{})};session.turns.push(turn);session.updated=Date.now();saveSessions();const exportFormat=forceNote||attachment||quote?null:api.fileIntent(question),turnMode=responseMode,modeSpec=api.modeFor(turnMode);turn.mode=turnMode;turn.request={provider:cfg.provider,model:cfg.model,mode:turnMode};
 const user=appendMessage(question,true,turn.context);if(forceNote)user.prepend(el('small','agent-context-label','整理笔记'));if(attachment)user.prepend(el('small','agent-context-label','本轮附件 · '+attachment.name));if(turn.context?.label)user.prepend(el('small','agent-context-label',turn.context.label));showTurnQuote(user,turn);const reply=appendMessage('',false),copy=reply.firstChild;
 const names={search_nodes:'检索知识点',read_nodes:'读取节点正文',compare_nodes:'比较分支',chapter_outline:'读取章节结构',focus_node:'验证定位目标'};
 const owner=Object.freeze({sessionId:session.id,turnId:turn.id,scene:Object.freeze({...sceneMeta()}),tools,mode:turnMode,config:cfg,history:Object.freeze(history.map(x=>Object.freeze({...x})))});
 const run={owner,controller,turn,user,reply,copy,trace:null};activeRun=run;window.StudyHubQuizAiStatus?.start(owner.turnId);
 const visible=()=>ownsRun(run)&&reply.isConnected;
 const trace=traceUI.createTrace('map-'+seq,()=>{if(visible())scroll()});run.trace=trace;activeTrace=trace;reply.prepend(trace.node);trace.dispatch({type:'start'});
 paintMode();syncComposer();
 let pendingText='',rendered='',paintTimer=0,lastSaved=0;
 function paint(final=false){clearTimeout(paintTimer);paintTimer=0;const next=final?pendingText:api.streamPreview(pendingText);
   if(!next&&!final)return;if(next===rendered&&!final)return;rendered=next;turn.answer=next;copy.dataset.rawMessage=next;rich.render(copy,next,final);if(visible())scroll();if(Date.now()-lastSaved>350){lastSaved=Date.now();persistOwnedRun(run)}}
 function schedule(){if(!rendered&&api.streamPreview(pendingText)){paint();return}if(!paintTimer)paintTimer=setTimeout(()=>{if(seq===generation)paint()},32)}
 try{
  const out=forceNote?{noteRequested:true,answer:'',references:[],focus:null}:await api.run({tools:owner.tools,question,attachment,quote,history:quote?[]:owner.history,mode:owner.mode,active:()=>seq===generation&&!signal.aborted,
   ask:async messages=>{pendingText='';rendered='';rich.render(copy,'');const result=await client.request(cfg,{messages,signal,maxTokens:exportFormat?(cfg.model==='deepseek-reasoner'?8000:4000):(cfg.model==='deepseek-reasoner'?modeSpec.reasonerTokens:modeSpec.tokens),timeout:25000,idle:90000,
     onRoute:(_,backup)=>{if(backup&&seq===generation)trace.dispatch({type:'status',summary:'正在尝试备用线路'})},
     onToken:token=>{if(seq!==generation||signal.aborted)return;pendingText+=token;if(!exportFormat)schedule()}
   });if(result.model)turn.request.model=result.model;clearTimeout(paintTimer);paintTimer=0;return result.text},
   onEvent:event=>{if(seq!==generation)return;if(event.type==='tool.start'){pendingText='';rendered='';rich.render(copy,'');event={...event,label:event.label||names[event.name]||'未知工具'}}trace.dispatch(event)}
  });
  if(seq!==generation)return;
  let noteDraft=null;
  if(out.noteRequested&&(noteSource||quote)){
   // The shared conversation only selects the action. The actual draft gets
   // a separate, bounded request containing this question and its own turns.
   trace.dispatch({type:'tool.start',callId:'compose-note',name:'propose_knowledge_note',label:'整理本题的复习要点',argsPreview:''});
   try{
    const previous=quote?quote.context:notesAPI.requestedContext(priorNoteTurns,notebookContext,question);
    if(quote){
     if(!quoteContext)throw Error('这条历史回复没有可核验的原题关联，无法归档到原题。请先进入原题再收录');
     const resolved=await adapter?.resolveNoteSource?.(quoteContext);
     if(seq!==generation||signal.aborted)return;
     if(!resolved)throw Error('引用内容的原题暂不可用，未生成可能归错题的笔记');
     noteSource=resolved;noteTurns=[{question:'引用 AI 回答',answer:quote.text,kind:quote.edited?'editedQuote':'quote',...(quote.edited?{original:quote.originalText}:{})}];
    }else if(previous){
     const resolved=await adapter?.resolveNoteSource?.(previous);
     if(seq!==generation||signal.aborted)return;
     if(!resolved)throw Error('此前的原题暂不可用，未生成可能归错题的笔记。可先跳转到原题重试');
     noteSource=resolved;noteTurns=notesAPI.scopedTurns(priorNoteTurns,previous.id,previous.questionId,question);
    }
    noteDraft=await notesAPI.draft(client,cfg,noteSource,noteTurns,signal,question,attachment,quote);
    if(seq!==generation||signal.aborted)return;
    trace.dispatch({type:'tool.finish',callId:'compose-note',ok:true,resultPreview:'已生成草稿，等你确认保存'});
    out.answer='整理成了一份复习笔记草稿。确认内容后就能存进「我的」。';
   }catch(e){if(seq===generation)trace.dispatch({type:'tool.finish',callId:'compose-note',ok:false,resultPreview:e.message});throw e;}
  }
  pendingText=out.answer;paint(true);trace.dispatch({type:'finish',answer:out.answer});
  turn.references=out.references.map(id=>makeRef(id,owner.tools,owner.scene)).filter(Boolean);references(reply,turn.references);
  if(noteDraft&&noteSource){
   turn.noteProposal=true;
   attachOwnedNotePreview(reply,session,turn,noteSource,noteDraft,[...noteTurns.slice(-2),{question:question.slice(0,850),answer:''}]);
  }
  turn.answer=out.answer;turn.state='done';markReply(copy,turn,session,session.turns.indexOf(turn));run.historySuccess=persistOwnedRun(run);if(!run.historySuccess)reply.append(el('p','agent-rich-note','本机历史保存失败，请检查存储空间。'));if(visible()){if(!forceNote)history.push({role:'user',content:(turn.context?.label?'【当时场景：'+turn.context.label+'】\n':'')+question+(quote?'\n【当时引用的 AI 文本资料】\n'+quote.text:'')},{role:'assistant',content:out.answer});history=history.slice(-8);scroll();}
  if(out.focus&&opened&&visible()&&scene?.id===owner.scene.id){const ok=openRef(makeRef(out.focus,owner.tools,owner.scene));if(!ok){reply.append(el('p','agent-rich-note','定位未成功，请点击引用重试。'))}}
 }catch(e){if(seq===generation){const partial=exportFormat?'':api.streamPreview(pendingText);pendingText=partial;paint(true);turn.answer=partial;turn.state=signal.aborted?'cancelled':'error';turn.failureMessage=signal.aborted?'已停止生成':'暂未完成：'+e.message;persistOwnedRun(run);trace.dispatch(signal.aborted?{type:'cancel'}:{type:'error',message:e.message});reply.append(el('p','agent-rich-note',turn.failureMessage));const retry=el('button','map-agent-ref','重新发送');retry.type='button';if(attachment)retry.textContent='不带附件重发';retry.onclick=()=>{if(busy||!ownsRun(run)||scene?.id!==owner.scene.id){nextRoundNotice('请在原题、原会话中等当前任务结束后重发');return;}if(quote){setQuote({text:quote.text,origin:quote});submit(question,true,forceNote)}else submit(question,false,forceNote)};reply.append(retry);if(forceNote&&!quote&&noteSource&&!signal.aborted){const manual=el('button','map-agent-ref','手动记笔记');manual.type='button';manual.onclick=()=>{if(!ownsRun(run)&&sessionId!==owner.sessionId)return;manual.remove();attachOwnedNotePreview(reply,session,turn,noteSource,null,noteTurns,'manual');if(visible())scroll();};reply.append(manual)}if(visible())scroll()}}
 finally{clearTimeout(paintTimer);if(seq===generation)retireTurn(run)}

}
function retireTurn(run){
 if(activeRun!==run)return;activeRun=null;busy=false;paintMode();syncComposer();activeTrace=null;provider.disabled=false;settings.disabled=false;historyButton.disabled=false;controller=null;const success=run.historySuccess===true&&run.turn.state==='done'&&!run.controller.signal.aborted;retireHistoryIndicator(run,success);if(success&&!opened&&quizHero)quizHero.dockReceipt=run.owner.turnId;else window.StudyHubQuizAiStatus?.finish(run.owner.turnId,success&&!opened);
 if(pendingContext){const {next,nextTools,replace}=pendingContext;pendingContext=null;offerContext(next,nextTools,replace)}
}
function offerContext(next,nextTools,replace=false){
 if(!opened||(!replace&&scene?.id!==next.id&&pendingContext?.next.id!==next.id))return;
 if(replace&&scene?.id!==next.id){setContext(next,nextTools);return}
 // Same question: upgrade its tools without rerendering messages or focus.
 scene=next;tools=nextTools;
}
function paintShortcuts(){
 if(shortcuts.classList.contains('quiz-plus-tray'))setQuizPopover(null,true);
 toggleShortcuts(false,true);trayRows.replaceChildren();
 form.classList.toggle('quiz-shared-popovers',scene?.kind==='quiz');
 const quiz=scene?.kind==='quiz';shortcuts.classList.toggle('quiz-plus-tray',quiz);
 // Quiz actions float from the composer without changing the transcript's scrollport.
 // The map keeps its original in-flow shortcuts.
 if(quiz){if(shortcuts.parentNode!==form)form.prepend(shortcuts);}
 else if(shortcuts.parentNode!==panel)panel.insertBefore(shortcuts,form);
 const tier=(kind,...buttons)=>{
  const row=el('div','agent-tray-tier');row.dataset.tier=kind;row.append(...buttons);trayRows.append(row);return row;
 };
 const prompt=(label,q,kind)=>{
  const b=kind?trayButton(kind,label,'agent-quiz-prompt'):el('button','',label);b.type='button';
  b.onclick=()=>{input.value=q;input.dispatchEvent(new Event('input'));toggleShortcuts(false);};return b;
 };
 if(quiz){
  noteButton.hidden=!(tools?.noteSource&&notesUI);tier('note',noteButton).hidden=noteButton.hidden;
  tier('prompts',prompt('解释本题','详细解释本题答案与各选项。','explain'),prompt('知识拓展','结合本题整理相关知识点。','expand'));
  tier('attachments',attachFile,attachImage);
 }else tier('prompts',prompt('总结本章','总结本章核心知识和复习重点，给出相关节点。'),prompt('关联对比','找出本章不同主分支中有联系或容易混淆的知识点，比较异同并列出节点。'));
}paintShortcuts();
function setContext(next,nextTools){if(scene?.id!==next.id){closePhotoSheet(true,true);clearAttachment();clearQuote();retireNoteDraft();}pendingContext=null;scene=next;tools=nextTools;if(scene.kind==='quiz'){if(!title.querySelector('.quiz-ai-title-mark'))title.replaceChildren(el('span','quiz-ai-title-mark','AI'),el('span','quiz-ai-title-suffix',' 答疑'))}else title.textContent='知图 AI 助手';subtitleText.textContent=scene.label;input.placeholder=scene.kind==='quiz'?'问这道题，或拓展知识点…':'问知识点，或让我定位…';paintShortcuts();return true}

form.onsubmit=e=>{e.preventDefault();submit(input.value)};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit(input.value)}};
// A message's source is its stored turn context, never the visible ordinal.
function captureJumpState(){
 const rows=[...log.querySelectorAll('.map-agent-msg')],top=log.getBoundingClientRect().top;
 const anchor=rows.findIndex(row=>row.getBoundingClientRect().bottom>top);
 return {sessionId,scrollTop:log.scrollTop,anchor,offset:anchor>=0?rows[anchor].getBoundingClientRect().top-top:0,followLatest,draft:editedQuote?(parseEditedQuote(input.value)?.prompt||''):input.value};
}
function restoreJumpState(state){
 if(!state||!opened)return false;
 if(state.sessionId!==sessionId&&(!state.sessionId||sessions.some(s=>s.id===state.sessionId))){
  const prior=sessionId;sessionId=state.sessionId;
  if(saveSessions())restoreSession();else sessionId=prior;
 }
 if(sessionId!==state.sessionId)return false;
 syncComposer();
 input.value=state.draft||'';input.dispatchEvent(new Event('input'));
 followLatest=false;
 const paint=()=>{
  if(!opened||sessionId!==state.sessionId)return;
  if(state.followLatest){followLatest=true;log.scrollTop=log.scrollHeight;}
  else{
   const row=log.querySelectorAll('.map-agent-msg')[state.anchor];
   log.scrollTop=row?log.scrollTop+row.getBoundingClientRect().top-log.getBoundingClientRect().top-state.offset:state.scrollTop;
   followLatest=distance()<22;
  }
  jump.hidden=followLatest;
 };
 paint();requestAnimationFrame(paint);return true;
}
window.StudyHubChatActions?.bind(log,{selector:'.map-agent-msg',allowNativeSelection:true,resolve:b=>busy&&b===activeRun?.reply?null:({text:b.querySelector('.map-agent-copy')?.dataset.rawMessage||b.querySelector('.map-agent-copy')?.textContent||'',role:b.classList.contains('is-user')?'user':'assistant',context:messageContexts.get(b),canJump:scene?.kind==='quiz'&&!!adapter?.jumpQuestion}),onEdit:text=>{if(busy){nextRoundNotice('当前任务结束后可编辑重发');return;}input.value=text;input.dispatchEvent(new Event('input'));input.focus();input.setSelectionRange(text.length,text.length)},onJump:context=>adapter?.jumpQuestion(context,captureJumpState())});
selectionUI=window.StudyHubChatActions?.bindSelection(log,{toolbar:quoteToolbar,buttonQuote:quoteChoice,buttonCopy:quoteCopy,resolve:b=>replyOrigins.get(b),onQuote:setQuote,enabled:()=>opened&&!busy&&!historySheet&&!settingsSheet&&!readerSheet&&!photoSheet&&!effortOpen});
launch.onclick=()=>{try{if(window.parent!==window&&window.parent.StudyHubUnifiedAgent){window.parent.StudyHubUnifiedAgent.openMap(window);return}}catch(_){}if(opened)hide();else show()};close.onclick=()=>closeLayer();shade.onclick=()=>closeLayer();settings.onclick=showSettings;
const switchProvider=()=>{try{storageSet('studyhub_ai_provider',config().provider==='agnes'?'deepseek':'agnes');refresh();if(busy)nextRoundNotice()}catch(_){}};
if(window.StudyHubAiControls)window.StudyHubAiControls.bindProvider(provider,{tap:switchProvider,hold:showSettings});else provider.onclick=switchProvider;
function closeLayer(fromRoute=false){if(!opened)return false;if(photoSheet)closePhotoSheet(fromRoute);else if(readerSheet)closeReader();else if(historySheet)hideHistory(fromRoute);else if(settingsSheet)dismissSettings();else if(effortOpen)closeEffort();else if(shortcutsOpen)toggleShortcuts(false);else hide(fromRoute);return true}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();e.stopImmediatePropagation();if(selectionUI?.hasSelection())selectionUI.clear();else closeLayer()}},true);
window.addEventListener('resize',scheduleViewport,{passive:true});window.visualViewport?.addEventListener('resize',scheduleViewport,{passive:true});window.visualViewport?.addEventListener('scroll',scheduleViewport,{passive:true});
window.addEventListener('storage',refresh);window.addEventListener('pagehide',()=>{releaseQuizBackdrop();closePhotoSheet(true,true);clearAttachment();clearQuote();retireNoteDraft();if(activeRun){activeRun.turn.state='cancelled';activeRun.turn.failureMessage='已停止生成';persistOwnedRun(activeRun);activeRun.controller.abort();activeRun.trace?.dispose();window.StudyHubQuizAiStatus?.finish(activeRun.owner.turnId,false);activeRun=null;}generation++;busy=false;paintMode();syncComposer();provider.disabled=false;settings.disabled=false;historyButton.disabled=false});refresh();viewport();restoreSession();host.dataset.agentReady='true';
function closeOwnedLayer(kind){if(kind==='photos')closePhotoSheet(true);else if(kind==='reader')closeReader();else if(kind==='settings')dismissSettings();else if(kind==='history')hideHistory()}
window.StudyHubMapAgentUI=Object.freeze({isOpen:()=>opened,close:closeLayer,hide:()=>hide(true),show,setContext,offerContext,closeOwnedLayer,captureJumpState,restoreJumpState,isBusy:()=>busy});
})();
