"""Low-overhead timing probe: separate from physical recording and geometry inspection.
Run against both previous and current source using the same clean API35 WebView emulator.
"""
import argparse,importlib.util,pathlib,time,json,re,statistics
ap=argparse.ArgumentParser();ap.add_argument('--root');ap.add_argument('--label',required=True);ap.add_argument('--interactive',action='store_true');args=ap.parse_args()
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'));h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
if args.root:h.ROOT=pathlib.Path(args.root).resolve()
def stats(frames):
 dt=sorted(b-a for a,b in zip(frames,frames[1:]));assert len(dt)>=5,frames
 return {'count':len(dt),'median':round(statistics.median(dt),2),'p95':round(dt[min(len(dt)-1,int(.95*len(dt)))],2),'max':round(max(dt),2),'over50':sum(x>50 for x in dt)}
def measure(label,action,tail=1.0):
 # No per-frame DOM geometry reads, no uiautomator, no physical recording or screenshots.
 h.js("""(()=>{window.timingActive=true;window.timingFrames=[];window.timingLong=[];window.timingPO=null;try{window.timingPO=new PerformanceObserver(l=>timingLong.push(...l.getEntries().map(e=>e.duration)));timingPO.observe({entryTypes:['longtask']})}catch(_){};function f(t){if(!timingActive)return;timingFrames.push(t);requestAnimationFrame(f)}requestAnimationFrame(f)})()""")
 time.sleep(.1)
 action();time.sleep(tail)
 data=h.js('timingActive=false;timingPO?.disconnect();({frames:timingFrames,long:timingLong})')
 result={'scene':label,**stats(data['frames']),'long':data['long']}
 findings.append(result);print(args.label,json.dumps(result),flush=True)
def coord(sel):
 node=h.wait(h.physical_webview,'WebView bounds',60);left,top,right,bottom=map(int,re.findall(r'\d+',node['bounds']))
 x,y=h.js(f"""(()=>{{let r=document.querySelector({json.dumps(sel)}).getBoundingClientRect();return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]}})()""")
 return str(round(left+x)),str(round(top+y))
def touch(kind,x=None,y=None):
 h.cdp('Input.dispatchTouchEvent',{'type':kind,'touchPoints':([] if x is None else [{'x':x,'y':y,'id':1}])})
def run():
 original=h.cdp
 seed="""if(window.top===window&&location.origin==='https://c666249.github.io'){const sessions=Array.from({length:70},(_,i)=>({id:'time-'+i,title:'历史 '+i,updated:Date.now()-i*86400000,pinned:false,turns:[{question:'测量',answer:'正文',state:'done',references:[]}]}));localStorage.setItem('studyhub_agent_workspace_v1',JSON.stringify({version:1,active:'time-0',sessions,importedLegacy:true}));localStorage.setItem('studyhub_last_subject','管理学')}"""
 def seeded(method,params=None):
  if method=='Page.navigate':original('Page.addScriptToEvaluateOnNewDocument',{'source':seed})
  return original(method,params)
 h.cdp=seeded;h.connect();h.cdp=original;h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='home'&&ALL_QUESTIONS.length>0"),'home',150)
 h.js("startPractice({shuffle:false})");h.physical_tap('#quiz-c-dock .quiz-c-ai')
 h.wait(lambda:h.js("StudyHubMapAgentUI.isOpen()"),'AI panel');time.sleep(.8)
 h.js(r"""(()=>{const log=document.querySelector('.map-agent-log');for(let i=0;i<5;i++){const p=document.createElement('div');p.className='map-agent-msg is-ai';const b=document.createElement('div');b.className='map-agent-copy';StudyHubAgentRich.render(b,('稳定正文 '+i+' ').repeat(40)+'\n\n| 统计 | 公式 |\n|---|---|\n| 甲<br>乙 | $E(X)=np$ |\n\n'+String.raw`$\frac{\lambda^k}{k!}$`,true);p.append(b);log.append(p)}log.scrollTop=log.scrollHeight;})()""")
 time.sleep(.8)
 measure('idle',lambda:None,1.3)
 for i in range(3):
  x,y=coord('.map-agent-input');time.sleep(.4)
  measure('keyboard-open-'+str(i),lambda:h.adb('shell','input','tap',x,y),1.25)
  h.wait(h.keyboard_shown,'actual keyboard open',15);time.sleep(.5)
  measure('keyboard-close-'+str(i),lambda:h.adb('shell','input','keyevent','4'),1.25)
  h.wait(lambda:not h.keyboard_shown(),'actual keyboard close',15);time.sleep(.5)
 if args.interactive:
  w,x,y=h.js("(()=>{const r=document.querySelector('.map-agent-log').getBoundingClientRect(),p=document.querySelector('.map-agent-panel').getBoundingClientRect();return [Math.min(340,p.width*.82),r.x+35,r.y+r.height*.5]})()")
  def move(x,y,close=False):
   touch('touchStart',x,y)
   for f in [.12,.24,.36,.48,.60,.72,.84]:
    touch('touchMove',x+(-1 if close else 1)*w*f,y);time.sleep(.016)
   touch('touchEnd')
  for i in range(2):
   measure('sidebar-open-'+str(i),lambda:move(x,y),.65)
   h.wait(lambda:h.js("document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true'"),'drawer open')
   dx,dy=h.js("(()=>{const r=document.querySelector('.map-agent-history').getBoundingClientRect();return [r.x+r.width*.72,r.y+r.height*.65]})()")
   measure('sidebar-close-'+str(i),lambda:move(dx,dy,True),.65)
   h.wait(lambda:h.js("!document.querySelector('.map-agent-history')"),'drawer close')
  assert h.js("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).sessions.length===70")
findings=[]
try:run()
finally:
 (h.OUTPUT/(args.label+'-timing.json')).write_text(json.dumps(findings,indent=2))
 if h.ws:h.ws.close()
