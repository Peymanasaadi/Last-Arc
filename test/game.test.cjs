'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Ring=require(fs.existsSync(path.join(__dirname,'../public'))?'../public/ring.js':'../dist/ring.js');
const advance=(g,seconds,input={})=>{for(let i=0;i<Math.round(seconds*60);i++)Ring.step(g,input)};
for(const n of [12,48]){
 test(n+' contenders and one survivor throughout complete automated rounds',()=>{
   for(const seed of [448,34667,201,1315]){
     const g=Ring.start(n,seed,true);
     assert.equal(g.people.length,n);
     assert.equal(g.L,50*n);
     let oldWidth=g.L,split=false;
     while(!g.over&&g.t<=g.duration+.02){
       Ring.step(g);
       assert.ok(g.limit*2<=oldWidth+.001);
       oldWidth=g.limit*2;
       if(g.open)split=true;
       if(!(g.tick%120)){
         assert.ok(g.people.every(p=>Number.isFinite(p.z)&&Number.isFinite(p.s)));
         assert.equal(g.alive,g.people.filter(p=>!p.dead).length)
       }
     }
     assert.equal(split,true);assert.equal(g.alive,1);assert.ok(g.over);
     assert.equal(new Set(g.people.map(p=>p.stats.place)).size,n)
   }
 })
}
test('The map wraps until the split. Afterwards the same ends are disconnected.',()=>{
 const g=Ring.start(12);Ring.bounds(g);
 assert.equal(Ring.diff(g,-299,299),2);g.t=g.wait+1;Ring.bounds(g);
 assert.equal(Ring.diff(g,-299,299),-598);
 assert.ok(g.open&&g.limit<300);
 g.t=g.duration-2;Ring.bounds(g);assert.ok(g.final&&g.limit<=2.21);
});
test('A jump returns to the street. Ladders connect and return from both adjacent levels.',()=>{
 const g=Ring.start(12,18),p=g.people[0];
 for(const bot of g.people)bot.bot=false;
 Ring.step(g,{jump:true});advance(g,.3);assert.ok(p.jump>1);advance(g,1);assert.equal(p.z,0);
 for(const layer of [1,-1,-1,1]){
   const was=p.layer;Ring.step(g,{layer});advance(g,2.65);
   assert.equal(p.layer,was+layer);assert.equal(p.z,p.layer*8)
 }
 assert.equal(g.stats.switches,4)
});
test('Occlusion, pickups, gun cooldowns and scoring',()=>{
 const g=Ring.start(12,809);const [p,q]=g.people;
 for(const a of g.people){Ring.human(a);if(a.id>1)a.dead=true}g.alive=2;
 q.s=p.s+11;q.z=-8;q.layer=-1;
 assert.equal(Ring.select(g,p),null);g.final=true;assert.equal(Ring.select(g,p).target,q);g.final=false;
 q.z=q.layer=0;
 advance(g,.62,{move:1});
 assert.equal(p.gun,0,'Movement alone must not auto-equip a gun');
 Ring.step(g,{slot:1});assert.equal(p.gun,1);
 const angle=Math.atan2(Ring.select(g,p).y,Ring.select(g,p).x);
 advance(g,1.7,{fire:true,aim:angle});
 assert.equal(g.stats.place,1);assert.equal(g.stats.kills,1);assert.equal(q.stats.place,2)
});
test('The last arc resolves a tie by distance from its center',()=>{
 const g=Ring.start(12,12);
 g.people.forEach((p,i)=>{p.bot=false;p.s=i*3;p.z=0;p.layer=0});
 g.t=g.duration-3;Ring.step(g);
 assert.equal(g.people[0].stats.place,1);assert.equal(g.alive,1)
})

function isolated(count=2){
 const g=Ring.start(12,99);
 g.items=[];g.people.length=g.alive=count;
 for(const p of g.people){Ring.human(p);p.s=p.id*6;p.z=p.layer=0}
 return g
}
function rayTo(g,p,q){
 const a=Ring.diff(g,q.s,p.s)/g.R,r=g.R+q.z+.95;
 return Math.atan2(g.R+p.z+.95-r*Math.cos(a),Math.sin(a)*r)
}

test('A miss stays a miss. Aimed fire chooses the first intersected target in either direction.',()=>{
 const g=isolated(4),[p,near,far,left]=g.people;
 left.s=-3;
 Ring.step(g,{fire:true,aim:-Math.PI/3});
 const miss=g.events.find(e=>e.type==='shot').rays[0];
 assert.equal(miss.hit,false);assert.ok(Math.abs(miss.dy/miss.dx-Math.tan(-Math.PI/3))<1e-7);
 assert.ok(g.people.every(a=>a.life===100));
 advance(g,.2);
 Ring.step(g,{fire:true,aim:rayTo(g,p,far)});
 assert.equal(near.life,84);assert.equal(left.life,100);assert.equal(far.life,100);
 advance(g,.2);
 Ring.step(g,{fire:true,aim:rayTo(g,p,left)});
 assert.equal(left.life,84);assert.equal(p.dir,-1);
 assert.equal(g.stats.hit,2)
});

