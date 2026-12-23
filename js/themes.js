// 作業室の見た目（とどいた文字と、送る文字の見せ方）
// 命令のしくみは共通で、置き場所・ことば・飾りだけがテーマごとに変わる。
(function () {
  const ROOM_W = 760;

  // n 個を中央ぞろえの1行にならべたときの i 番目の x
  const rowX = (i, n, pitch) => ROOM_W / 2 + (i - (n - 1) / 2) * pitch;
  const grid = (i, n, cols, pitch, y0, dy) => ({ x: rowX(i % cols, Math.min(n, cols), pitch), y: y0 + Math.floor(i / cols) * dy });

  const THEMES = {
    letter: {
      label: '手紙に記入',
      words: { in: '届いた手紙', out: '送る手紙', load: '手紙', count: '記入' },
      ops: {
        INBOX: { name: 'よみとる', help: '届いた手紙から次の1つを読みとって手に持つ。もう読むものがなければ仕事おわり。' },
        OUTBOX: { name: 'かきこむ', help: '手に持っているものを、送る手紙の次のマスに書く。手は空になる。' },
      },
      first: '左の<b>届いた手紙</b>を1文字ずつ読んで、右の<b>送る手紙</b>のマスに順番に書きうつしてほしい。',
      idle: { x: 348, y: 246 },
      cellIn: (i) => ({ x: 73 + (i % 5) * 62, y: 134 + Math.floor(i / 5) * 64 }),
      cellOut: (i) => ({ x: 439 + (i % 5) * 62, y: 134 + Math.floor(i / 5) * 64 }),
      standIn: (c) => ({ x: c.x - 32, y: c.y + 22 }),
      standOut: (c) => ({ x: c.x - 32, y: c.y + 22 }),
      tile: (i, n) => (n > 6 ? grid(i, n, 9, 78, 312, 88) : { x: rowX(i, n, 135), y: 410 }),
    },
    tape: {
      label: '電信テープ',
      words: { in: '受信テープ', out: '送信テープ', short: ['受信<br>テープ', '送信<br>テープ'], load: '電文', count: '打電' },
      ops: {
        INBOX: { name: 'よみとる', help: '受信テープから次の1つを読みとって手に持つ。もう読むものがなければ仕事おわり。' },
        OUTBOX: { name: 'うちこむ', help: '手に持っているものを送信テープの次の場所に打つ。手は空になる。' },
      },
      first: '上の<b>受信テープ</b>の文字を1つずつ読んで、下の<b>送信テープ</b>に順番に打ちこんでほしい。',
      idle: { x: 348, y: 176 },
      cellIn: (i) => ({ x: 128 + i * 62, y: 114 }),
      cellOut: (i) => ({ x: 74 + i * 62, y: 506 }),
      standIn: (c) => ({ x: c.x - 32, y: c.y + 36 }),
      standOut: (c) => ({ x: c.x - 32, y: c.y - 118 }),
      tile: (i, n) => (n > 6 ? grid(i, n, 9, 78, 222, 88) : { x: rowX(i, n, 135), y: 330 }),
    },
    chat: {
      label: 'トーク画面',
      words: { in: '届いたトーク', out: '送るトーク', load: 'メッセージ', count: '送信' },
      ops: {
        INBOX: { name: 'よむ', help: '届いたトークから次の1つを読んで手に持つ。もう読むものがなければ仕事おわり。' },
        OUTBOX: { name: '送信する', help: '手に持っているものを、送るトークに1つ送信する。手は空になる。' },
      },
      first: '左の端末に<b>届いたトーク</b>を1文字ずつ読んで、右の端末の<b>送るトーク</b>に順番に送信してほしい。',
      idle: { x: 348, y: 100 },
      cellIn: (i) => ({ x: 66 + (i % 2) * 62, y: 142 + Math.floor(i / 2) * 78 }),
      cellOut: (i) => ({ x: 632 + (i % 2) * 62, y: 142 + Math.floor(i / 2) * 78 }),
      standIn: (c) => ({ x: 176, y: c.y - 30 }),
      standOut: (c) => ({ x: 520, y: c.y - 30 }),
      tile: (i, n) => (n > 6 ? grid(i, n, 6, 62, 130, 92)
        : i < 3 ? { x: rowX(i, Math.min(n, 3), 122), y: 270 } : { x: rowX(i - 3, n - 3, 122), y: 440 }),
    },
  };
  const DEFAULT = 'letter';

  // 共通の説明文（levels.js / vm.js）を、テーマのことばに置きかえる
  function words(id, text) {
    const t = THEMES[id];
    const w = t.words;
    return [
      ['左の<b>受付ベルト</b>から文字がひとつずつ届く。それを右の<b>発送ベルト</b>へ順番に運んでほしい。', t.first],
      ['受付から1文字とって手に持つ（受付が空なら仕事おわり）', `${w.in}の次の1文字を手に持つ（もう文字がなければ仕事おわり）`],
      ['手に持っているものを発送へ', `手に持っているものを${w.out}へ`],
      ['相手から届いた公開値', '相手の公開値'],
      ['数の列が届き', '数の列が並び'],
      ['が順に届く', 'が順に並んでいる'],
      ['ペアが届く', 'ペアが並んでいる'],
      ['うけとる', t.ops.INBOX.name],
      ['おくる', t.ops.OUTBOX.name],
      ['受付', w.in],
      ['発送', w.out],
      ['荷物', w.load],
    ].reduce((s, [from, to]) => s.split(from).join(to), String(text));
  }

  window.CRYPTO_THEMES = { THEMES, DEFAULT, words };
})();
