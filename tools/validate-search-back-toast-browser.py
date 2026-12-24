"""Real browser regression: search is an in-app level, warnings sit above the dock."""
import argparse,http.server,pathlib,threading
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 print('Launching Chromium',flush=True)
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,height in [(320,844),(390,844),(844,390)]:
  print('viewport',width,height,flush=True)
  context=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  context.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  context.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  context.add_init_script("""if(!localStorage.getItem('search_back_test_seed')){
   localStorage.setItem('search_back_test_seed','1');localStorage.setItem('studyhub_last_subject','治安管理学');
   localStorage.setItem('studyhub_progress_治安管理学',JSON.stringify({'ps-cases-01':'D'}));
   localStorage.setItem('studyhub_fav_治安管理学',JSON.stringify(['ps-cases-01']));
   localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'keep':'A'}));
  }""")
  page=context.new_page();page.set_default_timeout(10000);print('opening page',flush=True);page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  def search(q='行政拘留',submit=True):
   inp=page.locator('#search-input');inp.click();inp.fill(q);page.wait_for_function("searchRouteActive&&routeDepth===1")
   if submit:
    inp.press('Enter');page.wait_for_function("history.state.searchResults===true&&!history.state.modal")
   assert page.locator('#search-results-area').inner_text().strip()
  def back_to_home(subject='治安管理学'):
   page.go_back();page.wait_for_function("currentView==='home'&&!searchRouteActive&&routeDepth===0&&!history.state.modal")
   assert page.evaluate("currentSubject")==subject
   assert page.locator('#search-input').input_value()==''
   assert page.locator('#hub-home-normal').is_visible()
  # Empty focus history is only a transient layer (no accidental page exit).
  page.locator('#search-input').click();page.wait_for_function("history.state.modal==='search'&&routeDepth===0")
  page.go_back();page.wait_for_function("routeDepth===0&&!history.state.modal")
  assert page.locator('#hub-home-normal').is_visible()
  # The search icon also commits result, not merely refocuses the input.
  page.locator('#search-input').click();page.locator('#search-input').fill('行政拘留')
  page.get_by_role('button',name='搜索',exact=True).click()
  page.wait_for_function("searchRouteActive&&routeDepth===1&&!history.state.modal")
  back_to_home()
  # Submit, then system/back: one action clears and keeps subject.
  print('submit and back',flush=True);search();back_to_home()
  # Open one search result without Enter; back restores identical search, then clears it.
  print('direct drill',flush=True);search(submit=False)
  page.locator('[data-search-all]').click();page.wait_for_function("currentView==='quiz'&&routeDepth===2")
  page.go_back();page.wait_for_function("currentView==='home'&&searchRouteActive&&routeDepth===1")
  page.wait_for_selector('[data-search-all]')
  assert page.locator('#search-input').input_value()=='行政拘留'
  back_to_home()
  # Edit an existing search; close drawer and back without a phantom extra level.
  search()
  inp=page.locator('#search-input');inp.click();inp.fill('身份证');inp.press('Enter')
  page.wait_for_function("searchRouteActive&&routeDepth===1&&!history.state.modal")
  assert inp.input_value()=='身份证';back_to_home()
  # Clearing the field directly returns to root, not an invisible level.
  search();page.locator('#search-input').click();page.locator('#search-input').fill('')
  page.wait_for_function("!searchRouteActive&&routeDepth===0&&!history.state.modal")
  assert page.locator('#hub-home-normal').is_visible()
  # Change subjects from results; no stale search level or old subject restored.
  search();page.evaluate("switchSubject('管理学')");page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&!requestedSubject")
  assert page.evaluate("!searchRouteActive&&routeDepth===0")
  page.evaluate("switchSubject('治安管理学')");page.wait_for_function("currentSubject==='治安管理学'&&ALL_QUESTIONS.length===978&&!requestedSubject")
  assert page.evaluate("localStorage.getItem('studyhub_progress_管理学')")=='{"keep":"A"}'
  assert page.evaluate("localStorage.getItem('studyhub_fav_治安管理学')")=='["ps-cases-01"]'
  page.evaluate("startPractice({searchIds:'ps-intro-06'})");page.wait_for_selector('#quiz-screen')
  page.locator('.option-btn').first.click()
  toast=page.locator('.quiz-dispute-toast');toast.wait_for(state='visible')
  t=toast.bounding_box();d=page.locator('.quiz-dock-shell').bounding_box()
  assert abs(t['y']+t['height']+15-d['y'])<1,(width,t,d)
  assert abs(t['x']+t['width']/2-width/2)<1,(width,t)
  assert '学习通官方答案未公布' in toast.inner_text()
  toast.click();page.wait_for_selector('.study-dispute[tabindex="-1"]')
  assert page.locator('#quiz-answer-feedback').is_visible()
  print(f'{width}×{height}: search submit/direct drill/edit/clear/switch subject, real back layers, 15px bottom toast and tap-to-analysis PASS')
  context.close()
 browser.close()
