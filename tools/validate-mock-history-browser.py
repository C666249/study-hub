"""Completed mock review uses immutable original answers, independent of retries."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/mock-history-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.set_default_timeout(15000)
  errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.route("https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js",lambda r:r.fulfill(body="window.mermaid={initialize:function(){}};",content_type="application/javascript")) # diagrams are outside this offline fixture
  page.add_init_script("if(!localStorage.getItem('mock_test_seed')){localStorage.setItem('mock_test_seed','1');localStorage.setItem('studyhub_last_subject','管理学');}")
  page.goto(url,wait_until='domcontentloaded')
  def home():page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  def open_panel():
   b=page.locator('#mock-exam-toggle');b.scroll_into_view_if_needed()
   if b.get_attribute('aria-expanded')=='false':b.tap()
   page.wait_for_function("document.querySelector('#mock-exam-drawer').style.height==='auto'")
  def back():
   page.get_by_role('button',name='← 返回',exact=True).tap();home();open_panel()
  home();open_panel()
  page.locator('#mock-exam-count').fill('3');page.locator('#mock-exam-start').tap();page.wait_for_selector('#quiz-screen')
  page.evaluate("""()=>{for(const [i,q] of questionList.entries()){currentQuestionIndex=i;const wrong=Object.keys(q.options).find(k=>!isAnswerCorrect(k,q.answer,q.type));submitAnswer(q.id,i===0?wrong:q.answer)}}""")
  original=page.evaluate("mockData().history[0]");assert original['scored']==3 and original['correct']==2 and len(original['wrongIds'])==1
  assert len(original['ids'])==3;assert original['wrongIds']==original['ids'][:1]
  before=page.evaluate("JSON.stringify(mockData().history)")
  ledger=page.evaluate("JSON.stringify(readStudyMap('studyhub_wrong_counts_管理学'))")
  back();head=page.locator('.mock-history-head').first;head.scroll_into_view_if_needed()
  page.evaluate("""()=>{const h=document.querySelector('.mock-history-head'),d=document.getElementById(h.getAttribute('aria-controls'));window.samples=[];const start=performance.now();function tick(now){samples.push([now-start,d.getBoundingClientRect().height,document.querySelector('.mock-history-head')===h]);if(now-start<700)requestAnimationFrame(tick)}requestAnimationFrame(tick)}""")
  head.tap();page.wait_for_timeout(700);assert head.get_attribute('aria-expanded')=='true'
  frames=page.evaluate("samples");assert all(x[2] for x in frames)
  if reduced=='no-preference':
   assert len({round(x[1]) for x in frames if 1<x[1]<frames[-1][1]-1})>=4,frames
   assert all(b[1]>=a[1]-2 for a,b in zip(frames,frames[1:])),frames
   page.evaluate("document.querySelector('.mock-history-head').click();setTimeout(()=>document.querySelector('.mock-history-head').click(),95)")
   page.wait_for_timeout(650)
  assert head.get_attribute('aria-expanded')=='true'
  page.locator('.mock-history').scroll_into_view_if_needed();page.screenshot(path=str(captures/f'{width}-history.png'))
  page.get_by_role('button',name='仅看错题',exact=True).first.tap();page.wait_for_selector('#quiz-screen')
  assert page.evaluate("questionList.map(q=>q.id)")==original['wrongIds']
  assert page.evaluate("userAnswers")=={original['wrongIds'][0]:original['answers'][original['wrongIds'][0]]}
  assert page.evaluate("JSON.stringify(readStudyMap('studyhub_wrong_counts_管理学'))")==ledger
  page.reload(wait_until='domcontentloaded');page.wait_for_selector('#quiz-screen')
  assert page.evaluate("currentMockReview.wrongOnly&&questionList.length===1")
  back();head=page.locator('.mock-history-head').first
  if head.get_attribute('aria-expanded')=='false':head.tap();page.wait_for_timeout(650)
  page.get_by_role('button',name='答题记录',exact=True).first.tap();page.wait_for_selector('#quiz-screen')
  assert page.evaluate("questionList.map(q=>q.id)")==original['ids']
  assert page.evaluate("userAnswers")==original['answers']
  # Existing result retry is a real independent drill; it must neither revise
  # the archival record nor add a new mock score.
  page.get_by_role('button',name='统计 →',exact=True).tap()
  page.get_by_role('button',name='🔄 重做本轮错题').tap();page.wait_for_function("currentView==='quiz'&&!currentMockReview&&getAnsweredCount()===0")
  page.evaluate("submitAnswer(questionList[0].id,questionList[0].answer)")
  assert page.evaluate("JSON.stringify(mockData().history)")==before
  back();assert page.locator('.mock-history strong').first.inner_text()=='67%'
  # Legacy latest record can be recovered only from the still-retained original active round.
  page.evaluate("""()=>{const d=mockData(),r=d.history[0];for(const k of ['ids','answers','answerKeys','wrongIds'])delete r[k];saveMockData(d);render()}""")
  assert page.evaluate("mockData().history[0].ids")==original['ids']
  page.locator('#mock-exam-count').fill('1');page.locator('#mock-exam-start').tap();page.wait_for_selector('#quiz-screen')
  page.evaluate("submitAnswer(questionList[0].id,questionList[0].answer)")
  assert page.evaluate("mockData().history[1].ids")==original['ids']
  assert page.evaluate("mockData().history[1].correct")==2
  back();assert page.locator('.mock-history li').count()==2
  # A summary-only old exam with no matching active is never fabricated.
  page.evaluate("""()=>{const d=mockData();d.history.push({id:'legacy-unknown',finishedAt:123,total:30,scored:30,correct:16,selfReview:0});saveMockData(d);render()}""")
  old=page.locator('.mock-history-head').last;old.scroll_into_view_if_needed();old.tap();page.wait_for_timeout(650)
  assert page.locator('#mock-history-drawer-2').get_by_role('button',name='答题记录').is_disabled()
  assert page.locator('#mock-history-drawer-2').get_by_text('旧版本仅保存成绩，原作答已不可恢复。').is_visible()
  assert not errors,errors
  print(f'{width}px {reduced}: archive order/answers/wrong IDs, frame continuity, reverse, reload, retry score isolation, legacy recovery and unavailable detail PASS',flush=True)
  page.close()
 browser.close()
