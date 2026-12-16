/* FMV-AGENT-WORKSPACE-001: one persistent top-level shell, two read-only context adapters. */
(()=>{
'use strict';
const api=window.StudyHubMapAgent;
let modal=null,opening=false,agentLayer=null;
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
function makeTools(chapter,scene,q){
 const base=api.createTools(chapter,()=>false),baseGet=base.get;
 const rows=questionRows(chapter.id),byId=new Map(rows.map(q=>['question:'+q.id,q]));
 if(q?.id)byId.set('question:'+q.id,{id:q.id,question:text(q.question).slice(0,350)});
 const get=id=>baseGet(id)||(byId.has(id)?{id,title:byId.get(id).question,pages:'',kind:'question'}:null);
 return {...base,get,context:JSON.stringify({scene:scene.kind,chapter:JSON.parse(base.context),currentQuestion:q?questionContext(q):null,relatedQuestions:[...byId].map(([ref,x])=>({ref,id:x.id,question:x.question,node:x.node}))}),focus:()=>false};
}
async function loadChapter(link){
 if(!link)return null;
 const entry=knowledgeChapter(link.subject,link.chapter);if(!entry||(entry.s.bankSubject??entry.s.name)!==currentSubject)return null;
 const url=versionStudyUrl('/study-hub/mindmap/chapters/'+entry.s.id+'/'+entry.c.id+'/chapter.js');
 const response=await fetch(url,{cache:'no-cache'});if(!response.ok)throw Error('chapter fetch');
 const source=(await response.text()).trim(),match=source.match(/^window\.KnowledgeChapter\s*=\s*(\{[\s\S]*\})\s*;?$/);
 if(!match)throw Error('chapter format');
 const chapter=JSON.parse(match[1]);if(chapter.id!==link.subject+'/'+link.chapter)throw Error('chapter identity');return chapter;
}
function backAgent(steps=1){
 if(typeof requestRouteBack==='function')return requestRouteBack(steps);
 if(steps===1)history.back();else history.go(-steps);
}
function routeClosed(){modal=null;agentLayer=null;aiChatOpen=false;ui()?.hide()}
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
function openScene(scene,chapter,q,origin){
 if(!ui()||modal)return false;
 // Resume the running turn without replacing its scene or conversation.
 if(!ui().isBusy()&&!ui().setContext(scene,makeTools(chapter,scene,q)))return false;
 if(scene.kind==='map'){
  if(history.state?.modal!=='knowledge')return false;
  history.pushState(routeState('agent-map'),'');modal='agent-map';
 }else{
  if(history.state?.modal)return false;
  openRouteOverlay('ai');modal='ai';
 }
 aiChatOpen=true;
 const host=document.querySelector('.is-hub-workspace');
 const enteringMap=scene.kind==='map'&&host&&!host.classList.contains('agent-map-mode');
 // On the first quiz-to-map handoff, park the hidden sheet before enabling motion.
 if(enteringMap)host.classList.add('agent-map-arming');
 host?.classList.toggle('agent-map-mode',scene.kind==='map');
 host?.classList.toggle('agent-dark',scene.kind==='map'?knowledgeOverlay?.shell.dataset.theme==='dark':currentTheme==='dark');
 ui().show(origin);return true;
}
async function toggleQuiz(origin){
 if(ui()?.isOpen()){ui().close();return}
 if(opening||modal)return;
 const q=question();if(!q)return;
 if(ui()?.isBusy()){openScene({kind:'quiz'},null,null,origin);return;}const qid=q.id,subject=currentSubject;opening=true;
 try{
  const link=links()[qid];let chapter=null;
  try{chapter=await loadChapter(link)}catch(_){}
  if(question()!==q||currentSubject!==subject||history.state?.modal)return;
  if(!chapter)chapter={id:'quiz/'+subject+'/'+qid,title:'当前题目',subject,data:{t:'当前题目',d:text(q.question)+'\n'+text(q.explanation)+'\n'+text(q.detail),c:[]}};
  const scene={kind:'quiz',id:'quiz:'+subject+':'+qid,questionId:qid,subject,chapterId:chapter.id.startsWith('quiz/')?null:chapter.id,label:subject+' · 第 '+(currentQuestionIndex+1)+' 题'};
  openScene(scene,chapter,q,origin);
 }finally{opening=false}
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
window.StudyHubAgentHost=Object.freeze({onClose,openReference,onLayerOpen,onLayerClose});
window.StudyHubUnifiedAgent=Object.freeze({toggleQuiz,openMap,routeClosed,restoreParentLayer,isMapOpen:()=>modal==='agent-map'});
})();