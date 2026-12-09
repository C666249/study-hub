import {chromium} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const browser=await chromium.launch({headless:true});
try{
for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce",acceptDownloads:true,hasTouch:width===390});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>sessionStorage.setItem("six_agent_cfg_v1",JSON.stringify({key:"mock"})));
 await page.route("https://apihub.agnes-ai.com/v1/chat/completions",async r=>{
  const headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"POST, OPTIONS"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers});
  const q=r.request().postDataJSON().messages.at(-1).content;
  let v;
  if(q.includes("文件"))v={output:[{type:"artifact",title:"词汇复习",format:"docx",content:"# 复习\nstimulus 刺激因素"},{type:"artifact",title:"词汇复习",format:"pdf",content:"# 复习\nstimulus 刺激因素"}]};
  else if(q.includes("学习情况"))v={reply:"请查看真实答题记录。"};
  else v={output:[{type:"lexical",word:"stimulus",ipa:"/ˈstɪmjələs/",items:[["词根","stimul- 刺激"],["形近词","simulate 模拟"]]},{type:"syntax",sentence:"I read.",parts:[["I","head","主语"],[" read.","verb","谓语"]],translation:"我阅读。",explanation:"主谓结构。"},{type:"markdown",text:"| 词汇 | 释义 |\n|---|---|\n| stimulus | 刺激因素 |"}]};
  const t=JSON.stringify(v);
  await r.fulfill({status:200,contentType:"text/event-stream",headers,body:"data: "+JSON.stringify({choices:[{delta:{content:t}}]})+"\n\ndata: [DONE]\n\n"});
 });
 await page.goto("http://127.0.0.1:8765/cet6-review/v3.3/");
 if(width===390){
  await page.evaluate(()=>{const target=document.querySelector(".header .brand"),a=(id,y)=>new Touch({identifier:id,target,clientX:50+id*60,clientY:y});target.dispatchEvent(new TouchEvent("touchstart",{bubbles:true,touches:[a(1,100),a(2,100)]}));target.dispatchEvent(new TouchEvent("touchmove",{bubbles:true,cancelable:true,touches:[a(1,185),a(2,185)]}));});
 }else await page.locator(".six-ai-trigger").click();
 await page.locator(".six-ai-dialog.is-open").waitFor();
 const ask=async text=>{await page.locator(".six-ai-input").fill(text);await page.getByRole("button",{name:"发送",exact:true}).click()};
 await ask("stimulus 词义和句法");
 await page.locator(".six-lexical").waitFor();
 assert.equal(await page.locator(".six-md-table table").count(),1);
 assert.ok(await page.locator(".six-trace-mark.done").count()>=2);
 await page.getByRole("button",{name:"展开句法",exact:true}).click();
 await page.locator(".six-agent-syntax .syntax-label").first().waitFor();
 await page.locator(".six-lexical .lookup").filter({hasText:"stimulus"}).first().click();
 await page.locator("#worddialog[open]").waitFor();
 await page.getByRole("button",{name:"关闭查词"}).click();
 await page.locator("#worddialog[open]").waitFor({state:"hidden"});
 await ask("学习情况分析");
 await page.locator(".six-ai-stats").waitFor();
 assert.match(await page.locator(".six-ai-stats summary").innerText(),/0 道已答/);
 await ask("生成文件");
 await page.locator(".six-ai-artifact").last().waitFor();
 const cards=page.locator(".six-ai-artifact");
 await cards.first().getByRole("button",{name:"预览",exact:true}).click();
 await page.locator(".six-ai-layer").waitFor();
 assert.match(await page.locator(".six-ai-layer").innerText(),/Word 正文预览/);
 const d1=page.waitForEvent("download");
 await page.getByRole("button",{name:"下载文件"}).click();
 const a1=await d1;assert.ok(a1.suggestedFilename().endsWith(".docx"));const bytes=await readFile(await a1.path());assert.equal(bytes.readUInt32LE(),0x04034b50);
 await page.locator(".six-ai-layer").getByRole("button",{name:"关闭",exact:true}).click();
 await cards.last().getByRole("button",{name:"预览",exact:true}).click();
 await page.locator(".six-pdf-page").first().waitFor();
 const d2=page.waitForEvent("download");
 await page.getByRole("button",{name:"下载文件"}).click();
 const a2=await d2;assert.ok(a2.suggestedFilename().endsWith(".pdf"));assert.ok((await readFile(await a2.path())).toString("ascii",0,8).startsWith("%PDF-1.4"));
 assert.deepEqual(errors,[]);
 console.log("NEW FEATURES PASS",width);
 await page.close();
}
}finally{await browser.close()}
