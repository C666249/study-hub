/* Continuous four-slot viewport. Transforms keep gesture and layout separate. */
window.StudyHubSubjectRail = function createSubjectRail({scroller,track,reduced,drawThumb,onReorder}) {
    const storageKey='studyhub_subject_order_v1';
    let order=[], drag=null, pending=null, settle=null, frame=0, suppressUntil=0;
    const nodes=()=>Array.from(track.querySelectorAll('.subject-pill'));
    const targetOf=event=>event.target.closest?.('.subject-pill');
    const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
    const smooth=x=>x*x*(3-2*x);
    const rubber=x=>Math.sign(x)*11*Math.abs(x)/(20+Math.abs(x));
    const announce=document.createElement('span');
    announce.className='subject-sr-only';announce.setAttribute('aria-live','polite');
    scroller.after(announce);
    function mount(keys){
        let saved=[];
        try{const value=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(value))saved=value;}catch{}
        // Add the new Public Relations subject to the first four exactly once;
        // thereafter the user's explicit drag order remains authoritative.
        if(saved.length&&!saved.includes('公关')&&keys.includes('公关')){
            saved=[...new Set(keys.slice(0,4).concat(saved.filter(key=>keys.includes(key)),keys))];
            try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}
        }
        const next=[...new Set(saved.filter(key=>keys.includes(key)).concat(keys))];
        if(next.length===order.length&&next.every((key,i)=>key===order[i]))return false;
        order=next;
        const previous=new Map(nodes().map(b=>[b.dataset.subject,b]));
        for(const key of order){
            let b=previous.get(key);
            if(!b){b=document.createElement('button');b.type='button';b.className='subject-pill';b.dataset.subject=key;
                b.textContent=key;b.title=key;b.setAttribute('aria-pressed','false');
                b.setAttribute('aria-keyshortcuts','Alt+ArrowLeft Alt+ArrowRight');}
            track.append(b);
        }
        return true;
    }
    function store(){try{localStorage.setItem(storageKey,JSON.stringify(order));}catch{}}
    function geometry(items){
        return items.map(el=>({el,left:el.offsetLeft,width:el.getBoundingClientRect().width,y:el.offsetTop}));
    }
    function draw(g,offset){
        g.el.style.translate=Math.abs(offset)>.05?offset.toFixed(2)+'px':'';
        if(g.el.getAttribute('aria-pressed')==='true')drawThumb(g.left+g.width/2+offset,g.width,g.y);
    }
    function queue(){if(!frame)frame=requestAnimationFrame(tick);}
    function tick(now){
        frame=0;
        if(drag){drawDrag(drag,now);return;}
        if(!settle)return;
        const a=settle;
        if(!a.start)a.start=now;
        const p=reduced.matches?1:Math.min(1,(now-a.start)/a.duration);
        const left=1-(.4*smooth(p)+.6*(1-Math.pow(1-p,3)));
        if(a.scrollFrom!==undefined)scroller.scrollLeft=a.scrollTo+(a.scrollFrom-a.scrollTo)*left;
        for(const g of a.geo)draw(g,(a.delta.get(g.el)||0)*left);
        if(p<1)queue();else{settle=null;track.classList.remove('subject-moving');scroller.classList.remove('subject-reorder-scroll');}
    }
    function currentOffsets(items){
        return new Map(items.map(el=>[el,parseFloat(getComputedStyle(el).translate)||0]));
    }
    function begin(hit){
        pending=null;
        if(!hit.el.isConnected||!scroller.clientWidth)return;
        const items=nodes(),g=geometry(items),from=items.indexOf(hit.el);
        if(from<0||items.length<2)return;
        const offsets=currentOffsets(items);
        settle=null;
        onReorder();
        scroller.scrollTo({left:scroller.scrollLeft,behavior:'instant'});
        const rect=scroller.getBoundingClientRect();
        drag={...hit,geo:g,from,to:from,step:g[1].left-g[0].left,offsets,
            startScroll:scroller.scrollLeft,base:offsets.get(hit.el)||0,
            railLeft:rect.left,railWidth:scroller.clientWidth,maxScroll:scroller.scrollWidth-scroller.clientWidth,
            x:hit.x,last:0};
        track.classList.add('subject-moving','subject-reordering');
        scroller.classList.add('subject-reorder-scroll');
        hit.el.classList.add('subject-grabbed');
        if(hit.kind==='pointer'){try{hit.el.setPointerCapture(hit.id);}catch{}}
        queue();
    }
    function drawDrag(d,now,scroll=true){
        const dt=d.last?Math.min(30,Math.max(0,now-d.last)):16;
        d.last=now;
        const x=d.x-d.railLeft, edge=Math.min(40,d.railWidth/6);
        const speed=x<edge?-720*Math.pow(clamp((edge-x)/edge,0,1),2):
            x>d.railWidth-edge?720*Math.pow(clamp((x-(d.railWidth-edge))/edge,0,1),2):0;
        if(speed&&scroll)scroller.scrollLeft=clamp(scroller.scrollLeft+speed*dt/1000,0,d.maxScroll);
        const raw=d.base+d.x-d.startX+scroller.scrollLeft-d.startScroll;
        const slot=clamp(d.from+raw/d.step,0,d.geo.length-1);
        const slide=d.step*(slot-d.from)+rubber(raw-d.step*(slot-d.from));
        // Hysteresis around each midpoint keeps reversals from rattling between slots.
        while(slot>d.to+.54&&d.to<d.geo.length-1)d.to++;
        while(slot<d.to-.54&&d.to>0)d.to--;
        const ease=reduced.matches?1:1-Math.exp(-dt/45);
        let moving=false;
        d.geo.forEach((g,i)=>{
            const sign=i>d.from&&i<=d.to?-1:i<d.from&&i>=d.to?1:0;
            const old=d.offsets.get(g.el)||0,goal=sign*d.step;
            const value=i===d.from?slide:Math.abs(goal-old)<.14?goal:old+(goal-old)*ease;
            d.offsets.set(g.el,value);draw(g,value);
            if(i!==d.from&&value!==goal)moving=true;
        });
        const edgeCanScroll=speed<0?scroller.scrollLeft>0:speed>0&&scroller.scrollLeft<d.maxScroll;
        if(scroll&&(moving||edgeCanScroll))queue();
    }
    function finish(commit){
        if(!drag)return;
        const d=drag;
        if(commit)drawDrag(d,performance.now(),false);
        drag=null;
        suppressUntil=performance.now()+550;
        const end=commit?d.to:d.from;
        const items=d.geo.map(g=>g.el);
        const old=new Map(d.geo.map(g=>[g.el,g.left+(d.offsets.get(g.el)||0)]));
        const focused=document.activeElement;
        if(end!==d.from){
            const [el]=items.splice(d.from,1);items.splice(end,0,el);
            // Only move the dragged element; neighbours retain identity and focus.
            track.insertBefore(el,items[end+1]||null);
            if(focused===el)el.focus({preventScroll:true});
            order=items.map(el=>el.dataset.subject);store();
            announce.textContent=el.textContent+'已移到第'+(end+1)+'位';
        }
        d.el.classList.remove('subject-grabbed');
        track.classList.remove('subject-reordering');
        const geo=geometry(items),delta=new Map(geo.map(g=>[g.el,old.get(g.el)-g.left]));
        const scrollFrom=scroller.scrollLeft;
        const scrollTo=clamp(Math.round(scrollFrom/d.step)*d.step,0,d.maxScroll);
        settle={geo,delta,start:0,duration:240,scrollFrom,scrollTo};
        for(const g of geo)draw(g,delta.get(g.el));
        queue();
        if(d.kind==='pointer'){try{d.el.releasePointerCapture(d.id);}catch{}}
    }
    function arm(el,kind,id,x,y){
        if(!el||pending||drag)return;
        if(settle?.scrollFrom!==undefined)settle.scrollFrom=settle.scrollTo=scroller.scrollLeft;
        const hit={el,kind,id,x,startX:x,startY:y};
        hit.timer=setTimeout(()=>{if(pending===hit)begin(hit);},290);
        pending=hit;
    }
    function clear(){if(pending){clearTimeout(pending.timer);pending=null;}}
    function move(kind,id,x,y,event){
        if(drag?.kind===kind&&drag.id===id){
            if(event.cancelable)event.preventDefault();
            drag.x=x;queue();return;
        }
        if(pending?.kind===kind&&pending.id===id&&Math.hypot(x-pending.startX,y-pending.startY)>7)clear();
    }
    function end(kind,id,commit){
        if(pending?.kind===kind&&pending.id===id)clear();
        if(drag?.kind===kind&&drag.id===id)finish(commit);
    }
    scroller.addEventListener('touchstart',e=>{
        if(e.touches.length!==1){clear();finish(false);return;}
        suppressUntil=0;
        const t=e.changedTouches[0];arm(targetOf(e),'touch',t.identifier,t.clientX,t.clientY);
    },{passive:true});
    scroller.addEventListener('touchmove',e=>{
        for(const t of e.changedTouches)move('touch',t.identifier,t.clientX,t.clientY,e);
    },{passive:false});
    scroller.addEventListener('touchend',e=>{
        if(drag?.kind==='touch'&&e.cancelable)e.preventDefault();
        for(const t of e.changedTouches)end('touch',t.identifier,true);
    },{passive:false});
    scroller.addEventListener('touchcancel',e=>{
        for(const t of e.changedTouches)end('touch',t.identifier,false);
    },{passive:true});
    scroller.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button===0){
        suppressUntil=0;arm(targetOf(e),'pointer',e.pointerId,e.clientX,e.clientY);
    }});
    window.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')move('pointer',e.pointerId,e.clientX,e.clientY,e);});
    window.addEventListener('pointerup',e=>end('pointer',e.pointerId,true));
    window.addEventListener('pointercancel',e=>end('pointer',e.pointerId,false));
    scroller.addEventListener('contextmenu',e=>{if(targetOf(e)){e.preventDefault();}});
    scroller.addEventListener('dragstart',e=>{if(targetOf(e))e.preventDefault();});
    scroller.addEventListener('scroll',()=>{if(!drag)clear();},{passive:true});
    scroller.addEventListener('click',e=>{
        if(e.detail&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}
    },true);
    scroller.addEventListener('keydown',e=>{
        if(e.key==='Escape'&&drag){e.preventDefault();finish(false);return;}
        const el=targetOf(e),dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
        if(!el||!dir||!e.altKey||drag)return;
        const items=nodes(),from=items.indexOf(el),to=clamp(from+dir,0,items.length-1);
        if(to===from)return;
        e.preventDefault();onReorder();
        const old=new Map(geometry(items).map(g=>[g.el,g.left+(parseFloat(getComputedStyle(g.el).translate)||0)]));
        items.splice(from,1);items.splice(to,0,el);track.insertBefore(el,items[to+1]||null);el.focus({preventScroll:true});
        order=items.map(b=>b.dataset.subject);store();announce.textContent=el.textContent+'已移到第'+(to+1)+'位';
        const geo=geometry(items),delta=new Map(geo.map(g=>[g.el,old.get(g.el)-g.left]));
        track.classList.add('subject-moving');settle={geo,delta,start:0,duration:220};
        for(const g of geo)draw(g,delta.get(g.el));
        queue();reveal(el,true);
    });
    function reveal(el,animate){
        if(drag)return;
        const left=el.offsetLeft,right=left+el.offsetWidth,cur=scroller.scrollLeft;
        const dest=left<cur-.75?left:right>cur+scroller.clientWidth+.75?right-scroller.clientWidth:cur;
        if(Math.abs(dest-cur)>.75)scroller.scrollTo({left:dest,behavior:animate&&!reduced.matches?'smooth':'instant'});
    }
    function reset(){
        clear();finish(false);
        if(frame)cancelAnimationFrame(frame);frame=0;settle=null;
        nodes().forEach(el=>{el.style.translate='';el.classList.remove('subject-grabbed');});
        track.classList.remove('subject-moving','subject-reordering');scroller.classList.remove('subject-reorder-scroll');
    }
    return {mount,reveal,reset,busy:()=>!!drag,bumpSelection:()=>{if(settle)reset();}};
};
