// 南京錠と箱のパズル：ルールの本体（画面に依存しない。node でも動く）
(function (root) {
  'use strict';
  const SIDES = ['A', 'B'];
  const NAME = { A: 'アリス', B: 'ボブ' };
  const other = (s) => (s === 'A' ? 'B' : 'A');
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const rm = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); };

  function init(level) {
    const s = {
      items: {}, inv: { A: [], B: [] },
      box: { at: level.boxAt, locks: [], contents: [] },
      eveKeys: (level.eveKeys || []).slice(), trips: 0, status: 'play', reason: '',
    };
    for (const side of SIDES) {
      for (const it of level.items[side] || []) {
        s.items[it.id] = Object.assign({}, it);
        s.inv[side].push(it.id);
      }
    }
    return s;
  }

  function sideOf(s, id) {
    for (const side of SIDES) if (s.inv[side].includes(id)) return side;
    if (s.box.contents.includes(id)) return 'box';
    if (s.box.locks.includes(id)) return 'hasp';
    return null;
  }

  function isWin(level, s) {
    const letters = Object.values(s.items).filter((it) => it.type === 'letter');
    return letters.every((l) => !l.read && s.inv[l.to].includes(l.id));
  }

  // a: {type:'put'|'take'|'attach', item} / {type:'unlock', key, lock} / {type:'stamp', seal, letter} / {type:'send'}
  function act(level, state, a) {
    const s = clone(state);
    const res = { state: s, ok: false, msg: '', events: [] };
    const fail = (m) => ({ state, ok: false, msg: m, events: [] });
    if (s.status !== 'play') return fail('最初からやり直すか、1手もどそう');
    const side = s.box.at;
    const it = a.item ? s.items[a.item] : null;
    const notHere = (id) => {
      const w = sideOf(s, id);
      if (w === other(side)) return `箱はいま${NAME[side]}の家にある。${NAME[other(side)]}の持ち物は届かない`;
      if (w === 'box') return 'それは箱の中にある';
      if (w === 'hasp') return 'それは箱にかかっている';
      return 'それは使えない';
    };
    const here = (id) => s.inv[side].includes(id);

    switch (a.type) {
      case 'put': {
        if (!here(a.item)) return fail(notHere(a.item));
        if (s.box.locks.length) return fail('南京錠がかかっていて、箱のふたが開かない');
        if (it.type === 'seal') return fail('ハンコは本人だけが持つ大事なもの。手元に置いておこう');
        rm(s.inv[side], a.item); s.box.contents.push(a.item);
        res.msg = `${it.name}を箱に入れた`;
        break;
      }
      case 'take': {
        if (!s.box.contents.includes(a.item)) return fail('それは箱の中にない');
        if (s.box.locks.length) return fail('南京錠がかかっていて、取り出せない');
        rm(s.box.contents, a.item); s.inv[side].push(a.item);
        res.msg = `${NAME[side]}が${it.name}を取り出した`;
        if (it.type === 'letter' && it.to === side) {
          if (level.requireStamp && !it.stamped) {
            s.status = 'lose';
            s.reason = `${NAME[side]}「ハンコが押されていない…。本当に${NAME[it.from]}からの手紙かな？ イブのニセモノかもしれない」`;
          } else {
            res.events.push(`${NAME[side]}が手紙を読んだ：「${it.text}」`);
          }
        }
        break;
      }
      case 'attach': {
        if (!here(a.item)) return fail(notHere(a.item));
        if (it.type !== 'lock') return fail('金具にかけられるのは南京錠だけ');
        if (s.box.locks.length >= 2) return fail('金具は2つしかない');
        rm(s.inv[side], a.item); s.box.locks.push(a.item);
        res.msg = `${it.name}をカチッと閉めた（閉めるだけなら鍵はいらない）`;
        break;
      }
      case 'unlock': {
        const key = s.items[a.key], lock = s.items[a.lock];
        if (!key || !lock) return fail('それは使えない');
        if (!here(a.key)) return fail(notHere(a.key));
        if (key.type !== 'key') return fail('南京錠を開けるには鍵が必要');
        if (!s.box.locks.includes(a.lock)) return fail('その南京錠は箱にかかっていない');
        if (key.kid !== lock.kid) return fail(`${key.name}では${lock.name}は開かない`);
        rm(s.box.locks, a.lock); s.inv[side].push(a.lock);
        res.msg = `${key.name}で${lock.name}を開けて外した`;
        break;
      }
      case 'stamp': {
        const seal = s.items[a.seal], letter = s.items[a.letter];
        if (!seal || !letter || seal.type !== 'seal' || letter.type !== 'letter') return fail('それは使えない');
        const ws = sideOf(s, a.seal), wl = sideOf(s, a.letter);
        if (wl === 'box') return fail('手紙を箱から出してから押そう');
        if (ws !== wl) return fail('ハンコと手紙が同じ家にない');
        if (seal.owner !== letter.from) return fail(`これは${NAME[letter.from]}の手紙。ハンコは書いた本人が押すもの`);
        if (letter.stamped) return fail('もう押してある');
        letter.stamped = true;
        res.msg = `${letter.name}に${seal.name}をポンと押した`;
        break;
      }
      case 'send': {
        if (level.maxTrips && s.trips >= level.maxTrips) {
          s.status = 'lose';
          s.reason = `このステージで箱を送れるのは${level.maxTrips}回まで。もう送れない`;
          break;
        }
        s.trips++;
        const locks = s.box.locks.map((id) => s.items[id]);
        const eveOpens = locks.every((l) => s.eveKeys.includes(l.kid));
        if (!eveOpens) {
          res.events.push(`イブ「南京錠が${locks.length}つ…。鍵がないから開けられないわ」`);
        } else {
          const fake = locks.some((l) => l.fake);
          if (fake) res.events.push('イブ「ふふ、それは私が入れたニセモノの南京錠。自分の鍵で開けちゃう」');
          else if (locks.length) res.events.push('イブ「この南京錠の合鍵なら作ってあるわ」');
          else res.events.push(s.box.contents.length ? 'イブ「鍵がかかってない。中を見ちゃお」' : 'イブ「からっぽの箱ね」');
          for (const id of s.box.contents) {
            const c = s.items[id];
            if (c.type === 'letter') {
              c.read = true;
              s.status = 'lose';
              s.reason = fake
                ? 'ニセモノの南京錠を使ってしまい、イブに手紙を読まれた。これが「中間者攻撃」。'
                : locks.length
                  ? 'イブは前にこっそり作った合鍵で箱を開け、手紙を読んでしまった。'
                  : '鍵のかかっていない箱に手紙を入れたので、イブに読まれてしまった。';
            } else if (c.type === 'key') {
              if (!s.eveKeys.includes(c.kid)) {
                s.eveKeys.push(c.kid);
                res.events.push(`イブ「${c.name}ね。合鍵を作っておこうっと」`);
              }
            } else if (c.type === 'lock') {
              res.events.push(`イブ「${c.name}…。閉めることはできても、開ける鍵がないとね」`);
            }
          }
        }
        res.msg = `箱を送った（${NAME[side]} → ${NAME[other(side)]}）`;
        s.box.at = other(side);
        break;
      }
      default:
        return fail('？');
    }
    res.ok = true;
    if (s.status === 'play' && isWin(level, s)) s.status = 'win';
    return res;
  }

  const api = { init, act, isWin, sideOf, NAME };
  root.PADLOCK_ENGINE = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
