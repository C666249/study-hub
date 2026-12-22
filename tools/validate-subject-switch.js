'use strict';
// Exercise the real home page with a controlled slow/failing bank, not mock UI.
const {createServer}=require('node:http'),{spawn}=require('node:child_process');
const {readFile,mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const assert=(ok,message)=>{if(!ok)throw Error(message)};
const bank='/study-hub/data/public-security-hukou.json';
const types={'.json':'application/json','.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff':'font/woff'};
async function validateSubjectSwitch(){
 const tmp=await mkdtemp(path.join(tmpdir(),'studyhub-subject-switch-'));
 let count=0,reply=false,split=false,mains=0,archives=0;const waiters=[];
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname);
   if(!name.startsWith('/study-hub/')||name.includes('..')){res.writeHead(404).end();return}
   if(name===bank){
    count++;
    if(reply===false)await new Promise(resolve=>waiters.push(resolve));
    if(reply===503){res.writeHead(503).end('unavailable');return}
   }
   if(split&&name.endsWith('/刑事诉讼法学.json'))mains++;
   if(split&&name.endsWith('/criminal-procedure-finals.json')){archives++;await new Promise(resolve=>waiters.push(resolve));}
   if(name==='/study-hub/__qa-tailwind.js'&&process.env.ANNOTATION_TAILWIND){
    res.writeHead(200,{'content-type':'application/javascript'}).end(await readFile(process.env.ANNOTATION_TAILWIND));return;
   }
   const file=path.join(root,name.slice('/study-hub/'.length)||'index.html');
   let body=await readFile(file);
   if(process.env.ANNOTATION_TAILWIND&&file===path.join(root,'index.html'))
    body=Buffer.from(body.toString().replace('https://cdn.tailwindcss.com','/study-hub/__qa-tailwind.js'));
   res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-pipe','--user-data-dir='+tmp,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const pending=new Map();let serial=0,buffer='';
 const abort=error=>{for(const {reject} of pending.values())reject(error);pending.clear()};
 chrome.on('error',abort);chrome.on('exit',()=>abort(Error('Chromium exited')));
 chrome.stdio[3].on('error',abort);chrome.stdio[4].on('error',abort);
 chrome.stdio[4].setEncoding('utf8').on('data',chunk=>{
  buffer+=chunk;let i;
  while((i=buffer.indexOf('\0'))>=0){
   const data=JSON.parse(buffer.slice(0,i));buffer=buffer.slice(i+1);
   const entry=pending.get(data.id);if(!entry)continue;pending.delete(data.id);
   if(data.error)entry.reject(Error(data.error.message));else entry.resolve(data.result);
  }
 });
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
  const id=++serial;pending.set(id,{resolve,reject});chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
 });
 const deadline=setTimeout(()=>{abort(Error('Subject-switch Chromium test timed out'));chrome.kill()},38000);
 const release=status=>{reply=status;for(const resolve of waiters.splice(0))resolve()};
 try{
  for(const [name,warm,reverse] of [['cold',false,false],['prefetch',true,false],['两份刑诉题库',false,true]]){
   count=0;reply=reverse?200:false;split=reverse;
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   const c=(method,args)=>send(method,args,sessionId);
   const ev=async expression=>{
    const r=await c('Runtime.evaluate',{expression,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
   };
   const until=async(fn,error)=>{for(let i=0;i<100;i++){if(await fn())return;await sleep(35)}throw Error(name+': '+error)};
   await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
   await c('Emulation.setTouchEmulationEnabled',{enabled:true});
   await c('Page.enable',{});
   await c('Network.enable',{});
   await c('Network.setBlockedURLs',{urls:['https://*']});
   await c('Page.addScriptToEvaluateOnNewDocument',{source:
    'localStorage.setItem("studyhub_last_subject",'+JSON.stringify(reverse?'治安管理学':'管理学')+');Object.defineProperty(navigator,"connection",{configurable:true,value:{saveData:'+(!warm)+',effectiveType:"4g"}});'});
   await c('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/study-hub/'});
   const state=()=>ev(`typeof currentSubject!=='string'?null:({
    current:currentSubject,wanted:requestedSubject,pressed:document.querySelector('.subject-pill[aria-pressed=true]')?.dataset.subject,
    loading:document.querySelector('#app .subject-wait h1')?.textContent,ready:ALL_QUESTIONS.length,
    oldExercises:!!document.querySelector('#app [onclick*="startPractice"]'),
    status:document.querySelector('#subject-load-status')?.textContent,anim:!!hubPageAnimation
   })`);
   const security='治安管理学',mgmt='管理学';
   const click=(subject)=>ev(`[...document.querySelectorAll('.subject-pill')].find(b=>b.dataset.subject===${JSON.stringify(subject)}).click()`);
   await until(async()=>{const x=await state().catch(()=>null);return x&&!x.wanted&&x.ready>0},'starting subject did not load');
   await ev('Object.defineProperty(navigator,"connection",{configurable:true,value:{saveData:'+(!warm)+',effectiveType:"4g"}})');
   if(reverse){
    const criminal='刑事诉讼法学';
    if((await state()).current!==security)await click(security);
    await until(async()=>{const x=await state();return x?.current===security&&x.ready===449},'security starting content missing');
    await click(criminal);
    const pending=await state();
    assert(pending.pressed===criminal&&pending.loading===criminal&&!pending.oldExercises,'criminal pending must replace the security suites immediately');
    await until(()=>mains===1&&archives===1,'criminal parts were not requested in parallel');
    const partial=await state();
    assert(partial.current===security&&partial.loading===criminal&&!partial.oldExercises,'one part must not commit or reveal the old suites');
    release(200);
    await until(async()=>{const x=await state();return x?.current===criminal&&x.ready===1190&&!x.loading&&x.pressed===criminal},'both criminal sources did not land together');
    assert(await ev(`(() => {
      const list=document.querySelector('#hub-home-normal');
      const frames=list.getAnimations()[0]?.effect.getKeyframes();
      return document.querySelector('#app h1').textContent==='刑事诉讼法学'&&frames?.[0]?.opacity==='0.25'&&!document.querySelector('#app').style.maskImage;
    })()`),'ready list should fade in after a cold load');
    await until(()=>ev('!document.querySelector("#hub-home-normal").getAnimations().length'),'subject fade did not finish');
    // Answer the actual question from the reported screenshot. Annotation
    // state is separate from grading and from the stored answer characters.
    await ev(`startPractice({searchIds:'wen2026-154,wen2026-170',startId:'wen2026-154'})`);
    assert(await ev(`document.getElementById('quiz-annotation-eye').hidden&&!document.querySelector('.quiz-annotation-target')`),'annotation leaked before the answer');
    await ev(`[...document.querySelectorAll('.quiz-c-option')].find(b=>b.querySelector('.quiz-c-letter').textContent==='B').click()`);
    assert(await ev(`(()=>{
      const root=document.querySelector('#quiz-question-card');
      const spans=[...root.querySelectorAll('.quiz-annotation-target')].map(s=>s.textContent);
      return spans.length===3&&spans.includes('检察院')&&spans.includes('民事连带赔偿责任')&&
        root.querySelector('[onclick*="wen2026-154"][onclick*="D"]').parentElement.querySelector('.quiz-annotation-correct').textContent.includes('公安机关')&&
        document.querySelector('.quiz-answer-comparison dd:last-child').textContent==='B'&&
        document.querySelector('.quiz-c-option.border-green-500 .quiz-c-letter').textContent==='B'&&
        !document.getElementById('quiz-annotation-eye').hidden;
    })()`),'screenshot question did not show A/C/D corrections with original B grading');
    const font=await c('Runtime.evaluate',{expression:"document.fonts.load('14px \"StudyHub Annotation Kai\"','执行机关').then(fs=>fs.length>0&&fs.every(f=>f.status==='loaded'))",awaitPromise:true,returnByValue:true});
    assert(font.result.value===true,'self-hosted handwritten note font failed to load');
    assert(await ev(`getComputedStyle(document.querySelector('.quiz-annotation-correct')).fontFamily.includes('StudyHub Annotation Kai')`),'note did not use handwriting font');
    await sleep(530);
    if(process.env.ANNOTATION_TAILWIND)assert(await ev(`(()=>{
      const eye=document.getElementById('quiz-annotation-eye').getBoundingClientRect(),dock=document.getElementById('quiz-c-dock').getBoundingClientRect();
      return eye.right<=dock.right&&eye.bottom<dock.top&&eye.top>0&&eye.right<=innerWidth;
    })()`),'eye was not above the right edge of navigation');
    if(process.env.ANNOTATION_CAPTURE_DIR){
      const {writeFile}=require('node:fs/promises');
      await writeFile(path.join(process.env.ANNOTATION_CAPTURE_DIR,'annotation-visible.png'),Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await ev('document.getElementById("quiz-annotation-eye").click()');
    assert(await ev(`document.getElementById('quiz-annotation-eye').getAttribute('aria-pressed')==='false'&&
      document.querySelector('#quiz-question-card').dataset.annotationVisible==='false'&&
      [...document.querySelectorAll('.quiz-annotation-note')].every(n=>n.inert)`),'eye did not turn off annotation layer');
    await sleep(310);
    assert(await ev(`[...document.querySelectorAll('.quiz-annotation-glyph,.quiz-annotation-note')].every(n=>+getComputedStyle(n).opacity===0)&&
       +getComputedStyle(document.querySelector('.eye-slash')).opacity===1&&
       document.querySelector('.quiz-c-option.border-green-500 .quiz-c-letter').textContent==='B'`),'hide did not fade independently from grading');
    if(process.env.ANNOTATION_CAPTURE_DIR){
      const {writeFile}=require('node:fs/promises');
      await writeFile(path.join(process.env.ANNOTATION_CAPTURE_DIR,'annotation-hidden.png'),Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await ev('document.getElementById("quiz-annotation-eye").click()');
    await until(()=>ev(`+getComputedStyle(document.querySelector('.quiz-annotation-glyph')).opacity===1`),'annotation did not restore');
    await c('Emulation.setDeviceMetricsOverride',{width:320,height:720,deviceScaleFactor:2,mobile:true});
    await until(()=>ev(`document.querySelectorAll('.quiz-annotation-glyph').length>=3&&document.documentElement.scrollWidth<=innerWidth+1`),'narrow resize lost annotations or overflowed');
    await c('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
    await ev('nextQuestion()');assert(await ev('document.getElementById("quiz-annotation-eye").hidden'),'old annotation button leaked to next unanswered question');
    await ev(`[...document.querySelectorAll('.quiz-c-option')].find(b=>b.querySelector('.quiz-c-letter').textContent==='C').click()`);
    assert(await ev(`document.querySelector('.quiz-c-option.border-green-500 .quiz-annotation-target').textContent==='应及时释放或变更'&&getCorrectCount()===2`),'negative question must annotate false proposition while grading C as correct');
    await ev('goBack()');await until(()=>ev('currentView==="home"'),'annotation drill returned incorrectly');
    await ev(`startPractice({searchIds:'wen2026-152',startId:'wen2026-152'})`);
    await ev(`document.querySelector('[data-multi-key="A"]').click();document.querySelector('[data-multi-key="C"]').click();document.getElementById('quiz-multi-confirm').click()`);
    await sleep(300);
    assert(await ev(`(()=>{
      const red=document.querySelector('.quiz-c-option.bg-red-50[data-multi-key="A"]');
      const target=red?.querySelector('.quiz-annotation-target'),stroke=red?.querySelector('.quiz-annotation-glyph path');
      const green=document.querySelector('.quiz-c-option.bg-green-50[data-multi-key="C"]');
      return target?.textContent==='法院'&&getComputedStyle(target).color==='rgb(255, 244, 170)'&&getComputedStyle(stroke).stroke==='rgb(255, 244, 170)'&&
        getComputedStyle(target).backgroundColor==='rgba(0, 0, 0, 0)'&&!!green&&
        document.querySelector('.quiz-answer-comparison dd:last-child').textContent==='CD';
    })()`),'multi-select incorrect red card must use yellow annotation without changing grading or adding an opaque backing');
    if(process.env.ANNOTATION_CAPTURE_DIR){
      const {writeFile}=require('node:fs/promises');
      await writeFile(path.join(process.env.ANNOTATION_CAPTURE_DIR,'annotation-red-card.png'),Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    await ev('goBack()');await until(()=>ev('currentView==="home"'),'multiple annotation drill returned incorrectly');
    console.log('Option annotation: exact A/C/D spans, original scoring, eye fade/reverse, negative question and yellow pen on wrong multichoice card verified');

    await click(security);
    assert(await ev(`(() => {
      const list=document.querySelector('#hub-home-normal');
      const frames=list.getAnimations()[0]?.effect.getKeyframes();
      const outgoing=document.querySelector('[data-subject-outgoing]>[inert]');
      return frames?.[0]?.transform.startsWith('translateX(')&&!!outgoing&&outgoing.getAnimations()[0]?.effect.getKeyframes()[1].transform.startsWith('translateX(-');
    })()`),'cached subject should push in from one side while the previous list moves out opposite');
    await until(()=>ev('!document.querySelector("[data-subject-outgoing]")'),'old subject layer was not removed');
    await click(criminal);
    assert(await ev(`document.querySelector('#hub-home-normal').getAnimations()[0]?.effect.getKeyframes()[0].transform.startsWith('translateX(-')`),'reverse switch did not reverse direction');
    for(const tab of ['knowledge','mine']){
     await ev(`document.getElementById('hub-'+${JSON.stringify(tab)}).click()`);
     assert(await ev('document.querySelector("#app").style.maskImage.includes("135deg")'),'bottom '+tab+' lost its original diagonal sweep');
     await until(()=>ev('!document.querySelector("#app").style.maskImage'),'bottom transition did not settle');
    }
    await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await ev('document.getElementById("hub-home").click()');
    await until(()=>ev('currentView==="home"'),'reduced-motion navigation did not switch');
    assert(await ev('!document.querySelector("#app").style.maskImage'),'bottom transition failed to honor reduced motion');
    await click(security);
    assert(await ev(`!document.querySelector('[data-subject-outgoing]')&&!document.querySelector('#hub-home-normal').getAnimations().length`),'subject push failed to honor reduced motion');
    await send('Target.closeTarget',{targetId});
    console.log('Home subject switch security → criminal: 1190 loaded; cold fade, cached push in both directions, original bottom diagonal, and reduced motion verified');
    continue;
   }
   if((await state()).current!==mgmt)await click(mgmt);
   await until(async()=>{const x=await state();return x?.current===mgmt&&x.ready>=400},'management did not load');

   if(!warm){
    const source=require('./management-pdf-answer-audit.json').questions.map(([id,answer])=>({id,answer}));
    assert(await ev(`(()=>{
      const expected=${JSON.stringify(source)}, saved={questionList,userAnswers,currentQuestionIndex};
      try {
        questionList=[...ALL_QUESTIONS];userAnswers=Object.fromEntries(expected.map(({id,answer})=>[id,answer]));
        for(let i=0;i<expected.length;i++){
          currentQuestionIndex=i;const {id,answer}=expected[i],q=questionList[i];
          if(q.id!==id||getCorrectCount()!==expected.length)return false;
          const t=document.createElement('template');t.innerHTML=renderQuiz();
          const comparison=t.content.querySelector('.quiz-answer-comparison');
          const options=[...t.content.querySelectorAll('.quiz-c-option')];
          const greens=options.filter(b=>b.classList.contains('border-green-500')).map(b=>b.querySelector('.quiz-c-letter').textContent).join('');
          const marks=[...t.content.querySelectorAll('.study-option.study-right .study-letter')].map(b=>b.textContent).join('');
          const reasons=[...t.content.querySelectorAll('.study-option .study-reason')];
          if(comparison?.querySelectorAll('dd')[1]?.textContent!==answer ||
             !comparison.querySelector('dd').classList.contains('is-correct') || greens!==answer || marks!==answer ||
             options.length!==Object.keys(q.options).length || reasons.length!==options.length ||
             reasons.some(r=>!r.textContent.trim()))return false;
        }
        return true;
      }finally{questionList=saved.questionList;userAnswers=saved.userAnswers;currentQuestionIndex=saved.currentQuestionIndex;}
    })()`),'renderQuiz did not display source key and corresponding green/analysis marks for all 425');
    // Synthetic old key and legacy-identity records. No real user data.
    assert(await ev(`(()=>{
      const id='mgmt2026-ch7-single-9',legacy='mgmt2026-ch13-single-12',other='mgmt2026-ch1-single-1';
      localStorage.removeItem('studyhub_management_pdf_keys_20261222');
      localStorage.setItem(STORAGE_KEY,JSON.stringify({[id]:'A',[legacy]:'C',[other]:'B'}));
      localStorage.setItem(WRONG_KEY,JSON.stringify([id,legacy,other]));
      localStorage.setItem(FAVORITES_KEY,JSON.stringify([legacy,other]));
      const original=localStorage.getItem(STORAGE_KEY);reconcileManagementPdfKeys();
      const wrong=getWrongQuestions(),fav=getFavorites();
      saveWrongQuestions(wrong);saveFavorites(fav);
      const ok=localStorage.getItem(STORAGE_KEY)===original&&!wrong.includes(id)&&wrong.includes(other)&&
        !wrong.includes(legacy)&&!fav.includes(legacy)&&fav.includes(other)&&
        JSON.parse(localStorage.getItem(WRONG_KEY)).includes(legacy)&&JSON.parse(localStorage.getItem(FAVORITES_KEY)).includes(legacy)&&
        !!ALL_QUESTIONS.find(q=>q.id===legacy+'-pdf')&&!ALL_QUESTIONS.find(q=>q.id===legacy);
      [STORAGE_KEY,WRONG_KEY,FAVORITES_KEY].forEach(k=>localStorage.removeItem(k));return ok;
    })()`),'source correction mixed historical answers or failed to reclassify earlier grading');
    await ev(`startPractice({searchIds:'mgmt2026-ch7-single-9',startId:'mgmt2026-ch7-single-9'})`);
    await ev(`[...document.querySelectorAll('.quiz-c-option')].find(b=>b.querySelector('.quiz-c-letter').textContent==='A').click()`);
    assert(await ev(`document.querySelector('.quiz-answer-comparison dd').classList.contains('is-correct')&&
      document.querySelector('.quiz-answer-comparison dd:last-child').textContent==='A'&&
      document.querySelector('.quiz-c-option.border-green-500 .quiz-c-letter').textContent==='A'&&
      JSON.parse(localStorage.getItem(STORAGE_KEY))['mgmt2026-ch7-single-9']==='A'&&
      !getWrongQuestions().includes('mgmt2026-ch7-single-9')`),'actual click on screenshot A did not grade and save as correct');
    assert(await ev(`document.querySelector('.quiz-dispute-toast')?.textContent==='⚠️有争议'&&
      document.querySelector('#quiz-answer-feedback .study-dispute').previousElementSibling.classList.contains('study-c-detail')`),'dispute warning or final analysis placement missing');
    if(process.env.MGMT_CAPTURE_DIR){
      const {writeFile}=require('node:fs/promises');
      await writeFile(path.join(process.env.MGMT_CAPTURE_DIR,'management-dispute-toast.png'),Buffer.from((await c('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    const beforeDisputeScroll=await ev('window.scrollY');
    await ev("document.querySelector('.quiz-dispute-toast').click()");
    await until(()=>ev(`window.scrollY>${beforeDisputeScroll}&&document.querySelector('#quiz-answer-feedback .study-dispute').getBoundingClientRect().top < innerHeight-60`),'warning click did not scroll to dispute');
    await until(()=>ev("!document.querySelector('.quiz-dispute-toast')"),'clicked warning did not disappear');
    await ev('goBack()');
    await until(()=>ev('currentView==="home"'),'management source drill back failed');
    // A different disputed question times out without moving the page.
    await ev(`startPractice({searchIds:'mgmt2026-ch7-single-2'})`);
    await ev(`[...document.querySelectorAll('.quiz-c-option')].find(b=>b.querySelector('.quiz-c-letter').textContent==='A').click()`);
    assert(await ev("!!document.querySelector('.quiz-dispute-toast:not(.is-leaving)')"),'second disputed question warning missing');
    const autoScroll=await ev('window.scrollY');
    await sleep(1000);
    assert(await ev("!!document.querySelector('.quiz-dispute-toast:not(.is-leaving)')"),'warning left before its 1.5s dwell');
    await until(()=>ev("!!document.querySelector('.quiz-dispute-toast.is-leaving')"),'warning did not start fading');
    await until(()=>ev("!document.querySelector('.quiz-dispute-toast')"),'warning did not finish fade');
    assert(await ev('window.scrollY')===autoScroll,'unattended warning triggered scroll');
    await ev('goBack()');await until(()=>ev('currentView==="home"'),'second disputed drill back failed');
    await ev(`startPractice({searchIds:'mgmt2026-ch13-multiple-7-pdf'})`);
    await ev(`document.querySelector('[data-multi-key="B"]').click();document.querySelector('[data-multi-key="C"]').click();document.getElementById('quiz-multi-confirm').click()`);
    assert(await ev(`document.querySelector('.quiz-answer-comparison dd').classList.contains('is-correct')&&
      document.querySelector('.quiz-answer-comparison dd:last-child').textContent==='BC'`),'actual multi-select BC did not grade as correct');
    assert(await ev("!document.querySelector('.quiz-dispute-toast')"),'normal question wrongly emitted dispute warning');

    await ev('goBack()');await until(()=>ev('currentView==="home"'),'management second drill back failed');
    await ev('[STORAGE_KEY,WRONG_KEY,FAVORITES_KEY].forEach(k=>localStorage.removeItem(k));render({subjectCommit:true})');
    console.log('Management PDF: all 425 actual quiz renderings and source-key marks, real single/multi clicks, historical data isolation verified');
   }
   if(warm){await until(()=>count===1,'adjacent bank did not prefetch');}
   else assert(count===0,'Save-Data must not prefetch');
   await click(security);
   const selected=await state();
   assert(selected.pressed===security&&selected.loading===security&&!selected.oldExercises,'new capsule must not expose old exercises during fetch');
   await until(()=>count===1,'no requested bank load');
   if(!warm){
    await click(mgmt);
    const back=await state();
    assert(back.current===mgmt&&back.pressed===mgmt&&!back.loading&&back.oldExercises,'back to cached subject did not restore exercises');
    await click(security);
    assert((await state()).loading===security&&count===1,'same in-flight load was not reused');
    release(503);
    await until(async()=>{const x=await state();return x?.status?.includes('加载失败')&&x.pressed===mgmt&&x.oldExercises},'failed load did not restore management / retry hint');
    await click(security);
    await until(()=>count===2,'failed load was not retried');
    await until(async()=>!!(await state()).status?.includes('加载失败'),'retry still failed fixture');
    reply=200;
    await click(security);
   }else{
    await click(mgmt);release(200);
    await until(()=>ev('!!SUBJECT_DATA["治安管理学"]'),'superseded download did not populate the cache');
    const superseded=await state();
    assert(superseded.current===mgmt&&superseded.pressed===mgmt&&superseded.oldExercises,'late result overwrote the newer choice');
    await click(security);
   }
   await until(async()=>{const x=await state();return x?.current===security&&x.ready>=440&&!x.loading&&x.pressed===security},'security bank failed to replace body');
   assert(!(await state()).anim,'a second full panel transition played after the wait');
   const loads=count;
   const align=()=>ev(`(()=>{
    const picked=document.querySelector('.subject-pill[aria-pressed=true]');
    const box=picked?.getBoundingClientRect(),thumb=document.querySelector('#subject-thumb').getBoundingClientRect();
    return picked?.dataset.subject===currentSubject&&!!box&&Math.abs(thumb.left-box.left)<1.5&&Math.abs(thumb.width-box.width)<1.5;
   })()`);
   await until(align,'highlight did not reach the visible subject');
   const retarget=async subject=>ev(`(()=>{
    const tab=[...document.querySelectorAll('.subject-pill')].find(b=>b.dataset.subject===${JSON.stringify(subject)});
    tab.click();
    // Simulate loss of the animation driver at the paint boundary (e.g. a canceled transition).
    if(typeof subjectFrame!=='undefined')cancelAnimationFrame(subjectFrame);
    document.querySelector('#subject-thumb').getAnimations().forEach(a=>a.cancel());
   })()`);
   await retarget(mgmt);
   assert(await align(),'canceling the animation stranded the capsule on the previous tab');
   await retarget(security);
   assert(await align(),'rapid reverse with interrupted animation did not settle on the final tab');
   await ev(`(()=>{
    for (const tab of document.querySelectorAll('.subject-pill'))
     tab.setAttribute('aria-pressed',String(tab.dataset.subject==='刑事诉讼法学'));
    document.querySelector('#subject-thumb').style.transform='translate(0,0)';
    window.dispatchEvent(new Event('pageshow'));
   })()`);
   assert(await align(),'restoring the browser view did not reconcile indicator, label and body');
   const cached=await state();
   assert(cached.current===security&&cached.ready>=440&&!cached.loading&&count===loads,'warm revisit showed loading or re-downloaded');
   if(warm){
    const before=await ev('[...document.querySelectorAll(".subject-pill")].map(b=>b.dataset.subject)');
    await ev(`document.querySelector('.subject-pill[aria-pressed=true]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',altKey:true,bubbles:true,cancelable:true}));0`);
    const after=await ev('[...document.querySelectorAll(".subject-pill")].map(b=>b.dataset.subject)');
    assert(after.indexOf(security)===before.indexOf(security)+1,'keyboard reordering no longer works');
    await until(align,'capsule lost alignment with the moved tab');
    await c('Emulation.setDeviceMetricsOverride',{width:320,height:720,deviceScaleFactor:2,mobile:true});
    await until(align,'capsule did not reconcile after the rail resized');
   }
   if(!warm){
    // Real home entry and route history with two distinct subject records.
    await ev(`(()=>{const id=ALL_QUESTIONS[0].id;
      for(const [k,v] of [['studyhub_progress_', {[id]:'A'}],['studyhub_wrong_', [id]],['studyhub_fav_', [id]]])
       localStorage.setItem(k+currentSubject,JSON.stringify(v));
     })()`);
    await click(mgmt);
    await until(async()=>{const x=await state();return x?.current===mgmt&&x.ready>=400},'management reset fixture failed');
    const fixture=await ev(`(()=>{const id=ALL_QUESTIONS[0].id;
      localStorage.setItem(STORAGE_KEY,JSON.stringify({[id]:'A'}));
      localStorage.setItem(WRONG_KEY,JSON.stringify([id]));
      localStorage.setItem(FAVORITES_KEY,JSON.stringify([id]));
      localStorage.setItem('studyhub_test_unrelated','keep');
      const keys=[STORAGE_KEY,WRONG_KEY,FAVORITES_KEY,'studyhub_progress_治安管理学','studyhub_wrong_治安管理学','studyhub_fav_治安管理学','studyhub_test_unrelated'];
      render({subjectCommit:true});return Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
    })()`);
    const progressKey='studyhub_progress_管理学';
    const openReset=()=>ev('document.querySelector("#subject-progress-reset").click()');
    const closeReset=()=>until(()=>ev('!document.querySelector("#subject-reset-dialog")&&!history.state.modal'),'reset modal not dismissed');
    await ev('startPractice({shuffle:false})');
    assert(await ev('currentQuestionIndex===1'),'fixture should resume after answered first question');
    await ev('goBack()');
    await until(()=>ev('currentView==="home"'),'quiz back to home failed');
    await openReset();
    assert(await ev('document.querySelector("#subject-reset-dialog[open] #subject-reset-description").textContent.includes("管理学")'),'confirmation did not name current subject');
    await ev('document.querySelector("[data-reset-cancel]").click()');
    await closeReset();
    assert(await ev('localStorage.getItem('+JSON.stringify(progressKey)+')')===fixture[progressKey],'cancel modified progress');
    await openReset();await ev('history.back()');await closeReset();
    assert(await ev('localStorage.getItem('+JSON.stringify(progressKey)+')')===fixture[progressKey],'system back modified progress');
    await openReset();
    // Simulate a new tab selection while the confirmation is present.
    await click(security);
    await ev('document.querySelector("[data-reset-confirm]")?.click()');
    await closeReset();
    assert(await ev('localStorage.getItem('+JSON.stringify(progressKey)+')')===fixture[progressKey],'stale reset removed a subject');
    await click(mgmt);await until(()=>ev('currentSubject==="管理学"&&!requestedSubject'),'could not return to management');
    await openReset();
    await ev('document.querySelector("[data-reset-confirm]").click()');
    await closeReset();
    for(const [key,value] of Object.entries(fixture)){
      assert(await ev('localStorage.getItem('+JSON.stringify(key)+')')===(key===progressKey?null:value),'reset changed wrong key: '+key);
    }
    assert(await ev(`document.querySelector('#subject-progress-reset').disabled&&document.querySelector('#subject-progress-reset-status').textContent.includes('已重置')`),'zero progress was not reflected in footer');
    assert(await ev(`[...routeSnapshots.values()].filter(s=>s.subject==='管理学').every(s=>!Object.keys(s.userAnswers).length)`),'stale management answers remain in route history');
    await ev('startPractice({shuffle:false})');
    assert(await ev('currentQuestionIndex===0&&!Object.values(userAnswers).some(Boolean)'),'new practice did not start from first unanswered question');
    console.log('Reset management: cancel, Back, stale target guard, exact localStorage scope, historical snapshots and first-question restart verified');
   }
   await send('Target.closeTarget',{targetId});
   console.log('Home subject switch '+name+': selections, exercises, loading, retry, cache and actual capsule position verified ('+count+' security requests)');
  }
 }finally{
  clearTimeout(deadline);release(503);chrome.kill();server.close();
  await rm(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:50});
 }
}
module.exports=validateSubjectSwitch;
if(require.main===module)validateSubjectSwitch().catch(e=>{console.error(e.message);process.exitCode=1});
