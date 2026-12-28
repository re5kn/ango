// ノードエディタ（グラフを描いて、ドラッグで編集する部分）
// 外から使う: const ed = NodeEditor(el, { onChange, onView }); ed.load(graph, stage); ed.graph(); ed.showRun(...)
(function () {
  const E = window.NODE_ENGINE;
  const DEFS = E.DEFS;
  const VERT = window.NODE_VERTICAL;
  const FN = window.NODE_FUNCTIONS;
  const CIRC = window.NODE_CIRCUIT;
  const CAT_NAME = { post: '郵便', flow: 'ながれ', var: '変数', math: '計算', logic: 'くらべる', func: '関数' };
  const CAT_ORDER = ['post', 'flow', 'var', 'math', 'logic', 'func'];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function NodeEditor(root, opts = {}) {
    root.innerHTML = `
      <div class="ne-world">
        <svg class="ne-wires" width="1" height="1"><g class="ne-links"></g><path class="ne-temp"/></svg>
        <div class="ne-nodes"></div>
      </div>
      <div class="ne-title-block" aria-hidden="true"></div>
      <div class="ne-box" hidden></div>
      <div class="ne-note" role="status" hidden></div>
      <div class="ne-qmenu" hidden><input type="search" placeholder="ノードをさがす" aria-label="ノードをさがす"><div class="ne-qlist"></div></div>`;
    const world = root.querySelector('.ne-world');
    const nodesEl = root.querySelector('.ne-nodes');
    const linksEl = root.querySelector('.ne-links');
    const tempEl = root.querySelector('.ne-temp');
    const boxEl = root.querySelector('.ne-box');
    const noteEl = root.querySelector('.ne-note');
    const qmenu = root.querySelector('.ne-qmenu');
    const qinput = qmenu.querySelector('input');
    const qlist = qmenu.querySelector('.ne-qlist');

    let prog = { nodes: [], links: [], functions: [] }; // グラフ全体（関数も）
    let cur = null; // ひらいているグラフ。null はイベントグラフ、ほかは関数の id
    let g = prog; // ひらいているグラフのノードと線
    let views = {}; // グラフごとの、見ていた場所
    let picking = false; // 範囲選択
    let stage = null;
    let view = { x: 40, y: 40, z: 1 };
    let sel = new Set();
    let selLink = null;
    let undo = [];
    let redo = [];
    let locked = false;
    let vertical = false; // 縦向き：線が上から下へ流れる
    let look = 'node'; // 見た目：node（ふつう）・sheet（紙の回路図）・board（プリント基板）
    let run = null; // 実行のようす { stack, out, paths, error }
    let runInfo = { active: null, from: null, path: '', out: {}, error: null }; // そのうち、ひらいているグラフの分
    let seq = 1;

    // ───── 基本 ─────
    const byId = (id) => g.nodes.find((n) => n.id === id);
    const D = (n) => E.defOf(n, prog.functions);
    const isFixed = (n) => n.type === 'start' || n.type === 'entry' || (n.type === 'ret' && D(n).ins.every((p) => p.kind !== 'exec'));
    // 置き場所は向きごとに別々におぼえる（横は x, y、縦は vx, vy）
    const posX = (n) => (vertical ? n.vx : n.x);
    const posY = (n) => (vertical ? n.vy : n.y);
    const setPos = (n, x, y) => {
      if (look !== 'node') { x = Math.round(x / 10) * 10; y = Math.round(y / 10) * 10; } // 線がまっすぐになるように格子にそろえる
      if (vertical) { n.vx = Math.round(x); n.vy = Math.round(y); } else { n.x = Math.round(x); n.y = Math.round(y); }
    };
    const newId = () => {
      let id;
      do id = 'n' + seq++; while (byId(id));
      return id;
    };
    const snapshot = () => JSON.stringify({ prog, cur });
    function restore(s) {
      const was = cur;
      ({ prog, cur } = JSON.parse(s));
      g = FN.graphOf(prog, cur);
      if (was !== cur) showGraph(was);
    }
    function commit() {
      undo.push(snapshot());
      if (undo.length > 80) undo.shift();
      redo = [];
    }
    function changed() {
      render();
      if (opts.onChange) opts.onChange();
    }
    function applyView() {
      world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
      root.style.backgroundPosition = `${view.x}px ${view.y}px`;
      root.style.backgroundSize = `${24 * view.z}px ${24 * view.z}px, ${24 * view.z}px ${24 * view.z}px, ${120 * view.z}px ${120 * view.z}px, ${120 * view.z}px ${120 * view.z}px`;
    }
    const toWorld = (cx, cy) => {
      const r = root.getBoundingClientRect();
      return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z };
    };

    // ───── 描画 ─────
    function nodeTitle(n) {
      const d = D(n);
      if (n.type === 'list') return stage && stage.list ? stage.list.name : d.title;
      return d.title;
    }
    function varSelect(n) {
      const names = stage ? stage.vars.map((v) => v.name) : [];
      if (n.var && !names.includes(n.var)) names.push(n.var);
      return `<select class="ne-var" data-id="${n.id}" aria-label="変数">${names.map((v) => `<option${v === n.var ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
    }
    const linkedIn = (id, pin) => g.links.some((l) => l.to[0] === id && l.to[1] === pin);
    const linkedOut = (id, pin) => g.links.some((l) => l.from[0] === id && l.from[1] === pin);

    function pinHtml(n, p, side) {
      const linked = side === 'in' ? linkedIn(n.id, p.name) : linkedOut(n.id, p.name);
      let val = '';
      if (side === 'in' && p.kind === 'num' && !linked) {
        const v = n.vals && n.vals[p.name] !== undefined ? n.vals[p.name] : p.def;
        val = `<input class="ne-val" data-id="${n.id}" data-pin="${p.name}" value="${esc(v)}" inputmode="numeric" aria-label="${esc(p.label || '数')}">`;
      }
      const lbl = p.label ? `<span class="ne-lbl">${esc(p.label)}</span>` : '';
      const dot = `<span class="ne-pin k-${p.kind}${linked ? ' on' : ''}" data-id="${n.id}" data-pin="${p.name}" data-side="${side}" data-kind="${p.kind}">${p.kind === 'exec' ? `<svg viewBox="0 0 12 12"><path d="M1 1H6L11 6L6 11H1Z"/></svg>${look === 'node' ? '' : '<span class="ne-end"></span>'}` : '<i></i>'}</span>${look !== 'node' && side === 'in' && p.kind === 'exec' ? '<svg class="ne-clk" viewBox="0 0 8 12"><path d="M0 1L7 6L0 11"/></svg>' : ''}`;
      const badge = side === 'out' && p.kind !== 'exec' ? `<span class="ne-watch" data-key="${n.id}.${p.name}"></span>` : '';
      if (vertical) return `<span class="ne-cell ${side} k-${p.kind}">${dot}${lbl}${val}${badge}</span>`;
      return side === 'in' ? `<span class="ne-cell in">${dot}${lbl}${val}</span>` : `<span class="ne-cell out">${badge}${lbl}${dot}</span>`;
    }

    const nodeCls = (n) => {
      const d = D(n);
      const cls = ['ne-node', 'cat-' + d.cat, 't-' + n.type];
      if (d.compact) cls.push('compact');
      if (n.type === 'get') cls.push('getter');
      if (sel.has(n.id)) cls.push('sel');
      if (runInfo.active === n.id) cls.push('active');
      if (runInfo.error === n.id) cls.push('err');
      return cls.join(' ');
    };
    const headHtml = (n) => {
      const d = D(n);
      const ico = look !== 'node' ? CIRC.glyph(n.type) : d.cat === 'event' || n.type === 'entry' ? '◆' : d.pure && n.type !== 'call' ? '' : 'ƒ';
      const open = n.type === 'call' ? `<button class="ne-open" data-fn="${n.fn}" title="関数の中身をひらく">ひらく</button>` : '';
      return `<div class="ne-head"><span class="ne-ico">${ico}</span><span class="ne-title">${esc(nodeTitle(n))}</span>${d.hasVar ? varSelect(n) : ''}${open}</div>`;
    };
    // 回路図の見た目のときの、部品番号と計算ノードの記号
    let refs = {};
    const refAttr = (n) => (refs[n.id] ? ` data-ref="${refs[n.id]}"` : '');
    const shape = (n) => (look !== 'node' && D(n).compact && n.type !== 'get' ? CIRC.symbol(n.type, vertical) : '');
    // 縦向きのノード：入力ピンは上のふち、出力ピンは下のふち
    function nodeHtmlV(n) {
      const d = D(n);
      const pins = (list, side) => (list.length ? `<div class="ne-pins ${side}">${list.map((p) => pinHtml(n, p, side)).join('')}</div>` : '');
      const mid = n.type === 'get' ? varSelect(n) : d.compact ? `<div class="ne-sym">${esc(d.sym)}</div>` : headHtml(n);
      return `<div class="${nodeCls(n)}" data-id="${n.id}"${refAttr(n)} style="left:${n.vx}px;top:${n.vy}px" title="${esc(d.help || d.title)}">${shape(n)}${pins(d.ins, 'in')}${mid}${pins(d.outs, 'out')}</div>`;
    }

    function nodeHtml(n) {
      if (vertical) return nodeHtmlV(n);
      const d = D(n);
      const rows = Math.max(d.ins.length, d.outs.length);
      let body = '';
      for (let i = 0; i < rows; i++) {
        body += `<div class="ne-row">${d.ins[i] ? pinHtml(n, d.ins[i], 'in') : '<span class="ne-cell in"></span>'}${d.outs[i] ? pinHtml(n, d.outs[i], 'out') : '<span class="ne-cell out"></span>'}</div>`;
      }
      let head = '';
      if (n.type === 'get') {
        body = `<div class="ne-row">${varSelect(n)}${pinHtml(n, d.outs[0], 'out')}</div>`;
      } else if (d.compact) {
        head = `<div class="ne-sym">${esc(d.sym)}</div>`;
      } else {
        head = headHtml(n);
      }
      return `<div class="${nodeCls(n)}" data-id="${n.id}"${refAttr(n)} style="left:${n.x}px;top:${n.y}px" title="${esc(d.help || d.title)}">${shape(n)}${head}<div class="ne-body">${body}</div></div>`;
    }

    function render() {
      refs = look === 'node' ? {} : CIRC.refs(g.nodes);
      nodesEl.innerHTML = g.nodes.map(nodeHtml).join('');
      if (g.nodes.some((n) => !Number.isFinite(posX(n)) || !Number.isFinite(posY(n)))) {
        // この向きではまだ置き場所のないノードがある（別の向きで作ったグラフ）
        arrange();
        nodesEl.innerHTML = g.nodes.map(nodeHtml).join('');
      }
      drawLinks();
      showWatch();
    }

    function pinPos(id, pin, side) {
      const el = nodesEl.querySelector(`.ne-pin[data-id="${id}"][data-pin="${pin}"][data-side="${side}"]`);
      const nEl = nodesEl.querySelector(`.ne-node[data-id="${id}"]`);
      const n = byId(id);
      if (!el || !nEl || !n) return null;
      const a = el.getBoundingClientRect();
      const b = nEl.getBoundingClientRect();
      return { x: posX(n) + (a.left + a.width / 2 - b.left) / view.z, y: posY(n) + (a.top + a.height / 2 - b.top) / view.z };
    }
    const curve = (a, b) => {
      if (look !== 'node') {
        const [mx, my] = [Math.round((a.x + b.x) / 2), Math.round((a.y + b.y) / 2)];
        return vertical ? `M${a.x},${a.y} V${my} H${b.x} V${b.y}` : `M${a.x},${a.y} H${mx} V${b.y} H${b.x}`;
      }
      if (vertical) return VERT.curve(a, b);
      const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
      return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
    };
    const linkCls = (l, i, kind) => {
      const cls = ['ne-link', 'k-' + kind];
      if (selLink === i) cls.push('sel');
      if (runInfo.from && kind === 'exec' && runInfo.from[0] === l.from[0] && runInfo.from[1] === l.from[1]) cls.push('flow');
      return cls.join(' ');
    };
    // 回路図の線：全部の線をまとめて引く
    function drawCircuit() {
      const round = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) });
      const list = [];
      g.links.forEach((l, i) => {
        const a = pinPos(l.from[0], l.from[1], 'out');
        const b = pinPos(l.to[0], l.to[1], 'in');
        if (a && b) list.push({ i, l, a: round(a), b: round(b), from: l.from.join('.'), to: l.to.join('.'), kind: E.pinOf(byId(l.from[0]), 'out', l.from[1], prog.functions).kind });
      });
      const rects = [...nodesEl.querySelectorAll('.ne-node')].map((el) => {
        const n = byId(el.dataset.id);
        return { x: posX(n), y: posY(n), w: el.offsetWidth, h: el.offsetHeight };
      });
      const w = CIRC.wires(list, rects, { vertical, corner: look === 'board' ? 'cut' : 'square', hop: look === 'sheet' });
      const kindAt = (p) => list[w.lines.findIndex((ps) => ps.some((q) => q.x === p.x && q.y === p.y))].kind;
      linksEl.innerHTML = list.map((o, k) => `<path class="ne-hit" data-link="${o.i}" d="${w.paths[k]}"/><path class="${linkCls(o.l, o.i, o.kind)}" d="${w.paths[k]}"/>`).join('')
        + w.dots.map((p) => `<circle class="ne-dot k-${kindAt(p)}" cx="${p.x}" cy="${p.y}" r="${look === 'board' ? 6 : 4}"/>`).join('');
      root.querySelector('.ne-title-block').innerHTML = `<b>${esc(stage ? stage.title : '')}</b><span>${cur ? `関数 ${esc(g.name)}` : 'ヒミツ郵便局 配線図'}</span><span>部品 ${E.countNodes(prog)}</span>`;
    }
    function drawLinks() {
      if (look !== 'node') { drawCircuit(); return; }
      let html = '';
      const rects = {};
      const used = [];
      if (vertical) {
        nodesEl.querySelectorAll('.ne-node').forEach((el) => {
          const n = byId(el.dataset.id);
          rects[n.id] = { x: n.vx, y: n.vy, w: el.offsetWidth, h: el.offsetHeight };
        });
      }
      g.links.forEach((l, i) => {
        const a = pinPos(l.from[0], l.from[1], 'out');
        const b = pinPos(l.to[0], l.to[1], 'in');
        if (!a || !b) return;
        const p = E.pinOf(byId(l.from[0]), 'out', l.from[1], prog.functions);
        const d = vertical
          ? VERT.route({ x: a.x, y: a.y, id: l.from[0], kind: p.kind }, { x: b.x, y: b.y, id: l.to[0] }, rects, used)
          : curve(a, b);
        html += `<path class="ne-hit" data-link="${i}" d="${d}"/><path class="${linkCls(l, i, p.kind)}" d="${d}"/>`;
      });
      linksEl.innerHTML = html;
    }
    function showWatch() {
      const fmt = E.fmtFor(stage ? stage.mode : 'num');
      nodesEl.querySelectorAll('.ne-watch').forEach((el) => {
        const k = el.dataset.key;
        const v = runInfo.out[runInfo.path + k];
        if (typeof v === 'number' || typeof v === 'boolean') {
          el.textContent = fmt(v);
          el.classList.add('on');
        } else {
          el.textContent = '';
          el.classList.remove('on');
        }
      });
    }

    // ───── つなぐ ─────
    function canLink(a, b) {
      // a, b: { id, pin, side, kind }
      if (a.side === b.side || a.id === b.id || a.kind !== b.kind) return false;
      return true;
    }
    function addLink(a, b) {
      const out = a.side === 'out' ? a : b;
      const inp = a.side === 'out' ? b : a;
      g.links = g.links.filter((l) => {
        if (out.kind === 'exec' && l.from[0] === out.id && l.from[1] === out.pin) return false;
        if (out.kind !== 'exec' && l.to[0] === inp.id && l.to[1] === inp.pin) return false;
        return true;
      });
      g.links.push({ from: [out.id, out.pin], to: [inp.id, inp.pin] });
    }
    function breakPin(p) {
      const before = g.links.length;
      const keep = (l) => !(p.side === 'out' ? l.from[0] === p.id && l.from[1] === p.pin : l.to[0] === p.id && l.to[1] === p.pin);
      if (!g.links.some((l) => !keep(l))) return;
      commit();
      g.links = g.links.filter(keep);
      if (g.links.length !== before) changed();
    }
    const pinData = (el) => ({ id: el.dataset.id, pin: el.dataset.pin, side: el.dataset.side, kind: el.dataset.kind });

    // ───── ノードを足す・消す ─────
    function entries() {
      if (!stage) return [];
      const list = [];
      const inPure = cur && g.pure; // 計算だけの関数の中には、計算ノードだけ置ける
      for (const type of stage.nodes) {
        const d = DEFS[type];
        if (inPure && !d.pure) continue;
        if (d.hasVar) {
          for (const v of stage.vars) list.push({ type, var: v.name, cat: d.cat, label: type === 'get' ? `${v.name}` : `セット ${v.name}` });
        } else if (type === 'list') {
          if (stage.list) list.push({ type, cat: d.cat, label: `${stage.list.name}（番号→文字）` });
        } else {
          list.push({ type, cat: d.cat, label: d.sym && d.sym !== d.title ? `${d.title}（${d.sym}）` : d.title });
        }
      }
      if (cur && !g.pure) list.push({ type: 'ret', fn: cur, cat: 'func', label: '結果を返す' });
      for (const f of prog.functions) {
        if (inPure && (!f.pure || f.id === cur)) continue;
        list.push({ type: 'call', fn: f.id, cat: 'func', label: f.name });
      }
      return list;
    }
    function addNode(entry, x, y) {
      const n = { id: newId(), type: entry.type };
      setPos(n, x, y);
      if (entry.var) n.var = entry.var;
      if (entry.fn) n.fn = entry.fn;
      g.nodes.push(n);
      return n;
    }
    function deleteSelected() {
      if (locked) return;
      if (selLink !== null) {
        commit();
        g.links.splice(selLink, 1);
        selLink = null;
        changed();
        return;
      }
      const ids = [...sel].filter((id) => byId(id) && !isFixed(byId(id)));
      if (!ids.length) return;
      commit();
      g.nodes = g.nodes.filter((n) => !ids.includes(n.id));
      g.links = g.links.filter((l) => !ids.includes(l.from[0]) && !ids.includes(l.to[0]));
      sel.clear();
      changed();
    }

    // ───── クイックメニュー（右クリック・線を何もないところで離したとき） ─────
    let qctx = null;
    function openMenu(cx, cy, fromPin) {
      const w = toWorld(cx, cy);
      let list = entries();
      if (fromPin) {
        list = list.filter((e) => {
          const d = D(e);
          const pins = fromPin.side === 'out' ? d.ins : d.outs;
          return pins.some((p) => p.kind === fromPin.kind);
        });
      }
      if (!list.length) return;
      qctx = { w, fromPin, list };
      const r = root.getBoundingClientRect();
      qmenu.hidden = false;
      qmenu.style.left = Math.min(cx - r.left, r.width - 230) + 'px';
      qmenu.style.top = Math.min(cy - r.top, r.height - 280) + 'px';
      qinput.value = '';
      fillMenu();
      setTimeout(() => qinput.focus(), 0);
    }
    function fillMenu() {
      const q = qinput.value.trim();
      const list = qctx.list.filter((e) => !q || e.label.includes(q));
      let html = '';
      for (const cat of CAT_ORDER) {
        const items = list.filter((e) => e.cat === cat);
        if (!items.length) continue;
        html += `<div class="ne-qcat">${CAT_NAME[cat]}</div>`;
        html += items.map((e) => `<button class="ne-qitem cat-${cat}" data-i="${qctx.list.indexOf(e)}">${esc(e.label)}</button>`).join('');
      }
      qlist.innerHTML = html || '<div class="ne-qcat">見つかりません</div>';
    }
    function closeMenu() {
      qmenu.hidden = true;
      qctx = null;
      tempEl.setAttribute('d', '');
    }
    function pickMenu(i) {
      const e = qctx.list[i];
      const { w, fromPin } = qctx;
      commit();
      const up = fromPin && fromPin.side === 'in';
      const n = vertical ? addNode(e, w.x - 20, w.y - (up ? 90 : 8)) : addNode(e, w.x - (up ? 150 : 0), w.y - 16);
      if (fromPin) {
        const d = D(n);
        const pins = fromPin.side === 'out' ? d.ins : d.outs;
        const p = pins.find((pp) => pp.kind === fromPin.kind);
        addLink(fromPin, { id: n.id, pin: p.name, side: fromPin.side === 'out' ? 'in' : 'out', kind: p.kind });
      }
      closeMenu();
      sel = new Set([n.id]);
      changed();
    }
    qinput.addEventListener('input', fillMenu);
    qinput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') closeMenu();
      if (ev.key === 'Enter') {
        const b = qlist.querySelector('.ne-qitem');
        if (b) pickMenu(+b.dataset.i);
      }
    });
    qlist.addEventListener('click', (ev) => {
      const b = ev.target.closest('.ne-qitem');
      if (b) pickMenu(+b.dataset.i);
    });

    // ───── マウス・タッチ ─────
    let drag = null;
    let tap = { id: null, t: 0 }; // ダブルタップで関数をひらく（押すたびに描きなおすので dblclick は使えない）
    root.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('.ne-qmenu')) return;
      if (!qmenu.hidden) closeMenu();
      if (ev.target.closest('input, select')) return;
      if (ev.button === 2) return;
      const pinEl = ev.target.closest('.ne-pin');
      const nodeEl = ev.target.closest('.ne-node');
      const hit = ev.target.closest('.ne-hit');
      const openEl = ev.target.closest('.ne-open');
      if (openEl) { ev.preventDefault(); open(openEl.dataset.fn); return; }
      if (nodeEl && !pinEl) {
        const n = byId(nodeEl.dataset.id);
        const twice = tap.id === n.id && ev.timeStamp - tap.t < 350;
        tap = { id: n.id, t: ev.timeStamp };
        if (twice && n.type === 'call') { ev.preventDefault(); open(n.fn); return; }
      } else tap.id = null;
      if ((picking || ev.shiftKey) && !locked && (!nodeEl || picking)) {
        // 四角でかこんで選ぶ
        drag = { kind: 'box', sx: ev.clientX, sy: ev.clientY, node: nodeEl && nodeEl.dataset.id };
        selLink = null;
        root.setPointerCapture(ev.pointerId);
        ev.preventDefault();
        return;
      }
      if (pinEl && !locked) {
        const p = pinData(pinEl);
        if (ev.altKey || ev.ctrlKey || ev.metaKey) { breakPin(p); return; }
        drag = { kind: 'wire', p, start: pinPos(p.id, p.pin, p.side) };
        tempEl.setAttribute('class', 'ne-temp k-' + p.kind);
      } else if (hit && !locked) {
        selLink = +hit.dataset.link;
        sel.clear();
        render();
        return;
      } else if (nodeEl) {
        const id = nodeEl.dataset.id;
        if (ev.shiftKey) {
          if (sel.has(id)) sel.delete(id); else sel.add(id);
        } else if (!sel.has(id)) sel = new Set([id]);
        selLink = null;
        render();
        if (locked) return;
        drag = { kind: 'node', sx: ev.clientX, sy: ev.clientY, orig: [...sel].map((i) => ({ n: byId(i), x: posX(byId(i)), y: posY(byId(i)) })), moved: false };
      } else {
        if (sel.size || selLink !== null) { sel.clear(); selLink = null; render(); }
        drag = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, vx: view.x, vy: view.y, moved: false };
      }
      root.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    });
    root.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      if (drag.kind === 'pan') {
        view.x = drag.vx + ev.clientX - drag.sx;
        view.y = drag.vy + ev.clientY - drag.sy;
        if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) > 3) drag.moved = true;
        applyView();
      } else if (drag.kind === 'node') {
        const dx = (ev.clientX - drag.sx) / view.z;
        const dy = (ev.clientY - drag.sy) / view.z;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 2) { drag.moved = true; commit(); }
        if (!drag.moved) return;
        for (const o of drag.orig) {
          setPos(o.n, o.x + dx, o.y + dy);
          const el = nodesEl.querySelector(`.ne-node[data-id="${o.n.id}"]`);
          if (el) { el.style.left = posX(o.n) + 'px'; el.style.top = posY(o.n) + 'px'; }
        }
        drawLinks();
      } else if (drag.kind === 'box') {
        const r = root.getBoundingClientRect();
        boxEl.hidden = false;
        boxEl.style.left = Math.min(ev.clientX, drag.sx) - r.left + 'px';
        boxEl.style.top = Math.min(ev.clientY, drag.sy) - r.top + 'px';
        boxEl.style.width = Math.abs(ev.clientX - drag.sx) + 'px';
        boxEl.style.height = Math.abs(ev.clientY - drag.sy) + 'px';
      } else if (drag.kind === 'wire') {
        const w = toWorld(ev.clientX, ev.clientY);
        const a = drag.p.side === 'out' ? drag.start : w;
        const b = drag.p.side === 'out' ? w : drag.start;
        tempEl.setAttribute('d', curve(a, b));
        nodesEl.querySelectorAll('.ne-pin.can').forEach((e) => e.classList.remove('can'));
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        const tp = t && t.closest('.ne-pin');
        if (tp && canLink(drag.p, pinData(tp))) tp.classList.add('can');
      }
    });
    root.addEventListener('pointerup', (ev) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (d.kind === 'box') { endBox(d, ev); return; }
      if (d.kind === 'node' && d.moved && opts.onChange) opts.onChange();
      if (d.kind !== 'wire') return;
      const t = document.elementFromPoint(ev.clientX, ev.clientY);
      const tp = t && t.closest('.ne-pin');
      if (tp) {
        const q = pinData(tp);
        tempEl.setAttribute('d', '');
        if (q.id === d.p.id && q.pin === d.p.pin && q.side === d.p.side) return; // 押しただけ
        if (canLink(d.p, q)) { commit(); addLink(d.p, q); changed(); }
      } else if (t && root.contains(t) && !t.closest('.ne-node')) {
        openMenu(ev.clientX, ev.clientY, d.p);
      } else tempEl.setAttribute('d', '');
    });
    root.addEventListener('pointercancel', () => { drag = null; boxEl.hidden = true; tempEl.setAttribute('d', ''); });
    function endBox(d, ev) {
      boxEl.hidden = true;
      const [x1, x2] = [Math.min(d.sx, ev.clientX), Math.max(d.sx, ev.clientX)];
      const [y1, y2] = [Math.min(d.sy, ev.clientY), Math.max(d.sy, ev.clientY)];
      if (x2 - x1 + y2 - y1 < 8) {
        // 押しただけ：ノードなら選ぶ・外すを切りかえ、何もないところなら全部外す
        if (d.node) { if (!sel.delete(d.node)) sel.add(d.node); } else sel.clear();
      } else {
        nodesEl.querySelectorAll('.ne-node').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.left < x2 && r.right > x1 && r.top < y2 && r.bottom > y1) sel.add(el.dataset.id);
        });
      }
      render();
      if (picking) note(sel.size ? `${sel.size}個 選択中 →「関数にまとめる」` : PICK_NOTE, true);
    }
    const PICK_NOTE = 'まとめるノードを、かこむか押して選ぼう';
    function setPicking(v) {
      if (locked && v) return;
      picking = v;
      root.classList.toggle('picking', v);
      if (v) note(PICK_NOTE, true); else note('');
      if (opts.onView) opts.onView();
    }
    // グラフの上に出すお知らせ。stay でなければ、しばらくして消える
    let noteTimer = null;
    function note(text, stay) {
      clearTimeout(noteTimer);
      noteEl.textContent = text;
      noteEl.hidden = !text;
      if (text && !stay) noteTimer = setTimeout(() => { noteEl.hidden = true; }, 7000);
    }
    root.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (locked) return;
      const pinEl = ev.target.closest('.ne-pin');
      const hit = ev.target.closest('.ne-hit');
      if (pinEl) breakPin(pinData(pinEl));
      else if (hit) { commit(); g.links.splice(+hit.dataset.link, 1); selLink = null; changed(); }
      else if (!ev.target.closest('.ne-node')) openMenu(ev.clientX, ev.clientY, null);
    });
    root.addEventListener('dblclick', (ev) => {
      if (locked || ev.target.closest('.ne-node, .ne-qmenu')) return;
      openMenu(ev.clientX, ev.clientY, null);
    });
    root.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0015));
    }, { passive: false });
    function zoomAt(cx, cy, f) {
      const r = root.getBoundingClientRect();
      const z = Math.min(2, Math.max(0.35, view.z * f));
      const px = cx - r.left;
      const py = cy - r.top;
      view.x = px - ((px - view.x) * z) / view.z;
      view.y = py - ((py - view.y) * z) / view.z;
      view.z = z;
      applyView();
    }

    // 数の書きこみ・変数の切りかえ
    root.addEventListener('change', (ev) => {
      const t = ev.target;
      const n = byId(t.dataset.id);
      if (!n || locked) return;
      commit();
      delete n.copy; // 書きかえたら、もう写しではない
      if (t.classList.contains('ne-var')) n.var = t.value;
      if (t.classList.contains('ne-val')) {
        const s = t.value.trim();
        let v = /^[A-Za-z]$/.test(s) ? s.toUpperCase().charCodeAt(0) - 65 : Number(s);
        if (!Number.isFinite(v)) v = 0;
        n.vals = Object.assign({}, n.vals, { [t.dataset.pin]: Math.trunc(v) });
      }
      changed();
    });
    root.addEventListener('keydown', (ev) => {
      if (ev.target.closest('input, select')) {
        if (ev.key === 'Enter' && ev.target.classList.contains('ne-val')) ev.target.blur();
        return;
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.target.closest && ev.target.closest('input, select, textarea, .modal-bg.on, .overlay.on')) return;
      if (document.querySelector('.modal-bg.on, .overlay.on')) return;
      if (ev.key === 'Delete' || ev.key === 'Backspace') { deleteSelected(); ev.preventDefault(); }
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key.toLowerCase() === 'z') { ev.shiftKey ? doRedo() : doUndo(); ev.preventDefault(); }
      if (mod && ev.key.toLowerCase() === 'y') { doRedo(); ev.preventDefault(); }
      if (mod && ev.key.toLowerCase() === 'd') { duplicate(); ev.preventDefault(); }
    });

    function doUndo() {
      if (locked || !undo.length) return;
      redo.push(snapshot());
      restore(undo.pop());
      sel.clear(); selLink = null;
      changed();
    }
    function doRedo() {
      if (locked || !redo.length) return;
      undo.push(snapshot());
      restore(redo.pop());
      sel.clear(); selLink = null;
      changed();
    }
    function duplicate() {
      const ids = [...sel].filter((id) => !isFixed(byId(id)));
      if (locked || !ids.length) return;
      commit();
      const map = {};
      for (const id of ids) {
        const n = JSON.parse(JSON.stringify(byId(id)));
        map[id] = n.id = newId();
        // もう片方の向きの置き場所は、向きを変えたときに決めなおす
        const [x, y] = [posX(n) + 30, posY(n) + 30];
        delete n.x; delete n.y; delete n.vx; delete n.vy; delete n.copy;
        setPos(n, x, y);
        g.nodes.push(n);
      }
      for (const l of g.links.slice()) {
        if (map[l.from[0]] && map[l.to[0]]) g.links.push({ from: [map[l.from[0]], l.from[1]], to: [map[l.to[0]], l.to[1]] });
      }
      sel = new Set(Object.values(map));
      changed();
    }

    // 縦向き：幅を画面に合わせて、上から見せる。whole なら下まで全部入れる
    function fitV(whole) {
      const r = root.getBoundingClientRect();
      const els = [...nodesEl.querySelectorAll('.ne-node')].map((el) => ({ n: byId(el.dataset.id), w: el.offsetWidth, h: el.offsetHeight }));
      drawLinks();
      const minX = Math.min(...els.map((e) => e.n.vx), linksEl.getBBox().x + 14) - 24;
      const minY = Math.min(...els.map((e) => e.n.vy)) - 16;
      // ノードが少ないうちも、右の列に計算ノードを置く場所をあけておく
      const w = Math.max(360, Math.max(...els.map((e) => e.n.vx + e.w)) + 24 - minX);
      const h = Math.max(...els.map((e) => e.n.vy + e.h)) + 24 - minY;
      const zw = Math.min(1.1, r.width / w);
      const zh = Math.min(zw, r.height / h);
      const z = whole ? Math.max(0.15, zh) : Math.max(0.55, zh >= 0.75 ? zh : zw);
      view = { z, x: Math.max(0, (r.width - w * z) / 2) - minX * z, y: -minY * z };
      applyView();
      drawLinks();
    }
    // 全体が見えるように
    function fit(whole = true) {
      if (!g.nodes.length) return;
      if (vertical) { fitV(whole); return; }
      const r = root.getBoundingClientRect();
      const xs = g.nodes.map((n) => n.x);
      const ys = g.nodes.map((n) => n.y);
      const minX = Math.min(...xs) - 30;
      const minY = Math.min(...ys) - 30;
      const maxX = Math.max(...xs) + 260;
      const maxY = Math.max(...ys) + 140;
      const z = Math.min(1.1, Math.max(0.35, Math.min(r.width / (maxX - minX), r.height / (maxY - minY))));
      view = { z, x: (r.width - (maxX - minX) * z) / 2 - minX * z, y: (r.height - (maxY - minY) * z) / 2 - minY * z };
      applyView();
      drawLinks();
    }
    function tidy() {
      if (locked) return;
      commit();
      arrange();
      changed();
      fit(false);
    }
    // 今の向きで並べる
    function arrange() {
      if (!vertical && look === 'node') { arrangeH(); return; }
      const box = (id) => {
        const el = nodesEl.querySelector(`.ne-node[data-id="${id}"]`);
        return { w: el.offsetWidth, h: el.offsetHeight };
      };
      if (!vertical) {
        // 回路図の横向き：縦向きの並べ方を、縦と横を入れかえて使う
        const pos = VERT.layout(g, (id) => { const b = box(id); return { w: b.h, h: b.w }; }, prog.functions, { gap: 40, indent: 0, row: 330, side: 34, between: 30 });
        for (const n of g.nodes) setPos(n, pos[n.id].y, pos[n.id].x);
        return;
      }
      const pos = VERT.layout(g, box, prog.functions);
      for (const n of g.nodes) setPos(n, pos[n.id].x, pos[n.id].y);
    }
    // ノードを左から順に並べる（実行線の深さで列を決める）
    function arrangeH() {
      const depth = {};
      const start = g.nodes.find((n) => n.type === 'start' || (n.type === 'entry' && !D(n).pure)) || g.nodes.find((n) => n.type === 'ret');
      const q = start ? [[start.id, 0]] : [];
      while (q.length) {
        const [id, dd] = q.shift();
        if (depth[id] !== undefined && depth[id] >= dd) continue;
        if (dd > 40) continue;
        depth[id] = dd;
        for (const l of g.links) {
          const p = E.pinOf(byId(l.from[0]), 'out', l.from[1], prog.functions);
          if (l.from[0] === id && p.kind === 'exec' && depth[l.to[0]] === undefined) q.push([l.to[0], dd + 1]);
        }
      }
      // 計算ノードは、つながっている先の1つ左の列へ
      for (let k = 0; k < 6; k++) {
        for (const l of g.links) {
          const p = E.pinOf(byId(l.from[0]), 'out', l.from[1], prog.functions);
          if (p.kind === 'exec' || depth[l.to[0]] === undefined) continue;
          const src = byId(l.from[0]);
          if (!D(src).pure) continue;
          const want = depth[l.to[0]] - 0.5;
          if (depth[src.id] === undefined || depth[src.id] > want) depth[src.id] = want;
        }
      }
      // 関数の入口は、引数を使う計算ノードよりも左へ
      const entry = g.nodes.find((n) => n.type === 'entry');
      if (entry && (D(entry).pure || Object.values(depth).some((d) => d < 0 || d === depth[entry.id] + 0.5))) depth[entry.id] = Math.min(...Object.values(depth)) - 1;
      const cols = {};
      for (const n of g.nodes) {
        const c = depth[n.id] === undefined ? 99 : depth[n.id];
        (cols[c] = cols[c] || []).push(n);
      }
      const keys = Object.keys(cols).map(Number).sort((a, b) => a - b);
      keys.forEach((c, ci) => {
        let y = Number.isInteger(c) ? 40 : 130; // 計算ノードだけの列は実行線の下へ
        for (const n of cols[c]) {
          n.x = 40 + ci * 190;
          n.y = y;
          const el = nodesEl.querySelector(`.ne-node[data-id="${n.id}"]`);
          y += (el ? el.offsetHeight : 80) + 28;
        }
      });
    }

    // パレットからのドラッグ
    function dropEntry(entry, cx, cy) {
      if (locked) return;
      const r = root.getBoundingClientRect();
      let x = cx;
      let y = cy;
      if (cx === undefined) {
        x = r.left + r.width * 0.45 + (Math.random() * 60 - 30);
        y = r.top + r.height * 0.4 + (Math.random() * 60 - 30);
      }
      const w = toWorld(x, y);
      commit();
      const n = addNode(entry, w.x - 40, w.y - 14);
      sel = new Set([n.id]);
      changed();
    }

    window.addEventListener('resize', () => drawLinks());

    // ───── 関数 ─────
    // グラフを切りかえたあとの表示。was は前にひらいていたグラフ
    function showGraph(was) {
      views[was || ''] = view;
      sel.clear(); selLink = null;
      closeMenu();
      localRun();
      render();
      const v = views[cur || ''];
      if (v) { view = v; applyView(); drawLinks(); } else { fit(false); }
      if (opts.onView) opts.onView();
    }
    function open(fnId) {
      const to = fnId && E.findFn(prog.functions, fnId) ? fnId : null;
      if (to === cur) return;
      const was = cur;
      cur = to;
      g = FN.graphOf(prog, cur);
      if (picking) setPicking(false);
      showGraph(was);
    }
    function createFn(spec) {
      commit();
      const f = FN.create(prog, spec);
      changed();
      open(f.id);
      return f.id;
    }
    function updateFn(id, spec) {
      commit();
      FN.update(prog, id, spec);
      changed();
      if (opts.onView) opts.onView();
    }
    function removeFn(id) {
      commit();
      if (cur === id) open(null);
      FN.remove(prog, id);
      delete views[id];
      sel.clear(); selLink = null;
      changed();
      if (opts.onView) opts.onView();
    }
    // 選んだノードを関数にまとめる。できたら関数の id を返す
    function collapse() {
      if (locked) return null;
      if (!sel.size) { setPicking(true); return null; }
      const before = snapshot();
      const r = FN.collapse(prog, cur, [...sel]);
      if (r.error) { note(r.error, picking); return null; }
      undo.push(before);
      if (undo.length > 80) undo.shift();
      redo = [];
      setPicking(false);
      sel = new Set([r.call.id]);
      changed();
      if (opts.onView) opts.onView();
      return r.fn.id;
    }
    // 実行のようすのうち、ひらいているグラフの分を取り出す。
    // 関数の中を実行しているあいだ、呼び出した側のグラフでは呼び出しノードが光る
    function localRun() {
      runInfo = { active: null, from: null, path: '', out: {}, error: null };
      if (!run) return;
      const here = (run.stack || []).find((s) => s.fn === cur);
      runInfo.out = run.out || {};
      runInfo.path = here ? here.path : (cur && run.paths && run.paths[cur]) || '';
      if (cur && !here && !(run.paths && run.paths[cur])) runInfo.out = {};
      if (here) { runInfo.active = here.id; runInfo.from = here.from; }
      if (run.error && run.error.fn === cur) { runInfo.error = run.error.id; runInfo.path = run.error.path; }
    }

    return {
      load(graph, st) {
        stage = st;
        prog = JSON.parse(JSON.stringify(graph));
        prog.functions = prog.functions || [];
        cur = null;
        g = prog;
        views = {};
        if (picking) setPicking(false);
        note('');
        undo = []; redo = [];
        sel.clear(); selLink = null;
        run = null;
        localRun();
        closeMenu();
        render();
        if (opts.onView) opts.onView();
        requestAnimationFrame(() => fit(false));
      },
      graph() {
        const out = JSON.parse(JSON.stringify(prog));
        if (!out.functions.length) delete out.functions;
        return out;
      },
      functions: () => JSON.parse(JSON.stringify(prog.functions)),
      current: () => cur,
      open,
      createFn,
      updateFn,
      removeFn,
      collapse,
      nextName: () => FN.nextName(prog),
      countCalls: (id) => FN.countCalls(prog, id),
      picking: () => picking,
      setPicking,
      entries,
      dropEntry,
      setVertical(v) {
        if (v === vertical) return;
        vertical = v;
        views = {};
        root.classList.toggle('vertical', v);
        closeMenu();
        if (!g.nodes.length) return;
        render();
        requestAnimationFrame(() => fit(false));
      },
      setLook(v) {
        if (v === look) return;
        look = v;
        root.classList.toggle('circuit', v !== 'node');
        root.classList.toggle('look-sheet', v === 'sheet');
        root.classList.toggle('look-board', v === 'board');
        closeMenu();
        if (g.nodes.length) render();
      },
      setLocked(v) { if (v && picking) setPicking(false); locked = v; root.classList.toggle('locked', v); },
      // info: { stack, out, paths, error: { fn, path, id } }（エンジンのイベントと状態から）
      showRun(info) {
        run = info;
        localRun();
        nodesEl.querySelectorAll('.ne-node').forEach((el) => {
          el.classList.toggle('active', el.dataset.id === runInfo.active);
          el.classList.toggle('err', el.dataset.id === runInfo.error);
        });
        drawLinks();
        showWatch();
      },
      // 実行しているノード（まちがいがあれば、そのノード）が見えるようにする
      focusRun() {
        const id = runInfo.error || runInfo.active;
        const n = id && byId(id);
        if (!n) return;
        const r = root.getBoundingClientRect();
        if (vertical) {
          // ノード全体が見えていなければ、上から3分の1のところへ
          const el = nodesEl.querySelector(`.ne-node[data-id="${id}"]`);
          const x = n.vx * view.z + view.x;
          const y = n.vy * view.z + view.y;
          const w = el.offsetWidth * view.z;
          const outX = x < 0 || x + w > r.width;
          const outY = y < 0 || y + el.offsetHeight * view.z > r.height;
          if (outX) view.x += (r.width - w) / 2 - x;
          if (outY) view.y += r.height / 3 - y;
          if (outX || outY) { applyView(); drawLinks(); }
          return;
        }
        const pad = 60;
        const sx = n.x * view.z + view.x;
        const sy = n.y * view.z + view.y;
        if (sx < -40 || sy < -20 || sx > r.width - pad || sy > r.height - pad) {
          view.x = r.width / 2 - n.x * view.z - 80;
          view.y = r.height / 2 - n.y * view.z;
          applyView();
          drawLinks();
        }
      },
      undo: doUndo,
      redo: doRedo,
      fit,
      tidy,
      zoom(f) { const r = root.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f); },
      deleteSelected,
      CAT_NAME,
      CAT_ORDER,
    };
  }

  window.NodeEditor = NodeEditor;
})();
