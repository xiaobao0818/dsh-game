/* Local, model-free compiler for resources and production chains. An action
 * consumes/produces arbitrary named quantities. No genre or theme dictionary. */
function init(L){return {v:start.slice(),left:L.moves,last:-1};}
function apply(v,i) {
  const a=actions[i];
  if(a.cost.some((n,j)=>n>v[j]))return null;
  return v.map((n,j)=>n-a.cost[j]+a.gain[j]);
}
function outcome(s,L){
  if(s.v[goal]>=L.quota)return 'won';
  if(s.left<=0||actions.every((_,i)=>!apply(s.v,i)))return 'lost';
  return 'playing';
}
function route(L,expect) {
  const queue=[{...init(L),log:[]}],seen=new Set();
  for(let n=0;n<queue.length&&n<9000;n++){
    const s=queue[n],key=s.left+':'+s.v.join(',');
    if(seen.has(key))continue;
    seen.add(key);
    const state=outcome(s,L);
    if(state===expect)return s.log;
    if(state!=='playing')continue;
    for(let i=0;i<actions.length;i++){
      const v=apply(s.v,i);
      if(v)queue.push({v,left:s.left-1,log:s.log.concat(i)});
    }
  }
  return [];
}
function rect(i){
  const wide=W>H, dy=(wide?480:536)/actions.length;
  return [wide?658:40,(wide?144:628)+i*dy,wide?572:640,dy-12];
}
function tap(s,x,y,L){
  for(let i=0;i<actions.length;i++){
    const [a,b,w,h]=rect(i);
    if(x<a||y<b||x>a+w||y>b+h)continue;
    const v=apply(s.v,i);
    if(v){s.v=v;s.left--;s.last=i;s.score=100*s.v[goal]+s.left;}
    return;
  }
}
function bot(s,L){
  if(!path)path=route(L,'won');
  const index=path[L.moves-s.left];
  if(index==null)return null;
  const [x,y,w,h]=rect(index);
  return [x+w/2,y+h/2];
}
function draw(s,g,L,t) {
  const wide=W>H,mint='#55ebca',orange='#ffb451',ivory='#f2f4ea',gray='#97aebe',cx=wide?320:360;
  g.box(0,0,W,H,'#0c1b28');
  for(let x=28;x<W;x+=48)for(let y=28;y<H;y+=48)g.circle(x,y,1,'#254359');
  g.text('生 产 线   /   '+String(L.id).padStart(2,'0'),42,54,23,mint,'left');
  g.text('剩余 '+s.left+' 步',W-104,54,25,ivory,'right');
  const y=255,ratio=Math.min(s.v[goal]/L.quota,1);
  g.ring(cx,y,123,'#1d3c51',19);
  for(let i=0;i<52;i++){
    const a=i*Math.PI/26-1.57;
    g.line(cx+113*Math.cos(a),y+113*Math.sin(a),cx+132*Math.cos(a),y+132*Math.sin(a),i/52<ratio?mint:'#476073',8);
  }
  g.text(names[goal],cx,y-43,26,mint);
  g.text(s.v[goal]+' / '+L.quota,cx,y+15,41,ivory);
  g.text('交 付 目 标',cx,y+63,18,gray);
  const keys=names.map((_,i)=>i).filter(i=>i!==goal), gap=(cx*2-54)/keys.length;
  keys.forEach((i,j)=>{
    const x=27+gap*(j+.5);
    g.box(x-gap/2+6,420,gap-12,128,'#163245',20);
    g.text(names[i],x,457,22,gray);g.text(s.v[i],x,506,40,orange);
  });
  if(!wide)g.text('选 择 工 序',40,589,22,gray,'left');
  actions.forEach((a,i)=>{
    const [x,y,w,h]=rect(i),ok=!!apply(s.v,i);
    g.box(x,y,w,h,ok?(i===s.last?'#1e635e':'#234959'):'#172933',16);
    g.box(x,y+14,6,h-28,ok?mint:'#425060',3);
    g.text(a.label,x+24,y+h/2,26,ok?ivory:gray,'left');
    const cost=a.cost.map((v,k)=>v?names[k]+' −'+v:'').filter(Boolean).join('  ');
    const gain=a.gain.map((v,k)=>v?names[k]+' +'+v:'').filter(Boolean).join('  ');
    g.text(cost||'免费',x+w-24,y+h/2-16,21,ok?orange:gray,'right');
    g.text(gain,x+w-24,y+h/2+16,21,ok?mint:gray,'right');
  });
  g.text('在步数耗尽前交付 '+L.quota+' 份'+names[goal],W/2,H-58,24,ivory);
}

