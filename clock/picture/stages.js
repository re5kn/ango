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

  // 手紙の封筒（1 が紙、0 が線とまわり）
  const LETTER = [
    '................',
    '................',
    '................',
    '.##############.',
    '..############..',
    '.#.##########.#.',
    '.##.########.##.',
    '.###.######.###.',
    '.####.####.####.',
    '.#####....#####.',
    '.##############.',
    '.##############.',
    '.##############.',
    '................',
    '................',
    '................',
  ].join('').split('').map((ch) => (ch === '#' ? 1 : 0));
  // 1色の濃さを、うすい a から濃い b まで n 段に分ける
  const shades = (n, a, b) => Array.from({ length: n }, (_, i) => `rgb(${a.map((v, j) => Math.round(v + ((b[j] - v) * i) / (n - 1))).join(',')})`);
  const edges = (x) => x.map((v, i) => v ^ (x[i - 1] || 0));

  // kind … new は新しい部品や使い方の練習、mix は、それまでに練習したものを組み合わせる応用
  // 新しい部品は、かならず練習で先に出す。応用で使うのは、練習がすんだ部品だけ（tests/picture.js で確かめる）
  const CHAPTERS = [
    {
      name: '線をつなぐ',
      stages: [
        {
          id: 'wire', title: 'そのまま刷る', kind: 'new', w: N, pal: ['#fdf3d8', '#b5483a'], parts: [], goal: 0, inbox: LETTER, gen: shapes, each: (x) => x.slice(),
          text: '切手は、クロックが1回鳴るたびに1マスずつ、左上から右へ刷られる。右のはしまで来たら、次の行へ進む。IN から届く絵を、そのまま OUT に送ろう。IN の右の足を押して、次に OUT の足を押すと、線でつながる。つないだら「動かす」を押そう。',
          note: 'むかしのブラウン管テレビも、左上から1点ずつ順番に光らせて、画面全体の絵を見せていた。',
        },
      ],
    },
    {
      name: '数を出す部品',
      stages: [
        {
          id: 'plain', title: '赤い紙', kind: 'new', w: N, pal: ['#1d3a6b', '#2f8f83', '#f2c14e', '#d9533b'], parts: ['const'], goal: 1, at: () => 3,
          text: 'OUT に送った数が、そのマスの色になる。「定数」は、いつも同じ数を出す部品。「定数」のボタンを押して紙の上に置き、OUT につなごう。数は、置いた部品を押すと上に出る「値」で変えられる。全部のマスを、3 の赤で塗ろう。',
          note: '画面の色も、中では全部数で表されている。数と色の組を並べた表を、パレットという。',
        },
        {
          id: 'stripe', title: 'しま模様', kind: 'new', w: N, pal: ['#1d3a6b', '#2f8f83', '#f2c14e', '#d9533b'], parts: ['cnt'], goal: 1, at: (x) => x % 4,
          text: '「カウンタ」は、クロックが鳴るたびに 0, 1, 2… と数えて、決めた数になる前に 0 にもどる。0, 1, 2, 3 をくりかえして、しま模様にしよう。もどる数は、部品を押すと上に出る「いくつで0にもどる」で変えられる。',
          note: '時計の秒が 59 の次に 0 にもどるのも、60 で0にもどるカウンタのはたらき。',
        },
        {
          id: 'col', title: '夜明け', kind: 'new', w: N, pal: shades(16, [38, 44, 92], [255, 214, 150]), parts: ['col'], goal: 1, at: (x) => x,
          text: '「列」は、いま塗るマスが左から何番目かを出す部品。いちばん左は 1 ではなくて 0 と数える。左から右へ、色が 0 から 15 まで変わる空を刷ろう。',
          note: 'コンピュータでは、場所を 0 から数えることが多い。先頭から何マスはなれているかを表すと考えると、先頭は 0 になる。',
        },
        {
          id: 'row', title: '海の底', kind: 'new', w: N, pal: shades(16, [190, 236, 232], [10, 40, 84]), parts: ['row'], goal: 1, at: (x, y) => y,
          text: '「行」は、いま塗るマスが上から何番目かを出す部品。これも 0 から数える。上から下へ、だんだん深くなる海を刷ろう。',
          note: '列と行の2つの数があれば、絵の中のどのマスでも、ただ1つに決められる。',
        },
      ],
    },
    {
      name: 'くらべる部品',
      stages: [
        {
          id: 'half', title: '右半分', kind: 'new', w: N, pal: ['#fdf3d8', '#c8553d'], parts: ['col', 'const', 'gt'], goal: 3, at: (x) => +(x > 7),
          text: '「より大きい」は、上の足の数が下の足の数より大きいときに 1 を出す。ちがえば 0 を出す。列が 7 より大きいマスだけを、1 の色で塗ろう。',
          note: '答えが 1 か 0 になる信号は、「はい」か「いいえ」を表せる。',
        },
        {
          id: 'line', title: '水平線', kind: 'new', w: N, pal: ['#d8ecef', '#1f5f8b'], parts: ['row', 'const', 'eq'], goal: 3, at: (x, y) => +(y === 9),
          text: '「等しい」は、2つの足の数が同じときに 1 を出す。ちがえば 0 を出す。行が 9 のマスだけを、1 の色で塗ろう。',
          note: '数が「ちょうどその値か」を調べる回路は、ほしい場所やタイミングを1つだけ選び出すのに使われる。',
        },
        {
          id: 'triangle', title: '三角', kind: 'mix', w: N, pal: ['#fdf3d8', '#2f6f9f'], parts: ['col', 'row', 'gt', 'eq', 'const'], goal: 3, at: (x, y) => +(y > x),
          text: '行が列より大きいマスだけを、1 の色で塗ろう。',
          note: '場所を数える部品と、くらべる部品だけで、ななめの線が引ける。',
        },
      ],
    },
    {
      name: '計算する部品',
      stages: [
        {
          id: 'slope', title: 'ななめの光', kind: 'new', w: 8, pal: shades(15, [255, 238, 176], [176, 58, 72]), parts: ['col', 'row', 'add'], goal: 3, at: (x, y) => x + y,
          text: '「たす」は、2つの足の数をたして出す。この切手は横8マス、縦8マス。列と行をたした数を、そのまま色にしよう。',
          note: '列と行をたした数が同じマスは、ななめの線の上に並ぶ。',
        },
        {
          id: 'tape', title: '横のしま', kind: 'new', w: N, pal: ['#1d3a6b', '#f4efe2', '#d9533b'], parts: ['row', 'const', 'mod'], goal: 3, at: (x, y) => y % 3,
          text: '「あまり」は、上の足の数を、下の足の数でわったあまりを出す。行の数は 0, 1, 2, 3, 4, 5… とふえていくが、3 でわったあまりは 0, 1, 2, 0, 1, 2… とくりかえす。これで横のしまを刷ろう。',
          note: 'あまりを使うと、ふえつづける数から、くりかえしの模様を作れる。',
        },
        {
          id: 'check', title: '市松模様', kind: 'mix', w: N, pal: ['#f4efe2', '#2d6a4f'], parts: ['col', 'row', 'const', 'add', 'mod', 'eq'], goal: 5, at: (x, y) => (x + y) % 2,
          text: '2つの色が、となりどうし必ずちがうように塗ろう。列と行をたした数は、右か下へ1マス進むと1ふえる。',
          note: '2でわったあまりは、2進数のいちばん下のけたと同じ。本物の回路なら、線を1本取り出すだけで求められる。',
        },
        {
          id: 'negative', title: '色を反対に', kind: 'new', w: N, pal: ['#fdf3d8', '#3c5a78'], parts: ['const', 'sub'], goal: 2, inbox: LETTER, gen: shapes, each: (x) => x.map((v) => 1 - v),
          text: '「ひく」は、上の足の数から下の足の数をひいて出す。IN から届く絵の 0 と 1 を、反対にしよう。1 から 0 をひくと 1、1 から 1 をひくと 0 になる。',
          note: '写真のフィルムは、明るい所と暗い所が反対に写る。もう一度反対にすると、もとの絵にもどる。',
        },
        {
          id: 'dye', title: '赤く染める', kind: 'new', w: N, pal: ['#fdf3d8', '#a9b0b4', '#c8252c'], parts: ['const', 'mul'], goal: 2, inbox: LETTER, gen: shapes, each: (x) => x.map((v) => v * 2),
          text: '「かける」は、2つの足の数をかけて出す。IN から届く灰色（1）の絵を、赤（2）に染めよう。まわりの 0 は、何をかけても 0 のまま。',
          note: '0 か 1 の絵をかけると、絵のある所だけに色をのせられる。画像を切りぬくときにも使う方法。',
        },
        {
          id: 'band', title: 'まん中の帯', kind: 'mix', w: 15, pal: ['#ffffff', '#2f6f9f'], parts: ['col', 'const', 'sub', 'mul', 'gt'], goal: 6, at: (x) => +((x - 7) ** 2 < 10),
          text: 'この切手は横15マス、縦15マス。まん中の列は 7。列から 7 をひいて、その数どうしをかけると、左右どちらへはなれても、遠いほど大きい数になる。その数が 10 より小さいマスを、1 の色で塗ろう。',
          note: '-3 と -3 をかけると 9、3 と 3 をかけても 9。同じ数どうしをかけると、左か右かに関係なく、はなれぐあいだけが残る。',
        },
        {
          id: 'circle', title: '赤い丸', kind: 'mix', w: 15, pal: ['#ffffff', '#c8252c'], parts: ['col', 'row', 'const', 'sub', 'add', 'mul', 'gt'], goal: 10, at: (x, y) => +((x - 7) ** 2 + (y - 7) ** 2 < 30),
          text: 'まん中は、列も行も 7 のマス。「まん中の帯」の計算を横と縦の両方でして、2つの数をたそう。たした数が 30 より小さいマスを、赤く塗ろう。',
          note: 'まん中からの距離が同じ点を集めると、円になる。直角三角形の辺の長さを求める、三平方の定理を使っている。',
        },
      ],
    },
    {
      name: '1つ前とくらべる',
      stages: [
        {
          id: 'shift', title: '1マス右へ', kind: 'new', w: N, pal: ['#fdf3d8', '#7a3b2e'], parts: ['reg'], goal: 1, inbox: CAT, gen: shapes, each: (x) => x.map((_, i) => x[i - 1] || 0),
          text: '「レジスタ」は、入った数を1クロックだけおぼえて、次のクロックで出す。1クロックは1マスだから、IN から届く絵をレジスタに通すと、絵が1マス右にずれる。',
          note: '回路では、時間のずれが場所のずれになる。',
        },
        {
          id: 'xor', title: 'しまに重ねる', kind: 'new', w: N, pal: ['#f4efe2', '#2d6a4f'], parts: ['cnt', 'xor'], goal: 2, inbox: CAT, gen: shapes, each: (x) => x.map((v, i) => v ^ (i % 2)),
          text: '「XOR」は、2つの足の 0 か 1 がちがうときに 1、同じときに 0 を出す。IN から届く絵に、0 と 1 のしま模様を重ねよう。しまが、絵の所だけ反対になる。',
          note: '同じしまをもう一度重ねると、もとの絵にもどる。この性質は、暗号でもよく使われる。',
        },
        {
          id: 'edge', title: '左右のふち', kind: 'mix', w: N, pal: ['#fdf3d8', '#7a3b2e'], parts: ['reg', 'xor', 'eq', 'gt', 'const'], goal: 2, inbox: CAT, gen: shapes, each: edges,
          text: '1つ前に届いたマスとちがうときだけ 1 を送ろう。色の変わり目が、線になって残る。',
          note: '写真から物の形を見つけるときも、まずとなりの点との差を調べて、ふちを取り出すことが多い。',
        },
      ],
    },
    {
      name: '切りかえる部品',
      stages: [
        {
          id: 'mux', title: 'しまとネコ', kind: 'new', w: N, pal: ['#cfe3ea', '#9fc4d1', '#7a3b2e'], parts: ['cnt', 'const', 'mux'], goal: 3, inbox: CAT, gen: shapes, each: (x) => x.map((v, i) => (v ? 2 : i % 2)),
          text: '「切りかえ」は、2つの数のどちらかを選ぶ部品。S の足が 0 なら上の足の数、1 なら下の足の数を出す。IN から届く絵が 0 のマスは 0 と 1 のしま模様、1 のマスは 2 の色にしよう。',
          note: 'ゲームの画面で、背景の前に人やものを重ねるときも、1点ずつ「どちらの色を出すか」を切りかえている。',
        },
        {
          id: 'shadow', title: '影をつける', kind: 'mix', w: N, pal: ['#cfe3ea', '#7a3b2e', '#86a5b3'], parts: ['reg', 'const', 'add', 'gt', 'eq', 'mux'], goal: 3, inbox: CAT, gen: shapes, each: (x) => x.map((v, i) => (v ? 1 : x[i - 1] ? 2 : 0)),
          text: '絵の右に、1マス分の影をつけよう。絵のマスは 1。絵ではなくて、1つ前のマスが絵だったら 2（影の色）。どちらでもなければ 0 を送る。',
          note: '1マスずらした絵を、もとの絵の後ろに置くと影になる。文字に影をつけるときにも使う方法。',
        },
      ],
    },
    {
      name: '輪にしておぼえつづける',
      stages: [
        {
          id: 'loop', title: '輪で作るしま', kind: 'new', w: N, pal: ['#f2c14e', '#3b2a5c'], parts: ['reg', 'const', 'sub', 'eq'], goal: 3, at: (x) => x % 2,
          text: '計算した数をレジスタにもどすと、線が輪になって、前の結果から次の数を作れる。1 からレジスタの数をひいて、答えをレジスタにもどそう。0 と 1 がかわるがわる出る。',
          note: 'カウンタの中身も、レジスタと計算の部品を輪につないだもの。',
        },
        {
          id: 'fill', title: '中を塗る', kind: 'mix', w: N, pal: ['#fdf3d8', '#7a3b2e'], parts: ['reg', 'xor', 'eq', 'gt', 'const'], goal: 2, inbox: edges(CAT), gen: () => edges(shapes()), each: (x) => { let on = 0; return x.map((v) => (on ^= v)); },
          text: 'こんどは、左右のふちだけの絵が届く。ふちの 1 が届くたびに、塗る色を 0 と 1 で入れかえて、絵の中を塗ろう。いま塗っている色を、レジスタにおぼえさせておく。',
          note: '「左右のふち」のちょうど逆。変わり目だけを送り、受け取った側で元にもどすと、送るデータを小さくできることがある。',
        },
        {
          id: 'sunset', title: '夕焼け', kind: 'mix', w: N, pal: SKY, parts: ['cnt', 'const', 'eq', 'gt', 'add', 'reg'], goal: 5, at: (x, y) => y,
          text: '上から下へ、色が 0 から 15 まで1つずつ変わる夕焼け空を刷ろう。このステージに「行」の部品はない。右のはしまで来たら1ふえる数を、自分で作ること。',
          note: '「列」を数えるカウンタが1周したら、「行」を1つ進める。本物の画面を映す回路も、この2つのカウンタを組にして動いている。',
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
