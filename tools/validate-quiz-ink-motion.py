"""Real production quiz entry in an isolated mobile browser: settled revisits and new-answer ink."""
import argparse,http.server,threading,pathlib,json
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
  p.add_init_script("""if(!localStorage.getItem('ink_motion_seed')){localStorage.setItem('ink_motion_seed','1');localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_progress_刑事诉讼法学',JSON.stringify({'cxlf-hw2-q31':'AB','cxlf-hw2-q19':'B'}));}""")
  p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>1000")
  p.evaluate("""startPractice({searchIds:'cxlf-hw2-q31,cxlf-hw2-q19,wen2026-160',startId:'cxlf-hw2-q31'})""")
  p.wait_for_function("document.querySelector('.quiz-ink-plane')&&!document.querySelector('[data-annotation-waiting]')")
  p.wait_for_timeout(400)
  result=p.evaluate("""async ()=>{
   const target='cxlf-hw2-q31',other='cxlf-hw2-q19';
   const sample=()=>{const c=document.getElementById('quiz-question-card'),r=c.getBoundingClientRect();return {h:r.height,ys:[...c.querySelectorAll('.quiz-c-option')].map(e=>Math.round((e.getBoundingClientRect().y-r.y)*10)/10),notes:[...c.querySelectorAll('.quiz-ink-caption')].map(e=>[e.textContent,Math.round((e.getBoundingClientRect().y-r.y)*10)/10]),gaps:c.querySelectorAll('[data-ink-gap],.quiz-fallback-note').length,turn:c.querySelectorAll('.quiz-turn-part').length}};
   const first=sample();turnQuizQuestion(questionList.findIndex(q=>q.id===other));turnQuizQuestion(questionList.findIndex(q=>q.id===target));const revisit=sample();
   const frames=[];const start=performance.now();while(performance.now()-start<550){await new Promise(requestAnimationFrame);frames.push(sample())}
   return {first,revisit,frames,cache:quizInkScopeCache.size};
  }""")
  print(width,'revisit',result['first'],result['revisit'],flush=True)
  assert result['first']==result['revisit'] and all(x==result['revisit'] for x in result['frames']),result
  assert result['revisit']['gaps']==0 and result['revisit']['turn']==0, result
  assert result['cache']>=1
  reveal=p.evaluate("""async ()=>{
   turnQuizQuestion(questionList.findIndex(q=>q.id==='wen2026-160'));
   await new Promise(r=>setTimeout(r,400));
   document.querySelectorAll('.option-btn')[1].click();
   const frames=[],start=performance.now();while(performance.now()-start<3000){
     await new Promise(requestAnimationFrame);const c=document.getElementById('quiz-question-card'),ink=c.querySelector('.quiz-ink-plane');
     const notes=[...c.querySelectorAll('.quiz-ink-caption[data-ink-choice]')];
     frames.push({opacities:notes.map(n=>Number(getComputedStyle(n).opacity)),height:c.getBoundingClientRect().height,notes:notes.length,gaps:c.querySelectorAll('[data-ink-gap],.quiz-fallback-note').length,verdict:!!c.querySelector('.quiz-c-result'),done:!!ink?.hasAttribute('data-placed')});
     if(frames.at(-1).done&&notes.length&&frames.at(-1).opacities.every(x=>x>.99))break;
   }
   return frames;
  }""")
  assert reveal and reveal[0]['verdict'] and reveal[0]['notes']==0,reveal
  assert reveal[-1]['done'] and reveal[-1]['notes']>0,reveal
  print(width,'fade',reveal[:4],reveal[-1],flush=True)
  assert any(any(x<.65 for x in f['opacities']) for f in reveal),reveal
  assert all(x['gaps']==0 and abs(x['height']-reveal[-1]['height'])<.1 for x in reveal),reveal
  p.close()
 b.close()
