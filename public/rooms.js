/* Optional shared rooms. Each connection receives one private stream of game snapshots. */
'use strict';
const Rooms=(()=>{
 const endpoint=(window.LAST_ARC_SERVER||'').replace(/\/+$/,'');
 let current=null;
 function leave(){
   if(!current)return;
   const link=current;current=null;
   clearInterval(link.heartbeat);
   if(link.key)post('leave',{key:link.key}).catch(()=>{});
   link.abort.abort()
 }
 async function post(action,data,signal){
   const response=await fetch(endpoint+'/match/'+action,{method:'POST',credentials:'omit',signal,cache:'no-store',
     headers:{'Content-Type':'text/plain'},body:JSON.stringify(data)});
   if(!response.ok)throw new Error((await response.text()).slice(0,130));
   return response
 }
 async function open(options,onMessage,onLost){
   leave();
   const link=current={abort:new AbortController(),seq:0,keys:{},key:'',heartbeat:0};
   const signal=link.abort.signal;
   const timeout=setTimeout(()=>{if(current===link)link.abort.abort()},10000);
   try{
     const {key}=await (await post('join',options,signal)).json();link.key=key;
     if(current!==link)return;
     const response=await post('stream',{key},signal);
     const reader=response.body.getReader(),decoder=new TextDecoder();
     clearTimeout(timeout);
     let pending='';
     while(current===link){
       const {done,value}=await reader.read();
       if(done)break;
       pending+=decoder.decode(value,{stream:true});
       const messages=pending.split('\n');pending=messages.pop();
       for(const row of messages){
         if(row&&current===link)onMessage(JSON.parse(row))
       }
     }
     if(current===link)throw new Error('The match server closed the room.')
   }catch(e){
     if(current===link){
       leave();onLost(e.name==='AbortError'?'The server timed out.':e instanceof TypeError?'Connection lost. Check the match server.':e.message)
     }
   }finally{clearTimeout(timeout)}
 }
 function send(keys){
   const l=current;if(!l||!l.key)return;
   l.keys={move:keys.move||0,fire:!!keys.fire,aim:keys.aim};
   const seq=++l.seq;
   post('input',{key:l.key,seq,...keys},l.abort.signal).catch(()=>{});
   if(!l.heartbeat)l.heartbeat=setInterval(()=>{if(current===l)send(l.keys)},400)
 }
 async function start(){
   if(current)await post('start',{key:current.key},current.abort.signal)
 }
 return {enabled:!!endpoint,open,send,start,leave}
})();
