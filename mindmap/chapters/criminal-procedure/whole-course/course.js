/* Detail routes belong to this overview; they do not change the generic graph engine. */
(()=>{
'use strict';
const cap=window.KnowledgeChapter,body=document.body;
const guide=document.getElementById('course-guide'),list=document.getElementById('course-routes');
const hint=document.getElementById('course-hint'),detail=document.getElementById('course-detail');
const back=document.getElementById('course-back'),header=document.getElementById('course-detail-title');
const view=document.getElementById('course-viewport'),waiting=document.getElementById('course-waiting');
const fallback=document.getElementById('course-fallback'),statusText=document.getElementById('course-waiting-text');
const searchStatus=document.getElementById('searchcount');
const launchTheme=()=>body.classList.contains('dark')?'dark':'light';
const original=new URLSearchParams(location.search);
const reader=original.get('hub')==='1'&&original.get('reader')==='1'&&window.parent!==window;
const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8m-7 0h7v7"/></svg>';
const byKey=new Map();
for(const refs of Object.values(cap.drillLinks))for(const ref of refs){
 if(!/^book-p\d{3}$/.test(ref.chapter)||!/^root(?:-\d+)*$/.test(ref.node))continue;
 byKey.set(ref.chapter+':'+ref.node,ref);
}
function drillUrl(ref,embed){
 const url=new URL('../../'+ref.chapter+'/v1/index.html',location.href);
 url.searchParams.set('node',ref.node);url.searchParams.set('title',ref.title);
 url.searchParams.set('theme',launchTheme());
 if(original.has('rev'))url.searchParams.set('rev',original.get('rev'));
 if(embed){url.searchParams.set('hub','1');url.searchParams.set('reader','1')}
 return url;
}
let shownSelection=null,record=null,origin=null,backPending=false;
function updateGuide(){
 guide.inert=body.classList.contains('map-immersive');
 if(shownSelection===selected)return;
 shownSelection=selected;
 const links=cap.drillLinks[selected]||[];
 list.replaceChildren();
 hint.textContent=selected&&index.get(selected)&&selected!=='root'
  ?'展开本主线后，点专题或知识点查看对应细图。'
  :'点开主线，再选专题或知识点直达细图。';
 for(const link of links){
   const ref=byKey.get(link.chapter+':'+link.node);
   if(!ref)continue;
   const a=document.createElement('a');a.className='course-route fmv-press fmv-clean-focus';a.href=drillUrl(ref);
   a.dataset.courseKey=ref.chapter+':'+ref.node;
   const label=ref.node==='root'?ref.chapterTitle:ref.title;
   a.title='打开'+ref.chapterTitle+(ref.node==='root'?'':' · '+ref.title);
   a.setAttribute('aria-label',a.title);
   const t=document.createElement('span');t.textContent=label;a.append(t);a.insertAdjacentHTML('beforeend',icon);list.append(a);
 }
 list.scrollLeft=0;
}
new MutationObserver(updateGuide).observe(searchStatus,{childList:true,characterData:true,subtree:true});
new MutationObserver(updateGuide).observe(body,{attributes:true,attributeFilter:['class']});
document.addEventListener('click',e=>{if(e.target.closest('.tile,#reset,#all,.results button'))updateGuide()});
updateGuide();

function insetChild(frame){
 const doc=frame?.contentDocument?.documentElement,root=document.documentElement;
 if(!doc||!root.hasAttribute('data-map-native-edge'))return;
 doc.dataset.mapNativeEdge='true';
 for(const side of ['left','top','right','bottom'])doc.style.setProperty('--map-safe-'+side,root.style.getPropertyValue('--map-safe-'+side));
}
new MutationObserver(()=>{if(record)insetChild(record.frame)}).observe(document.documentElement,{attributes:true,attributeFilter:['style','data-map-native-edge']});
window.studyHubRequestMapOrientation=function(source,landscape){
 if(record?.frame.contentWindow!==source||typeof landscape!=='boolean'||window.parent===window)return false;
 try{return window.parent.studyHubRequestMapOrientation?.(window,landscape)===true}catch(_){return false}
};
function retire(){
 if(record){clearTimeout(record.timer);record.frame.contentWindow?.StudyHubMapChrome?.releaseOrientation?.();record.frame.remove();record=null}
}
function present(ref){
 retire();backPending=false;back.disabled=false;
 detail.classList.remove('has-chapter');
 if(!detail.open)detail.showModal();
 header.textContent=ref.chapterTitle;
 const frame=document.createElement('iframe');frame.title=ref.chapterTitle+' · 知图';frame.allowFullscreen=true;
 waiting.hidden=false;fallback.hidden=true;fallback.href=drillUrl(ref,false);statusText.textContent='正在打开专题细图…';
 record={frame,ref,timer:setTimeout(()=>{statusText.textContent='细图尚未完成加载';fallback.hidden=false},8000)};
 frame.addEventListener('load',()=>insetChild(frame));
 frame.src=drillUrl(ref,true);view.append(frame);
 back.focus({preventScroll:true});
}
function unpresent(){
 retire();backPending=false;back.disabled=false;
 if(detail.open)detail.close();detail.classList.remove('has-chapter');
 if(origin?.isConnected)origin.focus({preventScroll:true});
 origin=null;
}
function returnToOverview(){
 if(backPending||!detail.open)return;
 if(!history.state?.courseDetail){unpresent();return}
 backPending=true;back.disabled=true;history.back();
}
list.addEventListener('click',e=>{
 const a=e.target.closest('a[data-course-key]');
 if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const ref=byKey.get(a.dataset.courseKey);
 if(!ref||typeof detail.showModal!=='function')return;
 // The detail lives in its own frame, leaving the existing map pan and expansions untouched.
 const url=new URL(location.href);url.hash='detail='+encodeURIComponent(a.dataset.courseKey);
 try{history.pushState({courseDetail:a.dataset.courseKey},'',url)}catch(_){return}
 e.preventDefault();origin=a;present(ref);
});
back.addEventListener('click',returnToOverview);
detail.addEventListener('cancel',e=>{e.preventDefault();returnToOverview()});
window.addEventListener('popstate',()=>{
 const ref=byKey.get(history.state?.courseDetail);
 if(ref)present(ref);else if(detail.open)unpresent();
});
window.addEventListener('message',e=>{
 if(!record||e.origin!==location.origin||e.source!==record.frame.contentWindow)return;
 const msg=e.data;
 if(msg?.type==='studyhub-map-ready'){
   clearTimeout(record.timer);
   detail.classList.add('has-chapter');insetChild(record.frame);
   const home=record.frame.contentDocument?.querySelector('.home-link');
   if(home){home.setAttribute('aria-label','返回全书总图');home.title='返回全书总图'}
   // Reuse the loaded chapter back button instead of showing two bars.
   // Wait for its resized canvas before revealing it.
   const shown=record;
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(shown!==record)return;
    shown.frame.classList.add('is-ready');waiting.hidden=true;
    if(document.documentElement.dataset.inputMode==='keyboard')home?.focus({preventScroll:true});
    else if(document.activeElement===back)detail.focus({preventScroll:true});
   }));
 }else if(msg?.type==='studyhub-map-back'){
   returnToOverview();
 }else if(msg?.type==='studyhub-map-theme'&&(msg.theme==='dark'||msg.theme==='light')){
   body.classList.toggle('dark',msg.theme==='dark');
 }else if(msg?.type==='criminal-reader-page'&&Number.isInteger(msg.page)&&msg.page>=1&&msg.page<=260){
   if(reader)window.parent.postMessage({type:'criminal-reader-page',page:msg.page},location.origin);
   else window.top.location.href='/pages/criminal-reader/?page='+msg.page;
 }
});
// Reload on a real nested history entry without falling back to a stale detail overlay.
const savedRef=byKey.get(history.state?.courseDetail);
if(savedRef)present(savedRef);
else if(/^#detail=/.test(location.hash)){
 try{const key=decodeURIComponent(location.hash.slice(8));const ref=byKey.get(key);if(ref){history.replaceState(null,'',location.pathname+location.search);history.pushState({courseDetail:key},'',location.pathname+location.search+'#detail='+encodeURIComponent(key));present(ref)}}catch(_){}
}
document.getElementById('read-source').onclick=()=>{
 const d=index.get(selected)||data;const page=Number(d.p.match(/\d+/)?.[0])+6;
 if(!Number.isInteger(page)||page<1||page>260)return;
 if(reader)window.parent.postMessage({type:'criminal-reader-page',page},location.origin);
 else location.href='/pages/criminal-reader/?page='+page;
};
})();
