"""Regression: objective score denominator excludes self-review questions."""
import argparse,http.server,pathlib,threading,json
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
bank=json.loads((root/'data/statistics-review.json').read_text())
saved={q['id']:q['answer'] for q in bank if q['type']!='short'}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [320,390]:
  c=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
  c.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  c.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  c.add_init_script("if(!localStorage.getItem('score_test_seed')){localStorage.setItem('score_test_seed','1');localStorage.setItem('studyhub_last_subject','统计学');localStorage.setItem('studyhub_progress_统计学',JSON.stringify("+json.dumps(saved,ensure_ascii=False)+"));localStorage.setItem('studyhub_progress_管理学','{\"keep\":\"B\"}');}")
  p=c.new_page();p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='统计学'&&ALL_QUESTIONS.length===58&&!requestedSubject")
  p.locator('#mock-exam-toggle').click();p.locator('#mock-exam-start').click();p.wait_for_selector('#quiz-screen')
  assert p.evaluate("getAnsweredCount()===0")
  p.evaluate("()=>{for(const q of questionList.filter(q=>!reviewOnly(q))){currentQuestionIndex=questionList.findIndex(x=>x.id===q.id);submitAnswer(q.id,q.answer)}}")
  def results(n):
   p.get_by_role('button',name='统计 →').click();p.wait_for_function("currentView==='result'")
   result=p.locator('#app').inner_text()
   assert '55 / 55' in result and '100%' in result and f'自评复习 {n}/3 题（不计分）' in result,result
   p.get_by_role('button',name='继续做题').click();p.wait_for_selector('#quiz-screen')
  results(0)
  for question_id in ['stat-review-2026-61','stat-review-2026-62','stat-review-2026-63']:
   # use current question index with the real view and review control
   p.evaluate("(id)=>{currentQuestionIndex=questionList.findIndex(q=>q.id===id);render();}",question_id)
   if question_id.endswith('63'): assert '标准误是s/√n' in p.locator('.study-dispute').inner_text()
   p.locator('#quiz-review-state').click()
  results(3)
  now=p.evaluate("JSON.parse(localStorage.getItem('studyhub_progress_统计学'))")
  assert {k:now[k] for k in saved}==saved
  assert p.evaluate("localStorage.getItem('studyhub_progress_管理学')")== '{"keep":"B"}'
  p.get_by_role('button',name='← 返回',exact=True).click();p.wait_for_function("currentView==='home'")
  p.locator('.subject-pill').get_by_text('治安管理学',exact=True).click()
  p.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  p.locator('#mock-exam-toggle').click();p.locator('#mock-exam-start').click();p.wait_for_selector('#quiz-screen')
  assert p.evaluate('questionList.length===976&&questionList.every(q=>!q.pendingPlatform)')
  p.get_by_role('button',name='统计 →').click();p.wait_for_function("currentView==='result'")
  assert '0 / 976' in p.locator('#app').inner_text()
  print(f'{width}px: 55/55 before/after reviewing 3 short items, Q63 source note visible, other records unchanged, 976 eligible mixed-source mock items',flush=True)
  c.close()
 browser.close()
