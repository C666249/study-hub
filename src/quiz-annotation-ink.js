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
   for(const el of scope.querySelectorAll('img,.quiz-c-result,.option-image-zoom,[data-multi-mark],.quiz-fallback-arrow')){const r=el.getBoundingClientRect();if(r.width>1&&r.height>1)out.push(box(r,base))}
   return out;
 }
 function boundary(rect,toward,gap=2){
   const c=center(rect),dx=toward.x-c.x,dy=toward.y-c.y;
   const ratio=Math.min((rect.w/2+gap)/Math.max(Math.abs(dx),.001),(rect.h/2+gap)/Math.max(Math.abs(dy),.001));
   return {x:c.x+dx*ratio,y:c.y+dy*ratio};
 }
 // Liang-Barsky: test the full stroke segment, not just sampled endpoints.
 function segmentHits(a,b,r,pad=2){
   const x0=r.x-pad,x1=r.x+r.w+pad,y0=r.y-pad,y1=r.y+r.h+pad,dx=b.x-a.x,dy=b.y-a.y;
   let t0=0,t1=1;
   for(const [p,q] of [[-dx,a.x-x0],[dx,x1-a.x],[-dy,a.y-y0],[dy,y1-a.y]]){
     if(Math.abs(p)<1e-7){if(q<0)return false;continue}
     const t=q/p;if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t);
     if(t0>t1)return false;
   }
   return true;
 }
 const strokeClear=(points,obstacles)=>points.every((p,i)=>!i||!obstacles.some(r=>segmentHits(points[i-1],p,r)));
 const pathBoxes=(points)=>points.slice(1).map((p,i)=>({x:Math.min(p.x,points[i].x)-1.3,y:Math.min(p.y,points[i].y)-1.3,w:Math.abs(p.x-points[i].x)+2.6,h:Math.abs(p.y-points[i].y)+2.6}));
 // Draw the shaft and the open V as separate geometric subpaths. The last
 // 9.5px of the shaft are always straight. The 5.8px-deep head wings start
 // AFTER that join, therefore the preceding curve cannot fold onto a wing.
 function finishArrow(a,b,wish,blockers,options={}){
   const dx=b.x-a.x,dy=b.y-a.y,direct=Math.hypot(dx,dy),terminal=9.5,depth=5.8,half=3.7;
   if(direct<terminal+1)return null;
   const chord={x:dx/direct,y:dy/direct};
   const want=Math.hypot(wish.x,wish.y)||1;
   const axes=[{x:wish.x/want,y:wish.y/want},chord];
   const results=[];
   for(const u of axes){
     const projection=dx*u.x+dy*u.y;
     if(projection<terminal+1)continue;
     if(options.vertical&&u.y*options.sign<.45)continue;
     if(options.toward&&u.x*options.toward.x+u.y*options.toward.y<.12*Math.hypot(options.toward.x,options.toward.y))continue;
     const join={x:b.x-terminal*u.x,y:b.y-terminal*u.y};
     const before=Math.min(5,(projection-terminal)*.52);
     const control={x:join.x-u.x*before,y:join.y-u.y*before};
     if(options.kind==='right'&&control.x<a.x-0.5||options.kind==='left'&&control.x>a.x+0.5)continue;
     const straight=Math.abs(u.x*dy-u.y*dx)<.7;
     const shaft=straight?'M'+a.x+' '+a.y+' L'+b.x+' '+b.y:
       'M'+a.x+' '+a.y+' Q'+control.x+' '+control.y+' '+join.x+' '+join.y+' L'+b.x+' '+b.y;
     const body=[a];let length=0;
     if(straight)body.push(b);
     else{
       for(let i=1;i<=16;i++){const t=i/16,k=1-t;body.push({x:k*k*a.x+2*k*t*control.x+t*t*join.x,y:k*k*a.y+2*k*t*control.y+t*t*join.y})}
       if(body.some(p=>(p.x-b.x)*u.x+(p.y-b.y)*u.y>-terminal+.025))continue;
       body.push(b);
     }
     for(let i=1;i<body.length;i++)length+=Math.hypot(body[i].x-body[i-1].x,body[i].y-body[i-1].y);
     if(length>(options.maxLength||79)||length>direct*1.27)continue;
     const left={x:b.x-depth*u.x-half*u.y,y:b.y-depth*u.y+half*u.x};
     const right={x:b.x-depth*u.x+half*u.y,y:b.y-depth*u.y-half*u.x};
     if(!strokeClear(body,blockers)||!strokeClear([left,b,right],blockers))continue;
     const head='M'+left.x+' '+left.y+' L'+b.x+' '+b.y+' L'+right.x+' '+right.y;
     const score=length+Math.max(0,19-length)*1.45+(straight?0.35:0);
     results.push({a,b,ctl:control,length,score,d:shaft+' '+head,shaft,head,terminal:straight?length:terminal,headDepth:depth,halfWing:half,boxes:[...pathBoxes(body),...pathBoxes([left,b,right])]});
   }
   results.sort((a,b)=>a.score-b.score);return results[0]||null;
 }
 // Natural pen motion: exit the underlined term near the note, turn once,
 // and finish on the facing note edge. Never select a long U-shaped detour.
 function route(anchor,note,obstacles,minLength=13,direction='side'){
   const ac=center(anchor),bc=center(note),blockers=[...obstacles,note];
   const clear=pts=>strokeClear(pts,blockers),vertical=direction!=='side',sign=direction==='up'?-1:1;
   const edgeY=sign<0?anchor.y-4:anchor.y+anchor.h+4;
   const ports=vertical?[
     {x:clamp(bc.x,anchor.x+3,anchor.x+anchor.w-3),y:edgeY,kind:'edge'},
     ...[.78,.52,.24,.94].map(t=>({x:anchor.x+anchor.w*t,y:edgeY,kind:'edge'})),
     {x:anchor.x+anchor.w+4,y:ac.y,kind:'right'},
     {x:anchor.x-4,y:ac.y,kind:'left'}
   ]:[{...boundary(anchor,bc,4),kind:'edge'},{x:anchor.x+anchor.w+4,y:ac.y,kind:'right'},{x:anchor.x-4,y:ac.y,kind:'left'},{x:ac.x,y:anchor.y-4,kind:'edge'},{x:ac.x,y:anchor.y+anchor.h+4,kind:'edge'}];
   // Downwards arrows point to the top of the writing, upward arrows to its
   // bottom. A small offset in x is natural, but a reversed arrowhead is not.
   const ends=vertical?[.11,.28,.48,.68,.87].map(t=>({x:note.x+note.w*t,y:sign<0?note.y+note.h+4:note.y-4}))
     :[{...boundary(note,ac,4)},{x:bc.x,y:note.y-4},{x:bc.x,y:note.y+note.h+4}];
   let best=null;
   for(const a of ports)for(const b of ends){
     const dx=b.x-a.x,dy=b.y-a.y,straight=Math.hypot(dx,dy);
     if(straight<minLength||straight>74)continue;
     if(vertical&&dy*sign<6)continue;
     // A side exit must initially travel outward, not fold back into the word.
     if(a.kind==='right'&&dx<3||a.kind==='left'&&dx>-3)continue;
     const controls=vertical?[
       {x:b.x,y:a.y+dy*.13},
       {x:a.x+dx*.78,y:a.y+dy*.28},
       {x:a.x+dx*.54+(Math.abs(dx)<6?4:0),y:a.y+dy*.32}
     ]:[{x:a.x+dx*.68,y:b.y},{x:a.x+dx*.5,y:a.y+dy*.25}];
     for(const c of controls){
       const candidate=finishArrow(a,b,{x:b.x-c.x,y:b.y-c.y},blockers,{vertical,sign,kind:a.kind,maxLength:79});
       if(!candidate)continue;
       candidate.score+=(a.kind==='left'?8:0);
       if(!best||candidate.score<best.score)best=candidate;
     }
   }
   return best;
 }
 // Dense wrapped text may need a short safe side exit after the natural path search.
 function routeDense(anchor,note,obstacles,minLength=10){
   const ac=center(anchor),bc=center(note);
   const a0=boundary(anchor,bc,4),b0=boundary(note,a0,5);
   const ports=[a0,{x:ac.x,y:anchor.y-4},{x:ac.x,y:anchor.y+anchor.h+4},{x:anchor.x-4,y:ac.y},{x:anchor.x+anchor.w+4,y:ac.y}];
   const ends=[b0,{x:bc.x,y:note.y-5},{x:bc.x,y:note.y+note.h+5},{x:note.x-5,y:bc.y},{x:note.x+note.w+5,y:bc.y}];
   // The destination text itself is also an obstacle. A curve may never sweep
   // through its own caption to point at the far side.
   const blockers=[...obstacles,note];
   const clear=pts=>strokeClear(pts,blockers);
   function arrow(a,b,ctl,d,body){
     const res=finishArrow(a,b,{x:b.x-ctl.x,y:b.y-ctl.y},blockers,{toward:{x:bc.x-b.x,y:bc.y-b.y},maxLength:70});
     if(res)res.score+=12;return res;
   }
   for(const a of ports)for(const b of ends){
     const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<minLength)continue;
     const bend=clamp(len*.22,4,14);
     for(const shift of [bend,-bend,bend*.5,-bend*.5,2,-2]){
       const c={x:(a.x+b.x)/2-dy/len*shift,y:(a.y+b.y)/2+dx/len*shift};
       const pts=[a];for(let i=1;i<=22;i++){const t=i/22,u=1-t;pts.push({x:u*u*a.x+2*u*t*c.x+t*t*b.x,y:u*u*a.y+2*u*t*c.y+t*t*b.y})}
       if(clear(pts)){const r=arrow(a,b,c,'M'+a.x+' '+a.y+' Q'+c.x+' '+c.y+' '+b.x+' '+b.y,pts);if(r)return r}
     }
   }
   // Try an outward curve from the circle, around neighboring text.
   for(const a of ports.slice(1))for(const b of ends.slice(1)){
     if(Math.hypot(b.x-a.x,b.y-a.y)<minLength)continue;
     const ax=Math.sign(a.x-ac.x),ay=Math.sign(a.y-ac.y),bx=Math.sign(b.x-bc.x),by=Math.sign(b.y-bc.y);
     for(const k of [8,14,22]){
       const c1={x:a.x+ax*k,y:a.y+ay*k},c2={x:b.x+bx*k,y:b.y+by*k},pts=[a];
       for(let i=1;i<=26;i++){const t=i/26,u=1-t;pts.push({x:u*u*u*a.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*b.y})}
       if(clear(pts)){const r=arrow(a,b,c2,'M'+a.x+' '+a.y+' C'+c1.x+' '+c1.y+' '+c2.x+' '+c2.y+' '+b.x+' '+b.y,pts);if(r)return r}
     }
   }
   return null;
 }
 // A fully annotated option with no remaining collision-free route gets
 // a small in-flow corridor, rather than silently losing its entire annotation.
 // The arrow starts just inside the real card edge (not inside its text).
 function wholeFallback(scope,target,row,isStem){
   if(target.hasAttribute('data-ink-fallback'))return false;
   const wrapper=isStem?scope:row.el.parentElement;
   if(!wrapper)return false;
   if(wrapper.hasAttribute('data-ink-gap')){wrapper.style.paddingTop='';wrapper.style.paddingBottom='';delete wrapper.dataset.inkGap}
   const strip=document.createElement('div');strip.className='quiz-fallback-note';
   strip.setAttribute('aria-hidden','true');
   const choice=isStem?'stem':row.el.querySelector('.quiz-c-letter')?.textContent||'';
   const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','quiz-ink-arrows quiz-fallback-arrow');svg.setAttribute('viewBox','0 0 18 24');
   const path=document.createElementNS(NS,'path'),shaft='M9 2 L9 19',head='M5.3 13.2 L9 19 L12.7 13.2';
   path.setAttribute('d',shaft+' '+head);path.setAttribute('pathLength','1');path.setAttribute('class','ink-arrow-blue');
   path.dataset.inkChoice=choice;path.dataset.inkLength='17';path.dataset.inkShaft=shaft;path.dataset.inkHead=head;path.dataset.inkTerminal='17';path.dataset.inkHeadDepth='5.8';
   svg.append(path);
   const note=document.createElement('span');note.className='quiz-ink-caption';
   note.textContent=compact(target.dataset.inkCorrection);note.title=target.dataset.inkCorrection;
   note.dataset.inkDirection='down';note.dataset.inkChoice=choice;
   strip.append(svg,note);wrapper.append(strip);target.dataset.inkFallback='true';
   return true;
 }
 function place(scope,attempt=0){
   if(!scope||!scope.isConnected)return{placed:0,unplaced:0};
   scope.querySelector('.quiz-ink-plane')?.remove();
   if(!attempt){
     scope.querySelectorAll('.quiz-fallback-note').forEach(e=>e.remove());
     for(const e of scope.querySelectorAll('[data-ink-fallback]'))delete e.dataset.inkFallback;
     for(const e of scope.querySelectorAll('[data-ink-gap]')){e.style.paddingTop='';e.style.paddingBottom='';delete e.dataset.inkGap}
   }
   const fallbackCount=scope.querySelectorAll('.quiz-fallback-note').length;
   const targets=[...scope.querySelectorAll('.quiz-annotation-target[data-ink-correction]:not([data-ink-fallback])')];
   if(!targets.length&&!fallbackCount)return{placed:0,unplaced:0};
   if(document.fonts&&!document.fonts.check('15px "StudyHub Brush"'))return{placed:0,unplaced:targets.length,waitingFont:true};
   const rect=scope.getBoundingClientRect(),card=scope.closest('#quiz-question-card')||scope;
   if(rect.width<30)return{placed:0,unplaced:targets.length};
   const isStem=scope.matches('[data-quiz-turn="stem"]');
   const stem=card.querySelector(isStem?'[data-quiz-turn="tags"]':'[data-quiz-turn="stem"]')?.getBoundingClientRect(),feedback=card.querySelector(isStem?'[data-quiz-turn="options"]':'#quiz-answer-feedback')?.getBoundingClientRect();
   // Use the real white space above first option and below last option too.
   const lowerBound=Math.min(0,Math.max(-34,stem?stem.bottom-rect.top+2:-6));
   const upperBound=Math.max(rect.height,Math.min(rect.height+36,feedback?feedback.top-rect.top-3:rect.height+9));
   const plane=document.createElement('div');plane.className='quiz-ink-plane';plane.setAttribute('aria-hidden','true');scope.append(plane);
   const svg=document.createElementNS(NS,'svg');svg.setAttribute('class','quiz-ink-arrows');svg.setAttribute('viewBox','0 0 '+rect.width+' '+rect.height);plane.append(svg);
   const all=textRects(card,rect).filter(r=>r.y+r.h>=lowerBound-7&&r.y<=upperBound+7),reserved=[],strokes=[],rows=isStem?[{el:scope,r:box(rect,rect),solid:false}]:[...scope.querySelectorAll('.quiz-c-option')].map(el=>({el,r:box(el.getBoundingClientRect(),rect),solid:el.matches('.bg-red-50,.bg-green-50')}));
   const circles=targets.flatMap(target=>{const r=document.createRange();r.selectNodeContents(target);return [...r.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>({target,r:box(r,rect)}))});
   let placed=0,unplaced=0;const missed=new Map(),missedWhole=[];
   for(const target of targets){
     const fragments=circles.filter(c=>c.target===target).map(c=>c.r);if(!fragments.length){unplaced++;continue}
     const rowIndex=isStem?0:rows.findIndex(v=>v.el===target.closest('.quiz-c-option'));if(rowIndex<0){unplaced++;continue}
     const row=rows[rowIndex].r,preferred=isStem?'down':rowIndex<(rows.length/2)?'up':'down';
     const note=document.createElement('span');note.className='quiz-ink-caption';note.textContent=compact(target.dataset.inkCorrection);note.title=target.dataset.inkCorrection;note.style.visibility='hidden';plane.append(note);
     const obstacles=[...all,...reserved,...strokes,...circles.filter(c=>c.target!==target).map(c=>({x:c.r.x-3,y:c.r.y-2,w:c.r.w+6,h:c.r.h+4}))];
     const choices=[],seen=new Set();let minNoteHeight=100;
     for(const max of [Math.min(260,rect.width-8),Math.min(180,rect.width-8),Math.min(130,rect.width-8)]){
       note.style.maxWidth=max+'px';const n=note.getBoundingClientRect(),w=n.width,h=n.height;if(w<5||h<5||h>48)continue;minNoteHeight=Math.min(minNoteHeight,h);
       for(const anchor of fragments){
         const ys=[anchor.y-h-10,anchor.y+anchor.h+10,row.y+2,row.y+row.h-h-2,row.y+row.h+1,row.y-h-1,lowerBound,upperBound-h];
         const wrapper=rows[rowIndex].el.parentElement,upperRoom=Math.max(35,parseFloat(wrapper?.style.paddingTop)||0),lowerRoom=Math.max(35,parseFloat(wrapper?.style.paddingBottom)||0);
         for(let y=Math.max(lowerBound,row.y-upperRoom-5);y<=Math.min(upperBound-h,row.y+row.h+lowerRoom+5);y+=2.5)ys.push(y);
         const xs=[anchor.x+anchor.w+6,anchor.x+anchor.w+15,anchor.x+anchor.w-w*.13,anchor.x-w-15,anchor.x+anchor.w-w,anchor.x,rect.width-w-4,4,anchor.x+anchor.w/2-w/2];
         for(let x=4;x<=rect.width-w-4;x+=8)xs.push(x);
         for(const y0 of ys)for(const x0 of xs){
           const x=clamp(x0,3,rect.width-w-3),y=y0;if(y<lowerBound||y+h>upperBound)continue;
           const key=[Math.round(x*2),Math.round(y*2),Math.round(w),Math.round(h),Math.round(anchor.x),Math.round(anchor.y)].join(':');if(seen.has(key))continue;seen.add(key);
           const nrect={x,y,w,h};
           if(obstacles.some(r=>overlap(nrect,r,3)))continue;
           const d=Math.hypot(center(anchor).x-center(nrect).x,center(anchor).y-center(nrect).y);if(d>195)continue;
           const inColor=rows.find(v=>v.solid&&nrect.x>=v.r.x+2&&nrect.x+nrect.w<=v.r.x+v.r.w-2&&nrect.y>=v.r.y+2&&nrect.y+nrect.h<=v.r.y+v.r.h-2);
           // No mixed red/white or green/white caption; avoid unclear two backgrounds.
           if(rows.some(v=>v.solid&&overlap(nrect,v.r,1)&&v!==inColor))continue;
           const otherRow=rows.some(v=>v.el!==rows[rowIndex].el&&overlap(nrect,v.r));
           const direction=y+h<=anchor.y-3?'up':y>=anchor.y+anchor.h+3?'down':'side';
           const dirPenalty=direction===preferred?0:direction==='side'?22:48;
           const edgeDist=Math.hypot(Math.max(0,anchor.x-x-w,x-anchor.x-anchor.w),Math.max(0,anchor.y-y-h,y-anchor.y-anchor.h));
           const penalty=dirPenalty+(otherRow?62:0)+(inColor?17:0)+(h>19?7:0)+Math.max(0,10-edgeDist)*1.5;
           const align=direction==='side'?0:(x+w<anchor.x?12:0);
           choices.push({nrect,anchor,max,solid:!!inColor,direction,penalty:penalty+align,score:edgeDist+d*.06+penalty+align});
         }
       }
     }
     choices.sort((a,b)=>a.score-b.score);
     let chosen,arc;
     // Explore both preferred and alternate positions: reserve some candidates
     // per direction instead of letting nearly identical choices starve another.
     const shortlist=['up','down','side'].flatMap(d=>choices.filter(c=>c.direction===d).slice(0,95)).sort((a,b)=>a.score-b.score);
     let bestScore=Infinity;
     for(const c of shortlist){
       if(c.score>bestScore+10)break;
       const candidate=route(c.anchor,c.nrect,obstacles,13,c.direction);
       if(!candidate)continue;
       const score=candidate.score+c.penalty;
       if(score<bestScore){bestScore=score;chosen=c;arc=candidate}
     }
     if(!chosen){
       for(const c of shortlist){
         arc=routeDense(c.anchor,c.nrect,obstacles,10);
         if(arc){chosen=c;break}
       }
     }
     if(!chosen){
       note.remove();unplaced++;
       if(target.hasAttribute('data-ink-whole'))missedWhole.push({target,row:rows[rowIndex]});
       if(!isStem){
         const wrapper=rows[rowIndex].el.parentElement,head=fragments[0],tail=fragments.at(-1);
         const above=head.y-row.y,below=row.y+row.h-tail.y-tail.h;
         const gapDirection=Math.abs(above-below)<7?preferred:(above<below?'up':'down');
         missed.set(wrapper,{direction:gapDirection,height:minNoteHeight===100?28:minNoteHeight});
       }
       continue;
     }
     const {nrect,max,solid,direction}=chosen;
     reserved.push(nrect);strokes.push(...arc.boxes);
     note.style.cssText='left:'+nrect.x+'px;top:'+nrect.y+'px;max-width:'+max+'px';note.classList.toggle('ink-over-solid',solid);
     note.dataset.inkDirection=direction;note.dataset.inkChoice=isStem?'stem':rows[rowIndex].el.querySelector('.quiz-c-letter')?.textContent||'';
     const path=document.createElementNS(NS,'path');path.setAttribute('d',arc.d);path.setAttribute('pathLength','1');
     path.setAttribute('class','ink-arrow-blue');
     // One continuous blue pen stroke; deeper navy over a solid verdict
     // card, dark blue on the paper, with the same clean open arrowhead.
     if(rows.some(r=>r.solid)){
       const id='quiz-ink-blue-'+(isStem?'stem':'options');
       if(!svg.querySelector('defs')){
         const defs=document.createElementNS(NS,'defs'),gradient=document.createElementNS(NS,'linearGradient');
         gradient.setAttribute('id',id);gradient.setAttribute('gradientUnits','userSpaceOnUse');
         const top=lowerBound-1,bottom=upperBound+1,span=bottom-top;
         gradient.setAttribute('x1','0');gradient.setAttribute('x2','0');
         gradient.setAttribute('y1',String(top));gradient.setAttribute('y2',String(bottom));
         const blue=getComputedStyle(scope).getPropertyValue('--annotation-correct').trim()||'#194fa5',ice='#00134f';
         const stops=[[0,blue]];
         // All option cards share the same vertical column. Merge coincident
         // rows (judge buttons) so gradient stops stay monotonically ordered.
         const bands=rows.filter(r=>r.solid).map(r=>[r.r.y,r.r.y+r.r.h]).sort((a,b)=>a[0]-b[0]),merged=[];
         for(const band of bands){const last=merged.at(-1);if(last&&band[0]<=last[1])last[1]=Math.max(last[1],band[1]);else merged.push(band.slice())}
         for(const [start,end] of merged){
           const a=clamp((start-top)/span,0,1),b=clamp((end-top)/span,0,1);
           stops.push([a,blue],[a,ice],[b,ice],[b,blue]);
         }
         stops.push([1,blue]);
         for(const [off,color] of stops){const stop=document.createElementNS(NS,'stop');stop.setAttribute('offset',String(off));stop.setAttribute('stop-color',color);gradient.append(stop)}
         defs.append(gradient);svg.prepend(defs);
       }
       path.style.stroke='url(#'+id+')';
     }
     path.dataset.inkChoice=note.dataset.inkChoice;path.dataset.inkLength=arc.length.toFixed(1);path.dataset.inkShaft=arc.shaft;path.dataset.inkHead=arc.head;path.dataset.inkTerminal=arc.terminal.toFixed(2);path.dataset.inkHeadDepth=arc.headDepth;svg.append(path);placed++;
   }
   if(unplaced&&attempt<2&&missed.size){
     // When actual white space has no collision-free route, reserve the
     // smallest corridor that can contain the real handwritten note and head.
     // No fake source text, never cover the original word.
     for(const [wrapper,info] of missed){if(!wrapper)continue;
       const size=attempt===0?Math.min(42,Math.max(26,Math.ceil(info.height+13))):Math.min(56,Math.max(38,Math.ceil(info.height+24)));
       wrapper.dataset.inkGap=String(attempt+1);wrapper.style.paddingTop='';wrapper.style.paddingBottom='';
       wrapper.style[info.direction==='up'?'paddingTop':'paddingBottom']=size+'px';
     }
     return place(scope,attempt+1);
   }
   if(attempt===2&&unplaced&&[...missed].some(([w])=>w?.dataset.inkGap)){
     for(const [w] of missed){if(w?.dataset.inkGap){w.style.paddingTop='';w.style.paddingBottom='';delete w.dataset.inkGap}}
     return place(scope,3);
   }
   if(attempt>=2&&missedWhole.length){
     let added=0;
     for(const item of missedWhole)if(wholeFallback(scope,item.target,item.row,isStem))added++;
     if(added)return place(scope,Math.max(4,attempt+1));
   }
   plane.dataset.placed=String(placed+fallbackCount);plane.dataset.unplaced=String(unplaced);return{placed:placed+fallbackCount,unplaced};
 }
 root.StudyHubAnnotationInk=Object.freeze({place,compact});
})(typeof window==='undefined'?globalThis:window);
