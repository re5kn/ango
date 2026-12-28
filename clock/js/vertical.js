// 縦向きの回路図：部品の形と、並べ方（画面とは独立。node のテストからも使う）
//   入力の足は上のふち、出力の足は下のふち。信号は上から下へ流れる
//   横向きの場所は x, y、縦向きの場所は vx, vy に、別々におぼえる
(function (root) {
  const W = 400;
  // w, h は足の先まで。ins: { ピン: x }、out は出力の x。body は絵のある y の範囲、ref は部品番号の x
  const op = { w: 80, h: 90, ins: { a: 20, b: 60 }, out: 40, body: [18, 70], ref: 40 };
  const GEO = {
    in: { w: 80, h: 60, ins: {}, out: 40, body: [4, 44] },
    out: { w: 110, h: 64, ins: { d: 30, en: 80 }, out: null, body: [18, 62] },
    const: { w: 60, h: 66, ins: {}, out: 30, body: [18, 48], ref: 30 },
    cnt: { w: 100, h: 70, ins: {}, out: 50, body: [18, 52], ref: 50 },
    col: { w: 60, h: 66, ins: {}, out: 30, body: [18, 48], ref: 30 },
    row: { w: 60, h: 66, ins: {}, out: 30, body: [18, 48], ref: 30 },
    reg: { w: 80, h: 90, ins: { d: 40 }, out: 40, body: [18, 70], ref: 58 },
    rom: { w: 80, h: 70, ins: { d: 40 }, out: 40, body: [18, 52], ref: 58 },
    mux: { w: 100, h: 90, ins: { a: 20, b: 50, s: 80 }, out: 50, body: [18, 70], ref: 35 },
    add: op, sub: op, mul: op, mod: op, eq: op, gt: op, xor: op,
  };

  // 部品の絵。v は書いてある値、sym は記号、gate は OUT の「送る」の足を出すか
  function draw(type, { v, sym, gate }) {
    const g = GEO[type];
    const pins = Object.keys(g.ins).filter((k) => k !== 'en' || gate);
    const legs = pins.map((k) => `M${g.ins[k]} 0V30`).join('') + (g.out === null ? '' : `M${g.out} ${g.body[1] - 4}V${g.h}`);
    let s = `<path class="leg" d="${legs}"/>`;
    if (type === 'in') s += '<path class="body" d="M10 4H70V26L40 44L10 26Z"/><text x="40" y="25">IN</text>';
    else if (type === 'out') s += `<rect class="body" x="6" y="18" width="98" height="44"/><text x="34" y="46">OUT</text><circle class="clk" cx="80" cy="${gate ? 49 : 40}" r="8"/><path class="clk" transform="translate(0 ${gate ? 9 : 0})" d="M75 35L85 45M85 35L75 45"/>${gate ? '<text class="small" x="80" y="34">送る</text>' : ''}`;
    else if (type === 'const') s += `<rect class="body" x="4" y="18" width="52" height="30" rx="15"/><text x="30" y="38">${v}</text>`;
    else if (type === 'col' || type === 'row') s += `<rect class="body" x="8" y="18" width="44" height="30"/><text x="30" y="38">${type === 'col' ? '列' : '行'}</text>`;
    else if (type === 'cnt') s += `<rect class="body" x="6" y="18" width="88" height="34"/><path class="clk" d="M6 29L15 35L6 41"/><text x="54" y="40">${v}</text>`;
    else if (type === 'reg') s += `<rect class="body" x="6" y="18" width="68" height="52"/><path class="clk" d="M6 54L15 60L6 66"/><text x="40" y="42">REG</text><text class="small" x="44" y="63">初め ${v}</text>`;
    else if (type === 'rom') s += '<rect class="body" x="8" y="18" width="64" height="34"/><text class="small" x="40" y="39">換字表</text>';
    else if (type === 'mux') s += '<path class="body" d="M4 18H96L76 70H24Z"/><text class="small" x="22" y="34">0</text><text class="small" x="50" y="34">1</text><text class="small" x="78" y="34">S</text>';
    else if (type === 'xor') s += '<path class="body" d="M10 25Q40 39 70 25V36Q66 60 40 70Q14 60 10 36Z"/><path d="M10 18Q40 32 70 18" fill="none" stroke="#8a2b1d" stroke-width="2"/><text class="small" x="40" y="52">XOR</text>';
    else if (type === 'eq' || type === 'gt') s += `<path class="body" d="M8 19H72L40 70Z"/><text x="40" y="42">${sym}</text>`;
    else if (type === 'mod') s += `<rect class="body" x="12" y="19" width="56" height="50"/><text x="40" y="49">${sym}</text>`;
    else s += `<circle class="body" cx="40" cy="44" r="25"/><text x="40" y="51" style="font-size:20px">${sym}</text>`;
    return s;
  }

  // 部品を、信号の流れる順に段に分ける。段は最大 per 個。IN と OUT は入れない
  function layers(c, per) {
    const byId = Object.fromEntries(c.parts.map((p) => [p.id, p]));
    const from = {};
    for (const w of c.wires) (from[w.to[0]] = from[w.to[0]] || []).push(w.from);
    const source = (p) => ['in', 'const', 'cnt', 'col', 'row', 'reg'].includes(p.type);
    const depth = {};
    const deep = (id, trail) => {
      if (id in depth) return depth[id];
      if (source(byId[id]) || trail.includes(id)) return 0;
      return (depth[id] = 1 + Math.max(0, ...(from[id] || []).map((f) => deep(f, [...trail, id]))));
    };
    const rows = [];
    for (const p of c.parts) {
      if (p.type === 'in' || p.type === 'out') continue;
      let k = deep(p.id, []);
      if (source(p)) {
        // 値を使う部品の、すぐ前の段に置く
        const used = c.wires.filter((w) => w.from === p.id && !source(byId[w.to[0]]) && byId[w.to[0]].type !== 'out').map((w) => deep(w.to[0], []));
        k = used.length ? Math.min(...used) - 1 : 0;
      }
      (rows[k] = rows[k] || []).push(p);
    }
    // 線でつながる相手の並びに近い順にして、交差をへらす
    const spot = { in: 0.5 };
    const out = [];
    for (const row of rows) {
      if (!row) continue;
      const key = (p) => {
        const near = c.wires.flatMap((w) => (w.to[0] === p.id ? [w.from] : w.from === p.id ? [w.to[0]] : [])).filter((id) => id in spot).map((id) => spot[id]);
        return near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0.5;
      };
      const list = row.map((p) => ({ p, k: key(p) })).sort((a, b) => a.k - b.k).map((o) => o.p);
      list.forEach((p, i) => { spot[p.id] = (i + 0.5) / list.length; });
      for (let i = 0; i < list.length; i += per) out.push(list.slice(i, i + per));
    }
    return out;
  }

  const snap = (v) => Math.round(v / 10) * 10;
  // 縦向きの場所を全部決める。height: 紙の高さの目安（足りなければ下にのびる）
  function arrange(c, height) {
    const rows = layers(c, 3);
    const STEP = 130;
    for (const p of c.parts) {
      if (p.type === 'in') { p.vx = 160; p.vy = 20; }
      if (p.type === 'out') { p.vx = 170; p.vy = snap(Math.max(height - 90, 110 + rows.length * STEP)); }
    }
    rows.forEach((row, r) => row.forEach((p, i) => {
      p.vx = snap(((i + 0.5) * (W - 20)) / row.length + 10 - GEO[p.type].w / 2);
      p.vy = 110 + r * STEP;
    }));
  }
  // 横向きの場所を全部決める（縦向きで作った回路を、横向きで開いたとき）
  function arrangeH(c, parts, width, height) {
    const per = height > 400 ? 5 : 4;
    let cols = layers(c, per);
    if (cols.length > 6) {
      // 横に入りきらないときは、流れの順に左上からつめる
      const all = cols.flat();
      cols = [];
      for (let i = 0; i < all.length; i += per) cols.push(all.slice(i, i + per));
    }
    const step = Math.min(150, 670 / Math.max(1, cols.length));
    cols.forEach((col, k) => col.forEach((p, i) => {
      p.x = Math.min(width - 110, snap(150 + k * step));
      p.y = snap(20 + ((i + 0.5) * (height - 20)) / col.length - parts[p.type].h / 2);
    }));
  }

  // 「上の足」「左の足」などの言い方を、縦向きに直す
  const WORDS = { 右の足: '下の足', 上の足: '左の足', 下の足: '右の足', 上の値: '左の値', 下の値: '右の値' };
  const words = (t) => t.replace(/[右上下]の[足値]/g, (m) => WORDS[m] || m);

  const api = { W, GEO, draw, arrange, arrangeH, words };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CLOCK_VERTICAL = api;
})(typeof window !== 'undefined' ? window : globalThis);
