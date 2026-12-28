// クロック回路の部品と動き（画面とは独立。node のテストからも使う）
// 回路 = { parts: [{ id, type, x, y, v? }], wires: [{ from: 部品id, to: [部品id, ピン] }] }
//   命令の順番はない。クロックが1回鳴るごとに IN から1文字出て、全部の部品が同時に計算し、OUT に届いた値が送られる。
//   レジスタだけは、次のクロックまで前の値をおぼえている。輪になった線は、かならずレジスタを通る。
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n;
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // w, h は足の先まで。ins: { ピン: y }、out は出力の y。v ははじめの値（書きかえられる部品だけ）
  const op = (name, sym, help) => ({ name, sym, w: 90, h: 60, ins: { a: 20, b: 40 }, out: 30, help });
  const PARTS = {
    in: { name: 'IN', w: 90, h: 40, ins: {}, out: 20, fixed: true, help: '届いた手紙。クロックごとに次の1文字が出る' },
    out: { name: 'OUT', w: 100, h: 60, ins: { d: 20, en: 40 }, out: null, fixed: true, help: '送る手紙。「送る」の足に線をつなぐと、0 のときは送らない' },
    const: { name: '定数', w: 70, h: 40, ins: {}, out: 20, v: 1, help: 'いつも同じ値を出す' },
    add: op('たす', '+', '2つの値をたす'),
    sub: op('ひく', '−', '上の値から下の値をひく'),
    mul: op('かける', '×', '2つの値をかける'),
    mod: op('あまり', 'mod', '上の値を下の値でわったあまり'),
    eq: op('等しい', '=', '同じなら 1、ちがえば 0 を出す'),
    gt: op('より大きい', '>', '上の値が下の値より大きければ 1、ちがえば 0 を出す'),
    xor: op('XOR', 'XOR', '2進数のけたごとに、ちがえば 1、同じなら 0 にする'),
    rom: { name: '換字表', w: 100, h: 40, ins: { d: 20 }, out: 20, help: '入った文字を、表のとおりに置きかえて出す' },
    reg: { name: 'レジスタ', w: 100, h: 60, ins: { d: 20 }, out: 20, v: 0, help: '1クロック前に入ってきた値を出す。書いた数は、最初のクロックで出す値' },
    cnt: { name: 'カウンタ', w: 100, h: 40, ins: {}, out: 20, v: 2, help: 'クロックごとに 0, 1, 2… と数え、書いた数になる前に 0 にもどる' },
    col: { name: '列', w: 70, h: 40, ins: {}, out: 20, help: 'いま塗るマスが、左から何番目かを出す。いちばん左が 0' },
    row: { name: '行', w: 70, h: 40, ins: {}, out: 20, help: 'いま塗るマスが、上から何番目かを出す。いちばん上が 0' },
    mux: { name: '切りかえ', w: 90, h: 80, ins: { a: 20, b: 40, s: 60 }, out: 40, help: 'S が 0 なら上の値、それ以外なら下の値を出す' },
  };
  // stage.w があるステージは、1クロックに1マスずつ、左上から右へ w マスずつ塗る絵
  const PIN_NAME = { a: '上の足', b: '下の足', s: 'S の足', d: '入力の足', en: '「送る」の足' };

  class CircuitError extends Error {
    constructor(msg, id) { super(msg); this.id = id; }
  }

  function create(stage, circuit, inbox) {
    const byId = {};
    for (const p of circuit.parts) byId[p.id] = p;
    const src = {}; // "id.ピン" → 部品id
    for (const w of circuit.wires) if (byId[w.from] && byId[w.to[0]]) src[w.to.join('.')] = w.from;
    const out = circuit.parts.find((p) => p.type === 'out');
    const letter = stage.mode === 'letter';
    const wrap = (v) => (letter ? mod(v, 26) : v);
    const st = { t: 0, inbox: inbox.slice(), outbox: [], expected: stage.solve(inbox), regs: {}, values: {}, log: [], bad: 0, status: 'run', message: '', errorId: null };
    for (const p of circuit.parts) if (p.type === 'reg') st.regs[p.id] = p.v;

    // いまのクロックでの、部品の出力
    function value(id, trail) {
      if (id in st.values) return st.values[id];
      const p = byId[id];
      if (p.type !== 'reg' && trail.includes(id)) throw new CircuitError('線が輪になっていて、値が決まりません。輪の途中にレジスタを入れよう。', id);
      const next = [...trail, id];
      const pin = (k) => input(p, k, next);
      let v;
      switch (p.type) {
        case 'in': v = st.inbox[st.t]; break;
        case 'const': v = p.v; break;
        case 'reg': v = st.regs[id]; break;
        case 'cnt': v = p.v > 0 ? st.t % p.v : 0; break;
        case 'col': v = st.t % stage.w; break;
        case 'row': v = Math.floor(st.t / stage.w); break;
        case 'add': v = wrap(pin('a') + pin('b')); break;
        case 'sub': v = wrap(pin('a') - pin('b')); break;
        case 'mul': v = pin('a') * pin('b'); break;
        case 'mod': {
          const [a, b] = [pin('a'), pin('b')];
          if (b === 0) throw new CircuitError('0 でわったあまりは求められません。', id);
          v = mod(a, b);
          break;
        }
        case 'eq': v = pin('a') === pin('b') ? 1 : 0; break;
        case 'gt': v = pin('a') > pin('b') ? 1 : 0; break;
        case 'xor': v = pin('a') ^ pin('b'); break;
        case 'rom': {
          const k = pin('d');
          v = stage.table[k];
          if (v === undefined) throw new CircuitError(`換字表に ${k} 番はありません。`, id);
          break;
        }
        case 'mux': v = pin('s') === 0 ? pin('a') : pin('b'); break;
        default: throw new CircuitError('知らない部品です。', id);
      }
      if (Math.abs(v) > 999999999) throw new CircuitError('数が大きくなりすぎました。「あまり」をとろう。', id);
      st.values[id] = v;
      return v;
    }
    function input(p, k, trail) {
      const s = src[`${p.id}.${k}`];
      if (!s) throw new CircuitError(`「${PARTS[p.type].name}」の${PIN_NAME[k]}に線がつながっていません。`, p.id);
      return value(s, trail);
    }

    // クロック1回
    function clock() {
      if (st.status !== 'run') return st;
      st.values = {};
      try {
        const sending = !src[`${out.id}.en`] || input(out, 'en', []) !== 0;
        const v = input(out, 'd', []);
        // OUT につながらない部品は、値が決まらなくても止めない。画面に出すためだけに求める
        for (const p of circuit.parts) if (p.type !== 'out') { try { value(p.id, []); } catch (e) { if (!(e instanceof CircuitError)) throw e; } }
        const next = {};
        const used = reach();
        for (const id in st.regs) {
          try { next[id] = input(byId[id], 'd', []); } catch (e) {
            if (used.has(id) || !(e instanceof CircuitError)) throw e;
            next[id] = st.regs[id];
          }
        }
        st.log.push({ in: st.inbox[st.t], out: sending ? v : null });
        if (sending) {
          const want = st.expected[st.outbox.length];
          st.outbox.push(v);
          if (v !== want) {
            st.log[st.log.length - 1].bad = true;
            st.bad++;
            // 絵のステージでは、まちがえたマスも塗って最後まで進む
            if (!stage.w) throw new CircuitError(want === undefined ? `もう送るものはないのに ${fmt(stage.mode, v)} が出ました。` : `${st.t + 1}回目のクロックで ${fmt(stage.mode, want)} が出るはずが、${fmt(stage.mode, v)} が出ました。`, out.id);
          }
        }
        st.t++;
        if (st.t === st.inbox.length) {
          if (st.outbox.length < st.expected.length) throw new CircuitError(`手紙が終わったのに、${st.expected.length - st.outbox.length}文字 足りません。`, out.id);
          if (st.bad) throw new CircuitError(`${st.bad}マスが、お手本とちがいます。`, out.id);
          st.status = 'win';
        }
        st.regs = next;
      } catch (e) {
        if (!(e instanceof CircuitError)) throw e;
        st.status = 'error';
        st.message = e.message;
        st.errorId = e.id;
      }
      return st;
    }
    function reach() {
      const seen = new Set();
      const q = [out.id];
      while (q.length) {
        const id = q.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        for (const k in PARTS[byId[id].type].ins) if (src[`${id}.${k}`]) q.push(src[`${id}.${k}`]);
      }
      return seen;
    }
    return { st, clock };
  }

  function runAll(stage, circuit, inbox) {
    const r = create(stage, circuit, inbox);
    while (r.st.status === 'run') r.clock();
    return r.st;
  }
  // お手本と、ランダムな手紙8通
  function check(stage, circuit) {
    for (let k = 0; k < 9; k++) {
      const inbox = k ? stage.gen() : stage.inbox;
      const st = runAll(stage, circuit, inbox);
      if (st.status !== 'win') return { ok: false, inbox, message: st.message, id: st.errorId };
    }
    return { ok: true };
  }
  const fmt = (mode, v) => (mode === 'letter' && v >= 0 && v < 26 ? LETTERS[v] : String(v));
  const count = (circuit) => circuit.parts.filter((p) => !PARTS[p.type].fixed).length;

  const api = { PARTS, create, runAll, check, fmt, count, mod };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CLOCK_ENGINE = api;
})(typeof window !== 'undefined' ? window : globalThis);
