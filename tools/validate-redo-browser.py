"""Exercise real Study Hub controls against isolated browser storage."""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-redo-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [390,320]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script("""if(!localStorage.getItem('redo_test_seed')){
   localStorage.setItem('redo_test_seed','1');
   localStorage.setItem('studyhub_last_subject','管理学');
   localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'mgmt2026-ch1-single-1':'C','mgmt2026-ch1-single-2':'A'}));
   localStorage.setItem('studyhub_wrong_管理学',JSON.stringify(['mgmt2026-ch1-single-2']));
   localStorage.setItem('studyhub_fav_管理学',JSON.stringify(['mgmt2026-ch1-single-2']));
   localStorage.setItem('studyhub_progress_治安管理学',JSON.stringify({'keep':'A'}));
  }""")
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'")
  original=page.evaluate("localStorage.getItem(STORAGE_KEY)")
  qid=page.evaluate("ALL_QUESTIONS.find(q=>q.id==='mgmt2026-ch1-single-1').id")
  hw=page.evaluate("ALL_QUESTIONS.find(q=>q.id==='mgmt2026-ch1-single-1').homework")
  # Open actual chapter drawer, choose its middle button.
  head=page.locator('.hw-action-head').filter(has_text='第一章 管理导论').first
  head.click();page.wait_for_timeout(550)
  drawer=page.locator('#'+head.get_attribute('aria-controls'))
  drawer.get_by_role('button',name='重做',exact=True).click()
  page.wait_for_selector('#quiz-screen')
  assert page.evaluate("getAnsweredCount()===0&&currentRedoSession!==null")
  assert page.evaluate("questionList[0].id") == qid
  assert page.locator('#quiz-favorite-button').text_content().replace(' ','')=='⭐收藏'
  page.locator('#quiz-favorite-button').click()
  assert page.locator('#quiz-favorite-button').get_attribute('aria-pressed')=='true'
  page.locator('.option-btn').nth(0).click()
  page.wait_for_timeout(700)
  assert page.locator('#quiz-wrong-count').inner_text()=='1'
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  assert page.locator('.quiz-annotation-target').count()>0
  box=page.locator('#quiz-favorite-button').bounding_box();card=page.locator('#quiz-question-card').bounding_box()
  assert box['x']+box['width']<=card['x']+card['width']
  page.screenshot(path=str(captures/f'{width}-redo-answer.png'))
  page.locator('#quiz-next-button').click()
  page.wait_for_timeout(200)
  assert page.evaluate("currentQuestionIndex") == 1
  page.get_by_role('button',name='← 返回',exact=True).click()
  page.wait_for_function("currentView==='home'")
  page.reload(wait_until='domcontentloaded')
  page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'")
  page.evaluate('hw=>startPractice({hw,redo:true})', hw)
  assert page.evaluate("currentQuestionIndex===1&&getAnsweredCount()===1")
  page.locator('#quiz-prev-button').click()
  assert page.evaluate("userAnswers[questionList[0].id]")=='A'
  assert page.locator('#quiz-wrong-count').inner_text()=='1'
  # Refresh/reveal/revisit must not increment.
  page.evaluate("submitAnswer(questionList[0].id,'A')")
  assert page.locator('#quiz-wrong-count').inner_text()=='1'
  page.get_by_role('button',name='← 返回',exact=True).click()
  page.wait_for_function("currentView==='home'")
  page.evaluate('hw=>startPractice({hw,shuffle:false})',hw)
  assert page.evaluate("userAnswers[questionList[0].id]")=='C'
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  # Repeat wrong drill and then master it; totals survive correct answers.
  page.evaluate('hw=>startPractice({hw,wrongOnly:true,resetWrong:true})',hw)
  idx=page.evaluate('id=>questionList.findIndex(q=>q.id===id)',qid);assert idx>=0
  page.evaluate('idx=>turnQuizQuestion(idx)',idx)
  page.locator('.option-btn').nth(1).click()
  assert page.locator('#quiz-wrong-count').inner_text()=='2'
  page.locator('#quiz-wrong-count').click()
  page.wait_for_selector('#quiz-wrong-history')
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：A','2次：B']
  page.wait_for_timeout(250)
  b=page.locator('#quiz-wrong-history').bounding_box()
  assert b['x']>=0 and b['x']+b['width']<=width
  page.screenshot(path=str(captures/f'{width}-wrong-history.png'))
  page.go_back();page.wait_for_function("currentView==='quiz'&&!document.getElementById('quiz-wrong-history')&&!history.state.modal")
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  page.evaluate('hw=>startPractice({hw,wrongOnly:true,resetWrong:true})',hw)
  page.evaluate('id=>turnQuizQuestion(questionList.findIndex(q=>q.id===id))',qid)
  page.locator('.option-btn').nth(2).click()
  assert page.locator('#quiz-wrong-count').inner_text()=='2'
  assert page.evaluate('id=>!getWrongQuestions().includes(id)',qid)
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  # Complete the independent round, restart explicitly from statistics.
  page.evaluate('hw=>startPractice({hw,redo:true})',hw)
  page.evaluate("""()=>{for(const q of questionList){if(!userAnswers[q.id]){userAnswers[q.id]=q.answer;persistRedoRound(q.id,q.answer)}}render()}""")
  page.get_by_role('button',name='统计 →',exact=True).click()
  page.get_by_role('button',name='再重做一轮',exact=True).click()
  page.wait_for_function("currentView==='quiz'&&getAnsweredCount()===0")
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  assert page.locator('#quiz-wrong-count').inner_text()=='2'
  assert page.evaluate("localStorage.getItem('studyhub_progress_治安管理学')")==json.dumps({'keep':'A'},separators=(',',':'))
  page.locator('#quiz-wrong-count').click()
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：A','2次：B']
  page.locator('#quiz-wrong-count').click()
  page.wait_for_function("!history.state.modal")
  # New unanswered question and old count-only migration.
  page.evaluate("turnQuizQuestion(1)")
  assert page.locator('#quiz-wrong-count').inner_text()=='1'
  page.locator('#quiz-wrong-count').click()
  assert '1次：' in page.locator('#quiz-wrong-history li').text_content()
  page.locator('#quiz-wrong-count').click();page.wait_for_function("!history.state.modal")
  page.evaluate("turnQuizQuestion(2)")
  page.evaluate("()=>{const q=questionList[2];let c=readStudyMap(wrongAttemptKey());c[q.id]=3;localStorage.setItem(wrongAttemptKey(),JSON.stringify(c));let w=readStudyMap(latestWrongKey());w[q.id]='D';localStorage.setItem(latestWrongKey(),JSON.stringify(w));render()}")
  page.locator('#quiz-wrong-count').click()
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：旧版未记录','2次：旧版未记录','3次：D']
  page.locator('.option-btn').first.click(position={'x':10,'y':10})
  page.wait_for_function("!history.state.modal")
  assert page.evaluate("getAnsweredCount()===0")
  # Multiple selections preserve exactly the submitted letters, not toggles.
  mi=page.evaluate("questionList.findIndex(q=>q.type==='multiple'&&q.answer.length>1)")
  assert mi>=0
  page.evaluate('i=>turnQuizQuestion(i)',mi)
  page.locator('#quiz-wrong-count').click();assert page.locator('#quiz-wrong-history p').inner_text()=='暂无错误记录'
  page.locator('#quiz-wrong-count').click();page.wait_for_function("!history.state.modal")
  page.locator('.option-btn[data-multi-key]').first.click()
  assert page.locator('#quiz-wrong-count').inner_text()=='0'
  page.locator('#quiz-multi-confirm').click()
  page.locator('#quiz-wrong-count').click()
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：A']
  page.locator('#quiz-wrong-count').click();page.wait_for_function("!history.state.modal")
  # Cold reload now intentionally restores the current quiz, not home.
  page.reload(wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='quiz'")
  assert page.evaluate("currentQuestionIndex")==mi
  page.evaluate("goBack()");page.wait_for_function("currentView==='home'")
  page.evaluate('hw=>startPractice({hw,redo:true})',hw)
  page.evaluate("turnQuizQuestion(0)")
  page.locator('#quiz-wrong-count').click()
  assert page.locator('#quiz-wrong-history li').all_text_contents()==['1次：A','2次：B']
  print(f'{width}px: original preserved, round saved after reload, wrong attempts 1→2→2, favorite shared, explicit new round, subject isolation; history A/B, legacy gaps, multiple submission, Back and refresh verified',flush=True)
  page.close()
 browser.close()
