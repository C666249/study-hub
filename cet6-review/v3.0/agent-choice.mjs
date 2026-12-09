// Source-derived, framework-free Agent clarification form. Host owns all effects.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const fail=s=>{throw Error(s);};
function str(v,label,max=200,empty=false){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim()))fail(label+' 不正确');return v.trim();}
export function validateClarify(form){
  if(!plain(form)||Object.keys(form).some(k=>!['title','questions'].includes(k))||!Array.isArray(form.questions)||form.questions.length<1||form.questions.length>4)fail('选择表单不正确');
  const used=new Set();
  return {title:str(form.title,'表单标题',160),questions:form.questions.map(q=>{
   if(!plain(q)||Object.keys(q).some(k=>!['id','label','multiple','options'].includes(k))||!Array.isArray(q.options)||q.options.length<2||q.options.length>12||typeof q.multiple!=='boolean')fail('问题格式不正确');
   const qid=str(q.id,'问题标识',64);if(used.has(qid))fail('重复问题');used.add(qid);
   const optionIds=new Set();
   return {id:qid,label:str(q.label,'问题',240),multiple:q.multiple,options:q.options.map(o=>{if(!plain(o)||Object.keys(o).some(k=>!['id','label','detail'].includes(k)))fail('选项不正确');const oid=str(o.id,'选项标识',80);if(optionIds.has(oid))fail('重复选项');optionIds.add(oid);return {id:oid,label:str(o.label,'选项',240),detail:own(o,'detail')?str(o.detail,'描述',360,true):''};})};
  })};
 }

export function createChoiceForm(raw,{onConfirm=()=>{},onCancel=()=>{}}={}){
 const form=validateClarify(raw),root=document.createElement('section');root.className='fmv-agent-choice';
 const title=document.createElement('h3');title.textContent=form.title;root.append(title);
 const selections=new Map(),groups=[];let settled=false;
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
 for(const q of form.questions){
  const g=document.createElement('fieldset');g.className='fmv-agent-choice-group';const l=document.createElement('legend');l.textContent=q.label+(q.multiple?'（多选）':'（单选）');g.append(l);
  const selected=new Set();selections.set(q.id,selected);
  for(const opt of q.options){
   const b=button('',()=>{if(settled)return;if(q.multiple){if(selected.has(opt.id))selected.delete(opt.id);else selected.add(opt.id);}else{selected.clear();selected.add(opt.id);}sync();});
   b.className='fmv-agent-choice-option';b.dataset.choice=opt.id;b.setAttribute('aria-pressed','false');
   const text=document.createElement('span');text.textContent=opt.label;
   if(opt.detail){const d=document.createElement('small');d.textContent=opt.detail;text.append(d);}
   const mark=document.createElement('span');mark.className='fmv-agent-choice-mark';mark.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10 8 14 16 5" pathLength="1"/></svg>';b.append(text,mark);g.append(b);
  }
  groups.push({g,selected});root.append(g);
 }
 const controls=document.createElement('div');controls.className='fmv-agent-choice-controls';
 const confirm=button('确认选择',()=>{if(!settle())return;onConfirm(form.questions.map(q=>({id:q.id,selected:[...selections.get(q.id)]})));});
 const cancel=button('取消',()=>{if(settle())onCancel();});
 function sync(){groups.forEach(({g,selected})=>g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(selected.has(b.dataset.choice)))));confirm.disabled=settled||groups.some(x=>!x.selected.size);}
 function settle(){if(settled)return false;settled=true;root.classList.add('choice-settled');root.querySelectorAll('button').forEach(b=>b.disabled=true);return true;}
 controls.append(confirm,cancel);root.append(controls);sync();return {element:root,cancel:()=>{if(settle())onCancel();}};
}
