// 前の版の記録（「全部読んだ？」と NOT を使ったグラフ、★）が、今の版でも動くかのテスト
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const SOL = require('./solutions.js');
const E = require('../js/engine.js');
const M = require('../js/migrate.js');

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['../../js/levels.js', '../js/stages.js', '../js/stages-more.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx);
}
const STAGES = ctx.window.CRYPTO_LEVELS.map((lv) => E.makeStage(lv, ctx.window.NODE_STAGES[lv.id]));
const stageOf = (id) => STAGES.find((s) => s.id === id);
const node = (id, type, extra) => Object.assign({ id, type, x: 0, y: 0 }, extra);
const link = (s) => { const [a, b] = s.split(' > '); return { from: a.split('.'), to: b.split('.') }; };
const make = (nodes, links) => ({ nodes: [node('s', 'start'), ...nodes], links: links.map(link) });
const types = (g) => g.nodes.map((n) => n.type).sort().join(' ');
const check = (name, stageId, g) => {
  const st = E.runFast(stageOf(stageId), g, stageOf(stageId).inbox);
  assert.strictEqual(st.status, 'win', `${name}: ${st.message}`);
};

// 今の模範解答を前の版の形（全部読んだ？ → NOT）に書きもどし、置きかえると元の数にもどって正解する
for (const stage of STAGES) {
  for (const f of [].concat(SOL[stage.id])) {
    const now = f();
    const old = JSON.parse(JSON.stringify(now));
    for (const n of old.nodes.filter((x) => x.type === 'more')) {
      n.type = 'empty';
      old.nodes.push(node(n.id + 'not', 'not'));
      for (const l of old.links) if (l.from[0] === n.id) l.from = [n.id + 'not', 'out'];
      old.links.push({ from: [n.id, 'out'], to: [n.id + 'not', 'a'] });
    }
    const g = M.graph(old);
    assert.strictEqual(types(g), types(now), stage.id);
    check(stage.id, stage.id, g);
    assert.deepStrictEqual(M.graph(g), g, `${stage.id}: 2回置きかえても変わらない`);
  }
}

const copy = [node('t', 'take'), node('p', 'send')];
const body = ['w.body > t.in', 't.then > p.in', 't.value > p.value', 's.then > w.in'];

// いちばん古い「ずっとくりかえす」
let g = M.graph(make([node('w', 'loop'), ...copy], body));
assert.strictEqual(types(g), 'more send start take while');
check('ずっとくりかえす', 'deliver', g);

// 1つの「全部読んだ？」から2つの NOT、二重の NOT、つながっていない NOT
g = M.graph(make([node('w', 'while'), ...copy, node('e', 'empty'), node('n1', 'not'), node('n2', 'not'), node('n3', 'not'), node('n4', 'not'), node('n5', 'not')],
  [...body, 'e.out > n1.a', 'n1.out > n2.a', 'n2.out > n3.a', 'n3.out > w.cond', 'e.out > n4.a']));
assert.strictEqual(types(g), 'more send start take while');
check('NOT が3つ', 'deliver', g);

// ブランチ：「全部読んだ？」を直接つなぐ → はい と いいえ の行き先を入れかえる
g = M.graph(make([node('b', 'branch'), ...copy, node('e', 'empty')],
  ['s.then > b.in', 'e.out > b.cond', 'b.no > t.in', 't.then > p.in', 't.value > p.value', 'p.then > b.in']));
assert.strictEqual(types(g), 'branch more send start take');
assert.ok(g.links.some((l) => l.from.join('.') === 'b.yes' && l.to[0] === 't'));
// 届いたものをそのまま送る、くらべるノードも使えるステージ
const echo = Object.assign({}, stageOf('sign'), { solve: (x) => x.slice() });
assert.strictEqual(E.runFast(echo, g, echo.inbox).status, 'win');

// ブランチ ← NOT ← ＝ も同じ
g = M.graph(make([node('b', 'branch'), node('q', 'eq'), node('n', 'not')], ['s.then > b.in', 'q.out > n.a', 'n.out > b.cond', 'b.yes > b.in']));
assert.strictEqual(types(g), 'branch eq start');
assert.ok(g.links.some((l) => l.from.join('.') === 'b.no'));

// While Loop ← NOT ← ＝ は NOT を残す。残した NOT は、使えるノードの一覧になくても動く
g = M.graph(make([node('w', 'while'), node('n', 'not'), node('q', 'eq', { vals: { a: 0, b: 1 } }), ...copy], [...body, 'q.out > n.a', 'n.out > w.cond']));
assert.strictEqual(types(g), 'eq not send start take while');
assert.ok(STAGES.every((s) => !s.nodes.includes('not') && !s.nodes.includes('empty')));
assert.strictEqual(E.runFast(echo, g, echo.inbox).status, 'win');

// 入力のない NOT や輪になった NOT でも止まらない
M.graph(make([node('w', 'while'), node('n', 'not'), node('k', 'not')], ['s.then > w.in', 'n.out > k.a', 'k.out > n.a', 'n.out > w.cond']));

// 記録：前の目標に届いていた★と、開いていたステージを保つ
const caesar = stageOf('caesar').goal.nodes;
const nul = stageOf('null').goal.nodes;
const s = { graphs: {}, best: { caesar: { nodes: caesar + 1, steps: 99, stars: 2 }, attack: { nodes: 99, steps: 12, stars: 2 }, null: { nodes: nul + 1, steps: 20, stars: 2 } }, last: 30 };
assert.ok(M.save(s, STAGES));
assert.deepStrictEqual([s.best.caesar.nodes, s.best.attack.nodes, s.best.null.nodes, s.last], [caesar, 99, nul + 1, 29]);
assert.ok(!M.save(s, STAGES));
assert.strictEqual(s.last, 29);
assert.strictEqual(STAGES[26].id, 'polybius-dec');
assert.ok(M.LOWERED.every(stageOf));

console.log('すべて成功');
