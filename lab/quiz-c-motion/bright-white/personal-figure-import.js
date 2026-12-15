// Personal-use importer: no third-party question content is included in this repository.
// Source terms allow personal downloading/study, not redistribution. User triggers each download.
const personalFigureSources = [{"id":"2026-law","label":"2026国考·行政执法卷","count":10,"title":"2026年国家公务员录用考试《行测》题（行政执法卷网友回忆版）"},{"id":"2026-city","label":"2026国考·地市级","count":10,"title":"2026年国家公务员录用考试《行测》题（地市级网友回忆版）"},{"id":"2026-central","label":"2026国考·副省级","count":10,"title":"2026年国家公务员录用考试《行测》题（副省级网友回忆版）"},{"id":"2025-law","label":"2025国考·行政执法卷","count":10,"title":"2025年国家公务员录用考试《行测》题（行政执法卷网友回忆版）"},{"id":"2025-city","label":"2025国考·地市级","count":10,"title":"2025年国家公务员录用考试《行测》题（地市级网友回忆版）"},{"id":"2025-central","label":"2025国考·副省级","count":10,"title":"2025年国家公务员录用考试《行测》题（副省级网友回忆版）"},{"id":"2026-gd","label":"2026广东省考","count":5,"title":"2026年广东省公务员录用考试《行测》题（网友回忆版）"},{"id":"2025-js-a","label":"2025江苏省考·A类","count":9,"title":"2025年江苏省公务员录用考试《行测》题（A类）（网友回忆版）"}];
const personalFigureRaw='https://raw.githubusercontent.com/ERRRC/xingcezhenti/main/';
const personalFigureMedia=new Map();
let personalFigureQuestions=[],personalFigureLoaded=false,personalFigureBusy=false,personalFigureDb=null;
const personalFigurePath=s=>personalFigureRaw+ s.split('/').map(encodeURIComponent).join('/');
function personalFigurePlain(s){
    return s.replace(/<\s*\/?(?:p|div|br|li|tr)\b[^>]*>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#(\d+);/g,(_,n)=>Number(n)<=0x10ffff?String.fromCodePoint(Number(n)):'').replace(/\*\*/g,'').replace(/\n{3,}/g,'\n\n').trim();
}
function personalFigureBlocks(s){
    const blocks=[];let at=0;
    const addText=v=>{const text=personalFigurePlain(v);if(text)blocks.push({type:'text',text});};
    for(const m of s.matchAll(/<img\b[^>]*>/gi)){
        addText(s.slice(at,m.index));at=m.index+m[0].length;
        const src=m[0].match(/\bsrc=["']\.\.\/(90-图片\/(?:题目图|公式图)\/[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp|gif))["']/i);
        if(!src)throw Error('不支持的图片格式');
        const width=Number(m[0].match(/\bwidth=["'](\d+)/i)?.[1]),height=Number(m[0].match(/\bheight=["'](\d+)/i)?.[1]);
        blocks.push({type:'image',src:'personal-figure/'+src[1],alt:'原题配图',...(width>0&&height>0?{width,height}:{})});
    }
    addText(s.slice(at));return blocks;
}
function parsePersonalFigurePaper(md,paper){
    const result=[];
    for(const m of md.matchAll(/^#{2,3}\s+第\s+(\d+)\s+题[^\n]*?<sub>qid\s+(\d+)\s*·\s*图形推理<\/sub>\s*\n([\s\S]*?)(?=^#{2,3}\s|$(?![\s\S]))/gm)){
        try{
            const body=m[3],answer=body.match(/\*\*答案\*\*[：:]\s*([ABCD])(?:\s|$)/)?.[1];
            const first=body.search(/^-\s+\*\*A\*\*\./m),detailAt=body.indexOf('**官方解析**');
            if(!answer||first<0||detailAt<0)continue;
            const questionContent=personalFigureBlocks(body.slice(0,first));
            if(!questionContent.some(b=>b.type==='image'))continue;
            const detailContent=personalFigureBlocks(body.slice(detailAt+'**官方解析**'.length).replace(/\n---\s*$/,''));
            const detail=detailContent.filter(b=>b.type==='text').map(b=>b.text).join('\n');
            if(!detail)continue;
            const options=Object.fromEntries([...body.slice(first,detailAt).matchAll(/^-\s+\*\*([ABCD])\*\*\.\s*(.*?)\s*(?:✅)?\s*$/gm)].map(x=>[x[1],personalFigurePlain(x[2].replace(/✅/g,'')).trim()]));
            if(Object.keys(options).length!==4)continue;
            const optionAnalysis={};
            for(const k of 'ABCD'){
                // Extract only explanations explicitly attributed to this choice.
                const explicit=detail.match(new RegExp(k+'项[：:]?([^。；\\n]+[。；]?)'));
                optionAnalysis[k]=explicit?explicit[0]:(k===answer?'参考答案为本项；完整判断依据见详细解析。':'参考答案未选本项；来源没有单独说明本项的排除依据，详见详细解析。');
            }
            detailContent.push({type:'text',text:'来源：ERRRC/xingcezhenti · '+paper.title+' · 模块第'+m[1]+'题。第三方参考答案与解析，非官方公布原卷。仅供个人学习。'});
            result.push({id:'personal_figure_'+m[2],type:'single',homework:paper.label+'·图形推理',tags:['图形推理','回忆版真题'],question:questionContent.filter(b=>b.type==='text').map(b=>b.text).join('\n')||'请选择正确选项。',questionContent,options,answer,optionAnalysis,explanation:Object.entries(optionAnalysis).map(([k,v])=>k+'. '+v).join('\n'),detail,detailContent,sourceNote:paper.title+' · 模块第'+m[1]+'题',personalFigure:true});
        }catch(e){console.warn('跳过无法解析的图形题',m[2],e);}
    }
    return result;
}
function figureDB(){
    if(!personalFigureDb)personalFigureDb=new Promise((resolve,reject)=>{
        const req=indexedDB.open('studyhub_quiz_c_lab__studyhub_personal_figure_v1',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'id'});
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('本地题库数据库被占用'));
    }).catch(e=>{personalFigureDb=null;throw e;});
    return personalFigureDb;
}
async function figureRecords(){
    const db=await figureDB();return new Promise((resolve,reject)=>{const req=db.transaction('papers','readonly').objectStore('papers').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}
async function figurePut(record){
    const db=await figureDB();return new Promise((resolve,reject)=>{const tx=db.transaction('papers','readwrite');tx.objectStore('papers').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('本地存储失败'));});
}
async function loadPersonalFigureBank(force=false){
    if(personalFigureLoaded&&!force)return;
    const records=await figureRecords(),map=new Map();
    for(const r of records){
        for(const [key,blob] of Object.entries(r.images||{})){if(!personalFigureMedia.has(key)&&blob instanceof Blob)personalFigureMedia.set(key,URL.createObjectURL(blob));}
        for(const q of r.questions||[])if(!map.has(q.id))map.set(q.id,q);
    }
    personalFigureQuestions=[...map.values()];personalFigureLoaded=true;
}
function mergePersonalFigureBank(base){return [...base,...personalFigureQuestions];}
async function downloadFigureFile(url){
    const response=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined});
    if(!response.ok)throw Error('HTTP '+response.status);
    return response;
}
async function importPersonalFigurePaper(paper,status){
    const md=await (await downloadFigureFile(personalFigurePath('05-判断推理/'+paper.title+'.md'))).text();
    const questions=parsePersonalFigurePaper(md,paper);if(!questions.length)throw Error('来源格式发生变化，未导入');
    const images={},keys=[...new Set(questions.flatMap(q=>[...q.questionContent,...q.detailContent].filter(b=>b.type==='image').map(b=>b.src)))];
    let n=0;const failed=new Set();
    async function worker(){while(n<keys.length){const key=keys[n++];try{
        const blob=await (await downloadFigureFile(personalFigurePath(key.slice('personal-figure/'.length)))).blob();
        if(!blob.size||blob.size>12*1024*1024||!/^image\/(?:png|jpeg|webp|gif)$/.test(blob.type))throw Error('图片格式异常');
        images[key]=blob;
    }catch(e){failed.add(key);}status(paper.label+' · 图片 '+(Object.keys(images).length+failed.size)+'/'+keys.length);}}
    await Promise.all([worker(),worker(),worker()]);
    const valid=questions.filter(q=>[...q.questionContent,...q.detailContent].every(b=>b.type!=='image'||images[b.src]));
    if(!valid.length)throw Error('图片未下载完整，保留已有题库');
    const existing=(await figureRecords()).find(r=>r.id===paper.id);
    const all=new Map((existing?.questions||[]).map(q=>[q.id,q]));for(const q of valid)all.set(q.id,q);
    await figurePut({id:paper.id,questions:[...all.values()],images:{...(existing?.images||{}),...images}});
    return {count:valid.length,skipped:questions.length-valid.length};
}
async function importPersonalFigures(){
    if(personalFigureBusy)return;
    const papers=personalFigureSources.filter(p=>personalFigureSelected.has(p.id));
    if(!papers.length)return;
    personalFigureBusy=true;
    const status=s=>{const el=document.getElementById('personal-figure-status');if(el)el.textContent=s;};
    const btn=document.getElementById('personal-figure-import');if(btn)btn.disabled=true;const picker=document.getElementById('personal-figure-select');if(picker)picker.disabled=true;
    let count=0,skipped=0;const errors=[];
    try{
        for(const p of papers){status('正在下载 '+p.label);try{const r=await importPersonalFigurePaper(p,status);count+=r.count;skipped+=r.skipped;}catch(e){errors.push(p.label+'：'+e.message);}}
        await loadPersonalFigureBank(true);
        if(currentSubject==='行测'&&currentView==='home'&&SUBJECT_DATA['行测']){
            ALL_QUESTIONS.splice(0,ALL_QUESTIONS.length,...mergePersonalFigureBank(SUBJECT_DATA['行测']));render();
        }
        status('本次完整下载 '+count+' 题；本机共 '+personalFigureQuestions.length+' 道真题'+(skipped?'；跳过缺图 '+skipped+' 题':'')+(errors.length?'；失败 '+errors.join('；'):''));
    }catch(e){status('导入失败：'+e.message);}
    finally{personalFigureBusy=false;const b=document.getElementById('personal-figure-import');if(b)b.disabled=false;const picker=document.getElementById('personal-figure-select');if(picker)picker.disabled=false;syncFigurePicker();}
}
// FMV transfer: selection commits separately from display; strokes share one RAF clock.
const figurePaperIds=personalFigureSources.map(p=>p.id);
let personalFigureSelected=new Set(figurePaperIds),personalFigureDraft=null,personalFigureSheet=null;
const figurePickerCheck='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" aria-hidden="true"><path d="M4.2 12.5 Q6.7 14.6 9.1 18.1 Q13.8 11.2 20.5 5.2" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const figureLibraryIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="13" height="16" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M7 8h5m-5 4h5m-5 4h3M19 6v12m2-10v8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const figureDownloadIcon='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v3h14v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function figureSelectionSummary(ids){
    const papers=personalFigureSources.filter(p=>ids.has(p.id)),n=papers.length,total=papers.reduce((a,p)=>a+p.count,0);
    return {n,total,name:n===0?'请选择试卷':n===figurePaperIds.length?'全部试卷':n===1?papers[0].label:'已选 '+n+' 套试卷',meta:n?n+'套 · '+total+'题（去重前）':'可自由多选'};
}
function figureNextSelection(ids,action){
    if(action==='all')return ids.size===figurePaperIds.length?new Set():new Set(figurePaperIds);
    if(action==='clear')return new Set();
    if(action==='invert')return new Set(figurePaperIds.filter(id=>!ids.has(id)));
    const next=new Set(ids);if(figurePaperIds.includes(action)){if(next.has(action))next.delete(action);else next.add(action);}return next;
}
function figureRowState(id,ids){return id==='all'?(ids.size===figurePaperIds.length?'true':ids.size?'mixed':'false'):String(ids.has(id));}
// Measure actual SVG stroke length, then sample a common monotonic clock.
// The circle and row are not animated; only the check path is drawn or erased.
const figureCheckRuns=new Map();
let figureCheckFrame=0;
function clearFigureStroke(path){
    for(const key of ['stroke-dasharray','stroke-dashoffset','opacity'])path.style.removeProperty(key);
}
function stopFigureChecks(){
    if(figureCheckFrame)cancelAnimationFrame(figureCheckFrame);figureCheckFrame=0;
    for(const path of figureCheckRuns.keys())clearFigureStroke(path);figureCheckRuns.clear();
}
function paintFigureStroke(path,run,p){
    run.progress=p;path.style.strokeDasharray=run.length+' '+(run.length+6);
    path.style.strokeDashoffset=String(run.length*(1-p));path.style.opacity=p>.001?'1':'0';
}
function tickFigureChecks(now){
    figureCheckFrame=0;
    for(const [path,run] of figureCheckRuns){
        if(!path.isConnected){figureCheckRuns.delete(path);continue;}
        if(run.start===null)run.start=now;
        const t=Math.min(1,Math.max(0,(now-run.start)/run.duration)),s=t*t*(3-2*t);
        paintFigureStroke(path,run,run.from+(run.to-run.from)*s);
        if(t===1){figureCheckRuns.delete(path);clearFigureStroke(path);}
    }
    if(figureCheckRuns.size)figureCheckFrame=requestAnimationFrame(tickFigureChecks);
}
function animateFigureRow(row,state){
    const before=row.getAttribute('aria-checked'),path=row.querySelector('.pf-check path');
    if(before===state)return;
    const prior=path&&figureCheckRuns.get(path),from=prior?prior.progress:before==='true'?1:0,to=state==='true'?1:0;
    row.setAttribute('aria-checked',state);
    if(!path)return;
    figureCheckRuns.delete(path);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||typeof path.getTotalLength!=='function'||Math.abs(to-from)<.001){clearFigureStroke(path);return;}
    const length=path.getTotalLength();
    if(!Number.isFinite(length)||length<=0){clearFigureStroke(path);return;}
    const run={length,from,to,progress:from,start:null,duration:Math.max(80,(to?360:200)*Math.abs(to-from))};
    figureCheckRuns.set(path,run);paintFigureStroke(path,run,from);
    if(!figureCheckFrame)figureCheckFrame=requestAnimationFrame(tickFigureChecks);
}
function syncFigurePicker(){
    const b=document.getElementById('personal-figure-select'),label=figureSelectionSummary(personalFigureSelected);
    if(b){b.querySelector('.pf-trigger-name').textContent=label.name;b.querySelector('.pf-trigger-meta').textContent=label.meta;b.setAttribute('aria-expanded',String(!!personalFigureSheet));}
    const badge=document.getElementById('pf-selected-summary');if(badge)badge.textContent='已选 '+label.n+' 套';
    const download=document.getElementById('personal-figure-import');if(download)download.disabled=personalFigureBusy||!label.n;
}
function syncFigureDraft(){
    if(!personalFigureSheet||!personalFigureDraft)return;
    for(const row of personalFigureSheet.querySelectorAll('[data-paper]'))animateFigureRow(row,figureRowState(row.dataset.paper,personalFigureDraft));
    const s=figureSelectionSummary(personalFigureDraft);
    personalFigureSheet.querySelector('.pf-draft-count').textContent='已选 '+s.n+' 套 · '+s.total+' 题';
    personalFigureSheet.querySelector('[data-pf-confirm]').textContent=s.n?'确认选择（'+s.n+'套）':'确认选择';
}
function personalFigurePickerRow(id,index,ids){
    const all=id==='all',p=personalFigureSources.find(x=>x.id===id);
    const name=all?'全部试卷':p.label.replace(/^20\d{2}/,'');
    const meta=all?figurePaperIds.length+'套 · '+personalFigureSources.reduce((n,p)=>n+p.count,0)+'题（去重前）':p.count+'道图推 · 回忆版';
    return '<button type="button" role="checkbox" data-paper="'+id+'" aria-checked="'+figureRowState(id,ids)+'" class="pf-paper'+(all?' pf-all':'')+'" style="--pf-i:'+index+'"><span class="pf-paper-copy"><span class="pf-paper-name">'+name+'</span><span class="pf-paper-meta">'+meta+'</span></span><span class="pf-check">'+figurePickerCheck+'</span></button>';
}
function openPersonalFigurePicker(){
    if(personalFigureSheet||personalFigureBusy)return;
    personalFigureDraft=new Set(personalFigureSelected);
    const d=document.createElement('dialog');d.className='pf-sheet';d.id='personal-figure-sheet';d.setAttribute('aria-labelledby','pf-sheet-title');
    let index=0;const summary=figureSelectionSummary(personalFigureDraft);
    d.innerHTML='<div class="pf-handle" aria-hidden="true"></div><header class="pf-head"><div><div class="pf-kicker">图形推理 · 真题库</div><h2 id="pf-sheet-title">选择试卷</h2><p class="pf-subtitle">支持多选，下载后合并至本机题库</p></div><button type="button" class="pf-close" aria-label="关闭" data-pf-close>×</button></header><div class="pf-toolbar"><span class="pf-draft-count" role="status">已选 '+summary.n+' 套 · '+summary.total+' 题</span><div class="pf-tools"><button type="button" data-pf-action="invert">反选</button><button type="button" data-pf-action="clear">清空</button></div></div><div class="pf-scroll">'+personalFigurePickerRow('all',index++,personalFigureDraft)+[2026,2025].map(year=>'<section class="pf-year"><h3>'+year+' 年度 <span>国考 / 省考</span></h3>'+personalFigureSources.filter(p=>p.id.startsWith(year+'-')).map(p=>personalFigurePickerRow(p.id,index++,personalFigureDraft)).join('')+'</section>').join('')+'</div><footer class="pf-foot"><button type="button" class="pf-confirm" data-pf-confirm>确认选择'+(summary.n?'（'+summary.n+'套）':'')+'</button><span>回忆版 · 下载后仅保存在本机</span></footer>';
    document.body.append(d);personalFigureSheet=d;
    try{d.showModal();}catch(e){d.remove();personalFigureSheet=null;personalFigureDraft=null;return;}
    openRouteOverlay('personal-figure');syncFigurePicker();
    d.addEventListener('click',e=>{
        if(d.dataset.closing||d.dataset.requestedClose)return;
        const row=e.target.closest('[data-paper]'),action=e.target.closest('[data-pf-action]');
        if(row||action){personalFigureDraft=figureNextSelection(personalFigureDraft,row?row.dataset.paper:action.dataset.pfAction);syncFigureDraft();return;}
        if(e.target.closest('[data-pf-confirm]')){personalFigureSelected=new Set(personalFigureDraft);syncFigurePicker();requestPersonalFigureClose();return;}
        if(e.target===d||e.target.closest('[data-pf-close]'))requestPersonalFigureClose();
    });
    d.addEventListener('cancel',e=>{e.preventDefault();requestPersonalFigureClose();});
    d.querySelector('[data-pf-close]')?.focus({preventScroll:true});
}
function requestPersonalFigureClose(){
    const d=personalFigureSheet;if(!d||d.dataset.closing||d.dataset.requestedClose)return;
    d.dataset.requestedClose='true';
    if(history.state?.modal==='personal-figure')closeRouteOverlay('personal-figure');else dismissPersonalFigurePicker();
}
function dismissPersonalFigurePicker(instant=false){
    const d=personalFigureSheet;if(!d)return;
    if(d.dataset.closing&&!instant)return;
    const finish=()=>{if(personalFigureSheet!==d)return;stopFigureChecks();personalFigureDraft=null;personalFigureSheet=null;d.close();d.remove();syncFigurePicker();document.getElementById('personal-figure-select')?.focus({preventScroll:true});};
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches||!d.animate){finish();return;}
    d.dataset.closing='true';d.inert=true;
    const rows=[...d.querySelectorAll('.pf-paper')].filter(el=>{const r=el.getBoundingClientRect(),s=d.querySelector('.pf-scroll').getBoundingClientRect();return r.bottom>s.top&&r.top<s.bottom;}).reverse();
    const poses=rows.map(el=>{const cs=getComputedStyle(el);return [el,cs.opacity,cs.transform];});
    const step=Math.min(18,72/Math.max(1,rows.length-1)),hold=rows.length?100+(rows.length-1)*step:0;
    const animations=poses.map(([el,opacity,transform],i)=>{el.getAnimations().forEach(a=>a.cancel());return el.animate([{opacity,transform},{opacity:0,transform:'translateY(9px)'}],{duration:100,delay:i*step,fill:'both',easing:'ease-in'});});
    const cs=getComputedStyle(d),from=cs.transform;d.getAnimations().forEach(a=>a.cancel());
    animations.push(d.animate([{transform:from,opacity:1},{transform:from,opacity:1,offset:hold/(hold+145)},{transform:'translateY(24px)',opacity:0}],{duration:hold+145,fill:'both',easing:'linear'}));
    Promise.allSettled(animations.map(a=>a.finished)).then(finish);
}
function personalFigureImportHtml(){
    const label=figureSelectionSummary(personalFigureSelected);
    return '<div class="glass-card pf-import-card"><div class="pf-card-head"><span class="pf-library-icon">'+figureLibraryIcon+'</span><div class="pf-card-title"><h3>图推真题</h3><p>个人题库 · 近两年考试</p></div><span class="pf-selected-summary" id="pf-selected-summary">已选 '+label.n+' 套</span></div><div class="pf-local-stat"><strong>'+personalFigureQuestions.length+'</strong><span>道已保存至本机</span><span class="pf-local-label">仅个人学习</span></div><div class="pf-trigger-row"><button type="button" id="personal-figure-select" class="pf-trigger" aria-haspopup="dialog" aria-expanded="false" onclick="openPersonalFigurePicker()" '+(personalFigureBusy?'disabled':'')+'><span class="pf-paper-copy"><span class="pf-trigger-name">'+label.name+'</span><span class="pf-trigger-meta">'+label.meta+'</span></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="personal-figure-import" onclick="importPersonalFigures()" class="pf-download" '+(personalFigureBusy||!label.n?'disabled':'')+'>'+figureDownloadIcon+'<span>下载到本机</span></button></div><div id="personal-figure-status" role="status" class="pf-import-status"></div><div class="pf-source">回忆版 · 题源 <a href="https://github.com/ERRRC/xingcezhenti" target="_blank" rel="noopener">ERRRC/xingcezhenti</a></div></div>';
}
