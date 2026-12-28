// ブロック版のステージ設定
// 元のステージ（../js/levels.js の CRYPTO_LEVELS）の 入力・お手本の計算・ランダム入力・暗号ノート をそのまま使い、
// ブロック版で使う変数・ブロック・説明文・目標だけをここで決める。
(function () {
  const SUB_KEY = 'QWERTYUIOPASDFGHJKLZXCVBNM';

  const BASIC = ['take', 'send', 'say', 'forever'];
  const VARS = ['var_set', 'var_change'];
  const LOOP = ['repeat', 'repeat_until', 'inbox_empty'];
  const IF = ['if', 'if_else', 'op_eq', 'op_lt', 'op_gt', 'op_not'];
  const ARITH = ['op_add', 'op_sub', 'op_mul', 'op_mod'];

  // vars: { name, v }  …… v は最初の値（省略すると 0）
  //       { name, tile } … 元ステージの床タイルの番号。確認テストで鍵が変わるステージ用
  const STAGES = {
    deliver: {
      vars: [{ name: '手紙' }],
      blocks: [...BASIC],
      goal: { blocks: 4, steps: 15 },
      intro: `
        <p>ようこそ、<b>ヒミツ郵便局</b>のブロック係へ！ わたしは局長のフクロウ。</p>
        <p>上の<b>届いた手紙</b>を1文字ずつ読んで、タイプライターで<b>送る手紙</b>に順番に打ちこんでほしい。</p>
        <p>ブロックをコードエリアにドラッグして、<b>「🏳 が押されたとき」の下にくっつけ</b>よう。緑の旗をクリックすると動き出すよ。</p>
        <ul>
          <li><span class="chip post">届いた手紙から1つ読んで (手紙) に入れる</span>：もう読むものがなければ、そこで仕事おわり</li>
          <li><span class="chip post">( ) を送る手紙に打つ</span>：丸い穴に、オレンジの <span class="chip var">手紙</span> をはめこむ</li>
          <li><span class="chip ctl">ずっと</span>：中のブロックをくりかえす</li>
        </ul>`,
    },
    caesar: {
      vars: [{ name: '手紙' }, { name: '鍵', v: 3 }],
      blocks: [...BASIC, ...VARS, 'op_add'],
      goal: { blocks: 6, steps: 11 },
      intro: `
        <p>こんにちは、アリスです。ボブに手紙を送りたいけど、イブに読まれたくないの。</p>
        <p>ボブとは前もって<b>鍵「3」</b>を決めてあるわ。各文字を<b>3つ後ろの文字</b>にずらして送って。A→D、B→E…そして Z の次は A にもどるの。</p>
        <ul>
          <li><span class="chip op">( ) + ( )</span>：文字に数を足す。このステージは文字モードなので、Z をこえたら A にもどる</li>
        </ul>
        <p>変数 <span class="chip var">鍵</span> に 3（＝D）が入っているよ。</p>`,
    },
    'caesar-dec': {
      vars: [{ name: '手紙' }, { name: '鍵', v: 3 }],
      blocks: [...BASIC, ...VARS, 'op_add', 'op_sub'],
      goal: { blocks: 6, steps: 11 },
      intro: `
        <p>ボブだよ。アリスから暗号文がとどいた！</p>
        <p>ぼくもアリスと<b>同じ鍵「3」</b>を持っている。各文字を<b>3つ前にもどして</b>、元の平文にしてほしい。</p>
        <ul><li><span class="chip op">( ) − ( )</span>：文字から数を引く（A より前は Z にもどる）</li></ul>`,
    },
    attack: {
      vars: [{ name: '平文' }, { name: '暗号文' }],
      blocks: [...BASIC, ...VARS, 'op_add', 'op_sub'],
      goal: { blocks: 7, steps: 13 },
      intro: `
        <p>ふっふっふ…盗み見のイブよ。今回はきみに<b>攻撃側</b>を手伝ってもらうわ。</p>
        <p>届いた手紙には<b>「平文の1文字」→「その暗号文の1文字」</b>のペアが順に並んでいる。ペアごとに<b>鍵（ずらした数）</b>を求めて送って。</p>
        <p>鍵 ＝ 暗号文 − 平文。鍵は文字で表すわ（A=0, B=1, C=2, D=3 …）。例：H と K なら K−H ＝ <b>D</b>（3）。</p>
        <p>「届いた手紙から1つ読む」ブロックは、変数を <span class="chip var">平文</span> と <span class="chip var">暗号文</span> から選べるわよ（▼をクリック）。</p>`,
    },
    transpose: {
      vars: [{ name: '1文字目' }, { name: '2文字目' }],
      blocks: [...BASIC, ...VARS],
      goal: { blocks: 7, steps: 13 },
      intro: `
        <p>文字をずらすんじゃなくて、<b>文字の順番を入れかえる</b>暗号もあるの。</p>
        <p>文字を<b>2つずつ組にして、順番を逆に</b>して送ってね。SE CR ET → <b>ES RC TE</b></p>
        <p>文字は必ず偶数個とどくよ。変数を2つ使ってね。</p>`,
    },
    substitution: {
      vars: [{ name: '手紙' }],
      list: { name: '換字表', values: [...SUB_KEY].map((c) => c.charCodeAt(0) - 65) },
      blocks: [...BASIC, ...VARS, 'list_item'],
      goal: { blocks: 5, steps: 11 },
      intro: `
        <p>シーザー暗号は鍵が26通りしかなくて破られちゃった。じゃあ<b>文字ごとにバラバラの置きかえ表</b>を使ったら？</p>
        <p>ステージにある<b>リスト「換字表」</b>が鍵よ。A(0番)→Q、B(1番)→W、C(2番)→E…</p>
        <ul><li><span class="chip list">換字表 の ( ) 番目</span>：文字を番号とみなして（A=0番, B=1番…）、表のその番目の文字を取り出す</li></ul>`,
    },
    affine: {
      vars: [{ name: '手紙' }, { name: 'a', v: 5 }, { name: 'b', v: 8 }],
      blocks: [...BASIC, ...VARS, ...ARITH],
      goal: { blocks: 9, steps: 11 },
      intro: `
        <p>ずらすだけでなく<b>かけ算</b>も使う暗号だ。文字は数で届く（A=0, B=1, … Z=25）。</p>
        <p>それぞれの数 x を <b>(5x + 8) を 26 で割ったあまり</b>にして送ろう。H(7) → 43 → <b>17</b></p>
        <ul>
          <li><span class="chip op">( ) × ( )</span>：かけ算</li>
          <li><span class="chip op">( ) を ( ) で割ったあまり</span>：剰余</li>
        </ul>
        <p>このステージは「数モード」なので、たし算は自動でひとまわりしないよ。白い丸には数を直接書きこめる。</p>`,
    },
    'affine-dec': {
      vars: [{ name: '手紙' }],
      blocks: [...BASIC, ...VARS, ...ARITH],
      goal: { blocks: 7, steps: 11 },
      intro: `
        <p>(5x + 8) mod 26 で暗号化された数がとどいた。元の x にもどそう。</p>
        <p>「8 を引く」かわりに <b>18 を足す</b>（26でひとまわりするから同じこと）。「5 で割る」かわりに <b>21 をかける</b>。5×21 = 105 = 4×26 + <b>1</b> だから、26の世界では 21 が 5 の<b>逆数</b>なんだ。</p>
        <p>x = <b>(y + 18) × 21 を 26 で割ったあまり</b>。ブロックの入れ子の順番に気をつけて。</p>`,
    },
    vigenere: {
      vars: [{ name: '手紙' }, { name: '鍵1', v: 10 }, { name: '鍵2', v: 24 }],
      blocks: [...BASIC, ...VARS, 'op_add', 'op_sub'],
      goal: { blocks: 11, steps: 13 },
      intro: `
        <p>シーザー暗号はかんたんに破られちゃった…。今度は<b>鍵を2つ</b>使うわ。</p>
        <p>鍵は「<b>KY</b>」。1文字目は K（10）ずらし、2文字目は Y（24）ずらし、3文字目はまた K…と<b>交互に</b>使ってね。</p>
        <p>文字は必ず偶数個とどくよ。</p>`,
    },
    xor: {
      vars: [{ name: '手紙' }, { name: '鍵', v: 10 }],
      blocks: [...BASIC, ...VARS, 'op_xor'],
      goal: { blocks: 8, steps: 13 },
      intro: `
        <p>コンピュータの中では、文字も<b>0と1のならび（ビット）</b>だ。そこで使われるのが <b>XOR（排他的論理和）</b>。</p>
        <p>ビットごとに「<b>同じなら0、ちがえば1</b>」。例：0110 XOR 1010 ＝ 1100</p>
        <p>届いた手紙の数それぞれについて、<b>①鍵とXORした暗号文</b>を送り、つづけて<b>②その暗号文をもう一度鍵とXORしたもの</b>を送ってほしい。②が元の数にもどることを確かめよう！</p>
        <ul><li><span class="chip op">( ) XOR ( )</span>：ビットごとのXOR</li></ul>`,
    },
    otp: {
      vars: [{ name: '平文' }, { name: '鍵' }],
      blocks: [...BASIC, ...VARS, 'op_xor'],
      goal: { blocks: 7, steps: 13 },
      intro: `
        <p>一番安全な暗号を使いたいの。<b>メッセージと同じ長さのランダムな鍵</b>を、<b>1回だけ</b>使う方法よ。</p>
        <p>届いた手紙には「<b>平文の数</b>」→「<b>その数専用の鍵</b>」のペアが並んでいる。ペアごとに XOR して暗号文を送ってね。</p>`,
    },
    stream: {
      vars: [{ name: '手紙' }, { name: 'x', v: 1 }],
      blocks: [...BASIC, ...VARS, ...ARITH],
      goal: { blocks: 12, steps: 16 },
      intro: `
        <p>ワンタイムパッドは鍵が長すぎて届けるのが大変だった。そこで、<b>短い「種」から鍵を次々に作る</b>の！</p>
        <p>1文字ごとに、まず鍵を <b>x ← (5x + 3) mod 26</b> で新しくして、その x を足して <b>(手紙 + x) mod 26</b> を送ってね。種（最初の x）は 1。</p>
        <p>H(7) のとき：x = 5×1+3 = 8、7+8 = <b>15</b>。次の E(4) は x = 5×8+3 = 43 → 17、4+17 = <b>21</b>。</p>
        <ul><li><span class="chip var">( ) を ( ) にする</span>：変数の中身を入れかえる</li></ul>`,
    },
    cbc: {
      vars: [{ name: '手紙' }, { name: '鍵', v: 3 }, { name: '前の暗号文', v: 0 }],
      blocks: [...BASIC, ...VARS, 'op_add', 'op_sub'],
      goal: { blocks: 10, steps: 16 },
      intro: `
        <p>シーザー暗号だと HELLO の「LL」が同じ文字になって、ヒントを与えてしまう。</p>
        <p>そこで<b>1つ前の暗号文</b>も足しこむ。暗号文 = <b>手紙 + 前の暗号文 + 鍵</b>。最初の「前の暗号文」は A（初期化ベクトル）。</p>
        <p>送った暗号文は、次の文字のために <span class="chip var">前の暗号文</span> に入れなおそう。HELLO → <b>KRFTK</b></p>`,
    },
    'cbc-dec': {
      vars: [{ name: '手紙' }, { name: '鍵', v: 3 }, { name: '前の暗号文', v: 0 }],
      blocks: [...BASIC, ...VARS, 'op_add', 'op_sub'],
      goal: { blocks: 10, steps: 16 },
      intro: `
        <p>CBCモードの暗号文がとどいた。平文 = <b>暗号文 − 前の暗号文 − 鍵</b> だね。</p>
        <p>気をつけるのは、<span class="chip var">前の暗号文</span> に入れるのは<b>平文ではなく、受け取った暗号文</b>だということ。ブロックの順番がだいじだよ。</p>`,
    },
    'rsa-enc': {
      vars: [{ name: 'm' }, { name: 'n', v: 33 }],
      blocks: [...BASIC, ...VARS, ...ARITH],
      goal: { blocks: 10, steps: 9 },
      intro: `
        <p>鍵配送問題を解決するアイデアがある！ 鍵を<b>2つに分ける</b>んだ。</p>
        <p>ぼくは<b>公開鍵 (e=3, n=33)</b> をみんなに公開する。だれでもこれで暗号化できるけど、<b>もどせるのはぼくの秘密鍵だけ</b>。</p>
        <p>メッセージ m（数）を <b>m×m×m を 33 で割ったあまり</b>（m³ mod 33）にして送って。</p>`,
    },
    modpow: {
      vars: [{ name: '底' }, { name: '指数' }, { name: '結果' }],
      blocks: [...BASIC, ...VARS, ...ARITH, ...LOOP],
      goal: { blocks: 13, steps: 35 },
      intro: `
        <p>公開鍵暗号の計算の中心は「<b>べき乗のあまり</b>」だ。ここで練習しておこう。</p>
        <p>届いた手紙には「<b>底</b>」→「<b>指数</b>」のペアが並んでいる。<b>底を指数の回数だけかけて 33 で割ったあまり</b>を送ろう。</p>
        <p>例：(2, 5) → 2×2×2×2×2 = 32、(4, 3) → 64 mod 33 = 31。<b>指数が 0 のときは 1</b> だよ。</p>
        <ul><li><span class="chip ctl">( ) 回くりかえす</span>：白い丸に変数をはめこめば、その回数だけくりかえす</li></ul>`,
    },
    'rsa-dec': {
      vars: [{ name: 'n', tile: 0 }, { name: '秘密鍵d', tile: 1 }, { name: '暗号文' }, { name: '結果' }],
      blocks: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
      goal: { blocks: 13, steps: 45 },
      intro: `
        <p>暗号文がとどいた！ 復号には、ぼくしか知らない<b>秘密鍵 d=7</b> を使う。</p>
        <p>暗号文 c を <b>7回かけて 33 で割ったあまり</b>（c⁷ mod 33）が元のメッセージだ。</p>
        <p>ヒント：数が大きくならないよう、かけるたびに「あまり」をとろう。</p>
        <p>⚠ お客さんによって鍵はちがう。クリア判定では<b>別の n と d</b>（たとえば n=77, d=43）でも試すから、数を直接書かずに <span class="chip var">n</span> と <span class="chip var">秘密鍵d</span> を使おう。</p>`,
    },
    hash: {
      vars: [{ name: 'x' }, { name: 'h', v: 0 }],
      blocks: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
      goal: { blocks: 14, steps: 34 },
      intro: `
        <p>手紙が途中で書きかえられていないか確かめたい。そこで手紙全体から<b>短い「指紋」</b>を計算するんだ。</p>
        <p>届いた手紙には数の列が並び、<b>0 が手紙の終わり</b>の印。h = 0 から始めて、数 x が来るたびに <b>h ← (h × 31 + x) mod 101</b>。0 が来たら h を送って、次の手紙はまた h = 0 から。</p>
        <p>例：8, 5, 12, 0 → 8 → 51 → <b>78</b>。2通目は 12 を 13 に変えただけ。結果がどう変わるか見てみよう。</p>
        <ul><li><span class="chip ctl">もし ◇ なら / でなければ</span>：条件で動きを分ける。<span class="chip op">( ) = ( )</span> を六角の穴にはめる</li></ul>`,
    },
    sign: {
      vars: [{ name: 'm' }, { name: 's' }],
      blocks: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
      goal: { blocks: 14, steps: 15 },
      intro: `
        <p>「アリスから」と書かれた手紙がとどくけど、イブのニセモノもまざっている！</p>
        <p>本物のアリスは、メッセージ m に<b>アリスの秘密鍵で署名</b> s をつけている。<b>アリスの公開鍵 (e=3, n=33)</b> で s³ mod 33 を計算して、<b>m と同じになれば本物</b>だ。</p>
        <p>届いた手紙には「m」→「s」のペアが並んでいる。<b>本物の m だけ</b>を送って、ニセモノはすてよう。</p>`,
    },
    dh: {
      vars: [{ name: 'p', tile: 0 }, { name: '秘密a', tile: 1 }, { name: 'B' }, { name: '共有鍵' }],
      blocks: [...BASIC, ...VARS, ...ARITH, ...LOOP, ...IF],
      goal: { blocks: 13, steps: 41 },
      intro: `
        <p>最後の仕事だ。公開鍵暗号の計算は重いので、実際には<b>共通鍵を安全に共有するため</b>に使い、本文は速い共通鍵暗号で送ることが多い。</p>
        <p>ここでは<b>ディフィー・ヘルマン鍵交換</b>をやってみよう。公開の数 g=5, p=23。きみ（アリス）の秘密の数は <b>a=6</b>。</p>
        <p>届いた手紙には相手の公開値 B ＝ 5<sup>b</sup> mod 23 が順に並んでいる。それぞれについて<b>共有鍵 B⁶ mod 23</b> を計算して送ろう。</p>
        <p>⚠ 秘密の数は通信のたびに作り直すもの。クリア判定では<b>別の p と a</b> でも試すから、<span class="chip var">p</span> と <span class="chip var">秘密a</span> を使おう。</p>`,
    },
  };

  window.SCRATCH_STAGES = STAGES;
})();
