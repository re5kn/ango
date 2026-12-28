// 見た目テーマの確認： node tests/themes.js
// 前の見た目のことばが残っていないか、マスとタイルが部屋に収まり重ならないかを調べる
global.window = {};
require('../js/levels.js');
require('../js/themes.js');
const { THEMES, tileHalf, words } = window.CRYPTO_THEMES;
let ok = true;
const ng = (msg) => { ok = false; console.log('NG', msg); };

for (const [id, t] of Object.entries(THEMES)) {
  for (const op of ['INBOX', 'OUTBOX']) if (!t.ops[op]) ng(`${id}: ${op} の名前がない`);
  for (const lv of window.CRYPTO_LEVELS) {
    const left = words(id, lv.intro).match(/受付|発送|ベルト|うけとる|おくる|荷物/) || (t.machine && words(id, lv.intro).match(/床|コロ/));
    if (left) ng(`${id}/${lv.id}: 「${left[0]}」が残っている`);
    const init = lv.tiles.map((x) => (x.v === undefined ? null : x.v));
    const n = lv.tiles.length;
    const half = tileHalf(id, n);
    const top = t.top ?? 64;
    const boxes = [
      ...lv.inbox.map((_, i) => ({ ...t.cellIn(i), w: 28, h: 28 })),
      ...lv.solve(lv.inbox, init).map((_, i) => ({ ...t.cellOut(i), w: 28, h: 28 })),
      ...lv.tiles.map((_, i) => ({ ...t.tile(i, n), ...half })),
    ];
    boxes.forEach((a, i) => {
      if (a.x - a.w < 0 || a.x + a.w > 752 || a.y - a.h < top || a.y + a.h > 552) ng(`${id}/${lv.id}: ${i} が部屋の外`);
      for (const b of boxes.slice(i + 1)) {
        if (Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h) ng(`${id}/${lv.id}: 重なり (${a.x},${a.y}) (${b.x},${b.y})`);
      }
    });
  }
}
console.log(ok ? 'OK' : '失敗');
process.exit(ok ? 0 : 1);
