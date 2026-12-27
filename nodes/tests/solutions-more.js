// 追加ステージ（第3章〜第5章）の模範解答。solutions.js から読みこむ。
// 1ステージに解き方が2つあるときは「ノードが少ない解」と「手数が少ない解」。
// くりかえしの作り方は2通り：
//   once … While Loop（まだ読むものが残っているあいだ）で回す
//   back … 最後の実行線を先頭の「1つ読みとる」へもどす（3ノード少なく、手数は1多い）
module.exports = (G) => {
  function H() {
    const g = G();
    const put = (id, pin, v) => {
      if (Array.isArray(v)) g.d(v[0], v[1], id, pin);
      else if (v !== undefined) g.nodes.find((n) => n.id === id).vals = { [pin]: v };
      return id;
    };
    const h = {
      g,
      take: () => g.n('take'),
      send: (v) => put(g.n('send'), 'value', v),
      set: (name, v) => put(g.n('set', { var: name }), 'value', v),
      get: (name) => [g.get(name), 'value'],
      list: (i) => [put(g.n('list'), 'index', i), 'value'],
      op: (type, a, b) => [g.op(type, a, b), 'out'],
      not: (v) => [put(g.n('not'), 'a', v), 'out'],
      while: (cond) => put(g.n('while'), 'cond', cond),
      branch: (cond) => put(g.n('branch'), 'cond', cond),
      times: (n) => put(g.n('forloop'), 'count', n),
      // 実行線：from のピンから順に then でつなぐ
      go(from, ...ids) {
        let [a, pin] = Array.isArray(from) ? from : [from, 'then'];
        for (const id of ids) { g.x(a, pin, id); a = id; pin = 'then'; }
        return h;
      },
      once(first) { const w = g.wl(); h.go('s', w).go([w, 'body'], first); return w; },
      back(first, ...ends) { h.go('s', first); for (const e of ends) h.go(e, first); return g; },
    };
    return h;
  }
  const v = (id) => [id, 'value'];
  const idx = (id) => [id, 'index'];
  // both(作り方)：作り方は { h, first, ends } を返す。once と back の両方の解を作る
  const both = (build) => [
    () => { const { h, first } = build(H()); h.once(first); return h.g; },
    () => { const { h, first, ends } = build(H()); return h.back(first, ...ends); },
  ];

  const hillSol = (a, b, c, d) => () => {
    const h = H(); const x = h.take(); const y = h.take();
    const row = (p, q) => h.send(h.op('add', h.op('mul', v(x), p), h.op('mul', v(y), q)));
    h.go(x, y, row(a, b), row(c, d)); h.once(x);
    return h.g;
  };

  return {
    atbash: [() => {
      const h = H(); const t = h.take();
      h.go(t, h.send(h.op('sub', 25, v(t)))); h.once(t);
      return h.g;
    }],
    null: both((h) => {
      const a = h.take(); const b = h.take(); const c = h.take(); const s = h.send(v(c));
      h.go(a, b, c, s);
      return { h, first: a, ends: [s] };
    }),
    autokey: [() => {
      const h = H(); const t = h.take();
      h.go(t, h.send(h.op('add', v(t), h.get('鍵'))), h.set('鍵', v(t))); h.once(t);
      return h.g;
    }],
    'autokey-dec': [() => {
      const h = H(); const t = h.take(); const k = h.set('鍵', h.op('sub', v(t), h.get('鍵')));
      h.go(t, k, h.send(v(k))); h.once(t);
      return h.g;
    }],
    freq: [() => {
      const h = H(); const want = h.take(); const t = h.take(); const w = h.g.wl();
      const n = h.get('数'); const b = h.branch(h.op('eq', v(t), v(want)));
      h.go('s', want, w).go([w, 'body'], t, b).go([b, 'yes'], h.set('数', h.op('add', n, 1))).go([w, 'done'], h.send(n));
      return h.g;
    }],
    'vigenere-long': [() => {
      const h = H(); const f = h.times(999); const t = h.take();
      h.go('s', f).go([f, 'body'], t, h.send(h.op('add', v(t), h.list(h.op('mod', h.op('sub', idx(f), 1), 5)))));
      return h.g;
    }],
    'sub-dec': [() => {
      const h = H(); const t = h.take(); const i = h.get('i');
      const w = h.while(h.not(h.op('eq', h.list(i), v(t)))); const s = h.send(i);
      h.go(t, w).go([w, 'body'], h.set('i', h.op('add', i, 1))).go([w, 'done'], s);
      return h.back(t, s);
    }],
    'polybius-dec': [() => {
      const h = H(); const r = h.take(); const c = h.take();
      const k = h.op('add', h.op('mul', v(r), 5), v(c)); const b = h.branch(h.op('gt', k, 8));
      h.go(r, c, b).go([b, 'yes'], h.send(h.op('add', k, 1))).go([b, 'no'], h.send(k)); h.once(r);
      return h.g;
    }],
    hill: [hillSol(3, 3, 2, 5)],
    'hill-dec': [hillSol(15, 17, 20, 9)],
    polybius: [() => {
      const h = H(); const t = h.take(); const b = h.branch(h.op('gt', v(t), 8)); const k = h.get('k');
      const col = h.op('mod', k, 5);
      const row = h.send(h.op('mod', h.op('mul', h.op('sub', k, col), 21), 26));
      h.go(t, b).go([b, 'yes'], h.set('k', h.op('sub', v(t), 1)), row).go([b, 'no'], h.set('k', v(t)), row).go(row, h.send(col));
      h.once(t);
      return h.g;
    }],

    bits2num: [
      () => {
        const h = H(); const t = [h.take(), h.take(), h.take(), h.take()];
        const n = t.slice(1).reduce((a, b) => h.op('add', h.op('mul', a, 2), v(b)), v(t[0]));
        h.go(...t, h.send(n)); h.once(t[0]);
        return h.g;
      },
      () => {
        const h = H(); const f = h.times(4); const t = h.take(); const x = h.get('x'); const r = h.set('x', 0);
        h.go([f, 'body'], t, h.set('x', h.op('add', h.op('mul', x, 2), v(t)))).go([f, 'done'], h.send(x), r);
        return h.back(f, r);
      },
    ],
    parity: [() => {
      const h = H(); const f = h.times(4); const t = h.take(); const p = h.get('p'); const r = h.set('p', 0);
      h.go([f, 'body'], t, h.send(v(t)), h.set('p', h.op('xor', p, v(t)))).go([f, 'done'], h.send(p), r);
      return h.back(f, r);
    }],
    num2bits: [() => {
      const h = H(); const t = h.take(); const f = h.times(4); const x = h.get('x');
      const b = h.branch(h.op('gt', x, 7)); const up = h.set('x', h.op('mod', h.op('mul', x, 2), 16));
      h.go(t, h.set('x', v(t)), f).go([f, 'body'], b).go([b, 'yes'], h.send(1), up).go([b, 'no'], h.send(0), up);
      h.once(t);
      return h.g;
    }],
    'rle-dec': [() => {
      const h = H(); const a = h.take(); const fa = h.times(v(a)); const b = h.take(); const fb = h.times(v(b));
      h.go(a, fa).go([fa, 'body'], h.send(0)).go([fa, 'done'], b, fb).go([fb, 'body'], h.send(1));
      return h.back(a, [fb, 'done']);
    }],
    rle: [() => {
      const h = H(); const t = h.take(); const n = h.get('個数'); const b = h.branch(h.op('eq', v(t), h.get('色')));
      h.go(t, b).go([b, 'yes'], h.set('個数', h.op('add', n, 1))).go([b, 'no'], h.send(n), h.set('色', v(t)), h.set('個数', 1));
      const w = h.once(t);
      h.go([w, 'done'], h.send(n));
      return h.g;
    }],
    isbn: [() => {
      const h = H(); const f = h.times(9); const t = h.take(); const s = h.get('和'); const r = h.set('和', 0);
      h.go([f, 'body'], t, h.set('和', h.op('add', s, h.op('mul', v(t), idx(f))))).go([f, 'done'], h.send(h.op('mod', s, 11)), r);
      return h.back(f, r);
    }],
    reuse: [() => {
      const h = H(); const p = h.take(); const c = h.take(); const t = h.take(); const w = h.g.wl();
      h.go('s', p, c, w).go([w, 'body'], t, h.send(h.op('xor', v(t), h.op('xor', v(p), v(c)))));
      return h.g;
    }],
    flip: [() => {
      const h = H(); const c = h.take(); const p = h.take(); const q = h.take();
      h.go(c, p, q, h.send(h.op('xor', v(c), h.op('xor', v(p), v(q))))); h.once(c);
      return h.g;
    }],
    replay: [() => {
      const h = H(); const n = h.take(); const m = h.take(); const b = h.branch(h.op('gt', v(n), h.get('最後の番号')));
      h.go(n, m, b).go([b, 'yes'], h.send(v(m)), h.set('最後の番号', v(n))); h.once(n);
      return h.g;
    }],
    mac: [() => {
      const h = H(); const t = h.take(); const tag = h.take(); const x = h.get('h'); const r = h.set('h', h.get('鍵'));
      const end = h.branch(h.op('eq', v(t), 0)); const same = h.branch(h.op('eq', v(tag), x));
      h.go(t, end).go([end, 'no'], h.set('h', h.op('mod', h.op('add', h.op('mul', x, 31), v(t)), 101)));
      h.go([end, 'yes'], tag, same).go([same, 'yes'], h.send(1), r).go([same, 'no'], h.send(0), r); h.once(t);
      return h.g;
    }],

    shamir: [() => {
      const h = H(); const a = h.take(); const b = h.take();
      h.go(a, b, h.send(h.op('sub', h.op('mul', v(a), 2), v(b)))); h.once(a);
      return h.g;
    }],
    // a を b のあまりに、次は b を a のあまりに…と交互に小さくする（入れかえがいらない）
    gcd: [() => {
      const h = H(); const t = h.take(); const u = h.take(); const a = h.get('a'); const b = h.get('b');
      const wb = h.while(h.op('gt', b, 0)); const wa = h.while(h.op('gt', a, 0)); const sa = h.send(a); const sb = h.send(b);
      h.go(t, u, h.set('a', v(t)), h.set('b', v(u)), wb).go([wb, 'body'], h.set('a', h.op('mod', a, b)), wa);
      h.go([wa, 'body'], h.set('b', h.op('mod', b, a)), wb).go([wa, 'done'], sb).go([wb, 'done'], sa);
      return h.back(t, sa, sb);
    }],
    // d×d が n をこえたら、それより大きい約数だけということはないので素数
    prime: [() => {
      const h = H(); const n = h.take(); const d = h.get('d');
      const small = h.while(h.op('lt', h.op('mul', d, d), h.op('add', v(n), 1))); const rest = h.while(h.op('gt', h.op('mod', v(n), d), 0));
      const yes = h.send(1); const no = h.send(0);
      h.go(n, h.set('d', 2), small).go([small, 'body'], rest).go([rest, 'body'], h.set('d', h.op('add', d, 1)), small);
      h.go([rest, 'done'], no).go([small, 'done'], yes);
      return h.back(n, yes, no);
    }],
    inverse: both((h) => {
      const e = h.take(); const m = h.take(); const d = h.get('d'); const s = h.send(d);
      const w = h.while(h.op('gt', h.op('mod', h.op('mul', v(e), d), v(m)), 1));
      h.go(e, m, h.set('d', 1), w).go([w, 'body'], h.set('d', h.op('add', d, 1))).go([w, 'done'], s);
      return { h, first: e, ends: [s] };
    }),
    factor: [() => {
      const h = H(); const n = h.take(); const f = h.times(h.op('sub', v(n), 2)); const d = h.op('add', idx(f), 1);
      const b = h.branch(h.op('eq', h.op('mod', v(n), d), 0));
      h.go(n, f).go([f, 'body'], b).go([b, 'yes'], h.send(d)); h.once(n);
      return h.g;
    }],
    // ビットが 1 なら底、0 なら 1 をかける：(底 − 1) × ビット + 1
    sqmul: [() => {
      const h = H(); const b = h.take(); const f = h.times(6); const t = h.take(); const r = h.get('結果');
      const k = h.op('add', h.op('mul', h.op('sub', v(b), 1), v(t)), 1); const s = h.send(r);
      h.go(b, h.set('結果', 1), f).go([f, 'body'], t, h.set('結果', h.op('mod', h.op('mul', h.op('mul', r, r), k), 101))).go([f, 'done'], s);
      return h.back(b, s);
    }],
    dlog: [() => {
      const h = H(); const t = h.take(); const p = h.get('p'); const x = h.get('x'); const f = h.times(h.op('sub', p, 2));
      const b = h.branch(h.op('eq', x, v(t)));
      h.go(t, h.set('x', 1), f).go([f, 'body'], h.set('x', h.op('mod', h.op('mul', x, h.get('g')), p)), b).go([b, 'yes'], h.send(idx(f)));
      h.once(t);
      return h.g;
    }],
    elgamal: [() => {
      const h = H(); const a = h.take(); const b = h.take(); const p = h.get('p'); const r = h.get('結果');
      const f = h.times(h.op('sub', h.op('sub', p, 1), h.get('秘密x')));
      h.go(a, b, h.set('結果', v(b)), f).go([f, 'body'], h.set('結果', h.op('mod', h.op('mul', r, v(a)), p))).go([f, 'done'], h.send(r));
      h.once(a);
      return h.g;
    }],
    'rsa-keygen': both((h) => {
      const p = h.take(); const q = h.take(); const e = h.take(); const d = h.get('d'); const s = h.send(d);
      const m = h.op('mul', h.op('sub', v(p), 1), h.op('sub', v(q), 1));
      const w = h.while(h.op('gt', h.op('mod', h.op('mul', v(e), d), m), 1));
      h.go(p, q, e, h.send(h.op('mul', v(p), v(q))), h.set('d', 1), w).go([w, 'body'], h.set('d', h.op('add', d, 1))).go([w, 'done'], s);
      return { h, first: p, ends: [s] };
    }),
  };
};
