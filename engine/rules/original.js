/* New games run inside a separate QuickJS heap. Only JSON and drawing commands
 * cross this boundary. Never import the authored source into Node or the DOM. */
import { VM } from '../vendor/quickjs.js';

function openGame(content, level, W, H) {
  const vm=VM.newContext();
  let deadline=0, dispatch, closed=false;
  vm.runtime.setMemoryLimit(12*1024*1024);
  vm.runtime.setMaxStackSize(384*1024);
  vm.runtime.setInterruptHandler(()=>Date.now()>deadline);
  function dispose() {
    if (closed) return;
    closed=true;
    dispatch?.dispose();
    vm.dispose();
  }
  function take(r) {
    if (!r.error) return r.value;
    const e=r.error;
    let message='运行超时或程序异常';
    try {
      // Do not enumerate objects supplied by the guest.
      if (vm.typeof(e)==='string') message=vm.getString(e);
      else if (Date.now()<=deadline) {
        const v=vm.getProp(e,'message');
        if (vm.typeof(v)==='string') message=vm.getString(v);
        v.dispose();
      }
    } finally {e.dispose();}
    throw new Error('原创规则 · '+message.slice(0,500));
  }
  const code=`(function(){
    "use strict";
    const W=${W},H=${H},L=Object.freeze(${JSON.stringify({...level,seed:content.config.seed})});
    let seed=(L.seed+L.id*2654435761)>>>0;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    Math.random=rand;
    const game=(function(){
      ${content.original.source}
      return {init,tap,draw,outcome,bot,cover:typeof cover==='function'?cover:null,tick:typeof tick==='function'?tick:null,input:typeof input==='function'?input:null};
    })();
    const state=game.init(L);
    if (!state || typeof state!=='object') throw Error('init 必须返回状态对象');
    const snapshot=()=>JSON.stringify(state,(_,v)=>{
      if(typeof v==='number'&&!Number.isFinite(v))throw Error('状态中出现非有限数字');
      return v;
    });
    const copy=()=>JSON.parse(snapshot());
    const list=[];
    const g=Object.create(null);
    for(const k of ['box','line','circle','ring','text','poly']){
      g[k]=(...args)=>{if(list.length>=900) throw Error('单帧图元超额');list.push([k,...args])};
    }
    return function(payload){
      try {
        const [op,...args]=JSON.parse(payload);
        if(op==='cover'){list.length=0;if(game.cover)game.cover(g);return JSON.stringify(list)}
        if(op==='draw'){list.length=0; game.draw(copy(),g,L,args[0]);return JSON.stringify(list)}
        if(op==='bot')return JSON.stringify(game.bot(copy(),L)??null);
        if(op==='state')return snapshot();
        if(op==='tap')game.tap(state,args[0],args[1],L);
        if(op==='input' && game.input)game.input(state,...args,L);
        if(op==='tick' && game.tick)game.tick(state,args[0],L);
        return JSON.stringify([game.outcome(state,L)??'playing',!!game.tick,!!game.input,state.score??null]);
      }catch(e){throw String(e)+' '+String(e.stack||'').slice(0,300)}
    };
  })()`;
  try {
    deadline=Date.now()+150;
    dispatch=take(vm.evalCode(code,'game.js'));
    if (vm.typeof(dispatch)!=='function') throw new Error('玩法程序没有正确初始化');
  }catch(e){dispose();throw e;}
  function call(op,...args) {
    if (closed) throw new Error('实例已释放');
    const input=vm.newString(JSON.stringify([op,...args]));
    let value;
    try {
      deadline=Date.now()+60;
      value=take(vm.callFunction(dispatch,vm.undefined,input));
      if (vm.typeof(value)!=='string') throw new Error(op+' 返回值须可序列化');
      const json=vm.getString(value);
      if (json.length>160000) throw new Error(op+' 返回数据过大');
      return JSON.parse(json);
    } finally {value?.dispose();input.dispose();}
  }
  return {call,dispose};
}

