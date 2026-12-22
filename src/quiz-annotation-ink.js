// Measured, non-interactive annotation plane: no artificial option spacing.
(function(root){
 'use strict';
 const labels={
  '公诉是广义诉讼中的控诉活动。':'控诉活动，广义诉讼',
  '侦查属于广义诉讼审前程序。':'审前程序，广义诉讼',
  '广义刑事诉讼，而非狭义。':'这是广义刑事诉讼',
  '公诉案被害人辅助控诉；自诉人未必就是被害人。':'辅助控诉；主体不必相同',
  '证人客观陈述事实，不承担辩护职能。':'客观陈述事实',
  '应当通知通晓聋哑手势的人参加。':'应当通知手语人员',
  '另有犯罪情节须依法评估变更措施；不能仅以加保证金代替。':'依法评估变更措施',
  '单位诉讼代表人被强制到庭，不等同对自然人被告人适用刑事强制措施。':'非对自然人适用的拘传',
  '证人强制到庭不属于对被告人适用的拘传强制措施。':'证人强制到庭≠拘传',
  '法院审判阶段的对象称被告人。':'被告人（审判阶段）',
  '保障诉讼顺利进行的预防性、非惩罚性措施。':'预防性，非惩罚性',
  '特殊情况可拘传最长24小时，但必须保障饮食和必要休息。':'最长24小时，保障饮食休息',
  '特定人员的会见、通信限制属于酌定义务，非一般法定义务。':'特定会见通信：酌定义务',
  '提供保证金的人存入执行机关指定银行专户。':'存入执行机关指定银行专户',
  '取保候审不致发生社会危险性的，可以取保候审。':'无社会危险性，可取保',
  '可以（违反规定且需要逮捕时可以先行拘留）。':'需逮捕时可先行拘留',
  '不能因保证人身份当然要求其承担民事连带赔偿责任。':'不当然承担连带赔偿',
  '执行机关（公安机关）决定罚款。':'执行机关（公安机关）',
  '保证人保证、保证金保证二选一。':'人保、钱保二选一',
  '公安机关执行；本案检察院可决定但不执行。':'公安执行，检察院可决定',
  '住址变动后24小时内向执行机关报告。':'变动后24小时内报告',
  '酌定义务，须决定机关明确要求。':'酌定义务，须明确决定',
  '酌定义务，不是当然的法定义务。':'酌定义务，非当然法定义务',
  '进入特定场所的限制属于按案情决定的酌定义务。':'按案情决定的酌定义务',
  '仅有聋哑身份并非法定的监视居住理由；还须符合规定情形。':'聋哑身份≠法定条件',
  '应通知原批准逮捕的检察院。':'通知原批准逮捕的检察院',
  '应立即释放；可依法要求复议。':'立即释放，可复议',
  '有碍侦查例外限于危害国家安全犯罪、恐怖活动犯罪；本项不符合。':'国安、恐怖活动犯罪例外',
  '从拘留后起算24小时内通知家属（依法例外除外）。':'拘留后24小时内（法定例外）',
  '原则须出示拘留证；紧急情形可依法口头传唤到案后立即审查、办理手续。':'紧急可依法口头传唤后办手续',
  '有证据证明犯罪事实发生、系其实施且有关证据已查证属实；不限定主要犯罪事实。':'有证据证明犯罪事实，不限主要',
  '律师提出意见与犯罪嫌疑人要求当面陈述属于不同程序。':'律师提意见≠嫌疑人当面陈述',
  '不当然属于应当讯问的法定情形。':'非当然应讯问情形',
  '共同犯罪本身不当然触发应当讯问。':'共同犯罪≠必须讯问',
  '法院无刑事拘留决定权；可依法决定逮捕。':'法院可决定逮捕，不能刑拘',
  '符合条件时可以变更，而非一律应当。':'符合条件，可以变更',
  '符合严重疾病、生活不能自理等条件时可以变更。':'符合条件，可以变更',
  '一审判处有期徒刑5年不属于题设必须立即释放的情形。':'非必须立即释放情形',
  '一般由检察院建议释放或变更；审查起诉阶段依法可自行决定。':'一般建议，审查起诉可决定',
  '可以提出释放或变更建议，非必须要求。':'可以提出建议',
  '必要时可依法公开审查；涉及保密情形除外。':'必要可公开，保密除外',
  '满75周岁；或严重疾病、生活不能自理等法定情形。':'满75岁或其他法定情形',
  '要求休庭，并按规定记入庭审笔录。':'休庭，记入庭审笔录',
  '中国海警局侦查（按本题公海外籍船舶情形）。':'本题由中国海警局侦查'
 };
 const compact=s=>labels[s]||s.replace(/[。；]$/,'');
 const NS='http://www.w3.org/2000/svg';
 const overlap=(a,b,p=0)=>a.x<b.x+b.w+p&&a.x+a.w>b.x-p&&a.y<b.y+b.h+p&&a.y+a.h>b.y-p;
 const pointInside=(p,r,margin=0)=>p.x>r.x-margin&&p.x<r.x+r.w+margin&&p.y>r.y-margin&&p.y<r.y+r.h+margin;
 const box=(r,base)=>({x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height});
 const center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function textRects(scope,base){
   const out=[];const walk=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
   for(let node=walk.nextNode();node;node=walk.nextNode()){
     if(!node.textContent.trim()||node.parentElement.closest('.quiz-ink-plane,svg'))continue;
     const range=document.createRange();range.selectNodeContents(node);
     for(const r of range.getClientRects())if(r.width>1&&r.height>1)out.push(box(r,base));
   }
   for(const el of scope.querySelectorAll('img,.quiz-c-result,.option-image-zoom,[data-multi-mark]')){const r=el.getBoundingClientRect();if(r.width>1&&r.height>1)out.push(box(r,base))}
   return out;
 }
 function boundary(rect,toward,gap=2){
   const c=center(rect),dx=toward.x-c.x,dy=toward.y-c.y;
   const ratio=Math.min((rect.w/2+gap)/Math.max(Math.abs(dx),.001),(rect.h/2+gap)/Math.max(Math.abs(dy),.001));
   return {x:c.x+dx*ratio,y:c.y+dy*ratio};
 }
 function route(anchor,note,obstacles,minLength=11){
   const a0=boundary(anchor,center(note),4),b0=boundary(note,a0,2),ac=center(anchor),bc=center(note);
   const ports=[a0,{x:ac.x,y:anchor.y-4},{x:ac.x,y:anchor.y+anchor.h+4},{x:anchor.x-4,y:ac.y},{x:anchor.x+anchor.w+4,y:ac.y}];
   const candidates=[b0,{x:bc.x,y:note.y-2},{x:bc.x,y:note.y+note.h+2},{x:note.x-2,y:bc.y},{x:note.x+note.w+2,y:bc.y}];
   const clear=points=>!points.some(p=>obstacles.some(r=>pointInside(p,r,1.25)));
   const arrow=(a,b,ctl,d)=>{
     const vx=b.x-ctl.x,vy=b.y-ctl.y,n=Math.hypot(vx,vy)||1,ux=vx/n,uy=vy/n;
     const p={x:b.x-6*ux-4*uy,y:b.y-6*uy+4*ux},q={x:b.x-6*ux+4*uy,y:b.y-6*uy-4*ux};
     if(!clear([p,q]))return null;
     return{a,b,ctl,d:d+' M'+p.x+' '+p.y+' L'+b.x+' '+b.y+' L'+q.x+' '+q.y};
   };
   // First choice: a simple handwritten quadratic arc.
   for(const a of ports)for(const b of candidates){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<minLength)continue;
    const baseBend=clamp(len*.35,8,22);
    for(const bend of [baseBend,-baseBend,baseBend*.5,-baseBend*.5,0]){
      const ctl={x:(a.x+b.x)/2-dy/len*bend,y:(a.y+b.y)/2+dx/len*bend},points=[];
      for(let i=1;i<18;i++){const t=i/18,k=1-t;points.push({x:k*k*a.x+2*k*t*ctl.x+t*t*b.x,y:k*k*a.y+2*k*t*ctl.y+t*t*b.y})}
      if(clear(points)){const r=arrow(a,b,ctl,'M'+a.x+' '+a.y+' Q'+ctl.x+' '+ctl.y+' '+b.x+' '+b.y);if(r)return r}
    }
   }
   // Dense wrapped text: exit vertically or horizontally from the circled word
   // before bending toward the note, rather than crossing a neighboring word.
   for(const a of ports.slice(1))for(const b of candidates.slice(1)){
     if(Math.hypot(b.x-a.x,b.y-a.y)<minLength)continue;
     const ax=Math.sign(a.x-ac.x),ay=Math.sign(a.y-ac.y),bx=Math.sign(b.x-bc.x),by=Math.sign(b.y-bc.y);
     for(const k of [8,14,24]){
       const c1={x:a.x+ax*k,y:a.y+ay*k},c2={x:b.x+bx*k,y:b.y+by*k},points=[];
       for(let i=1;i<22;i++){const t=i/22,u=1-t;points.push({x:u*u*u*a.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*b.y})}
       if(clear(points)){const r=arrow(a,b,c2,'M'+a.x+' '+a.y+' C'+c1.x+' '+c1.y+' '+c2.x+' '+c2.y+' '+b.x+' '+b.y);if(r)return r}
     }
   }return null;
 }
 function place(scope,attempt=0){
   if(!scope||!scope.isConnected)return {placed:0,unplaced:0};
   scope.querySelector('.quiz-ink-plane')?.remove();
   if(!attempt)for(const el of scope.querySelectorAll('[data-ink-gap]')){el.style.paddingBottom='';delete el.dataset.inkGap;}
   const targets=[...scope.querySelectorAll('.quiz-annotation-target[data-ink-correction]')];
   if(!targets.length)return {placed:0,unplaced:0};
   // Suppress initial font substitution on slow phones; the circle remains.
   if(document.fonts&&!document.fonts.check('15px "StudyHub Brush"'))return {placed:0,unplaced:targets.length,waitingFont:true};
   const rect=scope.getBoundingClientRect();
   if(rect.width<30)return {placed:0,unplaced:targets.length};
   const plane=document.createElement('div');plane.className='quiz-ink-plane';plane.setAttribute('aria-hidden','true');scope.append(plane);
   const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','quiz-ink-arrows');svg.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);plane.append(svg);
   const all=textRects(scope,rect),reserved=[],rows=[...scope.querySelectorAll('.quiz-c-option')].map(el=>({r:box(el.getBoundingClientRect(),rect),solid:el.matches('.bg-red-50,.bg-green-50')}));
   let placed=0,unplaced=0;const missed=new Set();
   for(const target of targets){
     const range=document.createRange();range.selectNodeContents(target);
     const fragments=[...range.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>box(r,rect));if(!fragments.length){unplaced++;continue;}
     const note=document.createElement('span');note.className='quiz-ink-caption';note.textContent=compact(target.dataset.inkCorrection);note.title=target.dataset.inkCorrection;note.style.visibility='hidden';plane.append(note);
     // One short handwritten phrase; try 1 line first, plus 2-line widths if room.
     const elBox=target.closest('.quiz-c-option').getBoundingClientRect(),row=box(elBox,rect);
     let choices=[];
     for(const max of [Math.min(250,rect.width-8),Math.min(175,rect.width-8),Math.min(125,rect.width-8)]){
       note.style.maxWidth=max+'px';const n=note.getBoundingClientRect(),w=n.width,h=n.height;if(w<5||h<5||h>33)continue;
       for(const anchor of fragments){
         const ys=[anchor.y-h-6,anchor.y+anchor.h+6,row.y+1,row.y+row.h-h-1,row.y+row.h+1,row.y-h-1];
         for(let y=Math.max(-5,row.y-13);y<=Math.min(rect.height+8-h,row.y+row.h+Math.max(12,Number(target.closest('.quiz-c-option')?.parentElement.dataset.inkGap)||0));y+=3)ys.push(y);
         const xs=[anchor.x+anchor.w+12,anchor.x-w-12,anchor.x+anchor.w-w,anchor.x,rect.width-w-5,5,(anchor.x+anchor.w/2)-w/2];
         for(let x=4;x<=rect.width-w-4;x+=9)xs.push(x);
         for(const y0 of ys)for(const x0 of xs){
           const x=clamp(x0,3,rect.width-w-3),y=y0;
           if(y<-8||y+h>rect.height+9)continue;
           const nrect={x,y,w,h};
           if(all.some(r=>overlap(nrect,r,3))||reserved.some(r=>overlap(nrect,r,4)))continue;
           const d=Math.hypot(center(anchor).x-center(nrect).x,center(anchor).y-center(nrect).y);
           if(d>180)continue;
           // A saturated card has yellow lettering; green ink preferred on paper.
           const solid=rows.some(v=>v.solid&&nrect.x>=v.r.x+2&&nrect.x+nrect.w<=v.r.x+v.r.w-2&&nrect.y>=v.r.y+2&&nrect.y+nrect.h<=v.r.y+v.r.h-2);
           const crosses=rows.some(v=>v.solid&&overlap(nrect,v.r)&&!solid);
           const otherRow=rows.some(v=>Math.abs(v.r.y-row.y)>2&&overlap(nrect,v.r));
           const inside=nrect.y>=row.y&&nrect.y+nrect.h<=row.y+row.h;
           const penalty=(solid?3:0)+(crosses?18:0)+(h>18?6:0)+(inside?0:20)+(otherRow?48:0);
           const edgeDist=Math.hypot(Math.max(0,anchor.x-x-w,x-anchor.x-anchor.w),Math.max(0,anchor.y-y-h,y-anchor.y-anchor.h));
           choices.push({nrect,anchor,max,solid,score:edgeDist+d*.12+penalty+Math.max(0,12-edgeDist)*2});
         }
       }
       if(choices.length>1000)break;
     }
     choices.sort((a,b)=>a.score-b.score);
     let chosen,arc;
     for(const min of [11,5]){
       for(const c of choices.slice(0,180)){
         // The stroke never passes through an option's actual lettering.
         arc=route(c.anchor,c.nrect,[...all,...reserved],min);
         if(arc){chosen=c;break}
       }
       if(chosen)break;
     }
     if(!chosen){note.remove();unplaced++;missed.add(target.closest('.quiz-c-option')?.parentElement);continue}
     const {nrect,max,solid}=chosen;reserved.push(nrect);
     note.style.cssText='left:'+nrect.x+'px;top:'+nrect.y+'px;max-width:'+max+'px';
     note.classList.toggle('ink-over-solid',solid);
     const path=document.createElementNS(NS,'path');path.setAttribute('d',arc.d);path.setAttribute('pathLength','1');
     const solidSource=target.closest('.quiz-c-option')?.matches('.bg-red-50,.bg-green-50');
     path.setAttribute('class',solidSource&&[arc.a,arc.b,arc.ctl].every(p=>pointInside(p,row))?'ink-arrow-yellow':solidSource?'ink-arrow-light':'ink-arrow-red');
     svg.append(path);placed++;
   }
   if(unplaced&&attempt<1&&missed.size){
     // Only dense rows with no safe empty position gain a small note corridor.
     // Keep it on eye-toggle; never shift the quiz just because ink is hidden.
     for(const wrapper of missed){if(!wrapper)continue;const extra=(Number(wrapper.dataset.inkGap)||0)+16;wrapper.dataset.inkGap=String(extra);wrapper.style.paddingBottom=extra+'px'}
     return place(scope,attempt+1);
   }
   if(attempt===1&&unplaced&&[...missed].some(w=>w?.dataset.inkGap)){
     for(const w of missed){if(w?.dataset.inkGap){w.style.paddingBottom='';delete w.dataset.inkGap}}
     return place(scope,2);
   }
   plane.dataset.placed=String(placed);plane.dataset.unplaced=String(unplaced);return {placed,unplaced};
 }
 root.StudyHubAnnotationInk=Object.freeze({place,compact});
})(typeof window==='undefined'?globalThis:window);
