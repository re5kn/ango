// ノードエディタ（グラフを描いて、ドラッグで編集する部分）
// 外から使う: const ed = NodeEditor(el, { onChange }); ed.load(graph, stage); ed.graph(); ed.showRun(...)
(function () {
  const E = window.NODE_ENGINE;
  const DEFS = E.DEFS;
  const CAT_NAME = { post: '郵便', flow: 'ながれ', var: '変数', math: '計算', logic: 'くらべる' };
  const CAT_ORDER = ['post', 'flow', 'var', 'math', 'logic'];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function NodeEditor(root, opts = {}) {
    root.innerHTML = `
      <div class="ne-world">
        <svg class="ne-wires" width="1" height="1"><g class="ne-links"></g><path class="ne-temp"/></svg>
        <div class="ne-nodes"></div>
      </div>
      <div class="ne-qmenu" hidden><input type="search" placeholder="ノードをさがす" aria-label="ノードをさがす"><div class="ne-qlist"></div></div>`;
    const world = root.querySelector('.ne-world');
    const nodesEl = root.querySelector('.ne-nodes');
    const linksEl = root.querySelector('.ne-links');
    const tempEl = root.querySelector('.ne-temp');
    const qmenu = root.querySelector('.ne-qmenu');
    const qinput = qmenu.querySelector('input');
    const qlist = qmenu.querySelector('.ne-qlist');

    let g = { nodes: [], links: [] };
    let stage = null;
    let view = { x: 40, y: 40, z: 1 };
    let sel = new Set();
    let selLink = null;
    let undo = [];
    let redo = [];
    let locked = false;
    let runInfo = { active: null, from: null, values: {}, error: null };
    let seq = 1;

    // ───── 基本 ─────
    const byId = (id) => g.nodes.find((n) => n.id === id);
    const newId = () => {
      let id;
      do id = 'n' + seq++; while (byId(id));
      return id;
    };
    const snapshot = () => JSON.stringify(g);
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
      const d = DEFS[n.type];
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
      const dot = `<span class="ne-pin k-${p.kind}${linked ? ' on' : ''}" data-id="${n.id}" data-pin="${p.name}" data-side="${side}" data-kind="${p.kind}">${p.kind === 'exec' ? '<svg viewBox="0 0 12 12"><path d="M1 1H6L11 6L6 11H1Z"/></svg>' : '<i></i>'}</span>`;
      const badge = side === 'out' && p.kind !== 'exec' ? `<span class="ne-watch" data-key="${n.id}.${p.name}"></span>` : '';
      return side === 'in' ? `<span class="ne-cell in">${dot}${lbl}${val}</span>` : `<span class="ne-cell out">${badge}${lbl}${dot}</span>`;
    }

    function nodeHtml(n) {
      const d = DEFS[n.type];
      const rows = Math.max(d.ins.length, d.outs.length);
      let body = '';
      for (let i = 0; i < rows; i++) {
        body += `<div class="ne-row">${d.ins[i] ? pinHtml(n, d.ins[i], 'in') : '<span class="ne-cell in"></span>'}${d.outs[i] ? pinHtml(n, d.outs[i], 'out') : '<span class="ne-cell out"></span>'}</div>`;
      }
      const cls = ['ne-node', 'cat-' + d.cat];
      if (d.compact) cls.push('compact');
      if (n.type === 'get') cls.push('getter');
      if (sel.has(n.id)) cls.push('sel');
      if (runInfo.active === n.id) cls.push('active');
      if (runInfo.error === n.id) cls.push('err');
      let head = '';
      if (n.type === 'get') {
        body = `<div class="ne-row">${varSelect(n)}${pinHtml(n, d.outs[0], 'out')}</div>`;
      } else if (d.compact) {
        head = `<div class="ne-sym">${esc(d.sym)}</div>`;
      } else {
        const ico = d.cat === 'event' ? '◆' : d.pure ? '' : 'ƒ';
        head = `<div class="ne-head"><span class="ne-ico">${ico}</span><span class="ne-title">${esc(nodeTitle(n))}</span>${d.hasVar ? varSelect(n) : ''}</div>`;
      }
      return `<div class="${cls.join(' ')}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px" title="${esc(d.help || d.title)}">${head}<div class="ne-body">${body}</div></div>`;
    }

    function render() {
      nodesEl.innerHTML = g.nodes.map(nodeHtml).join('');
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
      return { x: n.x + (a.left + a.width / 2 - b.left) / view.z, y: n.y + (a.top + a.height / 2 - b.top) / view.z };
    }
    const curve = (a, b) => {
      const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
      return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
    };
    function drawLinks() {
      let html = '';
      g.links.forEach((l, i) => {
        const a = pinPos(l.from[0], l.from[1], 'out');
        const b = pinPos(l.to[0], l.to[1], 'in');
        if (!a || !b) return;
        const p = E.pinDef(byId(l.from[0]).type, 'out', l.from[1]);
        const cls = ['ne-link', 'k-' + p.kind];
        if (selLink === i) cls.push('sel');
        if (runInfo.from && p.kind === 'exec' && runInfo.from[0] === l.from[0] && runInfo.from[1] === l.from[1]) cls.push('flow');
        const d = curve(a, b);
        html += `<path class="ne-hit" data-link="${i}" d="${d}"/><path class="${cls.join(' ')}" d="${d}"/>`;
      });
      linksEl.innerHTML = html;
    }
    function showWatch() {
      const fmt = E.fmtFor(stage ? stage.mode : 'num');
      nodesEl.querySelectorAll('.ne-watch').forEach((el) => {
        const k = el.dataset.key;
        if (k in runInfo.values) {
          el.textContent = fmt(runInfo.values[k]);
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
      for (const type of stage.nodes) {
        const d = DEFS[type];
        if (d.hasVar) {
          for (const v of stage.vars) list.push({ type, var: v.name, cat: d.cat, label: type === 'get' ? `${v.name}` : `セット ${v.name}` });
        } else if (type === 'list') {
          if (stage.list) list.push({ type, cat: d.cat, label: `${stage.list.name}（番号→文字）` });
        } else {
          list.push({ type, cat: d.cat, label: d.sym && d.sym !== d.title ? `${d.title}（${d.sym}）` : d.title });
        }
      }
      return list;
    }
    function addNode(entry, x, y) {
      const n = { id: newId(), type: entry.type, x: Math.round(x), y: Math.round(y) };
      if (entry.var) n.var = entry.var;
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
      const ids = [...sel].filter((id) => byId(id) && byId(id).type !== 'start');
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
          const d = DEFS[e.type];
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
      const n = addNode(e, w.x - (fromPin && fromPin.side === 'in' ? 150 : 0), w.y - 16);
      if (fromPin) {
        const d = DEFS[n.type];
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
    root.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('.ne-qmenu')) return;
      if (!qmenu.hidden) closeMenu();
      if (ev.target.closest('input, select')) return;
      if (ev.button === 2) return;
      const pinEl = ev.target.closest('.ne-pin');
      const nodeEl = ev.target.closest('.ne-node');
      const hit = ev.target.closest('.ne-hit');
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
        drag = { kind: 'node', sx: ev.clientX, sy: ev.clientY, orig: [...sel].map((i) => ({ n: byId(i), x: byId(i).x, y: byId(i).y })), moved: false };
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
          o.n.x = Math.round(o.x + dx);
          o.n.y = Math.round(o.y + dy);
          const el = nodesEl.querySelector(`.ne-node[data-id="${o.n.id}"]`);
          if (el) { el.style.left = o.n.x + 'px'; el.style.top = o.n.y + 'px'; }
        }
        drawLinks();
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
      g = JSON.parse(undo.pop());
      sel.clear(); selLink = null;
      changed();
    }
    function doRedo() {
      if (locked || !redo.length) return;
      undo.push(snapshot());
      g = JSON.parse(redo.pop());
      sel.clear(); selLink = null;
      changed();
    }
    function duplicate() {
      const ids = [...sel].filter((id) => byId(id).type !== 'start');
      if (locked || !ids.length) return;
      commit();
      const map = {};
      for (const id of ids) {
        const n = JSON.parse(JSON.stringify(byId(id)));
        map[id] = n.id = newId();
        n.x += 30; n.y += 30;
        g.nodes.push(n);
      }
      for (const l of g.links.slice()) {
        if (map[l.from[0]] && map[l.to[0]]) g.links.push({ from: [map[l.from[0]], l.from[1]], to: [map[l.to[0]], l.to[1]] });
      }
      sel = new Set(Object.values(map));
      changed();
    }

    // 全体が見えるように
    function fit() {
      if (!g.nodes.length) return;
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
    // ノードを左から順に並べる（実行線の深さで列を決める）
    function tidy() {
      if (locked) return;
      commit();
      const depth = {};
      const start = g.nodes.find((n) => n.type === 'start');
      const q = start ? [[start.id, 0]] : [];
      while (q.length) {
        const [id, dd] = q.shift();
        if (depth[id] !== undefined && depth[id] >= dd) continue;
        if (dd > 40) continue;
        depth[id] = dd;
        for (const l of g.links) {
          const p = E.pinDef(byId(l.from[0]).type, 'out', l.from[1]);
          if (l.from[0] === id && p.kind === 'exec' && depth[l.to[0]] === undefined) q.push([l.to[0], dd + 1]);
        }
      }
      // 計算ノードは、つながっている先の1つ左の列へ
      for (let k = 0; k < 6; k++) {
        for (const l of g.links) {
          const p = E.pinDef(byId(l.from[0]).type, 'out', l.from[1]);
          if (p.kind === 'exec' || depth[l.to[0]] === undefined) continue;
          const src = byId(l.from[0]);
          if (!DEFS[src.type].pure) continue;
          const want = depth[l.to[0]] - 0.5;
          if (depth[src.id] === undefined || depth[src.id] > want) depth[src.id] = want;
        }
      }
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
      changed();
      fit();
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

    return {
      load(graph, st) {
        stage = st;
        g = JSON.parse(JSON.stringify(graph));
        undo = []; redo = [];
        sel.clear(); selLink = null;
        runInfo = { active: null, from: null, values: {}, error: null };
        closeMenu();
        render();
        requestAnimationFrame(fit);
      },
      graph: () => JSON.parse(JSON.stringify(g)),
      entries,
      dropEntry,
      setLocked(v) { locked = v; root.classList.toggle('locked', v); },
      showRun(info) {
        runInfo = Object.assign({ active: null, from: null, values: {}, error: null }, info);
        nodesEl.querySelectorAll('.ne-node').forEach((el) => {
          el.classList.toggle('active', el.dataset.id === runInfo.active);
          el.classList.toggle('err', el.dataset.id === runInfo.error);
        });
        drawLinks();
        showWatch();
      },
      focusNode(id) {
        const n = byId(id);
        if (!n) return;
        const r = root.getBoundingClientRect();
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