export function synthesize(text,orientation) {
  const clauses=text.split(/[；;。\n]/).map(s=>s.trim().replace(/^[-*]\s*/,'')).filter(Boolean);
  const begin=clauses.find(s=>/初始/.test(s));
  const end=text.match(/(?:目标|交付)\s*[:：]?\s*([\u4e00-\u9fffA-Za-z]{1,8}?)\s*(?:达到|至少|为|[=≥]|>=)?\s*(\d+)/);
  if (!begin||!end)return null;
  const pairs=[...begin.split('初始').pop().matchAll(/([\u4e00-\u9fffA-Za-z]{1,6}?)\s*(?:=|为|[:：])?\s*(\d+)/g)];
  const names=pairs.map(x=>x[1]),start=pairs.map(x=>+x[2]),goal=names.indexOf(end[1]);
  const moves=+(text.match(/(?:限|最多|共)\s*(\d+)\s*步/)?.[1]||12);
  if(goal<0||names.length<2||names.length>6||new Set(names).size!==names.length||moves>60)return null;
  const actions=[];
  const rest=[];
  for(const part of clauses) {
    if(part===begin||/^#|^(?:目标|限|共|最多|交付|\d+关|每关增加)/.test(part))continue;
    const m=part.match(/^([\u4e00-\u9fffA-Za-z]{1,8})\s*[:：]\s*(.+)/);
    if(!m){if(!/^《[^》]+》$/.test(part))rest.push(part);continue;}
    const cost=start.map(()=>0),gain=cost.slice();
    const tail=m[2].replace(/(消耗|花费|获得|产出|增加|扣除|[+-])\s*(\d+)\s*([\u4e00-\u9fffA-Za-z]+?)(?=\s*(?:[，,、+ -]|消耗|获得|产出|$))/g,
      (all,op,n,name)=>{
        if(!names.includes(name))name=name.replace(/^[个份点]/,'');
        if(!names.includes(name))return all;
        (/消耗|花费|扣除|-/.test(op)?cost:gain)[names.indexOf(name)]+=+n;
        return '';
      }).replace(/[，,、\s]/g,'');
    if(tail||!gain.some(Boolean))return null;
    actions.push({label:m[1],cost,gain});
  }
  if(actions.length<2||actions.length>5)return null;
  const quota=+end[2],step=+(text.match(/每关增加\s*(\d+)/)?.[1]||0);
  // Produce a losing input sequence by exploring the parsed transitions.
  let loss, queue=[{v:start,log:[]}];
  const keys=new Set();
  for(let i=0;i<queue.length&&i<9000;i++){
    const {v,log}=queue[i],key=log.length+':'+v;
    if(keys.has(key)||v[goal]>=quota)continue;
    keys.add(key);
    const available=actions.filter(a=>a.cost.every((n,j)=>v[j]>=n));
    if(log.length===moves||!available.length){loss=log;break;}
    for(const a of available)queue.push({v:v.map((n,j)=>n-a.cost[j]+a.gain[j]),log:log.concat(actions.indexOf(a))});
  }
  if(!loss?.length)return null;
  const wide=orientation?orientation==='landscape':/横屏|landscape/i.test(text);
  const point=i=>wide?[940,144+(i+.5)*480/actions.length-6]:[360,628+(i+.5)*536/actions.length-6];
  const first=actions[loss[0]];
  const expected=start.map((v,i)=>v-first.cost[i]+first.gain[i]);
  const source='const {names,start,actions,goal}='+JSON.stringify({names,start,actions,goal})+';\nlet path=null;\n'+
    [init,apply,outcome,route,rect,tap,bot,draw].join('\n');
  return {kind:'xiaobao.original.v1',title:text.match(/《([^》]+)》/)?.[1]||end[1]+'工坊',
    orientation:wide?'landscape':'portrait',count:step?6:1,
    goal:'规划工序，完成'+end[1]+'交付',win:'产出达到本关目标',lose:'用尽步数或没有可执行工序',
    control:'点击工序按钮，消耗原料并获得产物',decision:'优先累积原料还是提前生产成品',
    tuning:[{key:'moves',label:'步数',base:moves,min:1,max:60},{key:'quota',label:'目标',min:1,max:10000,base:quota,step}],
    loss:loss.map(point),probes:[{level:1,taps:[point(loss[0])],expect:{v:expected,left:moves-1}}],
    gaps:rest.map(x=>'待核对 '+x.slice(0,100)),source};
}
