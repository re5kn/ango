// 画面・エディタ・アニメーション
(function () {
  const LEVELS = window.CRYPTO_LEVELS;
  const { OPS, createState, step, runFast, programSize, genCase } = window.CRYPTO_VM;
  const ART = window.CRYPTO_ART;
  const { THEMES, DEFAULT, tileHalf, words } = window.CRYPTO_THEMES;
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ───── 保存 ─────
  const SAVE_KEY = 'himitsu-post-v1';
  let save = { cleared: {}, programs: {}, unlockAll: false, seenIntro: {} };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* 壊れていたら無視 */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };

  // ───── 見た目（テーマ） ─────
  const themeId = () => (Object.hasOwn(THEMES, save.theme) ? save.theme : DEFAULT);
  const theme = () => THEMES[themeId()];
  const say = (text) => words(themeId(), text);
  const opName = (op) => (theme().ops[op] || OPS[op]).name;
  const opHelp = (op) => say((theme().ops[op] || OPS[op]).help);

  // ───── 値の表示 ─────
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function fmtFor(mode) {
    return (v) => (mode === 'letter' && v >= 0 && v < 26 ? LETTERS[v] : String(v));
  }
  function itemHTML(v, mode, extra) {
    let main = String(v);
    let sub = '';
    if (mode === 'letter' && v >= 0 && v < 26) { main = LETTERS[v]; sub = String(v); }
    else if (mode === 'bin' && v >= 0 && v < 16) { sub = v.toString(2).padStart(4, '0'); }
    return `<div class="item ${extra || ''}"><b>${esc(main)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  }

  // ───── 部屋の座標 ─────
  const ROOM_W = 760;
  const MANY = 6; // これより多いタイルは小さく並べる
  const tileCenter = (i, n) => theme().tile(i, n);
  const posInbox = (i) => theme().standIn(theme().cellIn(i));
  const posOutbox = (i) => theme().standOut(theme().cellOut(i));
  const posTile = (i, n) => { const c = tileCenter(i, n); return { x: c.x - 32, y: c.y - (n > MANY ? 30 : 42) - 82 }; };

  // ───── 状態 ─────
  let level = null;
  let levelIdx = 0;
  let program = [];
  let st = null;
  let running = false;
  let busy = false;
  let workerPos = { x: 0, y: 0 };

  const speedMs = () => [900, 520, 280, 120, 0][+$('#speed').value - 1];

  // ───── ステージ選択画面 ─────
  const CHAPTERS = {
    1: { name: '第1章　共通鍵暗号', desc: '送る人と受け取る人が「同じ鍵」を使う暗号。シーザー暗号・転置・換字・アフィン暗号から、XOR、ワンタイムパッド、ストリーム暗号、CBCモードまで。' },
    2: { name: '第2章　公開鍵暗号', desc: '「公開鍵」と「秘密鍵」の2つを使う暗号。べき乗のあまり、RSA、ハッシュ関数、デジタル署名、鍵交換をミニサイズの数で体験。' },
  };
  // 前のステージをクリア済み、またはそれより先のどれかをクリア済みなら開く（ステージ追加前の記録も生かす）
  const isUnlocked = (i) => save.unlockAll || i === 0 || LEVELS.slice(i - 1).some((lv) => save.cleared[lv.id]);

  function renderSelect() {
    $('#chk-unlock').checked = !!save.unlockAll;
    const box = $('#chapters');
    box.innerHTML = '';
    for (const ch of [1, 2]) {
      const sec = document.createElement('div');
      sec.className = 'chapter';
      sec.innerHTML = `<h2>${CHAPTERS[ch].name}</h2><p>${CHAPTERS[ch].desc}</p><div class="cards"></div>`;
      const cards = sec.querySelector('.cards');
      LEVELS.forEach((lv, i) => {
        if (lv.chapter !== ch) return;
        const c = save.cleared[lv.id];
        const btn = document.createElement('button');
        const locked = !isUnlocked(i);
        btn.className = 'card' + (c ? ' cleared' : '') + (locked ? ' locked' : '');
        let stars = '';
        if (c) {
          stars = `<span class="stars">クリア！ 命令 ${c.size}${c.size <= lv.goal.size ? '★' : ''}　手数 ${c.steps}${c.steps <= lv.goal.steps ? '★' : ''}</span>`;
        } else if (locked) {
          stars = '<span class="stars">🔒 前のステージをクリアしよう</span>';
        }
        btn.innerHTML = `<span class="num">${i + 1}</span>${esc(lv.title)}${stars}`;
        btn.addEventListener('click', () => { if (!locked) startLevel(i); });
        cards.appendChild(btn);
      });
      box.appendChild(sec);
    }
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    if (id === 'game') fitRoom();
  }

  // ───── モーダル ─────
  function openModal(html, onBind) {
    $('#modal').innerHTML = html;
    $('#modal-bg').classList.add('show');
    if (onBind) onBind($('#modal'));
  }
  function closeModal() { $('#modal-bg').classList.remove('show'); }

  function showIntro() {
    const sp = ART.speakers[level.speaker];
    openModal(`
      <h2>ステージ${levelIdx + 1}　${esc(level.title)}</h2>
      <div class="speech"><div class="who">${sp.svg}<br>${sp.name}</div><div class="body">${say(level.intro)}</div></div>
      <div class="btns"><button class="btn primary" data-close>はじめる</button></div>`,
    (m) => m.querySelector('[data-close]').addEventListener('click', closeModal));
  }

  function showHelp() {
    const list = Object.entries(OPS).map(([k, o]) =>
      `<dt><span class="op-chip ${o.cat}">${opName(k)}</span></dt><dd>${opHelp(k)}</dd>`).join('');
    openModal(`
      <h2>命令の説明</h2>
      <p>${theme().hold || '局員コロは<b>手に1つだけ</b>物を持てます。床のタイルにはメモを置いておけます。'}プログラムは上から順に実行され、ジャンプで行き先を変えられます。</p>
      <dl class="help-list">${list}</dl>
      <p style="font-size:14px">プログラムの行はドラッグで並べかえ、×またはパネルの外にドラッグで削除できます。</p>
      <div class="btns"><button class="btn primary" data-close>とじる</button></div>`,
    (m) => m.querySelector('[data-close]').addEventListener('click', closeModal));
  }

  function showNotes() {
    const notes = LEVELS.map((lv, i) => {
      if (save.cleared[lv.id]) return `<div class="note"><h3>${i + 1}. ${lv.note.title}</h3>${lv.note.body}</div>`;
      return `<div class="note locked-note"><h3>${i + 1}. ？？？</h3>ステージ${i + 1}「${esc(lv.title)}」をクリアすると読めます。</div>`;
    }).join('');
    openModal(`
      <h2>📒 暗号ノート</h2>
      <table class="cmp">
        <tr><th></th><th>共通鍵暗号</th><th>公開鍵暗号</th></tr>
        <tr><th>鍵</th><td>暗号化も復号も<b>同じ鍵</b></td><td>暗号化は<b>公開鍵</b>、復号は<b>秘密鍵</b></td></tr>
        <tr><th>速さ</th><td>速い</td><td>遅い（大きな数の計算）</td></tr>
        <tr><th>弱点</th><td>鍵を安全に届けるのがむずかしい（鍵配送問題）・相手の数だけ鍵が必要</td><td>計算が重い・公開鍵が本当に本人のものか確かめる必要がある</td></tr>
        <tr><th>例</th><td>シーザー暗号、XOR、AES</td><td>RSA、楕円曲線暗号</td></tr>
      </table>
      <p style="font-size:14px">実際のインターネット（HTTPS）では、公開鍵暗号や鍵交換で<b>共通鍵を安全に共有</b>し、本文は速い共通鍵暗号で送る<b>ハイブリッド方式</b>が使われています。</p>
      ${notes}
      <div class="btns"><button class="btn primary" data-close>とじる</button></div>`,
    (m) => m.querySelector('[data-close]').addEventListener('click', closeModal));
  }

  // ───── ゲーム開始 ─────
  function startLevel(i) {
    levelIdx = i;
    level = LEVELS[i];
    program = (save.programs[level.id] || []).map((p) => ({ ...p }));
    $('#lvl-chapter').textContent = CHAPTERS[level.chapter].name.replace('　', ' ');
    $('#lvl-name').textContent = `${i + 1}. ${level.title}`;
    $('#lvl-goal').innerHTML = `目標：命令数 <b>${level.goal.size}</b> 以下 ／ 手数 <b>${level.goal.steps}</b> 以下`;
    $('#worker-svg').innerHTML = ART.worker();
    buildTiles();
    buildKeys();
    renderPalette();
    renderProgram();
    showScreen('game');
    resetRun(true);
    showIntro();
  }

  // ───── 部屋の描画 ─────
  function buildTiles() {
    const box = $('#tiles');
    box.innerHTML = '';
    level.tiles.forEach((t, i) => {
      const c = tileCenter(i, level.tiles.length);
      const d = document.createElement('div');
      const small = level.tiles.length > MANY;
      d.className = 'tile' + (small ? ' small' : '');
      d.id = 'tile-' + i;
      const half = tileHalf(themeId(), level.tiles.length);
      d.style.left = c.x - half.w + 'px';
      d.style.top = c.y - half.h + 'px';
      d.innerHTML = `<span class="tnum">${i}</span><div class="tval"></div><span class="tname">${esc(t.name || '')}</span>`;
      box.appendChild(d);
    });
  }

  // タイプライターのキーボード。文字のステージは A〜Z、数のステージは 0〜9
  function buildKeys() {
    const rows = level.mode === 'letter' ? ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] : ['01234', '56789'];
    const box = $('#keys');
    box.className = 'keys' + (level.mode === 'letter' ? '' : ' digits') + (level.tiles.length > MANY ? ' low' : '');
    box.innerHTML = rows.map((r) => `<div>${[...r].map((k) => `<span data-key="${k}">${k}</span>`).join('')}</div>`).join('');
  }

  // 次に打つマスが印字位置に来るように紙を送る
  function movePaper() {
    if (!theme().machine) return;
    const p = theme().paper(Math.min(st.outbox.length, st.expected.length - 1));
    const room = $('#room');
    room.style.setProperty('--dx', p.x + 'px');
    room.style.setProperty('--dy', p.y + 'px');
    room.style.setProperty('--feed', Math.min(speedMs() * 0.5, 260) + 'ms');
  }

  function renderRoom() {
    const mode = level.mode;
    const cell = (c, v, cls) => `<div class="cell ${cls}" style="left:${c.x}px;top:${c.y}px">${itemHTML(v, mode)}<i class="holes">${
      [...Math.abs(v).toString(2).padStart(7, '0')].map((b) => `<u class="${b === '1' ? 'on' : ''}"></u>`).join('')}</i></div>`;
    // 読み終わった文字は消さずに薄くして残す
    const read = level.inbox.length - st.inbox.length;
    $('#inbox').innerHTML = level.inbox.map((v, i) => cell(theme().cellIn(i), v, i < read ? 'read' : i === read ? 'next' : '')).join('');
    const done = st.outbox.length;
    $('#outbox').innerHTML = st.expected.map((v, i) =>
      cell(theme().cellOut(i), i < done ? st.outbox[i] : v, i >= done ? 'ghost' : i === done - 1 ? 'done pop' : 'done')).join('');
    st.tiles.forEach((v, i) => {
      const el = document.querySelector(`#tile-${i} .tval`);
      if (el) el.innerHTML = v === null ? '' : itemHTML(v, mode);
    });
    $('#hand').innerHTML = st.hand === null ? '' : itemHTML(st.hand, mode);
    movePaper();
    $('#prog-size').textContent = `命令数 ${programSize(program)}`;
    setStatus();
  }

  function setStatus(msg, cls) {
    const s = $('#status');
    s.className = 'status ' + (cls || '');
    s.textContent = msg || `手数 ${st.steps}　｜　${theme().words.count} ${st.outbox.length} / ${st.expected.length}`;
  }

  function placeWorker(p, ms) {
    const w = $('#worker');
    w.style.transitionDuration = (ms || 0) + 'ms';
    w.style.left = p.x + 'px';
    w.style.top = p.y + 'px';
    workerPos = { ...p };
  }

  async function walkTo(p) {
    const base = speedMs();
    if (!base) { placeWorker(p, 0); return; }
    const dist = Math.hypot(p.x - workerPos.x, p.y - workerPos.y);
    if (dist < 2) return;
    const ms = Math.max(120, base * Math.min(1.6, dist / 300));
    $('#worker').classList.add('walking');
    placeWorker(p, ms);
    await sleep(ms);
    $('#worker').classList.remove('walking');
  }

  function bubble(msg, isErr) {
    const b = $('#bubble');
    if (!msg) { b.className = 'bubble'; return; }
    b.textContent = msg;
    b.className = 'bubble show' + (isErr ? ' err' : '');
    // 部屋のはしでも吹き出しが切れないように位置を調整
    const left = Math.min(Math.max(-workerPos.x + 8, -83), ROOM_W - 8 - 230 - workerPos.x);
    b.style.left = left + 'px';
    b.style.setProperty('--arrow', 32 - left - 8 + 'px');
    if (workerPos.y < 120) b.classList.add('below');
  }

  function highlightLine(line, cls) {
    const items = $('#program').querySelectorAll('li[data-idx]');
    items.forEach((li) => li.classList.remove('current', 'errline'));
    if (line === undefined || line === null) return;
    const li = $('#program').querySelector(`li[data-idx="${line}"]`);
    if (li) {
      li.classList.add(cls || 'current');
      li.scrollIntoView({ block: 'nearest' });
    }
  }

  // ───── タイプライターの動き ─────
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SLOT = { x: 380, y: 328 }; // 「手もと」の中央

  // 値を from から to へ動かす
  async function fly(v, from, to, ms) {
    if (calm.matches) { await sleep(ms); return; }
    const d = document.createElement('div');
    d.className = 'fly';
    d.innerHTML = itemHTML(v, level.mode);
    $('#room').appendChild(d);
    const at = (p) => ({ transform: `translate(${p.x - 28}px, ${p.y - 26}px)` });
    d.animate([at(from), at(to)], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    await sleep(ms);
    d.remove();
  }

  // キーを押し、活字の棒が紙をたたく
  async function strike(v, ms) {
    const chars = [...fmtFor(level.mode)(v)];
    const keys = chars.map((c) => document.querySelector(`#keys [data-key="${c}"]`)).filter(Boolean);
    keys.forEach((k) => k.classList.add('down'));
    if (!calm.matches) {
      $('#typebar').animate([
        { transform: 'rotate(-75deg)', opacity: 1 },
        { transform: 'rotate(0deg)', opacity: 1, offset: 0.6, easing: 'ease-out' },
        { transform: 'rotate(-75deg)', opacity: 1 },
      ], { duration: ms, easing: 'ease-in' });
    }
    await sleep(ms * 0.6);
    setTimeout(() => keys.forEach((k) => k.classList.remove('down')), ms * 0.4);
  }

  async function animateMachine(act) {
    const base = speedMs();
    if (!base) return;
    const ms = Math.max(90, base * 0.6);
    if (act.kind === 'inbox') {
      await fly(act.value, theme().cellIn(level.inbox.length - st.inbox.length - 1), SLOT, ms);
    } else if (act.kind === 'outbox') {
      if (level.id === 'deliver' || level.id === 'caesar') peekEve();
      await strike(act.value, ms);
    } else if (act.kind === 'tile') {
      const c = tileCenter(act.tile, level.tiles.length);
      const t = $('#tile-' + act.tile);
      t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash');
      if (act.action === 'put') await fly(act.value, SLOT, c, ms);
      else await fly(st.tiles[act.tile], c, SLOT, ms);
    } else if (act.wrongValue !== undefined) {
      await strike(act.wrongValue, ms);
    }
    renderRoom();
    await sleep(base * 0.45);
  }

  async function animate(act) {
    if (!act) return;
    if (theme().machine) { await animateMachine(act); return; }
    const base = speedMs();
    switch (act.kind) {
      case 'inbox': // 取ったあとなので、残りの数から読んだ場所をもとめる
      case 'inbox-empty':
        await walkTo(posInbox(level.inbox.length - st.inbox.length - 1));
        break;
      case 'outbox':
        await walkTo(posOutbox(st.outbox.length - 1));
        if (level.id === 'deliver' || level.id === 'caesar') peekEve();
        break;
      case 'tile': {
        await walkTo(posTile(act.tile, level.tiles.length));
        const t = $('#tile-' + act.tile);
        if (t && base) { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }
        break;
      }
      case 'error':
        if (act.wrongValue !== undefined) await walkTo(posOutbox(Math.min(st.outbox.length, st.expected.length - 1)));
        break;
      default:
        break;
    }
    if (base) await sleep(base * 0.35);
  }

  let eveTimer = 0;
  function peekEve() {
    const w = $('#eve-window');
    w.classList.add('peek');
    clearTimeout(eveTimer);
    eveTimer = setTimeout(() => w.classList.remove('peek'), 900);
  }

  // ───── 実行制御 ─────
  async function resetRun(instant) {
    running = false;
    while (busy) await sleep(15);
    st = createState(level, level.inbox);
    bubble('');
    highlightLine(null);
    placeWorker(theme().idle, 0);
    renderRoom();
    updateRunButton();
    if (!instant) setStatus();
  }

  async function doStep() {
    if (busy || !st || st.status !== 'run') return;
    busy = true;
    bubble('');
    const act = step(st, program, fmtFor(level.mode));
    if (act && act.line !== undefined) highlightLine(act.line);
    await animate(act);
    renderRoom();
    busy = false;
    if (st.status === 'error') {
      running = false;
      updateRunButton();
      if (act && act.line !== undefined) highlightLine(act.line, 'errline');
      bubble(say(st.message), true);
      setStatus('エラー：' + say(st.message), 'err');
    } else if (st.status === 'win') {
      running = false;
      updateRunButton();
      highlightLine(null);
      onVisibleWin();
    }
  }

  async function runLoop() {
    if (running) { running = false; updateRunButton(); return; }
    if (!st || st.status !== 'run') await resetRun(true);
    if (program.length === 0) { setStatus('命令ブロックを並べてから実行しよう', 'err'); return; }
    running = true;
    updateRunButton();
    while (running && st.status === 'run') {
      await doStep();
      if (!speedMs()) await sleep(8);
    }
    running = false;
    updateRunButton();
  }

  function updateRunButton() {
    $('#btn-run').textContent = running ? '⏸ 一時停止' : '▶ 実行';
  }

  // 見えている荷物で成功 → ほかのランダムな荷物でも確かめる
  function onVisibleWin() {
    const fmt = fmtFor(level.mode);
    for (let t = 0; t < 12; t++) {
      const { inbox, tiles } = genCase(level);
      const r = runFast(level, program, inbox, fmt, tiles);
      const tileNote = tiles
        ? `<div class="result-row"><div>床タイル：<b>${tiles.map((v, i) => `${i}番=${v === null ? '空' : fmt(v)}`).join('、')}</b></div></div>`
        : '';
      if (r.status !== 'win') {
        setStatus(say('別の荷物では失敗…'), 'err');
        openModal(say(`
          <h2>おしい！ 別の荷物ではうまくいきません</h2>
          <p>この荷物ではうまくいきましたが、ほかの荷物でもためしたところ失敗しました。どんな荷物でも動くプログラムにしよう。</p>
          <div class="result-row"><div>ためした荷物：<b>${inbox.map(fmt).join(' ')}</b></div></div>
          ${tileNote}
          <div class="result-row"><div>正しい答え：<b>${r.expected.map(fmt).join(' ')}</b></div></div>
          <p>⚠ ${esc(r.message)}</p>
          <div class="btns"><button class="btn primary" data-close>プログラムを直す</button></div>`),
        (m) => m.querySelector('[data-close]').addEventListener('click', closeModal));
        return;
      }
    }
    const size = programSize(program);
    const steps = st.steps;
    const prev = save.cleared[level.id];
    save.cleared[level.id] = {
      size: prev ? Math.min(prev.size, size) : size,
      steps: prev ? Math.min(prev.steps, steps) : steps,
    };
    persist();
    setStatus(`配達完了！ 手数 ${steps}`, 'ok');
    bubble('できた！');
    const g = level.goal;
    const hasNext = levelIdx + 1 < LEVELS.length;
    openModal(`
      <h2>🎉 配達完了！</h2>
      <div class="result-row">
        <div class="${size <= g.size ? 'got' : ''}">命令数 <b>${size}</b>（目標 ${g.size}）${size <= g.size ? ' ★達成' : ''}</div>
        <div class="${steps <= g.steps ? 'got' : ''}">手数 <b>${steps}</b>（目標 ${g.steps}）${steps <= g.steps ? ' ★達成' : ''}</div>
      </div>
      <div class="note"><h3>📒 わかったこと：${level.note.title}</h3>${level.note.body}</div>
      ${!hasNext ? '<p><b>全ステージクリア！</b> きみはもう暗号のプロだ。暗号ノートで学んだことをふりかえろう。</p>' : ''}
      <div class="btns">
        <button class="btn" data-act="stay">もっと短くする</button>
        <button class="btn" data-act="select">ステージ選択</button>
        ${hasNext ? '<button class="btn primary" data-act="next">次のステージへ →</button>' : '<button class="btn primary" data-act="notes">暗号ノートを見る</button>'}
      </div>`,
    (m) => {
      m.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        closeModal();
        const a = b.dataset.act;
        if (a === 'next') startLevel(levelIdx + 1);
        else if (a === 'select') { renderSelect(); showScreen('select'); }
        else if (a === 'notes') { renderSelect(); showScreen('select'); showNotes(); }
        else resetRun();
      }));
    });
  }

  // ───── プログラムエディタ ─────
  const LABEL_COLORS = ['#f0b54a', '#5fd0c0', '#f07a9a', '#9ad05f', '#6fa8f0', '#d08af0'];
  const labelColor = (name) => LABEL_COLORS[(String(name).charCodeAt(0) - 97 + 60) % LABEL_COLORS.length];

  function newInstr(op) {
    const meta = OPS[op];
    if (meta.arg === 'tile') return { op, arg: level.tiles.length ? 0 : null };
    if (meta.arg === 'name') {
      const used = new Set(program.filter((p) => p.op === 'LABEL').map((p) => p.arg));
      const name = [...'abcdefghijklmnopqrstuvwxyz'].find((c) => !used.has(c)) || 'z';
      return { op, arg: name };
    }
    if (meta.arg === 'label') {
      const labels = program.filter((p) => p.op === 'LABEL');
      return { op, arg: labels.length ? labels[labels.length - 1].arg : null };
    }
    return { op, arg: null };
  }

  function programChanged() {
    save.programs[level.id] = program;
    persist();
    renderProgram();
    resetRun();
  }

  function renderPalette() {
    const pal = $('#palette');
    pal.innerHTML = '';
    for (const op of level.ops) {
      const o = OPS[op];
      const chip = document.createElement('span');
      chip.className = `op-chip ${o.cat}`;
      chip.textContent = opName(op);
      chip.title = opHelp(op);
      chip.draggable = true;
      chip.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'new:' + op); e.dataTransfer.effectAllowed = 'copyMove'; });
      chip.addEventListener('click', () => { program.push(newInstr(op)); programChanged(); });
      pal.appendChild(chip);
    }
  }

  function renderProgram() {
    const ol = $('#program');
    ol.innerHTML = '';
    if (program.length === 0) {
      ol.innerHTML = '<li class="empty">ここに命令ブロックをドラッグ（またはクリック）して並べよう</li>';
    }
    const labels = program.filter((p) => p.op === 'LABEL').map((p) => p.arg);
    program.forEach((ins, idx) => {
      const o = OPS[ins.op];
      const li = document.createElement('li');
      li.dataset.idx = idx;
      li.draggable = true;
      let argHTML = '';
      if (o.arg === 'tile') {
        argHTML = `<select data-k="arg">${level.tiles.map((t, i) =>
          `<option value="${i}" ${ins.arg === i ? 'selected' : ''}>${i}番 ${esc(t.name || '')}</option>`).join('')}</select>`;
      } else if (o.arg === 'label') {
        const opts = labels.map((n) => `<option value="${n}" ${ins.arg === n ? 'selected' : ''}>ラベル ${n}</option>`);
        if (!labels.includes(ins.arg)) opts.unshift(`<option value="" selected>（行き先なし）</option>`);
        argHTML = `<select data-k="arg">${opts.join('')}</select>`;
        if (labels.includes(ins.arg)) argHTML += `<span class="lbl-dot" style="background:${labelColor(ins.arg)}"></span>`;
      }
      if (ins.op === 'LABEL') {
        li.classList.add('is-label');
        li.innerHTML = `<span class="op-chip label" style="background:${labelColor(ins.arg)};color:#222">ラベル ${esc(ins.arg)}：</span>`;
      } else {
        li.innerHTML = `<span class="op-chip ${o.cat}">${opName(ins.op)}</span>${argHTML}`;
      }
      li.insertAdjacentHTML('beforeend', '<button class="del" title="削除">×</button>');
      li.querySelector('.del').addEventListener('click', () => { program.splice(idx, 1); programChanged(); });
      const sel = li.querySelector('select');
      if (sel) {
        sel.addEventListener('change', () => {
          ins.arg = o.arg === 'tile' ? +sel.value : (sel.value || null);
          programChanged();
        });
        sel.addEventListener('mousedown', (e) => e.stopPropagation());
      }
      li.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', 'move:' + idx);
        e.dataTransfer.effectAllowed = 'move';
        dragFrom = idx;
      });
      li.addEventListener('dragend', (e) => {
        if (dragFrom !== null && e.dataTransfer.dropEffect === 'none' && !overProgram) {
          program.splice(dragFrom, 1);
          programChanged();
        }
        dragFrom = null;
        clearDropMarks();
      });
      ol.appendChild(li);
    });
  }

  let dragFrom = null;
  let overProgram = false;
  function clearDropMarks() {
    $('#program').querySelectorAll('.drop-before,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    $('#program').classList.remove('dragover');
  }
  function dropIndex(e) {
    const lis = [...$('#program').querySelectorAll('li[data-idx]')];
    for (const li of lis) {
      const r = li.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) return { idx: +li.dataset.idx, li, before: true };
    }
    const last = lis[lis.length - 1];
    return { idx: program.length, li: last, before: false };
  }

  function bindEditor() {
    const ol = $('#program');
    ol.addEventListener('dragover', (e) => {
      e.preventDefault();
      overProgram = true;
      clearDropMarks();
      ol.classList.add('dragover');
      const d = dropIndex(e);
      if (d.li) d.li.classList.add(d.before ? 'drop-before' : 'drop-after');
    });
    ol.addEventListener('dragleave', (e) => {
      if (!ol.contains(e.relatedTarget)) { overProgram = false; clearDropMarks(); }
    });
    ol.addEventListener('drop', (e) => {
      e.preventDefault();
      const data = e.dataTransfer.getData('text/plain');
      const d = dropIndex(e);
      clearDropMarks();
      overProgram = false;
      if (data.startsWith('new:')) {
        const op = data.slice(4);
        if (!OPS[op]) return;
        program.splice(d.idx, 0, newInstr(op));
      } else if (data.startsWith('move:')) {
        const from = +data.slice(5);
        let to = d.idx;
        const [ins] = program.splice(from, 1);
        if (from < to) to--;
        program.splice(to, 0, ins);
        dragFrom = null;
      } else return;
      programChanged();
    });
    document.addEventListener('dragover', (e) => {
      if (!$('#program').contains(e.target)) { overProgram = false; if (dragFrom !== null) e.preventDefault(); }
    });
    document.addEventListener('drop', (e) => {
      if ($('#program').contains(e.target)) return;
      e.preventDefault();
      if (dragFrom !== null) {
        program.splice(dragFrom, 1);
        dragFrom = null;
        programChanged();
      }
    });
  }

  // ───── 画面サイズに合わせて部屋を縮める ─────
  function fitRoom() {
    const wrap = $('#room-wrap');
    let s;
    if (window.innerWidth <= 900) {
      // 縦並びのときは横幅に合わせ、部屋の高さぶんだけ場所をとる
      wrap.style.height = '';
      s = Math.min((wrap.clientWidth - 8) / 772, 1);
      wrap.style.height = Math.ceil(572 * s) + 'px';
    } else {
      wrap.style.height = '';
      s = Math.min(wrap.clientWidth / 772, wrap.clientHeight / 572, 1.25);
    }
    $('#room').style.transform = `scale(${Math.max(0.3, s)})`;
  }

  // ───── 見た目の切りかえ ─────
  function applyTheme() {
    $('#room').dataset.theme = themeId();
    $('#title-art').innerHTML = theme().machine ? ART.typewriter() : ART.worker();
    $('#lead-main').textContent = theme().lead || '命令ブロックを並べて局員「コロ」を動かし、手紙を暗号にして届けよう。';
    const w = theme().words;
    [$('#label-in').innerHTML, $('#label-out').innerHTML] = w.short || [w.in, w.out];
    document.querySelectorAll('.theme-select').forEach((s) => { s.value = themeId(); });
  }
  async function changeTheme(id) {
    save.theme = id;
    persist();
    running = false;
    while (busy) await sleep(15);
    applyTheme();
    if (!level) return;
    buildTiles();
    buildKeys();
    renderPalette();
    renderProgram();
    resetRun(true);
  }

  // ───── ボタン ─────
  function bind() {
    $('#btn-back').addEventListener('click', async () => { await resetRun(true); renderSelect(); showScreen('select'); });
    document.querySelectorAll('.theme-select').forEach((s) => {
      s.innerHTML = Object.entries(THEMES).map(([id, t]) => `<option value="${id}">${t.label}</option>`).join('');
      s.addEventListener('change', () => changeTheme(s.value));
    });
    $('#btn-intro').addEventListener('click', showIntro);
    $('#btn-help').addEventListener('click', showHelp);
    $('#btn-help-top').addEventListener('click', showHelp);
    $('#btn-notes').addEventListener('click', showNotes);
    $('#btn-reset').addEventListener('click', () => resetRun());
    $('#btn-step').addEventListener('click', async () => {
      running = false;
      updateRunButton();
      if (st.status !== 'run') await resetRun(true);
      doStep();
    });
    $('#btn-run').addEventListener('click', runLoop);
    $('#btn-clear').addEventListener('click', () => {
      if (!program.length) return;
      program = [];
      programChanged();
    });
    $('#chk-unlock').addEventListener('change', (e) => { save.unlockAll = e.target.checked; persist(); renderSelect(); });
    $('#btn-reset-save').addEventListener('click', () => {
      openModal(`<h2>記録を消しますか？</h2><p>クリア記録と、すべてのステージのプログラムが消えます。</p>
        <div class="btns"><button class="btn" data-no>やめる</button><button class="btn primary" data-yes>消す</button></div>`,
      (m) => {
        m.querySelector('[data-no]').addEventListener('click', closeModal);
        m.querySelector('[data-yes]').addEventListener('click', () => {
          save = { cleared: {}, programs: {}, unlockAll: false, seenIntro: {}, theme: save.theme };
          persist();
          closeModal();
          renderSelect();
        });
      });
    });
    $('#modal-bg').addEventListener('click', (e) => { if (e.target.id === 'modal-bg') closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
    window.addEventListener('resize', fitRoom);
    bindEditor();
  }

  $('#machine-svg').innerHTML = ART.machine;
  bind();
  applyTheme();
  renderSelect();
  // テスト用のフック
  window.__game = { startLevel, get program() { return program; }, set program(p) { program = p; programChanged(); }, get state() { return st; } };
})();
