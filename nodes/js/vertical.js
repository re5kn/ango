// 縦向きのグラフ：ノードの並べ方と、線の通り道（画面とは独立。node のテストからも使う）
//   layout(graph, size, functions) … size(id) → { w, h }。{ id: { x, y } } を返す
//     左の列に実行ノードを実行順に上から並べ、右の列に計算ノードを「使う側のすぐ上」に置く
//   route(a, b, rects, used) … 線の path。途中にノードがあれば横によけて通す
(function (root) {
  const E = typeof require === 'function' ? require('./engine.js') : root.NODE_ENGINE;
  const { defOf, pinOf } = E;
  const GAP = 38; // 上下のノードのすきま（線が見える高さ）
  const INDENT = 22; // くりかえし・ブランチの中を右へずらす幅
  const ROW = 260; // 計算ノードを横に並べる幅。こえたら次の段へ
  const LEFT = 40;
  const TOP = 30;

  // opt は回路図の見た目（circuit.js）用。side は左右の列のあいだ、between は横に並ぶ計算ノードのあいだ
  function layout(graph, size, functions = graph.functions, opt = {}) {
    const { gap = GAP, indent: step = INDENT, row: wide = ROW, side = 26, between = 14 } = opt;
    const byId = {};
    for (const n of graph.nodes) byId[n.id] = n;
    const def = (id) => defOf(byId[id], functions);
    const next = {}; // 実行の行き先 "id.pin" → id
    const src = {}; // データの元 "id.pin" → id
    for (const l of graph.links) {
      const a = byId[l.from[0]];
      if (!a || !byId[l.to[0]]) continue;
      const p = pinOf(a, 'out', l.from[1], functions);
      if (!p) continue;
      if (p.kind === 'exec') next[l.from.join('.')] = l.to[0];
      else src[l.to.join('.')] = l.from[0];
    }
    const pure = (id) => !!def(id).pure;
    const execOuts = (id) => def(id).outs.filter((p) => p.kind === 'exec').map((p) => next[`${id}.${p.name}`]).filter(Boolean);
    const sources = (id) => def(id).ins.filter((p) => p.kind !== 'exec').map((p) => src[`${id}.${p.name}`]).filter(Boolean);

    // 実行ノードを上から順に。order = [{ id, indent }]
    const order = [];
    const seen = new Set();
    function reach(id, stop) {
      const out = [];
      const q = [id];
      while (q.length) {
        const k = q.shift();
        if (!k || out.includes(k) || seen.has(k) || stop.has(k)) continue;
        out.push(k);
        q.push(...execOuts(k));
      }
      return out;
    }
    function visit(id, indent, stop) {
      while (id && !seen.has(id) && !stop.has(id)) {
        seen.add(id);
        order.push({ id, indent });
        const n = byId[id];
        const to = (pin) => next[`${id}.${pin}`];
        if (n.type === 'while' || n.type === 'forloop') {
          visit(to('body'), indent + 1, to('done') ? new Set([...stop, to('done')]) : stop);
          id = to('done');
        } else if (n.type === 'branch') {
          // 「はい」と「いいえ」が合流するノードは、両方のあとに置く
          const no = to('no') ? reach(to('no'), stop) : [];
          const join = to('yes') ? reach(to('yes'), stop).find((k) => no.includes(k)) : undefined;
          const s = join ? new Set([...stop, join]) : stop;
          visit(to('yes'), indent + 1, s);
          visit(to('no'), indent + 1, s);
          id = join;
        } else id = execOuts(id)[0];
      }
    }
    const start = graph.nodes.find((n) => n.type === 'start' || (n.type === 'entry' && !pure(n.id)));
    if (start) visit(start.id, 0, new Set());
    // どこからもつながっていないノードは、そのあとに。つながりの先頭から順に見る
    const hasIn = new Set(Object.values(next));
    const rest = graph.nodes.filter((n) => !pure(n.id));
    for (const n of rest) if (!hasIn.has(n.id)) visit(n.id, 0, new Set());
    for (const n of rest) visit(n.id, 0, new Set());

    const pos = {};
    const dataX = LEFT + side + Math.max(0, ...order.map((o) => o.indent * step + size(o.id).w));
    let execY = TOP;
    let dataY = TOP;
    const bottom = (id) => (pos[id] ? pos[id].y + size(id).h + gap : 0);

    // 使う側から計算ノードをさかのぼり、段（深さ）ごとに横に並べる
    function placeData(roots) {
      const level = {};
      const ids = [];
      const walk = (id, trail) => {
        if (!id || !pure(id) || pos[id] || trail.includes(id)) return -1;
        const lv = 1 + Math.max(-1, ...sources(id).map((s) => walk(s, [...trail, id])));
        if (level[id] === undefined) ids.push(id);
        level[id] = Math.max(level[id] || 0, lv);
        return level[id];
      };
      roots.forEach((r) => walk(r, []));
      for (let lv = 0; ids.some((id) => level[id] >= lv); lv++) {
        const row = ids.filter((id) => level[id] === lv);
        if (!row.length) continue;
        let y = Math.max(dataY, ...row.flatMap((id) => sources(id).map(bottom)));
        let x = dataX;
        let h = 0;
        for (const id of row) {
          if (x > dataX && x + size(id).w > dataX + wide) { x = dataX; y += h + gap; h = 0; }
          pos[id] = { x, y };
          x += size(id).w + between;
          h = Math.max(h, size(id).h);
        }
        dataY = y + h + gap;
      }
    }
    for (const o of order) {
      placeData(sources(o.id));
      const y = Math.max(execY, ...sources(o.id).filter(pure).map(bottom));
      pos[o.id] = { x: LEFT + o.indent * step, y };
      execY = y + size(o.id).h + gap;
    }
    // どこにも使われていない計算ノード
    for (const n of graph.nodes) if (!pos[n.id]) placeData([n.id]);
    for (const id in pos) pos[id] = { x: Math.round(pos[id].x), y: Math.round(pos[id].y) };
    return pos;
  }

  // ───── 線の通り道 ─────
  const curve = (a, b) => {
    const d = Math.min(90, Math.max(18, Math.abs(b.y - a.y) * 0.5));
    return `M${a.x},${a.y} C${a.x},${a.y + d} ${b.x},${b.y - d} ${b.x},${b.y}`;
  };
  // 角を丸めた折れ線
  function poly(ps) {
    let d = `M${ps[0].x},${ps[0].y}`;
    for (let i = 1; i < ps.length - 1; i++) {
      const [p, c, q] = [ps[i - 1], ps[i], ps[i + 1]];
      const l1 = Math.hypot(c.x - p.x, c.y - p.y);
      const l2 = Math.hypot(q.x - c.x, q.y - c.y);
      const r = Math.min(9, l1 / 2, l2 / 2);
      if (r < 0.5) { d += ` L${c.x},${c.y}`; continue; }
      d += ` L${c.x - ((c.x - p.x) / l1) * r},${c.y - ((c.y - p.y) / l1) * r} Q${c.x},${c.y} ${c.x + ((q.x - c.x) / l2) * r},${c.y + ((q.y - c.y) / l2) * r}`;
    }
    const e = ps[ps.length - 1];
    return `${d} L${e.x},${e.y}`;
  }
  const inside = (x, y, r, m) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
  const crosses = (x1, y1, x2, y2, r, m) => Math.max(x1, x2) > r.x - m && Math.min(x1, x2) < r.x + r.w + m && Math.max(y1, y2) > r.y - m && Math.min(y1, y2) < r.y + r.h + m;

  // a, b: { x, y, id, kind } ピンの中心。rects: { id: { x, y, w, h } }。used: 先に引いた縦の通り道
  function route(a, b, rects, used) {
    const ra = rects[a.id];
    const rb = rects[b.id];
    const all = Object.values(rects);
    if (b.y > a.y + 10) {
      const d = Math.min(90, Math.max(18, Math.abs(b.y - a.y) * 0.5));
      const others = all.filter((r) => r !== ra && r !== rb);
      let hit = false;
      for (let t = 0.04; t < 1 && !hit; t += 0.04) {
        const u = 1 - t;
        const x = u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x;
        const y = u * u * u * a.y + 3 * u * u * t * (a.y + d) + 3 * u * t * t * (b.y - d) + t * t * t * b.y;
        hit = others.some((r) => inside(x, y, r, 2));
      }
      if (!hit) return curve(a, b);
    }
    const lead = a.kind === 'exec' ? 10 : 17;
    const y1 = ra.y + ra.h + lead;
    const y2 = rb.y - lead;
    const xs = [];
    for (const r of all) for (const m of [11, 19, 27]) xs.push(r.x - m, r.x + r.w + m);
    xs.push(a.x, b.x);
    let best = null;
    for (const x of xs) {
      let cost = Math.abs(x - a.x) + Math.abs(x - b.x);
      // 「終わったら」「いいえ」の線を、同じノードの1本目の線に重ねない
      if (a.kind === 'exec' && a.x > ra.x + 34 && x > ra.x + 6 && x < ra.x + 28) cost += 400;
      for (const r of all) {
        if (crosses(x, y1, x, y2, r, 4)) cost += 2000;
        if (crosses(a.x, y1, x, y1, r, 1)) cost += 1200;
        if (crosses(x, y2, b.x, y2, r, 1)) cost += 1200;
      }
      for (const u of used) {
        if (Math.abs(u.x - x) < 6 && Math.max(y1, y2) > u.y1 && Math.min(y1, y2) < u.y2) cost += 300;
      }
      if (!best || cost < best.cost) best = { x, cost };
    }
    used.push({ x: best.x, y1: Math.min(y1, y2), y2: Math.max(y1, y2) });
    return poly([a, { x: a.x, y: y1 }, { x: best.x, y: y1 }, { x: best.x, y: y2 }, { x: b.x, y: y2 }, b]);
  }

  const api = { layout, route, curve };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_VERTICAL = api;
})(typeof window !== 'undefined' ? window : globalThis);
