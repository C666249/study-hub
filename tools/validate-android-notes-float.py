"""Two touch contacts dispatched to actual Android WebView's input pipeline.
The debug shell serves the exact repository snapshot at its fixed origin, not a fake page."""
import importlib.util, pathlib, time, json
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'))
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def drag(points,delta):
 def send(kind,pts):h.cdp('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[dict(id=i,x=x,y=y,radiusX=4,radiusY=4) for i,x,y in pts]})
 send('touchStart',points)
 for step in range(1,9):
  f=step/8;send('touchMove',[(i,x+delta[i][0]*f,y+delta[i][1]*f) for i,x,y in points]);time.sleep(.026)
 send('touchEnd',[]);time.sleep(.4)
def run():
 h.connect()
 h.cdp('Page.addScriptToEvaluateOnNewDocument',{'source':"localStorage.setItem('studyhub_last_subject','刑事诉讼法学');"})
 h.cdp('Page.navigate',{'url':h.STATIC_ORIGIN+'?notesFloatQa=1'})
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='home'&&currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>0"),'loaded',120)
 h.wait(h.physical_webview,'real Android WebView',60)
 # Enter from a genuine tap, exactly as a student does. Chromium intentionally
 # skips SPA history entries generated without a user activation on browser Back.
 selector='button[data-float-qa-entry]'
 h.js("""(()=>{const b=document.querySelector('.mock-exam-card button[onclick="startPractice({shuffle:false})"]');if(!b)throw Error('real practice button missing');b.dataset.floatQaEntry='';b.scrollIntoView({block:'center',behavior:'instant'});})()""")
 time.sleep(.35)
 hit=h.js("""(()=>{const b=document.querySelector('[data-float-qa-entry]'),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:document.elementFromPoint(x,y)?.closest('button')===b,visible:visualViewport.height,scroll:window.scrollY};})()""");assert hit['hit'],hit
 h.tap(selector)
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='quiz'&&!!document.querySelector('#quiz-screen')"),'quiz via real WebView touch',25)
 assert h.js("navigator.userActivation.hasBeenActive"),'browser must record user activation'
 print('Entered quiz through WebView touch',h.js("({state:history.state,activation:navigator.userActivation.hasBeenActive,history:history.length})"),flush=True)
 h.js("window.scrollTo(0,0)")
 time.sleep(.2)
 h.js("""(async()=>{const q=questionList[currentQuestionIndex],source=StudyHubKnowledgeNotes.sourceFrom(q,{subject:currentSubject,chapterId:'test-chapter',chapterTitle:'测试知识点'}),draft={title:'Android 悬浮笔记',points:['**核心** 和 ==条件=='],pitfalls:[],bodyMarkdown:'复习内容'};await StudyHubKnowledgeNotes.save(StudyHubKnowledgeNotes.prepare(source,draft,[],'manual'));})()""")
 before=h.js("({view:currentView,route:routeId,q:questionList[currentQuestionIndex].id,ids:questionList.map(q=>q.id),answers:userAnswers,draft:currentMultipleSelections,loc:localStorage.getItem('studyhub_location_v1')})")
 # Source coordinates are CSS pixels, sent to the native WebView's CDP input.
 y=180;x=50
 drag([(1,x,y),(2,x+78,y)],{1:(-25,5),2:(30,6)})
 assert h.js("!document.querySelector('.sh-note-floating-panel')")
 h.cdp("Emulation.setPageScaleFactor",{"pageScaleFactor":1});time.sleep(.15)
 h.js("window.scrollTo(0,0)")
 drag([(1,x,y),(2,x+78,y)],{1:(0,90),2:(1,94)})
 h.wait(lambda:h.js("!!document.querySelector('.sh-note-floating-overlay.is-open')"),'two fingers native WebView')
 h.wait(lambda:h.js("!!document.querySelector('.sh-note-floating-panel .sh-note-record')"),'saved note')
 time.sleep(.45)
 q=h.js("(()=>{const b=document.querySelector('.sh-note-floating-panel').getBoundingClientRect(),v=visualViewport;return {top:b.top-v.offsetTop,bottom:v.height-(b.bottom-v.offsetTop),w:b.width,vw:v.width,left:b.left-v.offsetLeft,right:v.width-(b.right-v.offsetLeft),modal:history.state.modal}})()")
 assert q['modal']=='notes-float' and abs(q['top']-100)<3 and abs(q['bottom']-100)<3 and abs(q['left']-50)<3 and abs(q['right'])<3,q
 h.shot('floating-note-android')
 print('Before Android Back',h.cdp('Page.getNavigationHistory'),flush=True)
 h.adb('shell','input','keyevent','4')
 time.sleep(.55)
 print('After Android Back',h.cdp('Page.getNavigationHistory'),flush=True)
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='quiz'&&history.state?.modal===null&&!document.querySelector('.sh-note-floating-overlay')"),'system back closes only overlay')
 after=h.js("({view:currentView,route:routeId,q:questionList[currentQuestionIndex].id,ids:questionList.map(q=>q.id),answers:userAnswers,draft:currentMultipleSelections,loc:localStorage.getItem('studyhub_location_v1')})")
 assert before==after,(before,after)
 h.shot('original-quiz-android')
 print('PASS Android API35 WebView two-contact input, pinch rejection, floating note 100px margins, physical Android Back and identical quiz state',flush=True)
try:run()
except Exception:
 try:h.shot('failure');print('diagnostic',h.js("({state:history.state,view:currentView,panel:!!document.querySelector('.sh-note-floating-panel')})"),flush=True)
 except Exception:pass
 raise
finally:
 (h.OUTPUT/'resources.json').write_text(json.dumps(h.EVENTS,indent=2,ensure_ascii=False))
 if h.ws:h.ws.close()
