import { GENRE_META } from './genres.mjs';
import { RNG } from '../base/js/core.js';
import { solve } from '../rules/prism.js';

export const meta = GENRE_META.prism;
export function buildContent({theme,title,subtitle,tagline,levelCount=18,seed=1}) {
  const levels = [], chapters = ['初光','星河','长夜'].map(name=>({name,levels:[]}));
  const seen = new Set();
  for (let id=1; id<=levelCount; id++) {
    const t = (id-1)/(levelCount-1);
    const chapter = Math.min(2,Math.floor(t*3));
    const n = 5 + chapter;
    const pairs = id === 1 ? 1 : Math.min(n-1,2+Math.floor(t*3.2));
    const rng = new RNG('prism:'+seed+':'+id);
    const roll = size => Math.floor(rng.next()*size);
    let level;
    // Draw a valid path backwards from a solved board. Vary the columns and
    // vertical direction, then scramble. We never ship a prerecorded solution.
    for (let attempt=0;attempt<100;attempt++) {
      const columns = Array.from({length:n-2},(_,i)=>i+1);
      if (pairs > columns.length) columns.push(n-1);
      while (columns.length > pairs) columns.splice(roll(columns.length),1);
      const source = roll(n);
      let y = source, mask = 0;
      const mirrors = [];
      for (const x of columns) {
        const next = (y+1+roll(n-1)) % n;
        if (next>y) mask |= 3 << mirrors.length;
        mirrors.push([x,y],[x,next]);
        y = next;
      }
      const key = JSON.stringify(mirrors);
      if (seen.has(key)) continue;
      seen.add(key);
      const order = mirrors.map((_,i)=>i);
      const turns = id===1 ? 1 : Math.min(mirrors.length,2+Math.floor(t*6));
      for (let i=0;i<turns;i++) mask ^= 1 << order.splice(roll(order.length),1)[0];
      level = { id, name:chapters[chapter].name+' · '+String(id).padStart(2,'0'), chapter:chapter+1,
        n, source, receiver:y, mirrors, mask, slack:3-chapter, boss:id===levelCount };
      const solution = solve(level,mask);
      if (!solution?.length) { level=null; continue; }
      level.par = solution.length;
      break;
    }
    if (!level) throw new Error('无法构造可解的独立光路 ' + id);
    chapters[chapter].levels.push(id);
    levels.push(level);
  }
  return {genre:meta.id, slug:'prism-'+seed.toString(36), dimension:'2d', theme, title, subtitle, tagline,
    orientation:meta.orientation, levels, chapters, config:{seed,maxLevel:levelCount}, defs:{},
    help:{goal:meta.summary, controls:['点击圆形镜片切换反射方向，光触及的镜心会发亮。','光束穿过每一块镜片，最后从右侧星门离开。','选择提示查看下一步，撤回可恢复一步。','键盘方向键选镜片，空格转动，Z 撤回，H 提示。'],
      tips:['先跟着光束走，找到第一处偏离的镜面。','沿最短路线且不使用提示可获得三星。']}};
}
