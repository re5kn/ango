// ブロック版の模範解答で全ステージが解けるか、目標の数が合っているかを確かめる: node scratch/tests/solutions.js
const fs = require('fs');
const path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'levels.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'stages.js'), 'utf8'));
const E = require('../js/engine.js');
const LEVELS = window.CRYPTO_LEVELS;
const STAGES = window.SCRATCH_STAGES;

// ── ブロックJSONを組み立てる小さな道具 ──
let uid = 0;
const id = () => 'b' + ++uid;
const val = (x) => (typeof x === 'number'
  ? { shadow: { type: 'num', id: id(), fields: { NUM: x } } }
  : typeof x === 'string' ? { shadow: { type: 'num', id: id(), fields: { NUM: 0 } }, block: V(x) } : { shadow: { type: 'num', id: id(), fields: { NUM: 0 } }, block: x });
const chain = (list) => {
  for (let i = 0; i + 1 < list.length; i++) list[i].next = { block: list[i + 1] };
  return list[0];
};
const V = (name) => ({ type: 'var_get', id: id(), fields: { VAR: name } });
const op = (type) => (a, b) => ({ type, id: id(), inputs: { A: val(a), B: val(b) } });
const add = op('op_add'), sub = op('op_sub'), mul = op('op_mul'), md = op('op_mod'), xor = op('op_xor'), eq = op('op_eq');
const take = (name) => ({ type: 'take', id: id(), fields: { VAR: name } });
const send = (x) => ({ type: 'send', id: id(), inputs: { VALUE: val(x) } });
const set = (name, x) => ({ type: 'var_set', id: id(), fields: { VAR: name }, inputs: { VALUE: val(x) } });
const item = (x) => ({ type: 'list_item', id: id(), inputs: { INDEX: val(x) } });
const forever = (...body) => ({ type: 'forever', id: id(), inputs: { SUBSTACK: { block: chain(body) } } });
const repeat = (n, ...body) => ({ type: 'repeat', id: id(), inputs: { TIMES: val(n), SUBSTACK: { block: chain(body) } } });
const ifelse = (c, a, b) => ({ type: 'if_else', id: id(), inputs: { COND: { block: c }, SUBSTACK: { block: chain(a) }, SUBSTACK2: { block: chain(b) } } });
const iff = (c, ...a) => ({ type: 'if', id: id(), inputs: { COND: { block: c }, SUBSTACK: { block: chain(a) } } });
const prog = (...body) => ({ blocks: { languageVersion: 0, blocks: [{ type: 'when_flag', id: id(), x: 0, y: 0, next: { block: chain(body) } }] } });

const powloop = (base, exp, n, res) => [set(res, 1), repeat(exp, set(res, md(mul(res, base), n)))];

const SOL = {
  deliver: prog(forever(take('手紙'), send('手紙'))),
  caesar: prog(forever(take('手紙'), send(add('手紙', '鍵')))),
  'caesar-dec': prog(forever(take('手紙'), send(sub('手紙', '鍵')))),
  attack: prog(forever(take('平文'), take('暗号文'), send(sub('暗号文', '平文')))),
  transpose: prog(forever(take('1文字目'), take('2文字目'), send('2文字目'), send('1文字目'))),
  substitution: prog(forever(take('手紙'), send(item('手紙')))),
  affine: prog(forever(take('手紙'), send(md(add(mul('a', '手紙'), 'b'), 26)))),
  'affine-dec': prog(forever(take('手紙'), send(md(mul(add('手紙', 18), 21), 26)))),
  vigenere: prog(forever(take('手紙'), send(add('手紙', '鍵1')), take('手紙'), send(add('手紙', '鍵2')))),
  xor: prog(forever(take('手紙'), send(xor('手紙', '鍵')), send('手紙'))),
  otp: prog(forever(take('平文'), take('鍵'), send(xor('平文', '鍵')))),
  stream: prog(forever(take('手紙'), set('x', md(add(mul(5, 'x'), 3), 26)), send(md(add('手紙', 'x'), 26)))),
  cbc: prog(forever(take('手紙'), set('前の暗号文', add(add('手紙', '前の暗号文'), '鍵')), send('前の暗号文'))),
  'cbc-dec': prog(forever(take('手紙'), send(sub(sub('手紙', '前の暗号文'), '鍵')), set('前の暗号文', '手紙'))),
  'rsa-enc': prog(forever(take('m'), send(md(mul(mul('m', 'm'), 'm'), 'n')))),
  modpow: prog(forever(take('底'), take('指数'), ...powloop('底', '指数', 33, '結果'), send('結果'))),
  'rsa-dec': prog(forever(take('暗号文'), ...powloop('暗号文', '秘密鍵d', 'n', '結果'), send('結果'))),
  hash: prog(forever(take('x'), ifelse(eq('x', 0), [send('h'), set('h', 0)], [set('h', md(add(mul('h', 31), 'x'), 101))]))),
  sign: prog(forever(take('m'), take('s'), iff(eq(md(mul(mul('s', 's'), 's'), 33), 'm'), send('m')))),
  dh: prog(forever(take('B'), ...powloop('B', '秘密a', 'p', '共有鍵'), send('共有鍵'))),
};

