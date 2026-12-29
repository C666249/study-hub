#!/usr/bin/env python3
"""Actual rendered browser selection; touch long hold where available, actual mouse drag fallback."""
import argparse,http.server,threading,pathlib,json,time
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
mgmt=json.loads((root/'v1.2/data/管理学.json').read_text());crime=json.loads((root/'v1.2/data/刑事诉讼法学.json').read_text());mid=mgmt[4]['id'];cid=crime[2]['id']
first='预备内容不要收录。\n\n**级别管辖**：法院层级。\n\n地域管辖：案件地点。\n\n此段不要收录。'
turns=[{'id':'original-reply','question':'历史刑诉题','answer':first,'state':'done','context':{'kind':'quiz','label':'刑事诉讼法学 · 历史题','id':'quiz:刑事诉讼法学:'+cid,'questionId':cid,'subject':'刑事诉讼法学'}},{'id':'second-reply','question':'普通管理题','answer':'管理学回复：此处不应串入引用。','state':'done','context':{'kind':'quiz','label':'管理学 · 历史题','id':'quiz:管理学:'+mid,'questionId':mid,'subject':'管理学'}}]
turns.append({'id':'long-reply','question':'长文滚动测试','answer':'\n\n'.join(f'滚动段落 {i:02d}：用于测试手柄跨越视口滚动边缘且不进入另一条回复。' for i in range(1,30)),'state':'done','context':turns[0]['context']})
turns.append({'id':'legacy-note-explicit','question':'旧笔记有记录ID','answer':'历史笔记回执有 ID','state':'done','context':turns[0]['context'],'noteProposal':True,'savedNoteId':'fixture-legacy-note-id'})
turns.append({'id':'legacy-note-list','question':'旧笔记没有记录ID','answer':'历史笔记回执无 ID','state':'done','context':turns[0]['context'],'noteProposal':True})
seed={'version':1,'active':'fixture','importedLegacy':True,'sessions':[{'id':'fixture','title':'精准引用测试','updated':int(time.time()*1000),'turns':turns}]}
import subprocess,tempfile,urllib.request
seed['sessions'].append({'id':'other','title':'另一个会话','updated':int(time.time()*1000)-1000,'turns':[turns[1]]})
with tempfile.TemporaryDirectory() as profile:
 proc=subprocess.Popen([args.chrome,'--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=9225','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','about:blank'])
 try:
  with sync_playwright() as pw:
   for i in range(80):
    try:
     urllib.request.urlopen('http://localhost:9225/json/version',timeout=1).close();break
    except Exception:time.sleep(.25)
   browser=pw.chromium.connect_over_cdp('http://localhost:9225')
   context=browser.contexts[0]
   context.grant_permissions(['clipboard-read','clipboard-write'],origin=url.rsplit('/',2)[0])
   context.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
   context.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
   context.add_init_script('if(!localStorage.getItem("quote_fixture_seed")){localStorage.setItem("quote_fixture_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_agent_workspace_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');}')
   page=context.pages[0];page.goto(url,wait_until='domcontentloaded')
   page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'&&!requestedSubject")
   cdp=context.new_cdp_session(page)
   manifest=context.new_cdp_session(page).send('Page.getAppManifest');print('Manifest',manifest,flush=True)
   # This Chrome build lacks the experimental CDP PWA domain. Use its real native install prompt.
   page.wait_for_function("typeof studyHubInstallEvent!=='undefined'&&!!studyHubInstallEvent",timeout=20000)
   page.evaluate("""()=>{const b=document.createElement('button');b.id='qa-real-install';b.textContent='安装 Study Hub';b.style.cssText='position:fixed;top:100px;left:20px;z-index:999999';b.onclick=()=>installStudyHub();document.body.append(b)}""")
   page.locator('#qa-real-install').click(no_wait_after=True)
   time.sleep(1.5)
   # Xvfb has no window manager: explicitly focus the Chrome browser window
   # before confirming its native install prompt.
   windows=subprocess.check_output(['xdotool','search','--onlyvisible','--name','Study Hub']).decode().split()
   print('Chrome prompt visible windows',windows,flush=True)
   if windows: subprocess.run(['xdotool','windowfocus',windows[-1]],check=False)
   subprocess.run(['import','-window','root',str(out/'install-dialog.png')],check=False)
   subprocess.run(['xdotool','key','Return'],check=True)
   time.sleep(1.5)
   subprocess.run(['import','-window','root',str(out/'after-install-dialog.png')],check=False)
   # A successful OS installation may not launch automatically in this runner.
   # Inspect Chrome's actual installed-webapp registry (not a fake display mode).
   introspect=context.new_page();introspect.goto('chrome://web-app-internals/')
   introspect.wait_for_timeout(500);internals=introspect.locator('body').inner_text()
   print('Installed registry',internals[:7000],flush=True)
   import hashlib
   if url in internals and 'InstalledWebApps' in internals:
    ident=''.join(chr(97+int(x,16)) for x in hashlib.sha256(url.encode()).hexdigest()[:32])
    subprocess.Popen([args.chrome,'--no-sandbox','--user-data-dir='+profile,'--app-id='+ident])
   introspect.close()
   for i in range(80):
    page.wait_for_timeout(250)
    installed=next((p for p in context.pages if p.evaluate("matchMedia('(display-mode: standalone)').matches")),None)
    if installed:break
   assert installed,'Actual PWA install/launch never produced a standalone window'
   page=installed;page.set_default_timeout(15000)
   page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'&&!requestedSubject")
   print('ACTUAL STANDALONE',page.evaluate("matchMedia('(display-mode: standalone)').matches"),flush=True)
   touch=context.new_cdp_session(page);touch.send('Emulation.setTouchEmulationEnabled',{'enabled':True,'maxTouchPoints':1})
   page.evaluate("startPractice({redo:true})");page.locator('#quiz-c-dock .quiz-c-ai').click();page.wait_for_function("StudyHubMapAgentUI.isOpen()")
   page.wait_for_timeout(650)
   page.evaluate("""()=>{window.quoteRequests=[];const f=window.fetch.bind(window);window.fetch=async(url,init)=>{if(!String(url).includes('/chat/completions'))return f(url,init);const body=JSON.parse(init.body);window.quoteRequests.push(body.messages);const result=body.messages[0].content.includes('你是 Study Hub 的复习编辑')?JSON.stringify({name:'propose_knowledge_note',arguments:{title:'测试引用',points:['真实独立窗口'],pitfalls:[]}}):JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}})}}""")
   page.locator('.map-agent-input').fill('整理本题知识笔记');page.get_by_role('button',name='发送',exact=True).click()
   page.locator('[data-note-preview]').wait_for();page.wait_for_function("!StudyHubMapAgentUI.isBusy()")
   def select_live():
    live=page.locator('.map-agent-msg.is-ai > .map-agent-copy').last.locator('p').first
    live.scroll_into_view_if_needed();page.wait_for_timeout(450)
    b=live.bounding_box();x=b['x']+20;y=b['y']+b['height']/2
    touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});page.wait_for_timeout(700);touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    tool=page.locator('.agent-selection-toolbar');tool.wait_for(state='visible')
    assert page.locator('.agent-text-selection-mark').count()>0 and page.evaluate('String(getSelection())')==''
    return tool,live
   tool,live=select_live()
   tool.get_by_role('button',name='引用',exact=True).click();quote=page.locator('.agent-quote-row');quote.wait_for(state='visible')
   assert quote.locator('p').text_content() in live.text_content()
   page.screenshot(path=str(out/'standalone-live-quote.png'))
   quote.get_by_role('button',name='取消引用').click()
   tool,live=select_live()
   tool.get_by_role('button',name='复制选中文字').click();page.get_by_text('已复制',exact=True).wait_for()
   for sid in ['other','fixture']:
    page.get_by_role('button',name='历史会话').click()
    page.locator('[data-session-id="'+sid+'"] .agent-session-open').click()
    page.wait_for_timeout(700)
   tool,live=select_live();tool.get_by_role('button',name='引用',exact=True).click();quote.wait_for(state='visible')
   assert quote.locator('p').text_content() in live.text_content()
   assert page.evaluate("matchMedia('(display-mode: standalone)').matches")
   print('PASS actual installed standalone live reply, quote/copy, switch A-B-A',flush=True)
 finally:
  proc.terminate();proc.wait(timeout=10)
