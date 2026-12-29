"""Real Chromium: height-only viewport change cannot invalidate quiz ink or outer page."""
import argparse,http.server,threading,pathlib,os,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--baseline',action='store_true');ap.add_argument('--root');args=ap.parse_args()
root=pathlib.Path(args.root).resolve() if args.root else pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [320,390]:
  p=b.new_page(viewport={'width':width,'height':844},device_scale_factor=2.5,is_mobile=True,has_touch=True)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function('typeof loadBuiltInQuestions==="function"')
  p.evaluate("""async()=>{await document.fonts.load('15px "StudyHub Brush"','刑事诉讼法');const bank=await loadBuiltInQuestions('刑事诉讼法学');currentSubject='刑事诉讼法学';currentView='quiz';questionList=['wen2026-156','wen2026-160'].map(id=>bank.find(q=>q.id===id));currentQuestionIndex=0;userAnswers={};currentIndependentDrill=true;render();submitAnswer(questionList[0].id,'B')}""")
  p.wait_for_function("!quizInkProgressive&&document.querySelectorAll('.quiz-ink-caption').length>=2");p.wait_for_timeout(350)
  p.locator('#quiz-c-dock .quiz-c-ai').tap();p.wait_for_timeout(600)
  p.evaluate("""()=>{window.oldRefresh=refreshQuizAnnotationLayout;window.resizeInkCalls=0;refreshQuizAnnotationLayout=function(mode){if(mode==='resize')resizeInkCalls++;return oldRefresh(mode)};window.quizBg=document.querySelector('#quiz-question-card');window.quizBgStem=quizBg.querySelector('[data-quiz-turn=stem]');window.quizInk=[...quizBg.querySelectorAll('.quiz-ink-plane,.quiz-annotation-glyph')];window.bgChanges=0;window.observer=new MutationObserver(r=>bgChanges+=r.length);observer.observe(quizBg,{childList:true,subtree:true,attributes:true});window.startHeight=document.querySelector('#quiz-screen').getBoundingClientRect().height;window.widthStart=[innerWidth,document.querySelector('#quiz-question-card').clientWidth,typeof quizInkViewportWidth==='undefined'?null:quizInkViewportWidth,typeof quizInkResizeWidth==='undefined'?null:quizInkResizeWidth];window.widthTrace=[];window.addEventListener('resize',()=>widthTrace.push([innerWidth,document.querySelector('#quiz-question-card').clientWidth]))}""")
  p.locator('.map-agent-input').focus()
  samples=[]
  for height in [814,760,693,618,550,490,550,618,693,760,814,844]:
   p.set_viewport_size({'width':width,'height':height});p.wait_for_timeout(35)
   samples.append(p.evaluate("""()=>{const panel=document.querySelector('.map-agent-panel'),cap=document.querySelector('.agent-composer-capsule');return {height:document.querySelector('#quiz-screen').getBoundingClientRect().height,bottom:panel.getBoundingClientRect().bottom,cap:cap.getBoundingClientRect().bottom,opacity:getComputedStyle(panel).opacity,scroll:scrollY}}"""))
  p.wait_for_timeout(300)
  findings=p.evaluate("""()=>({resizeInkCalls,bgChanges,same:quizBg===document.querySelector('#quiz-question-card')&&quizBgStem===quizBg.querySelector('[data-quiz-turn=stem]')&&quizInk.every(e=>e.isConnected),mask:getComputedStyle(document.querySelector('.map-agent-log')).maskImage,blur:getComputedStyle(document.querySelector('.quiz-dock-shell')).backdropFilter,startHeight,widthStart,widthTrace,locked:document.documentElement.classList.contains('quiz-agent-backdrop')})""")
  print(width,'baseline' if args.baseline else 'candidate',findings,flush=True)
  if args.baseline:assert findings['resizeInkCalls']>0,findings
  else:
   assert findings['resizeInkCalls']==0 and findings['bgChanges']==0 and findings['same'] and findings['mask']=='none' and findings['blur']=='none' and findings['locked'],findings
   assert all(s['opacity']=='1' and s['height']>=findings['startHeight']-1 for s in samples),samples
   gap=[s['bottom']-s['cap'] for s in samples];assert max(gap)-min(gap)<2,gap
   # Actual width reflow remains live when dimensions really change.
   p.set_viewport_size({'width':width+45,'height':844});p.wait_for_timeout(400)
   assert p.evaluate('resizeInkCalls===1'),p.evaluate('resizeInkCalls')
   p.locator('.map-agent-close').tap();p.wait_for_timeout(650)
   assert not p.evaluate("document.documentElement.classList.contains('quiz-agent-backdrop')")
  p.close()
 b.close()
server.shutdown()
