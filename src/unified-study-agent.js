/* FMV-AGENT-WORKSPACE-001: one persistent top-level shell, two read-only context adapters. */
(()=>{
'use strict';
const api=window.StudyHubMapAgent;
let modal=null,agentLayer=null,quizOpenEpoch=0,quizChapterRequest=null,reopening=false,jumpPending=false;
const chapterCache=new Map();
const ui=()=>window.StudyHubMapAgentUI;
const links=()=>window.StudyHubKnowledgeLinks||{};
const question=()=>currentView==='quiz'?questionList[currentQuestionIndex]:null;
const text=x=>typeof x==='string'?x:Array.isArray(x)?x.join('、'):x==null?'':JSON.stringify(x);
function questionContext(q){
 return {id:q.id,subject:currentSubject,question:text(q.question),options:q.options,...(q.answerSource==='archived-paper'
  ?{archivedAnswer:q.answer,answerBasis:q.sourceNote+' 仅作历史试卷参考，不作为现行法结论',reviewNote:q.dispute?.body,optionAnalysis:q.optionAnalysis}
  :{answer:q.answer}),explanation:text(q.explanation),detail:text(q.detail)};
}
function questionRows(chapterId){
 if(!chapterId)return [];
 const [subject,chapter]=chapterId.split('/');const entry=knowledgeChapter(subject,chapter);
 if(!entry||(entry.s.bankSubject??entry.s.name)!==currentSubject)return [];
 return ALL_QUESTIONS.filter(q=>{const l=links()[q.id];return l?.subject===subject&&l.chapter===chapter}).slice(0,80).map(q=>({id:q.id,question:text(q.question).slice(0,350),node:links()[q.id].node}));
}
function noteQuestionSource(q,subject=currentSubject){
 if(!q||!window.StudyHubKnowledgeNotes)return null;
 const topic=subject===criminalTopicData?.bankSubject?criminalTopicById.get(criminalQuestionTopic.get(q.id)):
  subject===window.StudyHubPublicSecurityChapters?.bankSubject?publicSecurityTopicById.get(publicSecurityQuestionTopic.get(q.id)):null;
 const link=links()[q.id],entry=link?knowledgeChapter(link.subject,link.chapter):null;
 const matched=entry&&(entry.s.bankSubject??entry.s.name)===subject?entry:null;
 return window.StudyHubKnowledgeNotes.sourceFrom(q,{subject,
  chapterId:topic?(subject===criminalTopicData?.bankSubject?'criminal-topic-'+topic.id:topic.id):(matched?matched.s.id+'/'+matched.c.id:''),
  chapterTitle:topic?.label||matched?.c.title,topicTitle:matched?link.title:''});
}
// Exact read-only lookup for an explicitly referenced history turn; no route,
// practice index, active bank, or prior chat record is changed.
async function resolveNoteSource(context){
 if(!context||context.kind!=='quiz'||typeof context.subject!=='string'||typeof context.questionId!=='string')return null;
 const subject=context.subject,id=context.questionId;
 let bank;
 if(subject===currentSubject)bank=ALL_QUESTIONS;
 else if(SUBJECT_LIST.includes(subject)){
  bank=await loadBuiltInQuestions(subject);
  if(SUBJECT_DATA[subject])bank=SUBJECT_DATA[subject];
  if(subject==='行测'){if(!personalFigureLoaded){try{await loadPersonalFigureBank()}catch(_){}}bank=mergePersonalFigureBank(bank);}
 }else if(localBankCatalog.has(subject))bank=(await QuestionBank.get(localBankCatalog.get(subject).id))?.questions;
 const q=Array.isArray(bank)?bank.find(q=>q.id===id):null;
 return q?noteQuestionSource(q,subject):null;
}
function makeTools(chapter,scene,q){
 const base=api.createTools(chapter,()=>false),baseGet=base.get;
 const rows=questionRows(chapter.id),byId=new Map(rows.map(q=>['question:'+q.id,q]));
 if(q?.id)byId.set('question:'+q.id,{id:q.id,question:text(q.question).slice(0,350)});
 const source=noteQuestionSource(q);
 const get=id=>baseGet(id)||(byId.has(id)?{id,title:byId.get(id).question,pages:'',kind:'question'}:null);
 return {...base,get,...(source?{noteSource:source}:{}),context:JSON.stringify({scene:scene.kind,chapter:JSON.parse(base.context),currentQuestion:q?questionContext(q):null,relatedQuestions:[...byId].map(([ref,x])=>({ref,id:x.id,question:x.question,node:x.node}))}),focus:()=>false};
}
async function loadChapter(link,signal){
 if(!link)return null;
 const entry=knowledgeChapter(link.subject,link.chapter);if(!entry||(entry.s.bankSubject??entry.s.name)!==currentSubject)return null;
 const url=versionStudyUrl('/study-hub/mindmap/chapters/'+entry.s.id+'/'+entry.c.id+'/chapter.js');
 if(chapterCache.has(url))return chapterCache.get(url);
 const response=await fetch(url,{cache:'no-cache',signal});if(!response.ok)throw Error('chapter fetch');
 const source=(await response.text()).trim(),match=source.match(/^window\.KnowledgeChapter\s*=\s*(\{[\s\S]*\})\s*;?$/);
 if(!match)throw Error('chapter format');
 const chapter=JSON.parse(match[1]);if(chapter.id!==link.subject+'/'+link.chapter)throw Error('chapter identity');
 chapterCache.set(url,chapter);if(chapterCache.size>12)chapterCache.delete(chapterCache.keys().next().value);return chapter;
}
function backAgent(steps=1){
 if(typeof requestRouteBack==='function')return requestRouteBack(steps);
 if(steps===1)history.back();else history.go(-steps);
}
function cancelQuizChapter(){++quizOpenEpoch;quizChapterRequest?.abort();quizChapterRequest=null}
function routeClosed(){cancelQuizChapter();modal=null;agentLayer=null;aiChatOpen=false;ui()?.hide()}
function onLayerOpen(kind){
 if(!modal||!ui()?.isOpen()||(typeof routeBackPending!=='undefined'&&routeBackPending))return;
 const s=history.state;
 if(s?.studyHub!==routeToken||(s.modal!==modal&&s.modal!=='agent-child'))return;
 agentLayer=kind;
 if(s.modal===modal)history.pushState(routeState('agent-child'),'');
}
function onLayerClose(kind){
 if(agentLayer!==kind)return;
 agentLayer=null;
 // When one subpanel replaces another in the same frame, reuse its level.
 queueMicrotask(()=>{if(!agentLayer&&modal&&history.state?.modal==='agent-child')backAgent()});
}
function restoreParentLayer(parent){
 if(!modal||parent!==modal||!ui()?.isOpen())return false;
 const kind=agentLayer;agentLayer=null;
 if(kind)ui().closeOwnedLayer(kind);
 return true;
}
function onClose(){
 const kind=modal;aiChatOpen=false;
 // Keep the nested-map marker until popstate consumes the agent route.
 if(kind&&history.state?.modal===kind)backAgent();
 else if(kind&&history.state?.modal==='agent-child')backAgent(2);
 else modal=null;
}
function openScene(scene,chapter,q,origin,restore=false){
 if(!ui()||modal)return false;
 // Resume the running turn without replacing its scene or conversation.
 if(!ui().isBusy()&&!ui().setContext(scene,makeTools(chapter,scene,q)))return false;
 if(scene.kind==='map'){
  if(history.state?.modal!=='knowledge')return false;
  history.pushState(routeState('agent-map'),'');modal='agent-map';
 }else{
  if(restore){if(history.state?.modal!=='ai')return false;modal='ai';}
  else{if(history.state?.modal)return false;openRouteOverlay('ai');modal='ai';}
 }
 aiChatOpen=true;
 const host=document.querySelector('.is-hub-workspace');
 const enteringMap=scene.kind==='map'&&host&&!host.classList.contains('agent-map-mode');
 // On the first quiz-to-map handoff, park the hidden sheet before enabling motion.
 if(enteringMap)host.classList.add('agent-map-arming');
 host?.classList.toggle('agent-map-mode',scene.kind==='map');
 host?.classList.toggle('agent-dark',scene.kind==='map'?knowledgeOverlay?.shell.dataset.theme==='dark':currentTheme==='dark');
 ui().show(origin);
 if(q&&ui().isBusy())ui().offerContext(scene,makeTools(chapter,scene,q),true);
 return true;
}
function toggleQuiz(origin,restore=false){
 if(ui()?.isOpen()){ui().close();return}
 const q=question();if(!q)return;
 if(modal==='ai'&&routeBackPending){
  // A tap during the closing animation must not be swallowed by pending popstate.
  if(reopening)return;
  reopening=true;const expected=quizOpenEpoch;
  const reopen=()=>{clearTimeout(timeout);reopening=false;
   if(question()===q&&quizOpenEpoch===expected+1&&!ui()?.isOpen()&&!history.state?.modal)toggleQuiz(origin);
  };
  const timeout=setTimeout(()=>{window.removeEventListener('popstate',reopen);reopening=false},950);
  window.addEventListener('popstate',reopen,{once:true});
  return;
 }
 if(modal||(restore?history.state?.modal!=='ai':!!history.state?.modal))return false;
 const subject=currentSubject,qid=q.id,link=links()[qid],generation=++quizOpenEpoch;
 const fallback={id:'quiz/'+subject+'/'+qid,title:'当前题目',subject,data:{t:'当前题目',d:text(q.question)+'\n'+text(q.explanation)+'\n'+text(q.detail),c:[]}};
 const scene={kind:'quiz',id:'quiz:'+subject+':'+qid,questionId:qid,subject,chapterId:null,label:subject+' · 第 '+(currentQuestionIndex+1)+' 题'};
 // Opening the UI needs only the already loaded question; chapter data is optional.
 if(!openScene(scene,fallback,q,origin,restore))return false;
 if(!link)return true;
 const request=new AbortController();quizChapterRequest=request;
 const limit=setTimeout(()=>request.abort(),5000);
 loadChapter(link,request.signal).then(chapter=>{
  if(!chapter||request.signal.aborted||quizOpenEpoch!==generation||question()!==q||currentSubject!==subject||!ui()?.isOpen())return;
  const next={...scene,chapterId:chapter.id};
  ui().offerContext(next,makeTools(chapter,next,q));
 }).catch(()=>{/* Keep the loaded question usable even when enrichment fails. */}).finally(()=>{
  clearTimeout(limit);if(quizChapterRequest===request)quizChapterRequest=null;
 });
 return true;
}
function openMap(source){
 if(!knowledgeOverlay||knowledgeOverlay.frame.contentWindow!==source||!ui())return false;
 try{
  if(ui().isOpen()){ui().close();return true}
  if(modal)return true;
  if(ui().isBusy())return openScene({kind:'map'},null,null);
  const chapter=source.KnowledgeChapter;if(!chapter?.id||!chapter.data)return false;
  const [subject,id]=chapter.id.split('/'),entry=knowledgeChapter(subject,id);
  if(!entry||entry.c.title!==chapter.title)return false;
  return openScene({kind:'map',id:chapter.id,chapterId:chapter.id,subject:entry.s.bankSubject??entry.s.name,label:entry.s.name+' · '+chapter.title},chapter,null);
 }catch(_){return false}
}
function afterClose(action){
 if(modal&&history.state?.modal===modal){window.addEventListener('popstate',()=>action(),{once:true});return true}
 action();return true;
}
// Only stable subject/question IDs from the historical turn can be used.
async function jumpQuestion(context,state){
 if(!context||context.kind!=='quiz'||typeof context.subject!=='string'||!context.subject||typeof context.questionId!=='string'||!context.questionId)return '本条历史没有可用的题目定位信息';
 if(jumpPending)return '正在读取目标题目';
 if(modal!=='ai'||history.state?.modal!=='ai'||!ui()?.isOpen()||!question()||ui()?.isBusy())return '请先完成当前答疑，再尝试跳转';
 const sourceRoute=routeId,sourceSubject=currentSubject,sourceId=question().id,subject=context.subject,id=context.questionId;
 const valid=()=>routeId===sourceRoute&&currentSubject===sourceSubject&&question()?.id===sourceId&&modal==='ai'&&history.state?.modal==='ai'&&ui()?.isOpen()&&!ui()?.isBusy()&&ui()?.captureJumpState()?.sessionId===state?.sessionId;
 jumpPending=true;
 try{
  let bank,media=emptyMedia;
  if(subject===currentSubject){bank=[...ALL_QUESTIONS];media=activeBankMedia;}
  else if(SUBJECT_LIST.includes(subject)){
   bank=await loadBuiltInQuestions(subject);
   if(SUBJECT_DATA[subject])bank=SUBJECT_DATA[subject];
   if(subject==='行测'){if(!personalFigureLoaded){try{await loadPersonalFigureBank()}catch(_){}}bank=mergePersonalFigureBank(bank);}
  }else if(localBankCatalog.has(subject)){
   const local=await QuestionBank.get(localBankCatalog.get(subject).id);bank=local?.questions;media=local?.media||emptyMedia;
  }else return '原科目暂不可用，未执行跳转';
  if(!valid())return '当前页面已变化，未执行跳转';
  if(!Array.isArray(bank)||!bank.some(q=>q.id===id))return '原题目已不在题库中，未执行跳转';
  return openAgentHistoryQuestion(subject,bank,media,id,state)||'暂时无法定位此题';
 }catch(_){return '目标题库暂未加载成功，请稍后重试'}
 finally{jumpPending=false}
}
function openSavedNote(noteId,state){
 if(modal!=='ai'||history.state?.modal!=='ai'||!ui()?.isOpen()||!question()||ui()?.isBusy())return '请先完成当前答疑，再尝试查看笔记';
 return openAgentKnowledgeNote(noteId,state)||'暂时无法打开知识笔记';
}
function restoreQuestionJump(state){
 if(modal||history.state?.modal!=='ai'||currentView!=='quiz'||ui()?.isBusy())return false;
 if(!toggleQuiz(document.querySelector('.quiz-c-ai svg text'),true))return false;
 ui()?.restoreJumpState(state);
 return true;
}
function openReference(ref){
 if(!ref?.context||typeof ref.id!=='string'||typeof ref.title!=='string')return false;
 if(ref.id.startsWith('question:')){
  const id=ref.id.slice(9);
  if(ref.context.subject!==currentSubject||!ALL_QUESTIONS.some(q=>q.id===id))return false;
  // Reuse the current practice session when possible; otherwise use the existing
  // precise question-ID entry (which snapshots the originating route).
  const jump=()=>{const idx=questionList.findIndex(q=>q.id===id);if(currentView==='quiz'&&idx>=0){turnQuizQuestion(idx);return}startPractice({searchIds:id,startId:id})};
  if(knowledgeOverlay){afterClose(()=>{if(history.state?.modal==='knowledge'){window.addEventListener('popstate',jump,{once:true});closeRouteOverlay('knowledge')}});return true}
  return afterClose(jump);
 }
 const chapterId=ref.context.chapterId;if(!chapterId||!/^root(?:-\d+)*$/.test(ref.id))return false;
 const [s,c]=chapterId.split('/'),entry=knowledgeChapter(s,c);if(!entry)return false;
 if(knowledgeOverlay){
  const frame=knowledgeOverlay.frame.contentWindow;
  if(frame.KnowledgeChapter?.id!==chapterId)return false;
  const t=api.createTools(frame.KnowledgeChapter,()=>false).get(ref.id);if(t?.title!==ref.title)return false;
  return frame.StudyHubMapNavigation?.focus(ref.id)===true;
 }
 return afterClose(()=>openKnowledgeMap(entry,{node:ref.id,title:ref.title}));
}
window.StudyHubAgentHost=Object.freeze({onClose,openReference,jumpQuestion,openSavedNote,resolveNoteSource,onLayerOpen,onLayerClose});
window.StudyHubUnifiedAgent=Object.freeze({toggleQuiz,openMap,routeClosed,restoreParentLayer,restoreQuestionJump,isMapOpen:()=>modal==='agent-map'});
})();