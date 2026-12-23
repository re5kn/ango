// アイテムの絵（SVG）
(function (root) {
  'use strict';
  const COLORS = { red: '#e0594f', blue: '#3f7fd9', eve: '#3f7fd9' };
  const dark = { red: '#9c2f28', blue: '#244f91', eve: '#244f91' };

  function padlock(color, open) {
    const c = COLORS[color] || color, d = dark[color] || '#333';
    const shackle = open
      ? '<path d="M12 22 V11 a8 8 0 0 1 16 0 V13" fill="none" stroke="#a8b0bf" stroke-width="5" stroke-linecap="round" transform="translate(0,-5)"/>'
      : '<path d="M12 22 V14 a8 8 0 0 1 16 0 V22" fill="none" stroke="#a8b0bf" stroke-width="5" stroke-linecap="round"/>';
    return `<svg class="ico" viewBox="0 0 40 48" aria-hidden="true">${shackle}
<rect x="5" y="20" width="30" height="25" rx="6" fill="${c}" stroke="${d}" stroke-width="2.5"/>
<rect x="9" y="23" width="22" height="4" rx="2" fill="#fff" opacity=".25"/>
<circle cx="20" cy="31" r="3.4" fill="#1d1d26"/><rect x="18.5" y="32" width="3" height="7" rx="1.2" fill="#1d1d26"/></svg>`;
  }

  function key(color) {
    const c = COLORS[color] || color, d = dark[color] || '#333';
    return `<svg class="ico" viewBox="0 0 48 30" aria-hidden="true">
<rect x="17" y="12" width="28" height="6" rx="2" fill="${c}" stroke="${d}" stroke-width="2"/>
<rect x="34" y="17" width="4" height="7" fill="${c}" stroke="${d}" stroke-width="2"/><rect x="40" y="17" width="4" height="9" fill="${c}" stroke="${d}" stroke-width="2"/>
<circle cx="11" cy="15" r="9" fill="${c}" stroke="${d}" stroke-width="2.5"/><circle cx="11" cy="15" r="3.5" fill="#f6f1e3" stroke="${d}" stroke-width="1.5"/></svg>`;
  }

  function hanko(owner, size) {
    const ch = owner === 'A' ? 'ア' : 'ボ';
    const s = size || 30;
    return `<svg class="hanko" viewBox="0 0 30 30" width="${s}" height="${s}" aria-hidden="true">
<circle cx="15" cy="15" r="12.5" fill="none" stroke="#d33a2c" stroke-width="2.4"/>
<text x="15" y="20.5" text-anchor="middle" font-size="15" font-weight="bold" fill="#d33a2c">${ch}</text></svg>`;
  }

  function letter(stamped, from) {
    return `<svg class="ico" viewBox="0 0 48 34" aria-hidden="true">
<rect x="3" y="4" width="42" height="27" rx="3" fill="#fbf6e6" stroke="#b9ad8c" stroke-width="2"/>
<path d="M4 6 L24 20 L44 6" fill="none" stroke="#b9ad8c" stroke-width="2"/>
${stamped ? `<g transform="translate(29,15)"><circle cx="8" cy="8" r="7" fill="#fff" stroke="#d33a2c" stroke-width="1.8"/><text x="8" y="12" text-anchor="middle" font-size="9" font-weight="bold" fill="#d33a2c">${from === 'A' ? 'ア' : 'ボ'}</text></g>` : ''}</svg>`;
  }

  function seal(owner) {
    return `<svg class="ico" viewBox="0 0 36 46" aria-hidden="true">
<ellipse cx="18" cy="9" rx="8" ry="7" fill="#b07a45" stroke="#6e4826" stroke-width="2"/>
<rect x="13" y="12" width="10" height="18" fill="#c99360" stroke="#6e4826" stroke-width="2"/>
<rect x="6" y="29" width="24" height="9" rx="2" fill="#c99360" stroke="#6e4826" stroke-width="2"/>
<rect x="6" y="37" width="24" height="5" rx="1.5" fill="#d33a2c"/>
<text x="18" y="35.5" text-anchor="middle" font-size="7" font-weight="bold" fill="#6e4826">${owner === 'A' ? 'ア' : 'ボ'}</text></svg>`;
  }

  // 局長の印：本物は点が3つ、ニセモノは4つ
  function cert(kind, size) {
    const n = kind === 'fake' ? 4 : 3;
    const s = size || 44;
    const w = (n - 1) * 7;
    let dots = '';
    for (let i = 0; i < n; i++) dots += `<circle cx="${30 - w / 2 + i * 7}" cy="43" r="2.4" fill="#d33a2c"/>`;
    return `<svg class="cert" viewBox="0 0 60 60" width="${s}" height="${s}" aria-hidden="true">
<circle cx="30" cy="30" r="26" fill="#fff8ec" stroke="#d33a2c" stroke-width="3"/>
<circle cx="30" cy="30" r="21" fill="none" stroke="#d33a2c" stroke-width="1"/>
<text x="30" y="33" text-anchor="middle" font-size="15" font-weight="bold" fill="#d33a2c">局長</text>${dots}</svg>`;
  }

  function icon(it, closed) {
    switch (it.type) {
      case 'lock': return padlock(it.color, !closed);
      case 'key': return key(it.color);
      case 'letter': return letter(it.stamped, it.from);
      case 'seal': return seal(it.owner);
      default: return '';
    }
  }

  root.PADLOCK_ART = { padlock, key, hanko, letter, seal, cert, icon };
})(window);
