"""Release gate: real touch and RAF timing, background continuity, long rich streams.
Synthetic content only. CI timing is a regression signal, not physical phone FPS.
"""
import argparse,http.server,json,pathlib,threading,time,statistics
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-motion-quality');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,p):
  p=unquote(urlsplit(p).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
key='studyhub_agent_workspace_v1'
sessions=[{'id':f'perf-{i}','title':f'会话 {i}','updated':int(time.time()*1000)-i*86400000,'pinned':False,'turns':[{'question':'测试','answer':'稳定正文。','state':'done','references':[]}]} for i in range(70)]
seed={'version':1,'active':'perf-0','sessions':sessions,'importedLegacy':True}
def metrics(vals):
 vals=sorted(vals);return {'count':len(vals),'median':round(statistics.median(vals),2),'p95':round(vals[min(len(vals)-1,int(len(vals)*.95))],2),'max':round(max(vals),2),'over50':sum(v>50 for v in vals)}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'dark'),(390,'ice')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
  page.set_default_timeout(20000)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script('localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_theme",'+json.dumps(theme)+');localStorage.setItem('+json.dumps(key)+','+json.dumps(json.dumps(seed,ensure_ascii=False))+');')
  page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  page.evaluate("startPractice({shuffle:false})");page.locator('#quiz-c-dock .quiz-c-ai').tap();page.wait_for_function('StudyHubMapAgentUI.isOpen()');page.wait_for_timeout(650)
  drawer=page.locator('.map-agent-history');cdp=page.context.new_cdp_session(page)
  def touch(kind,x=None,y=None):
   cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':([] if x is None else [{'x':x,'y':y,'id':1}])})
  def position():
   return page.evaluate("(()=>{const d=document.querySelector('.map-agent-history');return d?d.getBoundingClientRect().left-d.closest('.map-agent-panel').getBoundingClientRect().left:null})()")
  page.evaluate("""()=>{const q=document.querySelector('#quiz-question-card'),p=document.querySelector('.map-agent-panel'),c=document.querySelector('.agent-composer-capsule');window.motionQA={frames:[],mutations:0,active:true,long:[],q,p,c};motionQA.obs=new MutationObserver(r=>motionQA.mutations+=r.length);motionQA.obs.observe(q,{subtree:true,childList:true,attributes:true});try{motionQA.po=new PerformanceObserver(l=>motionQA.long.push(...l.getEntries().map(e=>e.duration)));motionQA.po.observe({entryTypes:['longtask']})}catch(_){};const tick=t=>{if(!motionQA.active)return;const rect=q.getBoundingClientRect(),cap=c.getBoundingClientRect(),dr=document.querySelector('.map-agent-history');motionQA.frames.push({t,y:rect.y,h:rect.height,cx:cap.x,cy:cap.y,cw:cap.width,ch:cap.height,opacity:getComputedStyle(p).opacity,scroll:scrollY,drawer:dr?dr.getBoundingClientRect().x:null,same:q===document.querySelector('#quiz-question-card')});requestAnimationFrame(tick)};requestAnimationFrame(tick)}""")
  log=page.locator('.map-agent-log').bounding_box();x=35;y=log['y']+log['height']*.48;travel=min(340,page.locator('.map-agent-panel').bounding_box()['width']*.82)
  errors=[];ack_times=[]
  # CDP may acknowledge dispatch one frame before delivering the coalesced move.
  # Compare geometry to the actual delivered pointer sample, not a queued input.
  page.evaluate("""()=>{window.qaPointer=null;document.addEventListener('pointermove',e=>{if(e.isPrimary&&e.pointerType==='touch')window.qaPointer={x:e.clientX,y:e.clientY,t:performance.now()}},{capture:true,passive:true})}""")
  def moved(target_x,target_y):
   started=time.monotonic()
   touch('touchMove',target_x,target_y)
   page.wait_for_function("(x)=>qaPointer&&Math.abs(qaPointer.x-x)<2.5",arg=target_x,timeout=1000)
   # One actual animation frame after pointer event ownership, independent of the desired drawer coordinate.
   page.evaluate('()=>new Promise(requestAnimationFrame)')
   ack_times.append((time.monotonic()-started)*1000)
   return position()
  touch('touchStart',x,y)
  for fraction in [.10,.18,.26,.34,.42,.50,.60,.50,.40,.30,.20,.08]:
   actual=moved(x+travel*fraction,y)
   assert actual is not None
   errors.append(abs(actual+travel*(1-fraction)))
  touch('touchEnd');page.wait_for_function("!document.querySelector('.map-agent-history')")
  touch('touchStart',x,y)
  for fraction in [.15,.25,.35,.45,.55,.65,.75]:
   actual=moved(x+travel*fraction,y);errors.append(abs(actual+travel*(1-fraction)))
  touch('touchEnd');page.wait_for_function("document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true'");page.wait_for_timeout(380)
  assert abs(position())<3
  listbox=drawer.locator('.agent-session-list');listbox.evaluate('e=>e.scrollTop=e.scrollHeight')
  row=drawer.locator('.nexa-history-wrap').last;row.locator('.nexa-history-more').tap();page.wait_for_timeout(500)
  assert row.locator('.nexa-history-manage').evaluate('e=>e.getBoundingClientRect().bottom<=e.closest(".agent-session-list").getBoundingClientRect().bottom+1')
  row.locator('.nexa-history-more').tap();page.wait_for_timeout(360)
  bounds=drawer.bounding_box();x=bounds['x']+travel*.70;y=bounds['y']+bounds['height']*.65
  touch('touchStart',x,y)
  for fraction in [.10,.20,.30,.40,.50,.60,.70]:
   actual=moved(x-travel*fraction,y);errors.append(abs(actual+travel*fraction))
  touch('touchEnd');page.wait_for_function("!document.querySelector('.map-agent-history')");page.wait_for_timeout(100)
  frame=page.evaluate("()=>{motionQA.active=false;motionQA.obs.disconnect();motionQA.po?.disconnect();return {frames:motionQA.frames,mutations:motionQA.mutations,long:motionQA.long}}")
  frames=frame['frames'];deltas=[b['t']-a['t'] for a,b in zip(frames,frames[1:])]
  assert len(frames)>45 and all(f['same'] and f['opacity']=='1' for f in frames)
  assert frame['mutations']==0,frame['mutations']
  for prop in ['y','h','cx','cy','cw','ch','scroll']:
   assert max(f[prop] for f in frames)-min(f[prop] for f in frames)<2,(prop,frames[0],frames[-1])
  assert max(errors)<8,errors
  ack=metrics(ack_times);assert ack['p95']<120 and ack['max']<250,ack
  raf=metrics(deltas)
  # Generous CI ceiling: report timing and fail severe visible stalls, not a hard FPS claim.
  assert raf['p95']<60 and raf['max']<200,(width,raf)
  assert not any(v>180 for v in frame['long']),frame['long']
  # Real rendered long history/stream, no model request: 12 tables, 36 formulas, 72 chunks.
  report=page.evaluate(r"""async()=>{const log=document.querySelector('.map-agent-log'),body=document.createElement('div');body.className='map-agent-copy';log.append(body);
  const renderer=StudyHubAgentRich,first='固定首段。\n\n';renderer.render(body,first,true);const anchor=body.firstChild;let raw=first,stats=[],frames=[],same=true;let previous=performance.now();
  for(let i=0;i<12;i++){const chunks=['## 第'+(i+1)+'段\n','公式 $E(X)=np$；',String.raw`方差 $np(1-p)$`+'。\n\n','| 名称 | 表达式 |\n|---|---|\n','| 泊松<br>分布 | '+String.raw`$\frac{\lambda^k e^{-\lambda}}{k!}$`+' |\n','\n'];for(const chunk of chunks){raw+=chunk;await new Promise(requestAnimationFrame);let now=performance.now();frames.push(now-previous);let t=now;renderer.render(body,raw,false);stats.push(performance.now()-t);same&&=anchor===body.firstChild;previous=now;}}
  renderer.render(body,raw,true);const result={durations:stats,frames,same:same&&anchor===body.firstChild,math:body.querySelectorAll('math').length,br:body.querySelectorAll('td br').length};body.remove();return result}""")
  assert report['same'] and report['math']==36 and report['br']==12,report
  render=metrics(report['durations']);stream=metrics(report['frames'][1:])
  assert render['p95']<50 and render['max']<150,(width,render)
  assert stream['p95']<65 and stream['max']<200,(width,stream)
  evidence={'width':width,'theme':theme,'sideRAF':raf,'maxFingerError':round(max(errors),3),'inputDeliveryAndRAFMs':ack,'backgroundMutations':frame['mutations'],'longTasks':frame['long'],'renderMs':render,'streamRAF':stream,'math':report['math'],'br':report['br']}
  (out/f'{width}-motion.json').write_text(json.dumps(evidence,indent=2));print('PASS',json.dumps(evidence,ensure_ascii=False),flush=True)
  assert len(page.evaluate('JSON.parse(localStorage.getItem('+json.dumps(key)+')).sessions'))==70
  page.close()
 browser.close()
