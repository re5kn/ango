// 切手づくりのステージ：1クロックに1マスずつ、左上から右へ塗る
//   w … 横のマス数。pal … 色の番号ごとの色。noIn … 届く絵がない（IN を出さない）
//   at(列, 行) … そのマスの色。届く絵を使うステージは each(絵) で書く
(function (root) {
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const N = 16;
  const CAT = [
    '................',
    '................',
    '..#......#......',
    '..##....##......',
    '..########......',
    '..#.####.#......',
    '..########......',
    '..###..###......',
    '...######....#..',
    '....#####.....#.',
    '....#######...#.',
    '....########..#.',
    '....########.##.',
    '....##########..',
    '....##.##.##....',
    '................',
  ].join('').split('').map((ch) => (ch === '#' ? 1 : 0));
  // 四角と丸を重ねた、でたらめな絵。まわりは空けておく
  const shapes = () => {
    const [x, y, w, h] = [rint(1, 6), rint(1, 6), rint(2, 7), rint(2, 8)];
    const [cx, cy, r] = [rint(5, 9), rint(5, 10), rint(2, 4)];
    return Array.from({ length: N * N }, (_, i) => {
      const [a, b] = [i % N, Math.floor(i / N)];
      return +((a >= x && a < x + w && b >= y && b < y + h) || (a - cx) ** 2 + (b - cy) ** 2 <= r * r);
    });
  };
  // 夕焼けの16色（上の濃い青から、下のだいだいへ）
  const SKY = Array.from({ length: 16 }, (_, i) => {
    const stops = [[24, 34, 84], [128, 62, 122], [236, 110, 82], [255, 206, 106]];
    const t = (i / 15) * 3;
    const k = Math.min(2, Math.floor(t));
    return `rgb(${stops[k].map((v, j) => Math.round(v + (stops[k + 1][j] - v) * (t - k))).join(',')})`;
  });

  const CHAPTERS = [
    {
      name: '切手づくり',
      stages: [
        {
          id: 'stripe', title: 'しま模様', w: N, pal: ['#1d3a6b', '#2f8f83', '#f2c14e', '#d9533b'], parts: ['cnt'], goal: 1, at: (x) => x % 4,
          text: '切手は、クロックが1回鳴るたびに1マスずつ、左上から右へ刷られる。右のはしまで来たら、次の行へ進む。OUT に送った数が、そのマスの色になる。0, 1, 2, 3 をくりかえして、しま模様にしよう。カウンタの数は、部品を押すと上に出る「いくつで0にもどる」で変えられる。',
          note: 'むかしのブラウン管テレビも、左上から1点ずつ順番に光らせて、画面全体の絵を見せていた。',
        },
        {
          id: 'triangle', title: '三角', w: N, pal: ['#fdf3d8', '#2f6f9f'], parts: ['col', 'row', 'gt', 'eq', 'const'], goal: 3, at: (x, y) => +(y > x),
          text: '「列」は左から何番目か、「行」は上から何番目かを出す部品。どちらも 0 から数える。行が列より大きいマスだけを、1 の色で塗ろう。',
          note: '「どこまで進んだか」を数える部品と、くらべる部品だけで、ななめの線が引ける。',
        },
        {
          id: 'check', title: '市松模様', w: N, pal: ['#f4efe2', '#2d6a4f'], parts: ['col', 'row', 'const', 'add', 'mod', 'eq'], goal: 5, at: (x, y) => (x + y) % 2,
          text: '2つの色が、となりどうし必ずちがうように塗ろう。列と行をたした数は、右か下へ1マス進むと1ふえる。',
          note: '2でわったあまりは、2進数のいちばん下のけたと同じ。本物の回路なら、線を1本取り出すだけで求められる。',
        },
        {
          id: 'edge', title: '左右のふち', w: N, pal: ['#fdf3d8', '#7a3b2e'], parts: ['reg', 'eq', 'gt', 'xor', 'const', 'mux'], goal: 2, inbox: CAT, gen: shapes, each: (x) => x.map((v, i) => v ^ (x[i - 1] || 0)),
          text: 'こんどは IN から、もとの絵が1マスずつ届く。1つ前に届いたマスとちがうときだけ 1 を送ると、色の変わり目が線になる。1つ前のマスは、レジスタがおぼえている。',
          note: '写真から物の形を見つけるときも、まずとなりの点との差を調べて、ふちを取り出すことが多い。',
        },
        {
          id: 'shadow', title: '影をつける', w: N, pal: ['#cfe3ea', '#7a3b2e', '#86a5b3'], parts: ['reg', 'const', 'add', 'gt', 'eq', 'mux'], goal: 3, inbox: CAT, gen: shapes, each: (x) => x.map((v, i) => (v ? 1 : x[i - 1] ? 2 : 0)),
          text: '絵の右に、1マス分の影をつけよう。絵のマスは 1。絵ではなくて、1つ前のマスが絵だったら 2（影の色）。どちらでもなければ 0 を送る。',
          note: 'レジスタを1つ通すと、絵は1マス右にずれる。回路では、時間のずれが場所のずれになる。',
        },
        {
          id: 'sunset', title: '夕焼け', w: N, pal: SKY, parts: ['cnt', 'const', 'eq', 'gt', 'add', 'reg'], goal: 5, at: (x, y) => y,
          text: '上から下へ、色が 0 から 15 まで1つずつ変わる夕焼け空を刷ろう。このステージに「行」の部品はない。右のはしまで来たら1ふえる数を、自分で作ること。',
          note: '「列」を数えるカウンタが1周したら、「行」を1つ進める。本物の画面を映す回路も、この2つのカウンタを組にして動いている。',
        },
        {
          id: 'circle', title: '赤い丸', w: 15, pal: ['#ffffff', '#c8252c'], parts: ['col', 'row', 'const', 'sub', 'add', 'mul', 'gt', 'mux'], goal: 10, at: (x, y) => +((x - 7) ** 2 + (y - 7) ** 2 < 30),
          text: 'この切手は横15マス、縦15マス。まん中は、列も行も 7 のマス。まん中から横に何マス、縦に何マスはなれているかを求めて、それぞれを2回かけあわせてたす。その数が 30 より小さいマスを、赤く塗ろう。',
          note: 'まん中からの距離が同じ点を集めると、円になる。直角三角形の辺の長さを求める、三平方の定理を使っている。',
        },
      ],
    },
  ];
  const STAGES = CHAPTERS.flatMap((c) => c.stages);
  for (const s of STAGES) {
    s.mode = 'num';
    if (s.at) {
      s.noIn = true;
      s.inbox = Array(s.w * s.w).fill(0);
      s.gen = () => s.inbox;
      s.each = (x) => x.map((_, i) => s.at(i % s.w, Math.floor(i / s.w)));
    }
    s.solve = s.each;
  }

  if (typeof module === 'object' && module.exports) module.exports = { CHAPTERS, STAGES };
  else Object.assign(root, { CLOCK_CHAPTERS: CHAPTERS, CLOCK_STAGES: STAGES, CLOCK_KEY: 'himitsu-stamp-v1' });
})(typeof window !== 'undefined' ? window : globalThis);
