const ink='#090c24',aqua='#58efd5',red='#ff5a75',yellow='#ffe098',white='#eff0ff',muted='#b0afd9';
const cx=370,cy=360,unit=Math.PI/2;
const pos=(a,r,x=cx,y=cy)=>[x+r*Math.sin(a),y-r*Math.cos(a)];
function init(L){
  const lanes=[];
  for(let i=0;i<L.beacons;i++)lanes.push(i===0||i===2?1:(i+Math.floor(L.id*i/4)+L.id)%2);
  return {launched:false,lane:0,r:182,lanes,progress:0,passed:0,hp:L.shields,score:0,flash:0};
}
function tap(s,x,y,L){
  if(!s.launched)s.launched=true;
  else s.lane=1-s.lane;
}
function tick(s,dt,L){
  if(!s.launched)return;
  s.r+=(182+s.lane*90-s.r)*Math.min(1,dt*14);
  s.progress+=dt/L.period;
  s.flash=Math.max(0,s.flash-dt);
  if(s.progress+1e-7>=s.passed+1){
    if(Math.abs(s.r-(182+90*s.lanes[s.passed]))<26)s.score+=100;
    else{s.hp--;s.flash=.43;}
    s.passed++;
  }
}
function outcome(s,L){return s.hp<=0?'lost':s.passed===s.lanes.length?'won':'playing';}
function bot(s,L){
  if(!s.launched||s.lane!==s.lanes[s.passed])return [970,545];
  return null;
}
function sky(g){
  g.box(0,0,W,H,ink);
  for(let j=0;j<115;j++)g.circle(j*179%W,j*j*113%H,j%5===0?1.9:1,'#777aa8');
}
function planet(g,x,y,r){
  g.circle(x,y,r*1.25,'#55388524');g.circle(x,y,r*1.11,'#7948bd35');
  g.circle(x,y,r,'#6944b1');g.circle(x-r*.13,y-r*.13,r*.85,'#936aee');
  g.circle(x-r*.3,y-r*.4,r*.29,'#b694ff');
  for(let i=-2;i<=2;i++)g.line(x-r*1.26,y+r*.5+i*4,x+r*1.26,y-r*.5+i*4,i===0?'#ecc5fe':'#af77f1',4);
}
function cover(g){
  sky(g);planet(g,640,352,59);
  for(let n=0;n<2;n++)g.ring(640,352,94+n*24,'#7066b6',2);
  g.circle(522,352,10,aqua);g.circle(734,352,8,yellow);
}
function draw(s,g,L,t){
  sky(g);
  if(s.flash)g.circle(cx,cy,320,red+'1f');
  for(let k=0;k<2;k++){
    const r=182+k*90;
    g.ring(cx,cy,r,k===s.lane?'#2e807e':'#293156',3);
    for(let i=0;i<48;i++){const [x,y]=pos(2*Math.PI*i/48,r);g.circle(x,y,2,i%12===0?white:'#625d9b');}
  }
  planet(g,cx,cy,90);
  for(let j=0;j<Math.min(3,s.lanes.length-s.passed);j++){
    const i=s.passed+j,angle=(i+1)*unit;
    for(let k=0;k<2;k++){
      const [x,y]=pos(angle,182+k*90),safe=s.lanes[i]===k;
      const col=safe?yellow:red;
      g.circle(x,y,j?19:28,col+'24');
      if(safe){
        g.circle(x,y,10,col);g.ring(x,y,j?14:19+Math.sin(t*5)*2,col,j?2:4);
      }else{
        g.poly([x,y-17,x+17,y,x,y+17,x-17,y],col);
        g.line(x-5,y-5,x+5,y+5,ink,4);g.line(x+5,y-5,x-5,y+5,ink,4);
      }
    }
  }
  const angle=s.progress*unit;
  for(let k=1;k<=15;k++){
    const [x,y]=pos(angle-k*.028,s.r);g.circle(x,y,10-k*.6,k<6?aqua:'#287783');
  }
  const [x,y]=pos(angle,s.r);
  g.circle(x,y,24,aqua+'40');g.circle(x,y,15,aqua);g.circle(x,y,8,white);
  g.text('信 号 中 继   /   0'+L.id,737,114,24,aqua,'left');
  g.text('通过信标',737,186,24,muted,'left');
  g.text(s.passed+' / '+L.beacons,737,247,58,white,'left');
  for(let n=0;n<L.shields;n++)g.box(739+n*72,313,61,12,n<s.hp?aqua:'#492a50',6);
  g.text('护盾',977,318,21,muted,'left');
  g.text('下一站   '+(s.lanes[s.passed]?'外环':'内环'),737,396,28,yellow,'left');
  g.text('接住金色信标，避开红色碎片',737,445,23,muted,'left');
  g.box(737,501,441,94,aqua,24);
  g.text(!s.launched?'轻触发射':s.lane?'切换到内环':'切换到外环',958,548,31,ink);
  g.text('每次轻触都能切换轨道',958,644,21,muted);
}
