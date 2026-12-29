#!/usr/bin/env python3
"""Synthetic SSE responses through the real client; real UI, isolated local store, no credentials."""
import argparse,http.server,threading,pathlib,json,time
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-busy-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
seed={'version':1,'active':'original','importedLegacy':True,'sessions':[{'id':'original','title':'原会话','updated':10,'turns':[{'id':'a0','question':'原来问题','answer':'原会话以前的回答','state':'done','references':[]}]},{'id':'other','title':'其他会话','updated':20,'turns':[{'id':'b0','question':'其他问题','answer':'其他会话以前的回答','state':'done','references':[]}]}]}
fixture="""(()=>{
 const native=window.fetch.bind(window),enc=new TextEncoder();window.qaRequests=[];window.qaStreams=[];
 window.fetch=(url,opts={})=>{
  if(!String(url).includes('/chat/completions'))return native(url,opts);
  const body=JSON.parse(opts.body);qaRequests.push({url:String(url),model:body.model,tokens:body.max_tokens,messages:body.messages});
  let closed=false,handle;
  const stream=new ReadableStream({start(ctrl){
   const push=t=>{if(!closed)ctrl.enqueue(enc.encode('data: '+JSON.stringify({choices:[{delta:{content:t}}]})+'\\n\\n'))};
   handle={push,finish(){if(closed)return;closed=true;ctrl.enqueue(enc.encode('data: [DONE]\\n\\n'));ctrl.close()},fail(){if(closed)return;closed=true;ctrl.error(new TypeError('Synthetic stream error'))},aborted:false};
   opts.signal?.addEventListener('abort',()=>{handle.aborted=true;if(!closed){closed=true;ctrl.error(new DOMException('Aborted','AbortError'))}},{once:true});
   qaStreams.push(handle);
  },cancel(){closed=true}});
  return Promise.resolve(new Response(stream,{status:200,headers:{'Content-Type':'text/event-stream'}}));
 };
})();"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,reduced in [(320,'no-preference'),(390,'no-preference'),(1280,'no-preference'),(390,'reduce')]:
  mobile=width<500
  context=browser.new_context(viewport={'width':width,'height':844},is_mobile=mobile,has_touch=mobile,reduced_motion=reduced)
  p=context.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_last_subject','管理学');localStorage.setItem('studyhub_ai_provider','agnes');")
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'")
  p.evaluate("startPractice({redo:true})");p.locator('#quiz-c-dock .quiz-c-ai').click();p.wait_for_function("window.StudyHubMapAgentUI.isOpen()");p.wait_for_timeout(550)
  button=p.locator('.map-agent-provider');cube=p.locator('.agent-provider-cube')
  def tap(): button.tap() if mobile else button.click()
  def matrix(): return cube.evaluate("(e)=>{const m=new DOMMatrixReadOnly(getComputedStyle(e).transform);return {m11:m.m11,m22:m.m22,m23:m.m23,m32:m.m32,x:m.m41,y:m.m42}}")
  def state(expected): assert button.get_attribute('aria-label')==expected and p.evaluate("localStorage.getItem('studyhub_ai_provider')")==('agnes' if expected=='Agnes AI' else 'deepseek')
  init=button.bounding_box();state('Agnes AI');assert abs(matrix()['m22']-1)<.01
  p.screenshot(path=str(out/f'{width}-{reduced}-start.png'))
  tap();state('DeepSeek')
  if reduced=='no-preference':
   p.wait_for_timeout(75);m=matrix();assert abs(m['m11']-1)<.01 and -.999<m['m23']<-.02 and 0<m['m22']<.999 and abs(m['x'])<.01 and abs(m['y'])<.01,m
   p.screenshot(path=str(out/f'{width}-{reduced}-turn.png'),animations='allow')
  else: assert abs(matrix()['m23']+1)<.01
  p.wait_for_timeout(350);assert abs(matrix()['m23']+1)<.01
  end=button.bounding_box();assert all(abs(init[k]-end[k])<.5 for k in ['x','y','width','height']),(init,end)
  p.screenshot(path=str(out/f'{width}-{reduced}-end.png'))
  # Interrupt while the cube is already turning; CSS transition retargets from
  # the current angle rather than replacing children or restarting at zero.
  tap();p.wait_for_timeout(35);tap();p.wait_for_timeout(340);state('DeepSeek');assert abs(matrix()['m23']+1)<.01
  button.focus();button.press('Enter');p.wait_for_timeout(340);state('Agnes AI');assert abs(matrix()['m22']-1)<.01
  r=button.bounding_box();p.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);p.mouse.down();p.wait_for_timeout(620);p.mouse.up()
  p.wait_for_selector('.agent-config-layer.is-open');state('Agnes AI')
  p.get_by_role('button',name='返回',exact=True).click();p.wait_for_function("!document.querySelector('.agent-config-layer.is-open')")
  button.focus();button.press('Alt+Enter');p.wait_for_selector('.agent-config-layer.is-open');state('Agnes AI')
  assert not errors,errors
  context.close();print(f'PASS {width} {reduced}: rotateX, stationary geometry, interrupt, keyboard and long hold',flush=True)
 browser.close()
