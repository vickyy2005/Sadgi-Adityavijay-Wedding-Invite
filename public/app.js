const $=s=>document.querySelector(s);document.body.classList.add('locked');
const audio=$('#audio');async function playMusic(){try{await audio.play();$('#music').setAttribute('aria-label','Pause background music');$('#music span').textContent='Music on'}catch{$('#music span').textContent='Music off'}}
let ambientPetals=null;
$('#begin').onclick=()=>{$('#gate').classList.add('closed');$('#gate').inert=true;document.body.classList.remove('locked');$('.hero h1').focus({preventScroll:true});playMusic();if(!ambientPetals){ambientPetals=makePetals(document.body,14);if(ambientPetals)ambientPetals.classList.add('petal-ambient')}};
$('#music').onclick=()=>{if(audio.paused)playMusic();else{audio.pause();$('#music').setAttribute('aria-label','Play background music');$('#music span').textContent='Music off'}};
const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)');

// Scratch away the actual paper layer; the only content below it is the date.
const canvas=$('#scratch'),ctx=canvas.getContext('2d',{willReadFrequently:true});
let drawing=false,revealed=false,lastPoint=null,strokeCount=0,initialAlpha=0,paperReady=false;
const cover=new Image();cover.src='assets/scratch-paper.png';
function drawScratchCover(){
  if(revealed||strokeCount)return;
  ctx.clearRect(0,0,1000,500);ctx.globalCompositeOperation='source-over';
  if(cover.complete&&cover.naturalWidth){ctx.drawImage(cover,0,0,1000,500);paperReady=true}
  else{ctx.fillStyle='#64272d';ctx.fillRect(0,0,1000,500)}
  ctx.textAlign='center';ctx.fillStyle='#efdbb4';ctx.font='italic 600 44px "Playfair Display", Georgia, serif';ctx.fillText('A little secret awaits',520,220);
  ctx.font='500 17px "DM Sans", sans-serif';ctx.letterSpacing='3px';ctx.fillText('SCRATCH TO REVEAL',520,285);ctx.letterSpacing='0px';
  ctx.strokeStyle='#d7b988';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(390,322);ctx.lineTo(650,322);ctx.stroke();
  const pixels=ctx.getImageData(0,0,1000,500).data;initialAlpha=0;for(let i=3;i<pixels.length;i+=64)initialAlpha+=pixels[i];
}
cover.onload=drawScratchCover;cover.onerror=drawScratchCover;drawScratchCover();document.fonts.ready.then(drawScratchCover);
function reveal(){if(revealed)return;revealed=true;drawing=false;canvas.classList.add('revealed');canvas.style.pointerEvents='none';$('.scratch-card').classList.add('is-revealed');celebratePetals();$('#reveal-button').hidden=true;canvas.setAttribute('aria-label','Wedding day: 2 February 2027')}
function point(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*500/r.height}}
function scratch(e){
  if(!drawing||revealed)return;
  const p=point(e);ctx.globalCompositeOperation='destination-out';ctx.lineWidth=64;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(lastPoint?.x??p.x,lastPoint?.y??p.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,32,0,Math.PI*2);ctx.fill();
  // Small irregular fibres soften the boundary of each torn-away stroke.
  for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.arc(p.x+Math.cos(a)*33,p.y+Math.sin(a)*33,2+(i%3),0,Math.PI*2);ctx.fill()}
  lastPoint=p;strokeCount++;
  if(strokeCount%12===0){const pixels=ctx.getImageData(0,0,1000,500).data;let remaining=0;for(let i=3;i<pixels.length;i+=64)remaining+=pixels[i];if(initialAlpha&&remaining/initialAlpha<.48)reveal()}
}
canvas.onpointerdown=e=>{if(revealed)return;drawing=true;lastPoint=point(e);canvas.setPointerCapture(e.pointerId);scratch(e)};
canvas.onpointermove=scratch;canvas.onpointerup=canvas.onpointercancel=()=>{drawing=false;lastPoint=null};$('#reveal-button').onclick=reveal;

const target=new Date('2027-02-02T18:15:00+05:30').getTime();
const clock=$('#clock'),clockLabels=['Days','Hours','Minutes','Seconds'];
const clockUnits=clockLabels.map(label=>{const unit=document.createElement('div');unit.className='clock-unit';const digits=document.createElement('div');digits.className='clock-digits';digits.setAttribute('aria-hidden','true');const caption=document.createElement('span');caption.className='clock-label';caption.textContent=label;unit.append(digits,caption);clock.append(unit);return{unit,digits,label}});
function createDigit(value){
  const el=document.createElement('div');el.className='flip-digit';el.dataset.value=value;
  for(const cls of ['top-static','bottom-static','top-moving','bottom-moving']){const leaf=document.createElement('div');leaf.className=`flip-leaf ${cls}`;const number=document.createElement('b');number.textContent=value;leaf.append(number);el.append(leaf)}
  return el;
}
function setDigit(el,next,animate){
  const old=el.dataset.value;if(old===next)return;el.dataset.value=next;
  el.classList.remove('flipping');
  el.querySelector('.top-static b').textContent=next;el.querySelector('.bottom-static b').textContent=old;
  el.querySelector('.top-moving b').textContent=old;el.querySelector('.bottom-moving b').textContent=next;
  if(!animate||reducedMotion.matches){el.querySelector('.bottom-static b').textContent=next;return}
  // Reflow starts a fresh half-turn only for the digits whose value changed.
  void el.offsetWidth;el.classList.add('flipping');
  clearTimeout(el.flipTimer);el.flipTimer=setTimeout(()=>{el.querySelector('.bottom-static b').textContent=next;el.classList.remove('flipping')},760);
}
let clockInitialized=false;
function tick(){
  const seconds=Math.max(0,Math.floor((target-Date.now())/1000));
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  clockUnits.forEach((unit,i)=>{const value=String(values[i]).padStart(2,'0');
    if(unit.digits.children.length!==value.length){unit.digits.replaceChildren(...[...value].map(createDigit))}
    else [...unit.digits.children].forEach((digit,index)=>setDigit(digit,value[index],clockInitialized));
    unit.unit.setAttribute('aria-label',`${values[i]} ${unit.label.toLowerCase()}`);
  });
  clockInitialized=true;
}
tick();setInterval(tick,1000);

