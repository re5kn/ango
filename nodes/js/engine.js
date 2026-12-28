// ノード版の実行エンジン（画面とは独立。node のテストからも使う）
// グラフ = { nodes: [{ id, type, x, y, var?, vals? }], links: [{ from: [nodeId, pin], to: [nodeId, pin] }] }
//   実行ピン（白）は「出力 → 入力」、データピンも「出力 → 入力」。
//   実行の出力ピンからは1本だけ、データの入力ピンには1本だけ線がつながる。
// 関数 = グラフの functions: [{ id, name, pure, ins: [{ id, name, kind }], outs: [同じ], nodes, links }]
//   call（呼び出し）・entry（入口）・ret（結果を返す）のノードは fn に関数の id を持ち、ピンは関数の ins / outs で決まる。
//   動きは「呼び出したところに中身を広げた」のと同じ。pure は実行線のない、計算だけの関数。
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const MAX_STEPS = 5000;
  const MAX_TICKS = 50000;
  const MAX_CALLS = 100; // 関数の中の関数の中の…の深さ

  // ───── ノードの種類 ─────
  // pin: { name, kind: 'exec' | 'num' | 'bool', label, def }
  const X = (name, label = '') => ({ name, kind: 'exec', label });
  const N = (name, label = '', def = 0) => ({ name, kind: 'num', label, def });
  const B = (name, label = '') => ({ name, kind: 'bool', label });
  const bin = (title, sym, out = 'num') => ({
    title, sym, cat: out === 'bool' ? 'logic' : 'math', pure: true, compact: true,
    ins: [N('a'), N('b')], outs: [out === 'bool' ? B('out') : N('out')],
  });

  const DEFS = {
    start: { title: '仕事はじめ', cat: 'event', ins: [], outs: [X('then')], help: 'ここから実行がはじまる' },
    take: { title: '1つ読みとる', cat: 'post', ins: [X('in')], outs: [X('then'), N('value', '値')], help: '届いた手紙から次の1つを読む。もう読むものがなければ仕事おわり' },
    send: { title: '打ちこむ', cat: 'post', ins: [X('in'), N('value', '値')], outs: [X('then')], help: '値を送る手紙の次の場所に打つ' },
    set: { title: 'セット', cat: 'var', hasVar: true, ins: [X('in'), N('value', '値')], outs: [X('then'), N('value', '')], help: '変数に値を入れる' },
    get: { title: '', cat: 'var', hasVar: true, pure: true, compact: true, ins: [], outs: [N('value', '')], help: '変数の値を取り出す' },
    while: {
      title: 'While Loop', cat: 'flow', ins: [X('in'), B('cond', '条件')],
      outs: [X('body', 'くりかえす'), X('done', '終わったら')],
      help: '条件が はい のあいだ「くりかえす」の先を実行し、いいえ になったら「終わったら」へ進む',
    },
    forloop: {
      title: '回数くりかえし', cat: 'flow', ins: [X('in'), N('count', '回数', 1)],
      outs: [X('body', 'くりかえす'), N('index', '何回目'), X('done', '終わったら')],
      help: '「くりかえす」の先を決まった回数だけ実行してから「終わったら」へ進む',
    },
    branch: { title: 'ブランチ', cat: 'flow', ins: [X('in'), B('cond', '条件')], outs: [X('yes', 'はい'), X('no', 'いいえ')], help: '条件で行き先を分ける' },
    add: bin('たす', '+'),
    sub: bin('ひく', '−'),
    mul: bin('かける', '×'),
    mod: bin('あまり', 'mod'),
    xor: bin('XOR', 'XOR'),
    eq: bin('等しい', '=', 'bool'),
    lt: bin('より小さい', '<', 'bool'),
    gt: bin('より大きい', '>', 'bool'),
    // legacy：前の版の記録を動かすためだけに残す。新しくは置けない（migrate.js）
    not: { title: 'でない', sym: 'NOT', legacy: true, cat: 'logic', pure: true, compact: true, ins: [B('a')], outs: [B('out')] },
    more: { title: 'まだ残っている？', cat: 'post', pure: true, ins: [], outs: [B('out', '')], help: '届いた手紙に読むものが残っていれば「はい」' },
    list: { title: '換字表', cat: 'var', pure: true, ins: [N('index', '番号')], outs: [N('value', '')], help: '換字表の その番号の文字' },
  };

  const pinDef = (type, side, name) => {
    const d = DEFS[type];
    return d && (side === 'in' ? d.ins : d.outs).find((p) => p.name === name);
  };

  // 関数のノードも含めた、ノードの形（ピンの一覧など）
  const findFn = (functions, id) => (functions || []).find((f) => f.id === id);
  function defOf(n, functions) {
    if (n.type !== 'call' && n.type !== 'entry' && n.type !== 'ret') return DEFS[n.type];
    const f = findFn(functions, n.fn) || { name: '？', ins: [], outs: [] };
    const pins = (list) => list.map((p) => (p.kind === 'bool' ? B(p.id, p.name) : N(p.id, p.name)));
    const x = (pin) => (f.pure ? [] : [pin]);
    if (n.type === 'entry') return { title: f.name, cat: 'func', pure: !!f.pure, ins: [], outs: [...x(X('then')), ...pins(f.ins)], help: '関数の入口。呼び出した側からの値がここに出てくる' };
    if (n.type === 'ret') return { title: '結果を返す', cat: 'func', ins: [...x(X('in')), ...pins(f.outs)], outs: [], help: '関数を終わって、結果を呼び出した側にわたす' };
    return { title: f.name, cat: 'func', pure: !!f.pure, ins: [...x(X('in')), ...pins(f.ins)], outs: [...x(X('then')), ...pins(f.outs)], help: `関数「${f.name}」を呼び出す。ダブルクリックで中身をひらく` };
  }
  const pinOf = (n, side, name, functions) => {
    const d = defOf(n, functions);
    return d && (side === 'in' ? d.ins : d.outs).find((p) => p.name === name);
  };

  const fmtFor = (mode) => (v) => {
    if (typeof v === 'boolean') return v ? 'はい' : 'いいえ';
    if (mode === 'letter' && v >= 0 && v < 26) return LETTERS[v];
    return String(v);
  };

  function makeStage(level, conf) {
    return Object.assign({}, level, conf, { base: level });
  }
  function genCase(stage) {
    const g = stage.gen();
    return Array.isArray(g) ? { inbox: g, tiles: null } : g;
  }
  function baseTiles(stage) {
    return stage.tiles.map((t) => (t.v === undefined ? null : t.v));
  }

  // 数えるノード：「仕事はじめ」と、関数の入口・結果・呼び出し以外ぜんぶ。関数の中身は1回だけ数える
  // （関数にまとめただけでは数が変わらず、同じ関数を使いまわすと減る）
  const FREE = ['start', 'entry', 'ret', 'call'];
  function countNodes(graph) {
    const nodes = [graph, ...(graph.functions || [])].flatMap((g) => g.nodes).filter((n) => !FREE.includes(n.type));
    // 「まとめる」でできた写し（copy）は、もとのノードがどこかに残っているあいだは数えない
    const key = (n) => JSON.stringify([n.type, n.var, n.vals]);
    const originals = new Set(nodes.filter((n) => !n.copy).map(key));
    return nodes.filter((n) => !n.copy || !originals.has(key(n))).length;
  }

  class RunError extends Error {
    constructor(msg, id) {
      super(msg);
      this.id = id;
      this.fn = null; // 関数の中なら、その関数の id
      this.path = '';
    }
  }
  class Finish {}
  // 「結果を返す」で関数を終わる合図
  class Return {
    constructor(frame) { this.frame = frame; }
  }
  // 関数にわたす値が求められなかった印。その値を実際に使ったときに、はじめて間違いにする
  class Deferred {
    constructor(error) { this.error = error; }
  }

  function createState(stage, inbox, tiles) {
    const t = tiles || baseTiles(stage);
    const vars = {};
    for (const v of stage.vars) {
      const init = v.tile !== undefined ? t[v.tile] : v.v;
      vars[v.name] = init === null || init === undefined ? 0 : init;
    }
    return {
      vars,
      list: stage.list ? stage.list.values.slice() : null,
      inbox: inbox.slice(),
      outbox: [],
      expected: stage.solve(inbox, t),
      out: {}, // 実行したノードの出力ピンの値  "id.pin" → 値。関数の中は前に呼び出しノードの道すじ "n5/" がつく
      paths: {}, // 関数の id → 最後に呼ばれたときの道すじ
      steps: 0,
      ticks: 0,
      status: 'run',
      message: '',
      errorId: null,
      errorAt: null, // { fn, path, id }
      mode: stage.mode,
    };
  }

  function createRunner(stage, graph, inbox, tiles) {
    const st = createState(stage, inbox, tiles);
    const fmt = fmtFor(stage.mode);
    const functions = graph.functions || [];
    const def = (n) => defOf(n, functions);
    // グラフ（関数）ごとの、線の行き先の表
    const tables = new Map();
    function table(g) {
      if (tables.has(g)) return tables.get(g);
      const t = { byId: {}, execNext: {}, dataSrc: {} };
      for (const n of g.nodes) t.byId[n.id] = n;
      for (const l of g.links) {
        const a = t.byId[l.from[0]];
        const b = t.byId[l.to[0]];
        if (!a || !b) continue;
        const pd = pinOf(a, 'out', l.from[1], functions);
        if (!pd) continue;
        if (pd.kind === 'exec') t.execNext[l.from.join('.')] = b.id; // "id.pin" → 次のノードid（実行線）
        else t.dataSrc[l.to.join('.')] = l.from; // "id.pin" → [id, pin]（データ線）
      }
      tables.set(g, t);
      return t;
    }
    // フレーム：いま実行しているグラフと、そこまでの道すじ
    const top = { t: table(graph), fn: null, path: '', parent: null, call: null, depth: 0 };
    function enter(f, n, from) {
      const fn = findFn(functions, n.fn);
      if (!fn) throw fault('この関数はもうありません。', f, n);
      if (f.depth >= MAX_CALLS) throw fault(`関数「${fn.name}」の呼び出しが深くなりすぎました。自分自身をずっと呼びつづけていませんか？`, f, n);
      const path = `${f.path}${n.id}/`;
      st.paths[fn.id] = path;
      return { t: table(fn), fn, path, parent: f, call: n, from, depth: f.depth + 1 };
    }
    function fault(msg, f, n) {
      const e = new RunError(msg, n.id);
      e.fn = f.fn && f.fn.id;
      e.path = f.path;
      return e;
    }
    const defer = (get) => {
      try { return get(); } catch (e) {
        if (e instanceof RunError) return new Deferred(e);
        throw e;
      }
    };
    const allowed = new Set(stage.nodes);
    const usable = (n) => allowed.has(n.type) || n.type === 'call' || n.type === 'entry' || n.type === 'ret' || !!DEFS[n.type].legacy;
    const wrap = (v) => (st.mode === 'letter' ? mod(v, 26) : v);
    const title = (n) => {
      const d = def(n);
      return d.hasVar ? `${d.title ? d.title + ' ' : ''}${n.var}` : d.title;
    };

    function tick(f, n, counts) {
      st.ticks++;
      if (counts) st.steps++;
      if (st.steps > MAX_STEPS) throw fault(`${MAX_STEPS}手をこえました。終わらないループになっていませんか？`, f, n);
      if (st.ticks > MAX_TICKS) throw fault('何もしないループがずっと回っています。', f, n);
    }
    function checkBig(v, f, n) {
      if (Math.abs(v) > 999999999) throw fault('数が大きくなりすぎました。こまめに「あまり」をとろう。', f, n);
      return v;
    }
    function num(v, f, n) {
      if (typeof v === 'boolean') throw fault(`「${title(n)}」の数のピンに、はい/いいえ がつながっています。`, f, n);
      return v;
    }
    function bool(v) {
      return typeof v === 'boolean' ? v : v !== 0;
    }
    function varOf(f, n) {
      if (!(n.var in st.vars)) throw fault(`変数「${n.var}」はこのステージにありません。`, f, n);
      return n.var;
    }

    // 入力ピンの値。線がなければノードに書いた数（vals）
    function input(f, n, pin, depth = 0) {
      const src = f.t.dataSrc[`${n.id}.${pin}`];
      if (!src) {
        const pd = pinOf(n, 'in', pin, functions);
        if (pd.kind === 'bool') throw fault(`「${title(n)}」の「${pd.label || '条件'}」ピンに何もつながっていません。`, f, n);
        const v = n.vals && n.vals[pin] !== undefined ? Number(n.vals[pin]) : pd.def;
        return Number.isFinite(v) ? v : 0;
      }
      return output(f, f.t.byId[src[0]], src[1], depth + 1);
    }

    // 出力ピンの値。計算ノードはその場で計算、実行ノードは最後に実行したときの値
    function output(f, n, pin, depth) {
      if (depth > 1000) throw fault('データの線が輪になっています。', f, n);
      const d = def(n);
      if (!usable(n)) throw fault(`「${title(n)}」はこのステージでは使えません。`, f, n);
      let v;
      if (!d.pure) {
        const key = `${f.path}${n.id}.${pin}`;
        if (!(key in st.out)) throw fault(`「${title(n)}」はまだ実行されていないので、その値は使えません。`, f, n);
        if (st.out[key] instanceof Deferred) throw st.out[key].error;
        return st.out[key];
      }
      const A = () => num(input(f, n, 'a', depth), f, n);
      const Bv = () => num(input(f, n, 'b', depth), f, n);
      switch (n.type) {
        case 'get': v = st.vars[varOf(f, n)]; break;
        case 'add': v = checkBig(wrap(A() + Bv()), f, n); break;
        case 'sub': v = checkBig(wrap(A() - Bv()), f, n); break;
        case 'mul': v = checkBig(A() * Bv(), f, n); break;
        case 'mod': {
          const a = A();
          const m = Bv();
          if (m === 0) throw fault('0で割ったあまりは求められません。', f, n);
          v = mod(a, m);
          break;
        }
        case 'xor': v = A() ^ Bv(); break;
        case 'eq': v = A() === Bv(); break;
        case 'lt': v = A() < Bv(); break;
        case 'gt': v = A() > Bv(); break;
        case 'not': v = !bool(input(f, n, 'a', depth)); break;
        case 'more': v = st.inbox.length > 0; break;
        case 'list': {
          if (!st.list) throw fault('このステージには換字表がありません。', f, n);
          const i = num(input(f, n, 'index', depth), f, n);
          if (i < 0 || i >= st.list.length || i !== Math.floor(i)) throw fault(`換字表に ${i} 番はありません（0〜${st.list.length - 1}番）。`, f, n);
          v = st.list[i];
          break;
        }
        case 'call': { // 計算だけの関数：「結果を返す」の入力をその場で求める
          const c = enter(f, n);
          const ret = c.fn.nodes.find((k) => k.type === 'ret');
          if (!ret) throw fault('この関数には「結果を返す」がありません。', f, n);
          v = input(c, ret, pin, depth + 1);
          break;
        }
        case 'entry': v = input(f.parent, f.call, pin, depth + 1); break;
        default: throw fault('計算できないノードです。', f, n);
      }
      st.out[`${f.path}${n.id}.${pin}`] = v;
      return v;
    }

    // 今いるノードから外側の呼び出しへ：[{ fn, path, id, from }]
    function stackOf(f, n, from) {
      const list = [];
      for (let id = n.id; f; id = f.call && f.call.id, from = f.from, f = f.parent) list.push({ fn: f.fn && f.fn.id, path: f.path, id, from: from || null });
      return list;
    }

    // 実行線をたどる。チェーンの終わりに来たら呼び出し元（くりかえし）にもどる
    function* follow(f, id, pin) {
      let next = f.t.execNext[`${id}.${pin}`];
      let from = [id, pin];
      while (next) {
        const n = f.t.byId[next];
        const outPin = yield* run(f, n, from);
        if (!outPin) return;
        from = [n.id, outPin];
        next = f.t.execNext[`${n.id}.${outPin}`];
      }
    }

    function* run(f, n, from) {
      if (!usable(n)) throw fault(`「${title(n)}」はこのステージでは使えません。`, f, n);
      const ev = (kind, extra) => Object.assign({ kind, id: n.id, from, stack: stackOf(f, n, from) }, extra);
      switch (n.type) {
        case 'take': {
          tick(f, n, true);
          if (st.inbox.length === 0) {
            yield ev('empty');
            throw new Finish();
          }
          const v = st.inbox.shift();
          st.out[`${f.path}${n.id}.value`] = v;
          yield ev('take', { value: v });
          return 'then';
        }
        case 'send': {
          tick(f, n, true);
          const v = num(input(f, n, 'value'), f, n);
          const want = st.expected[st.outbox.length];
          if (want === undefined) throw fault(`もう送るものはないのに「${fmt(v)}」を送ろうとしました。`, f, n);
          if (want !== v) {
            const e = fault(`${st.outbox.length + 1}個目は「${fmt(want)}」を送るはずが「${fmt(v)}」を送ろうとしました。`, f, n);
            e.wrong = v;
            throw e;
          }
          st.outbox.push(v);
          yield ev('send', { value: v });
          return 'then';
        }
        case 'set': {
          tick(f, n, true);
          const name = varOf(f, n);
          const v = checkBig(num(input(f, n, 'value'), f, n), f, n);
          st.vars[name] = v;
          st.out[`${f.path}${n.id}.value`] = v;
          yield ev('set', { name, value: v });
          return 'then';
        }
        case 'while': {
          for (;;) {
            tick(f, n, false);
            const c = bool(input(f, n, 'cond'));
            yield ev('branch', { value: c });
            if (!c) return 'done';
            yield* follow(f, n.id, 'body');
          }
        }
        case 'forloop': {
          tick(f, n, true);
          const c = Math.round(num(input(f, n, 'count'), f, n));
          yield ev('loop');
          for (let i = 0; i < c; i++) {
            if (i > 0) tick(f, n, false);
            st.out[`${f.path}${n.id}.index`] = i + 1;
            yield* follow(f, n.id, 'body');
          }
          return 'done';
        }
        case 'branch': {
          tick(f, n, true);
          const c = bool(input(f, n, 'cond'));
          yield ev('branch', { value: c });
          return c ? 'yes' : 'no';
        }
        case 'call': {
          if (def(n).pure) throw fault(`関数「${title(n)}」は計算だけの関数なので、白い実行線ではつなげません。`, f, n);
          tick(f, n, false);
          const c = enter(f, n, from);
          const args = c.fn.ins.map((p) => [p.id, defer(() => input(f, n, p.id))]);
          yield ev('call');
          const entry = c.fn.nodes.find((k) => k.type === 'entry');
          for (const [id, v] of args) st.out[`${c.path}${entry.id}.${id}`] = v;
          try {
            yield* follow(c, entry.id, 'then');
            // 実行線がとぎれて終わったときは、結果がない
            for (const p of c.fn.outs) st.out[`${f.path}${n.id}.${p.id}`] = new Deferred(fault(`関数「${c.fn.name}」が「結果を返す」まで進まずに終わったので、「${p.name}」の値がありません。`, f, n));
          } catch (e) {
            if (!(e instanceof Return) || e.frame !== c) throw e;
          }
          return 'then';
        }
        case 'ret': {
          const vals = f.fn.outs.map((p) => [p.id, defer(() => input(f, n, p.id))]);
          for (const [id, v] of vals) st.out[`${f.parent.path}${f.call.id}.${id}`] = v;
          throw new Return(f);
        }
        case 'entry':
        case 'start':
          throw fault('「仕事はじめ」は2つ目から先へつなげません。', f, n);
        default:
          throw fault(`「${title(n)}」は計算のノードなので、白い実行線ではつなげません。`, f, n);
      }
    }

    const start = graph.nodes.find((n) => n.type === 'start');
    let gen = null;
    if (!start) {
      st.status = 'error';
      st.message = '「仕事はじめ」ノードがありません。';
    } else gen = follow(top, start.id, 'then');

    function finish() {
      if (st.outbox.length === st.expected.length) {
        st.status = 'win';
        return { kind: 'win' };
      }
      st.status = 'error';
      st.message = `まだ全部送っていません（${st.expected.length}個中 ${st.outbox.length}個）。`;
      return { kind: 'error', message: st.message };
    }
    function next() {
      if (st.status !== 'run') return null;
      try {
        const r = gen.next();
        if (r.done) return finish();
        return r.value;
      } catch (e) {
        if (e instanceof Finish) return finish();
        if (e instanceof RunError) {
          st.status = 'error';
          st.message = e.message;
          st.errorId = e.id;
          st.errorAt = { fn: e.fn, path: e.path, id: e.id };
          return { kind: 'error', message: e.message, id: e.id, at: st.errorAt, wrong: e.wrong };
        }
        throw e;
      }
    }
    return { st, next };
  }

  function runFast(stage, graph, inbox, tiles) {
    const r = createRunner(stage, graph, inbox, tiles);
    while (r.st.status === 'run') r.next();
    return r.st;
  }

  const api = { DEFS, pinDef, defOf, pinOf, findFn, makeStage, genCase, baseTiles, createRunner, runFast, countNodes, fmtFor, LETTERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
