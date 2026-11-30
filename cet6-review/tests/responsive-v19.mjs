import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser=await chromium.launch({headless:true});
await mkdir("six-responsive-screenshots",{recursive:true});
const url="http://127.0.0.1:8765/cet6-review/v1.9/";
try{
 for(const [width,height] of [[360,780],[390,844],[430,932],[1280,800],[1440,900],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url+"#review/sentences");await page.locator(".sentenceunit").first().waitFor();
  const layout=await page.evaluate(()=>({vw:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,reader:document.querySelector(".reader").getBoundingClientRect().width,cols:getComputedStyle(document.querySelector(".translation-columns")).display,bleed:getComputedStyle(document.querySelector(".reviewnav"),"::before").boxShadow}));
  assert.ok(layout.sw<=layout.vw+1,"horizontal overflow "+width+" "+JSON.stringify(layout));
  assert.ok(layout.bleed!=="none","sticky bleed missing");
  if(width>=1000){assert.ok(layout.reader>width*.86,"desktop content too narrow");assert.equal(layout.cols,"grid");}
  else assert.equal(layout.cols,"contents");
  await page.screenshot({path:"six-responsive-screenshots/"+width+"-sentences.png"});
  await page.locator('[data-subtab="grammar"]').click();await page.locator(".grammar-inline").first().waitFor();
  assert.equal(await page.locator(".grammar-compare").first().evaluate(el=>getComputedStyle(el).display),width>=1000?"grid":"contents");
  await page.screenshot({path:"six-responsive-screenshots/"+width+"-grammar.png"});
  await page.locator('[data-subtab="analysis"]').click();
  const first=page.locator('[data-syntax-unit="0"]');
  await first.locator(".syntax-no").click();assert.equal(await first.locator(".syntax-no").getAttribute("aria-expanded"),"true");
  await first.locator(".syntax-text .lookup").first().click();await page.locator("#worddialog[open]").waitFor();await page.locator('[data-dictaction="close"]').click();
  await first.locator(".details-toggle").click();assert.equal(await first.locator(".details-toggle").getAttribute("aria-expanded"),"true");
  await page.screenshot({path:"six-responsive-screenshots/"+width+"-analysis.png"});
  await first.locator(".syntax-no").click();assert.equal(await first.locator(".syntax-no").getAttribute("aria-expanded"),"false");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"analysis overflow "+width);
  assert.deepEqual(errors,[],"JS errors "+width);console.log("PASS",width,layout);
  await page.close();
 }
}finally{await browser.close()}
