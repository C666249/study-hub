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
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.set_default_timeout(15000)
  errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script('if(!localStorage.getItem("history_fixture_seed")){localStorage.setItem("history_fixture_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem('+json.dumps(key)+','+json.dumps(json.dumps(seed,ensure_ascii=False))+');}')
  page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  page.evaluate("startPractice({shuffle:false})");page.locator('#quiz-c-dock .quiz-c-ai').click();page.wait_for_selector('.map-agent-host.is-open .map-agent-panel');page.wait_for_timeout(550)
  def state():return page.evaluate('JSON.parse(localStorage.getItem('+json.dumps(key)+'))')
  def drawer():
   page.locator('.map-agent-history-button').click()
   page.wait_for_function("document.querySelector('.nexa-agent-history-layer.is-open .nexa-agent-history')")
   page.wait_for_timeout(400)
  drawer()
  d=page.locator('.nexa-agent-history')
  assert d.get_attribute('aria-label')=='对话历史'
  assert d.locator('header strong').inner_text()=='对话历史'
  assert '记忆空间' not in d.inner_text() and '操作历史' not in d.inner_text()
  assert d.locator('.nexa-agent-history-count').inner_text()=='共 4 个会话'
  assert d.locator('.nexa-agent-history-date').count()==3
  assert d.locator('.nexa-history-wrap').first.get_attribute('data-session-id')=='pinned'
  assert d.locator('.nexa-history-line[data-current=true]').count()==1
  assert page.evaluate("Math.abs(document.querySelector('.nexa-agent-history').getBoundingClientRect().width-Math.min(340,document.querySelector('.map-agent-panel').getBoundingClientRect().width*.82))<3")
  assert page.evaluate("getComputedStyle(document.querySelector('.nexa-history-line[data-current=true]')).backgroundColor==='rgb(234, 242, 255)'")
  page.screenshot(path=str(captures/f'{width}-drawer.png'))
  row=lambda i:d.locator('.nexa-history-wrap[data-session-id="'+i+'"]')
  row('edit').locator('.nexa-history-more').click();page.wait_for_timeout(470)
  assert row('edit').locator('.nexa-history-menu-action').all_inner_texts()==['置顶','重命名','删除']
  assert row('edit').locator('.nexa-history-manage').bounding_box()['height']>100
  page.screenshot(path=str(captures/f'{width}-cascade.png'))
  row('edit').locator('.nexa-history-more').click();page.wait_for_timeout(380);assert not row('edit').locator('.nexa-history-manage').count()
  row('edit').locator('.nexa-history-more').click();page.wait_for_timeout(470)
  row('edit').locator('[data-action=rename]').click()
  title=row('edit').locator('.nexa-history-inline-title');assert title.input_value()=='你是我的笔记助手吗'
  title.fill('重命名后的课堂笔记');title.press('Enter');assert any(s['title']=='重命名后的课堂笔记' for s in state()['sessions'])
  row('edit').locator('.nexa-history-more').click();page.wait_for_timeout(470)
  row('edit').locator('[data-action=pin]').click();page.wait_for_timeout(700)
  assert d.locator('.nexa-history-wrap').first.get_attribute('data-session-id')=='edit'
  assert row('edit').locator('.nexa-history-pin-marker').count()==1
  assert next(s for s in state()['sessions'] if s['id']=='edit')['pinned']
  assert not d.locator('.history-pin-transition,.pin-row-travel,.pin-row-shift').count()
  row('edit').locator('.nexa-history-pin-marker').click();page.wait_for_timeout(700)
  assert not next(s for s in state()['sessions'] if s['id']=='edit')['pinned']
  search=d.locator('.agent-session-search');search.fill('全文搜索测试唯一语句')
  assert d.locator('.nexa-history-wrap').count()==1 and d.locator('.nexa-agent-history-snippet').count()==1
  d.locator('.nexa-history-wrap .agent-session-open').click()
  page.wait_for_function("!document.querySelector('.map-agent-history')")
  assert state()['active']=='edit'
  assert '全文搜索测试唯一语句' in page.locator('.map-agent-log').inner_text()
  drawer()
  assert row('edit').locator('.nexa-history-line').get_attribute('data-current')=='true'
  row('other').locator('.nexa-history-more').click();page.wait_for_timeout(470);row('other').locator('[data-action=delete]').click();page.wait_for_timeout(470)
  row('other').get_by_role('button',name='取消',exact=True).click();page.wait_for_timeout(380)
  assert len(state()['sessions'])==4
  row('edit').locator('.nexa-history-more').click();page.wait_for_timeout(470);row('edit').locator('[data-action=delete]').click();page.wait_for_timeout(470)
  row('edit').get_by_role('button',name='确认删除',exact=True).click()
  if reduced=='no-preference':
   page.wait_for_selector('.agent-history-paper-particles',state='attached',timeout=1500)
   page.wait_for_timeout(250);page.screenshot(path=str(captures/f'{width}-delete-particles.png'))
  page.wait_for_function("!document.querySelector('.agent-history-paper-particles')&&!document.querySelector('.map-agent-history')")
  assert state()['active'] is None and len(state()['sessions'])==3
  assert '全文搜索测试唯一语句' not in page.locator('.map-agent-log').inner_text()
  assert page.locator('.map-agent-form').get_attribute('inert') is None
  drawer();d.locator('.agent-session-new').click();page.wait_for_function("!document.querySelector('.map-agent-history')")
  assert len(state()['sessions'])==3 and state()['active'] is None
  assert not errors,errors
  print(f'PASS {width}px {reduced}: Nexa layout, grouping, cascade open/reverse, inline rename, persistent pin/unpin, full-text search, selection, delete-confirm/cancel/current-dissolve, new session, storage isolation',flush=True)
  page.close()
 browser.close()
