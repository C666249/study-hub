#!/usr/bin/env python3
"""Discard a real 976-question mock without touching any study ledger."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script("localStorage.setItem('studyhub_last_subject','治安管理学')")
  page.goto(url,wait_until='domcontentloaded')
  subject='治安管理学';home=lambda:page.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&currentView==='home'&&!requestedSubject")
  home();assert page.evaluate('mockEligible().length')==976
  def pane():
   t=page.locator('#mock-exam-toggle');t.scroll_into_view_if_needed()
   if t.get_attribute('aria-expanded')=='false':t.click()
   page.wait_for_function("document.getElementById('mock-exam-drawer').style.height==='auto'")
  def back():page.get_by_role('button',name='← 返回',exact=True).click();home();pane()
  def ledgers():
   return page.evaluate("()=>Object.fromEntries(Object.keys(localStorage).sort().filter(k=>/studyhub_(progress_|wrong_|wrong_counts_|wrong_history_|latest_wrong_|fav_|redo_v1_|knowledge_notes|notes|notebook|mock_exam_v1_统计学)/.test(k)).map(k=>[k,localStorage.getItem(k)]))")
  page.evaluate("""()=>{const q=mockEligible()[0];localStorage.setItem(STORAGE_KEY,JSON.stringify({[q.id]:'A'}));localStorage.setItem(FAVORITES_KEY,JSON.stringify([q.id]));localStorage.setItem(wrongAttemptKey(),JSON.stringify({[q.id]:3}));localStorage.setItem(wrongHistoryKey(),JSON.stringify({[q.id]:{1:'B',2:'B',3:'C'}}));localStorage.setItem(redoStorageKey(),JSON.stringify({anchor:{id:'rnd',ids:[q.id],answers:{},cursor:q.id}}));localStorage.setItem('studyhub_knowledge_notes_v1','{"keep":"sample"}');localStorage.setItem('studyhub_progress_统计学','{"keep":"A"}');localStorage.setItem('studyhub_mock_exam_v1_统计学','{"active":{"id":"other"}}');const data=mockData();data.history=[{id:'completed',finishedAt:Date.now()-5000,scored:50,correct:45,total:50,selfReview:0}];saveMockData(data);render()}""")
  pane();page.locator('#mock-exam-count').fill('976');page.locator('#mock-exam-start').click();page.wait_for_selector('#quiz-screen');assert page.evaluate('questionList.length===976&&getAnsweredCount()===0');old_id=page.evaluate('currentMockSession.id');back()
  assert '0/976' in page.locator('.mock-resume').inner_text();page.locator('#mock-exam-count').fill('50');assert page.locator('#mock-exam-start').is_disabled();before=ledgers();history=page.evaluate('mockData().history')
  page.locator('.mock-abandon').scroll_into_view_if_needed();page.screenshot(path=str(out/f'{width}-pending-976.png'))
  page.locator('.mock-abandon').click();assert page.locator('#mock-abandon-dialog').count()==0;assert page.evaluate('mockData().active===null');assert ledgers()==before and page.evaluate('mockData().history')==history
  assert page.locator('#mock-exam-count').input_value()=='50' and not page.locator('#mock-exam-start').is_disabled()
  # The old browser-forward route is no longer allowed to resurrect its mock.
  page.go_forward();home();pane();assert page.evaluate('mockData().active===null') and ledgers()==before
  page.locator('#mock-exam-count').fill('50');page.locator('#mock-exam-start').click();page.wait_for_selector('#quiz-screen');assert page.evaluate('questionList.length===50&&getAnsweredCount()===0&&currentMockSession.id!=='+json.dumps(old_id))
  # Grade a real incorrect answer and retain its cumulative error even on abandon.
  q=page.evaluate("()=>questionList.find(q=>q.type==='single'&&q.answer&&Object.keys(q.options).length>1)")
  assert q
  wrong=next(k for k in q['options'] if k!=q['answer']);count=page.evaluate('id=>wrongAttemptCount(id)',q['id'])
  page.evaluate("([id,a])=>{turnQuizQuestion(questionList.findIndex(q=>q.id===id));submitAnswer(id,a)}",[q['id'],wrong]);assert page.evaluate('id=>wrongAttemptCount(id)',q['id'])==count+1
  back();assert '1/50' in page.locator('.mock-resume').inner_text();before=ledgers();old=page.evaluate('mockData().active');page.locator('.mock-abandon').click();d=page.locator('#mock-abandon-dialog');assert d.is_visible() and '1 / 50' in d.inner_text();page.screenshot(path=str(out/f'{width}-confirm.png'))
  d.locator('[data-reset-cancel]').click();page.wait_for_function('!history.state.modal');assert page.evaluate('mockData().active')==old and ledgers()==before
  page.locator('.mock-abandon').click();page.go_back();page.wait_for_function('!history.state.modal');assert not d.count() and page.evaluate('mockData().active')==old
  page.locator('.mock-abandon').click();d.locator('[data-reset-confirm]').click();page.wait_for_function('!history.state.modal');assert page.evaluate('mockData().active===null') and page.evaluate('mockData().history')==history and ledgers()==before
  assert not page.locator('#mock-exam-start').is_disabled();page.reload(wait_until='domcontentloaded');home();pane();assert page.evaluate('mockData().active===null') and page.evaluate('mockData().history')==history and ledgers()==before
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  assert not errors,errors
  print(f'{width}px {reduced}: 976→50 zero-answer discard, stale forward safety, partial cancel/Back/confirm, real wrong attempt, completed records and all ledgers preserved, reload PASS',flush=True)
  page.close()
 browser.close()
