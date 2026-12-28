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
    },
  });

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
    $('#palette').innerHTML = html;
    $('#palette').entries = list;
  }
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
    ed.showRun({ active: ev.id, from: ev.from, values: st.out });
    if (ev.id) ed.focusNode(ev.id);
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
    ed.showRun({});
    document.body.classList.remove('running');
    if (stage) { resetRoom(); setStatus('', ''); }
  }

  function fail(ev) {
    setPlaying(false);
    if (ev.wrong !== undefined) tw.hold(ev.wrong, true);
    tw.shake();
    say('あれっ？', 'bad');
    ed.showRun({ error: ev.id || null, values: runner ? runner.st.out : {} });
    if (ev.id) ed.focusNode(ev.id);
    setStatus(ev.message, 'err');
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
        ed.showRun({ error: r.errorId || null });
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
          <li>何もないところをドラッグで画面を動かす、ホイールで拡大・縮小</li>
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
  applyDir();
  const first = Math.min(save.last || 0, STAGES.length - 1);
  openStage(unlocked(first) ? first : 0, false);
  if (!Object.keys(save.best).length && !save.seen[STAGES[0].id]) showSelect();
})();
