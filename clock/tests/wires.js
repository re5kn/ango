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

// 縦向き：並べた回路で、部品が重ならず紙に入り、線が部品の上も紙の外も通らないこと
const V = require('../js/vertical.js');
for (const id in SOL) {
  const c = JSON.parse(JSON.stringify(SOL[id]));
  V.arrange(c, 560);
  const errors = [];
  const box = (p) => { const g = V.GEO[p.type]; return { id: p.id, x: p.vx, y: p.vy, w: g.w, h: g.h, b1: p.vy + g.body[0], b2: p.vy + g.body[1] }; };
  const at = Object.fromEntries(c.parts.map((p) => [p.id, p]));
  const boxes = c.parts.map(box);
  boxes.forEach((a, i) => {
    if (a.x < 0 || a.x + a.w > V.W || a.y < 0) errors.push(`${a.id} が紙の外`);
    for (const b of boxes.slice(i + 1)) if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) errors.push(`${a.id} と ${b.id} が重なる`);
  });
  const links = c.wires.map((w) => {
    const [p, q] = [at[w.from], at[w.to[0]]];
    return { a: { x: p.vx + V.GEO[p.type].out, y: p.vy + V.GEO[p.type].h }, b: { x: q.vx + V.GEO[q.type].ins[w.to[1]], y: q.vy }, from: w.from, to: w.to.join('.') };
  });
  const r = wires(links, boxes.map((b) => ({ x: b.x, y: b.b1 - 18, w: b.w, h: b.b2 - b.b1 + 36 })), { flow: 'down', max: V.W });
  r.lines.forEach((ps, i) => {
    const e = ps[ps.length - 1];
    if (ps[0].x !== links[i].a.x || ps[0].y !== links[i].a.y || e.x !== links[i].b.x || e.y !== links[i].b.y) errors.push('足に届かない');
    if (/NaN|undefined/.test(r.paths[i])) errors.push('線がひけない');
    for (let m = 1; m < ps.length; m++) {
      const [p, q] = [ps[m - 1], ps[m]];
      if (p.x !== q.x && p.y !== q.y) errors.push('ななめの線');
      if (p.x < 0 || p.x > V.W) errors.push('線が紙の外');
      for (const b of boxes) if (Math.max(p.y, q.y) > b.b1 + 2 && Math.min(p.y, q.y) < b.b2 - 2 && Math.max(p.x, q.x) > b.x && Math.min(p.x, q.x) < b.x + b.w) errors.push(`${links[i].from}→${links[i].to} が ${b.id} の上を通る`);
    }
    count++;
  });
  // 横向きに並べなおしても、重ならず紙に入ること
  for (const H of [400, 540]) {
    if (H === 400 && c.parts.length > 9) continue;
    for (const p of c.parts) Object.assign(p, p.type === 'in' ? { x: 40, y: 80 } : p.type === 'out' ? { x: 820, y: 80 } : {});
    V.arrangeH(c, PARTS, 960, H);
    c.parts.forEach((a, i) => {
      const A = PARTS[a.type];
      if (a.x < 0 || a.x + A.w > 960 || a.y < 0 || a.y + A.h > H) errors.push(`横向き: ${a.id} が紙の外`);
      for (const b of c.parts.slice(i + 1)) { const B = PARTS[b.type]; if (a.x < b.x + B.w && b.x < a.x + A.w && a.y < b.y + B.h && b.y < a.y + A.h) errors.push(`横向き: ${a.id} と ${b.id} が重なる`); }
    });
  }
  if (errors.length) { fail++; console.log(`✗ 縦 ${id}: ${errors.join(' / ')}`); }
}
if (fail) { console.log(`${fail} 件失敗`); process.exit(1); }
console.log(`すべて成功（線 ${count} 本）`);
