import {chromium} from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
const browser=await chromium.launch({headless:true});
await mkdir("six-v20-screenshots",{recursive:true});
const root="http://127.0.0.1:8765/cet6-review/";
const writing="cet6-2025-12-01-writing";
const translation="cet6-2025-12-01-translation";
try{
 for(const [width,height] of [[390,844],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(root+"v2.0/#review/sentences/"+writing);
  await page.locator(".writing-reader").waitFor();
  assert.equal(await page.locator("#reviewseg button").count(),5);
  assert.equal(await page.locator(".sentenceunit").count(),8);
  await page.screenshot({path:"six-v20-screenshots/"+width+"-writing.png"});
  await page.locator('[data-subtab="structure"]').first().click();
  await page.locator(".writing-structure").waitFor();
  assert.match(await page.locator(".essay-text").innerText(),/While striving for the Chinese Dream/);
  assert.match(await page.locator(".writing-structure").innerText(),/160/);
  await page.locator('[data-subtab="grammar"]').first().click();
  await page.locator(".grammarunit").first().waitFor();
  assert.equal(await page.locator(".grammarunit").count(),6);
  assert.match(await page.locator(".gsource").first().innerText(),/书本参考范文/);
  await page.locator('[data-subtab="analysis"]').first().click();
  const first=page.locator('[data-syntax-unit="0"]');
  await first.locator(".syntax-no").click();
  assert.equal(await first.locator(".syntax-no").getAttribute("aria-expanded"),"true");
  await first.locator(".syntax-text .lookup").first().click();
  await page.locator("#worddialog[open]").waitFor();
  await page.locator('[data-dictaction="close"]').click();
  await page.screenshot({path:"six-v20-screenshots/"+width+"-analysis.png"});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  await page.goto(root+"v2.0/#review/sentences/"+translation);
  await page.locator(".sentenceunit").first().waitFor();
  assert.equal(await page.locator("#reviewseg button").count(),4);
  assert.equal(await page.locator(".sentenceunit").count(),5);
  await page.goto(root+"library/#review/structure/"+writing);
  await page.locator(".writing-structure").waitFor();
  assert.deepEqual(errors,[]);
  console.log("PASS",width);
  await page.close();
 }
}finally{await browser.close()}
