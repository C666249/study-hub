"""Real Chromium geometry validation on rendered source-bank records; no user data."""
import argparse,json,http.server,threading,pathlib
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument('--chrome',required=True);p.add_argument('--tailwind',required=True)
p.add_argument('--width',type=int,default=390);p.add_argument('--shard',type=int,default=0);p.add_argument('--shards',type=int,default=1)
args=p.parse_args();root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  from urllib.parse import urlsplit,unquote
  u=unquote(urlsplit(path).path)
  if u.startswith('/study-hub/'): u=u[len('/study-hub/'):]
  return str(root/u.lstrip('/'))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':args.width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
 page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
 page.goto(url,wait_until='domcontentloaded');page.wait_for_function('typeof loadBuiltInQuestions==="function"')
 result=page.evaluate("""async ({shard,shards})=>{
  await document.fonts.load('15px "StudyHub Brush"','管理学刑事诉讼法');
  const bank=(await Promise.all(['管理学','刑事诉讼法学'].map(async subject=>(await loadBuiltInQuestions(subject)).map(q=>({q,subject}))))).flat();
  const all=bank.filter(({q})=>Object.keys(StudyHubQuizAnnotations.get(q)).length);
  const batch=all.filter((_,i)=>i%shards===shard);
  let questions=0,marks=0,placed=0,wholeFallback=0,missing=[],errors=[],maxMs=0;
  function points(path){const l=path.getTotalLength(),m=path.getScreenCTM(),pts=[];for(let d=0;d<=l;d+=.8){const p=path.getPointAtLength(d);pts.push(new DOMPoint(p.x,p.y).matrixTransform(m))}return pts}
  function contains(r,p,margin=0){return p.x>r.left+margin&&p.x<r.right-margin&&p.y>r.top+margin&&p.y<r.bottom-margin}
  function textRects(card){const w=document.createTreeWalker(card,NodeFilter.SHOW_TEXT),out=[];for(let n=w.nextNode();n;n=w.nextNode()){if(!n.textContent.trim()||n.parentElement.closest('.quiz-ink-plane,svg'))continue;const r=document.createRange();r.selectNodeContents(n);out.push(...[...r.getClientRects()].filter(x=>x.width>1&&x.height>1))}return out}
  for(const {q,subject} of batch){
    questions++;currentSubject=subject;currentView='quiz';questionList=[q];currentQuestionIndex=0;userAnswers={[q.id]:q.answer};render();
    const t=performance.now();layoutQuizAnnotationCircles();maxMs=Math.max(maxMs,performance.now()-t);
    const card=document.getElementById('quiz-question-card'),expected=Object.values(StudyHubQuizAnnotations.get(q)).reduce((n,x)=>n+x.marks.length,0),actual=card.querySelectorAll('.quiz-annotation-target').length;
    marks+=actual;if(actual!==expected)errors.push(q.id+' wrong anchor count');
    const local=card.querySelectorAll('.quiz-annotation-target:not([data-ink-whole])').length,whole=card.querySelectorAll('[data-ink-whole]');if([...whole].some(x=>getComputedStyle(x).color!==getComputedStyle(x.parentElement).color))errors.push(q.id+' whole option recolored');const lines=[...card.querySelectorAll('.quiz-annotation-underline')];if(lines.length<local||(!local&&lines.length)||lines.some(l=>Math.abs(l.querySelector('path').getTotalLength()-l.getBoundingClientRect().width)>3))errors.push(q.id+' underline width');
    const scopedLines=[...card.querySelectorAll('.quiz-annotation-target:not([data-ink-whole])')].reduce((n,x)=>{const r=document.createRange();r.selectNodeContents(x);return n+[...r.getClientRects()].filter(y=>y.width>=2&&y.height>=2).length},0);if(lines.length!==scopedLines)errors.push(q.id+' unexpected whole/partial underline');
    const notes=[...card.querySelectorAll('.quiz-ink-caption')].map(x=>x.getBoundingClientRect()),paths=[...card.querySelectorAll('.quiz-ink-arrows path:not(.ink-arrow-underlay)')];
    placed+=notes.length;wholeFallback+=card.querySelectorAll('.quiz-fallback-note').length;if(notes.length<actual)missing.push([q.id,actual-notes.length]);
    if(notes.length!==paths.length)errors.push(q.id+' arrow/caption mismatch');
    if(paths.some(p=>!p.classList.contains('ink-arrow-blue')||[...p.closest('svg').querySelectorAll('stop')].some(s=>!['#194fa5','#00134f','#8fcaff'].includes(s.getAttribute('stop-color')))))errors.push(q.id+' non-blue arrow');
    const text=textRects(card),pp=paths.map(points);
    for(let i=0;i<notes.length;i++)for(let j=i+1;j<notes.length;j++){const a=notes[i],b=notes[j];if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)errors.push(q.id+' caption collision')}
    for(let i=0;i<pp.length;i++){
      if(Number(paths[i].dataset.inkTerminal)<Number(paths[i].dataset.inkHeadDepth)+3)errors.push(q.id+' head geometry');
      if(pp[i].some(p=>notes.some(b=>contains(b,p,0))))errors.push(q.id+' arrow crosses note');
      if(pp[i].some(p=>text.some(b=>contains(b,p,.1))))errors.push(q.id+' arrow crosses original text');
      for(let j=i+1;j<pp.length;j++)if(pp[i].some(a=>pp[j].some(b=>Math.hypot(a.x-b.x,a.y-b.y)<1.2)))errors.push(q.id+' two arrows cross')
    }
    const h=card.getBoundingClientRect().height,gaps=card.querySelectorAll('[data-ink-gap],.quiz-fallback-note').length;if(gaps)errors.push(q.id+' unexpected reserved option spacing');quizAnnotationsVisible=false;syncQuizAnnotationControl();if(card.querySelector('[data-ink-gap],.quiz-ink-plane,.quiz-annotation-glyph,.quiz-fallback-note')||card.getBoundingClientRect().height>h+.1||(gaps&&card.getBoundingClientRect().height>=h))errors.push(q.id+' eye did not restore natural spacing');quizAnnotationsVisible=true;
  }
  return{all:all.length,questions,marks,placed,wholeFallback,missingCount:missing.length,unplaced:missing.reduce((n,x)=>n+x[1],0),errors,maxMs};
 }""",{'shard':args.shard,'shards':args.shards})
 print(json.dumps(result,ensure_ascii=False),flush=True)
 assert not result['errors'],result
 browser.close()
