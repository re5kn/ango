// ブロック版（scratch/）とノード版（nodes/）で共通のタイプライター。見た目は js/typewriter.css
// 使い方： const tw = Typewriter(置き場所, (値, mode) => '<div class="item">…</div>')
(function () {
  const COLS = 5; // 送る手紙の1行の文字数
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  window.Typewriter = function (host, itemHTML) {
    host.classList.add('tw-fit');
    host.insertAdjacentHTML('beforeend', `
      <div class="tw">
        <div class="tw-in"><span>届いた手紙</span><div class="tw-cells"></div></div>
        <div class="tw-platen"></div>
        <div class="tw-paper"><span>送る手紙</span><div class="tw-cells"></div></div>
        <div class="tw-strike"></div>
        <div class="tw-bar"></div>
        <div class="tw-top"></div>
        <div class="tw-hold">手もと</div>
        <div class="tw-slot"></div>
        <div class="tw-deck"><div class="tw-panel"></div><div class="tw-keys"></div></div>
        <div class="tw-say" role="status"></div>
      </div>`);
    const root = host.lastElementChild;
    const $ = (s) => root.querySelector(s);
    const [inBox, outBox] = root.querySelectorAll('.tw-cells');
    const slot = $('.tw-slot');
    let job = { inbox: [], expected: [], mode: 'num' };
    let pending = null; // 動いている途中の動作。次の動作が来たらすぐ終わらせる
    let scale = 1;

    function fit() {
      scale = Math.min(1.25, host.clientWidth / 480) || 1;
      root.style.transform = `scale(${scale})`;
      root.style.left = `${Math.max(0, (host.clientWidth - 480 * scale) / 2)}px`;
      host.style.height = `${root.offsetHeight * scale}px`;
    }
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    ro.observe(root);

    function settle(done) {
      if (!pending) return;
      const p = pending;
      pending = null;
      clearTimeout(p.timer);
      p.clean();
      if (done) p.done();
      p.resolve();
    }
    // ms のあいだ動かしてから done を呼ぶ
    function act(ms, clean, done) {
      return new Promise((resolve) => {
        pending = { clean, done, resolve };
        pending.timer = setTimeout(() => settle(true), ms);
      });
    }

    function draw(read, out, ms) {
      const { inbox, expected, mode } = job;
      const cell = (v, cls) => `<div class="cell ${cls}">${itemHTML(v, mode)}</div>`;
      inBox.innerHTML = inbox.map((v, i) => cell(v, i < read ? 'read' : i === read ? 'next' : '')).join('');
      outBox.innerHTML = expected.map((v, i) => (i < out.length ? cell(out[i], '') : cell(v, 'ghost'))).join('');
      const at = Math.min(out.length, expected.length - 1);
      root.style.setProperty('--dx', `${(2 - (at % COLS)) * 40}px`);
      root.style.setProperty('--dy', `${-Math.floor(at / COLS) * 36}px`);
      root.style.setProperty('--feed', `${ms || 0}ms`);
    }

    function hold(v, bad) {
      slot.className = `tw-slot ${bad ? 'bad' : ''}`;
      slot.innerHTML = v === null || v === undefined ? '' : itemHTML(v, job.mode);
    }

    return {
      panel: $('.tw-panel'), // 本体の上の、変数などを置く場所

      // ステージを始める・最初にもどす
      load(next) {
        settle(false);
        job = next;
        $('.tw-in').classList.toggle('long', job.inbox.length > 10);
        const rows = job.mode === 'letter' ? ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] : ['01234', '56789'];
        $('.tw-keys').className = `tw-keys ${job.mode === 'letter' ? '' : 'digits'}`;
        $('.tw-keys').innerHTML = rows.map((r) => `<div>${[...r].map((k) => `<span data-key="${k}">${k}</span>`).join('')}</div>`).join('');
        hold(null);
        this.say('');
        draw(0, [], 0);
      },

      draw(read, out) { settle(false); draw(read, out, 0); },
      hold(v, bad) { settle(true); hold(v, bad); },
      say(text, cls) {
        const b = $('.tw-say');
        b.textContent = text || '';
        b.className = `tw-say ${text ? 'on' : ''} ${cls || ''}`;
      },
      shake() { slot.classList.remove('shake'); void slot.offsetWidth; slot.classList.add('shake'); },

      // 届いた手紙の最後に読んだ文字を「手もと」へ動かす。read は読み終わった数
      read(v, read, out, ms) {
        settle(true);
        const done = () => { draw(read, out, 0); hold(v); };
        const from = inBox.children[read - 1];
        if (ms < 60 || calm.matches || !from) { done(); return Promise.resolve(); }
        const base = root.getBoundingClientRect();
        const pos = (el) => {
          const r = el.getBoundingClientRect();
          return { transform: `translate(${((r.left + r.right) / 2 - base.left) / scale - 20}px, ${((r.top + r.bottom) / 2 - base.top) / scale - 16}px)` };
        };
        const d = document.createElement('div');
        d.className = 'tw-fly';
        d.innerHTML = itemHTML(v, job.mode);
        root.appendChild(d);
        d.animate([pos(from), pos(slot)], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
        return act(ms, () => d.remove(), done);
      },

      // キーを押し、活字の棒で v を印字する。out は印字したあとの送る手紙
      type(v, read, out, ms) {
        settle(true);
        const copy = out.slice();
        const done = () => { hold(null); draw(read, copy, Math.min(ms, 200)); };
        if (ms < 60) { done(); return Promise.resolve(); }
        const text = job.mode === 'letter' && v >= 0 && v < 26 ? LETTERS[v] : String(v);
        const keys = [...text].map((c) => $(`[data-key="${c}"]`)).filter(Boolean);
        hold(v);
        keys.forEach((k) => k.classList.add('down'));
        if (!calm.matches) {
          $('.tw-bar').animate([
            { transform: 'rotate(-75deg)', opacity: 1 },
            { transform: 'rotate(0deg)', opacity: 1, offset: 0.7, easing: 'ease-out' },
            { transform: 'rotate(-75deg)', opacity: 1 },
          ], { duration: ms, easing: 'ease-in' });
        }
        return act(ms * 0.7, () => keys.forEach((k) => k.classList.remove('down')), done);
      },
    };
  };
})();
