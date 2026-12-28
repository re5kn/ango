// 模範解答テスト: node clock/tests/solutions.js
const E = require('../js/engine.js');
const STAGES = require('../js/stages.js');
// parts: 'id:種類=値'、wires: '元>先.足'
const make = (parts, wires) => ({
  parts: ['i:in', 'o:out', ...parts].map((s) => { const [, id, type, v] = s.match(/^(\w+):(\w+)=?(\d*)$/); return { id, type, x: 0, y: 0, ...(v ? { v: +v } : {}) }; }),
  wires: wires.map((s) => { const [from, to] = s.split('>'); return { from, to: to.split('.') }; }),
});
const SOL = {
  wire: make([], ['i>o.d']),
  caesar: make(['k:const=3', 'a:add'], ['i>a.a', 'k>a.b', 'a>o.d']),
  vigenere: make(['p:reg=10', 'q:reg=24', 'a:add'], ['q>p.d', 'p>q.d', 'i>a.a', 'p>a.b', 'a>o.d']),
  null: make(['c:cnt=3', 'k:const=2', 'e:eq'], ['i>o.d', 'c>e.a', 'k>e.b', 'e>o.en']),
  cbc: make(['k:const=3', 'a:add', 'b:add', 'r:reg=0'], ['i>a.a', 'k>a.b', 'a>b.a', 'r>b.b', 'b>r.d', 'b>o.d']),
  stream: make(['r:reg=1', 'f:const=5', 'm:mul', 't:const=3', 'a:add', 'n:const=26', 'd:mod', 'b:add', 'e:mod'],
    ['r>m.a', 'f>m.b', 'm>a.a', 't>a.b', 'a>d.a', 'n>d.b', 'd>r.d', 'i>b.a', 'd>b.b', 'b>e.a', 'n>e.b', 'e>o.d']),
  rsa: make(['m:mul', 'p:mul', 'n:const=33', 'd:mod'], ['i>m.a', 'i>m.b', 'm>p.a', 'i>p.b', 'p>d.a', 'n>d.b', 'd>o.d']),
};
module.exports = SOL;
if (require.main === module) {
  let fail = 0;
  const ok = (c, msg) => { if (!c) { fail++; console.log('✗ ' + msg); } };
  for (const s of STAGES) {
    const r = E.check(s, SOL[s.id]);
    ok(r.ok, `${s.id}: ${r.message}`);
    ok(E.count(SOL[s.id]) <= s.goal, `${s.id}: 部品 ${E.count(SOL[s.id])} が目標 ${s.goal} をこえる`);
    ok(SOL[s.id].parts.every((p) => E.PARTS[p.type].fixed || s.parts.includes(p.type)), `${s.id}: 使えない部品がある`);
  }
  const C = STAGES[1];
  const err = (g, re, name) => { const st = E.runAll(C, g, C.inbox); ok(st.status === 'error' && re.test(st.message), `${name}: ${st.status} ${st.message}`); };
  err(make([], []), /つながっていません/, '線なし');
  err(make(['a:add'], ['i>a.a', 'a>a.b', 'a>o.d']), /輪/, 'レジスタのない輪');
  err(make(['k:const=4', 'a:add'], ['i>a.a', 'k>a.b', 'a>o.d']), /出るはず/, 'まちがった鍵');
  err(make(['c:cnt=9', 'k:const=3', 'a:add'], ['i>a.a', 'k>a.b', 'a>o.d', 'c>o.en']), /出るはず|足りません/, '送らない');
  ok(E.runAll(C, make(['k:const=3', 'a:add', 'z:add', 'y:reg=0'], ['i>a.a', 'k>a.b', 'a>o.d']), C.inbox).status === 'win', 'つながっていない部品があっても動く');
  if (fail) process.exit(1);
  console.log(`すべて成功（${STAGES.length} ステージ）`);
}
