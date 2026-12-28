// 回路図の配線（画面とは独立。node のテストからも使う）
//   wires(links, rects, { flow, max }) … links: [{ a: {x, y}, b: {x, y}, from, to }]（出力の足と入力の足の位置と、足の名前）
//     rects: 部品の四角の一覧（足の先まで含む）
//     { lines: [折れ線の点], paths: [線の path], dots: [分かれ目の点] } を返す
//     flow: 'down' なら、縦向き（出力の足は下、入力の足は上）。max: 線を通してよい幅（縦向きなら右のふち）
//     線は縦と横だけで、部品をよけて通す。同じ足の線は1本にまとめて分かれ目に点を打ち、別の線との交差は半円でまたぐ
(function (root) {
  const LEAD = 18; // 部品の四角のうち、足だけがある幅
  const HOP = 5; // 交差をまたぐ半円の半径

  function wires(links, rects, { flow = 'right', max = Infinity } = {}) {
    if (flow === 'down') {
      // 縦と横を入れかえて解き、もとにもどす
      const t = (p) => ({ x: p.y, y: p.x });
      const r = solve(links.map((l) => ({ ...l, a: t(l.a), b: t(l.b) })), rects.map((q) => ({ x: q.y, y: q.x, w: q.h, h: q.w })), max, true);
      return { lines: r.lines.map((ps) => ps.map(t)), paths: r.paths, dots: r.dots.map(t) };
    }
    return solve(links, rects, max, false);
  }

  function solve(links, rects, max, flip) {
    const boxes = rects.map((r) => ({ x1: r.x + LEAD - 3, x2: r.x + r.w - LEAD + 3, y1: r.y - 4, y2: r.y + r.h + 4 }));
    const nets = netsOf(links);
    const used = []; // 引いた線分 { h, c, lo, hi, net }
    const lines = [];
    const order = links.map(({ a, b }, i) => ({ i, a, b, net: nets[i], len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y) }))
      .sort((p, q) => p.len - q.len || p.i - q.i);
    const ys = [...new Set(boxes.flatMap((r) => [6, 14, 22, 30].flatMap((m) => [r.y1 - m, r.y2 + m])))].filter((y) => max === Infinity || (y >= 4 && y <= max - 4));
    for (const o of order) {
      const ps = route(o.a, o.b, boxes, ys, used, o.net);
      for (const s of segs(ps)) used.push(Object.assign(s, { net: o.net }));
      lines[o.i] = ps;
    }
    const paths = lines.map((ps, i) => draw(ps, used.filter((s) => !s.h && s.net !== nets[i]), flip));
    return { lines, paths, dots: junctions(lines, nets) };
  }

  // 同じ出力の足から出る線と、同じ入力の足に入る線は、電気的に1つの線（ネット）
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
    // 横・縦・横・縦・横（部品の上か下を回る）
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

  function draw(ps, across, flip) {
    const at = (x, y) => (flip ? `${y},${x}` : `${x},${y}`);
    let d = `M${at(ps[0].x, ps[0].y)}`;
    for (let i = 1; i < ps.length; i++) {
      const [p, q] = [ps[i - 1], ps[i]];
      // 別の線との交差を半円でまたぐ（横の線のほうがまたぐ）
      if (p.y === q.y) {
        const dir = Math.sign(q.x - p.x);
        const [lo, hi] = [Math.min(p.x, q.x) + HOP + 2, Math.max(p.x, q.x) - HOP - 2];
        const xs = [...new Set(across.filter((s) => s.c > lo && s.c < hi && p.y > s.lo + 1 && p.y < s.hi - 1).map((s) => s.c))].sort((m, k) => (m - k) * dir);
        let last = -Infinity;
        for (const x of xs) {
          if (Math.abs(x - last) < HOP * 2 + 1) continue;
          last = x;
          d += ` L${at(x - HOP * dir, p.y)} A${HOP},${HOP} 0 0 ${dir > 0 !== flip ? 1 : 0} ${at(x + HOP * dir, p.y)}`;
        }
      }
      d += ` L${at(q.x, q.y)}`;
    }
    return d;
  }

  const api = { wires };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CLOCK_WIRES = api;
})(typeof window !== 'undefined' ? window : globalThis);
