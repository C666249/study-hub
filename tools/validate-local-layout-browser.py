"""Reproduce CDN failure, then prove the same-origin runtime restores base layout."""
import argparse,http.server,pathlib,threading,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--captures',default='/tmp/studyhub-local-layout');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,p):
  p=unquote(urlsplit(p).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,mode in [(390,'blocked-old'),(320,'fixed'),(390,'fixed'),(430,'fixed')]:
  p=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
  p.set_default_timeout(20000);blocked=[];local=[]
  def external(r):blocked.append(r.request.url);r.abort()
  p.route('https://**',external)
  if mode=='blocked-old':
   def old(r):
    res=r.fetch();r.fulfill(response=res,body=res.text().replace('/study-hub/assets/vendor/tailwindcss/3.4.17.js','https://cdn.tailwindcss.com'))
   p.route(url,old)
  p.on('response',lambda r:local.append((r.url,r.status)) if 'assets/vendor/tailwindcss' in r.url else None)
  p.add_init_script("localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_theme','ice');localStorage.setItem('studyhub_agnes_key_cn','synthetic-layout-fixture');")
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length===1190&&currentView==='home'&&!requestedSubject")
  if mode=='fixed':p.wait_for_function("getComputedStyle(document.querySelector('.hw-action-head .flex')).display==='flex'")
  metrics=p.evaluate("""()=>({heading:getComputedStyle(document.querySelector('#app h1')).fontSize,headingParent:getComputedStyle(document.querySelector('#app h1').parentElement).display,cardPadding:getComputedStyle(document.querySelector('#hw-section .glass-card')).paddingTop,row:getComputedStyle(document.querySelector('.hw-action-head .flex')).display,overflow:document.documentElement.scrollWidth-innerWidth})""")
  p.screenshot(path=str(out/f'{width}-{mode}.png'))
  if mode=='blocked-old':
   assert metrics['row']!='flex' and metrics['cardPadding']=='0px' and any('cdn.tailwindcss.com' in x for x in blocked),metrics
  else:
   assert metrics['row']=='flex' and metrics['headingParent']=='flex' and metrics['cardPadding']=='16px' and metrics['heading']=='24px',metrics
   assert len(local)==1 and local[0][1]==200 and not any('cdn.tailwindcss.com' in x for x in blocked),[local,blocked]
   assert metrics['overflow']<=1 and p.evaluate("localStorage.getItem('studyhub_agnes_key_cn')")=='synthetic-layout-fixture',metrics
   p.evaluate("startPractice({shuffle:false})");p.wait_for_selector('#quiz-question-card')
   p.wait_for_function("getComputedStyle(document.querySelector('#quiz-question-card')).display!=='none'")
   p.screenshot(path=str(out/f'{width}-quiz.png'))
  print(mode,width,json.dumps(metrics),flush=True);p.close()
 browser.close()
server.shutdown()
