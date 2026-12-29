/* Notebook UI. Rich text uses the shared inert DOM renderer, while sources stay literal. */
(()=>{
'use strict';
const notes=window.StudyHubKnowledgeNotes;
if(!notes)return;
const el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node;};
function button(label,action,cls='sh-note-action'){
 const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
}
function statusNode(){const s=el('p','sh-note-status');s.setAttribute('role','status');return s;}
function well(control,icon){
 const wrap=el('span','sh-note-well');if(icon)wrap.innerHTML=noteIcon(icon);wrap.append(control);return wrap;
}
function field(label,control){const node=el('label','sh-note-field');node.append(el('span','',label),well(control));return node;}
function fieldText(type,value,max){
 const f=el(type,type==='textarea'?'sh-note-textarea':'sh-note-input');f.value=value||'';f.maxLength=max;
 if(type==='textarea')f.rows=4;return f;
}
const bits=value=>value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const chip=(value)=>el('span','sh-note-chip',value);
const sourceLine=(p,label,text)=>{if(!text)return;p.append(el('strong','',label),el('p','sh-note-literal',text));};
// Measured disclosure drawer, with stable geometry and retargeting on
// interrupted toggles. Uses the FMV cascade timing from choiceDrawer below.
function disclosure(box,label,inner,initial=false){
 const summary=el('summary','sh-note-disclosure-label'),glyph=el('span','sh-note-disclosure-chevron');
 glyph.innerHTML=noteIcon('chevron');summary.append(glyph,label);
 const shell=el('div','sh-note-disclosure-shell');shell.append(inner);box.replaceChildren(summary,shell);
 box.open=initial;box.dataset.expanded=String(initial);shell.inert=!initial;
 let intent=initial,epoch=0,runs=[];
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function settle(open,token){
  if(token!==epoch)return;runs.forEach(a=>a.cancel());runs=[];shell.style.height='';shell.style.overflow='';
  box.open=open;box.dataset.expanded=String(open);shell.inert=!open;
 }
 function change(open){
  const token=++epoch,from=box.open?shell.getBoundingClientRect().height:0;
  const rows=[...inner.children],states=new Map(rows.map(row=>{const style=getComputedStyle(row);return [row,{opacity:box.open?style.opacity:0,transform:box.open?style.transform:'translateY(-5px)'}];}));
  runs.forEach(a=>a.cancel());runs=[];intent=open;box.dataset.expanded=String(open);
  if(open)box.open=true;shell.inert=!open;
  if(reduced()||typeof shell.animate!=='function'){settle(open,token);return;}
  shell.style.height=from+'px';shell.style.overflow='hidden';
  const target=open?inner.getBoundingClientRect().height:0,step=rows.length>1?Math.min(open?32:22,(open?106:65)/(rows.length-1)):0;
  runs.push(shell.animate([{height:from+'px'},{height:target+'px'}],{duration:open?335:255,easing:open?'cubic-bezier(.18,.82,.22,1)':'cubic-bezier(.28,.62,.30,1)',fill:'both'}));
  (open?rows:rows.slice().reverse()).forEach((row,i)=>runs.push(row.animate([states.get(row),open?{opacity:1,transform:'translateY(0)'}:{opacity:0,transform:'translateY(-5px)'}],
   {duration:open?200:125,delay:(open?20:0)+i*step,easing:open?'cubic-bezier(.18,.86,.25,1)':'cubic-bezier(.36,0,.70,.34)',fill:'both'})));
  Promise.allSettled(runs.map(a=>a.finished)).then(()=>settle(open,token));
 }
 summary.addEventListener('click',event=>{event.preventDefault();change(!intent);});
 // Native programmatic disclosure remains available for focus restore and
 // accessibility, while user presses animate the same DOM object in place.
 box.addEventListener('toggle',()=>{if(!runs.length&&box.open!==intent){intent=box.open;box.dataset.expanded=String(intent);shell.inert=!intent;}});
 return {summary,change};
}
function sourceDetails(source,followUps){
 const details=el('details','sh-note-sources'),body=el('div','sh-note-source-body');
 if(source.kind==='image'){
  sourceLine(body,'图片文件',source.fileName);
  sourceLine(body,'图片转写文字',source.question);
  sourceLine(body,'提醒',source.caution);
 }else{
  sourceLine(body,'原题',source.question);sourceLine(body,'原题选项',source.options);sourceLine(body,source.answerLabel,source.answer);
  sourceLine(body,'题库原解析',source.explanation);sourceLine(body,'原资料提示',source.caution);
  for(const turn of followUps||[]){if(turn.kind==='quote'||turn.kind==='editedQuote'){sourceLine(body,turn.kind==='quote'?'AI 原文选段 · 非题库原文':'用户编辑的引用 · 非题库原文',turn.answer);if(turn.kind==='editedQuote')sourceLine(body,'当时 AI 原文选段',turn.original)}else{sourceLine(body,'我的追问',turn.question);sourceLine(body,'当时 AI 的回答 · 非题库原文',turn.answer);}}
 }
 disclosure(details,el('span','',source.kind==='image'?'原图文字与来源':'原题及解析'),body);
 return details;
}
function richNote(node,text){
 const renderer=window.StudyHubAgentRich?.renderMarkdown;
 if(renderer)renderer(node,text);else node.textContent=text||'';
 return node;
}
function markdownEditor(value){
 const textarea=fieldText('textarea',value,notes.MARKDOWN_MAX);
 textarea.dataset.noteMarkdown='true';textarea.placeholder='## 小标题、**核心概念**（紫色）、==判断条件==（蓝色）、Markdown 表格';
 const group=el('details','sh-note-format-editor'),preview=el('details','sh-note-format-preview');
 group.open=!!value;
 const rendered=el('div','sh-note-rich');
 preview.append(el('summary','','预览富文本'),rendered);preview.hidden=!value;
 const paint=()=>richNote(rendered,textarea.value);
 textarea.oninput=()=>{preview.hidden=!textarea.value.trim();if(preview.open)paint();};
 preview.ontoggle=()=>{if(preview.open)paint();};
 group.append(el('summary','','富文本正文（可选）'),field('正文 · Markdown',textarea),preview);
 return {group,textarea};
}
function richItems(items){
 const list=el('ul','sh-note-rich sh-note-rich-items');
 for(const text of items)list.append(richNote(el('li'),text));
 return list;
}
function paintDraft(content,draft,source,origin){
 content.replaceChildren();
 if(origin==='image'){
  // Older image-only records contain a first-line placeholder. Read that
  // actual transcription verbatim if no separately authored note exists.
  if(draft.bodyMarkdown)content.append(richNote(el('div','sh-note-rich'),draft.bodyMarkdown));
  else if(source.question)content.append(el('p','sh-note-literal',source.question));
 }else{
  const points=draft.points||[];
  if(points.length===1)content.append(richNote(el('div','sh-note-rich'),points[0]));
  else if(points.length)content.append(richItems(points));
  if(draft.bodyMarkdown)content.append(richNote(el('div','sh-note-rich'),draft.bodyMarkdown));
 }
 // Legacy pitfalls remain in IndexedDB; this compact view has no separate section.
}
// A saved receipt links only to the actual verified IndexedDB ID. Failed or
// legacy records without that identity can open the notebook list, never guess by title.
function savedNoteLink(noteId,onOpen){
 const link=el('a','sh-note-receipt-link','查看知识笔记');link.href='#notes';
 let pending=false;
 link.onclick=async event=>{
  event.preventDefault();event.stopPropagation();if(pending||!onOpen)return;
  pending=true;
  try{const ok=await onOpen(noteId||null);if(ok!==true)link.title=typeof ok==='string'?ok:'暂时无法打开知识笔记，请稍后重试';}
  catch(_){link.title='暂时无法打开知识笔记，请稍后重试';}
  finally{pending=false;}
 };
 return link;
}
function paintSavedReceipt(root,top,meta,record,onOpen){
 root.dataset.noteSaved='true';root.dataset.noteId=record.id;root.setAttribute('aria-label','已保存知识笔记');
 top.querySelector('small').textContent=record.origin==='manual'?'手动笔记 · 已保存':'AI 归纳 · 已保存';
 top.querySelector('button').textContent='收起';
 const receipt=el('div','sh-note-receipt');receipt.append(el('span','sh-note-success','✓ 已保存并核对'),el('strong','',record.title||record.draft?.title));
 const noteStatus=statusNode();noteStatus.append(savedNoteLink(record.id,onOpen));
 root.replaceChildren(top,meta,receipt,noteStatus);
}
function savedReceipt(record,onOpen){
 const root=el('section','sh-note-preview');root.dataset.notePreview='true';
 const top=el('header','sh-note-draft-head'),heading=el('div');heading.append(el('strong','','知识笔记草稿'),el('small',''));
 top.append(heading,button('收起',()=>root.remove(),'sh-note-action sh-note-subtle'));
 const meta=el('div','sh-note-meta');meta.append(el('small','sh-note-draft-subject',record.subject+' · '+record.chapterTitle));
 paintSavedReceipt(root,top,meta,record,onOpen);return root;
}
function preview({source,args,followUps=[],origin='ai',active=()=>true,onSaved=()=>{},onOpen}){
 const root=el('section','sh-note-preview');root.dataset.notePreview='true';
 root.setAttribute('aria-label','知识笔记草稿');
 const top=el('header','sh-note-draft-head');
 const heading=el('div');heading.append(el('strong','','知识笔记草稿'),el('small','',origin==='ai'?'AI 归纳 · 尚未保存':'手动笔记 · 尚未保存'));
 top.append(heading,button('取消',()=>root.remove(),'sh-note-action sh-note-subtle'));
 const meta=el('div','sh-note-meta');meta.append(el('small','sh-note-draft-subject',source.subject+' · '+source.chapterTitle));
 const titleField=fieldText('input',args?.title,64);titleField.placeholder='给知识点起个标题';titleField.setAttribute('aria-label','笔记标题');
 const points=fieldText('textarea',args?.points.join('\n'),2165);points.placeholder='每行一个要点，支持 Markdown';
 const legacyPitfalls=Array.isArray(args?.pitfalls)?args.pitfalls.slice():[];
 const format=markdownEditor(args?.bodyMarkdown);
 const content=el('div','sh-note-draft-content'),edits=el('details','sh-note-draft-edit'),editBody=el('div');
 editBody.append(field('知识点 · Markdown',points),format.group);
 disclosure(edits,el('span','','编辑正文'),editBody,!args);
 const getDraft=()=>({title:titleField.value,points:bits(points.value),pitfalls:legacyPitfalls,bodyMarkdown:format.textarea.value});
 const paint=()=>{const value=getDraft();paintDraft(content,value,source,origin);content.hidden=!value.points.length&&!value.bodyMarkdown;};
 for(const editor of [points,format.textarea])editor.addEventListener('input',paint);
 paint();
 const noteStatus=statusNode(),actions=el('div','sh-note-actions');
 let attempted=null;
 const save=button('保存到知识笔记',async()=>{
  if(!active()||save.disabled)return;
  let record;
  try{
   const draft=getDraft();
   if(attempted&&JSON.stringify(notes.normalize(draft))!==JSON.stringify(attempted.draft))throw Error('上次保存结果尚未核验，请先核对知识笔记再另存改稿');
   record=attempted||notes.prepare(source,draft,followUps,origin);
  }catch(e){noteStatus.textContent=e.message;return;}
  attempted=record;save.disabled=true;noteStatus.textContent='正在保存并核对…';
  try{
   const verified=await notes.save(record);
   // The receipt is independent from a possibly-retired view. Persist the small
   // historical identity only after the database's verified readback.
   const actual=verified||record;
   try{onSaved(actual);}catch(_){}
   paintSavedReceipt(root,top,meta,actual,onOpen);
  }catch(e){save.disabled=false;noteStatus.textContent='未能确认保存：'+e.message;}
 },'sh-note-action sh-note-primary');
 actions.append(save);root.append(top,meta,well(titleField),content,edits,sourceDetails(source,followUps),actions,noteStatus);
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
async function transcribeAttachment(file,onStatus,signal){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。');
 const image=el('img'),url=URL.createObjectURL(file);
 try{
  image.src=url;await image.decode();
  if(signal.aborted)throw Error('识别已停止');
  if(image.naturalWidth*image.naturalHeight>12000000)throw Error('图片太大，请裁出有文字的部分');
  const raster=await preparedImage(file,image);
  if(signal.aborted)throw Error('识别已停止');
  return await recognizeImage(raster,onStatus,signal);
 }finally{URL.revokeObjectURL(url);}
}
// FMV-DISCLOSURE-CASCADE-001: a real measured drawer, with reverse stagger,
// held content during close, and geometry sampled before retargeting.
function choiceDrawer(){
 const shell=el('div','sh-note-drawer'),inner=el('div','sh-note-drawer-inner');
 shell.id='sh-note-category-drawer';shell.append(inner);shell.hidden=true;shell.inert=true;
 let animations=[],epoch=0,mode=null,displayed=null,rows=[];
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function settle(open,generation){
  if(generation!==epoch)return;
  animations.forEach(a=>a.cancel());animations=[];
  shell.style.height=open?'auto':'0px';
  if(!open){shell.hidden=true;inner.replaceChildren();rows=[];displayed=null;}
 }
 function motion(open,from,states,generation){
  const target=open?inner.getBoundingClientRect().height:0, span=Math.max(1,Math.min(7,rows.length));
  if(reduced()||typeof shell.animate!=='function'){settle(open,generation);return;}
  const ease=open?'cubic-bezier(.18,.82,.22,1)':'cubic-bezier(.28,.62,.30,1)';
  const step=rows.length>1?Math.min(open?33:23,(open?115:72)/(rows.length-1)):0;
  const duration=open?Math.min(350,238+span*14):Math.min(273,185+span*12);
  shell.style.height=from+'px';
  animations.push(shell.animate([{height:from+'px'},{height:target+'px'}],{duration,easing:ease,fill:'both'}));
  const order=open?rows:rows.slice().reverse();
  order.forEach((row,i)=>animations.push(row.animate([states.get(row)||{opacity:0,transform:'translate3d(0,-6px,0) scaleY(.9)'},
   open?{opacity:1,transform:'translate3d(0,0,0) scaleY(1)'}:{opacity:0,transform:'translate3d(0,-6px,0) scaleY(.9)'}],
  {duration:open?190:130,delay:(open?32:0)+i*step,easing:open?'cubic-bezier(.18,.86,.25,1)':'cubic-bezier(.36,0,.70,.34)',fill:'both'})));
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>settle(open,generation));
 }
 function change(next,options,selected,label,pick){
  const from=shell.getBoundingClientRect().height,generation=++epoch;
  const states=new Map(rows.map(row=>{const style=getComputedStyle(row);return [row,{opacity:style.opacity,transform:style.transform}];}));
  animations.forEach(a=>a.cancel());animations=[];
  shell.style.height=from+'px';mode=next;shell.inert=!next;
  if(!next){if(!shell.hidden)motion(false,from,states,generation);return;}
  shell.hidden=false;
  if(next!==displayed||!rows.length){
   inner.setAttribute('role','listbox');inner.setAttribute('aria-label',label);
   rows=options.map(([id,text])=>{
    const row=button(text,()=>pick(id),'sh-note-choice-row');
    row.dataset.choiceValue=id;row.setAttribute('role','option');row.setAttribute('aria-selected',String(id===selected));
    row.tabIndex=id===selected?0:-1;row.insertAdjacentHTML('beforeend',noteIcon('check'));return row;
   });
   inner.replaceChildren(...rows);displayed=next;
   inner.scrollTop=0;
  }
  motion(true,from,states,generation);
 }
 inner.onkeydown=e=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||!rows.length)return;
  e.preventDefault();let index=rows.indexOf(document.activeElement);
  index=e.key==='Home'?0:e.key==='End'?rows.length-1:Math.max(0,Math.min(rows.length-1,index+(e.key==='ArrowDown'?1:-1)));
  rows.forEach((r,i)=>r.tabIndex=i===index?0:-1);rows[index]?.focus();
 };
 return {shell,change,focus:()=>rows.find(r=>r.getAttribute('aria-selected')==='true')?.focus({preventScroll:true}),
  dispose:()=>{++epoch;animations.forEach(a=>a.cancel());animations=[];}};
}
const iconPaths={
 origin:'<path d="M10 7.1 5 12l5 4.9M5.3 12h9.5c2.7 0 4.3-1.4 4.3-4.1V5.6"/>',
 edit:'<path d="m13.9 5.4 4.7 4.7M5.1 18.9l1-5.1L16 3.9q.9-.9 1.8 0l2.3 2.3q.9.9 0 1.8l-9.9 9.9-5.1 1Z"/><path d="M4.8 21h14.1"/>',
 trash:'<path d="M4.6 6.6h14.8M9.1 6.4V4.5q0-1 1.2-1h3.4q1.2 0 1.2 1v1.9M6.4 6.8l.9 12q.1 1.4 1.5 1.4h6.4q1.4 0 1.5-1.4l.9-12M10 10.1v6.6m4-6.6v6.6"/>',
 bold:'<path d="M7 4.5h6.8a3.8 3.8 0 0 1 0 7.6H7V4.5Zm0 7.6h7.6a3.9 3.9 0 0 1 0 7.8H7v-7.8Z"/>',
 highlight:'<path d="m6 14 9.3-9.4q.8-.8 1.6 0l2.5 2.5q.7.8 0 1.6L10 18l-4-4Zm0 0-1.5 4.8 4.8-1.6M4 21h15.4"/>',
 close:'<path d="m6.3 6.5 11.1 11m.3-11L6.4 17.5"/>',
 photo:'<path d="M5.6 5.5h12.8q2 0 2 2v9q0 2-2 2H5.6q-2 0-2-2v-9q0-2 2-2Z"/><path d="m4.3 15 4-4 3.2 3.2 2.2-2.1 5.4 5.2"/><path d="M16.5 9.1h.1"/>',
 search:'<path d="M16.2 10.2a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.6 4.5 4.7 4.8"/>',
 chevron:'<path d="m7 10 5 4.5 5-4.5"/>',
 check:'<path d="m5 12.2 4.4 4.3L19 7"/>',
 upload:'<path d="M11.9 15V4.1m-4.4 4.2 4.5-4.4 4.4 4.4M4 15v4.1c0 .6.5 1 1.1 1h13.8c.7 0 1.1-.4 1.1-1V15"/>'
};
function noteIcon(name){return '<svg class="sh-note-vector" viewBox="0 0 24 24" aria-hidden="true">'+iconPaths[name]+'</svg>';}
function iconButton(name,label,action,cls='sh-note-icon-button'){const b=button('',action,cls);b.setAttribute('aria-label',label);b.title=label;b.innerHTML=noteIcon(name);return b;}
// A local picker shelf, not a mirror of the device's private photo library.
function photoShelf(onUse){
 const root=el('section','sh-photo-shelf');
 root.setAttribute('aria-label','选择照片');
 const file=el('input','sh-note-file');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;file.tabIndex=-1;
 const shellUa=/\bStudyHubAndroid\//.test(navigator.userAgent);
 // The installed Android channel returns a single media URI. Browsers can grant a small batch.
 file.multiple=!shellUa;
 const status=statusNode(),grid=el('div','sh-photo-grid');grid.hidden=true;grid.setAttribute('role','group');grid.setAttribute('aria-label','本次已选取的照片');
 const card=el('div','sh-photo-empty');
 const glyph=el('span','sh-photo-glyph');glyph.innerHTML=noteIcon('photo');
 card.append(glyph,el('strong','','选一张照片或截图'),el('small','','仅显示你主动选取的照片'));
 const browse=button('从相册选择',()=>{
  const native=/\bStudyHubAndroid\//.test(navigator.userAgent);
  if(native&&!window.StudyHubChrome?.supportsPhotoPicker?.()){status.textContent='请先更新 Study Hub Android 版。';return;}
  file.multiple=!native;status.textContent='';file.value='';file.click();
 },'sh-note-action sh-note-upload sh-photo-browse');
 const tools=el('div','sh-photo-tools'),txt=el('span','sh-photo-count',''),controls=el('div','sh-photo-buttons');
 const peek=button('预览',()=>{preview.hidden=!preview.hidden;paintPreview();peek.textContent=preview.hidden?'预览':'收起预览';peek.setAttribute('aria-expanded',String(!preview.hidden));},'sh-note-action sh-photo-preview-button');
 peek.hidden=true;peek.setAttribute('aria-expanded','false');
 const use=button('使用此图',()=>{const picked=active?.file;if(picked&&!disabled)onUse(picked);},'sh-note-action sh-note-primary sh-photo-use');
 use.disabled=true;
 const preview=el('figure','sh-photo-preview');preview.hidden=true;
 const full=el('img','');full.alt='所选照片预览';
 const caption=el('figcaption','');preview.append(full,caption);
 controls.append(peek,use);tools.append(txt,controls);
 root.append(file,card,grid,preview,browse,tools,status);
 let entries=[],active=null,dead=false,disabled=false;
 function paintPreview(){if(!preview.hidden&&active)full.src=active.url;else full.removeAttribute('src');}
 function select(entry){
  active=entry;for(const item of entries)item.button.setAttribute('aria-pressed',String(item===active));
  paintPreview();caption.textContent=entry.file.name.slice(0,100);txt.textContent='已选 1 张';
  use.disabled=disabled;peek.hidden=false;
 }
 file.onchange=()=>{
  if(dead||disabled)return;
  const files=[...(file.files||[])];file.value='';if(!files.length)return;
  let skipped=false;
  for(const picked of files){
   if(entries.length>=12||!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size===0||picked.size>10*1024*1024){skipped=true;continue;}
   if(entries.some(x=>x.file.name===picked.name&&x.file.size===picked.size&&x.file.lastModified===picked.lastModified))continue;
   const url=URL.createObjectURL(picked);
   const square=button('',()=>select(entry),'sh-photo-thumb');square.setAttribute('aria-label','选择照片 '+(entries.length+1));square.setAttribute('aria-pressed','false');
   const thumbnail=el('img','');thumbnail.alt='';thumbnail.loading='lazy';thumbnail.decoding='async';thumbnail.src=url;
   const marker=el('span','sh-photo-check');marker.setAttribute('aria-hidden','true');
   const entry={file:picked,url,button:square};
   square.append(thumbnail,marker);entries.push(entry);grid.append(square);
  }
  card.hidden=!!entries.length;grid.hidden=!entries.length;
  if(!active&&entries.length)select(entries[0]);
  browse.textContent=entries.length?'再从相册选择':'从相册选择';
  status.textContent=skipped?'最多显示 12 张；支持 10 MB 内的 JPG、PNG、WebP。':'';
 };
 function reset(){
  for(const entry of entries)URL.revokeObjectURL(entry.url);
  entries=[];active=null;full.removeAttribute('src');caption.textContent='';grid.replaceChildren();grid.hidden=true;
  card.hidden=false;preview.hidden=true;peek.hidden=true;peek.textContent='预览';peek.setAttribute('aria-expanded','false');
  txt.textContent='';use.disabled=true;browse.textContent='从相册选择';status.textContent='';file.value='';
 }
 return {root,browse,reset,dispose(){dead=true;reset();},pause(value){disabled=value;browse.disabled=value;use.disabled=value||!active;}};
}
function openPhotoSheet({onUse,onClose,focusByKeyboard=false}){
 const scrim=el('div','sh-note-scrim sh-photo-scrim'),shell=el('section','sh-note-image-editor sh-photo-panel');
 const mask=el('div','sh-note-sheet-backdrop');mask.setAttribute('aria-hidden','true');
 const head=el('header','sh-note-sheet-head'),words=el('div','');
 const title=el('h2','','选择照片');title.id='sh-photo-title';
 words.append(title,el('p','sh-note-muted','确认后识别 · 原图不上传'));
 const close=iconButton('close','关闭选图',()=>onClose());
 head.append(words,close);
 const body=el('div','sh-note-sheet-body');
 const shelf=photoShelf(onUse);body.append(shelf.root);shell.append(el('span','sh-note-sheet-grab'),head,body);scrim.append(mask,shell);
 shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');shell.setAttribute('aria-labelledby',title.id);
 mask.onclick=onClose;
 const vv=window.visualViewport;
 const fit=()=>{const h=vv?.height||window.innerHeight;scrim.style.setProperty('--sh-note-vh',h+'px');scrim.style.setProperty('--sh-note-ime',Math.max(0,window.innerHeight-h-(vv?.offsetTop||0))+'px');};
 vv?.addEventListener('resize',fit);vv?.addEventListener('scroll',fit);window.addEventListener('resize',fit);
 let disposed=false;document.body.append(scrim);fit();void shell.offsetWidth;scrim.classList.add('is-open');
 shell.tabIndex=-1;(focusByKeyboard?shelf.browse:shell).focus({preventScroll:true});
 scrim.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const targets=[...shell.querySelectorAll('button')].filter(x=>!x.disabled&&x.getClientRects().length);
   const at=targets.indexOf(document.activeElement);
   if(targets.length&&(at<0||(e.shiftKey?at===0:at===targets.length-1))){e.preventDefault();targets[e.shiftKey?targets.length-1:0].focus();}
  }
 });
 return {dispose(instant){
  if(disposed)return;disposed=true;shelf.dispose();vv?.removeEventListener('resize',fit);vv?.removeEventListener('scroll',fit);window.removeEventListener('resize',fit);
  scrim.inert=true;scrim.classList.remove('is-open');
  if(instant||matchMedia('(prefers-reduced-motion:reduce)').matches)scrim.remove();else setTimeout(()=>scrim.remove(),290);
 }};
}
function imageEditor({destinations,close,onSaved,active,onChoice,restoreChoice,defaultNoteSubject}){
 const scrim=el('div','sh-note-scrim'),shell=el('section','sh-note-image-editor');
 shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');shell.setAttribute('aria-labelledby','sh-note-image-title');
 shell.append(el('span','sh-note-sheet-grab'));
 const head=el('header','sh-note-sheet-head'),words=el('div','');
 const heading=el('h2','','从图片收录');heading.id='sh-note-image-title';
 words.append(heading,el('p','sh-note-muted','本机识别 · 图片不上传'));
 const dismiss=iconButton('close','关闭图片收录',close);head.append(words,dismiss);
 const body=el('div','sh-note-sheet-body'),foot=el('footer','sh-note-sheet-foot');
 const mask=el('div','sh-note-sheet-backdrop');mask.setAttribute('aria-hidden','true');
 scrim.append(mask,shell);
 mask.onclick=close;
 const explain=el('p','sh-note-sheet-hint','选一张截图或照片，识别后可以校对再存成笔记。');
 const image=el('img','sh-note-image');image.alt='待核对的原始图片';image.hidden=true;
 const shelf=photoShelf(choose);
 const sourceText=fieldText('textarea','',6000);sourceText.rows=4;sourceText.placeholder='检查并修改识别出的文字';
 const titleField=fieldText('input','',64);titleField.placeholder='例如：级别管辖';
 const format=markdownEditor('');
 const status=statusNode();let selected=null,url=null,task=null,attempted=null,editing=false,choice=null,phase='empty',resize=null;
 const defaultSubject=destinations.has(defaultNoteSubject)?defaultNoteSubject:([...(destinations.keys())][0]||'');
 let subject=defaultSubject,chapter='unclassified';
 const chapterRows=()=>[['unclassified','未分类'],...(destinations.get(subject)||[]).map(c=>[c.id,c.title])];
 const chapterTitle=()=>chapterRows().find(([id])=>id===chapter)?.[1]||'未分类';
 const categories=el('div','sh-note-category-fields'),drawer=choiceDrawer();
 function chooser(label,kind){
  const b=button('',e=>toggleChoice(kind,e.detail===0),'sh-note-category');
  const name=el('span','sh-note-category-label',label),value=el('strong','sh-note-category-value');
  const chevron=el('span','sh-note-category-chevron');chevron.innerHTML=noteIcon('chevron');
  b.setAttribute('aria-controls',drawer.shell.id);b.setAttribute('aria-expanded','false');b.dataset.category=kind;
  b.append(name,value,chevron);return b;
 }
 const subjectButton=chooser('学科','subject'),chapterButton=chooser('章节','chapter');
 categories.append(subjectButton,chapterButton);
 function paintSelection(){
  for(const [button,key,value,label] of [[subjectButton,'subject',subject,'学科'],[chapterButton,'chapter',chapterTitle(),'章节']]){
   button.querySelector('strong').textContent=value;button.setAttribute('aria-label',label+'：'+value);
   button.setAttribute('aria-expanded',String(choice===key));
  }
 }
 const editor=el('div','sh-note-copy-editor');editor.append(categories,drawer.shell,field('笔记标题',titleField),field('识别文字 · 可编辑',sourceText),format.group);editor.hidden=true;paintSelection();
 function chooseValue(id){
  const options=choice==='subject'?[...destinations.keys()].map(x=>[x,x]):chapterRows();
  if(!options.some(([key])=>key===id))return;
  if(choice==='subject'&&subject!==id){subject=id;chapter='unclassified';}else if(choice==='chapter')chapter=id;
  hideChoice(true);paintSelection();
 }
 function hideChoice(syncRoute){
  const previous=choice;if(!previous)return false;
  choice=null;drawer.change(null);paintSelection();
  const focus=previous==='subject'?subjectButton:chapterButton;
  focus.focus({preventScroll:true});
  if(syncRoute)restoreChoice();return true;
 }
 function toggleChoice(kind,keyboard){
  if(choice===kind){hideChoice(true);return;}
  const hadChoice=!!choice;choice=kind;paintSelection();
  const options=kind==='subject'?[...destinations.keys()].map(x=>[x,x]):chapterRows();
  drawer.change(kind,options,kind==='subject'?subject:chapter,kind==='subject'?'学科选项':'章节选项',chooseValue);
  if(!hadChoice)onChoice();
  if(keyboard)drawer.focus();
 }
 function stop(){
  if(task){task.abort();task=null;}
  if(url){URL.revokeObjectURL(url);url=null;}
  selected=null;
 }
 function repaint(){
  const reviewing=editing&&!!selected,step=reviewing?'review':selected?'photo':'empty',changed=phase!==step;
  const before=changed&&shell.isConnected?shell.getBoundingClientRect().height:0;
  if(changed&&resize){resize.cancel();resize=null;}
  phase=step;explain.hidden=!!selected;editor.hidden=!reviewing;
  scan.hidden=!selected;manual.hidden=!selected||reviewing;
  save.hidden=!reviewing;foot.hidden=!selected;
  scan.disabled=!selected||!!task;manual.disabled=!!task;save.disabled=!reviewing||!!task||!sourceText.value.trim();
  scan.textContent=reviewing?'重新识别':'识别文字';scan.classList.toggle('sh-note-primary',!reviewing);
  if(before&&scrim.classList.contains('is-open')&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&shell.animate){
   const after=shell.getBoundingClientRect().height;
   if(Math.abs(before-after)>1){
    const run=shell.animate([{height:before+'px'},{height:after+'px'}],{duration:245,easing:'cubic-bezier(.18,.82,.22,1)',fill:'both'});
    resize=run;run.finished.catch(()=>{}).then(()=>{if(resize===run){resize=null;run.cancel();}});
   }
  }
 }
 async function choose(picked){
  shelf.reset();stop(); image.removeAttribute('src');image.hidden=true;status.textContent='';attempted=null;editing=false;
  scan.disabled=true;save.disabled=true;repaint();
  if(!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size>10*1024*1024){
   status.textContent='请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。';return;
  }
  const temp=URL.createObjectURL(picked);
  try{
   url=temp;image.src=url;await image.decode();
   if(url!==temp||!active())return;
   if(image.naturalWidth*image.naturalHeight>12000000)throw Error('图片太大，请裁出有文字的部分');
   selected=picked;image.hidden=false;sourceText.value='';titleField.value='';format.textarea.value='';format.textarea.oninput();format.group.open=false;
   shelf.browse.textContent='换一张图片';repaint();
  }catch(e){if(url===temp){stop();image.hidden=true;status.textContent=e.message||'图片无法读取';repaint();}}
 }
 const scan=button('识别文字',async()=>{
  if(!selected||task||!active())return;
  const controller=new AbortController();task=controller;shelf.pause(true);repaint();status.textContent='正在准备本地识别…';
  try{
   const raster=await preparedImage(selected,image);
   if(controller.signal.aborted)return;
   const text=await recognizeImage(raster,msg=>{if(task===controller&&active())status.textContent=msg;},controller.signal);
   if(task!==controller||controller.signal.aborted||!active())return;
   sourceText.value=text;titleField.value=bits(text)[0]?.slice(0,64)||'';
   editing=true;status.textContent='请对照原图，核对错字、划掉的文字和重点颜色。';
  }catch(e){if(task===controller&&active())status.textContent=e.message;}
  finally{if(task===controller){task=null;shelf.pause(false);repaint();}}
 });
 const manual=button('手动录入',()=>{if(!selected||task)return;editing=true;repaint();});
 const save=button('保存图片笔记',async()=>{
  if(save.disabled||!active()||!selected)return;
  let record;
  try{
   const raw=sourceText.value.trim(),first=bits(raw)[0];
   if(!first)throw Error('请识别或录入文字后再保存');
   const source={kind:'image',subject,chapterId:chapter,chapterTitle:chapterTitle(),fileName:selected.name.slice(0,160),question:raw,
    caution:'以图片和你的校对为准；自动识别不验证颜色、删除线或表格关系。'};
   const args={title:titleField.value.trim()||first.slice(0,64),points:[first.slice(0,360)],pitfalls:[],bodyMarkdown:format.textarea.value};
   if(attempted&&(JSON.stringify(source)!==JSON.stringify(attempted.source)||JSON.stringify(notes.normalize(args))!==JSON.stringify(attempted.draft)))throw Error('上次保存结果尚未核验，请先核对知识笔记');
   record=attempted||notes.prepare(source,args,[],'image');
  }catch(e){status.textContent=e.message;return;}
  attempted=record;save.disabled=true;scan.disabled=true;shelf.pause(true);status.textContent='正在保存并核对…';
  try{const actual=await notes.save(record);if(active()){stop();onSaved(actual);}}catch(e){
   if(active()){shelf.pause(false);repaint();status.textContent='未能确认保存：'+e.message;}
  }
 },'sh-note-action sh-note-primary');
 sourceText.addEventListener('input',repaint);
 body.append(explain,shelf.root,image,editor,status);foot.append(manual,scan,save);shell.append(head,body,foot);repaint();
 const vv=window.visualViewport;
 function fit(){
  const height=vv?.height||window.innerHeight,offset=vv?.offsetTop||0;
  if(height>0){scrim.style.setProperty('--sh-note-vh',height+'px');scrim.style.setProperty('--sh-note-ime',Math.max(0,window.innerHeight-height-offset)+'px');}
 }
 let frame=0;
 function queueFit(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;fit();});}
 function enter(focusByKeyboard){
  document.documentElement.classList.add('sh-note-sheet-shown');fit();
  vv?.addEventListener('resize',queueFit,{passive:true});vv?.addEventListener('scroll',queueFit,{passive:true});window.addEventListener('resize',queueFit,{passive:true});
  void shell.offsetHeight;scrim.classList.add('is-open');if(focusByKeyboard)dismiss.focus({preventScroll:true});
 }
 function dispose(instant){
  stop();shelf.dispose();drawer.dispose();resize?.cancel();if(frame)cancelAnimationFrame(frame);vv?.removeEventListener('resize',queueFit);vv?.removeEventListener('scroll',queueFit);window.removeEventListener('resize',queueFit);
  scrim.inert=true;scrim.classList.remove('is-open');
  const retire=()=>{scrim.remove();if(!document.querySelector('.sh-note-scrim.is-open'))document.documentElement.classList.remove('sh-note-sheet-shown');};
  if(instant||matchMedia('(prefers-reduced-motion:reduce)').matches)retire();else window.setTimeout(retire,294);
 }
 scrim.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!hideChoice(true))close();}
  if(e.key==='Tab'){
   const nodes=[...shell.querySelectorAll('input,textarea,button,summary,a[href],[tabindex]')].filter(x=>{
    if(x.disabled||x.tabIndex<0||!x.getClientRects().length||x.closest('[inert]'))return false;
    const folded=x.closest('details:not([open])');
    return !folded||folded.querySelector(':scope > summary')===x;
   });
   const i=nodes.indexOf(document.activeElement);
   if(nodes.length&&(i<0||e.shiftKey&&i===0||!e.shiftKey&&i===nodes.length-1)){e.preventDefault();nodes[e.shiftKey?nodes.length-1:0].focus();}
  }
 });
 return {scrim,enter,dispose,hideChoice};
}
let currentMount=null,currentImport=null;
function dismissImport(instant=false){currentImport?.dismiss(instant);}
function restoreLayer(kind){
 if(kind==='notes-image'&&currentImport){currentImport.editor.hideChoice(false);return true;}
 return kind==='notes-image-choice'&&!!currentImport;
}
function unmount(){if(currentMount){currentMount();currentMount=null;}}
// Subject selection is visual state only. Existing version-1 records are
// projected into verified chapters on read, without rewriting stored notes.
let notebookSubject='';
function effectiveSource(source){
 if(!source?.questionId)return source;
 if(source.subject===window.StudyHubPublicSecurityChapters?.bankSubject&&(!source.chapterId||source.chapterId==='unclassified')){
  const chapter=window.StudyHubPublicSecurityChapters.chapters.find(c=>c.questionIds.includes(source.questionId));
  if(chapter)return {...source,chapterId:chapter.id,chapterTitle:chapter.label};
 }
 if(!source.chapterId||source.chapterId==='unclassified'){
  const link=window.StudyHubKnowledgeLinks?.[source.questionId],subject=window.KnowledgeCatalog?.subjects?.find(x=>x.id===link?.subject&&(x.bankSubject??x.name)===source.subject);
  const chapter=subject?.chapters.find(c=>c.id===link?.chapter);
  if(chapter)return {...source,chapterId:subject.id+'/'+chapter.id,chapterTitle:chapter.title,...(link.title?{topicTitle:link.title}:{})};
 }
 return source;
}
// FMV ledger-tab travel: one shared underline, center/width continuous and
// spring stretched. Always retarget from the currently computed geometry.
function subjectUnderline(rail,track,marker){
 let frame=0,selected=null,center=0,width=0;
 const prefers=matchMedia('(prefers-reduced-motion:reduce)');
 function draw(x,w,scale=1){
  center=x;width=w;marker.style.width=w+'px';marker.style.transform='translateX('+(x-w/2)+'px) scaleY('+scale+')';
 }
 function select(button,animate){
  cancelAnimationFrame(frame);const previous=selected;selected=button;
  if(!button){marker.hidden=true;return;}marker.hidden=false;
  const w=Math.max(24,button.offsetWidth-16),x=button.offsetLeft+button.offsetWidth/2,start=performance.now(),from=center,base=width;
  if(!animate||!previous||!width||prefers.matches){draw(x,w);return;}
  const delta=x-from,stretch=Math.min(28,Math.abs(delta)*.24);
  function move(now){
   const p=Math.min(1,(now-start)/420),ease=1-(1-p)**3,wave=Math.sin(Math.PI*p);
   draw(from+delta*ease+Math.sin(2*Math.PI*p)*(1-p)*delta*.045,base+(w-base)*ease+wave*stretch,1-.055*wave);
   if(p<1)frame=requestAnimationFrame(move);
  }frame=requestAnimationFrame(move);
 }
 function settle(){if(selected?.isConnected)select(selected,false);}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(settle):null;observer?.observe(rail);
 prefers.addEventListener?.('change',settle);
 return {select,dispose(){cancelAnimationFrame(frame);observer?.disconnect();prefers.removeEventListener?.('change',settle);}};
}
function mount(app,{back,destinations,openSource,openLayer,closeLayer,focusId=null,fromAgent=false,floating=false,initialSubject=null}){
 unmount();if(initialSubject&&destinations.has(initialSubject))notebookSubject=initialSubject;let version=0,editor=null,disposed=false;
 const main=el('main','sh-notebook');app.replaceChildren(main);
 const header=el('header','sh-notebook-header');
 const returnLabel=floating?'关闭笔记':fromAgent?'返回答疑':'返回我的',returnButton=button(returnLabel,back,'sh-note-action sh-note-back');
 returnButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(floating?'M6 6l12 12M18 6 6 18':'m14 6-6 6 6 6')+'"/></svg><span>'+returnLabel+'</span>';
 const title=el('h1','','知识笔记'),counter=el('span','sh-note-muted','仅在当前设备保存'),titleLine=el('div','sh-note-title-line');
 const navLine=el('div','sh-note-nav-line');navLine.append(returnButton,counter);titleLine.append(title);header.append(navLine,titleLine);
 const controls=el('div','sh-notebook-controls'),search=fieldText('input','',160);search.type='search';search.placeholder='搜索笔记';search.setAttribute('aria-label','搜索知识笔记');
 const rail=el('div','sh-note-subject-rail'),track=el('div','sh-note-subject-track'),marker=el('span','sh-note-subject-underline');
 track.setAttribute('role','tablist');track.setAttribute('aria-label','笔记学科');marker.setAttribute('aria-hidden','true');marker.hidden=true;track.append(marker);rail.append(track);
 const results=el('div','sh-note-results'),status=statusNode();results.id='sh-note-subject-content';results.setAttribute('role','tabpanel');
 const underline=subjectUnderline(rail,track,marker),active=()=>!disposed&&main.isConnected;
 let isKeyboardLaunch=false,current=[],tabs=[];
 function dismiss(instant){
  if(!editor)return;
  const record=editor;editor=null;currentImport=null;record.dispose(instant);main.inert=false;
  upload.setAttribute('aria-expanded','false');if(!instant&&isKeyboardLaunch&&upload.isConnected)upload.focus({preventScroll:true});
 }
 const closeEditor=()=>{if(!closeLayer('notes-image'))dismiss(false);};
 const upload=iconButton('photo','从图片收录',event=>{
  if(editor){closeEditor();return;}
  if(document.activeElement===search)search.blur();
  isKeyboardLaunch=event.detail===0;
  editor=imageEditor({
   destinations,defaultNoteSubject:notebookSubject,close:closeEditor,active:()=>active()&&!!editor,onChoice:()=>openLayer('notes-image-choice'),
   restoreChoice:()=>closeLayer('notes-image-choice'),
   onSaved:async note=>{closeEditor();search.value='';status.textContent='✓ 已保存并核对';notebookSubject=note.source.subject;await refresh(note.id);}
  });
  currentImport={editor,dismiss};
  openLayer('notes-image');main.inert=true;document.body.append(editor.scrim);
  upload.setAttribute('aria-expanded','true');editor.enter(isKeyboardLaunch);
 },'sh-note-action sh-note-new-image');
 upload.setAttribute('aria-expanded','false');upload.setAttribute('aria-haspopup','dialog');
 controls.append(well(search,'search'),upload);titleLine.append(controls);main.append(header,rail,status,results);
 currentMount=()=>{disposed=true;underline.dispose();dismiss(true);};
 const expanded=new Set();
 function remembered(details,key,initial){
  details.addEventListener('toggle',()=>{if(details.open)expanded.add(key);else expanded.delete(key);});
  return initial||expanded.has(key);
 }
 function createRecord(n,focusId){
  const card=el('details','sh-note-record');card.dataset.noteId=n.id;
  const title=el('div','sh-note-record-title');title.append(el('strong','',n.draft.title));
  const body=el('div','sh-note-body'),content=el('div','sh-note-record-content');
  paintDraft(content,n.draft,n.source,n.origin);body.append(content,sourceDetails(n.source,n.followUps));
  const actions=el('div','sh-note-actions sh-note-record-actions'),feedback=statusNode();
  if(n.source.questionId){
   const origin=iconButton('origin','回到原题',async()=>{origin.disabled=true;try{if(!await openSource(n.source))feedback.textContent='原题可能已移除，仍可在笔记中查看题目来源。';}catch(_){feedback.textContent='暂时无法打开原题，请重试。';}finally{origin.disabled=false;}},'sh-note-action sh-note-record-icon');
   actions.append(origin);
  }
  let editing=false;
  const edit=iconButton('edit','编辑笔记',async event=>{
   const keyboardLaunch=event.detail===0;
   if(editing)return;
   edit.disabled=true;feedback.textContent='';
   let baseline;
   try{baseline=await notes.read(n.id);if(!baseline||JSON.stringify(baseline.draft)!==JSON.stringify(n.draft))throw Error('笔记已变更，请重新打开');}
   catch(err){feedback.textContent=err.message;edit.disabled=false;return;}
   if(!active()||!card.isConnected)return;
   editing=true;actions.hidden=true;actions.querySelector('.sh-note-delete-dialog')?.remove();
   const form=el('form','sh-note-inline-editor');
   const name=fieldText('input',baseline.draft.title,64),points=fieldText('textarea',(baseline.draft.points||[]).join('\n'),2165),
    markdown=fieldText('textarea',baseline.draft.bodyMarkdown|| (baseline.origin==='image'?baseline.source.question:''),notes.MARKDOWN_MAX);
   name.setAttribute('aria-label','编辑笔记标题');points.setAttribute('aria-label','编辑知识点');markdown.setAttribute('aria-label','编辑 Markdown 正文');
   points.rows=3;markdown.rows=5;points.placeholder='每行一个知识点';markdown.placeholder='正文、标题或 Markdown 表格';
   const toolbar=el('div','sh-note-editor-tools');toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','富文本格式');
   let target=points;for(const f of [points,markdown])f.addEventListener('focus',()=>{target=f;});
   function format(marker){
    const t=target,a=t.selectionStart,b=t.selectionEnd,value=t.value,selected=value.slice(a,b),len=marker.length;
    if(selected.startsWith(marker)&&selected.endsWith(marker)&&selected.length>=len*2){
     t.setRangeText(selected.slice(len,-len),a,b,'select');
    }else if(a>=len&&value.slice(a-len,a)===marker&&value.slice(b,b+len)===marker){
     t.setRangeText(selected,a-len,b+len,'select');
    }else{
     if(value.length+2*len>t.maxLength){feedback.textContent='正文过长，请缩短后再标记。';return;}
     t.setRangeText(marker+selected+marker,a,b,'select');t.setSelectionRange(a+len,b+len);
    }
    t.focus({preventScroll:true});t.dispatchEvent(new Event('input',{bubbles:true}));
   }
   const bold=iconButton('bold','紫色加粗',()=>format('**'),'sh-note-action sh-note-editor-bold'),
    highlight=iconButton('highlight','蓝色高亮',()=>format('=='),'sh-note-action sh-note-editor-highlight');
   for(const tool of [bold,highlight])tool.addEventListener('pointerdown',event=>event.preventDefault());
   toolbar.append(bold,highlight,el('span','','选中文字后点击，可再次取消格式'));
   const preview=el('div','sh-note-editor-preview'),previewBody=el('div','sh-note-rich');preview.append(el('small','','实时预览'),previewBody);
   function values(){return {title:name.value,points:bits(points.value),bodyMarkdown:markdown.value,pitfalls:baseline.draft.pitfalls||[]};}
   function paint(){const draft=values();richNote(previewBody,[draft.points.join('\n\n'),draft.bodyMarkdown].filter(Boolean).join('\n\n'));}
   points.addEventListener('input',paint);markdown.addEventListener('input',paint);paint();
   const controls=el('div','sh-note-editor-controls');
   const cancel=button('取消编辑',()=>finish(false),'sh-note-action sh-note-subtle');
   const save=button('保存修改',()=>{},'sh-note-action sh-note-primary');save.type='submit';
   let writing=false;
   function finish(success){
    if(writing)return;editing=false;form.remove();content.hidden=false;actions.hidden=false;edit.disabled=false;
    if(!success){feedback.textContent='';edit.focus({preventScroll:true});}
   }
   form.onsubmit=async event=>{
    event.preventDefault();if(writing||!active()||!card.isConnected)return;
    writing=true;save.disabled=cancel.disabled=true;
    feedback.textContent='正在保存并核对…';
    try{await notes.update(baseline,values());writing=false;
     if(active()&&card.isConnected){finish(true);status.textContent='✓ 修改已保存';await refresh();}
    }catch(err){writing=false;save.disabled=cancel.disabled=false;feedback.textContent=err.message;}
   };
   controls.append(cancel,save);form.append(field('笔记标题',name),toolbar,field('知识点（每行一条）',points),field('正文 · Markdown',markdown),preview,controls);
   content.hidden=true;content.after(form);
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&form.animate)form.animate([{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:200,easing:'cubic-bezier(.18,.86,.25,1)'});
   if(keyboardLaunch)name.focus({preventScroll:true});
  },'sh-note-action sh-note-record-icon');
  const remove=iconButton('trash','删除笔记',()=>{
   if(actions.querySelector('.sh-note-delete-dialog'))return;
   const confirm=el('div','sh-note-delete-dialog');confirm.append(el('span','','确定删除这则笔记？'),
    button('保留',()=>confirm.remove()),button('确认删除',async e=>{
     e.currentTarget.disabled=true;try{await notes.remove(n.id);if(active()){status.textContent='已删除';await refresh();}}catch(err){feedback.textContent=err.message;e.currentTarget.disabled=false;}
    },'sh-note-action sh-note-danger'));actions.append(confirm);
  },'sh-note-action sh-note-record-icon sh-note-trash');actions.append(edit,remove);body.append(actions,feedback);
  disclosure(card,title,body,remembered(card,'note:'+n.id,n.id===focusId));return card;
 }
 function foundNotes(all,q){
  return q?all.filter(n=>[n.draft.title,...(n.draft.points||[]),...(n.draft.pitfalls||[]),n.draft.bodyMarkdown||'',n.source.subject,n.source.chapterTitle,n.source.topicTitle||'',n.source.kind==='image'?n.source.question:''].join('\n').normalize('NFKC').toLowerCase().includes(q)):all;
 }
 function renderBook(focusId){
  const q=search.value.trim().normalize('NFKC').toLowerCase();
  const found=foundNotes(current,q),group=notes.group(found).find(g=>g.subject===notebookSubject);
  results.replaceChildren();results.setAttribute('aria-label',notebookSubject||'知识笔记');
  if(!group){
   const empty=el('div','sh-note-empty'),book=el('span','sh-note-empty-icon');book.innerHTML=icon;
   empty.append(book,el('strong','',q?'该学科未找到相关笔记':'还没有知识笔记'),el('p','',q?'可切换学科或更换关键词。':'答疑时点「＋ → 整理笔记」，也可以从图片收录。'));
   results.append(empty);return;
  }
  // A single paper container per subject, not a stack of boxed cards.
  const section=el('section','sh-note-group sh-note-document');section.setAttribute('aria-label',group.subject);results.append(section);
  const subjectHeading=el('div','sh-note-document-head');subjectHeading.append(el('small','',group.subject),el('small','',group.chapters.reduce((n,c)=>n+c.notes.length,0)+' 则'));section.append(subjectHeading);
  for(const chapter of group.chapters){
   const folder=el('details','sh-note-folder'),inner=el('div','sh-note-chapter-body'),label=el('div','sh-note-chapter-title');
   label.append(el('strong','',chapter.title),el('small','',chapter.notes.length+' 则'));
   // A verified graph-node topic becomes a subheading only when several
   // notes share it; isolated notes stay directly under the real chapter.
   const groups=new Map();
   for(const n of chapter.notes){const topic=n.source.topicTitle||'';if(!groups.has(topic))groups.set(topic,[]);groups.get(topic).push(n);}
   for(const [topic,entries] of groups){
    if(topic&&entries.length>1&&topic!==chapter.title){
     const sub=el('details','sh-note-topic'),subBody=el('div','sh-note-topic-body'),subTitle=el('div','sh-note-chapter-title');
     subTitle.append(el('strong','',topic),el('small','',entries.length+' 则'));
     for(const n of entries)subBody.append(createRecord(n,focusId));
     disclosure(sub,subTitle,subBody,remembered(sub,'topic:'+notebookSubject+':'+chapter.id+':'+topic,!!q||entries.some(n=>n.id===focusId)));
     inner.append(sub);
    }else for(const n of entries)inner.append(createRecord(n,focusId));
   }
   disclosure(folder,label,inner,remembered(folder,'chapter:'+notebookSubject+':'+chapter.id,!!q||group.chapters.length===1||chapter.notes.some(n=>n.id===focusId)));
   section.append(folder);
  }
  if(focusId){const target=[...results.querySelectorAll('[data-note-id]')].find(x=>x.dataset.noteId===focusId);if(target){target.dataset.noteLocated='true';const label=target.querySelector(':scope > summary');requestAnimationFrame(()=>{if(active()&&target.isConnected){(label||target).scrollIntoView({block:'center'});label?.focus({preventScroll:true});}});}}
 }
 function revealSubject(tab){
  if(!tab)return;
  const left=tab.offsetLeft,right=left+tab.offsetWidth;
  if(left<rail.scrollLeft||right>rail.scrollLeft+rail.clientWidth)rail.scrollTo({left:Math.max(0,left-12),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 }
 function chooseSubject(subject,animate=true){
  const tab=tabs.find(b=>b.dataset.subject===subject);if(!tab)return;
  notebookSubject=subject;
  for(const b of tabs){const selected=b===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;}
  underline.select(tab,animate);revealSubject(tab);renderBook();
 }
 function updateTabs(focusId){
  const q=search.value.trim().normalize('NFKC').toLowerCase(),found=foundNotes(current,q),allSubjects=[...new Set([...destinations.keys(),...current.map(n=>n.source.subject)])];
  if(!allSubjects.length)allSubjects.push('未分类');
  const counts=new Map();for(const n of found)counts.set(n.source.subject,(counts.get(n.source.subject)||0)+1);
  const focus=current.find(n=>n.id===focusId)?.source.subject;
  if(focus&&allSubjects.includes(focus))notebookSubject=focus;
  if(!allSubjects.includes(notebookSubject)||(q&&!counts.has(notebookSubject)&&counts.size))notebookSubject=found.find(n=>allSubjects.includes(n.source.subject))?.source.subject||allSubjects[0];
  if(!notebookSubject)notebookSubject=allSubjects[0];
  if(tabs.map(b=>b.dataset.subject).join('\0')!==allSubjects.join('\0')){
   tabs=allSubjects.map(subject=>{const b=button(subject,()=>chooseSubject(subject),'sh-note-subject-tab');b.dataset.subject=subject;b.setAttribute('role','tab');b.setAttribute('aria-controls',results.id);return b;});
   track.replaceChildren(...tabs,marker);
  }
  for(const b of tabs){const chosen=b.dataset.subject===notebookSubject;b.setAttribute('aria-selected',String(chosen));b.tabIndex=chosen?0:-1;
   b.setAttribute('aria-label',b.dataset.subject+'，'+(counts.get(b.dataset.subject)||0)+' 则笔记');}
  const selected=tabs.find(b=>b.dataset.subject===notebookSubject);underline.select(selected,false);revealSubject(selected);renderBook(focusId);
 }
 track.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!tabs.length)return;e.preventDefault();
  let i=tabs.indexOf(document.activeElement);if(i<0)i=tabs.findIndex(b=>b.dataset.subject===notebookSubject);
  i=e.key==='Home'?0:e.key==='End'?tabs.length-1:Math.max(0,Math.min(tabs.length-1,i+(e.key==='ArrowLeft'?-1:1)));
  chooseSubject(tabs[i].dataset.subject);tabs[i].focus({preventScroll:true});
 };
 async function refresh(focusId){
  const seq=++version;try{
   const all=await notes.list();if(!active()||seq!==version)return;
   current=all.map(n=>({...n,source:effectiveSource(n.source)}));counter.textContent=all.length+' 则 · 本机保存';
   updateTabs(focusId);
   if(fromAgent&&focusId&&!current.some(n=>n.id===focusId))status.textContent='这则笔记可能已删除或暂不可用，已打开知识笔记列表。';
  }catch(e){if(active()&&seq===version)status.textContent='笔记暂不可用：'+e.message;}
 }
 search.oninput=()=>updateTabs();
 if(fromAgent&&!focusId)status.textContent='这条历史记录未关联具体笔记，已打开知识笔记列表。';
 refresh(focusId);
}
window.StudyHubKnowledgeNotesView=Object.freeze({preview,savedReceipt,savedNoteLink,mount,unmount,dismissImport,restoreLayer,transcribeAttachment,openPhotoSheet});
})();
