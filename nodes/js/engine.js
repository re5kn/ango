// ノード版の実行エンジン（画面とは独立。node のテストからも使う）
// グラフ = { nodes: [{ id, type, x, y, var?, vals? }], links: [{ from: [nodeId, pin], to: [nodeId, pin] }] }
//   実行ピン（白）は「出力 → 入力」、データピンも「出力 → 入力」。
//   実行の出力ピンからは1本だけ、データの入力ピンには1本だけ線がつながる。
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const MAX_STEPS = 5000;
  const MAX_TICKS = 50000;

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
    send: { title: '書きこむ', cat: 'post', ins: [X('in'), N('value', '値')], outs: [X('then')], help: '値を送る手紙の次のマスに書く' },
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
    not: { title: 'でない', sym: 'NOT', cat: 'logic', pure: true, compact: true, ins: [B('a')], outs: [B('out')] },
    empty: { title: '全部読んだ？', cat: 'post', pure: true, ins: [], outs: [B('out', '')], help: '届いた手紙に読むものが残っていなければ「はい」' },
    list: { title: '換字表', cat: 'var', pure: true, ins: [N('index', '番号')], outs: [N('value', '')], help: '換字表の その番号の文字' },
  };

  const pinDef = (type, side, name) => {
    const d = DEFS[type];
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

  // 数えるノード：「仕事はじめ」以外ぜんぶ
  function countNodes(graph) {
    return graph.nodes.filter((n) => n.type !== 'start').length;
  }

  class RunError extends Error {
    constructor(msg, id) {
      super(msg);
      this.id = id;
    }
  }
  class Finish {}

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
      out: {}, // 実行したノードの出力ピンの値  "id.pin" → 値
      steps: 0,
      ticks: 0,
      status: 'run',
      message: '',
      errorId: null,
      mode: stage.mode,
    };
  }

  function createRunner(stage, graph, inbox, tiles) {
    const st = createState(stage, inbox, tiles);
    const fmt = fmtFor(stage.mode);
    const byId = {};
    for (const n of graph.nodes) byId[n.id] = n;
    const execNext = {}; // "id.pin" → 次のノードid（実行線）
    const dataSrc = {}; // "id.pin" → [id, pin]（データ線）
    for (const l of graph.links) {
      const a = byId[l.from[0]];
      const b = byId[l.to[0]];
      if (!a || !b) continue;
      const pd = pinDef(a.type, 'out', l.from[1]);
      if (!pd) continue;
      if (pd.kind === 'exec') execNext[l.from.join('.')] = b.id;
      else dataSrc[l.to.join('.')] = l.from;
    }
    const allowed = new Set(stage.nodes);
    const wrap = (v) => (st.mode === 'letter' ? mod(v, 26) : v);
    const title = (n) => {
      const d = DEFS[n.type];
      return d.hasVar ? `${d.title ? d.title + ' ' : ''}${n.var}` : d.title;
    };

    function tick(n, counts) {
      st.ticks++;
      if (counts) st.steps++;
      if (st.steps > MAX_STEPS) throw new RunError(`${MAX_STEPS}手をこえました。終わらないループになっていませんか？`, n.id);
      if (st.ticks > MAX_TICKS) throw new RunError('何もしないループがずっと回っています。', n.id);
    }
    function checkBig(v, n) {
      if (Math.abs(v) > 999999999) throw new RunError('数が大きくなりすぎました。こまめに「あまり」をとろう。', n.id);
      return v;
    }
    function num(v, n) {
      if (typeof v === 'boolean') throw new RunError(`「${title(n)}」の数のピンに、はい/いいえ がつながっています。`, n.id);
      return v;
    }
    function bool(v) {
      return typeof v === 'boolean' ? v : v !== 0;
    }
    function varOf(n) {
      if (!(n.var in st.vars)) throw new RunError(`変数「${n.var}」はこのステージにありません。`, n.id);
      return n.var;
    }

    // 入力ピンの値。線がなければノードに書いた数（vals）
    function input(n, pin, depth = 0) {
      const src = dataSrc[`${n.id}.${pin}`];
      if (!src) {
        const pd = pinDef(n.type, 'in', pin);
        if (pd.kind === 'bool') throw new RunError(`「${title(n)}」の「${pd.label || '条件'}」ピンに何もつながっていません。`, n.id);
        const v = n.vals && n.vals[pin] !== undefined ? Number(n.vals[pin]) : pd.def;
        return Number.isFinite(v) ? v : 0;
      }
      return output(byId[src[0]], src[1], depth + 1);
    }

    // 出力ピンの値。計算ノードはその場で計算、実行ノードは最後に実行したときの値
    function output(n, pin, depth) {
      if (depth > 200) throw new RunError('データの線が輪になっています。', n.id);
      const d = DEFS[n.type];
      if (!allowed.has(n.type)) throw new RunError(`「${title(n)}」はこのステージでは使えません。`, n.id);
      let v;
      if (!d.pure) {
        const key = `${n.id}.${pin}`;
        if (!(key in st.out)) throw new RunError(`「${title(n)}」はまだ実行されていないので、その値は使えません。`, n.id);
        return st.out[key];
      }
      const A = () => num(input(n, 'a', depth), n);
      const Bv = () => num(input(n, 'b', depth), n);
      switch (n.type) {
        case 'get': v = st.vars[varOf(n)]; break;
        case 'add': v = checkBig(wrap(A() + Bv()), n); break;
        case 'sub': v = checkBig(wrap(A() - Bv()), n); break;
        case 'mul': v = checkBig(A() * Bv(), n); break;
        case 'mod': {
          const a = A();
          const m = Bv();
          if (m === 0) throw new RunError('0で割ったあまりは求められません。', n.id);
          v = mod(a, m);
          break;
        }
        case 'xor': v = A() ^ Bv(); break;
        case 'eq': v = A() === Bv(); break;
        case 'lt': v = A() < Bv(); break;
        case 'gt': v = A() > Bv(); break;
        case 'not': v = !bool(input(n, 'a', depth)); break;
        case 'empty': v = st.inbox.length === 0; break;
        case 'list': {
          if (!st.list) throw new RunError('このステージには換字表がありません。', n.id);
          const i = num(input(n, 'index', depth), n);
          if (i < 0 || i >= st.list.length || i !== Math.floor(i)) throw new RunError(`換字表に ${i} 番はありません（0〜${st.list.length - 1}番）。`, n.id);
          v = st.list[i];
          break;
        }
        default: throw new RunError('計算できないノードです。', n.id);
      }
      st.out[`${n.id}.${pin}`] = v;
      return v;
    }

    // 実行線をたどる。チェーンの終わりに来たら呼び出し元（くりかえし）にもどる
    function* follow(id, pin) {
      let next = execNext[`${id}.${pin}`];
      let from = [id, pin];
      while (next) {
        const n = byId[next];
        const outPin = yield* run(n, from);
        if (!outPin) return;
        from = [n.id, outPin];
        next = execNext[`${n.id}.${outPin}`];
      }
    }

    function* run(n, from) {
      if (!allowed.has(n.type)) throw new RunError(`「${title(n)}」はこのステージでは使えません。`, n.id);
      const ev = (kind, extra) => Object.assign({ kind, id: n.id, from }, extra);
      switch (n.type) {
        case 'take': {
          tick(n, true);
          if (st.inbox.length === 0) {
            yield ev('empty');
            throw new Finish();
          }
          const v = st.inbox.shift();
          st.out[`${n.id}.value`] = v;
          yield ev('take', { value: v });
          return 'then';
        }
        case 'send': {
          tick(n, true);
          const v = num(input(n, 'value'), n);
          const want = st.expected[st.outbox.length];
          if (want === undefined) throw new RunError(`もう送るものはないのに「${fmt(v)}」を送ろうとしました。`, n.id);
          if (want !== v) {
            const e = new RunError(`${st.outbox.length + 1}個目は「${fmt(want)}」を送るはずが「${fmt(v)}」を送ろうとしました。`, n.id);
            e.wrong = v;
            throw e;
          }
          st.outbox.push(v);
          yield ev('send', { value: v });
          return 'then';
        }
        case 'set': {
          tick(n, true);
          const name = varOf(n);
          const v = checkBig(num(input(n, 'value'), n), n);
          st.vars[name] = v;
          st.out[`${n.id}.value`] = v;
          yield ev('set', { name, value: v });
          return 'then';
        }
        case 'while': {
          for (;;) {
            tick(n, false);
            const c = bool(input(n, 'cond'));
            yield ev('branch', { value: c });
            if (!c) return 'done';
            yield* follow(n.id, 'body');
          }
        }
        case 'forloop': {
          tick(n, true);
          const c = Math.round(num(input(n, 'count'), n));
          yield ev('loop');
          for (let i = 0; i < c; i++) {
            if (i > 0) tick(n, false);
            st.out[`${n.id}.index`] = i + 1;
            yield* follow(n.id, 'body');
          }
          return 'done';
        }
        case 'branch': {
          tick(n, true);
          const c = bool(input(n, 'cond'));
          yield ev('branch', { value: c });
          return c ? 'yes' : 'no';
        }
        case 'start':
          throw new RunError('「仕事はじめ」は2つ目から先へつなげません。', n.id);
        default:
          throw new RunError(`「${title(n)}」は計算のノードなので、白い実行線ではつなげません。`, n.id);
      }
    }

    const start = graph.nodes.find((n) => n.type === 'start');
    let gen = null;
    if (!start) {
      st.status = 'error';
      st.message = '「仕事はじめ」ノードがありません。';
    } else gen = follow(start.id, 'then');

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
          return { kind: 'error', message: e.message, id: e.id, wrong: e.wrong };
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

  // 古い記録の「ずっとくりかえす」を「While Loop ＋ 全部読んだ？ ＋ NOT」に置きかえる
  function migrate(graph) {
    const g = JSON.parse(JSON.stringify(graph));
    const ids = new Set(g.nodes.map((n) => n.id));
    const newId = () => { let k = 1; while (ids.has('m' + k)) k++; ids.add('m' + k); return 'm' + k; };
    for (const n of g.nodes.slice()) {
      if (n.type !== 'loop') continue;
      n.type = 'while';
      const e = { id: newId(), type: 'empty', x: n.x - 10, y: n.y + 110 };
      const no = { id: newId(), type: 'not', x: n.x - 10, y: n.y + 160 };
      g.nodes.push(e, no);
      g.links.push({ from: [e.id, 'out'], to: [no.id, 'a'] }, { from: [no.id, 'out'], to: [n.id, 'cond'] });
    }
    g.nodes = g.nodes.filter((n) => DEFS[n.type]);
    const ok = new Set(g.nodes.map((n) => n.id));
    g.links = g.links.filter((l) => ok.has(l.from[0]) && ok.has(l.to[0]));
    return g;
  }

  const api = { migrate, DEFS, pinDef, makeStage, genCase, baseTiles, createRunner, runFast, countNodes, fmtFor, LETTERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NODE_ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
