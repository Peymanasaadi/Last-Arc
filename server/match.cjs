/* Last Arc private playtest server. Node 22+, no packages or build step.
 * One process owns each match. The client submits keys, never positions or damage.
 * Start with node server/match.cjs. The project README covers network play.
 */
'use strict';
const http = require('node:http');
const {randomBytes,randomInt}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const client=path.join(root,fs.existsSync(path.join(root,'public','ring.js'))?'public':'dist');
const Ring=require(path.join(client,'ring.js'));
const types={html:'text/html',js:'text/javascript',css:'text/css'};
const assets=new Set(['index.html','arc.css','combat.js','ring.js','connection.js','lines.js','rooms.js','play.js']);
const symbols='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from({length:6},()=>symbols[randomInt(symbols.length)]).join('');
const round=v=>Math.round(v*1000)/1000;
const clampAxis=n=>n===1||n===-1?n:0;
const previousInput=()=>({seq:0,aim:null,slot:null,use:false,cycle:0,reload:false,move:0,fire:false,jump:false,layer:0,cancel:false,shot:false,last:0});
const frameTime=1000/60;

function view(g,member,humans){
 const me=g.people[member.id];
 const near=(p,limit)=>Math.abs(Ring.diff(g,p.s,me.s))<limit;
 const remap=id=>id===me.id?0:id+1;
 function pose(q){
   const {id,s,z,move,pace,layer,dir,climb,life,bot,gun,weaponAngle,dead,jump}=q;
   const p={id:remap(id),s:round(s),z:round(z),move:round(move),pace:round(phase(pace)),layer,dir,
      climb,life:round(life),bot,gun,robot:q.robot,warning:round(q.warning||0),shield:q.shield,weaponAngle:round(weaponAngle),dead,jump:round(jump),
      flash:round(Math.max(0,q.flash)),hit:round(Math.max(0,q.hit))};
   if(q===me)Object.assign(p,{ammo:q.ammo,load:round(q.load),mag:q.mag,aim:q.aim,going:q.going,door:q.door,kills:q.kills});
   return p
 }
 const others=g.people.filter(q=>q!==me&&!q.dead&&near(q,49)&&(g.final||((me.z< -3.4)===(q.z< -3.4))));
 const events=[];
 for(const e of g.events){
   if(e.t<=member.lastEvent)continue;
   if(e.type==='out'||e.type==='shot'){
     if(!near(e,59))continue;
     events.push(e.by==null?e:{...e,by:remap(e.by)})
   }else if(e.by===me.id)events.push({...e,by:0})
 }
 member.lastEvent=g.t;
 return {kind:'frame',n:g.n,seed:g.seed,t:g.t,tick:g.tick,L:g.L,R:g.R,wait:g.wait,duration:g.duration,
   open:g.open,limit:g.limit,shift:g.shift,low:g.low,high:g.high,final:g.final,over:g.over,alive:g.alive,
   people:[pose(me),...others.map(pose)],crates:g.crates.filter(c=>near(c,45)),items:g.items.filter(i=>i.ready<=g.t&&near(i,45)),events,stats:me.stats,humans}
}
function phase(angle){return angle%(Math.PI*2)}
function createMatchServer({origin=process.env.GAME_ORIGIN||''}={}){
 const rooms=new Map(),members=new Map();
 const allowed=origin.split(',').filter(Boolean).map(s=>new URL(s.trim()).origin);
 function send(m,obj){
   if(!m.stream||m.stream.destroyed||m.stream.writableEnded)return;
   if(m.stream.writableLength>262144){m.stream.destroy();return}
   m.stream.write(JSON.stringify(obj)+'\n')
 }
 function lobby(r){
   if(r.game)return;
   for(const m of r.members)send(m,{kind:'lobby',code:r.code,n:r.size,count:r.members.length,host:r.members[0]===m})
 }
 function remove(m){
   if(!members.delete(m.key))return;
   const r=m.room;
   r.members=r.members.filter(q=>q!==m);
   if(r.game&&r.game.people[m.id]){
     const p=r.game.people[m.id];p.bot=true;p.going=0;p.target=null;p.think=0;
   }
   if(m.stream&&!m.stream.writableEnded)m.stream.end();
   if(!r.members.length)rooms.delete(r.code);else lobby(r)
 }
 function broadcast(r){
   for(const m of r.members.slice()){
     if(!m.stream||m.stream.writableNeedDrain)continue;
     send(m,view(r.game,m,r.humans));
     if(r.game.over||r.game.people[m.id].dead)remove(m)
   }
 }
 function begin(r){
   const g=r.game=Ring.start(r.size,randomInt(1,999999));
   g.multi=true;r.humans=r.members.length;
   Ring.bounds(g);
   r.members.forEach((m,id)=>{m.id=id;Ring.human(g.people[id]);g.people[id].dir=id%2?-1:1});
   r.next=performance.now()+frameTime;
   broadcast(r)
 }
 function advance(r,now){
   const g=r.game;let steps=0;
   while(now>=r.next&&steps<8&&!g.over&&r.members.length){
     const players=[];
     for(const m of r.members){
       const i=m.keys;
       if(now-i.last>1400){i.move=0;i.fire=false}
       players[m.id]={move:i.move,fire:i.fire||i.shot,shot:i.shot,layer:i.layer,jump:i.jump,cancel:i.cancel,
         aim:i.aim,use:i.use,cycle:i.cycle,slot:i.slot,reload:i.reload};
       i.use=i.reload=false;i.slot=null;i.cycle=0;
       i.shot=i.jump=i.cancel=false;i.layer=0
     }
     Ring.step(g,{players});
     if(g.tick%3===0||g.over)broadcast(r);
     steps++;r.next+=frameTime
   }
   if(steps===8&&r.next<now)r.next=now+frameTime;
   if(g.over)for(const m of r.members.slice())remove(m)
 }
 const timer=setInterval(()=>{
   const now=performance.now();
   for(const r of rooms.values()){
     if(r.game){advance(r,now);continue}
     for(const m of r.members.slice()){
       if((!m.stream&&now-m.at>10000)||now-r.created>900000)remove(m)
     }
     if(now-r.ping>10000){lobby(r);r.ping=now}
   }
 },1000/120);
 timer.unref();
 const app=http.createServer(async (req,res)=>{
  const url=req.url.split('?')[0],from=req.headers.origin;
  const reply=(status,text='')=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8'});res.end(text)};
  res.setHeader('Cache-Control','no-store, no-transform');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method==='GET'){
    const name=url==='/'?'index.html':url.slice(1);
    if(!assets.has(name))return reply(404,'Unknown asset.');
    res.setHeader('Content-Type',types[name.split('.').pop()]+'; charset=utf-8');
    if(name==='connection.js')return res.end('window.LAST_ARC_SERVER=location.origin;');
    return fs.createReadStream(path.join(client,name)).on('error',()=>res.destroy()).pipe(res)
  }
  if(from){
    if(!allowed.includes(from)&&from!=='https://'+req.headers.host&&from!=='http://'+req.headers.host)return reply(403,'This game origin is not enabled.');
    res.setHeader('Access-Control-Allow-Origin',from);res.setHeader('Vary','Origin')
  }
  if(req.method==='OPTIONS'){
    res.setHeader('Access-Control-Allow-Methods','POST');res.setHeader('Access-Control-Allow-Headers','Content-Type');
    return reply(204)
  }
  if(req.method!=='POST'||!url.startsWith('/match/'))return reply(404,'Unknown request.');
  let data;
  try{
    let body='';req.setEncoding('utf8');
    for await(const chunk of req){body+=chunk;if(body.length>1024)return reply(413,'Request too long.')}
    data=JSON.parse(body);
    if(!data||typeof data!=='object')throw Error()
  }catch{return reply(400,'Invalid request.')}
  const now=performance.now();
  if(url==='/match/join'){
    if(members.size>=144)return reply(503,'The playtest server is full.');
    let r;
    if(data.create===true){
      if(rooms.size>=16)return reply(503,'The playtest server is full.');
      let name=code();while(rooms.has(name))name=code();
      r={code:name,size:data.n===48?48:12,members:[],created:now,ping:now,game:null};
      rooms.set(name,r)
    }else r=rooms.get(String(data.code||'').trim().toUpperCase());
    if(!r)return reply(404,'Room not found. Check the code.');
    if(r.game)return reply(409,'That match already started.');
    if(r.members.length>=r.size)return reply(409,'That room is full.');
    const key=randomBytes(24).toString('base64url');
    const m={key,at:now,stream:null,keys:previousInput(),room:r,lastEvent:-1};
    r.members.push(m);members.set(key,m);
    return reply(200,JSON.stringify({key}))
  }
  const m=members.get(data.key);
  if(!m)return reply(404,'Session expired.');
  const r=m.room;
  if(url==='/match/stream'){
    if(m.stream||r.game)return reply(409,'Session already connected.');
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no'});
    res.socket.setNoDelay(true);res.flushHeaders();m.stream=res;
    res.on('close',()=>remove(m));lobby(r);return
  }
  if(url==='/match/leave'){remove(m);return reply(204)}
  if(url==='/match/start'){
    if(r.members[0]!==m||r.game)return reply(403,'Only the host can start a waiting room.');
    if(r.members.some(q=>!q.stream))return reply(409,'A player is connecting. Try again in a moment.');
    begin(r);return reply(204)
  }
  if(url==='/match/input'){
    if(!r.game)return reply(409,'The room is waiting.');
    const k=m.keys;
    if(Number.isSafeInteger(data.seq)&&data.seq>k.seq){
      k.seq=data.seq;k.last=now;k.move=clampAxis(data.move);k.fire=data.fire===true;
      if(Number.isFinite(data.aim)&&Math.abs(data.aim)<=Math.PI)k.aim=data.aim;
      k.use||=data.use===true;k.reload||=data.reload===true;
      if(Number.isInteger(data.slot)&&data.slot>=0&&data.slot<Ring.guns.length){k.slot=data.slot;k.cycle=0}
      if(clampAxis(data.cycle)){k.cycle=data.cycle;k.slot=null}
      k.shot||=data.shot===true;k.jump||=data.jump===true;k.cancel||=data.cancel===true;
      const layer=clampAxis(data.layer);if(layer){k.layer=layer;k.cancel=false}
    }
    return reply(204)
  }
  return reply(404,'Unknown command.')
 });
 app.on('close',()=>clearInterval(timer));
 return app
}
module.exports={createMatchServer};
if(require.main===module){
 const arg=option=>{const i=process.argv.indexOf(option);return i===-1?null:process.argv[i+1]};
 const host=arg('--host')||process.env.HOST||'127.0.0.1',port=Number(arg('--port')||process.env.PORT||8080);
 createMatchServer().listen(port,host,()=>console.log('Last Arc is running at http://'+host+':'+port))
}
