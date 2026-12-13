// 模範解答で全ステージが解けるか確かめる: node tests/solutions.js
const fs = require('fs');
const path = require('path');
global.window = {};
for (const f of ['levels.js', 'vm.js']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'));
const { CRYPTO_LEVELS: LEVELS, CRYPTO_VM: VM } = window;

const P = (s) => s.trim().split('\n').map((l) => {
  const [op, a] = l.trim().split(/\s+/);
  return { op, arg: a === undefined ? null : (/^\d+$/.test(a) ? +a : a) };
});

// RSA鍵の確認
const pm = (b, e, n) => { let r = 1; for (let i = 0; i < e; i++) r = (r * b) % n; return r; };
for (const [n, e, d] of [[33, 3, 7], [55, 3, 27], [35, 5, 5], [51, 3, 11], [57, 5, 29], [65, 5, 29], [77, 7, 43]]) {
  for (let m = 0; m < n; m++) if (pm(pm(m, e, n), d, n) !== m) { console.log('bad key', n, e, d, m); process.exitCode = 1; }
}

const SOL = {
  deliver: `LABEL a\nINBOX\nOUTBOX\nJUMP a`,
  caesar: `LABEL a\nINBOX\nADD 0\nOUTBOX\nJUMP a`,
  'caesar-dec': `LABEL a\nINBOX\nSUB 0\nOUTBOX\nJUMP a`,
  attack: `LABEL a\nINBOX\nCOPYTO 0\nINBOX\nSUB 0\nOUTBOX\nJUMP a`,
  vigenere: `LABEL a\nINBOX\nADD 0\nOUTBOX\nINBOX\nADD 1\nOUTBOX\nJUMP a`,
  xor: `LABEL a\nINBOX\nXOR 0\nCOPYTO 1\nOUTBOX\nCOPYFROM 1\nXOR 0\nOUTBOX\nJUMP a`,
  otp: `LABEL a\nINBOX\nCOPYTO 0\nINBOX\nXOR 0\nOUTBOX\nJUMP a`,
  'rsa-enc': `LABEL a\nINBOX\nCOPYTO 1\nMUL 1\nMUL 1\nMOD 0\nOUTBOX\nJUMP a`,
  'rsa-dec': `LABEL a\nCOPYFROM 1\nCOPYTO 2\nINBOX\nCOPYTO 3\nLABEL c\nCOPYTO 4\nBUMPDN 2\nJUMPZ b\nCOPYFROM 4\nMUL 3\nMOD 0\nJUMP c\nLABEL b\nCOPYFROM 4\nOUTBOX\nJUMP a`,
  sign: `LABEL a\nINBOX\nCOPYTO 1\nINBOX\nCOPYTO 2\nMUL 2\nMUL 2\nMOD 0\nSUB 1\nJUMPZ b\nJUMP a\nLABEL b\nCOPYFROM 1\nOUTBOX\nJUMP a`,
  transpose: `LABEL a\nINBOX\nCOPYTO 0\nINBOX\nOUTBOX\nCOPYFROM 0\nOUTBOX\nJUMP a`,
  substitution: `LABEL a\nINBOX\nCOPYTO 26\nCOPYFROMI 26\nOUTBOX\nJUMP a`,
  affine: `LABEL a\nINBOX\nMUL 1\nADD 2\nMOD 0\nOUTBOX\nJUMP a`,
  'affine-dec': `LABEL a\nINBOX\nADD 2\nMUL 1\nMOD 0\nOUTBOX\nJUMP a`,
  stream: `LABEL a\nINBOX\nCOPYTO 4\nCOPYFROM 3\nMUL 1\nADD 2\nMOD 0\nCOPYTO 3\nADD 4\nMOD 0\nOUTBOX\nJUMP a`,
  cbc: `LABEL a\nINBOX\nADD 0\nADD 1\nCOPYTO 1\nOUTBOX\nJUMP a`,
  'cbc-dec': `LABEL a\nINBOX\nCOPYTO 2\nSUB 1\nSUB 0\nOUTBOX\nCOPYFROM 2\nCOPYTO 1\nJUMP a`,
  modpow: `LABEL a\nINBOX\nCOPYTO 2\nINBOX\nCOPYTO 3\nCOPYFROM 1\nCOPYTO 4\nLABEL l\nCOPYFROM 3\nJUMPZ d\nBUMPDN 3\nCOPYFROM 4\nMUL 2\nMOD 0\nCOPYTO 4\nJUMP l\nLABEL d\nCOPYFROM 4\nOUTBOX\nJUMP a`,
  hash: `LABEL s\nCOPYFROM 3\nCOPYTO 2\nLABEL l\nINBOX\nJUMPZ d\nCOPYTO 4\nCOPYFROM 2\nMUL 1\nADD 4\nMOD 0\nCOPYTO 2\nJUMP l\nLABEL d\nCOPYFROM 2\nOUTBOX\nJUMP s`,
  dh: `LABEL a\nINBOX\nCOPYTO 2\nCOPYTO 4\nCOPYFROM 1\nCOPYTO 3\nLABEL b\nBUMPDN 3\nJUMPZ c\nCOPYFROM 4\nMUL 2\nMOD 0\nCOPYTO 4\nJUMP b\nLABEL c\nCOPYFROM 4\nOUTBOX\nJUMP a`,
};

let ok = true;
for (const lv of LEVELS) {
  const prog = P(SOL[lv.id]);
  const st = VM.runFast(lv, prog, lv.inbox);
  let hidden = 0;
  for (let i = 0; i < 200; i++) {
    const c = VM.genCase(lv);
    if (VM.runFast(lv, prog, c.inbox, null, c.tiles).status === 'win') hidden++;
  }
  const pass = st.status === 'win' && hidden === 200;
  ok = ok && pass;
  console.log(`${pass ? 'OK ' : 'NG '} ${lv.id.padEnd(11)} size=${VM.programSize(prog)} (goal ${lv.goal.size}) steps=${st.steps} (goal ${lv.goal.steps}) hidden=${hidden}/200 ${st.message}`);
  console.log('     inbox:', lv.inbox.join(','), ' expected:', st.expected.join(','));
}
process.exit(ok ? 0 : 1);
