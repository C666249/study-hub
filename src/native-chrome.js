// Native-only chrome appearance; original subject material remains untouched.
const studyNative=/\bStudyHubAndroid\//.test(navigator.userAgent);
if(studyNative)document.documentElement.classList.add('studyhub-native');
// Real native safe bounds (CSS px), used by the map only. Old APKs safely ignore map mode.
let studyMapInsets=null;
function applyStudyMapInsets(frame){
 if(!studyMapInsets||!frame)return;
 try{const root=frame.contentDocument?.documentElement;if(root){root.dataset.mapNativeEdge='true';for(const [name,value] of Object.entries(studyMapInsets))root.style.setProperty('--map-safe-'+name,value+'px')}}catch(_){}
}
window.studyHubApplyMapInsets=function(left,top,right,bottom){
 const vals=[left,top,right,bottom];if(vals.some(v=>!Number.isFinite(v)||v<0||v>1000))return;
 studyMapInsets={left,top,right,bottom};
 const shell=document.getElementById('knowledge-overlay');if(!shell||shell.inert)return;
 for(const [name,value] of Object.entries(studyMapInsets))shell.style.setProperty('--map-safe-'+name,value+'px');
 applyStudyMapInsets(shell.querySelector('iframe'));
};
function syncStudyNativeChrome(theme,page,map=false){
 if(!studyNative)return;
 const dark=theme==='dark',quiz=page==='quiz';
 try{
   window.StudyHubChrome?.setMapEdgeToEdge?.(map===true);
   if(typeof window.StudyHubChrome?.setPalette==='function')window.StudyHubChrome.setPalette(theme==='ice'?1:dark?2:0,quiz);
   else if(typeof window.StudyHubChrome?.setPage==='function')window.StudyHubChrome.setPage(dark,quiz);
   else window.StudyHubChrome?.setDark(dark);
 }catch(e){console.warn('Native appearance unavailable',e);}
}

// Called synchronously by the current same-origin chapter iframe on a real button tap.
window.studyHubRequestMapOrientation=function(source,landscape){
 if(typeof landscape!=='boolean'||!studyNative||typeof window.StudyHubChrome?.setMapLandscape!=='function')return false;
 const shell=document.getElementById('knowledge-overlay');
 if(!shell||shell.inert||shell.querySelector('iframe')?.contentWindow!==source)return false;
 try{window.StudyHubChrome.setMapLandscape(landscape);return true}catch(_){return false}
};
