// 関数の編集：作る・設定を変える・消す・選んだノードを関数にまとめる（画面とは独立。node のテストからも使う）
//   prog … グラフ全体 { nodes, links, functions }。どの関数も prog を直接書きかえる
//   fnId … 編集しているグラフ。null なら「イベントグラフ」、文字列なら関数の id
(function (root) {
  const E = typeof require === 'function' ? require('./engine.js') : root.NODE_ENGINE;
  const { defOf, pinOf, findFn } = E;

  const graphs = (prog) => [prog, ...(prog.functions || [])];
  const graphOf = (prog, fnId) => (fnId ? findFn(prog.functions, fnId) : prog);
  const freeId = (used, head) => {
    let k = 1;
    while (used.has(head + k)) k++;
    used.add(head + k);
    return head + k;
  };
  function uniqueName(used, name) {
    if (!used.includes(name)) return name;
    let k = 2;
    while (used.includes(name + k)) k++;
    return name + k;
  }
  function nextName(prog) {
    const used = (prog.functions || []).map((f) => f.name);
    let k = 1;
    while (used.includes('関数' + k)) k++;
    return '関数' + k;
  }

  // なくなったピンや、種類の変わったピンの線を外す
  function prune(prog) {
    for (const g of graphs(prog)) {
      const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
      g.links = g.links.filter((l) => {
        const [a, b] = [byId[l.from[0]], byId[l.to[0]]];
        const p = a && pinOf(a, 'out', l.from[1], prog.functions);
        const q = b && pinOf(b, 'in', l.to[1], prog.functions);
        return !!p && !!q && p.kind === q.kind;
      });
    }
  }

  // spec: { name, pure, ins: [{ id?, name, kind }], outs: [同じ] }。id のないピンには新しい id をつける
  function setPins(f, spec) {
    for (const [side, head] of [['ins', 'i'], ['outs', 'o']]) {
      const used = new Set([...(f[side] || []), ...spec[side]].map((p) => p.id));
      const names = [];
      f[side] = spec[side].map((p) => {
        const name = uniqueName(names, p.name);
        names.push(name);
        return { id: p.id || freeId(used, head), name, kind: p.kind };
      });
    }
  }
  function create(prog, spec) {
    prog.functions = prog.functions || [];
    const id = freeId(new Set(prog.functions.map((f) => f.id)), 'f');
    const f = { id, name: uniqueName(prog.functions.map((k) => k.name), spec.name || nextName(prog)), pure: !!spec.pure };
    setPins(f, spec);
    f.nodes = [{ id: 'in', type: 'entry', fn: id, x: 40, y: 40, vx: 40, vy: 30 }, { id: 'out', type: 'ret', fn: id, x: 460, y: 40, vx: 40, vy: 260 }];
    f.links = f.pure ? [] : [{ from: ['in', 'then'], to: ['out', 'in'] }];
    prog.functions.push(f);
    return f;
  }
  function update(prog, fnId, spec) {
    const f = findFn(prog.functions, fnId);
    f.name = uniqueName(prog.functions.filter((k) => k !== f).map((k) => k.name), spec.name || f.name);
    setPins(f, spec);
    prune(prog);
    return f;
  }
  function countCalls(prog, fnId) {
    return graphs(prog).reduce((k, g) => k + g.nodes.filter((n) => n.type === 'call' && n.fn === fnId).length, 0);
  }
  function remove(prog, fnId) {
    prog.functions = prog.functions.filter((f) => f.id !== fnId);
    for (const g of graphs(prog)) g.nodes = g.nodes.filter((n) => !(n.type === 'call' && n.fn === fnId));
    prune(prog);
  }

  // ───── 何を読み、何を変えるか ─────
  // ノードたちが変えるもの：変数の名前と、'*take'（届いた手紙を読む）。呼び出す関数の中も見る
  function touches(prog, nodes, pick, out = new Set(), seen = new Set()) {
    for (const n of nodes) {
      const k = pick(n);
      if (k) out.add(k);
      if (n.type === 'call' && !seen.has(n.fn)) {
        seen.add(n.fn);
        const f = findFn(prog.functions, n.fn);
        if (f) touches(prog, f.nodes, pick, out, seen);
      }
    }
    return out;
  }
  const writes = (n) => (n.type === 'set' ? n.var : n.type === 'take' ? '*take' : null);
  const reads = (n) => (n.type === 'get' ? n.var : n.type === 'more' ? '*take' : null);

  // ───── 選んだノードを関数にまとめる ─────
  // まとめる前と後で、動きがまったく同じになるようにする。できないときは { error } を返す（prog は変えない）。
  //   実行ノードがなければ「計算だけの関数」、あれば「手順の関数」になる。
  //   計算ノードの値は、いつ計算するかで変わることがある（変数やまだ残っている？を読むとき）。
  //   それで値が変わってしまうノードは、選び方によらず中か外の正しいほうに置き、両方でいるなら写しを作る。
  function collapse(prog, fnId, ids) {
    const g = graphOf(prog, fnId);
    const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const def = (id) => defOf(byId[id], prog.functions);
    const pureNode = (id) => !!def(id).pure && byId[id].type !== 'entry';
    const sel = new Set(ids.filter((id) => byId[id] && !['start', 'entry', 'ret'].includes(byId[id].type)));
    if (!sel.size) return { error: 'まとめるノードを選んでください。' };
    const kindOf = (l) => pinOf(byId[l.from[0]], 'out', l.from[1], prog.functions).kind;
    const execL = g.links.filter((l) => kindOf(l) === 'exec');
    const dataL = g.links.filter((l) => kindOf(l) !== 'exec');
    const sources = (id) => dataL.filter((l) => l.to[0] === id).map((l) => l.from[0]);
    const users = (id) => dataL.filter((l) => l.from[0] === id).map((l) => l.to[0]);
    const execs = [...sel].filter((id) => !pureNode(id));
    const pure = !execs.length;

    // id の計算に使う、計算ノード全部（id も含む）と、もとになる実行ノード
    function origin(id) {
      const calc = new Set();
      const base = new Set();
      const walk = (k) => {
        if (!pureNode(k)) { base.add(k); return; }
        if (calc.has(k)) return;
        calc.add(k);
        sources(k).forEach(walk);
      };
      walk(id);
      return { calc, base };
    }
    const readsAny = (calc, changed) => [...touches(prog, [...calc].map((id) => byId[id]), reads)].some((k) => changed.has(k));

    // 1. 中で計算して外へわたすと値が変わるかもしれないノードは、外に置く
    if (!pure) {
      const changed = touches(prog, graphs(prog).flatMap((k) => k.nodes), writes);
      const safe = (id) => {
        const { calc, base } = origin(id);
        return base.size > 0 && [...base].every((k) => sel.has(k)) && !readsAny(calc, changed);
      };
      for (let again = true; again;) {
        again = false;
        for (const id of sel) {
          if (!pureNode(id) || !users(id).some((u) => !sel.has(u)) || safe(id)) continue;
          sel.delete(id);
          again = true;
        }
      }
    }
    // 2. 外で計算して中へわたすと値が変わるノードは、中へ入れる。外でも使うなら写しを入れる
    const moved = new Set();
    const inside = (id) => sel.has(id) || moved.has(id);
    const changedIn = touches(prog, execs.map((id) => byId[id]), writes);
    for (let again = true; again;) {
      again = false;
      for (const l of dataL) {
        const id = l.from[0];
        if (!inside(l.to[0]) || inside(id) || !pureNode(id)) continue;
        const { calc, base } = origin(id);
        const back = [...calc, ...base].some(inside);
        if (!back && !readsAny(calc, changedIn)) continue;
        moved.add(id);
        again = true;
      }
    }
    const stay = new Set();
    for (let again = true; again;) {
      again = false;
      for (const id of moved) {
        if (stay.has(id) || !users(id).some((u) => !inside(u) || stay.has(u))) continue;
        stay.add(id);
        again = true;
      }
    }

    // 3. 実行線の入口と出口を1つずつに決める
    const next = (id, pin) => (execL.find((l) => l.from[0] === id && l.from[1] === pin) || { to: [null] }).to[0];
    const outPins = (id) => def(id).outs.filter((p) => p.kind === 'exec').map((p) => p.name);
    let first = null;
    let exit = null;
    const ends = []; // 「結果を返す」につなぐピン
    if (!pure) {
      let heads = [...new Set(execL.filter((l) => !inside(l.from[0]) && inside(l.to[0])).map((l) => l.to[0]))];
      if (!heads.length) heads = execs.filter((id) => !execL.some((l) => l.to[0] === id && l.from[0] !== id));
      if (!heads.length) heads = execs.slice(0, 1);
      if (heads.length > 1) return { error: '白い実行線の入口が2つ以上あります。実行線でひとつながりになったノードを選んでください。' };
      [first] = heads;
      const reach = (from, pins) => {
        const seen = new Set();
        const q = [...from];
        while (q.length) {
          const id = q.shift();
          if (!id || !inside(id) || seen.has(id)) continue;
          seen.add(id);
          q.push(...pins(id).map((p) => next(id, p)));
        }
        return seen;
      };
      const all = reach([first], outPins);
      if (execs.some((id) => !all.has(id))) return { error: '白い実行線がつながっていないノードがまざっています。実行線でひとつながりになったノードを選んでください。' };
      const flat = reach([first], (id) => outPins(id).filter((p) => p !== 'body')); // くりかえしの外
      const loop = reach([...all].filter((id) => outPins(id).includes('body')).map((id) => next(id, 'body')), outPins); // くりかえしの中
      const leaves = (id, p) => next(id, p) && !inside(next(id, p));
      if ([...loop].some((id) => outPins(id).some((p) => leaves(id, p))) || [...all].some((id) => leaves(id, 'body'))) {
        return { error: '「くりかえす」の先が、選んだ外まで続いています。くりかえしの中身は、ぜんぶ選ぶか、中身だけを選んでください。' };
      }
      const targets = new Set();
      let stops = false;
      for (const id of flat) {
        for (const p of outPins(id)) {
          if (p === 'body') continue;
          const to = next(id, p);
          if (to && inside(to)) continue;
          ends.push([id, p]);
          if (to) targets.add(to); else stops = true;
        }
      }
      if (targets.size > 1) return { error: '白い実行線の出口が2つ以上あります。分かれた先が1つにもどるところまで選んでください。' };
      if (targets.size && stops) return { error: '外へ続く実行線と、とちゅうで終わる実行線の両方があります。分かれた先をぜんぶ選ぶか、1本の流れだけを選んでください。' };
      if (ends.some(([id]) => loop.has(id))) return { error: 'くりかえしの中と外の両方から来るノードがあるので、まとめられません。' };
      [exit = null] = targets;
    }

    // 4. 線を、関数の中・外・さかい目（引数と結果）に分ける
    prog.functions = prog.functions || [];
    const fid = freeId(new Set(prog.functions.map((f) => f.id)), 'f');
    const used = new Set(g.nodes.map((n) => n.id));
    const call = { id: freeId(used, 'n'), type: 'call', fn: fid };
    const inId = freeId(used, 'in');
    const outId = freeId(used, 'out');
    const copy = Object.fromEntries([...stay].map((id) => [id, freeId(used, 'n')]));
    const into = (id) => copy[id] || id;
    const gone = (id) => inside(id) && !stay.has(id);
    const f = { id: fid, name: nextName(prog), pure, ins: [], outs: [], nodes: [], links: [] };
    const pinFor = (list, map, head, l) => {
      const key = l.from.join('.');
      if (!map[key]) {
        const src = byId[l.from[0]];
        const p = pinOf(src, 'out', l.from[1], prog.functions);
        const base = src.var || p.label || (p.kind === 'bool' ? '条件' : '値');
        map[key] = { id: head + (list.length + 1), name: uniqueName(list.map((k) => k.name), base), kind: p.kind };
        list.push(map[key]);
      }
      return map[key].id;
    };
    const inMap = {};
    const outMap = {};
    const outer = [];
    const keep = (from, to) => {
      if (!outer.some((l) => l.from.join() === from.join() && l.to.join() === to.join())) outer.push({ from, to });
    };
    for (const l of g.links) {
      const exec = kindOf(l) === 'exec';
      const [s, d] = [l.from[0], l.to[0]];
      if (inside(d)) {
        if (inside(s)) f.links.push({ from: [into(s), l.from[1]], to: [into(d), l.to[1]] });
        else if (exec) keep(l.from, [call.id, 'in']);
        else {
          const p = pinFor(f.ins, inMap, 'i', l);
          keep(l.from, [call.id, p]);
          f.links.push({ from: [inId, p], to: [into(d), l.to[1]] });
        }
      }
      if (!gone(d)) {
        if (!gone(s)) keep(l.from, l.to);
        else if (!exec) keep([call.id, pinFor(f.outs, outMap, 'o', l)], l.to);
      }
    }
    if (exit) keep([call.id, 'then'], [exit, 'in']);
    if (!pure) f.links.push({ from: [inId, 'then'], to: [first, 'in'] });
    for (const key in outMap) {
      const [id, pin] = key.split('.');
      f.links.push({ from: [into(id), pin], to: [outId, outMap[key].id] });
    }
    // 使われていない計算ノードをまとめたときは、そのまま結果にする
    if (pure && !f.outs.length) {
      for (const id of sel) {
        if (users(id).length) continue;
        for (const p of def(id).outs) {
          const o = pinFor(f.outs, outMap, 'o', { from: [id, p.name] });
          f.links.push({ from: [id, p.name], to: [outId, o] });
        }
      }
    }
    for (const e of ends) f.links.push({ from: e, to: [outId, 'in'] });

    // 5. ノードを移す。横向きの置き場所はそのまま使い、縦向きは並べなおす
    const body = g.nodes.filter((n) => inside(n.id)).map((n) => Object.assign(JSON.parse(JSON.stringify(n)), { id: into(n.id) }, stay.has(n.id) ? { copy: true } : {}));
    const minOf = (k) => Math.min(...body.map((n) => n[k]));
    const [x0, y0] = [minOf('x'), minOf('y')];
    const entry = { id: inId, type: 'entry', fn: fid };
    const ret = { id: outId, type: 'ret', fn: fid };
    const placed = Number.isFinite(x0) && Number.isFinite(y0);
    if (placed) {
      for (const n of body) { n.x += 270 - x0; n.y += 40 - y0; }
      Object.assign(entry, { x: 40, y: 40 });
      Object.assign(ret, { x: Math.max(...body.map((n) => n.x)) + 230, y: 40 });
    }
    const at = byId[first || [...sel][0]];
    for (const k of ['x', 'y', 'vx', 'vy']) if (Number.isFinite(at[k])) call[k] = at[k];
    for (const n of body) { delete n.vx; delete n.vy; }
    f.nodes = [entry, ...body];
    if (pure || ends.length || f.outs.length) f.nodes.push(ret);
    g.nodes = g.nodes.filter((n) => !gone(n.id));
    g.nodes.push(call);
    g.links = outer;
    prog.functions.push(f);
    return { fn: f, call };
  }

  const api = { graphOf, create, update, remove, prune, collapse, countCalls, nextName };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_FUNCTIONS = api;
})(typeof window !== 'undefined' ? window : globalThis);
