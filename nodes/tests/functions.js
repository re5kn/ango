// 関数のテスト: node nodes/tests/functions.js
// ・全ステージの模範解答で、いろいろな選び方を関数にまとめても、動き（結果・手数・まちがいの内容）が変わらないこと
// ・引数と結果、使いまわし、自分自身の呼び出し、設定の変更と削除
const assert = require('assert');
const E = require('../js/engine.js');
const F = require('../js/functions.js');
const M = require('../js/migrate.js');
const SOL = require('./solutions.js');
const STAGES = SOL.stages;

// 毎回同じ結果になる乱数
let seed = 12;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const outcome = (stage, g, c) => {
  const r = E.runFast(stage, g, c.inbox, c.tiles);
  return { status: r.status, message: r.message, steps: r.steps, outbox: r.outbox, vars: r.vars };
};

// 実行線かデータ線でつながった、ひとかたまりをランダムに選ぶ
function pickNodes(prog, g) {
  const ok = g.nodes.filter((n) => !['start', 'entry', 'ret'].includes(n.type)).map((n) => n.id);
  const pure = rnd() < 0.35;
  const pool = pure ? ok.filter((id) => E.defOf(g.nodes.find((n) => n.id === id), prog.functions).pure) : ok;
  if (!pool.length) return [];
  const sel = new Set([pool[Math.floor(rnd() * pool.length)]]);
  const want = 1 + Math.floor(rnd() * pool.length);
  for (let k = 0; k < 60 && sel.size < want; k++) {
    const near = g.links.flatMap((l) => (sel.has(l.from[0]) ? [l.to[0]] : sel.has(l.to[0]) ? [l.from[0]] : [])).filter((id) => pool.includes(id) && !sel.has(id));
    if (!near.length) break;
    sel.add(near[Math.floor(rnd() * near.length)]);
  }
  return [...sel];
}

let made = 0;
let refused = 0;
let nested = 0;
let withArgs = 0;
let endless = 0;
for (const id in STAGES) {
  const stage = STAGES[id];
  const cases = [{ inbox: stage.inbox, tiles: null }, ...Array.from({ length: 3 }, () => E.genCase(stage))];
  for (const make of [].concat(SOL[id])) {
    const base = clone(make());
    for (let t = 0; t < 40; t++) {
      const prog = clone(base);
      // 半分は、わざと線を切ったグラフ（まちがい方も同じになるはず）
      if (t % 2) for (let k = 0; k < 2; k++) prog.links.splice(Math.floor(rnd() * prog.links.length), 1);
      const want = cases.map((c) => outcome(stage, prog, c));
      // 終わらないループは1回が長いので、少しだけ試す
      if (want.some((w) => /ループ/.test(w.message)) && ++endless > 6) continue;
      const count = E.countNodes(prog);
      for (let depth = 0; depth < 3; depth++) {
        const at = depth && rnd() < 0.5 ? prog.functions[prog.functions.length - 1].id : null;
        const before = JSON.stringify(prog);
        const ids = pickNodes(prog, F.graphOf(prog, at));
        const r = F.collapse(prog, at, ids);
        if (r.error) {
          refused++;
          prog.functions = prog.functions || [];
          const b = JSON.parse(before);
          b.functions = b.functions || [];
          assert.deepStrictEqual(prog, b, 'まとめられないときは何も変えない');
          break;
        }
        made++;
        if (at) nested++;
        if (r.fn.ins.length) withArgs++;
        assert.deepStrictEqual(M.graph(prog), prog, `${id}: 記録を開きなおすと変わる`);
        const linkCount = JSON.stringify(prog);
        F.prune(prog);
        assert.strictEqual(JSON.stringify(prog), linkCount, `${id}: つながらない線ができた`);
        cases.forEach((c, i) => assert.deepStrictEqual(outcome(stage, prog, c), want[i], `${id}: まとめると動きが変わる ${ids}\n${before}\n${JSON.stringify(prog)}`));
        assert.strictEqual(E.countNodes(prog), count, `${id}: まとめただけでノード数が変わった`);
      }
    }
  }
}
assert(made > 1000 && nested > 150 && withArgs > 300, `試した数が少ない ${made} ${nested} ${withArgs}`);

