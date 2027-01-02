"""Real Android emulator + WebView DevTools + system IME; no model/API calls."""
import base64
import json
import mimetypes
import os
import pathlib
import re
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
from urllib.parse import unquote, urlsplit
import websocket

PACKAGE = 'io.github.c666249.studyhub'
OUTPUT = pathlib.Path(os.environ.get('IME_QA_OUTPUT', 'android-ime-qa'))
OUTPUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parents[1]
DEPS = pathlib.Path(os.environ.get('IME_QA_DEPS', 'android-ime-deps'))
EVENTS = []
ws = None
serial = 0
fulfill_ids = set()
STATIC_ORIGIN = 'https://c666249.github.io/study-hub/'
DEPENDENCIES = {
    'https://cdn.tailwindcss.com/': 'tailwind.js',
    'https://cdn.jsdelivr.net/npm/marked/marked.min.js': 'marked.js',
    'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js': 'mermaid.js',
}



def adb(*args):
    return subprocess.check_output(['adb', *args], timeout=30).decode().strip()


def wait(fn, label, timeout=90):
    end = time.monotonic() + timeout
    last = None
    while time.monotonic() < end:
        try:
            last = fn()
            if last:
                return last
        except Exception as exc:
            last = str(exc)
        time.sleep(.5)
    raise AssertionError(f'{label}: {last}')


def shot(name):
    with (OUTPUT / f'{name}.png').open('wb') as f:
        subprocess.run(['adb', 'exec-out', 'screencap', '-p'], check=True, stdout=f)


def send(method, params=None):
    global serial
    serial += 1
    ws.send(json.dumps(dict(id=serial, method=method, params=params or {})))
    return serial


def fulfill(event):
    """Serve the exact checkout at the production origin (debug CDP only)."""
    req = event['request']
    url = req['url']
    parsed = urlsplit(url)
    source = None
    if url.startswith(STATIC_ORIGIN) and req['method'] == 'GET':
        relative = unquote(parsed.path[len('/study-hub/'):]) or 'index.html'
        candidate = (ROOT / relative).resolve()
        if candidate.is_relative_to(ROOT):
            if candidate.is_dir():
                candidate = candidate / 'index.html'
            if candidate.is_file():
                source = candidate
    else:
        key = f'{parsed.scheme}://{parsed.netloc}{parsed.path or "/"}'
        dependency = DEPENDENCIES.get(key)
        if dependency:
            source = DEPS / dependency
    if source is None or not source.is_file():
        # No network access for this deterministic test: no AI requests,
        # personal records, service calls or arbitrary origin access.
        EVENTS.append({'kind': 'blocked_or_missing', 'url': parsed.netloc + parsed.path})
        command = send('Fetch.failRequest', dict(requestId=event['requestId'], errorReason='BlockedByClient'))
    else:
        mime = mimetypes.guess_type(str(source))[0] or 'application/octet-stream'
        if source.suffix == '.js':
            mime = 'application/javascript'
        headers = [{'name': 'Content-Type', 'value': mime},
                   {'name': 'Cache-Control', 'value': 'no-store'},
                   {'name': 'Access-Control-Allow-Origin', 'value': '*'}]
        command = send('Fetch.fulfillRequest', dict(
            requestId=event['requestId'], responseCode=200, responseHeaders=headers,
            body=base64.b64encode(source.read_bytes()).decode('ascii')))
        EVENTS.append({'kind': 'served', 'url': parsed.netloc + parsed.path, 'bytes': source.stat().st_size})
    fulfill_ids.add(command)


def cdp(method, params=None):
    request_id = send(method, params)
    while True:
        msg = json.loads(ws.recv())
        if msg.get('method') == 'Fetch.requestPaused':
            fulfill(msg['params'])
        elif msg.get('id') == request_id:
            assert 'error' not in msg, msg
            return msg['result']
        elif msg.get('id') in fulfill_ids:
            fulfill_ids.remove(msg['id'])
            if 'error' in msg:
                EVENTS.append({'kind': 'fetch_response_error', 'error': msg['error']})
        elif msg.get('method') == 'Runtime.exceptionThrown':
            details = msg['params']['exceptionDetails']
            EVENTS.append({'kind': 'exception', 'text': details.get('text', ''),
                           'url': details.get('url', ''), 'line': details.get('lineNumber'),
                           'description': details.get('exception', {}).get('description', '')[:600]})
        elif msg.get('method') == 'Log.entryAdded':
            entry = msg['params']['entry']
            if entry.get('level') == 'error':
                EVENTS.append({'kind': 'console_error', 'text': entry.get('text', '')[:400]})