server.shutdown()

# Completed mock records have their own drawer and independent immutable scores.
# Keep this regression alongside the existing production motion gate.
import subprocess,sys
subprocess.run([sys.executable,str(root/'tools/validate-mock-history-browser.py'),'--chrome',args.chrome,'--tailwind',args.tailwind,'--captures',str(out/'mock-history')],check=True)

# Relation filter correctness and retained-thumb motion are production gates.
subprocess.run([sys.executable,str(root/'tools/validate-mock-relation-browser.py'),'--chrome',args.chrome,'--tailwind',args.tailwind,'--captures',str(out/'mock-relation')],check=True)

# The compact composer must preserve its exact centerline and real focus under resizing.
subprocess.run([sys.executable,str(root/'tools/validate-composer-alignment-browser.py'),'--chrome',args.chrome,'--tailwind',args.tailwind,'--captures',str(out/'composer-alignment')],check=True)

# Personal key onboarding must never request the retired shared backend.
subprocess.run([sys.executable,str(root/'tools/validate-personal-key-browser.py'),'--chrome',args.chrome,'--tailwind',args.tailwind,'--captures',str(out/'personal-key')],check=True)

# No external CDN may be required for the stable homepage's basic layout.
subprocess.run([sys.executable,str(root/'tools/validate-local-layout-browser.py'),'--chrome',args.chrome,'--captures',str(out/'local-layout')],check=True)
