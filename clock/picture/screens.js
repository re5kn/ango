// 切手づくりの画面の行き来：タイトル → ステージセレクト → 各ステージ、オプション
(function () {
  const APP = window.CLOCK_APP;
  const SOUND = window.CLOCK_SOUND;
  const STAGES = window.CLOCK_STAGES;
  const CHAPTERS = window.CLOCK_CHAPTERS;
  const KIND = { new: '練習', mix: '応用' };
  const { paths } = window.CLOCK_PICTURE;
  const $ = (s) => document.querySelector(s);
  const NAMES = ['home', 'select', 'options', 'play'];

  // ───── 切手の絵 ─────
  // ふちに、切り取り線の穴をならべた切手。穴は、うしろの色でぬる
  function stamp(w, h, art, extra = '') {
    const m = w / 9; // 白いふちの幅
    const [W, H] = [w + m * 2, h + m * 2];
    const holes = [];
    const line = (len, f) => { const n = Math.round(len / (w / 9)); for (let i = 0; i <= n; i++) holes.push(f((len * i) / n)); };
    line(W, (x) => [x, 0]); line(W, (x) => [x, H]); line(H, (y) => [0, y]); line(H, (y) => [W, y]);
    return `<svg class="paper" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="sheet-w" width="${W}" height="${H}"/>${holes.map(([x, y]) => `<circle class="hole" cx="${x}" cy="${y}" r="${w / 30}"/>`).join('')}<g transform="translate(${m} ${m})">${art}</g>${extra}</svg>`;
  }
  // タイトルの絵：海に沈む夕日。1行ずつ刷られて出てくる
  function sunset() {
    const [w, h, sea] = [28, 34, 23];
    const sky = STAGES.find((s) => s.id === 'sunset').pal;
    const pal = [...sky, '#fff1c4', '#3b2a5c', '#253a78', '#1b2c60', '#ffb35c']; // 16 太陽、17 山、18・19 海、20 光の道
    const color = (x, y) => {
      if (y >= sea) {
        const half = [4, 5, 3, 4, 2, 4, 1, 3, 2, 1, 2][y - sea];
        return Math.abs(x - 17.5) <= half + 0.5 && (y - sea) % 3 !== 2 ? 20 : (y + Math.floor(x / 5)) % 3 ? 18 : 19;
      }
      if (y >= sea - 8 + Math.abs(x - 6) * 0.9 || y >= sea - 3 + Math.abs(x - 26) * 0.7) return 17;
      if ((x - 17.5) ** 2 + (y - 17.5) ** 2 < 31) return 16;
      return Math.min(15, Math.floor((y / sea) * 16));
    };
    let art = '';
    for (let y = 0; y < h; y++) {
      const row = Array.from({ length: w }, (_, x) => color(x, y));
      // 行の間にすじが出ないように、次の行の下まで少しのばしておく
      art += `<g transform="translate(0 ${y}) scale(1 1.12)"><g class="row" style="animation-delay:${y * 45}ms">${paths({ w, pal }, row)}</g></g>`;
    }
    const wave = (y) => `M25 ${y}q1.5 -1.5 3 0t3 0t3 0t3 0`;
    const mark = `<g class="mark" transform="rotate(-14 20 34)"><circle cx="17" cy="35" r="7.4"/><circle cx="17" cy="35" r="5"/><path d="M12.2 33.8h9.6M12.2 36.2h9.6${wave(31)}${wave(34)}${wave(37)}"/></g>`;
    return stamp(w, h, art, mark);
  }
  $('#art').innerHTML = sunset();

  // ───── ステージセレクト ─────
  // まだ刷っていない切手は色をうすくする。目標の部品数で刷れたら★
  function album() {
    const card = (s) => {
      const i = STAGES.indexOf(s);
      const b = APP.best(s);
      const star = b <= s.goal;
      const state = b === undefined ? 'まだ' : star ? `★ ${b}個` : `${b}個`;
      const say = b === undefined ? 'まだ刷っていない' : `印刷ずみ 部品${b}個${star ? ' 目標達成' : ` 目標${s.goal}個`}`;
      return `<button data-i="${i}" class="${b === undefined ? 'todo' : 'done'}" aria-label="${i + 1}. ${s.title}、${KIND[s.kind]}、${say}">${stamp(s.w, s.inbox.length / s.w, paths(s, s.solve(s.inbox)))}<b><i>${i + 1}</i>${s.title}</b><span><em>${KIND[s.kind]}</em>${state}</span></button>`;
    };
    $('#album').innerHTML = CHAPTERS.map((ch) => `<h2>${ch.name}</h2><div class="album">${ch.stages.map(card).join('')}</div>`).join('');
    $('#stars').textContent = `★ ${STAGES.filter((s) => APP.best(s) <= s.goal).length} / ${STAGES.length}`;
  }
  $('#album').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b) { APP.open(+b.dataset.i); show('play'); }
  });

  // ───── オプション ─────
  const form = $('#form');
  const ask = (on) => { $('#sure').hidden = !on; $('#erase').hidden = on; };
  function options() {
    const [s, a] = [SOUND.get(), APP.get()];
    form.elements['sound-on'].value = s.on ? 'on' : 'off';
    form.elements.volume.value = s.vol;
    form.elements.speed.value = String(a.speed);
    form.elements.direction.value = a.dir || 'auto';
    for (const e of form.elements.volume) e.disabled = !s.on;
    ask(false);
    $('#erased').textContent = '';
  }
  form.addEventListener('submit', (ev) => ev.preventDefault());
  form.addEventListener('change', (ev) => {
    const { name, value } = ev.target;
    if (name === 'sound-on') SOUND.set({ on: value === 'on' });
    if (name === 'volume') SOUND.set({ vol: value });
    if (name === 'speed') APP.set({ speed: +value });
    if (name === 'direction') APP.set({ dir: value === 'auto' ? '' : value });
    options();
  });
  $('#erase').addEventListener('click', () => { $('#erased').textContent = ''; ask(true); $('#erase-no').focus(); });
  $('#erase-no').addEventListener('click', () => { ask(false); $('#erase').focus(); });
  $('#erase-yes').addEventListener('click', () => { APP.erase(); ask(false); $('#erased').textContent = '記録を消しました。'; $('#erase').focus(); });

  // ───── 画面の行き来 ─────
  function draw(name) {
    if (name !== 'play') APP.halt();
    if (name === 'select') album();
    if (name === 'options') options();
    for (const n of NAMES) $(`#${n}`).hidden = n !== name;
    window.scrollTo(0, 0);
  }
  // ブラウザの「戻る」でも、1つ前の画面へもどれるようにする
  function show(name) {
    draw(name);
    try { history.pushState({ screen: name }, ''); } catch (e) { /* 履歴を使えない環境 */ }
    const h = $(`#${name} h1`);
    if (h) h.focus({ preventScroll: true }); // 読み上げとキーボードの位置を、新しい画面の先頭へ
  }
  const now = () => { const n = history.state && history.state.screen; return NAMES.includes(n) ? n : 'home'; };
  window.addEventListener('popstate', () => draw(now()));
  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => show(b.dataset.go));
  $('#start').addEventListener('click', () => show('select'));
  window.CLOCK_SCREENS = { show };
  draw(now()); // 再読み込みしたときは、同じ画面のまま
})();
