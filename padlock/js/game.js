// 画面・操作・進行
(function () {
  'use strict';
  const LEVELS = window.PADLOCK_LEVELS, E = window.PADLOCK_ENGINE, ART = window.PADLOCK_ART;
  const $ = (s) => document.querySelector(s);
  const SAVE_KEY = 'padlock-puzzle-v1';
  const NAME = E.NAME;

  let save = loadSave();
  let lv = null, lvIndex = 0, state = null, history = [], selected = null, busy = false, transit = null, eveSay = '';

  function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
  function storeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境では無視 */ } }
  function show(id) { document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === id)); }

  // ───── ステージ選択 ─────
  function renderSelect() {
    $('#title-art').innerHTML = ART.padlock('red', false) + ART.letter(true, 'A');
    const wrap = $('#cards');
    wrap.innerHTML = '';
    LEVELS.forEach((l, i) => {
      const rec = save[l.id];
      const b = document.createElement('button');
      b.className = 'card' + (rec ? ' cleared' : '');
      b.innerHTML = `<span class="num">${i + 1}</span><b>${l.title}</b><span class="concept">${l.concept}</span>
        <span class="stars">${rec ? (rec.star ? '★ 最少回数でクリア' : '☆ クリア') : ''}</span>`;
      b.onclick = () => start(i);
      wrap.appendChild(b);
    });
  }

  // ───── ゲーム ─────
  function start(i) {
    lvIndex = i; lv = LEVELS[i];
    state = E.init(lv); history = []; selected = null; transit = null; busy = false;
    eveSay = '「どんな手紙が来るのかしら」';
    $('#log').innerHTML = '';
    $('#lvl-num').textContent = `ステージ ${i + 1}`;
    $('#lvl-name').textContent = lv.title;
    $('#lvl-concept').textContent = lv.concept;
    show('game');
    render();
    openIntro();
  }

  function itemTile(id, extraClass) {
    const it = state.items[id];
    const tag = it.tag ? `<span class="tag">${ART.cert(it.tag, 26)}</span>` : '';
    return `<div class="item ${it.type} ${extraClass || ''} ${selected === id ? 'selected' : ''}" data-item="${id}" data-drop="item:${id}">
      ${ART.icon(it, false)}${tag}<span class="nm">${it.name}</span></div>`;
  }

  function boxHTML() {
    const b = state.box;
    const hasps = [0, 1].map((i) => {
      const id = b.locks[i];
      if (!id) return '<div class="hasp empty" data-drop="hasp"><span>金具</span></div>';
      const lk = state.items[id];
      const tag = lk.tag ? `<span class="tag">${ART.cert(lk.tag, 20)}</span>` : '';
      return `<div class="hasp on" data-drop="lock:${id}" title="${lk.name}">${ART.padlock(lk.color, false)}${tag}</div>`;
    }).join('');
    const contents = b.contents.map((id) => {
      const it = state.items[id];
      return `<div class="item in-box ${it.type}" data-take="${id}">${ART.icon(it, false)}<span class="nm">${it.name}</span></div>`;
    }).join('') || '<span class="empty-note">からっぽ</span>';
    return `<div class="box ${b.locks.length ? 'locked' : ''}">
      <div class="hasps">${hasps}</div>
      <div class="box-body" data-drop="box"><div class="lid">${b.locks.length ? '🔒 ふたが閉まっている' : 'ふたが開いている'}</div><div class="contents">${contents}</div></div>
    </div>`;
  }

  function boardHTML(bd) {
    if (bd.kind === 'cert') return `<div class="board"><span>掲示板：局長の印の見本</span>${ART.cert('real', 46)}</div>`;
    return `<div class="board"><span>${NAME[bd.owner]}のハンコの見本</span>${ART.hanko(bd.owner, 40)}</div>`;
  }

  function render() {
    for (const side of ['A', 'B']) {
      const h = $('#house-' + side);
      h.classList.toggle('has-box', !transit && state.box.at === side);
      h.querySelector('.boards').innerHTML = (lv.boards || []).filter((b) => b.side === side).map(boardHTML).join('');
      h.querySelector('.inv').innerHTML = state.inv[side].map((id) => itemTile(id)).join('') || '<span class="empty-note">持ち物なし</span>';
      h.querySelector('.box-slot').innerHTML = !transit && state.box.at === side ? boxHTML()
        : `<div class="box-away">${transit ? '📦 配達中…' : `📦 箱は${NAME[state.box.at]}の家`}</div>`;
    }
    $('#eve-say').textContent = eveSay;
    const ek = state.eveKeys.filter((k) => k !== 'eve');
    $('#eve-keys').innerHTML = ek.length ? 'イブの合鍵：' + ek.map((k) => ART.key(k)).join('') : '';
    const lane = $('#lane');
    if (transit) {
      lane.innerHTML = `<div class="transit ${transit.dir}">📦${transit.locks.map((c) => ART.padlock(c, false)).join('')}</div>`;
    } else lane.innerHTML = '';
    const lim = lv.maxTrips ? ` / 上限 ${lv.maxTrips}回` : '';
    $('#trips').innerHTML = `送った回数 <b>${state.trips}</b>${lim}<span class="par">★目標 ${lv.par}回</span>`;
    $('#btn-send').disabled = busy || state.status !== 'play';
    $('#btn-undo').disabled = busy || !history.length;
    renderInfo();
  }

  function renderInfo(msg, warn) {
    const el = $('#info');
    el.classList.toggle('warn', !!warn);
    if (msg) { el.innerHTML = msg; return; }
    if (selected && state.items[selected]) { el.innerHTML = describe(state.items[selected]); return; }
    el.innerHTML = `箱は<b>${NAME[state.box.at]}の家</b>にある。持ち物を箱へドラッグ（またはタップで選んでから行き先をタップ）。箱の中の物はタップで取り出せる。`;
  }

  function describe(it) {
    switch (it.type) {
      case 'lock': {
        const tag = it.tag ? `<span class="tagbig">札：${ART.cert(it.tag, 56)}</span>` : '';
        return `${tag}<b>${it.name}</b>：箱の<b>金具</b>にかけると閉まる（閉めるのに鍵はいらない）。<b>箱の中</b>に入れて運ぶこともできる。`;
      }
      case 'key': return `<b>${it.name}</b>：箱にかかっている同じ色の南京錠に重ねると開く。`;
      case 'letter': return `<b>${it.name}</b>（${NAME[it.from]} → ${NAME[it.to]}）「${it.text}」${it.stamped ? ' <b>ハンコあり</b>' : ''}<br>箱に入れて${NAME[it.to]}に届け、取り出してもらおう。`;
      case 'seal': return `<b>${it.name}</b>：本人しか持っていない。自分の手紙に重ねると押せる。`;
      default: return '';
    }
  }

  function log(text, cls) {
    const li = document.createElement('li');
    li.textContent = text;
    if (cls) li.className = cls;
    const ol = $('#log');
    ol.prepend(li);
  }

  function select(id) {
    selected = selected === id ? null : id;
    render();
  }

  function run(a) {
    if (busy) return;
    const r = E.act(lv, state, a);
    if (!r.ok) { renderInfo(r.msg, true); return; }
    history.push(state);
    state = r.state; selected = null;
    log(r.msg);
    r.events.forEach((e) => log(e, 'event'));
    render();
    if (r.events.length) renderInfo(r.events[r.events.length - 1]);
    checkEnd();
  }

  function send() {
    if (busy || state.status !== 'play') return;
    const r = E.act(lv, state, { type: 'send' });
    if (!r.ok) { renderInfo(r.msg, true); return; }
    history.push(state);
    selected = null;
    if (r.state.trips === state.trips) { // 回数オーバー
      state = r.state; render(); checkEnd(); return;
    }
    const from = state.box.at;
    transit = { dir: from === 'A' ? 'ab' : 'ba', locks: state.box.locks.map((id) => state.items[id].color) };
    busy = true;
    eveSay = '「さて、この箱は…」';
    render();
    setTimeout(() => { eveSay = r.events.filter((e) => e.startsWith('イブ')).map((e) => e.replace(/^イブ/, '')).join(' ') || eveSay; $('#eve-say').textContent = eveSay; $('#eve-say').classList.add('pop'); }, 700);
    setTimeout(() => {
      $('#eve-say').classList.remove('pop');
      state = r.state; transit = null; busy = false;
      log(r.msg);
      r.events.forEach((e) => log(e, 'event'));
      render();
      checkEnd();
    }, 1700);
  }

  function checkEnd() {
    if (state.status === 'win') {
      const star = state.trips <= lv.par;
      const prev = save[lv.id];
      save[lv.id] = { star: star || !!(prev && prev.star) };
      storeSave();
      const next = lvIndex + 1 < LEVELS.length;
      setTimeout(() => modal(`<h2>🎉 届いた！</h2>
        <p class="result">${star ? '★ 最少回数でクリア！' : `クリア！（${state.trips}回。★は${lv.par}回でクリア）`}</p>
        <div class="explain"><h3>しくみのポイント</h3>${lv.explain}</div>`,
      [next ? { label: '次のステージへ →', cls: 'primary', fn: () => start(lvIndex + 1) } : { label: 'ステージ選択へ', cls: 'primary', fn: backToSelect },
        { label: 'もう一度', fn: () => start(lvIndex) }]), 400);
    } else if (state.status === 'lose') {
      setTimeout(() => modal(`<h2>😱 失敗…</h2><p>${state.reason}</p>`,
        [{ label: '↩ 1手もどす', cls: 'primary', fn: undo }, { label: '🔄 最初から', fn: () => start(lvIndex) }, { label: '💡 ヒント', fn: openHint }]), 300);
    }
  }

  function undo() {
    if (busy || !history.length) return;
    state = history.pop(); selected = null;
    log('1手もどした');
    render();
  }

  function backToSelect() { renderSelect(); show('select'); }

  // ───── モーダル ─────
  function modal(html, buttons) {
    $('#modal-body').innerHTML = html;
    const wrap = $('#modal-btns');
    wrap.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.cls || '');
      el.textContent = b.label;
      el.onclick = () => { closeModal(); if (b.fn) b.fn(); };
      wrap.appendChild(el);
    }
    $('#modal').hidden = false;
  }
  function closeModal() { $('#modal').hidden = true; }

  const HOWTO = `<div class="howto"><h3>あそびかた</h3><ul>
    <li>持ち物を<b>ドラッグ</b>して使う（タップで選んでから、行き先をタップしてもOK）</li>
    <li>手紙や物 → <b>箱の中</b>へ　／　南京錠 → <b>金具</b>へ（閉めるのに鍵はいらない）</li>
    <li>鍵 → <b>かかっている同じ色の南京錠</b>へ（開けて外す）</li>
    <li>箱の中の物は<b>タップで取り出す</b>（南京錠がかかっていないときだけ）</li>
    <li>使えるのは<b>箱がある家</b>の持ち物だけ。📮で箱を相手の家へ送る</li>
    <li>相手が手紙を<b>取り出せたらクリア</b>。郵便屋のイブは、開けられる箱は必ず開けてのぞく</li></ul></div>`;

  function openIntro() {
    modal(`<h2>ステージ${lvIndex + 1}　${lv.title} <small>${lv.concept}</small></h2>${lv.intro}${HOWTO}`, [{ label: 'はじめる', cls: 'primary' }]);
  }
  function openHint() { modal(`<h2>💡 ヒント</h2><p>${lv.hint}</p>`, [{ label: 'とじる', cls: 'primary' }]); }

  // ───── 操作（タップとドラッグ） ─────
  function dropOn(id, drop) {
    if (!drop) return;
    const it = state.items[id];
    const [kind, ref] = drop.split(':');
    let a = null, msg = 'そこには使えない';
    if (kind === 'box') a = { type: 'put', item: id };
    else if (kind === 'hasp') { if (it.type === 'lock') a = { type: 'attach', item: id }; else msg = '金具には南京錠をかけよう。物は箱の中へ'; }
    else if (kind === 'lock') {
      if (it.type === 'key') a = { type: 'unlock', key: id, lock: ref };
      else if (it.type === 'lock') a = { type: 'attach', item: id };
      else msg = 'かかっている南京錠は、鍵で開けよう';
    } else if (kind === 'item') {
      if (ref === id) { select(id); return; }
      const t = state.items[ref];
      if (it.type === 'seal' && t.type === 'letter') a = { type: 'stamp', seal: id, letter: ref };
      else if (it.type === 'letter' && t.type === 'seal') a = { type: 'stamp', seal: ref, letter: id };
      else { select(ref); return; }
    }
    if (!a) { renderInfo(msg, true); return; }
    run(a);
  }

  let drag = null, suppressClick = false;
  const world = $('.world');

  world.addEventListener('pointerdown', (e) => {
    if (busy) return;
    const el = e.target.closest('[data-item]');
    if (!el) return;
    drag = { id: el.dataset.item, x: e.clientX, y: e.clientY, moving: false, el };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moving && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
      drag.moving = true;
      const g = $('#ghost');
      g.innerHTML = ART.icon(state.items[drag.id], false);
      g.hidden = false;
      drag.el.classList.add('dragging');
      document.body.classList.add('is-dragging');
    }
    if (drag.moving) {
      e.preventDefault();
      const g = $('#ghost');
      g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      document.querySelectorAll('.drop-hover').forEach((x) => x.classList.remove('drop-hover'));
      const t = document.elementFromPoint(e.clientX, e.clientY);
      const d = t && t.closest('[data-drop]');
      if (d && d.dataset.drop !== 'item:' + drag.id) d.classList.add('drop-hover');
    }
  }, { passive: false });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moving) return;
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    $('#ghost').hidden = true;
    document.body.classList.remove('is-dragging');
    document.querySelectorAll('.drop-hover').forEach((x) => x.classList.remove('drop-hover'));
    d.el.classList.remove('dragging');
    const t = document.elementFromPoint(e.clientX, e.clientY);
    const target = t && t.closest('[data-drop]');
    if (target) dropOn(d.id, target.dataset.drop);
  });
  window.addEventListener('pointercancel', () => {
    if (drag && drag.el) drag.el.classList.remove('dragging');
    drag = null; $('#ghost').hidden = true; document.body.classList.remove('is-dragging');
  });

  world.addEventListener('click', (e) => {
    if (busy || suppressClick) return;
    const take = e.target.closest('[data-take]');
    if (take && !selected) { run({ type: 'take', item: take.dataset.take }); return; }
    const itemEl = e.target.closest('[data-item]');
    if (itemEl) {
      if (selected && selected !== itemEl.dataset.item) dropOn(selected, itemEl.dataset.drop);
      else select(itemEl.dataset.item);
      return;
    }
    const d = e.target.closest('[data-drop]');
    if (d && selected) { dropOn(selected, d.dataset.drop); return; }
    if (selected) { selected = null; render(); }
  });

  $('#btn-send').onclick = send;
  $('#btn-undo').onclick = undo;
  $('#btn-reset').onclick = () => start(lvIndex);
  $('#btn-back').onclick = backToSelect;
  $('#btn-intro').onclick = openIntro;
  $('#btn-hint').onclick = openHint;
  $('#btn-reset-save').onclick = () => { save = {}; storeSave(); renderSelect(); };
  document.addEventListener('keydown', (e) => {
    if (!$('#modal').hidden && e.key === 'Escape') closeModal();
  });

  renderSelect();
})();
