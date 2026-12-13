// 模範解答で全ステージが解けるか、よくある失敗で負けになるかを確かめる: node padlock/tests/solutions.js
const path = require('path');
const E = require(path.join(__dirname, '..', 'js', 'engine.js'));
const { LEVELS, SOLUTIONS } = require(path.join(__dirname, '..', 'js', 'levels.js'));

const toAct = ([type, a, b]) =>
  type === 'unlock' ? { type, key: a, lock: b } : type === 'stamp' ? { type, seal: a, letter: b } : { type, item: a };

function play(lv, steps) {
  let s = E.init(lv);
  for (const st of steps) {
    const r = E.act(lv, s, toAct(st));
    if (!r.ok) return { s, err: `${st.join(' ')}: ${r.msg}` };
    s = r.state;
  }
  return { s };
}

let ok = true;
const check = (cond, label) => { console.log(`${cond ? 'OK  ' : 'NG  '}${label}`); if (!cond) ok = false; };
const byId = Object.fromEntries(LEVELS.map((l) => [l.id, l]));

for (const lv of LEVELS) {
  const { s, err } = play(lv, SOLUTIONS[lv.id]);
  check(!err && s.status === 'win' && s.trips <= lv.par, `${lv.id}: 模範解答でクリア（${s.trips}回 / 目標${lv.par}回）${err ? ' ' + err : ''}`);
}

// 失敗パターン
let r = play(byId.shared, [['put', 'letterA'], ['send']]);
check(r.s.status === 'lose', 'shared: 鍵をかけずに送るとイブに読まれる');
r = play(byId.threepass, [['put', 'redKeyA'], ['send'], ['take', 'redKeyA'], ['send'], ['put', 'letterA'], ['attach', 'red1'], ['send']]);
check(r.s.status === 'lose' && r.s.eveKeys.includes('red'), 'threepass: 鍵を送ると合鍵を作られ、後で読まれる');
r = play(byId.public, [['send'], ['put', 'letterA'], ['attach', 'red1'], ['send'], ['send']]);
check(r.s.status === 'lose', 'public: 送れる回数を超えると負け');
r = play(byId.cert, [['put', 'letterA'], ['attach', 'fakeLock'], ['send']]);
check(r.s.status === 'lose', 'cert: ニセの南京錠を使うと中間者攻撃で負け');
r = play(byId.sign, [['put', 'blue1'], ['send'], ['take', 'blue1'], ['put', 'letterA'], ['attach', 'blue1'], ['send'], ['unlock', 'blueKey', 'blue1'], ['take', 'letterA']]);
check(r.s.status === 'lose', 'sign: ハンコなしの手紙は信じてもらえない');
r = play(byId.shared, [['unlock', 'redKeyB', 'red1']]);
check(r.err && r.err.includes('アリスの家'), 'shared: 箱のない家の持ち物は使えない');

if (!ok) process.exit(1);
console.log('すべてOK');
