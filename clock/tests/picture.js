// 切手づくりの模範解答で、全ステージが解けるかを確かめる
const E = require('../js/engine.js');
const V = require('../js/vertical.js');
const { STAGES } = require('../picture/stages.js');

// 部品は '名前:種類=値'、線は '名前>相手.ピン'。i は IN、o は OUT
function make(parts, wires, noIn) {
  const id = (s) => ({ i: 'in', o: 'out' }[s] || s);
  return {
    parts: [...(noIn ? [] : [{ id: 'in', type: 'in' }]), { id: 'out', type: 'out' }, ...parts.map((t) => { const [, n, type, v] = t.match(/^(\w+):(\w+)(?:=(\d+))?$/); return { id: n, type, ...(v ? { v: +v } : {}) }; })],
    wires: wires.map((t) => { const [, a, b, k] = t.match(/^(\w+)>(\w+)\.(\w+)$/); return { from: id(a), to: [id(b), k] }; }),
  };
}
const SOL = {
  wire: make([], ['i>o.d']),
  plain: make(['k:const=3'], ['k>o.d'], true),
  col: make(['x:col'], ['x>o.d'], true),
  row: make(['y:row'], ['y>o.d'], true),
  half: make(['x:col', 'k:const=7', 'g:gt'], ['x>g.a', 'k>g.b', 'g>o.d'], true),
  line: make(['y:row', 'k:const=9', 'e:eq'], ['y>e.a', 'k>e.b', 'e>o.d'], true),
  slope: make(['x:col', 'y:row', 'a:add'], ['x>a.a', 'y>a.b', 'a>o.d'], true),
  tape: make(['y:row', 'k:const=3', 'm:mod'], ['y>m.a', 'k>m.b', 'm>o.d'], true),
  negative: make(['k:const=1', 's:sub'], ['k>s.a', 'i>s.b', 's>o.d']),
  dye: make(['k:const=2', 'm:mul'], ['i>m.a', 'k>m.b', 'm>o.d']),
  band: make(['x:col', 'c:const=7', 'p:sub', 's:mul', 'k:const=10', 'g:gt'], ['x>p.a', 'c>p.b', 'p>s.a', 'p>s.b', 'k>g.a', 's>g.b', 'g>o.d'], true),
  shift: make(['r:reg=0'], ['i>r.d', 'r>o.d']),
  xor: make(['c:cnt=2', 'x:xor'], ['i>x.a', 'c>x.b', 'x>o.d']),
  mux: make(['c:cnt=2', 'k:const=2', 'm:mux'], ['c>m.a', 'k>m.b', 'i>m.s', 'm>o.d']),
  loop: make(['r:reg=0', 'k:const=1', 's:sub'], ['k>s.a', 'r>s.b', 's>r.d', 'r>o.d'], true),
  fill: make(['r:reg=0', 'x:xor'], ['i>x.a', 'r>x.b', 'x>r.d', 'x>o.d']),
  stripe: make(['c:cnt=4'], ['c>o.d'], true),
  triangle: make(['x:col', 'y:row', 'g:gt'], ['y>g.a', 'x>g.b', 'g>o.d'], true),
  check: make(['x:col', 'y:row', 'a:add', 'k:const=2', 'm:mod'], ['x>a.a', 'y>a.b', 'a>m.a', 'k>m.b', 'm>o.d'], true),
  edge: make(['r:reg=0', 'x:xor'], ['i>r.d', 'i>x.a', 'r>x.b', 'x>o.d']),
  shadow: make(['r:reg=0', 'a:add', 'm:mux'], ['i>r.d', 'r>a.a', 'r>a.b', 'a>m.a', 'i>m.b', 'i>m.s', 'm>o.d']),
  sunset: make(['c:cnt=16', 'k:const=15', 'e:eq', 'a:add', 'r:reg=0'], ['c>e.a', 'k>e.b', 'r>a.a', 'e>a.b', 'a>r.d', 'r>o.d'], true),
  circle: make(['x:col', 'y:row', 'c:const=7', 'p:sub', 'q:sub', 's:mul', 't:mul', 'a:add', 'k:const=30', 'g:gt'],
    ['x>p.a', 'c>p.b', 'y>q.a', 'c>q.b', 'p>s.a', 'p>s.b', 'q>t.a', 'q>t.b', 's>a.a', 't>a.b', 'k>g.a', 'a>g.b', 'g>o.d'], true),
};
module.exports = SOL;
if (require.main === module) {
  let fail = 0;
  const ok = (c, msg) => { if (!c) { fail++; console.log('✗ ' + msg); } };
  for (const s of STAGES) {
    const sol = SOL[s.id];
    if (!sol) { ok(false, `${s.id}: 模範解答がない`); continue; }
    for (let k = 0; k < 20; k++) { const r = E.check(s, sol); if (!r.ok) { ok(false, `${s.id}: ${r.message}`); break; } }
    ok(s.solve(s.inbox).every((v) => v in s.pal), `${s.id}: 色のない番号がある`);
    // 「赤い紙」だけは、定数の値を選ばせるので、使わない色もある
    ok(s.id === 'plain' || new Set([...(s.noIn ? [] : s.inbox), ...s.solve(s.inbox)]).size === s.pal.length, `${s.id}: 使わない色がある`);
    ok(E.count(sol) <= s.goal && s.note, `${s.id}: 目標か説明が合わない`);
    ok(sol.parts.every((p) => E.PARTS[p.type].fixed || s.parts.includes(p.type)), `${s.id}: 使えない部品がある`);
    ok(s.parts.every((t) => V.GEO[t]), `${s.id}: 縦向きの形がない部品がある`);
  }
  // 練習で新しく出す部品は1つまで。応用では、練習がすんだ部品だけを使う
  const known = new Set();
  for (const s of STAGES) {
    const fresh = s.parts.filter((t) => !known.has(t));
    ok(s.kind === 'new' ? fresh.length <= 1 : s.kind === 'mix' && !fresh.length, `${s.id}: 練習していない部品がある（${fresh}）`);
    if (SOL[s.id]) ok(fresh.every((t) => SOL[s.id].parts.some((p) => p.type === t)), `${s.id}: 新しい部品を使わずに解ける`);
    s.parts.forEach((t) => known.add(t));
  }
  // まちがえても最後まで塗り、ちがうマスを数える
  const stripe = STAGES.find((s) => s.id === 'stripe');
  const st = E.runAll(stripe, make(['c:cnt=2'], ['c>o.d'], true), stripe.inbox);
  ok(st.status === 'error' && st.log.length === 256 && st.bad === 128 && /128マス/.test(st.message), `まちがえた絵: ${st.status} ${st.log.length} ${st.bad} ${st.message}`);
  if (fail) process.exit(1);
  console.log(`すべて成功（${STAGES.length} ステージ）`);
}
