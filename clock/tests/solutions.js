// 模範解答テスト: node clock/tests/solutions.js
const E = require('../js/engine.js');
const { STAGES } = require('../js/stages.js');
// parts: 'id:種類=値'、wires: '元>先.足'
const make = (parts, wires) => ({
  parts: ['i:in', 'o:out', ...parts].map((s) => { const [, id, type, v] = s.match(/^(\w+):(\w+)=?(\d*)$/); return { id, type, x: 0, y: 0, ...(v ? { v: +v } : {}) }; }),
  wires: wires.map((s) => { const [from, to] = s.split('>'); return { from, to: to.split('.') }; }),
});
const SOL = {
  wire: make([], ['i>o.d']),
  caesar: make(['k:const=3', 'a:add'], ['i>a.a', 'k>a.b', 'a>o.d']),
  vigenere: make(['p:reg=10', 'q:reg=24', 'a:add'], ['q>p.d', 'p>q.d', 'i>a.a', 'p>a.b', 'a>o.d']),
  'caesar-dec': make(['k:const=3', 'a:sub'], ['i>a.a', 'k>a.b', 'a>o.d']),
  atbash: make(['k:const=25', 'a:sub'], ['k>a.a', 'i>a.b', 'a>o.d']),
  substitution: make(['t:rom'], ['i>t.d', 't>o.d']),
  affine: make(['f:const=5', 'm:mul', 'e:const=8', 'a:add', 'n:const=26', 'd:mod'], ['i>m.a', 'f>m.b', 'm>a.a', 'e>a.b', 'a>d.a', 'n>d.b', 'd>o.d']),
  'affine-dec': make(['e:const=8', 'a:sub', 'f:const=21', 'm:mul', 'n:const=26', 'd:mod'], ['i>a.a', 'e>a.b', 'a>m.a', 'f>m.b', 'm>d.a', 'n>d.b', 'd>o.d']),
  'vigenere-long': make(['p:reg=11', 'q:reg=4', 'r:reg=12', 's:reg=14', 't:reg=13', 'a:add'], ['q>p.d', 'r>q.d', 's>r.d', 't>s.d', 'p>t.d', 'i>a.a', 'p>a.b', 'a>o.d']),
  autokey: make(['r:reg=10', 'a:add'], ['i>r.d', 'i>a.a', 'r>a.b', 'a>o.d']),
  'autokey-dec': make(['r:reg=10', 'a:sub'], ['i>a.a', 'r>a.b', 'a>r.d', 'a>o.d']),
  'cbc-dec': make(['r:reg=0', 'a:sub', 'k:const=3', 'b:sub'], ['i>r.d', 'i>a.a', 'r>a.b', 'a>b.a', 'k>b.b', 'b>o.d']),
  attack: make(['r:reg=0', 'a:sub', 'c:cnt=2'], ['i>r.d', 'i>a.a', 'r>a.b', 'a>o.d', 'c>o.en']),
  shamir: make(['r:reg=0', 'w:add', 'a:sub', 'c:cnt=2'], ['i>r.d', 'r>w.a', 'r>w.b', 'w>a.a', 'i>a.b', 'a>o.d', 'c>o.en']),
  'polybius-dec': make(['r:reg=0', 'f:const=5', 'm:mul', 'a:add', 'e:const=8', 'g:gt', 'b:add', 'c:cnt=2'],
    ['i>r.d', 'r>m.a', 'f>m.b', 'm>a.a', 'i>a.b', 'a>g.a', 'e>g.b', 'a>b.a', 'g>b.b', 'b>o.d', 'c>o.en']),
  xor: make(['k:const=10', 'x:xor'], ['i>x.a', 'k>x.b', 'x>o.d']),
  otp: make(['r:reg=0', 'x:xor', 'c:cnt=2'], ['i>r.d', 'i>x.a', 'r>x.b', 'x>o.d', 'c>o.en']),
  flip: make(['r:reg=0', 's:reg=0', 'x:xor', 'y:xor', 'c:cnt=3', 'k:const=2', 'e:eq'],
    ['i>r.d', 'r>s.d', 'i>x.a', 'r>x.b', 'x>y.a', 's>y.b', 'y>o.d', 'c>e.a', 'k>e.b', 'e>o.en']),
  reuse: make(['c:cnt=999', 'k:const=1', 'g:gt', 'r:reg=0', 'x:xor', 'm:mux'],
    ['c>g.a', 'k>g.b', 'i>x.a', 'r>x.b', 'x>m.a', 'r>m.b', 'g>m.s', 'm>r.d', 'x>o.d', 'g>o.en']),
  bits2num: make(['r:reg=0', 'w:add', 'a:add', 'n:const=16', 'd:mod', 'c:cnt=4', 'k:const=3', 'e:eq'],
    ['r>w.a', 'r>w.b', 'w>a.a', 'i>a.b', 'a>d.a', 'n>d.b', 'd>r.d', 'd>o.d', 'c>e.a', 'k>e.b', 'e>o.en']),
  isbn: make(['c:cnt=9', 'u:const=1', 'w:add', 'm:mul', 'r:reg=0', 'z:const=0', 's:mux', 'a:add', 'n:const=11', 'd:mod', 'k:const=8', 'e:eq'],
    ['c>w.a', 'u>w.b', 'w>m.a', 'i>m.b', 'z>s.a', 'r>s.b', 'c>s.s', 's>a.a', 'm>a.b', 'a>d.a', 'n>d.b', 'a>r.d', 'd>o.d', 'c>e.a', 'k>e.b', 'e>o.en']),
  hash: make(['r:reg=0', 'f:const=31', 'm:mul', 'a:add', 'n:const=101', 'd:mod', 'z:const=0', 's:mux', 'e:eq'],
    ['r>m.a', 'f>m.b', 'm>a.a', 'i>a.b', 'a>d.a', 'n>d.b', 'z>s.a', 'd>s.b', 'i>s.s', 's>r.d', 'r>o.d', 'i>e.a', 'z>e.b', 'e>o.en']),
  replay: make(['p:reg=0', 'l:reg=0', 'c:cnt=2', 'g:gt', 'n:mul', 's:mux'],
    ['i>p.d', 'p>g.a', 'l>g.b', 'c>n.a', 'g>n.b', 'l>s.a', 'p>s.b', 'n>s.s', 's>l.d', 'i>o.d', 'n>o.en']),
  dh: make(['a:mul', 'b:mul', 'c:mul', 'n:const=23', 'd:mod'], ['i>a.a', 'i>a.b', 'a>b.a', 'i>b.b', 'b>c.a', 'b>c.b', 'c>d.a', 'n>d.b', 'd>o.d']),
  'rsa-dec': make(['a:mul', 'b:mul', 'n:const=33', 'd:mod', 'c:mul', 'e:mul', 'f:mod'],
    ['i>a.a', 'i>a.b', 'a>b.a', 'i>b.b', 'b>d.a', 'n>d.b', 'd>c.a', 'd>c.b', 'c>e.a', 'i>e.b', 'e>f.a', 'n>f.b', 'f>o.d']),
  sign: make(['r:reg=0', 'a:mul', 'b:mul', 'n:const=33', 'd:mod', 'e:eq', 'c:cnt=2', 'g:mul'],
    ['i>r.d', 'i>a.a', 'i>a.b', 'a>b.a', 'i>b.b', 'b>d.a', 'n>d.b', 'd>e.a', 'r>e.b', 'e>g.a', 'c>g.b', 'r>o.d', 'g>o.en']),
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
    if (!SOL[s.id]) { ok(false, `${s.id}: 模範解答がない`); continue; }
    for (let k = 0; k < 40; k++) { const r = E.check(s, SOL[s.id]); if (!r.ok) { ok(false, `${s.id}: ${r.inbox} … ${r.message}`); break; } }
    ok(s.solve(s.inbox).length > 0 && s.note, `${s.id}: お手本か説明がない`);
    ok(!!s.gate === s.each(s.inbox).includes(null), `${s.id}: 「送る」の足の有無が合わない`);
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
