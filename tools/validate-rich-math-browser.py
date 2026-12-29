"""Actual shared renderer on live-shaped Study Hub history, tables, notes and streaming."""
import argparse, http.server, json, pathlib, threading
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/studyhub-rich-math');args=ap.parse_args()
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(args.captures);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path);return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
raw=r'''## 适用情形辨析
| 类型 | 条件 |
|---|---|
| 公诉转自诉 | 必须是公诉案件：<br>1. 被害人有证据；<BR/>2. 不予追究。 |
| 其他 | 甲<br />乙 &lt;br&gt;丙 |

**记忆口诀**：被害人说话 $\rightarrow$ 控告。
案外人说话 $\rightarrow$ 举报。 ==判断条件==。

期望 $E(X)=np$，方差 \(\mathrm{Var}(X)=np(1-p)\)。
\[\sqrt{x^2}\]
$$
P(X=k)=\frac{\lambda^k e^{-\lambda}}{k!}
$$

上标 x<sup>2</sup>，下标 H<sub>2</sub>O；&le; &times; &#8594;。
`<br>` 与 `$\rightarrow$` 是代码示例。
<iframe src="https://example.com"></iframe><img src=x onerror=alert(1)><script>alert(1)</script>
金额 $20 到 $30，不应被误判。'''
seed={'version':1,'active':'fixture','importedLegacy':True,'sessions':[{'id':'fixture','title':'Markdown 回归','updated':1,'turns':[{'id':'q0','question':'旧回答','answer':raw,'state':'done','references':[]}]}]}
check=r'''(node)=>{const assert=(ok,m)=>{if(!ok)throw Error(m)};
assert(node.querySelectorAll('td br').length===4,'break count');
assert(node.querySelector('td br').getBoundingClientRect().height>0,'not rendered');
assert(node.querySelectorAll('math').length===6,'math count '+node.querySelectorAll('math').length);
assert(node.querySelectorAll('math mo').length>0&&[...node.querySelectorAll('math mo')].filter(x=>x.textContent==='→').length===2,'arrows');
assert(node.querySelector('math mfrac')&&node.querySelector('math msqrt'),'fraction/radical missing');
assert(node.querySelector('sup').textContent==='2'&&node.querySelector('sub').textContent==='2','sup/sub');
assert(node.querySelector('strong')&&node.querySelector('mark'),'semantic markup');
assert(node.querySelectorAll('code').length===2&&node.querySelector('code').textContent==='<br>'&&node.querySelectorAll('code')[1].textContent===String.raw`$\rightarrow$`,'code literal');
assert(!node.querySelector('iframe,img,script,[onerror],math annotation,math annotation-xml'),'unsafe or hidden raw math');
assert(node.textContent.includes('$20 到 $30')&&node.textContent.includes('≤ × →'),'currency/entities');
assert(!node.querySelector('table').textContent.includes('<br'),'raw tag');
return {math:node.querySelectorAll('math').length,br:node.querySelectorAll('br').length};}'''
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,theme in [(320,'light'),(390,'dark'),(1280,'ice')]:
  c=browser.new_context(viewport={'width':width,'height':844},is_mobile=width<500,has_touch=width<500);p=c.new_page();p.set_default_timeout(20000)
  p.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  p.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  p.add_init_script("localStorage.setItem('studyhub_theme',"+json.dumps(theme)+");localStorage.setItem('studyhub_last_subject','刑事诉讼法学');localStorage.setItem('studyhub_agent_workspace_v1',"+json.dumps(json.dumps(seed,ensure_ascii=False))+");")
  p.goto(url,wait_until='domcontentloaded');p.wait_for_function("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>0&&currentView==='home'")
  p.evaluate("startPractice({searchIds:'cxlf-hw1-q09',startId:'cxlf-hw1-q09'})")
  p.locator('#quiz-c-dock .quiz-c-ai').click();p.wait_for_function('StudyHubMapAgentUI.isOpen()')
  chat=p.locator('.map-agent-msg.is-ai .map-agent-copy').first;chat.wait_for();print(width,theme,chat.evaluate(check),flush=True)
  assert chat.evaluate('e=>e.dataset.rawMessage')==raw
  chat.locator('table').scroll_into_view_if_needed();p.screenshot(path=str(out/f'{width}-{theme}-history.png'))
  result=p.evaluate(r'''({raw,check})=>{const a=document.createElement('section');a.className='sh-note-rich';document.body.append(a);StudyHubAgentRich.renderMarkdown(a,raw);const note=Function('return ('+check+')')()(a);a.remove();const b=document.createElement('div');document.body.append(b);const r=StudyHubAgentRich;const prefix='固定段落\n\n';r.render(b,prefix+'公式 '+String.raw`$\right`,false);const original=b.firstChild;r.render(b,prefix+'公式 '+String.raw`$\rightarrow$`,false);if(!b.querySelector('math')||b.firstChild!==original)throw Error('stream retained block');r.render(b,prefix+raw,true);Function('return ('+check+')')()(b);if(b.firstChild!==original)throw Error('final remount');r.render(b,String.raw`$\href{javascript:alert(1)}{X}$`+' '+String.raw`$\gdef\x{\x}\x$`,true);if(b.querySelector('a,script,[href]'))throw Error('unsafe math');b.remove();return note}''',{'raw':raw,'check':check})
  assert result['math']==6
  assert p.evaluate("JSON.parse(localStorage.getItem('studyhub_agent_workspace_v1')).sessions.find(s=>s.id==='fixture').turns[0].answer")==raw
  c.close()
 browser.close()
print('PASS: historical answer, shared notes, stream node continuity, safe HTML/LaTeX and original content retained')
