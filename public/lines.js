/* Every mark, from the title illustration to the moving terrain, is drawn with Canvas 2D. */
'use strict';
const Print=(()=>{
const ink='#141820',fog='#9daabb',paper='#f9fafc',blue='#244bff',red='#f1492d',leaf='#038458';
const pi=Math.PI,TAU=pi*2,D=pi/180;
const sizes=new WeakMap();
function surface(canvas){
  let s=sizes.get(canvas);
  if(!s){
    s={ctx:canvas.getContext('2d'),w:0,h:0};
    sizes.set(canvas,s);
  }
  const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(2,window.devicePixelRatio||1);
  if(s.w!==w||s.h!==h||s.k!==k){
    s.w=w;s.h=h;s.k=k;canvas.width=Math.max(1,Math.round(k*w));canvas.height=Math.max(1,Math.round(k*h));
  }
  const c=s.ctx;c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';return s
}
function line(c,color,width,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function circle(c,x,y,r,color,width=0){
  c.beginPath();c.arc(x,y,r,0,TAU);
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function arc(c,r,from,to,color,width){
  if(to<=from||r<=0)return;
  c.beginPath();c.arc(0,0,r,from-pi/2,to-pi/2);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function radial(c,a,r){c.save();c.rotate(a);c.translate(0,-r)}
function flare(c,x,y,s,color){
  line(c,color,s*.2,x-s,y,x+s,y);line(c,color,s*.2,x,y-s,x,y+s)
}
function ladder(c,y1,y2,w,weight,color){
  line(c,color,weight,-w,y1,-w,y2);line(c,color,weight,w,y1,w,y2);
  const n=Math.max(2,Math.floor((y2-y1)/(w*1.12)));
  for(let j=1;j<n;j++){const y=y1+(y2-y1)*j/n;line(c,color,weight*.78,-w,y,w,y)}
}
function rifle(c,big){
  c.fillStyle=ink;c.fillRect(-.08,-.085,.88,.17);c.fillRect(.74,-.041,.38,.082);
  c.fillRect(.24,.05,.12,.21);c.fillRect(.5,.04,.11,.16);
  if(big){c.fillRect(.35,-.19,.34,.09);c.fillStyle=blue;c.fillRect(.48,-.04,.24,.075)}
}
function runner(c,p,t,poster=false){
  const us=p.id===0,col=us?blue:red;
  const leaping=p.jump>.04,step=p.move?Math.sin(p.pace):.3,sign=(p.move||1)*p.dir<0?-1:1;
  c.save();c.scale(p.dir,1);
  const y=-.75+(p.move&&!leaping?.034*Math.cos(2*p.pace):0);
  const lean=leaping?.17:p.move?.13*sign:.05;
  const arm=-1.2+(y+.75),head=lean+.07,tilt=arm-.43;
  if(p.hit>0&&p.hit<.14){circle(c,0,-.96,1.1,'#f1492d1a');circle(c,0,-.96,1.1,red,.04)}
  if(p.climb){
    const f=Math.sin(1.6*p.z);
    line(c,col,.147,0,y,-.25,y+.29,-.18,-.18+f*.18);
    line(c,col,.147,0,y,.25,y+.29,.18,-.18-f*.18);
  }else if(leaping){
    line(c,col,.153,0,y,-.37,y+.42,-.86,y+.29);
    line(c,col,.153,0,y,.54,y+.13,.38,y+.63);
  }else if(p.move){
    for(const r of [-1,1]){
      const f=step*r,lift=Math.max(0,Math.cos(p.pace)*r)*.4;
      line(c,col,.152,0,y,.16+.25*f,y+.32-lift*.47,.49*f-.11,-.072-lift);
    }
  }else{
    line(c,col,.15,0,y,-.26,-.39,-.39,-.073);line(c,col,.15,0,y,.31,-.41,.4,-.073)
  }
  line(c,col,.19,0,y,lean,arm-.09);
  if(us){
    // Two free ends identify the local player at all zoom levels.
    const wave=Math.sin(t*8)*.06;
    line(c,blue,.114,lean,arm-.12,lean-.46,arm-.23,lean-.91,arm-.1+wave,lean-1.26,arm-.24+2*wave);
    line(c,blue,.073,lean,arm-.08,lean-.5,arm+.06,lean-.85,arm+.036+wave)
  }
  circle(c,head,tilt,.313,col);
  line(c,paper,.076,head+.085,tilt-.024,head+.268,tilt-.024);
  if(!p.climb){
    const aim=p.weaponAngle||0;
    const armY=poster?arm+.085:-.95;
    const hand=(x,z)=>[lean+.04+x*Math.cos(aim)-z*Math.sin(aim),armY+x*Math.sin(aim)+z*Math.cos(aim)];
    const palm=hand(.63,.115);
    line(c,col,.136,lean,arm,lean+.24,arm+.38,...palm);
    c.save();c.translate(lean+.04,armY);c.rotate(aim);rifle(c,p.gun===1);
    if(p.flash>0){
      line(c,col,.09,1.16,0,1.53,0);line(c,col,.048,1.18,0,1.39,-.167);
      line(c,col,.048,1.18,0,1.4,.17)
    }
    c.restore();
    line(c,col,.133,lean-.03,arm,lean-.1,arm+.35,...hand(.26,.105));
  }else{
    const f=Math.sin(1.6*p.z);
    line(c,col,.13,lean,arm,-.35,arm-.09,-.38,arm-.27+f*.24);
    line(c,col,.13,lean,arm,.35,arm-.09,.38,arm-.27-f*.24)
  }
  c.restore()
}
function emblem(canvas){
  const {ctx:c,w,h}=surface(canvas);if(!w||!h)return;
  const u=Math.min(w,h)/800;c.save();c.translate(w/2+4*u,h/2+37*u);c.scale(u,u);
  const seeded=Ring.random(5643);
  // Broken three-lane planet. Angles on all maps are clockwise from twelve o'clock.
  const from=[134,131,137],to=[423,417,421];
  for(const [a,r,s] of [[-58,382,9],[-35,383,4],[26,412,7],[59,379,4],[86,313,7],[117,182,5],[125,380,4],[203,352,6],[246,365,5],[283,362,4],[327,163,4],[249,125,7],[44,153,4]]){
    radial(c,a*D,r);c.rotate(-a*D);flare(c,0,0,s,s>6?ink:fog);c.restore()
  }
  for(let j=0;j<30;j++){
    const a=seeded()*TAU,r=seeded()>.6?60+seeded()*110:324+seeded()*42;
    circle(c,r*Math.sin(a),-r*Math.cos(a),seeded()*1.6+.85,j%4===1?blue:fog)
  }
  c.lineCap='butt';
  for(let j=0;j<2;j++){
    const r=286-48*j;arc(c,r-24,from[0]*D,to[1]*D,j?'#e9eef7':'#f1f4fa',47.8)
  }
  for(const [a,num] of [[151,1],[182,0],[208,1],[235,0],[267,1],[298,0],[327,1],[355,0],[381,1],[404,0]]){
    radial(c,a*D,286-num*48);ladder(c,0,48,5,2.7,ink);c.restore()
  }
  for(let j=0;j<3;j++){
    const r=286-j*48;arc(c,r,from[j]*D,to[j]*D,ink,j===0?6.2:4.6);
    for(const [l,b] of [[157,23],[242,37],[312,23],[370,21]])arc(c,r-8,l*D,(l+b)*D,'#8c99ae',1.7);
    for(const [a,sign] of [[from[j],1],[to[j],-1]]){
      const b=a+4.4*sign;arc(c,r,Math.min(a,b)*D,Math.max(a,b)*D,red,j===0?6.5:5);
      radial(c,a*D,r);line(c,red,3,0,-6,0,6);c.restore()
    }
    for(let k=142;k<410;k+=6){
      radial(c,k*D,r);line(c,ink,1.6,0,0,0,k%30===4?7:4);c.restore()
    }
  }
  c.lineCap='round';
  for(let j=0;j<49;j++){
    const s=j%2?1:-1,a=(s>0?63:130)+s*Math.pow(seeded(),1.8)*33,r=169+seeded()*155;
    radial(c,D*a,r);c.rotate(seeded()*TAU);
    const size=1.3+Math.pow(seeded(),2)*11;
    c.fillStyle=j%5===0?red:(j%3?ink:'#acb9ce');c.fillRect(0,0,size,size*(.27+seeded()*.6));c.restore()
  }
  c.setLineDash([6,12]);arc(c,163,100*D,411*D,'#a4b3c9',1.5);c.setLineDash([]);
  // The core is only a guide. The navigable map is the ring.
  circle(c,0,0,34,'#dce5f7');
  c.save();c.rotate(-.42);c.beginPath();c.ellipse(0,0,57,11,0,0,TAU);c.strokeStyle=ink;c.lineWidth=2.35;c.stroke();c.restore();
  circle(c,0,0,34,ink,2.7);c.beginPath();c.arc(0,0,32.6,pi*.95,pi*1.88);c.fillStyle='#e7edfa';c.fill();
  circle(c,51,-23,5,blue);
  // Arc combat vignettes use the same poses and palette as the playable figures.
  const pose=(angle,radius,scale,id,dir,aim,jump,phase,flash)=>{
    radial(c,D*angle,radius);c.scale(scale,scale);
    runner(c,{id,move:dir,dir,weaponAngle:aim,jump,pace:phase,flash},4.23,true);c.restore()
  };
  pose(-26,314,52,0,1,.51,1,1.2,1);
  pose(33,286,39,1,-1,.36,0,-1.25,1);
  pose(226,238,18.5,1,1,0,0,1.35,0);
  line(c,blue,4.2,-58,-344,35,-335);line(c,blue,4.2,58,-332,80,-330);
  line(c,red,3.8,123,-300,40,-318);line(c,red,3.8,9,-324,-31,-332);
  line(c,blue,3,-249,-277,-217,-298);line(c,blue,3,-231,-303,-201,-318);
  radial(c,276*D,238);line(c,leaf,5,0,-23,0,-9);line(c,leaf,5,-7,-16,7,-16);c.restore();
  c.restore()
}
function map(canvas,g,large=false){
  const {ctx:c,w,h}=surface(canvas);if(!w||!h)return;
  const r=Math.min(w,h)*.5,player=g.people[0],a=g.low/g.R,b=g.high/g.R;
  c.save();c.translate(w/2,h/2);c.lineCap='butt';
  const offset=large?.75:.69;
  const path=l=>r*(offset+l*.107);
  circle(c,0,0,path(0),large?'#eef1f8':'#e6eaf2',large?r*.225:4.3);
  if(large){
    for(let x=Math.ceil(g.low/25)*25;x<=g.high;x+=25){
      radial(c,x/g.R,path(1));line(c,'#b1bbcb',1.3,0,0,0,path(1)-path(-1));c.restore()
    }
  }
  for(const l of large?[-1,0,1]:[0]){
    const rr=path(l);
    arc(c,rr,a,b,l===player.layer&&large?blue:ink,large?3.4:3.2);
    if(g.open){
      const e=Math.min((b-a)/3,large?.053:.19);
      arc(c,rr,a,a+e,red,large?4:3.8);arc(c,rr,b-e,b,red,large?4:3.8)
    }
  }
  if(large&&g.open){
    for(const a1 of [a,b]){radial(c,a1,path(1));line(c,red,3,0,-6,0,path(1)-path(-1)+6);c.restore()}
  }else if(!g.open){
    line(c,red,large?4:3,0,path(large?-1:0)-3,0,path(large?1:0)+3)
  }
  radial(c,player.s/g.R,path(large?player.z/8:0));circle(c,0,0,large?9:5.7,'#fff');circle(c,0,0,large?6.5:4.2,blue);c.restore();
  if(large){
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.font='bold 24px Arial';
    c.fillText(Math.ceil(g.limit*2)+' m',0,-10);c.fillStyle='#505e74';c.font='14px Arial';c.fillText('remaining',0,15)
  }
  c.restore()
}
function sky(c,w,h,u,g,p){
  // Very slow-moving outer sky, in world coordinates so it loops at the seam.
  const y=h/2-(7-p.z)*u,k=Math.min(w,h);
  c.fillStyle=paper;c.fillRect(0,0,w,h);
  const x=(.72-Math.sin(p.s/g.R)*.31)*w;
  c.save();c.translate(x,y-2.8*u);c.rotate(-.36);
  const rr=Math.min(k*.067,u*2.1);
  c.beginPath();c.ellipse(0,0,1.7*rr,.31*rr,0,0,TAU);c.strokeStyle='#c3cde0';c.lineWidth=1.5;c.stroke();
  circle(c,0,0,rr,'#e8edf7');circle(c,0,0,rr,'#cad3e5',1.5);
  arc(c,rr*.76,.1,1.3,'#c2cfe5',1.5);c.restore();
  for(let i=0;i<29;i++){
    const a=Ring.wrap(i*.61803-p.s/g.L*2,1),b=Ring.wrap(i*.391+0.12,1);
    const xx=a*w,yy=b*h*.64+(p.z-2)*u*.33;
    if(i%4===1)flare(c,xx,yy,3+i%5,'#92a2bf');
    else circle(c,xx,yy,i%2?1.4:1,'#b2bfd6')
  }
}
function land(c,g,p,u,lo,hi){
  if(hi<=lo)return;
  const a=lo/g.R,b=hi/g.R,z=g.R;
  c.lineCap='butt';
  // The road is a continuous horizon. Tunnels screen targets until the last fragment.
  if(!g.final)arc(c,z-4,a,b,p.z< -3.4?'#e8edf7':'#edf1f8',8);
  arc(c,z-9.4,a,b,'#e3e9f5',2.9);
  const thin=Math.max(.06,1.35/u),heavy=Math.max(.139,2.35/u);
  const each=(unit,fn)=>{
    for(let j=Math.ceil((p.s+lo)/unit);j*unit<=p.s+hi;j++){
      const s=j*unit;radial(c,(s-p.s)/z,z);fn(j,s);c.restore()
    }
  };
  each(5,(j,s)=>{
    if(j%5===0)return;
    for(let l=-1;l<=1;l++){
      const h=-l*8;
      line(c,l===0?ink:'#7e8da6',thin*.86,0,h,0,h+.29);
      if(l===-1)line(c,'#a2b0c6',thin*.8,-.63,h+1.03,0,h+.4);
    }
    if(j%5===1||j%5===-4){
      line(c,'#adbad0',thin,-.4,6.45,-.4,3.24,.8,2.1,4.6,2.1);
      line(c,'#bdc8db',thin,.03,6.45,.03,3.4,.91,2.55,4.64,2.55);
      circle(c,4.8,2.1,.14,'#889ab7');
    }
  });
  each(25,(j,s)=>{
    const selected=p.going&&Math.abs(Ring.diff(g,p.door,s))<.1||p.climb&&Math.abs(Ring.diff(g,p.s,s))<.1;
    const col=selected?blue:'#53627b';
    ladder(c,-8,8,.51,Math.max(.091,1.6/u),col);
    for(let k=-1;k<=1;k++){
      const y=-k*8;
      line(c,col,thin,-.51,y,-.51,y-.63,-.81,y-.63);
      line(c,col,thin,.51,y,.51,y-.63,.81,y-.63);
      line(c,col,thin,-.81,y-.63,-.81,y);
      line(c,col,thin,.81,y-.63,.81,y);
      if(k===1&&!g.final&&u>12){
        line(c,'#9eabc2',thin,1.6,y-.01,1.6,y-1.94,3.1,y-1.94);
        line(c,'#8fa0bb',thin*2,2.5,y-1.89,3.2,y-1.89)
      }
    }
  });
  for(let l=-1;l<=1;l++){
    const r=z+l*8;
    arc(c,r,a,b,ink,l===0?heavy*1.32:heavy);
    if(g.final&&l===0){c.setLineDash([.36,.34]);arc(c,r-.27,a,b,'#99a6be',thin);c.setLineDash([])}
    else arc(c,r-(l===0?.34:.25),a,b,l===0?'#66768f':'#95a4bc',thin);
  }
  if(g.open){
    for(const [s,sign] of [[g.low,-1],[g.high,1]]){
      if(s-p.s<lo-.01||s-p.s>hi+.01)continue;
      const angle=(s-p.s)/z;
      radial(c,angle,z);
      c.fillStyle='#ffded6';c.fillRect(0,-21,sign*.42,42);
      line(c,red,heavy*1.4,0,-21,0,21);
      for(let i=0;i<27;i++){
        const dir=i%3===0?1:-1;
        const k=1+Math.sin(i*48)*.52,dx=sign*(.2+Ring.wrap(i*1.544+g.t*3.6,4)*k),dy=10-i*.77;
        line(c,i%3?red:ink,.12*k,dx,dy,dx+.42*k,dy+dir*.14);
      }
      c.restore()
    }
  }
  c.lineCap='round'
}
function loot(c,it,t){
  const color=it.type?blue:leaf;
  c.translate(0,-.87-.11*Math.sin(3.6*t+it.s));
  circle(c,0,0,.72,paper);circle(c,0,0,.72,color,.089);
  if(it.type){
    c.save();c.rotate(-.44);c.scale(.93,.96);c.translate(-.49,-.02);rifle(c,true);c.restore()
  }else{
    line(c,leaf,.2,-.35,0,.35,0);line(c,leaf,.2,0,-.35,0,.35)
  }
}
function fighter(c,q,t,aim,u){
  if(!q.jump&&!q.climb)line(c,q.id?'#f1492d40':'#244bff40',.17,-.54,-.04,.54,-.04);
  runner(c,q,t);
  if(q.id){
    const y=-2.36;
    line(c,'#e5d9d6',.118,-.75,y,.75,y);line(c,red,.119,-.75,y,-.75+1.5*q.life/100,y);
    if(aim&&aim.target===q){
      c.save();c.translate(0,-1);
      for(let i=0;i<4;i++){
        c.rotate(pi/2);line(c,red,Math.max(.065,1.2/u),.76,-1.17,1.15,-1.17,1.15,-.78)
      }
      c.restore()
    }
  }else{
    const y=-2.55+.06*Math.sin(t*4.6);
    line(c,blue,.125,-.27,y-.14,0,y+.075,.27,y-.14);
    if(q.boost>0){
      line(c,'#c1ccfa',.105,-.7,y-.48,.7,y-.48);
      line(c,blue,.105,-.7,y-.48,-.7+1.4*q.boost/25,y-.48)
    }
  }
}
function particle(c,g,e,u){
  const age=g.t-e.t;
  if(e.type==='shot'&&age<.125){
    const l=Math.hypot(e.dx,e.dy),f=Math.min(1,1.18/Math.max(.03,l));
    c.globalAlpha=.92*(1-age/.125);
    const col=e.by?red:blue;
    line(c,col,Math.max(.082,1.42/u),e.dx*f,e.dy*f-.95,e.dx,e.dy-.95);
    if(e.hit){
      c.translate(e.dx,e.dy-.95);
      for(let i=0;i<5;i++){
        c.rotate(TAU/5);line(c,col,.083,0,.25+age*4,0,.59+age*4)
      }
    }
  }
  if(e.type==='out'&&age<.65){
    c.translate(0,-1);
    c.globalAlpha=1-age/.65;
    for(let j=0;j<12;j++){
      const a=j*TAU/12,k=.8+Math.sin(j*74)*.34;c.save();c.translate(Math.cos(a)*4*k*age,Math.sin(a)*4*k*age+5*age*age);
      c.rotate(a+age*4);line(c,j%4?red:ink,.145,0,0,k*.42,0);c.restore()
    }
  }
}
function show(canvas,g){
  const {ctx:c,w,h}=surface(canvas);if(!w||!h)return;
  const p=g.people[0],aim=Ring.select(g,p);
  // Local +z is radial altitude. Recenter on the player's torso after every physics step.
  const u=Math.max(w/51,h/40,Math.min(w/30,h/25));
  const reach=w/u*.63+6;
  const lo=g.open?Math.max(-reach,g.low-p.s):-reach,hi=g.open?Math.min(reach,g.high-p.s):reach;
  sky(c,w,h,u,g,p);
  c.save();c.translate(w/2,h/2);c.scale(u,u);c.translate(0,g.R+p.z+.95);
  land(c,g,p,u,lo,hi);
  for(const it of g.items){
    const d=Ring.diff(g,it.s,p.s);
    if(it.ready>g.t||d<lo||d>hi)continue;
    radial(c,d/g.R,g.R+it.l*8);loot(c,it,g.t);c.restore()
  }
  for(const e of g.events){
    if(e.type!=='shot'&&e.type!=='out'||g.t-e.t>.7)continue;
    const d=Ring.diff(g,e.s,p.s);
    if(Math.abs(d)>reach+26||!g.final&&((e.z<-3.4)!==(p.z<-3.4)))continue;
    radial(c,d/g.R,g.R+e.z);particle(c,g,e,u);c.restore()
  }
  for(const q of g.people){
    if(!q.id||q.dead||!g.final&&((q.z< -3.4)!==(p.z< -3.4)))continue;
    const d=Ring.diff(g,q.s,p.s);if(Math.abs(d)>reach)continue;
    radial(c,d/g.R,g.R+q.z);fighter(c,q,g.t,aim,u);c.restore()
  }
  if(!p.dead){
    c.translate(0,-g.R-p.z);fighter(c,p,g.t,aim,u)
  }
  c.restore();
  if(aim&&(Math.abs(aim.x)*u>w/2-u||Math.abs(aim.y)*u>h/2-u)){
    const a=Math.atan2(aim.y,aim.x),r=Math.min((w/2-23)/Math.abs(Math.cos(a)),(h/2-34)/Math.abs(Math.sin(a)));
    c.save();c.translate(w/2,h/2);c.rotate(a);c.translate(r,0);circle(c,0,0,14,paper);
    line(c,red,3.2,-3,-6,4,0,-3,6);c.restore()
  }
  if(p.hit>.01){
    c.strokeStyle='#f1492d';c.globalAlpha=p.hit*3.5;c.lineWidth=10;c.strokeRect(0,0,w,h);c.globalAlpha=1
  }
}
return {show,emblem,map}
})();
