#!/usr/bin/env python3
"""Measure same-origin cached UI-only upgrade under controlled 180ms asset RTT."""
import argparse,hashlib,http.server,json,pathlib,re,threading,time
from urllib.parse import urlsplit,unquote,urljoin
from collections import Counter
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
source=(root/'index.html').read_text()
old='ac0e1d8522f2daf73563afc5e0bcc75dadf5c46f';new='29243ebf47b367c1b8eb9558521e02309a66c543'
banks=json.loads(re.search(r'const SUBJECT_BANKS = (\{[\s\S]*?\});',source).group(1))
bank_paths=[x for vals in banks.values() for x in (vals if isinstance(vals,list) else [vals])]
bank_revs={p:hashlib.sha256((root/p.removeprefix('/study-hub/')).read_bytes()).hexdigest()[:20] for p in bank_paths}
req=Counter();sent=Counter();mode=['global',old]
pattern=re.compile(r'(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"]+)(")')
def stamp(m):
 a,u,b=m.groups()
 if u=='https://cdn.tailwindcss.com':return a+'/__cdn/tailwind.js'+b
 if u.startswith(('https://cdn.jsdelivr.net/',)):return a+'/__cdn/empty.js'+b
 if re.match(r'^(?:https?:|//|data:|#)',u) or not re.search(r'\.(?:js|mjs|css)(?:[?#]|$)',u,re.I):return m.group(0)
 local=unquote(urlsplit(urljoin('/study-hub/v1.2/',u)).path)
 assert local.startswith('/study-hub/'),local
 asset=root/local.removeprefix('/study-hub/')
 rev=mode[1] if mode[0]=='global' else hashlib.sha256(asset.read_bytes()).hexdigest()[:20]
 return a+u+('&' if '?' in u else '?')+'rev='+rev+b
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def deliver(self,b,typ,cache='public,max-age=600'):
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control',cache);self.end_headers()
  try:self.wfile.write(b)
  except (BrokenPipeError,ConnectionResetError):pass
 def do_GET(self):
  path=unquote(urlsplit(self.path).path)
  if path in ('/study-hub/','/study-hub/index.html'):
   h=source if mode[1]==new else source.replace('function wrongCountTone(count){return count===0?0:count===1?3:4;}','function wrongCountTone(count){return Math.max(0,Math.min(4,count));}')
   h=h.replace('</head>','<meta name="studyhub-revision" content="'+mode[1]+'"><script id="studyhub-bank-revisions" type="application/json">'+json.dumps(bank_revs,ensure_ascii=False)+'</script></head>')
   self.deliver(pattern.sub(stamp,h).encode(),'text/html; charset=utf-8','no-store');return
  if path=='/__cdn/tailwind.js':self.deliver(pathlib.Path(args.tailwind).read_bytes(),'application/javascript');return
  if path=='/__cdn/empty.js':self.deliver(b'','application/javascript');return
  if not path.startswith('/study-hub/'):self.send_error(404);return
  f=root/path.removeprefix('/study-hub/')
  if not f.is_file():self.send_error(404);return
  b=f.read_bytes();ext=f.suffix.lower()
  if ext in ('.js','.mjs','.css'):
   req['assets']+=1;sent['assets']+=len(b);time.sleep(.18)
  elif path in bank_paths:req['banks']+=1;sent['banks']+=len(b)
  self.deliver(b,{'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'}.get(ext,'application/octet-stream'))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for strategy in ['global','content']:
  mode[:]=[strategy,old];req.clear();sent.clear()
  ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  # No Playwright routes: they disable browser HTTP cache.
  ctx.add_init_script("""Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'2g'}});if(!localStorage.getItem('cache-diagnostic')){localStorage.setItem('cache-diagnostic','1');localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_progress_刑事诉讼法学','{"cxlf-hw1-q01":"A"}');localStorage.setItem('studyhub_fav_刑事诉讼法学','["cxlf-hw1-q01"]');}""")
  p=ctx.new_page()
  def open_page(p,url):
   t=time.monotonic();p.goto(url,wait_until='domcontentloaded');p.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject&&currentView==='home'",timeout=60000)
   return round(time.monotonic()-t,3)
  cold=open_page(p,url+'?old')
  initial={'elapsed':cold,'assets':req['assets'],'bytes':sent['assets'],'banks':req['banks']}
  saved=p.evaluate("()=>[localStorage.getItem(STORAGE_KEY),localStorage.getItem(FAVORITES_KEY)]")
  assert initial['assets']>=30 and initial['banks']==2,initial
  p.close();mode[1]=new;req.clear();sent.clear()
  p=ctx.new_page();elapsed=open_page(p,url+'?new')
  after={'elapsed':elapsed,'assets':req['assets'],'bytes':sent['assets'],'banks':req['banks']}
  assert p.evaluate("()=>[localStorage.getItem(STORAGE_KEY),localStorage.getItem(FAVORITES_KEY)]")==saved
  assert after['banks']==0,after
  print(strategy,'old cold',initial,'UI-only upgrade',after,flush=True)
  results[strategy]=(initial,after);ctx.close()
 browser.close()
assert results['global'][1]['assets']>=30 and results['content'][1]['assets']==0,results
assert results['global'][1]['elapsed']>results['content'][1]['elapsed']+0.5,results
print('PASS same profile, slow requests: unchanged boot assets reuse; full bank and study records preserved',flush=True)
