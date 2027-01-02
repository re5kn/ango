// 切手づくりの効果音。音声ファイルは使わず、Web Audio で作る
(function (root) {
  const PENTA = [0, 2, 4, 7, 9]; // ドレミソラ
  const hz = (step) => 261.63 * 2 ** ((PENTA[step % 5] + 12 * Math.floor(step / 5)) / 12);
  // 色の番号 → 音の高さ。2色ならドとソ、3色ならドミソにはなす
  const STEPS = { 2: [0, 3], 3: [0, 2, 3] };

  // from マス目より後に刷ったマスの音を決める。many … 早送りか「1行」で、まとめて刷ったとき
  //   1マスずつなら色の高さの音。まとめてなら、行の終わりごとに、その行の色の平均の高さで鳴らす
  function cues(stage, log, from, many) {
    const { w, pal } = stage;
    const color = (i) => Math.min(pal.length - 1, Math.max(0, log[i].out)); // 色のない番号は、はしの色と同じ高さ
    const list = [];
    for (let i = from; i < log.length; i++) {
      const start = i - (i % w);
      if (!many) {
        if (log[i].bad) list.push({ name: 'bad' });
        else list.push({ name: 'note', step: (STEPS[pal.length] || [])[color(i)] ?? color(i), vol: i && log[i].out === log[i - 1].out ? 0.4 : 1 }); // 同じ色が続く間は小さく
        continue;
      }
      if (log[i].bad && !log.slice(start, i).some((l) => l.bad)) list.push({ name: 'bad' }); // 1行に1回まで
      if (i % w === w - 1) {
        let sum = 0;
        for (let k = start; k <= i; k++) sum += color(k);
        list.push({ name: 'row' }, { name: 'note', step: Math.round((sum / w / (pal.length - 1)) * 15), vol: 0.7 });
      }
    }
    return list;
  }
  if (typeof module === 'object' && module.exports) { module.exports = { cues }; return; }

  let ctx;
  let out;
  let hiss;
  function open() {
    ctx = new (root.AudioContext || root.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = level();
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination); // 音が重なっても割れないようにする
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(t, vol, len, rise) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, t + rise + len);
    g.connect(out);
    return g;
  }
  const filter = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // 高さのある音。f から to へ動く。lp をつけると、こもった音になる
  function tone(t, f, { type = 'sine', vol, len, rise = 0.002, to = f, lp = 0 }) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + rise + len);
    const g = env(t, vol, len, rise);
    if (lp) o.connect(filter('lowpass', lp, 1)).connect(g); else o.connect(g);
    o.start(t);
    o.stop(t + rise + len + 0.02);
  }
  // こすれる音、はじける音
  function noise(t, f, { q = 1, vol, len, rise = 0.001, to = f }) {
    const s = ctx.createBufferSource();
    s.buffer = hiss;
    const b = filter('bandpass', f, q);
    if (to !== f) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + rise + len); }
    s.connect(b).connect(env(t, vol, len, rise));
    s.start(t, Math.random() * 0.4);
    s.stop(t + rise + len + 0.02);
  }

  const SOUNDS = {
    wire: (t) => { noise(t, 3800, { q: 2, vol: 0.9, len: 0.018 }); noise(t + 0.035, 2600, { q: 2, vol: 0.6, len: 0.022 }); }, // カチッ
    place: (t) => { tone(t, 330, { vol: 0.5, len: 0.06, to: 210 }); noise(t, 1100, { q: 1.5, vol: 0.35, len: 0.02 }); }, // コト
    remove: (t) => { tone(t, 210, { vol: 0.45, len: 0.05, to: 150 }); noise(t, 700, { q: 1.5, vol: 0.35, len: 0.025 }); },
    note: (t, { step, vol }) => { // 木琴
      tone(t, hz(step), { vol: 0.34 * vol, len: 0.16 });
      tone(t, hz(step) * 4, { vol: 0.08 * vol, len: 0.04 });
      noise(t, 2200, { vol: 0.08 * vol, len: 0.01 });
    },
    row: (t) => noise(t, 1300, { q: 0.8, vol: 0.5, len: 0.1, rise: 0.03, to: 3600 }), // シャッ
    bad: (t) => { for (const f of [104, 110]) tone(t, f, { type: 'sawtooth', vol: 0.3, len: 0.14, lp: 900 }); }, // ビィ
    done: (t) => { tone(t + 0.15, 190, { vol: 0.75, len: 0.13, to: 75 }); noise(t + 0.15, 900, { q: 0.8, vol: 0.4, len: 0.03 }); }, // ポン
    star: (t) => { for (const [m, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) tone(t + 0.5, 1568 * m, { vol: 0.24 * v, len: 1.3 / m ** 0.6 }); }, // チーン
    fail: (t) => tone(t + 0.15, 125, { type: 'square', vol: 0.22, len: 0.2, rise: 0.005, to: 105, lp: 800 }), // ブッ
  };

  const KEY = 'himitsu-stamp-sound';
  const VOL = { low: 0.2, mid: 0.58, high: 1 };
  let on = true;
  let vol = 'mid';
  const level = () => VOL[vol];
  try { on = localStorage.getItem(KEY) !== 'off'; vol = localStorage.getItem(`${KEY}-volume`) || vol; if (!VOL[vol]) vol = 'mid'; } catch (e) { /* 保存できない環境 */ }
  // 音が出せない環境でも、ゲームは止めない
  async function play(name, x) {
    if (!on) return;
    try {
      if (!ctx) open();
      if (ctx.state !== 'running') {
        const asked = performance.now();
        await ctx.resume();
        if (performance.now() - asked > 300) return; // 待たされた音は、あとからまとめて鳴らさない
      }
      SOUNDS[name](ctx.currentTime + 0.01, x);
    } catch (e) { /* 音が出せない環境 */ }
  }
  const button = document.querySelector('#sound');
  const show = () => { button.textContent = on ? '音 オン' : '音 オフ'; };
  function set(x) {
    ({ on, vol } = { on, vol, ...x });
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); localStorage.setItem(`${KEY}-volume`, vol); } catch (e) { /* 保存できない環境 */ }
    show();
    if (ctx && !on) ctx.suspend(); // 鳴っている音も止める
    if (out) out.gain.value = level();
    play('wire');
  }
  button.addEventListener('click', () => set({ on: !on }));
  show();
  root.CLOCK_SOUND = { play, set, get: () => ({ on, vol }), printed: (...a) => cues(...a).forEach((c) => play(c.name, c)) };
})(typeof window !== 'undefined' ? window : globalThis);
