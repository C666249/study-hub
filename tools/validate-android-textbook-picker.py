"""Real Android WebView textbook iframe, SAF picker, and synthetic 30-page PDF."""
import base64
import importlib.util
import json
import mimetypes
import pathlib
import re
import tempfile
import time
from urllib.parse import urlsplit
from reportlab.pdfgen import canvas

spec = importlib.util.spec_from_file_location("webview_qa", pathlib.Path(__file__).with_name("validate-android-quote-webview.py"))
q = importlib.util.module_from_spec(spec)
spec.loader.exec_module(q)
q.OUTPUT = pathlib.Path("android-textbook-qa")
q.OUTPUT.mkdir(exist_ok=True)
reader = q.DEPS / "reader"
original_fulfill = q.fulfill

def fulfill(event):
    req = event["request"]
    url = urlsplit(req["url"])
    path = url.path
    local = None
    if url.netloc == "c666249.github.io" and path.startswith("/pages/criminal-reader/"):
        name = path.removeprefix("/pages/criminal-reader/") or "index.html"
        local = reader / name
    elif url.netloc == "cdn.jsdelivr.net" and path.startswith("/npm/pdfjs-dist@4.10.38/build/"):
        local = reader / path.rsplit("/", 1)[-1]
    if local is None or not local.is_file():
        return original_fulfill(event)
    mime = "application/javascript" if local.suffix in (".js", ".mjs") else mimetypes.guess_type(str(local))[0]
    cmd = q.send("Fetch.fulfillRequest", {
        "requestId": event["requestId"], "responseCode": 200,
        "responseHeaders": [{"name": "Content-Type", "value": mime}, {"name": "Access-Control-Allow-Origin", "value": "*"}],
        "body": base64.b64encode(local.read_bytes()).decode("ascii")
    })
    q.fulfill_ids.add(cmd)

q.fulfill = fulfill

def pdf_fixture():
    with tempfile.TemporaryDirectory() as tmp:
        f = pathlib.Path(tmp) / "StudyHub-Test-Volume.pdf"
        c = canvas.Canvas(str(f))
        for page in range(1, 31):
            c.drawString(72, 720, f"Study Hub synthetic QA volume, page {page}")
            c.showPage()
        c.save()
        q.adb("shell", "mkdir", "-p", "/sdcard/Download")
        q.adb("push", str(f), "/sdcard/Download/StudyHub-Test-Volume.pdf")
        q.adb("shell", "am", "broadcast", "-a", "android.intent.action.MEDIA_SCANNER_SCAN_FILE", "-d", "file:///sdcard/Download/StudyHub-Test-Volume.pdf")

def frame_expr(expr):
    return q.js("(()=>{const d=document.querySelector('#quiz-textbook-overlay iframe')?.contentDocument;return d?(" + expr + "):null})()")

