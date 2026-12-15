// Real Chromium, production Pages entry points and assets. No model calls.
const {spawn}=require('node:child_process'),{createServer}=require('node:http');
const {readFile,mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const types={'.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const chapter='mindmap/chapters/management/chapter-03/v2/';
const probe=String.raw`
async function probe({embedded,reduce}){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const until=async(fn,message)=>{for(let i=0;i<150;i++){const value=fn();if(value)return value;await wait(25)}throw Error(message)};
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 if(embedded)(await until(()=>document.querySelector('[data-knowledge-chapter="chapter-03"][data-knowledge-subject="management"]'),'no real catalog link')).click();
 const frame=embedded?await until(()=>document.querySelector('#knowledge-overlay iframe.is-ready'),'chapter iframe never ready'):null;
 const launch=await until(()=>(frame?.contentDocument||document).querySelector('.map-agent-launch'),'no real chapter launcher');
 const host=await until(()=>document.querySelector('.map-agent-host'),'no workspace');
 const panel=host.querySelector('.map-agent-panel'),shade=host.querySelector('.agent-workspace-shade');
 const sample=()=>{
  const s=getComputedStyle(panel),r=panel.getBoundingClientRect();
  return {y:r.top,w:r.width,h:r.height,bottom:s.bottom,opaque:s.opacity==='1',hidden:s.visibility==='hidden',
   shade:Number(getComputedStyle(shade).opacity), mapReady:!frame||frame.isConnected&&frame.classList.contains('is-ready')&&getComputedStyle(frame).opacity==='1'};
 };
 const frames=async ms=>{const out=[sample()],start=performance.now();do{
  await new Promise(requestAnimationFrame);out.push(sample());
 }while(performance.now()-start<ms);return out;};
 if(embedded)await wait(300);
 const rest=sample();launch.click();
 check(host.classList.contains('is-open'),'launcher did not open actual workspace');
 const opened=await frames(400),end=opened.at(-1);
 check(document.activeElement!==panel.querySelector('textarea'),'opening focused keyboard input');
 check(!end.hidden&&end.y>=0&&end.y<innerHeight&&end.shade===1,'panel did not settle');
 if(!reduce)check(opened[0].y>=innerHeight-1,'opening did not start below the viewport: '+JSON.stringify(opened[0]));
 if(!embedded)check(rest.hidden&&rest.y>=innerHeight-1,'closed panel not parked below the viewport');
 check(opened.every(p=>p.opaque&&Math.abs(p.w-end.w)<1&&Math.abs(p.h-end.h)<1&&p.bottom===end.bottom&&p.mapReady),'panel faded or resized while opening, or chapter disappeared');
 if(!reduce){
  check(opened.some(p=>p.y>end.y+10&&p.y<innerHeight-5),'no intermediate slide frames');
  check(opened.every((p,i)=>!i||p.y<=opened[i-1].y+.75),'opening jumped backwards');
 }
 panel.querySelector('.map-agent-close').click();
 const closed=await frames(400);
 check(closed.at(-1).hidden&&!host.classList.contains('is-open')&&panel.inert&&closed.at(-1).shade===0,'closing did not settle');
 check(closed.every(p=>p.opaque&&Math.abs(p.w-end.w)<1&&Math.abs(p.h-end.h)<1&&p.bottom===end.bottom&&p.mapReady),'panel faded or resized while closing, or chapter disappeared');
 if(embedded)check(history.state?.modal==='knowledge','closing the AI workspace closed the chapter');
 if(!reduce)check(closed.every((p,i)=>!i||p.y>=closed[i-1].y-.75),'closing jumped backwards');
 launch.click();await wait(55);panel.querySelector('.map-agent-close').click();await wait(65);launch.click();
 await wait(420);check(host.classList.contains('is-open')&&Math.abs(sample().y-end.y)<1,'rapid reopen failed to retarget');
 return {opened:opened.length,closed:closed.length};
}
`;
async function main(){
 const tmp=await mkdtemp(path.join(tmpdir(),'map-agent-motion-'));
 const live=process.env.STUDYHUB_PAGES_URL;
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname).replace(/^\/study-hub\//,'');
   if(!url.pathname.startsWith('/study-hub/')||name.includes('..')){res.writeHead(404);res.end();return;}
   const resource=name.endsWith('/')||!name?name+'index.html':name;
   const mime=types[path.extname(resource)]||'text/html';
   if(live){const upstream=await fetch(new URL(resource+url.search,live));res.writeHead(upstream.status,{'content-type':mime});res.end(Buffer.from(await upstream.arrayBuffer()));return;}
   const body=await readFile(path.join(root,resource));
   res.writeHead(200,{'content-type':mime});res.end(body);
  }catch(_){res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-pipe','--user-data-dir='+tmp,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 const pipe=chrome.stdio[4],pending=new Map();let serial=0,buffer='';
 const stop=error=>{for(const {reject} of pending.values())reject(error);pending.clear()};
 chrome.on('error',stop);chrome.on('exit',()=>stop(Error('Chromium exited')));chrome.stdio[3].on('error',stop);pipe.on('error',stop);
 function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0')})}
 pipe.setEncoding('utf8').on('data',chunk=>{buffer+=chunk;let i;while((i=buffer.indexOf('\0'))>=0){
  const msg=JSON.parse(buffer.slice(0,i));buffer=buffer.slice(i+1);const entry=pending.get(msg.id);
  if(entry){pending.delete(msg.id);if(msg.error)entry.reject(Error(msg.error.message));else entry.resolve(msg.result)}
 }});
 const deadline=setTimeout(()=>{stop(Error('Map motion test timed out'));chrome.kill()},55000);
 try{
  for(const [width,height,embedded,reduce] of [[390,844,true,false],[844,390,true,false],[390,844,false,false],[390,844,true,true]]){
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true},sessionId);
   await send('Emulation.setTouchEmulationEnabled',{enabled:true},sessionId);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]},sessionId);
   // Keep the test on the production sources. Internet/model requests from the browser are not needed.
   await send('Network.enable',{},sessionId);
   await send('Network.setBlockedURLs',{urls:['https://*','http://*agnes*','http://*deepseek*']},sessionId);
   const location='http://127.0.0.1:'+server.address().port+'/study-hub/'+(embedded?'#knowledge':chapter);
   await send('Page.navigate',{url:location},sessionId);
   for(let i=0;i<150;i++){
    const ping=await send('Runtime.evaluate',{expression:'document.readyState==="complete"&&location.href==='+JSON.stringify(location),returnByValue:true},sessionId);
    if(ping.result?.value)break;
    await new Promise(r=>setTimeout(r,30));
   }
   const reply=await send('Runtime.evaluate',{expression:probe+'\nprobe('+JSON.stringify({embedded,reduce})+')',awaitPromise:true,returnByValue:true},sessionId);
   if(reply.exceptionDetails||!reply.result?.value)throw Error(`${width}x${height} embedded=${embedded} reduced=${reduce}: `+(reply.exceptionDetails?.exception?.description||reply.result?.description||JSON.stringify(reply)));
   console.log(`${width}x${height} embedded=${embedded} reduced=${reduce}: `+JSON.stringify(reply.result.value));
   await send('Target.closeTarget',{targetId});
  }
 }finally{
  clearTimeout(deadline);chrome.kill();server.close();
  await new Promise(r=>setTimeout(r,120));await rm(tmp,{recursive:true,force:true,maxRetries:3,retryDelay:50});
 }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
