"""Real Study Hub chat, draft and saved-note semantic colors, isolated model fixture."""
import argparse, http.server, json, pathlib, threading
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-markdown-colors');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
raw='普通正文 **核心概念** 与 ==判断条件==。\n\n| 内容 | 条件 |\n| --- | --- |\n| **表格概念** | ==**表格条件**== |'
note={'title':'颜色回归笔记','points':['普通正文 **核心概念** 与 ==判断条件==。'],'bodyMarkdown':'| 内容 | 条件 |\n| --- | --- |\n| **表格概念** | ==**表格条件**== |','pitfalls':[]}
seed={'version':1,'active':'fixture','importedLegacy':True,'sessions':[{'id':'fixture','title':'颜色回归','updated':1,'turns':[{'id':'q0','question':'旧回答','answer':raw,'state':'done','references':[]}]}]}
colors='''(node)=>{let s=node.querySelector('strong'),m=node.querySelector('mark'),c=getComputedStyle;return {strong:c(s).color,mark:c(m).color,fill:c(m).backgroundColor,bold:c(s).fontWeight,plain:c(s.parentElement).color,raw:node.textContent}}'''
def contrast(fg,bg):
 def lum(s):
  rgb=[float(x)/255 for x in s.strip('rgba()').split(',')[:3]]
  rgb=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in rgb]
  return sum(a*b for a,b in zip(rgb,[.2126,.7152,.0722]))
 a,b=sorted([lum(fg),lum(bg)]);return (b+.05)/(a+.05)
