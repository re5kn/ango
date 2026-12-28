// 模範解答テスト: node nodes/tests/solutions.js
// 全ステージで、お手本の手紙と、ランダムな確認テスト（鍵が変わるものも）に正解するか確かめる。
// 目標（ノード数・手数）がこの模範解答で達成できることも確かめる。
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['../../js/levels.js', '../js/stages.js', '../js/stages-more.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), ctx);
}
const LEVELS = ctx.window.CRYPTO_LEVELS;
const STAGES = ctx.window.NODE_STAGES;
const E = require('../js/engine.js');

// グラフを組み立てる小さな道具
function G() {
  const nodes = [{ id: 's', type: 'start', x: 0, y: 0 }];
  const links = [];
  let k = 0;
  const g = {
    nodes, links,
    n(type, extra = {}) {
      const id = 'n' + ++k;
      nodes.push(Object.assign({ id, type, x: 0, y: 0 }, extra));
      return id;
    },
    // 実行線 a.pin → b
    x(a, pin, b) { links.push({ from: [a, pin], to: [b, 'in'] }); return g; },
    // データ線 a.pin → b.bpin
    d(a, pin, b, bpin) { links.push({ from: [a, pin], to: [b, bpin] }); return g; },
    // 2入力の計算ノード。a, b は [id, pin] か数
    op(type, a, b) {
      const vals = {};
      const id = g.n(type, { vals });
      [[a, 'a'], [b, 'b']].forEach(([v, p]) => {
        if (Array.isArray(v)) g.d(v[0], v[1], id, p);
        else vals[p] = v;
      });
      return id;
    },
    get(name) { return g.n('get', { var: name }); },
    // まだ読むものが残っているあいだ回る While Loop
    wl() {
      const w = g.n('while');
      g.d(g.n('more'), 'out', w, 'cond');
      return w;
    },
  };
  return g;
}
const V = (id) => [id, 'value'];
const O = (id) => [id, 'out'];

const SOL = {
  deliver() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(t, 'value', s, 'value');
    return g;
  },
  caesar() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    const a = g.op('add', V(t), 3);
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(a, 'out', s, 'value');
    return g;
  },
  'caesar-dec'() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    const a = g.op('sub', V(t), 3);
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(a, 'out', s, 'value');
    return g;
  },
  attack() {
    const g = G(); const L = g.wl(); const p = g.n('take'); const c = g.n('take'); const s = g.n('send');
    const a = g.op('sub', V(c), V(p));
    g.x('s', 'then', L).x(L, 'body', p).x(p, 'then', c).x(c, 'then', s).d(a, 'out', s, 'value');
    return g;
  },
  transpose() {
    const g = G(); const L = g.wl(); const a = g.n('take'); const b = g.n('take'); const s1 = g.n('send'); const s2 = g.n('send');
    g.x('s', 'then', L).x(L, 'body', a).x(a, 'then', b).x(b, 'then', s1).x(s1, 'then', s2);
    g.d(b, 'value', s1, 'value').d(a, 'value', s2, 'value');
    return g;
  },
  substitution() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send'); const l = g.n('list');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(t, 'value', l, 'index').d(l, 'value', s, 'value');
    return g;
  },
  affine() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    const m = g.op('mod', O(g.op('add', O(g.op('mul', V(t), 5)), 8)), 26);
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(m, 'out', s, 'value');
    return g;
  },
  'affine-dec'() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    const m = g.op('mod', O(g.op('mul', O(g.op('add', V(t), 18)), 21)), 26);
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).d(m, 'out', s, 'value');
    return g;
  },
  vigenere() {
    const g = G(); const L = g.wl(); const t1 = g.n('take'); const s1 = g.n('send'); const t2 = g.n('take'); const s2 = g.n('send');
    g.x('s', 'then', L).x(L, 'body', t1).x(t1, 'then', s1).x(s1, 'then', t2).x(t2, 'then', s2);
    g.d(g.op('add', V(t1), 10), 'out', s1, 'value').d(g.op('add', V(t2), 24), 'out', s2, 'value');
    return g;
  },
  xor() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s1 = g.n('send'); const s2 = g.n('send');
    const x1 = g.op('xor', V(t), 10); const x2 = g.op('xor', O(x1), 10);
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s1).x(s1, 'then', s2).d(x1, 'out', s1, 'value').d(x2, 'out', s2, 'value');
    return g;
  },
  otp() {
    const g = G(); const L = g.wl(); const a = g.n('take'); const b = g.n('take'); const s = g.n('send');
    g.x('s', 'then', L).x(L, 'body', a).x(a, 'then', b).x(b, 'then', s).d(g.op('xor', V(a), V(b)), 'out', s, 'value');
    return g;
  },
  stream() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const set = g.n('set', { var: 'x' }); const s = g.n('send');
    const x = g.get('x');
    g.d(g.op('mod', O(g.op('add', O(g.op('mul', V(x), 5)), 3)), 26), 'out', set, 'value');
    g.d(g.op('mod', O(g.op('add', V(t), V(set))), 26), 'out', s, 'value');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', set).x(set, 'then', s);
    return g;
  },
  cbc() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const set = g.n('set', { var: '前の暗号文' }); const s = g.n('send');
    g.d(g.op('add', O(g.op('add', V(t), V(g.get('前の暗号文')))), 3), 'out', set, 'value').d(set, 'value', s, 'value');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', set).x(set, 'then', s);
    return g;
  },
  'cbc-dec'() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send'); const set = g.n('set', { var: '前の暗号文' });
    g.d(g.op('sub', O(g.op('sub', V(t), V(g.get('前の暗号文')))), 3), 'out', s, 'value').d(t, 'value', set, 'value');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s).x(s, 'then', set);
    return g;
  },
  'rsa-enc'() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const s = g.n('send');
    g.d(g.op('mod', O(g.op('mul', O(g.op('mul', V(t), V(t))), V(t))), 33), 'out', s, 'value');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', s);
    return g;
  },
  modpow() {
    const g = G(); const L = g.wl(); const b = g.n('take'); const e = g.n('take');
    const init = g.n('set', { var: '結果', vals: { value: 1 } }); const f = g.n('forloop');
    const up = g.n('set', { var: '結果' }); const s = g.n('send'); const r = g.get('結果');
    g.d(e, 'value', f, 'count').d(g.op('mod', O(g.op('mul', V(r), V(b))), 33), 'out', up, 'value').d(r, 'value', s, 'value');
    g.x('s', 'then', L).x(L, 'body', b).x(b, 'then', e).x(e, 'then', init).x(init, 'then', f).x(f, 'body', up).x(f, 'done', s);
    return g;
  },
  'rsa-dec'() { return powSol('秘密鍵d', 'n'); },
  dh() { return powSol('秘密a', 'p'); },
  hash() {
    const g = G(); const L = g.wl(); const t = g.n('take'); const br = g.n('branch'); const s = g.n('send');
    const reset = g.n('set', { var: 'h', vals: { value: 0 } }); const up = g.n('set', { var: 'h' }); const h = g.get('h');
    g.d(g.op('eq', V(t), 0), 'out', br, 'cond').d(h, 'value', s, 'value');
    g.d(g.op('mod', O(g.op('add', O(g.op('mul', V(h), 31)), V(t))), 101), 'out', up, 'value');
    g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', br).x(br, 'yes', s).x(s, 'then', reset).x(br, 'no', up);
    return g;
  },
  sign() {
    const g = G(); const L = g.wl(); const m = g.n('take'); const sg = g.n('take'); const br = g.n('branch'); const s = g.n('send');
    const cube = g.op('mod', O(g.op('mul', O(g.op('mul', V(sg), V(sg))), V(sg))), 33);
    g.d(g.op('eq', O(cube), V(m)), 'out', br, 'cond').d(m, 'value', s, 'value');
    g.x('s', 'then', L).x(L, 'body', m).x(m, 'then', sg).x(sg, 'then', br).x(br, 'yes', s);
    return g;
  },
};
function powSol(expVar, modVar) {
  const g = G(); const L = g.wl(); const t = g.n('take');
  const init = g.n('set', { var: '結果', vals: { value: 1 } }); const f = g.n('forloop');
  const up = g.n('set', { var: '結果' }); const s = g.n('send'); const r = g.get('結果');
  g.d(g.get(expVar), 'value', f, 'count').d(r, 'value', s, 'value');
  g.d(g.op('mod', O(g.op('mul', V(r), V(t))), V(g.get(modVar))), 'out', up, 'value');
  g.x('s', 'then', L).x(L, 'body', t).x(t, 'then', init).x(init, 'then', f).x(f, 'body', up).x(f, 'done', s);
  return g;
}

