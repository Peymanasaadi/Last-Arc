/* Shared by the local game and the authoritative match server.
 * Screen center is the shooter's chest. Angles increase clockwise in this local frame. */
'use strict';
function createCombat({diff,event,eliminate,maxLife}){
 const guns=[
   {name:'Carbine',  color:'#244bff', rounds:22, damage:16, rate:.16,range:27,reload:1.25,sound:155},
   {name:'Shotgun',  color:'#cf6407', rounds: 6, damage:12, rate:.72,range:14,reload:1.65,sound: 83,pellets:7,spread:.205},
   {name:'SMG',      color:'#008367', rounds:36, damage: 9, rate:.08,range:19,reload:1.06,sound:225},
   {name:'Rail rifle',color:'#8233cc',rounds: 5, damage:68, rate:.88,range:41,reload:1.85,sound:710},
   {name:'Burst rifle',color:'#bc326a',rounds:24,damage:17,rate:.44,range:31,reload:1.38,sound:310,burst:3}
 ];
 function arm(p,gun=0,practice=false){
   p.mag=guns.map((w,i)=>practice||i<2||i===gun?w.rounds:-1);
   p.gun=gun;p.ammo=p.mag[gun];p.load=p.volley=p.cd=0;
 }
 function equip(p,id){
   if(!Number.isInteger(id)||id<0||id>=guns.length||p.mag[id]<0||id===p.gun)return false;
   p.mag[p.gun]=p.ammo;p.gun=id;p.ammo=p.mag[id];
   p.load=p.ammo?0:guns[id].reload;p.volley=0;
   p.cd=Math.max(p.cd,.105);
   return true
 }
 function tickWeapon(p,input,dt){
   p.cd-=dt;
   if(p.load>0){
     p.load=Math.max(0,p.load-dt);
     if(!p.load)p.mag[p.gun]=p.ammo=guns[p.gun].rounds
   }
   if(input.cycle){
     const step=input.cycle<0?-1:1;
     for(let i=1;i<guns.length;i++)if(equip(p,(p.gun+step*i+guns.length)%guns.length))break
   }else if(input.slot!=null)equip(p,input.slot);
   if(input.reload&&!p.load&&p.ammo<guns[p.gun].rounds){p.load=guns[p.gun].reload;p.volley=0}
 }
 function nearestCrate(g,p){
   if(p.climb||p.jump>.55||p.dead)return null;
   let best=null,dist=2.85;
   for(const box of g.crates){
     if(box.l!==p.layer||box.opened!=null||(g.open&&(box.s<g.low||box.s>g.high)))continue;
     const d=Math.abs(diff(g,box.s,p.s));
     if(d<dist){best=box;dist=d}
   }
   return best
 }
 function supply(p,shield){
   const change=shield?Math.min(30,50-p.shield):Math.min(36,maxLife(p)-p.life);
   if(shield)p.shield+=change;else p.life+=change;
   return Math.ceil(change)
 }
 function openCrate(g,p){
   const box=nearestCrate(g,p);
   if(!box)return false;
   box.opened=g.t;
   const id=box.gun;
   const unlocked=p.mag[id]<0;
   p.mag[id]=guns[id].rounds;
   if(unlocked)equip(p,id);
   if(id===p.gun){p.ammo=p.mag[id];p.load=0}
   const count=supply(p,box.shield);
   const reward=guns[id].name+(unlocked?'':' reload')+(count?'  +'+count+(box.shield?' shield':' HP'):'');
   p.stats.crates++;p.stats.loot++;
   event(g,'loot',{by:p.id,name:reward,gun:id});
   return true
 }
 // Distance along a unit ray to a disk. The near root also handles grazing hits.
 function disk(x,y,dx,dy,r){
   const f=x*dx+y*dy,side=x*dy-y*dx,disc=r*r-side*side;
   if(disc<0)return Infinity;
   const half=Math.sqrt(disc);
   return f+half<0?Infinity:Math.max(0,f-half)
 }
 // Clip a ray to the curved road or tunnel wall, including uphill shots across the horizon.
 function wall(g,p,dy,range){
   const r=g.R+p.z+.95;
   const underground=p.z< -3.4;
   const floor=g.final||underground?g.R-8:g.R;
   if(r>floor&&dy>0){
     const h=r*r*(dy*dy-1)+floor*floor;
     if(h>=0)range=Math.min(range,r*dy-Math.sqrt(h))
   }
   if(!g.final&&underground&&r<g.R){
     const h=r*r*(dy*dy-1)+g.R*g.R;
     range=Math.min(range,r*dy+Math.sqrt(h))
   }
   return Math.max(0,range)
 }
 function visible(g,p,q){return g.final||((p.z< -3.4)===(q.z< -3.4))}
 function vector(g,p,q){
   const d=diff(g,q.s,p.s),a=d/g.R,r=g.R+q.z+.95;
   const sn=Math.sin(a),cs=Math.cos(a);
   return {x:sn*r,y:g.R+p.z+.95-cs*r,d,sn,cs}
 }
 function trace(g,p,angle,range=guns[p.gun].range){
   const dx=Math.cos(angle),dy=Math.sin(angle);
   let dist=wall(g,p,dy,range),target=null;
   for(const q of g.people){
     if(q===p||q.dead||!visible(g,p,q)||Math.abs(diff(g,q.s,p.s))>range*1.12+2)continue;
     const {x,y,sn,cs}=vector(g,p,q);
     // Local vertical offsets rotate with the target's feet, even on the far side of a seam.
     const circleAt=(h,r)=>disk(x+h*sn,y-h*cs,dx,dy,r);
     let hit;
     if(q.robot==='drone')hit=Math.min(circleAt(0,.59),disk(x+.55*cs,y+.55*sn,dx,dy,.29),disk(x-.55*cs,y-.55*sn,dx,dy,.29));
     else if(q.robot==='walker')hit=Math.min(circleAt(.32,.69),circleAt(-.42,.48));
     else hit=Math.min(circleAt(.65,.39),circleAt(.06,.42),circleAt(-.52,.39));
     if(hit<dist){target=q;dist=hit}
   }
   return {target,dist,x:dx*dist,y:dy*dist,blocked:!target&&dist<range-.001}
 }
 // Only AI uses target selection. A human's angle is never changed by nearby characters.
 function select(g,p){
   let ans=null,best=Math.min(guns[p.gun].range,p.bot?17:Infinity);
   for(const q of g.people){
     if(q===p||q.dead||!visible(g,p,q)||Math.abs(diff(g,q.s,p.s))>best*1.12+1)continue;
     const {x,y,d}=vector(g,p,q),dist=Math.hypot(x,y);
     if(dist>=best||wall(g,p,y/(dist||1),dist)<dist-.01)continue;
     best=dist;ans={target:q,x,y,d,dist}
   }
   return ans
 }
 function point(p,angle){
   p.aim=angle;
   p.dir=Math.cos(angle)<0?-1:1;
   p.weaponAngle=Math.atan2(Math.sin(angle),Math.abs(Math.cos(angle)))
 }
 function shoot(g,p){
   const w=guns[p.gun],count=w.pellets||1;
   if(w.burst&&!p.volley)p.volley=Math.min(w.burst,p.ammo);
   if(p.volley)p.volley--;
   p.cd=p.volley?.084:w.rate;p.flash=.075;p.ammo--;p.mag[p.gun]=p.ammo;
   if(!p.ammo)p.load=w.reload;
   p.stats.shots++;
   const contacts=new Map(),rays=[];
   // Robots miss by changing the ray itself. Human center shots always follow the pointer.
   const error=p.bot?(g.rng()-.5)*(p.robot==='walker'?.32:.45):0;
   for(let j=0;j<count;j++){
     const a=p.aim+error+(count>1?(2*j/(count-1)-1)*w.spread:0);
     const ray=trace(g,p,a);
     const q=ray.target;
     if(q){
       let damage=w.damage;
       if(p.bot){
         const scale=q.bot?(g.n===12?.21:.148)+.23*(g.t/g.duration)**2:q.jump>0?.21:g.t<12?.28:.43;
         damage=Math.max(1,Math.round(damage*scale))
       }
       contacts.set(q,(contacts.get(q)||0)+damage)
     }
     rays.push({dx:ray.x,dy:ray.y,hit:!!q,wall:ray.blocked})
   }
   if(contacts.size)p.stats.hit++;
   for(const [q,damage] of contacts){
     const blocked=Math.min(q.shield,damage),lost=Math.min(q.life,damage-blocked);
     q.shield-=blocked;q.life-=lost;q.hit=.18;p.stats.dmg+=lost+blocked;
     event(g,'impact',{by:p.id,s:q.s,z:q.z,amount:blocked+lost,shield:blocked>0});
     if(q.life<=0)eliminate(g,q,'Crossfire',p)
   }
   if(g.multi||!p.bot||Math.abs(diff(g,p.s,g.people[0].s))<55)
     event(g,'shot',{s:p.s,z:p.z,by:p.id,gun:p.gun,hit:!!contacts.size,rays})
 }
 return {guns,arm,equip,tickWeapon,nearestCrate,openCrate,supply,trace,select,point,shoot,vector}
}
if(typeof module!=='undefined')module.exports=createCombat;
