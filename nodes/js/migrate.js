// 前の版の記録を今の版に合わせる（画面とは独立。node のテストからも使う）
//   graph … 作ったグラフ。「全部読んだ？」と NOT を「まだ残っている？」に置きかえる
//   save  … 記録全体。ステージの削除と、ノード数の目標の変更に合わせる
(function (root) {
  const { defOf } = typeof require === 'function' ? require('./engine.js') : root.NODE_ENGINE;

  function graph(old) {
    const g = JSON.parse(JSON.stringify(old));
    const ids = new Set(g.nodes.map((n) => n.id));
    const newId = () => { let k = 1; while (ids.has('m' + k)) k++; ids.add('m' + k); return 'm' + k; };

    // いちばん古い版の「ずっとくりかえす」→ While Loop ＋ まだ残っている？
    for (const n of g.nodes.slice()) {
      if (n.type !== 'loop') continue;
      n.type = 'while';
      const m = { id: newId(), type: 'more', x: n.x - 10, y: n.y + 110 };
      g.nodes.push(m);
      g.links.push({ from: [m.id, 'out'], to: [n.id, 'cond'] });
    }
    replaceNot(g, newId);

    g.nodes = g.nodes.filter((n) => defOf(n, g.functions));
    const ok = new Set(g.nodes.map((n) => n.id));
    g.links = g.links.filter((l) => ok.has(l.from[0]) && ok.has(l.to[0]));
    return g;
  }

  // 「全部読んだ？」は「まだ残っている？」の反対として読みかえ、NOT は打ち消せるだけ打ち消す。
  //   While Loop ← NOT ← 全部読んだ？ … While Loop ← まだ残っている？
  //   ブランチ ← NOT ← 条件          … ブランチ ← 条件（はい と いいえ の行き先を入れかえる）
  //   While Loop ← NOT ← ほかの条件   … 同じ動きにできるノードがないので、NOT を残す
  function replaceNot(g, newId) {
    if (!g.nodes.some((n) => n.type === 'empty' || n.type === 'not')) return;
    const byId = {};
    for (const n of g.nodes) byId[n.id] = n;
    const inputOf = {}; // NOT の id → つながっている条件 [id, pin]
    for (const l of g.links) if (byId[l.to[0]] && byId[l.to[0]].type === 'not') inputOf[l.to[0]] = l.from;

    // NOT をさかのぼって、元の条件と「反対にするか」を求める。元の条件がなければ null
    const resolve = (from) => {
      let neg = false;
      const seen = new Set();
      while (from && byId[from[0]] && byId[from[0]].type === 'not') {
        if (seen.has(from[0])) return null;
        seen.add(from[0]);
        neg = !neg;
        from = inputOf[from[0]];
      }
      if (!from || !byId[from[0]]) return null;
      return { from, neg: byId[from[0]].type === 'empty' ? !neg : neg };
    };

    const links = [];
    const flip = new Set();
    const kept = {}; // 元の条件 → 残した NOT の id
    for (const l of g.links) {
      const src = byId[l.from[0]];
      const dst = byId[l.to[0]];
      if (!src || !dst || dst.type === 'not') continue;
      if (src.type !== 'not' && src.type !== 'empty') { links.push(l); continue; }
      const r = resolve(l.from);
      if (!r) continue;
      if (!r.neg) links.push({ from: r.from, to: l.to });
      else if (dst.type === 'branch') {
        flip.add(dst.id);
        links.push({ from: r.from, to: l.to });
      } else {
        const key = r.from.join('.');
        if (!kept[key]) {
          kept[key] = newId();
          g.nodes.push({ id: kept[key], type: 'not', x: src.x, y: src.type === 'not' ? src.y : src.y + 60 });
          links.push({ from: r.from, to: [kept[key], 'a'] });
        }
        links.push({ from: [kept[key], 'out'], to: l.to });
      }
    }
    const other = { yes: 'no', no: 'yes' };
    g.links = links.map((l) => (flip.has(l.from[0]) && other[l.from[1]] ? { from: [l.from[0], other[l.from[1]]], to: l.to } : l));
    const keep = new Set(Object.values(kept));
    g.nodes = g.nodes.filter((n) => n.type !== 'not' || keep.has(n.id));
    for (const n of g.nodes) if (n.type === 'empty') n.type = 'more';
  }

  const VERSION = 2;
  // 版2で消したステージ「換字表を逆引き」の、版1での番号（0から）
  const REMOVED_AT = 26;
  // 版2でノード数の目標を1つ減らしたステージ
  const LOWERED = [
    'deliver', 'caesar', 'caesar-dec', 'attack', 'transpose', 'substitution', 'affine', 'affine-dec',
    'vigenere', 'xor', 'otp', 'stream', 'cbc', 'cbc-dec', 'rsa-enc', 'modpow', 'rsa-dec', 'hash', 'sign',
    'dh', 'atbash', 'autokey', 'autokey-dec', 'freq', 'polybius-dec', 'hill', 'hill-dec', 'polybius',
    'num2bits', 'rle', 'reuse', 'flip', 'replay', 'mac', 'shamir', 'factor', 'dlog', 'elgamal',
  ];

  // stages: { id, goal } の配列。save を書きかえる。書きかえたら true
  function save(s, stages) {
    if (s.v >= VERSION) return false;
    if (s.last > REMOVED_AT) s.last--;
    for (const st of stages) {
      const b = s.best[st.id];
      // 前の目標にちょうど届いていた記録は、新しい目標にも届いたことにする（★を減らさない）
      if (b && LOWERED.includes(st.id) && b.nodes === st.goal.nodes + 1) b.nodes = st.goal.nodes;
    }
    s.v = VERSION;
    return true;
  }

  const api = { graph, save, VERSION, LOWERED };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_MIGRATE = api;
})(typeof window !== 'undefined' ? window : globalThis);
