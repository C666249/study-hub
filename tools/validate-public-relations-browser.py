"""Real browser verification of Public Relations source and grading paths."""
import pathlib, json, argparse, threading, http.server
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,p):
  p=unquote(urlsplit(p).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,saved in [(320,False),(390,True)]:
  p=b.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  p.set_default_timeout(20000)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_last_subject','公关');localStorage.setItem('studyhub_progress_管理学','{}');"+("localStorage.setItem('studyhub_subject_order_v1',JSON.stringify(['统计学','管理学','刑事诉讼法学','治安管理学','马原','行测','行政法']));" if saved else ''))
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='公关'&&ALL_QUESTIONS.length===115&&!requestedSubject&&currentView==='home'")
  assert p.evaluate("[...document.querySelectorAll('#subject-rail [data-subject]')].map(x=>x.dataset.subject).slice(0,4)")==['刑事诉讼法学','治安管理学','管理学','公关']
  assert p.evaluate("new Set(ALL_QUESTIONS.map(q=>q.homework)).size") == 3
  assert p.evaluate("JSON.stringify(ALL_QUESTIONS.map(q=>q.id))")==json.dumps([q['id'] for q in json.loads((root/'data/public-relations-finals.json').read_text())],separators=(',',':'))
  # Each full-paper route keeps only the first literal question+options occurrence.
  for hw,expected in [('江西警察学院（A卷）',34),('中国人民公安大学（A卷）',34),('中国人民警察大学',47)]:
   p.evaluate('(hw)=>startPractice({hw})',hw);p.wait_for_selector('#quiz-question-card')
   assert p.evaluate("questionList.length")==expected
   assert p.evaluate("new Set(questionList.map(q=>JSON.stringify([q.type,q.question,q.options]))).size")==expected
   p.evaluate("goHome()");p.wait_for_function("currentView==='home'")
  def entry(q):
   p.evaluate("(q)=>startPractice({searchIds:q,startId:q})",q);p.wait_for_selector('#quiz-question-card')
  def home():
   p.evaluate("goHome()");p.wait_for_function("currentView==='home'")
  entry('pr-2026-p1-single-01');p.locator('.quiz-c-option').nth(0).click()
  p.wait_for_selector('#quiz-answer-feedback .quiz-answer-comparison')
  assert p.locator('#quiz-answer-feedback dt').all_inner_texts()==['我的答案：','汇编答案：']
  assert p.locator('#quiz-answer-feedback .study-c-analysis,#quiz-answer-feedback .quiz-answer-actions').count()==0
  assert '同学' not in p.locator('#quiz-answer-feedback').inner_text()
  home()
  entry('pr-2026-p1-single-04');p.locator('.quiz-c-option').nth(1).click()
  p.wait_for_selector('#quiz-answer-feedback .study-dispute');assert '汇编答案' in p.locator('.quiz-answer-comparison').inner_text();assert 'A' in p.locator('.quiz-answer-comparison dd').last.inner_text()
  notice=p.locator('#quiz-answer-feedback .study-dispute')
  assert notice.locator('h3 strong').inner_text()=='有争议'
  assert '沟通原则' in notice.locator('.study-dispute-body').inner_text()
  assert '题目说明：' in notice.locator('.study-dispute-exam-note').inner_text()
  assert notice.locator('.study-dispute-exam-note').evaluate('(e)=>parseFloat(getComputedStyle(e).fontSize)')<notice.locator('.study-dispute-body').evaluate('(e)=>parseFloat(getComputedStyle(e).fontSize)')
  assert '同学' not in p.locator('#quiz-answer-feedback').inner_text()
  assert p.locator('#quiz-answer-feedback .study-c-detail,#quiz-answer-feedback .quiz-answer-actions').count()==0
  assert p.evaluate("userAnswers['pr-2026-p1-single-04']")== 'B';home()
  entry('pr-2026-p3-multiple-09')
  for k in ['A','B','C']:p.locator('[data-multi-key="'+k+'"]').click()
  p.locator('#quiz-multi-confirm').click();p.wait_for_selector('#quiz-answer-feedback .study-dispute')
  assert p.evaluate("userAnswers['pr-2026-p3-multiple-09']")== 'ABC';assert '正确' in p.locator('.quiz-answer-comparison').get_attribute('aria-label');home()
  entry('pr-2026-p3-judge-01');p.evaluate("submitAnswer('pr-2026-p3-judge-01','错')");p.wait_for_selector('.quiz-answer-comparison');assert '正确' in p.locator('.quiz-answer-comparison').get_attribute('aria-label');assert p.locator('#quiz-answer-feedback .study-c-analysis').count()==0;home()
  entry('pr-2026-p3-short-09');assert '平安出行' in p.locator('[data-quiz-turn=stem]').inner_text();assert p.locator('#quiz-screen .quiz-review-head h3').inner_text()=='汇编答案';assert '同学订正汇编' not in p.locator('#quiz-screen').inner_text();p.locator('#quiz-review-state').click();assert p.evaluate("userAnswers['pr-2026-p3-short-09']")=='已复习';home()
  p.evaluate("switchSubject('管理学')");p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&!requestedSubject")
  assert p.evaluate("localStorage.getItem('studyhub_progress_管理学')")=='{}'
  p.evaluate("switchSubject('公关')");p.wait_for_function("currentSubject==='公关'&&ALL_QUESTIONS.length===115&&!requestedSubject")
  assert p.evaluate("JSON.parse(localStorage.getItem('studyhub_progress_公关'))['pr-2026-p3-short-09']")=='已复习'
  print(f'PASS {width}: exact subject ordering (saved={saved}), 115 records, peer grading despite dispute, multiple, judge and subjective, unchanged management bank',flush=True)
  p.close()
 b.close()
server.shutdown()
