import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try {
for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("https://apihub.agnes-ai.com/v1/chat/completions",async r=>{
  const cors={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"POST, OPTIONS"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  const q=r.request().postDataJSON().messages.at(-1).content;
  const text=q.includes("stimulus")?JSON.stringify({output:[{type:"mindmap",title:"词族",root:{label:"stimulus",children:[{label:"stimulate"}]}}]}):JSON.stringify({reply:"**process** 表示过程；possess 表示拥有。"});
  const chunks=[text.slice(0,15),text.slice(15)];
  await r.fulfill({status:200,contentType:"text/event-stream",headers:cors,body:chunks.map(x=>"data: "+JSON.stringify({choices:[{delta:{content:x}}]})+"\n\n").join("")+"data: [DONE]\n\n"});
 });
 await page.goto("http://127.0.0.1:8765/cet6-review/v3.3/");
 await page.locator(".six-ai-trigger").click();
 await page.locator(".six-ai-layer").waitFor();
 await page.locator('.six-ai-layer input[type="password"]').fill("mock-not-real");
 await page.getByRole("button",{name:"保存设置"}).click();
 const input=page.locator(".six-ai-input");
 await input.focus();
 assert.equal(await input.evaluate(x=>getComputedStyle(x).outlineStyle),"none");
 assert.equal(await input.evaluate(x=>getComputedStyle(x).boxShadow),"none");
 await input.fill("process possess");
 await page.getByRole("button",{name:"发送",exact:true}).click();
 await page.locator(".six-ai-message.assistant .six-ai-md").waitFor();
 assert.match(await page.locator(".six-ai-message.assistant").innerText(),/拥有/);
 await page.locator(".six-ai-bubble").first().click({button:"right"});
 await page.getByRole("button",{name:"编辑",exact:true}).click();
 assert.equal(await input.inputValue(),"process possess");
 await input.fill("stimulate stimulus");
 await page.getByRole("button",{name:"发送",exact:true}).click();
 await page.locator(".fmv-agent-output").waitFor();
 await page.getByRole("button",{name:"历史对话"}).click();
 assert.ok(await page.locator(".six-ai-history-panel .six-ai-history-row").count()>=1);
 assert.equal(await page.locator(".six-ai-history-wrap").isVisible(),true);
 assert.equal(await page.locator(".six-ai-layer").isVisible(),false);
 await page.locator(".six-ai-history-search").fill("stimulus");
 assert.ok(await page.locator(".six-ai-history-row").count()>=1);
 await page.getByRole("button",{name:"新建对话",exact:true}).click();
 assert.equal(await page.locator(".six-ai-message").count(),0);
 await page.getByRole("button",{name:"历史对话"}).click();
 await page.locator(".six-ai-history-row button").first().click();
 assert.equal(await page.locator(".six-ai-message.user").count(),2);
 await page.reload();
 await page.locator(".six-ai-trigger").click();
 await page.locator(".fmv-agent-output").waitFor();
 assert.deepEqual(errors,[]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log("PASS",width);await page.close();
}
}finally{await browser.close()}
