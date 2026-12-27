// キャラクターのSVG（このゲームのためのオリジナルデザイン）
(function () {
  // 局員コロ：まるい体に郵便帽、胸に鍵のバッジ
  const worker = (walk) => `
  <svg viewBox="0 0 64 80" width="64" height="80" aria-hidden="true">
    <ellipse cx="32" cy="77" rx="18" ry="3" fill="rgba(0,0,0,.25)"/>
    <g class="feet">
      <rect class="foot l" x="19" y="66" width="10" height="9" rx="4" fill="#33415c"/>
      <rect class="foot r" x="35" y="66" width="10" height="9" rx="4" fill="#33415c"/>
    </g>
    <path d="M10 44 Q10 20 32 20 Q54 20 54 44 L54 56 Q54 70 32 70 Q10 70 10 56 Z" fill="#7fd6c2" stroke="#2f6f64" stroke-width="2"/>
    <path d="M16 50 L48 50 L46 68 Q32 72 18 68 Z" fill="#f4efe1" stroke="#2f6f64" stroke-width="1.5"/>
    <circle cx="32" cy="57" r="4" fill="none" stroke="#d9a13b" stroke-width="2.2"/>
    <path d="M32 61 L32 66 M32 64 L35 64" stroke="#d9a13b" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="24" cy="36" r="5" fill="#fff"/><circle cx="40" cy="36" r="5" fill="#fff"/>
    <circle class="pupil" cx="25" cy="37" r="2.6" fill="#1d2a3a"/><circle class="pupil" cx="41" cy="37" r="2.6" fill="#1d2a3a"/>
    <ellipse cx="18" cy="44" rx="3.5" ry="2" fill="#f49fa8" opacity=".7"/><ellipse cx="46" cy="44" rx="3.5" ry="2" fill="#f49fa8" opacity=".7"/>
    <path d="M28 45 Q32 48 36 45" stroke="#1d2a3a" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M12 26 Q14 10 32 10 Q50 10 52 26 Z" fill="#2c3e66"/>
    <rect x="8" y="24" width="48" height="5" rx="2.5" fill="#1e2b4a"/>
    <rect x="27" y="13" width="10" height="7" rx="2" fill="#d9a13b"/>
  </svg>`;

  const face = (bg, inner) => `
  <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true">
    <circle cx="40" cy="40" r="38" fill="${bg}"/>${inner}
  </svg>`;

  const speakers = {
    kyoku: {
      name: 'フクロウ局長',
      svg: face('#e8d9b5', `
        <path d="M18 30 L24 14 L32 26 Z M62 30 L56 14 L48 26 Z" fill="#8a5a33"/>
        <ellipse cx="40" cy="48" rx="24" ry="26" fill="#a8703f"/>
        <ellipse cx="40" cy="56" rx="14" ry="14" fill="#e6cfa3"/>
        <circle cx="30" cy="38" r="9" fill="#fff"/><circle cx="50" cy="38" r="9" fill="#fff"/>
        <circle cx="30" cy="38" r="4" fill="#222"/><circle cx="50" cy="38" r="4" fill="#222"/>
        <circle cx="30" cy="38" r="11" fill="none" stroke="#333" stroke-width="2"/>
        <circle cx="50" cy="38" r="11" fill="none" stroke="#333" stroke-width="2"/>
        <path d="M41 38 L39 38" stroke="#333" stroke-width="2"/>
        <path d="M36 48 L40 54 L44 48 Z" fill="#e0a530"/>`),
    },
    alice: {
      name: 'アリス',
      svg: face('#ffe1e6', `
        <path d="M14 46 Q12 14 40 12 Q68 14 66 46 L66 66 L56 60 L56 38 L24 38 L24 60 L14 66 Z" fill="#e8795e"/>
        <ellipse cx="40" cy="46" rx="18" ry="20" fill="#ffd9bf"/>
        <path d="M22 36 Q40 22 58 36 Q50 28 40 28 Q30 28 22 36" fill="#e8795e"/>
        <circle cx="33" cy="46" r="2.6" fill="#222"/><circle cx="47" cy="46" r="2.6" fill="#222"/>
        <path d="M35 56 Q40 60 45 56" stroke="#a4463a" stroke-width="2" fill="none" stroke-linecap="round"/>
        <circle cx="58" cy="24" r="5" fill="#ffd35c"/>`),
    },
    bob: {
      name: 'ボブ',
      svg: face('#dbeaff', `
        <ellipse cx="40" cy="46" rx="20" ry="21" fill="#f2c9a0"/>
        <path d="M18 36 Q20 14 40 14 Q60 14 62 36 Z" fill="#3a6fd1"/>
        <path d="M58 34 L72 36 L60 39 Z" fill="#2a55a8"/>
        <circle cx="33" cy="46" r="2.6" fill="#222"/><circle cx="47" cy="46" r="2.6" fill="#222"/>
        <path d="M33 56 Q40 61 47 56" stroke="#7a4a2a" stroke-width="2" fill="none" stroke-linecap="round"/>`),
    },
    eve: {
      name: 'イブ',
      svg: face('#e6dcf5', `
        <path d="M12 70 Q10 18 40 12 Q70 18 68 70 Z" fill="#5b3f8c"/>
        <ellipse cx="40" cy="46" rx="17" ry="19" fill="#f0d0b6"/>
        <rect x="24" y="40" width="14" height="8" rx="3" fill="#1b1b2a"/>
        <rect x="42" y="40" width="14" height="8" rx="3" fill="#1b1b2a"/>
        <path d="M38 44 L42 44" stroke="#1b1b2a" stroke-width="2"/>
        <path d="M33 57 Q40 54 47 58" stroke="#6b2a3a" stroke-width="2" fill="none" stroke-linecap="round"/>`),
    },
  };

  // タイプライター本体（部屋と同じ 760×560 の座標。紙とローラーは後ろで動くので別の要素）
  const spool = (x) => `
    <circle cx="${x}" cy="326" r="21" fill="#1d2029"/><circle cx="${x}" cy="326" r="15" fill="#3a3f4d"/>
    <circle cx="${x}" cy="326" r="5" fill="#d8cdb4"/><path d="M${x} 312 V340 M${x - 14} 326 H${x + 14}" stroke="#1d2029" stroke-width="2"/>`;
  const machine = `
  <svg viewBox="0 0 760 560" width="760" height="560" aria-hidden="true">
    <ellipse cx="380" cy="553" rx="372" ry="10" fill="rgba(0,0,0,.35)"/>
    <path d="M122 296 Q124 284 140 284 H296 Q312 300 380 300 Q448 300 464 284 H620 Q636 284 638 296 L650 362 H110 Z" fill="#c4473a" stroke="#6e1f19" stroke-width="3"/>
    <path d="M132 292 H292" stroke="#e58173" stroke-width="3" stroke-linecap="round"/><path d="M468 292 H628" stroke="#e58173" stroke-width="3" stroke-linecap="round"/>
    ${spool(176)}${spool(584)}
    <path d="M36 352 H724 Q738 352 740 366 L750 532 Q750 550 732 550 H28 Q10 550 10 532 L20 366 Q22 352 36 352 Z" fill="#a93a2f" stroke="#6e1f19" stroke-width="3"/>
    <rect x="338" y="303" width="84" height="50" rx="8" fill="#1d2029" stroke="#d8cdb4" stroke-width="3"/>
    <text x="324" y="332" text-anchor="end" font-size="14" font-weight="bold" fill="#fff">手もと</text>
  </svg>`;

  // タイトル用の小さなタイプライター
  const typewriter = () => `
  <svg viewBox="0 0 96 84" width="96" height="84" aria-hidden="true">
    <rect x="24" y="3" width="48" height="40" rx="2" fill="#fffaf0"/>
    <path d="M31 12 H60 M31 20 H65 M31 28 H52" stroke="#26262c" stroke-width="3" stroke-dasharray="5 3"/>
    <rect x="12" y="34" width="72" height="11" rx="4" fill="#1d2029"/><rect x="5" y="36" width="8" height="7" rx="2" fill="#d8cdb4"/><rect x="83" y="36" width="8" height="7" rx="2" fill="#d8cdb4"/>
    <path d="M17 43 H79 L91 76 Q92 81 86 81 H10 Q4 81 5 76 Z" fill="#c4473a" stroke="#6e1f19" stroke-width="2"/>
    ${[[53, 24, 6], [62, 20, 7], [71, 16, 8]].map(([y, x, n]) => Array.from({ length: n }, (_, i) => `<circle cx="${x + i * (96 - 2 * x) / (n - 1)}" cy="${y}" r="3.4" fill="#f4efe1"/>`).join('')).join('')}
  </svg>`;

  window.CRYPTO_ART = { worker, speakers, machine, typewriter };
})();
