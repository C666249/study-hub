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
 for width,reduced in [(390,'no-preference'),(320,'reduce'),(1280,'no-preference')]:
  context=browser.new_context(viewport={'width':width,'height':844},is_mobile=width<500,has_touch=width<500,reduced_motion=reduced)
  p=context.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script(fixture+';if(!localStorage.getItem("busy_seed")){localStorage.setItem("busy_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_agent_workspace_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');localStorage.setItem("studyhub_agnes_key_cn","synthetic-only");localStorage.setItem("studyhub_agnes_region","china");localStorage.setItem("studyhub_ai_provider","agnes");}')
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'")
  p.evaluate("startPractice({redo:true})")
  dock=p.locator('#quiz-c-dock .quiz-c-ai')
  inp=p.locator('.map-agent-input');send=p.locator('.map-agent-send')
  def state(s):p.wait_for_function("s=>document.querySelector('#quiz-c-dock .quiz-c-ai')?.dataset.aiState===s",arg=s)
  def click(el):el.tap() if width<500 else el.click()
  def open_agent():
   click(dock);p.wait_for_function("StudyHubMapAgentUI.isOpen()");p.wait_for_timeout(550)
  def close_agent():
   click(p.locator('.map-agent-close'));p.wait_for_function("!StudyHubMapAgentUI.isOpen()&&!history.state.modal");p.wait_for_timeout(550)
  def request(n):
   inp.fill('后台运行验证 '+str(n));click(send);p.wait_for_function(f'qaRequests.length==={n}');state('thinking')
  state('idle');open_agent();request(1)
  p.evaluate("qaStreams[0].push('正在后台生成。')");close_agent()
  assert dock.get_attribute('aria-label')=='AI 答疑 · 正在思考'
  assert float(dock.locator('.quiz-ai-letter').evaluate("e=>getComputedStyle(e).opacity"))==0
  assert dock.locator('.quiz-ai-dots').evaluate("e=>getComputedStyle(e).visibility")=='visible'
  p.evaluate("""()=>{window.qaDock=document.querySelector('.quiz-c-ai');window.qaCard=document.querySelector('#quiz-question-card');window.qaPrev=document.querySelector('#quiz-prev-button');window.qaNext=document.querySelector('#quiz-next-button');window.qaDockBox=qaDock.getBoundingClientRect().toJSON()}""")
  # Real taps traverse two questions; the entrance button is not re-created.
  click(p.locator('#quiz-next-button'));click(p.locator('#quiz-next-button'));p.wait_for_timeout(550)
  assert p.evaluate("qaDock===document.querySelector('.quiz-c-ai')&&qaNext===document.querySelector('#quiz-next-button')&&StudyHubMapAgentUI.isBusy()")
  assert dock.bounding_box()['width']==p.evaluate('qaDockBox.width')
  if reduced=='no-preference':
   samples=p.evaluate("""async()=>{const v=[];for(let i=0;i<40;i++){v.push([...document.querySelectorAll('.quiz-ai-dot')].map(d=>+getComputedStyle(d).opacity));await new Promise(r=>setTimeout(r,32))}return v}""")
   assert all(max(a)-min(a)>.5 for a in zip(*samples)),samples
   peaks=[max(range(len(samples)),key=lambda i:samples[i][j]) for j in range(3)]
   assert sum(max(s)-min(s)>.35 for s in samples)>len(samples)//2,samples
  else:
   assert dock.locator('.quiz-ai-dot').first.evaluate("e=>getComputedStyle(e).animationName")=='none'
  p.screenshot(path=str(out/f'{width}-thinking.png'))
  p.evaluate("""()=>{window.qaCard=document.querySelector('#quiz-question-card');window.qaStem=qaCard.querySelector('[data-quiz-turn=stem]');window.qaOutside=0;window.qaWatch=new MutationObserver(rs=>{for(const r of rs)if(!qaDock.contains(r.target))qaOutside++});qaWatch.observe(document.querySelector('#quiz-screen'),{subtree:true,childList:true,attributes:true,characterData:true});qaStreams[0].push('完成内容。');qaStreams[0].finish()}""")
  if reduced=='no-preference':
   state('finishing')
   frames=p.evaluate("""async()=>{const v=[];const dots=[...qaDock.querySelectorAll('.quiz-ai-dot')],letter=qaDock.querySelector('.quiz-ai-letter'),shine=qaDock.querySelector('.quiz-ai-shine');const end=performance.now()+800;while(performance.now()<end){await new Promise(requestAnimationFrame);v.push({x:dots.map(d=>d.getBoundingClientRect().x+d.getBoundingClientRect().width/2),alpha:dots.map(d=>+getComputedStyle(d).opacity),letter:+getComputedStyle(letter).opacity,shine:+getComputedStyle(shine).opacity,box:qaDock.getBoundingClientRect().toJSON()})}return v}""")
   assert min(f['x'][2]-f['x'][0] for f in frames)<1,frames
   assert any(f['shine']>.5 and f['letter']>.8 for f in frames),frames
   box=p.evaluate('qaDockBox');assert all(f['box']==box for f in frames)
   (out/f'{width}-frames.json').write_text(json.dumps(frames))
  state('idle')
  assert p.evaluate("qaWatch.disconnect();qaOutside===0&&qaDock===document.querySelector('.quiz-c-ai')&&qaCard===document.querySelector('#quiz-question-card')&&qaStem===qaCard.querySelector('[data-quiz-turn=stem]')&&!StudyHubMapAgentUI.isBusy()")
  assert dock.locator('.quiz-ai-letter').evaluate("e=>getComputedStyle(e).opacity")=='1'
  p.screenshot(path=str(out/f'{width}-complete.png'))
  # Reopen: original answer is stored and cancellation does not show a success receipt.
  open_agent();assert '完成内容' in p.locator('.map-agent-log').inner_text()
  request(2);close_agent();open_agent();assert send.get_attribute('aria-label')=='停止生成'
  click(send);state('idle');assert p.evaluate('qaStreams[1].aborted');close_agent();state('idle')
  # Failure outside panel must restore idle, never show completion.
  open_agent();request(3);close_agent();p.evaluate('qaStreams[2].fail()');state('idle')
  assert not errors,errors
  print(f'{width}px {reduced}: actual touch/desktop navigation, persistent dock, three-dot breathing, successful convergence/shine or reduced motion, zero outside mutations, cancel/failure/reopen passed',flush=True)
  context.close()
 browser.close()
server.shutdown()
