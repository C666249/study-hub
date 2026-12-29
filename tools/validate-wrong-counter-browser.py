#!/usr/bin/env python3
"""Verify the real quiz count, digit reel, history, and no-motion paths."""
import argparse,http.server,threading,pathlib,io
from PIL import Image
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--chrome',required=True);ap.add_argument('--tailwind',required=True);ap.add_argument('--captures',default='/tmp/wrong-count-shot');args=ap.parse_args();captures=pathlib.Path(args.captures);captures.mkdir(parents=True,exist_ok=True)
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  p=unquote(urlsplit(path).path)
  return str(root/(p[len('/study-hub/'):] if p.startswith('/study-hub/') else p.lstrip('/')))
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/study-hub/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,reduced in [(390,'no-preference'),(320,'no-preference'),(390,'reduce')]:
  page=browser.new_page(viewport={'width':width,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion=reduced)
  page.route('https://cdn.tailwindcss.com/**',lambda r:r.fulfill(path=args.tailwind,content_type='application/javascript'))
  page.route('https://**',lambda r:r.abort() if 'cdn.tailwindcss.com' not in r.request.url else r.fallback())
  page.add_init_script("""localStorage.setItem('studyhub_last_subject','管理学');""")
  page.goto(url,wait_until='domcontentloaded')
  page.wait_for_function("currentSubject==='管理学'&&ALL_QUESTIONS.length===433&&currentView==='home'")
  page.evaluate("""()=>startPractice({hw:ALL_QUESTIONS[0].homework,type:'single',redo:true})""")
  page.wait_for_selector('#quiz-screen')
  q=page.evaluate("questionList[0]");assert q['type']=='single'
  n=page.locator('#quiz-wrong-count')
  assert n.inner_text()=='0' and n.get_attribute('data-wrong-tone')=='0'
  assert n.locator('[data-previous]').count()==0
  page.evaluate("""()=>{window.rollEvidence=[];const old=rollWrongCount;rollWrongCount=function(a,b){old(a,b);const tracks=[...document.querySelectorAll('#quiz-wrong-count [data-previous]')];window.rollEvidence.push(tracks.map(t=>({old:t.dataset.previous,next:t.textContent,duration:getComputedStyle(t).animationDuration,easing:getComputedStyle(t).animationTimingFunction,animations:t.getAnimations().length})));}}""")
  wrong=next(i for i,x in enumerate(q['options']) if chr(65+i)!=q['answer'])
  page.locator('.option-btn').nth(wrong).click()
  assert n.inner_text()=='1' and n.get_attribute('data-wrong-tone')=='3'
  observed=page.evaluate('rollEvidence[0]')
  if reduced=='reduce':assert observed==[]
  else:
   assert observed==[{'old':'0','next':'1','duration':'0.15s','easing':'cubic-bezier(0.42, 0, 0.58, 1)','animations':1}],observed
  page.wait_for_timeout(180)
  assert n.locator('.quiz-wrong-digit-track').evaluate("e=>getComputedStyle(e).transform") in ['none','matrix(1, 0, 0, 1, 0, 0)']
  n.click();assert page.locator('#quiz-wrong-history li').text_content()=='1次：'+chr(65+wrong)
  n.click();page.wait_for_function("!history.state.modal")
  page.evaluate('turnQuizQuestion(1)');assert n.locator('[data-previous]').count()==0
  page.evaluate('turnQuizQuestion(0)');assert n.inner_text()=='1' and n.locator('[data-previous]').count()==0
  # Same real grade path on a fresh question with nine recorded mistakes.
  page.evaluate("""()=>{turnQuizQuestion(1);const q=questionList[1],c=readStudyMap(wrongAttemptKey());c[q.id]=9;localStorage.setItem(wrongAttemptKey(),JSON.stringify(c));render()}""")
  q2=page.evaluate("questionList[1]");assert q2['type']=='single'
  wrong2=next(i for i,x in enumerate(q2['options']) if chr(65+i)!=q2['answer'])
  assert n.inner_text()=='9'
  page.locator('.option-btn').nth(wrong2).click()
  assert n.text_content()=='10',n.inner_text()
  evidence=page.evaluate('rollEvidence[1]')
  if reduced=='reduce':assert not evidence
  else:assert [(x['old'],x['next']) for x in evidence]==[(' ','1'),('9','0')]
  assert n.get_attribute('aria-label').startswith('累计答错 10 次')
  page.wait_for_timeout(180)
  page.evaluate('()=>{render()}');assert n.text_content()=='10' and n.locator('[data-previous]').count()==0
  # Preserve the approved former palettes 0, 3 and 4: only the mapping
  # changes, true cumulative count is never capped.
  colors=[]
  for dark in (False,True):
   page.evaluate("d=>{currentTheme=d?'dark':'ice';render()}",dark)
   gradients=[]
   for count in range(6):
    page.evaluate("n=>{const q=questionList[currentQuestionIndex],c=readStudyMap(wrongAttemptKey());c[q.id]=n;localStorage.setItem(wrongAttemptKey(),JSON.stringify(c));render()}",count)
    ink=n.locator('.quiz-wrong-ink')
    assert n.inner_text()==str(count) and n.get_attribute('data-wrong-tone')==str(0 if count==0 else 3 if count==1 else 4)
    g=ink.evaluate("e=>{const s=getComputedStyle(e);return [s.backgroundImage,s.backgroundClip,s.webkitTextFillColor]}")
    assert 'linear-gradient' in g[0] and g[1]=='text' and g[2]=='rgba(0, 0, 0, 0)',g
    gradients.append(g[0]);assert n.locator('[data-previous]').count()==0
    tag=f'{width}-{reduced}-{"dark" if dark else "light"}-{count}'
    png=ink.screenshot(path=str(captures/f'{tag}-glyph.png'),scale='device')
    # Actual rendered raster, not computed style alone. Exclude near-neutral
    # background pixels and ensure the two nonzero tiers use actual warm/red ink.
    im=Image.open(io.BytesIO(png)).convert('RGB');rgb=list(im.getdata())
    if count==1:
     warm=sum(1 for r,g,b in rgb if r>g*1.12 and g>b*1.15 and r-b>45)
     assert warm>=60,(tag,warm)
     saturated={ (r,g,b) for r,g,b in rgb if max(r,g,b)-min(r,g,b)>50 and min(r,g,b)<210 }
     assert len(saturated)>65,(tag,len(saturated))
     print(f'{tag}: former-orange-red palette pixels={warm}, continuous shades={len(saturated)}',flush=True)
     page.screenshot(path=str(captures/f'{tag}-full.png'),scale='device')
   assert len(set(gradients[:3]))==3 and len(set(gradients[2:]))==1,gradients
   expected=(['rgb(87, 212, 147)','rgb(251, 178, 75)','rgb(255, 123, 128)'] if not dark else ['rgb(140, 232, 168)','rgb(255, 209, 108)','rgb(255, 146, 149)'])
   assert all(c in g for c,g in zip(expected,gradients[:3])),gradients
   colors.append(gradients)
  assert colors[0]!=colors[1]
  print(f'{width}px {reduced}: 0 green → 1 orange-red; 2+ red (uncapped count); 9→10 two reels, 150ms ease-in-out; history, restore and reduced motion passed',flush=True)
  page.close()
 browser.close()