test('A ray hits across the seam while intact, stops at the curved road and respects the last arc',()=>{
 const g=isolated(),[p,q]=g.people;
 p.s=298;q.s=-298;
 assert.equal(Ring.trace(g,p,rayTo(g,p,q)).target,q);
 g.t=g.wait+.01;Ring.bounds(g);
 assert.equal(Ring.trace(g,p,0).target,null);
 p.s=0;q.s=35;
 const ray=Ring.trace(g,p,rayTo(g,p,q),41);
 assert.ok(ray.blocked&&ray.dist<35);assert.equal(ray.target,null);
 q.s=1;q.z=-8;q.layer=-1;
 const down=rayTo(g,p,q);
 assert.equal(Ring.trace(g,p,down).target,null);
 assert.equal(Ring.trace(g,q,rayTo(g,q,p)).target,null);
 g.final=true;
 assert.equal(Ring.trace(g,p,down).target,q);
 assert.equal(Ring.trace(g,q,rayTo(g,q,p)).target,p)
});

test('Crates require proximity on the same layer and only reward one player',()=>{
 const g=isolated(),[a,b]=g.people;
 const c={s:2,l:1,gun:3,shield:true,opened:null};g.crates=[c];
 Ring.step(g,{use:true});assert.equal(c.opened,null);
 c.l=0;c.s=8;Ring.step(g,{use:true});assert.equal(c.opened,null);
 c.s=1;b.s=2;
 const input={players:[{use:true},{use:true}]};
 Ring.step(g,input);Ring.step(g,input);
 assert.ok(c.opened>0);assert.equal(a.gun,3);assert.equal(a.mag[3],5);assert.equal(a.shield,30);
 assert.equal(a.stats.crates,1);assert.equal(b.stats.crates,0);assert.equal(b.mag[3],-1);
 a.life=70;
 g.crates.push({...c,opened:null,gun:2,shield:false});
 Ring.step(g,{use:true});assert.equal(a.life,100);assert.equal(a.gun,2);
 Ring.step(g,{slot:4});assert.equal(a.gun,2);
 Ring.step(g,{cycle:1});assert.equal(a.gun,3)
});

test('Shield absorbs direct damage before health and drops from defeated walkers',()=>{
 const g=isolated(),[p,q]=g.people;
 q.shield=30;
 Ring.step(g,{aim:0,fire:true});assert.equal(q.shield,14);assert.equal(q.life,100);
 advance(g,.18);Ring.step(g,{aim:0,fire:true});assert.equal(q.shield,0);assert.equal(q.life,98);
 q.robot='walker';q.life=5;
 advance(g,.18);Ring.step(g,{aim:0,fire:true});
 assert.equal(g.stats.robots,1);assert.ok(g.items.some(i=>i.type===1&&i.expires>g.t))
});

test('All five guns fire distinct patterns. Switching retains ammo and a manual reload refills the active gun.',()=>{
 const g=Ring.practice(),p=g.people[0];
 assert.equal(Ring.guns.length,5);
 for(const id of [0,1,2,3,4]){
   Ring.step(g,{slot:id});advance(g,1);
   Ring.step(g,{fire:true,aim:-Math.PI/2});
   advance(g,.35);
   const w=Ring.guns[id],shots=g.events.filter(e=>e.type==='shot'&&e.gun===id);
   assert.equal(shots.length,w.burst||1);
   assert.equal(shots[0].rays.length,w.pellets||1);
   assert.equal(p.ammo,w.rounds-(w.burst||1));
   assert.ok(Math.abs(Math.min(...shots[0].rays.map(r=>r.dy))+w.range)<.001);
   if(w.pellets)assert.ok(shots[0].rays[0].dx<0&&shots[0].rays.at(-1).dx>0)
 }
 Ring.step(g,{slot:0});assert.equal(p.ammo,21);
 Ring.step(g,{reload:true});assert.ok(p.load>1);advance(g,1.4);assert.equal(p.ammo,22);
 advance(g,3.8,{fire:true,aim:-Math.PI/2});assert.equal(p.ammo,0);assert.ok(p.load>0);
 advance(g,2);assert.equal(p.ammo,22)
});

test('A practice round has visible, non-lethal robots and restores targets indefinitely',()=>{
 const g=Ring.practice(),p=g.people[0];
 const targets=g.people.filter(q=>q.bot&&q.layer===0&&Math.abs(q.s-p.s)<8);
 assert.equal(targets.length,2);
 const walker=targets.find(q=>q.robot==='walker');
 const drone=targets.find(q=>q.robot==='drone');
 advance(g,1);
 assert.ok(drone.z>.5&&walker.life===125);
 advance(g,1.21,{aim:rayTo(g,p,walker),fire:true});assert.ok(walker.dead);
 advance(g,1.5);assert.equal(walker.dead,false);assert.equal(walker.life,125);
 g.t=500;Ring.step(g);assert.equal(g.open,false);assert.equal(g.over,false);assert.equal(p.life,100)
});
