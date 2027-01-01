/* Last Arc | shared browser and match-server simulation. Positions s are lengths on the ground circle, z is height. */
'use strict';
const Ring = (()=>{
const tau=2*Math.PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=(x,L)=>((x%L)+L)%L;
const lane=['Tunnel','Street','Skyrail'];
const combat=(typeof module==='undefined'?createCombat:require('./combat.js'))({diff,event,eliminate,maxLife});
const {guns,select,trace,point,shoot,nearestCrate}=combat;
function random(seed){let s=seed|0;return ()=>{s=Math.imul(1664525,s)+1013904223|0;return (s>>>0)/4294967296}}
function score(){
 return {dmg:0,kills:0,route:[0,0,0],switches:0,shots:0,hit:0,contact:null,place:null,cause:'',loot:0,crates:0,robots:0}
}
function start(n,seed=448,autoplay=false){
 const rng=random(seed),L=n*50,R=L/tau,duration=n===12?165:420,wait=n===12?26:58;
 const g={n,seed,rng,R,L,duration,wait,t:0,limit:L/2,shift:0,open:false,final:false,alive:n,over:false,events:[],people:[],items:[],crates:[],autoplay,tick:0,
  stats:score()};
 // Pairings put an encounter within reach while reserving quieter gaps.
 const offset=(n+(rng()>.5?-1:1)*(2+Math.floor(rng()*(n*.76)))+.5)*25;
 for(let i=0;i<n;i++){
  const s=wrap(offset+100*Math.floor(i/2)+(i%2?29:0)+(i?8*(rng()-.5):0),L)-L/2;
  const layer=i<2?0:(rng()<.4?0:rng()<.5?-1:1);
  const p={id:i,stats:i===0?g.stats:score(),s,z:layer*8,layer,move:0,pace:0,jump:0,vz:0,dir:i%2?-1:1,life:100,shield:0,aim:i%2?Math.PI:0,robot:null,hit:0,dead:false,kills:0,
   bot:i!==0||autoplay,intent:0,going:0,door:0,climb:0,think:0,explore:rng()*4+2,run:rng()>.5?1:-1,target:null,brave:rng(),burst:0,delay:0,flash:0,weaponAngle:0};
  // Robot opponents occupy normal slots. The server resets any slot taken by a human.
  if(i%4===1)p.robot='walker';
  if(i%4===2)p.robot='drone';
  p.life=maxLife(p);
  combat.arm(p,p.robot==='drone'?2:p.robot==='walker'?4:0);
  g.people.push(p)
 }
 // One street crate per ladder span, with alternating upper and lower caches.
 const loot=random(seed^92377);
 for(let i=0;i<L/25;i++){
   const s=i*25-L/2;
   for(const l of [0,i%2===0?1:-1]){
     const gun=2+Math.floor(loot()*3);
     g.crates.push({s:s+(l?7.5:14.85),l,gun,shield:l!==-1,opened:null})
   }
   g.items.push({s:s+4.1,l:i%3-1,type:0,ready:0})
 }
 bounds(g);
 return g
}
function maxLife(p){return p.robot==='walker'?125:p.robot==='drone'?66:100}
function human(p){
 p.bot=false;p.robot=null;p.life=100;p.shield=0;
 combat.arm(p)
}
function practice(){
 const g=start(12,753);
 g.practice=true;
 const hero=g.people[0];hero.s=12.5;hero.dir=1;
 combat.arm(hero,0,true);
 const sample=g.people[1];g.people=[hero];
 for(let i=-12;i<12;i++){
   for(const l of [0,i%2?1:-1]){
     // Keep the first two targets within thumb reach on portrait displays.
     const s=l?(i===1?18.75:i*25+8):i===0?5.55:i===1?19.55:i*25+1;
     const q={...sample,id:g.people.length,s,z:l*8,layer:l,robot:(i+l)%2?'walker':'drone',stats:score(),dir:s>12.5?-1:1};
     q.life=maxLife(q);combat.arm(q);g.people.push(q)
   }
 }
 g.alive=g.people.length;
 return g
}
// The opening fracture is opposite s=0. As it widens, the two edges advance at different rates.
function bounds(g){
 const f=clamp((g.t-g.wait)/(g.duration-g.wait-3),0,1);
 g.open=f>0;
 const goal=2.2+(g.L/2-2.2)*Math.pow(1-f,1.28);
 if(g.open&&g.limit>Math.max(60,g.alive*29))g.limit=Math.min(goal,g.limit-5.1*(g.dt||0));
 else if(g.open&&g.limit<goal)g.limit=Math.min(goal,g.limit-(g.n===12?1.6:2.8)*(g.dt||0));
 else g.limit=Math.min(goal,g.limit);
 if(g.open)g.limit=Math.max(2.2,g.limit);
 const u=1-g.limit/(g.L/2);g.shift=Math.sin(Math.PI*u)*(1-u)*g.L*.057*Math.sin(g.seed);
 g.low=g.shift-g.limit;g.high=g.shift+g.limit;
 g.final=g.limit<=58
}
function diff(g,x,y){return g.open?x-y:wrap(x-y+g.L/2,g.L)-g.L/2}
function left(g,s){return g.limit-Math.abs(s-g.shift)}
function xy(g,p){const a=p.s/g.R,r=g.R+p.z+.95;return {x:r*Math.sin(a),y:-r*Math.cos(a)}}
function event(g,type,o={}){g.events.push({type,t:g.t,...o})}
function eliminate(g,p,cause,killer){
 if(p.dead)return;
 p.life=0;p.dead=true;
 p.stats.place=g.alive;p.stats.cause=killer&&!killer.bot?'Duel':cause;p.stats.time=g.t;
 if(killer){killer.kills++;killer.stats.kills++;if(!killer.bot)event(g,'kill',{by:killer.id})}
 if(p.robot){
   if(killer)killer.stats.robots++;
   if(!g.practice)g.items.push({s:p.s,l:p.layer,type:p.robot==='walker'?1:0,ready:g.t+.26,expires:g.t+24})
 }
 if(g.practice)p.returnAt=g.t+1.35;
 event(g,'out',{s:p.s,z:p.z,robot:p.robot});
 g.alive--;
}
function change(g,p,d){
 if(p.climb||p.going||d===0||p.layer+d>1||p.layer+d< -1)return;
 let shaft=Math.round(p.s/25)*25;
 if(g.open){
  const min=Math.ceil((g.low+1)/25)*25,max=Math.floor((g.high-1)/25)*25;
  if(min>max)return;
  shaft=clamp(shaft,min,max)
 }
 p.going=d;p.door=g.open?shaft:wrap(shaft+g.L/2,g.L)-g.L/2
}
function decide(g,p){
 const margin=left(g,p.s),press=g.open&&margin<Math.min(g.limit*.76,8+p.brave*11);
 if(p.think>0&&!press)return;
 p.think=.18+g.rng()*.14;
 let near=null,d=0,best=Infinity;
 for(const q of g.people){
  if(q.dead||q===p)continue;
  const ds=diff(g,q.s,p.s),b=Math.abs(ds)+(q.layer===p.layer?0:15);
  if(b<best){near=q;best=b;d=ds}
 }
 if(press){
  p.intent=Math.sign(g.shift-p.s);p.going=0;
 }else if(near&&(best<58||g.final)){
  const stop=p.robot==='drone'?10:p.robot==='walker'?7:5;
  p.intent=Math.abs(d)<stop?(p.robot==='walker'||Math.abs(d)>stop-2?0:-Math.sign(d)):Math.sign(d);
  if(near.bot&&Math.abs(d)<19&&!g.final&&p.life<74&&(g.t+p.id*4)%13<6)p.intent=-Math.sign(d);
  if(!p.climb&&near.layer!==p.layer&&(!g.final||g.rng()<.04)&&g.rng()<.26)change(g,p,Math.sign(near.layer-p.layer));
  if(!p.robot&&Math.abs(d)<18&&g.rng()<.085&&p.layer!==-1&&p.jump===0)p.vz=7.5
 }else{
  if(p.explore<=0){p.run=near&&g.rng()<.68?Math.sign(d):-p.run;p.explore=2+g.rng()*6;if(g.rng()<.33)change(g,p,p.layer?-p.layer:g.rng()<.5?-1:1)}
  p.intent=p.run
 }
 if(g.final&&margin<3)p.intent=Math.sign(g.shift-p.s);
}
function step(g,input={},dt=1/60){
 if(g.over)return;
 if(g.tick===0)bounds(g);
 g.dt=dt;g.t+=dt;g.tick++;
 if(!g.practice)bounds(g);
 if(g.tick%30===0)g.items=g.items.filter(it=>!it.expires||it.expires>g.t);
 const idle={};
 const keysFor=p=>p.bot?idle:input.players?input.players[p.id]||idle:p.id===0?input:idle;
 while(g.events.length&&g.t-g.events[0].t>1.2)g.events.shift();

 for(const p of g.people){
  if(g.practice&&p.bot){
    if(p.dead&&g.t>=p.returnAt){p.life=maxLife(p);p.dead=false;g.alive++}
    p.z=8*p.layer+(p.robot==='drone'?1.65+.8*Math.sin(g.t*2.1+p.id):0);
    p.hit-=dt;continue
  }
  if(p.dead)continue;
  if(!g.practice&&g.alive===1)break;
  p.stats.route[p.layer+1]+=dt;
  const keys=keysFor(p);
  p.think-=dt;p.explore-=dt;p.flash-=dt;p.hit-=dt;
  combat.tickWeapon(p,keys,dt);
  if(p.bot)decide(g,p);
  else{
   if(keys.use)combat.openCrate(g,p);
   p.intent=keys.move||0;
   if(keys.layer){if(p.going)p.going=0;change(g,p,keys.layer)}
   if(keys.cancel)p.going=0;
   if(keys.jump&&p.jump<=0&&!p.climb){p.vz=p.layer<0?7.5:10.8;event(g,'leap',{by:p.id})}
  }
  if(p.going&&!p.climb){
   if(!g.open&&Math.abs(p.door)===g.L/2)p.door=Math.sign(p.s||1)*g.L/2;
   const ds=diff(g,p.door,p.s);
   if(g.open&&left(g,p.door)<.7)p.going=0;
   else if(Math.abs(ds)<.26&&p.jump===0){
    p.s=p.door;p.climb=p.going;p.going=0;
    if(!p.bot)event(g,'lift',{by:p.id})
   }else p.intent=Math.abs(ds)<.23?0:Math.sign(ds)
  }
  if(p.climb){
   const zz=(p.layer+p.climb)*8;
   p.z+=p.climb*dt*13;p.move=0;p.jump=0;p.vz=0;
   if((zz-p.z)*p.climb<=0){
    p.z=zz;p.layer+=p.climb;p.climb=0;
    p.stats.switches++
   }
  }else{
   const speed=p.bot?(g.open&&left(g,p.s)<25?7.7:p.robot==='walker'?3.5:p.robot==='drone'?6.45:4.1+p.brave*2.45):8;
   p.move=p.intent*speed;p.pace+=Math.abs(p.move)*dt*2.8;
   if(p.move)p.dir=Math.sign(p.move);
   p.vz-=24*dt;p.jump+=p.vz*dt;
   if(p.jump<=0){p.jump=0;p.vz=0}
   p.z=p.layer*8+p.jump;
   if(p.robot==='drone')p.z+=1.25+.66*Math.sin(g.t*2.4+p.id*3.7);
   p.s+=p.move*dt*g.R/(g.R+p.z);
   if(!g.open)p.s=wrap(p.s+g.L/2,g.L)-g.L/2;
  }
  if(g.open&&left(g,p.s)<0){
   p.life-=dt*(g.final?120:28);p.hit=.1;
   if(p.life<=0||left(g,p.s)<-12){eliminate(g,p,'Fracture');continue}
  }
  if(g.tick%5===0){
   for(const item of g.items){
    if(item.ready>g.t||item.l!==p.layer||Math.abs(diff(g,item.s,p.s))>1.4)continue;
    const count=combat.supply(p,item.type===1);
    if(!count)continue;
    if(item.expires)item.expires=g.t;
    item.ready=g.t+33;
    if(!p.bot){
     p.stats.loot++;
     event(g,'loot',{by:p.id,name:'+'+count+(item.type===1?' shield':' HP')})
    }
   }
  }
 }
 // Soft separation prevents stacked silhouettes on a shared ladder exit.
 if(!g.practice)for(let i=1;i<g.people.length;i++){
  const p=g.people[i];if(p.dead||p.climb)continue;
  for(let j=0;j<i;j++){
   const q=g.people[j];if(q.dead||q.climb||Math.abs(p.z-q.z)>.8)continue;
   const dx=diff(g,p.s,q.s);
   if(Math.abs(dx)<1.25&&!p.going){
    p.s+=(dx<0?-1:1)*(1.25-Math.abs(dx));
    if(!g.open)p.s=wrap(p.s+g.L/2,g.L)-g.L/2;
   }
  }
 }
 for(const p of g.people){
  if(p.dead||(!g.practice&&g.alive===1)||(g.practice&&p.bot))continue;
  const keys=keysFor(p);
  if(p.bot){
    const aim=select(g,p);
    if(!aim){
      p.target=null;p.volley=0;p.weaponAngle=-.08;p.warning=0;
      continue
    }
    point(p,Math.atan2(aim.y,aim.x));
    if(p.target!==aim.target.id){
      p.target=aim.target.id;p.delay=.72+g.rng()*.65;p.burst=p.robot==='walker'?3:5+Math.floor(g.rng()*4)
    }
    p.delay-=dt;
    p.warning=p.delay>0&&p.delay<.55?1-p.delay/.55:0;
    if(p.delay>0||g.t<2)continue
  }else{
    if(Number.isFinite(keys.aim))point(p,keys.aim);
    else if(p.move)point(p,p.move<0?Math.PI:0);
    if(p.stats.contact===null&&select(g,p))p.stats.contact=g.t;
    if(keys.shot)p.bufferUntil=g.t+.135;
    if(!keys.fire&&!p.volley&&!(p.bufferUntil>=g.t))continue
  }
  if(p.cd<=0&&p.load<=0&&p.ammo){
    shoot(g,p);p.bufferUntil=0;
    if(p.bot&&--p.burst===0){
      p.delay=(p.robot==='walker'?1.42:.65)+g.rng()*.85;
      p.burst=p.robot==='walker'?3:5+Math.floor(g.rng()*4)
    }
  }
 }
 if(g.practice)return;
 if((g.t>=g.duration||g.limit<=2.201)&&g.alive>1){
  const rank=g.people.filter(p=>!p.dead).sort((x,y)=>Math.abs(y.s-g.shift)-Math.abs(x.s-g.shift)||x.life-y.life);
  for(let j=0;j<rank.length-1;j++)eliminate(g,rank[j],'Final fracture')
 }
 if(g.alive===1){
  g.over=true;
  const winner=g.people.find(p=>!p.dead);
  if(winner){winner.stats.cause='Last survivor';winner.stats.time=g.t;winner.stats.place=1}
 }
}
return {start,practice,human,maxLife,step,bounds,select,trace,nearestCrate,xy,diff,left,wrap,clamp,random,guns,lane}
})();
if(typeof module!=='undefined')module.exports=Ring;
