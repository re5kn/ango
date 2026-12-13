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

const SOL = {
  deliver: `LABEL a\nINBOX\nOUTBOX\nJUMP a`,
  caesar: `LABEL a\nINBOX\nADD 0\nOUTBOX\nJUMP a`,
  'caesar-dec': `LABEL a\nINBOX\nSUB 0\nOUTBOX\nJUMP a`,
  attack: `LABEL a\nINBOX\nCOPYTO 0\nINBOX\nSUB 0\nOUTBOX\nJUMP a`,
  vigenere: `LABEL a\nINBOX\nADD 0\nOUTBOX\nINBOX\nADD 1\nOUTBOX\nJUMP a`,
  xor: `LABEL a\nINBOX\nXOR 0\nCOPYTO 1\nOUTBOX\nCOPYFROM 1\nXOR 0\nOUTBOX\nJUMP a`,
  otp: `LABEL a\nINBOX\nCOPYTO 0\nINBOX\nXOR 0\nOUTBOX\nJUMP a`,
  'rsa-enc': `LABEL a\nINBOX\nCOPYTO 1\nMUL 1\nMUL 1\nMOD 0\nOUTBOX\nJUMP a`,
  'rsa-dec': `LABEL a\nINBOX\nCOPYTO 2\nCOPYTO 4\nCOPYFROM 1\nCOPYTO 3\nLABEL b\nBUMPDN 3\nJUMPZ c\nCOPYFROM 4\nMUL 2\nMOD 0\nCOPYTO 4\nJUMP b\nLABEL c\nCOPYFROM 4\nOUTBOX\nJUMP a`,
  sign: `LABEL a\nINBOX\nCOPYTO 1\nINBOX\nCOPYTO 2\nMUL 2\nMUL 2\nMOD 0\nSUB 1\nJUMPZ b\nJUMP a\nLABEL b\nCOPYFROM 1\nOUTBOX\nJUMP a`,
  dh: `LABEL a\nINBOX\nCOPYTO 2\nCOPYTO 4\nCOPYFROM 1\nCOPYTO 3\nLABEL b\nBUMPDN 3\nJUMPZ c\nCOPYFROM 4\nMUL 2\nMOD 0\nCOPYTO 4\nJUMP b\nLABEL c\nCOPYFROM 4\nOUTBOX\nJUMP a`,
};

let ok = true;
for (const lv of LEVELS) {
  const prog = P(SOL[lv.id]);
  const st = VM.runFast(lv, prog, lv.inbox);
  let hidden = 0;
  for (let i = 0; i < 200; i++) if (VM.runFast(lv, prog, lv.gen()).status === 'win') hidden++;
  const pass = st.status === 'win' && hidden === 200;
  ok = ok && pass;
  console.log(`${pass ? 'OK ' : 'NG '} ${lv.id.padEnd(11)} size=${VM.programSize(prog)} (goal ${lv.goal.size}) steps=${st.steps} (goal ${lv.goal.steps}) hidden=${hidden}/200 ${st.message}`);
  console.log('     expected:', st.expected.join(','));
}
process.exit(ok ? 0 : 1);
