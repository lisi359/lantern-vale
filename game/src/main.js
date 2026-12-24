// Lantern Vale: walk the vale, light all seven beacons before dawn.
// WASD/arrows or click to walk. Step on the raft to cross the river fast.
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
let W=1280,H=800;function fit(){W=cv.width=innerWidth;H=cv.height=innerHeight}addEventListener('resize',fit);fit();
const P={x:260,y:1420,vx:0,vy:0,face:1,walk:0};
let lit=new Set([0]),started=performance.now(),won=0,target=null,keys={},msg='Follow the golden trail — light every beacon!',msgT=0;
const q=new URLSearchParams(location.search);
if(q.get('shot')){ // screenshot poses: real game state, posed camera
  const s=+q.get('shot');
  if(s===2){P.x=1050;P.y=1180;lit=new Set([0,1,2]);}
  if(s===3){P.x=2050;P.y=620;lit=new Set([0,1,2,3,4,5]);}
  if(s===4){P.x=2350;P.y=300;lit=new Set([0,1,2,3,4,5,6]);won=1;}
}
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=1);
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
cv.addEventListener('pointerdown',e=>{target={x:P.x+e.clientX-W/2,y:P.y+e.clientY-H/2}});
function inRiver(x){return x>1200&&x<1400}
function step(dt){
 let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
 let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
 if(!dx&&!dy&&target){const d=Math.hypot(target.x-P.x,target.y-P.y);
   if(d<8)target=null;else{dx=(target.x-P.x)/d;dy=(target.y-P.y)/d;}}
 const raft=inRiver(P.x),sp=raft?340:230;
 if(dx||dy){const m=Math.hypot(dx,dy);P.x+=dx/m*sp*dt;P.y+=dy/m*sp*dt;
   P.face=dx<0?-1:dx>0?1:P.face;P.walk+=dt*10;}
 P.x=Math.max(30,Math.min(WORLD.w-30,P.x));P.y=Math.max(30,Math.min(WORLD.h-30,P.y));
 BEACONS.forEach((b,i)=>{if(!lit.has(i)&&Math.hypot(b.x-P.x,b.y-P.y)<70){
   lit.add(i);msg=b.name+' lit!  '+lit.size+' / 7 beacons';msgT=performance.now();
   if(lit.size===7)won=1;}});
}
function tree(x,y,s,h){ctx.fillStyle='#5b3a22';ctx.fillRect(x-3*s,y,6*s,16*s);
 ctx.fillStyle=h>.5?'#1e5c3a':'#2a7a48';
 ctx.beginPath();ctx.moveTo(x,y-52*s);ctx.lineTo(x-24*s,y+6*s);ctx.lineTo(x+24*s,y+6*s);ctx.fill();
 ctx.beginPath();ctx.moveTo(x,y-72*s);ctx.lineTo(x-17*s,y-18*s);ctx.lineTo(x+17*s,y-18*s);ctx.fill();}
