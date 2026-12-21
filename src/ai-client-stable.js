/* Stable Study Hub: direct, user-keyed, OpenAI-compatible browser client.
 * Never send credentials to an unlisted origin. No network retry after answer streaming starts. */
(function(root){
'use strict';
// Set to the verified Study Hub deployment origin to enable class-default Agnes.
const CLASS_AGNES_BASE='https://study-hub-class-ai.gentle-lake-9369.chatgpt.site';
const CLASS_AGNES_MODEL='agnes-3.0-flash';
let classHealth={until:0,result:false,pending:null};
function personalKey(cfg){return String(cfg?.apiKey||'').trim();}
function classRoute(cfg){
 if(cfg?.provider!=='agnes'||personalKey(cfg)||!CLASS_AGNES_BASE)return '';
 try{const u=new URL(CLASS_AGNES_BASE);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?(u.origin+u.pathname).replace(/\/$/,''):''}catch(_){return '';}
}
function canRequest(cfg){return !!(personalKey(cfg)||classRoute(cfg));}
async function classConfigured(cfg){
 const url=classRoute(cfg);if(!url)return false;
 if(classHealth.pending)return classHealth.pending;
 if(Date.now()<classHealth.until)return classHealth.result;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
 classHealth.pending=(async()=>{
  let configured=false;
  try{const r=await root.fetch(url+'/health',{cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});configured=r.ok&&(await r.json()).configured===true}catch(_){}
  finally{clearTimeout(timer)}
  classHealth={pending:null,result:configured,until:Date.now()+(configured?30000:3000)};
  return configured;
 })();
 return classHealth.pending;
}
const routes=Object.freeze({agnes:Object.freeze(['https://apihub.agnes-ai.com/v1','https://apihub.agnes-ai.cn/v1']),agnesChina:Object.freeze(['https://api.agnes-ai.cn/v1']),deepseek:Object.freeze(['https://api.deepseek.com/v1'])});
function error(kind,message,status){return Object.assign(new Error(message),{kind,status:status||0});}
function statusError(status){
 const messages={400:'请求参数不兼容，请检查模型',401:'API Key 无效或已过期，请重新设置',402:'账户余额不足或套餐受限',403:'密钥或模型访问权限不足',404:'接口或模型不可用，请检查模型设置',408:'服务器请求超时，请稍后重试',422:'模型或请求参数不受支持',429:'请求限流或额度不足，请查看服务商控制台'};
 return error('http',messages[status]||(status>=500?'服务商暂时异常，请稍后重试':'请求失败'),status);
}
function regionFor(region){return region==='international'?'international':'china';}
function modelFor(provider,model){
 if(provider==='deepseek')return model==='deepseek-reasoner'?model:'deepseek-chat';
 return ['agnes-3.0-flash','agnes-2.0-flash','agnes-2.5-flash'].includes(model)?model:'agnes-3.0-flash';
}
function canProposeKnowledgeNote(cfg){
 return !!personalKey(cfg)&&(cfg.provider==='agnes'&&modelFor('agnes',cfg.model)==='agnes-3.0-flash'||cfg.provider==='deepseek'&&modelFor('deepseek',cfg.model)==='deepseek-chat');
}
async function request(cfg,options){
 const key=personalKey(cfg),shared=classRoute(cfg);if(!key&&!shared)throw error('key','请先配置自己的 API Key');
 const noteTool=options.knowledgeNoteTool;
 if(noteTool&&(!canProposeKnowledgeNote(cfg)||noteTool?.function?.name!=='propose_knowledge_note'))throw error('capability','当前线路未启用原生笔记工具');
 const model=shared?CLASS_AGNES_MODEL:modelFor(cfg.provider,cfg.model);
 const service=cfg.provider==='deepseek'?'deepseek':regionFor(cfg.region)==='china'?'agnesChina':'agnes';
 const list=shared?[shared+'/v1']:routes[service],order=cfg.route==='alternate'&&list.length===2?[list[1],list[0]]:cfg.route==='primary'?[list[0]]:list;
 const fetcher=options.fetcher||root.fetch.bind(root),timeout=options.timeout||18000,idle=options.idle||45000;
 let last;
 for(let i=0;i<order.length;i++){
  if(options.signal?.aborted)throw error('cancelled','已停止生成');
  const url=order[i],controller=new AbortController();let timer,phase='connect',reader,received=false;
  const abort=()=>controller.abort();options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)abort();
  const arm=ms=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),ms)};
  try{
   options.onRoute?.(url,i>0);
   arm(timeout);
   const response=await fetcher(url+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',...(shared?{}:{'Authorization':'Bearer '+key})},body:JSON.stringify({model,messages:options.messages,max_tokens:options.maxTokens||600,temperature:noteTool?0.2:0.7,stream:!(options.probe||noteTool),...(noteTool?{tools:[noteTool],tool_choice:{type:'function',function:{name:'propose_knowledge_note'}}}:{})}),signal:controller.signal,cache:'no-store',redirect:'error',credentials:'omit'});
   clearTimeout(timer);if(!response.ok){if(shared&&response.status===429)throw error('http','班级答疑当前请求较多，请稍后再试',429);if(shared&&(response.status===401||response.status===403||response.status===503))throw error('http','班级 Agnes 服务暂不可用，请稍后再试',response.status);throw statusError(response.status);}
   phase='body';arm(idle);
   const type=response.headers?.get('content-type')||'';
   let result='';
   if(options.probe||noteTool||!type.includes('text/event-stream')){
    const json=await response.json();
    if(json.error)throw error('protocol','服务商返回错误，请检查模型及账户权限');
    if(noteTool){
     if(options.signal?.aborted)throw error('cancelled','已停止生成');
     const choice=json.choices?.[0];
     if(choice?.message?.role!=='assistant'||choice.finish_reason!=='tool_calls')throw error('protocol','没有收到完整的笔记结果，请重试或手动整理');
     return {toolMessage:choice.message,route:url,model};
    }
    if(options.structuredNoteDraft&&json.choices?.[0]?.finish_reason&&json.choices[0].finish_reason!=='stop')throw error('protocol','笔记草稿未完整结束，请重试');
    result=json.choices?.[0]?.message?.content||'';
    if(typeof result!=='string')throw error('protocol','服务商返回了不支持的内容格式');
    if(result)options.onToken?.(result);
   }else{
    if(!response.body)throw error('protocol','浏览器未收到响应流');
    reader=response.body.getReader();const decoder=new TextDecoder();let buffer='',done=false;
    function line(s){
     if(!s.startsWith('data:'))return;
     const v=s.slice(5).trim();if(v==='[DONE]'){done=true;return;}if(!v)return;
     let j;try{j=JSON.parse(v)}catch(_){throw error('protocol','响应流格式异常，请重试')}
     if(j.error)throw error('protocol','服务商流式响应报错，请检查模型及账户权限');
     if(options.structuredNoteDraft&&j.choices?.[0]?.finish_reason&&j.choices[0].finish_reason!=='stop')throw error('protocol','笔记草稿未完整结束，请重试');
     const token=j.choices?.[0]?.delta?.content;
     if(typeof token==='string'&&token){received=true;result+=token;options.onToken?.(token);}
    }
    while(!done){
     arm(idle);const part=await reader.read();clearTimeout(timer);
     if(part.done){buffer+=decoder.decode();if(buffer.trim())line(buffer.replace(/\r$/,''));break;}
     buffer+=decoder.decode(part.value,{stream:true});
     let pos;while((pos=buffer.indexOf('\n'))!==-1){const s=buffer.slice(0,pos).replace(/\r$/,'');buffer=buffer.slice(pos+1);line(s);if(done)break;}
    }
    if(!done&&result)throw error('stream','响应在结束标记前中断，已保留收到的内容');
   }
   if(options.signal?.aborted)throw error('cancelled','已停止生成');
   if(!result.trim())throw error('protocol','服务商未返回正文，请检查模型是否可用');
   return {text:result,route:url,model};
  }catch(e){
   if(options.signal?.aborted)throw error('cancelled','已停止生成');
   const network=e?.name==='AbortError'||e?.name==='TypeError';
   last=e?.kind?e:network?error(phase==='connect'?'network':'stream',phase==='connect'?'网络连接失败或跨域请求被拦截（也可能是 DNS / TLS / 超时）':'读取响应时连接中断，请重试'):error('protocol','响应读取异常，请检查服务商状态');
   if(!(phase==='connect'&&network&&!received&&i+1<order.length))throw last;
  }finally{options.signal?.removeEventListener('abort',abort);clearTimeout(timer);if(reader){try{await reader.cancel()}catch(_){}}controller.abort();}
 }
 throw last||error('network','无法连接服务商');
}
const api={routes,request,modelFor,regionFor,canRequest,classConfigured,canProposeKnowledgeNote};
if(typeof module==='object'&&module.exports)module.exports=api;else root.StudyHubAiClient=api;
})(globalThis);
