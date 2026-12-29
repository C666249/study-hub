"""Actual Study Hub quiz -> precise chapter node -> back regression."""
import argparse,http.server,threading,pathlib
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--mermaid',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width in (390,320):
  ctx=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  ctx.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  ctx.route('https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',lambda r:r.fulfill(path=args.mermaid,content_type='application/javascript'))
  ctx.route('https://**',lambda r:r.fallback() if ('cdn.tailwindcss.com' in r.request.url or 'mermaid@10/dist/mermaid.min.js' in r.request.url) else r.abort())
  ctx.add_init_script("Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});localStorage.setItem('studyhub_last_subject','管理学');")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("ALL_QUESTIONS.length===433&&!requestedSubject")
  cases=[f'mgmt2026-ch{i}-single-1' for i in range(6,14)]+['mgmt2026-ch12-single-12','mgmt2026-ch7-single-14','mgmt2026-ch2-single-13','mgmt2026-ch13-single-12','mgmt2026-ch13-single-13','mgmt2026-ch13-single-14','mgmt2026-ch13-single-15','mgmt2026-ch13-single-16','mgmt2026-ch13-single-20']
  for qid in cases:
   p.evaluate("qid=>startPractice({searchIds:qid})",qid);p.wait_for_selector('#quiz-screen')
   p.locator('.option-btn').first.click()
   link=p.evaluate("qid=>window.StudyHubKnowledgeLinks[qid]",qid)
   a=p.locator(f'a[data-knowledge-question="{qid}"]');a.wait_for(state='visible');a.click()
   p.wait_for_selector('#knowledge-overlay iframe.is-ready')
   frame=p.frame_locator('#knowledge-overlay iframe')
   frame.locator(f'[data-id="{link["node"]}"] .title-ink').wait_for(state='visible')
   assert frame.locator(f'[data-id="{link["node"]}"] .title-ink').inner_text()==link['title'],qid
   frame.get_by_role('link',name='返回学习系统').click()
   p.wait_for_selector('#knowledge-overlay',state='detached')
   assert p.evaluate('questionList[currentQuestionIndex].id')==qid
   assert p.evaluate('!!userAnswers[questionList[currentQuestionIndex].id]')
   p.evaluate('goBack()');p.wait_for_function("currentView==='home'")
  assert not errors,errors
  print(f'{width}px: {len(cases)} actual graded question link clicks, exact node visible, return same answered question PASS',flush=True)
  ctx.close()
 browser.close()
