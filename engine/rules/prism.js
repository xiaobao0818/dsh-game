/* One bit per mirror. 0 = /, 1 = \. The solver and the live beam share the
 * same trace, so a hint is derived from the player's current board. */
import { text, panel } from '../render.js';

export function trace(level, mask) {
  const { n, mirrors, source, receiver } = level;
  const points = [[-.85,source]];
  let x=-1, y=source, dx=1, dy=0, lit=0;
  const seen = new Set();
  while (true) {
    x+=dx; y+=dy;
    if (x<0 || y<0 || x>=n || y>=n) {
      points.push([x-.15*dx,y-.15*dy]);
      return {points,lit,won:x===n && y===receiver && lit===(1<<mirrors.length)-1};
    }
    const i = mirrors.findIndex(([mx,my])=>mx===x && my===y);
    if (i<0) continue;
    points.push([x,y]);
    lit |= 1<<i;
    const state = 4*i+(dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3);
    if (seen.has(state)) return {points,lit,won:false};
    seen.add(state);
    const sign = mask & (1<<i) ? 1 : -1;
    [dx,dy] = [dy*sign,dx*sign];
  }
}

export function solve(level, mask) {
  const n = level.mirrors.length;
  if (n>12) throw new Error('光路求解上限为 12 块镜片');
  const queue = [{mask,steps:[]}], visited = new Set([mask]);
  for (let head=0;head<queue.length;head++) {
    const state = queue[head], beam = trace(level,state.mask);
    if (beam.won) return state.steps;
    // Mirrors off the current beam cannot affect its path until reached.
    for (let i=0;i<n;i++) if (beam.lit & (1<<i)) {
      const next = state.mask ^ (1<<i);
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push({mask:next,steps:[...state.steps,i]});
    }
  }
  return null;
}

