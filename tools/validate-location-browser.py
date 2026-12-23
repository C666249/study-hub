"""Cold-open and back-navigation regression against the real Study Hub entry."""
import argparse,http.server,threading,pathlib
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width in [390,320]:
  context=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  context.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  context.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  context.add_init_script("""Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}});if(!localStorage.getItem('resume_test_seed')){localStorage.setItem('resume_test_seed','1');localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'keep':'A'}));}""")
  def open_page():
   p=context.new_page();p.goto(url,wait_until='domcontentloaded');p.wait_for_function("ALL_QUESTIONS.length===1190&&!requestedSubject");return p
  def snap(p):
   return p.evaluate("()=>({view:currentView,subject:currentSubject,ids:questionList.map(q=>q.id),index:currentQuestionIndex,answer:userAnswers[questionList[currentQuestionIndex]?.id],redo:currentRedoSession?.id||null,independent:currentIndependentDrill,draft:currentMultipleSelections})")
  def reopen(p):
   p.close();return open_page()
  page=open_page();assert page.evaluate("currentView")== 'home'
  # One actual archived paper, jump to a later question rather than first unanswered.
  hw=page.evaluate("ALL_QUESTIONS.find(q=>isArchive(q)).homework")
  page.evaluate("hw=>startPractice({hw,archive:true})",hw)
  page.evaluate("turnQuizQuestion(12)")
  page.wait_for_selector('#quiz-screen')
  first=snap(page);assert first['index']==12
  page=reopen(page);page.wait_for_selector('#quiz-screen');assert snap(page)==first
  page.reload(wait_until='domcontentloaded');page.wait_for_selector('#quiz-screen');assert snap(page)==first
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  page=reopen(page);assert page.evaluate("currentView")== 'home'
  # A shuffled independent round must preserve exact order and grading data.
  page.evaluate("startPractice({archive:true,type:'multiple',shuffle:true,favReview:true})")
  page.locator('.option-btn[data-multi-key]').first.click()
  page.locator('.option-btn[data-multi-key]').nth(1).click()
  draft=snap(page);assert len(draft['draft'])==2
  page=reopen(page);page.wait_for_selector('#quiz-screen');assert snap(page)==draft
  qid=draft['ids'][0]
  page.locator('#quiz-multi-confirm').click()
  after=snap(page);assert after['answer']
  counts=page.evaluate("localStorage.getItem(wrongAttemptKey())")
  page=reopen(page);page.wait_for_selector('#quiz-screen');assert snap(page)['answer']==after['answer'];assert page.evaluate("localStorage.getItem(wrongAttemptKey())")==counts
  page.get_by_role('button',name='统计 →',exact=True).click()
  page.wait_for_function("currentView==='result'")
  page=reopen(page);page.wait_for_function("currentView==='result'")
  page.evaluate("goBack()");page.wait_for_function("currentView==='quiz'");assert snap(page)['answer']==after['answer']
  page.evaluate("goHome()");page.wait_for_function("currentView==='home'")
  # Redo is separate, its existing round identity and answer are preserved.
  page.evaluate("hw=>startPractice({hw,archive:true,redo:true})",hw)
  page.locator('.option-btn').first.click()
  page.locator('#quiz-next-button').click()
  redo=snap(page);assert redo['redo'] and redo['index']==1
  page=reopen(page);page.wait_for_selector('#quiz-screen');assert snap(page)==redo
  page.evaluate("goBack()");page.wait_for_function("currentView==='home'")
  assert page.evaluate("localStorage.getItem('studyhub_progress_管理学')")=='{"keep":"A"}'
  page=reopen(page);assert page.evaluate("currentView")== 'home'
  # Invalid cursor / removed question falls back safely, never another ordinal.
  page.evaluate("()=>{startPractice({archive:true});const d=loadStudyLocation();d.cursor='removed-id';localStorage.setItem(STUDY_LOCATION_KEY,JSON.stringify(d));}")
  page=reopen(page);assert page.evaluate("currentView")== 'home'
  print(f'{width}px: archive exact question, reload, return-home cold reopen, shuffled draft/answer, result and redo round, missing ID fallback PASS',flush=True)
  context.close()
 browser.close()
