/* Chrome only: never modifies node data, layout engine, colors or pan/zoom ownership. */
(function(){
'use strict';
const body=document.body,chrome=document.querySelector('.map-chrome'),stage=document.getElementById('stage'),searchbar=document.querySelector('.searchbar'),query=document.getElementById('query'),hud=document.querySelector('.hud'),toggle=document.getElementById('map-search-toggle');
if(!chrome||!stage||!searchbar||!query||!hud||!toggle)return;
const landscape=matchMedia('(orientation:landscape)');
let immersive=false,drawer=false;
const rotate=document.createElement('button');
rotate.type='button';rotate.className='fmv-press map-rotate-toggle';rotate.id='map-rotate-toggle';
rotate.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 10V6m0 0 3 3M3 6a10 10 0 0 1 17 2m1 6v4m0 0-3-3m3 3a10 10 0 0 1-17-2"/></svg>';
hud.append(rotate);
let ownFullscreen=false,browserLocked=false,rotating=false,noticeTimer=0;
function rotationNotice(message){document.querySelector('.map-orientation-notice')?.remove();const n=document.createElement('div');n.className='map-orientation-notice';n.setAttribute('role','status');n.textContent=message;body.append(n);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.remove(),3000)}
function orientationLabel(){const name=landscape.matches?'切换竖屏':'切换横屏';rotate.title=name;rotate.setAttribute('aria-label',name)}
async function releaseOrientation(){
 if(browserLocked){try{screen.orientation?.unlock()}catch(_){}browserLocked=false}
 if(ownFullscreen){ownFullscreen=false;try{if(document.fullscreenElement)await document.exitFullscreen()}catch(_){}}
}
rotate.onclick=async()=>{
 if(rotating)return;const target=!landscape.matches;
 try{
  // Parent verifies this is the live chapter, and only the Android shell changes Activity orientation.
  if(window.parent!==window&&window.parent.studyHubRequestMapOrientation?.(window,target)){
   rotating=true;rotate.setAttribute('aria-busy','true');
   setTimeout(()=>{rotating=false;rotate.removeAttribute('aria-busy');orientationLabel()},700);return;
  }
 }catch(_){}
 if(/\bStudyHubAndroid\//.test(navigator.userAgent)){rotationNotice('请更新至 Study Hub 1.2.8 或以上以使用一键旋转');return}
 if(typeof screen.orientation?.lock!=='function'){rotationNotice('当前浏览器不支持网页锁定方向，请手动旋转设备');return}
 rotating=true;rotate.setAttribute('aria-busy','true');
 try{
  if(!document.fullscreenElement&&target&&document.documentElement.requestFullscreen&&document.fullscreenEnabled){
   await document.documentElement.requestFullscreen();ownFullscreen=true;
  }
  await screen.orientation.lock(target?'landscape':'portrait');browserLocked=true;
  if(!target&&ownFullscreen)await releaseOrientation();
 }catch(_){await releaseOrientation();rotationNotice('当前浏览器不允许锁定方向，请手动旋转设备')}
 finally{rotating=false;rotate.removeAttribute('aria-busy');orientationLabel()}
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&ownFullscreen){ownFullscreen=false;if(browserLocked){try{screen.orientation?.unlock()}catch(_){}browserLocked=false}}});
window.addEventListener('pagehide',releaseOrientation);
orientationLabel();
function sync(){
 body.classList.toggle('map-immersive',immersive);
 body.classList.toggle('map-search-open',landscape.matches&&drawer&&!immersive);
 chrome.inert=immersive;hud.inert=immersive;
 searchbar.inert=immersive||(landscape.matches&&!drawer);
 toggle.setAttribute('aria-expanded',String(landscape.matches&&drawer&&!immersive));
 const launcher=document.querySelector('.map-agent-launch');if(launcher)launcher.inert=immersive;
}
function setDrawer(value,focus=false){
 drawer=!!value&&landscape.matches&&!immersive;
 if(!drawer&&landscape.matches&&searchbar.contains(document.activeElement))document.activeElement.blur();
 sync();if(drawer&&focus)query.focus({preventScroll:true});
}
function setImmersive(value){
 immersive=!!value;
 if(immersive){drawer=false;if(chrome.contains(document.activeElement))document.activeElement.blur()}
 sync();
}
toggle.onclick=()=>setDrawer(!drawer,true);
searchbar.addEventListener('click',e=>{if(landscape.matches&&e.target.closest('#results button'))setDrawer(false)});
query.addEventListener('keydown',e=>{if(e.key==='Enter'&&landscape.matches&&document.getElementById('results').hidden)setDrawer(false)});
landscape.addEventListener('change',()=>{drawer=false;orientationLabel();sync()});
document.addEventListener('pointerdown',e=>{if(drawer&&!e.target.closest('.searchbar,#map-search-toggle')&&!stage.contains(e.target))setDrawer(false)});
const pressed=new Set();let candidate=null;
const blank=e=>stage.contains(e.target)&&!e.target.closest('.tile,.hud,button,a,input,textarea,[contenteditable=true],.map-agent-host');
stage.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;pressed.add(e.pointerId);
 if(pressed.size!==1||!blank(e)||!e.isPrimary){candidate=null;return}
 candidate={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
},true);
window.addEventListener('pointerdown',e=>{if(candidate&&e.pointerId!==candidate.id)candidate=null},true);
window.addEventListener('pointermove',e=>{if(candidate&&e.pointerId===candidate.id&&Math.hypot(e.clientX-candidate.x,e.clientY-candidate.y)>7)candidate=null},true);
window.addEventListener('pointercancel',e=>{pressed.delete(e.pointerId);candidate=null},true);
window.addEventListener('pointerup',e=>{
 pressed.delete(e.pointerId);
 const c=candidate;candidate=null;
 if(!c||c.id!==e.pointerId||pressed.size||performance.now()-c.time>500||Math.hypot(e.clientX-c.x,e.clientY-c.y)>7||!blank(e))return;
 if(window.StudyHubMapAgentUI?.isOpen()){window.StudyHubMapAgentUI.close();return}
 setImmersive(!immersive);
},true);
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(window.StudyHubMapAgentUI?.isOpen())return;if(drawer)setDrawer(false);else if(immersive)setImmersive(false)});
window.StudyHubMapChrome=Object.freeze({isImmersive:()=>immersive,releaseOrientation,close:()=>{if(drawer){setDrawer(false);return true}if(immersive){setImmersive(false);return true}return false}});
sync();
})();
