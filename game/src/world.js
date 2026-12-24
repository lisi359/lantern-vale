// Lantern Vale world data: one vale, seven beacons, three routes.
const WORLD={w:2600,h:1700};
const BEACONS=[
 {x:260,y:1320,name:'Ember Village',kind:'village'},
 {x:620,y:980,name:'Pinewatch',kind:'forest'},
 {x:1050,y:1250,name:'Ferry Landing',kind:'ferry'},
 {x:1300,y:700,name:'Old Mill',kind:'mill'},
 {x:1750,y:1050,name:'Glass Lake',kind:'lake'},
 {x:2050,y:520,name:'Windmill Hill',kind:'windmill'},
 {x:2350,y:220,name:'Dawn Summit',kind:'summit'}];
const TREES=[];let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
for(let i=0;i<340;i++){const x=rnd()*WORLD.w,y=rnd()*WORLD.h;
 if(x>1180&&x<1420)continue; // river
 if(BEACONS.some(b=>Math.hypot(b.x-x,b.y-y)<130))continue;
 TREES.push({x,y,s:.7+rnd()*.9,hue:rnd()});}
const HOUSES=[[-70,40],[60,55],[-30,-75],[85,-35],[-95,-20]].map(([dx,dy])=>({x:260+dx,y:1320+dy}));
