"""Real Chromium touch injection for the floating notebook, no fake DOM gesture events."""
import argparse, http.server, pathlib, threading, time, json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-float-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
def touch(cdp,kind,points):
 cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i,'radiusX':4,'radiusY':4} for i,x,y in points]})
def drag(p,cdp,a,b,changes):
 touch(cdp,'touchStart',a)
 for j in range(1,8):
  f=j/7;touch(cdp,'touchMove',[(i,x+changes[i][0]*f,y+changes[i][1]*f) for i,x,y in a]);p.wait_for_timeout(22)
 touch(cdp,'touchEnd',[]);p.wait_for_timeout(150)
def assert_closed(p):assert p.locator('.sh-note-floating-panel').count()==0,p.evaluate('history.state')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height,theme,reduced in [(320,700,'light','no-preference'),(390,844,'ice','no-preference'),(390,844,'dark','no-preference'),(390,844,'ice','reduce'),(1280,900,'light','no-preference')]:
  c=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500,reduced_motion=reduced)
  p=c.new_page();p.set_default_timeout(18000);errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_theme',"+json.dumps(theme)+");localStorage.setItem('studyhub_last_subject','刑事诉讼法学');")
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>0&&currentView==='home'")
  p.evaluate("startPractice({searchIds:'cxlf-hw1-q09,cxlf-hw1-q10',startId:'cxlf-hw1-q09'})")
  p.wait_for_selector('#quiz-screen')
  p.evaluate("""async()=>{const q=questionList[currentQuestionIndex],source=StudyHubKnowledgeNotes.sourceFrom(q,{subject:currentSubject,chapterId:'test-chapter',chapterTitle:'测试知识点'}),draft={title:'悬浮笔记测试',points:['**核心** 和 ==条件=='],pitfalls:[],bodyMarkdown:'复习内容'};await StudyHubKnowledgeNotes.save(StudyHubKnowledgeNotes.prepare(source,draft,[],'manual'));}""")
  before=p.evaluate("({qid:questionList[currentQuestionIndex].id,ids:questionList.map(q=>q.id),route:routeId,answers:JSON.stringify(userAnswers),draft:JSON.stringify(currentMultipleSelections),loc:localStorage.getItem('studyhub_location_v1')})")
  if width<500:
   cdp=c.new_cdp_session(p)
   # Pick stem text (rather than arbitrary invented document).
   stem=p.locator('#quiz-question-card').bounding_box();y=max(140,min(230,stem['y']+60));x=55
   drag(p,cdp,[(1,x,y)],None,{1:(0,94)});assert_closed(p)
   p.evaluate("window.scrollTo(0,0)")
   # Pinch apart and upward motion are never considered shortcuts.
   drag(p,cdp,[(1,x,y),(2,x+78,y)],None,{1:(-30,9),2:(35,10)});assert_closed(p)
   print('Pinch scale',p.evaluate('visualViewport.scale'),flush=True)
   cdp.send('Emulation.setPageScaleFactor',{'pageScaleFactor':1});p.wait_for_timeout(150)
   drag(p,cdp,[(1,x,y+75),(2,x+78,y+75)],None,{1:(0,-80),2:(0,-80)});assert_closed(p)
   p.evaluate("window.scrollTo(0,0)")
   # Real two-contact input from CDP, no synthetic events dispatched on DOM.
   drag(p,cdp,[(1,x,y),(2,x+78,y)],None,{1:(1,92),2:(2,93)})
  else:p.keyboard.press('Alt+n')
  panel=p.locator('.sh-note-floating-panel');panel.wait_for()
  p.wait_for_function("document.querySelector('.sh-note-floating-overlay')?.classList.contains('is-open')")
  record=panel.locator('.sh-note-record').first;record.wait_for()
  p.wait_for_timeout(365)
  v=panel.bounding_box();viewport=p.evaluate('({height:visualViewport.height,top:visualViewport.offsetTop,scale:visualViewport.scale})');assert abs(v['y']-viewport['top']-100)<2 and abs((viewport['height']-(v['y']-viewport['top'])-v['height'])-100)<2,(width,v,viewport)
  assert abs(v['x']-max(50,width-650))<2 and abs(v['x']+v['width']-width)<2,(width,v)
  colors=p.evaluate("""(()=>{const panel=document.querySelector('.sh-note-floating-panel'),note=panel.querySelector('.sh-notebook'),cs=getComputedStyle(note),base=document.createElement('div');base.className='sh-notebook';document.body.append(base);const bs=getComputedStyle(base),props=['--note-ink','--note-paper','--note-wash','--note-blue','--note-line','--note-tab-blue'],ok=props.every(k=>cs.getPropertyValue(k)===bs.getPropertyValue(k));base.remove();return {ok,bg:getComputedStyle(panel).backgroundImage,body:getComputedStyle(document.body).backgroundImage};})()""");assert colors['ok'],colors
  if theme=='ice':assert colors['bg']==colors['body'],colors
  assert v['x']>0 and v['width']<width and p.evaluate("currentView==='quiz'&&history.state.modal==='notes-float'&&document.querySelector('#app').inert")
  assert p.evaluate("routeId")==before['route']
  p.screenshot(path=str(out/f'{width}-{theme}-{reduced}-open.png'))
  if not record.evaluate('(e)=>e.open'):record.locator(':scope > summary').click()
  record.get_by_role('button',name='编辑笔记').click();editor=record.locator('.sh-note-inline-editor');editor.wait_for()
  editor.get_by_label('编辑笔记标题').fill('修改成功')
  editor.get_by_role('button',name='保存修改').click();p.wait_for_function("document.querySelector('.sh-note-record-title')?.textContent.includes('修改成功')")
  # Close nested import first, preserve note overlay. No picker system invocation.
  panel.get_by_role('button',name='从图片收录').click();p.wait_for_function("history.state.modal==='notes-float-image'")
  p.go_back();p.wait_for_function("history.state.modal==='notes-float'&&!!document.querySelector('.sh-note-floating-panel')")
  p.wait_for_timeout(320)
  record=panel.locator('.sh-note-record').first
  if not record.evaluate('(e)=>e.open'):record.locator(':scope > summary').click()
  record.get_by_role('button',name='回到原题').click();p.wait_for_function("currentView==='quiz'&&history.state.modal===null&&currentAgentQuestionJump===true")
  p.go_back();panel.wait_for();p.wait_for_function("history.state.modal==='notes-float'")
  assert p.evaluate('routeId')==before['route']
  p.go_back();panel.wait_for(state='detached')
  after=p.evaluate("({qid:questionList[currentQuestionIndex].id,ids:questionList.map(q=>q.id),route:routeId,answers:JSON.stringify(userAnswers),draft:JSON.stringify(currentMultipleSelections),loc:localStorage.getItem('studyhub_location_v1')})")
  assert before==after,(before,after)
  assert not p.evaluate("document.querySelector('#app').inert")
  assert len(p.evaluate('StudyHubKnowledgeNotes.list()'))==1
  assert not errors,errors
  print(f'PASS {width}/{theme}/{reduced}: true two-touch or keyboard, pinch/up rejected, 100px vertical / 50px left / flush right, notebook theme, edit/import/return, exact quiz state',flush=True)
  c.close()
 browser.close()
