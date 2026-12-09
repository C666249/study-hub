// Render actual CSS in Chromium, exercising the nested title-key that caused the regression.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'map-contrast-'));
const css=fs.readFileSync(path.join(root,'mindmap/engine/stable-palette.css'),'utf8');
const palette=[...css.matchAll(/--map-branch-\d+:(#[a-f0-9]{6})/g)].map(m=>m[1]);
if(palette.length!==6)throw Error('Expected six stable branch colors');
const url=p=>pathToFileURL(path.join(root,p)).href;
const bodyTest=String.raw`
function rgb(s){let m=s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/[^)]*)?\)$/);if(m)return m.slice(1,4).map(Number);m=s.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);if(m)return m.slice(1,4).map(x=>Number(x)/255);throw Error('unsupported color '+s)}
const lum=v=>v.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
const ratio=(x,y)=>{const a=lum(rgb(x)),b=lum(rgb(y));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
try{
 let min=99,n=0;
 for(const dark of [false,true]){
 document.body.classList.toggle('dark',dark);
 for(const tile of document.querySelectorAll('.tile')){
 const bg=getComputedStyle(tile).backgroundColor;
 if(!tile.classList.contains('search-hit')&&(tile.classList.contains('group')||tile.classList.contains('concept'))){
 const level=Number(tile.dataset.depth),base=rgb(getComputedStyle(document.body).getPropertyValue('--surface').trim().startsWith('#')?'rgb('+getComputedStyle(document.body).getPropertyValue('--surface').trim().slice(1).match(/../g).map(x=>parseInt(x,16)).join(',')+')':getComputedStyle(document.body).getPropertyValue('--surface').trim());
 const actual=rgb(bg),branch=tile.style.getPropertyValue('--branch').trim().slice(1).match(/../g).map(x=>parseInt(x,16)/255);
 const amount=(dark?(level===2?.16:level===3?.10:.06):(level===2?.12:level===3?.07:.04))+(tile.classList.contains('selected')?.03:0);
 if(actual.some((v,i)=>Math.abs(v-(base[i]*(1-amount)+branch[i]*amount))>.006))throw Error('Branch tint mismatch '+[tile.className,level,bg].join(' '));
 }
 for(const el of tile.querySelectorAll('.title-key,.title-ink,.node-meta,.priority-star')){
 const fg=getComputedStyle(el).color,r=ratio(fg,bg);
 if(tile.classList.contains('main')&&!tile.classList.contains('search-hit')&&rgb(fg).some(v=>v<.999))throw Error('Main card must have white text: '+fg);
 if(r<4.5)throw Error([dark?'dark':'light',tile.className,tile.style.getPropertyValue('--branch'),el.className,fg,bg,r.toFixed(2)].join(' '));
 min=Math.min(min,r);n++;
 }}
 }
 document.body.dataset.result='pass';document.body.dataset.min=min.toFixed(2);document.body.dataset.cases=n;
}catch(e){document.body.dataset.result='fail';document.body.dataset.error=e.message}
`;
try{
 for(const engine of ['v2','v3']){
 const tiles=['root','main','main selected','group','group selected','concept','concept selected'].flatMap(role=>[2,3,4].flatMap(depth=>palette.flatMap((c,i)=>['',' search-hit'].map(state=>'<button class="tile '+role+state+'" data-priority="重点" data-id="root-'+i+'" data-depth="'+depth+'" style="--branch:'+c+'"><span class="copy"><strong class="node-title"><span class="priority-star">★</span><span class="title-ink">标题<span class="title-key">关键词</span></span></strong><small class="node-meta">P1–5</small></span></button>')))).join('');
 const p=path.join(tmp,engine+'.html');
 fs.writeFileSync(p,'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="'+url('mindmap/engine/'+engine+'/map.css')+'"><link rel="stylesheet" href="'+url('mindmap/engine/stable-palette.css')+'"><style>*,*::before,*::after{transition:none!important;animation:none!important}</style><body>'+tiles+'<script>'+bodyTest+'</script>');
 const dom=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--allow-file-access-from-files','--dump-dom',pathToFileURL(p).href],{encoding:'utf8',timeout:45000,stdio:['ignore','pipe','pipe']});
 if(!dom.includes('data-result="pass"'))throw Error(engine+' contrast: '+(dom.match(/data-error="[^"]*"/)||[])[0]);
 console.log(engine+' '+(dom.match(/data-min="[^"]*"/)||[])[0]+' '+(dom.match(/data-cases="[^"]*"/)||[])[0]);
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
