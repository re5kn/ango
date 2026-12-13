// ステージ定義
// mode: 'letter' = A〜Z (0〜25、たす・ひくは26でひとまわり)
//       'bin'    = 0〜15 の数（2進数4けたも表示）
//       'num'    = ふつうの整数
(function () {
  const L = (s) => [...s].map((c) => c.charCodeAt(0) - 65);
  const mod = (a, n) => ((a % n) + n) % n;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const rletters = (n) => Array.from({ length: n }, () => rint(0, 25));
  const powmod = (b, e, n) => {
    let r = 1;
    for (let i = 0; i < e; i++) r = (r * b) % n;
    return r;
  };

  // 確認テスト用の小さなRSA鍵 [n, e, d]
  const RSA_KEYS = [[33, 3, 7], [55, 3, 27], [35, 5, 5], [51, 3, 11], [57, 5, 29], [65, 5, 29], [77, 7, 43]];
  // 確認テスト用のDHパラメータ [p, g]
  const DH_PARAMS = [[23, 5], [29, 2], [31, 3], [37, 2]];
  const pairs = (inb, f) => {
    const out = [];
    for (let i = 0; i + 1 < inb.length; i += 2) out.push(...[].concat(f(inb[i], inb[i + 1])));
    return out;
  };
  const SUB_KEY = L('QWERTYUIOPASDFGHJKLZXCVBNM');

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
      solve: (inb, t) => inb.map((c) => powmod(c, t[1], t[0])),
      // 確認テストでは別の鍵（n, d）でも試す
      gen: () => {
        const [n, e, d] = RSA_KEYS[rint(0, RSA_KEYS.length - 1)];
        return {
          inbox: Array.from({ length: rint(2, 5) }, () => powmod(rint(2, n - 1), e, n)),
          tiles: [n, d, null, null, null],
        };
      },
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
        <p>ヒント：数が大きくならないよう、かけるたびに「あまり」をとってもOK。</p>
        <p>⚠ お客さんによって鍵はちがう。クリア判定では<b>別の n と d</b>（たとえば n=77, d=43）でも試すから、タイルの値を読んで動くプログラムにしよう。</p>`,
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
      solve: (inb, t) => inb.map((b) => powmod(b, t[1], t[0])),
      // 確認テストでは別の p と秘密の数 a でも試す
      gen: () => {
        const [p, g] = DH_PARAMS[rint(0, DH_PARAMS.length - 1)];
        return {
          inbox: Array.from({ length: rint(2, 5) }, () => powmod(g, rint(1, p - 2), p)),
          tiles: [p, rint(3, 12), null, null, null],
        };
      },
      goal: { size: 15, steps: 181 },
      speaker: 'kyoku',
      intro: `
        <p>最後の仕事だ。公開鍵暗号の計算は重いので、実際には<b>共通鍵を安全に共有するため</b>に使い、本文は速い共通鍵暗号で送ることが多い。</p>
        <p>ここでは<b>ディフィー・ヘルマン鍵交換</b>をやってみよう。公開の数 g=5, p=23。きみ（アリス）の秘密の数は <b>a=6</b>（床の1番）。</p>
        <p>受付には相手から届いた公開値 B ＝ 5<sup>b</sup> mod 23 が順に届く。それぞれについて<b>共有鍵 B⁶ mod 23</b> を計算して送ろう。</p>
        <p>⚠ 秘密の数は通信のたびに作り直すもの。クリア判定では<b>別の p と a</b> でも試すよ。</p>`,
      note: {
        title: '鍵交換とハイブリッド暗号',
        body: 'アリスは B<sup>a</sup>、ボブは A<sup>b</sup> を計算すると、どちらも g<sup>ab</sup> mod p という<b>同じ数</b>になる。通信路には A と B しか流れないので、イブには共有鍵が分からない。こうして共有した鍵で共通鍵暗号を使う方式を<b>ハイブリッド暗号</b>といい、HTTPS（TLS）の基本のしくみになっている。',
      },
    },

    // ───────── 追加ステージ ─────────
    {
      id: 'transpose',
      chapter: 1,
      title: '転置暗号',
      mode: 'letter',
      tiles: [{ v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'JUMP', 'LABEL'],
      inbox: L('SECRET'),
      solve: (inb) => pairs(inb, (a, b) => [b, a]),
      gen: () => rletters(2 * rint(2, 4)),
      goal: { size: 7, steps: 22 },
      speaker: 'alice',
      intro: `
        <p>文字をずらすんじゃなくて、<b>文字の順番を入れかえる</b>暗号もあるの。</p>
        <p>文字を<b>2つずつ組にして、順番を逆に</b>して送ってね。SE CR ET → <b>ES RC TE</b></p>
        <p>文字は必ず偶数個とどくよ。床の 0 番タイルをメモに使ってね。</p>`,
      note: {
        title: '転置暗号',
        body: '文字そのものは変えず、<b>並べる順番を入れかえる</b>暗号。文字をほかの文字に置きかえる<b>換字</b>と並ぶ基本の操作。実際の暗号（AESなど）は、換字と転置を何回も組み合わせて、平文の特徴が暗号文に残らないようにしている（「混乱」と「拡散」）。',
      },
    },
    {
      id: 'substitution',
      chapter: 1,
      title: '換字暗号',
      mode: 'letter',
      tiles: [...SUB_KEY.map((v, i) => ({ v, name: LETTERS[i] + '→' })), { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYFROMI', 'COPYTO', 'JUMP', 'LABEL'],
      inbox: L('HELLO'),
      solve: (inb) => inb.map((x) => SUB_KEY[x]),
      gen: () => rletters(rint(3, 8)),
      goal: { size: 5, steps: 26 },
      speaker: 'alice',
      intro: `
        <p>シーザー暗号は鍵が26通りしかなくて破られちゃった。じゃあ<b>文字ごとにバラバラの置きかえ表</b>を使ったら？</p>
        <p>床には0〜25番に置きかえ表が並んでいるわ。A(0番)→Q、B(1番)→W、C(2番)→E…</p>
        <p>新しい命令 <span class="op-chip mem">ひろう＠</span> を使ってね。タイルに置いた文字を<b>番号とみなして</b>（A=0番, B=1番…）、その番号のタイルの値を拾うの。</p>
        <p>26番タイルがメモよ。</p>`,
      note: {
        title: '換字暗号と頻度分析',
        body: '置きかえ表が鍵で、その組み合わせは 26! ≈ 4×10<sup>26</sup> 通り。総当たりはまず無理。でも英語なら E、日本語のローマ字なら A や O がよく出るように、<b>文字の出る回数のかたより</b>は暗号文にもそのまま残る。これを使う<b>頻度分析</b>で解読できてしまう。鍵の数が多いだけでは安全とはいえない。',
      },
    },
    {
      id: 'affine',
      chapter: 1,
      title: 'アフィン暗号',
      mode: 'num',
      tiles: [{ v: 26, name: '26' }, { v: 5, name: 'a' }, { v: 8, name: 'b' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'JUMP', 'LABEL'],
      inbox: L('HELLO'),
      solve: (inb) => inb.map((x) => mod(5 * x + 8, 26)),
      gen: () => rletters(rint(3, 7)),
      goal: { size: 6, steps: 31 },
      speaker: 'kyoku',
      intro: `
        <p>ずらすだけでなく<b>かけ算</b>も使う暗号だ。文字は数で届く（A=0, B=1, … Z=25）。</p>
        <p>それぞれの数 x を <b>(5x + 8) を 26 で割ったあまり</b>にして送ろう。H(7) → 43 → <b>17</b></p>
        <ul>
          <li><span class="op-chip math">かける</span>：手の数 × タイルの数</li>
          <li><span class="op-chip math">あまり</span>：手の数をタイルの数で割ったあまり</li>
        </ul>
        <p>このステージは「数モード」なので、たし算は自動でひとまわりしないよ。</p>`,
      note: {
        title: 'アフィン暗号と「割ったあまり」',
        body: '暗号では「26で割ったあまり」のように、決まった数でひとまわりする計算（<b>剰余演算</b>）をよく使う。かける数は 26 と<b>共通の約数をもたない</b>数でなければならない。たとえば 2 をかけると A(0) と N(13) がどちらも 0 になり、元にもどせなくなる。',
      },
    },
    {
      id: 'affine-dec',
      chapter: 1,
      title: 'アフィン暗号をもどす',
      mode: 'num',
      tiles: [{ v: 26, name: '26' }, { v: 21, name: '5の逆数' }, { v: 18, name: '−8' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'JUMP', 'LABEL'],
      inbox: [7, 4, 11, 11, 14].map((x) => mod(5 * x + 8, 26)),
      solve: (inb) => inb.map((y) => mod((y + 18) * 21, 26)),
      gen: () => Array.from({ length: rint(3, 7) }, () => rint(0, 25)),
      goal: { size: 6, steps: 31 },
      speaker: 'bob',
      intro: `
        <p>(5x + 8) mod 26 で暗号化された数がとどいた。元の x にもどそう。</p>
        <p>「8 を引く」かわりに <b>18 を足す</b>（26でひとまわりするから同じこと）。「5 で割る」かわりに <b>21 をかける</b>。5×21 = 105 = 4×26 + <b>1</b> だから、26の世界では 21 が 5 の<b>逆数</b>なんだ。</p>
        <p>x = <b>(y + 18) × 21 mod 26</b>。たす → かける → あまり の順だよ。</p>`,
      note: {
        title: 'モジュラ逆数',
        body: '「26で割ったあまり」の世界では、5 の逆数は 21（5×21 を 26 で割ると 1 あまる）。割り算のかわりに逆数をかければ元にもどせる。<b>RSAの秘密鍵 d も、公開鍵 e のこの意味での逆数</b>として作られている。',
      },
    },
    {
      id: 'stream',
      chapter: 1,
      title: '擬似乱数ストリーム暗号',
      mode: 'num',
      tiles: [{ v: 26, name: '26' }, { v: 5, name: '×5' }, { v: 3, name: '＋3' }, { v: 1, name: '鍵x(種)' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'JUMP', 'LABEL'],
      inbox: L('HELLO'),
      solve: (inb) => {
        let x = 1;
        return inb.map((p) => { x = mod(5 * x + 3, 26); return mod(p + x, 26); });
      },
      gen: () => rletters(rint(3, 7)),
      goal: { size: 11, steps: 56 },
      speaker: 'alice',
      intro: `
        <p>ワンタイムパッドは鍵が長すぎて届けるのが大変だった。そこで、<b>短い「種」から鍵を次々に作る</b>の！</p>
        <p>1文字ごとに、まず鍵を <b>x ← (5x + 3) mod 26</b> で新しくして、その x を足して <b>(p + x) mod 26</b> を送ってね。種（最初の x）は 3番タイルの 1。</p>
        <p>H(7) のとき：x = 5×1+3 = 8、7+8 = <b>15</b>。次の E(4) は x = 5×8+3 = 43 → 17、4+17 = <b>21</b>。</p>`,
      note: {
        title: 'ストリーム暗号と擬似乱数',
        body: '計算で作る「乱数っぽい数」を<b>擬似乱数</b>という。種（鍵）さえ共有すれば、送る側と受ける側が同じ鍵の列を作れるので、長い鍵を届けなくていい。ただしこのステージの作り方（線形合同法）は先が読みやすく、暗号には弱い。実際には ChaCha20 などの<b>暗号用の擬似乱数</b>が使われる。',
      },
    },
    {
      id: 'cbc',
      chapter: 1,
      title: '暗号文をつなげる（CBCモード）',
      mode: 'letter',
      tiles: [{ v: 3, name: '鍵' }, { v: 0, name: '前の暗号文' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'JUMP', 'LABEL'],
      inbox: L('HELLO'),
      solve: (inb) => {
        let prev = 0;
        return inb.map((p) => (prev = mod(p + prev + 3, 26)));
      },
      gen: () => rletters(rint(3, 8)),
      goal: { size: 6, steps: 31 },
      speaker: 'kyoku',
      intro: `
        <p>シーザー暗号だと HELLO の「LL」が同じ文字になって、ヒントを与えてしまう。</p>
        <p>そこで<b>1つ前の暗号文</b>も足しこむ。暗号文 c = <b>平文 + 前の暗号文 + 鍵</b>。最初の「前の暗号文」は A（初期化ベクトル）で、1番タイルに置いてある。</p>
        <p>送った暗号文は、次の文字のために 1番タイルに置きなおそう。HELLO → <b>KRFTK</b></p>`,
      note: {
        title: '暗号利用モード（CBC）',
        body: '1文字（本物では16バイトの<b>ブロック</b>）ずつ同じ鍵で暗号化すると、同じ平文は同じ暗号文になり、模様が透けて見える（ECBモードの弱点）。<b>CBCモード</b>は前の暗号文を混ぜこむので、同じ平文でも場所ごとにちがう暗号文になる。本物はたし算ではなくXORとブロック暗号（AESなど）を使う。最初に混ぜる値を<b>初期化ベクトル（IV）</b>という。',
      },
    },
    {
      id: 'cbc-dec',
      chapter: 1,
      title: 'つながった暗号文をもどす',
      mode: 'letter',
      tiles: [{ v: 3, name: '鍵' }, { v: 0, name: '前の暗号文' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'JUMP', 'LABEL'],
      inbox: L('KRFTK'),
      solve: (inb) => {
        let prev = 0;
        return inb.map((c) => { const p = mod(c - prev - 3, 26); prev = c; return p; });
      },
      gen: () => rletters(rint(3, 8)),
      goal: { size: 8, steps: 41 },
      speaker: 'bob',
      intro: `
        <p>CBCモードの暗号文がとどいた。平文 = <b>暗号文 − 前の暗号文 − 鍵</b> だね。</p>
        <p>気をつけるのは、1番タイルに置くのは<b>平文ではなく、受け取った暗号文</b>だということ。メモの 2番タイルを上手に使おう。</p>`,
      note: {
        title: 'CBCの復号',
        body: '復号には「前の暗号文」しかいらないので、暗号文が全部そろっていれば<b>どこからでも同時に</b>復号できる。一方、暗号文が1文字こわれると、その文字と次の文字の2つが正しくもどらなくなる。',
      },
    },
    {
      id: 'modpow',
      chapter: 2,
      title: 'べき乗のあまり',
      mode: 'num',
      tiles: [{ v: 33, name: 'n' }, { v: 1, name: '1' }, { v: null, name: '底' }, { v: null, name: '回数' }, { v: null, name: '結果' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'BUMPUP', 'BUMPDN', 'JUMP', 'JUMPZ', 'LABEL'],
      inbox: [2, 5, 4, 3, 7, 0, 5, 6],
      solve: (inb) => pairs(inb, (b, e) => powmod(b, e, 33)),
      gen: () => {
        const a = [];
        const n = rint(2, 4);
        for (let i = 0; i < n; i++) a.push(rint(2, 32), rint(0, 9));
        return a;
      },
      goal: { size: 17, steps: 157 },
      speaker: 'kyoku',
      intro: `
        <p>公開鍵暗号の計算の中心は「<b>べき乗のあまり</b>」だ。ここで練習しておこう。</p>
        <p>受付には「<b>底</b>」→「<b>指数</b>」のペアが届く。<b>底を指数の回数だけかけて 33 で割ったあまり</b>を送ろう。</p>
        <p>例：(2, 5) → 2×2×2×2×2 = 32、(4, 3) → 64 mod 33 = 31。<b>指数が 0 のときは 1</b> だよ（1番タイルに 1 がある）。</p>
        <ul><li><span class="op-chip mem">−1</span>：タイルの数を1へらして、その値を手に持つ</li>
        <li><span class="op-chip jump">0ならジャンプ</span>：手の数が0のときだけジャンプ</li></ul>`,
      note: {
        title: 'べき乗剰余',
        body: 'b<sup>e</sup> mod n は、RSAの暗号化・復号・署名、ディフィー・ヘルマン鍵交換のすべてで使われる。計算するのはかんたんだが、結果から e を逆算するのはとてもむずかしい（<b>離散対数問題</b>）。この「片道だけかんたん」な性質が公開鍵暗号を支えている。',
      },
    },
    {
      id: 'hash',
      chapter: 2,
      title: 'ハッシュ関数',
      mode: 'num',
      tiles: [{ v: 101, name: '101' }, { v: 31, name: '31' }, { v: null, name: 'h' }, { v: 0, name: '0' }, { v: null, name: 'メモ' }],
      ops: ['INBOX', 'OUTBOX', 'COPYFROM', 'COPYTO', 'ADD', 'SUB', 'MUL', 'MOD', 'BUMPUP', 'BUMPDN', 'JUMP', 'JUMPZ', 'LABEL'],
      inbox: [8, 5, 12, 0, 8, 5, 13, 0, 42, 0],
      solve: (inb) => {
        const out = [];
        let h = 0;
        for (const x of inb) {
          if (x === 0) { out.push(h); h = 0; } else h = (h * 31 + x) % 101;
        }
        return out;
      },
      gen: () => {
        const a = [];
        const n = rint(2, 4);
        for (let i = 0; i < n; i++) {
          const len = rint(1, 4);
          for (let j = 0; j < len; j++) a.push(rint(1, 100));
          a.push(0);
        }
        return a;
      },
      goal: { size: 14, steps: 87 },
      speaker: 'bob',
      intro: `
        <p>手紙が途中で書きかえられていないか確かめたい。そこで手紙全体から<b>短い「指紋」</b>を計算するんだ。</p>
        <p>受付には数の列が届き、<b>0 が手紙の終わり</b>の印。h = 0 から始めて、数 x が来るたびに <b>h ← (h × 31 + x) mod 101</b>。0 が来たら h を送って、次の手紙はまた h = 0 から。</p>
        <p>例：8, 5, 12, 0 → 8 → 8×31+5 = 253 mod 101 = 51 → 51×31+12 = 1593 mod 101 = <b>78</b></p>
        <p>2通目は 12 を 13 に変えただけ。結果がどう変わるか見てみよう。</p>`,
      note: {
        title: 'ハッシュ関数',
        body: 'どんな長さのデータからも決まった長さの値（<b>ハッシュ値</b>）を作る関数。①同じ入力からは必ず同じ値 ②少し変えると値が大きく変わる ③値から元のデータは分からない、が大事な性質。改ざんの検出やパスワードの保存に使われ、<b>デジタル署名も実際はハッシュ値に対して</b>行う。本物は SHA-256 など。',
      },
    },
  ];

  // 並び順
  const ORDER = [
    'deliver', 'caesar', 'caesar-dec', 'attack', 'transpose', 'substitution', 'affine', 'affine-dec',
    'vigenere', 'xor', 'otp', 'stream', 'cbc', 'cbc-dec',
    'rsa-enc', 'modpow', 'rsa-dec', 'hash', 'sign', 'dh',
  ];
  LEVELS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  window.CRYPTO_LEVELS = LEVELS;
  window.CRYPTO_UTIL = { L, mod, powmod };
})();