def frame_tap(selector):
    point = q.js("""(()=>{const f=document.querySelector('#quiz-textbook-overlay iframe'),b=f.getBoundingClientRect(),e=f.contentDocument.querySelector(%s),r=e.getBoundingClientRect();return {x:b.x+r.x+r.width/2,y:b.y+r.y+r.height/2}})()""" % json.dumps(selector))
    q.cdp("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
    q.cdp("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

def picker_open():
    s = q.adb("shell", "dumpsys", "activity", "activities")
    return any("documentsui" in line.lower() and ("mResumedActivity:" in line or "topResumedActivity=" in line) for line in s.splitlines())

def pick_by_text(value):
    root, raw = q.hierarchy()
    (q.OUTPUT / "picker.xml").write_text(raw)
    node = next((n for n in root.iter("node") if n.get("text") == value or n.get("content-desc") == value), None)
    if node is not None:
        q.tap_node(node)
        return True
    return False

def select_file():
    q.wait(picker_open, "real Android DocumentsUI PDF picker", 30)
    q.shot("01-pdf-picker")
    if pick_by_text("StudyHub-Test-Volume.pdf"):
        return
    # Fresh DocumentsUI often begins in Recent. Navigate to Downloads.
    root, _ = q.hierarchy()
    nav = next((n for n in root.iter("node") if n.get("content-desc") in ("Show roots", "Open navigation drawer")), None)
    assert nav is not None, "DocumentsUI navigation drawer not found"
    q.tap_node(nav)
    q.wait(lambda: pick_by_text("Downloads"), "Downloads location", 20)
    q.wait(lambda: pick_by_text("StudyHub-Test-Volume.pdf"), "PDF fixture in Downloads", 20)

def run():
    pdf_fixture()
    q.connect()
    q.wait(lambda: q.js("typeof ALL_QUESTIONS!=='undefined'&&ALL_QUESTIONS.length>0&&currentView==='home'"), "bank ready", 150)
    q.js("switchSubject('刑事诉讼法学')")
    q.wait(lambda: q.js("currentSubject==='刑事诉讼法学'&&ALL_QUESTIONS.length>0"), "criminal bank ready", 150)
    # Real bank and original action, not a mock file input. Choose a first-volume
    # single-answer question with one exact textbook page for deterministic opening.
    selected = q.js("""(()=>{const v=ALL_QUESTIONS.find(x=>x.type==='single'&&/^<a /.test(quizBookAction(x))&&/page=(?:[789]|[12][0-9]|30)"/.test(quizBookAction(x)));if(!v)return null;startPractice({searchIds:v.id,startId:v.id});submitAnswer(v.id,v.answer);return v.id})()""")
    assert selected, "No real first-volume linked question"
    q.wait(lambda: q.js("!!document.querySelector('a.quiz-book-trigger')"), "textbook link", 45)
    q.js("document.querySelector('a.quiz-book-trigger').scrollIntoView({block:'center'})")
    q.tap("a.quiz-book-trigger")
    q.wait(lambda: frame_expr("d.querySelector('#files')?.accept==='application/pdf,.pdf' && typeof d.querySelector('#emptyImport')?.onclick==='function'"), "actual V0.11 reader initialized", 60)
    q.shot("00-original-reader")
    frame_tap("#emptyImport")
    q.wait(picker_open, "empty-state upload launches picker", 30)
    q.adb("shell", "input", "keyevent", "4")
    q.wait(lambda: not picker_open(), "cancel returns to reader", 30)
    assert not frame_expr("d.querySelector('#importDialog').open")
    frame_tap("#importBtn")
    select_file()
    q.wait(lambda: frame_expr("d.querySelector('#importDialog').open && d.querySelector('#filename').textContent.includes('StudyHub-Test-Volume.pdf')"), "actual input change receives PDF", 30)
    q.shot("02-pdf-received")
    # Wait for the existing real reader to validate 30 pages, persist in
    # IndexedDB and render. No force-setting the File object or mock callbacks.
    frame_tap("#confirm")
    q.wait(lambda: frame_expr("!!d.querySelector('canvas.paper')&&!d.querySelector('#importDialog').open"), "import and actual PDF render", 100)
    q.shot("03-rendered-pdf")
    q.tap("#quiz-textbook-overlay .quiz-textbook-bar button")
    q.wait(lambda: q.js("!document.querySelector('#quiz-textbook-overlay')&&currentView==='quiz'"), "return to original quiz", 30)
    assert q.js("questionList[currentQuestionIndex].id") == selected
    q.js("document.querySelector('a.quiz-book-trigger').scrollIntoView({block:'center'})")
    q.tap("a.quiz-book-trigger")
    q.wait(lambda: frame_expr("!!d.querySelector('canvas.paper')"), "same PDF persisted across re-entry", 65)
    q.shot("04-pdf-reentry")
    print("PASS: both real reader upload buttons, cancel, SAF content URI to WebView, PDF import/render, preserved quiz, persisted volume", flush=True)
    (q.OUTPUT / "report.json").write_text(json.dumps({"status":"passed","question":selected,"fixture":"synthetic 30 pages","checks":["empty upload","cancel","toolbar upload","real DocumentsUI result","PDF render","return","persisted re-entry"]}))

try:
    run()
except Exception:
    q.shot("failure")
    try:
        print("diagnostic", q.js("(()=>({href:location.href,question:questionList[currentQuestionIndex]?.id,frame:document.querySelector('#quiz-textbook-overlay iframe')?.contentDocument?.body?.innerText?.slice(0,1400)}))()"), flush=True)
    except Exception:
        pass
    raise
finally:
    (q.OUTPUT / "resources.json").write_text(json.dumps(q.EVENTS, indent=2))
    if q.ws:
        q.ws.close()