// ───── 手で作った関数 ─────
const stage = STAGES['rsa-dec'];
const pin = (list, name) => list.find((p) => p.name === name).id;
{
  // 計算だけの関数 f(a, b) = a×b mod n
  const prog = clone([].concat(SOL['rsa-dec'])[0]());
  const count = E.countNodes(prog);
  const f = F.create(prog, { name: 'かけてあまり', pure: true, ins: [{ name: 'a', kind: 'num' }, { name: 'a', kind: 'num' }], outs: [{ name: '答え', kind: 'num' }] });
  assert.deepStrictEqual(f.ins.map((p) => p.name), ['a', 'a2']);
  assert.strictEqual(E.countNodes(prog), count, '空の関数は数に入らない');
  f.nodes.push({ id: 'm', type: 'mul' }, { id: 'r', type: 'mod' }, { id: 'n', type: 'get', var: 'n' });
  const o = pin(f.outs, '答え');
  f.links.push({ from: ['in', f.ins[0].id], to: ['m', 'a'] }, { from: ['in', f.ins[1].id], to: ['m', 'b'] }, { from: ['m', 'out'], to: ['r', 'a'] }, { from: ['n', 'value'], to: ['r', 'b'] }, { from: ['r', 'out'], to: ['out', o] });
  // もとの mod を、関数の呼び出しに取りかえる
  const m = prog.nodes.find((n) => n.type === 'mod');
  const mul = prog.nodes.find((n) => n.type === 'mul');
  const into = (p) => prog.links.find((l) => l.to[0] === mul.id && l.to[1] === p).from;
  const [a, b] = [into('a'), into('b')];
  prog.nodes.push({ id: 'c', type: 'call', fn: f.id });
  prog.links = prog.links.map((l) => (l.from[0] === m.id ? { from: ['c', o], to: l.to } : l)).filter((l) => ![m.id, mul.id].includes(l.to[0]));
  prog.nodes = prog.nodes.filter((n) => n !== m && n !== mul);
  prog.links.push({ from: a, to: ['c', f.ins[0].id] }, { from: b, to: ['c', f.ins[1].id] });
  assert.strictEqual(E.runFast(stage, prog, stage.inbox).status, 'win');
  // 引数の名前を変えても線は残り、消すとその線だけ外れる
  const links = prog.links.length;
  F.update(prog, f.id, { name: '積', ins: [{ ...f.ins[0], name: 'x' }, f.ins[1]], outs: f.outs });
  assert.strictEqual(prog.links.length, links);
  assert.strictEqual(E.runFast(stage, prog, stage.inbox).status, 'win');
  F.update(prog, f.id, { name: '積', ins: [f.ins[0]], outs: f.outs });
  assert.strictEqual(prog.links.length, links - 1);
  assert.strictEqual(F.countCalls(prog, f.id), 1);
  F.remove(prog, f.id);
  assert(!prog.nodes.some((n) => n.type === 'call') && !prog.links.some((l) => l.from[0] === 'c' || l.to[0] === 'c'));
}
{
  // 「1つ読んで打つ」を2回使いまわす → 中のノードは1回だけ数える
  const s = STAGES.deliver;
  const prog = { nodes: [{ id: 's', type: 'start' }, { id: 'a', type: 'call', fn: 'f1' }, { id: 'b', type: 'call', fn: 'f1' }], links: [{ from: ['s', 'then'], to: ['a', 'in'] }, { from: ['a', 'then'], to: ['b', 'in'] }, { from: ['b', 'then'], to: ['a', 'in'] }] };
  const f = F.create(prog, { name: '運ぶ', ins: [], outs: [] });
  f.nodes.push({ id: 't', type: 'take' }, { id: 'w', type: 'send' });
  f.links = [{ from: ['in', 'then'], to: ['t', 'in'] }, { from: ['t', 'then'], to: ['w', 'in'] }, { from: ['w', 'then'], to: ['out', 'in'] }, { from: ['t', 'value'], to: ['w', 'value'] }];
  assert.strictEqual(E.runFast(s, prog, s.inbox).status, 'win');
  assert.strictEqual(E.countNodes(prog), 2);
  // 自分自身を呼ぶ：短い手紙なら動き、終わらないものはわかる言葉で止まる
  f.nodes.push({ id: 'me', type: 'call', fn: f.id });
  f.links = f.links.filter((l) => l.to[0] !== 'out').concat({ from: ['w', 'then'], to: ['me', 'in'] });
  assert.strictEqual(E.runFast(s, prog, s.inbox).status, 'win');
  f.links = [{ from: ['in', 'then'], to: ['me', 'in'] }];
  const r = E.runFast(s, prog, s.inbox);
  assert(/深くなりすぎ/.test(r.message));
  assert.strictEqual(r.errorAt.fn, f.id);
}
{
  // 計算だけの関数が自分自身を呼んでも、止まる
  const s = STAGES.deliver;
  const prog = { nodes: [{ id: 's', type: 'start' }, { id: 'w', type: 'send' }, { id: 'c', type: 'call', fn: 'f1' }], links: [{ from: ['s', 'then'], to: ['w', 'in'] }, { from: ['c', 'o1'], to: ['w', 'value'] }] };
  const f = F.create(prog, { name: 'ぐるぐる', pure: true, ins: [], outs: [{ name: '値', kind: 'num' }] });
  f.nodes.push({ id: 'me', type: 'call', fn: f.id });
  f.links.push({ from: ['me', 'o1'], to: ['out', 'o1'] });
  assert(/深くなりすぎ/.test(E.runFast(s, prog, s.inbox).message));
}
console.log(`すべて成功（まとめた ${made} 回・うち関数の中で ${nested} 回・引数つき ${withArgs} 回、まとめられない選び方 ${refused} 回）`);
