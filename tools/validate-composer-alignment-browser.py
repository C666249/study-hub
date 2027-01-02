"""Real touch on Study Hub quiz composer: compact row centers, multiline identity, IME focus."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/composer-align');ap.add_argument('--baseline',action='store_true');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,reduced in [(390,'no-preference'),(320,'reduce'),(430,'no-preference')]:
  p=b.new_page(viewport={'width':width,'height':844},device_scale_factor=2.5,is_mobile=True,has_touch=True,reduced_motion=reduced)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.route('https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',lambda r:r.fulfill(body='window.mermaid={initialize:function(){}};',content_type='application/javascript'))
  p.add_init_script("localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_ai_tokens','1000')")
  p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length===1190&&!requestedSubject")
  p.evaluate("startPractice({shuffle:false})");p.locator('#quiz-c-dock .quiz-c-ai').tap()
  p.wait_for_selector('.map-agent-host.is-open .map-agent-panel')
  p.wait_for_timeout(600)
  editor=p.locator('.map-agent-input');editor.tap();editor.fill('那C应该直接给谁管辖')
  p.wait_for_timeout(300)
  def geometry():
   return p.evaluate("""()=>{const cap=document.querySelector('.agent-composer-capsule'),e=cap.querySelector('.map-agent-input'),r=cap.getBoundingClientRect(),box=x=>{const b=x.getBoundingClientRect();return {mid:b.y+b.height/2,top:b.top,bottom:b.bottom,h:b.height}},s=getComputedStyle(e),a=box(e),b=box(cap.querySelector('.agent-composer-plus')),c=box(cap.querySelector('.agent-effort-trigger')),d=box(cap.querySelector('.map-agent-send')),note=cap.querySelector('.agent-note-mode-chip');return {height:r.height,center:r.top+r.height/2,bottom:r.bottom,editor:a,plus:b,effort:c,send:d,note:note.hidden?null:box(note),line:a.top+parseFloat(s.paddingTop)+parseFloat(s.lineHeight)/2-e.scrollTop,focus:document.activeElement===e,expanded:cap.classList.contains('is-expanded'),opacity:getComputedStyle(cap.closest('.map-agent-panel')).opacity,selection:[e.selectionStart,e.selectionEnd],value:e.value}}""")
  # The narrowest size may wrap the example, so select only a short string there.
  if geometry()['expanded']:
   editor.fill('谁管辖');p.wait_for_timeout(280)
  initial=geometry();assert not initial['expanded'] and initial['focus'],initial
  def assert_compact(g):
   assert not g['expanded'] and abs(g['height']-48)<.3,g
   assert max(abs(g[k]['mid']-g['center']) for k in ['editor','plus','effort','send'])<.6,g
   assert abs(g['line']-g['center'])<.7,g
   if g['note']:assert abs(g['note']['mid']-g['center'])<.6,g
  if args.baseline:
   print(width,'BASELINE',json.dumps(initial,ensure_ascii=False),flush=True)
   assert abs(initial['editor']['mid']-initial['plus']['mid'])>1.5,initial
   p.screenshot(path=str(out/f'{width}-before.png'));p.close();continue
  assert_compact(initial)
  p.screenshot(path=str(out/f'{width}-aligned.png'))
  p.evaluate("""()=>{const cap=document.querySelector('.agent-composer-capsule');window.qaInput=cap.querySelector('textarea');window.qaCap=cap;window.qaControls=[...cap.querySelectorAll('.agent-composer-plus,.agent-effort-trigger,.map-agent-send')];window.focusLoss=0;qaInput.addEventListener('blur',()=>focusLoss++);window.qaBackground=document.querySelector('#quiz-question-card')}""")
  # Actual mobile touches with active editor and selected cursor.
  p.evaluate("qaInput.setSelectionRange(2,2)")
  sel=geometry()['selection']
  p.locator('.agent-effort-trigger').tap();p.wait_for_timeout(300)
  assert p.locator('.agent-effort-popover').is_visible()
  p.locator('.agent-effort-tabs .agent-mode-button').nth(1).tap();p.wait_for_timeout(260)
  assert geometry()['focus'] and geometry()['selection']==sel,geometry()
  p.locator('.agent-effort-close').tap();p.wait_for_timeout(250)
  assert geometry()['focus'] and geometry()['selection']==sel,geometry()
  p.locator('.agent-composer-plus').tap();p.wait_for_timeout(300)
  assert geometry()['focus'] and geometry()['selection']==sel,geometry()
  p.locator('.agent-composer-plus').tap();p.wait_for_timeout(300)
  assert geometry()['focus'] and geometry()['selection']==sel,geometry()
  # Android/WebView resize geometry: no opacity changes or focus/element replacement.
  for height in [790,710,630,550,470,550,630,710,790,844]:
   p.set_viewport_size({'width':width,'height':height});p.wait_for_timeout(65)
   g=geometry();assert_compact(g);assert g['focus'] and g['selection']==sel and g['opacity']=='1',g
  p.wait_for_timeout(280)
  assert p.evaluate("focusLoss===0&&qaInput===document.querySelector('.map-agent-input')&&qaCap===document.querySelector('.agent-composer-capsule')&&qaBackground===document.querySelector('#quiz-question-card')&&qaControls.every(x=>x.isConnected)")
  # Expansion keeps control row anchored to the composer bottom, and same editor/caret.
  editor.fill('第一行\n第二行\n第三行\n第四行\n第五行\n第六行');p.wait_for_timeout(350)
  g=geometry();assert g['expanded'] and g['focus'] and g['height']>48,g
  assert max(abs(g[k]['mid']-(g['bottom']-24)) for k in ['plus','effort','send'])<.6,g
  assert g['editor']['bottom']<=g['plus']['top']+1,g
  p.screenshot(path=str(out/f'{width}-multiline.png'))
  editor.fill('谁管辖');p.wait_for_timeout(350);g=geometry();assert_compact(g);assert g['focus']
  assert p.evaluate("focusLoss===0&&qaInput===document.querySelector('.map-agent-input')&&qaControls.every(x=>x.isConnected)")
  editor.fill('谁');p.wait_for_timeout(260)
  p.locator('.agent-composer-plus').tap();p.wait_for_timeout(300)
  p.locator('.sh-note-agent-trigger').tap();p.wait_for_timeout(330)
  g=geometry();assert g['note'] is not None and g['focus'],g;assert_compact(g)
  editor.fill('一行\n二行\n三行');p.wait_for_timeout(330)
  g=geometry();assert g['expanded'] and abs(g['note']['mid']-(g['bottom']-24))<.6,g
  editor.fill('谁');p.wait_for_timeout(300)
  assert_compact(geometry())
  p.locator('.agent-note-mode-cancel').tap();p.wait_for_timeout(300)
  g=geometry();assert g['note'] is None and g['focus'],g;assert_compact(g)
  assert p.evaluate("focusLoss===0&&qaInput===document.querySelector('.map-agent-input')")
  print(width,reduced,'PASS',json.dumps({'line':round(initial['line']-initial['center'],3),'controls':[round(initial[k]['mid']-initial['center'],3) for k in ['editor','plus','effort','send']],'focusLoss':p.evaluate('focusLoss')},ensure_ascii=False),flush=True)
  p.close()
 b.close()
server.shutdown()
