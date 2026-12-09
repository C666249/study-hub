/* Safe DOM renderer: no HTML injection, dynamic code or model-controlled actions. */
(function(root){
'use strict';
const el=(t,c,s)=>{const e=document.createElement(t);if(c)e.className=c;if(s!==undefined)e.textContent=String(s);return e};
const str=(x,n=3000)=>typeof x==='string'?x.slice(0,n):'';
function inline(target,text){
 const re=/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;let last=0,m;
 while((m=re.exec(text))){target.append(document.createTextNode(text.slice(last,m.index)));const v=m[0];let n;
 if(v[0]==='\x60')n=el('code','',v.slice(1,-1));else if(v.startsWith('**')||v.startsWith('__'))n=el('strong','',v.slice(2,-2));else if(v[0]==='*')n=el('em','',v.slice(1,-1));else{const a=v.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);n=el('a','',a[1]);n.href=a[2];n.target='_blank';n.rel='noopener noreferrer'}target.append(n);last=re.lastIndex;
 }target.append(document.createTextNode(text.slice(last)));return target;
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
 card.append(row,btn,status);return card;
}

function compose(raw){
 let d;try{d=JSON.parse(raw)}catch(_){return null}
 if(!d||typeof d!=='object'||Array.isArray(d))return null;
 if(d.type==='artifact')return artifactCard(d);
 if(d.type==='card')d={...d,type:'cards'};
 if(d.type==='table'&&Array.isArray(d.headers)&&d.headers.length>0&&d.headers.length<=12&&d.headers.every(x=>typeof x==='string')&&Array.isArray(d.rows)&&d.rows.length<=80&&d.rows.every(r=>Array.isArray(r)&&r.length===d.headers.length&&r.every(x=>['string','number'].includes(typeof x))))return table(d.headers.map(x=>str(x,200)),d.rows.map(r=>r.map(x=>String(x).slice(0,1200))));
 if(['cards','steps'].includes(d.type)&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=20&&d.items.every(x=>x&&typeof x.title==='string'&&typeof x.text==='string')){
 const wrap=el('div','agent-rich-'+d.type);d.items.forEach((x,i)=>{const card=el('div','agent-rich-card');card.append(inline(el('strong'),(d.type==='steps'?(i+1)+'. ':'')+str(x.title,200)),inline(el('p'),str(x.text)));wrap.append(card)});return wrap}
 if(d.type==='bar'&&Array.isArray(d.items)&&d.items.length>0&&d.items.length<=20&&d.items.every(x=>x&&typeof x.label==='string'&&Number.isFinite(x.value)&&x.value>=0)){
 const wrap=el('div','agent-rich-chart');if(d.title)wrap.append(el('strong','',str(d.title,200)));const max=Math.max(1,...d.items.map(x=>x.value));for(const x of d.items){const row=el('div','agent-rich-bar'),label=el('div','agent-rich-bar-label');label.append(el('span','',str(x.label,100)),el('b','',x.value+(d.unit?' '+str(d.unit,30):'')));const track=el('div','agent-rich-track'),bar=el('div','agent-rich-fill');bar.style.width=x.value/max*100+'%';track.append(bar);row.append(label,track);wrap.append(row)}return wrap}
 return null;
}
function blocks(raw,final){
 const source=String(raw||'').replace(/\r\n?/g,'\n').replace(/<\/?answer\s*>/gi,'').replace(/<composeview\b[^>]*>/gi,'\n\x60\x60\x60composeview\n').replace(/<\/composeview\s*>/gi,'\n\x60\x60\x60\n');
 const lines=source.split('\n'),out=[];let i=0;
 while(i<lines.length){
 let l=lines[i];if(!l.trim()){i++;continue}
 const f=l.match(/^\s*\x60{3,}\s*([\w-]*)\s*$/);
 if(f){let j=i+1;while(j<lines.length&&!/^\s*\x60{3,}\s*$/.test(lines[j]))j++;const closed=j<lines.length,lang=f[1].toLowerCase(),body=lines.slice(i+1,j).join('\n');if(!final&&i===lines.length-1&&!source.endsWith('\n'))break;if(['composeview','json','tool_calls','artifact'].includes(lang)){
 if(closed||final){let view=(lang==='composeview'||lang==='artifact')?compose(body):null;if(lang==='json'){try{const obj=JSON.parse(body);if(obj&&['card','cards','steps','table','bar','artifact'].includes(obj.type))view=compose(body);else if(!obj?.tool_calls&&!obj?.answer)view=el('pre','agent-rich-code',body)}catch(_){}}out.push({key:lang+body,node:view||el('div','agent-rich-note','结构化内容暂不支持显示，请让助手改用文字或表格。')})}
 }else{if(closed||final)out.push({key:'code'+body,node:el('pre','agent-rich-code',body)});else out.push({key:'code'+body,node:el('pre','agent-rich-code',body)})}i=closed?j+1:j;continue}
 // Withhold half-written protocol fences and raw composition commands.
 if(/^\s*(?:\x60{1,3}(?:composeview|json)?|<\/?(?:composeview|answer|think|tool_calls)[^>]*)\s*$/i.test(l)){i++;continue}
 if(l.includes('|')&&divider(lines[i+1])){let j=i+2;while(j<lines.length&&lines[j].includes('|')&&lines[j].trim())j++;let rows=lines.slice(i+2,j);if(!final&&j===lines.length&&!source.endsWith('\n'))rows=rows.slice(0,-1);const h=cells(l);out.push({key:'table'+l+rows.join('\n'),node:table(h,rows.map(cells))});i=j;continue}
 if(!final&&l.includes('|')&&i>=lines.length-2){break}
 const h=l.match(/^\s*(#{1,6})\s+(.+)/);if(h){out.push({key:l,node:inline(el('h'+Math.min(4,h[1].length)),h[2])});i++;continue}
 const li=l.match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)/);if(li){const list=el(li[2]?'ol':'ul');let j=i;while(j<lines.length){const m=lines[j].match(/^\s*(?:([-+*])|(\d+)[.)])\s+(.+)/);if(!m||!!m[2]!==!!li[2])break;list.append(inline(el('li'),m[3]));j++}out.push({key:lines.slice(i,j).join('\n'),node:list});i=j;continue}
 if(/^\s*>/.test(l)){out.push({key:l,node:inline(el('blockquote'),l.replace(/^\s*>\s?/,''))});i++;continue}
 if(/^\s*[-*_]{3,}\s*$/.test(l)){out.push({key:l,node:el('hr')});i++;continue}
 // Unknown tags are inert; strip only protocol tags, never execute HTML.
 out.push({key:l,node:inline(el('p'),l.replace(/<\/?(?:composeview|answer|tool_calls|think|analysis|reasoning)\b[^>]*>/gi,''))});i++;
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
root.StudyHubAgentRich=Object.freeze({render,compose,artifact});
})(globalThis);
