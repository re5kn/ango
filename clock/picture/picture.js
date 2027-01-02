// 切手の絵の表示：お手本・届いた絵・自分の絵
(function () {
  const cell = (i, w) => `M${i % w} ${Math.floor(i / w)}h1.02v1.02h-1.02z`;
  // values: マスごとの色の番号。まだ塗っていないマスは入れない
  function paths({ w, pal }, values) {
    const by = {};
    values.forEach((v, i) => { const k = pal[v] || '#777'; by[k] = (by[k] || '') + cell(i, w); });
    return Object.entries(by).map(([color, d]) => `<path style="--c:${color}" d="${d}"/>`).join('');
  }
  function stamp(stage, name, values, extra = '') {
    const { w } = stage;
    const h = stage.inbox.length / w;
    return `<figure class="stamp"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${name}"><rect class="blank" width="${w}" height="${h}"/>${paths(stage, values)}${extra}</svg><figcaption>${name}</figcaption></figure>`;
  }
  function html(stage, st) {
    const { w } = stage;
    const at = (i) => [i % w, Math.floor(i / w)];
    const log = st ? st.log : [];
    let extra = '';
    const miss = log.flatMap((l, i) => (l.bad ? [i] : []));
    if (miss.length) {
      const d = miss.map((i) => { const [x, y] = at(i); return `M${x + 0.25} ${y + 0.25}l.5 .5m0 -.5l-.5 .5`; }).join('');
      extra += `<path class="miss" d="${d}"/><path class="miss" d="${d}"/>`;
    }
    if (st && st.status === 'run' && st.t) { const [x, y] = at(st.t - 1); extra += `<rect class="cursor" x="${x}" y="${y}" width="1" height="1"/>`; }
    return stamp(stage, 'お手本', stage.solve(stage.inbox))
      + (stage.noIn ? '' : stamp(stage, '届いた絵（IN）', stage.inbox))
      + stamp(stage, 'あなたの切手', log.map((l) => l.out), extra);
  }
  window.CLOCK_PICTURE = { html, paths };
})();
