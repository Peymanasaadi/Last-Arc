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
function rifle(c,id=0){
 const accent=Ring.guns[id].color;
 const rect=(x,y,w,h,color=ink)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 rect(-.05,-.067,.24,.139);rect(.19,.02,.115,.24);
 if(id===1){
   rect(.14,-.115,.51,.195);rect(.58,-.105,.57,.085);rect(.59,-.003,.52,.064);
   rect(.58,.045,.32,.09,accent);rect(.11,-.06,.19,.07,accent)
 }else if(id===2){
   rect(.09,-.105,.57,.203);rect(.63,-.064,.18,.092);rect(.43,.065,.123,.223);
   rect(.25,-.046,.31,.065,accent);rect(.22,-.16,.11,.06)
 }else if(id===3){
   rect(.12,-.1,.77,.18);rect(.81,-.054,.62,.088);rect(1.31,-.086,.19,.154);
   rect(.4,-.2,.09,.16);rect(.28,-.276,.385,.113);rect(.37,-.046,.9,.063,accent)
 }else{
   rect(.1,-.1,.68,.188);rect(.72,-.05,.39,.078);rect(.48,.079,.13,.17);
   rect(.43,-.048,.24,.06,accent);
   if(id===4){rect(.18,-.19,.36,.085);rect(.94,-.07,.22,.14);rect(.49,.09,.12,.07,accent)}
 }
}
function gunIcon(canvas,id){
 const {ctx:c,w,h}=surface(canvas);if(!w||!h)return;
 const scale=Math.min(w/1.8,h/.68);
 c.save();c.translate(w/2,h/2);c.scale(scale,scale);
 c.translate(id===3?-.7:id===2?-.38:-.53,-.018);rifle(c,id);c.restore()
}
function panel(c,x,y,w,h,r,color,outline=ink,weight=.06){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
 if(outline){c.lineWidth=weight;c.strokeStyle=outline;c.stroke()}
}
function robot(c,p,t){
 const air=p.robot==='drone',facing=p.dir,step=p.move?Math.sin(p.pace*.69):.4;
 const angle=p.weaponAngle||0;
 c.save();c.scale(facing,1);
 if(air){
   const rotor=.21+.16*Math.cos(53*t+p.id);
   for(const side of [-1,1]){
     const x=side*.66;
     line(c,ink,.089,side*.22,-.96,x,-1.18,x,-1.43);
     panel(c,x-.13,-1.32,.26,.29,.07,paper);
     line(c,red,.08,x-.07,-1.12,x+.07,-1.12);
     line(c,ink,.079,x-rotor,-1.45,x+rotor,-1.45);
     line(c,'#9aa6bb',.046,x-.045,-.91,x-.035,-.76+.046*step);
     line(c,'#9aa6bb',.04,x+.055,-.95,x+.065,-.86+.045*step)
   }
   panel(c,-.45,-1.29,.91,.68,.3,paper,ink,.09);
   line(c,red,.09,-.23,-.64,.25,-.64)
 }else{
   for(const side of [-1,1]){
     const x=side*(.39+step*.24),lift=p.move?Math.max(0,side*Math.cos(p.pace*.69))*.22:0;
     line(c,ink,.17,side*.2,-.83,x+.089,-.45-lift,x,-.12-lift);
     circle(c,x+.089,-.45-lift,.135,ink);circle(c,x+.089,-.45-lift,.065,'#aebbd3');
     panel(c,x-.11,-.18-lift,.33,.15,.035,ink)
   }
   line(c,ink,.069,-.36,-1.73,-.45,-2.16);circle(c,-.45,-2.16,.091,red);
   panel(c,-.68,-1.48,.24,.65,.06,red);
   panel(c,-.52,-1.83,1.03,1.13,.18,paper,ink,.104);
   panel(c,-.4,-1.7,.78,.12,.05,red,null);
   for(let i=0;i<3;i++)line(c,ink,.052,-.39+i*.12,-1.08,-.39+i*.12,-.91)
 }
 c.save();c.translate(0,-.95);c.rotate(angle);
 if(air)c.scale(.86,.86);
 rifle(c,p.gun);
 if(p.flash>0){line(c,red,.11,.89,0,1.48,0);line(c,red,.058,1.18,0,1.4,-.16);line(c,red,.058,1.18,0,1.4,.16)}
 c.restore();
 const y=air?-1.005:-1.365;
 panel(c,air?-.32:-.38,y-.15,air?.7:.86,.3,.1,ink,ink,.038);
 const eye=.19+.073*Math.cos(3*t+p.id);
 circle(c,eye,y,.103,p.hit>0?paper:red);circle(c,eye-.019,y-.025,.034,paper);
 if(p.warning>0){
   circle(c,eye,y,.17+.25*p.warning,'#ff472f50');
   circle(c,eye,y,.42-.27*p.warning,red,.045)
 }
 c.restore()
}
function crate(c,box,t,near=false){
 const opened=box.opened!=null;
 const age=opened?t-box.opened:0;
 const gold='#ffb626',face=opened?'#cbd3e2':gold;
 if(near){
   c.save();c.setLineDash([.12,.12]);
   panel(c,-1.04,-1.53,2.08,1.68,.18,'#ffb62613','#bd7400',.045);c.restore()
 }
 panel(c,-.8,-1,1.6,.96,.075,face,ink,.082);
 for(const x of [-.55,.55])line(c,ink,.084,x,-.93,x,-.09);
 if(!opened){
   panel(c,-.29,-.785,.58,.51,.05,ink);
   line(c,gold,.069,-.128,-.53,.128,-.53);line(c,gold,.069,0,-.66,0,-.4);
   const y=-1.67+.065*Math.sin(t*4);
   line(c,'#be6c00',.083,-.17,y-.11,0,y+.02,.17,y-.11);
 }else{
   line(c,ink,.122,-.69,-.942,.69,-.942);
   line(c,'#94a0b4',.077,-.3,-.51,.3,-.51)
 }
 c.save();c.translate(-.81,-1.04);
 if(opened)c.rotate(-.78*Math.min(1,age*5));
 panel(c,-.012,-.226,1.654,.29,.057,face,ink,.08);
 for(let i=0;i<3;i++)line(c,ink,.08,.26+i*.22,-.193,.16+i*.22,.018);
 c.restore();
 if(opened&&age<1.26){
   c.save();c.globalAlpha=Math.min(1,(1.26-age)*3);
   c.translate(.05,-1.58-Math.min(1,age*4)*1.33-age*.33);
   circle(c,0,0,.88,paper);circle(c,0,0,.88,Ring.guns[box.gun].color,.082);
   c.rotate(-.43);c.translate(-.57,-.06);rifle(c,box.gun);c.restore()
 }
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
    const grip=poster?lean+.04:0;
    const hand=(x,z)=>[grip+x*Math.cos(aim)-z*Math.sin(aim),armY+x*Math.sin(aim)+z*Math.cos(aim)];
    const palm=hand(.63,.115);
    line(c,col,.136,lean,arm,lean+.24,arm+.38,...palm);
    c.save();c.translate(grip,armY);c.rotate(aim);
    if(p.flash>0)c.translate(-.085,0);rifle(c,p.gun);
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
  radial(c,33*D,286);c.scale(37,37);
  robot(c,{id:1,robot:'walker',dir:-1,weaponAngle:.36,gun:4,move:1,pace:-1.2,flash:1},1.4);c.restore();
  radial(c,348*D,190);c.scale(16,16);crate(c,{opened:null},2);c.restore();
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
  const color=it.type?'#168ba9':leaf;
  c.translate(0,-.79-.11*Math.sin(3.6*t+it.s));
  circle(c,0,0,.58,paper);circle(c,0,0,.58,color,.076);
  if(it.type)line(c,color,.124,0,-.31,-.28,-.2,-.23,.121,0,.33,.23,.121,.28,-.2,0,-.31);
  else{line(c,leaf,.17,-.29,0,.29,0);line(c,leaf,.17,0,-.29,0,.29)}
}
function fighter(c,q,t,target,u){
  if(!q.jump&&!q.climb&&q.robot!=='drone')line(c,q.id?'#f1492d40':'#244bff40',.17,-.54,-.04,.54,-.04);
  if(q.robot)robot(c,q,t);else runner(c,q,t);
  if(q.shield>0){
    c.save();c.translate(0,-1);arc(c,1.22,-1.25,1.25,'#35b8d580',.08);c.restore()
  }
  if(q.id){
    const y=q.robot==='walker'?-2.56:q.robot==='drone'?-1.99:-2.3;
    line(c,'#e5d9d6',.118,-.75,y,.75,y);
    line(c,red,.119,-.75,y,-.75+1.5*q.life/Ring.maxLife(q),y);
    if(q.shield)line(c,'#279eba',.08,-.75,y-.17,-.75+1.5*q.shield/50,y-.17);
    if(target===q){
      c.save();c.translate(0,-1);
      for(let i=0;i<4;i++){
        c.rotate(pi/2);line(c,red,Math.max(.065,1.2/u),.82,-1.23,1.21,-1.23,1.21,-.84)
      }
      c.restore()
    }
  }else{
    const y=-2.55+.06*Math.sin(t*4.6);
    line(c,blue,.125,-.27,y-.14,0,y+.075,.27,y-.14)
  }
}
function particle(c,g,e,u){
  const age=g.t-e.t;
  if(e.type==='shot'&&age<(e.gun===3?.19:.115)){
    const rail=e.gun===3;
    const col=e.by?red:Ring.guns[e.gun].color;
    const alpha=Math.max(0,1-age/(rail?.19:.115));
    for(const ray of e.rays){
      const l=Math.hypot(ray.dx,ray.dy),f=Math.min(.86,(e.gun===2?.82:1.05)/Math.max(.03,l));
      c.save();c.globalAlpha=alpha*.94;
      if(rail){c.globalAlpha=alpha*.25;line(c,col,.32,ray.dx*f,ray.dy*f-.95,ray.dx,ray.dy-.95);c.globalAlpha=alpha}
      line(c,col,Math.max(e.gun===1?.047:rail?.107:.073,1.3/u),ray.dx*f,ray.dy*f-.95,ray.dx,ray.dy-.95);
      if(ray.hit||ray.wall){
        c.translate(ray.dx,ray.dy-.95);
        for(let i=0;i<5;i++){
          c.rotate(TAU/5);line(c,ray.wall?fog:col,.076,0,.13+age*3,0,.46+age*4)
        }
      }
      c.restore()
    }
  }
  if(e.type==='impact'&&!e.by&&age<.55){
    c.globalAlpha=Math.min(1,(.55-age)*4);
    c.font='bold '+Math.max(.55,14/u)+'px Arial';c.textAlign='center';
    c.lineWidth=.143;c.strokeStyle=paper;c.fillStyle=e.shield?'#007d98':ink;
    const x=.91+age*.5,y=-2.67-age*2.4;
    c.strokeText(Math.ceil(e.amount),x,y);c.fillText(Math.ceil(e.amount),x,y)
  }
  if(e.type==='out'&&age<.65){
    c.translate(0,-1);c.globalAlpha=1-age/.65;
    for(let j=0;j<12;j++){
      const a=j*TAU/12,k=.8+Math.sin(j*74)*.34;c.save();
      c.translate(Math.cos(a)*4*k*age,Math.sin(a)*4*k*age+5*age*age);
      c.rotate(a+age*4);line(c,j%4?red:ink,e.robot?.215:.145,0,0,k*.42,0);c.restore()
    }
  }
}
function reticle(c,p,sight,trace,g,u,w,h){
  if(!sight)return;
  const hit=g.events.some(e=>e.type==='shot'&&!e.by&&e.hit&&g.t-e.t<.125);
  const dx=Math.cos(sight.angle),dy=Math.sin(sight.angle);
  const radius=Math.min(sight.dist,(w/2-10)/Math.abs(dx),(h/2-10)/Math.abs(dy));
  const col=trace.target?red:Ring.guns[p.gun].color;
  c.save();c.translate(w/2,h/2);c.rotate(sight.angle);
  c.globalAlpha=.42;c.setLineDash([3,7]);
  const to=Math.min(radius-14,trace.dist*u);
  if(to>u*1.4)line(c,col,1.5,u*1.4,0,to,0);
  c.setLineDash([]);c.globalAlpha=1;
  if(p.gun===1){
    for(const d of [-1,1]){
      c.save();c.rotate(d*.205);line(c,col,1.5,u*1.1,0,u*1.85,0);c.restore()
    }
  }
  c.translate(radius,0);c.rotate(-sight.angle);
  circle(c,0,0,2.35,paper);circle(c,0,0,1.6,col);
  for(let j=0;j<4;j++){
    c.rotate(pi/2);line(c,paper,4.4,5,0,11,0);line(c,col,2.1,5,0,11,0);
    if(hit)line(c,ink,2.2,4,4,9,9)
  }
  c.restore()
}
function show(canvas,g,sight=null){
  const {ctx:c,w,h}=surface(canvas);if(!w||!h)return;
  const p=g.people[0],angle=sight?sight.angle:p.aim;
  const trace=Ring.trace(g,p,angle),aim=Ring.select(g,p);
  const nearest=Ring.nearestCrate(g,p);
  // Local +z is radial altitude. Recenter on the player's torso after every physics step.
  const u=Math.max(w/53,h/43,Math.min(w/37,h/26));
  const reach=w/u*.63+6;
  const lo=g.open?Math.max(-reach,g.low-p.s):-reach,hi=g.open?Math.min(reach,g.high-p.s):reach;
  sky(c,w,h,u,g,p);
  c.save();c.translate(w/2,h/2);c.scale(u,u);c.translate(0,g.R+p.z+.95);
  land(c,g,p,u,lo,hi);
  for(const box of g.crates){
    const d=Ring.diff(g,box.s,p.s);
    if(d<lo||d>hi)continue;
    radial(c,d/g.R,g.R+box.l*8);crate(c,box,g.t,box===nearest);c.restore()
  }
  for(const it of g.items){
    const d=Ring.diff(g,it.s,p.s);
    if(it.ready>g.t||d<lo||d>hi)continue;
    radial(c,d/g.R,g.R+it.l*8);loot(c,it,g.t);c.restore()
  }
  for(const e of g.events){
    if(!['shot','out','impact'].includes(e.type)||g.t-e.t>.7)continue;
    const d=Ring.diff(g,e.s,p.s);
    if(Math.abs(d)>reach+45||!g.final&&((e.z<-3.4)!==(p.z<-3.4)))continue;
    radial(c,d/g.R,g.R+e.z);particle(c,g,e,u);c.restore()
  }
  for(const q of g.people){
    if(!q.id||q.dead||!g.final&&((q.z< -3.4)!==(p.z< -3.4)))continue;
    const d=Ring.diff(g,q.s,p.s);if(Math.abs(d)>reach)continue;
    radial(c,d/g.R,g.R+q.z);fighter(c,q,g.t,trace.target,u);c.restore()
  }
  if(!p.dead){
    c.translate(0,-g.R-p.z);
    const hero=sight?{...p,dir:Math.cos(angle)<0?-1:1,weaponAngle:Math.atan2(Math.sin(angle),Math.abs(Math.cos(angle)))}:p;
    fighter(c,hero,g.t,null,u)
  }
  c.restore();
  reticle(c,p,sight,trace,g,u,w,h);
  if(aim&&!g.practice&&(Math.abs(aim.x)*u>w/2-u||Math.abs(aim.y)*u>h/2-u)){
    const a=Math.atan2(aim.y,aim.x),r=Math.min((w/2-23)/Math.abs(Math.cos(a)),(h/2-34)/Math.abs(Math.sin(a)));
    c.save();c.translate(w/2,h/2);c.rotate(a);c.translate(r,0);circle(c,0,0,14,paper);
    line(c,red,3.2,-3,-6,4,0,-3,6);c.restore()
  }
  if(p.hit>.01){
    c.strokeStyle='#f1492d';c.globalAlpha=p.hit*3.5;c.lineWidth=10;c.strokeRect(0,0,w,h);c.globalAlpha=1
  }
}
return {show,emblem,map,gunIcon}
})();
