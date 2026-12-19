import { dies } from './cuts.js';

// Enhance the existing text only after the correct outlines are available.
export async function enableTraces(){
const word=document.getElementById('imprint'),foil=document.getElementById('foil');
if(!word||!foil||!window.Path2D||!window.ResizeObserver||!document.fonts)return;
const g=foil.getContext('2d');
if(!g)return;
try { if(!(await document.fonts.load('650 80px Title','VeriPower')).length)return } catch { return }
const key=document.createElement('button');
for(const attr of word.attributes)key.setAttribute(attr.name,attr.value);
key.setAttribute('aria-label',word.dataset.label);
key.setAttribute('aria-pressed','false');
key.append(...word.childNodes);
word.replaceWith(key);
const ink=getComputedStyle(key).color;
const forced=matchMedia('(forced-colors:active)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let glyphs=[],frame=0,resize=0,compact=false,unit=1,base=0,hover=-1,anchor=4;
let last=0;
const locked=()=>key.getAttribute('aria-pressed')==='true';
const visible=()=>!forced.matches&&!document.hidden;
const clamp=x=>Math.min(1,Math.max(0,x));
function paint(){
 g.clearRect(0,0,foil.width,foil.height);
 for(const glyph of glyphs){
  const {ch,x,lines,pads,t}=glyph;if(t<=0)continue;
  const p=t*t*(3-2*t);
  g.save();g.translate(x,base);g.scale(unit,unit);
  g.strokeStyle='white';g.lineWidth=compact?1.56:1.12;g.lineJoin='round';g.lineCap='round';
  g.globalAlpha=.96*clamp(t*3.3);
  for(const {line,length} of lines){
   if(p<.999){g.setLineDash([length*p,length+2]);g.lineDashOffset=-length*(1-p)*.5}
   else g.setLineDash([]);
   g.stroke(line);
  }
  if(ch==='i'){
   g.fillStyle='white';g.fillRect(10.3,-70.4,5.8,5.8);g.fillStyle=ink;g.fillRect(11.7,-69,3,3);
  }
  // Short pads are the only visual rhyme with the chip's terminal banks.
  g.globalAlpha=clamp((t-.55)/.45);
  for(const [cx,cy] of pads){
   g.fillStyle=ink;g.beginPath();g.arc(cx,cy,3.72,0,Math.PI*2);g.fill();
   g.fillStyle='white';g.beginPath();g.arc(cx,cy,1.82,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
}
function measure(){
 if(!visible()||!key.offsetWidth)return;
 const bounds=key.getBoundingClientRect(),area=key.closest('h1').getBoundingClientRect();
 const s=parseFloat(getComputedStyle(key).fontSize),ratio=Math.min(3,Math.max(2,devicePixelRatio));
 compact=s<79;unit=s/100;base=key.querySelector('.datum').getBoundingClientRect().top-bounds.top;
 const w=Math.ceil(bounds.width)+8,h=Math.ceil(bounds.height);
 foil.width=w*ratio;foil.height=h*ratio;
 Object.assign(foil.style,{left:bounds.left-area.left-4+'px',top:bounds.top-area.top+'px',width:w+'px',height:h+'px'});
 g.setTransform(foil.width/w,0,0,foil.height/h,0,0);
 const {cuts,points}=dies(compact),old=glyphs;glyphs=[];
 for(const node of [key.firstChild,key.querySelector('span').firstChild]){
  const range=document.createRange();
  for(let i=0;i<node.length;i++){
   range.setStart(node,i);range.setEnd(node,i+1);
   const ch=node.data[i],r=range.getBoundingClientRect(),prior=old[glyphs.length];
   glyphs.push({ch,x:r.left-bounds.left+4,end:r.right-bounds.left,lines:cuts[ch],pads:points[ch],t:prior?.t||0,delay:prior?.delay||0});
  }
 }
 paint();
}
function tick(now){
 const elapsed=Math.max(0,Math.min(now-last,50));last=now;frame=0;
 if(!visible()){reset();return}
 let moving=false;
 for(const [i,letter] of glyphs.entries()){
  const goal=locked()||hover===i?1:0;
  if(letter.t===goal)continue;
  letter.delay-=elapsed;
  if(reduced.matches)letter.t=goal;
  else if(letter.delay<=0)letter.t=clamp(letter.t+(goal?1:-1)*elapsed/(goal?225:235));
  if(letter.t!==goal)moving=true;
 }
 paint();if(moving)frame=requestAnimationFrame(tick);
}
function start(){
 if(!glyphs.length)measure();
 if(frame&&!reduced.matches)return;
 cancelAnimationFrame(frame);last=performance.now();
 if(reduced.matches)tick(last);else frame=requestAnimationFrame(tick);
}
function reset(){
 cancelAnimationFrame(frame);frame=0;hover=-1;key.setAttribute('aria-pressed','false');
 for(const letter of glyphs){letter.t=0;letter.delay=0}paint();
}
function hit(e){
 if(!glyphs.length)measure();
 const x=e.clientX-key.getBoundingClientRect().left;
 const i=glyphs.findIndex(g=>x<g.end);return i===-1?glyphs.length-1:i;
}
function inspect(e){
 if(e.pointerType!=='mouse'||locked()||reduced.matches||!visible())return;
 const i=hit(e);if(i===hover)return;
 if(hover>=0)glyphs[hover].delay=55;
 hover=i;glyphs[i].delay=0;start();
}
function release(){
 if(!locked()&&hover===-1)return;
 hover=-1;key.setAttribute('aria-pressed','false');
 for(const g of glyphs)g.delay=0;
 start();
}
key.addEventListener('pointerenter',inspect);
key.addEventListener('pointermove',inspect);
key.addEventListener('pointerleave',()=>{if(!locked())release()});
key.addEventListener('click',e=>{
 if(locked()){release();return}
 anchor=e.detail?hit(e):4;
 hover=-1;key.setAttribute('aria-pressed','true');
 glyphs.forEach((g,i)=>{g.delay=Math.abs(i-anchor)*41});start();
});
key.addEventListener('blur',release);
document.addEventListener('keydown',e=>{if(e.key==='Escape')release()});
document.addEventListener('pointerdown',e=>{if(!key.contains(e.target))release()},{passive:true});
function reflow(){cancelAnimationFrame(resize);resize=requestAnimationFrame(measure)}
key.closest('.stage')?.addEventListener('vp:stagechange',()=>{reset();glyphs=[];reflow()});
document.addEventListener('visibilitychange',()=>document.hidden?reset():reflow());
reduced.addEventListener('change',reset);
function contrast(){reset();key.disabled=forced.matches;if(!key.disabled)reflow()}
forced.addEventListener('change',contrast);contrast();
new ResizeObserver(reflow).observe(key);
window.addEventListener('resize',reflow,{passive:true});
}
