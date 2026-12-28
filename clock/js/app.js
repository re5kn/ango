// クロック回路の画面（回路の編集・クロック・タイミングチャート）
(function () {
  const E = window.CLOCK_ENGINE;
  const STAGES = window.CLOCK_STAGES;
  const wires = window.CLOCK_WIRES.wires;
  const CHAPTERS = window.CLOCK_CHAPTERS;
  const { PARTS } = E;
  const $ = (s) => document.querySelector(s);
  const svg = $('#svg');
  const W = 960;
  let H = 400; // 部品の多いステージでは高くする
  const KEY = 'himitsu-clock-v1';
  const save = { circuits: {}, best: {}, last: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 保存できない環境 */ }
  // 7ステージだったころの記録は、番号でおぼえている
  if (typeof save.last === 'number') save.last = ['wire', 'caesar', 'vigenere', 'null', 'cbc', 'stream', 'rsa'][save.last];
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };

  let idx = 0;
  let stage;
  let c; // 回路
  let sel = null; // { part } か { wire }
  let undo = [];
  let run = null;
  let timer = null;
  let drag = null;

  const part = (id) => c.parts.find((p) => p.id === id);
  const outPos = (p) => ({ x: p.x + PARTS[p.type].w, y: p.y + PARTS[p.type].out });
  const inPos = (p, k) => ({ x: p.x, y: p.y + PARTS[p.type].ins[k] });
  // 画面に出す入力の足。OUT の「送る」は、使うステージだけ
  const insOf = (p) => Object.keys(PARTS[p.type].ins).filter((k) => k !== 'en' || stage.gate);
  const fresh = () => ({ parts: [{ id: 'in', type: 'in', x: 40, y: 80 }, { id: 'out', type: 'out', x: 820, y: 80 }], wires: [] });

  // ───── 部品の絵 ─────
  function draw(p) {
    const d = PARTS[p.type];
    const v = d.v === undefined ? '' : p.type === 'cnt' ? `0〜${Math.max(0, p.v - 1)}` : E.fmt('num', p.v);
    const legs = insOf(p).map((k) => `M0 ${d.ins[k]}H26`).join('') + (d.out === null ? '' : `M${d.w - 26} ${d.out}H${d.w}`);
    let s = `<path class="leg" d="${legs}"/>`;
    if (p.type === 'in') s += '<path class="body" d="M0 4H54L70 20L54 36H0Z"/><text x="30" y="25">IN</text>';
    else if (p.type === 'out') s += '<rect class="body" x="20" y="2" width="78" height="' + (stage.gate ? 56 : 36) + '"/><circle class="clk" cx="80" cy="20" r="9"/><path class="clk" d="M74 14L86 26M86 14L74 26"/><text x="46" y="25">OUT</text>' + (stage.gate ? '<text class="small" x="38" y="45">送る</text>' : '');
    else if (p.type === 'const') s += `<rect class="body" x="2" y="5" width="50" height="30" rx="15"/><text x="27" y="25">${v}</text>`;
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
  const PREFIX = { const: 'K', reg: 'FF', cnt: 'CT', mux: 'SW' };
  function render() {
    const links = c.wires.map((w) => ({ a: outPos(part(w.from)), b: inPos(part(w.to[0]), w.to[1]), from: w.from, to: w.to.join('.') }));
    // 部品番号の上も通らないように、上へ少し広げる
    const rects = c.parts.map((p) => ({ x: p.x, y: p.y - 14, w: PARTS[p.type].w, h: PARTS[p.type].h + 14 }));
    const r = wires(links, rects);
    const st = run && run.st;
    let s = '<defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e3e7e0"/></pattern></defs><rect width="960" height="' + H + '" fill="url(#g)"/>';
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
      s += `<g class="${cls}" data-id="${p.id}" transform="translate(${p.x} ${p.y})"><title>${d.name}：${p.type === 'out' && !stage.gate ? '送る手紙' : d.help}</title><rect width="${d.w}" height="${d.h}" fill="transparent"/>${draw(p)}${d.fixed ? '' : `<text class="ref" x="${p.type === 'const' ? 27 : 45}" y="-5">${k}${num[k]}</text>`}</g>`;
    }
    for (const p of c.parts) {
      const d = PARTS[p.type];
      const pin = (pos, k, on) => `<g class="pin${on ? ' on' : ''}" data-id="${p.id}" data-pin="${k}"><circle class="hit" cx="${pos.x}" cy="${pos.y}" r="${k === 'out' ? 16 : 10}"/><circle class="end" cx="${pos.x}" cy="${pos.y}" r="4.5"/></g>`;
      for (const k of insOf(p)) s += pin(inPos(p, k), k, c.wires.some((w) => w.to[0] === p.id && w.to[1] === k));
      if (d.out !== null) s += pin(outPos(p), 'out', c.wires.some((w) => w.from === p.id));
      if (st && p.id in st.values && p.type !== 'const') {
        const t = E.fmt(stage.mode === 'letter' && !['cnt', 'eq', 'gt'].includes(p.type) ? 'letter' : 'num', st.values[p.id]);
        const o = outPos(p);
        const w = 12 + t.length * 9;
        s += `<g class="read" pointer-events="none"><rect x="${o.x - w / 2}" y="${o.y - 27}" width="${w}" height="19" rx="3"/><text x="${o.x}" y="${o.y - 13}">${t}</text></g>`;
      }
    }
    svg.innerHTML = `${s}<path class="wire" id="temp" pointer-events="none"/>`;
    const p = sel && sel.part && part(sel.part);
    $('#val-box').hidden = !(p && PARTS[p.type].v !== undefined);
    if (p && document.activeElement !== $('#val')) $('#val').value = p.v;
    if (p) $('#val-name').textContent = { const: '値', reg: '初めの値', cnt: 'いくつで0にもどる' }[p.type] || '';
    $('#undo').disabled = !undo.length;
    $('#del').disabled = !sel || (p && PARTS[p.type].fixed);
    scope();
  }

  // ───── タイミングチャート ─────
  function scope() {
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
    if (st.t > 6) $('#scope').scrollLeft = (st.t - 6) * D;
  }

  // ───── 編集 ─────
  function commit() { undo.push(JSON.stringify(c)); if (undo.length > 60) undo.shift(); }
  function changed() { stop(); save.circuits[stage.id] = c; persist(); render(); }
  function status(t, cls = '') { $('#status').textContent = t; $('#status').className = cls; }
  function stop() { clearInterval(timer); timer = null; run = null; $('#win').hidden = true; $('#run').textContent = '▶ 動かす'; status(''); }
  function place(p, x, y) {
    const d = PARTS[p.type];
    p.x = Math.min(W - d.w - 10, Math.max(10, Math.round(x / 10) * 10));
    p.y = Math.min(H - d.h - 10, Math.max(20, Math.round(y / 10) * 10));
  }
  function addPart(type) {
    commit();
    let n = 1;
    while (part('p' + n)) n++;
    const p = { id: 'p' + n, type };
    if (PARTS[type].v !== undefined) p.v = PARTS[type].v;
    // 空いている場所をさがす
    const free = (x, y) => c.parts.every((q) => x > q.x + PARTS[q.type].w + 10 || x + PARTS[type].w + 10 < q.x || y > q.y + PARTS[q.type].h + 16 || y + PARTS[type].h + 16 < q.y);
    let spot = [400, 300];
    find: for (let y = 170; y < H - 70; y += 90) for (let x = 200; x < 760; x += 130) if (free(x, y)) { spot = [x, y]; break find; }
    place(p, ...spot);
    c.parts.push(p);
    sel = { part: p.id };
    changed();
  }
  function connect(a, b) {
    // a, b: { id, pin }
    if ((a.pin === 'out') === (b.pin === 'out')) return;
    const [o, i] = a.pin === 'out' ? [a, b] : [b, a];
    commit();
    c.wires = c.wires.filter((w) => !(w.to[0] === i.id && w.to[1] === i.pin));
    c.wires.push({ from: o.id, to: [i.id, i.pin] });
    sel = null;
    changed();
  }
  function remove() {
    if (!sel || (sel.part && PARTS[part(sel.part).type].fixed)) return;
    commit();
    if (sel.part) {
      c.parts = c.parts.filter((p) => p.id !== sel.part);
      c.wires = c.wires.filter((w) => w.from !== sel.part && w.to[0] !== sel.part);
    } else c.wires.splice(sel.wire, 1);
    sel = null;
    changed();
  }
  function doUndo() { if (undo.length) { c = JSON.parse(undo.pop()); sel = null; changed(); } }
  const at = (ev) => { const r = svg.getBoundingClientRect(); return { x: ((ev.clientX - r.left) * W) / r.width, y: ((ev.clientY - r.top) * H) / r.height }; };
  // 指やマウスにいちばん近い足（26 以内）
  function nearPin(m, want) {
    let best = null;
    for (const p of c.parts) {
      const d = PARTS[p.type];
      const list = insOf(p).map((k) => [k, inPos(p, k)]);
      if (d.out !== null) list.push(['out', outPos(p)]);
      for (const [k, q] of list) {
        if ((k === 'out') !== want) continue;
        const l = Math.hypot(q.x - m.x, q.y - m.y);
        if (l < 26 && (!best || l < best.l)) best = { l, id: p.id, pin: k };
      }
    }
    return best;
  }

  svg.addEventListener('pointerdown', (ev) => {
    const pin = ev.target.closest('.pin');
    const g = ev.target.closest('.part');
    const w = ev.target.closest('.wire-hit');
    const m = at(ev);
    document.activeElement.blur();
    if (pin) {
      const { id, pin: k } = pin.dataset;
      drag = { pin: { id, pin: k }, from: k === 'out' ? outPos(part(id)) : inPos(part(id), k) };
    } else if (g) {
      const p = part(g.dataset.id);
      sel = { part: p.id };
      drag = { part: p, dx: m.x - p.x, dy: m.y - p.y, before: JSON.stringify(c) };
      render();
    } else { sel = w ? { wire: +w.dataset.wire } : null; render(); return; }
    svg.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const m = at(ev);
    if (drag.pin) {
      const mid = Math.round((drag.from.x + m.x) / 2);
      $('#temp').setAttribute('d', `M${drag.from.x} ${drag.from.y}H${mid}V${m.y}H${m.x}`);
    } else {
      const [x, y] = [drag.part.x, drag.part.y];
      place(drag.part, m.x - drag.dx, m.y - drag.dy);
      if (drag.part.x !== x || drag.part.y !== y) { drag.moved = true; render(); }
    }
  });
  svg.addEventListener('pointerup', (ev) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.pin) {
      const q = nearPin(at(ev), d.pin.pin !== 'out');
      if (q) connect(d.pin, q); else render();
    } else if (d.moved) { undo.push(d.before); save.circuits[stage.id] = c; persist(); render(); }
  });
  svg.addEventListener('pointercancel', () => { drag = null; render(); });
  document.addEventListener('keydown', (ev) => {
    if (ev.target.closest('input') || $('#list').open) return;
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
  function tick() {
    if (!run || run.st.status !== 'run') { stop(); run = E.create(stage, c, stage.inbox); }
    sel = null;
    const st = run.clock();
    if (st.status === 'error') { halt(); status(st.message, 'bad'); }
    if (st.status === 'win') { halt(); finish(); }
    render();
    return st.status === 'run';
  }
  function halt() { clearInterval(timer); timer = null; $('#run').textContent = '▶ 動かす'; }
  function finish() {
    const r = E.check(stage, c);
    if (!r.ok) {
      status(`お手本は通ったけど、別の手紙（${r.inbox.map((v) => E.fmt(stage.mode, v)).join(' ')}）で失敗しました。${r.message}`, 'bad');
      return;
    }
    const n = E.count(c);
    save.best[stage.id] = Math.min(n, save.best[stage.id] === undefined ? Infinity : save.best[stage.id]);
    persist();
    status(`配達完了！ 部品 ${n}個${n <= stage.goal ? '（目標達成）' : `。目標は ${stage.goal}個`}`, 'ok');
    $('#note').textContent = stage.note;
    $('#next').textContent = idx + 1 < STAGES.length ? '次のステージへ' : 'ステージ一覧へ';
    $('#win').hidden = false;
    nav();
  }
  $('#next').addEventListener('click', () => { if (idx + 1 < STAGES.length) open(idx + 1); else $('#list').showModal(); });
  $('#run').addEventListener('click', () => {
    if (timer) { halt(); return; }
    if (tick()) { timer = setInterval(tick, 700); $('#run').textContent = '⏸ 一時停止'; }
  });
  $('#clock').addEventListener('click', () => { halt(); tick(); });
  $('#reset').addEventListener('click', () => { stop(); render(); });

  function nav() {
    $('#count').textContent = `★ ${STAGES.filter((s) => save.best[s.id] <= s.goal).length} / ${STAGES.length}`;
    $('#prev').disabled = idx === 0;
    $('#fwd').disabled = idx === STAGES.length - 1;
    $('#cards').innerHTML = CHAPTERS.map((ch) => `<h3>${ch.name}</h3><div class="cards">${ch.stages.map((s) => {
      const i = STAGES.indexOf(s);
      const b = save.best[s.id];
      return `<button data-i="${i}"${i === idx ? ' class="on"' : ''}><b>${i + 1}. ${s.title}</b><span>${b === undefined ? `目標 ${s.goal}個` : b <= s.goal ? `★ 部品 ${b}個` : `クリア 部品 ${b}個（目標 ${s.goal}）`}</span></button>`;
    }).join('')}</div>`).join('');
  }
  $('#cards').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { $('#list').close(); open(+b.dataset.i); } });
  $('#open-list').addEventListener('click', () => $('#list').showModal());
  $('#close-list').addEventListener('click', () => $('#list').close());
  $('#list').addEventListener('click', (ev) => { if (ev.target === $('#list')) $('#list').close(); });
  $('#prev').addEventListener('click', () => open(idx - 1));
  $('#fwd').addEventListener('click', () => open(idx + 1));
  function open(i) {
    stop();
    idx = i;
    stage = STAGES[i];
    save.last = stage.id;
    H = stage.goal > 6 ? 540 : 400;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    c = save.circuits[stage.id] || fresh();
    if (!stage.gate) c.wires = c.wires.filter((w) => w.to[1] !== 'en'); // 見えない足に、前につないだ線を残さない
    undo = [];
    sel = null;
    persist();
    $('#title').textContent = `${i + 1}. ${stage.title}`;
    $('#text').innerHTML = `${stage.text}${stage.goal ? ` 目標は部品 ${stage.goal}個。` : ''}`;
    $('#table').innerHTML = stage.table ? stage.table.map((v, k) => `<span>${E.fmt('letter', k)}<b>${E.fmt('letter', v)}</b></span>`).join('') : '';
    $('#parts').innerHTML = stage.parts.map((t) => { const d = PARTS[t]; return `<button data-type="${t}" title="${d.help}"><svg viewBox="0 0 ${d.w} ${d.h}">${draw({ type: t, v: d.v })}</svg>${d.name}</button>`; }).join('');
    nav();
    render();
  }
  $('#parts').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) addPart(b.dataset.type); });
  open(Math.max(0, STAGES.findIndex((s) => s.id === save.last)));
})();
