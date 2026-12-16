// Study Hub integration: keep the existing map engine and its standalone URL.
(()=>{
 const p=new URLSearchParams(location.search),embedded=p.get('hub')==='1'&&window.parent!==window;
 const id=p.get('node'),expected=p.get('title');
 if(p.get('theme')==='dark')document.body.classList.add('dark');
 else if(p.get('theme')==='light')document.body.classList.remove('dark');
 // View-only adapter: validate the actual engine node ID, then use original search navigation.
 window.StudyHubMapNavigation=Object.freeze({focus(nodeId){
   if(typeof nodeId!=='string'||!index.has(nodeId))return false;
   choose(index.get(nodeId));return true;
 }});
 const link=document.querySelector('.home-link');
 if(link)link.addEventListener('click',e=>{if(window.StudyHubMapAgentUI?.close()){e.preventDefault();e.stopImmediatePropagation()}},true);
 if(embedded){new MutationObserver(()=>window.parent.postMessage({type:'studyhub-map-theme',theme:document.body.classList.contains('dark')?'dark':'light'},location.origin)).observe(document.body,{attributes:true,attributeFilter:['class']});}
 if(embedded&&link){
   link.setAttribute('aria-label','返回学习系统');
   link.addEventListener('click',e=>{e.preventDefault();window.parent.postMessage({type:'studyhub-map-back'},location.origin)});
 }
 function ready(found){
   if(embedded)window.parent.postMessage({type:'studyhub-map-ready',found},location.origin);
 }
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
   let d=id?index.get(id):null;
   if(d&&expected&&d.t!==expected){
     const aliases=window.KnowledgeChapter?.nodeTitleAliases?.[id];
     if(!Array.isArray(aliases)||!aliases.includes(expected))d=null;
   }
   if(!d&&id&&expected){const exact=[...index.values()].filter(x=>x.t===expected);if(exact.length===1)d=exact[0];}
   ready(!id||!!d);
   if(d){choose(d);}
   else if(id){status.textContent='该知识节点已调整，请在导图内搜索';}
 }));
})();