function beacon(b,i,t){const on=lit.has(i);
 ctx.fillStyle='#8a7a68';ctx.fillRect(b.x-14,b.y-70,28,70);
 ctx.fillStyle='#6e5f4f';ctx.fillRect(b.x-20,b.y-82,40,14);
 if(on){const g=ctx.createRadialGradient(b.x,b.y-95,4,b.x,b.y-95,150);
  g.addColorStop(0,'rgba(255,205,90,.95)');g.addColorStop(1,'rgba(255,160,40,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y-95,150,0,7);ctx.fill();}
 ctx.fillStyle=on?'#ffd76a':'#39415e';ctx.beginPath();ctx.arc(b.x,b.y-95,15+Math.sin(t*4+i)*2,0,7);ctx.fill();
 ctx.fillStyle='#fff';ctx.font='bold 17px Georgia';ctx.textAlign='center';
 ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText((on?'✦ ':'○ ')+b.name,b.x,b.y-122);ctx.shadowBlur=0;
 if(b.kind==='windmill'){ctx.strokeStyle='#e8dcc4';ctx.lineWidth=7;
  for(let k=0;k<4;k++){const a=t*.7+k*Math.PI/2;ctx.beginPath();
   ctx.moveTo(b.x+70,b.y-90);ctx.lineTo(b.x+70+Math.cos(a)*62,b.y-90+Math.sin(a)*62);ctx.stroke();}}
 if(b.kind==='mill'){ctx.strokeStyle='#c9a86a';ctx.lineWidth=6;ctx.beginPath();
  ctx.arc(b.x+75,b.y-25,34,0,7);ctx.stroke();}
 if(b.kind==='summit'){ctx.fillStyle='#dfe8f5';ctx.beginPath();
  ctx.moveTo(b.x-190,b.y+30);ctx.lineTo(b.x,b.y-230);ctx.lineTo(b.x+190,b.y+30);ctx.fill();
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(b.x-55,b.y-162);ctx.lineTo(b.x,b.y-230);ctx.lineTo(b.x+55,b.y-162);ctx.fill();}
}
function draw(t){
 const camX=Math.max(0,Math.min(WORLD.w-W,P.x-W/2)),camY=Math.max(0,Math.min(WORLD.h-H,P.y-H/2));
 const sky=ctx.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,won?'#7fb2e0':'#1b2450');sky.addColorStop(1,won?'#f6c97b':'#3a4a7a');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 ctx.save();ctx.translate(-camX,-camY);
 // meadow
 ctx.fillStyle=won?'#5d9c52':'#2e6b46';ctx.fillRect(0,0,WORLD.w,WORLD.h);
 for(let i=0;i<90;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.045)':'rgba(0,0,0,.06)';
  ctx.beginPath();ctx.ellipse((i*373)%WORLD.w,(i*521)%WORLD.h,180,70,i,0,7);ctx.fill();}
 // lake
 ctx.fillStyle='#3d7fc4';ctx.beginPath();ctx.ellipse(1780,1180,260,130,.3,0,7);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.ellipse(1720,1140,150,42,.3,0,7);ctx.fill();
 // river + bridge + raft
 ctx.fillStyle='#356fae';ctx.fillRect(1200,0,200,WORLD.h);
 ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=3;
 for(let y=40;y<WORLD.h;y+=90){ctx.beginPath();ctx.moveTo(1230,y+((t*40)%30));ctx.lineTo(1300,y+((t*40)%30));ctx.stroke();}
 ctx.fillStyle='#9a7648';ctx.fillRect(1180,1215,240,44);
 ctx.strokeStyle='#6e5230';for(let x=1190;x<1420;x+=28){ctx.beginPath();ctx.moveTo(x,1215);ctx.lineTo(x,1259);ctx.stroke();}
 if(inRiver(P.x)){ctx.fillStyle='#b08a54';ctx.fillRect(P.x-42,P.y+14,84,22);}
 // golden trail through beacons in order
 ctx.strokeStyle='rgba(255,205,90,.85)';ctx.lineWidth=7;ctx.setLineDash([18,14]);ctx.beginPath();
 BEACONS.forEach((b,i)=>i?ctx.lineTo(b.x,b.y):ctx.moveTo(b.x,b.y));ctx.stroke();ctx.setLineDash([]);
 // houses
 HOUSES.forEach(h=>{ctx.fillStyle='#e6d3ae';ctx.fillRect(h.x-34,h.y-26,68,52);
  ctx.fillStyle='#a34a3a';ctx.beginPath();ctx.moveTo(h.x-42,h.y-26);ctx.lineTo(h.x,h.y-58);ctx.lineTo(h.x+42,h.y-26);ctx.fill();
  ctx.fillStyle='#ffd76a';ctx.fillRect(h.x-8,h.y-8,16,18);});
 TREES.forEach(tr=>tree(tr.x,tr.y,tr.s,tr.hue));
 BEACONS.forEach((b,i)=>beacon(b,i,t));
 // next-beacon arrow
 const nxt=BEACONS.find((b,i)=>!lit.has(i));
 if(nxt&&!won){const a=Math.atan2(nxt.y-P.y,nxt.x-P.x);
  ctx.save();ctx.translate(P.x+Math.cos(a)*64,P.y-40+Math.sin(a)*64);ctx.rotate(a);
  ctx.fillStyle='#ffd76a';ctx.beginPath();ctx.moveTo(16,0);ctx.lineTo(-10,-10);ctx.lineTo(-10,10);ctx.fill();ctx.restore();}
 // player with lantern
 const bob=Math.sin(P.walk)*3;
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(P.x,P.y+24,20,7,0,0,7);ctx.fill();
 const lg=ctx.createRadialGradient(P.x+22*P.face,P.y-6,2,P.x+22*P.face,P.y-6,90);
 lg.addColorStop(0,'rgba(255,215,110,.9)');lg.addColorStop(1,'rgba(255,180,60,0)');
 ctx.fillStyle=lg;ctx.beginPath();ctx.arc(P.x+22*P.face,P.y-6,90,0,7);ctx.fill();
 ctx.fillStyle='#31549c';ctx.fillRect(P.x-11,P.y-26+bob,22,42);
 ctx.fillStyle='#f2c79b';ctx.beginPath();ctx.arc(P.x,P.y-38+bob,13,0,7);ctx.fill();
 ctx.fillStyle='#c94f42';ctx.beginPath();ctx.moveTo(P.x-16,P.y-44+bob);ctx.lineTo(P.x,P.y-66+bob);ctx.lineTo(P.x+16,P.y-44+bob);ctx.fill();
 ctx.fillStyle='#ffd76a';ctx.fillRect(P.x+16*P.face,P.y-14+bob,12,16);
 ctx.restore();
 // HUD
 ctx.fillStyle='rgba(10,14,34,.78)';ctx.fillRect(18,16,520,96);
 ctx.fillStyle='#ffd76a';ctx.font='bold 34px Georgia';ctx.textAlign='left';
 ctx.fillText('🏮 Lantern Vale',36,58);
 ctx.fillStyle='#fff';ctx.font='19px Georgia';
 ctx.fillText('Light all 7 beacons before dawn  ·  WASD / click to walk',36,90);
 ctx.fillStyle='rgba(10,14,34,.78)';ctx.fillRect(W-300,16,282,64);
 ctx.fillStyle='#fff';ctx.font='bold 26px Georgia';ctx.textAlign='center';
 const secs=Math.floor((performance.now()-started)/1000);
 ctx.fillText('✦ '+lit.size+' / 7   ⏱ '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0'),W-159,58);
 if(msg&&(performance.now()-msgT<4200||q.get('shot'))){
  ctx.fillStyle='rgba(10,14,34,.82)';const w=ctx.measureText(msg).width+120;
  ctx.fillRect(W/2-w/2,H-86,w,52);ctx.fillStyle='#ffe9a8';ctx.font='bold 24px Georgia';
  ctx.fillText(msg,W/2,H-52);}
 // minimap (matches world: river, lake, beacons, player)
 const mx=W-272,my=H-212,mw=254,mh=166,sx=mw/WORLD.w,sy=mh/WORLD.h;
 ctx.fillStyle='rgba(18,42,34,.92)';ctx.fillRect(mx,my,mw,mh);
 ctx.strokeStyle='#ffd76a';ctx.lineWidth=2;ctx.strokeRect(mx,my,mw,mh);
 ctx.fillStyle='#356fae';ctx.fillRect(mx+1200*sx,my,200*sx,mh);
 ctx.fillStyle='#3d7fc4';ctx.beginPath();ctx.ellipse(mx+1780*sx,my+1180*sy,260*sx,130*sy,0,0,7);ctx.fill();
 ctx.strokeStyle='rgba(255,205,90,.8)';ctx.setLineDash([4,3]);ctx.beginPath();
 BEACONS.forEach((b,i)=>i?ctx.lineTo(mx+b.x*sx,my+b.y*sy):ctx.moveTo(mx+b.x*sx,my+b.y*sy));ctx.stroke();ctx.setLineDash([]);
 BEACONS.forEach((b,i)=>{ctx.fillStyle=lit.has(i)?'#ffd76a':'#8b93b8';
  ctx.beginPath();ctx.arc(mx+b.x*sx,my+b.y*sy,6,0,7);ctx.fill();});
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(mx+P.x*sx,my+P.y*sy,6,0,7);ctx.fill();
 ctx.strokeStyle='#c94f42';ctx.lineWidth=3;ctx.stroke();
 if(won){ctx.fillStyle='rgba(10,14,34,.55)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd76a';ctx.font='bold 64px Georgia';ctx.textAlign='center';
  ctx.fillText('☀ Dawn breaks over Lantern Vale!',W/2,H/2-20);
  ctx.fillStyle='#fff';ctx.font='28px Georgia';
  ctx.fillText('All seven beacons lit — the vale is awake.  Refresh to walk it again.',W/2,H/2+36);}
}
let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;
 if(!q.get('shot'))step(dt);draw(now/1000);requestAnimationFrame(frame);}
requestAnimationFrame(frame);
