"""Real Study Hub controls: random rounds + cross-entry cumulative errors.
All storage belongs to temporary Chromium contexts; no user data is touched.
"""
import argparse,http.server,threading,pathlib,json
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-random-qa');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for width in [390,320]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  page.set_default_timeout(15000)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script("""if(!localStorage.getItem('random_test_seed')){
   localStorage.setItem('random_test_seed','1');
   localStorage.setItem('studyhub_last_subject','管理学');
   localStorage.setItem('studyhub_progress_管理学',JSON.stringify({'mgmt2026-ch1-single-2':'A'}));
   localStorage.setItem('studyhub_wrong_管理学',JSON.stringify(['mgmt2026-ch1-single-2']));
   localStorage.setItem('studyhub_fav_管理学',JSON.stringify(['mgmt2026-ch1-single-2']));
   localStorage.setItem('studyhub_progress_治安管理学',JSON.stringify({'keep':'A'}));
  }""")
  page.goto(url,wait_until='domcontentloaded')
  def wait_home():
   page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'&&!requestedSubject&&!searchRouteActive")
  def back():
   page.get_by_role('button',name='← 返回',exact=True).click();wait_home()
  wait_home()
  qid='mgmt2026-ch1-single-1';q=page.evaluate('id=>ALL_QUESTIONS.find(q=>q.id===id)',qid)
  assert q['answer']=='C'
  hw=q['homework']
  canonical=page.evaluate('hw=>ALL_QUESTIONS.filter(q=>String(q.homework)===String(hw)).map(q=>q.id)',hw)
  def launch(mode):
   head=page.locator('.hw-action-head').filter(has_text='第一章 管理导论').first
   if head.get_attribute('aria-expanded')!='true':head.click()
   drawer=page.locator('#'+head.get_attribute('aria-controls'))
   drawer.get_by_role('button',name=mode,exact=True).click();page.wait_for_selector('#quiz-screen')
  def goto_q(id=qid):
   page.evaluate('id=>turnQuizQuestion(questionList.findIndex(q=>q.id===id))',id)
   assert page.evaluate('questionList[currentQuestionIndex].id')==id
  def click_answer(letter):
   page.locator('.option-btn').nth(ord(letter)-ord('A')).click()
  def count(n):
   page.wait_for_function("n=>document.getElementById('quiz-wrong-count')?.innerText===String(n)",arg=n)
  def history(expected):
   page.locator('#quiz-wrong-count').click();page.wait_for_selector('#quiz-wrong-history')
   assert page.locator('#quiz-wrong-history li').all_text_contents()==expected
   page.locator('#quiz-wrong-count').click();page.wait_for_function("!history.state.modal")
  def snap():
   return page.evaluate("()=>({id:currentRedoSession.id,ids:questionList.map(x=>x.id),cursor:questionList[currentQuestionIndex].id,answered:getAnsweredCount()})")
  # Actual all-practice first wrong. This is the main record, not random progress.
  launch('全部刷题');goto_q();click_answer('A');count(1)
  original=page.evaluate("localStorage.getItem(STORAGE_KEY)")
  assert json.loads(original)[qid]=='A'
  back()
  # Actual middle button launches an independent shuffled round.
  launch('随机刷题')
  first=snap();assert first['answered']==0 and set(first['ids'])==set(canonical) and first['ids']!=canonical
  goto_q();count(1)
  assert page.locator('#quiz-favorite-button').text_content().replace(' ','')=='⭐收藏'
  page.locator('#quiz-favorite-button').click();assert page.locator('#quiz-favorite-button').get_attribute('aria-pressed')=='true'
  click_answer('B');count(2)
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  assert page.locator('.quiz-annotation-target').count()>0
  page.screenshot(path=str(captures/f'{width}-random-answer.png'))
  page.evaluate("turnQuizQuestion((currentQuestionIndex+1)%questionList.length)")
  resumed=snap();assert resumed['answered']==1
  # Reopen current quiz and after explicit exit; exact permutation+cursor survives.
  page.reload(wait_until='domcontentloaded');page.wait_for_selector('#quiz-screen')
  assert snap()==resumed
  back();page.reload(wait_until='domcontentloaded');wait_home();launch('随机刷题')
  assert snap()==resumed
  goto_q();count(2);history(['1次：A','2次：B'])
  page.evaluate("submitAnswer(questionList[currentQuestionIndex].id,'D')");count(2)
  back()
  launch('全部刷题');goto_q();assert page.evaluate("userAnswers[questionList[currentQuestionIndex].id]")=='A';count(2);back()
  # Actual wrong-book repeat is an independent submission, while correct never
  # decrements lifetime count. These do not change the original main answer.
  launch('错题重做');goto_q();click_answer('D');count(3);history(['1次：A','2次：B','3次：D']);back()
  launch('错题重做');goto_q();click_answer('C');count(3)
  assert page.evaluate('id=>!getWrongQuestions().includes(id)',qid)
  assert page.evaluate("localStorage.getItem(STORAGE_KEY)")==original
  back()
  # From statistics a completed round begins a different fresh permutation.
  launch('随机刷题')
  old=snap();page.evaluate("""()=>{for(const q of questionList){if(!userAnswers[q.id]){userAnswers[q.id]=q.answer;persistRedoRound(q.id,q.answer)}}render()}""")
  page.get_by_role('button',name='统计 →',exact=True).click()
  page.get_by_role('button',name='再随机刷一轮',exact=True).click()
  page.wait_for_function("currentView==='quiz'&&getAnsweredCount()===0")
  fresh=snap();assert fresh['id']!=old['id'] and fresh['ids']!=old['ids'] and set(fresh['ids'])==set(old['ids'])
  goto_q();count(3);history(['1次：A','2次：B','3次：D'])
  back()
  # Actual search keeps existing main answers as records; just viewing this
  # question must not fabricate an extra mistake.
  def search():
   inp=page.locator('#search-input');inp.click();inp.fill(q['question']);inp.press('Enter')
   page.wait_for_function("history.state.searchResults===true")
   page.locator('[data-search-all]').click();page.wait_for_selector('#quiz-screen');goto_q()
  def search_back():
   page.go_back();page.wait_for_function("currentView==='home'&&searchRouteActive")
   page.go_back();wait_home()
  search();count(3);assert page.evaluate("userAnswers[questionList[currentQuestionIndex].id]")=='A';search_back()
  # Fixture-only reset of MAIN progress (same operation as the existing
  # subject reset). The independent round, counters and favorites remain.
  def reset_main():
   page.evaluate("localStorage.removeItem(STORAGE_KEY);render({subjectCommit:true})")
  reset_main();search();assert page.evaluate("!userAnswers[questionList[currentQuestionIndex].id]")
  click_answer('A');count(4);search_back()
  reset_main()
  # Enter the actual knowledge-point card that contains this question.
  tag=page.evaluate('id=>ALL_QUESTIONS.find(q=>q.id===id).knowledgePoint',qid)
  candidates=page.evaluate('''id=>Object.keys(getKnowledgePointStats(regularQuestions())).filter(tag=>getQuestionsByTag(tag,regularQuestions()).some(q=>q.id===id))''',qid)
  assert candidates
  if page.locator('#kp-section').is_hidden():page.locator('[aria-controls="kp-section"]').click()
  page.locator('#kp-section .tag-card').filter(has_text=candidates[0]).first.click();page.wait_for_selector('#quiz-screen');goto_q()
  count(4);click_answer('B');count(5);history(['1次：A','2次：B','3次：D','4次：A','5次：B']);back()
  assert page.evaluate("localStorage.getItem('studyhub_progress_治安管理学')")==json.dumps({'keep':'A'},separators=(',',':'))
  assert page.evaluate("getFavorites().includes('mgmt2026-ch1-single-1')")
  launch('随机刷题');assert snap()['id']==fresh['id'] and snap()['ids']==fresh['ids']
  goto_q();count(5)
  # Multiple option taps are not attempts and one confirm only records once.
  mi=page.evaluate("questionList.findIndex(q=>q.type==='multiple'&&q.answer.length>1)");assert mi>=0
  page.evaluate('i=>turnQuizQuestion(i)',mi);count(0)
  page.locator('.option-btn[data-multi-key]').first.click();count(0)
  page.locator('#quiz-multi-confirm').click();count(1);history(['1次：A'])
  print(f'{width}px actual controls: main / random / wrong / search / knowledge-point errors 1→2→3→4→5, correct and revisits do not increment, exact shuffle+cursor resume, new round differs, subject isolation and multiple confirmation PASS',flush=True)
  page.close()
 browser.close()
