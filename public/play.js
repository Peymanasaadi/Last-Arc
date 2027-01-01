'use strict';
(()=>{
const el=id=>document.getElementById(id),view=el('view'),screen=el('game'),menu=el('menu'),dialog=el('dialog'),pad=[...document.querySelectorAll('[data-key]')], held=new Map();
let online=false,sight=null,aimTimer=0,stick=null;
const touch=matchMedia('(any-pointer:coarse), (max-width:760px), (max-height:480px) and (max-width:960px)');
const slots=Ring.guns.map((gun,id)=>{
 const b=document.createElement('button'),icon=document.createElement('canvas');
 b.dataset.slot=id+1;b.style.setProperty('--slot',gun.color);
 b.append(icon);el('belt').append(b);
 b.onclick=()=>action('slot',id);
 return b
});
function action(key,value=true){
 if(state!=='playing')return;
 pulse[key]=value;roomKeys()
}
el('ammo').onclick=()=>action('reload');
function paintGuns(){
 for(let i=0;i<slots.length;i++)Print.gunIcon(slots[i].firstChild,i)
}
function armory(p){
 for(let i=0;i<slots.length;i++){
  const button=slots[i],mode=i===p.gun?'selected':p.mag[i]<0?'locked':'available';
  if(button.dataset.mode===mode)continue;
  button.dataset.mode=mode;button.disabled=mode==='locked';
  const label=(i+1)+' · '+Ring.guns[i].name+(button.disabled?' · Find in crates':'');
  button.setAttribute('aria-label',label);button.title=label;
  button.setAttribute('aria-pressed',i===p.gun)
 }
 const nearby=Ring.nearestCrate(g,p);
 el('use').hidden=!nearby;
 el('shield').hidden=!p.shield;
 el('shield').textContent=p.shield+' shield';
 el('ammo').style.setProperty('--weapon',Ring.guns[p.gun].color);
 el('ammo').classList.toggle('loading',p.load>0);
 if(p.load>0)el('ammo').style.setProperty('--percent',(1-p.load/Ring.guns[p.gun].reload)*100+'%')
}
function draw(){
 if(screen.hidden||!g)return;
 Print.show(view,g,sight)
}
function clearAim(){
 if(stick){clearTimeout(stick.timer);held.delete(stick.id)}
 sight=null;stick=null;clearTimeout(aimTimer);aimTimer=0;screen.classList.remove('aiming')
}
function aimAt(e,relative=false){
 const box=view.getBoundingClientRect();
 const x=e.clientX-(relative?stick.x:box.left+box.width/2);
 const y=e.clientY-(relative?stick.y:box.top+box.height/2);
 const length=Math.hypot(x,y);
 if(length<(relative?6:1))return;
 sight={angle:Math.atan2(y,x),dist:relative?Math.min(185,Math.min(box.width,box.height)*.36):length};
 screen.classList.toggle('aiming',e.pointerType!=='touch');
 if(online&&!aimTimer)aimTimer=setTimeout(()=>{aimTimer=0;roomKeys()},34)
}
const slot='lastarc.lines.1',session=Date.now().toString(36);
let g=null,n=12,state='menu',sound=true,mixer=null,events=new Set(),feed='',until=0,frame=0,prev=0,carry=0,pulse={},recorded=false,logs=[];
try{const a=JSON.parse(localStorage.getItem(slot));if(Array.isArray(a))logs=a.slice(-200)}catch(e){}
function store(){try{localStorage.setItem(slot,JSON.stringify(logs))}catch(e){}}
function choose(num){n=num;el('quick').setAttribute('aria-pressed',num===12);el('full').setAttribute('aria-pressed',num===48)}
el('quick').onclick=()=>choose(12);el('full').onclick=()=>choose(48);
function audioSetup(){try{if(sound){mixer=mixer||new (window.AudioContext||window.webkitAudioContext)();if(mixer.state==='suspended')mixer.resume().catch(()=>{})}}catch(e){}}
function tone(hz,ms,amp=.035,end=0){
 if(!sound||!mixer||mixer.state!=='running')return;
 const t=mixer.currentTime,osc=mixer.createOscillator(),gain=mixer.createGain();osc.type='triangle';osc.connect(gain);gain.connect(mixer.destination);
 osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end||hz*.6,t+ms/1000);
 gain.gain.setValueAtTime(amp,t);gain.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);osc.start();osc.stop(t+ms/1000)
}
el('audio').onclick=()=>{sound=!sound;el('audio').querySelector('span').textContent=sound?'Sound on':'Sound off';el('wave').setAttribute('d',sound?'M16 9q3 3 0 6M19 6q6 6 0 12':'M16 9l6 6M22 9l-6 6');audioSetup();tone(560,120)};
function mm(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function record(quit=false){
 if(recorded||!g||g.practice)return;recorded=true;
 const s=g.stats;logs.push({session,match:logs.length+1,slots:g.n,seed:g.seed,result:quit?'Left early':s.cause,rank:quit?'':s.place,seconds:+g.t.toFixed(1),first_target_s:s.contact===null?'':+s.contact.toFixed(1),kos:s.kills,shots:s.shots,hits:s.hit,layer_changes:s.switches,tunnel_s:Math.round(s.route[0]),street_s:Math.round(s.route[1]),skyrail_s:Math.round(s.route[2]),pickups:s.loot,replayed:0,crates:s.crates,robots:s.robots});
 if(logs.length>200)logs.shift();store();
}
function download(){
 if(!logs.length)return;
 const title=[...new Set(logs.flatMap(Object.keys))],rows=[title,...logs.map(a=>title.map(k=>a[k]??''))];
 const url=URL.createObjectURL(new Blob([rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='LastArc-Matches.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500)
}
function clearInput(){clearAim();held.clear();pulse={};for(const b of pad)b.classList.remove('active')}
function modal(id,desc,title,primary,fn,other='',alt=null){
 el('pauseHint')?.remove();
 state=id;clearInput();dialog.hidden=false;el('primary').disabled=false;el('caption').textContent=desc;el('heading').textContent=title;
 for(const name of ['explain','summary','log','overview','network'])el(name).hidden=name!==id;
 el('primary').textContent=primary;el('primary').onclick=fn;
 el('other').hidden=!other;el('alt').textContent=other;el('alt').onclick=alt;
 el('primary').focus({preventScroll:true});menu.inert=true;screen.inert=true;
}
function home(){
 if(state==='paused'||state==='overview')record(true);
 Rooms.leave();online=false;menu.inert=false;screen.inert=false;state='menu';screen.hidden=true;menu.hidden=false;dialog.hidden=true;cancelAnimationFrame(frame);clearInput();Print.emblem(el('mark'));el('start').focus({preventScroll:true})
}
function help(){modal('explain','Last Arc','How to play','Got it',home)}
el('help').onclick=help;el('back').onclick=home;
function results(){
 const entries=el('logbody');entries.replaceChildren();
 if(!logs.length)entries.textContent='No rounds recorded yet.';
 for(const o of logs.slice().reverse()){
  const item=document.createElement('div');
  item.textContent=(o.rank?'#'+o.rank:'Quit')+' / '+o.slots+'  ·  '+mm(o.seconds)+'  ·  '+o.kos+' KO  ·  '+o.layer_changes+(o.layer_changes===1?' switch':' switches');
  entries.appendChild(item)
 }
 modal('log','Local records','Match log',logs.length?'Export CSV':'Back',logs.length?download:home,logs.length?'Clear log':'',()=>{
  if(el('alt').textContent==='Clear log'){el('alt').textContent='Confirm clear';return}
  logs=[];store();results()
 })
}
el('results').onclick=results;
function finish(){
 record();const s=g.stats;
 const victory=s.place===1;
 tone(victory?800:260,470,.13,victory?1300:56);
 const stat=(name,val)=>'<span>'+name+'<b>'+val+'</b></span>';
 const description=victory?'You survived the ring.':s.cause==='Duel'?'Eliminated by another player.':s.cause==='Crossfire'?'Eliminated by a bot.':s.cause==='Fracture'?'The fracture caught you.':'The last fragment vanished.';
 el('summary').innerHTML='<p>'+description+'</p><div class="stats">'+stat('Survived',mm(g.t))+stat('Knockouts',s.kills)+stat('Robots destroyed',s.robots)+stat('Crates opened',s.crates)+'</div>';
 if(online){
  online=false;Rooms.leave();cancelAnimationFrame(frame);
  return modal('summary',g.humans+' human'+(g.humans===1?'':'s')+' · '+(n-g.humans)+' bots',victory?'Winner':'Place #'+s.place,'Play with friends',friends,'Play solo',()=>start(true))
 }
 modal('summary',n+' contenders · '+(n-1)+' bots',victory?'Winner':'Place #'+s.place,'Play again',()=>start(true),n===12?'Try full ring':'Try compact',()=>{choose(n===12?48:12);start(true)})
}
function flag(message,seconds=1.5){feed=message;until=g.t+seconds}
function hud(){
 const p=g.people[0],left=Ring.left(g,p.s),gun=Ring.guns[p.gun];
 for(const a of g.events){
  if(events.has(a))continue;
  events.add(a);
  if(a.type==='shot'&&!a.by){tone(Ring.guns[a.gun].sound,a.gun===3?210:80,.075,a.gun===3?127:37);if(a.hit)tone(515,65,.04,815)}
  if(a.type==='leap')tone(250,200,.032,510);
  if(a.type==='lift')tone(410,180,.045,640);
  if(a.type==='loot'){flag(a.name);tone(690,175,.045,1090)}
  if(a.type==='kill'){flag('Knockout',.95);tone(960,215,.068,1330)}
 }
 if(events.size>120)events=new Set(g.events);
 armory(p);
 el('surviving').textContent=g.practice?'Range':g.alive;
 el('countText').textContent=g.practice?'':'alive';el('kills').textContent=p.kills+' KO';
 const life=Math.max(Math.ceil(p.life),0);
 el('ink').style.width=life+'%';el('ink').style.background=life<32?'var(--orange)':'var(--mint)';
 el('life').textContent=life+' HP';
 el('ammo').textContent=p.load>0?'Reload '+p.load.toFixed(1)+'s':gun.name+'  '+p.ammo+' / '+gun.rounds;
 let warning=(g.practice?'Practice':!g.open?'Split in '+Math.ceil(g.wait-g.t)+'s':g.final?'Final arc':Math.ceil(g.limit*2)+' m left')+'  ·  '+Ring.lane[p.layer+1];
 if(el('warning').textContent!==warning)el('warning').textContent=warning;
 let msg=g.t<until?feed:'',danger=false;
 if(p.going||p.climb)msg=(p.going?'To ladder':'Climbing')+' · '+Ring.lane[p.layer+(p.climb||p.going)+1];
 const toward=p.s>g.shift?'LEFT':'RIGHT';
 if(g.open&&left<Math.min(48,Math.max(4,g.limit*.79))){danger=true;msg='Run '+toward+' · '+Math.max(0,Math.floor(left))+' m to edge'}
 if(g.t<g.wait&&g.wait-g.t<6&&g.L/2-Math.abs(p.s)<48){danger=true;msg='Fracture ahead · Go '+toward}
 if(g.final&&!danger&&!msg)msg='Open floors · Keep firing';
 if(g.open&&!g.final&&!danger&&!msg&&left<125&&left<g.limit*.84)msg='Safe route · '+toward;
 if(!g.practice&&!g.open&&g.t>8&&g.t<12&&g.stats.switches===0&&!msg)msg=touch.matches?'Up / Down · Auto climb':'W / S · Auto climb';
 el('flag').hidden=!msg;el('flag').textContent=msg;el('flag').classList.toggle('danger',danger);
 el('tips').hidden=g.t>10; Print.map(el('radar'),g);
}
function start(replay=false,practice=false){
 Rooms.leave();online=false;menu.inert=false;screen.inert=false;
 if(!practice&&(replay||(state==='menu'&&logs.length&&logs.at(-1).session===session&&logs.at(-1).result!=='Left early'))&&logs.length){logs.at(-1).replayed=1;store()}
 cancelAnimationFrame(frame);audioSetup();clearInput();g=practice?Ring.practice():Ring.start(n,Math.floor(Math.random()*900000)+1000);Ring.bounds(g);
 state='playing';recorded=false;events.clear();menu.hidden=true;screen.hidden=false;dialog.hidden=true;
 prev=performance.now();carry=0;
 const hint=touch.matches?'Drag Fire to aim':'Aim and hold left click';
 flag(practice?(touch.matches?'Tap a weapon · Drag Fire':'All guns unlocked · Keys 1–5'):hint,3.5);
 tone(330,220,.052,745);paintGuns();draw();hud();frame=requestAnimationFrame(loop)
}
el('practice').onclick=()=>start(false,true);
el('start').onclick=()=>start();
if(Rooms.enabled){
 el('start').textContent='Play solo';el('friends').hidden=false;el('friends').onclick=friends
}
function friends(){
 Rooms.leave();online=false;
 modal('network','Multiplayer','Play with friends','Create room',()=>connectRoom(true),'Join by code',join);
 el('networkCopy').textContent='Create a '+n+'-player room or join a friend. Bots fill empty places when the host starts.';
 el('roomStatus').textContent='';el('roomCode').hidden=true
}
function join(){
 modal('network','Multiplayer','Join a room','Join room',()=>connectRoom(false),'Create instead',friends);
 el('networkCopy').textContent='Enter the six characters shown on the host’s screen.';
 el('roomStatus').textContent='';el('roomCode').value='';el('roomCode').hidden=false;el('roomCode').focus()
}
el('roomCode').addEventListener('keydown',e=>{if(e.code==='Enter'&&!el('primary').disabled)el('primary').click()});
function connectRoom(create){
 const code=el('roomCode').value.trim().toUpperCase();
 if(!create&&!/^[A-Z0-9]{6}$/.test(code)){el('roomStatus').textContent='Enter all six characters.';return}
 audioSetup();el('roomStatus').textContent='';el('primary').disabled=true;el('primary').textContent='Connecting…';
 Rooms.open({create,n,code},packet,msg=>{
   if(online){record(true);online=false;cancelAnimationFrame(frame)}
   if(create)friends();else join();el('roomStatus').textContent=msg
 })
}
function roomKeys(){
 if(!online)return;
 const val=new Set(held.values());
 Rooms.send({aim:sight?.angle,move:Number(val.has('right'))-Number(val.has('left')),fire:val.has('fire'),...pulse});pulse={}
}
function packet(msg){
 if(msg.kind==='lobby'){
   choose(msg.n);
   modal('network','Room code',msg.code,msg.host?'Start match':'Waiting for host',async()=>{
     audioSetup();el('primary').disabled=true;
     try{await Rooms.start()}catch(e){el('roomStatus').textContent=e.message;el('primary').disabled=false}
   },'Copy code',async()=>{
     try{await navigator.clipboard.writeText(msg.code);el('alt').textContent='Copied'}
     catch{el('roomStatus').textContent='Select the room code above to copy.'}
   });
   el('networkCopy').textContent=msg.count+' of '+msg.n+' connected. '+(msg.host?'Share this code with friends. Bots fill empty places when you start.':'The host starts the match.');
   el('roomCode').hidden=true;el('roomStatus').textContent='';el('primary').disabled=!msg.host;return
 }
 if(msg.kind!=='frame')return;
 if(!online){
   online=true;g=msg;n=g.n;events.clear();recorded=false;clearInput();
   screen.inert=false;menu.inert=false;menu.hidden=true;screen.hidden=false;dialog.hidden=true;state='playing';
   paintGuns();roomKeys();flag(g.humans+' connected · '+(n-g.humans)+' bots',2.8);tone(330,225,.05,745)
 }else{
   msg.events=[...g.events.filter(e=>msg.t-e.t<.75),...msg.events];g=msg
 }
 draw();hud();
 if(g.over||g.people[0].dead)finish();else if(state==='overview')renderMap()
}
window.addEventListener('pagehide',()=>{if(online||state==='network'){if(online)record(true);home()}});
function pause(){
 if(state!=='playing')return;
 cancelAnimationFrame(frame);
 if(online){
  modal('paused','Live match','Still playing','Resume',resume,'Ring map',()=>{state='playing';toggleMap()});
  roomKeys();el('heading').insertAdjacentHTML('afterend','<div id="pauseHint"><p>The match continues while this menu is open. Returning to the main menu gives your place to a bot.</p></div>');return
 }
 modal('paused',g.practice?'Practice range':'Match paused · '+mm(g.t),'Paused','Resume',resume,'Restart',()=>{record(true);start(false,g.practice)});
 el('heading').insertAdjacentHTML('afterend','<div id="pauseHint"><p>'+(touch.matches?'Drag Fire to aim or press a point on the arena. Tap a weapon to equip it.':'Point to aim and hold left click to fire. Press E at a crate, 1–5 to equip, Q to switch and R to reload.')+'</p></div>')
}
function resume(){
 if(state!=='paused'&&state!=='overview')return;
 el('pauseHint')?.remove();clearInput();state='playing';screen.inert=false;menu.inert=false;dialog.hidden=true;prev=performance.now();if(!online)frame=requestAnimationFrame(loop)
}
function renderMap(){
 Print.map(el('world'),g,true);
 const p=g.people[0],remain=Math.max(0,Math.floor(Ring.left(g,p.s)));
 el('where').textContent=Ring.lane[p.layer+1]+' · '+(g.practice?'Practice range':g.open?remain+' m to nearest edge':'Split in '+Math.ceil(g.wait-g.t)+'s')
}
function toggleMap(){
 if(state==='overview'){resume();return}
 if(state!=='playing')return;
 cancelAnimationFrame(frame);
 modal('overview',online?'Match in progress':'Match paused · '+mm(g.t),'Ring map','Resume',resume);roomKeys();
 renderMap()
}
el('map').onclick=toggleMap;
el('pause').onclick=pause;
el('dialog').addEventListener('click',()=>{if(state!=='paused')el('pauseHint')?.remove()});
function loop(t){
 if(state!=='playing')return;
 carry+=Math.max(0,Math.min(.25,(t-prev)/1000));prev=t;
 const val=new Set(held.values());
 const hold={move:Number(val.has('right'))-Number(val.has('left')),fire:val.has('fire'),aim:sight?.angle};
 while(carry>=1/60){
   Ring.step(g,{...hold,...pulse,fire:hold.fire||pulse.shot},1/60);pulse={};
   carry-=1/60;if(g.over||g.people[0].dead)break;
 }
 draw();hud();if(g.over||g.people[0].dead)finish();else frame=requestAnimationFrame(loop)
}
function press(k,v){
 if(state!=='playing'||held.has(k))return;
 held.set(k,v);
 if(v==='jump'||v==='use')pulse[v]=true;
 if(v==='fire')pulse.shot=true;
 if(v==='up'||v==='down'){pulse.cancel=false;pulse.layer=v==='up'?1:-1}
 if(v==='left'||v==='right')pulse.cancel=true;
 roomKeys();for(const b of pad)if(b.dataset.key===v)b.classList.add('active')
}
function release(k){if(held.delete(k))roomKeys();const keys=new Set(held.values());for(const b of pad)b.classList.toggle('active',keys.has(b.dataset.key))}
const bindings={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',Space:'jump',KeyJ:'fire',KeyF:'fire',KeyE:'use'};
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(state==='network'&&e.code!=='Escape')return;
 if(e.code==='KeyM'&&!e.repeat){toggleMap();return}
 if(e.code==='Escape'||e.code==='KeyP'){
   if(e.repeat)return;
   if(state==='paused'||state==='overview')resume();else if(state==='playing')pause();else home();
   return
 }
 if(state==='playing'&&!e.repeat){
   if(/^Digit[1-5]$/.test(e.code))action('slot',Number(e.code.slice(-1))-1);
   if(e.code==='KeyQ')action('cycle',1);
   if(e.code==='KeyR')action('reload')
 }
 if(state==='playing'&&bindings[e.code]){e.preventDefault();if(!e.repeat)press(e.code,bindings[e.code])}
});
window.addEventListener('keyup',e=>release(e.code));
view.addEventListener('wheel',e=>{
 if(state==='playing'&&e.deltaY){e.preventDefault();action('cycle',Math.sign(e.deltaY))}
},{passive:false});
view.addEventListener('pointermove',e=>{
 if(state==='playing'&&(e.pointerType!=='touch'||held.has(e.pointerId)))aimAt(e)
});
el('fire').addEventListener('pointermove',e=>{
 if(!stick||stick.id!==e.pointerId||state!=='playing')return;
 if(Math.hypot(e.clientX-stick.x,e.clientY-stick.y)<6)return;
 aimAt(e,true);
 clearTimeout(stick.timer);press(stick.id,'fire')
});
for(const b of [...pad,view]){
 b.addEventListener('pointerdown',e=>{
   if(e.button!==0||state!=='playing')return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
   if(b===view)aimAt(e);
   if(b===el('fire')){
     if(stick)return;
     // Give a thumb a moment to establish direction before spending the first round.
     if(!sight)sight={angle:g.people[0].aim||0,dist:118};
     const id=e.pointerId;
     stick={id,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{if(stick?.id===id)press(id,'fire')},155)};
     return
   }
   press(e.pointerId,b.dataset.key||'fire')
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{
   if(stick?.id===e.pointerId){
     clearTimeout(stick.timer);
     if(type==='pointerup'&&!held.has(e.pointerId))action('shot');
     stick=null
   }
   release(e.pointerId)
 });
 b.addEventListener('contextmenu',e=>e.preventDefault())
}
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',()=>{if(!menu.hidden)Print.emblem(el('mark'));else if(g){clearAim();paintGuns();draw();Print.map(el('radar'),g);if(state==='overview')renderMap()}});
Print.emblem(el('mark'));
})();
