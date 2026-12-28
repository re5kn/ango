// クロック回路のステージ。goal は IN と OUT 以外の部品の数。gate があるステージだけ、OUT に「送る」の足を出す
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const L = (s) => [...s].map((c) => c.charCodeAt(0) - 65);
  const rnd = (n, max, min = 0) => Array.from({ length: n }, () => min + Math.floor(Math.random() * (max - min)));
  const STAGES = [
    {
      id: 'wire', title: 'まっすぐの線', mode: 'letter', inbox: L('HELLO'), parts: [], goal: 0,
      text: '届いた手紙をそのまま送ろう。IN の右の足からドラッグして、OUT の上の足につなぐ。クロックが1回鳴るたびに、1文字が線を通りぬける。',
      gen: () => rnd(6, 26), solve: (x) => x.slice(),
    },
    {
      id: 'caesar', title: 'シーザー暗号', mode: 'letter', inbox: L('PIZZA'), parts: ['const', 'add'], goal: 2,
      text: '全部の文字を3つ後ろにずらそう（A→D）。Z をこえると A にもどる。定数の数は、置いた部品を押すと右上に出る「値」で変えられる。',
      gen: () => rnd(6, 26), solve: (x) => x.map((v) => mod(v + 3, 26)),
    },
    {
      id: 'vigenere', title: 'ヴィジュネル暗号', mode: 'letter', inbox: L('NINJAS'), parts: ['const', 'add', 'cnt', 'mux', 'reg'], goal: 3,
      text: '1文字目は10、2文字目は24、3文字目はまた10…と、鍵をかわるがわる使ってずらそう。',
      gen: () => rnd(6, 26), solve: (x) => x.map((v, i) => mod(v + (i % 2 ? 24 : 10), 26)),
    },
    {
      id: 'null', title: 'ヌル暗号', mode: 'letter', inbox: L('CATTWOASKSKYZOO'), parts: ['const', 'cnt', 'eq', 'add', 'reg'], goal: 3, gate: true,
      text: '3文字ごとの最後の文字だけが本物。それ以外は送らないようにしよう。OUT の「送る」の足が 0 のクロックでは、何も送られない。',
      gen: () => rnd(12, 26), solve: (x) => x.filter((_, i) => i % 3 === 2),
    },
    {
      id: 'cbc', title: 'CBCモード', mode: 'letter', inbox: L('HELLO'), parts: ['const', 'add', 'sub', 'reg'], goal: 4,
      text: '1つ前に<b>送った文字</b>と、鍵の3をたして送ろう。最初の「前の文字」は A（0）。レジスタは1クロック前の値をおぼえている。',
      gen: () => rnd(6, 26), solve: (x) => { let c = 0; return x.map((v) => (c = mod(v + c + 3, 26))); },
    },
    {
      id: 'stream', title: '乱数ストリーム暗号', mode: 'num', inbox: [7, 4, 11, 11, 14], parts: ['const', 'add', 'mul', 'mod', 'reg'], goal: 9,
      text: '1 からはじめて、毎回「5倍して3をたし、26でわったあまり」に変わる数を作る（8, 17, 10…）。その数を文字にたし、26でわったあまりを送ろう。',
      gen: () => rnd(6, 26), solve: (x) => { let k = 1; return x.map((v) => { k = mod(5 * k + 3, 26); return mod(v + k, 26); }); },
    },
    {
      id: 'rsa', title: 'RSA暗号', mode: 'num', inbox: [2, 5, 7, 13], parts: ['const', 'mul', 'mod', 'reg'], goal: 4,
      text: '公開鍵は (3, 33)。3回かけあわせた数（m×m×m）を、33でわったあまりを送ろう。くりかえしはいらない。かけ算を並べれば、1クロックで終わる。',
      gen: () => rnd(6, 33, 2), solve: (x) => x.map((m) => (m * m * m) % 33),
    },
  ];
  if (typeof module === 'object' && module.exports) module.exports = STAGES;
  else root.CLOCK_STAGES = STAGES;
})(typeof window !== 'undefined' ? window : globalThis);
