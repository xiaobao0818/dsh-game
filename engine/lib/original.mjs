/* Original is a program format, not another game in GENRE_META. A project owns
 * its rule code, drawing, inputs, scoring, tests and editable level schema. */
import {hashString} from './core-hash.mjs';
import {synthesize} from './exchange.mjs';

export const ORIGINAL_META={id:'original',name:'原创玩法',orientation:'portrait',dimension:'2d',htmlOnly:true,
  defaultTheme:'space',defaultLevels:6,tags:[],hints:[],suffixes:['新章'],summary:'按资料创作独立玩法程序'};

const signals={
  horde:/塔防|造兵|守家|攻城|围山门|tower defense|auto-battle/i,
  merge:/合成(塔防|防守|游戏)|合并(塔|炮)|合成|merge/i,
  prism:/折光|镜片|光路|镜面|反射光束|prism/i,
  sort:/排序|分拣|停车|同色消除|parking|\bsort\b/i,
  survivor:/割草|幸存者|弹幕|僵尸潮|survivor|roguelike/i,
  hook:/钩爪|打捞|摆钩|黄金矿工|\bhook\b/i,
  runner3d:/跑酷|变道|runner|parkour/i,
  ring3d:/穿环|星环|3d.{0,6}飞行|flight/i,
  stack3d:/叠叠|叠高|叠方块|叠塔|stacking/i,
  brick:/弹球|打砖|弹珠|breakout/i,
  idle:/经营|放置|直播|主播|\bidle\b/i,
};

// A theme, platform, generic verb or a word in the title is not a mechanic.
export function needsProgram(text,genre) {
  const t=text.replace(/《[^》]*》/g,'');
  if(!signals[genre]?.test(t))return true;
  const combine=Object.keys(signals).filter(k=>signals[k].test(t));
  if(combine.length>1&&!combine.every(k=>['merge','horde'].includes(k)))return true;
  return /原创玩法|不要套|不要用模板|全新玩法|自定义玩法|结合|融合玩法|卡牌|回合制|推箱|音游|阵营|回溯|推理|对话选择|连线|节奏点击|每次.+(?:获得|消耗)|目标[：:]|剧情分支|不(?:做|要|用).{0,4}(塔防|打捞|合成|放置|排序)/.test(t);
}
export function checkProgram(p) {
  function require(ok,message) {
    if(!ok)throw Object.assign(new Error('原创程序 '+message),{code:'E_ORIGINAL_FORMAT'});
  }
  require(p?.kind==='xiaobao.original.v1','需要 kind=xiaobao.original.v1');
  for(const f of ['title','goal','control','decision','win','lose','source']){
    require(typeof p[f]==='string'&&p[f].trim()&&p[f].length<=(f==='source'?64000:f==='title'?32:300),f+' 为空或过长');
  }
  require(!/[\u0000-\u001f]/.test(p.title),'标题不能含控制字符');
  require(p.orientation==null||['landscape','portrait'].includes(p.orientation),'orientation 无效');
  require(p.count==null||Number.isInteger(p.count)&&p.count>0&&p.count<=60,'count 应为 1–60');
  require(Array.isArray(p.loss)&&p.loss.length>0&&p.loss.length<=180&&p.loss.every(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)),'loss 需要第一关的失败点击序列');
  require(p.gaps==null||Array.isArray(p.gaps)&&p.gaps.every(x=>typeof x==='string'),'gaps 无效');
  require(Array.isArray(p.tuning)&&p.tuning.length<=20,'tuning 需要数组');
  const names=new Set(['id','name','boss','chapter','seed','raw','pending','source','par','waves','wavecount','constructor','prototype','__proto__','关卡','名称','名字','level','关']);
  for(const t of p.tuning) {
    require(/^[a-z][a-zA-Z0-9_]{0,30}$/.test(t?.key)&&typeof t?.label==='string'&&t.label.trim().length&&t.label.length<30,'调参字段名无效');
    for(const n of new Set([t.key.toLowerCase(),t.label.toLowerCase()])) {
      require(!names.has(n),'字段名重复或保留 '+n);
      names.add(n);
    }
    require([t.min,t.max,t.base,t.step??0].every(Number.isFinite)&&t.min<=t.base&&t.base<=t.max,'校验 min/max/base/step '+t.key);
    require(t.decimal===true||[t.min,t.max,t.base,t.step??0].every(Number.isInteger),'整数字段不能有小数 '+t.key);
  }
  if(p.probes!=null){
    require(Array.isArray(p.probes)&&p.probes.length<=24,'probes 上限 24 条');
    for(const probe of p.probes){
      require(Number.isInteger(probe?.level)&&probe.level>=1&&probe.level<=60,'无效测试关卡');
      require(!p.design||(Number.isInteger(probe.requirement)&&p.design.requirements?.[probe.requirement]),'测试对应的需求序号无效');
      require(Array.isArray(probe.taps)&&probe.taps.length>0&&probe.taps.length<=64&&probe.taps.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),'无效测试点击');
      require(probe.expect&&typeof probe.expect==='object'&&!Array.isArray(probe.expect)&&Object.keys(probe.expect).length,'缺少预期状态');
    }
  }
  return p;
}

export function prepareProgram(text,opts) {
  if(opts.program)return checkProgram(opts.program);
  const p=synthesize(text,opts.orientation);
  return p?checkProgram(p):null;
}

export function runtimeProgram(p) {
  if(!p)return null;
  // Source quotes and development decisions belong to the project only.
  const allowed=['kind','title','goal','control','decision','win','lose','tuning','source','loss','count','orientation'];
  return Object.fromEntries(allowed.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]));
}

export function buildOriginal(plan) {
  const p=checkProgram(plan.original);
  const chapters=[],levels=[];
  for(let id=1;id<=plan.levelCount;id++){
    const i=Math.floor((id-1)*Math.min(3,plan.levelCount)/plan.levelCount);
    const chapter=chapters[i] ||= {id:i+1,name:['初探','变奏','精通'][i],levels:[]};
    chapter.levels.push(id);
    const level={id,name:chapter.name+' · '+String(id).padStart(2,'0'),chapter:i+1,boss:id===plan.levelCount,par:8};
    for(const t of p.tuning) level[t.key]=Math.max(t.min,Math.min(t.max,+(t.base+(id-1)*(t.step||0)).toFixed(6)));
    levels.push(level);
  }
  return {genre:'original',title:plan.title,theme:plan.theme,subtitle:plan.subtitle,tagline:plan.tagline,
    slug:'original-'+hashString(plan.title).toString(36)+'-'+plan.seed.toString(36),dimension:'2d',orientation:plan.orientation,
    config:{seed:plan.seed,maxLevel:levels.length,orientation:plan.orientation},original:runtimeProgram(p),levels,chapters,defs:{},
    help:{goal:p.goal,controls:[p.control,p.win],tips:[p.decision,p.lose]}};
}

export async function verifyOriginal(content,probes=[]) {
  if(content.genre!=='original')return null;
  const {proveOriginal}=await import('../rules/original.js');
  const proof=proveOriginal(content,{probes});
  for(const item of proof.levels)content.levels[item.id-1].par=item.taps;
  return proof;
}
