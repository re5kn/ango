// ステージ定義
// mode: 'letter' = A〜Z (0〜25、たす・ひくは26でひとまわり)
//       'bin'    = 0〜15 の数（2進数4けたも表示）
//       'num'    = ふつうの整数
(function () {
  const L = (s) => [...s].map((c) => c.charCodeAt(0) - 65);
  const mod = (a, n) => ((a % n) + n) % n;
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rletters = (n) => Array.from({ length: n }, () => rint(0, 25));
  const powmod = (b, e, n) => {
    let r = 1;
    for (let i = 0; i < e; i++) r = (r * b) % n;
    return r;
  };

  const LEVELS = [
    // ───────── 第1章 共通鍵暗号 ─────────
    {
      id: 'deliver',
      chapter: 1,
      title: 'はじめての配達',
      mode: 'letter',
      tiles: [],
      ops: ['INBOX', 'OUTBOX', 'JUMP', 'LABEL'],
      inbox: L('HIMITSU'),
      solve: (inb) => inb.slice(),
      gen: () => rletters(rint(3, 8)),
      goal: { size: 3, steps: 22 },
      speaker: 'kyoku',
      intro: `
        <p>ようこそ、<b>ヒミツ郵便局</b>の地下作業室へ！ わたしは局長のフクロウ。きみはここの新人「コロ」の上司だよ。</p>
        <p>左の<b>受付ベルト</b>から文字がひとつずつ届く。それを右の<b>発送ベルト</b>へ順番に運んでほしい。</p>
        <p>右のパネルの命令ブロックをプログラム欄にドラッグ（またはクリック）して並べ、▶で実行しよう。</p>
        <ul>
          <li><span class="op-chip io">うけとる</span>：受付から1文字とって手に持つ（受付が空なら仕事おわり）</li>
          <li><span class="op-chip io">おくる</span>：手に持っているものを発送へ</li>
          <li><span class="op-chip jump">ジャンプ</span>＋<span class="op-chip label">ラベル</span>：ラベルの場所へもどってくりかえす</li>
        </ul>`,
      note: {
        title: '平文（ひらぶん）',
        body: 'そのまま読める元のメッセージを<b>平文</b>という。平文のまま送ると、途中で盗み見る人（暗号の世界では「イブ」とよばれる）にも全部読まれてしまう。だから暗号が必要になる。',
      },
    },
    {
      id: 'caesar',
      chapter: 1,
      title: 'シーザー暗号',
      mode: 'letter',
      tiles: [{ v: 3, name: '鍵' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'JUMP', 'LABEL'],
      inbox: L('PIZZA'),
      solve: (inb) => inb.map((x) => mod(x + 3, 26)),
      gen: () => rletters(rint(3, 8)),
      goal: { size: 4, steps: 21 },
      speaker: 'alice',
      intro: `
        <p>こんにちは、アリスです。ボブに手紙を送りたいけど、イブに読まれたくないの。</p>
        <p>ボブとは前もって<b>鍵「3」</b>を決めてあるわ。各文字を<b>3つ後ろの文字</b>にずらして送って。A→D、B→E…そして Z の次は A にもどるの。</p>
        <ul>
          <li><span class="op-chip math">たす</span>：手の文字に床タイルの数を足す（Zをこえたら A にもどる）</li>
        </ul>
        <p>床の 0 番タイルに鍵が置いてあるよ。</p>`,
      note: {
        title: 'シーザー暗号と「鍵」',
        body: '文字を決まった数だけずらす暗号。ずらす数が<b>鍵</b>。暗号化した文を<b>暗号文</b>という。古代ローマのカエサル（シーザー）が使ったと言われている。',
      },
    },
    {
      id: 'caesar-dec',
      chapter: 1,
      title: '同じ鍵でもどす',
      mode: 'letter',
      tiles: [{ v: 3, name: '鍵' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'JUMP', 'LABEL'],
      inbox: L('SUSHI').map((x) => mod(x + 3, 26)),
      solve: (inb) => inb.map((x) => mod(x - 3, 26)),
      gen: () => rletters(rint(3, 8)),
      goal: { size: 4, steps: 21 },
      speaker: 'bob',
      intro: `
        <p>ボブだよ。アリスから暗号文がとどいた！</p>
        <p>ぼくもアリスと<b>同じ鍵「3」</b>を持っている。各文字を<b>3つ前にもどして</b>、元の平文にしてほしい。</p>
        <ul><li><span class="op-chip math">ひく</span>：手の文字から床タイルの数を引く（Aより前は Z にもどる）</li></ul>`,
      note: {
        title: '共通鍵暗号',
        body: '暗号化（アリス）と復号（ボブ）に<b>同じ鍵</b>を使う方式を<b>共通鍵暗号</b>（対称鍵暗号）という。暗号文を平文にもどすことを<b>復号</b>という。',
      },
    },
    {
      id: 'attack',
      chapter: 1,
      title: 'イブの解読作戦',
      mode: 'letter',
      tiles: [{ v: null, name: 'メモ' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'JUMP', 'LABEL'],
      inbox: [7, 10, 0, 5, 24, 1, 12, 20],
      solve: (inb) => {
        const out = [];
        for (let i = 0; i + 1 < inb.length; i += 2) out.push(mod(inb[i + 1] - inb[i], 26));
        return out;
      },
      gen: () => {
        const a = [];
        const n = rint(2, 5);
        for (let i = 0; i < n; i++) {
          const p = rint(0, 25);
          a.push(p, mod(p + rint(0, 25), 26));
        }
        return a;
      },
      goal: { size: 6, steps: 25 },
      speaker: 'eve',
      intro: `
        <p>ふっふっふ…盗み見のイブよ。今回はきみに<b>攻撃側</b>を手伝ってもらうわ。</p>
        <p>受付には<b>「平文の1文字」→「その暗号文の1文字」</b>のペアが順に届く。ペアごとに<b>鍵（ずらした数）</b>を求めて送って。</p>
        <p>鍵 ＝ 暗号文 − 平文。鍵は文字で表すわ（A=0, B=1, C=2, D=3 …）。</p>
        <p>例：H と K なら K−H ＝ <b>D</b>（3）。</p>`,
      note: {
        title: '総当たりと既知平文攻撃',
        body: 'シーザー暗号の鍵は<b>26通り</b>しかないので、全部試す<b>総当たり攻撃</b>ですぐ破られる。さらに平文と暗号文の組が1つでも分かれば鍵が計算できてしまう（<b>既知平文攻撃</b>）。鍵の種類が多いことが安全の条件。',
      },
    },
    {
      id: 'vigenere',
      chapter: 1,
      title: 'ヴィジュネル暗号',
      mode: 'letter',
      tiles: [{ v: 10, name: '鍵1' }, { v: 24, name: '鍵2' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'JUMP', 'LABEL'],
      inbox: L('NINJAS'),
      solve: (inb) => inb.map((x, i) => mod(x + (i % 2 === 0 ? 10 : 24), 26)),
      gen: () => rletters(2 * rint(2, 4)),
      goal: { size: 7, steps: 22 },
      speaker: 'alice',
      intro: `
        <p>シーザー暗号はかんたんに破られちゃった…。今度は<b>鍵を2つ</b>使うわ。</p>
        <p>鍵は「<b>KY</b>」。1文字目は K（10）ずらし、2文字目は Y（24）ずらし、3文字目はまた K…と<b>交互に</b>使ってね。</p>
        <p>文字は必ず偶数個とどくよ。</p>`,
      note: {
        title: 'ヴィジュネル暗号',
        body: '複数の文字からなる鍵をくりかえし使ってずらす暗号。同じ平文の文字でも場所によって違う暗号文字になるので、「よく出る文字」から推測する<b>頻度分析</b>がむずかしくなる。鍵が長いほど強い。',
      },
    },
    {
      id: 'xor',
      chapter: 1,
      title: 'XOR暗号',
      mode: 'bin',
      tiles: [{ v: 10, name: '鍵' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'XOR', 'JUMP', 'LABEL'],
      inbox: [6, 12, 0, 15],
      solve: (inb) => inb.flatMap((x) => [x ^ 10, x]),
      gen: () => Array.from({ length: rint(3, 6) }, () => rint(0, 15)),
      goal: { size: 8, steps: 33 },
      speaker: 'kyoku',
      intro: `
        <p>コンピュータの中では、文字も<b>0と1のならび（ビット）</b>だ。そこで使われるのが <b>XOR（排他的論理和）</b>。</p>
        <p>ビットごとに「<b>同じなら0、ちがえば1</b>」。例：0110 XOR 1010 ＝ 1100</p>
        <p>受付の数それぞれについて、<b>①鍵とXORした暗号文</b>を送り、つづけて<b>②その暗号文をもう一度鍵とXORしたもの</b>を送ってほしい。</p>
        <p>②が元の数にもどることを確かめよう！</p>`,
      note: {
        title: 'XORは同じ鍵で元にもどる',
        body: '<b>(平文 XOR 鍵) XOR 鍵 ＝ 平文</b>。同じ鍵で2回XORすると元にもどるので、暗号化と復号がまったく同じ操作になる。実際の共通鍵暗号（AESなど）の内部でもXORがたくさん使われている。',
      },
    },
    {
      id: 'otp',
      chapter: 1,
      title: 'ワンタイムパッド',
      mode: 'bin',
      tiles: [{ v: null, name: 'メモ' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'XOR', 'JUMP', 'LABEL'],
      inbox: [9, 5, 3, 3, 14, 7, 1, 12],
      solve: (inb) => {
        const out = [];
        for (let i = 0; i + 1 < inb.length; i += 2) out.push(inb[i] ^ inb[i + 1]);
        return out;
      },
      gen: () => Array.from({ length: 2 * rint(2, 5) }, () => rint(0, 15)),
      goal: { size: 6, steps: 25 },
      speaker: 'alice',
      intro: `
        <p>一番安全な暗号を使いたいの。<b>メッセージと同じ長さのランダムな鍵</b>を、<b>1回だけ</b>使う方法よ。</p>
        <p>受付には「<b>平文の数</b>」→「<b>その数専用の鍵</b>」のペアが届く。ペアごとに XOR して暗号文を送ってね。</p>`,
      note: {
        title: 'ワンタイムパッドと鍵配送問題',
        body: '鍵が完全にランダムでメッセージと同じ長さ、しかも使い捨てなら、理論上ぜったいに解読できない。でも<b>長い鍵をどうやって相手に安全に届けるの？</b> 安全に届けられるならメッセージ自体を届ければいい…これが共通鍵暗号の<b>鍵配送問題</b>。さらに n 人がそれぞれ秘密にやりとりするには n(n−1)/2 個もの鍵が必要になる。',
      },
    },

    // ───────── 第2章 公開鍵暗号 ─────────
    {
      id: 'rsa-enc',
      chapter: 2,
      title: '公開鍵で暗号化',
      mode: 'num',
      tiles: [{ v: 33, name: 'n' }, { v: null, name: 'メモ' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'JUMP', 'LABEL'],
      inbox: [2, 5, 7, 13],
      solve: (inb) => inb.map((m) => powmod(m, 3, 33)),
      gen: () => Array.from({ length: rint(3, 6) }, () => rint(2, 32)),
      goal: { size: 7, steps: 29 },
      speaker: 'bob',
      intro: `
        <p>鍵配送問題を解決するアイデアがある！ 鍵を<b>2つに分ける</b>んだ。</p>
        <p>ぼくは<b>公開鍵 (e=3, n=33)</b> をみんなに公開する。だれでもこれで暗号化できるけど、<b>もどせるのはぼくの秘密鍵だけ</b>。</p>
        <p>メッセージ m（数）を <b>m×m×m を 33 で割ったあまり</b>（m³ mod 33）にして送って。</p>
        <ul>
          <li><span class="op-chip math">かける</span>：手の数 × タイルの数</li>
          <li><span class="op-chip math">あまり</span>：手の数をタイルの数で割ったあまり</li>
        </ul>`,
      note: {
        title: '公開鍵暗号（RSA）',
        body: '<b>暗号化用の公開鍵</b>と<b>復号用の秘密鍵</b>を別々にする方式。公開鍵はだれに見られてもいいので、鍵配送問題が起きない。このステージの計算は<b>RSA暗号</b>のミニ版：暗号文 c ＝ m<sup>e</sup> mod n。本物では n は600けたをこえる巨大な数を使う。',
      },
    },
    {
      id: 'rsa-dec',
      chapter: 2,
      title: '秘密鍵で復号',
      mode: 'num',
      tiles: [
        { v: 33, name: 'n' },
        { v: 7, name: '秘密鍵d' },
        { v: null, name: 'メモ' },
        { v: null, name: 'メモ' },
        { v: null, name: 'メモ' },
      ],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'BUMPUP', 'BUMPDN', 'JUMP', 'JUMPZ', 'LABEL'],
      inbox: [4, 9, 14, 20].map((m) => powmod(m, 3, 33)),
      solve: (inb) => inb.map((c) => powmod(c, 7, 33)),
      gen: () => Array.from({ length: rint(2, 5) }, () => powmod(rint(2, 32), 3, 33)),
      goal: { size: 14, steps: 210 },
      speaker: 'bob',
      intro: `
        <p>暗号文がとどいた！ 復号には、ぼくしか知らない<b>秘密鍵 d=7</b> を使う。</p>
        <p>暗号文 c を <b>7回かけて 33 で割ったあまり</b>（c⁷ mod 33）が元のメッセージだ。</p>
        <p>7回も書くのは大変だから、<b>ループ</b>を使おう。</p>
        <ul>
          <li><span class="op-chip mem">−1</span>：タイルの数を1へらして、その値を手に持つ（カウンターに便利）</li>
          <li><span class="op-chip jump">0ならジャンプ</span>：手の数が0のときだけジャンプ</li>
        </ul>
        <p>ヒント：数が大きくならないよう、かけるたびに「あまり」をとってもOK。</p>`,
      note: {
        title: '秘密鍵はなぜ見つからない？',
        body: 'e=3 と d=7 は「3×7=21 を (3−1)×(11−1)=20 で割ると1あまる」という関係にある。33=3×11 のように<b>n を素因数分解</b>できれば d は計算できる。でも巨大な n の素因数分解は、スーパーコンピュータでも現実的な時間ではできない。これがRSAの安全性のよりどころ。',
      },
    },
    {
      id: 'sign',
      chapter: 2,
      title: 'デジタル署名',
      mode: 'num',
      tiles: [{ v: 33, name: 'n' }, { v: null, name: 'メモ' }, { v: null, name: 'メモ' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'BUMPUP', 'BUMPDN', 'JUMP', 'JUMPZ', 'JUMPN', 'LABEL'],
      inbox: [5, powmod(5, 7, 33), 9, 4, 13, powmod(13, 7, 33), 20, 11],
      solve: (inb) => {
        const out = [];
        for (let i = 0; i + 1 < inb.length; i += 2) {
          if (powmod(inb[i + 1], 3, 33) === inb[i]) out.push(inb[i]);
        }
        return out;
      },
      gen: () => {
        const a = [];
        const n = rint(3, 5);
        for (let i = 0; i < n; i++) {
          const m = rint(2, 32);
          let s = powmod(m, 7, 33);
          if (Math.random() < 0.5) {
            do { s = rint(2, 32); } while (powmod(s, 3, 33) === m);
          }
          a.push(m, s);
        }
        return a;
      },
      goal: { size: 13, steps: 45 },
      speaker: 'bob',
      intro: `
        <p>「アリスから」と書かれた手紙がとどくけど、イブのニセモノもまざっている！</p>
        <p>本物のアリスは、メッセージ m に<b>アリスの秘密鍵で署名</b> s をつけている。<b>アリスの公開鍵 (e=3, n=33)</b> で s³ mod 33 を計算して、<b>m と同じになれば本物</b>だ。</p>
        <p>受付には「m」→「s」のペアが届く。<b>本物の m だけ</b>を送って、ニセモノはすてよう。</p>
        <p>ヒント：2つの数が同じかどうかは、引き算して <span class="op-chip jump">0ならジャンプ</span>。</p>`,
      note: {
        title: 'デジタル署名',
        body: '暗号化とは鍵の使い方が<b>逆</b>。<b>秘密鍵で署名し、公開鍵で検証</b>する。秘密鍵を持つ本人しか正しい署名を作れないので、①送り主が本物か ②途中で書きかえられていないか を確かめられる。HTTPSの証明書などで使われている。',
      },
    },
    {
      id: 'dh',
      chapter: 2,
      title: '鍵交換（ディフィー・ヘルマン）',
      mode: 'num',
      tiles: [
        { v: 23, name: 'p' },
        { v: 6, name: '秘密a' },
        { v: null, name: 'メモ' },
        { v: null, name: 'メモ' },
        { v: null, name: 'メモ' },
      ],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'BUMPUP', 'BUMPDN', 'JUMP', 'JUMPZ', 'JUMPN', 'LABEL'],
      inbox: [19, 2, 10, 8],
      solve: (inb) => inb.map((b) => powmod(b, 6, 23)),
      gen: () => Array.from({ length: rint(2, 5) }, () => powmod(5, rint(1, 21), 23)),
      goal: { size: 15, steps: 181 },
      speaker: 'kyoku',
      intro: `
        <p>最後の仕事だ。公開鍵暗号の計算は重いので、実際には<b>共通鍵を安全に共有するため</b>に使い、本文は速い共通鍵暗号で送ることが多い。</p>
        <p>ここでは<b>ディフィー・ヘルマン鍵交換</b>をやってみよう。公開の数 g=5, p=23。きみ（アリス）の秘密の数は <b>a=6</b>（床の1番）。</p>
        <p>受付には相手から届いた公開値 B ＝ 5<sup>b</sup> mod 23 が順に届く。それぞれについて<b>共有鍵 B⁶ mod 23</b> を計算して送ろう。</p>`,
      note: {
        title: '鍵交換とハイブリッド暗号',
        body: 'アリスは B<sup>a</sup>、ボブは A<sup>b</sup> を計算すると、どちらも g<sup>ab</sup> mod p という<b>同じ数</b>になる。通信路には A と B しか流れないので、イブには共有鍵が分からない。こうして共有した鍵で共通鍵暗号を使う方式を<b>ハイブリッド暗号</b>といい、HTTPS（TLS）の基本のしくみになっている。',
      },
    },
  ];

  window.CRYPTO_LEVELS = LEVELS;
  window.CRYPTO_UTIL = { L, mod, powmod };
})();
