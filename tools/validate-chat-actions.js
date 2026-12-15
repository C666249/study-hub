const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chat-action-test-'));
try{
 const fixture=path.join(tmp,'test.html'),js=fs.readFileSync(path.join(root,'src/chat-message-actions.js'),'utf8'),css=fs.readFileSync(path.join(root,'src/chat-message-actions.css'),'utf8');
 const script=String.raw`
const check=(v,msg)=>{if(!v)throw Error(msg)},wait=ms=>new Promise(r=>setTimeout(r,ms));
let edited='',copied='';
async function menuWith(count){for(let i=0;i<20;i++){const m=document.querySelector('.chat-action-layer.shown');if(m&&m.querySelectorAll('button').length===count)return m;await wait(25)}const m=document.querySelector('.chat-action-layer.shown');throw Error('expected '+count+' actions; actual '+(m?m.querySelectorAll('button').length:'none'))}
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{copied=t}}});
const log=document.getElementById('log'),user=document.getElementById('user'),assistant=document.getElementById('assistant');
StudyHubChatActions.bind(log,{selector:'.bubble',resolve:b=>({role:b.dataset.role,text:b.textContent}),onEdit:t=>{edited=t;document.getElementById('draft').value=t}});
const event=(node,type,x=20)=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:1,pointerType:'touch',isPrimary:true,button:0,clientX:x,clientY:30}));
(async()=>{try{
 event(user,'pointerdown');event(user,'pointermove',45);await wait(550);check(!document.querySelector('.chat-action-layer'),'drag opened menu');event(user,'pointerup');
 event(user,'pointerdown');await wait(550);event(user,'pointerup');await wait(40);
 let m=await menuWith(2);
 const menu=m.querySelector('.chat-action-menu'),buttons=[...menu.querySelectorAll('button')];
 check(getComputedStyle(menu).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(menu).boxShadow==='none','shared menu surface returned');
 check(buttons.every(b=>getComputedStyle(b).borderRadius==='999px'&&getComputedStyle(b).backgroundImage.includes('linear-gradient')&&getComputedStyle(b).boxShadow!=='none'),'capsule material missing');
 check(getComputedStyle(buttons[1]).transitionDelay.includes('0.07s'),'second capsule not staggered');
 m.querySelectorAll('button')[1].click();check(edited==='泰勒 法约尔 韦伯'&&document.getElementById('draft').value===edited,'edit failed');await wait(340);
 event(assistant,'pointerdown');await wait(550);event(assistant,'pointerup');await wait(40);
 m=await menuWith(1);m.querySelector('button').click();await wait(30);check(copied==='科学管理理论','copy failed');
 await wait(340);check(!document.querySelector('.chat-action-layer'),'close failed');document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.dataset.error=e.message}})();
`;
 fs.writeFileSync(fixture,'<!doctype html><meta charset="utf-8"><style>'+css+'</style><body><div id="log"><div id="user" class="bubble" data-role="user">泰勒 法约尔 韦伯</div><div id="assistant" class="bubble" data-role="assistant">科学管理理论</div></div><input id="draft"><script>'+js+'</script><script>'+script+'</script>');
 const dom=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--window-size=390,844','--virtual-time-budget=6500','--dump-dom',pathToFileURL(fixture).href],{encoding:'utf8',timeout:45000,stdio:['ignore','pipe','pipe']});
 if(!dom.includes('data-result="pass"'))throw Error('Chat actions '+(dom.match(/data-error="[^"]*"/)||[])[0]);
 console.log('Chat message long-press, drag cancellation, copy, edit and dismissal passed');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
