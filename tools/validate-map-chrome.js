const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'map-chrome-'));
const w={};new Function('window',fs.readFileSync(path.join(root,'mindmap/catalog.js'),'utf8'))(w);
const pages=w.KnowledgeCatalog.subjects.flatMap(s=>s.chapters.map(c=>c.href));
const chosen=[pages[2],pages.at(-1)];
const script=String.raw`
const check=(v,msg)=>{if(!v)throw Error(msg)};
async function run(){
 try{
  for(const frame of document.querySelectorAll('iframe')){
   const d=frame.contentDocument,w=frame.contentWindow,land=w.innerWidth>w.innerHeight;
   const stage=d.getElementById('stage'),chrome=d.querySelector('.map-chrome'),drawer=d.querySelector('.searchbar'),toggle=d.getElementById('map-search-toggle'),hud=d.querySelector('.hud');
   check(stage&&chrome&&toggle&&w.StudyHubMapChrome&&d.querySelector('[data-agent-ready=true]'),'missing live UI');
   const style=d.createElement('style');style.textContent='*,*::before,*::after{transition:none!important;animation:none!important}';d.head.append(style);
   const r=stage.getBoundingClientRect();
   const launch=d.querySelector('.map-agent-launch');
   function checkDock(){const a=hud.getBoundingClientRect(),b=launch.getBoundingClientRect();check(Math.abs(a.height-b.height)<1,'dock height mismatch');check(Math.abs(a.bottom-b.bottom)<1,'dock bottom mismatch');check(a.left>=7&&b.right<=w.innerWidth-7,'dock outside viewport');}
   checkDock();
   check(Math.abs(hud.getBoundingClientRect().height-(land?34:40))<1,'dock must stay compact');
   check(Math.abs(w.innerHeight-hud.getBoundingClientRect().bottom-4)<1,'dock must sit close to bottom');
   const rotate=d.getElementById('map-rotate-toggle');check(rotate&&hud.contains(rotate),'missing orientation toggle');
   check(rotate.getAttribute('aria-label')===(land?'切换竖屏':'切换横屏'),'incorrect orientation label');
   const nativeCalls=[];window.studyHubRequestMapOrientation=(source,value)=>{nativeCalls.push([source===w,value]);return true};rotate.click();check(nativeCalls.length===1&&nativeCalls[0][0]&&nativeCalls[0][1]===!land,'rotation bridge target');delete window.studyHubRequestMapOrientation;
   d.documentElement.dataset.mapNativeEdge='true';
   for(const [key,v] of Object.entries({left:land?40:0,top:land?0:32,right:land?24:0,bottom:12}))d.documentElement.style.setProperty('--map-safe-'+key,v+'px');
   checkDock();
   check(Math.abs(w.innerHeight-hud.getBoundingClientRect().bottom-16)<1,'dock must only respect real bottom clearance');
   check(hud.getBoundingClientRect().left>=(land?40:0)+7,'HUD fails cutout clearance');
   check(launch.getBoundingClientRect().right<=w.innerWidth-(land?24:0)-7,'agent fails cutout clearance');
   if(land){const canvas=stage.getBoundingClientRect();check(canvas.left===0&&Math.abs(canvas.width-w.innerWidth)<2&&Math.abs(canvas.height-w.innerHeight)<2,'safe bounds must not shrink canvas')}
   check(Math.abs(r.width-w.innerWidth)<2,'stage width');
   if(land){check(Math.abs(r.height-w.innerHeight)<2&&Math.abs(r.top)<2,'landscape not full canvas');check(drawer.inert,'closed drawer interactive');toggle.click();check(!drawer.inert&&d.body.classList.contains('map-search-open'),'drawer not open');toggle.click();check(drawer.inert,'drawer not closed');}
   else{check(r.top>0&&r.height<w.innerHeight,'portrait chrome missing')}
   function tap(move=false){const opt={pointerId:1,pointerType:'touch',isPrimary:true,button:0,bubbles:true,clientX:30,clientY:r.top+30};stage.dispatchEvent(new w.PointerEvent('pointerdown',opt));if(move)w.dispatchEvent(new w.PointerEvent('pointermove',{...opt,clientX:65}));stage.dispatchEvent(new w.PointerEvent('pointerup',opt));}
   tap(true);check(!w.StudyHubMapChrome.isImmersive(),'drag misclassified');
   tap();check(w.StudyHubMapChrome.isImmersive()&&chrome.inert&&hud.inert,'immersion not active');
   check(Math.abs(stage.getBoundingClientRect().height-w.innerHeight)<2,'immersive canvas not full');
   tap();check(!w.StudyHubMapChrome.isImmersive()&&!chrome.inert&&!hud.inert,'chrome not restored');
  }
  document.body.dataset.result='pass';
 }catch(e){document.body.dataset.result='fail';document.body.dataset.error=e.message}
}
window.addEventListener('load',()=>setTimeout(run,150));
`;
try{
 const markup=chosen.flatMap((p,i)=>[false,true].map(land=>'<iframe src="'+pathToFileURL(path.join(root,'mindmap',p)).href+'" style="border:0;width:'+(land?844:390)+'px;height:'+(land?390:844)+'px"></iframe>')).join('');
 const p=path.join(tmp,'test.html');fs.writeFileSync(p,'<!doctype html><body>'+markup+'<script>'+script+'</script>');
 const dom=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--allow-file-access-from-files','--virtual-time-budget=3000','--dump-dom',pathToFileURL(p).href],{encoding:'utf8',timeout:45000,stdio:['ignore','pipe','pipe']});
 if(!dom.includes('data-result="pass"'))throw Error('Map chrome browser check '+(dom.match(/data-error="[^"]*"/)||[])[0]);
 console.log('Both map engines: portrait/landscape canvas, drawer and blank-tap immersion passed');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
