import assert from "node:assert/strict";import {parseAnswer} from "../v3.3/agent-core.mjs";import {historyMatch} from "../v3.3/study-extras.mjs";import {docx,pdfBytes} from "../v3.3/documents.mjs";
assert.equal(parseAnswer('{"tool":"stats","args":{"query":"全部"}}').tool,"stats");
assert.throws(()=>parseAnswer('{"tool":"eval","args":{"query":"x"}}'));
assert.equal(parseAnswer('{"output":[{"type":"syntax","sentence":"I read.","parts":[["I","head","主语"],[" read.","verb","谓语"]]}]}').output[0].type,"syntax");
assert.throws(()=>parseAnswer('{"output":[{"type":"syntax","sentence":"I read.","parts":[["wrong","head","主语"]]}]}'));
assert.equal(historyMatch({title:"新对话",rows:[{text:"stimulus 刺激"}]},"STIMULUS 刺激"),true);
const blob=docx("单词复习","中文 & English");const d=Buffer.from(await blob.arrayBuffer());assert.equal(d.readUInt32LE(),0x04034b50);assert.ok(d.includes(Buffer.from("word/document.xml")));assert.ok(d.includes(Buffer.from("中文 &amp; English")));
const pdf=Buffer.from(pdfBytes([{width:1,height:1,data:new Uint8Array([255,216,255,217])}]));assert.ok(pdf.toString().startsWith("%PDF-1.4"));const pos=Number(pdf.toString().match(/startxref\n(\d+)/)[1]);assert.equal(pdf.subarray(pos,pos+4).toString(),"xref");
console.log("V3.3 protocol/document checks passed");