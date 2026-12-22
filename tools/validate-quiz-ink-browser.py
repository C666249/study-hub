import argparse,json,http.server,threading,pathlib,os
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--chrome',required=True);parser.add_argument('--tailwind',required=True,help='locally downloaded Tailwind CDN runtime');parser.add_argument('--captures',default='/tmp/study-hub-ink-qa');args=parser.parse_args();root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  from urllib.parse import urlsplit,unquote
  p=unquote(urlsplit(path).path)
  if p.startswith('/study-hub/'): p=p[len('/study-hub/'):]
  elif p.startswith('/mindmap/'): p=p[1:]
  else: p=p.lstrip('/')
  return str(root / p)
 def log_message(self,*a): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
os.makedirs(args.captures,exist_ok=True)
bank=json.loads((root/'v1.2/data/刑事诉讼法学.json').read_text())+json.loads((root/'data/criminal-procedure-finals.json').read_text())+json.loads((root/'v1.2/data/管理学.json').read_text())
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [390,360,320]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function('typeof ALL_QUESTIONS!=="undefined" && typeof renderQuiz==="function"')
  page.wait_for_timeout(1000)
  for qid,ans in [('mgmt2026-ch7-multiple-8','BCD'),('cxlf-hw1-q16','CD'),('wen2026-160','B'),('wen2026-156','B'),('wen2026-158','BC'),('wen2026-158','ABC'),('wen2026-158','ABCD'),('cpl-finals-p1-single-01','B'),('wen2026-154','B'),('mgmt2026-ch1-single-1','B'),('mgmt2026-ch1-multiple-3','ABCD'),('cpl-finals-p1-tf-02','对'),('cpl-finals-p1-tf-03','错')]:
   q=next(q for q in bank if q['id']==qid)
   page.evaluate('''({q,ans})=>{currentSubject=q.id.startsWith('mgmt')?'管理学':'刑事诉讼法学';currentView='quiz';questionList=[q];currentQuestionIndex=0;userAnswers={[q.id]:ans};render();}''',{'q':q,'ans':ans})
   page.wait_for_timeout(850)
   result=page.evaluate('''()=>{const s=document.querySelector('[data-quiz-turn="stem"]:has(.quiz-annotation-target)')||document.querySelector('[data-quiz-turn="options"]'),r=s.getBoundingClientRect(),p=s.querySelector('.quiz-ink-plane');const notes=[...s.querySelectorAll('.quiz-ink-caption')];const paths=[...s.querySelectorAll('.quiz-ink-arrows path:not(.ink-arrow-underlay)')];const intersections=[];let sample=[];for(const a of paths){let l=a.getTotalLength();for(let d=0;d<=l;d+=.6){let x=a.getPointAtLength(d);let pt=new DOMPoint(x.x,x.y).matrixTransform(a.getScreenCTM());for(const n of notes){let b=n.getBoundingClientRect();if(pt.x>b.left&&pt.x<b.right&&pt.y>b.top&&pt.y<b.bottom){intersections.push([a.dataset.inkChoice,n.dataset.inkChoice]);break}}} }const out=notes.map(x=>({choice:x.dataset.inkChoice,direction:x.dataset.inkDirection,text:x.textContent,x:Math.round(x.getBoundingClientRect().x),y:Math.round(x.getBoundingClientRect().y),color:getComputedStyle(x).color,shadow:getComputedStyle(x).textShadow}));return{optionHeight:r.height,gaps:document.querySelectorAll("[data-ink-gap],.quiz-fallback-note").length,targets:s.querySelectorAll('.quiz-annotation-target').length,whole:s.querySelectorAll('[data-ink-whole]').length,local:s.querySelectorAll('.quiz-annotation-target:not([data-ink-whole])').length,wholeColors:[...s.querySelectorAll('[data-ink-whole]')].map(x=>[getComputedStyle(x).color,getComputedStyle(x.parentElement).color]),blueStrokes:paths.map(x=>[x.classList.contains('ink-arrow-blue'),[...x.closest('svg').querySelectorAll('stop')].every(z=>['#194fa5','#fff4aa','#8fcaff'].includes(z.getAttribute('stop-color')))]),placed:p?.dataset.placed,unplaced:p?.dataset.unplaced,notes:out,intersections,arrows:paths.length,underlines:s.querySelectorAll(".quiz-annotation-underline").length,underlineWidths:[...s.querySelectorAll(".quiz-annotation-underline")].map(x=>[x.getBoundingClientRect().width,x.querySelector("path").getTotalLength()]),heads:paths.map(x=>({choice:x.dataset.inkChoice,terminal:Number(x.dataset.inkTerminal),depth:Number(x.dataset.inkHeadDepth),shaft:x.dataset.inkShaft,head:x.dataset.inkHead})),lengths:paths.map(x=>[x.dataset.inkChoice,Number(x.dataset.inkLength)]),font:document.fonts.check('15px "StudyHub Brush"')}}''')
   print(width,qid,ans,json.dumps(result,ensure_ascii=False),flush=True)
   assert not result['intersections'],result
   assert result['underlines']>=result['local'],result
   if not result['local']:assert result['underlines']==0,result
   assert all(a==b for a,b in result['wholeColors']),result
   assert all(a and b for a,b in result['blueStrokes']),result
   assert all(abs(a-b)<3 for a,b in result['underlineWidths']),result
   assert all(x['terminal']>=x['depth']+3 and x['shaft'] and x['head'] for x in result['heads']),result
   assert all(x[1]<=79 for x in result['lengths']),result
   assert result['targets']>0,result
   if qid=='wen2026-160' and width>=360:assert result['gaps']==0,result
   assert result['gaps']==0,result
   if qid in ('wen2026-160','wen2026-158'):assert int(result['placed'])>=1,result
   if qid=='wen2026-156' and width in [390,360]:assert all(x['direction'] in ('up','down','side') for x in result['notes']),result
   assert all(x['shadow']=='none' for x in result['notes'])
   page.screenshot(path=f'{args.captures}/{width}-{qid}-{ans}.png',full_page=True)
   before=result['optionHeight'];gaps=page.locator('[data-ink-gap],.quiz-fallback-note').count()
   if result['targets']:
    page.locator('#quiz-annotation-eye').click(force=True)
    page.wait_for_timeout(520)
    assert page.evaluate("""(document.querySelector('[data-quiz-turn="stem"]:has(.quiz-annotation-target)')||document.querySelector('[data-quiz-turn="options"]')).getBoundingClientRect().height""")<=(before-1 if gaps else before+.1)
    assert page.locator('[data-ink-gap],.quiz-ink-plane,.quiz-annotation-glyph,.quiz-fallback-note').count()==0
    if qid=='cxlf-hw1-q16':page.screenshot(path=f'{args.captures}/{width}-{qid}-hidden.png',full_page=True)
    page.locator('#quiz-annotation-eye').click(force=True)
    page.wait_for_timeout(520)
    assert page.locator('.quiz-ink-plane').count()>0
    if qid=='cxlf-hw1-q16':assert page.locator('.quiz-annotation-underline').count()==0
  page.goto(url+'?annotationLab=off',wait_until='domcontentloaded');page.wait_for_timeout(500)
  page.evaluate('''q=>{currentView='quiz';questionList=[q];currentQuestionIndex=0;userAnswers={[q.id]:'B'};render()}''',q)
  assert page.locator('.quiz-annotation-target').count()==0
  page.close()
 browser.close()
