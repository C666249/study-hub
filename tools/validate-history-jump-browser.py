#!/usr/bin/env python3
"""Real history-message capsule and precise temporary quiz route with preserved round."""
import argparse,http.server,threading,pathlib,json,time
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-message-jump');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
mgmt=json.loads((root/'v1.2/data/管理学.json').read_text());crime=json.loads((root/'v1.2/data/刑事诉讼法学.json').read_text())
# The saved label is intentionally non-authoritative: the stable IDs are real.
mid=mgmt[4]['id'];cid=crime[2]['id'];key='studyhub_agent_workspace_v1'
def turn(q,subject,qid,label='管理学 · 第 5 题'):
 context={'kind':'quiz','label':label}
 if qid:context.update({'id':'quiz:'+subject+':'+qid,'questionId':qid,'subject':subject})
 return {'question':q,'answer':('分析说明 '+('具体事实和选项中的关联问题。'*25)),'state':'done','references':[],'context':context}
turns=[turn('查看同科历史题','管理学',mid),turn('查看另一科历史题','刑事诉讼法学',cid),
       turn('旧记录没有题号','管理学',None),turn('原题目已不存在','管理学','deleted-id-not-in-bank')]
turns+= [turn('用于聊天位置恢复 '+str(i),'管理学',mid) for i in range(7)]
seed={'version':1,'active':'original','importedLegacy':True,'sessions':[{'id':'original','title':'我的原始学习会话','updated':int(time.time()*1000),'turns':turns},{'id':'another','title':'另一个会话','updated':1,'turns':[turn('另一条独立记录','管理学',mid)]}]}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  context=browser.new_context(viewport={'width':width,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion=reduced,permissions=['clipboard-read','clipboard-write'])
  page=context.new_page();page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script('if(!localStorage.getItem("jump_fixture_seed")){localStorage.setItem("jump_fixture_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem('+json.dumps(key)+','+json.dumps(json.dumps(seed,ensure_ascii=False))+');}')
  page.goto(url,wait_until='domcontentloaded');page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===425&&currentView==='home'&&!requestedSubject")
  page.evaluate("""(id)=>{startPractice({redo:true});const i=questionList.findIndex(q=>q.id!==id&&q.type==='multiple');turnQuizQuestion(i);currentMultipleSelections={A:true};persistStudyLocation()}""",mid)
  def route():
   return page.evaluate("()=>({subject:currentSubject,id:questionList[currentQuestionIndex]?.id,index:currentQuestionIndex,ids:questionList.map(q=>q.id),answers:userAnswers,draft:currentMultipleSelections,redo:currentRedoSession,mock:currentMockSession,exam:isExamMode,route:routeId,view:currentView,location:localStorage.getItem('studyhub_location_v1')})")
  def ledgers():
   return page.evaluate("()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^studyhub_(progress_|wrong_|fav_|latest_wrong_|redo_v1_|mock_exam_v1_|wrong_counts_|wrong_history_)/.test(k)).sort().map(k=>[k,localStorage.getItem(k)]))")
  origin=route();saved=ledgers()
  assert origin['id']!=mid and origin['redo'] and origin['draft']=={'A':True}
  def open_agent():
   page.locator('#quiz-c-dock .quiz-c-ai').click()
   page.wait_for_function("window.StudyHubMapAgentUI.isOpen()&&history.state.modal==='ai'")
   page.wait_for_timeout(550)
  open_agent()
  log=page.locator('.map-agent-log')
  def menu(label,real_hold=False):
   b=page.locator('.map-agent-msg.is-user').filter(has_text=label);b.scroll_into_view_if_needed()
   # Real pointer hold, then release; no synthetic menu invocation.
   if real_hold:
    bb=b.bounding_box();page.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2);page.mouse.down();page.wait_for_timeout(540);page.mouse.up()
   else:b.click(button='right')
   m=page.locator('.chat-action-layer.shown .chat-action-menu');m.wait_for();page.wait_for_timeout(330)
   assert m.locator('button').all_inner_texts()==['复制','编辑','跳转']
   bb=m.bounding_box();assert bb['x']>=1 and bb['x']+bb['width']<=width+1,(width,bb)
   return m
  m=menu('查看同科历史题',True);page.screenshot(path=str(out/f'{width}-three-capsules.png'))
  m.get_by_role('button',name='编辑',exact=True).click()
  assert page.locator('.map-agent-input').input_value()=='查看同科历史题'
  page.locator('.map-agent-input').fill('尚未发送草稿');page.locator('.map-agent-input').blur()
  m=menu('查看同科历史题');scroll=log.evaluate('e=>e.scrollTop')
  m.get_by_role('button',name='跳转',exact=True).click()
  page.wait_for_function("currentAgentQuestionJump&&currentView==='quiz'&&!window.StudyHubMapAgentUI.isOpen()")
  target=route();assert target['id']==mid and target['subject']=='管理学' and target['ids']==[mid] and not target['redo'] and target['location']==origin['location']
  assert target['draft']=={} and ledgers()==saved
  page.get_by_role('button',name='← 返回',exact=True).click()
  page.wait_for_function("window.StudyHubMapAgentUI.isOpen()&&history.state.modal==='ai'&&!currentAgentQuestionJump")
  page.wait_for_timeout(650);assert route()==origin and ledgers()==saved,(route(),origin)
  assert page.locator('.map-agent-input').input_value()=='尚未发送草稿'
  assert abs(log.evaluate('e=>e.scrollTop')-scroll)<5,(scroll,log.evaluate('e=>e.scrollTop'))
  assert page.evaluate("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).active")=='original'
  # Cross-subject exact identity, then browser/system Back directly into AI.
  m=menu('查看另一科历史题');scroll=log.evaluate('e=>e.scrollTop');m.get_by_role('button',name='跳转',exact=True).click()
  page.wait_for_function("currentAgentQuestionJump&&currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length===1190")
  t=route();assert t['id']==cid and t['ids']==[cid] and t['location']==origin['location'] and ledgers()==saved
  page.screenshot(path=str(out/f'{width}-cross-subject-target.png'))
  page.go_back();page.wait_for_function("window.StudyHubMapAgentUI.isOpen()&&history.state.modal==='ai'&&!currentAgentQuestionJump")
  page.wait_for_timeout(650);assert route()==origin and ledgers()==saved
  assert abs(log.evaluate('e=>e.scrollTop')-scroll)<5
  # Old messages with no ID and deleted targets are safe and remain in chat.
  for message,notice in [('旧记录没有题号','本条历史没有可用的题目定位信息'),('原题目已不存在','原题目已不在题库中')]:
   m=menu(message);m.get_by_role('button',name='跳转',exact=True).click()
   page.locator('.chat-action-notice').filter(has_text=notice).wait_for()
   assert page.evaluate("window.StudyHubMapAgentUI.isOpen()") and route()==origin
   page.wait_for_timeout(1700)
  # Copy remains available and copies only the selected message text.
  m=menu('查看同科历史题');m.get_by_role('button',name='复制',exact=True).click();page.locator('.chat-action-notice').filter(has_text='已复制').wait_for()
  assert page.evaluate('navigator.clipboard.readText()')=='查看同科历史题'
  assert ledgers()==saved
  page.go_back();page.wait_for_function("!window.StudyHubMapAgentUI.isOpen()&&!history.state.modal")
  assert route()==origin
  page.get_by_role('button',name='← 返回',exact=True).click();page.wait_for_function("currentView==='home'")
  # Active mock origin has exactly the same persistent record after excursion.
  page.evaluate("mockDraft().count='6';startExam()");page.wait_for_selector('#quiz-screen')
  mock=route();ms=ledgers();assert mock['mock'] and mock['exam']
  open_agent();m=menu('查看同科历史题');m.get_by_role('button',name='跳转',exact=True).click()
  page.wait_for_function("currentAgentQuestionJump&&!isExamMode")
  page.go_back();page.wait_for_function("window.StudyHubMapAgentUI.isOpen()&&isExamMode&&!currentAgentQuestionJump")
  assert route()==mock and ledgers()==ms
  assert not errors,errors
  print(f'{width}px {reduced}: real hold + three capsule geometry, edit/copy, exact same/cross subject, missing legacy/removed target, return button/system Back, original AI session/scroll/draft, redo/mock sequence and all records PASS',flush=True)
  context.close()
 browser.close()
