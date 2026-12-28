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
    ok(new Set(s.solve(s.inbox)).size === s.pal.length, `${s.id}: 使わない色がある`);
    ok(E.count(sol) <= s.goal && s.note, `${s.id}: 目標か説明が合わない`);
    ok(sol.parts.every((p) => E.PARTS[p.type].fixed || s.parts.includes(p.type)), `${s.id}: 使えない部品がある`);
    ok(s.parts.every((t) => V.GEO[t]), `${s.id}: 縦向きの形がない部品がある`);
  }
  // まちがえても最後まで塗り、ちがうマスを数える
  const st = E.runAll(STAGES[0], make(['c:cnt=2'], ['c>o.d'], true), STAGES[0].inbox);
  ok(st.status === 'error' && st.log.length === 256 && st.bad === 128 && /128マス/.test(st.message), `まちがえた絵: ${st.status} ${st.log.length} ${st.bad} ${st.message}`);
  if (fail) process.exit(1);
  console.log(`すべて成功（${STAGES.length} ステージ）`);
}
