import assert from "node:assert/strict";
import {parseAnswer,retrieve} from "../v3.0/agent-core.mjs";
assert.deepEqual(parseAnswer('{"reply":"hello"}'),{reply:"hello"});
assert.equal(parseAnswer('{"tool":"lookup","args":{"query":"stimulus"}}').tool,"lookup");
assert.throws(()=>parseAnswer('{"tool":"eval","args":{"query":"x"}}'));
assert.throws(()=>parseAnswer('{"output":[{"type":"table","title":"x","columns":["a"],"rows":[["b","c"]]}]}'));
assert.equal(parseAnswer('{"output":[{"type":"mindmap","title":"词族","root":{"label":"stimulus","children":[{"label":"stimulate"}]}}]}').output[0].type,"mindmap");
assert.equal(retrieve({lookup:x=>({word:x}),occurrences:()=>[],search:()=>[],context:()=>({})},"process possess").dictionary.length,2);
console.log("Agent protocol checks passed");
