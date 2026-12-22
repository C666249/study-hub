"""Real Android emulator + WebView DevTools + system IME; no model/API calls."""
import json
import os
import pathlib
import re
import subprocess
import time
import urllib.request
import xml.etree.ElementTree as ET
import websocket

PACKAGE = 'io.github.c666249.studyhub'
OUTPUT = pathlib.Path(os.environ.get('IME_QA_OUTPUT', 'android-ime-qa'))
OUTPUT.mkdir(parents=True, exist_ok=True)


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


adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1')
adb('shell', 'am', 'start', '-W', '-n', PACKAGE + '/.MainActivity')
pid = wait(lambda: adb('shell', 'pidof', PACKAGE), 'app process')
adb('forward', 'tcp:9223', 'localabstract:webview_devtools_remote_' + pid)
target = wait(lambda: next((r for r in json.load(urllib.request.urlopen('http://127.0.0.1:9223/json', timeout=3))
                            if r.get('type') == 'page' and 'c666249.github.io/study-hub/' in r.get('url','')), None),
              'live Study Hub WebView')
ws = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=15, suppress_origin=True)
serial = 0

def cdp(method, params=None):
    global serial
    serial += 1
    ws.send(json.dumps(dict(id=serial, method=method, params=params or {})))
    while True:
        msg = json.loads(ws.recv())
        if msg.get('id') == serial:
            assert 'error' not in msg, msg
            return msg['result']


def js(expression):
    result = cdp('Runtime.evaluate', dict(expression=expression, returnByValue=True, awaitPromise=True))
    assert 'exceptionDetails' not in result, result
    return result['result'].get('value')


def tap(selector):
    p = js(f"""(()=>{{let r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return {{x:r.x+r.width/2,y:r.y+r.height/2}}}})()""")
    cdp('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[p]))
    cdp('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))


def physical_tap(selector):
    # If CDP focuses DOM without asking Android for an IME, tap device pixels.
    adb('shell', 'uiautomator', 'dump', '/sdcard/studyhub-ime-window.xml')
    xml = ET.fromstring(adb('shell', 'cat', '/sdcard/studyhub-ime-window.xml'))
    bounds = next((n.get('bounds') for n in xml.iter('node') if n.get('class') == 'android.webkit.WebView'), None)
    assert bounds, 'WebView physical bounds not found'
    coords = re.findall(r'\d+', bounds)
    assert len(coords) == 4, bounds
    left, top, _, _ = map(int, coords)
    p = js(f"""(()=>{{let r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return {{x:(r.x+r.width/2)*devicePixelRatio,y:(r.y+r.height/2)*devicePixelRatio}}}})()""")
    adb('shell', 'input', 'tap', str(round(left+p['x'])), str(round(top+p['y'])))


def state():
    return js("""(()=>{let h=document.querySelector('.map-agent-host'),p=h.querySelector('.map-agent-panel'),i=h.querySelector('.map-agent-input'); return {host:h.getBoundingClientRect().bottom,panel:p.getBoundingClientRect().bottom,composer:i.getBoundingClientRect().bottom,viewport:visualViewport.height+visualViewport.offsetTop,ime:h.classList.contains('agent-ime'),dpr:devicePixelRatio,active:document.activeElement===i}})()""")


def keyboard_shown():
    dump = adb('shell', 'dumpsys', 'input_method')
    return 'mInputShown=true' in dump or 'isInputViewShown=true' in dump


wait(lambda: js("typeof ALL_QUESTIONS!=='undefined'&&ALL_QUESTIONS.length>0&&currentView==='home'"), 'question bank ready', 150)
js("startPractice({shuffle:false})")
wait(lambda: js("!!document.querySelector('#quiz-c-dock .quiz-c-ai')"), 'AI launch')
tap('#quiz-c-dock .quiz-c-ai')
wait(lambda: js("!!document.querySelector('.map-agent-host.is-open .map-agent-panel')"), 'AI panel')
time.sleep(.8)
closed = state()
shot('01-closed')

tap('.map-agent-input')
try:
    wait(keyboard_shown, 'CDP keyboard visible', 5)
except AssertionError:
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
ws.close()
