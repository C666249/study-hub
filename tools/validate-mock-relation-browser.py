"""Scope relation: union within groups, intersect/union across them; real mobile taps and motion."""
import argparse,http.server,threading,pathlib
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/mock-relation-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.set_default_timeout(20000)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.route('https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js',lambda r:r.fulfill(body='window.mermaid={initialize:function(){}};',content_type='application/javascript'))
  page.add_init_script("""if(!localStorage.getItem('scope_qa')){localStorage.setItem('scope_qa','1');localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_progress_管理学','{"keep":"A"}')}""")
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length===1190&&!requestedSubject")
  page.locator('#mock-exam-toggle').tap()
  page.wait_for_function("document.querySelector('#mock-exam-drawer').style.height==='auto'")
  page.locator('#mock-scope-toggle').tap()
  page.wait_for_function("document.querySelector('#mock-scope-drawer').style.height==='auto'")
  assert page.locator('.mock-scope-caption').count()==0
  mode=lambda v:page.locator(f'[data-mock-relation="{v}"]')
  assert mode('intersection').get_attribute('aria-pressed')=='true'
  assert page.locator('#mock-scope-summary').inner_text()=='895题'
  # Actual overlapping source rows from different homework; actual course topic "管辖".
  fixture=page.evaluate("""()=>{const r=mockScopeRows(),t=r.topics.find(x=>x.label==='管辖'),h=r.home.filter(x=>[...x.ids].some(i=>t.ids.has(i))&&[...x.ids].some(i=>!t.ids.has(i))).slice(0,2),other=r.topics.find(x=>x!==t&&![...x.ids].some(i=>h.some(y=>y.ids.has(i))));return {h:h.map(x=>x.key),t:t.key,other:other?.key,intersection:[...t.ids].filter(i=>h.some(x=>x.ids.has(i))),union:[...new Set([...t.ids,...h.flatMap(x=>[...x.ids])])],source:[...new Set(h.flatMap(x=>[...x.ids]))],topic:[...t.ids]}}""")
  assert len(fixture['h'])==2 and len(fixture['intersection'])<len(fixture['union'])
  for k in fixture['h']:page.locator(f'[data-mock-scope="{k}"]').check(force=True)
  actual=lambda:set(page.evaluate('mockScopePool(mockDraft()).map(q=>q.id)'))
  assert actual()==set(fixture['source'])
  page.locator('#mock-tab-topics').tap();page.wait_for_timeout(480)
  page.locator(f'[data-mock-scope="{fixture["t"]}"]').check(force=True)
  assert actual()==set(fixture['intersection'])
  assert page.locator('#mock-scope-summary').inner_text()==str(len(fixture['intersection']))+'题'
  assert page.evaluate('mockScopePool(mockDraft()).every(q=>!isArchive(q)&&!q.pendingPlatform)')
  page.locator('.mock-scope-head').scroll_into_view_if_needed()
  page.wait_for_timeout(350)
  page.screenshot(path=str(out/f'{width}-intersection.png'))
  page.evaluate("""()=>{const thumb=document.querySelector('.mock-relation-thumb'),card=document.querySelector('.mock-exam-card'),row=document.querySelector('#mock-setting-row');window.relationFrames=[];const t=performance.now();function sample(now){const b=thumb.getBoundingClientRect();relationFrames.push([now-t,b.x+b.width/2,b.width,card.getBoundingClientRect().top,row.getBoundingClientRect().top,scrollY,thumb===document.querySelector('.mock-relation-thumb')]);if(now-t<480)requestAnimationFrame(sample)}requestAnimationFrame(sample)}""")
  mode('union').tap();page.wait_for_timeout(500)
  assert actual()==set(fixture['union']) and mode('union').get_attribute('aria-pressed')=='true'
  fs=page.evaluate('relationFrames');assert all(f[-1] for f in fs)
  for col in [3,4,5]:assert max(f[col] for f in fs)-min(f[col] for f in fs)<1.3,fs
  if reduced=='no-preference':
   assert len({round(f[1],1) for f in fs})>=4 and max(f[2] for f in fs)>35.5,fs
  thumb=page.locator('.mock-relation-thumb').bounding_box();target=mode('union').bounding_box();assert abs(thumb['x']-target['x'])<1.1,(thumb,target)
  assert page.locator('.mock-limit-toast').inner_text()=='并集：满足任一类'
  page.screenshot(path=str(out/f'{width}-union.png'))
  # Rapid mode reversal does not replace parent/checkbox DOM or jump the page.
  page.evaluate("""()=>{document.querySelector('[data-mock-relation=intersection]').click();setTimeout(()=>document.querySelector('[data-mock-relation=union]').click(),65);setTimeout(()=>document.querySelector('[data-mock-relation=intersection]').click(),130)}""")
  page.wait_for_timeout(460)
  assert actual()==set(fixture['intersection'])
  thumb=page.locator('.mock-relation-thumb').bounding_box();target=mode('intersection').bounding_box();assert abs(thumb['x']-target['x'])<1.1
  page.wait_for_timeout(1600)
  assert page.locator('.mock-limit-toast').count()==0
  # Empty intersection vs union and one-group selection, synthetic disjoint/duplicate fixtures.
  assert page.evaluate("""()=>{const pool=[{id:'a'},{id:'b'},{id:'c'}],rows={home:[{key:'h1',ids:new Set(['a'])},{key:'h2',ids:new Set(['b'])}],topics:[{key:'t1',ids:new Set(['c'])},{key:'t2',ids:new Set(['b'])}]};const show=(keys,relation)=>mockScopePool({all:false,keys:new Set(keys),relation},pool,rows).map(x=>x.id).join('');return show(['h1','h2','t1'],'intersection')===''&&show(['h1','h2','t1','t2'],'intersection')==='b'&&show(['h1','h2','t1','t2'],'union')==='abc'&&show(['t1','t2'],'intersection')==='bc'&&show(['h1','h2'],'intersection')==='ab'&&show([],'intersection')===''}""")
  if fixture['other']:
   page.locator(f'[data-mock-scope="{fixture["t"]}"]').uncheck(force=True)
   page.locator(f'[data-mock-scope="{fixture["other"]}"]').check(force=True)
   assert page.locator('#mock-scope-summary').inner_text()=='0题' and page.locator('#mock-exam-start').is_disabled()
   page.locator(f'[data-mock-scope="{fixture["other"]}"]').uncheck(force=True)
   page.locator(f'[data-mock-scope="{fixture["t"]}"]').check(force=True)
  page.locator('#mock-scope-done').tap();page.wait_for_timeout(450)
  page.locator('#mock-exam-count').fill('1');page.locator('#mock-exam-start').tap();page.wait_for_selector('#quiz-screen')
  assert page.evaluate("questionList.length===1&&mockData().config.relation==='intersection'") and page.evaluate("questionList[0].id") in fixture['intersection']
  assert page.evaluate("localStorage.getItem('studyhub_progress_管理学')")=='{"keep":"A"}'
  print(f'{width}px {reduced}: exact intersect {len(fixture["intersection"])} vs union {len(fixture["union"])}, stable layout, retained thumb, rapid reversal, toast cleanup, zero/single-group and actual exam selection PASS',flush=True)
  page.close()
 browser.close()
server.shutdown()
