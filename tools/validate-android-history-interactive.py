"""Actual Android WebView input dispatch, interactive drawer and menu reveal."""
import importlib.util,pathlib,time,json,subprocess,statistics
from PIL import Image,ImageStat,ImageChops
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'))
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def touch(kind,x=None,y=None):
 h.cdp('Input.dispatchTouchEvent',{'type':kind,'touchPoints':([] if x is None else [{'x':x,'y':y,'id':1}])})
def px():return h.js("document.querySelector('.map-agent-history')?.getBoundingClientRect().left-document.querySelector('.map-agent-panel').getBoundingClientRect().left")
def begin_record():
 path='/sdcard/history-motion-qa.mp4';h.adb('shell','rm','-f',path)
 process=subprocess.Popen(['adb','shell','screenrecord','--time-limit','15','--bit-rate','6000000',path],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.45)
 h.js("""(()=>{const q=document.querySelector('#quiz-question-card'),c=document.querySelector('.agent-composer-capsule'),p=document.querySelector('.map-agent-panel');window.historyFrames=[];window.historyRecording=true;window.historyMutations=0;window.historyObserver=new MutationObserver(r=>historyMutations+=r.length);historyObserver.observe(q,{subtree:true,childList:true,attributes:true});function f(t){if(!historyRecording)return;const r=q.getBoundingClientRect(),cr=c.getBoundingClientRect();historyFrames.push({t,y:r.y,h:r.height,cx:cr.x,cy:cr.y,cw:cr.width,ch:cr.height,scroll:scrollY,opacity:getComputedStyle(p).opacity,same:q===document.querySelector('#quiz-question-card')});requestAnimationFrame(f)}requestAnimationFrame(f)})()""")
 return process,path
def finish_record(record,check=True):
 frames=h.js('historyRecording=false;historyObserver.disconnect();({frames:historyFrames,mutations:historyMutations})')
 proc,path=record
 try:h.adb('shell','pkill','-2','screenrecord')
 except subprocess.CalledProcessError:pass
 try:proc.communicate(timeout=20)
 except subprocess.TimeoutExpired:proc.kill();proc.communicate()
 video=h.OUTPUT/'history-motion.mp4';h.adb('pull',path,str(video));assert video.stat().st_size>5000
 pix=h.OUTPUT/'history-pixels';pix.mkdir(exist_ok=True)
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(video),'-vf','fps=20,scale=360:-1',str(pix/'%04d.png')],check=True)
 stats=[];prev=None
 for f in sorted(pix.glob('*.png')):
  with Image.open(f) as im:
   rgb=im.convert('RGB');content=rgb.crop((18,55,rgb.width-18,int(rgb.height*.7)))
   # Top quiz strip stays outside the history sheet; ignore system clock/status bar.
   top=rgb.crop((20,int(rgb.height*.09),rgb.width-20,int(rgb.height*.16)))
   stats.append({'frame':f.name,'variation':max(ImageStat.Stat(content).stddev),'topDelta':0 if prev is None else max(ImageStat.Stat(ImageChops.difference(top,prev)).mean)})
   prev=top.copy()
 fs=frames['frames'];dt=sorted(b['t']-a['t'] for a,b in zip(fs,fs[1:]));frame_stats={'count':len(fs),'p95':round(dt[min(len(dt)-1,int(.95*len(dt)))],2),'median':round(statistics.median(dt),2),'max':round(max(dt),2)} if dt else {}
 (h.OUTPUT/'history-motion-evidence.json').write_text(json.dumps({'frames':frames,'pixels':stats,'frameStats':frame_stats},indent=2))
 if check:
  assert len(fs)>=30 and len(stats)>=20 and frames['mutations']==0
  assert all(f['same'] and f['opacity']=='1' for f in fs)
  for prop in ['y','h','cx','cy','cw','ch','scroll']:assert max(f[prop] for f in fs)-min(f[prop] for f in fs)<2,(prop,fs[0],fs[-1])
  assert all(r['variation']>3 for r in stats)
  assert max(r['topDelta'] for r in stats)<12,stats
  print('Android HISTORY PERFORMANCE',frame_stats,'physical samples',len(stats),'top pixel max delta',max(r['topDelta'] for r in stats),'background mutations',frames['mutations'],flush=True)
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
 record=begin_record()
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
 finish_record(record)
 print('PASS: Android WebView real touch input, half-progress, reverse cancellation and commit both directions, full last-row action menu, original history retained',flush=True)
try: run()
finally:
 (h.OUTPUT/'history-resources.json').write_text(json.dumps(h.EVENTS,ensure_ascii=False,indent=2))
 if h.ws:h.ws.close()
