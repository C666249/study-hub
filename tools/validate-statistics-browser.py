"""Statistics bank and subject-order regression via actual production UI."""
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
  c=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  c.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  c.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  c.add_init_script("""if(!localStorage.getItem('statistics_seed')){localStorage.setItem('statistics_seed','1');localStorage.setItem('studyhub_last_subject','管理学');localStorage.setItem('studyhub_progress_马原','{"keep":"A"}');localStorage.setItem('studyhub_progress_管理学','{"keep":"B"}');}""")
  p=c.new_page();p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&!requestedSubject")
  pills=p.locator('.subject-pill');assert pills.all_text_contents()==['刑事诉讼法学','治安管理学','管理学','统计学','行政法','行测','马原']
  pills.get_by_text('统计学',exact=True).click();p.wait_for_function("currentSubject==='统计学'&&ALL_QUESTIONS.length===58&&!requestedSubject")
  assert '统计学' in p.locator('.subject-pill[aria-pressed=true]').inner_text()
  def start(n):
   p.evaluate("(id)=>startPractice({searchIds:id})",f'stat-review-2026-{n:02d}');p.wait_for_selector('#quiz-screen')
  def back():
   p.get_by_role('button',name='← 返回',exact=True).click();p.wait_for_function("currentView==='home'")
  start(4);p.locator('.option-btn').nth(1).click();assert p.locator('#quiz-answer-feedback .study-option').count()==4;assert '322.6944' in p.locator('#quiz-answer-feedback').inner_text();back()
  for n,expected in [(10,1),(11,1),(24,1),(34,1),(35,1),(37,1),(38,2)]:
   start(n);print('image',width,n,p.evaluate("Array.from(document.querySelectorAll('#quiz-question-card img')).map(x=>[x.src,x.complete,x.naturalWidth])"),flush=True);p.wait_for_function("(n)=>{const imgs=[...document.querySelectorAll('#quiz-question-card img')];return imgs.length>=n&&imgs.every(i=>i.complete&&i.naturalWidth>0)}",arg=expected);back()
  start(54);p.locator('.option-btn').nth(3).click();assert '原卷标C' in p.locator('#quiz-answer-feedback').inner_text();back()
  start(55);p.locator('[data-multi-key="B"]').click();p.locator('[data-multi-key="D"]').click();p.locator('#quiz-multi-confirm').click();assert p.evaluate("userAnswers['stat-review-2026-55']==='BD'");assert p.locator('#quiz-answer-feedback .study-option').count()==4;back()
  start(61);p.locator('#quiz-review-state').click();assert p.locator('#quiz-review-state').inner_text()=='已复习';back()
  p.reload(wait_until='domcontentloaded');p.wait_for_function("currentSubject==='统计学'&&ALL_QUESTIONS.length===58&&!requestedSubject")
  assert p.evaluate("JSON.parse(localStorage.getItem('studyhub_progress_统计学'))['stat-review-2026-04']==='B'")
  assert p.evaluate("localStorage.getItem('studyhub_progress_马原')")== '{"keep":"A"}'
  assert p.evaluate("localStorage.getItem('studyhub_progress_管理学')")== '{"keep":"B"}'
  print(f'{width}px: subject order, 58 rows, image assets, scoring, dispute, multiple & self-review, reload/other records retained')
  c.close()
 browser.close()
