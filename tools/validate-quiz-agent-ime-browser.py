import argparse,http.server,threading,pathlib
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--old',action='store_true');ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path.cwd()
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  u=unquote(urlsplit(path).path);return str(root/(u[len('/study-hub/'):] if u.startswith('/study-hub/') else u.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for mode in ['legacy-native','browser','owned-native']:
  native=mode!='browser';owned=mode=='owned-native'
  page=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2.5,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36'+(' StudyHubAndroid/1.2.12' if native else ''))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function("ALL_QUESTIONS.length>0&&currentView==='home'")
  page.evaluate("startPractice({shuffle:false})")
  page.locator('#quiz-c-dock .quiz-c-ai').click()
  page.wait_for_selector('.map-agent-host.is-open .map-agent-panel')
  page.wait_for_timeout(500)
  def state():
   return page.evaluate("""()=>{let host=document.querySelector('.map-agent-host'),p=host.querySelector('.map-agent-panel');return {host:host.getBoundingClientRect().bottom,panel:p.getBoundingClientRect().bottom,visible:visualViewport.height+visualViewport.offsetTop,css:host.style.getPropertyValue('--agent-keyboard'),ime:host.classList.contains('agent-ime')}}""")
  def frame(bottom,visible,phase='end'):
   page.evaluate('([bottom,visible,phase,owned])=>window.studyHubAgentImeFrame(phase,bottom*devicePixelRatio,visible,owned)',[bottom,visible,phase,owned])
   page.wait_for_timeout(250)
  if native:frame(844,False)
  page.locator('.map-agent-input').focus()
  if native:
   # Native callback can bridge actual keyboard top before WebView resizes.
   frame(530,True,'progress');pre=state();assert abs(pre['panel']-(844 if owned else 530))<2,pre
  page.set_viewport_size({'width':390,'height':530});page.wait_for_timeout(250)
  if native:frame(216,True) # emulate duplicate IME offset on already-resized host
  resized=state();print(mode,'resized',resized,flush=True)
  if args.old and native and not owned:
   assert resized['visible']-resized['panel']>200,resized
  else:assert abs(resized['panel']-resized['visible'])<2,resized
  # Hide keyboard: no residual displacement after either native or browser updates.
  if native:frame(530,False)
  page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(300)
  if native:frame(844,False)
  end=state();assert abs(end['panel']-844)<2,end
  print('closed',end,flush=True)
  page.close()
 b.close()
