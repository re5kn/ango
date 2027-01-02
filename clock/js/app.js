// クロック回路の画面（回路の編集・クロック・タイミングチャート）。絵を描く版（../picture/）でも使う
(function () {
  const E = window.CLOCK_ENGINE;
  const STAGES = window.CLOCK_STAGES;
  const wires = window.CLOCK_WIRES.wires;
  const CHAPTERS = window.CLOCK_CHAPTERS;
  const V = window.CLOCK_VERTICAL;
  const sound = (name) => { if (window.CLOCK_SOUND) window.CLOCK_SOUND.play(name); }; // 効果音は、いまは切手づくりだけ
  const { PARTS } = E;
  const $ = (s) => document.querySelector(s);
  const svg = $('#svg');
  let vertical = false; // 縦向き：信号が上から下へ流れる
  let W = 960;
  let H = 400; // 部品の多いステージでは高くする
  const KEY = window.CLOCK_KEY || 'himitsu-clock-v1';
  const save = { circuits: {}, best: {}, last: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 保存できない環境 */ }
  // 7ステージだったころの記録は、番号でおぼえている
  if (typeof save.last === 'number') save.last = ['wire', 'caesar', 'vigenere', 'null', 'cbc', 'stream', 'rsa'][save.last];
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };

  let idx = 0;
  let stage;
  let c; // 回路
  let sel = null; // { part } か { wire } か { pin: { id, pin } }（pin は、線をつなぐ1つ目の足）
  let undo = [];
  let run = null;
  let timer = null;
  let drag = null;

  const part = (id) => c.parts.find((p) => p.id === id);
  // 大きさと足の場所。置き場所は、向きごとに別々におぼえる（横は x, y、縦は vx, vy）
  const geo = (p) => (vertical ? V.GEO : PARTS)[p.type];
  const X = (p) => (vertical ? p.vx : p.x);
  const Y = (p) => (vertical ? p.vy : p.y);
  const move = (p, x, y) => { if (vertical) { p.vx = x; p.vy = y; } else { p.x = x; p.y = y; } };
  const outPos = (p) => (vertical ? { x: p.vx + geo(p).out, y: p.vy + geo(p).h } : { x: p.x + geo(p).w, y: p.y + geo(p).out });
  const inPos = (p, k) => (vertical ? { x: p.vx + geo(p).ins[k], y: p.vy } : { x: p.x, y: p.y + geo(p).ins[k] });
  const words = (t) => (vertical ? V.words(t) : t);
  // 画面に出す入力の足。OUT の「送る」は、使うステージだけ
  const insOf = (p) => Object.keys(PARTS[p.type].ins).filter((k) => k !== 'en' || stage.gate);
  const fresh = () => ({ parts: [...(stage.noIn ? [] : [{ id: 'in', type: 'in', x: 40, y: 80 }]), { id: 'out', type: 'out', x: 820, y: 80 }], wires: [] });

  // ───── 部品の絵 ─────
  const label = (p) => (PARTS[p.type].v === undefined ? '' : p.type === 'cnt' ? `0〜${Math.max(0, p.v - 1)}` : E.fmt('num', p.v));
  const drawV = (p) => V.draw(p.type, { v: label(p), sym: PARTS[p.type].sym, gate: stage.gate });
  function draw(p) {
    const d = PARTS[p.type];
    const v = label(p);
    const legs = insOf(p).map((k) => `M0 ${d.ins[k]}H26`).join('') + (d.out === null ? '' : `M${d.w - 26} ${d.out}H${d.w}`);
    let s = `<path class="leg" d="${legs}"/>`;
    if (p.type === 'in') s += '<path class="body" d="M0 4H54L70 20L54 36H0Z"/><text x="30" y="25">IN</text>';
    else if (p.type === 'out') s += '<rect class="body" x="20" y="2" width="78" height="' + (stage.gate ? 56 : 36) + '"/><circle class="clk" cx="80" cy="20" r="9"/><path class="clk" d="M74 14L86 26M86 14L74 26"/><text x="46" y="25">OUT</text>' + (stage.gate ? '<text class="small" x="38" y="45">送る</text>' : '');
    else if (p.type === 'const') s += `<rect class="body" x="2" y="5" width="50" height="30" rx="15"/><text x="27" y="25">${v}</text>`;
    else if (p.type === 'col' || p.type === 'row') s += `<rect class="body" x="6" y="5" width="42" height="30"/><text x="27" y="25">${d.name}</text>`;
    else if (p.type === 'reg') s += `<rect class="body" x="20" y="2" width="60" height="56"/><path class="clk" d="M20 42L29 48L20 54"/><text x="50" y="26">REG</text><text class="small" x="54" y="50">初め ${v}</text>`;
    else if (p.type === 'cnt') s += `<rect class="body" x="2" y="3" width="78" height="34"/><path class="clk" d="M2 13L11 19L2 25"/><text x="46" y="25">${v}</text>`;
    else if (p.type === 'mux') s += '<path class="body" d="M22 2L68 18V62L22 78Z"/><text class="small" x="33" y="24">0</text><text class="small" x="33" y="44">1</text><text class="small" x="33" y="64">S</text>';
    else if (p.type === 'xor') s += '<path class="body" d="M24 4H38Q62 6 74 30Q62 54 38 56H24Q38 30 24 4Z"/><path d="M16 4Q30 30 16 56" fill="none" stroke="#8a2b1d" stroke-width="2"/><text class="small" x="50" y="34">XOR</text>';
    else if (p.type === 'rom') s += '<rect class="body" x="20" y="3" width="60" height="34"/><text class="small" x="50" y="24">換字表</text>';
    else if (p.type === 'eq' || p.type === 'gt') s += `<path class="body" d="M20 3L72 30L20 57Z"/><text x="38" y="36">${d.sym}</text>`;
    else if (p.type === 'mod') s += `<rect class="body" x="20" y="5" width="50" height="50"/><text x="45" y="35">${d.sym}</text>`;
    else s += `<circle class="body" cx="45" cy="30" r="25"/><text x="45" y="36" style="font-size:20px">${d.sym}</text>`;
    return s;
  }
  const PREFIX = { const: 'K', reg: 'FF', cnt: 'CT', mux: 'SW', col: 'X', row: 'Y' };
  function render() {
    const links = c.wires.map((w) => ({ a: outPos(part(w.from)), b: inPos(part(w.to[0]), w.to[1]), from: w.from, to: w.to.join('.') }));
    // 部品番号の上も通らないように、上へ少し広げる
    const rects = c.parts.map((p) => {
      const d = geo(p);
      return vertical ? { x: p.vx, y: p.vy + d.body[0] - 18, w: d.w, h: d.body[1] - d.body[0] + 36 } : { x: p.x, y: p.y - 14, w: d.w, h: d.h + 14 };
    });
    const r = wires(links, rects, vertical ? { flow: 'down', max: W } : {});
    const st = run && run.st;
    let s = '<defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e3e7e0"/></pattern></defs><rect width="' + W + '" height="' + H + '" fill="url(#g)"/>';
    r.paths.forEach((d, i) => {
      const live = st && c.wires[i].from in st.values;
      s += `<path class="wire${live ? ' live' : ''}${sel && sel.wire === i ? ' sel' : ''}" d="${d}"/><path class="wire-hit" data-wire="${i}" d="${d}"/>`;
    });
    s += r.dots.map((p) => `<circle class="dot" cx="${p.x}" cy="${p.y}" r="4.5"/>`).join('');
    const num = {};
    for (const p of c.parts) {
      const d = PARTS[p.type];
      const k = PREFIX[p.type] || 'U';
      if (!d.fixed) num[k] = (num[k] || 0) + 1;
      const cls = `part${sel && sel.part === p.id ? ' sel' : ''}${st && st.errorId === p.id ? ' err' : ''}`;
      s += `<g class="${cls}" data-id="${p.id}" transform="translate(${X(p)} ${Y(p)})"><title>${d.name}：${p.type === 'out' && !stage.gate ? '送る手紙' : words(d.help)}</title><rect width="${geo(p).w}" height="${geo(p).h}" fill="transparent"/>${vertical ? drawV(p) : draw(p)}${d.fixed ? '' : `<text class="ref" x="${vertical ? geo(p).ref : ['const', 'col', 'row'].includes(p.type) ? 27 : 45}" y="${vertical ? 13 : -5}">${k}${num[k]}</text>`}</g>`;
    }
    for (const p of c.parts) {
      const d = PARTS[p.type];
      const arm = sel && sel.pin;
      const pin = (pos, k, on) => `<g class="pin${on ? ' on' : ''}${!arm ? '' : arm.id === p.id && arm.pin === k ? ' sel' : (arm.pin === 'out') !== (k === 'out') && (k === 'out' || !on) ? ' can' : ''}" data-id="${p.id}" data-pin="${k}"><circle class="hit" cx="${pos.x}" cy="${pos.y}" r="16"/><circle class="end" cx="${pos.x}" cy="${pos.y}" r="4.5"/></g>`;
      for (const k of insOf(p)) s += pin(inPos(p, k), k, c.wires.some((w) => w.to[0] === p.id && w.to[1] === k));
      if (d.out !== null) s += pin(outPos(p), 'out', c.wires.some((w) => w.from === p.id));
      if (st && p.id in st.values && p.type !== 'const') {
        const t = E.fmt(stage.mode === 'letter' && !['cnt', 'eq', 'gt'].includes(p.type) ? 'letter' : 'num', st.values[p.id]);
        const o = outPos(p);
        const w = 12 + t.length * 9;
        const [x, y] = vertical ? [o.x + 5 + w / 2, o.y + 7] : [o.x, o.y]; // 縦向きでは、出力の足の右に出す
        s += `<g class="read" pointer-events="none"><rect x="${x - w / 2}" y="${y - 27}" width="${w}" height="19" rx="3"/><text x="${x}" y="${y - 13}">${t}</text></g>`;
      }
    }
    svg.innerHTML = `${s}<path class="wire" id="temp" pointer-events="none"/>`;
    const p = sel && sel.part && part(sel.part);
    // 値の欄が出るとボタンの段がふえて紙がずれることがあるので、指やマウスを離すまで待つ
    if (!drag) $('#val-box').hidden = !(p && PARTS[p.type].v !== undefined);
    if (p && document.activeElement !== $('#val')) $('#val').value = p.v;
    if (p) $('#val-name').textContent = { const: '値', reg: '初めの値', cnt: 'いくつで0にもどる' }[p.type] || '';
    $('#undo').disabled = !undo.length;
    $('#del').disabled = !sel || sel.pin || (p && PARTS[p.type].fixed);
    scope();
  }

  // ───── タイミングチャート ─────
  function scope() {
    if (stage.w) { $('#scope').innerHTML = window.CLOCK_PICTURE.html(stage, run && run.st); return; }
    const st = run ? run.st : { log: [], t: 0 };
    const want = stage.each(stage.inbox);
    const [X, D, n] = [84, 52, stage.inbox.length];
    const cell = (x, y, t) => `<path d="M${x} ${y + 11}L${x + 6} ${y}H${x + D - 6}L${x + D} ${y + 11}L${x + D - 6} ${y + 22}H${x + 6}Z"/><text class="mid" x="${x + D / 2}" y="${y + 16}">${t}</text>`;
    const none = (x, y) => `<path d="M${x} ${y + 11}H${x + D}"/>`;
    let s = '<text x="0" y="22">クロック</text><text x="0" y="56">IN</text><text x="0" y="90">OUT</text><text x="0" y="124">お手本</text>';
    s += `<path d="M${X} 26${st.log.map((_, i) => `H${X + i * D + 8}V8H${X + i * D + 30}V26`).join('')}H${X + n * D}"/>`;
    st.log.forEach((l, i) => {
      const x = X + i * D;
      s += cell(x, 40, E.fmt(stage.mode, l.in)) + (l.out === null ? none(x, 74) : `<g class="${l.bad ? 'bad' : ''}">${cell(x, 74, E.fmt(stage.mode, l.out))}</g>`);
    });
    s += '<g class="want">';
    want.forEach((v, i) => { s += v === null ? none(X + i * D, 108) : cell(X + i * D, 108, E.fmt(stage.mode, v)); });
    $('#scope').innerHTML = `<svg width="${X + n * D + 8}" height="136">${s}</g></svg>`;
    $('#scope').scrollLeft = Math.max(0, X + (st.t + 1) * D - $('#scope').clientWidth); // いまのクロックが見えるところまで送る
  }

  // ───── 編集 ─────
  function commit() { undo.push(JSON.stringify(c)); if (undo.length > 60) undo.shift(); }
  function changed() { stop(); save.circuits[stage.id] = c; persist(); render(); }
  function status(t, cls = '') { $('#status').textContent = words(t); $('#status').className = cls; }
  function stop() { clearInterval(timer); timer = null; run = null; $('#win').hidden = true; $('#run').textContent = '▶ 動かす'; status(''); }
  function place(p, x, y) {
    const d = geo(p);
    move(p, Math.min(W - d.w - 10, Math.max(10, Math.round(x / 10) * 10)), Math.min(H - d.h - 10, Math.max(20, Math.round(y / 10) * 10)));
  }
  // 空いている場所をさがして置く
  function putFree(p) {
    const d = geo(p);
    const others = c.parts.filter((q) => q !== p && X(q) !== undefined);
    const gap = vertical ? 40 : 16; // 上下のすきま。縦向きでは、ここを線が通る
    const free = ([x, y]) => others.every((q) => x > X(q) + geo(q).w + 10 || x + d.w + 10 < X(q) || y >= Y(q) + geo(q).h + gap || y + d.h + gap <= Y(q));
    const spots = [];
    if (!vertical) {
      for (let y = 170; y < H - 70; y += 90) for (let x = 200; x < 760; x += 130) spots.push([x, y]);
      place(p, ...(spots.find(free) || [400, 300]));
      return;
    }
    // 縦向き：いま見えているあたりから先にさがす。なければ紙を下にのばす
    const r = svg.getBoundingClientRect();
    const mid = r.width ? Math.min(H - 100, Math.max(100, ((window.innerHeight / 2 - r.top) * W) / r.width)) : 200;
    for (let y = 120; y <= H - d.h - 10; y += 10) for (const x of [160, 40, 280]) spots.push([x, y]);
    spots.sort((a, b) => Math.abs(a[1] + d.h / 2 - mid) - Math.abs(b[1] + d.h / 2 - mid));
    const spot = spots.find(free);
    if (!spot) H += 130;
    place(p, ...(spot || [160, H - d.h - 10]));
  }
  // 紙の大きさ。縦向きでは、いちばん下の部品に合わせてのびる
  function size() {
    const big = stage.goal > 6;
    W = vertical ? V.W : 960;
    H = vertical ? Math.max(big ? 860 : 560, ...c.parts.map((p) => (p.vy === undefined ? 0 : p.vy + V.GEO[p.type].h + 10))) : big ? 540 : 400;
  }
  // いまの向きの場所が決まっていない部品を置く（別の向きで作った回路など）
  function settle() {
    size();
    const mine = c.parts.filter((p) => !PARTS[p.type].fixed);
    const lost = c.parts.filter((p) => X(p) === undefined);
    if (lost.some((p) => PARTS[p.type].fixed) || (lost.length && lost.length === mine.length)) {
      if (vertical) V.arrange(c, H); else V.arrangeH(c, PARTS, W, H);
    } else lost.forEach(putFree);
    size();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  }
  function addPart(type) {
    commit();
    let n = 1;
    while (part('p' + n)) n++;
    const p = { id: 'p' + n, type };
    if (PARTS[type].v !== undefined) p.v = PARTS[type].v;
    c.parts.push(p);
    putFree(p);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    sel = { part: p.id };
    sound('place');
    changed();
  }
  function connect(a, b) {
    // a, b: { id, pin }
    if ((a.pin === 'out') === (b.pin === 'out')) return;
    const [o, i] = a.pin === 'out' ? [a, b] : [b, a];
    if (c.wires.some((w) => w.from === o.id && w.to[0] === i.id && w.to[1] === i.pin)) { choose(null); return; } // もうつながっている
    commit();
    c.wires = c.wires.filter((w) => !(w.to[0] === i.id && w.to[1] === i.pin));
    c.wires.push({ from: o.id, to: [i.id, i.pin] });
    sound('wire');
    sel = null;
    changed();
  }
  function remove() {
    if (!sel || sel.pin || (sel.part && PARTS[part(sel.part).type].fixed)) return;
    commit();
    if (sel.part) {
      c.parts = c.parts.filter((p) => p.id !== sel.part);
      c.wires = c.wires.filter((w) => w.from !== sel.part && w.to[0] !== sel.part);
    } else c.wires.splice(sel.wire, 1);
    sound('remove');
    sel = null;
    changed();
  }
  function doUndo() { if (undo.length) { c = JSON.parse(undo.pop()); sel = null; settle(); changed(); } }
  const at = (ev) => { const r = svg.getBoundingClientRect(); return { x: ((ev.clientX - r.left) * W) / r.width, y: ((ev.clientY - r.top) * H) / r.height }; };
  const PICK = '押した足とつなぐ相手の足か、部品を押してください。';
  // 選ぶものを変える。足を選んだときは、次に押す相手を待つ
  function choose(next) {
    if (next && next.pin) halt(); // 動かしている間は、クロックごとに選択が消えてしまう
    sel = next;
    const now = $('#status').textContent;
    if (next && next.pin && !now) status(PICK);
    else if (!(next && next.pin) && now === PICK) status('');
    render();
  }
  const pinsOf = (p) => [...insOf(p).map((k) => ({ id: p.id, pin: k, ...inPos(p, k) })), ...(PARTS[p.type].out === null ? [] : [{ id: p.id, pin: 'out', ...outPos(p) }])];
  const near = (list, m, max) => list.map((q) => ({ q, l: Math.hypot(q.x - m.x, q.y - m.y) })).filter((o) => o.l < max).sort((a, b) => a.l - b.l).map((o) => o.q)[0];
  const spotOf = (a) => pinsOf(part(a.id)).find((q) => q.pin === a.pin);
  const inside = (p, m) => m.x >= X(p) && m.x <= X(p) + geo(p).w && m.y >= Y(p) && m.y <= Y(p) + geo(p).h;
  // 足 a とつなぐ相手。足のすぐ近くならその足、部品の上なら空いている足のうち近いもの、それ以外は 26 以内の足
  function partner(a, m) {
    const all = c.parts.flatMap(pinsOf).filter((q) => (q.pin === 'out') !== (a.pin === 'out'));
    const on = near(all, m, 16);
    if (on) return on;
    const p = [...c.parts].reverse().find((q) => q.id !== a.id && inside(q, m));
    if (!p) return near(all, m, 26);
    return near(all.filter((q) => q.id === p.id && (q.pin === 'out' || !c.wires.some((w) => w.to[0] === q.id && w.to[1] === q.pin))), m, Infinity);
  }

  svg.addEventListener('pointerdown', (ev) => {
    if (drag) return; // 2本目の指
    const g = ev.target.closest('.part');
    const w = ev.target.closest('.wire-hit');
    const m = at(ev);
    document.activeElement.blur();
    // 足の反応する範囲は重なることがあるので、いちばん近い足をとる
    const pin = ev.target.closest('.pin') && near(c.parts.flatMap(pinsOf), m, 17);
    drag = { x: ev.clientX, y: ev.clientY, arm: sel && sel.pin };
    if (pin) Object.assign(drag, { pin: { id: pin.id, pin: pin.pin }, from: pin });
    else if (g) {
      const p = part(g.dataset.id);
      Object.assign(drag, { part: p, dx: m.x - X(p), dy: m.y - Y(p), before: JSON.stringify(c) });
      // ここで描き直すと、指が触れた絵が消えて touchstart が届かず、スクロールに取られる。印だけ付けかえる
      if (!drag.arm) for (const e of svg.querySelectorAll('.part, .wire')) e.classList.toggle('sel', e === g);
    } else { drag.wire = w ? { wire: +w.dataset.wire } : null; return; } // 余白と線は、離したときに決める（スクロールかもしれない）
    svg.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    // 少しのぶれは、押しただけとみなす
    if (!drag.far && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < (ev.pointerType === 'mouse' ? 4 : 8)) return;
    drag.far = true;
    const m = at(ev);
    if (drag.pin) {
      const f = drag.from;
      $('#temp').setAttribute('d', vertical ? `M${f.x} ${f.y}V${Math.round((f.y + m.y) / 2)}H${m.x}V${m.y}` : `M${f.x} ${f.y}H${Math.round((f.x + m.x) / 2)}V${m.y}H${m.x}`);
      // いま離すとつながる足を大きく見せる
      const q = partner(drag.pin, m);
      for (const e of svg.querySelectorAll('.pin')) {
        e.classList.toggle('aim', !!q && e.dataset.id === q.id && e.dataset.pin === q.pin);
        // 引いている間も、つなげる足を脈動させる
        e.classList.toggle('can', (e.dataset.pin === 'out') !== (drag.pin.pin === 'out') && (e.dataset.pin === 'out' || !e.classList.contains('on')));
      }
    } else if (drag.part) {
      const [x, y] = [X(drag.part), Y(drag.part)];
      place(drag.part, m.x - drag.dx, m.y - drag.dy);
      if (X(drag.part) !== x || Y(drag.part) !== y) { drag.moved = true; sel = { part: drag.part.id }; render(); }
    }
  });
  svg.addEventListener('pointerup', (ev) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const m = at(ev);
    if (d.pin && d.far) {
      const q = partner(d.pin, m);
      if (q) connect(d.pin, q); else render();
    } else if (d.pin) {
      const same = d.arm && d.arm.id === d.pin.id && d.arm.pin === d.pin.pin;
      if (d.arm && (d.arm.pin === 'out') !== (d.pin.pin === 'out')) connect(d.arm, d.pin);
      else choose(same ? null : { pin: d.pin }); // 同じ足をもう一度押したらやめる
    } else if (d.moved) moved(d);
    else if (d.part && d.far) choose({ part: d.part.id });
    else if (!d.far) {
      const q = d.arm && partner(d.arm, m);
      if (q) connect(d.arm, q); else choose(d.part ? { part: d.part.id } : d.wire);
    }
  });
  const moved = (d) => { undo.push(d.before); save.circuits[stage.id] = c; persist(); render(); };
  svg.addEventListener('pointercancel', () => { const d = drag; drag = null; if (d && d.moved) moved(d); else render(); });
  // SVG の中の部品には CSS の touch-action が効かず、指で引くと紙のスクロールに取られる。足と部品の上だけスクロールを止める
  svg.addEventListener('touchstart', (ev) => { if (ev.target.closest('.pin, .part')) ev.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input') || ($('#list') ? $('#list').open : $('#play').hidden)) return;
    if (ev.key === 'Escape' && sel && sel.pin) choose(null);
    if (ev.key === 'Delete' || ev.key === 'Backspace') { remove(); ev.preventDefault(); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { doUndo(); ev.preventDefault(); }
  });
  $('#val').addEventListener('change', () => {
    const p = sel && sel.part && part(sel.part);
    if (!p) return;
    commit();
    p.v = Math.min(999, Math.max(p.type === 'cnt' ? 1 : 0, Math.trunc(Number($('#val').value)) || 0));
    $('#val').value = p.v;
    changed();
  });
  $('#undo').addEventListener('click', doUndo);
  $('#del').addEventListener('click', remove);

  // ───── クロック ─────
  // n … 1度に進めるクロックの数
  function tick(n = 1) {
    if (!run || run.st.status !== 'run') { stop(); run = E.create(stage, c, stage.inbox); }
    sel = null;
    const from = run.st.log.length;
    let st = run.clock();
    for (let i = 1; i < n && st.status === 'run'; i++) st = run.clock();
    if (window.CLOCK_SOUND) window.CLOCK_SOUND.printed(stage, st.log, from, n > 1);
    if (st.status === 'error') { halt(); status(st.message, 'bad'); sound('fail'); }
    if (st.status === 'win') { halt(); finish(); }
    render();
    if (vertical && st.status !== 'run') $('#status').scrollIntoView({ block: 'center' }); // 回路図が長くて結果が見えないことがある
    return st.status === 'run';
  }
  function halt() { clearInterval(timer); timer = null; $('#run').textContent = '▶ 動かす'; }
  function finish() {
    const r = E.check(stage, c);
    if (!r.ok) {
      status(stage.w ? `お手本は通ったけど、別の絵で失敗しました。${r.message}` : `お手本は通ったけど、別の手紙（${r.inbox.map((v) => E.fmt(stage.mode, v)).join(' ')}）で失敗しました。${r.message}`, 'bad');
      sound('fail');
      return;
    }
    const n = E.count(c);
    sound('done');
    if (n <= stage.goal) sound('star');
    save.best[stage.id] = Math.min(n, save.best[stage.id] === undefined ? Infinity : save.best[stage.id]);
    persist();
    status(`${stage.w ? '印刷' : '配達'}完了！ 部品 ${n}個${n <= stage.goal ? '（目標達成）' : `。目標は ${stage.goal}個`}`, 'ok');
    $('#note').textContent = stage.note;
    $('#next').textContent = idx + 1 < STAGES.length ? '次のステージへ' : 'ステージ一覧へ';
    $('#win').hidden = false;
    if (stage.w && !vertical) $('#win').scrollIntoView({ block: 'nearest' });
    nav();
  }
  $('#next').addEventListener('click', () => { if (idx + 1 < STAGES.length) open(idx + 1); else showList(); });
  // 縦向きでは、回路図まで送ってあると絵が見えない
  const showPicture = () => { if (vertical && stage.w) $('#scope').scrollIntoView({ block: 'center' }); };
  $('#run').addEventListener('click', () => {
    if (timer) { halt(); return; }
    showPicture();
    // 絵は、1行目だけゆっくり見せて、あとは早送りする
    if (tick()) { timer = stage.w ? setInterval(() => tick(run && run.st.t >= stage.w ? 4 : 1), save.speed || 80) : setInterval(() => tick(), 700); $('#run').textContent = '⏸ 一時停止'; }
  });
  $('#clock').addEventListener('click', () => { halt(); tick(); });
  if ($('#line')) $('#line').addEventListener('click', () => { halt(); showPicture(); tick(stage.w - (run && run.st.status === 'run' ? run.st.t % stage.w : 0)); });
  $('#reset').addEventListener('click', () => { stop(); render(); });

  function nav() {
    $('#count').textContent = `★ ${STAGES.filter((s) => save.best[s.id] <= s.goal).length} / ${STAGES.length}`;
    $('#prev').disabled = idx === 0;
    $('#fwd').disabled = idx === STAGES.length - 1;
    if ($('#cards')) $('#cards').innerHTML = CHAPTERS.map((ch) => `<h3>${ch.name}</h3><div class="cards">${ch.stages.map((s) => {
      const i = STAGES.indexOf(s);
      const b = save.best[s.id];
      return `<button data-i="${i}"${i === idx ? ' class="on"' : ''}><b>${i + 1}. ${s.title}</b><span>${b === undefined ? `目標 ${s.goal}個` : b <= s.goal ? `★ 部品 ${b}個` : `クリア 部品 ${b}個（目標 ${s.goal}）`}</span></button>`;
    }).join('')}</div>`).join('');
  }
  // ステージ一覧は、暗号の版ではダイアログ、切手づくりでは別の画面（../picture/screens.js）
  const showList = () => { if ($('#list')) $('#list').showModal(); else window.CLOCK_SCREENS.show('select'); };
  $('#open-list').addEventListener('click', showList);
  if ($('#list')) {
    $('#cards').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { $('#list').close(); open(+b.dataset.i); } });
    $('#close-list').addEventListener('click', () => $('#list').close());
    $('#list').addEventListener('click', (ev) => { if (ev.target === $('#list')) $('#list').close(); });
  }
  $('#prev').addEventListener('click', () => open(idx - 1));
  $('#fwd').addEventListener('click', () => open(idx + 1));
  function open(i) {
    stop();
    idx = i;
    stage = STAGES[i];
    save.last = stage.id;
    c = save.circuits[stage.id] || fresh();
    if (!stage.gate) c.wires = c.wires.filter((w) => w.to[1] !== 'en'); // 見えない足に、前につないだ線を残さない
    settle();
    undo = [];
    sel = null;
    persist();
    $('#title').textContent = `${i + 1}. ${stage.title}`;
    $('#table').innerHTML = stage.pal ? stage.pal.map((v, k) => `<span>${k}<b style="background:${v}"></b></span>`).join('') : stage.table ? stage.table.map((v, k) => `<span>${E.fmt('letter', k)}<b>${E.fmt('letter', v)}</b></span>`).join('') : '';
    $('#parts').innerHTML = stage.parts.map((t) => { const d = PARTS[t]; return `<button data-type="${t}"><svg viewBox="0 0 ${d.w} ${d.h}">${draw({ type: t, v: d.v })}</svg>${d.name}</button>`; }).join('');
    texts();
    nav();
    render();
  }
  function texts() {
    $('#text').innerHTML = `${words(stage.text)}${stage.goal ? ` 目標は部品 ${stage.goal}個。` : ''}`;
    for (const b of document.querySelectorAll('#parts button')) b.title = words(PARTS[b.dataset.type].help);
    $('#dir').textContent = vertical ? '横向きに' : '縦向きに';
    $('#sheet').classList.toggle('vertical', vertical);
    document.body.classList.toggle('vertical', vertical);
  }
  // ふだんは画面に合わせる（縦長の画面なら縦向き）。ボタンで選んだ向きがあればそちら
  const tall = window.matchMedia('(max-width: 600px), (max-width: 1100px) and (orientation: portrait)');
  const wantV = () => (save.dir ? save.dir === 'v' : tall.matches);
  function turn() {
    if (vertical === wantV()) return;
    vertical = !vertical;
    drag = null;
    settle();
    persist();
    texts();
    if (run && run.st.status === 'error') status(run.st.message, 'bad');
    render();
  }
  $('#dir').addEventListener('click', () => { save.dir = vertical ? 'h' : 'v'; turn(); });
  tall.addEventListener('change', turn);
  vertical = wantV();
  $('#parts').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) addPart(b.dataset.type); });
  open(Math.max(0, STAGES.findIndex((s) => s.id === save.last)));

  // ほかの画面から使う入り口。dir は '' なら自動、speed は1回進むまでのミリ秒
  window.CLOCK_APP = {
    open,
    halt,
    best: (s) => save.best[s.id],
    get: () => ({ dir: save.dir || '', speed: save.speed || 80 }),
    set(x) { Object.assign(save, x); persist(); turn(); },
    erase() { save.circuits = {}; save.best = {}; open(0); },
  };
})();
