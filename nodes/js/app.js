// ノード版の画面全体（ステージ選択・実行アニメーション・記録）
(function () {
  const E = window.NODE_ENGINE;
  const M = window.NODE_MIGRATE;
  const ART = window.CRYPTO_ART;
  const LEVELS = window.CRYPTO_LEVELS;
  const CONF = window.NODE_STAGES;
  const STAGES = LEVELS.filter((lv) => CONF[lv.id]).map((lv) => E.makeStage(lv, CONF[lv.id]));
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ───── 記録 ─────
  const SAVE_KEY = 'himitsu-nodes-v1';
  const save = { graphs: {}, best: {}, seen: {}, unlockAll: false, last: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* 壊れていたら無視 */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };
  if (M.save(save, STAGES)) persist();

  const unlocked = (i) => save.unlockAll || i === 0 || !!save.best[STAGES[i - 1].id] || !!save.best[STAGES[i].id];

  let idx = 0;
  let stage = STAGES[0];
  let runner = null;
  let timer = null;
  let playing = false;

  const ed = window.NodeEditor($('#ne'), {
    onChange() {
      save.graphs[stage.id] = ed.graph();
      persist();
      updateStats();
      renderPalette();
      renderTabs();
    },
    onView() {
      renderPalette();
      renderTabs();
    },
  });

  // ───── グラフのタブ（イベントグラフと関数） ─────
  function renderTabs() {
    const cur = ed.current();
    const tab = (id, name) => `<button class="tab${id === cur ? ' on' : ''}" role="tab" aria-selected="${id === cur}" data-fn="${id || ''}">${id ? '<i>ƒ</i>' : ''}<span>${esc(name)}</span></button>${id && id === cur ? '<button class="tab-set" data-set>関数の設定</button>' : ''}`;
    $('#tabs').innerHTML = tab(null, 'イベントグラフ') + ed.functions().map((f) => tab(f.id, f.name)).join('') + '<button class="tab-add" data-add title="新しい関数をつくる">＋ 関数</button>';
    $('#btn-pick').classList.toggle('on', ed.picking());
    const on = $('#tabs').querySelector('.tab.on');
    const bar = $('#tabs');
    const last = cur ? on.nextElementSibling : on; // 「関数の設定」まで見えるように
    const x = on.offsetLeft - bar.offsetLeft;
    if (x < bar.scrollLeft || last.offsetLeft - bar.offsetLeft + last.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = x - 20;
  }
  $('#tabs').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.fn !== undefined) ed.open(b.dataset.fn || null);
    else if (runner) setStatus('編集するには ■ 停止 を押してください', '');
    else if (b.hasAttribute('data-add')) showFnModal(null);
    else showFnModal(ed.current());
  });
  $('#btn-pick').addEventListener('click', () => ed.setPicking(!ed.picking()));
  $('#btn-collapse').addEventListener('click', () => {
    const id = ed.collapse();
    if (id) showFnModal(id, true);
  });

  // 関数の設定。id が null なら新しくつくる。made は「まとめる」でできた直後
  function showFnModal(id, made) {
    const f = id ? ed.functions().find((k) => k.id === id) : { name: ed.nextName(), pure: false, ins: [], outs: [] };
    const row = (p) => `<div class="fn-pin" data-id="${esc(p.id || '')}">
        <input type="text" value="${esc(p.name)}" maxlength="12" aria-label="名前">
        <select aria-label="種類"><option value="num"${p.kind === 'num' ? ' selected' : ''}>数</option><option value="bool"${p.kind === 'bool' ? ' selected' : ''}>はい/いいえ</option></select>
        <button type="button" class="btn ghost small" data-rm>消す</button></div>`;
    const list = (side, name, help) => `<fieldset class="fn-pins" data-side="${side}"><legend>${name}</legend><p>${help}</p><div class="fn-rows">${f[side].map(row).join('')}</div><button type="button" class="btn ghost small" data-more>＋ 足す</button></fieldset>`;
    const calls = id ? ed.countCalls(id) : 0;
    modal(`
      <form id="fn-form">
        <h2>${made ? '関数にまとめました' : id ? '関数の設定' : '新しい関数'}</h2>
        ${made ? '<p>何をする関数か、わかる名前をつけよう。中身は、ノードの「ひらく」か上のタブで見られます。</p>' : ''}
        <label class="fn-name">名前 <input type="text" id="fn-name" value="${esc(f.name)}" maxlength="16" data-focus></label>
        ${id ? `<p class="fn-kind">${f.pure ? '計算の関数（白い実行線なし）' : '手順の関数（白い実行線あり）'}</p>` : `
        <div class="fn-kind">
          <label><input type="radio" name="fn-kind" value="exec" checked> <b>手順の関数</b>：白い実行線でつないで、読む・打つ・セットなどもできる</label>
          <label><input type="radio" name="fn-kind" value="pure"> <b>計算の関数</b>：＋ や mod のように、値を計算するだけ</label>
        </div>`}
        ${list('ins', '引数（入ってくる値）', '呼び出す側からわたす値')}
        ${list('outs', '結果（出ていく値）', '呼び出した側にかえす値')}
        <div class="modal-foot">
          ${id && !made ? '<button type="button" class="btn danger" id="fn-del">関数を消す</button>' : ''}
          <button type="button" class="btn ghost" data-close>${made ? 'このまま' : 'やめる'}</button>
          <button type="submit" class="btn">${id ? '決定' : 'つくる'}</button>
        </div>
      </form>`);
    const form = $('#fn-form');
    $('#fn-name').select();
    form.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-rm]')) ev.target.closest('.fn-pin').remove();
      const more = ev.target.closest('[data-more]');
      if (more) {
        const rows = more.previousElementSibling;
        rows.insertAdjacentHTML('beforeend', row({ name: '', kind: 'num' }));
        rows.lastElementChild.querySelector('input').focus();
      }
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const pins = (side) => [...form.querySelectorAll(`[data-side="${side}"] .fn-pin`)].map((el) => ({ id: el.dataset.id || undefined, name: el.querySelector('input').value.trim() || '値', kind: el.querySelector('select').value }));
      const spec = { name: $('#fn-name').value.trim(), ins: pins('ins'), outs: pins('outs') };
      if (id) ed.updateFn(id, spec);
      else ed.createFn(Object.assign(spec, { pure: form.elements['fn-kind'].value === 'pure' }));
      closeModal();
    });
    if ($('#fn-del')) $('#fn-del').addEventListener('click', () => {
      modal(`
        <h2>「${esc(f.name)}」を消す</h2>
        <p>関数の中身${calls ? `と、呼び出しているノード ${calls}個` : ''}を消します。↶ でもとに戻せます。</p>
        <div class="modal-foot"><button class="btn ghost" data-close data-focus>やめる</button><button class="btn danger" id="fn-del-ok">消す</button></div>`);
      $('#fn-del-ok').addEventListener('click', () => { closeModal(); ed.removeFn(id); });
    });
  }

  const defaultGraph = () => ({ nodes: [{ id: 'start', type: 'start', x: 40, y: 60 }], links: [] });

  // ───── グラフの向き ─────
  // ふだんは画面に合わせる（縦長の画面なら縦向き）。ボタンで選んだ向きがあればそちら
  const tall = window.matchMedia('(max-width: 600px), (max-width: 1100px) and (orientation: portrait)');
  function applyDir() {
    const v = save.dir ? save.dir === 'v' : tall.matches;
    ed.setVertical(v);
    $('#btn-dir').textContent = v ? '横向きに' : '縦向きに';
    $('#btn-dir').title = v ? 'グラフを左から右へ流れる形にする' : 'グラフを上から下へ流れる形にする';
  }
  $('#btn-dir').addEventListener('click', () => {
    const v = !(save.dir ? save.dir === 'v' : tall.matches);
    if (v === tall.matches) delete save.dir; // 画面に合わせた向きに戻った
    else save.dir = v ? 'v' : 'h';
    persist();
    applyDir();
  });
  tall.addEventListener('change', applyDir);

  // ───── グラフの見た目（ノード・回路図・基板） ─────
  // 選んでいなければ、index.html の #ne の data-look
  function applyLook() {
    const v = save.look || $('#ne').dataset.look || 'node';
    ed.setLook(v);
    $('#look').value = v;
  }
  $('#look').addEventListener('change', (ev) => {
    save.look = ev.target.value;
    persist();
    applyLook();
  });

  // ───── 表示の道具 ─────
  function fmtItem(v, mode) {
    if (mode === 'letter' && v >= 0 && v < 26) return `<b>${E.LETTERS[v]}</b>`;
    if (mode === 'bin' && v >= 0 && v < 16) return `<b>${v}</b><small>${v.toString(2).padStart(4, '0')}</small>`;
    return `<b>${esc(v)}</b>`;
  }
  const item = (v, mode, cls = '') => `<div class="item ${cls}">${fmtItem(v, mode)}</div>`;
  const speaker = () => ART.speakers[stage.speaker] || ART.speakers.kyoku;

  // ───── パレット ─────
  function renderPalette() {
    const list = ed.entries();
    let html = '';
    for (const cat of ed.CAT_ORDER) {
      const items = list.filter((e) => e.cat === cat);
      if (!items.length) continue;
      html += `<div class="pal-cat">${ed.CAT_NAME[cat]}</div>`;
      html += items.map((e) => `<button class="pal-item cat-${cat}" data-i="${list.indexOf(e)}">${esc(e.label)}</button>`).join('');
    }
    html += `${list.some((e) => e.cat === 'func') ? '' : `<div class="pal-cat">${ed.CAT_NAME.func}</div>`}<button class="pal-new" data-new>＋ 新しい関数</button>`;
    $('#palette').innerHTML = html;
    $('#palette').entries = list;
  }
  $('#palette').addEventListener('click', (ev) => {
    if (ev.target.closest('[data-new]') && !runner) showFnModal(null);
  });
  let pdrag = null;
  $('#palette').addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('.pal-item');
    if (!b || playing || runner) return;
    pdrag = { entry: $('#palette').entries[+b.dataset.i], sx: ev.clientX, sy: ev.clientY, ghost: null, el: b };
    b.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  $('#palette').addEventListener('pointermove', (ev) => {
    if (!pdrag) return;
    if (!pdrag.ghost && Math.abs(ev.clientX - pdrag.sx) + Math.abs(ev.clientY - pdrag.sy) > 5) {
      pdrag.ghost = pdrag.el.cloneNode(true);
      pdrag.ghost.classList.add('pal-ghost');
      document.body.appendChild(pdrag.ghost);
    }
    if (pdrag.ghost) {
      pdrag.ghost.style.left = ev.clientX + 'px';
      pdrag.ghost.style.top = ev.clientY + 'px';
    }
  });
  $('#palette').addEventListener('pointerup', (ev) => {
    if (!pdrag) return;
    const d = pdrag;
    pdrag = null;
    if (d.ghost) {
      d.ghost.remove();
      const r = $('#ne').getBoundingClientRect();
      if (ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) ed.dropEntry(d.entry, ev.clientX, ev.clientY);
    } else ed.dropEntry(d.entry);
  });

  // ───── ステージを開く ─────
  function openStage(i, showIntro = true) {
    stopRun();
    idx = i;
    stage = STAGES[i];
    save.last = i;
    persist();
    ed.load(save.graphs[stage.id] ? M.graph(save.graphs[stage.id]) : defaultGraph(), stage);
    renderPalette();
    $('#mb-title').textContent = `${i + 1}. ${stage.title}`;
    $('#lvl-name').textContent = `${i + 1}. ${stage.title}`;
    $('#mission-who').innerHTML = speaker().svg;
    const expected = stage.solve(stage.inbox, E.baseTiles(stage));
    $('#sample').innerHTML = `
      <div class="smp"><span>届いた</span><div>${stage.inbox.map((v) => item(v, stage.mode, 'mini')).join('')}</div></div>
      <div class="smp"><span>送る</span><div>${expected.map((v) => item(v, stage.mode, 'mini')).join('')}</div></div>`;
    $('#goal-nodes').textContent = `目標 ${stage.goal.nodes}`;
    $('#goal-steps').textContent = `目標 ${stage.goal.steps}`;
    resetRoom();
    updateStats();
    setStatus('', '');
    if (showIntro && !save.seen[stage.id]) {
      save.seen[stage.id] = true;
      persist();
      showIntroModal();
    }
  }

  function updateStats() {
    $('#stat-nodes').textContent = E.countNodes(ed.graph());
    const b = save.best[stage.id];
    $('#stat-stars').innerHTML = [0, 1, 2].map((k) => `<span class="${b && b.stars > k ? 'on' : ''}">★</span>`).join('');
  }

  // ───── 作業室 ─────
  const tw = window.Typewriter($('#room'), item);
  const readCount = (st) => stage.inbox.length - st.inbox.length;
  function resetRoom() {
    const st = E.createRunner(stage, ed.graph(), stage.inbox).st;
    tw.load({ inbox: stage.inbox, expected: st.expected, mode: stage.mode });
    $('#stat-steps').textContent = '–';
    drawVars(st);
  }
  function drawVars(st) {
    let html = stage.vars.map((v) => `<div class="var" data-var="${esc(v.name)}"><span>${esc(v.name)}</span>${fmtItem(st.vars[v.name], stage.mode)}</div>`).join('');
    if (stage.list) {
      html += `<div class="listmon"><span>${esc(stage.list.name)}</span><div>${stage.list.values.map((v, k) => `<i><small>${E.LETTERS[k]}</small>${E.LETTERS[v]}</i>`).join('')}</div></div>`;
    }
    $('#vars').innerHTML = html;
    $('#vars').hidden = !html;
  }

  const say = (text, cls) => tw.say(text, cls);

  function animate(ev, st) {
    const ms = DELAY[$('#speed').value - 1] * 0.8;
    say('');
    switch (ev.kind) {
      case 'take':
        tw.read(ev.value, readCount(st), st.outbox, ms);
        break;
      case 'send':
        tw.type(ev.value, readCount(st), st.outbox, ms);
        break;
      case 'set': {
        const el = $(`#vars .var[data-var="${CSS.escape(ev.name)}"]`);
        if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
        break;
      }
      case 'branch':
        say(ev.value ? 'はい！' : 'いいえ');
        break;
      case 'empty':
        tw.hold(null);
        say('全部読みました');
        break;
      default:
    }
    drawVars(st);
    if (ev.kind === 'set') {
      const el = $(`#vars .var[data-var="${CSS.escape(ev.name)}"]`);
      if (el) el.classList.add('flash');
    }
  }

  // ───── 実行 ─────
  const DELAY = [800, 480, 260, 110, 25];
  function ensureRunner() {
    if (runner) return true;
    runner = E.createRunner(stage, ed.graph(), stage.inbox);
    ed.setLocked(true);
    document.body.classList.add('running');
    resetRoom();
    if (runner.st.status === 'error') {
      fail({ message: runner.st.message });
      return false;
    }
    return true;
  }
  function stepOnce() {
    const ev = runner.next();
    if (!ev) return false;
    const st = runner.st;
    $('#stat-steps').textContent = st.steps;
    if (ev.kind === 'error') { fail(ev); return false; }
    if (ev.kind === 'win') { win(); return false; }
    animate(ev, st);
    ed.showRun({ stack: ev.stack, out: st.out, paths: st.paths });
    ed.focusRun();
    return true;
  }
  function loop() {
    timer = null;
    if (!playing || !runner) return;
    if (stepOnce()) timer = setTimeout(loop, DELAY[$('#speed').value - 1]);
    else setPlaying(false);
  }
  function setPlaying(v) {
    playing = v;
    $('#btn-run').innerHTML = v ? '<span>⏸</span> 一時停止' : '<span>▶</span> 実行';
    $('#btn-run').classList.toggle('on', v);
  }
  function run() {
    if (playing) { setPlaying(false); clearTimeout(timer); return; }
    if (runner && runner.st.status !== 'run') stopRun();
    if (!ensureRunner()) return;
    setStatus('実行中…', '');
    setPlaying(true);
    loop();
  }
  function step() {
    setPlaying(false);
    clearTimeout(timer);
    if (runner && runner.st.status !== 'run') stopRun();
    if (!ensureRunner()) return;
    setStatus('1つずつ実行中', '');
    stepOnce();
  }
  function stopRun() {
    setPlaying(false);
    clearTimeout(timer);
    timer = null;
    runner = null;
    ed.setLocked(false);
    ed.showRun(null);
    document.body.classList.remove('running');
    if (stage) { resetRoom(); setStatus('', ''); }
  }

  function fail(ev) {
    setPlaying(false);
    if (ev.wrong !== undefined) tw.hold(ev.wrong, true);
    tw.shake();
    say('あれっ？', 'bad');
    showError(ev.at, runner && runner.st);
    setStatus(ev.message, 'err');
  }

  // まちがいのあったノードを赤くする。関数の中なら、その関数をひらく
  function showError(at, st) {
    if (at) ed.open(at.fn);
    ed.showRun({ error: at, out: st ? st.out : {}, paths: st ? st.paths : {} });
    ed.focusRun();
  }

  function win() {
    setPlaying(false);
    const st = runner.st;
    tw.draw(readCount(st), st.outbox);
    drawVars(st);
    // 確認テスト：ランダムな手紙（鍵が変わるステージもある）で試す
    const graph = ed.graph();
    for (let k = 0; k < 8; k++) {
      const c = E.genCase(stage);
      const r = E.runFast(stage, graph, c.inbox, c.tiles);
      if (r.status !== 'win') {
        const keys = c.tiles ? `（鍵: ${stage.vars.filter((v) => v.tile !== undefined).map((v) => `${v.name}=${c.tiles[v.tile]}`).join(', ')}）` : '';
        say('おしい！', 'bad');
        setStatus(`お手本は通ったけど、確認テストで失敗しました${keys}。手紙 ${c.inbox.map(E.fmtFor(stage.mode)).join(' ')} のとき：${r.message}`, 'err');
        showError(r.errorAt, r);
        return;
      }
    }
    say('できた！', 'ok');
    const nodes = E.countNodes(graph);
    const steps = st.steps;
    // ★は、これまでの一番少ないノード数と手数で決める（別々の解き方で目標に届いてもよい）
    const old = save.best[stage.id];
    const bestNodes = old ? Math.min(old.nodes, nodes) : nodes;
    const bestSteps = old ? Math.min(old.steps, steps) : steps;
    const stars = Math.max(old ? old.stars : 0, 1 + (bestNodes <= stage.goal.nodes ? 1 : 0) + (bestSteps <= stage.goal.steps ? 1 : 0));
    save.best[stage.id] = {
      nodes: bestNodes,
      steps: bestSteps,
      stars,
    };
    persist();
    updateStats();
    setStatus('クリア！', 'ok');
    showWinModal(nodes, steps, stars);
  }

  function setStatus(text, cls) {
    const s = $('#status');
    s.textContent = text;
    s.className = 'status ' + cls;
  }

  // ───── モーダル ─────
  function modal(html) {
    $('#modal').innerHTML = html;
    $('#modal-bg').classList.add('on');
    const f = $('#modal').querySelector('[data-focus]') || $('#modal').querySelector('button');
    if (f) f.focus();
  }
  function closeModal() { $('#modal-bg').classList.remove('on'); }
  $('#modal-bg').addEventListener('click', (ev) => {
    if (ev.target === $('#modal-bg') || ev.target.closest('[data-close]')) closeModal();
    const go = ev.target.closest('[data-next]');
    if (go) { closeModal(); if (idx + 1 < STAGES.length) openStage(idx + 1); else showSelect(); }
  });

  function showIntroModal() {
    const sp = speaker();
    modal(`
      <div class="talk"><div class="talk-face">${sp.svg}</div><div><div class="talk-name">${esc(sp.name)}</div><h2>${idx + 1}. ${esc(stage.title)}</h2></div></div>
      <div class="modal-text">${stage.intro}</div>
      <div class="modal-foot"><button class="btn" data-close data-focus>はじめる</button></div>`);
  }
  function showWinModal(nodes, steps, stars) {
    const ok = (a, b) => (a <= b ? 'ok' : '');
    modal(`
      <div class="win-stars">${[0, 1, 2].map((k) => `<span class="${stars > k ? 'on' : ''}">★</span>`).join('')}</div>
      <h2 class="center">配達完了！</h2>
      <div class="win-table">
        <div><span>ノード</span><b class="${ok(nodes, stage.goal.nodes)}">${nodes}</b><small>目標 ${stage.goal.nodes}</small></div>
        <div><span>手数</span><b class="${ok(steps, stage.goal.steps)}">${steps}</b><small>目標 ${stage.goal.steps}</small></div>
      </div>
      ${stage.note ? `<div class="note"><h3>📒 ${esc(stage.note.title)}</h3><p>${stage.note.body}</p></div>` : ''}
      <div class="modal-foot"><button class="btn ghost" data-close>もう少し工夫する</button><button class="btn" data-next data-focus>${idx + 1 < STAGES.length ? '次のステージへ' : 'ステージ一覧へ'}</button></div>`);
  }
  function showNotes() {
    const got = STAGES.filter((s) => save.best[s.id] && s.note);
    modal(`
      <h2>📒 暗号ノート</h2>
      ${got.length ? got.map((s) => `<div class="note"><h3>${esc(s.note.title)}</h3><p>${s.note.body}</p></div>`).join('') : '<p>ステージをクリアすると、暗号のしくみのメモがここにたまっていきます。</p>'}
      <div class="modal-foot"><button class="btn" data-close data-focus>閉じる</button></div>`);
  }
  function showHelp() {
    modal(`
      <h2>遊び方</h2>
      <div class="modal-text">
        <p><b>ノード</b>（箱）を<b>線</b>でつないでプログラムを作ります。「仕事はじめ」から白い実行線をたどって、順番に実行されます。</p>
        <ul>
          <li><span class="pin-ex exec"></span> <b>実行ピン</b>：白い線。「次にどれをやるか」の順番</li>
          <li><span class="pin-ex num"></span> <b>数のピン</b>：緑の線。値の流れ。何もつながっていない入力には数を書きこめます（文字モードなら A〜Z でも）</li>
          <li><span class="pin-ex bool"></span> <b>はい/いいえのピン</b>：赤い線。ブランチの条件に使います</li>
        </ul>
        <h3>操作</h3>
        <ul>
          <li>ノード一覧からノードをドラッグ（クリックでも追加）</li>
          <li>ピンからドラッグして線を引く。何もないところで離すと、つなげるノードの一覧が出ます</li>
          <li>右クリック・ダブルクリック：ノードの一覧をひらく</li>
          <li>ピンを右クリック（または Alt+クリック）：そのピンの線を外す。線を右クリック：その線を消す</li>
          <li>Delete：選んだノード・線を消す　Ctrl+Z / Ctrl+Y：もとに戻す / やり直す　Ctrl+D：複製</li>
          <li><b>縦向きに／横向きに</b>：線の流れを「上から下」と「左から右」で切りかえます。はじめは画面の形に合わせます。置き場所は向きごとにおぼえています</li>
          <li><b>ノード／回路図／基板</b>：グラフの見た目を切りかえます。動きは変わりません</li>
          <li>何もないところをドラッグで画面を動かす、ホイールで拡大・縮小</li>
        </ul>
        <h3>関数</h3>
        <p>ノードが増えてきたら、ひとまとまりの仕事を<b>関数</b>という1つのノードにまとめられます。</p>
        <ul>
          <li><b>関数にまとめる</b>：「範囲選択」（パソコンでは Shift+ドラッグでも）でノードをかこんで押すと、選んだノードが関数になります。動きは変わりません</li>
          <li><b>＋ 関数</b>：空の関数をつくって、中身を組み立てます。できた関数はノード一覧に出て、何度でも使えます</li>
          <li><b>ひらく</b>（ダブルクリックでも）：関数の中身を見る・なおす。上のタブでイベントグラフにもどります</li>
          <li><b>関数の設定</b>：名前・引数（入ってくる値）・結果（出ていく値）を変える</li>
          <li>関数の中のノードは、何回使っても<b>1回だけ</b>数えます。入口・結果・呼び出しのノードと、呼び出しの手数は数えません</li>
        </ul>
        <h3>ルール</h3>
        <ul>
          <li>実行の線がとぎれたら、そのノードを呼んだ「くりかえし」（While Loop・回数くりかえし）にもどります</li>
          <li>全部読んだあとに「1つ読みとる」を実行すると仕事おわり。送る手紙が全部正しければクリア</li>
          <li>クリアの前に、ランダムな手紙でも確認テストをします</li>
          <li>★は「クリア」「ノード数が目標以内」「手数が目標以内」の3つ。ノード数と手数は、別々の解き方で届いてもかまいません。手数は実行ノード（取る・送る・セット・ブランチ・回数くりかえし）を実行した回数です。While Loop の条件チェックは数えません</li>
        </ul>
      </div>
      <div class="modal-foot"><button class="btn" data-close data-focus>閉じる</button></div>`);
  }

  // ───── ステージ一覧 ─────
  function showSelect() {
    stopRun();
    const chapters = [[1, '第1章 共通鍵暗号'], [2, '第2章 公開鍵暗号'], [3, '第3章 古典暗号の工房'], [4, '第4章 ビットと見はり番'], [5, '第5章 数のちから']];
    $('#chapters').innerHTML = chapters.map(([ch, name]) => `
      <h2 class="ch-name">${name}</h2>
      <div class="cards">${STAGES.map((s, i) => (s.chapter !== ch ? '' : `
        <button class="card ${i === idx ? 'cur' : ''}" data-i="${i}" ${unlocked(i) ? '' : 'disabled'}>
          <span class="card-no">${i + 1}</span>
          <span class="card-title">${unlocked(i) ? esc(s.title) : '？？？'}</span>
          <span class="card-stars">${[0, 1, 2].map((k) => `<i class="${save.best[s.id] && save.best[s.id].stars > k ? 'on' : ''}">★</i>`).join('')}</span>
        </button>`)).join('')}</div>`).join('');
    $('#chk-unlock').checked = !!save.unlockAll;
    $('#select').classList.add('on');
  }
  $('#chapters').addEventListener('click', (ev) => {
    const c = ev.target.closest('.card');
    if (!c || c.disabled) return;
    $('#select').classList.remove('on');
    openStage(+c.dataset.i);
  });
  $('#chk-unlock').addEventListener('change', (ev) => { save.unlockAll = ev.target.checked; persist(); showSelect(); });
  $('#btn-reset-save').addEventListener('click', () => {
    modal(`
      <h2>記録を消す</h2>
      <p>すべてのステージの記録と、作ったグラフを消します。元にはもどせません。</p>
      <div class="modal-foot"><button class="btn ghost" data-close data-focus>やめる</button><button class="btn danger" id="btn-reset-ok">消す</button></div>`);
    $('#btn-reset-ok').addEventListener('click', () => {
      save.graphs = {}; save.best = {}; save.seen = {}; save.unlockAll = false;
      persist();
      closeModal();
      openStage(0, false);
      showSelect();
    });
  });
  $('#btn-close-select').addEventListener('click', () => $('#select').classList.remove('on'));

  // ───── ボタン ─────
  $('#btn-select').addEventListener('click', showSelect);
  $('#btn-intro').addEventListener('click', showIntroModal);
  $('#btn-notes').addEventListener('click', showNotes);
  $('#btn-help').addEventListener('click', showHelp);
  $('#btn-run').addEventListener('click', run);
  $('#btn-step').addEventListener('click', step);
  $('#btn-stop').addEventListener('click', stopRun);
  $('#btn-undo').addEventListener('click', () => ed.undo());
  $('#btn-redo').addEventListener('click', () => ed.redo());
  $('#btn-del').addEventListener('click', () => ed.deleteSelected());
  $('#btn-tidy').addEventListener('click', () => ed.tidy());
  $('#btn-fit').addEventListener('click', () => ed.fit());
  $('#btn-zin').addEventListener('click', () => ed.zoom(1.2));
  $('#btn-zout').addEventListener('click', () => ed.zoom(1 / 1.2));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') { closeModal(); }
  });

  $('#brand-mark').innerHTML = ART.typewriter();
  $('#select-art').innerHTML = ART.typewriter();
  applyLook();
  applyDir();
  const first = Math.min(save.last || 0, STAGES.length - 1);
  openStage(unlocked(first) ? first : 0, false);
  if (!Object.keys(save.best).length && !save.seen[STAGES[0].id]) showSelect();
})();
