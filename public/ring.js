/* Last Arc | shared browser and match-server simulation. Positions s are lengths on the ground circle, z is height. */
'use strict';
const Ring = (()=>{
const tau=2*Math.PI,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=(x,L)=>((x%L)+L)%L;
const lane=['Tunnel','Street','Skyrail'];
const guns=[{name:'Carbine',dmg:12,rate:.155,rounds:20,range:23,reload:1.35},{name:'Burst rifle',dmg:14,rate:.117,rounds:24,range:25,reload:1.55}];
function random(seed){let s=seed|0;return ()=>{s=Math.imul(1664525,s)+1013904223|0;return (s>>>0)/4294967296}}
function score(){
 return {dmg:0,kills:0,route:[0,0,0],switches:0,shots:0,hit:0,contact:null,place:null,cause:'',loot:0}
}
function start(n,seed=448,autoplay=false){
 const rng=random(seed),L=n*50,R=L/tau,duration=n===12?165:420,wait=n===12?26:58;
 const g={n,seed,rng,R,L,duration,wait,t:0,limit:L/2,shift:0,open:false,final:false,alive:n,over:false,events:[],people:[],items:[],autoplay,phase:0,tick:0,
  stats:score()};
 // Pairings put an encounter within reach while reserving quieter gaps.
 const offset=(n+(rng()>.5?-1:1)*(2+Math.floor(rng()*(n*.76)))+.5)*25;
 for(let i=0;i<n;i++){
  const s=wrap(offset+100*Math.floor(i/2)+(i%2?29:0)+(i?8*(rng()-.5):0),L)-L/2;
  const layer=i<2?0:(rng()<.4?0:rng()<.5?-1:1);
  const p={id:i,stats:i===0?g.stats:score(),s,z:layer*8,layer,move:0,pace:0,jump:0,vz:0,dir:i%2?-1:1,life:100,gun:0,ammo:20,cd:0,load:0,boost:0,hit:0,dead:false,kills:0,
   bot:i!==0||autoplay,intent:0,going:0,door:0,climb:0,think:0,explore:rng()*4+2,run:rng()>.5?1:-1,target:null,brave:rng(),burst:0,delay:0,flash:0,weaponAngle:0};
  g.people.push(p)
 }
 for(let i=0;i<L/25;i++){
  const layer=i%3-1;
  g.items.push({s:i*25+6.25-L/2,l:layer,type:i%2,ready:0});
  if(i%2===0)g.items.push({s:i*25-6.25-L/2,l:0,type:i%4===0?1:0,ready:0})
 }
 // Keep the opening tutorial pickup clear of the ordinary loot grid.
 g.items.push({s:g.people[0].s+4.4,l:0,type:1,ready:0});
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
function select(g,p){
 let best=Infinity,ans=null,range=guns[p.gun].range;
 for(const t of g.people){
  if(t===p||t.dead)continue;
  const d=diff(g,t.s,p.s);
  if(Math.abs(d)>range+2)continue;
  // Tunnel walls are opaque until the two floors break apart in the final arena.
  if(!g.final&&((p.z<-3.4)!==(t.z<-3.4)))continue;
  let a=d/g.R,r=g.R+t.z+.95;
  const x=Math.sin(a)*r,y=g.R+p.z+.95-Math.cos(a)*r;
  const dist=Math.hypot(x,y);
  if(dist>range||dist>=best)continue;
  if(!g.final&&p.z>=-3.4&&Math.min(t.z,p.z)>=0){
   // Check the midpoint of the ray against the round horizon.
   if(Math.hypot(x*.5,g.R+p.z+.95-y*.5)<g.R-.05)continue
  }
  best=dist;ans={target:t,dist,d,x,y}
 }
 return ans
}
function event(g,type,o={}){g.events.push({type,t:g.t,...o})}
function eliminate(g,p,cause,killer){
 if(p.dead)return;
 p.life=0;p.dead=true;
 p.stats.place=g.alive;p.stats.cause=killer&&!killer.bot?'Duel':cause;p.stats.time=g.t;
 if(killer){killer.kills++;killer.stats.kills++;if(!killer.bot)event(g,'kill',{by:killer.id})}
 event(g,'out',{s:p.s,z:p.z});
 g.alive--;
}
function shoot(g,p,aim){
 const gun=guns[p.gun];p.cd=gun.rate;p.flash=.075;p.ammo--;
 if(p.ammo===0)p.load=gun.reload;
 p.stats.shots++;
 let hit=false;
 if(aim&&aim.dist>.05){p.dir=aim.x<0?-1:1;p.weaponAngle=Math.atan2(aim.y,Math.abs(aim.x))}
 if(aim&&(g.t>2||!p.bot)){
  const q=aim.target;
  const acc=p.bot?.36-.125*aim.dist/gun.range+.14*p.brave:.96-.12*aim.dist/gun.range;
  hit=g.rng()<acc;
  if(hit){
   const dmg=(p.bot?(q.bot?(g.n===12?2.55:1.67)+Math.pow(g.t/g.duration,2)*5:(q.jump>0?3:g.t<12?4:7)):gun.dmg)*(p.gun===1&&p.bot?1.15:1);
   p.stats.hit++;p.stats.dmg+=Math.min(q.life,dmg);
   q.life-=dmg;q.hit=.18;
   if(q.life<=0)eliminate(g,q,'Crossfire',p)
  }
 }
 if(g.multi||!p.bot||Math.abs(diff(g,p.s,g.people[0].s))<40){
  event(g,'shot',{s:p.s,z:p.z,dir:p.dir,dx:aim?aim.x:p.dir*gun.range,dy:aim?aim.y+(hit?0:1.9):0,by:p.id,hit})
 }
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
  p.intent=Math.abs(d)<6?(p.brave>.5?0:-Math.sign(d)):Math.sign(d);
  if(near.bot&&Math.abs(d)<19&&!g.final&&p.life<74&&(g.t+p.id*4)%13<6)p.intent=-Math.sign(d);
  if(!p.climb&&near.layer!==p.layer&&(!g.final||g.rng()<.04)&&g.rng()<.26)change(g,p,Math.sign(near.layer-p.layer));
  if(Math.abs(d)<18&&g.rng()<.085&&p.layer!==-1&&p.jump===0)p.vz=7.5
 }else{
  if(p.explore<=0){p.run=near&&g.rng()<.68?Math.sign(d):-p.run;p.explore=2+g.rng()*6;if(g.rng()<.33)change(g,p,p.layer?-p.layer:g.rng()<.5?-1:1)}
  p.intent=p.run
 }
 if(g.final&&margin<3)p.intent=Math.sign(g.shift-p.s);
}
function step(g,input={},dt=1/60){
 if(g.over)return;
 if(g.tick===0)bounds(g);
 g.dt=dt;g.t+=dt;g.tick++;bounds(g);
 while(g.events.length&&g.t-g.events[0].t>1.2)g.events.shift();
 
 for(const p of g.people){
  if(p.dead)continue;
  if(g.alive===1)break;
  p.stats.route[p.layer+1]+=dt;
  p.cd-=dt;p.think-=dt;p.explore-=dt;p.flash-=dt;p.hit-=dt;
  if(p.load>0){p.load-=dt;if(p.load<=0){p.ammo=guns[p.gun].rounds;p.load=0}}
  if(p.boost>0){p.boost-=dt;if(p.boost<=0){p.gun=0;p.ammo=Math.min(20,p.ammo)}}
  if(p.bot)decide(g,p);
  else{
   const keys=input.players?input.players[p.id]||{}:input;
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
   const speed=p.bot?(g.open&&left(g,p.s)<25?7.7:4.1+p.brave*2.45):8;
   p.move=p.intent*speed;p.pace+=Math.abs(p.move)*dt*2.8;
   if(p.move)p.dir=Math.sign(p.move);
   p.vz-=24*dt;p.jump+=p.vz*dt;
   if(p.jump<=0){p.jump=0;p.vz=0}
   p.z=p.layer*8+p.jump;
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
    if(item.type===1){
     if(p.boost>8)continue;
     p.gun=1;p.boost=25;p.ammo=24;p.load=0
    }else{
     if(p.life>=94)continue;
     p.life=Math.min(100,p.life+36)
    }
    item.ready=g.t+33;
    if(!p.bot){p.stats.loot++;event(g,'loot',{by:p.id,name:item.type?'Burst rifle  +25s':'Med kit  +36'})}
   }
  }
 }
 // Soft separation prevents stacked silhouettes on a shared ladder exit.
 for(let i=1;i<g.people.length;i++){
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
  if(p.dead||g.alive===1)continue;
  const aim=select(g,p);
  if(aim&&p.stats.contact===null)p.stats.contact=g.t;
  if(aim){p.dir=aim.x<0?-1:1;p.weaponAngle=Math.atan2(aim.y,Math.abs(aim.x))}
  else p.weaponAngle=-.08;
  if(p.bot){
   if(!aim){p.target=null;continue}
   if(p.target!==aim.target.id){p.target=aim.target.id;p.delay=.4+g.rng()*.8;p.burst=4+Math.floor(g.rng()*5)}
   p.delay-=dt;if(p.delay>0)continue;
  }else if(!(input.players?input.players[p.id]?.fire:input.fire))continue;
  if(p.cd<=0&&p.load<=0&&p.ammo&&(!p.bot||g.t>1.2)){
   shoot(g,p,aim);
   if(p.bot&&--p.burst===0){p.delay=.48+g.rng()*1.1;p.burst=3+Math.floor(g.rng()*6)}
  }
 }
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
return {start,step,bounds,select,xy,diff,left,wrap,clamp,random,guns,lane}
})();
if(typeof module!=='undefined')module.exports=Ring;
