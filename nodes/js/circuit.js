// 回路図の見た目：配線の通り道と、部品の記号（画面とは独立。node のテストからも使う）
//   wires(links, rects, opt) … links: [{ a: {x, y}, b: {x, y}, from, to }]（ピンの中心と、ピンの名前）
//     rects: ノードの四角の一覧（足の先まで含む）。opt: { vertical, corner: 'square' | 'cut', hop }
//     { lines: [折れ線の点], paths: [線の path], dots: [分かれ目の点] } を返す
//     線は縦と横だけで、ノードをよけて通す。同じピンの線は1本にまとめて分かれ目に点を打ち、別の線との交差はまたぐ
//   symbol(type, vertical) … 計算ノードの記号の svg
//   glyph(type) … 見出しにつける小さな記号の svg
//   refs(nodes, defOf) … 部品番号（U1, S2 など）
(function (root) {
  const LEAD = 18; // ノードの四角のうち、ピンの足だけがある幅
  const HOP = 5; // 交差をまたぐ半円の半径

  const flip = (p) => ({ x: p.y, y: p.x });

  // ───── 配線 ─────
  // 縦向きは、縦と横を入れかえて横向きとして解く
  function wires(links, rects, opt = {}) {
    const v = !!opt.vertical;
    const T = v ? flip : (p) => p;
    const boxes = rects.map((r) => {
      const [x, y, w, h] = v ? [r.y, r.x, r.h, r.w] : [r.x, r.y, r.w, r.h];
      return { x1: x + LEAD - 3, x2: x + w - LEAD + 3, y1: y - 4, y2: y + h + 4 };
    });
    const nets = netsOf(links);
    const used = []; // 引いた線分 { h, c, lo, hi, net }
    const lines = [];
    const order = links.map((l, i) => {
      const [a, b] = [T(l.a), T(l.b)];
      return { i, a, b, net: nets[i], len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y) };
    }).sort((p, q) => p.len - q.len || p.i - q.i);
    const ys = [...new Set(boxes.flatMap((r) => [6, 14, 22, 30].flatMap((m) => [r.y1 - m, r.y2 + m])))];
    for (const o of order) {
      const ps = route(o.a, o.b, boxes, ys, used, o.net);
      for (const s of segs(ps)) used.push(Object.assign(s, { net: o.net }));
      lines[o.i] = ps;
    }
    const dots = junctions(lines, nets);
    const paths = lines.map((ps, i) => draw(ps, opt, opt.hop ? used.filter((s) => !s.h && s.net !== nets[i]) : [], T, dots));
    return { lines: lines.map((ps) => ps.map(T)), paths, dots: dots.map(T), nets };
  }

  // 同じ出力ピンから出る線と、同じ入力ピンに入る線は、電気的に1つの線（ネット）
  function netsOf(links) {
    const up = {};
    const find = (k) => (up[k] === undefined || up[k] === k ? k : (up[k] = find(up[k])));
    for (const l of links) up[find('o:' + l.from)] = find('i:' + l.to);
    return links.map((l) => find('o:' + l.from));
  }

  function clean(ps) {
    const out = [];
    for (const p of ps) {
      const [q, r] = [out[out.length - 1], out[out.length - 2]];
      if (q && q.x === p.x && q.y === p.y) continue;
      if (r && ((r.x === q.x && q.x === p.x && (q.y - r.y) * (p.y - q.y) > 0) || (r.y === q.y && q.y === p.y && (q.x - r.x) * (p.x - q.x) > 0))) out.pop();
      out.push(p);
    }
    return out;
  }
  function segs(ps) {
    const out = [];
    for (let i = 1; i < ps.length; i++) {
      const [p, q] = [ps[i - 1], ps[i]];
      const h = p.y === q.y;
      out.push(h ? { h, c: p.y, lo: Math.min(p.x, q.x), hi: Math.max(p.x, q.x) } : { h, c: p.x, lo: Math.min(p.y, q.y), hi: Math.max(p.y, q.y) });
    }
    return out;
  }

  function cost(ps, boxes, used, net, limit) {
    let sum = ps.length * 14;
    const list = segs(ps);
    for (const s of list) sum += s.hi - s.lo;
    if (sum * 0.4 >= limit) return Infinity;
    let shared = 0;
    for (const s of list) {
      for (const r of boxes) {
        const [c1, c2, l1, l2] = s.h ? [r.y1, r.y2, r.x1, r.x2] : [r.x1, r.x2, r.y1, r.y2];
        if (s.c > c1 && s.c < c2 && s.hi > l1 && s.lo < l2) sum += 3000;
      }
      for (const u of used) {
        if (u.h === s.h) {
          const over = Math.min(u.hi, s.hi) - Math.max(u.lo, s.lo);
          if (u.net === net) { if (u.c === s.c && over > 0) shared += over; } else if (over > -4 && Math.abs(u.c - s.c) < 7) sum += 500;
        } else if (u.net !== net && s.c > u.lo && s.c < u.hi && u.c > s.lo && u.c < s.hi) sum += 24;
      }
    }
    return sum - shared * 0.6;
  }

  function route(a, b, boxes, ys, used, net) {
    let best = { ps: null, c: Infinity };
    const tryPs = (raw) => {
      const ps = clean(raw);
      const c = cost(ps, boxes, used, net, best.c);
      if (c < best.c) best = { ps, c };
    };
    const near = [10, 18, 26, 34, 42];
    if (a.y === b.y && b.x > a.x) tryPs([a, b]);
    // 横・縦・横
    if (b.x - a.x >= 20) {
      const xs = new Set([Math.round((a.x + b.x) / 2)]);
      for (const m of near) { xs.add(a.x + m); xs.add(b.x - m); }
      for (const r of boxes) for (const m of [4, 12, 20]) { xs.add(r.x1 - m); xs.add(r.x2 + m); }
      // 先に引いた同じネットの縦線に合流する
      for (const u of used) if (u.net === net && !u.h) xs.add(u.c);
      for (const x of xs) if (x >= a.x + 8 && x <= b.x - 8) tryPs([a, { x, y: a.y }, { x, y: b.y }, b]);
    }
    // 横・縦・横・縦・横（ノードの上か下を回る）
    if (best.c > Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + 90) {
      const lanes = new Set(ys);
      for (const u of used) if (u.net === net && u.h) lanes.add(u.c);
      const list = [...lanes].map((y) => ({ y, d: Math.abs(y - a.y) + Math.abs(y - b.y) })).sort((p, q) => p.d - q.d);
      const base = Math.abs(b.x - a.x);
      for (const { y, d } of list) {
        if ((d + base) * 0.4 >= best.c) break;
        for (const m of near) for (const k of near) tryPs([a, { x: a.x + m, y: a.y }, { x: a.x + m, y }, { x: b.x - k, y }, { x: b.x - k, y: b.y }, b]);
      }
    }
    return best.ps || clean([a, { x: a.x + 10, y: a.y }, { x: a.x + 10, y: b.y }, b]);
  }

  // 3方向以上に線が出ている点＝分かれ目
  function junctions(lines, nets) {
    const byNet = {};
    lines.forEach((ps, i) => (byNet[nets[i]] = byNet[nets[i]] || []).push(ps));
    const dots = [];
    for (const list of Object.values(byNet)) {
      if (list.length < 2) continue;
      const all = list.flatMap(segs);
      const seen = new Set();
      for (const p of list.flatMap((ps) => ps)) {
        const key = `${p.x},${p.y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const dir = new Set();
        for (const s of all) {
          const [c, t] = s.h ? [p.y, p.x] : [p.x, p.y];
          if (s.c !== c || t < s.lo || t > s.hi) continue;
          if (t > s.lo) dir.add(s.h + '-');
          if (t < s.hi) dir.add(s.h + '+');
        }
        if (dir.size >= 3) dots.push(p);
      }
    }
    return dots;
  }

  const n1 = (v) => Math.round(v * 10) / 10;
  function draw(ps, opt, across, T, dots) {
    const at = (p) => { const q = T(p); return `${n1(q.x)},${n1(q.y)}`; };
    let d = `M${at(ps[0])}`;
    for (let i = 1; i < ps.length; i++) {
      const [p, q, r] = [ps[i - 1], ps[i], ps[i + 1]];
      // 別の線との交差を半円でまたぐ（横の線のほうがまたぐ）
      if (p.y === q.y && across.length) {
        const dir = Math.sign(q.x - p.x);
        const [lo, hi] = [Math.min(p.x, q.x) + HOP + 2, Math.max(p.x, q.x) - HOP - 2];
        const xs = [...new Set(across.filter((s) => s.c > lo && s.c < hi && p.y > s.lo + 1 && p.y < s.hi - 1).map((s) => s.c))].sort((m, k) => (m - k) * dir);
        let last = -Infinity;
        for (const x of xs) {
          if (Math.abs(x - last) < HOP * 2 + 1) continue;
          last = x;
          const sweep = (dir > 0) !== !!opt.vertical ? 1 : 0;
          d += ` L${at({ x: x - HOP * dir, y: p.y })} A${HOP},${HOP} 0 0 ${sweep} ${at({ x: x + HOP * dir, y: p.y })}`;
        }
      }
      if (opt.corner === 'cut' && r && !dots.some((m) => m.x === q.x && m.y === q.y)) {
        // 基板の配線：角を45度に落とす（分かれ目の点がある角はそのまま）
        const l1 = Math.hypot(q.x - p.x, q.y - p.y);
        const l2 = Math.hypot(r.x - q.x, r.y - q.y);
        const k = Math.min(12, l1 / 2, l2 / 2);
        d += ` L${at({ x: q.x - ((q.x - p.x) / l1) * k, y: q.y - ((q.y - p.y) / l1) * k })} L${at({ x: q.x + ((r.x - q.x) / l2) * k, y: q.y + ((r.y - q.y) / l2) * k })}`;
      } else d += ` L${at(q)}`;
    }
    return d;
  }

  // ───── 記号 ─────
  // 計算ノード：足が左から2本入り、右へ1本出る。140×60（縦向きは 120×110 で、上から下）
  const SHAPES = {
    // 左上 (0,0)・56×56 の中に、右向きで描く
    circle: '<circle class="b" cx="28" cy="28" r="26"/>',
    tri: '<path class="b" d="M3 1L55 28L3 55Z"/>',
    xor: '<path class="b" d="M8 2H20Q42 4 55 28Q42 52 20 54H8Q20 28 8 2Z"/><path class="l" d="M1 2Q13 28 1 54"/>',
    box: '<rect class="b" x="3" y="2" width="50" height="52"/>',
  };
  const SHAPE_OF = { add: 'circle', sub: 'circle', mul: 'circle', mod: 'box', xor: 'xor', eq: 'tri', lt: 'tri', gt: 'tri', not: 'tri' };
  function symbol(type, vertical) {
    const s = SHAPES[SHAPE_OF[type] || 'box'];
    const one = type === 'not';
    if (vertical) {
      const legs = one ? 'M60 11V60' : 'M30 11V48H46V66M90 11V48H74V66';
      return `<svg class="ne-shape" viewBox="0 0 120 110" width="120" height="110"><path class="l" d="${legs}M60 92V99"/><g transform="translate(88 38) rotate(90)">${s}</g></svg>`;
    }
    const legs = one ? 'M11 30H70' : 'M11 20H76M11 40H76';
    return `<svg class="ne-shape" viewBox="0 0 140 60" width="140" height="60"><path class="l" d="${legs}M116 30H129"/><g transform="translate(62 2)">${s}</g></svg>`;
  }

  const GLYPHS = {
    start: 'M1 12H6V3H12V12H17V3H21', // パルス
    take: 'M1 3V13H9M15 8H5M8 5L5 8L8 11M15 3H20V13H15', // 受け口
    send: 'M4.5 8A6.5 6.5 0 1 0 17.5 8A6.5 6.5 0 1 0 4.5 8M6.4 3.4L15.6 12.6M15.6 3.4L6.4 12.6', // ランプ
    set: 'M4 1H18V15H4ZM4 9L8 11.5L4 14M11 4V8', // レジスタ
    while: 'M17 5A7 6 0 1 0 18 10M18 1V6H13', // もどる線
    forloop: 'M2 13V8H6V13M6 13H10V5H14V13H18V2H21', // カウンタ
    branch: 'M1 8H6L16 3M16 3H21M16 13H21M6 7V9M16 12V14', // 切りかえスイッチ
    more: 'M1 8H5M17 8H21M5 8A6 6 0 0 1 17 8A6 6 0 0 1 5 8M9 8H13', // センサー
    list: 'M3 2H19V14H3ZM3 6H19M3 10H19M9 2V14', // ROM
    call: 'M3 2H19V14H3ZM1 5H3M1 11H3M19 5H21M19 11H21', // IC
    entry: 'M1 8H13M9 4L13 8L9 12M17 2V14',
    ret: 'M9 8H21M17 4L21 8L17 12M5 2V14',
  };
  const glyph = (type) => `<svg class="ne-glyph" viewBox="0 0 22 16" width="22" height="16"><path d="${GLYPHS[type] || GLYPHS.call}"/></svg>`;

  // 部品番号。変数の取り出しは部品ではなく、線につける名前（ネットラベル）
  const PREFIX = { start: 'SW', take: 'J', send: 'DS', set: 'REG', branch: 'S', while: 'S', forloop: 'CNT', more: 'SEN', list: 'ROM' };
  function refs(nodes) {
    const count = {};
    const out = {};
    for (const n of nodes) {
      if (n.type === 'get' || n.type === 'entry' || n.type === 'ret') continue;
      const p = PREFIX[n.type] || 'U';
      count[p] = (count[p] || 0) + 1;
      out[n.id] = p + count[p];
    }
    return out;
  }

  const api = { wires, symbol, glyph, refs };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_CIRCUIT = api;
})(typeof window !== 'undefined' ? window : globalThis);
