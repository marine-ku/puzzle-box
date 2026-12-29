// りんごころりん：実の動き・線・しかけ・ステージづくり・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, W = 360, H = 600, TOP = 84, RIM = 498, GROUND = 570, R = 12, LT = 4, HALF = 36;
  // 実の種類：good はカゴに入れたいもの、bad は入れたくないもの、help はおたすけ
  const FRUITS = { red: '赤りんご', green: '青りんご', mikan: 'みかん', momo: 'もも', gold: '金りんご' }, BAD = { mushi: 1, iga: 1 }, HELP = { big: 1, clock: 1, rain: 1 };
  const GIMMICKS = [
    ['mushi', '毛虫', 'カゴに入ると、集めた実をかじられます。線でよそへ流しましょう。'],
    ['kinoko', 'はねるきのこ', '当たった実が、ぽーんとはね返ります。'],
    ['itab', 'うごく板', '左右に動く板です。実がのると、すべって落ちます。'],
    ['kaze', '山の風', '矢印が出たら、その向きに強い風がふきます。'],
    ['iga', 'いがぐり', 'よくはずむ、とげとげの実です。カゴに入ると減点です。'],
    ['karasu', 'カラス', '横から飛んできて、実をさらいます。線にぶつかると、おどろいて帰ります。'],
    ['kumo', 'くもの巣', '実がくっついて、少したってから落ちます。'],
    ['ana', '木のほら穴', '入った実が、もう1つの穴から出てきます。'],
    ['fusha', 'ふうしゃ', '回る羽根が、実をはじきます。'],
    ['futari', 'ふたりでキャッチ', 'カゴと同じ色のりんごだけが数に入ります。'],
    ['yuki', '雪の日', '引いた線が、6秒でとけて消えます。'],
    ['yoru', '月の夜', '暗くて、実と線のまわりしか見えません。']
  ];
  const GI = {}; GIMMICKS.forEach((g, i) => { GI[g[0]] = i; });
  // ワールド：[名前, とくちょうのしかけ, 後半に出るしかけ, ボス]
  const WORLDS = [
    ['はるの果樹園', ['mushi'], ['kinoko'], 'くいしんぼガラス'],
    ['きのこの森', ['kinoko'], ['itab'], 'きのこガラス'],
    ['そよかぜの丘', ['kaze'], ['iga'], 'かぜのりガラス'],
    ['あきの栗林', ['iga', 'karasu'], ['itab'], 'いがぐりガラス'],
    ['くもの古木', ['kumo'], ['ana'], 'ほらあなガラス'],
    ['ふうしゃの村', ['fusha'], ['futari'], 'くるくるガラス'],
    ['ゆきの里', ['yuki'], ['futari', 'kaze'], 'ゆきんこガラス'],
    ['つきよの畑', ['yoru'], ['ana', 'karasu'], 'つきよガラス']
  ];
  // 場所がひらくまでに集める実の数
  const OPEN = [0, 15, 40, 75, 120, 175, 240, 310], TOUR = 8, TIME = 45, PARTS = [13, 32], LAST = 10;
  const EVENTS = { boss: 'カラスのおやぶん', gold: '金りんごタイム', futari: 'ふたりでキャッチ', sky: '天気がかわった' };
  // 「どこまでも」で選べるおまもり：[名前, 説明, いくつまで]
  const CHARMS = {
    line: ['もう1本', '引ける線が1本ふえる', 2], long: ['ながい線', '線をもっと長く引ける', 1], basket: ['大きなカゴ', 'カゴの口が広くなる', 3], magnet: ['すいよせカゴ', '近くの実がカゴによってくる', 2],
    gold: ['金のたね', '金りんごがふえる', 3], calm: ['のんびりや', 'キャラがあまり歩かない', 2], slow: ['ふわふわの実', '実がゆっくり落ちる', 2], soft: ['ふかふか地面', '地面に落ちた実が、1回はねる', 1],
    guard: ['虫よけ', '毛虫といがぐりを3回ふせぐ', 9], time: ['ごちそうさま', 'カゴに入れたとき、のびる時間がふえる', 3], fever: ['おまつり', '実の雨が早く来て、長く続く', 2], twin: ['ふたごの実', 'ときどき2こ分になる', 3]
  };

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = (st) => { st.rs = (st.rs + 0x6D2B79F5) | 0; let a = st.rs, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- 1回45秒の内容 ----------
  // 13秒・32秒で切りかわり、3つに分かれる。前半は場所のしかけ、まん中は出来事、後半はしかけが増える。種（seed）で毎回変わる
  function specTime(place, seed, part, open, first) {
    const rnd = rng(seed + part * 977 + place * 31), tour = place === TOUR, a = rng(seed + 5), order = WORLDS.slice(0, open).map((_, i) => [a(), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), world = tour ? order[part % order.length] : place, Q = WORLDS[world], all = []; let ev = '';
    for (let i = 0; i < open; i++) if (i !== world) for (const g of WORLDS[i][1].concat(WORLDS[i][2])) if (!Q[1].includes(g) && !Q[2].includes(g) && !all.includes(g) && g !== 'mushi' && g !== 'futari') all.push(g);
    let gims = part === 2 ? Q[1].concat(Q[2].filter((g) => g !== 'futari')) : Q[1].slice(); if (part === 2 && all.length && (open > 2 || tour)) gims.push(all[Math.floor(rnd() * all.length)]); if (!gims.includes('mushi')) gims.push('mushi');
    if (part === 1) {
      const sky = ['kaze', 'yuki', 'yoru'].filter((g) => all.includes(g)), e = ['boss', 'gold', 'boss', 'gold']; if (sky.length) e.push('sky', 'sky'); if (open >= 4) e.push('futari', 'futari'); ev = first ? 'gold' : e[Math.floor(rnd() * e.length)];
      if (ev === 'sky') gims.push(sky[Math.floor(rnd() * sky.length)]); else if (ev === 'futari') gims.push('futari'); else if (ev === 'boss') { gims = gims.filter((g) => !['karasu', 'yoru', 'fusha', 'kumo'].includes(g)); if (!gims.includes('iga')) gims.push('iga'); }
    }
    // 物の置き場が足りなくなるので、場所をとるしかけは2つまで
    if (first) gims = part === 2 ? ['mushi'] : []; let big = 0; gims = gims.filter((g) => !['kinoko', 'itab', 'kumo', 'ana', 'fusha'].includes(g) || ++big <= (ev === 'boss' ? 1 : 2));
    return { place, world, part, ev, kind: 'time', d: Math.min(1, 0.04 + world * 0.07 + part * 0.08), gims, name: Q[0], seed: seed + part * 7793, time: TIME };
  }
  const openOf = (n) => OPEN.filter((q) => n >= q).length;
  // どこまでも：14こごとにレベルが上がり、3レベルごとに景色が変わる
  const RUN_UP = 14, MINUS = 50;
  function specRun(seed, lv) {
    const zone = Math.floor((lv - 1) / 3), a = rng(seed + 11), order = WORLDS.map((_, i) => [a(), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), world = zone === 0 ? 0 : order[(zone - 1) % 8], rnd = rng(seed + zone * 977), d = Math.min(1, (lv - 1) / 16), gims = ['mushi'], all = GIMMICKS.map((g) => g[0]).filter((g) => g !== 'futari');
    if (zone) { gims.push(...WORLDS[world][1].filter((g) => g !== 'mushi')); while (gims.length < Math.min(4, 2 + Math.floor(zone / 2))) { const g = all[Math.floor(rnd() * all.length)]; if (!gims.includes(g)) gims.push(g); } } let big = 0;
    return { n: lv, world, kind: 'run', d, gims: gims.filter((g) => !['kinoko', 'itab', 'kumo', 'ana', 'fusha'].includes(g) || ++big <= 2), name: WORLDS[world][0], seed: seed + zone * 7793, time: 50, zone };
  }

  // ---------- ステージをつくる ----------
  function base(mode, sp) {
    const st = { v: 1, mode, sp, world: sp.world, t: 0, left: sp.time, status: 'play', rs: sp.seed + 91, items: [], lines: [], objs: [], chars: [], tally: {}, chain: 0, best: 0, bads: 0, catches: 0, coin: 0, score: 0, charms: {}, guard: 0, fever: 0, big: 0, next: 0.4, lastX: 180, crowT: 5, crow: null, boss: null, beat: 0, ext: 0, seed: 0, id: 0, gold: 0 };
    setObjs(st); setChars(st); return st;
  }
  function setChars(st) {
    const two = st.sp.gims.includes('futari'), x0 = st.chars[0] ? st.chars[0].x : 180; if (st.chars.length === (two ? 2 : 1)) return;
    st.chars = two ? [{ x: Math.min(148, x0), want: 'red' }, { x: Math.max(212, x0 > 180 ? x0 : 260), want: 'green' }] : [{ x: x0, want: null }]; st.chars.forEach((c) => Object.assign(c, { tx: c.x, wait: 4 + rand(st) * 3, warn: 0, dir: 1, walk: 0 }));
  }
  function setBoss(st) { const n = 3 + Math.round(st.sp.d); st.boss = st.sp.ev === 'boss' ? { hp: n, max: n, x: 180, y: 225, r: 34, ph: rand(st) * 6, hurt: 0, cut: 8, warn: 0, eat: 0, in: 0 } : null; }
  // 途中の切りかわり
  function setPart(st, part) { st.sp = specTime(st.place, st.seed, part, st.open, st.first); st.world = st.sp.world; st.part = part; st.crow = null; setObjs(st); setChars(st); setBoss(st); if (st.boss) st.items = st.items.filter((p) => p.hang > 0 || !BAD[p.k]); }
  function setObjs(st) {
    const sp = st.sp, rnd = rng(sp.seed + 5), used = [], o = st.objs = [], has = (g) => sp.gims.includes(g);
    const spot = (r, y0, y1) => { for (let q = 0; q < 200; q++) { const x = 40 + r * 0.5 + rnd() * (W - 80 - r), y = y0 + rnd() * (y1 - y0); if (used.every((u) => hyp(u[0] - x, u[1] - y) > u[2] + r + 40)) { used.push([x, y, r]); return [x, y]; } } return null; };
    const b = sp.ev === 'boss', put = (r, y0, y1, f) => { const s = spot(r, b ? 330 : y0, b ? 400 : y1); if (s) o.push(f(s[0], s[1])); };
    if (has('fusha')) put(50, 200, 370, (x, y) => ({ t: 'fusha', x, y, l: 46, w: (rnd() < 0.5 ? -1 : 1) * lerp(1.1, 1.7, sp.d), a: rnd() * 3 }));
    if (has('itab')) put(60, 200, 380, (x, y) => ({ t: 'itab', x: W / 2, y, l: 42, amp: 95, w: lerp(0.7, 1.05, sp.d), ph: rnd() * 6, tilt: (rnd() < 0.5 ? -1 : 1) * 0.2 }));
    if (has('ana')) { const a = spot(20, 170, 260), c = spot(20, 250, 390); if (a && c && !b) { const f = rnd() < 0.5; o.push({ t: 'ana', x: a[0], y: a[1], r: 21, to: o.length + 1 }, { t: 'ana', x: c[0], y: c[1], r: 21, to: o.length }); if (f) o.reverse(); fixAna(o); } }
    if (has('kinoko')) for (let i = 0; i < (b ? 1 : sp.d > 0.35 ? 3 : 2); i++) put(24, 190, 400, (x, y) => ({ t: 'kinoko', x, y, r: 20, hit: 0 }));
    if (has('kumo')) for (let i = 0; i < 2; i++) put(28, 180, 360, (x, y) => ({ t: 'kumo', x, y, r: 26 }));
  }
  function fixAna(o) { const q = o.map((p, i) => (p.t === 'ana' ? i : -1)).filter((i) => i >= 0); if (q.length === 2) { o[q[0]].to = q[1]; o[q[1]].to = q[0]; } }
  function newTime(place, seed, open, first) { const st = base('time', specTime(place, seed, 0, open, first)); return Object.assign(st, { place, seed, open, first: first ? 1 : 0, part: 0 }); }
  const newEndless = (seed) => { const st = base('endless', specRun(seed, 1)); st.seed = seed; st.lv = 1; return st; };
  const charm = (st, k) => st.charms[k] || 0;
  const maxLines = (st) => 3 + charm(st, 'line'), maxLen = (st) => 280 * (1 + 0.25 * charm(st, 'long')), half = (st) => HALF * (st.sp.gims.includes('futari') ? 0.9 : 1) * (1 + 0.18 * charm(st, 'basket')) * (st.big > 0 ? 1.45 : 1);

  // ---------- しかけの形（時間で決まるので、先の動きも計算できる） ----------
  const windAt = (st, t) => { if (!st.sp.gims.includes('kaze')) return 0; const p = t % 9, dir = Math.floor(t / 9 + st.sp.seed) % 2 ? 1 : -1; return p > 5 && p < 8 ? dir * lerp(85, 135, st.sp.d) * Math.min(1, (p - 5) * 3, (8 - p) * 3) : 0; };
  const windSoon = (st) => { if (!st.sp.gims.includes('kaze')) return 0; const p = st.t % 9, dir = Math.floor(st.t / 9 + st.sp.seed) % 2 ? 1 : -1; return p > 3.6 && p <= 5 ? dir : 0; };
  function segsAt(o, t) {
    if (o.t === 'itab') { const x = o.x + Math.sin(t * o.w + o.ph) * o.amp, c = Math.cos(o.tilt) * o.l, s = Math.sin(o.tilt) * o.l; return [[x - c, o.y - s, x + c, o.y + s, Math.cos(t * o.w + o.ph) * o.amp * o.w, 0, 0]]; }
    if (o.t === 'fusha') { const r = []; for (let i = 0; i < 2; i++) { const a = o.a + t * o.w + i * Math.PI / 2, c = Math.cos(a) * o.l, s = Math.sin(a) * o.l; r.push([o.x - c, o.y - s, o.x + c, o.y + s, 0, 0, o.w, o.x, o.y]); } return r; }
    return [];
  }
  // 線や板との当たり。めりこんだ分を押し出して、向きを変える
  function hitSeg(p, s, th, e) {
    const dx = s[2] - s[0], dy = s[3] - s[1], q = dx * dx + dy * dy || 1, k = clamp(((p.x - s[0]) * dx + (p.y - s[1]) * dy) / q, 0, 1), cx = s[0] + dx * k, cy = s[1] + dy * k; let nx = p.x - cx, ny = p.y - cy, d = hyp(nx, ny); const m = p.r + th; if (d >= m) return 0;
    if (d < 0.01) { nx = -dy; ny = dx; if (ny > 0) { nx = -nx; ny = -ny; } d = hyp(nx, ny) || 1; p.x = cx; p.y = cy; nx /= d; ny /= d; d = 0; } else { nx /= d; ny /= d; }
    p.x += nx * (m - d); p.y += ny * (m - d); let ux = s[4] || 0, uy = s[5] || 0; if (s[6]) { ux += -s[6] * (cy - s[8]); uy += s[6] * (cx - s[7]); } const vn = (p.vx - ux) * nx + (p.vy - uy) * ny; if (vn >= 0) return 1; const b = vn < -45 ? 1 + e : 1; p.vx -= vn * b * nx; p.vy -= vn * b * ny; p.spin = (p.vx * -ny + p.vy * nx) / p.r; return -vn;
  }
  const vtOf = (st) => lerp(118, 176, st.sp.d) * (1 - 0.16 * charm(st, 'slow')) * (st.mode === 'endless' ? 1.05 : 1), BOUNCE = { iga: 0.62, mushi: 0.1 };
  // 1つの実を h 秒だけ進める。cb は、音や絵のための合図
  function move(st, p, lines, t, h, cb) {
    if (p.stuck > 0) { p.stuck -= h; if (p.stuck <= 0) { p.vx = p.vy = 0; } return 0; }
    const vt = vtOf(st) * (p.k === 'gold' ? 1.15 : p.k === 'mushi' ? 0.85 : 1), g = 330; p.vy += (g - g / vt * p.vy) * h; p.vx += (windAt(st, t) - p.vx * 0.35) * h; p.x += p.vx * h; p.y += p.vy * h; p.a += (p.spin || 0) * h; p.spin = (p.spin || 0) * (1 - h * 0.8);
    if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx) * 0.5; } else if (p.x > W - p.r) { p.x = W - p.r; p.vx = -Math.abs(p.vx) * 0.5; }
    const e = BOUNCE[p.k] === undefined ? 0.32 : BOUNCE[p.k]; for (const l of lines) { const v = hitSeg(p, l.s, LT, e); if (v > 45 && cb) cb('tap', p, v, l); }
    for (let i = 0; i < st.objs.length; i++) { const o = st.objs[i];
      if (o.t === 'kinoko') { const dx = p.x - o.x, dy = p.y - o.y, d = hyp(dx, dy) || 1; if (d < o.r + p.r) { const nx = dx / d, ny = dy / d; p.x = o.x + nx * (o.r + p.r); p.y = o.y + ny * (o.r + p.r); const vn = p.vx * nx + p.vy * ny; if (vn < 0) { const out = Math.max(190, -vn * 1.1); p.vx += (out - vn) * nx; p.vy += (out - vn) * ny; if (cb) cb('kinoko', p, 0, o); } } }
      else if (o.t === 'kumo') { if (p.web !== i && hyp(p.x - o.x, p.y - o.y) < o.r) { p.web = i; p.stuck = 1.3; if (cb) cb('kumo', p, 0, o); } }
      else if (o.t === 'ana') { if (!(p.warp > t) && hyp(p.x - o.x, p.y - o.y) < o.r) { const z = st.objs[o.to]; p.warp = t + 1.1; p.x = z.x; p.y = z.y; p.vy = Math.max(p.vy * 0.5, 20); p.vx *= 0.5; if (cb) cb('ana', p, 0, z); } }
      else for (const s of segsAt(o, t)) { const v = hitSeg(p, s, LT + 1, e); if (v > 45 && cb) cb('tap', p, v, o); }
    }
    return 0;
  }
  // カゴに入ったか
  function inBasket(st, p, y0) { if (p.vy <= 0 || y0 > RIM || p.y < RIM) return -1; const w = half(st) + (BAD[p.k] ? -5 : 3); for (let i = 0; i < st.chars.length; i++) if (Math.abs(p.x - st.chars[i].x) < w) return i; return -1; }

  // ---------- 線を引く ----------
  function fitLine(st, x0, y0, x1, y1) {
    x0 = clamp(x0, 4, W - 4); y0 = clamp(y0, TOP + 26, RIM - 14); let dx = x1 - x0, dy = y1 - y0; const d = hyp(dx, dy), m = maxLen(st); if (d > m) { dx *= m / d; dy *= m / d; } let X = clamp(x0 + dx, 4, W - 4), Y = clamp(y0 + dy, TOP + 26, RIM - 14); return [x0, y0, X, Y];
  }
  function addLine(st, s) { if (hyp(s[2] - s[0], s[3] - s[1]) < 24) return null; const l = { s, t: 0 }; st.lines.push(l); let old = null; if (st.lines.length > maxLines(st)) old = st.lines.shift(); return { l, old }; }
  function rubLine(st, x, y) { let b = -1, bd = 20; st.lines.forEach((l, i) => { const s = l.s, dx = s[2] - s[0], dy = s[3] - s[1], k = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = hyp(x - s[0] - dx * k, y - s[1] - dy * k); if (d < bd) { bd = d; b = i; } }); return b < 0 ? null : st.lines.splice(b, 1)[0]; }

  // ---------- 実をならす ----------
  function pick(st) {
    const sp = st.sp, r = rand(st), d = sp.d, has = (g) => sp.gims.includes(g); if (st.fever > 0) return rand(st) < 0.12 ? 'gold' : fruit(st);
    if (st.boss) return r < 0.5 ? 'iga' : r < 0.6 ? 'clock' : r < 0.72 && has('mushi') ? 'mushi' : fruit(st);
    let bad = has('mushi') || has('iga') ? lerp(0.16, 0.32, d) : 0; if (st.mode === 'endless') bad = lerp(0.14, 0.34, d); if (r < bad) return has('iga') && has('mushi') ? (rand(st) < 0.5 ? 'iga' : 'mushi') : has('iga') ? 'iga' : 'mushi';
    const q = rand(st); if (q < 0.045 && st.t > 6) return ['big', 'clock', 'rain'][Math.floor(rand(st) * 3)]; const au = sp.ev === 'gold' ? 0.3 : 0.035 + 0.045 * charm(st, 'gold'); if (q > 1 - au) return 'gold'; return fruit(st);
  }
  function fruit(st) {
    const sp = st.sp; if (sp.gims.includes('futari')) return rand(st) < 0.5 ? 'red' : 'green';
    const r = rand(st); return st.first && st.t < PARTS[0] ? 'red' : r < 0.62 ? 'red' : r < 0.8 ? 'green' : r < 0.9 ? 'mikan' : 'momo';
  }
  function spawn(st) { let x = 180; for (let q = 0; q < 8; q++) { x = 26 + rand(st) * (W - 52); if (Math.abs(x - st.lastX) > 55) break; } st.lastX = x; const k = pick(st); st.items.push({ id: ++st.id, k, x, y: TOP, vx: 0, vy: 0, r: k === 'gold' ? 13 : R, a: 0, spin: 0, hang: st.fever > 0 ? 0.35 : 1.15, stuck: 0, web: -1, warp: 0 }); }

  // ---------- 1こま進める ----------
  function step(st, dt) {
    const ev = [], n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n, sp = st.sp; if (st.status !== 'play') return ev;
    st.next -= dt; if (st.next <= 0 && st.items.length < 16) { spawn(st); st.next = st.fever > 0 ? 0.32 : (st.boss ? 1.05 : lerp(1.55, 1.08, sp.d) * (st.mode === 'time' ? 0.86 : 1)) * (0.75 + rand(st) * 0.5); }
    if (st.fever > 0) st.fever = Math.max(0, st.fever - dt); if (st.big > 0) st.big = Math.max(0, st.big - dt);
    if (sp.gims.includes('yuki')) for (let i = st.lines.length - 1; i >= 0; i--) if (st.lines[i].t > 6) ev.push({ t: 'melt', l: st.lines.splice(i, 1)[0] }); for (const l of st.lines) l.t += dt;
    walk(st, dt, ev); crow(st, dt, ev); if (st.boss) boss(st, dt, ev); const cb = (t, p, v, o) => ev.push({ t, x: p.x, y: p.y, v, o, k: p.k });
    for (let i = st.items.length - 1; i >= 0; i--) {
      const p = st.items[i]; if (p.hang > 0) { p.hang -= dt; if (p.hang <= 0) ev.push({ t: 'fall', x: p.x, y: p.y }); continue; } let gone = 0;
      for (let q = 0; q < n && !gone; q++) {
        const y0 = p.y; if (charm(st, 'magnet') && !BAD[p.k] && p.y > RIM - 130 && p.y < RIM) { const c = near(st, p.x); if (Math.abs(c.x - p.x) < 95) p.vx += Math.sign(c.x - p.x) * 170 * charm(st, 'magnet') * h; } move(st, p, st.lines, st.t + q * h, h, cb);
        if (st.boss && hitBoss(st, p, ev)) { gone = 1; break; } const c = inBasket(st, p, y0); if (c >= 0) { gone = 1; caught(st, p, c, ev); } else if (p.y > GROUND - p.r) { if (charm(st, 'soft') && !p.soft && !BAD[p.k]) { p.soft = 1; p.y = GROUND - p.r; p.vy = -Math.sqrt(2 * 330 * 190); p.vx += (near(st, p.x).x - p.x) * 0.35; ev.push({ t: 'kinoko', x: p.x, y: p.y }); } else { gone = 1; ev.push({ t: 'miss', x: p.x, y: GROUND, k: p.k }); } }
      }
      // 線の谷間にはまって動かない実は、しばらくすると消える（次の実が落ちてこなくなるのを防ぐ）
      if (!gone) { if (p.sx === undefined || hyp(p.x - p.sx, p.y - p.sy) > 16) { p.sx = p.x; p.sy = p.y; p.still = 0; } else if ((p.still += dt) > 4) { gone = 1; ev.push({ t: 'miss', x: p.x, y: p.y, k: p.k }); } }
      if (gone) st.items.splice(i, 1); if (st.status !== 'play') return ev;
    }
    st.t += dt; if (st.mode === 'time') { const q = PARTS.filter((a) => st.t >= a).length; if (q !== st.part && st.left > 4) { const b = st.boss; setPart(st, q); ev.push({ t: 'part', part: q, fled: !!b }); } if (!st.last && st.left <= LAST) { st.last = 1; ev.push({ t: 'last' }); } }
    if ((st.left -= dt) <= 0) { st.left = 0; st.status = 'over'; ev.push({ t: 'over' }); } else if (st.left > LAST) st.last = 0; return ev;
  }
  const near = (st, x) => st.chars.reduce((a, c) => (Math.abs(c.x - x) < Math.abs(a.x - x) ? c : a));
  function walk(st, dt, ev) {
    const slow = 1 + 0.6 * charm(st, 'calm'); st.chars.forEach((c, i) => {
      if (c.warn > 0) { c.warn -= dt; if (c.warn <= 0) c.walk = 1; return; } if (c.walk) { const v = lerp(58, 92, st.sp.d) * dt, d = c.tx - c.x; if (Math.abs(d) <= v) { c.x = c.tx; c.walk = 0; c.wait = lerp(8, 4.8, st.sp.d) * (0.7 + rand(st) * 0.7) * slow; } else c.x += Math.sign(d) * v; return; }
      if ((c.wait -= dt) <= 0) { const two = st.chars.length > 1, a = two ? (i ? 212 : 44) : 48, b = two ? (i ? 316 : 148) : W - 48; let x = c.x; for (let q = 0; q < 10; q++) { x = a + rand(st) * (b - a); if (Math.abs(x - c.x) > (two ? 34 : 70)) break; } c.tx = x; c.dir = Math.sign(x - c.x) || 1; c.warn = 0.9; ev.push({ t: 'warn', x: c.x, d: c.dir }); }
    });
  }
  function caught(st, p, c, ev) {
    const who = st.chars[c], e = { t: 'catch', x: p.x, y: RIM, k: p.k, c };
    if (BAD[p.k]) { if (st.guard > 0) { st.guard--; ev.push({ t: 'guard', x: p.x, y: RIM, k: p.k }); return; } st.bads++; st.chain = 0; let lost; if (st.mode === 'endless') { st.left = Math.max(0.01, st.left - 6); lost = '−6秒'; } else { const m = Math.min(MINUS, st.score); st.score -= m; lost = m ? '−' + m + '点' : 'ハズレ'; } ev.push({ t: 'bad', x: p.x, y: RIM, k: p.k, s: lost, c }); return; }
    if (HELP[p.k]) { if (p.k === 'big') st.big = 12; else if (p.k === 'clock') st.left += st.mode === 'endless' ? 8 : 5; else startFever(st, ev); ev.push({ t: 'help', x: p.x, y: RIM, k: p.k, c }); return; }
    if (who.want && p.k !== who.want && p.k !== 'gold') { st.chain = 0; ev.push({ t: 'wrong', x: p.x, y: RIM, k: p.k, c }); return; }
    const twin = charm(st, 'twin') && rand(st) < 0.12 * charm(st, 'twin') ? 2 : 1; st.catches++; st.chain++; st.best = Math.max(st.best, st.chain); const mul = Math.min(3, 1 + Math.floor(st.chain / 8)); e.n = (p.k === 'gold' ? 50 : 10) * mul * twin * (st.last ? 2 : 1); st.tally[p.k] = (st.tally[p.k] || 0) + twin; e.mul = mul; e.twin = twin; st.score += e.n; if (p.k === 'gold') { st.gold++; st.coin += 3; } if (st.catches % 3 === 0) st.coin++;
    if (st.mode === 'endless') { e.plus = Math.max(0.35, lerp(4, 1.7, Math.min(1, (st.lv - 1) / 11)) - Math.max(0, st.lv - 12) * 0.12) + 0.35 * charm(st, 'time') + (p.k === 'gold' ? 2 : 0); st.left = Math.min(60, st.left + e.plus); }
    ev.push(e);
    if (st.chain % (charm(st, 'fever') ? 6 : 8) === 0 && st.fever <= 0) startFever(st, ev);
    if (st.mode === 'endless' && st.catches >= st.lv * RUN_UP) { st.lv++; ev.push({ t: 'level', lv: st.lv }); }
  }
  function startFever(st, ev) { st.fever = 4.5 + 2 * charm(st, 'fever'); st.next = 0; ev.push({ t: 'fever' }); }
  // どこまでも：次のレベルへ。おまもりを1つもらう
  function offers(st) { const all = Object.keys(CHARMS).filter((k) => charm(st, k) < CHARMS[k][2]), out = [], r = rng(st.seed + st.lv * 613); while (out.length < 3 && all.length) out.push(all.splice(Math.floor(r() * all.length), 1)[0]); return out; }
  function levelUp(st, k) { const z = st.sp.zone; if (k) { st.charms[k] = charm(st, k) + 1; if (k === 'guard') st.guard += 3; } st.sp = specRun(st.seed, st.lv); st.world = st.sp.world; if (st.sp.zone !== z) { setObjs(st); st.crow = null; st.items = st.items.filter((p) => p.hang > 0); return true; } return false; }

  // ---------- カラスとボス ----------
  function crow(st, dt, ev) {
    if (!st.sp.gims.includes('karasu') || st.boss) return; const c = st.crow; if (!c) { if ((st.crowT -= dt) <= 0) { const d = rand(st) < 0.5 ? 1 : -1; st.crow = { x: d > 0 ? -30 : W + 30, y: 170 + rand(st) * 170, d, has: null, run: 0 }; ev.push({ t: 'crow', y: st.crow.y, d }); } return; }
    c.x += c.d * lerp(72, 105, st.sp.d) * (c.run ? 2.2 : 1) * dt; if (c.run || c.has) c.y -= 55 * dt; if (!c.run) { for (const l of st.lines) { const p = { x: c.x, y: c.y, r: 13, vx: 0, vy: 0 }; if (hitSeg(p, l.s, LT, 0)) { c.run = 1; c.d = -c.d; ev.push({ t: 'shoo', x: c.x, y: c.y }); if (c.has) { st.items.push({ id: ++st.id, k: c.has, x: clamp(c.x, 20, W - 20), y: c.y + 16, vx: 0, vy: 0, r: R, a: 0, spin: 0, hang: 0, stuck: 0, web: -1, warp: 0 }); c.has = null; } break; } } if (!c.has && !c.run) { const i = st.items.findIndex((p) => p.hang <= 0 && !BAD[p.k] && hyp(p.x - c.x, p.y - c.y) < 27); if (i >= 0) { c.has = st.items[i].k; st.items.splice(i, 1); ev.push({ t: 'steal', x: c.x, y: c.y }); } } }
    if (c.x < -40 || c.x > W + 40 || c.y < 40) { st.crow = null; st.crowT = lerp(9, 6, st.sp.d) * (0.7 + rand(st) * 0.6); }
  }
  function boss(st, dt, ev) {
    const B = st.boss; B.ph += dt * lerp(0.62, 0.95, st.sp.d) * (B.hurt > 0 ? 0 : 1); B.in = Math.min(1, B.in + dt); B.x = W / 2 + Math.sin(B.ph) * 112; B.y = 232 + Math.sin(B.ph * 2.3) * 14 - (1 - B.in) * 190; B.hurt = Math.max(0, B.hurt - dt); B.eat = Math.max(0, B.eat - dt);
    if (B.warn > 0) { B.warn -= dt; if (B.warn <= 0) { const l = st.lines.shift(); if (l) ev.push({ t: 'cutline', l }); B.cut = lerp(11, 7.5, st.sp.d); } } else if ((B.cut -= dt) <= 0) { if (st.lines.length) { B.warn = 1.4; ev.push({ t: 'aim' }); } else B.cut = 2; }
  }
  function hitBoss(st, p, ev) {
    const B = st.boss, d = hyp(p.x - B.x, p.y - B.y); if (d > B.r + p.r) return 0; if (p.k === 'iga') { if (B.hurt > 0) return 1; B.hp--; B.hurt = 1.1; B.warn = 0; ev.push({ t: 'hit', x: p.x, y: p.y, hp: B.hp }); if (B.hp <= 0) { st.boss = null; st.beat++; st.coin += 10; const n = 150 * (st.last ? 2 : 1); st.score += n; ev.push({ t: 'beat', x: B.x, y: B.y, n }); startFever(st, ev); } return 1; }
    if (p.k === 'mushi') return 0; B.eat = 0.5; ev.push({ t: 'eat', x: p.x, y: p.y, k: p.k }); return 1;
  }

  // ---------- 保存 ----------
  const KEEP = ['t', 'left', 'chain', 'best', 'bads', 'catches', 'coin', 'score', 'guard', 'ext', 'gold', 'lv', 'rs', 'beat', 'place', 'open', 'first', 'part', 'last'];
  function pack(st) { const g = { v: 1, mode: st.mode, seed: st.seed, tally: st.tally, charms: st.charms, hp: st.boss ? st.boss.hp : 0, cx: st.chars.map((c) => Math.round(c.x)), lines: st.lines.map((l) => l.s.map(Math.round)) }; for (const k of KEEP) g[k] = typeof st[k] === 'number' ? Math.round(st[k] * 100) / 100 : 0; return g; }
  const valid = (g) => !!(g && g.v === 1 && (g.mode === 'time' ? g.place >= 0 && g.place <= TOUR && g.open >= 1 && g.open <= 8 && (g.place === TOUR || g.place < g.open) : g.mode === 'endless' && g.lv >= 1) && g.left > 0);
  function unpack(g) {
    const st = g.mode === 'time' ? newTime(g.place, g.seed, g.open, g.first) : newEndless(g.seed); for (const k of KEEP) if (typeof g[k] === 'number') st[k] = g[k]; st.tally = Object.assign({}, g.tally); st.charms = Object.assign({}, g.charms); if (g.mode === 'endless') { st.sp = specRun(g.seed, g.lv); st.world = st.sp.world; setObjs(st); } else { setPart(st, st.part); if (!(g.hp > 0)) st.boss = null; }
    if (st.boss && g.hp > 0) st.boss.hp = Math.min(st.boss.max, g.hp); (g.cx || []).forEach((x, i) => { if (st.chars[i]) st.chars[i].x = st.chars[i].tx = clamp(x, 44, W - 44); }); st.lines = (g.lines || []).filter((s) => Array.isArray(s) && s.length === 4).slice(0, maxLines(st)).map((s) => ({ s, t: 0 })); return st;
  }
  function revive(st) { st.status = 'play'; st.left = 25; st.ext++; st.items = st.items.filter((p) => p.hang > 0); }
  // 星：点数で1〜3つ
  const GOALS = [[100, 400, 900], [100, 350, 800], [100, 350, 800], [80, 250, 600], [100, 350, 800], [80, 300, 700], [80, 300, 700], [80, 250, 600], [80, 300, 700]], goalsOf = (place) => GOALS[place], starsOf = (place, score) => goalsOf(place).filter((q) => score >= q).length;

  // ---------- 自動で遊ぶ（クリアできるかを確かめる用。人に近づけるため、考える間とねらいのずれを入れる） ----------
  function fate(st, it, lines, T) { const p = { ...it }, h = 1 / 60; let t = st.t; if (p.hang > 0) { t += p.hang; p.hang = 0; } for (let i = 0; i < 60 * (T || 7); i++) { const y0 = p.y; move(st, p, lines, t, h, null); t += h; if (st.boss) { const ph = st.boss.ph + (t - st.t) * lerp(0.62, 0.95, st.sp.d), bx = W / 2 + Math.sin(ph) * 112; if (hyp(p.x - bx, p.y - 232) < st.boss.r + p.r - 3) return 9; } const c = inBasket(st, p, y0); if (c >= 0) return c; if (p.y > GROUND) return -1; } return -1; }
  function worth(st, it, f) { const k = it.k; if (st.boss) return k === 'iga' ? (f === 9 ? 5 : f >= 0 ? -3 : 0) : BAD[k] ? (f >= 0 ? -3 : 0) : f === 9 ? 0 : f >= 0 ? 0.3 : 0; if (BAD[k]) return f >= 0 ? -3 : 0; if (f < 0) return 0; const w = st.chars[f].want; if (w && k !== w && k !== 'gold') return -0.5; return k === 'gold' ? 3 : 1; }
  function bot(st, dt, o) {
    o = o || {}; st.think = (st.think || 0) - dt; if (st.think > 0) return null; st.think = o.wait || 0.75; const its = st.items.filter((p) => p.hang < 0.4 && p.y < 420), r = () => rand(st); if (!its.length) return null;
    const val = (L) => its.reduce((a, p) => a + worth(st, p, fate(st, p, L)), 0), now = val(st.lines), keep = st.lines.length >= maxLines(st) ? st.lines.slice(1) : st.lines; let best = null, bv = now + 0.4;
    for (let q = 0; q < (o.tries === undefined ? 16 : o.tries); q++) { const p = its[Math.floor(r() * its.length)], y = clamp(p.y + 60 + r() * 220, TOP + 40, RIM - 40), a = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.7), l = lerp(80, maxLen(st), r() * r()) / 2, x = p.x + (r() - 0.5) * 60, s = fitLine(st, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l), v = val(keep.concat({ s })); if (v > bv) { bv = v; best = s; } }
    if (!best) return null; const j = o.miss === undefined ? 7 : o.miss; return fitLine(st, best[0] + (r() - 0.5) * j * 2, best[1] + (r() - 0.5) * j * 2, best[2] + (r() - 0.5) * j * 2, best[3] + (r() - 0.5) * j * 2);
  }

  root.Engine = { TAU, W, H, TOP, RIM, GROUND, R, LT, HALF, FRUITS, BAD, HELP, GIMMICKS, GI, WORLDS, OPEN, TOUR, TIME, LAST, EVENTS, CHARMS, RUN_UP, MINUS, rng, lerp, clamp, specTime, specRun, openOf, newTime, newEndless, maxLines, maxLen, half, windAt, windSoon, segsAt, fitLine, addLine, rubLine, step, offers, levelUp, pack, unpack, valid, revive, goalsOf, starsOf, bot, fate };
})(typeof window === 'undefined' ? module.exports : window);
