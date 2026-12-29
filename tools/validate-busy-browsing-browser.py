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
 for width,reduced in [(390,'no-preference'),(320,'reduce')]:
  context=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,reduced_motion=reduced)
  p=context.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script(fixture+';if(!localStorage.getItem("busy_seed")){localStorage.setItem("busy_seed","1");localStorage.setItem("studyhub_last_subject","管理学");localStorage.setItem("studyhub_agent_workspace_v1",'+json.dumps(json.dumps(seed,ensure_ascii=False))+');localStorage.setItem("studyhub_agnes_key_cn","synthetic-only");localStorage.setItem("studyhub_deepseek_key","synthetic-only");localStorage.setItem("studyhub_agnes_region","china");localStorage.setItem("studyhub_agnes_model","agnes-3.0-flash");localStorage.setItem("studyhub_ai_tokens","600");localStorage.setItem("studyhub_ai_provider","agnes");}')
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
  send_text('第一轮任务',1)
  p.evaluate("qaStreams[0].push('第一轮持续输出，')");p.wait_for_function("document.querySelector('.map-agent-log').innerText.includes('第一轮持续输出')")
  assert p.evaluate("qaRequests[0].model==='agnes-3.0-flash'&&qaRequests[0].tokens===600")
  assert send.get_attribute('aria-label')=='停止生成'
  p.locator('.agent-effort-trigger').click();p.wait_for_selector('.agent-effort-popover:not([hidden])')
  p.locator('.agent-effort-tabs').get_by_role('button',name='高',exact=True).click()
  p.locator('.chat-action-notice').filter(has_text='下一轮对话生效').wait_for()
  assert p.evaluate("localStorage.getItem('studyhub_ai_tokens')==='1000'")
  p.locator('.agent-effort-trigger').click()
  p.locator('.map-agent-provider').click();assert p.locator('.map-agent-provider').get_attribute('aria-label')=='DeepSeek'
  p.locator('.map-agent-settings').click();p.wait_for_selector('.agent-config-layer.is-open')
  p.get_by_role('button',name='Reasoner',exact=True).click()
  assert p.evaluate("localStorage.getItem('studyhub_deepseek_model')==='deepseek-reasoner'")
  p.locator('.chat-action-notice').filter(has_text='下一轮对话生效').wait_for()
  p.get_by_role('button',name='返回',exact=True).click();p.wait_for_function("!document.querySelector('.agent-config-layer.is-open')")
  assert p.evaluate("qaRequests.length===1&&qaRequests[0].model==='agnes-3.0-flash'&&qaRequests[0].tokens===600&&!qaStreams[0].aborted")
  history('其他会话')
  assert '其他会话以前的回答' in log.inner_text() and '第一轮持续输出' not in log.inner_text()
  assert send.is_disabled() and send.get_attribute('aria-label')=='另一个会话正在生成'
  inp.fill('下一轮草稿');inp.press('Enter');assert p.evaluate('qaRequests.length')==1
  p.evaluate("qaStreams[0].push('后台仍然运行，')");p.wait_for_timeout(450)
  assert '后台仍然运行' not in log.inner_text()
  history('原会话')
  assert '第一轮持续输出' in log.inner_text() and '后台仍然运行' in log.inner_text()
  assert send.get_attribute('aria-label')=='停止生成'
  p.screenshot(path=str(out/f'{width}-live-original.png'))
  history();run=p.locator('.nexa-history-wrap[data-session-id="original"]')
  assert '生成中' not in run.inner_text() and run.locator('.agent-session-running .agent-run-ring').count()==1
  run.locator('.nexa-history-more').click();p.wait_for_timeout(460);run.locator('[data-action=delete]').click()
  assert '正在生成的会话暂不可删除' in p.locator('.nexa-agent-history-count').inner_text()
  assert record('original')['id']=='original'
  # Non-destructive rename must not lose the captured owner's partial turn.
  run.locator('[data-action=rename]').click();edit=run.locator('.nexa-history-inline-title');edit.fill('已改名原会话');edit.press('Enter')
  p.locator('.nexa-agent-history input').fill('其他会话');p.get_by_role('button',name='其他会话',exact=True).click();p.wait_for_timeout(550)
  assert inp.input_value()=='下一轮草稿'
  p.screenshot(path=str(out/f'{width}-view-other-busy.png'))
  p.evaluate("qaStreams[0].push('最终完成。');qaStreams[0].finish()")
  p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  a=record('original');b=record('other');assert a['title']=='已改名原会话' and a['turns'][-1]['state']=='done' and '最终完成' in a['turns'][-1]['answer']
  assert len(b['turns'])==1 and '最终完成' not in log.inner_text()
  assert a['turns'][-1]['context']['questionId']==source and a['turns'][-1]['request']['model']=='agnes-3.0-flash'
  assert not send.is_disabled()
  send_text('第二轮任务',2)
  req=p.evaluate('qaRequests[1]');assert req['model']=='deepseek-reasoner' and req['tokens']==8000 and 'api.deepseek.com' in req['url']
  assert any('其他会话以前的回答' in m['content'] for m in req['messages'])
  assert all('第一轮任务' not in m['content'] for m in req['messages'])
  p.evaluate("qaStreams[1].push('第二轮正在输出，')");p.wait_for_function("document.querySelector('.map-agent-log').innerText.includes('第二轮正在输出')")
  # Closing panel and changing the visible quiz must not replace stored run source.
  p.locator('.map-agent-close').click();p.wait_for_function("!window.StudyHubMapAgentUI.isOpen()&&!history.state.modal")
  p.evaluate('turnQuizQuestion((currentQuestionIndex+1)%questionList.length)')
  open_agent();assert p.evaluate("window.StudyHubMapAgentUI.isBusy()&&!qaStreams[1].aborted")
  history('已改名原会话');assert send.is_disabled() and '第二轮正在输出' not in log.inner_text()
  history('其他会话');assert send.get_attribute('aria-label')=='停止生成'
  send.click();p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  b=record('other');assert b['turns'][-1]['state']=='cancelled' and '第二轮正在输出' in b['turns'][-1]['answer'] and b['turns'][-1]['context']['questionId']==source
  assert p.evaluate('qaStreams[1].aborted')
  assert record('original')==a
  # Fail while another session is being viewed: error belongs only to owner.
  send_text('第三轮出错测试',3);p.evaluate("qaStreams[2].push('第三轮部分结果，')")
  history('已改名原会话');p.evaluate("qaStreams[2].fail()");p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  b=record('other');assert b['turns'][-1]['state']=='error' and '第三轮' in b['turns'][-1]['answer']
  assert '第三轮' not in log.inner_text()
  history('其他会话');assert '第三轮部分结果' in log.inner_text() and '暂未完成' in log.inner_text()
  assert record('original')==a and not errors,errors
  # Structured references are generated against the request's captured subject
  # and question, not the subsequently opened quiz or conversation.
  ref_source=p.evaluate('questionList[currentQuestionIndex].id')
  send_text('第四轮原题定位测试',4)
  p.locator('.map-agent-close').click();p.wait_for_function("!window.StudyHubMapAgentUI.isOpen()&&!history.state.modal")
  p.evaluate('turnQuizQuestion((currentQuestionIndex+1)%questionList.length)');open_agent()
  history('已改名原会话')
  ref=json.dumps({'answer':'这个引用只属于原题。','references':['question:'+ref_source]},ensure_ascii=False)
  p.evaluate("s=>{qaStreams[3].push(s);qaStreams[3].finish()}",ref);p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  b=record('other');found=b['turns'][-1]['references'];assert len(found)==1 and found[0]['id']=='question:'+ref_source and found[0]['context']['questionId']==ref_source
  assert '这个引用只属于原题' not in log.inner_text();history('其他会话');assert '这个引用只属于原题' in log.inner_text()
  # A note proposal completed while a different conversation is visible must
  # stay available in the original session, tied to the real source, and save once.
  note_source=p.evaluate('questionList[currentQuestionIndex].id')
  send_text('请把当前题整理成知识笔记',5)
  p.evaluate("()=>{qaStreams[4].push(JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]}));qaStreams[4].finish()}")
  p.wait_for_function('qaRequests.length===6')
  history('已改名原会话')
  note=json.dumps({'name':'propose_knowledge_note','arguments':{'title':'后台笔记来源核验','points':['保留原题概念与参考依据'],'pitfalls':['旧线路警语需要核实'],'bodyMarkdown':'## 复习要点\n核验真实来源'}},ensure_ascii=False)
  p.evaluate("s=>{qaStreams[5].push(s);qaStreams[5].finish()}",note);p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  assert p.locator('.sh-note-preview').count()==0
  b=record('other');assert b['turns'][-1]['state']=='done' and b['turns'][-1]['noteProposal'] is True
  history('其他会话');preview=p.locator('.sh-note-preview');preview.wait_for();preview.get_by_role('button',name='保存到知识笔记',exact=True).click()
  p.wait_for_function("document.querySelector('.sh-note-preview[data-note-saved=true]')")
  notes=p.evaluate('window.StudyHubKnowledgeNotes.list()');assert len(notes)==1 and notes[0]['source']['questionId']==note_source and notes[0]['source']['subject']=='管理学'
  note_id=notes[0]['id'];assert any(r['id']==note_id for r in record('other')['noteReceipts'])
  assert notes[0]['draft']['pitfalls']==[] and '旧线路警语需要核实' in notes[0]['draft']['bodyMarkdown']
  legacy_id=p.evaluate('''async()=>{const api=StudyHubKnowledgeNotes,n=(await api.list())[0];const old=api.prepare(n.source,{title:'旧字段保留验证',points:['旧知识点正文'],pitfalls:['旧栏目原始内容不得丢失']},[],'manual');await api.save(old);return old.id}''')
  # Start another task in A. While it streams, switch to B, inspect B's saved
  # note through its real receipt, and return to B without affecting A.
  history('已改名原会话');send_text('查看笔记期间运行测试',7)
  p.evaluate("qaStreams[6].push('记笔记浏览期间仍生成，')");p.wait_for_function("document.querySelector('.map-agent-log').innerText.includes('仍生成')")
  history('其他会话');assert send.is_disabled()
  receipt=p.locator('.sh-note-preview[data-note-saved=true] .sh-note-receipt-link');receipt.click()
  p.wait_for_function("currentView==='notes'&&!window.StudyHubMapAgentUI.isOpen()")
  p.wait_for_function("id=>document.querySelector('[data-note-id=\"'+id+'\"]')?.dataset.noteLocated==='true'",arg=note_id)
  notebook=p.locator('.sh-notebook');record_node=notebook.locator(f'[data-note-id="{note_id}"]')
  assert '旧线路警语需要核实' in record_node.inner_text()
  assert '易混点 / 待核实' not in record_node.inner_text()
  assert record_node.locator('details').count()==1 and not record_node.locator('details').evaluate('e=>e.open')
  assert '原题及解析' in record_node.locator('details summary').inner_text()
  p.screenshot(path=str(out/f'{width}-minimal-notebook.png'))
  old_node=notebook.locator(f'[data-note-id="{legacy_id}"]');old_node.locator('summary').first.click();p.wait_for_timeout(450)
  assert '旧知识点正文' in old_node.inner_text() and '旧栏目原始内容不得丢失' not in old_node.inner_text()
  assert p.evaluate("id=>StudyHubKnowledgeNotes.read(id).then(x=>x.draft.pitfalls[0])",legacy_id)=='旧栏目原始内容不得丢失'
  old_node.get_by_role('button',name='删除笔记',exact=True).click();old_node.get_by_role('button',name='确认删除',exact=True).click()
  p.wait_for_function("id=>StudyHubKnowledgeNotes.read(id).then(x=>!x)",arg=legacy_id)

  p.evaluate("qaStreams[6].push('在笔记页继续输出，')")
  assert p.evaluate("window.StudyHubMapAgentUI.isBusy()&&!qaStreams[6].aborted")
  p.go_back();p.wait_for_function("currentView==='quiz'&&window.StudyHubMapAgentUI.isOpen()&&history.state.modal==='ai'")
  p.wait_for_timeout(550);assert send.is_disabled() and p.locator('.sh-note-preview[data-note-saved=true] .sh-note-receipt-link').count()==1
  assert p.evaluate("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).active")== 'other'
  assert '在笔记页继续输出' not in log.inner_text()
  history('已改名原会话');assert '在笔记页继续输出' in log.inner_text() and send.get_attribute('aria-label')=='停止生成'
  p.evaluate("qaStreams[6].push('查看期间任务完成。');qaStreams[6].finish()");p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  assert record('original')['turns'][-1]['state']=='done' and '查看期间任务完成' in record('original')['turns'][-1]['answer']
  assert len(p.evaluate('window.StudyHubKnowledgeNotes.list()'))==1 and not errors,errors
  # Actual completion animation while the history drawer remains open.
  send_text('行内圆环成功',8);history()
  owner=p.locator('.nexa-history-wrap[data-session-id="original"]')
  slot=owner.locator('.agent-session-running');title=owner.locator('.agent-session-title')
  slot.wait_for();assert slot.get_attribute('aria-label')=='正在生成'
  start_box=slot.bounding_box();title_box=title.bounding_box()
  assert abs(start_box['y']+start_box['height']/2-title_box['y']-title_box['height']/2)<2
  assert 12<=start_box['height']<=16 and 18<=start_box['width']<=21
  p.screenshot(path=str(out/f'{width}-inline-ring.png'))
  p.evaluate("qaStreams[7].push('任务完成');qaStreams[7].finish()")
  p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  if reduced!='reduce':
   slot.locator('.agent-run-check').wait_for();assert slot.evaluate("e=>e.classList.contains('is-success')")
   p.wait_for_timeout(175);assert 0<float(slot.locator('.agent-run-check').evaluate("e=>getComputedStyle(e).strokeDashoffset").removesuffix('px'))<1
   p.screenshot(path=str(out/f'{width}-inline-check.png'))
   positions=[]
   for _ in range(8):
    positions.append(title.bounding_box()['x']);p.wait_for_timeout(55)
   assert all(positions[i]>=positions[i+1]-.8 for i in range(len(positions)-1)),positions
  slot.wait_for(state='detached');assert title.bounding_box()['x']<=title_box['x']-18
  # Closing and reopening must not replay the success.
  p.get_by_role('button',name='关闭',exact=True).click();p.wait_for_timeout(370);history()
  assert owner.locator('.agent-session-running').count()==0
  p.get_by_role('button',name='关闭',exact=True).click();p.wait_for_timeout(370)
  send_text('行内失败',9);history();slot.wait_for();p.evaluate("qaStreams[8].fail()");p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()")
  assert slot.locator('.agent-run-check').count()==0 or not slot.evaluate("e=>e.classList.contains('is-success')")
  slot.wait_for(state='detached')
  p.get_by_role('button',name='关闭',exact=True).click();p.wait_for_timeout(370)
  send_text('行内取消',10);history();slot.wait_for();p.get_by_role('button',name='关闭',exact=True).click();p.wait_for_timeout(360)
  send.click();p.wait_for_function("!window.StudyHubMapAgentUI.isBusy()");history();assert slot.count()==0
  assert not errors,errors

  print(f'{width}px {reduced}: real long SSE, live controls/next-round model+effort/toast, search/switch/rename protection, owner reattach, independent drafts, blocking second send, exact cfg/history, close/reopen on changed quiz, cancel/failure original-only, original reference and background note save ownership, saved receipt navigation during active stream and exact AI return PASS',flush=True)
  context.close()
 browser.close()
