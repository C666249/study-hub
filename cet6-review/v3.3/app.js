"use strict";
const LESSONS=window.SIX_LESSONS;
const icons={home:'<path d="M3 10 12 3l9 7v10h-6v-6H9v6H3z"/>',review:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M8 8h9M8 12h9M8 16h6"/>',words:'<path d="M4 5h7a3 3 0 0 1 3 3v12a5 5 0 0 0-4-2H4zM20 5h-3a3 3 0 0 0-3 3"/><path d="M20 5v13h-2a5 5 0 0 0-4 2"/>',quiz:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="m8 12 2 2 5-5M8 17h7"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',back:'<path d="m15 5-7 7 7 7"/>',eye:'<path d="M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="m3 3 18 18"/>',star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',next:'<path d="m9 5 7 7-7 7"/>',check:'<path d="m5 12 4 4L19 6"/>'};
const svg=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[n]+'</svg>';
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=s=>document.querySelector(s), root=$("#root"), dock=$("#dock"), reduced=matchMedia("(prefers-reduced-motion: reduce)");
let store={};try{store=JSON.parse(localStorage.getItem("six-review-v1")||"{}")||{}}catch(e){};function save(){try{localStorage.setItem("six-review-v1",JSON.stringify(store))}catch(e){}}
let tab="home", sub="sentences", filter="全部", query="", active=LESSONS[0].id, idx=0, onlyStar=false, observer, seen=new Set(), scrolls={};
const L=()=>LESSONS.find(l=>l.id===active)||LESSONS[0];
const writing=()=>L().type==="写作";
const reading=()=>L().type==="阅读";
const routeHash=()=>"#"+tab+"/"+(tab==="review"?sub:"_")+"/"+encodeURIComponent(active);
const scrollKey=()=>active+":"+tab+":"+sub;
function state(){const id=L().id;return store[id]||(store[id]={seen:{},words:{},stars:{},answers:{},note:""})}
function count(obj){return Object.values(obj||{}).filter(Boolean).length}
function answers(){return state().answers}
function correct(){return L().quiz.filter((q,i)=>answers()[i]===q[2]).length}
function thumb(el,animate=true){if(!el)return;const b=el.querySelector("button.on"),t=el.querySelector(".thumb");if(!b||!t)return;t.style.width=b.offsetWidth+"px";t.style.transform="translate3d("+b.offsetLeft+"px,0,0)";if(animate&&!reduced.matches){t.classList.remove("gel");void t.offsetWidth;t.classList.add("gel")}}
const tabs=[["home","复盘"],["review","精批"],["words","词汇"],["quiz","练习"]];
dock.insertAdjacentHTML("beforeend",tabs.map(([k,n])=>'<button class="tab" data-tab="'+k+'">'+svg(k)+'<span>'+n+'</span></button>').join(""));
function place(){dock.querySelectorAll("button").forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle("on",on);b.setAttribute("aria-current",on?"page":"false")});thumb(dock)}
function route(t,s=sub,id=active,push=true){if(document.getElementById("global-search")&&!document.getElementById("global-search").hidden)closeGlobalSearch(false);s=normalizeSub(s);if(t==="review"&&tab==="review"&&id===active&&s!==sub&&$("#reviewseg")){changeSub(s,push);return}scrolls[scrollKey()]=scrollY;if(id!==active){idx=0;onlyStar=false}tab=t;active=id;sub=s==="structure"&&!writing()?"sentences":s;query="";$("#search").value="";if(push){history.pushState({tab,sub,active},"",routeHash())}render();window.scrollTo(0,scrolls[scrollKey()]||0)}
window.addEventListener("popstate",e=>{const p=e.state||{tab:"home",sub:"sentences",active:LESSONS[0].id};if(dictDialog.open)clearLookup();if(p.tab!==tab||normalizeSub(p.sub)!==sub||p.active!==active)route(p.tab,p.sub,p.active,false);if(p.lookup){const a=[...root.querySelectorAll(".lookup")].find(el=>el.dataset.lookup===p.lookup);openLookup(p.lookup,a||null,{fromHistory:true,lessonId:p.lookupLesson,display:p.lookup})}});
dock.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)route(b.dataset.tab)});
window.addEventListener("resize",()=>{thumb(dock,false);thumb($("#reviewseg"),false)});
function art(){return '<svg class="heroart" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="#fff" opacity=".55"/><rect x="23" y="19" width="70" height="83" rx="10" fill="#a6c0a2" transform="rotate(-8 60 60)"/><rect x="28" y="17" width="67" height="84" rx="9" fill="#fffdf6" transform="rotate(6 60 60)"/><path d="M43 35h31M43 44h39M43 53h31M43 62h35M43 71h21" stroke="#a9b9ab" stroke-width="2.8" stroke-linecap="round"/><path d="m70 76 6 6 13-17" stroke="#4c8066" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="99" cy="29" r="8" fill="#d5aebd"/><circle cx="20" cy="86" r="5" fill="#e0bb92"/></svg>'}
function home(){const l=L(),s=state();const visible=LESSONS.filter(x=>(filter==="全部"||x.type===filter)&&(!query||JSON.stringify(x).toLowerCase().includes(query.toLowerCase())));return '<section class="hero reveal" data-key="hero"><div><div class="eyebrow">CET-6 · Review notebook</div><h1>每一道错题，<br>都值得复盘。</h1><p>今天学过的，明天也能找回来。</p></div>'+art()+'</section><div class="stats"><div class="stat"><strong>'+LESSONS.length+'</strong><span>复盘记录</span></div><div class="stat"><strong>'+count(s.seen)+'/'+l.sentences.length+'</strong><span>已读精批</span></div><div class="stat"><strong>'+correct()+'/'+l.quiz.length+'</strong><span>练习正确</span></div></div><div class="sectionhead"><h2>我的复盘库</h2><small>按题型查看</small></div><div class="pillbar">'+["全部","翻译","写作","阅读"].map(x=>'<button class="pill '+(filter===x?"on":"")+'" data-filter="'+x+'">'+x+'</button>').join("")+'</div>'+ (visible.length?visible.map(x=>'<button class="card lesson reveal" data-key="'+x.id+'" data-lesson="'+x.id+'"><div><span class="tag">'+x.type+'</span><h3>'+esc(x.title)+'</h3><div class="meta">'+esc(x.date)+' · 逐句精批</div><div class="progress"><i style="width:'+((count(store[x.id]?.seen)/Math.max(1,x.sentences.length))*100)+'%"></i></div></div><div class="score" style="background:conic-gradient(#7aa28a 0 '+x.score/x.max*100+'%,#dfe8df 0)"><b>'+x.score+'<small>/'+x.max+'</small></b></div></button>').join(""):'<div class="card empty">这个分类暂时没有记录。新的翻译、写作和阅读解析可继续加入这里。</div>')+'<div class="sectionhead"><h2>继续学习</h2></div><div class="desktopgrid"><button class="card lesson" data-go="review" data-sub="grammar"><div><span class="tag">语法诊断</span><h3>'+l.grammarDeep.length+' 个语法专题</h3><div class="meta">'+(writing()?"主谓一致 · 词性 · 并列 · 从句":"of · 定语 · 非谓语 · 从句 · 时态")+'</div></div>'+svg("next")+'</button><button class="card lesson" data-go="words"><div><span class="tag">主动回忆</span><h3>'+l.words.length+' 个核心词汇</h3><div class="meta">点按释义遮蔽条，收藏易错词</div></div>'+svg("next")+'</button></div><section class="card reveal" data-key="journal"><div class="sectionhead" style="margin-top:0"><h2>我的反思</h2><small id="notestatus">本机保存</small></div><textarea id="journal" class="journal" placeholder="今天为什么错？下次怎样写？">'+esc(s.note||"")+'</textarea></section><p class="foot">学习记录保存在当前浏览器，不跨设备同步。模拟估分仅供复习参考。</p><button type="button" class="six-install" data-six-install>安装 Six 到桌面</button><div class="versionfooter">独立版本：<a href="../v1.0/">V1.0</a><a href="../v1.1/">V1.1</a><a href="../v1.2/">V1.2</a><a href="../v1.3/">V1.3</a><a href="../v1.4/">V1.4</a><a href="../v1.5/">V1.5</a><a href="../v1.6/">V1.6</a><a href="../v1.7/">V1.7</a><a href="../v1.8/">V1.8</a><a href="../v1.9/">V1.9</a><a href="../v2.0/">V2.0</a><a href="../v2.1/">V2.1</a><a href="../v2.2/">V2.2</a><a href="../v2.3/">V2.3</a><a href="../v2.4/">V2.4</a><a href="../v2.5/">V2.5</a><a href="../v2.6/">V2.6</a><a href="../v2.7/">V2.7</a><a href="../v2.8/">V2.8</a><a href="../v3.0/">V3.0</a><a href="../v3.1/">V3.1</a><a href="../v3.2/">V3.2</a><b>V3.3</b></div>'}
function issue(i){return '<div class="issue cascade-row"><div class="issuepair"><span class="bad">'+esc(i[0])+'</span><span class="fix">'+esc(i[1])+'</span></div><p>'+esc(i[2])+'</p></div>'}
function accordion(id,n,title,desc,content,opened=false){return '<article class="card sentence reveal" data-key="'+id+'"><button class="disclosure" data-expand="'+id+'" aria-controls="'+id+'" aria-expanded="'+opened+'"><span class="num">'+n+'</span><div><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p></div><i class="chev" aria-hidden="true"></i></button><div class="drawer" id="'+id+'" '+(opened?'style="height:auto"':'inert')+'><div class="drawerbody">'+content+'</div></div></article>'}
function normalizeSub(v){return v==="model"?"expressions":["sentences","structure","expressions","grammar","analysis"].includes(v)?v:"sentences"}
function markedOriginal(value,marks=[]){let pos=0,out="";for(const m of marks){if(m.start<pos||m.end>value.length||m.start>=m.end)continue;out+=esc(value.slice(pos,m.start))+'<span class="'+(m.kind==="awkward"?"awkward":"err")+'">'+esc(value.slice(m.start,m.end))+'</span>';pos=m.end}return out+esc(value.slice(pos))}
function triple(cls,label,value,marks){return '<div class="translation '+cls+'"><span class="label">'+label+'</span><p>'+(cls==="mine-text"?markedOriginal(value,marks):esc(value))+'</p></div>'}
const lookupKey=w=>w.toLowerCase().replace(/’/g,"'");
let refColored=true, currentLookup=null, selectedWord=null, dialogMotion=null, lookupLesson=null;
const dictDialog=$("#worddialog"),dictInner=$("#dictinner");
const dictIcons={sound:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/></svg>'};
function dictFavorites(id=active){const st=store[id]||(store[id]={seen:{},words:{},stars:{},answers:{},note:""});return st.dictFavorites||(st.dictFavorites={})}
function tokenizeRef(t,si){return t.split(/([A-Za-z]+(?:[-’'][A-Za-z]+)*)/g).map((x,i)=>i%2?'<span class="lookup" tabindex="0" role="button" data-lookup="'+esc(lookupKey(x))+'" data-sentence="'+si+'" aria-label="查词 '+esc(x)+'">'+esc(x)+'</span>':esc(x)).join("")}
function favoriteKey(k){return String(k).trim().toLowerCase().replace(/’/g,"'")}
function globalFavorites(){if(!store.__favorites){const f=Object.create(null);for(const l of LESSONS){const st=store[l.id]||{};for(const [k,v] of Object.entries(st.dictFavorites||{}))if(v)f[favoriteKey(k)]=l.id;for(const [i,v] of Object.entries(st.stars||{}))if(v&&l.words[i])f[favoriteKey(l.words[i][0])]=l.id}store.__favorites=f;save()}return store.__favorites}
function isFavorite(k){return Object.prototype.hasOwnProperty.call(globalFavorites(),favoriteKey(k))}
function toggleFavorite(k,id=active){k=favoriteKey(k);const f=globalFavorites(),yes=!isFavorite(k);if(yes)f[k]=id;else delete f[k];for(const l of LESSONS){const st=store[l.id];if(!st)continue;for(const x of Object.keys(st.dictFavorites||{}))if(favoriteKey(x)===k)st.dictFavorites[x]=yes;for(let i=0;i<l.words.length;i++)if(favoriteKey(l.words[i][0])===k)(st.stars||(st.stars={}))[i]=yes}save();return yes}
function favoriteMarkup(){return Object.keys(globalFavorites()).length?Object.entries(globalFavorites()).map(([k,id])=>'<button class="savedword" data-dictsaved="'+esc(k)+'" data-source="'+esc(id)+'">'+esc(k)+'</button>').join(""):'<span class="muted">任意位置收藏的单词都会显示在这里。</span>'}
function favoriteRows(){return Object.entries(globalFavorites()).filter(([k,id])=>{const l=LESSONS.find(x=>x.id===id)||L(),e=l.dictionary?.[k],w=l.words.find(w=>favoriteKey(w[0])===k);return !query||[k,w?.[1],e?.senses?.flat().join(" ")].join(" ").toLowerCase().includes(query.toLowerCase())}).map(([k,id])=>{const l=LESSONS.find(x=>x.id===id)||L(),e=l.dictionary?.[k],w=l.words.find(w=>favoriteKey(w[0])===k);return '<article class="word"><strong>'+esc(k)+'</strong><button class="mask revealed" data-dictsaved="'+esc(k)+'" data-source="'+esc(l.id)+'"><span class="meaning">'+esc(w?.[1]||e?.senses?.map(x=>x[1]).join("；")||"查看释义")+'</span><span class="exampletext">'+esc(w?.[2]||e?.context||l.title)+'</span></button><button class="star on" data-globalstar="'+esc(k)+'" aria-label="取消收藏" aria-pressed="true">'+svg("star")+'</button></article>'}).join("")}



const openSyntaxKeys=new Set(),detailSyntaxKeys=new Set(),syntaxAnimations=new Map();
let syntaxObserver=null,syntaxFrame=0;
const syntaxMeasure=document.createElement("canvas").getContext("2d");
const bracketMap={head:"square",verb:"brace",link:"brace",obj:"hex",pred:"hex",mod:"round",adv:"line",comp:"angle",supp:"angle",plain:"none"};
function syntaxKey(i){return active+":"+i}
// Edge wrappers contain the nearest word, preventing a lonely opening or closing bracket on a separate line.
// Draw the signs using a common SVG-height box rather than mixing unrelated Latin/CJK glyph metrics.
function bracketEdges(body,kind){
 if(!["square","brace","hex","round","angle"].includes(kind))return esc(body);
 const first=body.match(/^\S+/)?.[0]||body,last=body.match(/\S+$/)?.[0]||body;
 if(first.length===body.length)return '<span class="synedge edge-both">'+esc(body)+'</span>';
 return '<span class="synedge edge-open">'+esc(first)+'</span>'+esc(body.slice(first.length,body.length-last.length))+'<span class="synedge edge-close">'+esc(last)+'</span>';
}
function syntaxMarkup(g){
 return (g.bracketParts||g.parts).map(p=>{
  const raw=p[0],m=raw.match(/^(\s*)([\s\S]*?)(\s*)$/),t=m[2];
  if(!t||!p[2])return esc(raw);
  const kind=bracketMap[p[1]]||"none";
  const punct=t.match(/([,;])$/),body=punct?t.slice(0,-1):t,tail=punct?punct[0]:"";
  return esc(m[1])+'<span class="synpart '+esc(p[1])+' mark-'+kind+'" data-synrole="'+esc(p[1])+'" data-synlabel="'+esc(p[2])+'" data-synfull="'+esc(p[2])+'">'+bracketEdges(body,kind)+'</span>'+esc(tail+m[3]);
 }).join("")
}
function sentenceLegend(g){
 const desc={head:"主语",verb:"谓语",link:"系动词",obj:"宾语",pred:"表语",mod:"定语",adv:"状语",comp:"补语",supp:"补充说明 / 分词短语"};
 const glyph={square:"[ ]",brace:"{ }",hex:"〔 〕",round:"( )",angle:"〈 〉"};
 const used=new Map();
 for(const p of g.bracketParts||g.parts){
  if(!p[2])continue;
  const kind=bracketMap[p[1]]||"none",name=desc[p[1]];
  if(kind==="none"||!name)continue;
  if(!used.has(kind))used.set(kind,new Set());used.get(kind).add(name)
 }
 return '<div class="syntax-legend mixed-legend" aria-label="本句标记说明">'+[...used].map(([kind,roles])=>{
  const name=[...roles].join(" / ");
  return '<span class="bracket-key legend-'+kind+'">'+(glyph[kind]?'<b>'+glyph[kind]+'</b> '+esc(name):'<b class="'+(kind==="line"?"adv-sample":"comp-sample")+'">'+esc(name)+'</b>')+'</span>'
 }).join("")+'</div>'
}
function grammarMarkup(e){
 return '<div class="grammar-inline"><p class="gline">'+e.parts.map(p=>{
  const m=p[0].match(/^(\s*)([\s\S]*?)(\s*)$/);
  if(!m[2])return esc(p[0]);
  return esc(m[1])+'<span class="gpart '+esc(p[1])+'" data-synrole="'+esc(p[1])+'" data-synlabel="'+esc(p[2]||"")+'" data-synfull="'+esc(p[2]||"")+'">'+esc(m[2])+'</span>'+esc(m[3])
 }).join("")+'</p><div class="syntax-layer" aria-hidden="true"></div></div>'
}
function referenceBody(){
 const l=L(),groups=l.referenceAnalysis||[];
 let html='<article class="reader" id="refreader"><div class="dictsaved"><button class="secondary refmode" data-savedtoggle aria-expanded="false">'+svg("star")+' 查词收藏 <span id="dictcount">'+Object.keys(globalFavorites()).length+'</span></button><div id="dictsavedlist" class="savedlist" hidden>'+favoriteMarkup()+'</div></div>';
 groups.forEach((g,i)=>{
  const open=openSyntaxKeys.has(syntaxKey(i)),detail=open&&detailSyntaxKeys.has(syntaxKey(i));
  html+='<section class="refunit syntax-unit '+(open?"is-open ":"")+(detail?"detail-open":"")+'" id="refsentence-'+i+'" data-syntax-unit="'+i+'"><div class="syntax-top"><button class="syntax-no" data-syntax-toggle="'+i+'" aria-expanded="'+open+'" aria-controls="syntax-actions-'+i+'" aria-label="第'+(i+1)+'句，'+(open?"收起":"展开")+'句法标注">'+String(i+1).padStart(2,"0")+'<span class="syntax-chevron" aria-hidden="true"></span></button><span class="syntax-tip">'+(open?"点击编号收起":"点击编号展开")+'</span></div><div class="syntax-wrap"><p class="refpassage clean syntax-text">'+syntaxMarkup(g)+'</p><div class="syntax-layer" aria-hidden="true"></div></div><p class="syntax-cn">'+esc(g.translation)+'</p>';
  html+='<div class="syntax-actions" id="syntax-actions-'+i+'" '+(open?"":"inert")+'><div class="syntax-actions-inner">'+sentenceLegend(g)+'<div class="syntax-actionrow"><button class="details-toggle" data-syntax-detail="'+i+'" aria-expanded="'+detail+'" aria-controls="syntax-detail-'+i+'">'+(detail?"收起详细解析":"查看详细解析")+'</button><button data-syntax-close="'+i+'">收起本句</button></div></div></div>';
  html+='<div class="syntax-detailgrid" id="syntax-detail-'+i+'" '+(detail?"":"inert")+'><div class="syntax-detailinner"><span class="refpattern">'+esc(g.pattern)+'</span><div class="refcore">句子主干<b>'+esc(g.core)+'</b></div><h3 class="structhead">重点结构与用法</h3><div class="refnotes">';
  html+=g.notes.map(n=>'<div class="refnote"><b>'+esc(n[0])+'</b><p>'+esc(n[1])+'</p></div>').join("");
  html+='</div><div class="refphrases">'+g.phrases.map(p=>'<div class="refphrase"><b>'+esc(p[0])+'</b><br>'+esc(p[1])+'</div>').join("")+'</div><div class="syntax-bottom"><button data-syntax-close-detail="'+i+'">仅保留结构</button><button data-syntax-top="'+i+'">回到句首</button><button data-syntax-close="'+i+'">收起本句</button></div></div></div></section>';
 });
 return html+'<p class="reviewnote">'+(writing()?"范文照录自你提供的书本，非独立核验的官方范文。":"参考译文照录自你提供的书本。")+'括号、线条和符号仅用于学习标注，不属于原文。</p></article>'
}
function arrangeSyntax(unit,grammar=false){
 const passage=unit.querySelector(grammar?".gline":".syntax-text"),base=passage.getBoundingClientRect(),frags=[],lines=[];
 if(!base.width)return {base,lines,lanesMax:1};
 for(const part of passage.querySelectorAll(grammar?".gpart":".synpart")){
  if(!part.dataset.synlabel)continue;
  const rects=[...part.getClientRects()].filter(r=>r.width>1&&r.height>0);
  if(!rects.length)continue;
  const widest=rects.reduce((a,b)=>a.width>=b.width?a:b);
  for(const r of rects){
   const left=Math.max(0,r.left-base.left),right=Math.min(base.width,r.right-base.left);
   if(right-left<1)continue;
   frags.push({left,right,top:r.top-base.top,bottom:r.bottom-base.top,role:part.dataset.synrole,label:r===widest?part.dataset.synlabel:"",full:part.dataset.synfull})
  }
 }
 for(const f of frags.sort((a,b)=>a.top-b.top||a.left-b.left)){
  let row=lines.find(x=>Math.abs(x.top-f.top)<5);
  if(!row){row={top:f.top,bottom:f.bottom,frags:[]};lines.push(row)}
  row.bottom=Math.max(row.bottom,f.bottom);row.frags.push(f)
 }
 let lanesMax=1;
 if(syntaxMeasure)syntaxMeasure.font="650 10px system-ui, sans-serif";
 for(const row of lines){
  const lanes=[];
  for(const f of row.frags.filter(x=>x.label).sort((a,b)=>a.left-b.left)){
   const width=Math.min(base.width,Math.ceil(syntaxMeasure?syntaxMeasure.measureText(f.label).width:f.label.length*10)+4);
   const start=Math.max(0,Math.min(base.width-width,(f.left+f.right-width)/2));
   let lane=lanes.findIndex(end=>end+4<=start);
   if(lane<0){lane=lanes.length;lanes.push(-1)}
   lanes[lane]=start+width;f.lane=lane;f.labelLeft=start;f.labelWidth=width
  }
  lanesMax=Math.max(lanesMax,lanes.length)
 }
 return {base,lines,lanesMax}
}
function paintSyntax(unit,grammar=false){
 const layer=unit.querySelector(".syntax-layer"),layout=arrangeSyntax(unit,grammar),markup=[];
 for(const row of layout.lines)for(const f of row.frags){
  if(!grammar&&f.role==="adv"){
   const w=Math.max(1,f.right-f.left);
   markup.push('<span class="mixed-line adv" style="left:'+f.left.toFixed(2)+'px;top:'+(row.bottom+2).toFixed(2)+'px;width:'+w.toFixed(2)+'px"></span>');
  }
  if(f.label)markup.push('<span class="syntax-label '+f.role+'" style="left:'+f.labelLeft.toFixed(2)+'px;top:'+(row.bottom+(grammar?5:10)+f.lane*14).toFixed(2)+'px;width:'+f.labelWidth+'px" title="'+esc(f.full)+'">'+esc(f.label)+'</span>');
 }
 layer.innerHTML=markup.join("");return layout.lanesMax
}
function setSyntaxSpacing(unit,lanes,grammar=false){
 const p=unit.querySelector(grammar?".gline":".syntax-text"),font=parseFloat(getComputedStyle(p).fontSize)||18;
 const height=Math.ceil(Math.max(font*1.7,font+(grammar?15:20)+lanes*14));
 p.style.setProperty(grammar?"--grammar-lh":"--syntax-lh",height+"px");
 p.style.setProperty(grammar?"--grammar-tail":"--syntax-tail",Math.max(6,lanes*14+(grammar?10:15)-(height-font)/2)+"px")
}
function setDetail(unit,open){
 const id=unit.dataset.syntaxUnit,detail=unit.querySelector(".syntax-detailgrid"),b=unit.querySelector(".details-toggle");
 if(open)detailSyntaxKeys.add(syntaxKey(id));else detailSyntaxKeys.delete(syntaxKey(id));
 unit.classList.toggle("detail-open",open);detail.inert=!open;b.setAttribute("aria-expanded",String(open));b.textContent=open?"收起详细解析":"查看详细解析"
}
function animateSyntax(unit,open,instant=false){
 if(!unit?.isConnected)return;
 const id=unit.dataset.syntaxUnit,b=unit.querySelector(".syntax-no"),p=unit.querySelector(".syntax-text"),layer=unit.querySelector(".syntax-layer"),actions=unit.querySelector(".syntax-actions");
 const prev=syntaxAnimations.get(unit);if(prev){cancelAnimationFrame(prev.frame);syntaxAnimations.delete(unit)}
 if(open)openSyntaxKeys.add(syntaxKey(id));else{openSyntaxKeys.delete(syntaxKey(id));setDetail(unit,false)}
 b.setAttribute("aria-expanded",String(open));b.setAttribute("aria-label","第"+(Number(id)+1)+"句，"+(open?"收起":"展开")+"句法标注");unit.querySelector(".syntax-tip").textContent=open?"点击编号收起":"点击编号展开";actions.inert=!open;
 const direct=instant||reduced.matches;unit.classList.toggle("no-syntax-motion",direct);
 if(open){const lanes=arrangeSyntax(unit).lanesMax;unit.classList.add("is-open");setSyntaxSpacing(unit,lanes)}
 else{unit.classList.remove("is-open");p.style.removeProperty("--syntax-lh");p.style.removeProperty("--syntax-tail")}
 if(direct){if(open){setSyntaxSpacing(unit,paintSyntax(unit));paintSyntax(unit)}else layer.replaceChildren();void unit.offsetHeight;unit.classList.remove("no-syntax-motion");scheduleChapterSpy();return}
 const start=performance.now();let peak=0;
 function tick(now){
  if(!unit.isConnected){syntaxAnimations.delete(unit);return}
  const elapsed=now-start;
  if(open||elapsed<220){const lanes=paintSyntax(unit);if(open&&lanes>peak){peak=lanes;setSyntaxSpacing(unit,lanes)}}
  if(elapsed<1000){const state=syntaxAnimations.get(unit);if(state)state.frame=requestAnimationFrame(tick)}
  else{if(open)paintSyntax(unit);else layer.replaceChildren();syntaxAnimations.delete(unit);scheduleChapterSpy()}
 }
 syntaxAnimations.set(unit,{frame:requestAnimationFrame(tick)})
}
function layoutGrammar(){
 for(const unit of root.querySelectorAll(".grammar-inline")){
  setSyntaxSpacing(unit,arrangeSyntax(unit,true).lanesMax,true);
  const lanes=paintSyntax(unit,true);setSyntaxSpacing(unit,lanes,true);paintSyntax(unit,true)
 }
}
function prepareSyntax(){
 if(syntaxObserver){syntaxObserver.disconnect();syntaxObserver=null}
 if(tab!=="review"||!["analysis","grammar"].includes(sub))return;
 const units=[...root.querySelectorAll(".syntax-unit")],reader=$("#reviewcontent");
 const layout=()=>{if(sub==="grammar")layoutGrammar();else units.filter(u=>u.isConnected&&u.classList.contains("is-open")).forEach(u=>animateSyntax(u,true,true))};
 layout();
 if(window.ResizeObserver&&reader){
  let lastWidth=reader.getBoundingClientRect().width;
  syntaxObserver=new ResizeObserver(()=>{const w=reader.getBoundingClientRect().width;if(!w||Math.abs(w-lastWidth)<.5)return;lastWidth=w;cancelAnimationFrame(syntaxFrame);syntaxFrame=requestAnimationFrame(layout)});
  syntaxObserver.observe(reader)
 }
 document.fonts?.ready.then(()=>{if(reader.isConnected&&tab==="review"&&["analysis","grammar"].includes(sub))layout()})
}
function sentenceTop(unit,behavior="smooth"){
 if(!unit)return;
 const h=$(".header")?.getBoundingClientRect().height||0,n=$(".reviewnav")?.getBoundingClientRect().height||0;
 const target=Math.max(0,scrollY+unit.getBoundingClientRect().top-h-n-10);
 chapterLock=Number(unit.dataset.syntaxUnit);chapterLockUntil=performance.now()+850;setChapter(chapterLock);
 window.scrollTo({top:target,behavior:reduced.matches?"instant":behavior});setTimeout(()=>{scheduleChapterSpy()},900)
}
function collapseAt(unit,onlyDetail=false){
 if(!unit)return;
 // Return to this sentence before removing long content, preventing scroll anchoring into the next sentence.
 sentenceTop(unit,"instant");
 if(onlyDetail)setDetail(unit,false);else animateSyntax(unit,false);
 void 0
}
window.addEventListener("resize",()=>{if(tab==="review"&&["analysis","grammar"].includes(sub)){cancelAnimationFrame(syntaxFrame);syntaxFrame=requestAnimationFrame(()=>{if(sub==="grammar")layoutGrammar();else root.querySelectorAll(".syntax-unit.is-open").forEach(u=>animateSyntax(u,true,true))})}});

function refreshDictFavorites(){const list=$("#dictsavedlist"),num=$("#dictcount");if(list)list.innerHTML=favoriteMarkup();if(num)num.textContent=Object.keys(globalFavorites()).length}
function positionDict(anchor){const vh=window.visualViewport?.height||window.innerHeight;const vw=document.documentElement.clientWidth;const r=anchor?.getBoundingClientRect();dictDialog.classList.remove("anchored");dictDialog.style.top="";const h=dictDialog.getBoundingClientRect().height;const floor= Math.max(12,parseFloat(getComputedStyle(dictDialog).top)||12);let top=floor;if(r&&r.top-h-13>=floor){top=r.top-h-13;dictDialog.classList.add("anchored");const dr=dictDialog.getBoundingClientRect();dictDialog.style.setProperty("--arrow-x",Math.max(24,Math.min(dr.width-24,r.left+r.width/2-dr.left))+"px")}else{top=Math.min(Math.max(floor,Math.round(vh*.10)),Math.max(floor,vh-h-18))}dictDialog.style.top=top+"px";return {r,top,vw}}
function openLookup(key,anchor,opts={}){lookupLesson=LESSONS.find(l=>l.id===opts.lessonId)?.id||active;const entry=(LESSONS.find(l=>l.id===lookupLesson)||L()).dictionary?.[key]||{ipa:"",senses:[["提示","这个词暂未收录本地释义。"]],context:"可使用下方外部词典继续查询。",base:"",missing:true};selectedWord?.classList.remove("selected");selectedWord=anchor||null;selectedWord?.classList.add("selected");currentLookup=key;const display=opts.display||anchor?.textContent.trim()||key,star=isFavorite(key);dictInner.innerHTML='<div class="dicthead"><h2 id="dictword">'+esc(display)+'</h2><div class="dictcontrols"><button data-dictaction="star" class="'+(star?"on":"")+'" aria-label="'+(star?"取消收藏":"收藏单词")+'" aria-pressed="'+star+'">'+svg("star")+'</button><button data-dictaction="close" aria-label="关闭查词">'+svg("close")+'</button></div></div><div class="dictipa"><span>'+(entry.ipa?"/"+esc(entry.ipa)+"/":"暂无音标")+'</span><button data-dictaction="speak" aria-label="播放发音">'+dictIcons.sound+'</button><small>美式音标为主</small></div>'+(entry.base?'<div class="dictbase">原形：'+esc(entry.base)+'</div>':'')+'<div class="dictsenses">'+entry.senses.map(x=>'<div class="dictsense"><span class="pos">'+esc(x[0])+'</span><span>'+esc(x[1])+'</span></div>').join("")+'</div><div class="dictcontext"><b>本文用法</b>'+esc(entry.context)+'</div><p id="dictstatus" class="dictfoot" aria-live="polite">'+(entry.missing?"未收录本地词典":"常见义项 · 内置词典")+'</p>'+(entry.missing?'<p class="dictfallback"><a href="https://dictionary.cambridge.org/dictionary/english-chinese-simplified/'+encodeURIComponent(key)+'" target="_blank" rel="noopener noreferrer">在剑桥词典中查看</a></p>':"")+lexicalDetail(key,entry,LESSONS.find(l=>l.id===lookupLesson)||L())+occurrenceMarkup(key,lookupLesson);
if(!dictDialog.open){dictDialog.showModal();if(!opts.fromHistory)history.pushState({tab,sub,active,lookup:key,lookupLesson},"",routeHash())}const {r}=positionDict(anchor);if(!reduced.matches&&dictDialog.animate){dialogMotion?.cancel();const box=dictDialog.getBoundingClientRect();const ox=r?Math.max(0,Math.min(100,(r.left+r.width/2-box.left)/box.width*100)):50;dictDialog.style.transformOrigin=ox+"% 100%";dialogMotion=dictDialog.animate([{opacity:.15,transform:"translateY(10px) scale(.93)"},{opacity:1,transform:"translateY(0) scale(1)"}],{duration:330,easing:"cubic-bezier(.22,1,.36,1)"})}dictInner.querySelector('[data-dictaction="close"]')?.focus({preventScroll:true})}
function clearLookup(){dialogMotion?.cancel();selectedWord?.classList.remove("selected");const anchor=selectedWord;selectedWord=null;currentLookup=null;lookupLesson=null;if(dictDialog.open)dictDialog.close();anchor?.focus({preventScroll:true})}
function closeLookup(){clearLookup();if(history.state?.lookup)history.back()}
dictDialog.addEventListener("cancel",e=>{e.preventDefault();closeLookup()});
dictDialog.addEventListener("click",e=>{const b=e.target.closest("[data-dictaction]");if(b){const act=b.dataset.dictaction;if(act==="locate"){const o=dictOccurrences[Number(b.dataset.location)],k=currentLookup;locateOccurrence(o,k);return}if(act==="close"){closeLookup();return}if(act==="star"){const k=currentLookup;if(!k)return;const yes=toggleFavorite(k,lookupLesson||active);b.classList.toggle("on",yes);b.setAttribute("aria-pressed",String(yes));b.setAttribute("aria-label",yes?"取消收藏":"收藏单词");refreshDictFavorites();if(tab==='words')render(false);return}if(act==="speak"){const status=$("#dictstatus");if(!("speechSynthesis" in window)){status.textContent="当前浏览器不支持系统发音";return}try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(currentLookup||selectedWord?.textContent.trim()||"");u.lang="en-US";u.rate=.88;u.onerror=()=>{if(status.isConnected)status.textContent="系统语音暂不可用，请检查设备的英文语音设置"};speechSynthesis.speak(u)}catch(e){status.textContent="系统发音暂不可用"}return}}if(e.target===dictDialog){const r=dictDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeLookup()}});
root.addEventListener("keydown",e=>{const a=e.target.closest(".lookup");if(a&&(e.key==="Enter"||e.key===" ")){e.preventDefault();openLookup(a.dataset.lookup,a)}});
window.addEventListener("resize",()=>{if(dictDialog.open)positionDict(selectedWord)});
window.visualViewport?.addEventListener("resize",()=>{if(dictDialog.open)positionDict(selectedWord)});


let chapterEls=[],chapterActive=-1,chapterRaf=0,chapterLock=0,chapterLockUntil=0;
function enhanceLookup(container){
  if(!container)return;
  const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT,{acceptNode(node){
    const parent=node.parentElement;
    if(!parent||parent.closest(".lookup,script,style,textarea,input,svg,[aria-hidden=true],.cover,.mask,.dictsaved,button:not(.choice),.tag,.eyebrow,.versionfooter,.label,.index"))return NodeFilter.FILTER_REJECT;
    return /[A-Za-z]+(?:[-’'][A-Za-z]+)*/.test(node.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
  }});
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const node of nodes){
    const frag=document.createDocumentFragment(),parts=node.nodeValue.split(/([A-Za-z]+(?:[-’'][A-Za-z]+)*)/g);
    parts.forEach((p,i)=>{if(!p)return;if(i%2===0){frag.append(document.createTextNode(p));return}const a=document.createElement("span");a.className="lookup";a.tabIndex=0;a.setAttribute("role","button");a.setAttribute("aria-label","查词 "+p);a.dataset.lookup=lookupKey(p);a.textContent=p;frag.append(a)});
    node.parentNode.replaceChild(frag,node);
  }
}
function navMetrics(){const h=$(".header"),n=$(".reviewnav");document.documentElement.style.setProperty("--header-h",(h?.getBoundingClientRect().height||60)+"px");document.documentElement.style.setProperty("--chapter-nav-h",(n?.getBoundingClientRect().height||95)+"px")}
function sectionLabels(){if(reading())return sub==="sentences"?L().questions.map(q=>String(q.no)):sub==="expressions"?["第一篇","第二篇"]:sub==="grammar"?["第一篇","第二篇"]:["第一篇","第二篇"];
  if(sub==="structure")return ["总评","开头","教育","就业","成长","结尾","完整订正","范文构思"];if(sub==="analysis")return (L().referenceAnalysis||[]).map((_,i)=>"第"+(i+1)+"句");if(sub==="sentences")return L().sentences.map((_,i)=>"第"+(i+1)+"句");if(sub==="expressions"&&L().expressions.every(g=>g.short))return L().expressions.map(g=>g.short);if(sub==="grammar"&&L().grammarDeep.every(g=>g.short))return L().grammarDeep.map(g=>g.short);
  if(sub==="expressions")return ["数量丰富","倡导坚持","推动建设","质量生活"];
  return ["of","名词修饰","副词","非谓语","连接词","时间从句","宾语从句","平行结构","时态主干"];
}
function buildChapters(){
  const bar=$("#chapterbar");
  if(!bar){chapterEls=[];return}
  const selector=reading()?".reading-section":sub==="structure"?".writing-section":sub==="sentences"?".sentenceunit":sub==="analysis"?".refunit":sub==="expressions"?".expressiongroup":".grammarunit";
  chapterEls=[...root.querySelectorAll(selector)];chapterActive=-1;chapterLockUntil=0;
  chapterEls.forEach((el,i)=>{el.classList.add("chapter-target");el.dataset.chapterIndex=i});
  const labels=sectionLabels();
  bar.innerHTML='<div class="chaptrack '+(chapterEls.length<=5?"equal":"")+'"><div class="chapthumb" aria-hidden="true"></div>'+chapterEls.map((_,i)=>'<button class="chapbtn" data-chapter="'+i+'" aria-pressed="false">'+esc(labels[i]||String(i+1).padStart(2,"0"))+'</button>').join("")+'</div>';
  bar.classList.remove("chapters");void bar.offsetWidth;bar.classList.add("chapters");navMetrics();setChapter(0,false);scheduleChapterSpy();
}
function setChapter(i,animate=true){
  const rail=$("#chapterbar"),track=rail?.querySelector(".chaptrack"),btns=[...(track?.querySelectorAll(".chapbtn")||[])],b=btns[i],t=track?.querySelector(".chapthumb");if(!b||!t)return;
  if(chapterActive===i&&animate)return;
  chapterActive=i;btns.forEach((x,j)=>{x.classList.toggle("on",j===i);x.setAttribute("aria-pressed",String(j===i))});
  track.classList.toggle("no-motion",!animate||reduced.matches);t.style.width=b.offsetWidth+"px";t.style.transform="translate3d("+b.offsetLeft+"px,0,0)";if(!animate)requestAnimationFrame(()=>track.classList.remove("no-motion"));
  const center=b.offsetLeft+b.offsetWidth/2-rail.clientWidth/2;rail.scrollTo({left:Math.max(0,center),behavior:animate&&!reduced.matches?"smooth":"instant"});
}
function jumpChapter(i){
  const el=chapterEls[i];if(!el)return;setChapter(i);
  chapterLock=i;chapterLockUntil=performance.now()+850;
  navMetrics();const h=$(".header")?.getBoundingClientRect().height||0,n=$(".reviewnav")?.getBoundingClientRect().height||0;
  const y=scrollY+el.getBoundingClientRect().top-h-n-9;
  window.scrollTo({top:Math.max(0,y),behavior:reduced.matches?"instant":"smooth"});
  setTimeout(()=>scheduleChapterSpy(),900);
}
function scheduleChapterSpy(){if(chapterRaf)return;chapterRaf=requestAnimationFrame(()=>{chapterRaf=0;if(tab!=="review"||!chapterEls.length)return;if(performance.now()<chapterLockUntil){setChapter(chapterLock);return}const nav=$(".reviewnav");if(!nav)return;const line=nav.getBoundingClientRect().bottom+23;let i=0;for(let j=0;j<chapterEls.length;j++){if(chapterEls[j].getBoundingClientRect().top<=line)i=j;else break}if(scrollY+innerHeight>=document.documentElement.scrollHeight-12)i=chapterEls.length-1;setChapter(i)})}
window.addEventListener("scroll",scheduleChapterSpy,{passive:true});
window.addEventListener("resize",()=>{navMetrics();if(chapterActive>=0)setChapter(chapterActive,false);scheduleChapterSpy()});
window.addEventListener("touchstart",e=>{if(!e.target.closest("#chapterbar"))chapterLockUntil=0},{passive:true});
window.addEventListener("wheel",()=>chapterLockUntil=0,{passive:true});
function prepareStudyContent(){
  if(tab==="review"){enhanceLookup($("#reviewcontent"));buildChapters();prepareSyntax()}
  else{prepareSyntax();chapterEls=[];if(tab==="words"){root.querySelectorAll(".word strong").forEach(enhanceLookup)}else if(tab==="quiz"){root.querySelectorAll(".question h3,.choice span,.feedback").forEach(enhanceLookup)}}
}

function writingCorrection(l){
 return '<div class="reader writing-reader"><div class="writing-prompt"><span class="tag">题目 · 30分钟 · 150–200词</span><p class="paper">'+esc(l.requiredOpening)+'</p><p class="muted">须原样抄写指定首句，可评论、举例或结合个人经历。</p></div><div class="legend"><span class="lred"><i></i>原稿错处</span><span class="lgreen"><i></i>订正稿</span></div>'+l.sentences.map((x,i)=>'<section class="sentenceunit" id="read-sentence-'+i+'"><div class="unithead" data-read="'+i+'"><span class="index">'+String(i+1).padStart(2,"0")+'</span><h2>'+esc(x.cn)+'</h2></div><div class="translation-columns writing-columns">'+triple("mine-text","我的原稿",x.mine,x.errorSpans)+triple("good-text","订正表达 · 保留思路",x.good)+'</div>'+(x.issues.length?'<h3 class="commentarytitle">错因精批</h3><div class="reviewissues">'+x.issues.map(issue).join("")+'</div>':'<p class="muted">题目指定首句，照抄正确，不需要修改。</p>')+'<div class="tip"><b>记住这个结构</b><br>'+esc(x.tip)+'</div></section>').join("")+'<div class="btnrow"><button class="secondary" data-copy="good">复制完整订正稿</button><button class="secondary" data-subtab="structure">看篇章结构</button></div><p class="reviewnote">'+esc(l.transcriptionNote)+'</p></div>'
}
function writingStructure(l){
 const essay=l.paragraphs.map(p=>'<p>'+esc(p.indices.map(i=>l.sentences[i].good).join(" "))+'</p>').join("");
 return '<div class="reader writing-structure"><section class="writing-section"><h2>模拟阅卷 · '+l.score+' / 15</h2><p class="muted">原稿约 '+l.wordCount+' 词 · 合规 150–200词 · 估分 '+esc(l.range)+' 分</p><div class="writing-assess">'+l.assessment.map(a=>'<div class="issue"><b>'+esc(a[0])+'</b><p>'+esc(a[1])+'</p></div>').join("")+'</div><details class="writing-directions"><summary>完整题目</summary><p class="paper">'+esc(l.prompt)+'</p></details></section>'+l.paragraphs.map((p,i)=>'<section class="writing-section"><h2>'+String(i+1).padStart(2,"0")+' · '+esc(p.name)+'</h2><span class="tag">'+esc(p.role)+'</span><div class="writing-flow"><div><b>原稿的逻辑</b><p>'+esc(p.point)+'</p></div><div><b>改进方向</b><p>'+esc(p.fix)+'</p></div></div></section>').join("")+'<section class="writing-section"><h2>完整订正稿 · '+l.revisedWordCount+' 词</h2><div class="paper essay-text">'+essay+'</div><button class="secondary" data-copy="good">复制完整订正稿</button></section><section class="writing-section"><h2>参考范文构思</h2>'+l.modelParagraphs.map(p=>'<div class="issue"><b>'+esc(p.name)+'</b><p>'+esc(p.point)+'</p></div>').join("")+'<button class="secondary" data-subtab="analysis">逐句阅读范文</button></section></div>'
}



const splitReading=t=>(t.match(/[^.!?]+[.!?]+[”’"]?|[^.!?]+$/g)||[t]).map(x=>x.trim()).filter(Boolean);
function alignedReading(l,i,j){return window.SIX_ALIGNED?.[l.id]?.[i]?.[j]||splitReading(l.passages[i].paragraphs[j][0]).map(x=>[x,""])}
function readingLines(l,i,j){return '<div class="reading-sentences" id="reading-lines-'+i+'-'+j+'">'+alignedReading(l,i,j).map(([en,cn],k)=>'<div class="reading-line" id="reading-s-'+i+'-'+j+'-'+k+'"><p class="paper">'+readingMarked(en,l,i)+'</p><div class="reading-cn-reveal" aria-hidden="true" inert><div><p>'+esc(cn||"本句对译尚未整理。")+'</p></div></div></div>').join("")+'</div><button type="button" class="reading-paragraph-toggle" data-paragraph-translation aria-controls="reading-lines-'+i+'-'+j+'" aria-expanded="false">'+svg("next")+'<span class="reading-toggle-label">中文对译</span></button>'}
function setParagraphTranslation(paragraph,open){const button=paragraph.querySelector(".reading-paragraph-toggle");if(!button)return;paragraph.classList.toggle("paragraph-translated",open);button.setAttribute("aria-expanded",String(open));button.querySelector(".reading-toggle-label").textContent=open?"收起中文对译":"中文对译";for(const panel of paragraph.querySelectorAll(".reading-cn-reveal")){panel.inert=!open;panel.setAttribute("aria-hidden",String(!open))}}
function wordTokens(t){return (String(t||"").match(/[A-Za-z]+(?:[-’'][A-Za-z]+)*/g)||[]).map(w=>w.toLowerCase().replace(/’/g,"'"))}
function wordMatch(t,k,l){const a=wordTokens(t),b=wordTokens(k);if(!b.length)return false;return a.some((v,i)=>b.every((w,j)=>a[i+j]===w||(b.length===1&&((l.dictionary?.[a[i+j]]?.base===w)||(l.dictionary?.[w]?.base===a[i+j])))))}
function occurrenceIndex(lessons){
 const all=[];
 const add=(l,t,sub,index,selector,label,extra={})=>{if(t)all.push({lesson:l.id,lessonTitle:l.title,text:String(t),sub,index,selector,label,...extra})};
 for(const l of lessons){
  if(l.type==="阅读"){
   l.passages.forEach((p,i)=>p.paragraphs.forEach((_,j)=>alignedReading(l,i,j).forEach(([en,cn],k)=>add(l,en,"analysis",i,"#reading-s-"+i+"-"+j+"-"+k,"第"+(i+1)+"篇 · 第"+(j+1)+"段 · 第"+(k+1)+"句",{cn}))));
   l.vocab.forEach((v,i)=>add(l,v.key+" "+v.quote,"expressions",v.passage-1,'[data-vocab-index="'+i+'"]',"熟词生义 · "+v.key,{cn:v.meaning}));
   l.long.forEach((x,i)=>add(l,x[2],"grammar",x[0],'[data-long-index="'+i+'"]',"长难句 · 第"+(x[0]+1)+"篇第"+(x[1]+1)+"段",{cn:x[3]}));
   l.questions.forEach((q,i)=>add(l,[q.q,...q.options,q.evidence].join(" "),"sentences",i,'[data-chapter-index="'+i+'"]',"第"+q.no+"题"));
  }else{
   l.sentences.forEach((x,i)=>[["mine","mine-text","原稿"],["good","good-text","订正"],["reference","ref-text","参考译文"]].forEach(([k,cls,n])=>add(l,x[k],"sentences",i,'#read-sentence-'+i+' .'+cls,"逐句精批 · 第"+(i+1)+"句 · "+n)));
   l.referenceAnalysis.forEach((g,i)=>add(l,(g.bracketParts||g.parts).map(p=>p[0]).join(""),"analysis",i,'[data-syntax-unit="'+i+'"] .syntax-text',(l.type==="写作"?"范文分析":"译文分析")+" · 第"+(i+1)+"句",{cn:g.translation}));
   l.expressions.forEach((g,i)=>g.items.forEach((x,j)=>add(l,x.slice(1,3).join(" "),"expressions",i,'[data-chapter-index="'+i+'"] .entry:nth-child('+(j+1)+')',"表达积累 · "+g.title+" · "+x[0],{cn:x[0]})));
   l.grammarDeep.forEach((g,i)=>{g.examples.forEach((e,j)=>add(l,e.parts.map(p=>p[0]).join(""),"grammar",i,'[data-chapter-index="'+i+'"] .gexample:nth-child('+(j+1)+')',"语法专题 · "+g.title+" · 例句"+(j+1),{cn:e.cn}));(g.wrongExamples||[]).forEach((w,j)=>add(l,w.fragment,"grammar",i,'[data-chapter-index="'+i+'"] .gwrong:nth-child('+(j+1)+')',"语法专题 · "+g.title+" · 原稿"+(j+1)))});
  }
 }
 return all;
}
let dictOccurrences=[];
const ALL_OCCURRENCES=occurrenceIndex(LESSONS);
function occurrencesFor(key,id){return ALL_OCCURRENCES.filter(x=>wordMatch(x.text,key,LESSONS.find(l=>l.id===x.lesson)||L())).sort((a,b)=>(b.lesson===id)-(a.lesson===id)||(b.sub==="analysis")-(a.sub==="analysis"))}
function locateOccurrence(o,key=""){
 if(!o)return;
 if(dictDialog.open){clearLookup();if(history.state?.lookup)history.replaceState({tab,sub,active},"",routeHash())}
 closeGlobalSearch(false);route("review",o.sub,o.lesson);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const block=root.querySelector(o.selector)||chapterEls[o.index];if(!block)return;
  const targets=[...block.querySelectorAll(".lookup")];
  let hit=targets.find(x=>wordMatch(x.textContent,key, L()));
  const phrase=wordTokens(key);
  if(!hit&&phrase.length>1){const i=targets.findIndex((x,j)=>phrase.every((w,k)=>wordTokens(targets[j+k]?.textContent)[0]===w));if(i>=0)hit=targets[i]}
  const target=hit||block;setChapter(o.index);chapterLock=o.index;chapterLockUntil=performance.now()+1000;
  const h=$(".header")?.getBoundingClientRect().height||0,n=$(".reviewnav")?.getBoundingClientRect().height||0;
  window.scrollTo({top:Math.max(0,scrollY+target.getBoundingClientRect().top-h-n-38),behavior:reduced.matches?"instant":"smooth"});
  target.classList.add("precise-hit");setTimeout(()=>target.classList.remove("precise-hit"),2600);
 }));
}
function lexicalDetail(key,entry,l){
 const lex=window.SIX_LEXICON||{},base=entry.base||key;
 const d=lex[key]||lex[base]||lex[key.replace(/s$/,"")]||lex[key.replace(/ed$/,"")];
 const items=[["词根 / 构词",d?.root],["派生词 / 同族词",d?.family],["形近词辨析",d?.similar],["熟词生义",d?.poly]];
 return '<details class="dict-extra"><summary>展开词汇详情</summary><div class="dict-extra-body">'+items.map(([n,v])=>'<section><b>'+n+'</b><p>'+esc(v||"暂未整理可靠资料")+'</p></section>').join("")+'<small>学习注释 · 不将词形变化冒充派生词；词源提示不等于现代构词。</small></div></details>';
}
function occurrenceMarkup(key,id){
 dictOccurrences=occurrencesFor(key,id);
 if(!dictOccurrences.length)return '<div class="dict-locations"><b>原文出处</b><p class="muted">本地词典有释义，但当前学习原文暂无精确命中。</p></div>';
 return '<div class="dict-locations"><b>原文出处 · '+dictOccurrences.length+'</b>'+dictOccurrences.slice(0,3).map((o,i)=>locationButton(o,i)).join("")+(dictOccurrences.length>3?'<details class="dict-location-more"><summary>其余 '+(dictOccurrences.length-3)+' 处</summary>'+dictOccurrences.slice(3).map((o,i)=>locationButton(o,i+3)).join("")+'</details>':"")+'</div>';
}
function locationButton(o,i){return '<button class="dict-location" data-dictaction="locate" data-location="'+i+'"><span><small>'+esc(o.lessonTitle)+'</small><strong>'+esc(o.label)+'</strong><span>'+esc(o.text.length>145?o.text.slice(0,145)+"…":o.text)+'</span></span>'+svg("next")+'</button>'}

root.addEventListener("click",e=>{const b=e.target.closest("[data-paragraph-translation]");if(!b)return;setParagraphTranslation(b.closest(".reading-paragraph"),b.getAttribute("aria-expanded")!=="true")});
function readingBody(l){
 const letters="ABCD";
 if(sub==="sentences")return '<div class="reader reading-reader"><div class="reading-overview"><b>原卷 '+l.score+' / '+l.max+'</b><p class="muted">'+esc(l.summary)+'</p></div>'+l.questions.map((q,i)=>'<section class="reading-section sentenceunit"><div class="unithead" data-read="'+i+'"><span class="index">'+q.no+'</span><h2>'+esc(q.q)+'</h2></div><p class="reading-result">你的答案 '+letters[q.mine]+' · 正确答案 '+letters[q.answer]+' · <b class="'+(q.mine===q.answer?'reading-ok':'reading-wrong')+'">'+(q.mine===q.answer?'正确':'错题')+'</b></p><div class="reading-options">'+q.options.map((o,j)=>'<div class="'+(j===q.answer?'reading-correct':j===q.mine?'reading-incorrect':'')+'"><b>'+letters[j]+'</b><div>'+esc(o)+'<p>'+esc(q.choices[j])+'</p></div></div>').join("")+'</div><div class="reading-evidence"><small>原文定位 · 第'+(q.passage+1)+'篇第'+(q.para+1)+'段</small><p class="paper">'+esc(q.evidence)+'</p><p>'+esc(q.why)+'</p><button class="secondary" data-reading-jump="'+q.passage+'" data-reading-para="'+q.para+'">回到原文</button></div></section>').join("")+'<p class="muted">'+esc(l.source)+'</p></div>';
 if(sub==="expressions")return '<div class="reader reading-reader">'+l.passages.map((p,i)=>'<section class="reading-section"><h2>'+esc(p.title)+'</h2><div class="reading-vocab">'+l.vocab.filter(v=>v.passage===i+1).map(v=>'<article class="reading-word" data-vocab-index="'+l.vocab.indexOf(v)+'"><div class="reading-word-head"><h3>'+esc(v.key)+'</h3><button class="star '+(isFavorite(v.key)?'on':'')+'" data-reading-star="'+esc(v.key)+'" aria-label="收藏 '+esc(v.key)+'" aria-pressed="'+isFavorite(v.key)+'">'+svg("star")+'</button></div><small>'+(v.ipa?'/'+esc(v.ipa)+'/':'短语')+'</small><p class="reading-context"><b>本文义：'+esc(v.meaning)+'</b></p><p class="paper">'+esc(v.quote)+'</p><p><b>常见义项</b> · '+esc(v.senses)+'</p><p class="muted">'+esc(v.note)+'</p></article>').join("")+'</div></section>').join("")+'</div>';
 if(sub==="grammar")return '<div class="reader reading-reader">'+l.passages.map((p,i)=>'<section class="reading-section"><h2>'+esc(p.title)+'</h2>'+l.long.filter(x=>x[0]===i).map(x=>'<article class="reading-long" data-long-index="'+l.long.indexOf(x)+'"><small>第'+(x[1]+1)+'段</small><p class="paper">'+esc(x[2])+'</p><p>'+esc(x[3])+'</p><p class="reading-context">'+esc(x[4])+'</p></article>').join("")+'</section>').join("")+'</div>';
 return '<div class="reader reading-reader">'+l.passages.map((p,i)=>'<section class="reading-section"><h2>'+esc(p.title)+'</h2>'+p.paragraphs.map((x,j)=>'<article class="reading-paragraph" id="reading-p-'+i+'-'+j+'"><div class="reading-par-head"><b>第'+(j+1)+'段</b><small>'+esc(x[2])+'</small></div>'+readingLines(l,i,j)+'</article>').join("")+'</section>').join("")+'<p class="muted">英文按照片转录；中文为辅助理解的自译，不冒充书本原译。</p></div>'
}
function readingMarked(t,l,i){
 const keys=new Set(l.vocab.filter(v=>v.passage===i+1).map(v=>v.key));
 return t.split(/([A-Za-z]+(?:[-’'][A-Za-z]+)*)/g).map((v,j)=>{if(!(j%2))return esc(v);const k=v.toLowerCase().replace(/’/g,"'"),base=l.dictionary[k]?.base;return keys.has(k)||keys.has(base)?'<mark class="reading-mark">'+esc(v)+'</mark>':esc(v)}).join("")
}

function lessonBody(){const l=L();if(reading())return readingBody(l);if(writing()&&sub==="structure")return writingStructure(l);if(writing()&&sub==="sentences")return writingCorrection(l);if(sub==="analysis")return referenceBody();if(sub==="sentences"){return '<div class="reader"><div class="legend"><span class="lred"><i></i>原译错处</span><span class="lgreen"><i></i>订正译文</span><span class="lblue"><i></i>书本参考</span></div>'+l.sentences.map((x,i)=>'<section class="sentenceunit" id="read-sentence-'+i+'"><div class="unithead" data-read="'+i+'"><span class="index">'+String(i+1).padStart(2,"0")+'</span><h2>'+esc(x.cn)+'</h2></div><div class="translation-columns">'+triple("mine-text","我的原译",x.mine,x.errorSpans)+triple("good-text","订正译文 · 保留原句思路",x.good)+triple("ref-text","书本参考译文",x.reference||"未提供")+'</div><h3 class="commentarytitle">错因精批</h3><div class="reviewissues">'+x.issues.map(issue).join("")+'</div><div class="tip"><b>记住这个结构</b><br>'+esc(x.tip)+'</div></section>').join("")+'<div class="btnrow" style="margin-top:20px"><button class="secondary" data-copy="good">复制订正全文</button><button class="secondary" data-subtab="expressions">去积累表达</button></div></div><p class="reviewnote">蓝色为你拍摄的书本参考译文，照录其措辞，并非经独立核验的官方标准答案。手写原译照录；红色仅表示实际错误，棕色表示不自然表达。</p>'+(l.transcriptionNote?'<p class="reviewnote">'+esc(l.transcriptionNote)+'</p>':"")}
if(sub==="expressions"){const groups=l.expressions||[];return '<div class="reader">'+groups.map((g,i)=>'<section class="expressiongroup"><h2>'+esc(g.title)+'</h2><p class="groupdesc">'+esc(g.desc)+'</p><div class="expression-entries">'+g.items.map(x=>'<div class="entry"><div class="zh">'+esc(x[0])+'</div><div class="pattern">'+esc(x[1])+'</div><div class="usage">'+esc(x[2])+'</div><p class="gloss">'+esc(x[3])+'</p></div>').join("")+'</div></section>').join("")+'<button class="secondary" data-subtab="grammar">继续语法专题</button> <button class="secondary" data-subtab="analysis">'+(writing()?"查看范文分析":"查看译文分析")+'</button></div>'}
const gs=l.grammarDeep||[];return '<div class="reader">'+gs.map((g,i)=>'<section class="grammarunit"><h2><span class="index" style="color:var(--accent);font-size:13px;margin-right:8px">'+String(i+1).padStart(2,"0")+'</span>'+esc(g.title)+'</h2><span class="tag">'+esc(g.tag)+'</span><p class="concept">'+esc(g.concept)+'</p><div class="grammar-compare"><div class="grammar-reference-col">'+g.examples.map(e=>'<div class="gexample"><div class="gsource">'+(writing()?"书本参考范文":"书本参考译文")+' · 第'+e.sentence+'句'+(e.parts.map(p=>p[0]).join("")===(writing()?l.referenceSentences[e.sentence-1]:l.sentences[e.sentence-1].reference)?"":" · 原句节选")+'</div>'+grammarMarkup(e)+'<p class="gcn">'+esc(e.cn)+'</p><p class="gwhy">'+esc(e.why)+'</p></div>').join("")+'</div><div class="grammar-original-col">'+(g.wrongExamples||[]).map(w=>'<div class="gwrong"><div class="gsource">'+(writing()?"我的原稿":"我的原译")+' · 第'+w.sentence+'句 · 错因对照</div><p class="gwrongtext">'+esc(w.fragment)+'</p><p class="gwhy">'+esc(w.why)+'</p></div>').join("")+'</div></div><div class="trap"><b>易错提醒</b><br>'+esc(g.trap)+'</div></section>').join("")+'<div class="btnrow"><button class="primary" data-go="quiz">开始语法专项练习</button><button class="secondary" data-subtab="analysis">'+(writing()?"查看范文分析":"查看译文分析")+'</button></div></div>'}
function compactLessonDate(date){const m=String(date).match(/(\d{4})年(?:\d{1,2}月)?\s*[·・]?\s*(第\d+套)/);return m?m[1]+" "+m[2]:String(date)}
function review(){const l=L();return '<div class="reviewpage"><div class="topline compact-lesson"><button class="back lesson-back" data-go="home" aria-label="返回复盘库">'+svg("back")+'</button><h1>'+esc(compactLessonDate(l.date)+(writing()?" · 写作":reading()?" · 阅读":""))+'</h1></div><div class="reviewnav"><div class="seg" id="reviewseg"><div class="thumb"></div>'+(reading()?[["sentences","题目精批"],["expressions","熟词生义"],["grammar","长难句"],["analysis","原文精读"]]:writing()?[["sentences","逐句精批"],["structure","篇章结构"],["expressions","表达积累"],["grammar","语法专题"],["analysis","范文分析"]]:[["sentences","逐句精批"],["expressions","表达积累"],["grammar","语法专题"],["analysis","译文分析"]]).map(([k,n])=>'<button class="'+(sub===k?"on":"")+'" data-subtab="'+k+'" aria-pressed="'+(sub===k)+'">'+n+'</button>').join("")+'</div><div id="chapterbar" class="chapters" aria-label="当前专题章节导航"></div></div><div id="reviewcontent">'+lessonBody()+'</div></div>'}
let readingObserver;
function observeReading(){if(readingObserver)readingObserver.disconnect();if(tab!=="review"||sub!=="sentences"||!window.IntersectionObserver)return;readingObserver=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting&&e.intersectionRatio>=.6){state().seen[e.target.dataset.read]=true;save();readingObserver.unobserve(e.target)}})},{threshold:.6});root.querySelectorAll("[data-read]").forEach(el=>readingObserver.observe(el))}
function changeSub(next,push=true){next=normalizeSub(next);if(next===sub)return;scrolls[scrollKey()]=scrollY;sub=next;if(push)history.pushState({tab,sub,active},"",routeHash());const seg=$("#reviewseg");seg.querySelectorAll("button").forEach(b=>{const yes=b.dataset.subtab===sub;b.classList.toggle("on",yes);b.setAttribute("aria-pressed",String(yes))});thumb(seg);const c=$("#reviewcontent");c.innerHTML=lessonBody();if(!reduced.matches){c.classList.remove("reader-in");void c.offsetWidth;c.classList.add("reader-in")}prepareStudyContent();window.scrollTo({top:scrolls[scrollKey()]||0,behavior:"instant"});observeReading();scheduleChapterSpy()}
function words(){const l=L(),s=state();const arr=l.words.map((w,i)=>({w,i})).filter(({w,i})=>(!onlyStar||isFavorite(w[0]))&&(!query||w.join(" ").toLowerCase().includes(query.toLowerCase())));return '<div class="topline"><span class="eyebrow">Active recall</span><span class="meta">'+esc(l.title)+'</span></div><h1>错词与搭配</h1><div class="card"><div class="practicehead"><div><b id="wordcount">'+count(s.words)+' / '+l.words.length+'</b><div class="muted">已揭示词义</div></div><div class="btnrow"><button class="secondary" data-wordall="show">全显</button><button class="secondary" data-wordall="hide">遮住</button></div></div><div class="progress"><i id="wordprogress" style="width:'+count(s.words)/l.words.length*100+'%"></i></div><p class="muted" style="margin-bottom:0">先回忆中文含义，再点右侧遮蔽条；星标收藏易错词。</p></div><div class="pillbar"><button class="pill '+(!onlyStar?"on":"")+'" data-stars="all">全部词汇</button><button class="pill '+(onlyStar?"on":"")+'" data-stars="star">我的收藏</button></div><div class="wordlist">'+(onlyStar?(favoriteRows()||'<div class="card empty">暂无收藏词汇。</div>'):arr.length?arr.map(({w,i})=>'<article class="word reveal" data-key="word-'+i+'"><strong>'+esc(w[0])+'</strong><button class="mask '+(s.words[i]?"revealed":"")+'" data-word="'+i+'" aria-label="'+(s.words[i]?"遮住":"揭示")+' '+esc(w[0])+' 的释义" aria-pressed="'+!!s.words[i]+'"><span class="meaning">'+esc(w[1])+'</span><span class="exampletext">'+esc(w[2])+'</span><span class="cover" aria-hidden="true">'+svg("eye")+'</span></button><button class="star '+(isFavorite(w[0])?"on":"")+'" data-star="'+i+'" aria-label="收藏 '+esc(w[0])+'" aria-pressed="'+isFavorite(w[0])+'">'+svg("star")+'</button></article>').join(""):'<div class="card empty">没有匹配词汇。</div>')+'</div>'}
function quiz(){const l=L(),q=l.quiz[idx],a=answers(),done=Object.keys(a).length,selected=a[idx],answered=selected!==undefined;return '<div class="topline"><span class="eyebrow">Grammar workout</span><span class="meta">针对真实错因</span></div><h1>语法专项训练</h1><div class="card"><div class="practicehead"><div><div class="bigscore">'+correct()+'<span> / '+l.quiz.length+'</span></div><div class="muted">答对题数 · 已完成 '+done+' 道</div></div><button class="secondary" data-reset>重新练习</button></div><div class="progress"><i style="width:'+done/l.quiz.length*100+'%"></i></div></div><article class="card question" id="question"><span class="tag">第 '+(idx+1)+' / '+l.quiz.length+' 题</span><h3>'+esc(q[0])+'</h3><p class="quizlookupnote">点选项字母或空白处作答，点英文单词查词。</p>'+q[1].map((x,i)=>'<button data-choice="'+i+'" class="choice '+(answered?(i===q[2]?"correct":i===selected?"wrong":""):"")+'" aria-pressed="'+(selected===i)+'"><b>'+String.fromCharCode(65+i)+'</b><span>'+esc(x)+'</span></button>').join("")+'<div class="feedback" aria-live="polite">'+(answered?'<b>'+(selected===q[2]?"回答正确":"再想一想，正确答案是 "+String.fromCharCode(65+q[2]))+'</b><br>'+esc(q[3]):"")+'</div><div class="quiznav"><button class="secondary" data-qmove="-1" '+(idx===0?"disabled":"")+'>上一题</button><button class="primary" data-qmove="1" '+(idx===l.quiz.length-1?"disabled":"")+'>下一题</button></div></article>'+(done===l.quiz.length?'<div class="card"><h2>本轮训练已完成</h2><p>正确 '+correct()+' 道，错误 '+(l.quiz.length-correct())+' 道。可返回精批或重新练习。</p><button class="secondary" data-go="review" data-sub="grammar">回看语法专题</button></div>':"")}
function reveal(){if(observer)observer.disconnect();if(reduced.matches||!window.IntersectionObserver||!Element.prototype.animate)return;observer=new IntersectionObserver(entries=>{for(const e of entries){if(!e.isIntersecting)continue;const el=e.target,k=tab+":"+sub+":"+el.dataset.key;if(!seen.has(k)){seen.add(k);const dir=seen.size%2===0?1:-1;el.animate([{opacity:.55,transform:"translate("+dir*14+"px, 10px)"},{opacity:1,transform:"translate(0,0)"}],{duration:520,easing:"cubic-bezier(.21,.74,.25,1)"})}observer.unobserve(el)}},{threshold:.13});root.querySelectorAll(".reveal").forEach(el=>observer.observe(el))}
function render(animate=true){root.innerHTML=tab==="home"?home():tab==="review"?review():tab==="words"?words():quiz();root.classList.remove("pane-in");if(animate&&!reduced.matches){void root.offsetWidth;root.classList.add("pane-in")}place();thumb($("#reviewseg"),false);prepareStudyContent();reveal();observeReading();scheduleChapterSpy()}
function drawer(b){const el=document.getElementById(b.dataset.expand),open=b.getAttribute("aria-expanded")!=="true",rows=[...el.querySelectorAll(".cascade-row")];b.setAttribute("aria-expanded",String(open));if(open){el.inert=false;if(b.dataset.expand.startsWith("sentence-")){state().seen[Number(b.dataset.expand.slice(9))]=true;save();b.querySelector("p").textContent="已复盘 · "+L().sentences[Number(b.dataset.expand.slice(9))].issues.length+" 处问题"}}else el.inert=true;clearTimeout(el._timer);(el._animations||[]).forEach(a=>a.cancel());const height=el.getBoundingClientRect().height;el.style.transition="none";el.style.height=height+"px";void el.offsetHeight;const duration=reduced.matches?1:open?Math.min(535,350+Math.min(rows.length,7)*24):Math.min(420,270+Math.min(rows.length,7)*18);el.style.transition="height "+duration+"ms cubic-bezier(.18,.82,.22,1)";el.style.height=(open?el.scrollHeight:0)+"px";if(!reduced.matches&&Element.prototype.animate){const order=open?rows:rows.slice().reverse(),step=Math.min(open?42:32,(open?180:120)/Math.max(1,rows.length-1));el._animations=order.map((r,i)=>r.animate(open?[{opacity:0,transform:"translateY(-9px) scaleY(.82)"},{opacity:1,transform:"none"}]:[{opacity:1,transform:"none"},{opacity:0,transform:"translateY(-6px) scaleY(.9)"}],{duration:Math.max(100,duration-i*step-60),delay:(open?45:0)+i*step,fill:"both",easing:"cubic-bezier(.22,1,.36,1)"}))}el._timer=setTimeout(()=>{el.style.transition="none";el.style.height=open?"auto":"0px";(el._animations||[]).forEach(a=>a.cancel());el._animations=[]},duration+25)}
function updateWords(){const s=state();root.querySelectorAll("[data-word]").forEach(b=>{const v=!!s.words[b.dataset.word];b.classList.toggle("revealed",v);b.setAttribute("aria-pressed",String(v));b.setAttribute("aria-label",(v?"遮住":"揭示")+" "+L().words[Number(b.dataset.word)][0]+" 的释义")});if($("#wordcount"))$("#wordcount").textContent=count(s.words)+" / "+L().words.length;if($("#wordprogress"))$("#wordprogress").style.width=count(s.words)/L().words.length*100+"%";save()}
root.addEventListener("click",e=>{const a=e.target.closest(".lookup");if(a){openLookup(a.dataset.lookup,a);return}const b=e.target.closest("button");if(!b)return;const d=b.dataset;if(d.readingStar){const v=toggleFavorite(d.readingStar);b.classList.toggle("on",v);b.setAttribute("aria-pressed",String(v));return}if(d.readingJump!==undefined){changeSub("analysis");requestAnimationFrame(()=>{const el=document.getElementById("reading-p-"+d.readingJump+"-"+d.readingPara);if(el){el.scrollIntoView({block:"start",behavior:reduced.matches?"instant":"smooth"});}});return}if(d.syntaxToggle!==undefined){const unit=b.closest(".syntax-unit");animateSyntax(unit,!unit.classList.contains("is-open"));return}if(d.syntaxDetail!==undefined){const unit=b.closest(".syntax-unit");setDetail(unit,!unit.classList.contains("detail-open"));return}if(d.syntaxClose!==undefined){collapseAt(b.closest(".syntax-unit"));return}if(d.syntaxCloseDetail!==undefined){collapseAt(b.closest(".syntax-unit"),true);return}if(d.syntaxTop!==undefined){sentenceTop(b.closest(".syntax-unit"));return}if(d.savedtoggle!==undefined){const list=$("#dictsavedlist");list.hidden=!list.hidden;b.setAttribute("aria-expanded",String(!list.hidden));return}if(d.dictsaved){openLookup(d.dictsaved,b,{lessonId:d.source});return}if(d.lesson){route("review","sentences",d.lesson);return}if(d.go){route(d.go,d.sub||sub);return}if(d.filter){filter=d.filter;render(false);return}if(d.chapter!==undefined){const i=Number(d.chapter),unit=chapterEls[i];if(sub==="analysis"&&i===chapterActive&&unit?.classList.contains("is-open"))collapseAt(unit);else jumpChapter(i);return}if(d.subtab){changeSub(d.subtab);return}if(d.expand){drawer(b);return}if(d.word!==undefined){state().words[d.word]=!state().words[d.word];updateWords();return}if(d.wordall){L().words.forEach((_,i)=>state().words[i]=d.wordall==="show");updateWords();return}if(d.globalstar){toggleFavorite(d.globalstar);render(false);return}if(d.star!==undefined){const v=toggleFavorite(L().words[Number(d.star)][0]);b.classList.toggle("on",v);b.setAttribute("aria-pressed",String(v));save();if(onlyStar&&!v)render(false);return}if(d.stars){onlyStar=d.stars==="star";render(false);return}if(d.choice!==undefined){answers()[idx]=Number(d.choice);save();render(false);return}if(d.qmove){idx=Math.max(0,Math.min(L().quiz.length-1,idx+Number(d.qmove)));render(false);$("#question")?.animate?.([{opacity:.6,transform:"translateX("+Number(d.qmove)*12+"px)"},{opacity:1,transform:"none"}],{duration:reduced.matches?1:320,easing:"ease-out"});return}if(d.reset!==undefined){state().answers={};idx=0;save();render(false);return}if(d.copy){const text=writing()?L().paragraphs.map(p=>p.indices.map(i=>L().sentences[i].good).join(" ")).join("\n\n"):L().sentences.map(x=>x.good).join("\n\n");if(navigator.clipboard){navigator.clipboard.writeText(text).then(()=>b.textContent="已复制").catch(()=>b.textContent="请长按选择译文复制")}else b.textContent="请长按选择译文复制"}});
root.addEventListener("input",e=>{if(e.target.id==="journal"){state().note=e.target.value;save();$("#notestatus").textContent="本机已保存"}});

// Global search indexes the visible learning records, not JSON blobs or just core-word cards.
function searchNormalize(value){return String(value??"").normalize("NFKC").toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim()}
function searchIndex(lessons){
 const entries=[];
 function add(l,kind,title,detail,target,extra=""){
  const label=String(title||"").trim();if(!label)return;
  entries.push({lesson:l.id,lessonTitle:l.title,type:l.type,kind,title:label,detail:String(detail||""),target,extra:String(extra||"")});
 }
 for(const l of lessons){
  add(l,"题目",l.title,l.date+" · "+l.type+" · "+l.summary,{tab:"review",sub:"sentences",index:0},l.prompt||"");
  for(const [key,e] of Object.entries(l.dictionary||{})){
   const sense=(e.senses||[]).map(v=>v.join(" ")).join("；");
   add(l,"词典",key,sense,{word:key},[e.context,e.base,e.ipa].filter(Boolean).join(" "));
  }
  (l.words||[]).forEach((w,i)=>add(l,"词汇",w[0],w.slice(1).join(" · "),{tab:"words",index:i}));
  (l.sentences||[]).forEach((x,i)=>add(l,"逐句精批",x.cn||"第"+(i+1)+"句",x.mine+" → "+x.good,{tab:"review",sub:"sentences",index:i},[x.reference,x.tip,JSON.stringify(x.issues||[])].join(" ")));
  (l.expressions||[]).forEach((g,i)=>(g.items||[]).forEach((v,j)=>add(l,"表达积累",v[1],v[0]+" · "+v[2],{tab:"review",sub:"expressions",index:i,item:j},v[3])));
  (l.grammarDeep||[]).forEach((g,i)=>add(l,"语法专题",g.title,g.concept,{tab:"review",sub:"grammar",index:i},[g.tag,g.trap,JSON.stringify(g.examples||[]),JSON.stringify(g.wrongExamples||[])].join(" ")));
  (l.referenceAnalysis||[]).forEach((g,i)=>add(l,l.type==="写作"?"范文分析":"译文分析",(g.bracketParts||g.parts||[]).map(p=>p[0]).join(""),g.translation,{tab:"review",sub:"analysis",index:i},[g.pattern,g.core,JSON.stringify(g.notes||[])].join(" ")));
  if(l.type==="阅读"){l.vocab.forEach(v=>add(l,"熟词生义",v.key,v.meaning+" · "+v.senses,{tab:"review",sub:"expressions",index:v.passage-1,selector:'[data-vocab-index="'+l.vocab.indexOf(v)+'"]'},v.quote+" "+v.note));l.passages.forEach((p,i)=>p.paragraphs.forEach((x,j)=>alignedReading(l,i,j).forEach(([en,cn],k)=>add(l,"原文精读",en,cn,{tab:"review",sub:"analysis",index:i,selector:"#reading-s-"+i+"-"+j+"-"+k},p.title+" 第"+(j+1)+"段 第"+(k+1)+"句"))));l.long.forEach(x=>add(l,"长难句",x[2],x[3],{tab:"review",sub:"grammar",index:x[0],selector:'[data-long-index="'+l.long.indexOf(x)+'"]'},x[4]));}if(l.type==="写作"){
   add(l,"篇章结构","模拟阅卷与评分",l.summary,{tab:"review",sub:"structure",index:0},JSON.stringify(l.assessment||[]));
   (l.paragraphs||[]).forEach((p,i)=>add(l,"篇章结构",p.name+" · "+p.role,p.point,{tab:"review",sub:"structure",index:i+1},p.fix));
   add(l,"篇章结构","完整订正稿",(l.sentences||[]).map(x=>x.good).join(" "),{tab:"review",sub:"structure",index:(l.paragraphs||[]).length+1});
   add(l,"篇章结构","参考范文构思",(l.modelParagraphs||[]).map(x=>x.point).join(" "),{tab:"review",sub:"structure",index:(l.paragraphs||[]).length+2});
  }
  (l.quiz||[]).forEach((q,i)=>add(l,"专项练习",q[0],q[1].join(" / "),{tab:"quiz",index:i},q[3]));
 }
 return entries.map(x=>({...x,nt:searchNormalize(x.title),nd:searchNormalize(x.detail),nx:searchNormalize(x.extra),nl:searchNormalize(x.lessonTitle+" "+x.type+" "+x.kind)}));
}
function findSearch(index,raw,activeId){
 const q=searchNormalize(raw);if(!q)return [];
 const words=q.split(/\s+/).filter(Boolean);
 const hasHan=/[\u3400-\u9fff]/.test(q);
 const result=[];
 for(const e of index){
  let score=0;
  const all=e.nt+" "+e.nd+" "+e.nx+" "+e.nl;
  if(!words.every(w=>all.includes(w)))continue;
  if(e.nt===q)score=120;
  else if(e.nt.startsWith(q))score=90;
  else if(e.nt.includes(q))score=70;
  else if(e.nd.includes(q))score=hasHan?75:55;
  else if(e.nx.includes(q))score=35;
  else if(e.nl.includes(q))score=12;
  else score=20;
  if(e.kind==="词典"){
   if(e.nt===q)score+=60;
   else if(hasHan&&e.nd.includes(q))score+=30;
   else if(!hasHan&&e.nt.startsWith(q))score+=18;
  }
  if(e.lesson===activeId)score+=4;
  result.push({...e,score});
 }
 result.sort((a,b)=>b.score-a.score||a.title.length-b.title.length||a.title.localeCompare(b.title));
 // Same dictionary headword can occur in many lessons; prefer the best matching lesson while retaining its own context.
 const seen=new Set();
 return result.filter(x=>{if(x.kind!=="词典")return true;const k=x.nt;if(seen.has(k))return false;seen.add(k);return true});
}

const globalSearchIndex=searchIndex(LESSONS);
let globalSearchResults=[],searchLimit=36,searchCategory="全部";
const searchInput=$("#search"),searchButton=$("#searchbtn"),searchSlot=$("#searchslot");
const searchPanel=document.createElement("section");
searchPanel.id="global-search";searchPanel.className="global-search";searchPanel.hidden=true;searchPanel.setAttribute("aria-label","全局搜索结果");
$(".header").insertAdjacentElement("afterend",searchPanel);
searchInput.placeholder="搜单词、中文、语法";searchInput.setAttribute("autocomplete","off");searchInput.setAttribute("enterkeyhint","search");searchInput.setAttribute("aria-controls","global-search");
function searchMetrics(){if(!searchPanel.hidden){const bottom=$(".header").getBoundingClientRect().bottom;const vh=window.visualViewport?.height||innerHeight;searchPanel.style.top=Math.max(0,bottom)+"px";searchPanel.style.maxHeight=Math.max(100,vh-bottom)+"px"}}
function searchSnippet(e,q){
 const full=e.detail||e.extra||e.title;const p=searchNormalize(full).indexOf(searchNormalize(q));
 if(p<0)return full.length>150?full.slice(0,150)+"…":full;
 const start=Math.max(0,p-45),end=Math.min(full.length,p+Math.max(100,q.length+40));return (start?"…":"")+full.slice(start,end)+(end<full.length?"…":"");
}
function searchHighlight(value,q){
 const t=String(value),n=searchNormalize(t),key=searchNormalize(q),i=n.indexOf(key);
 // Normalization can change string length; avoid highlighting incorrect character offsets.
 if(!key||i<0||n.length!==t.length)return esc(t);
 return esc(t.slice(0,i))+'<mark>'+esc(t.slice(i,i+key.length))+'</mark>'+esc(t.slice(i+key.length));
}
function paintGlobalSearch(reset=false){
 if(reset){searchLimit=36;searchCategory="全部";searchPanel.scrollTop=0}
 const q=searchInput.value.trim();globalSearchResults=findSearch(globalSearchIndex,q,active);
 if(!q){searchPanel.innerHTML='<div class="search-inner"><h2>搜索学习库</h2><p class="muted">英文单词、中文释义、搭配、语法专题与复盘题目均可搜索。</p><div class="search-suggestions">'+["追求","pursue","主谓一致","not only","节俭"].map(x=>'<button class="pill" data-search-example="'+esc(x)+'">'+esc(x)+'</button>').join("")+'</div></div>';return}
 const types=[...new Set(globalSearchResults.map(x=>x.kind))];
 const available=globalSearchResults.map((e,i)=>({e,i})).filter(x=>searchCategory==="全部"||x.e.kind===searchCategory);
 searchPanel.innerHTML='<div class="search-inner"><div class="search-title"><h2>搜索结果</h2><span aria-live="polite">'+globalSearchResults.length+' 项匹配</span></div><div class="search-categories">'+["全部",...types].map(k=>'<button class="pill '+(searchCategory===k?"on":"")+'" data-search-category="'+esc(k)+'" aria-pressed="'+(searchCategory===k)+'">'+esc(k)+'</button>').join("")+'</div><div class="search-results">'+(available.length?available.slice(0,searchLimit).map(({e,i})=>'<button class="search-result" data-search-result="'+i+'"><div class="search-result-text"><div class="search-kind">'+esc(e.kind)+' · '+esc(e.type)+' · '+esc(e.lessonTitle)+'</div><strong>'+searchHighlight(e.title,q)+'</strong><span class="search-detail">'+searchHighlight(searchSnippet(e,q),q)+'</span></div>'+svg("next")+'</button>').join(""):'<div class="search-empty"><p>没有找到相关内容。</p><p class="muted">试试其他中文关键词或英文词形。也可使用下面的外部词典。</p>'+(/^[a-zA-Z][a-zA-Z '-]*$/.test(q)?'<a href="https://dictionary.cambridge.org/dictionary/english-chinese-simplified/'+encodeURIComponent(q)+'" target="_blank" rel="noopener noreferrer">在剑桥词典中查询</a>':'')+'</div>')+'</div>'+(available.length>searchLimit?'<button class="secondary search-more" data-search-more>显示更多（'+(available.length-searchLimit)+'）</button>':'')+'</div>';
}
function openGlobalSearch(){
 searchSlot.classList.add("open");searchButton.innerHTML=svg("close");searchButton.setAttribute("aria-label","关闭搜索");searchButton.setAttribute("aria-expanded","true");searchInput.tabIndex=0;searchPanel.hidden=false;document.body.classList.add("search-open");searchMetrics();paintGlobalSearch(true);searchInput.focus();
}
function closeGlobalSearch(focus=true){
 searchPanel.hidden=true;document.body.classList.remove("search-open");searchSlot.classList.remove("open");searchInput.value="";query="";searchInput.tabIndex=-1;searchButton.innerHTML=svg("search");searchButton.setAttribute("aria-label","打开搜索");searchButton.setAttribute("aria-expanded","false");if(focus)searchButton.focus({preventScroll:true});
}
function activateSearchResult(i,anchor){
 const e=globalSearchResults[i];if(!e)return;
 const t=e.target;
 if(t.word){searchInput.blur();openLookup(t.word,anchor||null,{lessonId:e.lesson,display:t.word});return}if(t.selector){locateOccurrence({lesson:e.lesson,sub:t.sub,index:t.index,selector:t.selector},searchInput.value.trim());return}
 closeGlobalSearch(false);route(t.tab,t.sub||"sentences",e.lesson);
 if(t.tab==="review"){
  requestAnimationFrame(()=>{const el=chapterEls[t.index];if(!el)return;jumpChapter(t.index);const item=t.item==null?null:el.querySelectorAll(".entry")[t.item];if(item){const nav=$(".reviewnav");const y=scrollY+item.getBoundingClientRect().top-(nav?.getBoundingClientRect().bottom||100)-10;window.scrollTo({top:Math.max(0,y),behavior:reduced.matches?"instant":"smooth"})}const target=item||el;target.classList.add("search-target");setTimeout(()=>target.classList.remove("search-target"),1800)});
 }else if(t.tab==="words"){
  onlyStar=false;render(false);requestAnimationFrame(()=>{const el=root.querySelector('[data-key="word-'+t.index+'"]');el?.scrollIntoView({block:"center",behavior:reduced.matches?"instant":"smooth"});el?.classList.add("search-target");setTimeout(()=>el?.classList.remove("search-target"),1800)});
 }else if(t.tab==="quiz"){idx=t.index;render(false);window.scrollTo(0,0)}
}
searchButton.innerHTML=svg("search");searchButton.setAttribute("aria-expanded","false");
searchButton.addEventListener("click",()=>searchPanel.hidden?openGlobalSearch():closeGlobalSearch());
searchInput.addEventListener("input",()=>paintGlobalSearch(true));
searchInput.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();const first=searchPanel.querySelector("[data-search-result]");if(first)activateSearchResult(Number(first.dataset.searchResult),first);else paintGlobalSearch()}});
searchPanel.addEventListener("click",e=>{
 const btn=e.target.closest("button");if(!btn)return;
 if(btn.dataset.searchResult!==undefined){activateSearchResult(Number(btn.dataset.searchResult),btn);return}
 if(btn.dataset.searchExample){searchInput.value=btn.dataset.searchExample;paintGlobalSearch(true);searchInput.focus();return}
 if(btn.dataset.searchCategory){searchCategory=btn.dataset.searchCategory;searchLimit=36;paintGlobalSearch();return}
 if(btn.dataset.searchMore!==undefined){searchLimit+=36;const top=searchPanel.scrollTop;paintGlobalSearch();searchPanel.scrollTop=top}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!searchPanel.hidden&&!dictDialog.open){e.preventDefault();closeGlobalSearch()}});
window.addEventListener("resize",searchMetrics);window.visualViewport?.addEventListener("resize",searchMetrics);
const parts=location.hash.slice(1).split("/");if(tabs.some(t=>t[0]===parts[0]))tab=parts[0];if(parts[2]&&LESSONS.some(x=>x.id===parts[2]))active=parts[2];sub=normalizeSub(parts[1]);if(sub==="structure"&&!writing())sub="sentences";history.replaceState({tab,sub,active},"",routeHash());render(false);


/* Narrow local study interface for the Agent. No model-generated code execution. */
window.SixStudyHost=Object.freeze({
 context:()=>({lesson:L().id,title:L().title,type:L().type,tab:sub,selected:(window.getSelection()?.toString()||"").slice(0,300)}),
 search(q){return findSearch(globalSearchIndex,String(q).slice(0,150),active).slice(0,12).map(x=>({kind:x.kind,title:x.title,detail:x.detail.slice(0,420),lesson:x.lesson,source:x.lessonTitle}));},
 lookup(q){const k=String(q).trim().toLowerCase().replace(/’/g,"'");const l=[L(),...LESSONS].find(l=>l.dictionary?.[k]);if(!l)return null;const e=l.dictionary[k];return {word:k,lesson:l.id,source:l.title,ipa:e.ipa,senses:e.senses,context:e.context,details:window.SIX_LEXICON?.[e.base||k]||null};},
 occurrences(q){return occurrencesFor(String(q).slice(0,100),active).slice(0,12).map(o=>({label:o.label,lesson:o.lesson,source:o.lessonTitle,text:o.text.slice(0,420),selector:o.selector,sub:o.sub,index:o.index}));},
 locate(o,k){const match=ALL_OCCURRENCES.find(x=>x.lesson===o.lesson&&x.selector===o.selector&&x.sub===o.sub&&x.index===o.index)||this.errors("全部").find(x=>x.lesson===o.lesson&&x.selector===o.selector&&x.sub===o.sub&&x.index===o.index);if(match)locateOccurrence(match,k);return !!match;},
 errors(q){const term=String(q||"").trim().toLowerCase(),all=[];for(const l of LESSONS){if(l.type==="阅读"){(l.questions||[]).forEach((x,i)=>{if(x.mine===x.answer)return;all.push({lesson:l.id,source:l.title,label:"第"+x.no+"题",text:x.q,wrong:x.options[x.mine],correct:x.options[x.answer],reason:x.why,selector:'[data-chapter-index="'+i+'"]',sub:"sentences",index:i})})}else{(l.sentences||[]).forEach((x,i)=>(x.issues||[]).forEach(e=>all.push({lesson:l.id,source:l.title,label:"第"+(i+1)+"句 · 错因",text:x.mine,wrong:e[0],correct:e[1],reason:e[2],selector:'#read-sentence-'+i+' .mine-text',sub:"sentences",index:i})))}}return all.filter(x=>!term||term==="全部"||[x.text,x.wrong,x.correct,x.reason,x.label].join(" ").toLowerCase().includes(term)).slice(0,30)},
 stats(){const lessons=LESSONS.map(l=>{const a=store[l.id]?.answers||{},attempted=(l.quiz||[]).map((q,i)=>({i,q,answer:a[i]})).filter(x=>Number.isInteger(x.answer)&&x.answer>=0&&x.answer<x.q[1].length),wrong=attempted.filter(x=>x.answer!==x.q[2]);return {lesson:l.id,title:l.title,type:l.type,total:l.quiz.length,answered:attempted.length,correct:attempted.length-wrong.length,wrong:wrong.map(x=>({question:x.q[0],chosen:x.q[1][x.answer],correct:x.q[1][x.q[2]],reason:x.q[3]})),paperScore:l.score,paperMax:l.max,paperScoreNote:"原卷或模拟阅卷分数，不是在线练习得分"}});return {scope:"当前设备保存的每题最新答案，重做会覆盖；无历史日期统计",answered:lessons.reduce((n,l)=>n+l.answered,0),correct:lessons.reduce((n,l)=>n+l.correct,0),lessons}},
 openWord(k,anchor){const hit=this.lookup(k);openLookup(k,anchor,{lessonId:hit?.lesson||active,display:anchor?.textContent||k})},
 markWords(node){enhanceLookup(node)},
 syntax(node,b){const g={parts:b.parts};node.innerHTML='<div class="syntax-unit six-agent-syntax"><div class="syntax-wrap"><p class="refpassage clean syntax-text">'+syntaxMarkup(g)+'</p><div class="syntax-layer" aria-hidden="true"></div></div><p class="syntax-cn">'+esc(b.translation)+'</p><button type="button" class="six-syntax-toggle" aria-expanded="false">展开句法</button><div class="six-syntax-explanation" hidden>'+sentenceLegend(g)+'<p>'+esc(b.explanation)+'</p></div></div>';const unit=node.firstElementChild,p=unit.querySelector(".syntax-text"),layer=unit.querySelector(".syntax-layer"),btn=unit.querySelector("button"),detail=unit.querySelector(".six-syntax-explanation");let raf=0;const refresh=()=>{if(!unit.isConnected||!unit.classList.contains("is-open"))return;setSyntaxSpacing(unit,arrangeSyntax(unit).lanesMax);paintSyntax(unit)};btn.addEventListener("click",()=>{cancelAnimationFrame(raf);const on=btn.getAttribute("aria-expanded")!=="true";btn.setAttribute("aria-expanded",String(on));btn.textContent=on?"收起句法":"展开句法";unit.classList.toggle("is-open",on);detail.hidden=!on;if(on){refresh();const start=performance.now();const tick=()=>{if(!unit.isConnected)return;refresh();if(performance.now()-start<800&&!reduced.matches)raf=requestAnimationFrame(tick)};tick()}else{p.style.removeProperty("--syntax-lh");p.style.removeProperty("--syntax-tail");layer.replaceChildren()}});return node},
 favorite(k){return isFavorite(k);},star(k){const hit=this.lookup(k);if(!hit)return false;toggleFavorite(hit.word,hit.lesson);refreshDictFavorites();if(tab==="words")render(false);return true;}
});
