"""2026 management question bank: real mobile browser, grading and historical state."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--mermaid',required=True);a=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
audit=json.loads((root/'tools/management-2026-merge-audit.json').read_text())
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=a.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width in (390,320):
  ctx=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  ctx.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=a.tailwind,content_type='application/javascript'))
  ctx.route('https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',lambda r:r.fulfill(path=a.mermaid,content_type='application/javascript'))
  ctx.route('https://**',lambda r:r.fallback() if ('cdn.tailwindcss.com' in r.request.url or 'mermaid@10/dist/mermaid.min.js' in r.request.url) else r.abort())
  ctx.add_init_script("""Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});
  if(!localStorage.getItem('mgmt-test-seeded')) {
  const set=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  localStorage.setItem('studyhub_last_subject','管理学');
  set('studyhub_progress_管理学',{'mgmt2026-ch7-single-2':'C','mgmt2026-ch10-multiple-2':'ABC','mgmt2026-ch11-single-2':'B','mgmt2026-ch13-single-12':'C','mgmt2026-ch13-single-12-pdf':'A'});
  set('studyhub_wrong_管理学',['mgmt2026-ch7-single-2','mgmt2026-ch11-single-2','mgmt2026-ch13-single-12-pdf']);
  set('studyhub_fav_管理学',['mgmt2026-ch13-single-12','mgmt2026-ch13-single-12-pdf']);
  set('studyhub_wrong_counts_管理学',{'mgmt2026-ch7-single-2':3,'mgmt2026-ch13-single-12':2});
  localStorage.setItem('studyhub_management_pdf_keys_20261222','1');localStorage.setItem('mgmt-test-seeded','1');
  }""")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  assert p.evaluate("ALL_QUESTIONS.filter(q=>q.homework.startsWith('第十三章')).length")==38
  assert p.evaluate("getWrongQuestions().includes('mgmt2026-ch10-multiple-2')&&!getWrongQuestions().includes('mgmt2026-ch7-single-2')&&!getWrongQuestions().includes('mgmt2026-ch11-single-2')")
  assert p.evaluate("getFavorites().includes('mgmt2026-ch13-single-12')&&getFavorites().includes('mgmt2026-ch13-single-12-pdf')")
  assert p.evaluate("wrongAttemptCount('mgmt2026-ch7-single-2')===3&&wrongAttemptCount('mgmt2026-ch13-single-12')===2")
  assert p.evaluate("JSON.parse(localStorage.getItem(STORAGE_KEY))['mgmt2026-ch13-single-12']==='C'&&JSON.parse(localStorage.getItem(STORAGE_KEY))['mgmt2026-ch13-single-12-pdf']==='A'")
  # All restored IDs and older PDF variants remain independent; favorites can be removed normally.
  p.evaluate("saveFavorites(getFavorites().filter(id=>id!=='mgmt2026-ch13-single-12'));saveWrongQuestions(getWrongQuestions().filter(id=>id!=='mgmt2026-ch13-single-12'))")
  assert p.evaluate("!getFavorites().includes('mgmt2026-ch13-single-12')&&getFavorites().includes('mgmt2026-ch13-single-12-pdf')")
  p.evaluate("""let saved=JSON.parse(localStorage.getItem(STORAGE_KEY));delete saved['mgmt2026-ch13-single-12'];localStorage.setItem(STORAGE_KEY,JSON.stringify(saved))""")
  # Actual grading and explicit deep links for all eight restored items.
  for qid in audit['addedIds']:
   q=p.evaluate("id=>ALL_QUESTIONS.find(q=>q.id===id)",qid)
   p.evaluate("id=>startPractice({searchIds:id})",qid);p.wait_for_selector('#quiz-screen')
   for key in q['answer']:
    p.locator('.quiz-c-option').filter(has=p.locator('.quiz-c-letter',has_text=key)).first.click()
   if q['type']=='multiple':p.locator('#quiz-multi-confirm').click()
   p.wait_for_selector('.quiz-answer-comparison')
   assert p.locator('.quiz-answer-comparison dd').last.inner_text()==q['answer'],qid
   assert p.locator('.quiz-answer-comparison dd.is-correct').count(),qid
   link=p.evaluate("id=>window.StudyHubKnowledgeLinks[id]",qid)
   p.locator(f'a[data-knowledge-question="{qid}"]').click();p.wait_for_selector('#knowledge-overlay iframe.is-ready')
   frame=p.frame_locator('#knowledge-overlay iframe')
   frame.locator(f'[data-id="{link["node"]}"] .title-ink').wait_for(state='visible')
   assert frame.locator(f'[data-id="{link["node"]}"] .title-ink').inner_text()==link['title']
   frame.get_by_role('link',name='返回学习系统').click();p.wait_for_selector('#knowledge-overlay',state='detached')
   assert p.evaluate("questionList[currentQuestionIndex].id")==qid
   p.evaluate('goBack()');p.wait_for_function("currentView==='home'")
  p.reload(wait_until='domcontentloaded');p.wait_for_function("ALL_QUESTIONS.length===433&&!requestedSubject")
  for qid in audit['addedIds']:
   assert p.evaluate("id=>!!JSON.parse(localStorage.getItem('studyhub_progress_管理学'))[id]",qid),qid
  assert not errors,errors
  print(f'{width}px: merged 433, restored 8/8 correct grading and source deep links, old IDs distinct, persisted progress / favorite removal / historic error counts PASS',flush=True)
  ctx.close()
 browser.close()
