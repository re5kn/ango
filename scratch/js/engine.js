// ブロックのプログラムを実行するエンジン（画面とは独立。node のテストからも使う）
// プログラムは Blockly.serialization.workspaces.save() の JSON をそのまま読む。
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const MAX_STEPS = 5000;
  const MAX_TICKS = 50000;

  const fmtFor = (mode) => (v) => (mode === 'letter' && v >= 0 && v < 26 ? LETTERS[v] : String(v));

  // 元のステージとブロック版の設定を合わせる
  function makeStage(level, conf) {
    return Object.assign({}, level, conf, { base: level });
  }

  // 確認テスト用のケース。level.gen() は配列か { inbox, tiles }
  function genCase(stage) {
    const g = stage.gen();
    return Array.isArray(g) ? { inbox: g, tiles: null } : g;
  }

  function baseTiles(stage) {
    return stage.tiles.map((t) => (t.v === undefined ? null : t.v));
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
      steps: 0,
      ticks: 0,
      status: 'run', // run | win | error
      message: '',
      errorBlock: null,
      mode: stage.mode,
    };
  }

  // ワークスペースJSONから「🏳が押されたとき」の下につながったブロックを取り出す
  function findHat(ws) {
    const tops = (ws && ws.blocks && ws.blocks.blocks) || [];
    return tops.find((b) => b.type === 'when_flag') || null;
  }

  function stackOf(first) {
    const list = [];
    let b = first;
    while (b) {
      list.push(b);
      b = b.next && b.next.block;
    }
    return list;
  }

  // 数えるブロック：帽子ブロックの下にあるもの（白い丸の数字＝シャドウは数えない）
  function countBlocks(hat) {
    if (!hat) return 0;
    let n = 0;
    const walk = (b) => {
      if (!b) return;
      n++;
      for (const k in b.inputs || {}) walk(b.inputs[k].block);
      walk(b.next && b.next.block);
    };
    walk(hat.next && hat.next.block);
    return n;
  }

  class RunError extends Error {
    constructor(msg, block) {
      super(msg);
      this.block = block;
    }
  }

  const NAMES = {
    take: '届いた手紙から1つ読む',
    send: '送る手紙に書く',
    say: '言う',
    var_set: 'にする',
    var_change: 'ずつ変える',
    repeat: '回くりかえす',
    repeat_until: 'まで繰り返す',
    if: 'もし',
    if_else: 'もし',
  };

  // 値ブロックの計算
  function evalInput(st, block, name, stage) {
    const inp = block.inputs && block.inputs[name];
    const b = inp && (inp.block || inp.shadow);
    if (!b) {
      const what = name === 'COND' ? '条件（六角形）' : '値';
      throw new RunError(`「${NAMES[block.type] || 'ブロック'}」の${what}の穴が空いています。`, block);
    }
    return evalBlock(st, b, stage);
  }

  function num(v, block) {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v !== 'number' || Number.isNaN(v)) throw new RunError('数でないものが入っています。', block);
    return v;
  }

  function checkBig(v, block) {
    if (Math.abs(v) > 999999999) throw new RunError('数が大きくなりすぎました。こまめに「割ったあまり」をとろう。', block);
    return v;
  }

  function evalBlock(st, b, stage) {
    const wrap = (v) => (st.mode === 'letter' ? mod(v, 26) : v);
    const A = () => num(evalInput(st, b, 'A', stage), b);
    const B = () => num(evalInput(st, b, 'B', stage), b);
    switch (b.type) {
      case 'num': {
        const v = Number(b.fields && b.fields.NUM);
        return Number.isFinite(v) ? v : 0;
      }
      case 'var_get': {
        const name = b.fields && b.fields.VAR;
        if (!(name in st.vars)) throw new RunError(`変数「${name}」はこのステージにありません。`, b);
        return st.vars[name];
      }
      case 'list_item': {
        if (!st.list) throw new RunError('このステージにはリストがありません。', b);
        const i = num(evalInput(st, b, 'INDEX', stage), b);
        if (i < 0 || i >= st.list.length || i !== Math.floor(i)) {
          throw new RunError(`${stage.list.name}に ${i} 番目はありません（0〜${st.list.length - 1}番）。`, b);
        }
        return st.list[i];
      }
      case 'op_add': return checkBig(wrap(A() + B()), b);
      case 'op_sub': return checkBig(wrap(A() - B()), b);
      case 'op_mul': return checkBig(A() * B(), b);
      case 'op_mod': {
        const a = A();
        const n = B();
        if (n === 0) throw new RunError('0で割ることはできません。', b);
        return mod(a, n);
      }
      case 'op_xor': return A() ^ B();
      case 'op_eq': return A() === B();
      case 'op_lt': return A() < B();
      case 'op_gt': return A() > B();
      case 'op_not': {
        const v = evalInput(st, b, 'A', stage);
        return !v;
      }
      case 'inbox_empty': return st.inbox.length === 0;
      default:
        throw new RunError('このステージでは使えないブロックです。', b);
    }
  }

  function cond(st, b, stage) {
    const v = evalInput(st, b, 'COND', stage);
    return typeof v === 'boolean' ? v : v !== 0;
  }

  class Finish {}

  // 1ブロックずつ進むジェネレーター。アニメーション用に何が起きたかを返す。
  function* runStack(st, first, stage, fmt) {
    let b = first;
    while (b) {
      yield* runBlock(st, b, stage, fmt);
      b = b.next && b.next.block;
    }
  }

  function tick(st, b, counts) {
    st.ticks++;
    if (counts) st.steps++;
    if (st.steps > MAX_STEPS) throw new RunError(`${MAX_STEPS}手をこえました。終わらないループになっていませんか？`, b);
    if (st.ticks > MAX_TICKS) throw new RunError('ずっと何もしないループになっていませんか？', b);
  }

  function* runBlock(st, b, stage, fmt) {
    const sub = (name) => b.inputs && b.inputs[name] && b.inputs[name].block;
    switch (b.type) {
      case 'take': {
        tick(st, b, true);
        const name = b.fields && b.fields.VAR;
        if (!(name in st.vars)) throw new RunError(`変数「${name}」はこのステージにありません。`, b);
        if (st.inbox.length === 0) {
          yield { kind: 'empty', id: b.id };
          throw new Finish();
        }
        const v = st.inbox.shift();
        st.vars[name] = v;
        yield { kind: 'take', id: b.id, name, value: v };
        return;
      }
      case 'send': {
        tick(st, b, true);
        const v = num(evalInput(st, b, 'VALUE', stage), b);
        const want = st.expected[st.outbox.length];
        if (want === undefined) throw new RunError(`もう送るものはないのに「${fmt(v)}」を送ろうとしました。`, b);
        if (want !== v) {
          const e = new RunError(`${st.outbox.length + 1}個目は「${fmt(want)}」を送るはずが「${fmt(v)}」を送ろうとしました。`, b);
          e.wrong = v;
          throw e;
        }
        st.outbox.push(v);
        yield { kind: 'send', id: b.id, value: v };
        return;
      }
      case 'say': {
        tick(st, b, false);
        const v = evalInput(st, b, 'VALUE', stage);
        yield { kind: 'say', id: b.id, text: typeof v === 'boolean' ? (v ? 'はい' : 'いいえ') : fmt(v) };
        return;
      }
      case 'var_set':
      case 'var_change': {
        tick(st, b, true);
        const name = b.fields && b.fields.VAR;
        if (!(name in st.vars)) throw new RunError(`変数「${name}」はこのステージにありません。`, b);
        const v = num(evalInput(st, b, 'VALUE', stage), b);
        let r = b.type === 'var_set' ? v : st.vars[name] + v;
        if (b.type === 'var_change' && st.mode === 'letter') r = mod(r, 26);
        st.vars[name] = checkBig(r, b);
        yield { kind: 'set', id: b.id, name, value: st.vars[name] };
        return;
      }
      case 'forever': {
        for (;;) {
          tick(st, b, false);
          yield { kind: 'loop', id: b.id };
          yield* runStack(st, sub('SUBSTACK'), stage, fmt);
        }
      }
      case 'repeat': {
        tick(st, b, true);
        const n = num(evalInput(st, b, 'TIMES', stage), b);
        yield { kind: 'loop', id: b.id };
        for (let i = 0; i < Math.round(n); i++) {
          if (i > 0) tick(st, b, false);
          yield* runStack(st, sub('SUBSTACK'), stage, fmt);
        }
        return;
      }
      case 'repeat_until': {
        for (;;) {
          tick(st, b, true);
          const c = cond(st, b, stage);
          yield { kind: 'loop', id: b.id };
          if (c) return;
          yield* runStack(st, sub('SUBSTACK'), stage, fmt);
        }
      }
      case 'if':
      case 'if_else': {
        tick(st, b, true);
        const c = cond(st, b, stage);
        yield { kind: 'loop', id: b.id };
        if (c) yield* runStack(st, sub('SUBSTACK'), stage, fmt);
        else if (b.type === 'if_else') yield* runStack(st, sub('SUBSTACK2'), stage, fmt);
        return;
      }
      default:
        throw new RunError('ここには置けないブロックです。', b);
    }
  }

  // 実行を1つにまとめたもの。next() で1ブロックずつ進む
  function createRunner(stage, ws, inbox, tiles) {
    const st = createState(stage, inbox, tiles);
    const fmt = fmtFor(stage.mode);
    const hat = findHat(ws);
    let gen = null;
    if (!hat) {
      st.status = 'error';
      st.message = '「🏳 が押されたとき」ブロックがありません。';
    } else {
      gen = runStack(st, hat.next && hat.next.block, stage, fmt);
    }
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
          st.errorBlock = e.block && e.block.id;
          return { kind: 'error', message: e.message, id: st.errorBlock, wrong: e.wrong };
        }
        throw e;
      }
    }
    return { st, next, hat };
  }

  function runFast(stage, ws, inbox, tiles) {
    const r = createRunner(stage, ws, inbox, tiles);
    while (r.st.status === 'run') r.next();
    return r.st;
  }

  const api = { makeStage, genCase, baseTiles, createState, createRunner, runFast, findHat, countBlocks, stackOf, fmtFor, LETTERS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SCRATCH_ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