let bad = 0;
for (const level of LEVELS) {
  const conf = STAGES[level.id];
  if (!conf) { console.log('設定なし', level.id); bad++; continue; }
  const stage = E.makeStage(level, conf);
  const ws = SOL[level.id];
  if (!ws) { console.log('模範解答なし', level.id); bad++; continue; }
  const st = E.runFast(stage, ws, level.inbox);
  const blocks = E.countBlocks(E.findHat(ws));
  let ok = st.status === 'win';
  let msg = ok ? '' : st.message;
  for (let i = 0; ok && i < 200; i++) {
    const c = E.genCase(stage);
    const r = E.runFast(stage, ws, c.inbox, c.tiles);
    if (r.status !== 'win') { ok = false; msg = `ランダム: ${r.message} inbox=${c.inbox} tiles=${c.tiles}`; }
  }
  const goalOk = conf.goal.blocks === blocks && conf.goal.steps === st.steps;
  if (!ok || !goalOk) bad++;
  console.log(`${ok ? 'OK ' : 'NG '} ${goalOk ? '' : '目標ずれ '}${level.id.padEnd(13)} blocks=${blocks} (目標 ${conf.goal.blocks}) steps=${st.steps} (目標 ${conf.goal.steps}) ${msg}`);
}

// ずるい解（鍵を数で書く）は、鍵が変わる確認テストで落ちること
{
  const level = LEVELS.find((l) => l.id === 'rsa-dec');
  const stage = E.makeStage(level, STAGES['rsa-dec']);
  const cheat = prog(forever(take('暗号文'), ...powloop('暗号文', 7, 33, '結果'), send('結果')));
  let fails = 0;
  for (let i = 0; i < 100; i++) {
    const c = E.genCase(stage);
    if (E.runFast(stage, cheat, c.inbox, c.tiles).status !== 'win') fails++;
  }
  console.log(fails > 0 ? 'OK  鍵を直接書いた解は確認テストで落ちる' : 'NG  鍵を直接書いた解が通ってしまう');
  if (!fails) bad++;
}

// エラーの確認
{
  const level = LEVELS.find((l) => l.id === 'deliver');
  const stage = E.makeStage(level, STAGES.deliver);
  const cases = [
    [prog(take('手紙')), 'まだ全部送っていません'],
    [{ blocks: { blocks: [] } }, '押されたとき'],
    [prog(forever(take('手紙'), send(5))), '送るはず'],
  ];
  for (const [ws, want] of cases) {
    const st = E.runFast(stage, ws, level.inbox);
    const ok = st.status === 'error' && st.message.includes(want);
    if (!ok) bad++;
    console.log(`${ok ? 'OK ' : 'NG '} エラー「${want}」: ${st.message}`);
  }
}

console.log(bad ? `\n${bad} 件の問題` : '\nすべてOK');
process.exitCode = bad ? 1 : 0;
