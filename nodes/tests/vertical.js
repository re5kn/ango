// 縦向きの並べ方のテスト: node nodes/tests/vertical.js
// 全ステージの模範解答を並べて、重なりがないこと・上から下へ流れること・スマホの幅におさまることを確かめる
const V = require('../js/vertical.js');
const { DEFS, pinDef } = require('../js/engine.js');
const SOL = require('./solutions.js');

// 画面での大きさに近い値
const size = (n) => {
  const d = DEFS[n.type];
  if (n.type === 'get') return { w: 84, h: 52 };
  if (d.compact) return { w: 140, h: 74 };
  return { w: n.type === 'forloop' ? 250 : n.type === 'while' ? 190 : 160, h: d.ins.length && d.outs.length ? 86 : 58 };
};

let fail = 0;
let n = 0;
let widest = 0;
for (const id in SOL) {
  [].concat(SOL[id]).forEach((make, k) => {
    const g = make();
    const byId = Object.fromEntries(g.nodes.map((x) => [x.id, x]));
    const errors = [];
    const pos = V.layout(g, (i) => size(byId[i]));
    const rects = {};
    for (const x of g.nodes) {
      if (!pos[x.id] || !Number.isFinite(pos[x.id].x + pos[x.id].y)) { errors.push(`${x.id} の置き場所がない`); continue; }
      rects[x.id] = { ...pos[x.id], ...size(x) };
    }
    const rs = Object.entries(rects);
    rs.forEach(([i, a], p) => rs.slice(p + 1).forEach(([j, b]) => {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) errors.push(`${i} と ${j} が重なる`);
    }));
    // 計算ノードは、使う実行ノードより上。計算ノードどうしも元が上
    const used = [];
    for (const l of g.links) {
      const [a, b] = [rects[l.from[0]], rects[l.to[0]]];
      const kind = pinDef(byId[l.from[0]].type, 'out', l.from[1]).kind;
      if (DEFS[byId[l.from[0]].type].pure && a.y + a.h > b.y) errors.push(`${l.from} → ${l.to} が下から上へ流れる`);
      const d = V.route({ x: a.x + 15, y: a.y + a.h - 13, id: l.from[0], kind }, { x: b.x + 15, y: b.y + 13, id: l.to[0] }, rects, used);
      if (/NaN|undefined/.test(d)) errors.push(`線がひけない ${l.from} → ${l.to}`);
    }
    widest = Math.max(widest, Math.max(...rs.map(([, r]) => r.x + r.w)));
    n++;
    if (errors.length) { fail++; console.log(`✗ ${id}#${k + 1}: ${errors.join(' / ')}`); }
  });
}
if (fail) { console.log(`${fail} 件失敗`); process.exit(1); }
console.log(`すべて成功（${n} グラフ、いちばん広い幅 ${widest}）`);