def connect():
    global ws
    for dep in DEPENDENCIES.values():
        assert (DEPS / dep).stat().st_size > 1000, f'Missing real CDN dependency: {dep}'
    adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1')
    # A brand-new emulator displays a system-coachmark over immersive apps.
    # This is a disposable QA device; acknowledge it, not a product change.
    adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed')
    adb('shell', 'am', 'start', '-W', '-n', PACKAGE + '/.MainActivity')
    # API35 Google emulator's background Pixel Launcher was ANR, blocking all
    # input despite the foreground Study Hub DOM already being fully ready.
    # Stop only that unrelated launcher after app launch; never hide an ANR of
    # the application under test.
    adb('shell', 'am', 'force-stop', 'com.google.android.apps.nexuslauncher')
    pid = wait(lambda: adb('shell', 'pidof', PACKAGE), 'app process')
    adb('forward', 'tcp:9223', 'localabstract:webview_devtools_remote_' + pid)
    target = wait(lambda: next((r for r in json.load(urllib.request.urlopen('http://127.0.0.1:9223/json', timeout=3))
                                if r.get('type') == 'page'), None), 'Study Hub WebView')
    ws = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=30, suppress_origin=True)
    cdp('Page.enable')
    cdp('Runtime.enable')
    cdp('Log.enable')
    cdp('Network.enable')
    cdp('Network.setCacheDisabled', {'cacheDisabled': True})
    cdp('Network.setBypassServiceWorker', {'bypass': True})
    cdp('Fetch.enable', {'patterns': [{'urlPattern': '*', 'requestStage': 'Request'}]})
    cdp('Page.navigate', {'url': STATIC_ORIGIN + '?imeEmulatorQa=1'})

def js(expression):
    result = cdp('Runtime.evaluate', dict(expression=expression, returnByValue=True, awaitPromise=True))
    assert 'exceptionDetails' not in result, result
    return result['result'].get('value')


