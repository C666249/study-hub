// Native-only chrome appearance; original subject material remains untouched.
const studyNative=/\bStudyHubAndroid\//.test(navigator.userAgent);
if(studyNative)document.documentElement.classList.add('studyhub-native');
function syncStudyNativeChrome(theme,page){
 if(!studyNative)return;
 const dark=theme==='dark',quiz=page==='quiz';
 try{
   if(typeof window.StudyHubChrome?.setPalette==='function')window.StudyHubChrome.setPalette(theme==='ice'?1:dark?2:0,quiz);
   else if(typeof window.StudyHubChrome?.setPage==='function')window.StudyHubChrome.setPage(dark,quiz);
   else window.StudyHubChrome?.setDark(dark);
 }catch(e){console.warn('Native appearance unavailable',e);}
}
