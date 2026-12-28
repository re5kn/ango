// 回路図の見た目のテスト: node nodes/tests/circuit.js
// 全ステージの模範解答で、並べたノードが重ならないこと・線が縦と横だけで両端がピンに届き、ノードの上を通らないことを確かめる
const C = require('../js/circuit.js');
const V = require('../js/vertical.js');
const { DEFS } = require('../js/engine.js');
const SOL = require('./solutions.js');

// 横向きの画面での大きさとピンの位置（circuit.css に合わせる）
const size = (n) => {
  const d = DEFS[n.type];
  if (n.type === 'get') return { w: 96, h: 20 };
  if (d.compact) return { w: 140, h: 60 };
  return { w: n.type === 'set' ? 220 : 190, h: 40 + 20 * Math.max(d.ins.length, d.outs.length) };
};
function pin(n, side, name) {
  const d = DEFS[n.type];
  const { w } = size(n);
  const k = (side === 'in' ? d.ins : d.outs).findIndex((p) => p.name === name);
  const y = n.type === 'get' ? 10 : d.compact ? (side === 'out' ? 30 : 20 + 20 * k) : 40 + 20 * k;
  return { x: side === 'in' ? 11 : w - 11, y };
}

let fail = 0;
let count = 0;
let through = 0;
for (const id in SOL) {
  [].concat(SOL[id]).forEach((make, k) => {
    const g = make();
    const byId = Object.fromEntries(g.nodes.map((x) => [x.id, x]));
    const pos = V.layout(g, (i) => { const s = size(byId[i]); return { w: s.h, h: s.w }; }, undefined, { gap: 40, indent: 0, row: 330, side: 34, between: 30 });
    const rects = g.nodes.map((n) => ({ id: n.id, x: pos[n.id].y, y: pos[n.id].x, ...size(n) }));
    const at = Object.fromEntries(rects.map((r) => [r.id, r]));
    const errors = [];
    rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) errors.push(`${a.id} と ${b.id} が重なる`);
    }));
    const links = g.links.map((l) => {
      const [p, q] = [pin(byId[l.from[0]], 'out', l.from[1]), pin(byId[l.to[0]], 'in', l.to[1])];
      const [a, b] = [at[l.from[0]], at[l.to[0]]];
      return { a: { x: a.x + p.x, y: a.y + p.y }, b: { x: b.x + q.x, y: b.y + q.y }, from: l.from.join('.'), to: l.to.join('.') };
    });
    // 縦向きは縦と横を入れかえただけなので、同じ図を入れかえて渡せば、入れかえた同じ線になる
    const f = (p) => ({ x: p.y, y: p.x });
    const w = C.wires(links, rects, { hop: true });
    const t = C.wires(links.map((l) => ({ ...l, a: f(l.a), b: f(l.b) })), rects.map((r) => ({ x: r.y, y: r.x, w: r.h, h: r.w })), { hop: true, vertical: true });
    if (JSON.stringify(w.lines) !== JSON.stringify(t.lines.map((ps) => ps.map(f)))) errors.push('縦向きの線が横向きと合わない');
    w.lines.forEach((ps, i) => {
      const name = `${links[i].from} → ${links[i].to}`;
      const [s, e] = [ps[0], ps[ps.length - 1]];
      if (s.x !== links[i].a.x || s.y !== links[i].a.y || e.x !== links[i].b.x || e.y !== links[i].b.y) errors.push(`${name} がピンに届かない`);
      if (/NaN|undefined/.test(w.paths[i])) errors.push(`${name} がひけない`);
      for (let m = 1; m < ps.length; m++) {
        const [p, q] = [ps[m - 1], ps[m]];
        if (p.x !== q.x && p.y !== q.y) errors.push(`${name} がななめ`);
        // 足の分（18px）を除いた本体の上を通らない
        for (const r of rects) {
          if (Math.max(p.x, q.x) > r.x + 18 && Math.min(p.x, q.x) < r.x + r.w - 18 && Math.max(p.y, q.y) > r.y && Math.min(p.y, q.y) < r.y + r.h) errors.push(`${name} が ${r.id} の上を通る`);
        }
      }
      through++;
    });
    count++;
    if (errors.length) { fail++; console.log(`✗ ${id}#${k + 1}: ${errors.join(' / ')}`); }
  });
}
if (fail) { console.log(`${fail} 件失敗`); process.exit(1); }
console.log(`すべて成功（${count} グラフ、線 ${through} 本）`);
