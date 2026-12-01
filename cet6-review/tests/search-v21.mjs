import {chromium} from "playwright";
import assert from "node:assert/strict";
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:8765/cet6-review/v2.1/#review/sentences/cet6-2025-12-01-translation");
  await page.locator(".sentenceunit").first().waitFor();
  await page.locator("#searchbtn").click();
  await page.locator("#search").fill("pursue");
  const result=page.locator(".search-result").first();
  await result.click();
  await page.locator("#worddialog[open]").waitFor();
  assert.equal(await page.locator("#dictword").innerText(),"pursue");
  assert.match(await page.locator(".dictsenses").innerText(),/追求/);
  await page.locator('[data-dictaction="close"]').click();
  await page.locator("#search").fill("追求");
  assert.ok(await page.locator(".search-result").filter({hasText:"pursue"}).count()>0);
  await page.locator("#search").fill("主谓一致");
  await page.locator('[data-search-category="语法专题"]').click();
  await page.locator(".search-result").filter({hasText:"主谓一致与时态"}).click();
  await page.locator(".grammarunit").first().waitFor();
  assert.match(page.url(),/review\/grammar\/cet6-2025-12-01-writing/);
  await page.locator("#searchbtn").click();await page.locator("#search").fill("zzzxxyy_not_found");await page.locator(".search-empty").waitFor();
  await page.locator("#searchbtn").click();assert.equal(await page.locator("#global-search").isVisible(),false);
  assert.deepEqual(errors,[]);console.log("PASS",width);
  await page.close();
 }
}finally{await browser.close()}
