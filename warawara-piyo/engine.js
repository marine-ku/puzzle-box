// わらわらぴよ：コースづくりと進行のルール（画面に依存しない。Node.js でも動く）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HALF = 4;          // 道の半分の幅
  const SPEED = 8.5;       // 進む速さ（1秒あたり）
  const SHOW = 160;        // 画面に出すひよこの数の上限（それより多いときは、1羽が何羽分かを受けもつ）
  const STEPS = 20;        // ゴールの階段の段数
  const MAX = 9999;
  const DAILY_START = 5;   // きょうのコースのはじめの数（だれでも同じ）
  const DAILY_LV = 32;     // きょうのコースのむずかしさ（コース32くらい）
  const TUG = 5;           // つなひきの長さ（秒）
  // しかけが出はじめるコース
  const FROM = { enemy: 2, stray: 2, pond: 3, ball: 3, pad: 4, grow: 4, nest: 4, spin: 6, item: 6, job: 7, side: 7, hammer: 8, cage: 8, spike: 9, quiz: 9, fork: 11, dash: 12, slide: 12, paw: 13, rush: 14, log: 16, cannon: 17, wind: 18, walk: 19 };
  const BOSSES = ['king', 'owl', 'boar', 'panda', 'fox'];
  const CARDS = ['atk', 'guard', 'egg', 'gate', 'coin', 'mag', 'calm', 'revive'];
  const JOBS = ['big', 'seed', 'wing'];

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const apply = (n, op, v) => clamp(op === '+' ? n + v : op === '-' ? n - v : op === 'x' ? n * v : op === '/' ? Math.ceil(n / v) : n, 0, MAX);
  const idealStart = (level) => 1 + Math.floor(Math.min(level, 80) * 0.25);
  const radius = (n) => Math.min(2.1, 0.27 * Math.sqrt(Math.min(n, SHOW)) + 0.1);

  // コースの種類：ふつう / bonus（たねひろい）/ maigo（まいごさがし）/ hard（しょうがい走）
  const kindOf = (lv) => (lv % 10 === 8 ? 'bonus' : lv > 10 && lv % 10 === 3 ? 'maigo' : lv > 10 && lv % 10 === 6 ? 'hard' : '');
  // ゴールの種類：boss（ボス）/ stairs（階段）/ jump（大ジャンプ）/ tug（つなひき）
  const endOf = (lv) => (lv % 5 === 0 ? 'boss' : lv % 5 === 2 ? 'jump' : lv % 5 === 4 ? 'tug' : 'stairs');

  // ---------- コースの設計図 ----------
  // 数にかかわるところ（ゲートの数・カラスの数など）は fill に入れておき、author() が実際に走らせながら、そのときの数に合わせて決める
  function plan(opt, v) {
    const lv = opt.day ? DAILY_LV : opt.level, kind = opt.day ? '' : kindOf(lv), end = opt.day ? 'goal' : endOf(lv);
    const R = rng(hash((opt.day ? 'day' + opt.day : 'piyo' + opt.level) + (v ? '#' + v : '')));
    const ri = (a, b) => a + Math.floor(R() * (b - a + 1)), side = () => (R() < 0.5 ? -1 : 1), pick = (a) => a[Math.floor(R() * a.length)];
    const diff = Math.min(1, lv / 80), items = [];
    const has = (k) => lv >= FROM[k];
    let z = 17;
    const add = (o) => { items.push(o); return o; };
    const coins = (z0, n, x0, x1, y) => { for (let i = 0; i < n; i++) add({ t: 'coin', z: z0 + i * 1.3, x: x0 + (x1 - x0) * (n > 1 ? i / (n - 1) : 0), y: y ? y(i / (n - 1)) : 0 }); };
    const good = (c) => {
      if (c < 10) return R() < 0.45 ? ['x', ri(2, 4)] : ['+', ri(6, 15)];
      if (c < 50) return R() < 0.45 ? ['x', ri(2, 3)] : ['+', ri(2, 7) * 5];
      if (c < 150) return R() < 0.4 ? ['x', 2] : ['+', ri(5, 12) * 5];
      return ['+', ri(6, 14) * 5];
    };
    const bad = (c) => (c >= 12 && R() < 0.4 ? ['/', ri(2, 3)] : ['-', Math.max(2, Math.round(c * (0.2 + R() * 0.3)))]);
    const P = (x, w, g) => ({ x, w, op: g[0], v: g[1] });
    let gateBag = [];
    const gate = () => {
      if (!gateBag.length) { gateBag = ['two', 'two']; for (const k of ['grow', 'quiz', 'slide', 'job']) if (has(k)) gateBag.push(k); if (has('nest')) gateBag.push('three'); }
      const k = lv > 1 && FROM_AT(lv, ['grow', 'quiz', 'slide', 'job']) && !gate.did ? FROM_AT(lv, ['grow', 'quiz', 'slide', 'job']) : gateBag.splice(Math.floor(R() * gateBag.length), 1)[0];
      gate.did = true;
      const s = side();
      if (k === 'slide') add({ t: 'gate', z, ps: [], fill: (c, o) => { o.ps = [Object.assign(P(0, 3, good(c)), { amp: 2.3, sp: 1 + R() * 0.8, ph: R() * 6 })]; } });
      else if (k === 'grow') add({ t: 'gate', z, ps: [], fill: (c, o) => {
        // 正面に立っているあいだ、数字が育つゲート
        const rate = Math.max(8, Math.round(c * 0.35)), v = Math.max(3, Math.round(c * 0.25)), g = good(c), safe = g[0] === '+' ? Math.max(3, Math.round(g[1] * 0.5)) : Math.max(4, Math.round(c * 0.25));
        o.ps = [{ x: s * 2, w: 4, op: '-', v, grow: rate }, P(-s * 2, 4, ['+', safe])];
      } });
      else if (k === 'quiz') add({ t: 'gate', z, ps: [], fill: (c, o) => { const h = R() < 0.72 ? good(c) : bad(c); if (h[0] === '+') h[1] = Math.round(h[1] * 1.5); o.ps = [{ x: s * 2, w: 4, op: '?', h }, P(-s * 2, 4, ['+', Math.max(3, Math.round(Math.min(c, 80) * 0.25))])]; } });
      else if (k === 'job') { const a = pick(JOBS), b = pick(JOBS.filter((j) => j !== a)); add({ t: 'gate', z, ps: [{ x: -2, w: 4, op: 'job', v: a }, { x: 2, w: 4, op: 'job', v: b }] }); }
      else if (k === 'three') add({ t: 'gate', z, ps: [], fill: (c, o) => { const g = [good(c), bad(c), R() < 0.5 ? bad(c) : good(c)]; if (R() < 0.5) g.reverse(); if (R() < 0.5) [g[0], g[1]] = [g[1], g[0]]; o.ps = g.map((q, i) => P((i - 1) * 2.67, 2.6, q)); } });
      else add({ t: 'gate', z, ps: [], fill: (c, o) => {
        let a = good(c), b;
        if (R() < 0.3 + diff * 0.15) b = bad(c);
        else for (let i = 0; i < 20; i++) { b = good(c); if (b[0] !== a[0] && apply(c, b[0], b[1]) !== apply(c, a[0], a[1])) break; }
        if (R() < 0.5) [a, b] = [b, a];
        o.ps = [P(-2, 4, a), P(2, 4, b)];
      } });
      z += 13;
    };
    const crowN = (f) => (c, o) => { o.n = o.n0 = Math.max(1, Math.round(c * f)); };
    const foeF = () => 0.1 + diff * 0.28 + Math.min(0.1, Math.max(0, lv - 80) / 1000) + R() * 0.1;
    // しかけ。それぞれ、使った長さを返す
    const TRAPS = {
      pond: () => {
        if (lv >= 8 && R() < 0.5) { const bx = (R() - 0.5) * 3, g = 1.8; add({ t: 'pond', z, len: 5, x: (-HALF + bx - g) / 2, w: bx - g + HALF }); add({ t: 'pond', z, len: 5, x: (HALF + bx + g) / 2, w: HALF - bx - g }); coins(z, 4, bx, bx); return 15; }
        const s = side(), w = 3.2 + R() * 0.9; add({ t: 'pond', z, len: 4, x: s * (HALF - w / 2), w }); coins(z, 3, -s * 2.4, -s * 2.4);
        if (lv >= 6) { add({ t: 'pond', z: z + 10, len: 4, x: -s * (HALF - w / 2), w }); return 24; }
        return 14;
      },
      spin: () => { const n = lv > 25 && R() < 0.5 ? 2 : 1, s = side(); for (let i = 0; i < n; i++) add({ t: 'spin', z: z + i * 8, x: s * (i ? -1 : 1) * (1.2 + R() * 0.8), arm: 1.9, sp: side() * (2 + diff * 1.6), ph: R() * 6 }); return 14 + (n - 1) * 8; },
      ball: () => { add({ t: 'ball', z, amp: 2.9, r: 0.8, sp: 1.4 + diff * 0.9 + R() * 0.4, ph: R() * 6 }); if (lv > 9) { add({ t: 'ball', z: z + 7, amp: 2.9, r: 0.8, sp: 1.5 + diff * 0.9, ph: R() * 6 }); return 20; } return 14; },
      pad: () => { // 川：ジャンプ台でとびこえるか、はしの細い橋をわたる
        const s = side(); add({ t: 'pad', z, x: s * 1.9, w: 2.6 }); add({ t: 'pond', z: z + 1.6, len: 6, x: s * 1.25, w: 5.5, river: true });
        coins(z + 1.2, 6, s * 1.9, s * 1.9, (u) => 0.6 + 4 * 2 * u * (1 - u)); return 19;
      },
      hammer: () => { const n = lv > 20 ? 3 : 2, ph = R() * 6; for (let i = 0; i < n; i++) add({ t: 'hammer', z: z + i * 6, amp: 3.1, r: 0.95, sp: 1.9 + diff * 0.7, ph: ph + i * 1.9 }); return 14 + (n - 1) * 6; },
      spike: () => { const n = lv > 18 ? 3 : 2; for (let i = 0; i < n; i++) add({ t: 'spike', z: z + i * 7, len: 1.5, per: 2.7 - diff * 0.4, ph: R() }); return 14 + (n - 1) * 7; },
      paw: () => { const n = 3 + (lv > 30 ? 1 : 0); for (let i = 0; i < n; i++) add({ t: 'paw', z: z + 2 + i * 8, w: 3.1 }); return 16 + (n - 1) * 8; },
      log: () => { let s = side(); const n = 3; for (let i = 0; i < n; i++) { add({ t: 'log', z: z + 12 + i * 9, x: s * 2, w: 3.9, v: 5 }); s = -s; } return 26; },
      cannon: () => { const xs = []; for (let i = 0; i < 6; i++) xs.push((i % 2 ? ri(-1, 1) : pick([-1, 1])) * 2.4); add({ t: 'cannon', z: z + 14, x: side() * 1.5, xs, v: 7, gap: 0.62 }); return 28; },
      wind: () => { const s = side(); add({ t: 'wind', z, len: 17, dir: s }); add({ t: 'pond', z: z + 4, len: 11, x: s * 3.1, w: 1.8 }); coins(z + 5, 5, -s * 1.6, -s * 1.6); return 28; }
    };
    const FOES = {
      enemy: () => { add({ t: 'enemy', z, x: 0, wide: true, n: 1, fill: crowN(foeF()) }); return 14; },
      side: () => { const s = side(); add({ t: 'enemy', z, x: s * 2.3, n: 1, fill: crowN(foeF() * 1.25) }); coins(z - 2, 4, -s * 2.4, -s * 2.4); return 14; },
      walk: () => { add({ t: 'enemy', z, x: 0, amp: 2.5, sp: 1.3 + diff * 0.5, ph: R() * 6, n: 1, fill: crowN(foeF() * 1.2) }); return 14; },
      rush: () => { let s = side(); for (let i = 0; i < 2; i++) { add({ t: 'enemy', z: z + 10 + i * 9, x: s * 2.2, rush: 5, n: 1, fill: crowN(foeF()) }); s = -s; } return 25; },
      cage: () => { const s = side(); add({ t: 'enemy', cage: true, z, x: s * 2.3, n: 1, get: 1, fill: (c, o) => { o.n = o.n0 = Math.max(1, Math.round(c * 0.15)); o.get = Math.max(4, Math.round(c * (0.35 + R() * 0.2))); } }); return 14; }
    };
    const stray = (n) => { let s = side(); for (let i = 0; i < n; i++) { add({ t: 'stray', z: z + i * 6, x: s * (1.6 + R() * 1.6), n: 1, fill: (c, o) => { o.n = Math.max(2, Math.round(Math.min(c, 150) * 0.09) + ri(0, 2)); } }); s = -s; } return 11 + (n - 1) * 6; };
    const item = () => { add({ t: 'item', k: pick(['bub', 'star', 'mag']), z: z - 5, x: side() * 2.6 }); };
    const fork = () => { // 分かれ道：あぶないほうが、もうけが大きい
      const s = side();
      add({ t: 'fork', z, len: 30, risk: s });
      add({ t: 'enemy', z: z + 12, x: s * 2.1, n: 1, fill: crowN(foeF() * 0.9) }); coins(z + 5, 6, -s * 2.1, -s * 2.1);
      add({ t: 'gate', z: z + 25, ps: [], fill: (c, o) => { const g = c < 90 ? ['x', 2] : ['+', Math.round(c * 0.13 + 6) * 5]; o.ps = [P(s * 2.05, 3.8, g), P(-s * 2.05, 3.8, ['+', Math.max(3, Math.round(c * 0.2))])]; } });
      return 42;
    };
    // ふくろの中を使いきるまで、同じものを出さない。はじめて出るコースでは、かならず出す
    const bagOf = (keys) => { let bag = []; const news = keys.filter((k) => FROM[k] === lv); return () => { if (news.length) return news.shift(); if (!bag.length) bag = keys.filter(has); return bag.splice(Math.floor(R() * bag.length), 1)[0]; }; };
    const trapKeys = Object.keys(TRAPS), trap = bagOf(trapKeys), foe = bagOf(Object.keys(FOES));
    if (kind === 'bonus') {
      gate(); add({ t: 'item', k: 'mag', z: z - 6, x: 0 });
      for (let i = 0; i < 7; i++) {
        const s = side(); coins(z, 9, s * 2.8, -s * 2.8); z += 13;
        if (i % 3 === 1) { gate(); } else if (i % 3 === 2) z += TRAPS.pad(); else z += stray(2);
      }
    } else {
      const n = kind === 'hard' ? 6 : 3 + Math.min(4, Math.floor((lv + 2) / 4)), nestAt = has('nest') ? Math.max(1, Math.floor(n / 2)) : -1, forkAt = has('fork') && kind !== 'hard' && (lv === FROM.fork || R() < 0.55) ? ri(1, n - 1) : -1;
      for (let i = 0; i < n; i++) {
        if (i === nestAt) { const a = CARDS.slice(), o = []; for (let j = 0; j < 3; j++) o.push(a.splice(Math.floor(R() * a.length), 1)[0]); add({ t: 'nest', z: z - 3, opts: o }); z += 8; }
        if (kind === 'maigo') { z += stray(4); if (i % 3 === 0) gate(); } else gate();
        if (i === 0 && lv < 12 && lv > 1) gate();
        if (has('item') && (lv === FROM.item ? i === 1 : R() < 0.4)) item();
        if (i === forkAt) { z += fork(); continue; }
        if (has('dash') && (lv === FROM.dash ? i === 1 : R() < 0.14)) { add({ t: 'dash', z, x: side() * 2, w: 2.6, len: 2.4 }); z += 12; z += FOES.enemy(); continue; }
        const tr = has('pond') && (kind === 'hard' || (lv < 6 ? i % 2 === (lv > 3 ? 1 : 0) : R() < 0.58));
        if (tr) { z += TRAPS[trap()](); if (kind === 'hard' && has('spin')) z += TRAPS[trap()](); }
        else if (lv === 1) { coins(z - 5, 6, -2, 2); z += 6; if (i > 0) z += FOES.enemy(); }
        else if (R() < 0.22 && kind !== 'maigo') z += stray(3);
        else z += FOES[foe()]();
      }
      if (R() < 0.6) gate();
    }
    if (end === 'boss') add({ t: 'enemy', z: z + 5, x: 0, wide: true, boss: BOSSES[(lv / 5 - 1) % 5], n: 1, fill: (c, o) => { o.n = o.n0 = Math.max(12, Math.round(c * 4)); o.c = c; o.per = 2.5 - diff * 0.6; } });
    items.sort((a, b) => a.z - b.z);
    return { items, len: z + (end === 'boss' ? 14 : 3), boss: end === 'boss', kind, end };
  }
  const FROM_AT = (lv, ks) => ks.find((k) => FROM[k] === lv);
  const copy = (o) => { const c = Object.assign({}, o); delete c.fill; if (o.ps) c.ps = o.ps.map((p) => Object.assign({}, p)); return c; };

  // 上手な人のまねで走らせながら、ゲートやカラスの数を決める。だから、どのコースも必ずクリアできる
  const chosen = new Map();
  function author(opt) {
    const key = opt.day || opt.level;
    if (chosen.has(key)) return chosen.get(key);
    let co;
    for (let v = 0; v < 10; v++) { co = tryOut(opt, v); if (co.ok) break; }
    chosen.set(key, co);
    if (chosen.size > 40) chosen.delete(chosen.keys().next().value);
    return co;
  }
  function tryOut(opt, v) {
    const co = plan(opt, v), st = make({ day: opt.day, level: opt.level, start: opt.day ? DAILY_START : idealStart(opt.level) }, Object.assign({ ideal: 1 }, co));
    st.status = 'play';
    let i = 0, f = 0, tx = 0;
    while ((st.status === 'play' || st.status === 'card') && !ENDING[st.phase] && st.t < 240) {
      while (i < co.items.length && co.items[i].z - st.z < 13.2) {
        const d = co.items[i], q = st.items[i];
        if (d.fill) { d.fill(Math.max(1, Math.round(st.count)), d); Object.assign(q, copy(d)); }
        i++;
      }
      if (st.status === 'card') choose(st, bestCard(st.cardOpts));
      if (f++ % 6 === 0) tx = aim(st);
      step(st, 1 / 60, tx); st.ev.length = 0;
    }
    co.ideal = Math.max(1, st.count); co.ok = st.status !== 'lose' && st.t < 240 && st.count >= 30 && st.trapLost < st.max * 0.35;
    return co;
  }
  const newRun = (opt) => make(opt, author(opt));
  const bestCard = (o) => { const rank = ['egg', 'atk', 'guard', 'calm', 'gate', 'revive', 'mag', 'coin']; return o.reduce((a, b, i) => (rank.indexOf(b) < rank.indexOf(o[a]) ? i : a), 0); };

  const ENDING = { climb: 1, jump: 1, fly: 1, tug: 1 };
  function make(opt, co) {
    const st = { mode: opt.day ? 'daily' : 'level', level: opt.level || 0, day: opt.day || '', status: 'ready', phase: 'run', t: 0, z: 0, x: 0, y: 0, air: 0,
      count: opt.start, max: opt.start, kids: [], items: co.items.map((o, i) => Object.assign(copy(o), { id: i })), len: co.len, boss: co.boss, kind: co.kind, end: co.end, ideal: co.ideal,
      foe: null, acc: 0, owe: 0, step: 0, climb: 0, goal: 0, left: [], mult: 1, ev: [], R: rng(7),
      job: '', cards: {}, cardOpts: null, lead: opt.lead || '', leadLv: opt.leadLv || 1, dash: 0, star: 0, bub: 0, mag: 0, side: 0, egg: 0,
      coins: 0, trapLost: 0, tally: { coin: 0, crow: 0, stray: 0, item: 0, jump: 0, gate: 0 }, atk: null, fever: 0 };
    if (st.lead === 'swallow') st.bub = 6 + st.leadLv * 1.5;
    fit(st);
    for (const k of st.kids) { const s = slot(k.i, st.kids.length); k.x = s[0]; k.z = s[1]; }
    return st;
  }
  // なかま・おまもり・役わりの効きめ
  const has = (st, k) => !!st.cards[k];
  const power = (st) => (st.job === 'big' ? 1.5 : 1) * (has(st, 'atk') ? 1.4 : 1) * (st.lead === 'ostrich' ? 1.1 + st.leadLv * 0.04 : 1) * (st.dash > 0 ? 3 : 1);
  const guard = (st, o) => {
    let miss = 1;
    if (has(st, 'guard')) miss *= 0.5;
    if (st.lead === 'hen') miss *= 0.8 - st.leadLv * 0.05;
    if (st.lead === 'duck' && o.t === 'pond') miss *= 0.5 - st.leadLv * 0.07;
    return 1 - miss;
  };
  const safe = (st) => st.star > 0 || st.bub > 0;
  function choose(st, i) {
    const k = st.cardOpts[i];
    st.cards[k] = 1; st.cardOpts = null; st.status = 'play';
    if (k === 'calm') for (const o of st.items) if (o.t === 'enemy' && !o.done && !o.cage && !o.boss) o.n = o.n0 = Math.max(1, Math.round(o.n * 0.7));
    st.ev.push({ t: 'card', k });
  }

  // ひよこの並ぶ場所（ひまわりの種の並び。少したて長）
  const SEED = Array.from({ length: SHOW + 1 }, (_, i) => [Math.cos(i * 2.39996) * Math.sqrt(i) * 0.85, Math.sin(i * 2.39996) * Math.sqrt(i) * 1.2]);
  function slot(i, n) { const c = Math.min(0.27, 2.0 / Math.sqrt(n)); return [SEED[i][0] * c, SEED[i][1] * c]; }
  // 数に合わせて、画面に出すひよこを増やしたり減らしたりする
  function fit(st) {
    const want = Math.min(SHOW, Math.max(0, Math.round(st.count)));
    while (st.kids.length > want) st.kids.pop();
    while (st.kids.length < want) {
      const from = st.kids.length ? st.kids[Math.floor(st.R() * st.kids.length)] : { x: st.x, z: 0 };
      st.kids.push({ x: from.x, z: from.z, born: st.t || null });
    }
    st.kids.forEach((k, i) => { k.i = i; });
  }
  function grow(st, n) { st.count = Math.min(MAX, st.count + n); st.max = Math.max(st.max, st.count); fit(st); }
  function lose(st, k) {
    // 画面のひよこ k 羽分がいなくなる
    const w = st.count / Math.max(1, st.kids.length + k), was = st.count;
    st.count = st.kids.length ? Math.max(st.kids.length, Math.round(st.count - k * w)) : 0;
    st.trapLost += was - st.count;
    st.kids.forEach((q, i) => { q.i = i; });
  }
  const panelX = (p, t) => (p.amp ? p.amp * Math.sin(t * p.sp + p.ph) : p.x);
  const ballX = (o, t) => o.amp * Math.sin(t * o.sp + o.ph);
  const foeX = (o, t) => (o.amp ? o.amp * Math.sin(t * o.sp + o.ph) : o.x);
  // こちらへ向かってくるもの（丸太・とっしんガラス）の、いまの位置
  const zOf = (o, t) => (o.t0 == null ? o.z : o.z - (o.v || o.rush) * (t - o.t0));
  const shots = (o, t) => (o.t0 == null ? [] : o.xs.map((x, i) => { const ti = o.t0 + i * o.gap; return t < ti ? null : { x, z: o.z - 0.8 - o.v * (t - ti) }; }).filter(Boolean));
  // トゲ：3列が順番に出る。0〜1 の出ぐあい（0.5をこえると当たる）
  const spikeUp = (o, i, t) => { const u = ((t / o.per + o.ph + i / 3) % 1 + 1) % 1; return u < 0.08 ? u / 0.08 : u < 0.42 ? 1 : u < 0.5 ? 1 - (u - 0.42) / 0.08 : 0; };
  // 群れが着くころに、その列のトゲが出ているか（床の色で知らせる）
  const spikeHit = (st, o, i) => { const at = st.t + Math.max(0, o.z - st.z) / (SPEED * (st.dash > 0 || st.star > 0 ? 1.6 : 1)); return [-0.12, 0, 0.12, 0.24, 0.34].some((d) => spikeUp(o, i, at + d) > 0.5); };
  const inZone = (a, x) => a.zones.some((q) => Math.abs(x - q[0]) < q[1] / 2);

  // ---------- 上手な人のまね：いくつかの場所を見くらべて、いちばんよいところへ向かう ----------
  function aim(st) {
    const near = st.items.filter((o) => !o.done && o.t !== 'nest' && zOf(o, st.t) + (o.len || 0) + 1.5 > st.z && zOf(o, st.t) - st.z < 14);
    const r = radius(st.count) * 0.85, sp = SPEED * (st.dash > 0 || st.star > 0 ? 1.6 : 1);
    let best = st.x, bs = -1e9;
    for (let x = -3.4; x <= 3.41; x += 0.4) {
      let s = -Math.abs(x - st.x) * 0.012 - Math.abs(x) * 0.002;
      if (st.atk && st.atk.t > 0) s -= [-1, -0.5, 0, 0.5, 1].filter((a) => inZone(st.atk, x + a * r)).length;
      for (const o of near) {
        const z = zOf(o, st.t), v = sp + (o.t0 != null && (o.v || o.rush) && o.t !== 'cannon' ? (o.v || o.rush) : 0), d = Math.max(0, z - st.z), at = st.t + d / v;
        s += worth(st, o, x, at, r, z) / Math.pow(1 + d * 0.5, 1.5);
      }
      if (st.x * x < 0 && st.side) s -= 5;
      if (s > bs) { bs = s; best = x; }
    }
    return best;
  }
  function worth(st, o, x, at, r, z) {
    const c = st.count, over = (f) => { let n = 0; for (const a of [-1, -0.5, 0, 0.5, 1]) if (f(clamp(x + a * r, -HALF, HALF))) n++; return -n * 0.6; };
    if (o.t === 'gate') {
      const p = o.ps.find((q) => Math.abs(x - panelX(q, at)) <= q.w / 2 - 0.15); if (!p) return 0;
      if (p.op === 'job') return st.job ? 0 : p.v === 'big' ? 0.3 : 0.2;
      if (p.op === '?') return 0.2;
      if (p.grow) return clamp((p.op === '+' ? p.v : -p.v) + p.grow * Math.max(0, at - st.t) * 0.8, -c, c) / c;
      return Math.min(3, (apply(c, p.op, p.v) - c) / c);
    }
    if (o.t === 'coin') return Math.abs(x - o.x) < r + 0.4 ? 0.015 : 0;
    if (o.t === 'stray') return Math.abs(x - o.x) < r * 0.8 + 0.6 ? o.n / c + 0.05 : 0;
    if (o.t === 'item') return Math.abs(x - o.x) < r * 0.8 + 0.5 ? 0.15 : 0;
    if (o.t === 'dash') return Math.abs(x - o.x) < o.w / 2 ? 0.4 : 0;
    if (o.t === 'pad') return Math.abs(x - o.x) < o.w / 2 ? 3 : 0;
    if (o.t === 'fork') return x * o.risk > 0 ? 0.4 : 0;
    if (safe(st) && !o.boss) return 0;
    if (o.t === 'enemy') { if (o.wide) return 0; const hit = Math.abs(x - foeX(o, at)) < radius(o.n) + r + 0.2; return hit ? (o.cage ? (c > o.n * 1.5 ? (o.get - o.n) / c : -1) : -1.2 * o.n / c - 0.2) : 0; }
    if (o.t === 'pond') return st.air > 0 && o.river ? 0 : over((q) => Math.abs(q - o.x) < o.w / 2 + 0.1) * 2;
    if (o.t === 'spin') return over((q) => Math.abs(q - o.x) < o.arm + 0.15);
    if (o.t === 'ball' || o.t === 'hammer') return over((q) => Math.abs(q - ballX(o, at)) < o.r + 0.5);
    if (o.t === 'spike') return over((q) => [at - 0.2, at, at + 0.2, at + 0.35].some((t) => spikeUp(o, clamp(Math.floor((q + HALF) / (HALF * 2 / 3)), 0, 2), t) > 0.3)) - (Math.abs(((x + HALF) / (HALF * 2 / 3)) % 1 - 0.5) * 0.1);
    if (o.t === 'paw') return o.lx == null ? 0 : over((q) => Math.abs(q - o.lx) < o.w / 2 + 0.2);
    if (o.t === 'log') return over((q) => Math.abs(q - o.x) < o.w / 2 + 0.1);
    if (o.t === 'wind') { const w = x + (z <= st.z ? o.dir * 1.3 : 0); return -Math.abs(w + o.dir * 0.9) * 0.6; }
    if (o.t === 'cannon') { let s = 0; for (const q of shots(o, st.t)) if (q.z > st.z - 1.5 && q.z < st.z + 11) s += over((u) => Math.abs(u - q.x) < 0.8) / (1 + Math.max(0, q.z - st.z) * 0.3); return s * 4; }
    return 0;
  }

  // ---------- 進行 ----------
  function step(st, dt, tx) {
    if (st.status !== 'play') return;
    st.t += dt;
    if (st.phase === 'climb') return climb(st, dt);
    if (st.phase === 'jump' || st.phase === 'fly') return bigJump(st, dt);
    if (st.phase === 'tug') return tug(st, dt);
    for (const k of ['dash', 'star', 'bub', 'mag']) st[k] = Math.max(0, st[k] - dt);
    let lo = -HALF + 0.6, hi = HALF - 0.6;
    if (st.side) { if (st.side < 0) hi = -0.9; else lo = 0.9; }
    tx = clamp(tx, lo, hi);
    const wind = st.phase === 'run' && !safe(st) && st.items.find((o) => o.t === 'wind' && st.z > o.z && st.z < o.z + o.len);
    const vx = 13 * dt;
    st.x += clamp((tx - st.x) * Math.min(1, dt * (wind ? 5 : 16)), -vx, vx) + (wind ? wind.dir * dt * 6.5 : 0);
    st.x = clamp(st.x, lo, hi);
    if (st.phase === 'fight') fight(st, dt); else st.z += SPEED * (st.dash > 0 || st.star > 0 ? 1.6 : 1) * dt;
    if (st.air > 0) { st.air = Math.max(0, st.air - dt); const u = 1 - st.air / st.airT; st.y = 4 * 2.3 * u * (1 - u); } else st.y = 0;
    if (has(st, 'egg') && st.phase === 'run') { st.egg += dt * Math.max(1, Math.min(st.count, 200) * 0.02); if (st.egg >= 1) { const n = Math.floor(st.egg); st.egg -= n; grow(st, n); } }
    const n = st.kids.length, k1 = 1 - Math.exp(-dt * 9);
    let a = -HALF + 0.2, b = HALF - 0.2;
    if (st.side) { if (st.side < 0) b = -0.25; else a = 0.25; }
    for (const k of st.kids) {
      const s = slot(k.i, n), gx = clamp(st.x + s[0], a, b), gz = s[1] + (st.phase === 'fight' ? 0.5 : 0);
      k.x += (gx - k.x) * k1; k.z += (gz - k.z) * k1;
    }
    if (st.phase === 'run') hazards(st, dt);
    if (st.count <= 0) {
      if (has(st, 'revive')) { st.cards.revive = 0; st.count = 0; st.kids.length = 0; grow(st, Math.max(3, Math.round(st.max * 0.25))); st.bub = 3; st.ev.push({ t: 'revive' }); }
      else { st.count = 0; st.kids.length = 0; st.status = 'lose'; st.ev.push({ t: 'lose' }); return; }
    }
    if (st.phase === 'run' && st.z >= st.len) {
      st.final = st.count; st.side = 0; st.y = 0;
      const q = st.count / st.ideal;
      if (st.end === 'goal') { st.status = 'clear'; st.ev.push({ t: 'clear' }); }
      else if (st.end === 'boss') { st.mult = Math.round((2 + 3 * Math.min(1, q)) * 10) / 10; st.status = 'clear'; st.ev.push({ t: 'clear' }); }
      else if (st.end === 'stairs') { st.phase = 'climb'; st.goal = clamp(Math.floor(q / 1.05 * STEPS), 1, STEPS); st.per = st.kids.length / st.goal; st.ev.push({ t: 'climb' }); }
      else { st.phase = st.end; st.pt = 0; st.taps = 0; st.rope = 0; st.ev.push({ t: st.end }); }
    }
  }
  // 画面のひよこのうち、f に当てはまるものがいなくなる
  function sweep(st, o, f, p) {
    if (safe(st)) return 0;
    // 1つのしかけでいなくなるのは、多くても群れの6割まで（のこりは、あわてて逃げのびる）
    if (o.left == null) o.left = Math.ceil(st.kids.length * 0.6);
    const g = guard(st, o); let hit = 0;
    for (let i = st.kids.length - 1; i >= 0; i--) {
      const k = st.kids[i];
      if (k.safe > st.t || !f(k.x, st.z + k.z)) continue;
      if (o.left <= 0) { k.safe = st.t + 1; continue; }
      if (st.R() < g || (p && st.R() > p)) { k.safe = st.t + 1; continue; }
      st.ev.push({ t: 'hit', x: k.x, z: st.z + k.z, by: o.t }); st.kids.splice(i, 1); hit++; o.left--;
    }
    if (hit) lose(st, hit);
    return hit;
  }
  function hazards(st, dt) {
    const r = radius(st.count), up = st.y > 0.35;
    let side = 0;
    for (const o of st.items) {
      if (o.done) continue;
      if (o.z > st.z + 34) break;
      const ahead = o.z - st.z;
      if (o.t0 == null && (o.t === 'log' || o.rush || o.t === 'cannon') && ahead < 27) o.t0 = st.t;
      const z = zOf(o, st.t), d = z - st.z;
      if (o.t === 'gate') {
        for (const p of o.ps) if (p.grow && d < 12 && d > 0 && Math.abs(st.x - p.x) < p.w / 2) {
          p.acc = (p.acc || 0) + dt * p.grow * (st.lead === 'owl' ? 1.15 + st.leadLv * 0.08 : 1);
          while (p.acc >= 1) { p.acc -= 1; if (p.op === '-') { p.v--; if (p.v <= 0) { p.op = '+'; p.v = 0; } } else p.v++; }
          p.hot = st.t;
        }
        if (d <= 0) {
          o.done = true;
          const p = o.ps.find((q) => Math.abs(st.x - panelX(q, st.t)) <= q.w / 2 + 0.05);
          if (p) {
            p.used = st.t; st.tally.gate++;
            if (p.op === 'job') { st.job = p.v; st.ev.push({ t: 'job', k: p.v, x: p.x }); continue; }
            const was = st.count; let [op, v] = p.op === '?' ? p.h : [p.op, p.v];
            if (op === '+' && has(st, 'gate')) v = Math.round(v * 1.4);
            st.count = apply(st.count, op, v); st.max = Math.max(st.max, st.count); fit(st);
            st.ev.push({ t: 'gate', good: st.count >= was, d: st.count - was, x: panelX(p, st.t), q: p.op === '?' });
          }
        }
      } else if (o.t === 'enemy') {
        const er = o.boss ? 1.3 : radius(o.n), ox = foeX(o, st.t);
        if (st.job === 'seed' && !o.boss && !o.cage && d < 11 && d > 0 && Math.abs(st.x - ox) < er + 1.4) {
          // たねまきぴよ：はなれたカラスに、たねを飛ばす
          o.shot = (o.shot || 0) + dt * Math.max(3, o.n0 * 0.4);
          while (o.shot >= 1 && o.n > 1) { o.shot -= 1; o.n--; st.tally.crow++; }
          if (st.t - (st.shotT || 0) > 0.09) { st.shotT = st.t; st.ev.push({ t: 'shoot', x: ox, z }); }
        }
        if (d < -er - r) { o.done = true; continue; }
        if (!up && z - er - st.z - r * 1.1 < 0.3 && (o.wide || Math.abs(st.x - ox) < er + r * 0.8)) {
          if (st.star > 0 && !o.boss) { st.tally.crow += o.cage ? 0 : o.n; st.ev.push({ t: 'blow', x: ox, z, n: o.n }); beat(st, o); continue; }
          st.phase = 'fight'; st.foe = o; st.acc = 0; st.owe = 0; o.fx = ox; o.z = z; o.t0 = null; o.rush = 0; o.amp = 0; o.x = ox; st.atk = null; st.atkT = 1.1;
          st.ev.push({ t: 'fight', boss: o.boss, cage: o.cage }); return;
        }
      } else if (o.t === 'coin') {
        if (d < -2.5) { o.done = true; continue; }
        const m = st.mag > 0 || has(st, 'mag') ? 4 : st.lead === 'dove' ? 0.8 + st.leadLv * 0.3 : 0;
        if (Math.abs(d) < r + 0.5 + m * 0.5 && Math.abs(st.x - o.x) < r + 0.45 + m && (o.y < 0.5 || st.y > 0.4 || m > 3)) { o.done = o.got = true; const v = has(st, 'coin') ? 2 : 1; st.coins += v; st.tally.coin += v; st.ev.push({ t: 'coin', x: o.x, z: o.z, y: o.y }); }
      } else if (o.t === 'stray') {
        if (d < -3) { o.done = true; continue; }
        if (!up && Math.abs(d) < r * 1.1 + 0.6 && Math.abs(st.x - o.x) < r * 0.85 + 0.75) { o.done = o.got = true; grow(st, o.n); st.tally.stray += o.n; st.ev.push({ t: 'stray', n: o.n, x: o.x, z: o.z }); }
      } else if (o.t === 'item') {
        if (d < -3) { o.done = true; continue; }
        if (Math.abs(d) < r + 0.6 && Math.abs(st.x - o.x) < r * 0.85 + 0.65) { o.done = o.got = true; st.tally.item++; if (o.k === 'star') st.star = 4; else if (o.k === 'bub') st.bub = 8; else st.mag = 12; st.ev.push({ t: 'item', k: o.k }); }
      } else if (o.t === 'pad') {
        if (d <= 0) { o.done = true; if (Math.abs(st.x - o.x) < o.w / 2 + 0.35) { st.airT = st.air = 10.5 / SPEED; st.tally.jump++; o.used = st.t; st.ev.push({ t: 'hop' }); } }
      } else if (o.t === 'dash') {
        if (d <= 0 && Math.abs(st.x - o.x) < o.w / 2 + 0.3) { o.done = true; o.used = st.t; st.dash = 2.4; st.ev.push({ t: 'dash' }); } else if (d < -o.len) o.done = true;
      } else if (o.t === 'nest') {
        if (d <= 0) { o.done = true; st.cardOpts = o.opts; st.status = 'card'; st.ev.push({ t: 'nest' }); return; }
      } else if (o.t === 'fork') {
        if (d < -o.len) { o.done = true; continue; }
        if (d < 0) side = st.side || (st.x < 0 ? -1 : 1);
      } else if (o.t === 'wind') { if (d < -o.len) o.done = true; }
      else {
        if (d + (o.len || 0) < -6) { o.done = true; continue; }
        if (o.t === 'pond') { if (!up && st.job !== 'wing') sweep(st, o, (x, kz) => kz > z && kz < z + o.len && Math.abs(x - o.x) < o.w / 2 - 0.08); }
        else if (o.t === 'ball' || o.t === 'hammer') { const bx = ballX(o, st.t); if (!up) sweep(st, o, (x, kz) => (x - bx) ** 2 + (kz - z) ** 2 < (o.r + 0.12) ** 2); }
        else if (o.t === 'spike') { if (!up && st.job !== 'wing') sweep(st, o, (x, kz) => kz > z && kz < z + o.len && spikeUp(o, clamp(Math.floor((x + HALF) / (HALF * 2 / 3)), 0, 2), st.t) > 0.5); }
        else if (o.t === 'log') { if (!up) sweep(st, o, (x, kz) => Math.abs(kz - z) < 0.5 && Math.abs(x - o.x) < o.w / 2); }
        else if (o.t === 'paw') {
          if (o.lx == null && d < 8.2) { o.lx = clamp(st.x, -HALF + o.w / 2, HALF - o.w / 2); o.lt = st.t; st.ev.push({ t: 'warn' }); }
          if (!o.hit && d < 0.2) { o.hit = st.t; st.ev.push({ t: 'slam', x: o.lx, z }); if (!up) sweep(st, o, (x, kz) => Math.abs(x - o.lx) < o.w / 2 && Math.abs(kz - z) < 2.2); }
        } else if (o.t === 'cannon') {
          for (const q of shots(o, st.t)) if (q.z > st.z - 4 && q.z < st.z + 4) sweep(st, o, (x, kz) => !up && (x - q.x) ** 2 + (kz - q.z) ** 2 < 0.55);
          if (d < r + 0.8 && Math.abs(st.x - o.x) < r + 0.9) { o.done = o.got = true; st.ev.push({ t: 'blow', x: o.x, z, n: 6 }); st.tally.crow++; }
        } else if (o.t === 'spin') {
          const a = st.t * o.sp + o.ph, ca = Math.cos(a), sa = Math.sin(a);
          if (!up) sweep(st, o, (x, kz) => { const dx = x - o.x, dz = kz - z; return Math.abs(dx * ca + dz * sa) < o.arm + 0.1 && Math.abs(-dx * sa + dz * ca) < 0.3; });
        }
      }
    }
    st.side = side;
  }
  function beat(st, o) {
    o.done = true; o.n = 0; st.foe = null; st.phase = 'run'; st.atk = null;
    if (o.cage) { grow(st, o.get); st.tally.stray += o.get; st.ev.push({ t: 'stray', n: o.get, x: o.x, z: o.z, cage: true }); } else st.ev.push({ t: o.boss ? 'boss' : 'beat', k: o.boss });
  }
  function shrink(st, k) {
    // 前のほうのひよこから k 羽いなくなる
    st.count = Math.max(0, st.count - k);
    const want = Math.min(SHOW, st.count);
    while (st.kids.length > want) { let b = 0; for (let i = 1; i < st.kids.length; i++) if (st.kids[i].z > st.kids[b].z) b = i; st.kids.splice(b, 1); }
    st.kids.forEach((q, i) => { q.i = i; });
  }
  function fight(st, dt) {
    const o = st.foe;
    if (o.boss) return bossFight(st, o, dt);
    const pw = o.cage ? 1 : power(st);
    st.acc += dt * Math.max(14, Math.min(o.n0, 400) * 1.1) * (st.dash > 0 ? 2.5 : 1);
    const k = Math.min(Math.floor(st.acc), o.n, Math.ceil(st.count * pw));
    if (k <= 0) return;
    st.acc -= k; o.n -= k; if (!o.cage) st.tally.crow += k;
    st.owe += k / pw; const q = Math.min(Math.floor(st.owe + 1e-6), st.count); st.owe -= q; shrink(st, q);
    st.ev.push({ t: 'clash', k, x: o.x * 0.5 + st.x * 0.5, z: st.z + radius(st.count), cage: o.cage });
    if (o.n <= 0) beat(st, o);
  }
  // ボス：群れはつつき続ける。ボスは、地面に赤く予告してから攻撃してくるので、左右によける
  function bossFight(st, o, dt) {
    const pw = power(st) * (st.job === 'seed' ? 1.25 : 1), rage = o.n < o.n0 * 0.4;
    st.acc += dt * st.count * pw * 0.55 * (st.star > 0 ? 2 : 1);
    const k = Math.min(Math.floor(st.acc), o.n);
    if (k > 0) { st.acc -= k; o.n -= k; st.ev.push({ t: 'clash', k: Math.min(2, k), x: st.x, z: st.z + 1.4, boss: true }); }
    if (!safe(st)) st.owe += dt * o.c * 0.012;
    if (st.owe >= 1) { const q = Math.floor(st.owe); st.owe -= q; shrink(st, q); }
    if (o.n <= 0) { beat(st, o); return; }
    if (st.atk) {
      st.atk.t -= dt;
      if (st.atk.t <= 0 && !st.atk.hit) {
        st.atk.hit = st.t; st.ev.push({ t: 'slam', x: st.atk.zones[0][0], z: st.z, boss: o.boss });
        const a = st.atk; sweep(st, { t: 'boss' }, (x) => inZone(a, x), 0.6);
      }
      if (st.atk.t < -0.35) { st.atkN = (st.atkN || 0) + 1; st.atk = null; st.atkT = (rage ? 0.45 : 0.9) * (o.boss === 'panda' && st.atkN % 3 ? 0.35 : 1); }
      return;
    }
    st.atkT -= dt;
    if (st.atkT > 0) return;
    const s = st.R() < 0.5 ? -1 : 1, W3 = HALF * 2 / 3, at = clamp(st.x, -2.4, 2.4); let zones;
    if (o.boss === 'king') zones = [[s * 2, 4]];
    else if (o.boss === 'owl') { const f = Math.floor(st.R() * 3); zones = [0, 1, 2].filter((i) => i !== f).map((i) => [(i - 1) * W3, W3]); }
    else if (o.boss === 'boar') zones = [[at, 3.6]];
    else if (o.boss === 'panda') zones = [[at, 2.7]];
    else zones = st.R() < 0.5 ? [[0, 3.8]] : [[-3, 2.2], [3, 2.2]];
    st.atk = { t: (rage ? 0.8 : 1) * (o.per / 2.5), T: (rage ? 0.8 : 1) * (o.per / 2.5), zones, k: o.boss }; st.ev.push({ t: 'warn' });
  }

  // ---------- ゴール ----------
  function gather(st, dt, tight) {
    const n = st.kids.length; st.x += (0 - st.x) * Math.min(1, dt * 6);
    for (const k of st.kids) { const s = slot(k.i, n); k.x += (st.x + s[0] - k.x) * Math.min(1, dt * 9); k.z += (s[1] * tight - k.z) * Math.min(1, dt * 9); }
  }
  const endWin = (st) => { st.status = 'clear'; st.ev.push({ t: 'clear' }); };
  // 階段：1段ごとに何羽かずつのこして、上まで登る
  function climb(st, dt) {
    st.climb += dt * 5.5;
    gather(st, dt, 0.6);
    while (st.step < st.goal && st.climb >= st.step + 1) {
      st.step++; st.mult = 1 + st.step * 0.2;
      const keep = Math.round(st.per * (st.goal - st.step));
      let i = 0;
      while (st.kids.length > keep && st.kids.length > 1) { st.kids.pop(); if (i < 9) st.left.push({ s: st.step, x: ((i * 5) % 9 - 4) * 0.42 }); i++; }
      st.ev.push({ t: 'step', n: st.step });
    }
    if (st.step >= st.goal && st.climb >= st.goal + 0.8) { st.climb = st.goal + 0.8; endWin(st); }
  }
  // 大ジャンプ：動くメーターをまん中でとめるほど、遠くまでとぶ
  const meter = (st) => Math.sin(st.pt * 3.4);
  function bigJump(st, dt) {
    st.pt += dt; gather(st, dt, 0.6);
    if (st.phase === 'jump') { if (st.pt > 8) tap(st); return; }
    const T = 1 + st.dist * 0.055, u = Math.min(1, st.pt / T);
    st.far = st.dist * u; st.y = 4 * (2 + st.dist * 0.16) * u * (1 - u);
    if (u >= 1) { st.y = 0; st.mult = Math.round((1 + st.dist / 10) * 10) / 10; if (!st.landed) { st.landed = true; st.ev.push({ t: 'land' }); } if (st.pt > T + 0.7) endWin(st); }
  }
  // つなひき：数の力と、連打の力で、つなを引く
  function tug(st, dt) {
    st.pt += dt; gather(st, dt, 0.8);
    if (st.pt < 1) return;
    const q = Math.min(1.2, st.count / st.ideal);
    st.rope = clamp(st.rope + dt * (q * 0.26 - 0.08) - dt * 0.13 + 0, -0.35, 1);
    if (st.pt >= 1 + TUG || st.rope >= 1) { st.mult = Math.round((1.4 + Math.max(0, st.rope) * 3.6) * 10) / 10; st.ev.push({ t: 'land' }); endWin(st); }
  }
  function tap(st) {
    if (st.status !== 'play') return;
    if (st.phase === 'jump') { const ok = 1 - Math.abs(meter(st)); st.aim = ok; st.dist = 40 * Math.min(1, 0.6 * Math.min(1, st.count / st.ideal) + 0.4 * ok); st.phase = 'fly'; st.pt = 0; st.tally.jump++; st.ev.push({ t: 'hop', big: true, ok }); }
    else if (st.phase === 'tug' && st.pt >= 1) { st.taps++; st.rope = Math.min(1, st.rope + 0.032); st.ev.push({ t: 'pull' }); }
  }
  // ほし：ゴール / しかけで減ったのが少ない / たくさんのこした
  const starsOf = (st) => [st.status === 'clear', st.status === 'clear' && st.trapLost <= Math.max(2, st.max * 0.12), st.status === 'clear' && (st.final || st.count) >= st.ideal * 0.6];
  const reward = (level, mult) => Math.round((10 + Math.min(level, 100) * 2) * mult);

  return { HALF, SPEED, DAILY_START, STEPS, SHOW, TUG, FROM, BOSSES, CARDS, JOBS, aim, newRun, step, tap, choose, bestCard, meter, starsOf, apply, radius, panelX, ballX, foeX, zOf, shots, spikeUp, spikeHit, reward, idealStart, kindOf, endOf, author };
});
