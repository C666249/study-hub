export const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease='cubic-bezier(.18,.82,.22,1)';
const drawers=new WeakMap;
export function drawer(el,open){
 const h=el.getBoundingClientRect().height,rows=[...el.firstElementChild.children],prior=drawers.get(el);
 const states=rows.map(r=>({opacity:getComputedStyle(r).opacity,transform:getComputedStyle(r).transform}));
 prior?.forEach(a=>a.cancel());el.style.height=h+'px';const target=open?el.firstElementChild.scrollHeight:0;
 if(reduced()||!el.animate){el.style.height=open?'auto':'0px';return Promise.resolve()}
 const dur=open?Math.min(535,350+rows.length*24):Math.min(420,270+rows.length*18);
 const aa=[el.animate([{height:h+'px'},{height:target+'px'}],{duration:dur,easing:ease,fill:'forwards'})];
 (open?rows:rows.slice().reverse()).forEach((r,i)=>{const st=states[rows.indexOf(r)];aa.push(r.animate([open&&h<1?{opacity:0,transform:'translateY(-9px)'}:st,{opacity:open?1:0,transform:open?'translateY(0)':'translateY(-8px)'}],{duration:open?245:175,delay:(open?42:0)+i*Math.min(38,125/Math.max(1,rows.length-1)),easing:ease,fill:'both'}))});
 drawers.set(el,aa);
 return Promise.allSettled(aa.map(a=>a.finished)).then(()=>{if(drawers.get(el)!==aa)return;el.style.height=open?'auto':'0px';aa.forEach(a=>a.cancel());drawers.delete(el)});
}
const rails=new WeakMap;
export function jelly(track,key,animate=true){
 const tabs=[...track.querySelectorAll('[data-subject]')],target=tabs.find(b=>b.dataset.subject===key),thumb=track.querySelector('.jelly-thumb');if(!target||!thumb)return;
 const old=rails.get(track);if(old)cancelAnimationFrame(old.frame);const a=thumb.getBoundingClientRect(),r=track.getBoundingClientRect();
 const x0=a.left-r.left,w0=a.width;
 for(const b of tabs){if(!animate)b.style.transitionDuration='0ms';b.setAttribute('aria-current',String(b===target))}
 const set=(x,w)=>{thumb.style.width=w+'px';thumb.style.transform='translateX('+x+'px)'};
 const measure=()=>{const t=target.getBoundingClientRect(),r=track.getBoundingClientRect();return[t.left-r.left,t.width]};
 if(!animate||reduced()||w0<1){set(...measure());void track.offsetWidth;tabs.forEach(b=>b.style.transitionDuration='');return}
 const st=performance.now(),state={frame:0};rails.set(track,state);
 const tick=now=>{const p=Math.min(1,(now-st)/365),e=1-(1-p)**3,[x,w]=measure();const width=(w0+(w-w0)*e)*(1+.095*Math.sin(Math.PI*p));const center=x0+w0/2+(x+w/2-x0-w0/2)*e;set(center-width/2,width);if(p<1)state.frame=requestAnimationFrame(tick);else set(x,w)};
 state.frame=requestAnimationFrame(tick);
}
let frame=0;const seen=new Set;
export function reveal(root){
 cancelAnimationFrame(frame);const els=[...root.querySelectorAll('[data-reveal]')].filter(el=>!seen.has(el.dataset.reveal));
 if(reduced())return;
 const scan=()=>{frame=0;const top=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0,nav=document.querySelector('.mobile-nav'),bottom=nav&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect().top:innerHeight;const band=Math.max(1,(bottom-top)/3);
 for(const el of els){if(!el.isConnected||seen.has(el.dataset.reveal))continue;const y=el.getBoundingClientRect().top-(parseFloat(el.dataset.offset)||0);const p=Math.max(0,Math.min(1,(bottom-y)/band));el.style.opacity=String(p);const d=(1-p)*28;el.dataset.offset=String(d);el.style.translate='0 '+d+'px';if(p===1){seen.add(el.dataset.reveal);el.style.removeProperty('opacity');el.style.removeProperty('translate');delete el.dataset.offset}}};
 const request=()=>{if(!frame)frame=requestAnimationFrame(scan)};
 window.removeEventListener('scroll',window.__labReveal);window.__labReveal=request;window.addEventListener('scroll',request,{passive:true});scan();
}
let turnAnimation;
export function turn(el,direction=1){if(reduced()||!el.animate)return;turnAnimation?.cancel();turnAnimation=el.animate([{opacity:0,transform:'translateX('+(direction*15)+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:260,easing:ease})}
export function themeWave(e,apply){if(reduced()||!document.startViewTransition){apply();return}const h=document.documentElement,x=e?.clientX??innerWidth/2,y=e?.clientY??innerHeight/2;h.style.setProperty('--x',x+'px');h.style.setProperty('--y',y+'px');h.style.setProperty('--r',Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+'px');h.classList.add('theme-wave');const t=document.startViewTransition(apply);t.finished.catch(()=>{}).then(()=>h.classList.remove('theme-wave'))}
