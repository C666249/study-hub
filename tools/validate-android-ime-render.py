"""Actual system keyboard, physical screen recording, DOM and page stability.
No API calls; use real app WebView plus deterministic local question/history data.
"""
import importlib.util,pathlib,time,json,subprocess,re,os,statistics
from PIL import Image,ImageStat
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'))
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def record_start(name):
 dest='/sdcard/studyhub-'+name+'.mp4'
 h.adb('shell','rm','-f',dest)
 proc=subprocess.Popen(['adb','shell','screenrecord','--time-limit','15','--bit-rate','6000000',dest],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 time.sleep(.45)
 return proc,dest
def record_end(record,name):
 proc,dest=record
 # SIGINT flushes MP4 metadata in Android screenrecord.
 try:h.adb('shell','pkill','-2','screenrecord')
 except subprocess.CalledProcessError:pass
 try:proc.communicate(timeout=20)
 except subprocess.TimeoutExpired:proc.kill();proc.communicate()
 video=h.OUTPUT/(name+'.mp4')
 h.adb('pull',dest,str(video));assert video.stat().st_size>5000
 frames=h.OUTPUT/(name+'-pixels');frames.mkdir(exist_ok=True)
 # Sample the physically presented video (not a DOM screenshot).
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(video),'-vf','fps=20,scale=360:-1',str(frames/'%04d.png')],check=True)
 vals=[]
 for file in sorted(frames.glob('*.png')):
  with Image.open(file) as im:
   rgb=im.convert('RGB')
   region=rgb.crop((20,20,rgb.width-20,int(rgb.height*.70)))
   stat=ImageStat.Stat(region)
   vals.append({'frame':file.name,'variation':max(stat.stddev),'mean':stat.mean})
 assert len(vals)>=12,(name,len(vals))
 # Detect completely blank compositor frames in the web content area.
 assert all(x['variation']>3 for x in vals),(name,[x for x in vals if x['variation']<=3])
 (h.OUTPUT/(name+'-pixels.json')).write_text(json.dumps(vals,indent=2))
 print(name,len(vals),'physical screen video frames; no uniform blank flash',flush=True)
def jsframe_start():
 h.js("""(()=>{window.imeFrames=[];window.imeRec=true;window.questionRef=document.querySelector('#quiz-question-card');window.fixedInk=[...questionRef.querySelectorAll('.quiz-ink-plane,.quiz-annotation-glyph')];window.outsideMutations=0;window.inkObserver=new MutationObserver(r=>outsideMutations+=r.length);inkObserver.observe(questionRef,{subtree:true,childList:true,attributes:true});function frame(){if(!imeRec)return;const host=document.querySelector('.map-agent-host'),panel=host.querySelector('.map-agent-panel'),cap=host.querySelector('.agent-composer-capsule'),editor=host.querySelector('.map-agent-input'),chip=host.querySelector('.agent-note-mode-chip'),screen=document.querySelector('#quiz-screen');const p=panel.getBoundingClientRect(),r=cap.getBoundingClientRect(),e=editor.getBoundingClientRect(),n=chip.getBoundingClientRect();imeFrames.push({t:performance.now(),panel:p.bottom,cap:r.bottom,w:r.width,ew:e.width,eh:e.height,chip:!chip.hidden,chipX:n.left-r.left,chipBottom:r.bottom-n.bottom,visible:visualViewport.height+visualViewport.offsetTop,h:screen.getBoundingClientRect().height,scroll:scrollY,opacity:getComputedStyle(panel).opacity,capOpacity:getComputedStyle(cap).opacity,editorVisibility:getComputedStyle(editor).visibility,ink:fixedInk.every(e=>e.isConnected),mutations:outsideMutations,tracking:host.classList.contains('agent-ime-tracking')});requestAnimationFrame(frame)}requestAnimationFrame(frame)})()""")
def jsframe_end():return h.js("imeRec=false;inkObserver.disconnect();imeFrames")
def check(frames,name,note):
 assert len(frames)>=12,(name,len(frames))
 assert all(f['opacity']=='1' and f['capOpacity']=='1' and f['editorVisibility']=='visible' and f['ink'] and f['mutations']==0 for f in frames),(name,'DOM/ink/visibility')
 assert max(f['h'] for f in frames)-min(f['h'] for f in frames)<2,(name,'background height')
 assert max(f['scroll'] for f in frames)-min(f['scroll'] for f in frames)<2,(name,'background scrolled')
 assert max(f['panel'] for f in frames)-min(f['panel'] for f in frames)>80,(name,'IME travel')
 for prop in ['w','ew','eh']:
  assert max(f[prop] for f in frames)-min(f[prop] for f in frames)<3,(name,prop)
 gaps=[f['panel']-f['cap'] for f in frames];assert max(gaps)-min(gaps)<4,(name,'dock gap')
 if note:
  assert all(f['chip'] for f in frames)
  for prop in ['chipX','chipBottom']:assert max(f[prop] for f in frames)-min(f[prop] for f in frames)<2
 dt=sorted(b['t']-a['t'] for a,b in zip(frames,frames[1:]));p95=round(dt[min(len(dt)-1,int(.95*len(dt)))],2);print(name,len(frames),'actual WebView animation frames, stable background/input/ink; RAF median',round(statistics.median(dt),2),'p95',p95,'max',round(max(dt),2),flush=True)
