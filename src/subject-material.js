// Study Hub material lab: independent appearance and FMV neighbor-yield geometry.
// The shader samples the actual, explicitly generated rail gradient, not a
// fabricated desktop capture. CSS fallback is used when WebGL is unavailable.
const StudyTabMaterial=(()=>{
const KEY='studyhub_subject_material_v1';
const fields=[
 ['thickness','玻璃厚度',0,32,1,'px'],['refraction','折射强度',1,2.5,.05,''],['dispersion','色散',0,10,.5,''],
 ['blur','雾化程度',0,18,.5,'px'],['tint','染色浓度',0,100,1,'%'],['hue','色调',0,360,1,'°'],
 ['highlight','边缘高光',0,100,1,'%'],['glare','表面反光',0,100,1,'%'],['angle','光照角度',0,360,1,'°'],['shadow','边缘暗度',0,100,1,'%']];
const presets={
 original:{thickness:12,refraction:1.35,dispersion:0,blur:0,tint:100,hue:0,highlight:0,glare:0,angle:45,shadow:0},
 clear:{thickness:14,refraction:1.45,dispersion:2,blur:1,tint:78,hue:0,highlight:52,glare:32,angle:45,shadow:12},
 frost:{thickness:13,refraction:1.2,dispersion:.5,blur:9,tint:82,hue:0,highlight:30,glare:20,angle:45,shadow:10},
 thick:{thickness:23,refraction:1.8,dispersion:4,blur:2,tint:85,hue:0,highlight:72,glare:42,angle:40,shadow:24}};
const names={original:'当前 · 原版',clear:'清透液态',frost:'轻雾玻璃',thick:'厚质玻璃'};
function normalize(raw){const mode=Object.hasOwn(presets,raw?.preset)||raw?.preset==='custom'?raw.preset:'original',base=presets[mode]||presets.clear;const result={preset:mode};for(const [k,,min,max] of fields){const v=Number(raw?.[k]??base[k]);result[k]=Number.isFinite(v)?Math.min(max,Math.max(min,v)):base[k];}return result;}
let state=normalize(null);try{state=normalize(JSON.parse(localStorage.getItem(KEY)||'null'))}catch(e){}
let dark=false,home=false,geometry=null,homeGpu=null,previewGpu=null,previewFrame=0,previewPose=null,previewIndex=0,saveTimer=0;
if(/\bStudyHubAndroid\//.test(navigator.userAgent))document.documentElement.classList.add('studyhub-native');
function persist(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}},100);}
function setTheme(theme){dark=theme==='dark';try{window.StudyHubChrome?.setDark(dark)}catch(e){}applyStyles();if(home&&geometry)paintHome();if(previewPose)paintPreview(previewPose);}
const light=[[1,.967,.95],[.96,.89,.92]],night=[[.12,.15,.21],[.22,.17,.25]];
function colors(){return dark?night:light}
const rgb=a=>'rgb('+a.map(x=>Math.round(x*255)).join(',')+')';
function setCss(el){if(!el)return;el.dataset.material=state.preset==='original'?'original':'glass';const c=colors();const values={'rail-a':rgb(c[0]),'rail-b':rgb(c[1]),tint:'hsla('+state.hue+',80%,42%,'+(.56+.44*state.tint/100)+')',blur:state.blur+'px',angle:state.angle+'deg',glare:state.glare/160,edge:Math.min(12,state.thickness*.4)+'px',highlight:state.highlight/100,shadow:state.shadow/100};for(const [k,v] of Object.entries(values))el.style.setProperty('--stm-'+k,v);}
function applyStyles(){setCss(document.getElementById('subject-rail'));setCss(document.getElementById('stm-demo'));}
const vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const fs='precision mediump float;uniform vec2 size,origin,rail;uniform vec3 ca,cb,tint;uniform float thick,ior,disp,blur,alpha,shine,glare,angle,shadow;vec3 sampleRail(vec2 p){float t=clamp((p.x/rail.x*.76+p.y/rail.y*.24),0.,1.);return mix(ca,cb,t);}void main(){vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);vec2 q=p-size*.5;float r=min(size.y*.5,size.x*.5);vec2 v=vec2(q.x-clamp(q.x,-size.x*.5+r,size.x*.5-r),q.y);float len=length(v);float d=r-len;float mask=smoothstep(-.5,.9,d);if(mask<=0.){gl_FragColor=vec4(0.);return;}vec2 n=v/max(len,.01);float edge=pow(1.-clamp(d/max(thick,1.),0.,1.),1.6);vec2 delta=n*edge*thick*(ior-1.)*2.;vec2 pos=origin+p-delta;vec3 col=sampleRail(pos);col.r=sampleRail(pos-n*disp*edge).r;col.b=sampleRail(pos+n*disp*edge).b;col=mix(col,(sampleRail(pos+vec2(blur,0.))+sampleRail(pos-vec2(blur,0.))+sampleRail(pos+vec2(0.,blur))+sampleRail(pos-vec2(0.,blur)))*.25,clamp(blur/18.,0.,1.));col=mix(col,tint,.65+.34*alpha);vec2 lightDir=vec2(cos(angle),sin(angle));float lit=dot(n,lightDir);col+=vec3(shine*edge*max(lit,0.)*.48+glare*max(0.,1.-p.y/size.y)*.20);col-=vec3(shadow*edge*max(-lit,0.)*.32);gl_FragColor=vec4(clamp(col,0.,1.),mask);}';
function gpu(thumb){
 if(!thumb)return null;
 const canvas=document.createElement('canvas');canvas.className='stm-canvas';canvas.setAttribute('aria-hidden','true');thumb.append(canvas);
 let gl=null;try{
 gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});if(!gl)throw Error('no webgl');
 const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const prog=gl.createProgram(),vert=compile(gl.VERTEX_SHADER,vs),frag=compile(gl.FRAGMENT_SHADER,fs);gl.attachShader(prog,vert);gl.attachShader(prog,frag);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.deleteShader(vert);gl.deleteShader(frag);gl.useProgram(prog);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const un={};for(const n of ['size','origin','rail','ca','cb','tint','thick','ior','disp','blur','alpha','shine','glare','angle','shadow'])un[n]=gl.getUniformLocation(prog,n);
 const api={thumb,canvas,draw(x,y,w,h,rw,rh){if(!w||!h||!rw||!rh||gl.isContextLost())return false;const d=Math.min(devicePixelRatio||1,1.5);const cw=Math.max(1,Math.round(w*d)),ch=Math.max(1,Math.round(h*d));if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;gl.viewport(0,0,cw,ch);gl.useProgram(prog);const c=colors(),hue=state.hue/60,k=n=>(n+hue)%6,rgb=n=>.44-.34*Math.max(-1,Math.min(k(n),4-k(n),1));const tint=[rgb(5),rgb(3),rgb(1)];gl.uniform2f(un.size,cw,ch);gl.uniform2f(un.origin,x*d,y*d);gl.uniform2f(un.rail,rw*d,rh*d);gl.uniform3fv(un.ca,c[0]);gl.uniform3fv(un.cb,c[1]);gl.uniform3fv(un.tint,tint);for(const [n,v] of Object.entries({thick:state.thickness*d,ior:state.refraction,disp:state.dispersion*d,blur:state.blur*d,alpha:state.tint/100,shine:state.highlight/100,glare:state.glare/100,angle:state.angle*Math.PI/180,shadow:state.shadow/100}))gl.uniform1f(un[n],v);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;},dispose(){thumb.classList.remove('stm-gpu');canvas.remove();gl.deleteBuffer(buf);gl.deleteProgram(prog);}};
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();thumb.classList.remove('stm-gpu');canvas.style.display='none';});
 return api;
 }catch(e){canvas.remove();return null;}
}
function renderGpu(kind,thumb,x,y,w,h,rw,rh){let a=kind==='home'?homeGpu:previewGpu;if(a&&a.thumb!==thumb){a.dispose();a=null;}if(state.preset==='original'){a?.dispose();a=null;}else{if(!a&&!thumb.dataset.stmNoGpu){a=gpu(thumb);if(!a)thumb.dataset.stmNoGpu='1';}if(a){const ok=a.draw(x,y,w,h,rw,rh);thumb.classList.toggle('stm-gpu',ok);a.canvas.style.display=ok?'block':'none';}}
 if(kind==='home')homeGpu=a;else previewGpu=a;
}
function paintHome(){const thumb=document.getElementById('subject-thumb'),rail=document.getElementById('subject-rail');if(!thumb||!rail||!geometry||!home)return;const g=geometry;renderGpu('home',thumb,g.center-g.width/2+3,g.y+3,g.width,44,rail.clientWidth,rail.clientHeight);}
function drawSubject(center,width,y){geometry={center,width,y};paintHome();}
function syncHome(visible){home=visible;applyStyles();if(home)paintHome();else{homeGpu?.dispose();homeGpu=null;}}
function paintPreview(p){const rail=document.getElementById('stm-demo'),thumb=rail?.querySelector('.stm-demo-thumb');if(!rail||!thumb)return;thumb.style.width=p.w+'px';thumb.style.transform='translateX('+p.x+'px)';renderGpu('preview',thumb,p.x,3,p.w,44,rail.clientWidth,rail.clientHeight);}
function choosePreview(i,animate=true){const rail=document.getElementById('stm-demo');if(!rail)return;const buttons=[...rail.querySelectorAll('button')];if(!buttons[i])return;cancelAnimationFrame(previewFrame);previewIndex=i;const from=previewPose;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));const measure=()=>({x:buttons[i].offsetLeft,w:buttons[i].offsetWidth});
 if(!animate||!from||matchMedia('(prefers-reduced-motion: reduce)').matches){previewPose=measure();paintPreview(previewPose);return;}
 let start=null;const step=now=>{if(!rail.isConnected)return;if(start===null)start=now;const p=Math.min(1,(now-start)/365),e=1-(1-p)**3,g=measure();previewPose={x:from.x+(g.x-from.x)*e,w:(from.w+(g.w-from.w)*e)*(1+.095*Math.sin(Math.PI*p))};paintPreview(previewPose);if(p<1)previewFrame=requestAnimationFrame(step);else{previewPose=measure();paintPreview(previewPose);}};previewFrame=requestAnimationFrame(step);
}
function roomHtml(){return '<section class="stm-room" aria-labelledby="stm-title"><h2 id="stm-title">液态调控室</h2><p class="stm-intro">科目 Tab 材质 · 实时预览，原版让位动效保持不变</p><div class="stm-demo" id="stm-demo"><span class="stm-demo-thumb"></span>'+['马原','行政法','行测','管理学'].map((n,i)=>'<button type="button" aria-pressed="'+(i===previewIndex)+'" data-stm-preview="'+i+'">'+n+'</button>').join('')+'</div><div class="stm-presets">'+Object.entries(names).map(([k,n])=>'<button type="button" data-stm-preset="'+k+'" aria-pressed="'+(state.preset===k)+'">'+n+'</button>').join('')+'<button type="button" data-stm-preset="custom" aria-pressed="'+(state.preset==='custom')+'">自定义</button></div><div class="stm-controls" '+(state.preset==='original'?'hidden':'')+'>'+fields.map(([k,n,min,max,step,unit])=>'<label class="stm-control"><span>'+n+'</span><output data-stm-value="'+k+'">'+state[k]+unit+'</output><input type="range" data-stm-field="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+state[k]+'"></label>').join('')+'</div><p class="stm-note" id="stm-status">参数仅保存在当前设备。折射取样范围为 Tab 自身背景；不支持 WebGL 时使用轻量渐变玻璃。</p><button type="button" class="stm-reset" data-stm-preset="original">恢复当前原版</button></section>';}
function refreshRoom(){const room=document.querySelector('.stm-room');if(!room)return;room.querySelector('.stm-controls').hidden=state.preset==='original';for(const el of room.querySelectorAll('.stm-presets [data-stm-preset]'))el.setAttribute('aria-pressed',String(el.dataset.stmPreset===state.preset));for(const [k,,,,,unit] of fields){const el=room.querySelector('[data-stm-field="'+k+'"]'),out=room.querySelector('[data-stm-value="'+k+'"]');if(el)el.value=state[k];if(out)out.textContent=state[k]+unit;}applyStyles();if(previewPose)paintPreview(previewPose);if(home&&geometry)paintHome();persist();}
function mountRoom(){const room=document.querySelector('.stm-room');if(!room)return;cancelAnimationFrame(previewFrame);previewGpu?.dispose();previewGpu=null;previewPose=null;applyStyles();room.addEventListener('click',e=>{const p=e.target.closest('[data-stm-preset]'),v=e.target.closest('[data-stm-preview]');if(p){const k=p.dataset.stmPreset;state=normalize(k==='custom'?{...(state.preset==='original'?presets.clear:state),preset:'custom'}:{...presets[k],preset:k});refreshRoom();}if(v)choosePreview(Number(v.dataset.stmPreview));});room.addEventListener('input',e=>{const k=e.target.dataset.stmField;if(!fields.some(f=>f[0]===k))return;state=normalize({...state,preset:'custom',[k]:Number(e.target.value)});refreshRoom();});requestAnimationFrame(()=>{if(room.isConnected)choosePreview(previewIndex,false);});}
return {roomHtml,mountRoom,drawSubject,syncHome,setTheme,normalize,presets};
})();
