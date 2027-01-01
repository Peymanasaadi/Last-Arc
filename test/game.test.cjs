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
 for(const a of g.people){a.bot=false;if(a.id>1)a.dead=true}g.alive=2;
 q.s=p.s+11;q.z=-8;q.layer=-1;
 assert.equal(Ring.select(g,p),null);g.final=true;assert.equal(Ring.select(g,p).target,q);g.final=false;
 q.z=q.layer=0;
 advance(g,.62,{move:1});
 assert.equal(p.gun,1);
 advance(g,1.5,{fire:true});
 assert.equal(g.stats.place,1);assert.equal(g.stats.kills,1);assert.equal(q.stats.place,2)
});
test('The last arc resolves a tie by distance from its center',()=>{
 const g=Ring.start(12,12);
 g.people.forEach((p,i)=>{p.bot=false;p.s=i*3;p.z=0;p.layer=0});
 g.t=g.duration-3;Ring.step(g);
 assert.equal(g.people[0].stats.place,1);assert.equal(g.alive,1)
})
