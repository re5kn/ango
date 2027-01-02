// クロック回路のステージ
//   each(手紙) … クロックごとに送る値。送らないクロックは null
//   goal … IN と OUT 以外の部品の数。gate があるステージだけ、OUT に「送る」の足を出す
//   table … 換字表（番号 → 文字）
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const L = (s) => [...s].map((c) => c.charCodeAt(0) - 65);
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rnd = (n, min, max) => Array.from({ length: n }, () => rint(min, max));
  const letters = () => rnd(rint(4, 8), 0, 25);
  const powmod = (b, e, m) => { let r = 1; for (let i = 0; i < e; i++) r = (r * b) % m; return r; };
  // n 個ずつの組の、最後のクロックだけで送る
  const lastOf = (n, f) => (x) => x.map((_, i) => (i % n === n - 1 ? f(...x.slice(i - n + 1, i + 1)) : null));
  const SUB = L('QWERTYUIOPASDFGHJKLZXCVBNM');
  const LEMON = L('LEMON');

  const CHAPTERS = [
    {
      name: '第1章 1クロックで計算する',
      stages: [
        {
          id: 'wire', title: 'まっすぐの線', mode: 'letter', inbox: L('HELLO'), parts: [], goal: 0,
          text: '届いた手紙をそのまま送ろう。IN の右の足を押して、次に OUT の足を押すと、線でつながる（足から足へ引いてもつながる）。クロックが1回鳴るたびに、1文字が線を通りぬける。',
          gen: letters, each: (x) => x.slice(),
          note: '暗号にしていない、そのまま読める文を平文という。線の途中をのぞけば、だれでも読めてしまう。',
        },
        {
          id: 'caesar', title: 'シーザー暗号', mode: 'letter', inbox: L('PIZZA'), parts: ['const', 'add'], goal: 2,
          text: '全部の文字を3つ後ろにずらそう（A→D）。Z をこえると A にもどる。定数の数は、置いた部品を押すと上に出る「値」で変えられる。',
          gen: letters, each: (x) => x.map((v) => mod(v + 3, 26)),
          note: '「3」が鍵。鍵を知っている人だけが、もとの文字にもどせる。',
        },
        {
          id: 'caesar-dec', title: '同じ鍵でもどす', mode: 'letter', inbox: L('VXVKL'), parts: ['const', 'add', 'sub'], goal: 2,
          text: '鍵「3」で暗号にした手紙が届いた。3つ前の文字にもどして送ろう（D→A）。',
          gen: letters, each: (x) => x.map((v) => mod(v - 3, 26)),
          note: '暗号にするときと、もどすとき（復号）に同じ鍵を使う方式を、共通鍵暗号という。',
        },
        {
          id: 'atbash', title: 'アトバシュ暗号', mode: 'letter', inbox: L('WIZARD'), parts: ['const', 'add', 'sub'], goal: 2,
          text: 'アルファベットを逆さまに読みかえよう。A→Z、B→Y、C→X…。A は 0、Z は 25 と数える。',
          gen: letters, each: (x) => x.map((v) => 25 - v),
          note: '鍵がないので、やり方を知られたら読まれてしまう。「しくみは知られてもよい。鍵さえ秘密なら安全」という考えを、ケルクホフスの原理という。',
        },
        {
          id: 'substitution', title: '換字暗号', mode: 'letter', inbox: L('HELLO'), parts: ['rom', 'const', 'add'], goal: 1, table: SUB,
          text: '表のとおりに文字を置きかえて送ろう。「換字表」の部品に文字を入れると、置きかえた文字が出る。',
          gen: letters, each: (x) => x.map((v) => SUB[v]),
          note: '表の作り方は 26! 通りもあるが、よく出る文字のかたよりは暗号文にも残る。それを手がかりに解くのが頻度分析。',
        },
        {
          id: 'affine', title: 'アフィン暗号', mode: 'num', inbox: [7, 4, 11, 11, 14], parts: ['const', 'add', 'mul', 'mod'], goal: 6,
          text: '数を5倍して8をたし、26でわったあまりを送ろう。',
          gen: () => letters(), each: (x) => x.map((v) => mod(5 * v + 8, 26)),
          note: 'かける数は、26 と共通の約数をもたない数でないといけない。2 をかけると 0 と 13 がどちらも 0 になり、もとにもどせなくなる。',
        },
        {
          id: 'affine-dec', title: 'アフィン暗号をもどす', mode: 'num', inbox: [17, 2, 11, 11, 0], parts: ['const', 'add', 'sub', 'mul', 'mod'], goal: 6,
          text: '前のステージの暗号をもとにもどそう。5倍を取り消すには、21をかけて26でわったあまりをとる（5×21=105 は、26でわると1あまる）。先に「8をたす」を取り消すこと。',
          gen: () => letters(), each: (x) => x.map((v) => mod((v - 8) * 21, 26)),
          note: '「26でわったあまり」の世界では、21 が 5 の逆数。わり算のかわりに逆数をかける。RSA の秘密鍵も、同じ考えで作られる。',
        },
      ],
    },
    {
      name: '第2章 レジスタでおぼえる',
      stages: [
        {
          id: 'vigenere', title: 'ヴィジュネル暗号', mode: 'letter', inbox: L('NINJAS'), parts: ['const', 'add', 'cnt', 'mux', 'reg'], goal: 3,
          text: '1文字目は10、2文字目は24、3文字目はまた10…と、鍵をかわるがわる使ってずらそう。',
          gen: letters, each: (x) => x.map((v, i) => mod(v + (i % 2 ? 24 : 10), 26)),
          note: '同じ文字でも場所によってちがう文字になるので、頻度分析がききにくい。',
        },
        {
          id: 'vigenere-long', title: '長い鍵のヴィジュネル暗号', mode: 'letter', inbox: L('ATTACKATDAWN'), parts: ['const', 'add', 'cnt', 'mux', 'reg'], goal: 6,
          text: '鍵は LEMON（11, 4, 12, 14, 13）。5文字ごとに鍵の最初にもどりながら、鍵の文字の分だけずらそう。',
          gen: () => rnd(rint(6, 12), 0, 25), each: (x) => x.map((v, i) => mod(v + LEMON[i % 5], 26)),
          note: '鍵が長いほど破りにくい。でも同じ鍵をくりかえすかぎり、くりかえしの長さを手がかりに解かれてしまう。',
        },
        {
          id: 'autokey', title: 'オートキー暗号', mode: 'letter', inbox: L('HELLO'), parts: ['const', 'add', 'sub', 'reg'], goal: 2,
          text: '1つ前に<b>届いた文字</b>の分だけずらそう。最初の文字だけは10ずらす。',
          gen: letters, each: (x) => x.map((v, i) => mod(v + (i ? x[i - 1] : 10), 26)),
          note: '手紙そのものを鍵に使うので、鍵がくりかえさない。ただし一部を当てられると、そこから先の鍵が次々にわかってしまう。',
        },
        {
          id: 'autokey-dec', title: 'オートキー暗号をもどす', mode: 'letter', inbox: L('RLPWZ'), parts: ['const', 'add', 'sub', 'reg'], goal: 2,
          text: '前のステージの暗号をもとにもどそう。1つ前に<b>送った文字</b>の分だけ、前にずらす。最初は10。',
          gen: letters, each: (x) => { let k = 10; return x.map((v) => (k = mod(v - k, 26))); },
          note: '暗号にする回路では入口の文字を、もどす回路では出口の文字をおぼえる。どちらもレジスタに入るのは同じ平文。',
        },
        {
          id: 'cbc', title: 'CBCモード', mode: 'letter', inbox: L('HELLO'), parts: ['const', 'add', 'sub', 'reg'], goal: 4,
          text: '1つ前に<b>送った文字</b>と、鍵の3をたして送ろう。最初の「前の文字」は A（0）。レジスタは1クロック前の値をおぼえている。',
          gen: letters, each: (x) => { let c = 0; return x.map((v) => (c = mod(v + c + 3, 26))); },
          note: '前の暗号文をまぜるので、同じ文字が続いても暗号文は同じにならない。',
        },
        {
          id: 'cbc-dec', title: 'CBCモードをもどす', mode: 'letter', inbox: L('KRFTK'), parts: ['const', 'add', 'sub', 'reg'], goal: 4,
          text: '前のステージの暗号をもとにもどそう。1つ前に<b>届いた文字</b>と、鍵の3をひく。最初の「前の文字」は A（0）。',
          gen: letters, each: (x) => x.map((v, i) => mod(v - (i ? x[i - 1] : 0) - 3, 26)),
          note: 'もどすときに使うのは届いた暗号文だけ。だから途中の1文字がこわれても、まちがうのはその文字と次の文字だけですむ。',
        },
        {
          id: 'stream', title: '乱数ストリーム暗号', mode: 'num', inbox: [7, 4, 11, 11, 14], parts: ['const', 'add', 'mul', 'mod', 'reg'], goal: 9,
          text: '1 からはじめて、毎回「5倍して3をたし、26でわったあまり」に変わる数を作る（8, 17, 10…）。その数を文字にたし、26でわったあまりを送ろう。',
          gen: letters, each: (x) => { let k = 1; return x.map((v) => { k = mod(5 * k + 3, 26); return mod(v + k, 26); }); },
          note: '短い種（ここでは1）から、長い鍵の列を作る方式。本物の暗号では、次の数を予想できない、もっと複雑な作り方を使う。',
        },
      ],
    },
    {
      name: '第3章 えらんで送る',
      stages: [
        {
          id: 'null', title: 'ヌル暗号', mode: 'letter', inbox: L('CATTWOASKSKYZOO'), parts: ['const', 'cnt', 'eq', 'add', 'reg'], goal: 3, gate: true,
          text: '3文字ごとの最後の文字だけが本物。それ以外は送らないようにしよう。OUT の「送る」の足が 0 のクロックでは、何も送られない。',
          gen: () => rnd(12, 0, 25), each: lastOf(3, (a, b, c) => c),
          note: '本物の文字を、いらない文字の中にかくす方法。手紙があること自体に気づかせない技術は、ステガノグラフィーとよばれる。',
        },
        {
          id: 'attack', title: 'イブの解読作戦', mode: 'letter', inbox: L('HKAFYBMU'), parts: ['const', 'cnt', 'eq', 'add', 'sub', 'reg'], goal: 3, gate: true,
          text: '「もとの文字、暗号の文字」の組が順番に届く。何文字ずらしたか（鍵）を、組ごとに1つ送ろう。',
          gen: () => rnd(2 * rint(2, 5), 0, 25), each: lastOf(2, (a, b) => mod(b - a, 26)),
          note: 'もとの文と暗号文の組が1つでもわかると、シーザー暗号の鍵は計算できてしまう。これを既知平文攻撃という。',
        },
        {
          id: 'shamir', title: '秘密を分ける', mode: 'letter', inbox: L('KNYSHQ'), parts: ['const', 'cnt', 'eq', 'add', 'sub', 'mul', 'reg'], goal: 4, gate: true,
          text: '秘密の文字を2つのかけらに分けた。かけらの組が順番に届くので、1つ目の2倍から2つ目をひいて、秘密を送ろう。',
          gen: () => rnd(2 * rint(2, 5), 0, 25), each: lastOf(2, (a, b) => mod(2 * a - b, 26)),
          note: '秘密は直線の上にかくしてある。1点では直線が決まらず何もわからないが、2点そろうと決まる。シャミアの秘密分散という。',
        },
        {
          id: 'polybius-dec', title: 'ポリュビオス暗号', mode: 'num', inbox: [1, 2, 0, 4, 2, 0, 2, 0, 2, 3], parts: ['const', 'cnt', 'eq', 'gt', 'add', 'sub', 'mul', 'reg'], goal: 8, gate: true,
          text: '「行、列」の組が順番に届く。行×5＋列 が文字の番号。ただし表には J がないので、番号が8より大きいときは1をたす。',
          gen: () => rnd(2 * rint(2, 5), 0, 4), each: lastOf(2, (r, c) => { const k = 5 * r + c; return k > 8 ? k + 1 : k; }),
          note: '古代ギリシャで考えられた、文字を表の場所で表す方法。たいまつの数で、遠くへ合図を送るのに使ったと言われている。',
        },
      ],
    },
    {
      name: '第4章 ビットと見はり番',
      stages: [
        {
          id: 'xor', title: 'XOR暗号', mode: 'num', inbox: [6, 12, 0, 15], parts: ['const', 'xor'], goal: 2,
          text: '数と鍵の10を XOR して送ろう。XOR は、2進数の同じけたをくらべて、ちがえば1、同じなら0にする計算。',
          gen: () => rnd(rint(4, 8), 0, 15), each: (x) => x.map((v) => v ^ 10),
          note: '同じ鍵でもう1回 XOR すると、もとにもどる。だから暗号にする回路と、もどす回路がまったく同じになる。',
        },
        {
          id: 'otp', title: 'ワンタイムパッド', mode: 'num', inbox: [9, 5, 3, 3, 14, 7, 1, 12], parts: ['const', 'cnt', 'eq', 'xor', 'reg'], goal: 3, gate: true,
          text: '「数、その数だけに使う鍵」の組が順番に届く。組ごとに XOR して送ろう。',
          gen: () => rnd(2 * rint(2, 5), 0, 15), each: lastOf(2, (a, b) => a ^ b),
          note: '鍵がランダムで、手紙と同じ長さで、使い捨てなら、理論上ぜったいに解けない。ただし長い鍵を、どうやって安全にわたすかが問題になる。',
        },
        {
          id: 'flip', title: 'ビット反転攻撃', mode: 'num', inbox: [14, 3, 9, 7, 1, 15], parts: ['const', 'cnt', 'eq', 'xor', 'reg'], goal: 7, gate: true,
          text: '「暗号文、もとの数、入れかえたい数」の3つ組が届く。3つ全部を XOR すると、鍵を知らなくても、もどしたときに好きな数になる暗号文ができる。組ごとに1つ送ろう。',
          gen: () => rnd(3 * rint(2, 4), 0, 15), each: lastOf(3, (a, b, c) => a ^ b ^ c),
          note: '読めなくても、書きかえはできてしまう。だから本物の通信では、書きかえを見つけるしるし（MAC）をいっしょに送る。',
        },
        {
          id: 'reuse', title: '使い回された鍵', mode: 'num', inbox: [4, 15, 2, 9, 4], parts: ['const', 'cnt', 'eq', 'gt', 'xor', 'mux', 'reg'], goal: 6, gate: true,
          text: '最初の2つは、もとの数とその暗号文。XOR すると鍵がわかる。同じ鍵で暗号にされた3つ目からの数を、もとにもどして送ろう。鍵は手紙の終わりまでおぼえておくこと。',
          gen: () => rnd(rint(4, 8), 0, 15), each: (x) => x.map((v, i) => (i < 2 ? null : v ^ x[0] ^ x[1])),
          note: 'ワンタイムパッドの鍵を2回使うと、組が1つわかるだけで残りも全部読まれる。冷戦のころ、本当に起きた失敗。',
        },
        {
          id: 'bits2num', title: 'ビットをまとめる', mode: 'num', inbox: [0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1], parts: ['const', 'cnt', 'eq', 'add', 'mul', 'mod', 'mux', 'reg'], goal: 8, gate: true,
          text: '4つずつ届く 0 と 1 を、2進数として1つの数にまとめよう。0, 1, 1, 0 なら 6。それまでの数を2倍して、次のビットをたしていく。',
          gen: () => rnd(4 * rint(2, 4), 0, 1), each: lastOf(4, (a, b, c, d) => 8 * a + 4 * b + 2 * c + d),
          note: 'コンピュータの中では、文字も数も 0 と 1 のならび。レジスタを使ってビットを順に取りこむ回路は、本物の通信回路にもある。',
        },
        {
          id: 'isbn', title: 'チェックディジット', mode: 'num', inbox: [0, 3, 0, 6, 4, 0, 6, 1, 5, 4, 0, 6, 1, 4, 4, 2, 4, 1], parts: ['const', 'cnt', 'eq', 'add', 'mul', 'mod', 'mux', 'reg'], goal: 12, gate: true,
          text: '9けたずつ届く数字に、1けた目は1、2けた目は2…9けた目は9をかけて、全部たす。9けた目が届いたら、合計を11でわったあまりを送ろう。次の9けたは、合計を0からやり直す。',
          gen: () => rnd(9 * rint(1, 3), 0, 9), each: lastOf(9, (...d) => d.reduce((s, v, i) => s + (i + 1) * v, 0) % 11),
          note: '本の番号（10けたのISBN）の最後の1けたは、こうして作る。1けたのまちがいや、となりどうしの入れかえに気づける。',
        },
        {
          id: 'hash', title: 'ハッシュ関数', mode: 'num', inbox: [8, 5, 12, 0, 8, 5, 13, 0, 42, 0], parts: ['const', 'eq', 'add', 'mul', 'mod', 'mux', 'reg'], goal: 9, gate: true,
          text: '0 からはじめて、数が届くたびに「31倍して届いた数をたし、101でわったあまり」に変えていく。0 が届いたら手紙の終わり。そのときの数を送って、また 0 からはじめよう。',
          gen: () => Array.from({ length: rint(2, 4) }, () => [...rnd(rint(1, 4), 1, 100), 0]).flat(),
          each: (x) => { let h = 0; return x.map((v) => { if (v) { h = (h * 31 + v) % 101; return null; } const r = h; h = 0; return r; }); },
          note: 'どんな長さの手紙からも、決まった大きさの「指紋」ができる。手紙が少しでも変わると指紋も変わるので、書きかえに気づける。',
        },
        {
          id: 'replay', title: 'リプレイ攻撃をふせぐ', mode: 'num', inbox: [1, 42, 2, 17, 2, 17, 1, 42, 5, 9, 3, 88, 6, 30], parts: ['const', 'cnt', 'eq', 'gt', 'mul', 'mux', 'reg'], goal: 6, gate: true,
          text: '「番号、中身」の組が順番に届く。これまでに受けつけたいちばん新しい番号より大きいときだけ、中身を送って、その番号をおぼえよう。最初におぼえている番号は 0。',
          gen: () => {
            const sent = [];
            let n = 0;
            return Array.from({ length: rint(4, 7) }, () => {
              if (sent.length && Math.random() < 0.4) return sent[rint(0, sent.length - 1)];
              n += rint(1, 3);
              sent.push([n, rint(1, 99)]);
              return sent[sent.length - 1];
            }).flat();
          },
          each: (x) => { let last = 0; return x.map((m, i) => { if (i % 2 === 0 || x[i - 1] <= last) return null; last = x[i - 1]; return m; }); },
          note: '暗号文が読めなくても、同じものをもう1回送ることはできる。通し番号をつけておけば、2回目を見ぬける。',
        },
      ],
    },
    {
      name: '第5章 公開鍵暗号',
      stages: [
        {
          id: 'rsa', title: 'RSA暗号', mode: 'num', inbox: [2, 5, 7, 13], parts: ['const', 'mul', 'mod', 'reg'], goal: 4,
          text: '公開鍵は (3, 33)。3回かけあわせた数（m×m×m）を、33でわったあまりを送ろう。くりかえしはいらない。かけ算を並べれば、1クロックで終わる。',
          gen: () => rnd(rint(4, 7), 2, 32), each: (x) => x.map((m) => powmod(m, 3, 33)),
          note: '暗号にする鍵はみんなに公開してよい。もどすには、別の秘密の鍵がいる。',
        },
        {
          id: 'dh', title: '鍵交換', mode: 'num', inbox: [19, 2, 10, 8], parts: ['const', 'mul', 'mod', 'reg'], goal: 5,
          text: '相手から届いた数を6回かけあわせ（6は自分だけの秘密の数）、23でわったあまりを送ろう。かけ算の部品は3個で足りる。',
          gen: () => rnd(rint(3, 6), 1, 22), each: (x) => x.map((b) => powmod(b, 6, 23)),
          note: '2人がそれぞれ計算すると、同じ数になる。その数は通信路に流れないので、共通鍵暗号の鍵に使える。ディフィー・ヘルマン鍵交換という。',
        },
        {
          id: 'rsa-dec', title: '秘密鍵で復号', mode: 'num', inbox: [31, 3, 5, 14], parts: ['const', 'mul', 'mod', 'reg'], goal: 7,
          text: '秘密鍵は 7、n は 33。届いた数を7回かけあわせて、33でわったあまりを送ろう。数が10億近くになると回路がこわれるので、途中でも「あまり」をとること。',
          gen: () => rnd(rint(3, 6), 2, 32), each: (x) => x.map((c) => powmod(c, 7, 33)),
          note: '3乗して暗号にした数が、7乗でもとにもどる。33 を 3×11 に分解できれば秘密鍵は計算できるが、本物の n はとても大きくて分解できない。',
        },
        {
          id: 'sign', title: 'デジタル署名', mode: 'num', inbox: [5, 14, 9, 4, 13, 7, 20, 11], parts: ['const', 'cnt', 'eq', 'mul', 'mod', 'mux', 'reg'], goal: 8, gate: true,
          text: '「数、署名」の組が順番に届く。署名を3回かけあわせて33でわったあまりが、数と同じなら本物。本物の組の<b>数</b>だけを送ろう。',
          gen: () => Array.from({ length: rint(3, 5) }, () => { const m = rint(2, 32); return [m, Math.random() < 0.5 ? powmod(m, 7, 33) : rint(2, 32)]; }).flat(),
          each: lastOf(2, (m, s) => (powmod(s, 3, 33) === m ? m : null)),
          note: '署名は秘密鍵を持つ本人にしか作れないが、たしかめるのは公開鍵を使ってだれでもできる。',
        },
      ],
    },
  ];
  const STAGES = CHAPTERS.flatMap((c) => c.stages);
  for (const s of STAGES) s.solve = (x) => s.each(x).filter((v) => v !== null);

  if (typeof module === 'object' && module.exports) module.exports = { CHAPTERS, STAGES };
  else Object.assign(root, { CLOCK_CHAPTERS: CHAPTERS, CLOCK_STAGES: STAGES });
})(typeof window !== 'undefined' ? window : globalThis);
