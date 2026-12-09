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
function compose(raw){
 let d;try{d=JSON.parse(raw)}catch(_){return null}
 if(!d||typeof d!=='object'||Array.isArray(d))return null;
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
 if(f){let j=i+1;while(j<lines.length&&!/^\s*\x60{3,}\s*$/.test(lines[j]))j++;const closed=j<lines.length,lang=f[1].toLowerCase(),body=lines.slice(i+1,j).join('\n');if(!final&&i===lines.length-1&&!source.endsWith('\n'))break;if(['composeview','json','tool_calls'].includes(lang)){
 if(closed||final){let view=lang==='composeview'?compose(body):null;if(lang==='json'){try{const obj=JSON.parse(body);if(!obj?.tool_calls&&!obj?.answer)view=el('pre','agent-rich-code',body)}catch(_){}}out.push({key:lang+body,node:view||el('div','agent-rich-note','结构化内容暂不支持显示，请让助手改用文字或表格。')})}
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
root.StudyHubAgentRich=Object.freeze({render,compose});
})(globalThis);
