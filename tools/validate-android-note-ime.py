"""Android's actual system IME: sample composer and chip on every displayed frame."""
import importlib.util,pathlib,time,json
spec=importlib.util.spec_from_file_location('harness',pathlib.Path(__file__).with_name('validate-android-quote-webview.py'))
h=importlib.util.module_from_spec(spec);spec.loader.exec_module(h)
def capture():
 h.js("""(()=>{window.__noteImeTrace=[];window.__noteImeRun=true;function f(){if(!window.__noteImeRun)return;const host=document.querySelector('.map-agent-host'),panel=host.querySelector('.map-agent-panel'),cap=host.querySelector('.agent-composer-capsule'),input=host.querySelector('.map-agent-input'),chip=host.querySelector('.agent-note-mode-chip'),r=cap.getBoundingClientRect(),t=input.getBoundingClientRect(),p=panel.getBoundingClientRect(),c=chip.getBoundingClientRect(),b=host.getBoundingClientRect();window.__noteImeTrace.push({time:performance.now(),bottom:r.bottom,top:r.top,w:r.width,iw:t.width,ih:t.height,panel:p.bottom,host:b.bottom,visible:visualViewport.height+visualViewport.offsetTop,opacity:getComputedStyle(cap).opacity,po:getComputedStyle(panel).opacity,visibility:getComputedStyle(input).visibility,expanded:cap.classList.contains('is-expanded'),chip:!chip.hidden,chipX:c.x-r.x,chipBottom:r.bottom-c.bottom,active:document.activeElement===input});requestAnimationFrame(f)}requestAnimationFrame(f)})()""")
def end():
 return h.js("window.__noteImeRun=false;window.__noteImeTrace")
def check(frames,opening,note,case):
 assert len(frames)>=5,(case,len(frames))
 assert all(f['opacity']=='1' and f['po']=='1' and f['visibility']=='visible' for f in frames),(case,'visibility flicker')
 b=[f['bottom'] for f in frames]
 # Native keyboard owns vertical travel. The composer should not reverse
 # more than a small pixel-rounding allowance or detach from the panel.
 direction=-1 if opening else 1
 assert max((-(v-u)*direction for u,v in zip(b,b[1:])),default=0)<=5,(case,'reversal',b)
 assert abs(b[-1]-b[0])>80,(case,'no keyboard travel',b)
 gap=[f['panel']-f['bottom'] for f in frames]
 assert max(gap)-min(gap)<4,(case,'composer separation',gap)
 assert max(f['w'] for f in frames)-min(f['w'] for f in frames)<2,(case,'composer width')
 assert max(f['iw'] for f in frames)-min(f['iw'] for f in frames)<2,(case,'editor width')
 assert max(f['ih'] for f in frames)-min(f['ih'] for f in frames)<3,(case,'editor height')
 if note:
  assert all(f['chip'] for f in frames)
  assert max(f['chipX'] for f in frames)-min(f['chipX'] for f in frames)<2
  assert max(f['chipBottom'] for f in frames)-min(f['chipBottom'] for f in frames)<2
 print(f'PASS {case} {len(frames)} actual frames; bottom {b[0]:.1f}->{b[-1]:.1f}',flush=True)
def run():
 h.connect()
 h.wait(lambda:h.js("typeof currentView==='string'&&currentView==='home'&&ALL_QUESTIONS.length>0"),'home',150)
 h.js("startPractice({shuffle:false})")
 h.wait(h.physical_webview,'Android WebView',60)
 h.physical_tap('#quiz-c-dock .quiz-c-ai')
 h.wait(lambda:h.js("!!document.querySelector('.map-agent-host.is-open .map-agent-panel')"),'AI panel')
 time.sleep(.9)
 allframes={}
 for name,note in [('plain',False),('note-long',True)]:
  if note:
   h.tap('.agent-composer-plus');time.sleep(.4);h.tap('#studyhub-quiz-plus-actions .sh-note-agent-trigger')
   h.wait(lambda:h.js("!document.querySelector('.agent-note-mode-chip').hidden"),'note selected',10)
   h.js("""(()=>{const i=document.querySelector('.map-agent-input');i.value='用于检验多行文字输入框与键盘的真实动画。'.repeat(14);i.dispatchEvent(new Event('input'))})()""");time.sleep(.5)
  capture();time.sleep(.12)
  h.physical_tap('.map-agent-input');h.wait(h.keyboard_shown,'real IME open',25);time.sleep(.6)
  frames=end();allframes[name+'-open']=frames;check(frames,True,note,name+' open');h.shot(name+'-open')
  capture();time.sleep(.12);h.adb('shell','input','keyevent','4');h.wait(lambda:not h.keyboard_shown(),'real IME closed',25);time.sleep(.6)
  frames=end();allframes[name+'-close']=frames;check(frames,False,note,name+' close');h.shot(name+'-close')
 (h.OUTPUT/'note-ime-frames.json').write_text(json.dumps(allframes,ensure_ascii=False,indent=2))
try:run()
except Exception:
 try:h.shot('note-ime-failure');(h.OUTPUT/'note-ime-failure-frames.json').write_text(json.dumps(h.js('window.__noteImeTrace||[]'),indent=2))
 except Exception:pass
 raise
finally:
 (h.OUTPUT/'resources.json').write_text(json.dumps(h.EVENTS,indent=2,ensure_ascii=False))
 if h.ws:h.ws.close()
