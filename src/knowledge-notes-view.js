/* Notebook UI and preview. All generated/user text is rendered as text nodes. */
(()=>{
'use strict';
const notes=window.StudyHubKnowledgeNotes;
if(!notes)return;
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
function button(label,action,cls='sh-note-action'){
 const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
}
function statusNode(){const s=el('p','sh-note-status');s.setAttribute('role','status');return s;}
function field(label,control){const node=el('label','sh-note-field');node.append(el('span','',label),control);return node;}
function fieldText(type,value,max){
 const f=el(type,type==='textarea'?'sh-note-textarea':'sh-note-input');f.value=value||'';f.maxLength=max;
 if(type==='textarea')f.rows=4;return f;
}
const bits=value=>value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const chip=(value)=>el('span','sh-note-chip',value);
const sourceLine=(p,label,text)=>{if(!text)return;p.append(el('strong','',label),el('p','sh-note-literal',text));};
function sourceDetails(source,followUps){
 const details=el('details','sh-note-sources');details.append(el('summary','',source.kind==='image'?'图片来源与识别说明':'题目、答案与追问 · 来源'));
 if(source.kind==='image'){
  sourceLine(details,'图片文件',source.fileName);
  sourceLine(details,'提醒',source.caution);return details;
 }
 sourceLine(details,'原题',source.question);sourceLine(details,'原题选项',source.options);sourceLine(details,source.answerLabel,source.answer);
 sourceLine(details,'题库原解析',source.explanation);sourceLine(details,'原资料提示',source.caution);
 for(const turn of followUps||[]){sourceLine(details,'我的追问',turn.question);sourceLine(details,'当时 AI 的回答 · 非题库原文',turn.answer);}
 return details;
}
function preview({source,args,followUps=[],origin='ai',active=()=>true}){
 const root=el('section','sh-note-preview');root.dataset.notePreview='true';
 root.setAttribute('aria-label','知识笔记草稿');
 const top=el('header','sh-note-draft-head');
 const title=el('div');title.append(el('strong','','知识笔记草稿'),el('small','',origin==='ai'?'AI 归纳 · 尚未保存':'手动笔记 · 尚未保存'));
 top.append(title,button('取消',()=>root.remove(),'sh-note-action sh-note-subtle'));
 const meta=el('div','sh-note-meta');meta.append(chip(source.subject),chip(source.chapterTitle));
 const titleField=fieldText('input',args?.title,64);titleField.placeholder='给知识点起个标题';
 const points=fieldText('textarea',args?.points.join('\n'),2165);points.placeholder='每行一个要点（最多 6 条）';
 const pitfalls=fieldText('textarea',args?.pitfalls.join('\n'),783);pitfalls.rows=2;pitfalls.placeholder='容易混淆、需要核实的内容';
 const noteStatus=statusNode(),actions=el('div','sh-note-actions');
 let attempted=null;
 const save=button('保存到知识笔记',async()=>{
  if(!active()||save.disabled)return;
  let record;
  try{
   const draft={title:titleField.value,points:bits(points.value),pitfalls:bits(pitfalls.value)};
   if(attempted&&JSON.stringify(notes.normalize(draft))!==JSON.stringify(attempted.draft))throw Error('上次保存结果尚未核验，请先核对知识笔记再另存改稿');
   record=attempted||notes.prepare(source,draft,followUps,origin);
  }catch(e){noteStatus.textContent=e.message;return;}
  attempted=record;save.disabled=true;noteStatus.textContent='正在保存并核对…';
  try{
   await notes.save(record);
   root.dataset.noteSaved='true';root.setAttribute('aria-label','已保存知识笔记');
   top.querySelector('small').textContent=origin==='ai'?'AI 归纳 · 已保存':'手动笔记 · 已保存';
   top.querySelector('button').textContent='收起';
   const receipt=el('div','sh-note-receipt');receipt.append(el('span','sh-note-success','✓ 已保存并核对'),el('strong','',record.draft.title));
   noteStatus.textContent='在「我的 → 知识笔记」查看。';
   root.replaceChildren(top,meta,receipt,noteStatus);
  }catch(e){save.disabled=false;noteStatus.textContent='未能确认保存：'+e.message;}
 },'sh-note-action sh-note-primary');
 actions.append(save);root.append(top,meta,field('标题',titleField),field('归纳要点',points),field('易混点 / 待核实',pitfalls),
  sourceDetails(source,followUps),actions,noteStatus);
 return root;
}
const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm3 5h6m-6 4h6M5 7H3m2 5H3m2 5H3"/></svg>';
let ocrLoader;
function loadOcr(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 if(!ocrLoader)ocrLoader=new Promise((resolve,reject)=>{
  const script=el('script');script.src=new URL('/study-hub/note-ocr-v601/tesseract.min.js',document.baseURI).href;
  const timer=setTimeout(()=>fail(),18000);
  function fail(){clearTimeout(timer);script.remove();ocrLoader=null;reject(Error('识别组件下载失败，可重试或手动录入'));}
  script.onload=()=>{clearTimeout(timer);if(window.Tesseract?.createWorker)resolve(window.Tesseract);else fail();};script.onerror=fail;
  document.head.append(script);
 });return ocrLoader;
}
async function recognizeImage(file,onStatus,signal){
 const api=await loadOcr();if(signal.aborted)throw Error('识别已停止');
 const base=new URL('/study-hub/note-ocr-v601/',document.baseURI);
 let worker,timer,abandon=false,rejectCancel;
 const abort=()=>{abandon=true;worker?.terminate().catch(()=>{});rejectCancel?.(Error('识别已停止'));};
 signal.addEventListener('abort',abort,{once:true});
 try{
  return await Promise.race([
   new Promise((_,reject)=>{rejectCancel=reject;}),
   new Promise((_,reject)=>{timer=setTimeout(()=>{abort();reject(Error('识别时间过长，可重试或手动录入'))},70000);}),
   (async()=>{
    worker=await api.createWorker('chi_sim',1,{workerPath:new URL('worker.min.js',base).href,langPath:base.href.replace(/\/$/,''),
     corePath:new URL('tesseract-core-lstm.wasm.js',base).href,workerBlobURL:false,cacheMethod:'none',
     logger:m=>{if(!signal.aborted)onStatus(m.status==='recognizing text'?'正在识别图片中的文字…':'正在加载本地中文识别组件…');}
    });
    if(abandon){await worker.terminate();throw Error('识别已停止');}
    const {data}=await worker.recognize(file);if(signal.aborted)throw Error('识别已停止');
    const text=String(data?.text||'').replace(/(?<=[\p{Script=Han}，。！？；：、])[ \t]+(?=[\p{Script=Han}，。！？；：、])/gu,'').trim();
    if(!text)throw Error('没有识别到文字，请换清晰一点的图，或手动录入');
    return text.slice(0,6000);
   })()
  ]);
 }finally{clearTimeout(timer);signal.removeEventListener('abort',abort);if(worker&&!abandon)await worker.terminate().catch(()=>{});}
}
async function preparedImage(file,image){
 const w=image.naturalWidth,h=image.naturalHeight,scale=Math.min(1,2000/Math.max(w,h),Math.sqrt(3200000/(w*h)));
 if(scale===1)return file;
 const canvas=el('canvas');canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('图片预处理不可用，请裁切原图再试');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
 return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('图片预处理失败，请裁切后重试')),'image/png'));
}
function choices(options){
 const s=el('select','sh-note-input');for(const [id,label] of options){const o=el('option','',label);o.value=id;s.append(o);}return s;
}
function imageEditor({destinations,close,onSaved,active}){
 const shell=el('section','sh-note-image-editor'),heading=el('header','sh-note-draft-head');
 heading.append(el('strong','','从图片收录'),button('关闭',close,'sh-note-action sh-note-subtle'));
 const explain=el('p','sh-note-muted','在本机识别简体中文，不上传图片。保存前请对照原图，核对错字、划掉的词和重点颜色。');
 const file=el('input','sh-note-file');file.type='file';file.accept='image/png,image/jpeg,image/webp';
 const image=el('img','sh-note-image');image.alt='待核对的原始图片';image.hidden=true;
 const sourceText=fieldText('textarea','',6000);sourceText.rows=7;sourceText.placeholder='识别出的文字会出现在这里，也可以自己录入';
 const titleField=fieldText('input','',64);titleField.placeholder='例如：级别管辖';
 const subject=choices([...destinations.keys()].map(x=>[x,x]));
 const chapter=choices([]);
 function refreshChapters(){
  const opts=[['unclassified','未分类'],...(destinations.get(subject.value)||[]).map(c=>[c.id,c.title])];
  chapter.replaceChildren(...opts.map(([id,label])=>{const i=el('option','',label);i.value=id;return i;}));
 }
 subject.onchange=refreshChapters;refreshChapters();
 const status=statusNode();let selected=null,url=null,task=null,attempted=null;
 function stop(){
  if(task){task.abort();task=null}
  if(url){URL.revokeObjectURL(url);url=null}
  selected=null;
 }
 shell.dispose=stop;
 async function choose(){
  stop();scan.disabled=true;save.disabled=true; image.removeAttribute('src');image.hidden=true;status.textContent='';attempted=null;
  const picked=file.files?.[0];if(!picked){scan.disabled=true;return;}
  if(!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size>10*1024*1024){file.value='';scan.disabled=true;status.textContent='请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。';return;}
  scan.disabled=true;save.disabled=true;
  const temp=URL.createObjectURL(picked);
  try{
   url=temp;image.src=url;await image.decode();
   if(url!==temp||!active())return;
   if(image.naturalWidth*image.naturalHeight>12000000)throw Error('图片尺寸太大，请裁出有文字的区域');
   selected=picked;image.hidden=false;scan.disabled=false;save.disabled=false;
   sourceText.value='';titleField.value='';
  }catch(e){if(url===temp){stop();image.hidden=true;scan.disabled=true;status.textContent=e.message||'图片无法读取';}}
 }
 file.onchange=choose;
 const scan=button('识别文字',async()=>{
  if(!selected||task||!active())return;
  const controller=new AbortController();task=controller;scan.disabled=true;save.disabled=true;status.textContent='正在准备本地识别…';
  try{
   if(!selected||controller.signal.aborted)return;
   const raster=await preparedImage(selected,image);
   if(controller.signal.aborted)return;
   const text=await recognizeImage(raster,msg=>{if(task===controller&&active())status.textContent=msg;},controller.signal);
   if(task!==controller||controller.signal.aborted||!active())return;
   sourceText.value=text;titleField.value=bits(text)[0]?.slice(0,64)||'';
   status.textContent='识别完成。请核对原图，划掉或存疑的文字可用〔已划掉〕或〔待核〕保留。';
  }catch(e){if(task===controller&&active())status.textContent=e.message;}
  finally{if(task===controller){task=null;scan.disabled=false;save.disabled=false;}}
 });
 scan.disabled=true;
 const save=button('保存图片笔记',async()=>{
  if(save.disabled||!active()||!selected)return;
  let record;
  try{
   const raw=sourceText.value.trim(),first=bits(raw)[0];
   if(!first)throw Error('请识别或录入文字后再保存');
   const source={kind:'image',subject:subject.value,chapterId:chapter.value,chapterTitle:chapter.selectedOptions[0].textContent,fileName:selected.name.slice(0,160),question:raw,
    caution:'以图片和你的校对为准；自动识别不验证颜色、删除线或表格关系。'};
   const args={title:titleField.value.trim()||first.slice(0,64),points:[first.slice(0,360)],pitfalls:[]};
   if(attempted&&(JSON.stringify(source)!==JSON.stringify(attempted.source)||args.title!==attempted.draft.title))throw Error('上次保存结果尚未核验，请先核对知识笔记');
   record=attempted||notes.prepare(source,args,[],'image');
  }catch(e){status.textContent=e.message;return;}
  attempted=record;save.disabled=true;scan.disabled=true;file.disabled=true;status.textContent='正在保存并核对…';
  try{const actual=await notes.save(record);if(active()){stop();onSaved(actual);}}catch(e){
   if(active()){save.disabled=false;scan.disabled=false;file.disabled=false;status.textContent='未能确认保存：'+e.message;}
  }
 },'sh-note-action sh-note-primary');
 save.disabled=true;
 const categories=el('div','sh-note-category-fields');categories.append(field('学科',subject),field('章节',chapter));
 const actions=el('div','sh-note-actions');actions.append(scan,save);
 shell.append(heading,explain,field('上传截图或照片',file),image,categories,field('标题',titleField),field('识别文字（可编辑）',sourceText),actions,status);
 return shell;
}
let currentMount=null;
function unmount(){if(currentMount){currentMount();currentMount=null;}}
function mount(app,{back,destinations,openSource}){
 unmount();let version=0,editor=null,disposed=false;
 const main=el('main','sh-notebook');app.replaceChildren(main);
 const header=el('header','sh-notebook-header');
 const returnButton=button('返回我的',back,'sh-note-action sh-note-back');
 returnButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><span>返回我的</span>';
 const title=el('h1','','知识笔记'),counter=el('span','sh-note-muted','仅在当前设备保存');
 header.append(returnButton,title,counter);
 const controls=el('div','sh-notebook-controls'),search=fieldText('input','',160);search.type='search';search.placeholder='搜索标题或要点';search.setAttribute('aria-label','搜索知识笔记');
 const space=el('div','sh-note-image-slot'),results=el('div','sh-note-results'),status=statusNode();
 const active=()=>!disposed&&main.isConnected;
 function closeEditor(){editor?.dispose();editor=null;space.replaceChildren();upload.setAttribute('aria-expanded','false');}
 const upload=button('从图片收录',()=>{
  if(editor){closeEditor();return;}
  editor=imageEditor({destinations,close:closeEditor,active:()=>active()&&!!editor,onSaved:async note=>{closeEditor();search.value='';status.textContent='✓ 已保存并核对';await refresh(note.id);}});
  space.append(editor);upload.setAttribute('aria-expanded','true');editor.querySelector('input[type=file]').focus({preventScroll:true});
 },'sh-note-action sh-note-primary');
 upload.setAttribute('aria-expanded','false');
 controls.append(search,upload);main.append(header,controls,space,status,results);
 currentMount=()=>{disposed=true;closeEditor();};
 function renderBook(all,focusId){
  const q=search.value.trim().normalize('NFKC').toLowerCase();
  const found=q?all.filter(n=>[n.draft.title,...n.draft.points,...n.draft.pitfalls,n.source.subject,n.source.chapterTitle,n.source.kind==='image'?n.source.question:''].join('\n').normalize('NFKC').toLowerCase().includes(q)):all;
  results.replaceChildren();
  if(!found.length){
   const empty=el('div','sh-note-empty');const book=el('span','sh-note-empty-icon');book.innerHTML=icon;
   empty.append(book,el('strong','',q?'没有找到相关笔记':'还没有知识笔记'),el('p','',q?'试试简短一点的关键词。':'答疑时点「整理成笔记」，也可以从图片收录。'));
   results.append(empty);return;
  }
  for(const group of notes.group(found)){
   const section=el('section','sh-note-group'),h=el('h2','',group.subject);
   section.append(h);results.append(section);
   for(const chapter of group.chapters){
    const folder=el('details','sh-note-folder');folder.open=!!q||group.chapters.length===1||chapter.notes.some(n=>n.id===focusId);
    const label=el('summary','');label.append(el('span','',chapter.title),el('small','',chapter.notes.length+' 则'));folder.append(label);section.append(folder);
    for(const n of chapter.notes){
     const card=el('details','sh-note-record');card.dataset.noteId=n.id;card.open=n.id===focusId;
     const row=el('summary','');row.append(el('strong','',n.draft.title),el('small','',n.origin==='image'?'图片文字':n.origin==='ai'?'AI 归纳':'手动笔记'));
     const body=el('div','sh-note-body');
     if(n.origin==='image')sourceLine(body,'图片转写文字',n.source.question);
     else{
      const points=el('ul');for(const x of n.draft.points)points.append(el('li','',x));body.append(points);
      if(n.draft.pitfalls.length){body.append(el('strong','','易混点 / 待核实'));const list=el('ul');for(const x of n.draft.pitfalls)list.append(el('li','',x));body.append(list);}
     }
     body.append(sourceDetails(n.source,n.followUps));
     const actions=el('div','sh-note-actions'),feedback=statusNode();
     if(n.source.questionId){
      const origin=button('回到原题',async()=>{origin.disabled=true;try{if(!await openSource(n.source))feedback.textContent='原题可能已移除，仍可在笔记中查看题目来源。';}catch(_){feedback.textContent='暂时无法打开原题，请重试。';}finally{origin.disabled=false;}});
      actions.append(origin);
     }
     const remove=button('删除笔记',()=>{
      if(actions.querySelector('.sh-note-delete-dialog'))return;
      const confirm=el('div','sh-note-delete-dialog');confirm.append(el('span','','确定删除这则笔记？'),
       button('保留',()=>confirm.remove()),button('确认删除',async e=>{
        e.currentTarget.disabled=true;try{await notes.remove(n.id);if(active()){status.textContent='已删除';await refresh();}}catch(err){feedback.textContent=err.message;}
       },'sh-note-action sh-note-danger'));actions.append(confirm);
     },'sh-note-action sh-note-subtle');actions.append(remove);
     body.append(actions,feedback);card.append(row,body);folder.append(card);
    }
   }
  }
  if(focusId){const target=[...results.querySelectorAll('[data-note-id]')].find(x=>x.dataset.noteId===focusId);target?.scrollIntoView({block:'nearest'});}
 }
 let current=[];
 async function refresh(focusId){
  const seq=++version;try{const all=await notes.list();if(!active()||seq!==version)return;current=all;counter.textContent=all.length+' 则笔记 · 仅在本机保存';renderBook(current,focusId);}
  catch(e){if(active()&&seq===version)status.textContent='笔记暂不可用：'+e.message;}
 }
 search.oninput=()=>renderBook(current);
 refresh();
}
window.StudyHubKnowledgeNotesView=Object.freeze({preview,mount,unmount});
})();