const numeric=n=>Number.isFinite(n)&&Math.abs(n)<=50000;
const color=c=>typeof c==='string'&&/^(#[0-9A-Fa-f]{3,8}|rgba?\([\d., %]+\)|[A-Za-z]{3,20})$/.test(c);
function paint(ctx,commands) {
  if (!Array.isArray(commands)||commands.length<1||commands.length>900) throw new Error('draw 必须绘制场景');
  for (const row of commands) {
    const [op,a,b,c,d,e,f]=row;
    const bad=()=>{throw new Error('绘制参数错误 '+JSON.stringify(row).slice(0,150));};
    switch(op) {
      case 'box':
        if (![a,b,c,d,f??0].every(numeric)||!color(e)) bad();
        if(ctx){ctx.fillStyle=e;ctx.beginPath();if(f&&ctx.roundRect)ctx.roundRect(a,b,c,d,Math.max(0,f));else ctx.rect(a,b,c,d);ctx.fill();}
        break;
      case 'circle': case 'ring':
        if (![a,b,c,e??1].every(numeric)||!color(d)||c<0) bad();
        if(ctx){ctx.beginPath();ctx.arc(a,b,c,0,2*Math.PI);if(op==='circle'){ctx.fillStyle=d;ctx.fill();}else{ctx.strokeStyle=d;ctx.lineWidth=e||2;ctx.stroke();}}
        break;
      case 'line':
        if (![a,b,c,d,f??2].every(numeric)||!color(e)) bad();
        if(ctx){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=e;ctx.lineWidth=f||2;ctx.stroke();}
        break;
      case 'poly':
        if(!Array.isArray(a)||a.length<6||a.length%2||a.length>256||!a.every(numeric)||!color(b))bad();
        if(ctx){ctx.beginPath();for(let i=0;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);ctx.closePath();ctx.fillStyle=b;ctx.fill();}
        break;
      case 'text':
        if (!['string','number'].includes(typeof a)||String(a).length>256||![b,c,d].every(numeric)||d<1||d>256||!color(e)) bad();
        if(ctx){ctx.font='bold '+d+'px system-ui,sans-serif';ctx.textAlign=['left','right'].includes(f)?f:'center';ctx.textBaseline='middle';ctx.fillStyle=e;ctx.fillText(String(a),b,c);}
        break;
      default: bad();
    }
  }
}

function confirmPoint(point,W,H) {
  if(!Array.isArray(point)||point.length!==2||!point.every(numeric)||point[0]<=0||point[0]>=W||point[1]<=0||point[1]>=H||
    (point[0]>=W-74&&point[0]<=W-18&&point[1]>=16&&point[1]<=72))throw new Error('点击越界或命中暂停按钮 '+JSON.stringify(point));
  return point;
}
let coverContent,coverArt;
export function titleArt(ctx,W,H,t,content) {
  if(coverContent!==content){
    const guest=openGame(content,content.levels[0],W,H);
    try{coverArt=guest.call('cover');coverContent=content;}finally{guest.dispose();}
  }
  ctx.save();
  if(coverArt.length) paint(ctx,coverArt);
  else{
    const p=content.theme.palette;
    const sky=ctx.createLinearGradient(0,0,W,H);
    sky.addColorStop(0,p.sky[0]);sky.addColorStop(.55,p.sky[1]);sky.addColorStop(1,p.ink);
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.translate(W/2,H*(W>H?.49:.36));ctx.scale(W>H?.68:1,W>H?.68:1);
    for(let i=0;i<3;i++){
      ctx.rotate(Math.PI/3);
      ctx.beginPath();ctx.ellipse(0,0,152,54,0,0,Math.PI*2);
      ctx.lineWidth=3;ctx.strokeStyle=p.accent;ctx.stroke();
      ctx.fillStyle=p.hero;ctx.beginPath();ctx.arc(152*Math.cos(t+i),54*Math.sin(t+i),10,0,2*Math.PI);ctx.fill();
    }
    ctx.fillStyle=p.gold;ctx.beginPath();ctx.arc(0,0,25,0,2*Math.PI);ctx.fill();
  }
  ctx.restore();
}

export function createRule(svc) {
  const {content,level,W,H}=svc;
  const guest=openGame(content,level,W,H);
  let status='playing',animated=false,extra=false,time=0,taps=0,next=0,payload=null;
  const call=guest.call;
  function run(...args) {
    const [state,clocked,hasInput,score]=call(...args);
    if (!['playing','won','lost'].includes(state)) throw new Error('outcome 应返回 playing/won/lost');
    animated=clocked;extra=hasInput;status=state;
    if (state!=='playing' && !payload) {
      payload={win:state==='won',taps,time,score:Number.isFinite(score)?score:(state==='won'?Math.max(100,1200-taps*5):0),
        stars:state==='won'?(taps<=level.par?3:taps<=level.par*1.5?2:1):0,detail:taps+' 次操作'};
      svc.finish(payload);
    }
  }
  function pointer(kind,x,y,key) {
    if (status!=='playing') return;
    if (kind==='down') {
      taps++;run('tap',x,y);
      svc.audio?.sfx('click');
    } else if(extra) run('input',kind,x,y,key||'');
  }
  function play(point) {
    const [x,y]=confirmPoint(point,W,H);
    pointer('down',x,y);pointer('up',x,y);
  }
  function hint() {
    const p=call('bot');
    return p===null?null:confirmPoint(p,W,H);
  }
  return {
    get status(){return status;},
    init(){run('start');},
    checkCover(){const commands=call('cover');if(commands.length)paint(null,commands);},
    update(dt){time+=dt;if(animated&&status==='playing')run('tick',dt);},
    bot(){if(time+1e-6>=next&&status==='playing'){next=time+.2;const p=hint();if(p)play(p);}},
    pointer,play,hint,dispose:guest.dispose,
    state(){return call('state');},
    drawWorld(ctx,t){const cmds=call('draw',t||0);paint(ctx,cmds);return cmds.length;},
    drawHUD(){},result(){return payload;},
    debug(){return {time,taps,status,animated};}
  };
}

/* Replay uses a fresh guest and never calls bot. A bot cannot award itself a
 * victory by changing closure state. Enforce a real losing route as well. */
export function proveOriginal(content,{timeout=14000,probes=[]}={}) {
  const until=Date.now()+timeout, wide=content.orientation==='landscape';
  const results=[];
  for (const level of content.levels) {
    const make=()=>createRule({level,content,W:wide?1280:720,H:wide?720:1280,finish(){}});
    const trial=(mode,route=[])=>{
      const r=make();
      try {
        r.init();
        if(r.status!=='playing') throw new Error('未操作就已结算');
        if(level.id===1&&mode==='solve')r.checkCover();
        const initial=JSON.stringify(r.state()), shapes=r.drawWorld(null,0);
        let changed=false, frame=0, cursor=0;
        const log=[];
        for(;r.status==='playing'&&frame<7200;frame++) {
          if(Date.now()>until)throw new Error('验证超时，请简化逻辑');
          if(frame%12===0) {
            const step=frame/12;
            let point;
            if(mode==='solve') point=r.hint();
            else if(mode==='loss') point=route[step];
            else if(route[cursor]?.frame===frame)point=route[cursor++].point;
            if(point) {
              r.play(point);
              log.push({frame,point});
              if(JSON.stringify(r.state())!==initial)changed=true;
              if(mode==='solve'&&log.length===1&&(!changed||frame!==0))throw Error('首帧 bot 必须提供一次改变状态的操作');
              if(log.length<=3)r.drawWorld(null,frame/60);
            }
            if(!r.debug().animated && r.status==='playing' && !point)break;
          }
          r.update(1/60);
        }
        if(mode==='idle') {
          if(r.status==='won')throw new Error('无输入即可过关');
          return {status:r.status};
        }
        if(mode==='loss') {
          if(r.status!=='lost'||!log.length)throw new Error('首关失败路径未触发失败');
        } else if(r.status!=='won'||!log.length||!changed) {
          throw new Error(mode+' 未通过，结束状态 '+r.status+'，点击 '+log.length+' 次，状态 '+JSON.stringify(r.state()).slice(0,240));
        }
        r.drawWorld(null,frame/60);
        return {log,shapes};
      } finally {r.dispose();}
    };
    try {
      const solved=trial('solve');
      const replay=trial('replay',solved.log);
      const idle=trial('idle');
      if(level.id===1)trial('loss',content.original.loss);
      results.push({id:level.id,taps:replay.log.length,first:replay.log[0].point,shapes:solved.shapes,idle:idle.status});
    } catch(e) {throw Object.assign(new Error('第 '+level.id+' 关 · '+e.message),{code:'E_ORIGINAL_PROOF'});}
  }
  const assertions=[];
  for(const [index,p] of probes.entries()){
    if(Date.now()>until)throw Error('需求验证超时');
    const level=content.levels[p.level-1];
    if(!level)throw Error('需求验证关卡不存在 '+p.level);
    const r=createRule({level,content,W:wide?1280:720,H:wide?720:1280,finish(){}});
    try{
      r.init();
      const start=r.state();
      for(const point of p.taps){
        if(r.status!=='playing')throw Error('测试路径在最后一次点击之前已经结算');
        r.play(point);
      }
      const state=r.state();
      let changed=false;
      for(const [field,value] of Object.entries(p.expect)) {
        const actual=state[field];
        if(!Object.hasOwn(state,field)||JSON.stringify(actual)!==JSON.stringify(value))
          throw Error('需求测试 '+(index+1)+' 第 '+p.level+' 关 '+field+' 预期 '+JSON.stringify(value)+'，实际 '+JSON.stringify(actual));
        if(JSON.stringify(start[field])!==JSON.stringify(actual))changed=true;
      }
      if(!changed)throw Error('需求测试必须检查至少一个因玩家操作而改变的状态字段');
      assertions.push({level:p.level,requirement:p.requirement,fields:Object.keys(p.expect),taps:p.taps.length,ok:true});
    }finally{r.dispose();}
  }
  return {replayed:results.length,loss:true,levels:results,assertions};
}