def run():
 h.connect()
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='home'&&ALL_QUESTIONS.length>0"),'home',150)
 h.js("""(async()=>{const bank=await loadBuiltInQuestions('刑事诉讼法学');await document.fonts.load('15px "StudyHub Brush"','刑事诉讼法');currentSubject='刑事诉讼法学';currentView='quiz';questionList=['wen2026-156','wen2026-160'].map(id=>bank.find(q=>q.id===id));currentQuestionIndex=0;userAnswers={};currentIndependentDrill=true;render();submitAnswer(questionList[0].id,'B')})()""")
 h.wait(lambda:h.js("!quizInkProgressive&&document.querySelectorAll('.quiz-ink-caption').length>=2"),'ink complete',40)
 h.wait(h.physical_webview,'Android WebView',60)
 h.physical_tap('#quiz-c-dock .quiz-c-ai')
 h.wait(lambda:h.js("StudyHubMapAgentUI.isOpen()"),'AI panel')
 time.sleep(.9)
 # Seed long *synthetic* chat content to expose visual blank frames.
 h.js(r"""(()=>{const log=document.querySelector('.map-agent-log');for(let i=0;i<5;i++){const p=document.createElement('p');p.className='map-agent-msg is-ai';const body=document.createElement('div');body.className='map-agent-copy';StudyHubAgentRich.render(body,('渲染测试 '+i+' · 每次键盘开合保持聊天正文、题目与输入框稳定。').repeat(4)+'\n\n| 统计 | 公式 |\n|---|---|\n| 甲<br>乙 | $E(X)=np$ |\n\n'+String.raw`$\frac{\lambda^k}{k!}$`,true);p.append(body);log.append(p)}log.scrollTop=log.scrollHeight})()""")
 traces={}
 for name,note in [('plain',False),('note-long',True),('note-long-repeat',True)]:
  if name=='note-long':
   h.tap('.agent-composer-plus');time.sleep(.4);h.tap('#studyhub-quiz-plus-actions .sh-note-agent-trigger')
   h.wait(lambda:h.js("!document.querySelector('.agent-note-mode-chip').hidden"),'note selected',10)
   h.js("""(()=>{const i=document.querySelector('.map-agent-input');i.value='用于检验多行文字输入框与键盘的真实动画。'.repeat(14);i.dispatchEvent(new Event('input'))})()""");time.sleep(.5)
  node=h.wait(h.physical_webview,'physical bounds',60)
  left,top,right,bottom=map(int,re.findall(r'\d+',node['bounds']))
  coord=h.js("""(()=>{let r=document.querySelector('.map-agent-input').getBoundingClientRect();return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]})()""")
  x,y=round(left+coord[0]),round(top+coord[1])
  jsframe_start()
  record=record_start(name)
  try:
   h.adb('shell','input','tap',str(x),str(y));h.wait(h.keyboard_shown,'real IME open',25);time.sleep(.6)
   h.shot(name+'-open')
   h.adb('shell','input','keyevent','4');h.wait(lambda:not h.keyboard_shown(),'real IME close',25);time.sleep(.6)
   h.shot(name+'-close')
  finally:
   frames=jsframe_end();traces[name]=frames
   record_end(record,name)
  check(frames,name,note)
 assert h.js("document.documentElement.classList.contains('quiz-agent-backdrop')")
 h.physical_tap('.map-agent-close');h.wait(lambda:h.js("!StudyHubMapAgentUI.isOpen()&&!document.documentElement.classList.contains('quiz-agent-backdrop')"),'restored quiz',20)
 assert h.js("document.querySelectorAll('.quiz-ink-caption').length>=2")
 (h.OUTPUT/'ime-render-frames.json').write_text(json.dumps(traces,ensure_ascii=False,indent=2))
try:run()
except Exception:
 try:h.shot('ime-render-failure');(h.OUTPUT/'ime-render-failure-frames.json').write_text(json.dumps(h.js('window.imeFrames||[]'),indent=2))
 except Exception:pass
 raise
finally:
 (h.OUTPUT/'resources.json').write_text(json.dumps(h.EVENTS,indent=2,ensure_ascii=False))
 if h.ws:h.ws.close()
