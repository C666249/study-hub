// Stable-only history v2. Legacy key is read on first use, never overwritten.
var AI_HISTORY_KEY='studyhub_ai_history_stable_v2';
var AI_HISTORY_LEGACY_KEY='studyhub_ai_history';
var AI_HISTORY_MAX=200;
var AI_HISTORY_BYTES=2*1024*1024; // conservative estimate: UTF-16 code units
var aiHistoryQuery='',aiHistoryVisibleCount=30,aiHistoryCache=null;

function getAiHistory(){
  try{
    var raw=studyLabStorage.getItem(AI_HISTORY_KEY);
    if(raw===null)raw=studyLabStorage.getItem(AI_HISTORY_LEGACY_KEY);
    var h=JSON.parse(raw||'[]');
    return Array.isArray(h)?h.filter(function(x){return x&&Array.isArray(x.messages);}):[];
  }catch(e){return [];}
}
function encodeAiHistory(entries){
  var h=entries.slice(0,AI_HISTORY_MAX),encoded=JSON.stringify(h);
  while(h.length>1&&encoded.length*2>AI_HISTORY_BYTES){h.pop();encoded=JSON.stringify(h);}
  if(encoded.length*2>AI_HISTORY_BYTES)return null;
  return encoded;
}
function persistAiHistory(h){
  var encoded=encodeAiHistory(h);
  if(encoded===null){if(typeof showToast==='function')showToast('此对话超过历史存储容量，旧记录已保留','warn');return false;}
  try{studyLabStorage.setItem(AI_HISTORY_KEY,encoded);aiHistoryCache=JSON.parse(encoded);return true;}
  catch(e){if(typeof showToast==='function')showToast('浏览器存储空间不足，旧历史已保留','warn');return false;}
}
function saveAiHistory(subject,questionPreview,messages,provider){
  var h=getAiHistory(),id=Date.now();
  while(h.some(function(x){return x.id===id;}))id++;
  h.unshift({id:id,subject:subject,preview:questionPreview,messages:messages,provider:provider,
    time:new Date().toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})});
  if(persistAiHistory(h)){
    var hv=document.getElementById('ai-history-view');
    if(hv&&!hv.classList.contains('hidden'))renderAiHistory();
  }
}
function deleteAiHistory(id){
  return persistAiHistory(getAiHistory().filter(function(x){return x.id!==id;}));
}
function normalizeAiHistorySearch(value){
  return String(value==null?'':value).normalize('NFKC').toLocaleLowerCase().trim();
}
function filterAiHistory(entries,query){
  var terms=normalizeAiHistorySearch(query).split(/\s+/).filter(Boolean);
  if(!terms.length)return entries;
  return entries.filter(function(entry){
    var body=entry.messages.filter(function(m){return m&&m.role!=='system';}).map(function(m){return m.content;}).join('\n');
    var hay=normalizeAiHistorySearch([entry.preview,entry.subject,entry.provider,entry.time,body].join('\n'));
    return terms.every(function(term){return hay.indexOf(term)!==-1;});
  });
}
function toggleAiHistory(){
  var hv=document.getElementById('ai-history-view'),msgs=document.getElementById('ai-chat-msgs');
  var input=document.getElementById('ai-chat-input'),inputRow=input&&input.parentElement,btn=document.getElementById('ai-hist-btn');
  if(!hv||!msgs)return;
  var showing=!hv.classList.contains('hidden');
  hv.classList.toggle('hidden',showing);msgs.classList.toggle('hidden',!showing);
  if(inputRow)inputRow.classList.toggle('hidden',!showing);
  if(btn)btn.style.color=showing?'':'#fbbf24';
  if(showing){document.getElementById('ai-history-search')?.blur();return;}
  aiHistoryCache=getAiHistory();aiHistoryQuery='';aiHistoryVisibleCount=30;
  var field=document.getElementById('ai-history-search');
  if(field)field.value='';
  renderAiHistory();
}
function updateAiHistorySearch(value){
  // Some mobile keyboards emit a final duplicate input event when dismissed.
  // Do not rebuild the existing rows or reset scroll for an unchanged query.
  var next=String(value||'');
  if(next===aiHistoryQuery)return;
  aiHistoryQuery=next;aiHistoryVisibleCount=30;renderAiHistory();
  var list=document.getElementById('ai-history-list');if(list)list.scrollTop=0;
}
function clearAiHistorySearch(){
  var input=document.getElementById('ai-history-search');
  if(input){input.value='';input.focus();}
  updateAiHistorySearch('');
}
function renderAiHistory(){
  var hv=document.getElementById('ai-history-view'),list=document.getElementById('ai-history-list');
  if(!hv||!list)return;
  var entries=aiHistoryCache||getAiHistory(),matches=filterAiHistory(entries,aiHistoryQuery);
  var clear=document.getElementById('ai-history-clear');if(clear)clear.hidden=!aiHistoryQuery;
  list.replaceChildren();
  var status=document.getElementById('ai-history-status');
  if(status)status.textContent=aiHistoryQuery?'找到 '+matches.length+' 条记录':entries.length+' 条历史记录';
  if(!matches.length){
    var empty=document.createElement('div');empty.className='ai-history-empty';
    empty.textContent=aiHistoryQuery?'没有匹配的对话':'暂无历史记录';list.append(empty);return;
  }
  var frag=document.createDocumentFragment();
  matches.slice(0,aiHistoryVisibleCount).forEach(function(entry){
    var row=document.createElement('div');row.className='ai-history-row';
    var open=document.createElement('button');open.type='button';open.className='ai-history-open';
    var title=document.createElement('span');title.className='ai-history-preview';title.textContent=entry.preview||'无标题';
    var meta=document.createElement('span');meta.className='ai-history-meta';meta.textContent=[entry.subject,entry.time,entry.provider||'agnes'].filter(Boolean).join(' · ');
    open.append(title,meta);open.onclick=function(){restoreAiHistory(entry.id);};
    var del=document.createElement('button');del.type='button';del.className='ai-history-delete';del.textContent='×';del.setAttribute('aria-label','删除 '+(entry.preview||'此对话'));
    del.onclick=function(){var top=list.scrollTop;if(deleteAiHistory(entry.id)){renderAiHistory();list.scrollTop=top;}};
    row.append(open,del);frag.append(row);
  });
  if(matches.length>aiHistoryVisibleCount){
    var more=document.createElement('button');more.type='button';more.className='ai-history-more';more.textContent='加载更多 · 剩余 '+(matches.length-aiHistoryVisibleCount)+' 条';
    more.onclick=function(){var top=list.scrollTop;aiHistoryVisibleCount+=30;renderAiHistory();list.scrollTop=top;};frag.append(more);
  }
  list.append(frag);
}
function restoreAiHistory(id) {
  var h = getAiHistory().find(function (x) { return x.id === id; });
  if (!h) return;
  aiChatHistory = h.messages.slice();
  aiChatQuestionId = 'restored_' + id;

  // Switch to chat view
  var hv = document.getElementById('ai-history-view');
  var msgs = document.getElementById('ai-chat-msgs');
  var inputRow = document.getElementById('ai-chat-input').parentElement;
  var btn = document.getElementById('ai-hist-btn');
  if (hv) hv.classList.add('hidden');
  if (msgs) msgs.classList.remove('hidden');
  if (inputRow) inputRow.classList.remove('hidden');
  if (btn) btn.style.color = '';

  if(typeof bindQuizMessageActions==='function')bindQuizMessageActions();
  // Render conversation
  if (!msgs) return;
  msgs.innerHTML = '<div class="text-gray-400 text-xs text-center py-2">已恢复对话 — 继续提问</div>';
  h.messages.forEach(function (m) {
    if (m.role === 'user') {
      msgs.innerHTML += '<div class="ai-msg text-right"><span class="inline-block bg-purple-100 text-purple-800 rounded-xl px-3 py-1.5 text-xs max-w-[85%] text-left">' + escHtml(m.content) + '</span></div>';
    } else if (m.role === 'assistant') {
      var html = (typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined') ? DOMPurify.sanitize(marked.parse(m.content)) : escHtml(m.content);
      msgs.innerHTML += '<div class="ai-msg"><div class="inline-block bg-gray-100 text-gray-700 rounded-xl px-3 py-1.5 text-xs max-w-[85%] ai-reply">' + html + '</div></div>';
    }
  });
  msgs.scrollTop = msgs.scrollHeight;

  // Restore mermaid buttons for any saved chart code blocks
  setTimeout(function() {
    var replies = msgs.querySelectorAll('.ai-reply');
    for (var i = 0; i < replies.length; i++) {
      if (typeof renderMermaid === 'function') renderMermaid(replies[i]);
    }
  }, 200);
}
