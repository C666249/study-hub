"""Actual Android WebView input dispatch, interactive drawer and menu reveal."""
import importlib.util,pathlib,time,json
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'))
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def touch(kind,x=None,y=None):
 h.cdp('Input.dispatchTouchEvent',{'type':kind,'touchPoints':([] if x is None else [{'x':x,'y':y,'id':1}])})
def px():return h.js("document.querySelector('.map-agent-history')?.getBoundingClientRect().left-document.querySelector('.map-agent-panel').getBoundingClientRect().left")
def run():
 # Seed synchronously at the initial intercepted production-origin navigation.
 # Avoid Page.reload while Android's WebView is still processing startup.
 original=h.cdp
 seed="""if(window.top===window&&location.origin==='https://c666249.github.io'){const sessions=Array.from({length:70},(_,i)=>({id:'fixture-'+i,title:'测试历史 '+i,updated:Date.now()-i*86400000,pinned:false,turns:[{question:'演示问题',answer:'演示内容',state:'done',references:[]}]}));localStorage.setItem('studyhub_agent_workspace_v1',JSON.stringify({version:1,active:'fixture-0',sessions,importedLegacy:true}));localStorage.setItem('studyhub_last_subject','管理学')}"""
 def seeded_cdp(method,params=None):
  if method=='Page.navigate':
   original('Page.addScriptToEvaluateOnNewDocument',{'source':seed})
  return original(method,params)
 h.cdp=seeded_cdp
 h.connect()
 h.cdp=original
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='home'&&ALL_QUESTIONS.length>0"),'home',150)
 print('seeded',h.js("({subject:currentSubject,questions:ALL_QUESTIONS.length,sessions:JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1'))?.sessions?.length})"),flush=True)
 assert h.js("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).sessions.length===70")
 h.js("startPractice({shuffle:false})")
 h.wait(h.physical_webview,'Android WebView',60);h.physical_tap('#quiz-c-dock .quiz-c-ai')
 h.wait(lambda:h.js("StudyHubMapAgentUI.isOpen()"),'AI panel');time.sleep(.8)
 w,x,y=h.js("(()=>{const r=document.querySelector('.map-agent-log').getBoundingClientRect(),p=document.querySelector('.map-agent-panel').getBoundingClientRect();return [Math.min(340,p.width*.82),r.x+35,r.y+r.height*.5]})()")
 touch('touchStart',x,y);touch('touchMove',x+w*.5,y);time.sleep(.15);assert abs(px()+w*.5)<6
 assert h.js("document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='false'&&!document.querySelector('.map-agent-log').inert");h.shot('android-history-half-open')
 touch('touchMove',x+18,y);time.sleep(.15);touch('touchEnd');h.wait(lambda:h.js("!document.querySelector('.map-agent-history')"),'open reverse cancel')
 touch('touchStart',x,y);touch('touchMove',x+w*.7,y);time.sleep(.15);touch('touchEnd');h.wait(lambda:h.js("document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true'"),'open commit');time.sleep(.4);assert abs(px())<3
 initial=h.js("(()=>{const l=document.querySelector('.agent-session-list');l.scrollTop=l.scrollHeight;return l.scrollTop})()")
 h.tap('.nexa-history-wrap:last-child .nexa-history-more');time.sleep(.5)
 assert h.js("(()=>{const l=document.querySelector('.agent-session-list'),m=document.querySelector('.nexa-history-wrap:last-child .nexa-history-manage');return !!m&&m.querySelectorAll('button').length===3&&m.getBoundingClientRect().bottom<=l.getBoundingClientRect().bottom+1&&l.scrollTop>"+str(initial)+"})()")
 h.shot('android-history-last-menu')
 h.tap('.nexa-history-wrap:last-child .nexa-history-more');time.sleep(.4)
 x,y=h.js("(()=>{const r=document.querySelector('.map-agent-history').getBoundingClientRect();return [r.x+r.width*.72,r.y+r.height*.65]})()")
 touch('touchStart',x,y);touch('touchMove',x-w*.5,y);time.sleep(.15);assert abs(px()+w*.5)<6;h.shot('android-history-half-close')
 touch('touchMove',x-18,y);time.sleep(.15);touch('touchEnd');time.sleep(.4);assert abs(px())<3
 touch('touchStart',x,y);touch('touchMove',x-w*.7,y);time.sleep(.15);touch('touchEnd');h.wait(lambda:h.js("!document.querySelector('.map-agent-history')&&!document.querySelector('.map-agent-log').inert"),'close commit')
 assert h.js("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).sessions.length===70")
 print('PASS: Android WebView real touch input, half-progress, reverse cancellation and commit both directions, full last-row action menu, original history retained',flush=True)
try: run()
finally:
 (h.OUTPUT/'history-resources.json').write_text(json.dumps(h.EVENTS,ensure_ascii=False,indent=2))
 if h.ws:h.ws.close()
