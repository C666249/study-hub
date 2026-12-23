"""Exercise fresh real question grading, frame-sliced ink, cancellation and cache reuse."""
import argparse,http.server,threading,pathlib
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/study-hub/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [390,320]:
  p=b.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function('typeof loadBuiltInQuestions==="function"')
  # Deliberately use a fixed real multi-note criminal procedure question.
  p.evaluate("""async ()=>{
   await document.fonts.load('15px "StudyHub Brush"','管理学刑事诉讼法');
   const bank=await loadBuiltInQuestions('刑事诉讼法学');
   currentSubject='刑事诉讼法学';currentView='quiz';
   questionList=['wen2026-156','wen2026-160'].map(id=>bank.find(q=>q.id===id));currentQuestionIndex=0;
   userAnswers={};currentIndependentDrill=true;render();
  }""")
  cdp=p.context.new_cdp_session(p);cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
  result=p.evaluate("""async ()=>{
   const card=()=>document.getElementById('quiz-question-card'),scope=()=>card().querySelector('[data-quiz-turn="options"]');
   const frames=[],times=[],long=[];const obs=new PerformanceObserver(list=>long.push(...list.getEntries().map(e=>Math.round(e.duration))));obs.observe({entryTypes:['longtask']});
   const q=questionList[0];const start=performance.now();
   submitAnswer(q.id,'B');
   const elapsed=performance.now()-start;
   const initial={verdict:!!card().querySelector('.quiz-c-result'),notes:card().querySelectorAll('.quiz-ink-caption[data-ink-choice]').length};
   const sample=()=>{const r=scope().getBoundingClientRect();return [...scope().querySelectorAll('.quiz-ink-caption[data-ink-choice]')].map(e=>({label:e.dataset.inkChoice,text:e.textContent,x:Math.round((e.getBoundingClientRect().left-r.left)*10)/10,y:Math.round((e.getBoundingClientRect().top-r.top)*10)/10,opacity:+getComputedStyle(e).opacity}));};
   let prev=performance.now();
   while(performance.now()-start<12000){
    await new Promise(requestAnimationFrame);let now=performance.now();times.push(now-prev);prev=now;
    const notes=sample();frames.push({notes,height:scope().getBoundingClientRect().height,ms:Math.round(now-start)});
    if(!quizInkProgressive&&notes.length&&notes.every(e=>e.opacity>.99))break;
   }
   const final=sample(),cache=quizInkScopeCache.size;
   const appear=final.map((_,i)=>frames.find(f=>f.notes[i]?.opacity>.1)?.ms);
   const intervals=appear.slice(1).map((ms,i)=>ms-appear[i]);
   // No previous note drifts as later notes are placed.
   const stable=frames.every(f=>f.notes.every((e,i)=>e.x===final[i]?.x&&e.y===final[i]?.y&&e.text===final[i]?.text)&&f.height===frames.at(-1).height);
   // Fast navigation and re-entry must restore the same geometry immediately.
   turnQuizQuestion(1);turnQuizQuestion(0);const revisit=sample();
   obs.disconnect();
   return {appear,intervals,total:frames.at(-1).ms,initial,elapsed:Math.round(elapsed),frames:frames.length,counts:[...new Set(frames.map(f=>f.notes.length))],fade:frames.some(f=>f.notes.some(n=>n.opacity<.8)),final,revisit,stable,cache,maxFrame:Math.round(Math.max(...times)),long};
  }""")
  print(width,result,flush=True)
  assert result['initial']=={'verdict':True,'notes':0},result
  assert len(result['final'])>=2 and result['stable'] and result['fade'] and result['cache']>=1,result
  assert result['counts'][0]==0 and 1 in result['counts'],result
  assert result['final']==result['revisit'] or all({**x,'opacity':1}==y for x,y in zip(result['final'],result['revisit'])),result
  # Hide while a new placement is incomplete, then immediately show again and turn away.
  p.evaluate("""()=>{clearQuizInk(document.getElementById('quiz-question-card'));quizInkScopeCache.clear();refreshQuizAnnotationLayout('answer');}""")
  p.wait_for_function('!!quizInkProgressive')
  p.evaluate("""()=>{toggleQuizAnnotations();toggleQuizAnnotations();turnQuizQuestion(1);}""")
  p.wait_for_timeout(500)
  assert p.evaluate("""()=>questionList[currentQuestionIndex].id==='wen2026-160'&&!document.querySelector('.quiz-ink-plane')&&!quizInkProgressive""")
  p.close()
 b.close()
