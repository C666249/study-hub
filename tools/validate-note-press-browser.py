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
 for width,reduced in [(390,'no-preference'),(320,'no-preference'),(390,'reduce'),(320,'reduce')]:
  context=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,reduced_motion=reduced)
  p=context.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script(fixture+';if(!localStorage.getItem("busy_seed")){localStorage.setItem("busy_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_agent_workspace_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');localStorage.setItem("studyhub_agnes_key_cn","synthetic-only");localStorage.setItem("studyhub_deepseek_key","synthetic-only");localStorage.setItem("studyhub_agnes_region","china");localStorage.setItem("studyhub_agnes_model","agnes-3.0-flash");localStorage.setItem("studyhub_ai_tokens","600");localStorage.setItem("studyhub_ai_provider","deepseek");localStorage.setItem("studyhub_deepseek_model","deepseek-reasoner");}')
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'")
  p.evaluate("startPractice({redo:true})");source=p.evaluate("questionList[currentQuestionIndex].id")
  def open_agent():
   p.locator('#quiz-c-dock .quiz-c-ai').click();p.wait_for_function("window.StudyHubMapAgentUI.isOpen()");p.wait_for_timeout(550)
  open_agent()
  log=p.locator('.map-agent-log');inp=p.locator('.map-agent-input');send=p.locator('.map-agent-send')
  def save():return p.evaluate("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1'))")
  def record(id):return next(x for x in save()['sessions'] if x['id']==id)
  def history(target=None):
   p.locator('.map-agent-history-button').click();p.wait_for_selector('.nexa-agent-history-layer.is-open');p.wait_for_timeout(360)
   if target:
    p.locator('.nexa-agent-history input').fill(target);p.wait_for_timeout(100)
    p.get_by_role('button',name=target,exact=True).click();p.wait_for_function("!document.querySelector('.nexa-agent-history-layer.is-open')");p.wait_for_timeout(350)
  def send_text(text,count):
   inp.fill(text);send.click();p.wait_for_function(f"qaRequests.length==={count}")

  # Exercise actual synthetic provider -> owned note preview -> IndexedDB save.
  send_text('请把当前题整理成知识笔记',1)
  p.evaluate("()=>{qaStreams[0].push(JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]}));qaStreams[0].finish()}")
  p.wait_for_function('qaRequests.length===2')
  draft={'name':'propose_knowledge_note','arguments':{'title':'真实按压保存','points':['只记录真实知识点']}}
  p.evaluate("s=>{qaStreams[1].push(s);qaStreams[1].finish()}",json.dumps(draft,ensure_ascii=False))
  btn=p.get_by_role('button',name='保存到知识笔记',exact=True)
  try: btn.wait_for()
  except Exception:
   print('NOTE_DRAFT_FAILURE',log.inner_text(),p.evaluate('qaRequests.map(x=>x.model)'),errors,flush=True);raise
  p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  # Instrument only events. No synthetic click, no application test hooks.
  p.evaluate("""()=>{window.pressEvents=[];for(const event of ['pointerdown','pointerup','click'])document.addEventListener(event,e=>{const b=e.target.closest?.('button');if(b||e.target.closest?.('.sh-note-preview,.map-agent-msg'))pressEvents.push({type:e.type,text:b?.textContent?.trim()||'',trusted:e.isTrusted})},true)}""")
  btn.scroll_into_view_if_needed()
  # Mimic moving content and live panel on arrival without waiting for it to stop.
  if reduced=='no-preference':
   p.evaluate("""()=>{const parent=document.querySelector('.sh-note-preview').closest('.map-agent-msg');window.pressAnimation=parent.animate([{transform:'translateY(0)'},{transform:'translateY(75px)'}],{duration:1000,fill:'forwards'});}""")
  r=btn.bounding_box();x,y=r['x']+r['width']/2,r['y']+r['height']/2
  cdp=context.new_cdp_session(p)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
  p.wait_for_function("pressEvents.some(e=>e.type==='pointerdown'&&e.text==='保存到知识笔记')")
  if reduced=='no-preference':
   assert p.evaluate("pressAnimation.playState")== 'paused'
  # Simulate additional streamed/layout content above the already-pressed note.
  p.evaluate("""()=>{const log=document.querySelector('.map-agent-log'),child=document.createElement('div');child.style.cssText='height:48px;flex:none';log.prepend(child);window.dispatchEvent(new Event('resize'));}""")
  p.wait_for_timeout(100)
  after=btn.bounding_box();assert abs(after['y']-r['y'])<5,(r,after)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  p.locator('.sh-note-preview[data-note-saved=true]').wait_for()
  events=p.evaluate('pressEvents');assert [e['type'] for e in events if e['text']=='保存到知识笔记' and e['trusted']][:3]==['pointerdown','pointerup','click'],events
  notes=p.evaluate('StudyHubKnowledgeNotes.list()');assert len(notes)==1 and notes[0]['source']['questionId']==source,notes
  if reduced=='no-preference':
   p.wait_for_function("pressAnimation.playState!=='paused'");p.evaluate('pressAnimation.cancel()')
  p.screenshot(path=str(out/f'{width}-{reduced}-note-press-receipt.png'))
  assert not errors,errors
  print(f'{width}px {reduced}: trusted press down/up/click same actual button, live layout anchoring and real receipt PASS',flush=True)
  context.close()
 browser.close()
