const shell='#ffefca',foam='#96ffef',sun='#ffbc60',navy='#093753',deep='#04263f';
const islands=[[121,853],[347,897],[591,813],[160,622],[369,661],[566,556],[115,407],[337,428],[583,341]];
const links=[[0,1],[0,3],[1,2],[1,4],[2,5],[3,4],[3,6],[4,5],[4,7],[5,8],[6,7],[7,8]];
const waters=links.map(([a,b],i)=>(a+Math.floor((L.id*13+i*7)/5)+L.id*i)%2);
function init(L){
  const free=[3,6,7,5,1,2,4],guests=[];
  for(let i=0;i<L.guests;i++)guests.push(free.splice((L.id*2+i*3)%free.length,1)[0]);
  return {at:0,tide:L.id%2,fuel:L.fuel,guests,score:0};
}
function outcome(s,L){
  return !s.guests.length&&s.at===8?'won':s.fuel<=0?'lost':'playing';
}
function next(s){
  const out=[];
  links.forEach(([a,b],i)=>{if(waters[i]===s.tide&&(a===s.at||b===s.at))out.push(a+b-s.at);});
  return out;
}
function move(s,k){
  if(k!==-1)s.at=k;
  s.guests=s.guests.filter(v=>v!==s.at);
  s.fuel--;s.tide=1-s.tide;s.score=(L.guests-s.guests.length)*400+s.fuel*50;
}
function tap(s,x,y,L){
  if(x>148&&x<572&&y>1054&&y<1160){move(s,-1);return;}
  for(const k of next(s)){
    const [a,b]=islands[k];
    if(Math.hypot(a-x,b-y)<83){move(s,k);return;}
  }
}
function bot(s,L){
  const q=[s],seen=new Set();
  for(let i=0;i<q.length;i++){
    const cur=q[i],key=[cur.at,cur.tide,...cur.guests].join('/');
    if(seen.has(key))continue;
    seen.add(key);
    if(outcome(cur,L)==='won')return islands[cur.first]||[360,1110];
    if(!cur.fuel)continue;
    for(const k of [...next(cur),-1]){
      const dest={...cur,first:cur.first??k};move(dest,k);q.push(dest);
    }
  }
  return null;
}
function sea(g,t){
  for(let i=0;i<32;i++)g.box(0,i*40,W,41,'rgb('+(9-i*.2)+','+(81-i*1.35)+','+(103-i)+')');
  for(let i=0;i<84;i++){
    const x=(i*251+9*t)%780-30,y=i*167%H;
    g.line(x,y,x+9+i%21,y+1,'#c0fff427',3);
  }
}
function island(g,x,y,r){
  g.circle(x,y+6,r+10,'#30b6aa60');g.circle(x,y+4,r+4,'#105668');
  g.circle(x,y,r,'#ffcf86');g.circle(x-2,y-5,r*.84,'#83c58c');
  g.circle(x-r*.4,y-r*.27,r*.3,'#44ac78');g.circle(x+r*.34,y+.17*r,r*.25,'#4fa86f');
}
function light(g,x,y){
  g.poly([x-25,y+18,x-15,y-57,x+15,y-57,x+25,y+18],shell);
  g.box(x-20,y-22,40,15,'#ec6048');
  g.box(x-19,y-80,38,26,sun,4);
  g.poly([x-31,y-79,x,y-104,x+31,y-79],'#ff7350');
  g.box(x-6,y-5,12,23,navy,6);g.circle(x,y-67,9,'#fff7a2');
}
function boat(g,x,y){
  g.poly([x-46,y+9,x+48,y+9,x+27,y+29,x-27,y+29],'#9f4125');
  g.line(x-43,y+8,x+45,y+8,sun,7);
  g.line(x,y+7,x,y-57,deep,5);
  g.poly([x-4,y-51,x-38,y-4,x-4,y-4],shell);
  g.poly([x+5,y-44,x+34,y-4,x+5,y-4],'#ff8753');
}
function cover(g){
  sea(g,0);g.circle(360,455,118,'#fed286');g.circle(360,455,135,'#fed28631');
  for(let i=0;i<8;i++)g.line(220,485+i*14,520,485+i*14,'#11617a',9);
  island(g,390,530,56);light(g,390,519);boat(g,276,530);
}
function draw(s,g,L,t){
  sea(g,t);
  g.text('渡 口   /   0'+L.id,40,48,26,foam,'left');
  g.text('燃料  '+s.fuel+'    ·    旅客  '+(L.guests-s.guests.length)+' / '+L.guests,W-105,48,24,shell,'right');
  g.box(42,105,636,92,'#092f49',24);
  g.text(s.tide?'涨潮  ·  深水':'退潮  ·  浅滩',74,151,28,s.tide?foam:sun,'left');
  g.text('下一回合   '+(s.tide?'退潮':'涨潮'),645,151,24,shell,'right');
  links.forEach(([a,b],i)=>{
    const [x,y]=islands[a],[xx,yy]=islands[b],live=s.tide===waters[i],color=waters[i]?foam:sun;
    g.line(x,y,xx,yy,live?color:'#477e89',live?7:3);
    for(let j=0;j<7;j++){
      const f=(j+(t*.6%1))/7;
      g.circle(x*(1-f)+xx*f,y*(1-f)+yy*f,live?4:3,live?'#ffffff':color+'88');
    }
  });
  const allowed=next(s);
  islands.forEach(([x,y],i)=>{
    if(allowed.includes(i)){g.ring(x,y,68+Math.sin(t*4)*3,'#fffbe9',4);g.circle(x,y,68,'#ffffff23');}
    island(g,x,y,47);
    if(i===8)light(g,x,y);
    if(s.guests.includes(i)){
      g.circle(x,y-52,30,deep);g.circle(x,y-52,25,sun);
      g.circle(x,y-59,8,deep);g.box(x-12,y-49,24,13,deep,5);
    }
    if(s.at===i)boat(g,x,y+Math.sin(t*3)*4);
  });
  g.text(s.guests.length?'接到金色标记处的旅客':'旅客已上船，驶向灯塔',360,1002,26,shell);
  g.box(148,1062,424,106,'#092938',24);g.box(148,1054,424,106,foam,24);
  g.text('等潮一回合   −1 燃料',360,1107,28,deep);
  g.text('点击亮起的邻岛划船，每回合潮水交替',360,1218,22,'#abd5d8');
}
