const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const agent=require('../mindmap/engine/agent-core.js'),root=path.resolve(__dirname,'..');
const load=(p,k)=>{const w={};new Function('window',fs.readFileSync(path.join(root,p),'utf8'))(w);return w[k]};
(async()=>{
 const catalog=load('mindmap/catalog.js','KnowledgeCatalog');let n=0;
 for(const s of catalog.subjects)for(const c of s.chapters){
  const p=path.posix.join('mindmap',c.href),chapter=load(path.posix.join(path.posix.dirname(p),'../chapter.js'),'KnowledgeChapter');
  const focused=[],tools=agent.createTools(chapter,id=>focused.push(id));
  assert.equal(tools.rows.length,c.nodes);assert.equal(JSON.parse(tools.context).nodes.length,c.nodes);
  const node=tools.rows.at(-1);assert.equal(tools.execute('read_nodes',{ids:[node.id]}).nodes[0].text,node.text);
  assert.ok(tools.search(node.title,20).some(r=>r.title===node.title));
  assert.throws(()=>tools.execute('eval',{code:'alert(1)'}));assert.throws(()=>tools.execute('focus_node',{id:'root-invalid'}));
  const other=tools.rows.find(r=>r.id==='root-0');assert.ok(tools.execute('compare_nodes',{ids:[other.id,node.id]}).relations.length);
  const result=await agent.run({tools,question:'定位最后一个节点',ask:async(msgs,step)=>step===0?JSON.stringify({tool_calls:[{name:'read_nodes',arguments:{ids:[node.id]}},{name:'focus_node',arguments:{id:node.id}}]}):JSON.stringify({answer:'定位知识点',references:[node.id,'made-up']})});
  assert.equal(result.focus,node.id);assert.deepEqual(result.references,[node.id]);assert.equal(focused.length,0);
  assert.ok(tools.focus(result.focus));assert.deepEqual(focused,[node.id]);
  const html=fs.readFileSync(path.join(root,p),'utf8');assert.ok(html.includes('engine/agent-ui.js'));assert.ok(html.includes('engine/agent-core.js'));n+=c.nodes;
 }
 assert.throws(()=>agent.parse('not json'));assert.throws(()=>agent.parse('{"tool_calls":[1,2,3,4,5]}'));
 const chapter={title:'test',data:{t:'root',p:'1',d:'content',c:[]}};
 await assert.rejects(agent.run({tools:agent.createTools(chapter,()=>{}),question:'loop',ask:async()=>JSON.stringify({tool_calls:[{name:'chapter_outline',arguments:{}}]})}),/上限/);
 console.log('All registered chapters, full context, search/read/compare, validated focus and bounded tool loop passed; '+n+' nodes');
})().catch(e=>{console.error(e);process.exitCode=1});
