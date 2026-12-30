import { compileLevels, designFor, patchValue } from './level-design.js';

const $ = id => document.getElementById(id);
const frame = $('game'), form = $('fields');
let game, original, plan, current = 1, working;
const edits = new Map();
function message(text,error=false) {
  $('status').classList.toggle('error',error);
  $('status').textContent = text;
}
function live(id,changes) {
  const content = structuredClone(original);
  // Use the same compiler as forge, including wave budgets and star thresholds.
  const table = content.levels.map(l => ({id:l.id,name:l.name,...(l.id===id?changes:{})}));
  compileLevels(content,{gameplay:{rules:[]},levels:{table}});
  return content.levels.find(l=>l.id===id);
}
function preview(bot=false) {
  if (!working || !form.reportValidity()) return;
  game.content.levels[current-1]=structuredClone(working);
  game.startLevel(current);
  if (bot) {
    const t=performance.now();
    const outcome=game.fastForward(600);
    if (outcome!=='playing') game.finishLevel();
    const score=game.result?.payload?.score;
    message((outcome==='won'?'通关':outcome==='lost'?'失败':'超过 600 秒')+
      (score!=null?' · 得分 '+score:'')+' · 计算用时 '+Math.round(performance.now()-t)+' ms',outcome!=='won');
  } else {
    frame.focus(); message('第 '+current+' 关 · 独立试玩，不写入存档');
  }
}
function refresh() {
  const buttons=$('levels').children;
  for (const button of buttons) {
    button.setAttribute('aria-current',String(+button.value===current));
    button.classList.toggle('changed',edits.has(+button.value));
  }
  $('count').textContent=edits.size+' 关有修改';
  $('export').disabled=!edits.size || !working;
  $('reset').disabled=!edits.has(current) && !!working;
}
function select(id) {
  current=id;
  const level=original.levels[id-1], beat=plan.beats.find(b=>id<=b.to);
  $('which').textContent='第 '+id+' 关';
  $('beat').textContent=beat.goal+' · '+beat.from+' – '+beat.to;
  $('review').textContent=beat.review;
  working=live(id,edits.get(id));
  form.replaceChildren();
  for (const field of [{key:'name',label:'关卡名称'},...plan.tuning]) {
    const label=document.createElement('label'), input=document.createElement('input');
    label.textContent=field.label;
    input.name=field.key;
    input.required=true;
    if (field.key!=='name') {
      input.type='number'; input.min=field.min; input.max=field.max; input.step=field.integer?'1':'any';
      const note=document.createElement('small');
      note.textContent=field.min+' – '+field.max;
      label.append(note);
    }
    input.value=edits.get(id)?.[field.key] ?? patchValue(level,field.key);
    label.append(input); form.append(label);
  }
  refresh();
  preview();
}
form.onsubmit=e=>{e.preventDefault();preview();};
form.oninput=()=>{
  const changes={}, level=original.levels[current-1];
  try {
    if (!form.checkValidity()) throw new Error('请检查红色字段的数值范围');
    for (const input of form.elements) {
      const value=input.type==='number' ? input.valueAsNumber : input.value.trim();
      if (value==='') throw new Error('名称不能为空');
      if (value!==patchValue(level,input.name)) changes[input.name]=value;
    }
    working=live(current,changes);
    if (Object.keys(changes).length) edits.set(current,changes);
    else edits.delete(current);
    message('数据已更新，点击重新试玩或试跑');
  } catch(e) { working=null; message(e.message,true); }
  refresh();
};
$('play').onclick=()=>preview();
$('bot').onclick=()=>preview(true);
$('reset').onclick=()=>{edits.delete(current);select(current);};
$('export').onclick=()=>{
  const rows=[...edits].map(([id,changes])=>({id,changes,before:Object.fromEntries(
    Object.keys(changes).map(key=>[key,patchValue(original.levels[id-1],key)]))}));
  const patch={kind:'xiaobao.levels.v1',slug:original.slug,genre:original.genre,rows};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(patch,null,2)],{type:'application/json'}));
  link.download='levels-'+original.slug+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  message('已导出 '+rows.length+' 关改动，等待应用');
};

function boot() {
  if (game || !frame.contentWindow.__game) return;
  game=frame.contentWindow.__game;
  frame.contentDocument.getElementById('boot')?.remove();
  original=structuredClone(game.content);
  plan=designFor(original.genre,original.levels.length,original.original);
  $('title').textContent=original.title;
  $('decision').textContent='核心取舍 · '+plan.decision;
  $('metric').textContent=plan.playtestMetric;
  for (const level of original.levels) {
    const b=document.createElement('button');
    b.textContent=String(level.id).padStart(2,'0');
    b.value=level.id;b.title=level.name;
    b.onclick=()=>select(level.id);
    $('levels').append(b);
  }
  select(1);
}
// A game with a WebAssembly runtime may become ready after the iframe load event.
frame.addEventListener('load',boot);
let frames=0;
const poll=()=>{boot();if(!game&&frames++<600)requestAnimationFrame(poll);};
requestAnimationFrame(poll);
boot();
