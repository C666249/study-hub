"""Test actual home, source groups, chapter pools and preserved records."""
import argparse,http.server,pathlib,threading,json
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
bank=json.loads((root/'data/public-security-hukou.json').read_text())
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [320,390]:
  c=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
  c.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  c.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  c.add_init_script("""if(!localStorage.getItem('za_chapter_seed')){localStorage.setItem('za_chapter_seed','1');localStorage.setItem('studyhub_last_subject','治安管理学');localStorage.setItem('studyhub_progress_治安管理学','{"ps-cases-01":"D"}');localStorage.setItem('studyhub_progress_管理学','{"keep":"B"}');}""")
  p=c.new_page();p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  groups=p.evaluate("publicSecurityHomeworkGroups(ALL_QUESTIONS)")
  assert [(g['label'],len(g['items'])) for g in groups]==[('学习通',8),('资料补充练习',10)],groups
  assert p.locator('#hw-section .hub-group-control').count()==2
  if not p.locator('#kp-section').is_visible():p.locator('[aria-controls=kp-section]').click()
  cards=p.locator('[data-public-security-chapter]')
  assert cards.count()==11
  data=p.evaluate('publicSecurityChapters')
  assert [i for ch in data for i in ch['questionIds']].__len__()==978
  assert set(i for ch in data for i in ch['questionIds'])==set(q['id'] for q in bank)
  def back():
   p.get_by_role('button',name='← 返回',exact=True).click();p.wait_for_function("currentView==='home'")
   if not p.locator('#kp-section').is_visible():p.locator('[aria-controls=kp-section]').click()
  for ch in data:
   card=p.locator('[data-public-security-chapter="'+ch['id']+'"]')
   assert '学习通' in card.inner_text() and '资料' in card.inner_text()
   card.click();p.wait_for_selector('#quiz-screen')
   assert p.evaluate('questionList.map(q=>q.id)')==ch['questionIds'],ch
   back()
  for group in groups:
   for hw in group['items']:
    p.evaluate('(hw)=>startPractice({hw})',hw);p.wait_for_selector('#quiz-screen')
    assert p.evaluate('questionList.map(q=>q.id)')==[q['id'] for q in bank if q['homework']==hw]
    back()
  p.reload(wait_until='domcontentloaded');p.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  assert p.evaluate("JSON.parse(localStorage.getItem('studyhub_progress_治安管理学'))['ps-cases-01']==='D'")
  assert p.evaluate("localStorage.getItem('studyhub_progress_管理学')")== '{"keep":"B"}'
  p.locator('.subject-pill').get_by_text('刑事诉讼法学',exact=True).click()
  p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length===1190&&!requestedSubject")
  assert p.locator('[data-criminal-topic]').count()==25
  p.evaluate("startPractice({topic:criminalChapters.find(ch=>ch.questionIds.some(id=>ALL_QUESTIONS.some(q=>q.id===id&&!isArchive(q)))).id})")
  p.wait_for_selector('#quiz-screen')
  assert p.evaluate('questionList.length>0')
  print(f'{width}px: 11 chapters/978 unique questions; 8 LearningPass + 10 supplementary sets; all chapter/source pools match; original records and criminal topics preserved',flush=True)
  c.close()
 browser.close()
