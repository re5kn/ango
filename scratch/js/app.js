// 画面・ステージのアニメーション・進行
(function () {
  const Bl = window.Blockly;
  const E = window.SCRATCH_ENGINE;
  const ART = window.CRYPTO_ART;
  const HB = window.HP_BLOCKS;
  const STAGES = window.CRYPTO_LEVELS.map((lv) => E.makeStage(lv, window.SCRATCH_STAGES[lv.id]));
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CHAPTERS = { 1: '第1章 共通鍵暗号', 2: '第2章 公開鍵暗号' };

  // ───── 保存 ─────
  const SAVE_KEY = 'himitsu-post-blocks-v1';
  const save = { cleared: {}, ws: {}, seen: {}, unlockAll: false, last: null };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* 壊れていたら無視 */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };

  // ───── 値の表示 ─────
  function itemHTML(v, mode, cls) {
    let main = String(v);
    let sub = '';
    if (mode === 'letter' && v >= 0 && v < 26) { main = E.LETTERS[v]; sub = String(v); }
    else if (mode === 'bin' && v >= 0 && v < 16) sub = v.toString(2).padStart(4, '0');
    return `<div class="item ${cls || ''}"><b>${esc(main)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  }

  let cur = 0; // 今のステージ番号
  let stage = STAGES[0];
  const fmt = (v) => E.fmtFor(stage.mode)(v);

  // ───── Blockly ─────
  function toolboxFor(s) {
    const has = (t) => s.blocks.includes(t);
    const shadow = (n) => ({ shadow: { type: 'num', fields: { NUM: n } } });
    const takeVar = (s.vars.find((v) => v.v === undefined && v.tile === undefined) || s.vars[0]).name;
    const keyVar = s.vars[s.vars.length - 1].name;
    const cats = [
      { kind: 'category', name: 'イベント', categorystyle: 'event_category', contents: [{ kind: 'block', type: 'when_flag' }] },
      {
        kind: 'category', name: '郵便', categorystyle: 'post_category', contents: [
          { kind: 'block', type: 'take', fields: { VAR: takeVar } },
          { kind: 'block', type: 'send', inputs: { VALUE: { shadow: { type: 'num', fields: { NUM: 0 } }, block: { type: 'var_get', fields: { VAR: takeVar } } } } },
          has('inbox_empty') && { kind: 'block', type: 'inbox_empty' },
        ].filter(Boolean),
      },
      { kind: 'category', name: '見た目', categorystyle: 'looks_category', contents: [{ kind: 'block', type: 'say', inputs: { VALUE: { shadow: { type: 'num', fields: { NUM: 0 } }, block: { type: 'var_get', fields: { VAR: takeVar } } } } }] },
      {
        kind: 'category', name: '制御', categorystyle: 'control_category', contents: [
          { kind: 'block', type: 'forever' },
          has('repeat') && { kind: 'block', type: 'repeat', inputs: { TIMES: shadow(10) } },
          has('repeat_until') && { kind: 'block', type: 'repeat_until' },
          has('if') && { kind: 'block', type: 'if' },
          has('if_else') && { kind: 'block', type: 'if_else' },
        ].filter(Boolean),
      },
    ];
    const ops = ['op_add', 'op_sub', 'op_mul', 'op_mod', 'op_xor', 'op_eq', 'op_lt', 'op_gt', 'op_not'].filter(has);
    if (ops.length) {
      cats.push({
        kind: 'category', name: '演算', categorystyle: 'op_category',
        contents: ops.map((t) => (t === 'op_not' ? { kind: 'block', type: t } : { kind: 'block', type: t, inputs: { A: shadow(0), B: shadow(t === 'op_mod' ? 26 : 0) } })),
      });
    }
    const vc = s.vars.map((v) => ({ kind: 'block', type: 'var_get', fields: { VAR: v.name } }));
    if (has('var_set')) vc.push({ kind: 'block', type: 'var_set', fields: { VAR: keyVar }, inputs: { VALUE: shadow(0) } });
    if (has('var_change')) vc.push({ kind: 'block', type: 'var_change', fields: { VAR: keyVar }, inputs: { VALUE: shadow(1) } });
    if (has('list_item')) vc.push({ kind: 'sep', gap: 24 }, { kind: 'block', type: 'list_item', inputs: { INDEX: { shadow: { type: 'num', fields: { NUM: 0 } }, block: { type: 'var_get', fields: { VAR: takeVar } } } } });
    cats.push({ kind: 'category', name: '変数', categorystyle: 'var_category', contents: vc });
    return { kind: 'categoryToolbox', contents: cats };
  }

  const ws = Bl.inject('blockly', {
    renderer: 'zelos',
    theme: HB.theme,
    toolbox: toolboxFor(stage),
    trashcan: false,
    sounds: false,
    zoom: { controls: false, wheel: true, startScale: 0.8, maxScale: 2, minScale: 0.4, scaleSpeed: 1.15 },
    move: { scrollbars: true, drag: true, wheel: false },
    grid: { spacing: 40, length: 2, colour: '#E3E6EC', snap: false },
    media: 'https://cdn.jsdelivr.net/npm/blockly@13.5.0/media/',
  });
  new ResizeObserver(() => Bl.svgResize(ws)).observe($('#blockly'));
  $('#zoom-in').onclick = () => ws.zoomCenter(1);
  $('#zoom-out').onclick = () => ws.zoomCenter(-1);
  $('#zoom-reset').onclick = () => { ws.setScale(0.8); ws.scrollCenter(); };
  $('#btn-clean').onclick = () => ws.cleanUp();

  let loading = false;
  function wsJSON() { return Bl.serialization.workspaces.save(ws); }

  function defaultWs() {
    return { blocks: { languageVersion: 0, blocks: [{ type: 'when_flag', x: 40, y: 40 }] } };
  }

  function loadWorkspace() {
    loading = true;
    Bl.Events.disable();
    try {
      ws.clear();
      try { Bl.serialization.workspaces.load(save.ws[stage.id] || defaultWs(), ws); }
      catch (e) { ws.clear(); Bl.serialization.workspaces.load(defaultWs(), ws); }
    } finally {
      Bl.Events.enable();
      loading = false;
    }
    ws.scrollCenter();
    const top = ws.getTopBlocks(true)[0];
    if (top) ws.scroll(-top.getRelativeToSurfaceXY().x * ws.scale + 30, -top.getRelativeToSurfaceXY().y * ws.scale + 30);
    updateCount();
  }

  let saveTimer = 0;
  ws.addChangeListener((e) => {
    if (loading || e.isUiEvent || e.type === Bl.Events.FINISHED_LOADING) return;
    if (running || runner) stopRun(true);
    clearMarks();
    updateCount();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { save.ws[stage.id] = wsJSON(); persist(); }, 300);
  });

  function blockCount() { return E.countBlocks(E.findHat(wsJSON())); }
  function updateCount() { $('#stat-blocks').textContent = blockCount(); }

  // ───── ステージ（右の舞台） ─────
  const HOME = 240;
  // 手紙の i 番目のマスの真下（1行5マス）
  const inX = (i) => 45 + (Math.max(0, i) % 5) * 42;
  const outX = (i) => 267 + (Math.max(0, i) % 5) * 42;
  let spriteX = HOME;
  $('#sprite-svg').innerHTML = ART.worker();
  $('#brand-mark').innerHTML = ART.worker();
  $('#select-art').innerHTML = ART.worker();

  function renderLetters(st) {
    const read = st ? stage.inbox.length - st.inbox.length : 0;
    const out = st ? st.outbox : [];
    const cell = (v, cls) => `<div class="cell ${cls}">${itemHTML(v, stage.mode)}</div>`;
    $('#inbox').innerHTML = stage.inbox.map((v, i) => cell(v, i < read ? 'read' : i === read ? 'next' : '')).join('');
    $('#outbox').innerHTML = stage.solve(stage.inbox, E.baseTiles(stage)).map((v, i) => (i < out.length ? cell(out[i], '') : cell(v, 'ghost'))).join('');
  }

  function renderMonitors(st) {
    const vals = st ? st.vars : E.createState(stage, stage.inbox).vars;
    $('#monitors').innerHTML = stage.vars.map((v) => `
      <div class="mon" data-name="${esc(v.name)}"><span class="mon-n">${esc(v.name)}</span><span class="mon-v">${st || v.v !== undefined || v.tile !== undefined ? esc(fmt(vals[v.name])) : ''}</span></div>`).join('');
    const lm = $('#listmon');
    if (stage.list) {
      lm.style.display = '';
      lm.innerHTML = `<div class="lm-h">${esc(stage.list.name)}</div><div class="lm-rows">${stage.list.values.map((v, i) => `<div class="lm-r"><i>${i}</i><span>${E.LETTERS[i]}→</span><b>${esc(fmt(v))}</b></div>`).join('')}</div><div class="lm-f">長さ ${stage.list.values.length}</div>`;
    } else {
      lm.style.display = 'none';
      lm.innerHTML = '';
    }
  }

  function setMonitor(name, value) {
    const m = [...document.querySelectorAll('.mon')].find((x) => x.dataset.name === name);
    if (!m) return;
    m.querySelector('.mon-v').textContent = fmt(value);
    m.classList.remove('flash');
    void m.offsetWidth;
    m.classList.add('flash');
  }

  function placeSprite(x, ms) {
    const sp = $('#sprite');
    sp.style.transitionDuration = `${ms || 0}ms`;
    sp.style.left = `${x - 36}px`;
    sp.classList.toggle('walking', !!ms && x !== spriteX);
    if (x !== spriteX) sp.classList.toggle('face-left', x < spriteX);
    spriteX = x;
  }

  async function walkTo(x) {
    if (x === spriteX) return;
    const ms = Math.round(Math.abs(x - spriteX) * 2.2 * speedF());
    placeSprite(x, ms);
    await sleep(ms);
    $('#sprite').classList.remove('walking');
  }

  function carry(v) {
    const c = $('#carry');
    c.innerHTML = v === null || v === undefined ? '' : itemHTML(v, stage.mode, 'small');
  }

  let bubbleTimer = 0;
  function bubble(text, kind) {
    const b = $('#bubble');
    clearTimeout(bubbleTimer);
    if (!text) { b.className = 'bubble'; return; }
    b.textContent = text;
    b.className = `bubble show ${kind || ''}`;
  }

  function fitStage() {
    const box = $('#stage-box');
    const s = Math.min(1.25, box.clientWidth / 480);
    $('#stage').style.transform = `scale(${s})`;
    box.style.height = `${360 * s}px`;
  }
  new ResizeObserver(fitStage).observe($('#stage-box'));

  function resetStageView() {
    renderLetters(null);
    renderMonitors(null);
    carry(null);
    bubble('');
    placeSprite(HOME, 0);
    $('#sprite').classList.remove('face-left');
  }

  // ───── 実行 ─────
  const SPEED = [2.2, 1.4, 0.9, 0.45, 0.08];
  const speedF = () => SPEED[+$('#speed').value - 1];
  let runner = null;
  let running = false;
  let runId = 0;
  let marked = null;

  function clearMarks() {
    document.querySelectorAll('.hp-active, .hp-error').forEach((el) => el.classList.remove('hp-active', 'hp-error'));
    marked = null;
  }
  function mark(id, cls) {
    if (marked) marked.classList.remove('hp-active');
    const b = id && ws.getBlockById(id);
    const root = b && b.getSvgRoot();
    if (root) {
      root.classList.add(cls || 'hp-active');
      if (!cls) marked = root;
    }
  }

  function setStatus(msg, cls) {
    const s = $('#status');
    s.textContent = msg || '';
    s.className = `status ${cls || ''}`;
  }

  function updateRunButtons() {
    $('#btn-run').classList.toggle('on', running);
  }

  function stopRun(quiet) {
    runId++;
    running = false;
    runner = null;
    clearMarks();
    resetStageView();
    updateRunButtons();
    $('#stat-steps').textContent = '–';
    if (!quiet) setStatus('止めました。');
    else setStatus('');
  }

  function newRunner() {
    clearMarks();
    resetStageView();
    runner = E.createRunner(stage, wsJSON(), stage.inbox, null);
    if (runner.st.status === 'error') {
      setStatus(runner.st.message, 'err');
      bubble('旗のブロックがないよ', 'err');
      runner = null;
      return false;
    }
    return true;
  }

  async function animate(ev, my) {
    const f = speedF();
    const st = runner.st;
    if (ev.id) mark(ev.id);
    $('#stat-steps').textContent = st.steps;
    switch (ev.kind) {
      case 'take':
        bubble('');
        await walkTo(inX(stage.inbox.length - st.inbox.length - 1));
        if (my !== runId) return;
        renderLetters(st);
        carry(ev.value);
        await sleep(160 * f);
        if (my !== runId) return;
        carry(null);
        setMonitor(ev.name, ev.value);
        await sleep(120 * f);
        return;
      case 'send':
        bubble('');
        carry(ev.value);
        await walkTo(outX(st.outbox.length - 1));
        if (my !== runId) return;
        carry(null);
        renderLetters(st);
        await sleep(120 * f);
        return;
      case 'set':
        setMonitor(ev.name, ev.value);
        $('#sprite').classList.remove('hop');
        void $('#sprite').offsetWidth;
        $('#sprite').classList.add('hop');
        await sleep(260 * f);
        return;
      case 'say':
        bubble(ev.text);
        await sleep(Math.max(500, 900 * f));
        return;
      case 'empty':
        await walkTo(inX(stage.inbox.length - st.inbox.length - 1));
        bubble('全部読んだよ！');
        return;
      case 'loop':
        await sleep(70 * f);
        return;
      default:
    }
  }

  async function finish(ev, my) {
    running = false;
    updateRunButtons();
    if (ev.kind === 'error') {
      clearMarks();
      if (ev.id) mark(ev.id, 'hp-error');
      if (ev.wrong !== undefined) carry(ev.wrong);
      $('#sprite').classList.add('shake');
      setTimeout(() => $('#sprite').classList.remove('shake'), 500);
      bubble('あれれ？', 'err');
      setStatus(ev.message, 'err');
      runner = null;
      return;
    }
    // 見本どおりに送れた → ほかの手紙でも確かめる
    clearMarks();
    bubble('できた！');
    const st = runner.st;
    runner = null;
    setStatus('見本どおり送れました。ほかの手紙でも確かめています…', 'ok');
    await sleep(500);
    if (my !== runId) return;
    verify(st.steps);
  }

  async function runAll() {
    if (running) return;
    const my = ++runId;
    if (!runner && !newRunner()) return;
    running = true;
    updateRunButtons();
    setStatus('実行中…');
    while (my === runId) {
      const ev = runner.next();
      if (!ev) break;
      if (ev.kind === 'win' || ev.kind === 'error') { await finish(ev, my); return; }
      await animate(ev, my);
      if (speedF() < 0.1 && runner && runner.st.steps % 8) continue;
      await sleep(0);
    }
  }

  async function stepOnce() {
    if (running) { runId++; running = false; updateRunButtons(); setStatus('一時停止。「1つ進める」でつづきを動かせます。'); return; }
    const my = ++runId;
    if (!runner && !newRunner()) return;
    for (;;) {
      const ev = runner.next();
      if (!ev) return;
      if (ev.kind === 'win' || ev.kind === 'error') { await finish(ev, my); return; }
      await animate(ev, my);
      if (ev.kind !== 'loop') break;
    }
    setStatus('1つずつ実行中。旗で最後まで動かせます。');
  }

  // ほかのランダムな手紙でも正しく動くか
  function verify(steps) {
    const json = wsJSON();
    for (let i = 0; i < 12; i++) {
      const c = E.genCase(stage);
      const r = E.runFast(stage, json, c.inbox, c.tiles);
      if (r.status !== 'win') {
        const keys = c.tiles
          ? `<p>このときの変数：<b>${stage.vars.filter((v) => v.tile !== undefined).map((v) => `${esc(v.name)} = ${esc(fmt(c.tiles[v.tile]))}`).join('、')}</b></p>` : '';
        openModal(`
          <h2>おしい！</h2>
          <p>見本の手紙ではうまくいったけど、<b>別の手紙</b>だと失敗しました。</p>
          <div class="res-row">ためした手紙：<b>${c.inbox.map((v) => esc(fmt(v))).join(' ')}</b></div>
          <div class="res-row">正しい答え：<b>${r.expected.map((v) => esc(fmt(v))).join(' ')}</b></div>
          <div class="res-row">きみの答え：<b>${r.outbox.map((v) => esc(fmt(v))).join(' ') || '（なし）'}</b></div>
          ${keys}
          <p class="err-msg">${esc(r.message)}</p>
          <div class="modal-foot"><button class="btn primary" data-close>直してみる</button></div>`);
        setStatus('別の手紙では失敗しました。', 'err');
        return;
      }
    }
    const blocks = blockCount();
    const prev = save.cleared[stage.id];
    const firstClear = !prev;
    save.cleared[stage.id] = {
      blocks: prev ? Math.min(prev.blocks, blocks) : blocks,
      steps: prev ? Math.min(prev.steps, steps) : steps,
    };
    persist();
    renderStars();
    setStatus('クリア！', 'ok');
    const g = stage.goal;
    const star = (ok) => `<span class="star ${ok ? 'on' : ''}">★</span>`;
    const next = STAGES[cur + 1];
    openModal(`
      <div class="clear-head">${star(true)}${star(blocks <= g.blocks)}${star(steps <= g.steps)}</div>
      <h2>おしごと完了！</h2>
      <div class="res-grid">
        <div>ブロック数 <b>${blocks}</b> <small>目標 ${g.blocks} ${blocks <= g.blocks ? '達成' : ''}</small></div>
        <div>手数 <b>${steps}</b> <small>目標 ${g.steps} ${steps <= g.steps ? '達成' : ''}</small></div>
      </div>
      ${blocks > g.blocks || steps > g.steps ? '<p class="hint">目標の数より少なくできるかな？ ★が3つになるまで工夫してみよう。</p>' : ''}
      <div class="note"><h3>暗号ノート：${stage.note.title}</h3><p>${stage.note.body}</p></div>
      ${firstClear ? '<p class="small">このノートは上の「暗号ノート」からいつでも読めます。</p>' : ''}
      <div class="modal-foot">
        <button class="btn" data-close>もう少しここで遊ぶ</button>
        ${next ? '<button class="btn primary" id="go-next">次のステージへ</button>' : '<button class="btn primary" id="go-list">ステージ一覧へ</button>'}
      </div>`, (m) => {
      const n = m.querySelector('#go-next');
      if (n) n.onclick = () => { closeModal(); startStage(cur + 1); };
      const l = m.querySelector('#go-list');
      if (l) l.onclick = () => { closeModal(); showSelect(); };
    });
  }

  // ───── 画面の部品 ─────
  function openModal(html, bind) {
    const m = $('#modal');
    m.innerHTML = html;
    m.querySelectorAll('[data-close]').forEach((b) => { b.onclick = closeModal; });
    $('#modal-bg').classList.add('show');
    if (bind) bind(m);
    const f = m.querySelector('.btn.primary') || m.querySelector('button');
    if (f) f.focus();
  }
  function closeModal() { $('#modal-bg').classList.remove('show'); }
  $('#modal-bg').addEventListener('click', (e) => { if (e.target.id === 'modal-bg') closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#modal-bg').classList.contains('show')) closeModal();
      else if ($('#select').classList.contains('show') && save.last) hideSelect();
    }
  });

  function speaker() { return ART.speakers[stage.speaker] || ART.speakers.kyoku; }

  function showIntro() {
    const sp = speaker();
    openModal(`
      <div class="intro-head"><div class="face">${sp.svg}</div><div><small>${esc(CHAPTERS[stage.chapter])}　ステージ ${cur + 1}</small><h2>${esc(stage.title)}</h2><span class="who">${esc(sp.name)}</span></div></div>
      <div class="intro-body">${stage.intro}</div>
      <div class="intro-goal">目標：ブロック ${stage.goal.blocks}個以下・手数 ${stage.goal.steps}以下で ★★★</div>
      <div class="modal-foot"><button class="btn primary" data-close>はじめる</button></div>`);
  }

  function showHelp() {
    openModal(`
      <h2>遊び方</h2>
      <ol class="howto">
        <li>左の<b>カテゴリ</b>（イベント・郵便・制御…）をクリックすると、ブロックが出てきます。</li>
        <li>ブロックをコードエリアへドラッグして、<b>「🏳 が押されたとき」の下にくっつけ</b>ます。丸い穴には値のブロックを、六角形の穴には条件のブロックをはめこみます。</li>
        <li>舞台の上の<b>緑の旗</b>で実行。「1つ進める」で1ブロックずつ動かせます。赤いボタンで止まります。</li>
        <li>届いた手紙を読んで、お手本どおりに送る手紙へ書けたらクリア。<b>ほかのランダムな手紙でも</b>正しく動くか自動で確かめます。</li>
        <li>ブロック数と手数が目標以下なら ★ がもらえます。</li>
      </ol>
      <h3>ルール</h3>
      <ul class="howto">
        <li>もう読むものがないときに「届いた手紙から1つ読む」と、そこで仕事おわりです。</li>
        <li>文字のステージ（A〜Z）では、＋ と − が 26 でひとまわりします（Z の次は A）。</li>
        <li>白い丸の数字はブロック数に数えません。いらないブロックは左のブロック置き場へドラッグすると消せます。</li>
        <li>ブロックを右クリック（長押し）すると、複製や削除ができます。</li>
      </ul>
      <div class="modal-foot"><button class="btn primary" data-close>わかった</button></div>`);
  }

  function showNotes() {
    const got = STAGES.filter((s) => save.cleared[s.id]);
    openModal(`
      <h2>暗号ノート</h2>
      ${got.length ? got.map((s) => `<div class="note"><h3>${esc(s.note.title)} <small>（${esc(s.title)}）</small></h3><p>${s.note.body}</p></div>`).join('') : '<p>ステージをクリアすると、ここに暗号の知識がたまっていきます。</p>'}
      <div class="modal-foot"><button class="btn primary" data-close>閉じる</button></div>`);
  }

  function unlocked(i) {
    return save.unlockAll || i === 0 || !!save.cleared[STAGES[i - 1].id] || !!save.cleared[STAGES[i].id];
  }

  function starsOf(s) {
    const c = save.cleared[s.id];
    if (!c) return [false, false, false];
    return [true, c.blocks <= s.goal.blocks, c.steps <= s.goal.steps];
  }

  function renderSelect() {
    const html = [1, 2].map((ch) => `
      <h2 class="chap">${esc(CHAPTERS[ch])}</h2>
      <div class="cards">${STAGES.map((s, i) => ({ s, i })).filter((x) => x.s.chapter === ch).map(({ s, i }) => {
        const open = unlocked(i);
        const st = starsOf(s);
        return `<button class="card ${open ? '' : 'locked'} ${save.cleared[s.id] ? 'done' : ''}" data-i="${i}" ${open ? '' : 'disabled'}>
          <span class="num">${i + 1}</span><span class="t">${esc(s.title)}</span>
          <span class="st">${st.map((on) => `<i class="${on ? 'on' : ''}">★</i>`).join('')}</span></button>`;
      }).join('')}</div>`).join('');
    $('#chapters').innerHTML = html;
    $('#chapters').querySelectorAll('.card').forEach((b) => { b.onclick = () => { hideSelect(); startStage(+b.dataset.i); }; });
    $('#chk-unlock').checked = !!save.unlockAll;
  }
  function showSelect() { renderSelect(); $('#select').classList.add('show'); }
  function hideSelect() { $('#select').classList.remove('show'); }

  function renderStars() {
    const st = starsOf(stage);
    $('#stat-stars').innerHTML = st.map((on) => `<span class="star ${on ? 'on' : ''}">★</span>`).join('');
  }

  function renderSample() {
    const exp = stage.solve(stage.inbox, E.baseTiles(stage));
    $('#sample').innerHTML = `
      <div class="srow"><span>届いた</span><div>${stage.inbox.map((v) => itemHTML(v, stage.mode, 'tiny')).join('')}</div></div>
      <div class="srow"><span>お手本</span><div>${exp.map((v) => itemHTML(v, stage.mode, 'tiny goal')).join('')}</div></div>`;
  }

  function startStage(i, quiet) {
    stopRun(true);
    cur = i;
    stage = STAGES[i];
    save.last = stage.id;
    persist();
    HB.ctx.vars = stage.vars.map((v) => v.name);
    ws.updateToolbox(toolboxFor(stage));
    loadWorkspace();
    $('#mb-title').textContent = `ステージ ${i + 1}　${stage.title}`;
    $('#lvl-name').textContent = `${i + 1}. ${stage.title}`;
    $('#mission-who').innerHTML = speaker().svg;
    $('#goal-blocks').textContent = `目標 ${stage.goal.blocks}`;
    $('#goal-steps').textContent = `目標 ${stage.goal.steps}`;
    $('#stat-steps').textContent = '–';
    $('#st-window').classList.toggle('eve', stage.speaker === 'eve');
    renderSample();
    renderStars();
    resetStageView();
    setStatus('');
    if (!quiet && !save.seen[stage.id]) {
      save.seen[stage.id] = true;
      persist();
      showIntro();
    }
    snapshot();
  }

  // ───── ボタン ─────
  $('#btn-run').onclick = () => { if (running) return; runner = null; runAll(); };
  $('#btn-stop').onclick = () => stopRun(false);
  $('#btn-step').onclick = () => stepOnce();
  $('#btn-select').onclick = showSelect;
  $('#btn-close-select').onclick = hideSelect;
  $('#btn-intro').onclick = showIntro;
  $('#btn-notes').onclick = showNotes;
  $('#btn-help').onclick = showHelp;
  $('#chk-unlock').onchange = (e) => { save.unlockAll = e.target.checked; persist(); renderSelect(); };
  $('#btn-reset-save').onclick = () => {
    openModal(`<h2>記録を消しますか？</h2><p>クリアの記録と、すべてのステージのブロックが消えます。元にはもどせません。</p>
      <div class="modal-foot"><button class="btn" data-close>やめる</button><button class="btn danger" id="do-reset">消す</button></div>`, (m) => {
      m.querySelector('#do-reset').onclick = () => {
        save.cleared = {}; save.ws = {}; save.seen = {}; save.unlockAll = false; save.last = null;
        persist();
        closeModal();
        startStage(0);
        showSelect();
      };
    });
  };

  // 新しい版に入れかわっても、開いていたステージにもどる
  function snapshot() {
    try { window.claude && window.claude.hot && window.claude.hot.snapshot(() => ({ id: stage.id })); } catch (e) { /* なくてもよい */ }
  }

  function start(data) {
    const want = (data && data.id) || save.last;
    const i = STAGES.findIndex((s) => s.id === want);
    startStage(i >= 0 ? i : 0, i < 0);
    if (i < 0) showSelect(); // はじめての人はステージ一覧から
    fitStage();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
