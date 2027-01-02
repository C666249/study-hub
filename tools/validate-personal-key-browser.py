"""Mobile personal-Key onboarding: no shared request, direct route, unchanged local data."""
import argparse,http.server,pathlib,threading,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-personal-key');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,p):
  p=unquote(urlsplit(p).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (320,390,430):
  p=browser.new_page(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
  p.set_default_timeout(15000);requests=[];errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_last_subject','管理学');")
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'")
  p.evaluate(r"""()=>{window.personalRequests=[];const native=window.fetch.bind(window);window.fetch=(url,opts)=>{const target=String(url);if(target.includes('chat/completions')||target.includes('chatgpt.site')){personalRequests.push([target,new Headers(opts?.headers).get('Authorization')]);return Promise.resolve(new Response('data: '+JSON.stringify({choices:[{delta:{content:'OK'}}]})+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}}))}return native(url,opts)}}""" )
  p.evaluate("startPractice({redo:true})");p.locator('#quiz-c-dock .quiz-c-ai').tap();p.wait_for_function('StudyHubMapAgentUI.isOpen()')
  inp=p.locator('.map-agent-input');inp.fill('验证个人配置');p.locator('.map-agent-send').tap()
  settings=p.locator('.agent-config-layer.is-open .map-agent-config');settings.wait_for()
  key=settings.locator('.map-agent-key');assert key.input_value()=='' and not key.evaluate('(e)=>e.readOnly')
  assert '② API Key → 创建并复制' in settings.inner_text() and '③ 返回此处粘贴' in settings.inner_text()
  assert settings.locator('a').get_attribute('href')=='https://platform.agnes-ai.cn/'
  assert p.evaluate("personalRequests")==[]
  p.screenshot(path=str(out/f'{width}-guide.png'))
  key.fill('synthetic-personal-key');settings.get_by_role('button',name='保存',exact=True).tap()
  p.wait_for_function("!document.querySelector('.agent-config-layer')")
  assert p.evaluate("localStorage.getItem('studyhub_agnes_key_cn')")=='synthetic-personal-key'
  assert inp.input_value()=='验证个人配置'
  p.locator('.map-agent-send').tap()
  try:p.wait_for_function("document.querySelector('.map-agent-log').textContent.includes('OK')")
  except Exception:print('diagnostic',p.evaluate('personalRequests'),errors,p.locator('.map-agent-log').inner_text(),flush=True);raise
  requests=p.evaluate('personalRequests');assert requests==[['https://api.agnes-ai.cn/v1/chat/completions','Bearer synthetic-personal-key']],requests
  p.wait_for_function('!StudyHubMapAgentUI.isBusy()')
  p.locator('.map-agent-settings').tap();settings.wait_for()
  assert settings.locator('.map-agent-key').input_value()=='synthetic-personal-key' and '② API Key' not in settings.inner_text()
  assert not [e for e in errors if e!='mermaid is not defined'],errors
  p.close();print(f'PASS {width}: no anonymous request, guided setup, preserved draft, direct personal-key stream, persisted key',flush=True)
 browser.close()
server.shutdown()
