"""Regression for teacher-key vs provisional grading and retained progress."""
import argparse,http.server,pathlib,threading
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [320,390]:
  context=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  context.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  context.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  context.add_init_script("""if(!localStorage.getItem('reference_test_seed')){
   localStorage.setItem('reference_test_seed','1');localStorage.setItem('studyhub_last_subject','治安管理学');
   localStorage.setItem('studyhub_progress_治安管理学',JSON.stringify({'ps-intro-01':'A','ps-intro-02':'A'}));
   localStorage.setItem('studyhub_wrong_counts_治安管理学',JSON.stringify({'ps-cases-01':3}));
   localStorage.setItem('studyhub_wrong_治安管理学',JSON.stringify(['ps-cases-01']));
   localStorage.setItem('studyhub_fav_治安管理学',JSON.stringify(['ps-cases-01']));
   localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'keep':'A'}));
  }""")
  page=context.new_page();page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  assert page.evaluate("ALL_QUESTIONS.filter(q=>q.unpublishedPlatform).length")==106
  assert page.evaluate("ALL_QUESTIONS.filter(q=>q.pendingPlatform).length")==2
  assert page.evaluate("wrongAttemptCount('ps-intro-01')===1&&wrongAttemptCount('ps-intro-02')===0&&wrongAttemptCount('ps-cases-01')===3&&getWrongQuestions().includes('ps-intro-01')")
  assert page.evaluate("wrongHistoryFor('ps-intro-01')[1]")== 'A'
  page.reload(wait_until='domcontentloaded');page.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  assert page.evaluate("wrongAttemptCount('ps-intro-01')===1")
  page.evaluate("startPractice({searchIds:'ps-intro-01,ps-intro-02,ps-intro-03'})");page.wait_for_selector('#quiz-screen')
  page.evaluate("turnQuizQuestion(questionList.findIndex(q=>q.id==='ps-intro-01'))")
  assert '参考答案' in page.locator('#quiz-answer-feedback').inner_text()
  assert '学习通官方答案未公布' in page.locator('#quiz-answer-feedback').inner_text()
  page.evaluate("turnQuizQuestion(questionList.findIndex(q=>q.id==='ps-intro-03'))")
  page.locator('.option-btn').first.click()
  assert page.evaluate("wrongAttemptCount('ps-intro-03')===1")
  assert '学习通官方答案未公布' in page.locator('#quiz-answer-feedback').inner_text()
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  page.evaluate("startPractice({searchIds:'ps-emergency-01'})");page.wait_for_selector('#quiz-screen')
  page.locator('.option-btn').nth(1).click()
  assert '学习通AI讲解' in page.locator('#quiz-answer-feedback').inner_text()
  assert '学习通官方答案未公布' not in page.locator('#quiz-answer-feedback').inner_text()
  assert page.evaluate("localStorage.getItem('studyhub_progress_管理学')")== '{"keep":"A"}'
  assert page.evaluate("wrongAttemptCount('ps-cases-01')") == 3
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  page.evaluate("startPractice({searchIds:'ps-duty-02'})");page.wait_for_selector('#quiz-screen')
  page.locator('.option-btn').nth(1).click()
  assert page.locator('#quiz-answer-feedback .study-option').count()==4
  assert '女性身体' in page.locator('#quiz-answer-feedback').inner_text()
  assert page.evaluate("Object.keys(StudyHubQuizAnnotations.get(ALL_QUESTIONS.find(q=>q.id==='ps-duty-02'))).join('') === 'B'")
  page.wait_for_selector('#quiz-question-card .quiz-annotation-target',state='attached')
  assert page.locator('#quiz-annotation-eye').is_visible()
  for qid,key_index in [('ps-duty-06',2),('ps-org-08',3),('ps-intro-04',2),('ps-cases-04',3),('ps-cases-51',1),('ps-venues-29',0),('ps-emergency-01',1)]:
   page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
   page.evaluate("(id)=>startPractice({searchIds:id})",qid);page.wait_for_selector('#quiz-screen')
   page.locator('.option-btn').nth(key_index).click()
   fb=page.locator('#quiz-answer-feedback')
   assert fb.locator('.study-option').count()==4
   assert '逐项理由' in fb.inner_text()
   assert page.locator('#quiz-annotation-eye').is_visible()
   assert page.locator('#quiz-question-card .quiz-annotation-target').count()>0
   if qid=='ps-org-08': assert '学习通官方答案未公布' in fb.inner_text()
   if qid=='ps-duty-06': assert '一般时限' in fb.inner_text()
  print(f'{width}px: reference answer warning, migrated previous wrong once, new correctly scored click, real AI source distinction and unrelated records preserved')
  context.close()
 browser.close()
