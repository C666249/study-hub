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
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(390,'light'),(320,'dark')]:
  context=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='no-preference' if width==390 else 'reduce',permissions=['clipboard-read','clipboard-write'])
  page=context.new_page();page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script('if(!localStorage.getItem("quote_fixture_seed")){localStorage.setItem("quote_fixture_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_agnes_key_cn","fixture-only");localStorage.setItem("studyhub_agnes_model","agnes-2.5-flash");localStorage.setItem("studyhub_theme",'+json.dumps('dark' if theme=='dark' else 'ice')+');localStorage.setItem("studyhub_agent_workspace_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');}')
  page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  page.evaluate("startPractice({redo:true})")
  page.locator('#quiz-c-dock .quiz-c-ai').click();page.wait_for_function("window.StudyHubMapAgentUI.isOpen()")
  page.wait_for_timeout(600)
  assert page.locator('.map-agent-host').evaluate("e=>e.classList.contains('agent-dark')")== (theme=='dark')
  toolbar=page.locator('.agent-selection-toolbar');quote=page.locator('.agent-quote-row');firstmsg=page.locator('.map-agent-msg.is-ai > .map-agent-copy').nth(0)
  firstmsg.scroll_into_view_if_needed();p1=firstmsg.locator('p').nth(1);p2=firstmsg.locator('p').nth(2)
  p1.scroll_into_view_if_needed()
  cdp=context.new_cdp_session(page)
  if width==390:
   cdp.send('Emulation.setEmulatedMedia',{'features':[{'name':'display-mode','value':'standalone'}]})
   print('standalone media query:',page.evaluate("matchMedia('(display-mode: standalone)').matches"),flush=True)
  def composer():
   return page.evaluate("""()=>{const c=document.querySelector('.agent-composer-capsule'),i=c.querySelector('textarea'),p=c.querySelector('.agent-composer-plus'),e=c.querySelector('.agent-effort-trigger'),b=c.querySelector('.map-agent-send'),rect=x=>{const r=x.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height}};return {capsule:rect(c),input:rect(i),plus:rect(p),effort:rect(e),send:rect(b),expanded:c.classList.contains('is-expanded'),line:parseFloat(getComputedStyle(i).lineHeight),pad:parseFloat(getComputedStyle(i).paddingTop)+parseFloat(getComputedStyle(i).paddingBottom),scroll:i.scrollHeight,client:i.clientHeight,focus:document.activeElement===i}}""")
  composer_input=page.locator('.map-agent-input');composer_input.tap();composer_input.fill('测试')
  page.wait_for_timeout(260);compact=composer()
  assert not compact['expanded'] and compact['input']['l']>=compact['effort']['r']-2 and compact['focus'],compact
  page.screenshot(path=str(out/f'{width}-composer-compact.png'))
  large='这是一段需要在输入框完整显示的引用正文，后面还能继续添加自己的提问。'*7
  composer_input.fill(large);page.wait_for_timeout(260);expanded=composer()
  assert expanded['expanded'] and expanded['input']['w']>expanded['capsule']['w']*.88,expanded
  assert expanded['input']['b']<=expanded['plus']['t']+2 and abs(expanded['plus']['b']-expanded['send']['b'])<1,expanded
  assert abs(expanded['capsule']['b']-compact['capsule']['b'])<2 and expanded['focus'],(compact,expanded)
  assert expanded['input']['h']<=expanded['line']*5+expanded['pad']+2 and expanded['scroll']>expanded['client']+5,expanded
  page.screenshot(path=str(out/f'{width}-composer-expanded.png'))
  # Real mobile content viewport resize while editing; the existing IME ownership tests also run separately.
  page.set_viewport_size({'width':width,'height':580});page.wait_for_timeout(260);ime=composer()
  assert ime['focus'] and ime['expanded'] and ime['capsule']['b']<=580 and ime['input']['b']<=ime['plus']['t']+2,ime
  page.set_viewport_size({'width':width,'height':844});page.wait_for_timeout(140)
  composer_input.fill('短');page.wait_for_timeout(250);short=composer()
  assert not short['expanded'] and abs(short['capsule']['h']-compact['capsule']['h'])<2 and abs(short['capsule']['b']-compact['capsule']['b'])<2,short
  # Sample consecutive frames during rapid reversal. The capsule grows upward; bottom stays fixed.
  samples=page.evaluate("""async()=>{const i=document.querySelector('.map-agent-input'),c=document.querySelector('.agent-composer-capsule');i.value='连续生长'.repeat(40);i.dispatchEvent(new Event('input'));const a=[];let n=0;return await new Promise(resolve=>{const tick=()=>{const r=c.getBoundingClientRect();a.push({h:r.height,b:r.bottom});if(++n===5){i.value='短';i.dispatchEvent(new Event('input'))}if(n<24)requestAnimationFrame(tick);else resolve(a)};requestAnimationFrame(tick)})}""")
  assert max(x['b'] for x in samples)-min(x['b'] for x in samples)<2.5,samples
  assert abs(samples[-1]['h']-compact['capsule']['h'])<3,samples
  composer_input.fill('');composer_input.blur();page.wait_for_timeout(220)
  firstmsg.scroll_into_view_if_needed();p1.scroll_into_view_if_needed()
  def hold(locator):
   xy=locator.bounding_box();x=xy['x']+20;y=xy['y']+xy['height']/2
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});page.wait_for_timeout(650);cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   toolbar.wait_for(state='visible')
   assert page.evaluate('String(getSelection())')=='' and not page.locator('.chat-action-layer.shown').count(),'native or whole-answer selection was invoked'
   assert toolbar.locator('button').all_inner_texts()==['引用','复制']
   assert page.locator('.agent-text-selection-mark').count()>0
  def glyph(el,where):
   return el.evaluate("""(e,where)=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let nodes=[];while(w.nextNode())if(w.currentNode.length)nodes.push(w.currentNode);const n=nodes[where==='first'?0:nodes.length-1],r=document.createRange(),i=where==='first'?0:n.length-1;r.setStart(n,i);r.setEnd(n,i+1);const b=r.getBoundingClientRect();return {x:where==='first'?b.left+.1:b.right-.1,y:b.top+b.height/2}}""",where)
  def drag(which,target):
   h=page.locator('.agent-text-selection-handle.'+which);h.wait_for(state='visible');box=h.bounding_box();x=box['x']+box['width']/2;y=box['y']+9
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
   for i in range(1,13):
    fraction=i/12
    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(target['x']-x)*fraction,'y':y+(target['y']+12-y)*fraction}]});page.wait_for_timeout(10)
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});toolbar.wait_for(state='visible')
   assert page.evaluate('String(getSelection())')==''
  def select_exact():
   p1.scroll_into_view_if_needed();hold(p1)
   drag('start',glyph(p1,'first'));drag('end',glyph(p2,'last'))
  select_exact();page.screenshot(path=str(out/f'{width}-precise-selection.png'))
  toolbar.get_by_role('button',name='复制选中文字').click();page.wait_for_timeout(250)
  selected=page.evaluate('navigator.clipboard.readText()')
  print(f'{width}px actual touch handles selected {selected!r}',flush=True)
  assert '级别管辖' in selected and '地域管辖' in selected and '不要收录' not in selected,selected
  # Drag the end to another reply: scope is clamped to the original reply.
  p1.scroll_into_view_if_needed();hold(p1)
  other=page.locator('.map-agent-msg.is-ai > .map-agent-copy').nth(1).locator('p').first
  end=glyph(other,'last');drag('end',end)
  toolbar.get_by_role('button',name='复制选中文字').click();page.wait_for_timeout(250)
  cross=page.evaluate('navigator.clipboard.readText()');assert '管理学回复' not in cross and cross!=selected,cross
  # Drag the starting handle past its fixed end: direction reverses without losing the selection.
  p1.scroll_into_view_if_needed();hold(p1);drag('start',glyph(p2,'last'))
  toolbar.get_by_role('button',name='复制选中文字').click();page.wait_for_timeout(250)
  reversed_text=page.evaluate('navigator.clipboard.readText()');assert '地域管辖' in reversed_text and '不要收录' not in reversed_text,reversed_text
  # Quote action must not move focus or send anything until the user explicitly sends.
  select_exact();toolbar.get_by_role('button',name='引用',exact=True).click();quote.wait_for(state='visible')
  assert quote.locator('p').text_content()==selected
  quote.get_by_role('button',name='取消引用').click();quote.wait_for(state='hidden')
  select_exact();toolbar.get_by_role('button',name='引用',exact=True).click();quote.wait_for(state='visible')
  page.wait_for_timeout(230);page.screenshot(path=str(out/f'{width}-quote-chip.png'))
  # Edit transports exactly the selected text into the composer as a quoted prefix.
  quote.get_by_role('button',name='编辑引用').click();quote.wait_for(state='hidden')
  expected='「'+selected+'」\n';assert page.locator('.map-agent-input').input_value()==expected
  assert page.locator('.map-agent-input').evaluate('e=>e.selectionStart')==len(expected)
  if width==390:assert page.locator('.agent-quote-flight').count()>=1
  page.wait_for_timeout(360);assert page.locator('.agent-quote-flight').count()==0
  assert page.locator('.map-agent-input').input_value().count(expected)==1
  quoted=composer();assert quoted['expanded'] and quoted['input']['w']>quoted['capsule']['w']*.88 and quoted['input']['b']<=quoted['plus']['t']+2,quoted
  page.screenshot(path=str(out/f'{width}-quote-edit.png'))
  # Closing the assistant drops unsent quote and pending edited prefix.
  page.get_by_role('button',name='关闭助手').click();page.wait_for_function("!window.StudyHubMapAgentUI.isOpen()")
  page.locator('#quiz-c-dock .quiz-c-ai').click();page.wait_for_function("window.StudyHubMapAgentUI.isOpen()")
  page.wait_for_timeout(550);assert not quote.is_visible() and page.locator('.map-agent-input').input_value()==''
  select_exact();toolbar.get_by_role('button',name='引用',exact=True).click();quote.wait_for(state='visible')
  quote.get_by_role('button',name='编辑引用').click();quote.wait_for(state='hidden');page.wait_for_timeout(350)
  # Legacy model transport stays fixture-only. Verify both request payloads and final persisted source.
  page.evaluate("""()=>{window.quoteRequests=[];const f=window.fetch.bind(window);window.fetch=async(url,init)=>{if(!String(url).includes('/chat/completions'))return f(url,init);const body=JSON.parse(init.body);window.quoteRequests.push(body.messages);let result;
   if(body.messages[0].content.includes('你是 Study Hub 的复习编辑'))result=JSON.stringify({name:'propose_knowledge_note',arguments:{title:'审判管辖区分',points:['级别管辖：法院层级。','地域管辖：案件地点。'],pitfalls:[]}});
   else result=JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});
   return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}})}}""")
  page.locator('.map-agent-input').fill(expected+'将引用内容整理到知识笔记');page.get_by_role('button',name='发送',exact=True).click()
  page.locator('[data-note-preview]').wait_for();req=page.evaluate('window.quoteRequests');assert len(req)==2,req
  assert selected in json.loads(req[0][-1]['content'].split('【本轮精准引用的 AI 文本资料】\n')[1])['text']
  draft=json.loads(req[1][-1]['content']);assert draft['focusExcerpt']==selected and draft['followUps']==[] and draft['currentQuestion']['subject']=='刑事诉讼法学',draft
  assert '不要收录' not in json.dumps(draft,ensure_ascii=False)
  assert 'question' not in draft['currentQuestion'] and 'answer' not in draft['currentQuestion']
  page.screenshot(path=str(out/f'{width}-quote-note.png'))
  # The tool loop still owns the transcript while the preview first mounts.
  # Wait for it to settle AND the actual button to stop moving before testing
  # saving; diagnostics proved down/up landed on different elements otherwise.
  page.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  save_target=page.get_by_role('button',name='保存到知识笔记')
  save_target.scroll_into_view_if_needed()
  page.wait_for_function("""()=>{const e=[...document.querySelectorAll('.sh-note-preview button')].find(b=>b.textContent==='保存到知识笔记');if(!e)return false;const r=e.getBoundingClientRect(),v=[r.x,r.y,r.width,r.height];const old=window.__noteStable;const stable=old&&v.every((x,i)=>Math.abs(x-old.v[i])<.25);window.__noteStable={v,n:stable?old.n+1:0};return window.__noteStable.n>=8&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e}""",polling='raf')
  page.evaluate("""()=>{window.noteClickEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.noteClickEvents.push({type,text:e.target.textContent?.slice(0,70),cls:e.target.className,defaultPrevented:e.defaultPrevented}),true)}""")
  save_target.click()
  try:
   page.locator('.sh-note-preview[data-note-saved="true"]').wait_for(state='visible')
  except Exception:
   print('NOTE_SAVE_DIAGNOSTIC',page.evaluate("""async()=>({preview:document.querySelector('.sh-note-preview')?.textContent?.slice(-1400),buttons:[...document.querySelectorAll('.sh-note-preview button')].map(b=>({label:b.textContent,disabled:b.disabled})),clicks:window.noteClickEvents,records:(await window.StudyHubKnowledgeNotes.list()).length})"""),errors,flush=True)
   page.screenshot(path=str(out/f'{width}-quote-note-timeout.png'))
   raise
  notes=page.evaluate("window.StudyHubKnowledgeNotes.list()");assert notes[0]['source']['questionId']==cid and notes[0]['source']['subject']=='刑事诉讼法学' and notes[0]['followUps'][0]['answer']==selected
  assert page.evaluate("currentSubject")=='管理学'
  # Newly completed live answer (trace is prepended) must be selectable without session restoration.
  live=page.locator('.map-agent-msg.is-ai > .map-agent-copy').last.locator('p').first
  live.scroll_into_view_if_needed();page.wait_for_timeout(400)
  print('LIVE_REPLY_SELECTION',page.locator('.map-agent-msg.is-ai').last.evaluate("e=>[...e.children].map(c=>c.className)"),flush=True)
  hold(live)
  toolbar.get_by_role('button',name='引用',exact=True).click();quote.wait_for(state='visible')
  assert quote.locator('p').text_content() in live.text_content()
  quote.get_by_role('button',name='取消引用').click();quote.wait_for(state='hidden')
  # Second consecutive interaction must work without changing conversations.
  hold(live);toolbar.get_by_role('button',name='复制选中文字').click();page.wait_for_timeout(200)
  assert page.evaluate('navigator.clipboard.readText()') in live.text_content()
  # Drag handle to lower edge and keep it there; our custom drag scrolls the real transcript.
  long_msg=page.locator('.map-agent-msg.is-ai > .map-agent-copy').nth(2)
  long_p=long_msg.locator('p').nth(0);long_p.scroll_into_view_if_needed();hold(long_p)
  drag('start',glyph(long_p,'first'));drag('end',glyph(long_p,'last'))
  marks=page.evaluate("""()=>Array.from(document.querySelectorAll('.agent-text-selection-mark')).map(e=>{const b=e.getBoundingClientRect();return {t:b.top,b:b.bottom,w:b.width}}).sort((a,b)=>a.t-b.t)""")
  assert len(marks)>=2 and any(abs(marks[i+1]['t']-marks[i]['b'])<1.2 for i in range(len(marks)-1)),marks
  handles=page.evaluate("""()=>Array.from(document.querySelectorAll('.agent-text-selection-handle span')).map(x=>({size:x.getBoundingClientRect().width,shape:getComputedStyle(x).borderRadius,stem:getComputedStyle(x,'::after').content}))""")
  assert all(h['size']>=16 and h['stem']=='none' for h in handles) and handles[0]['shape']!=handles[1]['shape'],handles
  assert page.locator('.agent-text-selection-layer').evaluate("e=>e.classList.contains('is-dark')")== (theme=='dark')
  page.screenshot(path=str(out/f'{width}-continuous-highlight.png'))
  toolbar.get_by_role('button',name='复制选中文字').click();page.wait_for_timeout(250)
  assert page.evaluate('navigator.clipboard.readText()')==long_p.text_content()
  long_p.scroll_into_view_if_needed();hold(long_p)
  h=page.locator('.agent-text-selection-handle.end');b=h.bounding_box();x=b['x']+b['width']/2;y=b['y']+9
  log=page.locator('.map-agent-log');bounds=log.bounding_box();endx=bounds['x']+bounds['width']/2;endy=bounds['y']+bounds['height']-4;before_scroll=log.evaluate('el=>el.scrollTop')
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
  for i in range(1,13):
   f=i/12;cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(endx-x)*f,'y':y+(endy-y)*f}]});page.wait_for_timeout(10)
  page.wait_for_timeout(750);after_scroll=log.evaluate('el=>el.scrollTop')
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  assert after_scroll>before_scroll+25,(before_scroll,after_scroll)
  assert page.evaluate('String(getSelection())')==''
  for handle in page.locator('.agent-text-selection-handle:visible').all():
   hb=handle.bounding_box();assert hb['y']+hb['height']<=bounds['y']+bounds['height']+1,(hb,bounds)
  page.locator('.map-agent-input').click();page.locator('.agent-text-selection-layer').wait_for(state='hidden')
  # Saved-note receipt is an actual route to the exact verified IndexedDB record.
  target_id=notes[0]['id']
  page.evaluate("""async()=>{const [n]=await StudyHubKnowledgeNotes.list();const decoy=StudyHubKnowledgeNotes.prepare(n.source,{title:'同一道题的另一则笔记',points:['不得错定位到我'],pitfalls:[]},[],'ai');decoy.id='fixture-legacy-note-id';await StudyHubKnowledgeNotes.save(decoy)}""")
  def quizstate():
   return page.evaluate("""()=>({subject:currentSubject,question:questionList[currentQuestionIndex]?.id,index:currentQuestionIndex,ids:questionList.map(q=>q.id),answers:userAnswers,choices:currentMultipleSelections,redo:currentRedoSession,mock:currentMockSession,loc:localStorage.getItem('studyhub_location_v1')})""")
  original=quizstate()
  composer_input.fill('原聊天未发送的草稿');composer_input.blur()
  receipt=page.locator('.sh-note-preview[data-note-saved][data-note-id="'+target_id+'"]')
  receipt.scroll_into_view_if_needed();page.screenshot(path=str(out/f'{width}-saved-link.png'))
  receipt.get_by_role('link',name='查看知识笔记').tap()
  page.wait_for_function("currentView==='notes'&&!StudyHubMapAgentUI.isOpen()")
  def locate_note(note_id):
   record=page.locator('.sh-note-record[data-note-id="'+note_id+'"]')
   record.wait_for(state='visible')
   page.wait_for_function("!document.querySelector('.map-agent-host').classList.contains('is-open')")
   assert record.evaluate("e=>e.open&&e.dataset.noteLocated==='true'&&[...function*(x){while(x=x.parentElement){if(x.tagName==='DETAILS')yield x}}(e)].every(d=>d.open)")
   assert page.locator('.sh-note-subject-tab[aria-selected="true"]').get_attribute('data-subject')=='刑事诉讼法学'
   sb=record.locator('summary').first.bounding_box();assert sb['y']+sb['height']>0 and sb['y']<844,sb
   return record
  locate_note(target_id)
  assert page.locator('.sh-note-record[data-note-id="fixture-legacy-note-id"]').get_attribute('data-note-located') is None
  assert page.evaluate("localStorage.getItem('studyhub_location_v1')")==original['loc']
  page.screenshot(path=str(out/f'{width}-exact-note-destination.png'))
  page.get_by_role('button',name='返回答疑').tap();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()&&history.state.modal==='ai'")
  page.wait_for_timeout(550);assert quizstate()==original and composer_input.input_value()=='原聊天未发送的草稿'
  # Saved receipt is persisted: reload at original durable quiz and reopen the same chat.
  page.get_by_role('button',name='关闭助手').tap();page.wait_for_function("!StudyHubMapAgentUI.isOpen()&&!history.state.modal")
  page.reload(wait_until='domcontentloaded');page.wait_for_function("currentView==='quiz'&&!requestedSubject")
  reopened=quizstate()
  assert all(reopened[k]==original[k] for k in ['subject','question','index']),(reopened['subject'],reopened['question'],reopened['index'],original['question'],original['index'])
  print('reload preserved stable cursor; baseline normalized fields:',[k for k in reopened if reopened[k]!=original[k]],flush=True)
  assert {k:v for k,v in reopened['answers'].items() if v}=={k:v for k,v in original['answers'].items() if v}
  page.locator('#quiz-c-dock .quiz-c-ai').tap();page.wait_for_function("StudyHubMapAgentUI.isOpen()")
  page.wait_for_timeout(550)
  receipt=page.locator('.sh-note-preview[data-note-saved][data-note-id="'+target_id+'"]')
  receipt.get_by_role('link',name='查看知识笔记').tap();page.wait_for_function("currentView==='notes'")
  locate_note(target_id);page.go_back();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()")
  page.wait_for_timeout(550);assert quizstate()==reopened,[k for k in reopened if quizstate()[k]!=reopened[k]]
  # Historical card with an explicit recorded ID resolves exactly; no-ID history opens list safely.
  legacy=page.locator('.map-agent-msg.is-ai').filter(has_text='历史笔记回执有 ID')
  legacy.get_by_role('link',name='查看知识笔记').tap();page.wait_for_function("currentView==='notes'");locate_note('fixture-legacy-note-id')
  page.go_back();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()");page.wait_for_timeout(550)
  legacy_missing=page.locator('.map-agent-msg.is-ai').filter(has_text='历史笔记回执无 ID')
  legacy_missing.get_by_role('link',name='查看知识笔记').tap();page.wait_for_function("currentView==='notes'")
  page.get_by_text('这条历史记录未关联具体笔记，已打开知识笔记列表。').wait_for()
  page.go_back();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()");page.wait_for_timeout(550)
  # Deleting a note does not turn its historical receipt into a stale/jumbled target.
  receipt.get_by_role('link',name='查看知识笔记').tap();page.wait_for_function("currentView==='notes'");record=locate_note(target_id)
  record.get_by_role('button',name='删除笔记').tap();record.get_by_role('button',name='确认删除').tap()
  record.wait_for(state='detached');assert page.evaluate("StudyHubKnowledgeNotes.read("+json.dumps(target_id)+")") is None
  page.go_back();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()");page.wait_for_timeout(550)
  receipt.get_by_role('link',name='查看知识笔记').tap();page.wait_for_function("currentView==='notes'")
  page.get_by_text('这则笔记可能已删除或暂不可用，已打开知识笔记列表。').wait_for()
  assert not page.locator('.sh-note-record[data-note-located="true"]').count()
  page.go_back();page.wait_for_function("currentView==='quiz'&&StudyHubMapAgentUI.isOpen()");page.wait_for_timeout(550);assert quizstate()==reopened,[k for k in reopened if quizstate()[k]!=reopened[k]]
  print(f'{width}px exact saved-ID link, same-question decoy, history reload, legacy ID/list, deleted target and return PASS',flush=True)
  # Explicit note mode: no call when selected or cancelled; only Send dispatches
  # the bounded draft tool with source selection and exact author requirements.
  page.evaluate("""()=>{window.modeRequests=[];const f=window.fetch.bind(window);window.fetch=async(url,init)=>{if(!String(url).includes('/chat/completions'))return f(url,init);const b=JSON.parse(init.body);window.modeRequests.push(b);const result=JSON.stringify({name:'propose_knowledge_note',arguments:{title:'模式笔记',points:['**核心概念**：==关键条件==。'],pitfalls:[]}});return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}})}}""")
  plus=page.get_by_role('button',name='学习快捷操作');chip=page.locator('.agent-note-mode-chip');send=page.get_by_role('button',name='发送',exact=True)
  def arm():
   plus.tap();page.wait_for_timeout(350);target=page.locator('#studyhub-quiz-plus-actions .sh-note-agent-trigger');target.wait_for(state='visible')
   target.tap();chip.wait_for(state='visible');page.wait_for_timeout(300)
  composer_input.fill('好');arm()
  assert page.evaluate('modeRequests.length')==0
  coords=chip.bounding_box();editor=composer_input.bounding_box()
  assert coords['x']+coords['width']<=editor['x']+2,(coords,editor)
  page.screenshot(path=str(out/f'{width}-note-mode-chip.png'))
  # The note chip keeps the exact bottom-row coordinates while the editor grows.
  # Sample actual animation frames, not only terminal geometry.
  anchors=page.evaluate("""async()=>{const i=document.querySelector('.map-agent-input'),c=document.querySelector('.agent-composer-capsule'),n=document.querySelector('.agent-note-mode-chip');const snap=()=>{const cr=c.getBoundingClientRect(),r=n.getBoundingClientRect(),e=i.getBoundingClientRect();return {x:r.x-cr.x,b:cr.bottom-r.bottom,center:r.y+r.height/2,cb:cr.bottom,ew:e.width,cw:cr.width,eb:e.bottom,nt:r.top}};const out=[snap()];i.value=('整理一段需要保留的知识点，文字较长时让输入区域向上生长。').repeat(12);i.dispatchEvent(new Event('input'));return new Promise(resolve=>{let nframes=0;const f=()=>{out.push(snap());if(++nframes<26)requestAnimationFrame(f);else resolve(out)};requestAnimationFrame(f)})}""")
  assert max(x['x'] for x in anchors)-min(x['x'] for x in anchors)<1.5 and max(x['b'] for x in anchors)-min(x['b'] for x in anchors)<1.5,anchors
  assert anchors[-1]['ew']>anchors[-1]['cw']*.88 and anchors[-1]['eb']<=anchors[-1]['nt']+2,anchors[-1]
  page.screenshot(path=str(out/f'{width}-note-mode-expanded-bottom.png'))
  page.set_viewport_size({'width':width,'height':580});page.wait_for_timeout(280)
  bottom=chip.bounding_box();editor=composer_input.bounding_box();plusbox=plus.bounding_box()
  assert abs(bottom['y']+bottom['height']/2-(plusbox['y']+plusbox['height']/2))<2 and editor['y']+editor['height']<=bottom['y']+2
  page.set_viewport_size({'width':width,'height':844});page.wait_for_timeout(220);composer_input.fill('好');page.wait_for_timeout(250)
  collapsed=chip.bounding_box();assert abs(collapsed['x']-coords['x'])<2 and abs(collapsed['y']-coords['y'])<2,(coords,collapsed)

  chip.get_by_role('button',name='取消整理笔记').tap();chip.wait_for(state='hidden');assert composer_input.input_value()=='好' and page.evaluate('modeRequests.length')==0
  composer_input.fill('');arm();assert send.is_enabled() and page.evaluate('modeRequests.length')==0
  send.tap();page.wait_for_function("!StudyHubMapAgentUI.isBusy()&&window.modeRequests.length===1")
  draft=json.loads(page.evaluate('modeRequests[0].messages.at(-1).content'));assert draft['lengthPreference']=='brief' and '简练' in draft['request'],draft
  assert not chip.is_visible() and page.locator('.sh-note-preview').filter(has_text='核心概念').count()>=1
  page.locator('.sh-note-preview').filter(has_text='核心概念').get_by_role('button',name='取消',exact=True).tap()
  select_exact();toolbar.get_by_role('button',name='引用',exact=True).tap();quote.wait_for(state='visible')
  arm();assert quote.is_visible() and page.evaluate('modeRequests.length')==1
  composer_input.fill('只提炼我引用的两种管辖，简洁一点');page.wait_for_timeout(250)
  send.tap();page.wait_for_function("!StudyHubMapAgentUI.isBusy()&&window.modeRequests.length===2")
  draft=json.loads(page.evaluate('modeRequests[1].messages.at(-1).content'))
  assert draft['focusExcerpt']==selected and draft['followUps']==[] and draft['request']=='只提炼我引用的两种管辖，简洁一点' and draft['currentQuestion']['subject']=='刑事诉讼法学',draft
  assert '不要收录' not in json.dumps(draft,ensure_ascii=False) and not quote.is_visible() and not chip.is_visible()
  assert len(page.evaluate('StudyHubKnowledgeNotes.list()'))==1,'note mode silently saved'
  print(f'{width}px explicit mode: arm/cancel preserves text, zero premature request, brief blank Send, exact quoted context and custom instruction; PASS',flush=True)
  # User action remains intact; quote is cleared after send.
  assert not quote.is_visible()
  old=page.locator('.map-agent-msg.is-user').filter(has_text='普通管理题');old.scroll_into_view_if_needed();old.click(button='right')
  menu=page.locator('.chat-action-layer.shown .chat-action-menu');menu.wait_for();assert menu.locator('button').all_inner_texts()==['跳转','复制','编辑']
  assert not errors,errors
  print(f'{width}px: real touch hold and both custom handles, cross-reply clamp, selected copy/edit, quote draft exact source and IndexedDB, user menu PASS',flush=True)
  context.close()
 browser.close()
