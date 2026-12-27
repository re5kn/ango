// 追加ステージ（第3章〜第5章、21〜50）
// 元のステージの後ろに足す。各ステージは「元のステージの形（入力・お手本の計算・ランダム入力・暗号ノート）」と
// 「ノード版の設定（変数・使えるノード・目標・説明文）」をこのファイルにまとめて書く。
(function () {
  const U = window.CRYPTO_UTIL;
  const L = U.L;
  const mod = U.mod;
  const powmod = U.powmod;
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rletters = (n) => Array.from({ length: n }, () => rint(0, 25));
  const pick = (a) => a[rint(0, a.length - 1)];
  const pairs = (inb, f) => {
    const out = [];
    for (let i = 0; i + 1 < inb.length; i += 2) out.push(...[].concat(f(inb[i], inb[i + 1])));
    return out;
  };
  const groups = (inb, k, f) => {
    const out = [];
    for (let i = 0; i + k <= inb.length; i += k) out.push(...[].concat(f(inb.slice(i, i + k))));
    return out;
  };
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const isPrime = (n) => {
    if (n < 2) return false;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
    return true;
  };
  const inverse = (e, m) => {
    for (let d = 1; d < m; d++) if ((e * d) % m === 1) return d;
    return null;
  };
  const bits = (x, k) => Array.from({ length: k }, (_, i) => (x >> (k - 1 - i)) & 1);
  const fromBits = (a) => a.reduce((x, b) => x * 2 + b, 0);
  const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
  const DH_PARAMS = [[23, 5], [29, 2], [31, 3], [37, 2]];

  // ヒル暗号の鍵の行列と、その逆行列（mod 26）
  const HILL = [[3, 3], [2, 5]];
  const HILL_INV = [[15, 17], [20, 9]];
  const hill = (M) => (inb) => pairs(inb, (x, y) => [mod(M[0][0] * x + M[0][1] * y, 26), mod(M[1][0] * x + M[1][1] * y, 26)]);

  // ポリュビオス暗号：5×5のマス。I と J は同じマス（J は I として書く）
  const polyEnc = (x) => {
    const k = x > 8 ? x - 1 : x;
    return [Math.floor(k / 5), k % 5];
  };
  const polyDec = (r, c) => {
    const k = 5 * r + c;
    return k > 8 ? k + 1 : k;
  };

  const LEMON = L('LEMON');
  const SUB_KEY = L('QWERTYUIOPASDFGHJKLZXCVBNM');

  // 鍵つきハッシュ（MAC）。ハッシュ関数ステージと同じ計算を、h = 鍵 から始める
  const macOf = (key, msg) => msg.reduce((h, x) => (h * 31 + x) % 101, key);

  // ランレングス：白(0)の長さからはじめて、白黒の続く長さを交互に書く
  const rleEnc = (inb) => {
    const out = [];
    let cur = 0;
    let n = 0;
    for (const b of inb) {
      if (b === cur) n++;
      else { out.push(n); cur = b; n = 1; }
    }
    out.push(n);
    return out;
  };
  const rleDec = (inb) => {
    const out = [];
    inb.forEach((n, i) => { for (let k = 0; k < n; k++) out.push(i % 2); });
    return out;
  };

  const elgamalCase = (p, g, x) => {
    const y = powmod(g, x, p);
    const a = [];
    const n = rint(2, 4);
    for (let i = 0; i < n; i++) {
      const m = rint(2, p - 1);
      const k = rint(2, p - 2);
      a.push(powmod(g, k, p), (m * powmod(y, k, p)) % p);
    }
    return a;
  };
  const elgamalDec = (inb, t) => pairs(inb, (c1, c2) => (c2 * powmod(c1, t[0] - 1 - t[1], t[0])) % t[0]);

  const rsaKeys = [[3, 11, 3], [5, 11, 3], [5, 7, 5], [3, 17, 3], [3, 19, 5], [5, 13, 5], [7, 11, 7], [5, 17, 3], [7, 13, 5], [11, 13, 7]];

  const BASIC = ['take', 'send', 'while', 'empty', 'not'];
  const VARS = ['get', 'set'];
  const ARITH = ['add', 'sub', 'mul', 'mod'];
  const LOOP = ['forloop'];
  const IF = ['branch', 'eq', 'lt', 'gt'];
  const ALL = [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF];
  const c = (cls, t) => `<span class="chip ${cls}">${t}</span>`;

  // level: 元のステージの形　node: ノード版の設定
  const MORE = [
    // ───────── 第3章 古典暗号の工房 ─────────
    {
      level: {
        id: 'atbash',
        chapter: 3,
        title: 'アトバシュ暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('WIZARD'),
        solve: (inb) => inb.map((x) => 25 - x),
        gen: () => rletters(rint(3, 8)),
        speaker: 'kyoku',
        note: {
          title: 'ケルクホフスの原理',
          body: 'アトバシュ暗号には<b>鍵がない</b>。やり方を知られたら、だれでも読めてしまう。「暗号のしくみは知られてもかまわない。<b>鍵さえ秘密なら安全</b>であるべきだ」という考えを<b>ケルクホフスの原理</b>という。いまの暗号（AESやRSA）は、しくみを全部公開したうえで安全性を確かめられている。',
        },
      },
      node: {
        goal: { nodes: 6, steps: 12 },
        vars: [],
        nodes: [...BASIC, 'sub'],
        intro: `
          <p>新しい工房へようこそ。ここでは<b>昔の人が考えたいろいろな暗号</b>を作ってみよう。</p>
          <p>まずは古代ヘブライの<b>アトバシュ暗号</b>。アルファベットを<b>うしろから数えなおす</b>だけだ。A↔Z、B↔Y、C↔X…</p>
          <p>A=0 なら Z=25 だから、文字 x を <b>25 − x</b> にすればいい。WIZARD → <b>DRAZIW</b>。おもしろいことに、もう一度かけると元にもどる。</p>
          <p>${c('math', '−')} の上のピンに数を直接書いてもいいよ（文字モードでは Z と書いてもOK）。</p>`,
      },
    },
    {
      level: {
        id: 'null',
        chapter: 3,
        title: 'ヌル暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('CATTWOASKSKYZOO'),
        solve: (inb) => inb.filter((_, i) => i % 3 === 2),
        gen: () => rletters(3 * rint(2, 5)),
        speaker: 'alice',
        note: {
          title: 'ステガノグラフィー',
          body: '文字を変えて読めなくするのが暗号。それに対して、<b>メッセージがあること自体をかくす</b>技術を<b>ステガノグラフィー</b>という。ふつうの文の決まった場所に文字をしのばせる<b>ヌル暗号</b>や、画像の色のごくわずかな差に情報をうめこむ方法がある。見つかってしまえば読まれるので、暗号と組み合わせて使う。',
        },
      },
      node: {
        goal: { nodes: 5, steps: 20 },
        vars: [],
        nodes: [...BASIC, ...LOOP],
        intro: `
          <p>ボブへの手紙、ふつうの文に見えるでしょう？ じつは<b>3文字目ごとに</b>本当のメッセージがかくれているの。</p>
          <p>CAT TWO ASK SKY ZOO → 3文字目だけ読むと <b>TOKYO</b>。</p>
          <p>届いた手紙の<b>3文字目、6文字目、9文字目…</b>だけを送ってね。ほかの文字はすてていいわ。</p>
          <ul><li>${c('flow', '回数くりかえし')}：「くりかえす」の先を「回数」ピンの数だけ実行する。全部読んだあとに ${c('post', '1つ読みとる')} を実行すると、そこで仕事おわりになるよ</li></ul>`,
      },
    },
    {
      level: {
        id: 'autokey',
        chapter: 3,
        title: 'オートキー暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('HELLO'),
        solve: (inb) => {
          let k = 10;
          return inb.map((p) => { const c = mod(p + k, 26); k = p; return c; });
        },
        gen: () => rletters(rint(3, 8)),
        speaker: 'alice',
        note: {
          title: 'オートキー暗号',
          body: '16世紀にヴィジュネルが考えた方式。鍵の最初の1文字だけを決めておき、あとは<b>平文そのものを鍵として使う</b>。くりかえす鍵がないので、鍵の長さから破る方法が使えない。ただし平文の一部が当たれば、そこから先の鍵が次々にわかってしまう。',
        },
      },
      node: {
        goal: { nodes: 8, steps: 15 },
        vars: [{ name: '鍵', v: 10 }],
        nodes: [...BASIC, ...VARS, 'add'],
        intro: `
          <p>ヴィジュネル暗号は鍵をくりかえすから、そこを突かれて破られちゃった。そこで<b>鍵をくりかえさない</b>方法を考えたの。</p>
          <p>最初の鍵は <b>K</b>（10）。それから先は、<b>1つ前の平文の文字</b>を鍵にするわ。暗号文 ＝ 平文 ＋ 鍵。</p>
          <p>HELLO → H+K=<b>R</b>、E+H=<b>L</b>、L+E=<b>P</b>、L+L=<b>W</b>、O+L=<b>Z</b></p>
          <p>送ったら、いま受け取った平文を ${c('var', 'セット 鍵')} で鍵に入れておこう。</p>`,
      },
    },
    {
      level: {
        id: 'autokey-dec',
        chapter: 3,
        title: 'オートキー暗号をもどす',
        mode: 'letter',
        tiles: [],
        inbox: L('RLPWZ'),
        solve: (inb) => {
          let k = 10;
          return inb.map((c) => (k = mod(c - k, 26)));
        },
        gen: () => rletters(rint(3, 8)),
        speaker: 'bob',
        note: {
          title: '復号した文字を次の鍵に使う',
          body: 'オートキー暗号の復号では、<b>いまもどした平文が次の鍵</b>になる。だから1文字まちがえると、そこから先がずっとくずれてしまう。CBCモード（前の<b>暗号文</b>を使う）では、こわれるのは2文字だけだった。どちらを使うかで、まちがいの広がり方がかわる。',
        },
      },
      node: {
        goal: { nodes: 8, steps: 15 },
        vars: [{ name: '鍵', v: 10 }],
        nodes: [...BASIC, ...VARS, 'add', 'sub'],
        intro: `
          <p>アリスからオートキー暗号の手紙がとどいた。平文 ＝ <b>暗号文 − 鍵</b> だね。最初の鍵は K（10）。</p>
          <p>次の鍵は<b>いまもどした平文</b>。受け取った暗号文じゃないから気をつけて。RLPWZ → <b>HELLO</b></p>
          <p>${c('var', 'セット 鍵')} の右の出力ピンからは、入れたばかりの値を取り出せるよ。</p>`,
      },
    },
    {
      level: {
        id: 'freq',
        chapter: 3,
        title: '文字を数える（頻度分析）',
        mode: 'num',
        tiles: [],
        inbox: [4, ...L('SEVENTEEN')],
        solve: (inb) => [inb.slice(1).filter((x) => x === inb[0]).length],
        gen: () => {
          const t = rint(0, 25);
          const others = [rint(0, 25), rint(0, 25), rint(0, 25)];
          return [t, ...Array.from({ length: rint(3, 10) }, () => (Math.random() < 0.4 ? t : pick(others)))];
        },
        speaker: 'eve',
        note: {
          title: '頻度分析',
          body: '英語の文では E がいちばんよく出て（約12%）、T、A、O とつづく。換字暗号は文字を置きかえても<b>出る回数</b>はそのまま残るので、暗号文でいちばん多い文字はたぶん E だと当たりがつく。9世紀のアラブの学者<b>アル＝キンディー</b>が書きのこした、いちばん古い解読法のひとつ。',
        },
      },
      node: {
        goal: { nodes: 11, steps: 24 },
        vars: [{ name: '数' }],
        nodes: [...BASIC, ...VARS, 'add', ...IF],
        intro: `
          <p>換字暗号を破るには、<b>どの文字が何回出てくるか</b>を数えるのがいちばんよ。</p>
          <p>このステージは「数モード」。文字は数で届くわ（A=0, B=1, … Z=25）。</p>
          <p>届いた手紙の<b>最初の1つ</b>は「数えたい文字」。そのあとに暗号文がつづく。暗号文の中に数えたい文字が<b>何回あるか</b>を、最後に1回だけ送って。</p>
          <p>例：E(4) と SEVENTEEN → E は <b>4</b> 回。</p>
          <p>${c('flow', 'While Loop')} の「終わったら」は、手紙を全部読んだあとに進む先よ。</p>`,
      },
    },
    {
      level: {
        id: 'vigenere-long',
        chapter: 3,
        title: '長い鍵のヴィジュネル暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('ATTACKATDAWN'),
        solve: (inb) => inb.map((x, i) => mod(x + LEMON[i % 5], 26)),
        gen: () => rletters(rint(3, 12)),
        speaker: 'alice',
        note: {
          title: '鍵の長さと「解読不能の暗号」',
          body: 'ヴィジュネル暗号は300年ほど「解読不能の暗号」とよばれた。でも19世紀にバベッジとカシスキーが、暗号文の<b>同じ並びがくりかえす間かく</b>から鍵の長さを当てる方法を見つけた。長さがわかれば、あとは鍵の文字ごとにシーザー暗号を破るだけ。鍵が手紙と同じくらい長くないと安全ではない。',
        },
      },
      node: {
        goal: { nodes: 7, steps: 26 },
        vars: [],
        list: { name: '鍵の表', values: LEMON },
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP, 'list'],
        intro: `
          <p>鍵が2文字だとすぐ破られちゃう。今度は<b>5文字の鍵「LEMON」</b>を使うわ。</p>
          <p>1文字目は L、2文字目は E、…5文字目は N、6文字目はまた L から。ATTACKATDAWN → <b>LXFOPVEFRNHR</b></p>
          <ul>
            <li>${c('var', '鍵の表')}：「番号」ピンに 0〜4 を入れると、鍵の文字が出てくる（0番が L）</li>
            <li>${c('flow', '回数くりかえし')} の「何回目」ピンは 1, 2, 3… と数える。表の番号は 0 からだよ</li>
          </ul>
          <p>手紙の長さは5の倍数とはかぎらないよ。</p>`,
      },
    },
    {
      level: {
        id: 'sub-dec',
        chapter: 3,
        title: '換字表を逆引き',
        mode: 'letter',
        tiles: [],
        inbox: L('HELLO').map((x) => SUB_KEY[x]),
        solve: (inb) => inb.map((c) => SUB_KEY.indexOf(c)),
        gen: () => rletters(rint(3, 7)),
        speaker: 'bob',
        note: {
          title: '探す計算はたいへん',
          body: '表を引いて暗号化するのは1回で終わるけど、表を<b>逆から探す</b>と最大26回かかる。だから実際には、復号用の<b>逆の表</b>を先に作っておく。データが大きくなるほど「どう探すか」が大事になり、これはコンピュータの計算全般で大切な考え方。',
        },
      },
      node: {
        goal: { nodes: 10, steps: 62 },
        vars: [{ name: 'i' }],
        list: { name: '換字表', values: SUB_KEY },
        nodes: [...BASIC, ...VARS, 'add', 'sub', ...LOOP, ...IF, 'list'],
        intro: `
          <p>アリスから換字暗号の手紙がとどいた。でも手元には<b>暗号化用の表</b>しかない。A→Q、B→W、C→E…</p>
          <p>暗号文の文字を見て、<b>表のどの番号に書いてあるか</b>を探そう。その番号が平文の文字だ。I は表の 7番 にあるから H。ITSSG → <b>HELLO</b></p>
          <ul>
            <li>${c('logic', '=')}：2つの値が等しければ はい</li>
            <li>${c('flow', 'ブランチ')}：条件で行き先を分ける</li>
          </ul>`,
      },
    },
    {
      level: {
        id: 'polybius-dec',
        chapter: 3,
        title: 'ポリュビオス暗号をもどす',
        mode: 'letter',
        tiles: [],
        inbox: L('HELLO').flatMap(polyEnc),
        solve: (inb) => pairs(inb, polyDec),
        gen: () => Array.from({ length: rint(2, 6) }, () => rint(0, 25)).flatMap(polyEnc),
        speaker: 'kyoku',
        note: {
          title: 'ポリュビオスの暗号表',
          body: '古代ギリシャのポリュビオスが考えた、文字を<b>表の座標</b>で表す方法。たいまつの数で遠くへ合図を送るのに使ったと言われている。25マスしかないので I と J は同じマス。第一次世界大戦のドイツ軍の <b>ADFGVX暗号</b> も、座標を文字で書くこの表を土台にしていた。',
        },
      },
      node: {
        goal: { nodes: 12, steps: 20 },
        vars: [],
        nodes: [...BASIC, ...VARS, ...ARITH, ...IF],
        intro: `
          <p>文字を<b>5×5の表の座標</b>で書く暗号だ。行と列は A〜E で表す。</p>
          <p style="font-family:monospace;line-height:1.3">　 A B C D E<br>A A B C D E<br>B F G H I K<br>C L M N O P<br>D Q R S T U<br>E V W X Y Z</p>
          <p>届いた手紙には「<b>行</b>」→「<b>列</b>」のペアが並んでいる。H は B行C列。BC AE CA CA CD → <b>HELLO</b></p>
          <p>行 r と列 c（A=0…E=4）から、まず <b>k = 5×r + c</b> を計算しよう。ただし表には J がない（I と同じマス）ので、<b>k が 8 より大きければ 1 たす</b>。</p>
          <p>${c('logic', '>')}：上が下より大きければ はい</p>`,
      },
    },
    {
      level: {
        id: 'hill',
        chapter: 3,
        title: 'ヒル暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('MATRIX'),
        solve: hill(HILL),
        gen: () => rletters(2 * rint(2, 4)),
        speaker: 'alice',
        note: {
          title: 'ヒル暗号と行列',
          body: '1929年にヒルが考えた、<b>行列のかけ算</b>で何文字かをまとめて暗号化する方法。1文字変えると2文字とも変わるので、1文字ずつの頻度分析が効かない。ただし計算がすべて「たし算とかけ算」だけなので、平文と暗号文の組がいくつかわかると鍵の行列が計算できてしまう。',
        },
      },
      node: {
        goal: { nodes: 13, steps: 12 },
        vars: [],
        nodes: [...BASIC, ...VARS, ...ARITH],
        intro: `
          <p>今度は<b>2文字ずつまとめて</b>暗号化するわ。2文字を x, y として、</p>
          <p>1文字目 ＝ <b>3x + 3y</b>　　2文字目 ＝ <b>2x + 5y</b>　（どちらも 26 でひとまわり）</p>
          <p>MA なら M=12, A=0 → 36 → <b>K</b>、24 → <b>Y</b>。MATRIX → <b>KYETPB</b></p>
          <p>文字モードでは ${c('math', '×')} はひとまわりしないけど、${c('math', '+')} がひとまわりしてくれるよ。</p>`,
      },
    },
    {
      level: {
        id: 'hill-dec',
        chapter: 3,
        title: 'ヒル暗号をもどす',
        mode: 'letter',
        tiles: [],
        inbox: hill(HILL)(L('SECRET')),
        solve: hill(HILL_INV),
        gen: () => rletters(2 * rint(2, 4)),
        speaker: 'bob',
        note: {
          title: '逆行列',
          body: '鍵の行列 (3 3 / 2 5) にかけると元にもどる行列が<b>逆行列</b> (15 17 / 20 9)。ふつうの数の逆数と同じで、26 の世界では <b>行列式 3×5−3×2 = 9 が 26 と共通の約数をもたない</b>ときだけ逆行列がある。9 の逆数が 3 なので、そこから計算できる。',
        },
      },
      node: {
        goal: { nodes: 13, steps: 12 },
        vars: [],
        nodes: [...BASIC, ...VARS, ...ARITH],
        intro: `
          <p>ヒル暗号の暗号文がとどいた。もどすには<b>逆の行列</b>を使う。2文字を x, y として、</p>
          <p>1文字目 ＝ <b>15x + 17y</b>　　2文字目 ＝ <b>20x + 9y</b>　（26 でひとまわり）</p>
          <p>たとえば K, Y（10, 24）→ 558 → <b>M</b>、416 → <b>A</b>。ちゃんと MA にもどる！</p>`,
      },
    },
    {
      level: {
        id: 'polybius',
        chapter: 3,
        title: 'ポリュビオス暗号',
        mode: 'letter',
        tiles: [],
        inbox: L('JAZZ'),
        solve: (inb) => inb.flatMap(polyEnc),
        gen: () => rletters(rint(2, 6)),
        speaker: 'kyoku',
        note: {
          title: '割り算のかわりに逆数をかける',
          body: 'k から行を出すには「5 で割る」が必要。このゲームには割り算がないけど、<b>k − 列</b> は 5 の倍数なので、アフィン暗号で出てきた <b>5 の逆数 21</b> をかけて 26 のあまりをとれば行になる。<b>くりかえし 5 を引いて数える</b>方法でもいい。逆数で割り算をすませる考え方は、RSAの秘密鍵と同じ。',
        },
      },
      node: {
        goal: { nodes: 16, steps: 23 },
        vars: [{ name: 'k' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
        intro: `
          <p>さっきとは逆に、文字を<b>表の座標</b>にしよう。1文字につき「<b>行</b>」→「<b>列</b>」の2つを送る。</p>
          <p style="font-family:monospace;line-height:1.3">　 A B C D E<br>A A B C D E<br>B F G H I K<br>C L M N O P<br>D Q R S T U<br>E V W X Y Z</p>
          <p>文字 x（A=0…）から番号 k を作る。<b>x が 8 より大きければ k = x − 1</b>（J は I と同じマス、K から先は1つずれる）。</p>
          <p>列は <b>k を 5 で割ったあまり</b>。行は <b>k を 5 で割った商</b>…なんだけど、このゲームには割り算がない！ どうしたらいいかな？</p>
          <p>JAZZ → J は I のマス（B行D列）。<b>BD AA EE EE</b></p>`,
      },
    },

    // ───────── 第4章 ビットと見はり番 ─────────
    {
      level: {
        id: 'bits2num',
        chapter: 4,
        title: 'ビットをまとめる',
        mode: 'bin',
        tiles: [],
        inbox: [6, 12, 0, 15].flatMap((x) => bits(x, 4)),
        solve: (inb) => groups(inb, 4, fromBits),
        gen: () => Array.from({ length: rint(2, 4) }, () => rint(0, 15)).flatMap((x) => bits(x, 4)),
        speaker: 'kyoku',
        note: {
          title: '2進数',
          body: 'コンピュータは数を <b>0 と 1 のビット</b>で持つ。4けたの 2進数 b₃b₂b₁b₀ は b₃×8 + b₂×4 + b₁×2 + b₀。「×2 してから次のビットをたす」をくりかえしても同じになる。8ビットで <b>1バイト</b>（0〜255）。暗号はすべて、このビットの並びを計算している。',
        },
      },
      node: {
        goal: { nodes: 9, steps: 20 },
        vars: [{ name: 'x' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP],
        intro: `
          <p>ここからはコンピュータの世界だ。電線の向こうから<b>ビット（0 か 1）</b>がひとつずつ届く。</p>
          <p><b>4ビットずつ</b>まとめて、1つの数にして送ろう。上のけたから順に届くよ。0110 → <b>6</b>、1100 → <b>12</b></p>
          <p>ヒント：いまの数を <b>2倍して、次のビットをたす</b>。0 → 0 → 1 → 3 → 6</p>`,
      },
    },
    {
      level: {
        id: 'parity',
        chapter: 4,
        title: 'パリティビット',
        mode: 'bin',
        tiles: [],
        inbox: [1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0],
        solve: (inb) => groups(inb, 4, (g) => [...g, g.reduce((a, b) => a ^ b, 0)]),
        gen: () => Array.from({ length: 4 * rint(2, 4) }, () => rint(0, 1)),
        speaker: 'bob',
        note: {
          title: 'パリティと誤り検出',
          body: '送るビットに、<b>1 の数が偶数になるように</b> 1ビット足しておく。受け取った側で 1 の数が奇数なら、どこかが 1つ反転したとわかる。ただし<b>2か所</b>こわれると気づけない。電線のノイズのような<b>うっかりのまちがい</b>には効くけど、わざと書きかえるイブには役に立たない。',
        },
      },
      node: {
        goal: { nodes: 9, steps: 48 },
        vars: [{ name: 'p' }],
        nodes: [...BASIC, ...VARS, 'xor', ...LOOP],
        intro: `
          <p>電線にノイズがのると、ビットがときどき<b>反転</b>してしまう。気づけるように工夫しよう。</p>
          <p>ビットを<b>4つずつ</b>そのまま送り、そのあとに<b>4つを全部 XOR した 1ビット</b>（パリティビット）を送って。</p>
          <p>1011 → 1⊕0⊕1⊕1 ＝ 1 → <b>1011 1</b>。こうすると 5ビットの中の 1 の数がいつも偶数になる。</p>`,
      },
    },
    {
      level: {
        id: 'num2bits',
        chapter: 4,
        title: '数をビットに',
        mode: 'bin',
        tiles: [],
        inbox: [6, 13, 0],
        solve: (inb) => inb.flatMap((x) => bits(x, 4)),
        gen: () => Array.from({ length: rint(2, 4) }, () => rint(0, 15)),
        speaker: 'kyoku',
        note: {
          title: 'シフト演算',
          body: '2進数を <b>2倍すると、ビットが1けた左にずれる</b>（左シフト）。16 のあまりをとると、はみ出した上のけたが消える。コンピュータはこの<b>シフト</b>と XOR・AND などを組み合わせて、暗号の計算をとても速く行っている。',
        },
      },
      node: {
        goal: { nodes: 14, steps: 45 },
        vars: [{ name: 'x' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
        intro: `
          <p>今度は逆だ。届いた手紙の数（0〜15）を、<b>4ビット</b>にして上のけたから送ろう。13 → <b>1 1 0 1</b></p>
          <p>ヒント：いちばん上のけた（8 の位）は「<b>8 以上か？</b>」でわかる。見終わったら、<b>2倍して 16 のあまり</b>をとると、次のけたがいちばん上にくるよ。</p>
          <p>${c('post', '書きこむ')} の「値」ピンには はい/いいえ はつなげない。${c('flow', 'ブランチ')} で 1 と 0 を送り分けよう。</p>`,
      },
    },
    {
      level: {
        id: 'rle-dec',
        chapter: 4,
        title: 'ランレングスを広げる',
        mode: 'bin',
        tiles: [],
        inbox: [3, 2, 4, 1],
        solve: rleDec,
        gen: () => {
          const a = [rint(0, 4)];
          const n = rint(2, 5);
          for (let i = 1; i < n; i++) a.push(rint(1, 5));
          return a;
        },
        speaker: 'bob',
        note: {
          title: 'ランレングス圧縮',
          body: '同じ値が続く長さ（ラン）だけを書いて、データを短くする方法。白い部分が多い<b>ファクス</b>の画像などで使われてきた。暗号化の前に<b>圧縮</b>することも多い。暗号文はランダムに見えるので、あとから圧縮しようとしてもほとんど縮まないからだ。',
        },
      },
      node: {
        goal: { nodes: 7, steps: 20 },
        vars: [],
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP],
        intro: `
          <p>白黒の画像がファクスで届いた。白(0)と黒(1)のビットを全部送ると長いので、<b>同じ色が何個つづくか</b>だけが書いてある。</p>
          <p>数は<b>白の個数から</b>はじまり、白・黒・白…と交互。3, 2, 4, 1 → <b>000 11 0000 1</b></p>
          <p>黒からはじまる画像のときは、最初の白の個数が <b>0</b> になっているよ。</p>
          <p>${c('flow', '回数くりかえし')} の「回数」ピンにも線をつなげるよ。</p>`,
      },
    },
    {
      level: {
        id: 'rle',
        chapter: 4,
        title: 'ランレングス圧縮',
        mode: 'bin',
        tiles: [],
        inbox: rleDec([3, 2, 4, 1]),
        solve: rleEnc,
        gen: () => Array.from({ length: rint(4, 12) }, () => (Math.random() < 0.6 ? 0 : 1)),
        speaker: 'bob',
        note: {
          title: '状態をおぼえて進む',
          body: '「いまの色」と「いくつ続いたか」を変数におぼえておき、色が変わったときだけ出力する。こういう<b>状態</b>を持ちながら1つずつ読んでいく形は、通信の受信や文字の読み取りなど、いろいろなプログラムの基本になっている。最後に残った分を出し忘れないのがコツ。',
        },
      },
      node: {
        goal: { nodes: 14, steps: 37 },
        vars: [{ name: '色' }, { name: '個数' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...IF],
        intro: `
          <p>今度はファクスを送る側だ。白(0)と黒(1)のビットを読んで、<b>同じ色が何個つづくか</b>を送ろう。</p>
          <p>白の個数から数えはじめて、白・黒・白…と交互に。000 11 0000 1 → <b>3, 2, 4, 1</b></p>
          <p>黒からはじまったら、最初に <b>0</b>（白が0個）を送るよ。最後のかたまりも忘れずに！</p>`,
      },
    },
    {
      level: {
        id: 'isbn',
        chapter: 4,
        title: 'チェックディジット',
        mode: 'num',
        tiles: [],
        inbox: [0, 3, 0, 6, 4, 0, 6, 1, 5, 4, 0, 6, 1, 4, 4, 2, 4, 1],
        solve: (inb) => groups(inb, 9, (g) => g.reduce((s, d, i) => s + (i + 1) * d, 0) % 11),
        gen: () => Array.from({ length: 9 * rint(1, 3) }, () => rint(0, 9)),
        speaker: 'kyoku',
        note: {
          title: 'チェックディジットと 11',
          body: '本の ISBN（10けた版）の最後の1けたは、<b>まちがいを見つけるための数</b>。けたの数字を1つまちがえても、となりどうしを入れかえても、和が 11 で割り切れなくなる。これは 11 が<b>素数</b>だから。ただし計算方法はだれでも知っているので、わざと書きかえる人には効かない。それを防ぐのは鍵を使う MAC や署名。',
        },
      },
      node: {
        goal: { nodes: 10, steps: 46 },
        vars: [{ name: '和' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...LOOP],
        intro: `
          <p>郵便局に本の注文がとどく。本の番号（ISBN）の写しまちがいを見つけるため、<b>最後の1けた（チェックディジット）</b>を計算しよう。</p>
          <p>届いた手紙には<b>9けたずつ</b>数字が並んでいる。<b>1けた目×1 ＋ 2けた目×2 ＋ … ＋ 9けた目×9</b> を <b>11 で割ったあまり</b>を送ってね（10 になったら本では X と書くけど、ここでは 10 を送る）。</p>
          <p>例：0 3 0 6 4 0 6 1 5 → 0+6+0+24+20+0+42+8+45 ＝ 145 → <b>2</b></p>`,
      },
    },
    {
      level: {
        id: 'reuse',
        chapter: 4,
        title: '使い回された鍵',
        mode: 'bin',
        tiles: [],
        inbox: [4, 4 ^ 11, 9 ^ 11, 2 ^ 11, 15 ^ 11],
        solve: (inb) => inb.slice(2).map((c) => c ^ inb[0] ^ inb[1]),
        gen: () => {
          const k = rint(0, 15);
          const p0 = rint(0, 15);
          return [p0, p0 ^ k, ...Array.from({ length: rint(2, 5) }, () => rint(0, 15) ^ k)];
        },
        speaker: 'eve',
        note: {
          title: 'ワンタイムパッドの使い回し',
          body: 'ワンタイムパッドは<b>1回だけ</b>なら解読不能。でも同じ鍵を2回使うと、平文と暗号文の組が1つわかるだけで鍵がわかり、ほかの暗号文も全部読める。実際に冷戦のころ、ソ連が鍵を使い回したせいで、アメリカの<b>ヴェノナ計画</b>に多くの通信を解読された。',
        },
      },
      node: {
        goal: { nodes: 9, steps: 8 },
        vars: [{ name: '鍵' }],
        nodes: [...BASIC, ...VARS, 'xor'],
        intro: `
          <p>ふっふっふ。アリスたち、ワンタイムパッドの鍵を<b>使い回している</b>みたいよ。</p>
          <p>届いた手紙の最初の2つは、わたしが手に入れた「<b>平文</b>」と「<b>その暗号文</b>」の組。そのあとに、<b>同じ鍵で暗号化された暗号文</b>がつづくわ。</p>
          <p>最初の組から鍵を取りもどして、残りの暗号文を全部<b>平文にして</b>送って。（暗号文 ＝ 平文 XOR 鍵）</p>`,
      },
    },
    {
      level: {
        id: 'flip',
        chapter: 4,
        title: 'ビット反転攻撃',
        mode: 'bin',
        tiles: [],
        inbox: [3 ^ 13, 3, 9, 1 ^ 6, 1, 15],
        solve: (inb) => groups(inb, 3, ([cc, p, q]) => cc ^ p ^ q),
        gen: () => {
          const a = [];
          const n = rint(2, 4);
          for (let i = 0; i < n; i++) {
            const p = rint(0, 15);
            a.push(p ^ rint(0, 15), p, rint(0, 15));
          }
          return a;
        },
        speaker: 'eve',
        note: {
          title: '暗号化だけでは書きかえを防げない',
          body: 'XORの暗号は、暗号文のビットを反転させると<b>平文の同じビットが反転する</b>。鍵を知らなくても、中身の見当さえつけば好きな平文に書きかえられてしまう。だから実際の通信では、暗号化といっしょに<b>MAC</b>（鍵つきの指紋）をつけて、書きかえを見つけられるようにする（認証つき暗号）。',
        },
      },
      node: {
        goal: { nodes: 9, steps: 8 },
        vars: [],
        nodes: [...BASIC, ...VARS, 'xor'],
        intro: `
          <p>鍵がわからなくても、悪さはできるのよ。</p>
          <p>アリスの手紙は「<b>払う金額</b>」を XOR で暗号化したもの。わたしは中身の金額を知っている。届いた手紙には「<b>暗号文</b>」→「<b>本当の金額</b>」→「<b>書きかえたい金額</b>」の3つが順に並んでいる。</p>
          <p>ボブが復号したときに<b>書きかえたい金額</b>になる暗号文を作って送って。</p>
          <p>ヒント：暗号文 ＝ 金額 XOR 鍵。暗号文に (本当の金額 XOR 書きかえたい金額) を XOR すると…？</p>`,
      },
    },
    {
      level: {
        id: 'replay',
        chapter: 4,
        title: 'リプレイ攻撃をふせぐ',
        mode: 'num',
        tiles: [],
        inbox: [1, 42, 2, 17, 2, 17, 1, 42, 5, 9, 3, 88, 6, 30],
        solve: (inb) => {
          let last = 0;
          return pairs(inb, (n, m) => (n > last ? ((last = n), [m]) : []));
        },
        gen: () => {
          const a = [];
          const sent = [];
          let n = 0;
          const k = rint(4, 7);
          for (let i = 0; i < k; i++) {
            if (sent.length && Math.random() < 0.4) a.push(...pick(sent));
            else {
              n += rint(1, 3);
              const pr = [n, rint(1, 99)];
              sent.push(pr);
              a.push(...pr);
            }
          }
          return a;
        },
        speaker: 'bob',
        note: {
          title: 'リプレイ攻撃と通し番号',
          body: '暗号文は読めなくても、<b>そのまま送り直す</b>ことはできる。「100円払う」を何度も送り直されたら大変。そこで手紙に<b>通し番号</b>（または時刻やナンス）を入れ、<b>前より大きい番号</b>だけ受け付ける。番号も暗号化や MAC で守っておかないと、イブに書きかえられてしまう。',
        },
      },
      node: {
        goal: { nodes: 10, steps: 29 },
        vars: [{ name: '最後の番号' }],
        nodes: [...BASIC, ...VARS, ...ARITH, ...IF],
        intro: `
          <p>イブが、前にぼくに届いた手紙を<b>コピーして送り直してくる</b>んだ。中身は読めなくても、同じ手紙が2回届くと困る。</p>
          <p>手紙には<b>通し番号</b>がついている。届いた手紙には「<b>番号</b>」→「<b>中身</b>」のペアが並んでいる。<b>それまで受け付けたどの番号より大きい</b>ときだけ中身を送り、そうでなければすてよう。</p>
          <p>(1,42) (2,17) (2,17) (1,42) (5,9) (3,88) (6,30) → <b>42, 17, 9, 30</b></p>`,
      },
    },
    {
      level: {
        id: 'mac',
        chapter: 4,
        title: 'MACで確かめる',
        mode: 'num',
        tiles: [{ v: 7, name: '鍵' }],
        inbox: [8, 5, 12, 0, macOf(7, [8, 5, 12]), 8, 5, 13, 0, macOf(7, [8, 5, 12]), 42, 0, macOf(7, [42])],
        solve: (inb, t) => {
          const out = [];
          let msg = [];
          for (let i = 0; i < inb.length; i++) {
            if (inb[i] === 0) {
              out.push(inb[i + 1] === macOf(t[0], msg) ? 1 : 0);
              msg = [];
              i++;
            } else msg.push(inb[i]);
          }
          return out;
        },
        gen: () => {
          const key = rint(1, 100);
          const a = [];
          const n = rint(2, 4);
          for (let i = 0; i < n; i++) {
            const msg = Array.from({ length: rint(1, 4) }, () => rint(1, 99));
            let tag = macOf(key, msg);
            const r = Math.random();
            if (r < 0.25) tag = (tag + rint(1, 100)) % 101;
            else if (r < 0.5) {
              const j = rint(0, msg.length - 1);
              msg[j] = (msg[j] % 99) + 1;
            }
            a.push(...msg, 0, tag);
          }
          return { inbox: a, tiles: [key] };
        },
        speaker: 'bob',
        note: {
          title: 'MAC（メッセージ認証コード）',
          body: 'ハッシュ関数の計算に<b>秘密の鍵</b>を混ぜたものが <b>MAC</b>。鍵を知らないイブは、書きかえた手紙に合う MAC を作れない。デジタル署名とちがって送る側と受ける側が<b>同じ鍵</b>を持つので、計算は速いけれど「だれが書いたか」を第三者に証明することはできない。本物では HMAC などを使う。',
        },
      },
      node: {
        goal: { nodes: 18, steps: 39 },
        vars: [{ name: '鍵', tile: 0 }, { name: 'h', tile: 0 }],
        nodes: ALL,
        intro: `
          <p>アリスとぼくは<b>秘密の鍵</b>を共有している。アリスは手紙に、鍵を混ぜた指紋（<b>MAC</b>）をつけて送ってくる。</p>
          <p>計算はハッシュ関数と同じで、ただし <b>h ＝ 鍵 から始める</b>。数 x が来るたびに <b>h ← (h × 31 + x) mod 101</b>。<b>0 が手紙の終わり</b>で、そのすぐ次の数がアリスのつけた MAC だ。</p>
          <p>計算した h と MAC が同じなら本物で <b>1</b>、ちがったら書きかえられているので <b>0</b> を送ろう。次の手紙はまた h ＝ 鍵 から。</p>
          <p>⚠ 鍵は相手ごとにちがう。クリア判定では別の鍵でも試すから、${c('var', '鍵')} を使おう（${c('var', 'h')} も最初は鍵と同じ値）。</p>`,
      },
    },

    // ───────── 第5章 数のちから ─────────
    {
      level: {
        id: 'shamir',
        chapter: 5,
        title: '秘密を分ける',
        mode: 'letter',
        tiles: [],
        inbox: [[7, 3], [4, 20], [24, 9]].flatMap(([s, a]) => [mod(s + a, 26), mod(s + 2 * a, 26)]),
        solve: (inb) => pairs(inb, (y1, y2) => mod(2 * y1 - y2, 26)),
        gen: () => Array.from({ length: rint(2, 5) }, () => [rint(0, 25), rint(0, 25)]).flatMap(([s, a]) => [mod(s + a, 26), mod(s + 2 * a, 26)]),
        speaker: 'kyoku',
        note: {
          title: 'シャミアの秘密分散',
          body: '1979年にシャミア（RSA の S）が考えた方法。秘密 s を通る直線 y = s + a·x を作り、点を1人に1つずつ配る。<b>1点だけでは直線が決まらない</b>ので秘密はまったくわからないが、<b>2点そろえば直線が決まり</b>、x=0 のところの s がわかる。2次式なら3人、3次式なら4人そろわないと開かない。金庫の鍵や暗号の秘密鍵を守るのに使われている。',
        },
      },
      node: {
        goal: { nodes: 8, steps: 9 },
        vars: [],
        nodes: [...BASIC, ...VARS, ...ARITH],
        intro: `
          <p>金庫の暗証の文字を、<b>2人そろわないと開かない</b>ように分けて預けたい。</p>
          <p>秘密の文字 s と、でたらめな数 a を決めて、1人目には <b>s + a</b>、2人目には <b>s + 2a</b> を渡す（26 でひとまわり）。1人分だけでは a がわからないから、s もわからない。</p>
          <p>届いた手紙には「1人目の分」→「2人目の分」のペアが並んでいる。<b>秘密 s</b> を取りもどして送ろう。</p>
          <p>ヒント：(s + a) を2倍して (s + 2a) を引くと…？　KN → 7 は <b>H</b></p>`,
      },
    },
    {
      level: {
        id: 'gcd',
        chapter: 5,
        title: 'ユークリッドの互除法',
        mode: 'num',
        tiles: [],
        inbox: [48, 18, 35, 64, 21, 14],
        solve: (inb) => pairs(inb, gcd),
        gen: () => Array.from({ length: rint(2, 4) }, () => {
          const g = rint(1, 9);
          return [g * rint(1, 12), g * rint(1, 12)];
        }).flat(),
        speaker: 'kyoku',
        note: {
          title: 'ユークリッドの互除法',
          body: '2000年以上前の本『原論』にのっている、記録に残るもっとも古いアルゴリズムのひとつ。(a, b) を (b, a mod b) に置きかえていくと、すぐに最大公約数にたどりつく。RSA の鍵を作るとき、e が (p−1)(q−1) と<b>共通の約数をもたないか</b>を確かめるのに使う。',
        },
      },
      node: {
        goal: { nodes: 17, steps: 32 },
        vars: [{ name: 'a' }, { name: 'b' }, { name: 'あまり' }],
        nodes: ALL,
        intro: `
          <p>ここからは、公開鍵暗号を支える<b>数の計算</b>を練習しよう。</p>
          <p>届いた手紙には数のペア (a, b) が並んでいる。2つの<b>最大公約数</b>を送ってほしい。</p>
          <p>方法：<b>b が 0 になるまで</b>、a と b を「b」と「a を b で割ったあまり」に置きかえる。b が 0 になったときの a が答え。</p>
          <p>(48, 18) → (18, 12) → (12, 6) → (6, 0) → <b>6</b></p>`,
      },
    },
    {
      level: {
        id: 'prime',
        chapter: 5,
        title: '素数かな？',
        mode: 'num',
        tiles: [],
        inbox: [7, 9, 2, 91, 97],
        solve: (inb) => inb.map((n) => (isPrime(n) ? 1 : 0)),
        gen: () => Array.from({ length: rint(3, 6) }, () => (Math.random() < 0.5 ? pick(PRIMES.concat([53, 59, 61, 67, 71, 73, 79, 83, 89, 97])) : rint(2, 99))),
        speaker: 'bob',
        note: {
          title: '素数を見つける',
          body: 'RSA の鍵を作るには、まず大きな<b>素数</b>が2つ必要。小さい数で割っていく方法は、数が大きいと時間がかかりすぎる。実際には「たぶん素数」をすばやく判定する<b>ミラー・ラビン法</b>などを使う。素数は無数にあり、300けたくらいの素数もかんたんに見つかる。',
        },
      },
      node: {
        goal: { nodes: 16, steps: 54 },
        vars: [{ name: 'd' }],
        nodes: ALL,
        intro: `
          <p>RSA の鍵を作るには<b>素数</b>が要る。素数とは、1 と自分自身でしか割り切れない 2 以上の数のこと。</p>
          <p>届いた手紙の数 n が素数なら <b>1</b>、そうでなければ <b>0</b> を送ろう。</p>
          <p>ヒント：<b>2 から順に</b>割っていき、最初に割り切れた数が n 自身なら素数だ。割り切れるかどうかは「あまりが 0 か」でわかる。</p>
          <p>7 → <b>1</b>、9 → <b>0</b>、91 ＝ 7×13 → <b>0</b></p>`,
      },
    },
    {
      level: {
        id: 'inverse',
        chapter: 5,
        title: '逆数をさがす',
        mode: 'num',
        tiles: [],
        inbox: [5, 26, 3, 20, 7, 40],
        solve: (inb) => pairs(inb, inverse),
        gen: () => Array.from({ length: rint(2, 4) }, () => {
          const m = rint(5, 60);
          let e;
          do e = rint(2, m - 1); while (gcd(e, m) !== 1);
          return [e, m];
        }).flat(),
        speaker: 'kyoku',
        note: {
          title: 'モジュラ逆数と秘密鍵',
          body: 'RSA の秘密鍵 d は、公開鍵 e の (p−1)(q−1) での<b>逆数</b>。ここでは1つずつ試したけれど、数が大きいと終わらない。実際には互除法をくふうした<b>拡張ユークリッドの互除法</b>で、一瞬で計算できる。ただしそれには (p−1)(q−1) が必要で、それを知るには n を素因数分解しなければならない。',
        },
      },
      node: {
        goal: { nodes: 11, steps: 60 },
        vars: [{ name: 'd' }],
        nodes: ALL,
        intro: `
          <p>アフィン暗号のとき、26 の世界では <b>5 の逆数が 21</b> だった（5×21 を 26 で割ると 1 あまる）。</p>
          <p>届いた手紙には「<b>数 e</b>」→「<b>ひとまわりの数 m</b>」のペアが並んでいる。<b>e × d を m で割ると 1 あまる</b> d（1〜m−1）を見つけて送ろう。</p>
          <p>(5, 26) → <b>21</b>、(3, 20) → 3×7 ＝ 21 だから <b>7</b></p>`,
      },
    },
    {
      level: {
        id: 'factor',
        chapter: 5,
        title: 'n を素因数分解',
        mode: 'num',
        tiles: [],
        inbox: [33, 35, 143],
        solve: (inb) => inb.flatMap((n) => {
          for (let d = 2; d < n; d++) if (n % d === 0) return [d, n / d];
          return [];
        }),
        gen: () => Array.from({ length: rint(2, 3) }, () => {
          const p = pick(PRIMES.slice(0, 6));
          let q;
          do q = pick(PRIMES.slice(1, 9)); while (q <= p);
          return p * q;
        }),
        speaker: 'eve',
        note: {
          title: 'RSA の安全性',
          body: 'n ＝ p × q がわかれば、(p−1)(q−1) が計算でき、そこから秘密鍵 d もわかる。だから RSA の安全性は<b>素因数分解のむずかしさ</b>にかかっている。2けたの n なら一瞬だが、600けたの n はスーパーコンピュータでも分解できない。ただし将来の<b>量子コンピュータ</b>は速く分解できるとされ、新しい暗号への切りかえが進んでいる。',
        },
      },
      node: {
        goal: { nodes: 11, steps: 217 },
        vars: [{ name: 'd' }],
        nodes: ALL,
        intro: `
          <p>ふふ、ボブの公開鍵 n はたった2けた。これなら秘密鍵まで計算できるわ。</p>
          <p>届いた手紙の数 n は、<b>ちがう2つの素数のかけ算</b> p × q（p ＜ q）。<b>p、q の順</b>に送って。</p>
          <p>33 → <b>3, 11</b>　143 → <b>11, 13</b></p>
          <p>ヒント：2 から n−1 までで、n を割り切る数はちょうど p と q の2つだけよ。</p>`,
      },
    },
    {
      level: {
        id: 'sqmul',
        chapter: 5,
        title: '2乗してかける',
        mode: 'num',
        tiles: [],
        inbox: [3, ...bits(13, 6), 2, ...bits(40, 6), 5, ...bits(0, 6)],
        solve: (inb) => groups(inb, 7, ([b, ...e]) => powmod(b, fromBits(e), 101)),
        gen: () => Array.from({ length: rint(2, 3) }, () => [rint(2, 100), ...bits(rint(0, 63), 6)]).flat(),
        speaker: 'kyoku',
        note: {
          title: '高速べき乗（バイナリ法）',
          body: '指数を2進数で見て、ビットごとに「<b>2乗する</b>」「1なら<b>底をかける</b>」をくりかえす。指数が 1000 けたでも、かけ算は数千回ですむ。RSA の暗号化・復号も、ディフィー・ヘルマンも、実際はこの方法で計算している。1回ずつかけていたら、宇宙が終わっても終わらない。',
        },
      },
      node: {
        goal: { nodes: 14, steps: 50 },
        vars: [{ name: '結果' }],
        nodes: ALL,
        intro: `
          <p>べき乗のあまりを、底を1回ずつかけて計算すると、指数が大きいとたいへんだった。もっと速い方法がある。</p>
          <p>届いた手紙には「<b>底</b>」のあとに、指数を2進数にした<b>6ビット</b>が上のけたから並んでいる。<b>底の指数乗を 101 で割ったあまり</b>を送ろう。</p>
          <p>方法：結果 ＝ 1 から始めて、ビットが来るたびに<b>結果を2乗</b>し、ビットが <b>1 なら底もかける</b>（どちらも 101 のあまりをとる）。</p>
          <p>3 と 001101（13）→ 1 → 1 → 3 → 27 → 27² → 27²×3 … → 3¹³ mod 101 ＝ <b>${powmod(3, 13, 101)}</b></p>`,
      },
    },
    {
      level: {
        id: 'dlog',
        chapter: 5,
        title: '離散対数を総当たり',
        mode: 'num',
        tiles: [{ v: 23, name: 'p' }, { v: 5, name: 'g' }],
        inbox: [8, 19, 2, 10].map((A) => A),
        solve: (inb, t) => inb.map((A) => {
          let x = 1;
          for (let a = 1; a < t[0]; a++) {
            x = (x * t[1]) % t[0];
            if (x === A) return a;
          }
          return -1;
        }),
        gen: () => {
          const [p, g] = pick(DH_PARAMS);
          return { inbox: Array.from({ length: rint(2, 4) }, () => powmod(g, rint(1, p - 2), p)), tiles: [p, g] };
        },
        speaker: 'eve',
        note: {
          title: '離散対数問題',
          body: 'g の a 乗を p で割ったあまりから、a を求める問題を<b>離散対数問題</b>という。p が小さければ全部試せばいいけれど、p が 600けたなら試す数が多すぎて終わらない。ディフィー・ヘルマン鍵交換は、この「<b>計算はかんたん、逆算はむずかしい</b>」性質に安全性をたよっている。',
        },
      },
      node: {
        goal: { nodes: 16, steps: 184 },
        vars: [{ name: 'p', tile: 0 }, { name: 'g', tile: 1 }, { name: 'x' }],
        nodes: ALL,
        intro: `
          <p>ディフィー・ヘルマン鍵交換の通信を盗み見したわ。流れていたのはアリスの公開値 A ＝ g<sup>a</sup> mod p。</p>
          <p>この p は小さいから、<b>a を 1 から順に全部ためせば</b>見つかるはず。届いた手紙の A それぞれについて、<b>g の a 乗を p で割ったあまりが A になる a</b>（1〜p−2）を送って。</p>
          <p>g=5, p=23 のとき：A=8 → 5⁶ mod 23 ＝ 8 だから <b>6</b></p>
          <p>⚠ クリア判定では<b>別の p と g</b> でも試すわ。${c('var', 'p')} と ${c('var', 'g')} を使って。</p>`,
      },
    },
    {
      level: {
        id: 'elgamal',
        chapter: 5,
        title: 'エルガマル暗号',
        mode: 'num',
        tiles: [{ v: 23, name: 'p' }, { v: 6, name: '秘密x' }],
        inbox: [[10, 3], [7, 11], [20, 5]].flatMap(([m, k]) => [powmod(5, k, 23), (m * powmod(powmod(5, 6, 23), k, 23)) % 23]),
        solve: elgamalDec,
        gen: () => {
          const [p, g] = pick(DH_PARAMS);
          const x = rint(2, p - 2);
          return { inbox: elgamalCase(p, g, x), tiles: [p, x] };
        },
        speaker: 'bob',
        note: {
          title: 'エルガマル暗号とフェルマーの小定理',
          body: 'ディフィー・ヘルマン鍵交換を、そのまま暗号にしたもの。c1<sup>x</sup> は送り手と受け手の<b>共有鍵</b>で、手紙 m にかけて隠してある。p が素数なら <b>c<sup>p−1</sup> mod p ＝ 1</b>（フェルマーの小定理）なので、c<sup>p−1−x</sup> が c<sup>x</sup> の逆数になる。同じ手紙でも k を変えると暗号文が毎回変わるのが特ちょう。',
        },
      },
      node: {
        goal: { nodes: 16, steps: 63 },
        vars: [{ name: 'p', tile: 0 }, { name: '秘密x', tile: 1 }, { name: '結果' }],
        nodes: ALL,
        intro: `
          <p>ディフィー・ヘルマンの考え方で作った<b>エルガマル暗号</b>の手紙がとどいた。ぼくの秘密の数は <b>x=6</b>、p=23。</p>
          <p>届いた手紙には暗号文の「<b>c1</b>」→「<b>c2</b>」のペアが並んでいる。c2 は、手紙 m に<b>共有鍵 c1<sup>x</sup></b> をかけたもの。だから m ＝ c2 ÷ c1<sup>x</sup>。</p>
          <p>割り算のかわりに、p が素数のときに使える技がある。<b>c1 を (p − 1 − x) 回かけて</b>、それに <b>c2 をかけ</b>て、p で割ったあまりが m だ。</p>
          <p>(10, 14) → 10<sup>16</sup> × 14 mod 23 ＝ <b>10</b></p>
          <p>⚠ クリア判定では<b>別の p と x</b> でも試すよ。</p>`,
      },
    },
    {
      level: {
        id: 'rsa-keygen',
        chapter: 5,
        title: 'RSAの鍵をつくる',
        mode: 'num',
        tiles: [],
        inbox: [3, 11, 3, 5, 11, 3, 7, 11, 7],
        solve: (inb) => groups(inb, 3, ([p, q, e]) => [p * q, inverse(e, (p - 1) * (q - 1))]),
        gen: () => Array.from({ length: rint(2, 3) }, () => pick(rsaKeys)).flat(),
        speaker: 'kyoku',
        note: {
          title: 'RSA の鍵ができるまで',
          body: '① 素数 p, q を選ぶ ② n ＝ p×q を計算 ③ (p−1)(q−1) と共通の約数をもたない e を選ぶ ④ e の逆数 d を求める。<b>(n, e) を公開</b>し、<b>d と p, q は秘密</b>にする。これで、このゲームで使ってきた (33, 3, 7) や (77, 7, 43) の鍵ができる。おつかれさま、これできみも立派な暗号局員だ！',
        },
      },
      node: {
        goal: { nodes: 17, steps: 92 },
        vars: [{ name: 'd' }],
        nodes: ALL,
        intro: `
          <p>いよいよ最後の仕事だ。お客さんのために <b>RSA の鍵</b>を作ろう。</p>
          <p>届いた手紙には「<b>素数 p</b>」→「<b>素数 q</b>」→「<b>公開鍵 e</b>」の3つずつが並んでいる。それぞれについて、</p>
          <ol>
            <li>公開鍵 <b>n ＝ p × q</b> を送る</li>
            <li>秘密鍵 <b>d</b> を送る。d は「<b>e × d を (p−1)×(q−1) で割ると 1 あまる</b>」数（1 以上）</li>
          </ol>
          <p>(3, 11, 3) → n ＝ 33、(p−1)(q−1) ＝ 20、3×7 ＝ 21 → <b>33, 7</b></p>`,
      },
    },
  ];

  const STAGES = window.NODE_STAGES;
  for (const { level, node } of MORE) {
    window.CRYPTO_LEVELS.push(Object.assign({ ops: [], goal: node.goal }, level));
    STAGES[level.id] = node;
  }
})();
