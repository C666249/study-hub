/* Safe DOM renderer: no HTML injection, dynamic code or model-controlled actions. */
(function(root){
'use strict';
const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!==undefined)e.textContent=String(s);return e};
const str=(x,n=3000)=>typeof x==='string'?x.slice(0,n):'';
// Bounded Markdown inline grammar, built exclusively with inert DOM text nodes.
function inline(target,text,depth=0){
 text=String(text||'');if(depth>4){target.append(document.createTextNode(text));return target}
 const re=/(\x60[^\x60\n]+\x60|\*\*\*[^*\n]+\*\*\*|___[^_\n]+___|\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|~~[^~\n]+~~|\*[^*\n]+\*|(?<![\w])_[^_\n]+_(?![\w])|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;let last=0,m;
 while((m=re.exec(text))){
  target.append(document.createTextNode(text.slice(last,m.index)));const v=m[0];let n;
  if(v[0]==='\x60')n=el('code','',v.slice(1,-1));
  else if(v.startsWith('***')||v.startsWith('___')){n=el('strong');n.append(inline(el('em'),v.slice(3,-3),depth+1))}
  else if(v.startsWith('**')||v.startsWith('__'))n=inline(el('strong'),v.slice(2,-2),depth+1);
  else if(v.startsWith('=='))n=inline(el('mark','agent-key-highlight'),v.slice(2,-2),depth+1);
  else if(v.startsWith('~~'))n=inline(el('del'),v.slice(2,-2),depth+1);
  else if(v[0]==='*'||v[0]==='_')n=inline(el('em'),v.slice(1,-1),depth+1);
  else{const a=v.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);n=el('a','',a[1]);n.href=a[2];n.target='_blank';n.rel='noopener noreferrer'}
  target.append(n);last=re.lastIndex;
 }
 target.append(document.createTextNode(text.slice(last)));return target;
}
const cells=s=>s.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,'|'));
const divider=s=>/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(s||'');
function table(headers,rows){
 const wrap=el('div','agent-rich-table-scroll'),t=el('table','agent-rich-table'),head=el('thead'),tr=el('tr');
 for(const h of headers)tr.append(inline(el('th'),h));head.append(tr);t.append(head);
 const body=el('tbody');for(const row of rows){const r=el('tr');for(let i=0;i<headers.length;i++)r.append(inline(el('td'),row[i]||''));body.append(r)}t.append(body);wrap.append(t);return wrap;
}
// Artifact data is declarative. Never run model code or follow model-supplied download URLs.
const MIME=Object.freeze({docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',md:'text/markdown',txt:'text/plain',csv:'text/csv'});
const enc=s=>new TextEncoder().encode(s);
const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function concat(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
function zip(files){
 const local=[],central=[];let off=0,cdSize=0;
 for(const [name,text] of Object.entries(files)){const n=enc(name),b=enc(text),crc=crc32(b);
  const h=new Uint8Array(30),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);
  const c=new Uint8Array(46),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint16(14,33,true);w.setUint32(16,crc,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,off,true);
  local.push(h,n,b);central.push(c,n);off+=h.length+n.length+b.length;cdSize+=c.length+n.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer),count=Object.keys(files).length;e.setUint32(0,0x06054b50,true);e.setUint16(8,count,true);e.setUint16(10,count,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);return concat([...local,...central,end]);
}
function word(title,body){
 const p=(t,size,bold=false)=>'<w:p><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft YaHei"/>'+(bold?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(t)+'</w:t></w:r></w:p>';
 const lines=body.replace(/\r\n?/g,'\n').split('\n').map(line=>{const h=line.match(/^(#{1,6})\s+(.*)$/);return h?p(h[2],h[1].length===1?32:28,true):p(line.replace(/\*\*(.+?)\*\*/g,'$1'),22)}).join('');
 return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+p(title,36,true)+lines+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>'});
}
function artifact(d){
 const format=String(d.format||'').toLowerCase();if(!Object.hasOwn(MIME,format)||typeof d.title!=='string'||!d.title.trim()||d.title.length>120)return null;
 const title=d.title.trim(),base=String(d.filename||title).replace(/\.(docx|md|txt|csv)$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,80)||'StudyHub';
 let bytes;
 if(format==='csv'){
  if(!Array.isArray(d.rows)||!d.rows.length||d.rows.length>200||d.rows.some(row=>!Array.isArray(row)||!row.length||row.length>30||row.length!==d.rows[0].length||row.some(x=>!['string','number','boolean'].includes(typeof x)||String(x).length>2000)))return null;
  // Text that could be interpreted as a spreadsheet formula is escaped.
  const cell=x=>{let s=String(x);if(typeof x==='string'&&/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  bytes=enc('\ufeff'+d.rows.map(row=>row.map(cell).join(',')).join('\r\n'));
 }else{
  if(typeof d.content!=='string'||!d.content.trim()||d.content.length>50000)return null;
  bytes=format==='docx'?word(title,d.content):enc((format==='md'?'# ':'')+title+'\n\n'+d.content);
 }
 if(!bytes.length||bytes.length>1024*1024)return null;
 return {filename:base+'.'+format,title,format,mime:MIME[format],bytes};
}
function artifactCard(d){
 let f;try{f=artifact(d)}catch(_){return null}if(!f)return null;
 const card=el('section','agent-rich-card agent-artifact'),row=el('div','agent-artifact-main'),mark=el('span','agent-artifact-icon');mark.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v13H5V3zM14 3v6h5M8 13h8M8 17h6"/></svg>';
 const info=el('div','agent-artifact-info');info.append(el('strong','',f.filename),el('small','',f.format.toUpperCase()+' · '+(f.bytes.length/1024).toFixed(1)+' KB'));
 row.append(mark,info);const btn=el('button','agent-artifact-download','保存文件');btn.type='button';const status=el('p','agent-rich-note');status.setAttribute('role','status');status.hidden=true;
 const feedback=t=>{status.textContent=t;status.hidden=false};
 btn.onclick=()=>{
  try{
   let bridge=root.StudyHubChrome;try{bridge=bridge||root.parent?.StudyHubChrome}catch(_){}
   if(bridge&&typeof bridge.saveAgentArtifact==='function'){
    let binary='';for(let i=0;i<f.bytes.length;i+=8192)binary+=String.fromCharCode(...f.bytes.subarray(i,i+8192));
    if(!bridge.saveAgentArtifact(f.filename,f.mime,btoa(binary)))throw Error('原生保存请求被拒绝');
    feedback('请在系统文件选择器中选择保存位置。');return;
   }
   if(/StudyHubAndroid\//.test(navigator.userAgent)){feedback('当前 APP 不支持文件保存，请更新到支持文件产物的正式版本，或在浏览器打开 Study Hub。');return;}
   const url=URL.createObjectURL(new Blob([f.bytes],{type:f.mime})),a=el('a');a.href=url;a.download=f.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);feedback('已发起浏览器下载。');
  }catch(_){feedback('保存未完成，请重试。')}
 };
 const actions=el('div','agent-artifact-actions'),preview=el('button','agent-artifact-download','预览'),share=el('button','agent-artifact-download','分享');preview.type=share.type='button';
 preview.onclick=()=>{if(typeof root.StudyHubArtifactPreview==='function')root.StudyHubArtifactPreview(f,d.format==='csv'?d.rows.map(r=>r.join(' | ')).join('\n'):d.content);else feedback('预览暂不可用，请保存后打开。')};
 share.onclick=async()=>{try{let bridge=root.StudyHubChrome;try{bridge=bridge||root.parent?.StudyHubChrome}catch(_){}
  if(bridge&&typeof bridge.shareAgentArtifact==='function'){let binary='';for(let i=0;i<f.bytes.length;i+=8192)binary+=String.fromCharCode(...f.bytes.subarray(i,i+8192));if(!bridge.shareAgentArtifact(f.filename,f.mime,btoa(binary)))throw Error('share rejected');feedback('请先选择文件保存位置，随后打开系统分享。');return}
  const file=new File([f.bytes],f.filename,{type:f.mime});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});feedback('已交给系统分享。')}else feedback('当前环境不支持直接分享，请先保存文件。')
 }catch(e){feedback(e?.name==='AbortError'?'已取消分享。':'分享未完成，请先保存文件。')}};
 actions.append(preview,btn,share);card.append(row,actions,status);return card;
}

// FMV-AGENT-OUTPUT-001 fixed source 943ab5e, scoped to current Study Hub palette.
const fmvVisual=(()=>{
/* Typed Agent output; bounded data, never arbitrary executable model UI. */
'use strict';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),plain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const fail=s=>{throw Error(s);};
function obj(o,keys){if(!plain(o)||Object.keys(o).some(k=>!keys.includes(k)))fail('输出字段不正确');}
function str(s,n=300,empty=false){if(typeof s!=='string'||s.length>n||(!empty&&!s.trim()))fail('输出文本不正确');return s;}
function arr(a,min,max){if(!Array.isArray(a)||a.length<min||a.length>max)fail('输出数量超限');return a;}
function number(n){if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e12)fail('图表数字不正确');return n;}
const formats=['docx','pdf','html','md','json','txt'];
function validateBlock(b){
 if(!plain(b))fail('输出块不正确');
 if(b.type==='markdown'){obj(b,['type','text']);return {type:b.type,text:str(b.text,6000)};}
 if(b.type==='chart'){
  obj(b,['type','title','kind','unit','data','note']);
  if(!['bar','line','pie'].includes(b.kind))fail('未知图表');
  const data=arr(b.data,1,30).map(p=>{obj(p,['label','value']);return {label:str(p.label,80),value:number(p.value)};});
  if(b.kind==='pie'&&(data.some(p=>p.value<0)||!data.some(p=>p.value>0)))fail('饼图必须是非负且总量大于零');
  return {type:b.type,title:str(b.title,160),kind:b.kind,unit:own(b,'unit')?str(b.unit,16,true):'',data,note:own(b,'note')?str(b.note,400,true):''};
 }
 if(b.type==='table'){
  obj(b,['type','title','columns','rows','note']);const columns=arr(b.columns,1,8).map(x=>str(x,80));
  const rows=arr(b.rows,0,50).map(row=>{if(!Array.isArray(row)||row.length!==columns.length)fail('表格列数不一致');return row.map(x=>typeof x==='number'?number(x):str(x,400,true));});
  return {type:b.type,title:str(b.title,160),columns,rows,note:own(b,'note')?str(b.note,400,true):''};
 }
 if(b.type==='mindmap'){
  obj(b,['type','title','root']);let count=0;
  const node=(n,depth)=>{obj(n,['label','children']);if(++count>48||depth>5)fail('导图节点或层级超限');return {label:str(n.label,100),children:own(n,'children')?arr(n.children,0,12).map(x=>node(x,depth+1)):[]};};
  return {type:b.type,title:str(b.title,160),root:node(b.root,0)};
 }
 if(b.type==='artifact'){
  obj(b,['type','title','format','content']);if(!formats.includes(b.format))fail('不支持的文件格式');
  let content=str(b.content,18000);
  if(b.format==='json'){try{const v=JSON.parse(content);if(v===null||typeof v!=='object')fail('JSON 文件须为对象或数组');content=JSON.stringify(v,null,2);}catch(_){fail('无效 JSON 文件内容');}}
  if(content.length>24000)fail('文件内容过长');
  return {type:b.type,title:str(b.title,100),format:b.format,content};
 }
 fail('未知输出类型');
}
function validateOutput(blocks){return arr(blocks,1,6).map(validateBlock);}
const protocol='还可输出 {"output":[...]}，每次最多6块，块类型：{"type":"markdown","text":"正文"}；{"type":"chart","title":"标题","kind":"bar|line|pie","unit":"单位","data":[{"label":"标签","value":1}],"note":"数据来源"}；{"type":"table","title":"标题","columns":["列"],"rows":[["值"]]}；{"type":"mindmap","title":"标题","root":{"label":"中心","children":[{"label":"分支"}]}}；{"type":"artifact","title":"文件名不含扩展名","format":"docx|pdf|html|md|json|txt","content":"Markdown 正文（docx/pdf/html/md）或实际 JSON 字符串、TXT"}。仅用户要求文件时输出 artifact，不输出任意 HTML/JS/SVG 代码；文件由宿主真实生成。真实使用统计先调用 note_activity / todo_stats，宿主已呈现真实图表，不重复编造数字；根据实际笔记生成导图或文档先检索后 read_note。用户给定数据/概念示例可用 chart/table，并明确来源。';
const NS='http://www.w3.org/2000/svg',colors=['#6258aa','#759b91','#91a3c0','#c0a37f','#b6a0bb','#7b9caa'];
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function svgEl(tag,props={},text){const e=document.createElementNS(NS,tag);Object.entries(props).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!=null)e.textContent=text;return e;}
function svg(w,h){const s=svgEl('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img'});s.append(svgEl('rect',{width:w,height:h,fill:'transparent',rx:10}));return s;}
const clipLabel=(s,n=15)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s;
function label(s,x,y,t,props={}){s.append(svgEl('text',{x,y,fill:'currentColor','font-size':12,'font-family':'sans-serif',...props},t));}
function chartSvg(b){
 const w=420,n=b.data.length,h=b.kind==='bar'?Math.max(155,n*27+24):b.kind==='pie'?Math.max(255,Math.ceil(n/2)*24+20):255,s=svg(w,h);
 const min=Math.min(0,...b.data.map(x=>x.value)),max=Math.max(0,...b.data.map(x=>x.value)),span=max-min||1;
 if(b.kind==='bar'){const start=142,width=217,zero=start+(0-min)/span*width;s.append(svgEl('line',{x1:zero,y1:8,x2:zero,y2:h-12,stroke:'#d8ceda'}));b.data.forEach((p,i)=>{const y=12+i*27,x=start+(p.value-min)/span*width;label(s,6,y+14,clipLabel(p.label,12));s.append(svgEl('rect',{x:Math.min(zero,x),y,width:Math.max(0,Math.abs(x-zero)),height:16,rx:4,fill:colors[i%colors.length]}));label(s,414,y+13,String(p.value)+b.unit,{'text-anchor':'end','font-size':10});});}
 else if(b.kind==='line'){const x=i=>25+(n===1?0:i/(n-1))*370,y=v=>208-(v-min)/span*178;s.append(svgEl('line',{x1:25,x2:395,y1:y(0),y2:y(0),stroke:'#ded5df'}));s.append(svgEl('polyline',{points:b.data.map((p,i)=>x(i)+','+y(p.value)).join(' '),fill:'none',stroke:colors[0],'stroke-width':2.5,'stroke-linejoin':'round'}));b.data.forEach((p,i)=>{s.append(svgEl('circle',{cx:x(i),cy:y(p.value),r:3.5,fill:colors[0]}));if(n<=10||i%Math.ceil(n/10)===0||i===n-1){label(s,x(i),y(p.value)-7,String(p.value),{'text-anchor':'middle','font-size':10});label(s,x(i),230,clipLabel(p.label,6),{'text-anchor':'middle','font-size':9});}});}
 else {const total=b.data.reduce((a,p)=>a+p.value,0),r=76,circ=2*Math.PI*r;let acc=0;b.data.forEach((p,i)=>{const len=p.value/total*circ;if(len>0)s.append(svgEl('circle',{cx:105,cy:105,r,fill:'none',stroke:colors[i%colors.length],'stroke-width':29,'stroke-dasharray':len+' '+(circ-len),'stroke-dashoffset':-acc,transform:'rotate(-90 105 105)'}));acc+=len;});label(s,105,110,String(Math.round(total*100)/100),{'text-anchor':'middle','font-size':18});b.data.slice(0,10).forEach((p,i)=>{s.append(svgEl('rect',{x:210,y:14+i*23,width:10,height:10,rx:3,fill:colors[i%colors.length]}));label(s,225,23+i*23,clipLabel(p.label,10)+' '+Math.round(p.value/total*100)+'%',{'font-size':11});});if(n>10)label(s,210,248,'其余请查看数据表',{ 'font-size':10});}
 s.setAttribute('aria-label',b.title);return s;
}
function mapLayout(root,collapsed=new Set()){
 const nodes=[],links=[];let leaf=0,depthMax=0;
 function walk(n,depth,key,parent){
  depthMax=Math.max(depthMax,depth);const rec={node:n,depth,key,x:12+depth*190,y:0};nodes.push(rec);if(parent)links.push([parent,rec]);
  const kids=collapsed.has(key)?[]:n.children;
  if(!kids.length)rec.y=14+leaf++*62;
  else {const c=kids.map((child,i)=>walk(child,depth+1,key+'.'+i,rec));rec.y=(c[0].y+c.at(-1).y)/2;}return rec;
 }
 walk(root,0,'0',null);return {nodes,links,width:Math.max(300,depthMax*190+190),height:Math.max(80,leaf*62+18)};
}
function mapSvg(b,collapsed,onToggle){
 const layout=mapLayout(b.root,collapsed),s=svg(layout.width,layout.height);
 for(const [a,z] of layout.links){const x=a.x+168,y=a.y+23,X=z.x,Y=z.y+23;s.append(svgEl('path',{d:'M'+x+' '+y+' C'+(x+11)+' '+y+' '+(X-11)+' '+Y+' '+X+' '+Y,fill:'none',stroke:colors[z.depth%colors.length],'stroke-width':1.6}));}
 for(const r of layout.nodes){const g=svgEl('g',{transform:'translate('+r.x+' '+r.y+')'});g.append(svgEl('rect',{width:168,height:46,rx:8,fill:colors[r.depth%colors.length],opacity:.22}));const chars=Array.from(r.node.label);g.append(svgEl('text',{x:8,y:18,fill:'currentColor','font-size':12,'font-family':'sans-serif'},chars.slice(0,12).join('')));if(chars.length>12)g.append(svgEl('text',{x:8,y:34,fill:'currentColor','font-size':12,'font-family':'sans-serif'},clipLabel(chars.slice(12).join(''),12)));g.append(svgEl('title',{},r.node.label));if(r.node.children.length){g.append(svgEl('text',{x:161,y:26,fill:'currentColor','text-anchor':'end','font-size':14},collapsed.has(r.key)?'+':'−'));if(onToggle){g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',r.node.label+' 展开或收起');g.addEventListener('click',()=>onToggle(r.key));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onToggle(r.key);}});}}s.append(g);}
 s.setAttribute('aria-label',b.title);return s;
}
function renderVisual(raw,{onImage,onTable}={}){
 const b=validateBlock(raw);if(!['chart','mindmap','table'].includes(b.type))fail('不是可视化块');
 const root=el('section',null,'fmv-agent-output'),head=el('strong',b.title),viewport=el('div',null,'fmv-output-viewport'),controls=el('div',null,'fmv-output-actions');root.append(head,viewport,controls);
 const btn=(t,fn)=>{const e=el('button',t);e.type='button';e.onclick=fn;controls.append(e);return e;};
 let current=null,collapsed=new Set(),kind=b.kind,tableMode=false;
 function tableView(columns,rows){const table=el('table'),thead=el('thead'),hr=el('tr'),tbody=el('tbody');columns.forEach(c=>hr.append(el('th',c)));thead.append(hr);table.append(thead,tbody);rows.forEach(r=>{const row=el('tr');r.forEach(c=>row.append(el('td',c)));tbody.append(row);});viewport.append(table);}
 function draw(){viewport.replaceChildren();if(b.type==='chart'){current=chartSvg({...b,kind});if(tableMode){tableView(['标签','数值'+(b.unit?'（'+b.unit+'）':'')],b.data.map(x=>[x.label,x.value]));return;}}else if(b.type==='mindmap')current=mapSvg(b,collapsed,key=>{if(collapsed.has(key))collapsed.delete(key);else collapsed.add(key);draw();});else{tableView(b.columns,b.rows);return;}viewport.append(current);}
 draw();
 if(b.type==='chart'){btn('切换图表',()=>{const kinds=['bar','line',...(b.data.every(p=>p.value>=0)&&b.data.some(p=>p.value>0)?['pie']:[])];kind=kinds[(kinds.indexOf(kind)+1)%kinds.length];tableMode=false;draw();});const dataBtn=btn('查看数据',()=>{tableMode=!tableMode;dataBtn.textContent=tableMode?'查看图表':'查看数据';draw();});}
 if(b.type==='mindmap'){btn('全部展开',()=>{collapsed.clear();draw();});btn('收起分支',()=>{collapsed=new Set(b.root.children.map((_,i)=>'0.'+i));draw();});}
 if(b.type==='chart'||b.type==='mindmap'){if(onImage)btn('生成 PNG',()=>onImage(current,b.title));}
 if(onTable&&(b.type==='chart'||b.type==='table'))btn('导出 CSV',()=>onTable(b));
 if(b.note)root.append(el('small',b.note,'fmv-output-note'));
 return root;
}
function csvFor(b){const rows=b.type==='chart'?[['标签','数值'],...b.data.map(p=>[p.label,p.value])]:[b.columns,...b.rows];return rows.map(r=>r.map(v=>{let s=String(v);if(/^[\s]*[=+\-@]/.test(s)&&typeof v!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
async function svgPng(s){
 const w=Number(s.getAttribute('width')),h=Number(s.getAttribute('height'));if(!w||!h||w*h>4000000)fail('图像尺寸过大');
 const factor=Math.min(2,1800/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.ceil(w*factor);canvas.height=Math.ceil(h*factor);
 const image=new Image(),url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml;charset=utf-8'}));
 try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('图像转换失败'));image.src=url;});const ctx=canvas.getContext('2d');if(!ctx)fail('画布不可用');ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png').split(',')[1];}finally{URL.revokeObjectURL(url);}
}
return {renderVisual,validateBlock,csvFor};
})();
function compose(raw){
 let d;try{d=JSON.parse(raw)}catch(_){return null}
 if(!d||typeof d!=='object'||Array.isArray(d))return null;
 if(d.type==='artifact')return artifactCard(d);
 if(d.type==='chart'||d.type==='mindmap'||(d.type==='table'&&Array.isArray(d.columns))){try{return fmvVisual.renderVisual(d)}catch(_){return null}}
 if(d.type==='card')d={...d,type:'cards'};
 if(d.type==='table'&&Array.isArray(d.headers)&&d.headers.length>0&&d.headers.length<=12&&d.headers.every(x=>typeof x==='string')&&Array.isArray(d.rows)&&d.rows.length<=80&&d.rows.every(r=>Array.isArray(r)&&r.length===d.headers.length&&r.every(x=>['string','number'].includes(typeof x))))return table(d.headers.map(x=>str(x,200)),d.rows.map(r=>r.map(x=>String(x).slice(0,1200))));
 if(['cards','steps'].includes(d.type)&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=20&&d.items.every(x=>x&&typeof x.title==='string'&&typeof x.text==='string')){
 const wrap=el('div','agent-rich-'+d.type);d.items.forEach((x,i)=>{const card=el('div','agent-rich-card');card.append(inline(el('strong'),(d.type==='steps'?(i+1)+'. ':'')+str(x.title,200)),inline(el('p'),str(x.text)));wrap.append(card)});return wrap}
 if(d.type==='bar'&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=20&&d.items.every(x=>x&&typeof x.label==='string'&&Number.isFinite(x.value)&&x.value>=0)){
 const wrap=el('div','agent-rich-chart');if(d.title)wrap.append(el('strong','',str(d.title,200)));const max=Math.max(1,...d.items.map(x=>x.value));for(const x of d.items){const row=el('div','agent-rich-bar'),label=el('div','agent-rich-bar-label');label.append(el('span','',str(x.label,100)),el('b','',x.value+(d.unit?' '+str(d.unit,30):'')));const track=el('div','agent-rich-track'),bar=el('div','agent-rich-fill');bar.style.width=x.value/max*100+'%';track.append(bar);row.append(label,track);wrap.append(row)}return wrap}
 return null;
}
function blocks(raw,final,markdownOnly=false){
 const plain=String(raw||'').replace(/\r\n?/g,'\n');
 const source=markdownOnly?plain:plain.replace(/<\/?answer\s*>/gi,'').replace(/<composeview\b[^>]*>/gi,'\n\x60\x60\x60composeview\n').replace(/<\/composeview\s*>/gi,'\n\x60\x60\x60\n');
 const lines=source.split('\n'),out=[];let i=0;
 while(i<lines.length){
 let l=lines[i];if(!l.trim()){i++;continue}
 const f=l.match(/^\s*\x60{3,}\s*([\w-]*)\s*$/);
 if(f){let j=i+1;while(j<lines.length&&!/^\s*\x60{3,}\s*$/.test(lines[j]))j++;const closed=j<lines.length,lang=f[1].toLowerCase(),body=lines.slice(i+1,j).join('\n');if(!final&&i===lines.length-1&&!source.endsWith('\n'))break;if(!markdownOnly&&['composeview','json','tool_calls','artifact'].includes(lang)){
 if(closed||final){let view=(lang==='composeview'||lang==='artifact')?compose(body):null;if(lang==='json'){try{const obj=JSON.parse(body);if(obj&&['card','cards','steps','table','bar','artifact','chart','mindmap'].includes(obj.type))view=compose(body);else if(!obj?.tool_calls&&!obj?.answer)view=el('pre','agent-rich-code',body)}catch(_){}}out.push({key:lang+body,node:view||el('div','agent-rich-note','结构化内容暂不支持显示，请让助手改用文字或表格。')})}
 }else{if(closed||final)out.push({key:'code'+body,node:el('pre','agent-rich-code',body)});else out.push({key:'code'+body,node:el('pre','agent-rich-code',body)})}i=closed?j+1:j;continue}
 // Withhold half-written protocol fences and raw composition commands.
 if(!markdownOnly&&/^\s*(?:\x60{1,3}(?:composeview|json)?|<\/?(?:composeview|answer|think|tool_calls)[^>]*)\s*$/i.test(l)){i++;continue}
 if(l.includes('|')&&divider(lines[i+1])){let j=i+2;while(j<lines.length&&lines[j].includes('|')&&lines[j].trim())j++;let rows=lines.slice(i+2,j);if(!final&&j===lines.length&&!source.endsWith('\n'))rows=rows.slice(0,-1);const h=cells(l);out.push({key:'table'+l+rows.join('\n'),node:table(h,rows.map(cells))});i=j;continue}
 if(!final&&l.includes('|')&&i>=lines.length-2){break}
 const h=l.match(/^\s*(#{1,6})\s+(.+)/);if(h){out.push({key:l,node:inline(el('h'+Math.min(4,h[1].length)),h[2])});i++;continue}
 const li=l.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)/);if(li){const list=el(li[2]?'ol':'ul');let j=i;while(j<lines.length){const m=lines[j].match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)/);if(!m||!!m[2]!==!!li[2])break;list.append(inline(el('li'),m[3]));j++}out.push({key:lines.slice(i,j).join('\n'),node:list});i=j;continue}
 if(/^\s*>/.test(l)){out.push({key:l,node:inline(el('blockquote'),l.replace(/^\s*>\s?/,''))});i++;continue}
 if(/^\s*[-*_]{3,}\s*$/.test(l)){out.push({key:l,node:el('hr')});i++;continue}
 // Unknown tags are inert; strip only protocol tags, never execute HTML.
 out.push({key:l,node:inline(el('p'),markdownOnly?l:l.replace(/<\/?(?:composeview|answer|tool_calls|think|analysis|reasoning)\b[^>]*>/gi,''))});i++;
 }
 return out;
}
function render(target,raw,final=false){
 const next=blocks(raw,final),old=target._agentBlocks||[];
 let i=0;while(i<old.length&&i<next.length&&old[i].key===next[i].key){next[i].node=old[i].node;i++}
 for(let j=old.length-1;j>=i;j--)old[j].node.remove();
 for(let j=i;j<next.length;j++)target.append(next[j].node);
 target._agentBlocks=next;
}
function renderMarkdown(target,raw){target.replaceChildren(...blocks(raw,true,true).map(b=>b.node));}
root.StudyHubAgentRich=Object.freeze({render,renderMarkdown,compose,artifact});
})(globalThis);