$('#wish-message').oninput=()=>$('#char-count').textContent=`${$('#wish-message').value.length} / 200`;
let allWishes=[],wishIndex=0;
function showWishes(){
 const host=$('#saved-wishes');host.replaceChildren();
 if(!allWishes.length){const empty=document.createElement('p');empty.className='wishes-empty';empty.textContent='Be the first to leave a little wish.';host.append(empty);return}
 const stack=document.createElement('div');stack.className='wish-stack';
 const card=document.createElement('blockquote');card.className='guest-wish';
 const flower=document.createElement('span');flower.className='wish-flower';flower.textContent='❧';flower.setAttribute('aria-hidden','true');
 const p=document.createElement('p'),cite=document.createElement('cite');p.textContent=allWishes[wishIndex].message;cite.textContent=allWishes[wishIndex].name;card.append(flower,p,cite);stack.append(card);
 const nav=document.createElement('div');nav.className='wish-navigation';
 const previous=document.createElement('button'),next=document.createElement('button'),counter=document.createElement('span');
 previous.type=next.type='button';previous.textContent='←';next.textContent='→';previous.setAttribute('aria-label','Previous wish');next.setAttribute('aria-label','Next wish');
 previous.disabled=next.disabled=allWishes.length<2;
 previous.onclick=()=>{wishIndex=(wishIndex-1+allWishes.length)%allWishes.length;showWishes()};next.onclick=()=>{wishIndex=(wishIndex+1)%allWishes.length;showWishes()};
 counter.textContent=String(wishIndex+1).padStart(2,'0')+' / '+String(allWishes.length).padStart(2,'0');counter.setAttribute('aria-live','polite');nav.append(previous,counter,next);host.append(stack,nav);
}
async function loadWishes(){try{const response=await fetch('/api/wishes');if(!response.ok)throw Error();const data=await response.json();allWishes=data.wishes;wishIndex=Math.min(wishIndex,Math.max(0,allWishes.length-1));showWishes()}catch{$('#saved-wishes').textContent='Wishes could not load. Please refresh to try again.'}}
loadWishes();
$('#wish-form').onsubmit=async e=>{
 e.preventDefault();const name=$('#wish-name').value.trim(),message=$('#wish-message').value.trim();if(!name||!message)return;
 const button=$('#wish-form button[type=submit]');button.disabled=true;$('#wish-status').textContent='Saving your wish…';
 try{const response=await fetch('/api/wishes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,message})});const data=await response.json();if(!response.ok)throw Error(data.error||'Please try again.');allWishes=[data.wish,...allWishes];wishIndex=0;showWishes();$('#wish-form').reset();$('#char-count').textContent='0 / 200';$('#wish-status').textContent='Your wish is saved. Thank you for the love!'}catch(error){$('#wish-status').textContent=error.message||'Your wish could not be saved. Please try again.'}finally{button.disabled=false}
};

// Bounded decorative red rose petals; never intercepts pointer events.
function makePetals(host,count,burst=false){
  const layer=document.createElement('div');layer.className='petal-layer'+(burst?' petal-burst':'');layer.setAttribute('aria-hidden','true');
  for(let i=0;i<count;i++){const p=document.createElement('i');p.className='falling-petal';p.style.cssText=`left:${(i*41.3)%100}%;--drift:${(i%2?1:-1)*(22+i%5*15)}px;--turn:${180+i%4*95}deg;--duration:${burst?3.8+i%5*.4:10+i%6}s;--delay:${burst?i*.065:-i*1.1}s;--size:${10+i%4*2}px`;layer.append(p)}
  host.append(layer);return layer;
}
function celebratePetals(){const layer=makePetals(document.body,20,true);if(layer)setTimeout(()=>layer.remove(),8500)}
const gatePetals=makePetals($('#gate'),10);
if('IntersectionObserver' in window){
  const motionObserver=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('motion-paused',!e.isIntersecting)),{threshold:0});
  motionObserver.observe($('.hero'));
  const videoObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(reducedMotion.matches)return;if(e.isIntersecting)e.target.play().catch(()=>{});else e.target.pause()}),{threshold:0.15});
  document.querySelectorAll('.event-media[autoplay]').forEach(v=>videoObserver.observe(v));
}
document.addEventListener('visibilitychange',()=>document.body.classList.toggle('page-hidden',document.hidden));
reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches){document.querySelectorAll('video.event-media').forEach(v=>v.pause())}});
