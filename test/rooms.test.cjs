'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createMatchServer}=require('../server/match.cjs');
const client=fs.existsSync(path.join(__dirname,'../public'))?'../public':'../dist';
const roomScript=fs.readFileSync(path.join(__dirname,client,'rooms.js'),'utf8');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,ms=5000){
 const expiry=Date.now()+ms;
 while(!fn()){
   if(Date.now()>expiry)throw new Error('Timed out waiting for a game update');
   await wait(20)
 }
}
async function service(t){
 const app=createMatchServer();
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+app.address().port;
 const clients=[];
 t.after(async()=>{
   clients.forEach(a=>a.rooms.leave());await wait(80);
   app.closeAllConnections();await new Promise(resolve=>app.close(resolve))
 });
 function connect(opts){
   // Execute the browser's network module with an isolated session for each participant.
   const makeClient=Function('window',roomScript+'\nreturn Rooms;');
   const rooms=makeClient({LAST_ARC_SERVER:url});
   const user={rooms,frames:[],errors:[]};clients.push(user);
   rooms.open(opts,msg=>{
     if(msg.kind==='lobby')user.lobby=msg;
     else{user.latest=msg;user.frames.push(msg);if(msg.people[0].dead||msg.over)rooms.leave()}
   },err=>user.errors.push(err));
   return user
 }
 return {app,url,connect}
}
test('The local host serves the configured client and limits requests to the selected origin',async t=>{
 const {url}=await service(t);
 const home=await (await fetch(url)).text();assert.ok(home.includes('Last Arc'));
 for(const asset of ['connection.js','combat.js','ring.js','lines.js','rooms.js','play.js','arc.css']){
   const response=await fetch(url+'/'+asset);assert.equal(response.status,200);
   const body=await response.text();assert.ok(body.length>20);if(asset==='connection.js')assert.match(body,/location.origin/)
 }
 const blocked=await fetch(url+'/match/join',{method:'POST',headers:{Origin:'https://wrong.invalid'},body:'{}'});
 assert.equal(blocked.status,403)
});
test('Two browsers share a room, move independently, see the same elimination and report separate results',async t=>{
 const {connect}=await service(t);
 const a=connect({create:true,n:12});await until(()=>a.lobby);
 const b=connect({code:a.lobby.code});await until(()=>a.lobby.count===2&&b.lobby);
 assert.equal(a.lobby.host,true);assert.equal(b.lobby.host,false);
 await assert.rejects(b.rooms.start(),/host/);
 await a.rooms.start();await until(()=>b.latest&&a.latest);
 assert.equal(a.latest.humans,2);
 assert.equal(a.frames[0].seed,b.frames[0].seed);
 assert.equal(a.frames[0].people[0].s,b.frames[0].people.find(q=>q.id===1).s);
 assert.equal(b.frames[0].people[0].s,a.frames[0].people.find(q=>q.id===2).s);
 a.rooms.send({move:1});b.rooms.send({move:-1});
 await until(()=>a.latest.t>.95&&b.latest.t>.95);
 assert.equal(a.latest.people[0].move,8);assert.equal(b.latest.people[0].move,-8);
 // Stop on both clients and aim using the actual curved arena, including seam spawns.
 a.rooms.send({move:0});b.rooms.send({move:0});
 await until(()=>a.latest.people[0].move===0&&a.latest.people.find(p=>p.id===2)?.move===0);
 const {people,L,R}=a.latest;
 const ds=(people.find(p=>p.id===2).s-people[0].s+1.5*L)%L-L/2;
 a.rooms.send({fire:true,aim:ds/(2*R)});
 await until(()=>b.latest.people[0].dead&&a.latest.stats.kills===1,7000);
 assert.equal(b.latest.stats.place,12);assert.equal(b.latest.stats.cause,'Duel');
 const same=a.frames.find(f=>f.tick===b.latest.tick);assert.equal(same.alive,b.latest.alive);
 assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[])
});
test('An open lobby transfers to a new host and disconnected players become bots',async t=>{
 const {connect}=await service(t);
 const a=connect({create:true,n:48});await until(()=>a.lobby);
 const b=connect({code:a.lobby.code});await until(()=>b.lobby);
 a.rooms.leave();await until(()=>b.lobby.host&&b.lobby.count===1);
 const c=connect({code:b.lobby.code});await until(()=>c.lobby&&b.lobby.count===2);
 await b.rooms.start();await until(()=>b.latest&&c.latest);
 assert.equal(b.latest.alive,48);assert.equal(b.latest.people.find(p=>p.id===2).bot,false);
 c.rooms.leave();await until(()=>b.latest.people.some(p=>p.id===2&&p.bot));
 assert.equal(b.latest.alive,48);assert.deepEqual(b.errors,[])
});
test('48 independent local clients can join and receive the same starting state',async t=>{
 const {connect}=await service(t);
 const host=connect({create:true,n:48});await until(()=>host.lobby);
 const users=[host,...Array.from({length:47},()=>connect({code:host.lobby.code}))];
 await until(()=>users.every(u=>u.lobby?.count===48),9000);
 await host.rooms.start();await until(()=>users.every(u=>u.latest?.tick>=30),9000);
 const first=users.map(u=>u.frames[0]);
 assert.equal(new Set(first.map(g=>g.seed)).size,1);
 assert.equal(new Set(first.map(g=>g.people[0].s)).size,48);
 assert.ok(first.every(g=>g.alive===48&&g.humans===48));
 assert.ok(users.every(u=>u.errors.length===0))
})

test('Authority shares opened crates and validates new controls, leaving hits to the server',async t=>{
 const {connect}=await service(t);
 const host=connect({create:true,n:12});await until(()=>host.lobby);
 const guest=connect({code:host.lobby.code});await until(()=>guest.lobby);
 await host.rooms.start();await until(()=>host.latest&&guest.latest);
 const origin=host.latest.people[0].s;
 const c=host.latest.crates.find(x=>x.l===0&&Math.abs(x.s-origin)<2.85);
 assert.ok(c);
 assert.equal(guest.latest.people[0].robot,null);assert.equal(guest.latest.people[0].life,100);
 host.rooms.send({use:true,aim:-1.1});
 await until(()=>host.latest.stats.crates===1&&guest.latest.crates.some(x=>x.s===c.s&&x.opened!=null));
 const hero=host.latest.people[0];
 assert.equal(hero.shield,30);assert.equal(hero.gun,c.gun);
 assert.equal(guest.latest.people[0].shield,0);
 host.rooms.send({slot:0,aim:-1.1});
 await until(()=>host.latest.people[0].gun===0);
 await wait(175);host.rooms.send({shot:true,aim:-1.1,slot:20,damage:999});
 await until(()=>host.latest.stats.shots>0);
 assert.equal(host.latest.stats.hit,0);assert.equal(host.latest.people[0].gun,0);
 assert.equal(guest.latest.people[0].life,100);
 assert.ok(Math.abs(guest.latest.people.find(q=>q.id===1).weaponAngle+1.1)<.01);
 host.rooms.send({reload:true,aim:0});
 await until(()=>host.latest.people[0].load>0);
 assert.deepEqual(host.errors,[]);assert.deepEqual(guest.errors,[])
});