Object.assign(SOL, require('./solutions-more.js')(G));

// ほかのテストから使うステージの一覧（SOL を for…in で回しても出てこないようにする）
Object.defineProperty(SOL, 'stages', { value: Object.fromEntries(LEVELS.filter((lv) => STAGES[lv.id]).map((lv) => [lv.id, E.makeStage(lv, STAGES[lv.id])])) });
module.exports = SOL;
if (require.main === module) {
let fail = 0;
for (const lv of LEVELS) {
  const conf = STAGES[lv.id];
  if (!conf) { console.log(`✗ ${lv.id}: ノード版の設定がない`); fail++; continue; }
  const stage = E.makeStage(lv, conf);
  if (!SOL[lv.id]) { console.log(`✗ ${lv.id}: 模範解答がない`); fail++; continue; }
  // 解き方は1つか、いくつか。どれも正解し、ノード数と手数の目標にそれぞれどれかが届けばよい
  const graphs = [].concat(SOL[lv.id]).map((f) => f());
  const errors = [];
  let nodes = Infinity;
  let steps = Infinity;
  for (const graph of graphs) {
    for (const n of graph.nodes) {
      if (n.type !== 'start' && !stage.nodes.includes(n.type)) errors.push(`使えないノード ${n.type}`);
    }
    const st = E.runFast(stage, graph, stage.inbox);
    if (st.status !== 'win') errors.push(st.message);
    for (let i = 0; !errors.length && i < 60; i++) {
      const c = E.genCase(stage);
      const r = E.runFast(stage, graph, c.inbox, c.tiles);
      if (r.status !== 'win') errors.push(`確認テスト: ${r.message} inbox=${c.inbox}`);
    }
    nodes = Math.min(nodes, E.countNodes(graph));
    steps = Math.min(steps, st.steps);
  }
  const g = stage.goal;
  if (nodes > g.nodes || steps > g.steps) errors.push('目標に届かない');
  console.log(`${errors.length ? '✗' : '✓'} ${lv.id}: ノード ${nodes}/${g.nodes}, 手数 ${steps}/${g.steps} ${errors.join(' ')}`);
  if (errors.length) fail++;
}
if (fail) { console.log(`${fail} 件失敗`); process.exit(1); }
console.log('すべて成功');
}