def verify(locator,dark):
 v=locator.evaluate(colors);expected=('rgb(196, 181, 253)','rgb(175, 215, 255)') if dark else ('rgb(67, 56, 202)','rgb(23, 90, 155)')
 assert (v['strong'],v['mark'])==expected,v
 assert v['plain'] not in expected and int(v['bold'])>=700 and contrast(v['mark'],v['fill'])>=4.5,v
 return v
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'light'),(390,'ice'),(390,'dark'),(1280,'ice')]:
  c=browser.new_context(viewport={'width':width,'height':844},is_mobile=width<500,has_touch=width<500)
  p=c.new_page();p.set_default_timeout(20000)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_theme',"+json.dumps(theme)+");localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_agnes_key_cn','fixture-only');localStorage.setItem('studyhub_agnes_model','agnes-2.5-flash');localStorage.setItem('studyhub_agent_workspace_v1',"+json.dumps(json.dumps(seed,ensure_ascii=False))+");")
  p.goto(url,wait_until='domcontentloaded')
  p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>0&&currentView==='home'")
  p.evaluate("startPractice({searchIds:'cxlf-hw1-q09',startId:'cxlf-hw1-q09'})")
  p.locator('#quiz-c-dock .quiz-c-ai').click();p.wait_for_function("window.StudyHubMapAgentUI.isOpen()")
  chat=p.locator('.map-agent-msg.is-ai .map-agent-copy').first
  chat.wait_for();verify(chat,theme=='dark')
  assert chat.locator('td mark strong').evaluate('(e)=>getComputedStyle(e).color')==chat.locator('mark').first.evaluate('(e)=>getComputedStyle(e).color')
  p.screenshot(path=str(out/f'{width}-{theme}-chat.png'))
  # The real note shortcut uses a mocked model only; no network credentials.
  p.evaluate("""(draft)=>{const f=fetch.bind(window);window.fetch=(url,init)=>{if(!String(url).includes('/chat/completions'))return f(url,init);const b=JSON.parse(init.body);window.qaPrompt=b.messages[0].content;return Promise.resolve(new Response('data: '+JSON.stringify({choices:[{delta:{content:JSON.stringify({name:'propose_knowledge_note',arguments:draft})}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}}));};}""",note)
  p.locator('.agent-composer-plus').click();p.wait_for_function("!document.querySelector('.quiz-popover-morph') && document.querySelector('.map-agent-shortcuts')?.style.height==='auto'");p.locator('#studyhub-quiz-plus-actions .sh-note-agent-trigger').click()
  card=p.locator('.sh-note-preview').first
  card.wait_for();verify(card.locator('.sh-note-draft-content .sh-note-rich').first,theme=='dark')
  assert '==关键判断条件==' in p.evaluate('window.qaPrompt')
  assert card.locator('td mark strong').evaluate('(e)=>getComputedStyle(e).color')==card.locator('mark').first.evaluate('(e)=>getComputedStyle(e).color')
  p.screenshot(path=str(out/f'{width}-{theme}-draft.png'))
  card.get_by_role('button',name='保存到知识笔记').click()
  p.wait_for_function("document.querySelector('.sh-note-preview')?.dataset.noteSaved==='true'")
  data=p.evaluate("StudyHubKnowledgeNotes.list()");assert data[0]['draft']['points']==note['points'] and data[0]['draft']['bodyMarkdown']==note['bodyMarkdown'],data
  p.locator('.map-agent-close').click();p.wait_for_function("!document.querySelector('.map-agent-host.is-open')")
  p.evaluate("goBack()");p.wait_for_function("currentView==='home'")
  p.locator('#hub-mine').click();p.evaluate("openKnowledgeNotes()")
  record=p.locator('.sh-note-record').first;record.wait_for();record.locator(':scope > summary').click()
  saved=record.locator('.sh-note-rich').first;verify(saved,theme=='dark')
  assert record.locator('td mark strong').evaluate('(e)=>getComputedStyle(e).color')==record.locator('mark').first.evaluate('(e)=>getComputedStyle(e).color')
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==data
  p.screenshot(path=str(out/f'{width}-{theme}-note.png'))
  print(f'PASS {width}/{theme}: two colors chat, real draft, saved note, table, contrast, unchanged Markdown',flush=True)
  icons=record.locator('.sh-note-record-actions > button');assert icons.count()==3 and icons.evaluate_all("(els)=>els.every(e=>e.querySelector('svg')&&!e.textContent.trim())")
  assert record.get_by_role('button',name='删除笔记').evaluate("(e)=>getComputedStyle(e).color") in ('rgb(184, 42, 57)','rgb(255, 155, 169)')
  record.get_by_role('button',name='编辑笔记').click()
  edit=record.locator('.sh-note-inline-editor');edit.wait_for();edit.get_by_label('编辑笔记标题').fill('取消测试')
  edit.get_by_role('button',name='取消编辑').click()
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==data
  record.get_by_role('button',name='编辑笔记').click();edit.wait_for()
  edit.get_by_label('编辑笔记标题').fill('编辑后笔记')
  pts=edit.get_by_label('编辑知识点');pts.fill('概念与条件');pts.evaluate("(e)=>{e.focus();e.setSelectionRange(0,2)}")
  edit.get_by_role('button',name='紫色加粗').click();assert pts.input_value()=='**概念**与条件'
  # Repeating the same command removes only the selected formatting.
  edit.get_by_role('button',name='紫色加粗').click();assert pts.input_value()=='概念与条件'
  pts.evaluate("(e)=>e.setSelectionRange(0,2)");edit.get_by_role('button',name='紫色加粗').click()
  pts.evaluate("(e)=>{e.focus();e.setSelectionRange(7,9)}");edit.get_by_role('button',name='蓝色高亮').click()
  assert pts.input_value()=='**概念**与==条件==',pts.input_value()
  assert edit.locator('.sh-note-editor-preview strong').first.text_content()=='概念'
  assert edit.locator('.sh-note-editor-preview mark').first.text_content()=='条件'
  edit.get_by_label('编辑 Markdown 正文').fill('新正文，**重点** 与 ==条件==。')
  p.screenshot(path=str(out/f'{width}-{theme}-editing.png'))
  edit.get_by_role('button',name='保存修改').click()
  p.wait_for_function("document.querySelector('.sh-note-record-title')?.textContent.includes('编辑后笔记')")
  after=p.evaluate("StudyHubKnowledgeNotes.list()")
  assert len(after)==1 and all(after[0][key]==data[0][key] for key in ('id','source','created','origin','followUps'))
  assert after[0]['draft']['points']==['**概念**与==条件=='] and after[0]['draft']['bodyMarkdown']=='新正文，**重点** 与 ==条件==。'
  # Stale snapshot refuses update; provenance is immutable.
  assert p.evaluate("async ({old,draft})=>{try{await StudyHubKnowledgeNotes.update(old,draft);return false}catch(e){return /其他页面/.test(e.message)}}", {'old':data[0],'draft':data[0]['draft']})
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==after
  p.reload(wait_until='domcontentloaded');p.wait_for_function("typeof currentView==='string' && (currentView==='notes' || ALL_QUESTIONS.length>0)")
  if p.evaluate('currentView')!='notes':
   p.locator('#hub-mine').click();p.evaluate("openKnowledgeNotes()")
  record=p.locator('.sh-note-record').first;record.wait_for()
  if not record.evaluate('(e)=>e.open'):record.locator(':scope > summary').click()
  assert record.locator('.sh-note-rich').first.locator('mark').first.text_content()=='条件'
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==after
  record.get_by_role('button',name='回到原题').click();p.wait_for_function("currentView==='quiz'")
  assert p.evaluate("questionList[currentQuestionIndex].id")=='cxlf-hw1-q09'
  p.evaluate("goBack()");p.wait_for_function("currentView==='notes'")
  record=p.locator('.sh-note-record').first
  if not record.evaluate("(e)=>e.open"):record.locator(':scope > summary').click()
  record.get_by_role('button',name='删除笔记').click();record.get_by_role('button',name='保留').click()
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==after
  record.get_by_role('button',name='删除笔记').click();record.get_by_role('button',name='确认删除').click()
  p.wait_for_function("StudyHubKnowledgeNotes.list().then(rows=>rows.length===0)")
  assert p.evaluate("StudyHubKnowledgeNotes.list()")==[]
  print(f'PASS {width}/{theme}: SVG actions, cancel, selection add/remove emphasis, update same ID, source retained, stale rejection, reload, original question and delete',flush=True)
  c.close()
 browser.close()
