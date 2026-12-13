// ステージ定義
(function (root) {
  'use strict';
  const letterA = (extra) => Object.assign({ id: 'letterA', type: 'letter', name: 'アリスの手紙', from: 'A', to: 'B', text: 'あしたの3時、公園のベンチで待ってるね。' }, extra);
  const letterB = (extra) => Object.assign({ id: 'letterB', type: 'letter', name: 'ボブの返事', from: 'B', to: 'A', text: 'わかった！ おやつを持っていくよ。' }, extra);
  const lock = (id, color, name, extra) => Object.assign({ id, type: 'lock', kid: color, color, name }, extra);
  const key = (id, color, name) => ({ id, type: 'key', kid: color, color, name });
  const seal = (owner) => ({ id: 'seal' + owner, type: 'seal', owner, name: owner === 'A' ? 'アリスのハンコ' : 'ボブのハンコ' });

  const LEVELS = [
    {
      id: 'shared', title: 'はじめての配達', concept: '共通鍵暗号',
      intro: `<p>アリスはボブに秘密の手紙を送りたい。でも箱を運ぶ郵便屋の<b>イブ</b>は、鍵のかかっていない箱を必ずのぞき見する。</p>
<p>アリスとボブは前に会ったとき、<b>赤い南京錠の鍵</b>を1本ずつ分けあっておいた。</p>`,
      hint: '手紙を箱に入れて、赤い南京錠を金具にかけてから送ろう。ボブの家に着いたら、赤い鍵を南京錠に重ねて開ける。',
      explain: `<p>同じ鍵で閉めて、同じ鍵で開ける。これが<b>共通鍵暗号</b>のしくみ。速くて簡単だけど、<b>前もって相手と鍵を分けあっておく</b>必要がある。</p>
<p>では、まだ会ったことのない相手とはどうする？</p>`,
      boxAt: 'A', par: 1,
      items: {
        A: [letterA(), lock('red1', 'red', '赤い南京錠'), key('redKeyA', 'red', '赤い鍵')],
        B: [key('redKeyB', 'red', '赤い鍵')],
      },
    },
    {
      id: 'threepass', title: '合鍵がない！', concept: '鍵配送問題',
      intro: `<p>今回、ボブは<b>赤い鍵を持っていない</b>。鍵を箱に入れて送る？ でもイブは、開いた箱の中に鍵を見つけると、すぐに合鍵を作ってしまう。</p>
<p>ボブは自分の<b>青い南京錠</b>と<b>青い鍵</b>を持っている。そして箱には<b>金具が2つ</b>ある…。</p>
<p>箱は何回往復させてもいい。</p>`,
      hint: 'アリスが赤い南京錠をかけて送る → ボブが青い南京錠も「足して」送り返す → アリスが赤だけ外して送る。鍵は一度も箱に入れない。',
      explain: `<p>鍵そのものを相手に渡すのはむずかしい。これを<b>鍵配送問題</b>という。</p>
<p>今の方法なら鍵を一度も送らずにすむけれど、箱を<b>3回</b>も往復させる必要があった（「スリーパス・プロトコル」と呼ばれる考え方）。もっと少ない回数でできないかな？</p>`,
      boxAt: 'A', par: 3,
      items: {
        A: [letterA(), lock('red1', 'red', '赤い南京錠'), key('redKeyA', 'red', '赤い鍵')],
        B: [lock('blue1', 'blue', '青い南京錠'), key('blueKey', 'blue', '青い鍵')],
      },
    },
    {
      id: 'public', title: 'ボブの南京錠', concept: '公開鍵暗号',
      intro: `<p>ボブは<b>青い南京錠</b>をいくつも持っていて、頼まれれば<b>開いたまま</b>だれにでも配っている。</p>
<p>南京錠はだれでもカチッと閉められる。でも開けられるのは、青い鍵を持つボブだけ。</p>
<p>今回、箱を送れるのは<b>2回まで</b>。箱はいまボブの家にある。</p>`,
      hint: 'ボブが開いた青い南京錠を箱に入れてアリスに送る。イブに見られても大丈夫。アリスはその南京錠で手紙を閉じこめる。',
      explain: `<p>開いた南京錠が<b>公開鍵</b>、ボブだけが持つ鍵が<b>秘密鍵</b>。公開鍵はイブに見られても、閉めることにしか使えない。</p>
<p>「だれでも暗号にできるが、元にもどせるのは本人だけ」。これが<b>公開鍵暗号</b>。往復の回数も減った！</p>`,
      boxAt: 'B', par: 2, maxTrips: 2,
      items: {
        A: [letterA(), lock('red1', 'red', '赤い南京錠'), key('redKeyA', 'red', '赤い鍵')],
        B: [lock('blue1', 'blue', '青い南京錠'), lock('blue2', 'blue', '青い南京錠'), key('blueKey', 'blue', '青い鍵')],
      },
    },
    {
      id: 'reply', title: 'お返事ちょうだい', concept: 'おたがいの公開鍵',
      intro: `<p>アリスは手紙を届けて、ボブからの<b>返事も秘密で受け取りたい</b>。ボブはもう返事を書いてある。</p>
<p>アリスは赤い南京錠と赤い鍵、ボブは青い南京錠と青い鍵を1つずつ持っている。箱はいまボブの家。送れるのは<b>3回まで</b>。</p>`,
      hint: 'アリスの開いた赤い南京錠も、箱に入れてボブに届けられる。青い南京錠で閉めた箱の中なら、イブには見えない。',
      explain: `<p>おたがいの公開鍵（開いた南京錠）があれば、どちら向きにも秘密の手紙を送れる。</p>
<p>実際の通信でも、公開鍵で守った箱に「この後に使う鍵」を入れて渡すことがある。</p>`,
      boxAt: 'B', par: 3, maxTrips: 3,
      items: {
        A: [letterA(), lock('red1', 'red', '赤い南京錠'), key('redKeyA', 'red', '赤い鍵')],
        B: [letterB(), lock('blue1', 'blue', '青い南京錠'), key('blueKey', 'blue', '青い鍵')],
      },
    },
    {
      id: 'cert', title: 'ニセモノの南京錠', concept: '証明書・中間者攻撃',
      intro: `<p>アリスの郵便受けに「ボブの南京錠」が<b>2つ</b>届いていた。でも片方は、イブがこっそり入れた<b>ニセモノ</b>。イブはニセモノの鍵を持っている！</p>
<p>本物には、町の<b>局長の印</b>を押した札がついている。南京錠の札と、アリスの家の掲示板にある<b>見本</b>を見比べよう（南京錠をタップすると札が大きく見える）。</p>
<p>送れるのは<b>1回だけ</b>。</p>`,
      hint: '局長の印の点の数を見比べよう。見本と同じものが本物。',
      explain: `<p>公開鍵は「だれのものか」が見た目では分からない。ニセの公開鍵を使わせて通信をのぞく手口を<b>中間者攻撃</b>という。</p>
<p>信頼できる第三者（<b>認証局</b>）が「これはボブの鍵です」と印をつけたものが<b>電子証明書</b>。Webサイトの🔒マーク（HTTPS）もこのしくみ。</p>`,
      boxAt: 'A', par: 1, maxTrips: 1, eveKeys: ['eve'],
      boards: [{ side: 'A', kind: 'cert' }],
      items: {
        A: [letterA(),
          lock('fakeLock', 'eve', 'ボブの南京錠？（その1）', { color: 'blue', fake: true, tag: 'fake' }),
          lock('blue1', 'blue', 'ボブの南京錠？（その2）', { tag: 'real' })],
        B: [key('blueKey', 'blue', '青い鍵')],
      },
    },
    {
      id: 'sign', title: '本物のしるし', concept: 'デジタル署名',
      intro: `<p>ボブの開いた南京錠はだれでも手に入る。だからイブも「アリスより」と書いたニセの手紙を、ボブの南京錠で閉めて送れてしまう。</p>
<p>そこでボブは、<b>アリスのハンコが押された手紙しか信じない</b>ことにした。ハンコはアリスしか持っていない。ボブの家には<b>ハンコの見本</b>がある。</p>
<p>送れるのは<b>2回まで</b>。</p>`,
      hint: 'ハンコを手紙に重ねると押せる。押してから箱に入れよう。',
      explain: `<p>本人だけが持つもの（秘密鍵＝ハンコ）でしるしをつけ、だれでも見られる見本（公開鍵）で確かめる。これが<b>デジタル署名</b>。</p>
<p>だれが書いたか、途中で書きかえられていないかが分かる。</p>`,
      boxAt: 'B', par: 2, maxTrips: 2, requireStamp: true,
      boards: [{ side: 'B', kind: 'hanko', owner: 'A' }],
      items: {
        A: [letterA(), seal('A')],
        B: [lock('blue1', 'blue', '青い南京錠'), key('blueKey', 'blue', '青い鍵')],
      },
    },
    {
      id: 'final', title: '総仕上げ', concept: 'ぜんぶ使おう',
      intro: `<p>アリスの手紙を届けて、ボブの返事も受け取ろう。どちらの手紙にも<b>ハンコ</b>が必要。</p>
<p>アリスの手元には「ボブの南京錠」が2つ。<b>1つはイブのニセモノ</b>。</p>
<p>箱はいまアリスの家。送れるのは<b>2回まで</b>。</p>`,
      hint: '本物の青い南京錠を選び、ハンコを押した手紙と、アリスの開いた赤い南京錠をいっしょに入れて送る。ボブは返事にハンコを押して、赤い南京錠で閉めて返す。',
      explain: `<p>おめでとう！ 実際のインターネット（HTTPS）でも、</p>
<ul><li><b>証明書</b>で相手の公開鍵が本物か確かめ、</li><li><b>公開鍵</b>で守った箱で秘密をやりとりし、</li><li><b>署名</b>でだれが書いたかを確かめる</li></ul>
<p>という、このパズルと同じ組み合わせで通信を守っている。そして最後は、公開鍵で安全に渡した<b>共通鍵</b>で速く暗号化する（ハイブリッド暗号）。</p>`,
      boxAt: 'A', par: 2, maxTrips: 2, requireStamp: true, eveKeys: ['eve'],
      boards: [{ side: 'A', kind: 'cert' }, { side: 'A', kind: 'hanko', owner: 'B' }, { side: 'B', kind: 'hanko', owner: 'A' }],
      items: {
        A: [letterA(), seal('A'),
          lock('blue1', 'blue', 'ボブの南京錠？（その1）', { tag: 'real' }),
          lock('fakeLock', 'eve', 'ボブの南京錠？（その2）', { color: 'blue', fake: true, tag: 'fake' }),
          lock('red1', 'red', '赤い南京錠'), key('redKeyA', 'red', '赤い鍵')],
        B: [letterB(), seal('B'), key('blueKey', 'blue', '青い鍵')],
      },
    },
  ];

  // 模範解答（テスト用、画面には出さない）
  const SOLUTIONS = {
    shared: [['put', 'letterA'], ['attach', 'red1'], ['send'], ['unlock', 'redKeyB', 'red1'], ['take', 'letterA']],
    threepass: [['put', 'letterA'], ['attach', 'red1'], ['send'], ['attach', 'blue1'], ['send'],
      ['unlock', 'redKeyA', 'red1'], ['send'], ['unlock', 'blueKey', 'blue1'], ['take', 'letterA']],
    public: [['put', 'blue1'], ['send'], ['take', 'blue1'], ['put', 'letterA'], ['attach', 'blue1'], ['send'],
      ['unlock', 'blueKey', 'blue1'], ['take', 'letterA']],
    reply: [['put', 'blue1'], ['send'], ['take', 'blue1'], ['put', 'letterA'], ['put', 'red1'], ['attach', 'blue1'], ['send'],
      ['unlock', 'blueKey', 'blue1'], ['take', 'letterA'], ['take', 'red1'], ['put', 'letterB'], ['attach', 'red1'], ['send'],
      ['unlock', 'redKeyA', 'red1'], ['take', 'letterB']],
    cert: [['put', 'letterA'], ['attach', 'blue1'], ['send'], ['unlock', 'blueKey', 'blue1'], ['take', 'letterA']],
    sign: [['put', 'blue1'], ['send'], ['take', 'blue1'], ['stamp', 'sealA', 'letterA'], ['put', 'letterA'], ['attach', 'blue1'], ['send'],
      ['unlock', 'blueKey', 'blue1'], ['take', 'letterA']],
    final: [['stamp', 'sealA', 'letterA'], ['put', 'letterA'], ['put', 'red1'], ['attach', 'blue1'], ['send'],
      ['unlock', 'blueKey', 'blue1'], ['take', 'letterA'], ['take', 'red1'], ['stamp', 'sealB', 'letterB'], ['put', 'letterB'],
      ['attach', 'red1'], ['send'], ['unlock', 'redKeyA', 'red1'], ['take', 'letterB']],
  };

  root.PADLOCK_LEVELS = LEVELS;
  root.PADLOCK_SOLUTIONS = SOLUTIONS;
  if (typeof module !== 'undefined') module.exports = { LEVELS, SOLUTIONS };
})(typeof window !== 'undefined' ? window : globalThis);
