// 命令の定義と実行エンジン（画面とは独立）
(function () {
  const OPS = {
    INBOX:    { name: 'うけとる',     cat: 'io',    arg: null,    help: '受付ベルトから先頭の1つを取って手に持つ。受付が空なら仕事おわり。' },
    OUTBOX:   { name: 'おくる',       cat: 'io',    arg: null,    help: '手に持っているものを発送ベルトへ送る。手は空になる。' },
    COPYFROM: { name: 'ひろう',       cat: 'mem',   arg: 'tile',  help: '床タイルの値をコピーして手に持つ（タイルの値は残る）。' },
    COPYFROMI:{ name: 'ひろう＠',     cat: 'mem',   arg: 'tile',  help: 'タイルの値を「タイルの番号」とみなし、その番号のタイルの値をコピーして手に持つ（文字なら A=0番, B=1番…）。' },
    COPYTO:   { name: 'おく',         cat: 'mem',   arg: 'tile',  help: '手に持っている値をタイルにコピーする（手の値も残る）。' },
    ADD:      { name: 'たす',         cat: 'math',  arg: 'tile',  help: '手の値 ＋ タイルの値。文字モードではZの次はAにもどる。' },
    SUB:      { name: 'ひく',         cat: 'math',  arg: 'tile',  help: '手の値 − タイルの値。文字モードではAの前はZにもどる。' },
    XOR:      { name: 'XOR',          cat: 'math',  arg: 'tile',  help: '手の値とタイルの値をビットごとにXOR（同じなら0、ちがえば1）。' },
    MUL:      { name: 'かける',       cat: 'math',  arg: 'tile',  help: '手の値 × タイルの値。' },
    MOD:      { name: 'あまり',       cat: 'math',  arg: 'tile',  help: '手の値をタイルの値で割ったあまり。' },
    BUMPUP:   { name: '＋1',          cat: 'mem',   arg: 'tile',  help: 'タイルの値を1ふやし、その値を手に持つ。' },
    BUMPDN:   { name: '−1',           cat: 'mem',   arg: 'tile',  help: 'タイルの値を1へらし、その値を手に持つ。' },
    JUMP:     { name: 'ジャンプ',     cat: 'jump',  arg: 'label', help: '指定したラベルの場所へ移動する。' },
    JUMPZ:    { name: '0ならジャンプ', cat: 'jump', arg: 'label', help: '手の値が0のときだけ、ラベルへ移動する。' },
    JUMPN:    { name: '負ならジャンプ', cat: 'jump', arg: 'label', help: '手の値がマイナスのときだけ、ラベルへ移動する。' },
    LABEL:    { name: 'ラベル',       cat: 'label', arg: 'name',  help: 'ジャンプの行き先の目印。実行には数えない。' },
  };

  const mod = (a, n) => ((a % n) + n) % n;

  // tiles を渡すと床タイルの初期値を差しかえる（確認テストで鍵を変えるため）
  function createState(level, inbox, tiles) {
    const init = tiles || level.tiles.map((t) => (t.v === undefined ? null : t.v));
    return {
      pc: 0,
      hand: null,
      tiles: init.slice(),
      inbox: inbox.slice(),
      outbox: [],
      expected: level.solve(inbox, init),
      steps: 0,
      status: 'run', // run | win | error
      message: '',
      mode: level.mode,
    };
  }

  function fail(st, msg) {
    st.status = 'error';
    st.message = msg;
    return { kind: 'error', message: msg };
  }

  function finish(st) {
    if (st.outbox.length === st.expected.length) {
      st.status = 'win';
      return { kind: 'win' };
    }
    return fail(st, `まだ全部送っていません（${st.expected.length}個中 ${st.outbox.length}個）。`);
  }

  // 1命令ぶん進める。アニメーション用に何が起きたかを返す。
  function step(st, program, fmt) {
    if (st.status !== 'run') return null;
    // ラベルはとばす
    while (st.pc < program.length && program[st.pc].op === 'LABEL') st.pc++;
    if (st.pc >= program.length) return finish(st);
    if (st.steps >= 5000) return fail(st, '5000手をこえました。無限ループになっていませんか？');

    const line = st.pc;
    const ins = program[line];
    const meta = OPS[ins.op];
    const f = fmt || ((v) => String(v));
    const ln = program.slice(0, line + 1).filter((p) => p.op !== 'LABEL').length; // 画面の行番号（ラベルは数えない）
    st.steps++;

    const needTile = () => {
      const t = ins.arg;
      if (t === null || t === undefined || t < 0 || t >= st.tiles.length) {
        fail(st, `${ln}行目「${meta.name}」：タイルが選ばれていません。`);
        return false;
      }
      return true;
    };
    const needHand = () => {
      if (st.hand === null) {
        fail(st, `${ln}行目「${meta.name}」：手に何も持っていません。`);
        return false;
      }
      return true;
    };
    const needTileVal = () => {
      if (st.tiles[ins.arg] === null) {
        fail(st, `${ln}行目「${meta.name}」：${ins.arg}番タイルは空っぽです。`);
        return false;
      }
      return true;
    };
    const wrap = (v) => (st.mode === 'letter' ? mod(v, 26) : v);

    switch (ins.op) {
      case 'INBOX': {
        if (st.inbox.length === 0) {
          st.pc = program.length;
          const r = finish(st);
          return { kind: 'inbox-empty', line, result: r };
        }
        st.hand = st.inbox.shift();
        st.pc++;
        return { kind: 'inbox', line, value: st.hand };
      }
      case 'OUTBOX': {
        if (!needHand()) return { kind: 'error', line, message: st.message };
        const want = st.expected[st.outbox.length];
        if (want === undefined) {
          return Object.assign(fail(st, `${ln}行目：もう送るものはないのに「${f(st.hand)}」を送ろうとしました。`), { line });
        }
        if (want !== st.hand) {
          return Object.assign(
            fail(st, `${ln}行目：${st.outbox.length + 1}個目は「${f(want)}」を送るはずが「${f(st.hand)}」を送ろうとしました。`),
            { line, wrongValue: st.hand }
          );
        }
        const v = st.hand;
        st.outbox.push(v);
        st.hand = null;
        st.pc++;
        return { kind: 'outbox', line, value: v };
      }
      case 'COPYFROM': {
        if (!needTile() || !needTileVal()) return { kind: 'error', line, message: st.message };
        st.hand = st.tiles[ins.arg];
        st.pc++;
        return { kind: 'tile', line, tile: ins.arg, value: st.hand, action: 'pick' };
      }
      case 'COPYFROMI': {
        if (!needTile() || !needTileVal()) return { kind: 'error', line, message: st.message };
        const j = st.tiles[ins.arg];
        if (j < 0 || j >= st.tiles.length || st.tiles[j] === null) {
          return Object.assign(fail(st, `${ln}行目「${meta.name}」：${j}番タイルは${j < 0 || j >= st.tiles.length ? 'ありません' : '空っぽです'}。`), { line });
        }
        st.hand = st.tiles[j];
        st.pc++;
        return { kind: 'tile', line, tile: j, value: st.hand, action: 'pick' };
      }
      case 'COPYTO': {
        if (!needTile() || !needHand()) return { kind: 'error', line, message: st.message };
        st.tiles[ins.arg] = st.hand;
        st.pc++;
        return { kind: 'tile', line, tile: ins.arg, value: st.hand, action: 'put' };
      }
      case 'ADD':
      case 'SUB':
      case 'XOR':
      case 'MUL':
      case 'MOD': {
        if (!needTile() || !needHand() || !needTileVal()) return { kind: 'error', line, message: st.message };
        const a = st.hand;
        const b = st.tiles[ins.arg];
        let r;
        if (ins.op === 'ADD') r = wrap(a + b);
        else if (ins.op === 'SUB') r = wrap(a - b);
        else if (ins.op === 'XOR') r = a ^ b;
        else if (ins.op === 'MUL') r = a * b;
        else {
          if (b === 0) return Object.assign(fail(st, `${ln}行目：0で割ることはできません。`), { line });
          r = mod(a, b);
        }
        if (Math.abs(r) > 999999999) return Object.assign(fail(st, `${ln}行目：数が大きくなりすぎました。こまめに「あまり」をとろう。`), { line });
        st.hand = r;
        st.pc++;
        return { kind: 'tile', line, tile: ins.arg, value: r, action: 'calc' };
      }
      case 'BUMPUP':
      case 'BUMPDN': {
        if (!needTile() || !needTileVal()) return { kind: 'error', line, message: st.message };
        st.tiles[ins.arg] = wrap(st.tiles[ins.arg] + (ins.op === 'BUMPUP' ? 1 : -1));
        st.hand = st.tiles[ins.arg];
        st.pc++;
        return { kind: 'tile', line, tile: ins.arg, value: st.hand, action: 'bump' };
      }
      case 'JUMP':
      case 'JUMPZ':
      case 'JUMPN': {
        const target = program.findIndex((p) => p.op === 'LABEL' && p.arg === ins.arg);
        if (ins.arg === null || ins.arg === undefined || target < 0) {
          return Object.assign(fail(st, `${ln}行目「${meta.name}」：行き先のラベルがありません。`), { line });
        }
        let go = true;
        if (ins.op !== 'JUMP') {
          if (!needHand()) return { kind: 'error', line, message: st.message };
          go = ins.op === 'JUMPZ' ? st.hand === 0 : st.hand < 0;
        }
        st.pc = go ? target + 1 : st.pc + 1;
        return { kind: 'jump', line, taken: go };
      }
      default:
        return fail(st, '知らない命令です。');
    }
  }

  // アニメーションなしで最後まで実行
  function runFast(level, program, inbox, fmt, tiles) {
    const st = createState(level, inbox, tiles);
    while (st.status === 'run') step(st, program, fmt);
    return st;
  }

  const programSize = (program) => program.filter((p) => p.op !== 'LABEL').length;

  // level.gen() は「受付の荷物の配列」か「{ inbox, tiles }」を返す
  function genCase(level) {
    const g = level.gen();
    return Array.isArray(g) ? { inbox: g, tiles: null } : g;
  }

  window.CRYPTO_VM = { OPS, createState, step, runFast, programSize, genCase };
})();
