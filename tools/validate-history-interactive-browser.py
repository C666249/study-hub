"""Real stable quiz-entry browser QA with isolated synthetic conversation records."""
import argparse,http.server,threading,pathlib,json,time
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-history-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
key='studyhub_agent_workspace_v1'
records=[{'id':i,'title':t,'updated':int(time.time()*1000)-d*86400000,'pinned':pin,'pinnedAt':int(time.time()*1000) if pin else 0,'turns':[{'question':q,'answer':a,'state':'done','references':[],'context':{'kind':'quiz','label':'管理学'}}]} for i,t,d,pin,q,a in [
 ('pinned','提醒我明天学习',3,True,'复习计划','时间安排'),('active','你能回答我一些日常问题吗',1,False,'当前问题','当前历史内容'),('edit','你是我的笔记助手吗',2,False,'如何整理内容','全文搜索测试唯一语句'),('other','第四条记录',2,False,'另一个问题','独立内容')]]
seed={'version':1,'active':'active','sessions':records,'importedLegacy':True}
# Separate long archive, real CDP touches; do not mutate normal test data.
seed['sessions']+= [dict(id='bulk'+str(i),title='历史记录 '+str(i),updated=1000+i,pinned=False,pinnedAt=0,turns=records[1]['turns']) for i in range(65)]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.set_default_timeout(15000)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script('localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem('+json.dumps(key)+','+json.dumps(json.dumps(seed,ensure_ascii=False))+');')
  page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  page.evaluate("startPractice({shuffle:false})");page.locator('#quiz-c-dock .quiz-c-ai').click();page.wait_for_selector('.map-agent-host.is-open .map-agent-panel');page.wait_for_timeout(550)
  cdp=page.context.new_cdp_session(page)
  drawer=page.locator('.map-agent-history')
  def touch(kind,x=None,y=None):
   cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':([] if x is None else [{'x':x,'y':y,'id':1}])})
  def px():
   return drawer.evaluate('(e)=>e.getBoundingClientRect().left-e.closest(".map-agent-panel").getBoundingClientRect().left')
  log=page.locator('.map-agent-log').bounding_box();x=35;y=log['y']+log['height']*.5
  w=min(340,page.locator('.map-agent-panel').bounding_box()['width']*.82)
  touch('touchStart',x,y);touch('touchMove',x+w*.50,y);page.wait_for_timeout(130)
  assert drawer.count() and abs(px()+w*.50)<6,('opening half',px(),w)
  assert page.locator('.map-agent-history-button').get_attribute('aria-expanded')=='false'
  assert page.locator('.map-agent-log').get_attribute('inert') is None
  page.screenshot(path=str(captures/f'{width}-half-open.png'))
  touch('touchMove',x+18,y);page.wait_for_timeout(100);touch('touchEnd')
  page.wait_for_function("!document.querySelector('.map-agent-history')")
  touch('touchStart',x,y);touch('touchMove',x+w*.70,y);page.wait_for_timeout(100);touch('touchEnd')
  page.wait_for_function("document.querySelector('.map-agent-history-button').getAttribute('aria-expanded')==='true'");page.wait_for_timeout(400)
  assert abs(px())<3
  listbox=drawer.locator('.agent-session-list')
  listbox.evaluate('e=>e.scrollTop=e.scrollHeight')
  row=drawer.locator('.nexa-history-wrap').last
  initial=listbox.evaluate('e=>e.scrollTop')
  row.locator('.nexa-history-more').tap();page.wait_for_timeout(500)
  assert row.locator('.nexa-history-menu-action').count()==3
  def fully_visible():
   return row.locator('.nexa-history-manage').evaluate('e=>e.getBoundingClientRect().bottom<=e.closest(".agent-session-list").getBoundingClientRect().bottom+1')
  assert fully_visible() and listbox.evaluate('e=>e.scrollTop')>initial
  page.screenshot(path=str(captures/f'{width}-last-menu.png'))
  row.locator('.nexa-history-more').tap();page.wait_for_timeout(370)
  bounds=drawer.bounding_box();x=bounds['x']+w*.85;y=bounds['y']+bounds['height']*.65
  touch('touchStart',x,y);touch('touchMove',x-w*.50,y);page.wait_for_timeout(130)
  assert abs(px()+w*.50)<6,('closing half',px(),w)
  touch('touchMove',x-18,y);page.wait_for_timeout(100);touch('touchEnd');page.wait_for_timeout(400)
  assert drawer.count() and abs(px())<3
  touch('touchStart',x,y);touch('touchMove',x-w*.70,y);page.wait_for_timeout(100);touch('touchEnd')
  page.wait_for_function("!document.querySelector('.map-agent-history')")
  assert page.locator('.map-agent-log').get_attribute('inert') is None
  assert len(page.evaluate('JSON.parse(localStorage.getItem('+json.dumps(key)+')).sessions'))==69
  print(f'PASS {width}: real touch progress to half, reverse cancel both directions, commit both directions, last menu reveal and original session records',flush=True)
  page.close()
 browser.close()
