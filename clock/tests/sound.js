// 切手づくりで、どのマスでどの音を鳴らすかを確かめる
const assert = require('assert');
const E = require('../js/engine.js');
const { STAGES } = require('../picture/stages.js');
const { cues } = require('../picture/sound.js');
const SOL = require('./picture.js');

const by = (id) => STAGES.find((s) => s.id === id);
const log = (id) => E.runAll(by(id), SOL[id], by(id).inbox).log;
const steps = (list) => list.filter((c) => c.name === 'note').map((c) => c.step);
const one = (id, i) => cues(by(id), log(id).slice(0, i + 1), i, false);

// 1マスずつ：しま模様はドレミソ、2色の絵はドとソ
assert.deepEqual([0, 1, 2, 3].flatMap((i) => steps(one('stripe', i))), [0, 1, 2, 3]);
assert.deepEqual([0, 1].flatMap((i) => steps(one('check', i))), [0, 3]);
assert.deepEqual([0, 1].map((i) => one('sunset', i)[0].vol), [1, 0.4]); // 同じ色が続くと小さく

// まとめて：1行に1回。夕焼けはだんだん高く、赤い丸は上がって下がる
const all = (id) => cues(by(id), log(id), 0, true);
assert.equal(all('sunset').filter((c) => c.name === 'row').length, 16);
assert.deepEqual(steps(all('sunset')), Array.from({ length: 16 }, (_, i) => i));
const round = steps(all('circle'));
assert.deepEqual(round, [...round].reverse());
assert.ok(round[7] > round[3] && round[3] > round[0]);

// 横15マスの絵を4マスずつ刷っても、行の終わりを抜かさない
let rows = 0;
for (let t = 15; t < 225; t += 4) rows += cues(by('circle'), log('circle').slice(0, t + 4), t, true).filter((c) => c.name === 'row').length;
assert.equal(rows, 14);

// まちがい：1マスずつなら毎回、まとめてなら1行に1回。色のない番号でも高さは決まる
const miss = log('stripe').map((l, i) => (i === 17 || i === 18 || i === 40 ? { ...l, out: i === 40 ? -5 : 99, bad: true } : l));
const bads = (list) => list.filter((c) => c.name === 'bad').length;
assert.equal(bads(cues(by('stripe'), miss, 0, true)), 2);
assert.equal(bads(cues(by('stripe'), miss, 0, false)), 3);
assert.equal(bads(cues(by('stripe'), miss.slice(0, 20), 18, true)), 0); // 同じ行で、もう鳴らした
assert.ok(steps(cues(by('stripe'), miss, 0, true)).every((s) => s >= 0 && s <= 15));
console.log('すべて成功');
