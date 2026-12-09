/* Chrome only: never modifies node data, layout engine, colors or pan/zoom ownership. */
(function(){
'use strict';
const body=document.body,chrome=document.querySelector('.map-chrome'),stage=document.getElementById('stage'),searchbar=document.querySelector('.searchbar'),query=document.getElementById('query'),hud=document.querySelector('.hud'),toggle=document.getElementById('map-search-toggle');
if(!chrome||!stage||!searchbar||!query||!hud||!toggle)return;
const landscape=matchMedia('(orientation:landscape)');
let immersive=false,drawer=false;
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
landscape.addEventListener('change',()=>{drawer=false;sync()});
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
window.StudyHubMapChrome=Object.freeze({isImmersive:()=>immersive,close:()=>{if(drawer){setDrawer(false);return true}if(immersive){setImmersive(false);return true}return false}});
sync();
})();
