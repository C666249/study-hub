const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const client=require('../src/ai-client-stable.js');
const ui=require('../src/ai-controls-stable.js');
const cfg={provider:'agnes',region:'international',route:'auto',model:'agnes-3.0-flash',apiKey:'test-fixture-not-a-secret'};
const msgs=[{role:'user',content:'test'}];
const ok=()=>new Response(JSON.stringify({choices:[{message:{content:'OK'}}]}),{headers:{'Content-Type':'application/json'}});
(async()=>{
 let urls=[];
 for(const provider of ['agnes','deepseek']){
   for(const apiKey of ['',undefined,'   ']){
     const blank={...cfg,provider,apiKey};assert.equal(client.canRequest(blank),false);
     await assert.rejects(client.request(blank,{messages:msgs,fetcher:async()=>{throw Error('unexpected network request')}}),e=>e.kind==='key');
   }
 }
 assert.equal(client.canRequest(cfg),true);

 let result=await client.request(cfg,{messages:msgs,probe:true,fetcher:async(u,o)=>{urls.push(u);assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,'Bearer '+cfg.apiKey);if(urls.length===1)throw new TypeError('network');return ok()}});
 assert.equal(result.text,'OK');assert.deepEqual(urls,client.routes.agnes.map(x=>x+'/chat/completions'));
 for(const status of [400,401,402,403,404,429,503]){urls=[];await assert.rejects(client.request(cfg,{messages:msgs,probe:true,fetcher:async u=>{urls.push(u);return new Response('',{status})}}),e=>e.status===status);assert.equal(urls.length,1)}
 urls=[];await assert.rejects(client.request({...cfg,region:'china'},{messages:msgs,probe:true,fetcher:async u=>{urls.push(u);throw new TypeError('network')}}),e=>e.kind==='network');assert.deepEqual(urls,[client.routes.agnesChina[0]+'/chat/completions']);
 const enc=new TextEncoder(),chunks=['data: {"choices":[{"delta":{"content":"你','好"}}]}\r\n','\r\ndata: [DONE]\n\n'];
 result=await client.request(cfg,{messages:msgs,fetcher:async()=>new Response(new ReadableStream({start(c){for(const x of chunks)c.enqueue(enc.encode(x));c.close()}}),{headers:{'Content-Type':'text/event-stream'}})});assert.equal(result.text,'你好');
 urls=[];await assert.rejects(client.request(cfg,{messages:msgs,fetcher:async u=>{urls.push(u);return new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n',{headers:{'Content-Type':'text/event-stream'}})}}),e=>e.kind==='stream');assert.equal(urls.length,1);
 assert.equal(client.modelFor('agnes','invalid'),'agnes-3.0-flash');
 assert.equal(client.regionFor(null),'china');assert.equal(client.regionFor(undefined),'china');assert.equal(client.regionFor('international'),'international');assert.equal(client.regionFor('china'),'china');
 urls=[];await client.request({...cfg,region:undefined},{messages:msgs,probe:true,fetcher:async u=>{urls.push(u);return ok()}});assert.deepEqual(urls,[client.routes.agnesChina[0]+'/chat/completions']);
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');assert.ok(!/apiKey\s*:\s*['"]sk-/.test(html));assert.ok(html.includes('ai-client-stable.js'));assert.ok(html.includes('openAiSettings()'));
 const invite=ui.makeInvite(cfg,'https://c666249.github.io');assert.ok(invite.startsWith('https://c666249.github.io/study-hub/#agnes-setup='));assert.equal(ui.readInvite(new URL(invite).hash).apiKey,cfg.apiKey);assert.equal(ui.readInvite('#agnes-setup=bad'),null);
 const settings=html.slice(html.indexOf('function openAiSettings()'),html.indexOf('function importAiInvite()'));assert.ok(!/<select\b|\bprompt\(/.test(settings));assert.ok(html.includes('StudyHubAiControls.bindProvider(btn,{tap:switchAiProvider,hold:openAiSettings})'));assert.ok(html.includes('importAiInvite();'));
 const viewportStart=html.indexOf('function aiPanelGeometry('),viewportEnd=html.indexOf('function updateAiPanelViewport(',viewportStart);
 const geometry=new Function(html.slice(viewportStart,viewportEnd)+';return aiPanelGeometry')();
 assert.equal(geometry(844,844,0,844).height,464);
 assert.ok(geometry(844,360,0,844).height<=340);
 assert.ok(html.includes('const start=panel.offsetHeight')&&html.includes("panel.style.height='auto'"));
 assert.ok(html.includes("history.pushState(routeState('ai-settings'),'')")&&html.includes("s.modal==='ai'&&document.getElementById('ai-settings-sheet')"));
 const styles=fs.readFileSync(path.join(__dirname,'../src/ai-settings-stable.css'),'utf8');assert.ok(styles.includes('height 420ms')&&styles.includes('ai-settings-scroll{flex:1 1 auto;min-height:0;overflow-y:auto')&&styles.includes('prefers-reduced-motion'));
 console.log('AI routing, HTTP classification, split SSE chunks, no replay after stream interruption, local-key integration passed');
})().catch(e=>{console.error(e);process.exitCode=1});
