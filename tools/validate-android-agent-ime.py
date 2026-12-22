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
    wait(lambda: js("typeof ALL_QUESTIONS!=='undefined'&&ALL_QUESTIONS.length>0&&currentView==='home'"), 'question bank ready', 150)
    js("startPractice({shuffle:false})")
    wait(lambda: js("!!document.querySelector('#quiz-c-dock .quiz-c-ai')"), 'AI launch')
    physical_tap('#quiz-c-dock .quiz-c-ai')
    wait(lambda: js("!!document.querySelector('.map-agent-host.is-open .map-agent-panel')"), 'AI panel')
    time.sleep(.8)
    closed = state()
    shot('01-closed')

    physical_tap('.map-agent-input')
    wait(keyboard_shown, 'real system keyboard visible', 30)
    time.sleep(1.2)
    opened = state()
    shot('02-keyboard-open')
    window_dump = adb('shell', 'dumpsys', 'window')
    (OUTPUT / 'window-open.txt').write_text(window_dump, encoding='utf-8')
    # Independent device-level geometry check, not merely agreement between two
    # CSS rectangles. Android's InsetsSource reports the real keyboard frame.
    ime_frames = []
    for line in window_dump.splitlines():
        if not re.search(r'\b(?:type|mType)=ime\b', line, re.I):
            continue
        if not re.search(r'\b(?:visible|mVisible)=true\b', line, re.I):
            continue
        frame = re.search(r'(?:frame|mFrame)=\[(\d+),\s*(\d+)\]\[(\d+),\s*(\d+)\]', line, re.I)
        if not frame:
            frame = re.search(r'(?:frame|mFrame)=Rect\((\d+),\s*(\d+)\s*-\s*(\d+),\s*(\d+)\)', line, re.I)
        if frame:
            left, top, right, bottom = map(int, frame.groups())
            if right > left and bottom - top > 100:
                ime_frames.append((left, top, right, bottom))
    assert ime_frames, "No visible IME InsetsSource in Android window dump"
    ime_frame = max(ime_frames, key=lambda r: (r[3]-r[1])*(r[2]-r[0]))
    assert opened['active'] and opened['ime'], opened
    assert closed['host'] - opened['host'] > 100, (closed, opened)
    assert abs(opened['panel'] - opened['host']) < 4, opened
    actual_keyboard_height = ime_frame[3] - ime_frame[1]
    panel_travel = (closed['panel'] - opened['panel']) * opened['dpr']
    assert abs(panel_travel - actual_keyboard_height) < 64, (panel_travel, ime_frame, opened)
    assert 0 <= opened['panel'] - opened['composer'] < 100, opened
    adb('shell', 'input', 'text', 'ImeRegression')
    assert 'ImeRegression' in js("document.querySelector('.map-agent-input').value")
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    wait(lambda: not keyboard_shown(), 'real system keyboard dismissed', 30)
    time.sleep(.8)
    restored = state()
    shot('03-restored')
    assert abs(restored['host'] - closed['host']) < 4, (closed, restored)
    assert abs(restored['panel'] - restored['host']) < 4, restored
    result = dict(closed=closed, opened=opened, restored=restored, ime_frame=ime_frame,
                  panel_travel_physical_px=panel_travel, real_system_keyboard=True)
    (OUTPUT / 'report.json').write_text(json.dumps(result, indent=2))
    print(json.dumps(result, indent=2))


try:
    run()
except Exception as exc:
    try:
        shot('failure')
    except Exception:
        pass
    diagnostic = {'failure': repr(exc)}
    try:
        if ws is not None:
            diagnostic['page'] = js("""(()=>({url:location.href,title:document.title,ready:document.readyState,
                bank:typeof ALL_QUESTIONS==='undefined'?-1:ALL_QUESTIONS.length,
                view:typeof currentView==='undefined'?'missing':currentView,
                app:!!document.querySelector('#app'),
                agentUI:typeof window.studyHubAgentImeFrame,
                status:document.querySelector('#subject-load-status')?.textContent}))()""")
    except Exception as diag_exc:
        diagnostic['page_diagnostic_error'] = repr(diag_exc)
    (OUTPUT / 'failure.json').write_text(json.dumps(diagnostic, indent=2, ensure_ascii=False))
    print(json.dumps(diagnostic, ensure_ascii=False), flush=True)
    raise
finally:
    (OUTPUT / 'resources.json').write_text(json.dumps(EVENTS, indent=2, ensure_ascii=False))
    if ws is not None:
        ws.close()
