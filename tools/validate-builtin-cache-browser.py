#!/usr/bin/env python3
"""Use real browser IndexedDB and real Study Hub controls on an isolated origin."""
import argparse,hashlib,http.server,json,pathlib,threading,time
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
paths=['/study-hub/v1.2/data/刑事诉讼法学.json','/study-hub/data/criminal-procedure-finals.json','/study-hub/v1.2/data/管理学.json']
main,archive,mgmt=paths
bodies={p:(root/p.removeprefix('/study-hub/')).read_bytes() for p in paths}
requests={p:0 for p in paths};mode={p:'ok' for p in paths}
gate=threading.Event();gate.set()
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
 def do_GET(self):
  p=unquote(urlsplit(self.path).path)
  if p in ('/study-hub/','/study-hub/index.html'):
   versions={p:hashlib.sha256(data).hexdigest()[:20] for p,data in bodies.items()}
   b=(root/'index.html').read_text().replace('</head>','<script type="application/json" id="studyhub-bank-revisions">'+json.dumps(versions,ensure_ascii=False)+'</script></head>').encode()
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b);return
  if p in paths:
   requests[p]+=1
   if mode[p]=='hold':gate.wait(22)
   elif mode[p]=='slow':time.sleep(13)
   elif mode[p]=='fail':self.send_error(503);return
   b=bodies[p];self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers()
   try:self.wfile.write(b)
   except (BrokenPipeError,ConnectionResetError):pass
   return
  return super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 context.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
 context.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
 context.add_init_script("""Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});if(!localStorage.getItem('cache-test')){localStorage.setItem('cache-test','1');localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_progress_刑事诉讼法学',JSON.stringify({'cxlf-hw1-q01':'A'}));localStorage.setItem('studyhub_fav_刑事诉讼法学',JSON.stringify(['cxlf-hw1-q01']));localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'keep':'B'}));}""")
 page=context.new_page()
 mode[archive]='fail';page.goto(url,wait_until='domcontentloaded')
 page.wait_for_function("document.getElementById('subject-load-status').textContent.includes('1/2')")
 assert requests[main]==1 and requests[archive]==2,requests
 assert page.evaluate('ALL_QUESTIONS.length')==0,'partial bank became playable'
 # Reopen before retry, proving the successful half was actually persisted.
 mode[archive]='slow';page.reload(wait_until='domcontentloaded')
 page.wait_for_function("document.querySelector('#subject-wait-detail')?.textContent.includes('1/2')")
 before=time.monotonic();page.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject",timeout=28000)
 assert time.monotonic()-before>=11 and requests[main]==1 and requests[archive]==3,requests
 saved=page.evaluate("()=>Object.fromEntries(['studyhub_progress_刑事诉讼法学','studyhub_fav_刑事诉讼法学','studyhub_progress_管理学'].map(k=>[k,localStorage.getItem(k)]))")
 # A fresh page and unavailable bank endpoints must still open the full locally stored subject.
 mode[main]=mode[archive]='fail';start=time.monotonic();page.reload(wait_until='domcontentloaded')
 page.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject",timeout=5000)
 assert requests[main]==1 and requests[archive]==3,requests
 print(f'first partial retained across reload; 13s delayed second file succeeds; cached cold open {time.monotonic()-start:.2f}s, zero bank requests',flush=True)
 # Only archive changes. Hold it while using the old snapshot.
 rows=json.loads(bodies[archive]);target=rows[0]['id'];rows[0]['explanation']+=' CACHE-TEST-REV2';bodies[archive]=json.dumps(rows,ensure_ascii=False).encode()
 mode[main]='fail';mode[archive]='hold';gate.clear()
 page.reload(wait_until='domcontentloaded');page.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject",timeout=5000)
 assert page.locator('#subject-load-status').inner_text().startswith('正在后台更新')
 assert page.evaluate("ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV2')")==False
 page.evaluate("startPractice({archive:true,shuffle:false})");page.wait_for_selector('#quiz-screen')
 assert page.evaluate("currentView")=='quiz'
 gate.set();page.wait_for_function("SUBJECT_DATA['刑事诉讼法学'][895].explanation.includes('CACHE-TEST-REV2')")
 assert page.evaluate("currentView==='quiz'&&!ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV2')")
 assert requests[main]==1 and requests[archive]==4,requests
 page.evaluate("goBack()");page.wait_for_function("currentView==='home'")
 page.locator('.subject-pill[data-subject="刑事诉讼法学"]').click()
 page.wait_for_function("ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV2')")
 assert page.evaluate("()=>Object.fromEntries(['studyhub_progress_刑事诉讼法学','studyhub_fav_刑事诉讼法学','studyhub_progress_管理学'].map(k=>[k,localStorage.getItem(k)]))")==saved
 mode[archive]='fail';page.reload(wait_until='domcontentloaded')
 page.wait_for_function("ALL_QUESTIONS.length===1190&&ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV2')&&!requestedSubject")
 assert requests[main]==1 and requests[archive]==4,requests
 print('revision update downloads only changed archive; old snapshot usable during update, quiz stable, explicit revisit and reload show full new snapshot; progress/favorite/other subject preserved',flush=True)
 # Failure with a complete snapshot: new version unavailable, old complete data remains.
 rows[0]['explanation']+=' CACHE-TEST-REV3';bodies[archive]=json.dumps(rows,ensure_ascii=False).encode()
 page.reload(wait_until='domcontentloaded')
 page.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject")
 page.wait_for_function("document.getElementById('subject-load-status').textContent.includes('更新暂未成功')")
 assert page.evaluate("ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV2')&&!ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV3')")
 assert requests[main]==1 and requests[archive]==6,requests
 mode[archive]='ok';page.locator('.subject-pill[data-subject="刑事诉讼法学"]').click()
 page.wait_for_function("SUBJECT_DATA['刑事诉讼法学'][895].explanation.includes('CACHE-TEST-REV3')")
 page.locator('.subject-pill[data-subject="刑事诉讼法学"]').click()
 page.wait_for_function("ALL_QUESTIONS[895].explanation.includes('CACHE-TEST-REV3')")
 assert requests[archive]==7 and requests[main]==1
 print('failed update keeps previous complete bank; explicit retry recovers without fetching unchanged main bank',flush=True)
 browser.close()