def tap(selector):
    p = js(f"""(()=>{{let r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return {{x:r.x+r.width/2,y:r.y+r.height/2}}}})()""")
    cdp('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[p]))
    cdp('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))


def hierarchy():
    adb('shell', 'uiautomator', 'dump', '/sdcard/studyhub-ime-window.xml')
    raw = adb('shell', 'cat', '/sdcard/studyhub-ime-window.xml')
    return ET.fromstring(raw), raw


def tap_node(node):
    bounds = re.findall(r'\d+', node.get('bounds', ''))
    assert len(bounds) == 4, node.attrib
    x0, y0, x1, y1 = map(int, bounds)
    adb('shell', 'input', 'tap', str((x0+x1)//2), str((y0+y1)//2))


def physical_webview():
    xml, raw = hierarchy()
    (OUTPUT / 'native-hierarchy.xml').write_text(raw, encoding='utf-8')
    nodes = list(xml.iter('node'))
    text = ' '.join(n.get('text', '') for n in nodes)
    # The two dialogs were observed in run 51108713736. Handle only these
    # emulator-generated prompts; never dismiss app failures or fake focus.
    if 'Viewing full screen' in text:
        button = next((n for n in nodes if n.get('text', '').strip() == 'Got it'), None)
        assert button is not None, 'Android full-screen coachmark button missing'
        tap_node(button)
        EVENTS.append({'kind': 'dismissed_emulator_fullscreen_coachmark'})
        return None
    if "Pixel Launcher isn't responding" in text:
        button = next((n for n in nodes if n.get('text', '').strip() == 'Close app'), None)
        assert button is not None, 'Pixel Launcher ANR close button missing'
        tap_node(button)
        EVENTS.append({'kind': 'dismissed_background_pixel_launcher_anr'})
        return None
    assert "Study Hub isn't responding" not in text and 'Study Hub keeps stopping' not in text, text
    webview = next((n for n in nodes if n.get('class') == 'android.webkit.WebView' and n.get('package') == PACKAGE), None)
    if webview is None:
        return None
    return webview.attrib


def physical_tap(selector):
    # A real device touch, with actual screen coordinates read from Android.
    node = wait(physical_webview, 'unobstructed Study Hub WebView physical bounds', 60)
    coords = re.findall(r'\d+', node.get('bounds', ''))
    assert len(coords) == 4, node
    left, top, right, bottom = map(int, coords)
    p = js(f"""(()=>{{let r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return {{x:(r.x+r.width/2)*devicePixelRatio,y:(r.y+r.height/2)*devicePixelRatio}}}})()""")
    x, y = round(left+p['x']), round(top+p['y'])
    assert left <= x < right and top <= y < bottom, (selector, x, y, coords)
    adb('shell', 'input', 'tap', str(x), str(y))


def state():
    return js("""(()=>{let h=document.querySelector('.map-agent-host'),p=h.querySelector('.map-agent-panel'),i=h.querySelector('.map-agent-input'); return {host:h.getBoundingClientRect().bottom,panel:p.getBoundingClientRect().bottom,composer:i.getBoundingClientRect().bottom,viewport:visualViewport.height+visualViewport.offsetTop,ime:h.classList.contains('agent-ime'),dpr:devicePixelRatio,active:document.activeElement===i}})()""")


def keyboard_shown():
    dump = adb('shell', 'dumpsys', 'input_method')
    return 'mInputShown=true' in dump or 'isInputViewShown=true' in dump


def run():
    connect()
    mid=json.loads((ROOT/'v1.2/data/管理学.json').read_text())[4]['id']
    fixture={'version':1,'active':'quote-fixture','importedLegacy':True,'sessions':[{'id':'quote-fixture','title':'WebView precise quote','updated':int(time.time()*1000),'turns':[{'id':'fixture-turn','question':'历史题','answer':'证据规则第一行。\n\n级别管辖第二行：支持 emoji 👩‍💻 与组合字符 é。\n\n地域管辖第三行。','state':'done','context':{'kind':'quiz','label':'管理学 · 历史题','id':'quiz:管理学:'+mid,'questionId':mid,'subject':'管理学'}}]}]}
    seed="localStorage.setItem('studyhub_agent_workspace_v1',"+json.dumps(json.dumps(fixture,ensure_ascii=False))+");localStorage.setItem('studyhub_last_subject','管理学');localStorage.setItem('studyhub_agnes_key_cn','fixture-only');localStorage.setItem('studyhub_agnes_model','agnes-2.5-flash');Object.defineProperty(Intl,'Segmenter',{value:undefined,configurable:true});"
    cdp('Page.addScriptToEvaluateOnNewDocument', {'source':seed})
    cdp('Page.navigate', {'url':STATIC_ORIGIN+'?quoteWebViewQA=1'})
    wait(lambda: js("typeof ALL_QUESTIONS!=='undefined'&&ALL_QUESTIONS.length>0&&currentView==='home'"),'bank ready',150)
    js("startPractice({shuffle:false})")
    wait(lambda:js("!!document.querySelector('#quiz-c-dock .quiz-c-ai')"),'AI launcher')
    physical_tap('#quiz-c-dock .quiz-c-ai')
    wait(lambda:js("!!document.querySelector('.map-agent-host.is-open .map-agent-msg.is-ai > .map-agent-copy')"),'fixture answer')
    time.sleep(.8)
    # Touch real glyph, not the empty middle of a bubble; right-edge caret
    # deliberately reaches final character. Segmenter absent on old engines.
    def glyph(paragraph, needle=None):
        return js("""(()=>{const p=document.querySelector('.map-agent-msg.is-ai > .map-agent-copy').querySelectorAll('p')[%s];p.scrollIntoView({block:'center'});const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let n;while(w.nextNode())if(w.currentNode.length){n=w.currentNode;break};const wanted=%s;const offset=wanted?n.data.indexOf(wanted):n.length-1;const range=document.createRange();range.setStart(n,offset);range.setEnd(n,wanted?offset+wanted.length:offset+1);const r=range.getBoundingClientRect();return {x:wanted?(r.left+r.right)/2:r.right-.1,y:(r.top+r.bottom)/2};})()""" % (paragraph,json.dumps(needle)))
    def to_device(p):
        node=wait(physical_webview,'physical WebView',60)
        left,top,right,bottom=map(int,re.findall(r'\d+',node['bounds']))
        dpr=js('devicePixelRatio')
        x,y=round(left+p['x']*dpr),round(top+p['y']*dpr)
        assert left<=x<right and top<=y<bottom,(p,node)
        return x,y
    def hold(p):
        x,y=to_device(p)
        adb('shell','input','swipe',str(x),str(y),str(x),str(y),'750')
        wait(lambda:js("(()=>{let b=document.querySelector('.agent-selection-toolbar');return b&&!b.hidden&&b.getBoundingClientRect().width>20&&document.querySelectorAll('.agent-text-selection-mark').length>0})()"),'physical hold selection with glyph',8)
        assert js("String(getSelection())")=='' 
        assert js("[...document.querySelectorAll('.agent-selection-toolbar button')].map(b=>b.textContent.trim())")==['引用','复制']
    hold(glyph(0))
    shot('01-long-press-toolbar')
    # Extend the same range with a real touch drag across paragraphs.
    target=glyph(1,'👩‍💻')
    h=js("""(()=>{let e=document.querySelector('.agent-text-selection-handle.end'),r=e.getBoundingClientRect(),s=e.querySelector('span').getBoundingClientRect();return {x:s.left+s.width/2,y:s.top+s.height/2,flipped:e.classList.contains('is-flipped')}})()""")
    x,y=to_device(h);target['y']+=(-12 if h['flipped'] else 12)
    xx,yy=to_device(target)
    adb('shell','input','swipe',str(x),str(y),str(xx),str(yy),'700')
    wait(lambda:js("!document.querySelector('.agent-selection-toolbar').hidden&&document.querySelectorAll('.agent-text-selection-mark').length>=2"),'real drag across paragraphs',8)
    shot('01b-cross-paragraph-drag')
    physical_tap('.agent-selection-toolbar button:nth-child(2)')
    wait(lambda:js("document.querySelector('.chat-action-notice')?.textContent==='已复制'&&document.querySelector('.agent-text-selection-layer').hidden"),'physical copy closes selection')
    hold(glyph(1,'👩‍💻'))
    shot('02-emoji-selection')
    physical_tap('.agent-selection-toolbar button:first-child')
    wait(lambda:js("(()=>{let b=document.querySelector('.agent-quote-row');return b&&!b.hidden&&b.getBoundingClientRect().height>0})()"),'physical quote attached')
    assert '👩‍💻' in js("document.querySelector('.agent-quote-row').textContent"),js("document.querySelector('.agent-quote-row').textContent")
    shot('03-attached')
    # Isolate the real keyboard/quote edit action.
    labels=js("[...document.querySelectorAll('.agent-quote-row button')].map(b=>({label:b.getAttribute('aria-label'),title:b.title,text:b.textContent}))")
    print('quote actions',labels,flush=True)
    i=next((i for i,l in enumerate(labels) if '编辑' in str(l)),None)
    assert i is not None,labels
    physical_tap('.agent-quote-edit')
    wait(lambda:js("document.querySelector('.map-agent-input').value.includes('👩‍💻')"),'edit quote handoff')
    wait(keyboard_shown,'system IME after edit',30)
    shot('04-edit-ime')
    # Fresh completion must also be registered without restoring the chat.
    js("""(()=>{const f=window.fetch.bind(window);window.fetch=async(url,init)=>{if(!String(url).includes('/chat/completions'))return f(url,init);const body=JSON.parse(init.body);const result=body.messages[0].content.includes('你是 Study Hub 的复习编辑')?JSON.stringify({name:'propose_knowledge_note',arguments:{title:'测试',points:['测试选区'],pitfalls:[]}}):JSON.stringify({tool_calls:[{name:'prepare_knowledge_note',arguments:{}}]});return new Response('data: '+JSON.stringify({choices:[{delta:{content:result}}]})+'\\n\\ndata: [DONE]\\n\\n',{headers:{'content-type':'text/event-stream'}})}})()""")
    js("(()=>{const i=document.querySelector('.map-agent-input');i.value+='整理为知识笔记';i.dispatchEvent(new Event('input'));document.querySelector('.map-agent-send').click();i.blur()})()")
    wait(lambda:js("!StudyHubMapAgentUI.isBusy()&&!!document.querySelector('[data-note-preview]')"),'live synthetic completed note')
    if keyboard_shown(): adb('shell','input','keyevent','4')
    time.sleep(.5)
    live=js("""(()=>{const p=[...document.querySelectorAll('.map-agent-msg.is-ai > .map-agent-copy')].at(-1).querySelector('p');p.scrollIntoView({block:'center'});const r=document.createRange();r.setStart(p.firstChild,0);r.setEnd(p.firstChild,1);const b=r.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()""")
    time.sleep(.3)
    hold(live);shot('05-fresh-live-reply-selection')
    physical_tap('.agent-selection-toolbar button:nth-child(2)')
    wait(lambda:js("document.querySelector('.agent-text-selection-layer').hidden"),'fresh live physical copy')
    print('PASS physical Android WebView touch long press, cross-paragraph drag, quote and copy, emoji boundary and IME',flush=True)

if __name__ == "__main__":
    try:
        run()
    except Exception as exc:
        try:
            shot('failure')
            print('diagnostic',js("(()=>({url:location.href,selection:document.querySelector('.agent-text-selection-layer')?.hidden,geometry:document.querySelector('.agent-text-selection-layer')?.dataset.geometry,toolbar:document.querySelector('.agent-selection-toolbar')?.hidden,quote:document.querySelector('.agent-quote-row')?.hidden,answer:document.querySelector('.map-agent-msg.is-ai > .map-agent-copy')?.textContent}))()"),flush=True)
        except Exception:pass
        raise
    finally:
        (OUTPUT/'resources.json').write_text(json.dumps(EVENTS,indent=2,ensure_ascii=False))
        if ws:ws.close()
