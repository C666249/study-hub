"""Real Study Hub mock settings, smooth growth, durable sessions, score and ledger."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-mock-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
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
  page.on('pageerror',lambda err:print(f'PAGE ERROR: {err}',flush=True))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script("""if(!localStorage.getItem('mock_test_seed')){
    localStorage.setItem('mock_test_seed','1');
    localStorage.setItem('studyhub_last_subject','管理学');
    localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'mgmt2026-ch1-single-1':'A'}));
    localStorage.setItem('studyhub_wrong_counts_管理学',JSON.stringify({'mgmt2026-ch1-single-1':1}));
    localStorage.setItem('studyhub_wrong_history_v1_管理学',JSON.stringify({'mgmt2026-ch1-single-1':{1:'A'}}));
    localStorage.setItem('studyhub_progress_统计学','{"keep":"B"}');
  }""")
  page.goto(url,wait_until='domcontentloaded')
  def wait_home():page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'&&!requestedSubject")
  def back_home():
   page.get_by_role('button',name='← 返回',exact=True).click();wait_home()
  def open_panel():
   btn=page.locator('#mock-exam-toggle')
   page.wait_for_timeout(300)
   btn.scroll_into_view_if_needed()
   if btn.get_attribute('aria-expanded')=='false':btn.click()
   try:
    page.wait_for_function("document.getElementById('mock-exam-drawer').style.height==='auto'",timeout=3000)
   except Exception:
    print('MOCK OPEN DIAGNOSTIC',page.evaluate("()=>({state:currentView,subject:currentSubject,button:document.querySelector('#mock-exam-toggle')?.outerHTML,shell:document.querySelector('#mock-exam-drawer')?.style.cssText,open:[...mockPaneOpen],scroll:window.scrollY,pending:requestedSubject})"),flush=True)
    page.screenshot(path=str(captures/f'{width}-mock-open-failed.png'));raise
  wait_home()
  btn=page.locator('#mock-exam-toggle');btn.scroll_into_view_if_needed()
  # Sample the original card, not a second overlay, while opening and reversing.
  base=page.evaluate("""()=>{const t=document.querySelector('#mock-exam-toggle'),card=t.closest('.glass-card');window.__grow=[];const initial=scrollY;const start=performance.now();function sample(){__grow.push([performance.now()-start,card.getBoundingClientRect().height,scrollY]);if(performance.now()-start<650)requestAnimationFrame(sample)}requestAnimationFrame(sample);return {height:card.getBoundingClientRect().height,y:initial}}""")
  btn.click()
  page.wait_for_timeout(680)
  assert page.evaluate("document.querySelector('#mock-exam-drawer').closest('.glass-card')===document.querySelector('#mock-exam-toggle').closest('.glass-card')")
  frames=page.evaluate("__grow")
  assert 100<frames[-1][1]-base['height']<360,frames
  if reduced=='no-preference':
   heights=[h for _,h,_ in frames]
   assert len({round(h) for h in heights if base['height']+1<h<frames[-1][1]-1})>=4,frames
   assert all(b>=a-3 for a,b in zip(heights,heights[1:])),frames
   assert max(f[2] for f in frames)>base['y']+4,frames
   # Interrupt and reverse quickly from the currently painted geometry.
   page.evaluate("document.getElementById('mock-exam-toggle').click();setTimeout(()=>document.getElementById('mock-exam-toggle').click(),90)")
   page.wait_for_timeout(600)
   assert page.locator('#mock-exam-toggle').get_attribute('aria-expanded')=='true'
   assert page.evaluate("document.getElementById('mock-exam-drawer').style.height==='auto'")
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
  assert '范围' in page.locator('#mock-scope-toggle').inner_text() and '433题' in page.locator('#mock-scope-toggle').inner_text()
  assert '全科题库' in page.locator('#mock-scope-toggle').get_attribute('aria-label')
  assert '最多' not in page.locator('#mock-setting-row').inner_text()
  assert page.locator('#mock-setting-row').bounding_box()['height']<=58
  assert page.locator('#mock-exam-all').is_checked()
  assert page.locator('#mock-exam-count').input_value()=='433'
  assert page.evaluate("document.getElementById('mock-scope-drawer').getBoundingClientRect().height<1")
  page.screenshot(path=str(captures/f'{width}-mock-compact.png'))
  # Numeric keyboard-compatible text control selects on its first actual tap,
  # whether the tap targets the label or the number. A second tap is normal editing.
  field=page.locator('#mock-exam-count');row=page.locator('#mock-setting-row')
  assert field.get_attribute('inputmode')=='numeric' and field.get_attribute('type')=='text'
  page.locator('.mock-count-box .mock-setting-label').tap()
  assert page.evaluate("document.activeElement.id==='mock-exam-count'&&document.activeElement.selectionStart===0&&document.activeElement.selectionEnd===3")
  page.keyboard.type('30')
  assert field.input_value()=='30'
  page.evaluate("document.getElementById('mock-exam-count').blur()")
  field.tap()
  assert page.evaluate("document.activeElement.selectionStart===0&&document.activeElement.selectionEnd===2")
  page.wait_for_timeout(500) # avoid a native double tap (word selection)
  assert page.evaluate('mockCountEdit.firstTap===false')
  field.click(position={'x':max(1,field.bounding_box()['width']-2),'y':10})
  assert page.evaluate("document.activeElement.selectionStart===document.activeElement.selectionEnd"),page.evaluate("[document.activeElement.selectionStart,document.activeElement.selectionEnd,mockCountEdit.firstTap]")
  page.keyboard.press('End')
  page.keyboard.type('5')
  assert field.input_value()=='305'
  # Real Chromium layout resize represents Android adjustResize WebView.
  # Place the row low enough that the reduced layout would conceal it.
  page.evaluate("""()=>{const r=document.getElementById('mock-setting-row').getBoundingClientRect();window.scrollTo({top:Math.max(0,scrollY+r.bottom-innerHeight+105),behavior:'instant'})}""")
  page.set_viewport_size({'width':width,'height':430});page.wait_for_timeout(300)
  def ime_geometry():
   return page.evaluate("""()=>{const r=document.getElementById('mock-setting-row').getBoundingClientRect(),tab=document.getElementById('hub-tabs').getBoundingClientRect(),vv=window.visualViewport,head=document.getElementById('subject-shell').getBoundingClientRect();return {top:r.top,bottom:r.bottom,usableTop:Math.max(vv.offsetTop,head.bottom)+8,usableBottom:Math.min(vv.offsetTop+vv.height,tab.top)-10,spacer:document.getElementById('mock-ime-space').getBoundingClientRect().height,y:scrollY,maxY:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight,active:document.activeElement.id,tab:tab.top}}""")
  g=ime_geometry();assert g['bottom']<=g['usableBottom']+2 and g['top']>=g['usableTop']-2,g
  assert 12<=g['spacer']<=16,g
  page.screenshot(path=str(captures/f'{width}-mock-ime-resize.png'))
  page.set_viewport_size({'width':width,'height':844});page.wait_for_timeout(250)
  assert ime_geometry()['spacer']<2
  # Visual viewport only: desktop-headless Chrome cannot raise Android IME.
  # Override just the IME-reported metrics, with actual layout/scroll geometry
  # and standard visualViewport resize events. This exercises the Chrome branch.
  page.evaluate("""()=>{const r=document.getElementById('mock-setting-row').getBoundingClientRect();window.scrollTo({top:Math.max(0,scrollY+r.bottom-innerHeight+100),behavior:'instant'});const vv=window.visualViewport;Object.defineProperty(vv,'height',{configurable:true,get:()=>420});vv.dispatchEvent(new Event('resize'))}""")
  page.wait_for_timeout(300)
  g=ime_geometry();assert g['bottom']<=g['usableBottom']+2 and g['top']>=g['usableTop']-2 and g['spacer']>=400,g
  page.evaluate("""()=>{const vv=window.visualViewport;delete vv.height;vv.dispatchEvent(new Event('resize'))}""")
  page.wait_for_timeout(250)
  assert ime_geometry()['spacer']<2
  page.keyboard.press('Enter')
  assert page.evaluate("document.activeElement.id!=='mock-exam-count'&&!document.documentElement.classList.contains('mock-ime-editing')")
  field.fill('433')
  field.press('Enter')
  print(f'{width}px numeric-first-tap and both layout/visual viewport IME avoidance PASS',flush=True)
  # Position the row toward the lower screen before opening; the in-flow
  # half-height picker should visibly push previous content upward via scroll.
  page.evaluate("""()=>{const row=document.getElementById('mock-setting-row');window.scrollTo({top:Math.max(0,scrollY+row.getBoundingClientRect().top-innerHeight*.65),behavior:'instant'})}""")
  page.wait_for_timeout(100)
  before_scope=page.evaluate("""()=>{const shell=document.getElementById('mock-scope-drawer'),row=document.getElementById('mock-setting-row'),card=row.closest('.glass-card');window.__scopeFrames=[];const start=performance.now();function sample(){__scopeFrames.push([performance.now()-start,shell.getBoundingClientRect().height,row.getBoundingClientRect().top,scrollY,card.getBoundingClientRect().height]);if(performance.now()-start<600)requestAnimationFrame(sample)}requestAnimationFrame(sample);return {y:scrollY,top:row.getBoundingClientRect().top,height:card.getBoundingClientRect().height}}""")
  page.locator('#mock-scope-toggle').click();page.wait_for_timeout(640)
  geometry=page.evaluate("""()=>{const rect=id=>document.getElementById(id).getBoundingClientRect().toJSON(),row=rect('mock-setting-row'),scope=rect('mock-scope-drawer'),tab=rect('hub-tabs'),head=rect('subject-shell'),card=document.getElementById('mock-setting-row').closest('.glass-card');return {row,scope,tab,head,h:innerHeight,y:scrollY,card:card.getBoundingClientRect().height,position:getComputedStyle(document.getElementById('mock-scope-drawer')).position,same:document.getElementById('mock-scope-drawer').closest('.glass-card')===card}}""")
  assert .42*geometry['h']<geometry['scope']['height']<=.52*geometry['h'],geometry
  assert geometry['same'] and geometry['position'] not in ('fixed','absolute'),geometry
  assert geometry['row']['top']>=max(0,geometry['head']['bottom'])-2 and geometry['scope']['bottom']<=geometry['tab']['top']+2,geometry
  assert geometry['row']['bottom']<=geometry['scope']['top']+2,geometry
  assert abs(geometry['card']-before_scope['height']-geometry['scope']['height'])<10,geometry
  assert geometry['y']>before_scope['y']+8,geometry
  if reduced=='no-preference':
   growth=page.evaluate("__scopeFrames")
   heights=[f[1] for f in growth]
   assert len({round(h) for h in heights if 1<h<geometry['scope']['height']-1})>=4,growth
   assert all(b>=a-3 for a,b in zip(heights,heights[1:])),growth
   # Rapidly retarget a closing range panel back to open from its real height.
   page.evaluate("document.getElementById('mock-scope-toggle').click();setTimeout(()=>document.getElementById('mock-scope-toggle').click(),90)")
   page.wait_for_timeout(550);assert page.locator('#mock-scope-toggle').get_attribute('aria-expanded')=='true'
   assert page.evaluate("document.getElementById('mock-scope-drawer').style.height==='auto'")
  assert page.locator('#mock-scope-home').is_visible() and page.locator('#mock-scope-topics').is_hidden()
  # Real wheel event scrolls only the range list, not the parent page.
  listbox=page.locator('#mock-scope-home .mock-scope-list').bounding_box();parent_y=page.evaluate('scrollY')
  page.mouse.move(listbox['x']+listbox['width']/2,listbox['y']+listbox['height']/2)
  page.mouse.wheel(0,155);page.wait_for_timeout(250)
  assert page.evaluate("document.querySelector('#mock-scope-home .mock-scope-list').scrollTop")>0
  assert abs(page.evaluate('scrollY')-parent_y)<3
  page.mouse.wheel(0, -500);page.wait_for_timeout(250)
  page.screenshot(path=str(captures/f'{width}-mock-scope.png'))
  # Select actual homework and overlapping knowledge scope; union is by ID.
  hw=page.evaluate("mockScopeRows().home.find(r=>r.ids.has('mgmt2026-ch1-single-1')).key")
  topic=page.evaluate("mockScopeRows().topics.find(r=>r.ids.has('mgmt2026-ch1-single-1')).key")
  # Reproduce the recorded device gesture: hold a real touch on a checkbox,
  # then release, sampling ancestor/trigger/list geometry before/during/after.
  # Old .glass-card:active introduced a transient whole-card scale, independent of data.
  cdp=page.context.new_cdp_session(page)
  def whole_geometry():
   return page.evaluate("""()=>{const card=document.querySelector('.mock-exam-card'),rect=id=>document.getElementById(id).getBoundingClientRect(),list=document.querySelector('#mock-scope-home .mock-scope-list');return [card.getBoundingClientRect().top,card.getBoundingClientRect().height,rect('mock-exam-toggle').top,rect('mock-setting-row').top,scrollY,list.scrollTop]}""")
  def touch_check(key):
   target=page.locator(f'[data-mock-scope="{key}"]')
   target.scroll_into_view_if_needed()
   box=target.bounding_box();before=whole_geometry()
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}]})
   page.wait_for_timeout(105)
   held=whole_geometry()
   assert max(abs(a-b) for a,b in zip(before,held))<1.2,(before,held)
   assert page.evaluate("getComputedStyle(document.querySelector('.mock-exam-card')).transform")=='none'
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   page.wait_for_timeout(75)
   after=whole_geometry()
   assert max(abs(a-b) for a,b in zip(before,after))<1.2,(before,after)
   return target
  def path_state(key):
   return page.evaluate("""key=>{const input=[...document.querySelectorAll('[data-mock-scope]')].find(el=>el.dataset.mockScope===key),check=input.nextElementSibling,path=check.querySelector('path');return [parseFloat(getComputedStyle(path).strokeDashoffset),parseFloat(getComputedStyle(check,'::before').opacity),input.checked]}""",key)
  touch_check(hw)
  during=path_state(hw)
  assert during[2] and (reduced=='reduce' or 0<during[0]<1),during
  page.wait_for_timeout(300);assert path_state(hw)[0]<.02
  touch_check(hw)
  reverse=path_state(hw)
  assert not reverse[2] and (reduced=='reduce' or (0<reverse[0]<1 and reverse[1]>.8)),reverse
  page.wait_for_timeout(280);assert path_state(hw)[0]>.98 and path_state(hw)[1]<.03
  touch_check(hw);page.wait_for_timeout(330)
  assert path_state(hw)[2]
  # One real shared jelly thumb slides and stretches, without any card movement.
  original=whole_geometry()
  thumb=page.locator('.mock-scope-thumb').bounding_box()
  page.evaluate("""()=>{window.__jelly=[];const thumb=document.querySelector('.mock-scope-thumb'),start=performance.now();function frame(){const b=thumb.getBoundingClientRect();__jelly.push([b.x+b.width/2,b.width,b.height,document.querySelector('.mock-exam-card').getBoundingClientRect().top]);if(performance.now()-start<520)requestAnimationFrame(frame)}requestAnimationFrame(frame)}""")
  page.locator('#mock-tab-topics').click();page.wait_for_timeout(550)
  final=page.locator('.mock-scope-thumb').bounding_box()
  assert page.locator('.mock-scope-thumb').count()==1 and final['x']>thumb['x']+50
  assert abs(final['x']-page.locator('#mock-tab-topics').bounding_box()['x'])<1.1
  assert abs(whole_geometry()[0]-original[0])<1.2
  if reduced=='no-preference':
   frames=page.evaluate('__jelly');c0=thumb['x']+thumb['width']/2;c1=final['x']+final['width']/2
   assert len({round(x) for x,w,h,top in frames if c0+1<x<c1-1})>=3,frames
   assert max(w for x,w,h,top in frames)>thumb['width']+6,frames
   assert max(top for x,w,h,top in frames)-min(top for x,w,h,top in frames)<1.2,frames
   page.evaluate("document.getElementById('mock-tab-home').click();setTimeout(()=>document.getElementById('mock-tab-topics').click(),85)")
   page.wait_for_timeout(550)
   assert page.locator('#mock-tab-topics').get_attribute('aria-selected')=='true'
   assert abs(page.locator('.mock-scope-thumb').bounding_box()['x']-page.locator('#mock-tab-topics').bounding_box()['x'])<1.1
  assert page.locator('#mock-scope-home').is_hidden() and page.locator('#mock-scope-topics').is_visible()
  page.locator(f'[data-mock-scope="{topic}"]').check(force=True)
  page.locator('[data-mock-relation=union]').tap() # explicit union after new default intersection
  actual=page.evaluate("mockScopePool(mockDraft()).map(q=>q.id)")
  expected=page.evaluate("()=>{const rows=mockScopeRows();return [...new Set([...rows.home,...rows.topics].filter(r=>mockDraft().keys.has(r.key)).flatMap(r=>[...r.ids]))]}")
  assert set(actual)==set(expected) and len(actual)==len(set(actual)) and 'mgmt2026-ch1-single-1' in actual
  assert not page.locator('#mock-exam-all').is_checked()
  assert page.locator('#mock-scope-summary').inner_text()==str(len(actual))+'题'
  assert '自定义范围' in page.locator('#mock-scope-toggle').get_attribute('aria-label')
  page.locator('#mock-scope-done').click();page.wait_for_timeout(450)
  assert page.evaluate("document.getElementById('mock-scope-drawer').getBoundingClientRect().height<1")
  assert page.locator('#mock-scope-toggle').get_attribute('aria-expanded')=='false'
  assert page.locator('#mock-exam-count').is_visible()
  assert set(page.evaluate('mockScopePool(mockDraft()).map(q=>q.id)'))==set(actual)
  page.locator('#mock-exam-count').fill('0');assert page.locator('#mock-exam-start').is_disabled()
  count_box=page.locator('#mock-exam-count').bounding_box()
  page.locator('#mock-exam-count').fill(str(len(actual)+10))
  assert page.locator('#mock-exam-count').input_value()==str(len(actual)) and not page.locator('#mock-exam-start').is_disabled()
  assert page.locator('.mock-limit-toast').inner_text()==f'最多只能选 {len(actual)} 题'
  assert abs(page.locator('#mock-exam-count').bounding_box()['y']-count_box['y'])<1.2
  page.locator('#mock-exam-count').fill('1.5');assert page.locator('#mock-exam-start').is_disabled()
  page.locator('#mock-exam-count').fill('7');assert page.locator('#mock-exam-count').input_value()=='7' and not page.locator('#mock-exam-start').is_disabled()
  page.locator('#mock-exam-count').fill(str(len(actual)));assert not page.locator('#mock-exam-start').is_disabled()
  page.locator('#mock-exam-start').click();page.wait_for_selector('#quiz-screen')
  def snap():
   return page.evaluate("()=>({id:currentMockSession.id,ids:questionList.map(q=>q.id),cursor:questionList[currentQuestionIndex].id,answered:getAnsweredCount()})")
  first=snap();assert first['answered']==0 and set(first['ids'])==set(actual)
  # A real wrong from mock must raise existing all-practice lifetime count 1→2.
  page.evaluate("turnQuizQuestion(questionList.findIndex(q=>q.id==='mgmt2026-ch1-single-1'))")
  page.locator('.option-btn').nth(1).click()
  page.wait_for_function("document.getElementById('quiz-wrong-count').innerText==='2'")
  assert page.evaluate("JSON.parse(localStorage.getItem(STORAGE_KEY))['mgmt2026-ch1-single-1']")== 'A'
  page.locator('#quiz-wrong-count').click()
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：A','2次：B']
  page.locator('#quiz-wrong-count').click();page.wait_for_function("!history.state.modal")
  page.evaluate("turnQuizQuestion((currentQuestionIndex+1)%questionList.length)")
  paused=snap();page.reload(wait_until='domcontentloaded');page.wait_for_selector('#quiz-screen');assert snap()==paused
  # Partial result doesn't create a history entry; persisted active round is resumable from home.
  page.get_by_role('button',name='统计 →',exact=True).click()
  assert page.evaluate("mockData().history.length")==0
  assert '本轮未完成' in page.locator('#app').inner_text()
  page.get_by_role('button',name='继续做题').click();page.wait_for_selector('#quiz-screen')
  back_home();page.reload(wait_until='domcontentloaded');wait_home();open_panel()
  page.locator('.mock-resume').click();page.wait_for_selector('#quiz-screen');assert snap()==paused
  # Answer remaining questions using the exact production submitAnswer path.
  page.evaluate("""()=>{for(const q of questionList){if(!userAnswers[q.id]){currentQuestionIndex=questionList.findIndex(x=>x.id===q.id);submitAnswer(q.id,q.type==='short'?'reviewed':q.answer)}}}""")
  page.get_by_role('button',name='统计 →',exact=True).click()
  history=page.evaluate("mockData().history");assert len(history)==1 and history[0]['correct']==history[0]['scored']-1
  page.get_by_role('button',name='继续做题').click();page.wait_for_selector('#quiz-screen')
  page.get_by_role('button',name='统计 →',exact=True).click()
  assert len(page.evaluate("mockData().history"))==1
  page.get_by_role('button',name='继续做题').click();page.wait_for_selector('#quiz-screen')
  back_home();open_panel();assert '答对' in page.locator('.mock-history li').inner_text()
  assert page.evaluate("localStorage.getItem('studyhub_progress_统计学')")=='{"keep":"B"}'
  page.locator('.mock-history').scroll_into_view_if_needed();page.screenshot(path=str(captures/f'{width}-mock-history.png'))
  # Complete five more true one-item sessions: retain exactly five newest IDs.
  for _ in range(5):
   page.locator('#mock-exam-count').fill('1');page.locator('#mock-exam-start').click();page.wait_for_selector('#quiz-screen')
   page.evaluate("submitAnswer(questionList[0].id,questionList[0].type==='short'?'reviewed':questionList[0].answer)")
   page.get_by_role('button',name='统计 →',exact=True).click()
   page.get_by_role('button',name='继续做题').click();page.wait_for_selector('#quiz-screen');back_home();open_panel()
  records=page.evaluate("mockData().history")
  assert len(records)==5 and len({item['id'] for item in records})==5 and all(item['total']==1 for item in records)
  assert page.locator('.mock-history li').count()==5
  # Subject switch uses separate store and the real statistical mixed-score semantics.
  page.locator('.subject-pill').get_by_text('统计学',exact=True).click()
  page.wait_for_function("currentSubject==='统计学'&&ALL_QUESTIONS.length===58&&!requestedSubject")
  open_panel();assert page.locator('.mock-history li').count()==0
  page.locator('#mock-exam-start').click();page.wait_for_selector('#quiz-screen')
  assert page.evaluate("questionList.length===58&&questionList.filter(reviewOnly).length===3&&getAnsweredCount()===0")
  page.evaluate("""()=>{for(const q of questionList.filter(q=>!reviewOnly(q))){currentQuestionIndex=questionList.findIndex(x=>x.id===q.id);submitAnswer(q.id,q.answer)}}""")
  page.get_by_role('button',name='统计 →',exact=True).click()
  result=page.locator('#app').inner_text();assert '55 / 55' in result and '100%' in result and '自评复习 0/3 题（不计分）' in result
  page.get_by_role('button',name='继续做题').click();page.wait_for_selector('#quiz-screen')
  page.evaluate("""()=>{for(const q of questionList.filter(reviewOnly)){currentQuestionIndex=questionList.findIndex(x=>x.id===q.id);submitAnswer(q.id,'reviewed')}}""")
  page.get_by_role('button',name='统计 →',exact=True).click()
  record=page.evaluate("mockData().history[0]");assert record['scored']==55 and record['correct']==55 and record['selfReview']==3
  assert page.evaluate("localStorage.getItem('studyhub_progress_统计学')")=='{"keep":"B"}'
  print(f'{width}px {reduced}: compact controls, actual hold/release no geometry jump, reversible checkbox stroke, shared jelly thumb and retarget, measured half-screen in-flow slide, visible entry boxes/nav, independent scrolling, scope union, cap toast, durable rounds, real shared wrong count, history max five, independent subject & mixed scores PASS',flush=True)
  page.close()
 browser.close()
