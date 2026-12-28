// 配線のテスト: node clock/tests/wires.js
// 模範解答の部品をいろいろな場所に置き、線が縦と横だけで両端の足に届き、部品の上を通らないことを確かめる
const { wires } = require('../js/wires.js');
const { PARTS } = require('../js/engine.js');
const SOL = require('./solutions.js');

let seed = 1;
const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
let fail = 0;
let count = 0;
for (const id in SOL) {
  for (let k = 0; k < 60; k++) {
    const c = SOL[id];
    // 160×100 のます目に1つずつ、少しずらして置く
    const cells = Array.from({ length: 24 }, (_, i) => i);
    const at = {};
    for (const p of c.parts) {
      const [cell] = cells.splice(rnd(cells.length), 1);
      at[p.id] = { ...PARTS[p.type], x: (cell % 6) * 160 + rnd(3) * 10, y: 20 + Math.floor(cell / 6) * 100 + rnd(2) * 10 };
    }
    const links = c.wires.map((w) => {
      const [a, b] = [at[w.from], at[w.to[0]]];
      return { a: { x: a.x + a.w, y: a.y + a.out }, b: { x: b.x, y: b.y + b.ins[w.to[1]] }, from: w.from, to: w.to.join('.') };
    });
    const r = wires(links, Object.values(at));
    const errors = [];
    r.lines.forEach((ps, i) => {
      const [s, e] = [ps[0], ps[ps.length - 1]];
      if (s.x !== links[i].a.x || s.y !== links[i].a.y || e.x !== links[i].b.x || e.y !== links[i].b.y) errors.push('足に届かない');
      if (/NaN|undefined/.test(r.paths[i])) errors.push('線がひけない');
      for (let m = 1; m < ps.length; m++) {
        const [p, q] = [ps[m - 1], ps[m]];
        if (p.x !== q.x && p.y !== q.y) errors.push('ななめの線');
        for (const n in at) {
          const b = at[n];
          if (Math.max(p.x, q.x) > b.x + 20 && Math.min(p.x, q.x) < b.x + b.w - 20 && Math.max(p.y, q.y) > b.y && Math.min(p.y, q.y) < b.y + b.h) errors.push(`${links[i].from}→${links[i].to} が ${n} の上を通る`);
        }
      }
      count++;
    });
    if (errors.length) { fail++; console.log(`✗ ${id}#${k}: ${errors.join(' / ')}`); }
  }
}
if (fail) { console.log(`${fail} 件失敗`); process.exit(1); }
console.log(`すべて成功（線 ${count} 本）`);
