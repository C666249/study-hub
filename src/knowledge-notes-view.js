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
function richNote(node,text){
 const renderer=window.StudyHubAgentRich?.renderMarkdown;
 if(renderer)renderer(node,text);else node.textContent=text||'';
 return node;
}
function markdownEditor(value){
 const textarea=fieldText('textarea',value,notes.MARKDOWN_MAX);
 textarea.dataset.noteMarkdown='true';textarea.placeholder='## 小标题、**加粗**、==高亮==，也可以粘贴 Markdown 表格';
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
 const format=markdownEditor(args?.bodyMarkdown);
 const noteStatus=statusNode(),actions=el('div','sh-note-actions');
 let attempted=null;
 const save=button('保存到知识笔记',async()=>{
  if(!active()||save.disabled)return;
  let record;
  try{
   const draft={title:titleField.value,points:bits(points.value),pitfalls:bits(pitfalls.value),bodyMarkdown:format.textarea.value};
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
  format.group,sourceDetails(source,followUps),actions,noteStatus);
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
function imageEditor({destinations,close,onSaved,active,onChoice,restoreChoice}){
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
 const defaultSubject=[...destinations.keys()][0]||'';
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
function mount(app,{back,destinations,openSource,openLayer,closeLayer}){
 unmount();let version=0,editor=null,disposed=false;
 const main=el('main','sh-notebook');app.replaceChildren(main);
 const header=el('header','sh-notebook-header');
 const returnButton=button('返回我的',back,'sh-note-action sh-note-back');
 returnButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg><span>返回我的</span>';
 const title=el('h1','','知识笔记'),counter=el('span','sh-note-muted','仅在当前设备保存');
 header.append(returnButton,title,counter);
 const controls=el('div','sh-notebook-controls'),search=fieldText('input','',160);search.type='search';search.placeholder='搜索标题或要点';search.setAttribute('aria-label','搜索知识笔记');
 const results=el('div','sh-note-results'),status=statusNode();
 const active=()=>!disposed&&main.isConnected;
 function dismiss(instant){
  if(!editor)return;
  const record=editor;editor=null;currentImport=null;record.dispose(instant);main.inert=false;
  upload.setAttribute('aria-expanded','false');if(!instant&&isKeyboardLaunch&&upload.isConnected)upload.focus({preventScroll:true});
 }
 const closeEditor=()=>{if(!closeLayer('notes-image'))dismiss(false);};
 let isKeyboardLaunch=false;
 const upload=button('',event=>{
  if(editor){closeEditor();return;}
  if(document.activeElement===search)search.blur();
  isKeyboardLaunch=event.detail===0;
  editor=imageEditor({
   destinations,close:closeEditor,active:()=>active()&&!!editor,onChoice:()=>openLayer('notes-image-choice'),
   restoreChoice:()=>closeLayer('notes-image-choice'),
   onSaved:async note=>{closeEditor();search.value='';status.textContent='✓ 已保存并核对';await refresh(note.id);}
  });
  currentImport={editor,dismiss};
  openLayer('notes-image');main.inert=true;document.body.append(editor.scrim);
  upload.setAttribute('aria-expanded','true');editor.enter(isKeyboardLaunch);
 },'sh-note-action sh-note-new-image');
 upload.innerHTML=noteIcon('photo')+'<span>从图片收录</span>';upload.setAttribute('aria-expanded','false');upload.setAttribute('aria-haspopup','dialog');
 controls.append(well(search,'search'),upload);main.append(header,controls,status,results);
 currentMount=()=>{disposed=true;dismiss(true);};
 function renderBook(all,focusId){
  const q=search.value.trim().normalize('NFKC').toLowerCase();
  const found=q?all.filter(n=>[n.draft.title,...n.draft.points,...n.draft.pitfalls,n.draft.bodyMarkdown||'',n.source.subject,n.source.chapterTitle,n.source.kind==='image'?n.source.question:''].join('\n').normalize('NFKC').toLowerCase().includes(q)):all;
  results.replaceChildren();
  if(!found.length){
   const empty=el('div','sh-note-empty');const book=el('span','sh-note-empty-icon');book.innerHTML=icon;
   empty.append(book,el('strong','',q?'没有找到相关笔记':'还没有知识笔记'),el('p','',q?'试试简短一点的关键词。':'答疑时点「＋ → 整理笔记」，也可以从图片收录。'));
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
      body.append(richItems(n.draft.points));
      if(n.draft.pitfalls.length)body.append(el('strong','','易混点 / 待核实'),richItems(n.draft.pitfalls));
     }
     if(n.draft.bodyMarkdown)body.append(el('strong','',n.origin==='image'?'整理正文 · 非识别原文':'复习正文'),richNote(el('div','sh-note-rich'),n.draft.bodyMarkdown));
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
window.StudyHubKnowledgeNotesView=Object.freeze({preview,mount,unmount,dismissImport,restoreLayer,transcribeAttachment,openPhotoSheet});
})();