const mint = '#62f7db', gold = '#ffc978', pale = '#dbf8ff';
function disk(ctx,x,y,r,fill,stroke,width=2) {
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
  if (fill) {ctx.fillStyle=fill;ctx.fill();}
  if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function path(ctx, pts, color, width) {
  ctx.beginPath();
  for (const [x,y] of pts) ctx.lineTo(x,y);
  ctx.lineJoin='round'; ctx.lineCap='round';
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function mirror(ctx,x,y,r,back,active,highlight) {
  ctx.save();ctx.translate(x,y);
  const color = active ? mint : '#80a8d9';
  if (highlight) disk(ctx,0,0,r*1.23,null,gold,4);
  disk(ctx,0,0,r,active?'#113c45':'#192d51',color,3);
  disk(ctx,0,0,r*.78,null,'#ffffff24');
  ctx.rotate(back?Math.PI/4:-Math.PI/4);
  path(ctx,[[-r*.8,0],[r*.8,0]],color,r*.25);
  path(ctx,[[-r*.7,-2],[r*.7,-2]],'#fff',2);
  ctx.restore();
}
function beamLine(ctx,points,t) {
  ctx.save();
  ctx.shadowColor=mint;ctx.shadowBlur=14;
  path(ctx,points,'#2aeac277',11);
  path(ctx,points,mint,5);
  ctx.setLineDash([15,32]);ctx.lineDashOffset=-t*74;
  path(ctx,points,'#fff',3);
  ctx.restore();
}
function night(ctx,w,h,t) {
  const sky=ctx.createRadialGradient(w*.48,h*.4,0,w*.5,h*.44,Math.max(w,h)*.76);
  sky.addColorStop(0,'#143558');sky.addColorStop(.56,'#0c1c3b');sky.addColorStop(1,'#050b1d');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  for (let i=0;i<92;i++) {
    ctx.globalAlpha=.45+.38*Math.cos(i*2+t);
    disk(ctx,(i*137.17%997)/997*w,(i*97.1%443)/443*h,i%6===0?2.4:1.1,'#dafaff');
  }
  ctx.globalAlpha=1;
}
function starGate(ctx,x,y,r,t) {
  ctx.save();ctx.translate(x,y);ctx.rotate(t*.2);
  disk(ctx,0,0,r,null,gold,3);
  for (let i=0;i<4;i++) {
    ctx.rotate(Math.PI*.5);
    path(ctx,[[0,0],[0,r*.65]],gold,4);
    disk(ctx,0,r,3,gold);
  }
  disk(ctx,0,0,r*.35,'#fff5cc');
  ctx.restore();
}
export function titleArt(ctx,w,h,t) {
  night(ctx,w,h,t);
  const y=h*(w<h?.395:.505), k=Math.min(w/720,h/950);
  ctx.save();ctx.translate(w/2,y);ctx.scale(k,k);
  for (let i=0;i<3;i++) {
    ctx.beginPath();ctx.ellipse(0,0,246+i*42,66+i*20,-.21,0,Math.PI*2);
    ctx.strokeStyle='#a4dfff33';ctx.lineWidth=1.5;ctx.stroke();
  }
  const points=[[-265,48],[-116,48],[-116,-42],[54,-42],[54,26],[179,26],[179,-60],[264,-60]];
  beamLine(ctx,points,t);
  points.slice(1,-1).forEach(([x,y],i)=>mirror(ctx,x,y,26,i===2||i===3,true,false));
  disk(ctx,-265,48,13,pale,mint,6);starGate(ctx,264,-60,27,t);
  ctx.restore();
}

export function createRule({level, W, H, audio, finish, toast, save}) {
  const {n,mirrors,source,receiver,slack,par} = level;
  const wide = W>H, size = wide ? 484 : 566, cell=size/n;
  const ox=wide ? 170 : (W-size)/2, oy=wide ? 150 : 318;
  const pos=([x,y])=>[ox+(x+.5)*cell,oy+(y+.5)*cell];
  const limit=par+slack, mid=wide?950:W/2;
  const actions=['撤回','提示'].map((label,i)=>({label,x:mid-252+i*264,y:wide?490:1044,w:240,h:88}));
  let mask, beam, history, status, time, botAt, hint, selected, hints, payload;
  function turn(i) {
    if (status!=='playing' || i<0) return;
    history.push(mask);
    mask ^= (1<<i);
    hint=selected=-1;
    beam=trace(level,mask);
    audio.sfx('click');
    if (beam.won || history.length>=limit) {
      status=beam.won?'won':'lost';
      const cost=history.length-par+hints;
      payload={stars:beam.won?Math.max(1,3-cost):0,score:beam.won?Math.max(100,1000-cost*120):0,steps:history.length,hints};
      finish(payload);
    }
  }
  function action(index) {
    if (index===0) {
      if (!history.length) return;
      mask=history.pop();beam=trace(level,mask);hint=-1;
    } else {
      if (hint!==-1) return;
      const moves=solve(level,mask);
      if (!moves || moves.length>limit-history.length) {toast('先撤回一步，剩余步数不足');return;}
      hint=moves[0]; hints++;
    }
  }
  return {
    get status(){return status;},
    init(){
      status='playing';mask=level.mask;beam=trace(level,mask);history=[];
      hints=time=0;hint=selected=-1;botAt=.65;payload=null;
    },
    update(dt){time+=dt;},
    bot(){
      if (time<botAt || status!=='playing') return;
      botAt=time+.5;
      const steps=solve(level,mask);
      if (steps?.length) turn(steps[0]);
    },
    pointer(kind,x,y,key){
      if (status!=='playing') return;
      if (kind==='key') {
        if (key==='h'||key==='H') action(1);
        else if (key==='z'||key==='Z') action(0);
        else if (key===' '||key==='Enter') turn(Math.max(0,selected));
        else if (key.startsWith('Arrow')) selected=(selected+mirrors.length+(['ArrowUp','ArrowLeft'].includes(key)?-1:1))%mirrors.length;
        return;
      }
      if (kind!=='down') return;
      const a=actions.findIndex(b=>x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.h);
      if (a>=0) {action(a);return;}
      const ix=Math.floor((x-ox)/cell), iy=Math.floor((y-oy)/cell);
      turn(mirrors.findIndex(([mx,my])=>mx===ix && my===iy));
    },
    drawWorld(ctx,t) {
      if (save?.settings?.lowfx) t=0;
      night(ctx,W,H,t);
      panel(ctx,ox-8,oy-8,size+16,size+16,{fill:'#0b172dcc',stroke:'#345575',r:25});
      for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
        const [x,y]=pos([i,j]);
        panel(ctx,x-cell/2+3,y-cell/2+3,cell-6,cell-6,{fill:'#93deff0b',r:12,shadow:false});
        disk(ctx,x,y,2,'#516b8a');
      }
      beamLine(ctx,beam.points.map(pos),t);
      const [sx,sy]=pos([-.85,source]);
      disk(ctx,sx,sy,15,mint,'#154c54',5);disk(ctx,sx,sy,7,'#fff');
      const [rx,ry]=pos([n-.15,receiver]);starGate(ctx,rx,ry,21,t);
      mirrors.forEach((m,i)=>{
        const [x,y]=pos(m);
        mirror(ctx,x,y,cell*.34,mask&(1<<i),beam.lit&(1<<i),hint===i || selected===i);
      });
    },
    drawHUD(ctx) {
      const label=(s,x,y,size,color=pale)=>text(ctx,s,x,y,{size,align:'center',color,weight:700});
      text(ctx,'折 光  /  '+String(level.id).padStart(2,'0'),38,52,{size:26,color:mint});
      const y=wide?230:134;
      label('剩余步数',mid-142,y,22);label('已点亮',mid+142,y,22);
      label(String(limit-history.length),mid-142,y+58,46,gold);
      label(beam.lit.toString(2).split('1').length-1+' / '+mirrors.length,mid+142,y+58,42,mint);
      label(hint>=0?'转动金色标记的镜片':level.id===1?'轻触镜片，点亮所有镜心后接通星门':'让光束穿过所有镜片，抵达星门',mid,wide?398:965,wide?23:26);
      actions.forEach(({x,y,w,h,label:s},i)=>{
        panel(ctx,x,y,w,h,{fill:i?'#193f53':'#16294a',stroke:i?'#55d2c2':'#4c6b99',r:23});
        label(s,x+w/2,y+h/2,27,!i&&!history.length?'#7f95b0':pale);
      });
    },
    result(){return payload;},
    debug(){return {mask,steps:history.length,par,lit:beam.lit,hint,hints,limit,time,status};},
  };
}
