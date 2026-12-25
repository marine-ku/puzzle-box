// ぱくぱくホール：町づくり・穴の動き・落ちる動き・ライバル（画面に依存しない。Node.js でも動く）
// 長さの単位は、はじめの穴の半径＝1 くらい。x は右、z は手前、y は上。
(function (root) {
  'use strict';
  const PITCH = 26, ROAD = 6, MAXLV = 12;
  // 物：[記号, 名前, 段(0〜6), 半径（この大きさより大きい穴に入る）, 高さ, 点]
  const KINDS = [
    ['cone', 'コーン', 0, 0.36, 0.9, 1], ['flower', '花', 0, 0.3, 0.7, 1], ['apple', 'りんご', 0, 0.36, 0.7, 1], ['hydrant', '消火せん', 0, 0.38, 0.95, 1], ['mush', 'きのこ', 0, 0.36, 0.7, 1], ['shell', '貝がら', 0, 0.36, 0.4, 1], ['pumpkin', 'かぼちゃ', 0, 0.42, 0.7, 1], ['present', 'プレゼント', 0, 0.42, 0.8, 1], ['ball', 'ビーチボール', 0, 0.42, 0.84, 1], ['star', '星のかけら', 0, 0.4, 0.8, 1],
    ['bench', 'ベンチ', 1, 0.8, 0.9, 3], ['bush', 'しげみ', 1, 0.7, 0.95, 3], ['trash', 'ごみばこ', 1, 0.55, 1.1, 3], ['post', 'ポスト', 1, 0.55, 1.5, 3], ['hay', 'ほしくさ', 1, 0.75, 1.1, 3], ['snowman', 'ゆきだるま', 1, 0.7, 1.7, 3], ['parasol', 'パラソル', 1, 0.8, 2, 3], ['lantern', 'ちょうちん', 1, 0.6, 2, 3], ['crystal', 'クリスタル', 1, 0.7, 1.7, 3],
    ['car', 'くるま', 2, 1.3, 1.3, 8], ['tree', '木', 2, 1.1, 3, 8], ['pine', 'もみの木', 2, 1.15, 3.6, 8], ['palm', 'やしの木', 2, 1.15, 3.8, 8], ['stall', 'やたい', 2, 1.35, 2.3, 8], ['tent', 'テント', 2, 1.4, 1.7, 8], ['rover', 'たんさ車', 2, 1.3, 1.5, 8],
    ['truck', 'トラック', 3, 2, 2.2, 20], ['bus', 'バス', 3, 2.2, 2.4, 20], ['boat', 'ボート', 3, 2, 2.6, 20], ['tractor', 'トラクター', 3, 1.9, 2.2, 20], ['fountain', 'ふんすい', 3, 2.1, 2, 20], ['ufo', 'UFO', 3, 2, 1.7, 20],
    ['house', '家', 4, 2.9, 3.8, 50], ['shop', 'お店', 4, 2.9, 3.4, 50], ['barn', 'なや', 4, 3, 4, 50], ['igloo', 'かまくら', 4, 2.8, 2.6, 50], ['dome', 'ドーム', 4, 2.9, 2.9, 50],
    ['bldg', 'ビル', 5, 4, 8.5, 120], ['wind', '風車', 5, 3.8, 7.5, 120], ['light', '灯台', 5, 3.7, 9, 120], ['wheel', '観覧車', 5, 4.2, 9, 120], ['rocket', 'ロケット', 5, 3.8, 9.5, 120],
    ['tower', 'タワー', 6, 5.4, 15, 300], ['castle', 'お城', 6, 5.9, 10, 300]
  ];
  const ID = {}; KINDS.forEach((k, i) => { ID[k[0]] = i; });
  // 町の種類：段ごとに置く物
  const THEMES = [
    { name: 'まちなか', t: [['cone', 'apple', 'flower', 'hydrant'], ['bench', 'bush', 'trash', 'post'], ['car', 'tree', 'stall'], ['truck', 'bus', 'fountain'], ['house', 'shop'], ['bldg', 'wheel'], ['tower']], car: ['car', 'car', 'truck', 'bus'] },
    { name: 'のうじょう', t: [['flower', 'pumpkin', 'apple', 'mush'], ['hay', 'bush', 'bench'], ['tree', 'car', 'stall'], ['tractor', 'truck'], ['barn', 'house'], ['wind'], ['castle']], car: ['tractor', 'car', 'truck'] },
    { name: 'なつのビーチ', t: [['shell', 'ball', 'flower', 'apple'], ['parasol', 'trash', 'bush'], ['palm', 'car', 'stall'], ['boat', 'bus'], ['shop', 'house'], ['light', 'wheel'], ['castle']], car: ['car', 'bus', 'car'] },
    { name: 'ゆきの村', t: [['present', 'mush', 'cone', 'apple'], ['snowman', 'bench', 'post'], ['pine', 'car', 'tent'], ['truck', 'fountain'], ['igloo', 'house'], ['light', 'wind'], ['castle']], car: ['car', 'truck', 'car'] },
    { name: 'おまつり', t: [['apple', 'ball', 'present', 'flower'], ['lantern', 'bench', 'bush'], ['stall', 'tent', 'tree'], ['fountain', 'truck'], ['shop', 'house'], ['wheel'], ['castle', 'tower']], car: ['car', 'truck', 'bus'] },
    { name: 'つきの基地', t: [['star', 'cone', 'mush', 'ball'], ['crystal', 'lantern', 'trash'], ['rover', 'tent'], ['ufo', 'truck'], ['dome', 'igloo'], ['rocket'], ['tower']], car: ['rover', 'rover', 'truck'] }
  ];
  const UPS = [['size', 'はじめの大きさ', 10], ['speed', 'はやさ', 10], ['magnet', 'すいよせ', 10], ['time', '時間', 10]];
  const upCost = (n) => Math.round(60 * Math.pow(1.55, n) / 10) * 10;

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // ---------- 穴の大きさ ----------
  const NEED = [0, 9, 26, 58, 112, 200, 340, 560, 900, 1400, 2150, 3300];   // その大きさになる点の合計
  const levelOf = (xp) => { let l = 1; while (l < MAXLV && xp >= NEED[l]) l++; return l; };
  const radiusOf = (lv, up) => 0.95 * Math.pow(1.215, lv - 1) * (1 + 0.035 * (up || 0));

  // ---------- 町づくり ----------
  function town(seed, n, theme) {
    const T = THEMES[theme], rnd = rng(seed), ri = (k) => Math.floor(rnd() * k), W = n * PITCH + ROAD, half = W / 2, objs = [], blocks = [];
    const pick = (tier) => T.t[tier][ri(T.t[tier].length)];
    const put = (k, x, z, rot, free) => {
      const id = ID[k], r = KINDS[id][3];
      if (Math.abs(x) + r * 0.7 > half || Math.abs(z) + r * 0.7 > half) return false;
      if (!free) for (const o of objs) { const d = (r + KINDS[o.k][3]) * 0.86; if ((o.x - x) ** 2 + (o.z - z) ** 2 < d * d) return false; }
      objs.push({ k: id, x, z, x0: x, z0: z, rot: rot || 0, v: ri(6), s: 0 }); return true;
    };
    const start = [0, 0], c = (n - 1) / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const bx = (i - c) * PITCH, bz = (j - c) * PITCH, H = (PITCH - ROAD) / 2, edge = Math.max(Math.abs(i - c), Math.abs(j - c)) / Math.max(1, c);
      const first = i === Math.floor(c) && j === Math.floor(c);
      let type = first ? 'park' : ['homes', 'homes', 'shops', 'tall', 'park', 'mix', 'lot'][ri(7)]; if (!first && edge > 0.9 && rnd() < 0.35) type = 'tall'; if (n > 2 && i === n - 1 && j === 0) type = 'big';
      blocks.push({ x: bx, z: bz, type });
      if (first) { start[0] = bx; start[1] = bz; }
      const near = (x, z) => first && Math.hypot(x - bx, z - bz) < 2.2;
      const scatter = (tier, m, spread) => { for (let q = 0, t = 0; q < m && t < m * 6; t++) { const x = bx + (rnd() - 0.5) * 2 * H * (spread || 0.94), z = bz + (rnd() - 0.5) * 2 * H * (spread || 0.94); if (near(x, z)) continue; if (put(pick(tier), x, z, tier > 0 ? ri(4) * Math.PI / 2 : rnd() * 6.28)) q++; } };
      const cluster = (tier, m) => { const k = pick(tier), a = bx + (rnd() - 0.5) * H * 1.3, b = bz + (rnd() - 0.5) * H * 1.3, w = 2 + ri(3), g = KINDS[ID[k]][3] * 2.3; for (let q = 0; q < m; q++) { const x = a + (q % w) * g, z = b + Math.floor(q / w) * g; if (!near(x, z) && Math.abs(x - bx) < H && Math.abs(z - bz) < H) put(k, x, z, 0); } };
      if (type === 'homes') { const g = 5.4; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (rnd() < 0.86) put(pick(4), bx + sx * g, bz + sz * g, sz > 0 ? 0 : Math.PI); scatter(2, 3); scatter(1, 6); cluster(0, 6); scatter(0, 8); }
      else if (type === 'shops') { const k = pick(4); for (const s of [-6.2, 0, 6.2]) put(k, bx + s, bz - 6, 0); cluster(2, 4); scatter(2, 3); scatter(1, 8); cluster(0, 9); scatter(0, 8); }
      else if (type === 'tall') { const m = rnd() < 0.5; put(pick(5), bx - 4.6, bz - 4.6, 0); if (m) put(pick(5), bx + 4.8, bz + 4.6, 0); else put(pick(4), bx + 5.6, bz + 5.4, 0); put(pick(3), bx + 5.6, bz - 5.8, ri(2) * Math.PI / 2); scatter(2, 3); scatter(1, 7); scatter(0, 10); }
      else if (type === 'big') { put(pick(6), bx, bz, 0); scatter(2, 6); scatter(1, 8); cluster(0, 9); scatter(0, 8); }
      else if (type === 'lot') { const k = T.car[0]; for (let q = 0; q < 8; q++) put(k, bx - 6 + (q % 4) * 4, bz + (q < 4 ? -4 : 3.4), 0); put(T.car[2], bx + ri(3) - 1, bz + 8, Math.PI / 2); scatter(1, 6); scatter(0, 12); }
      else if (type === 'mix') { put(pick(4), bx - 5, bz - 5, 0); put(pick(3), bx + 5, bz - 5, 0); put(pick(3), bx - 5, bz + 6, Math.PI / 2); scatter(2, 5); scatter(1, 8); cluster(0, 9); scatter(0, 8); }
      else { if (!first && rnd() < 0.7) put(ID.fountain !== undefined && T.t[3].includes('fountain') ? 'fountain' : pick(3), bx, bz, 0); if (first) { for (let q = 0; q < 10; q++) put(pick(0), bx + Math.cos(q * 0.628) * 3.2, bz + Math.sin(q * 0.628) * 3.2, 0); } for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + 0.39; put(T.t[2].includes('pine') ? 'pine' : T.t[2].includes('palm') ? 'palm' : T.t[2].includes('tree') ? 'tree' : pick(2), bx + Math.cos(a) * 8, bz + Math.sin(a) * 8, 0); } scatter(1, 9, 0.8); cluster(0, 9); cluster(0, 6); scatter(0, first ? 20 : 12, 0.85); }
    }
    // 道：車と、歩道の小物
    for (let i = 0; i <= n; i++) { const p = (i - n / 2) * PITCH; for (let q = 0; q < n * 1.7; q++) { const t = (rnd() - 0.5) * (W - 8), s = rnd() < 0.5 ? -1.45 : 1.45, k = T.car[ri(T.car.length)]; if (rnd() < 0.5) put(k, p + s, t, s < 0 ? 0 : Math.PI); else put(k, t, p + s, s < 0 ? Math.PI / 2 : -Math.PI / 2); } for (let q = 0; q < n * 3; q++) { const t = (rnd() - 0.5) * W, s = (rnd() < 0.5 ? -1 : 1) * 2.75, k = pick(rnd() < 0.7 ? 0 : 1); if (rnd() < 0.5) put(k, p + s, t, 0); else put(k, t, p + s, 0); } }
    return { seed, n, theme, half, objs, blocks, start };
  }

  // ---------- 遊びの状態 ----------
  const spec = (lv) => ({ n: lv < 4 ? 2 : lv < 12 ? 3 : lv < 30 ? 4 : 5, theme: Math.floor((lv - 1) / 4) % THEMES.length });
  const hole = (x, z, up) => ({ x, z, xp: 0, lv: 1, r: radiusOf(1, up), up: up || 0, sp: 0, mg: 0, dx: 0, dz: 0, dead: 0, n: 0 });
  function setup(g) {   // g: {mode, level, day, seed, n, theme}
    const w = town(g.seed, g.n, g.theme); g.w = w; g.fall = new Set(); g.t = g.t || 0; g.status = 'play'; g.need = w.objs.length; return g;
  }
  const up0 = () => ({ size: 0, speed: 0, magnet: 0, time: 0 });
  function me(g, ups) { const h = hole(g.w.start[0], g.w.start[1], ups.size); h.sp = ups.speed; h.mg = ups.magnet; return h; }
  // お題：町にある物から、むりのない数を決める
  function goals(g, lv) {
    const rnd = rng(g.seed ^ 0x5bd1), cnt = {}; for (const o of g.w.objs) cnt[o.k] = (cnt[o.k] || 0) + 1;
    const top = lv < 3 ? 2 : lv < 7 ? 3 : lv < 14 ? 4 : 5, m = lv < 2 ? 2 : lv < 8 ? 3 : 4, out = [];
    const tiers = lv < 2 ? [0, 1] : lv < 8 ? [rnd() < 0.5 ? 0 : 1, Math.max(1, top - 1), top] : [0, 2, top - 1, top];
    for (const t of tiers.slice(0, m)) { const c = Object.keys(cnt).map(Number).filter((k) => KINDS[k][2] === t && !out.some((q) => q[0] === k)); if (!c.length) continue; const k = c[Math.floor(rnd() * c.length)]; out.push([k, Math.max(1, Math.min([14, 9, 6, 4, 3, 2, 1][t] + (t < 2 ? Math.min(6, Math.floor(lv / 6)) : 0), Math.ceil(cnt[k] * 0.6))), 0]); }
    return out;
  }
  // 自動で遊ぶ：お題をかなえるのにかかる時間を測る（時間の決め方のもと）
  function autoplay(g, limit) {
    const h = me(g, up0()), G = g.goals.map((q) => q.slice()); g.holes = [h]; let t = 0, tgt = null, wait = 0; const dt = 1 / 20;
    while (t < limit) {
      wait -= dt; if (!tgt || tgt.s || wait <= 0) { tgt = choose(g, h, G); wait = 0.7; }
      if (tgt) { const d = Math.hypot(tgt.x - h.x, tgt.z - h.z) || 1; h.dx = (tgt.x - h.x) / d; h.dz = (tgt.z - h.z) / d; }
      for (const e of step(g, dt)) if (e.t === 'eat') for (const q of G) if (q[0] === e.k) q[2]++;
      t += dt; if (G.every((q) => q[2] >= q[1])) return t;
    }
    return limit;
  }
  function choose(g, h, G) {
    let best = null, bs = 0; const fit = h.r * 0.95;
    for (const o of g.w.objs) { if (o.s) continue; const K = KINDS[o.k]; if (K[3] >= fit) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); let v = K[5]; if (G) for (const q of G) if (q[0] === o.k && q[2] < q[1]) v = v * 2 + 6; const s = v / (d + 1.5 + h.r * 0.4); if (s > bs) { bs = s; best = o; } }
    return best;
  }

  // ---------- 動き（1回分）。できごとの一覧を返す ----------
  const speedOf = (h) => (7.4 + h.r * 1.6) * (1 + 0.03 * h.sp);
  // 穴の動く速さ（みんな同じだけ変わる）。遅くした分、のこり時間も延ばす。ライバル戦は、相手も同じ速さになるので2分のまま
  function setPace(g, k) { if (g.limit && g.mode !== 'battle') g.limit = g.t + (g.limit - g.t) * (g.pace || 1) / k; g.pace = k; }
  const depth = (h) => h.r * 1.5 + 2.2;
  function step(g, dt) {
    const ev = [], L = g.w.half, objs = g.w.objs;
    for (let i = 0; i < g.holes.length; i++) {
      const h = g.holes[i]; if (h.dead > 0) { h.dead -= dt; if (h.dead <= 0) { respawn(g, h); ev.push({ t: 'back', h: i }); } continue; }
      const m = Math.hypot(h.dx, h.dz), k = m > 1 ? 1 / m : 1, v = speedOf(h) * (g.pace || 1);
      h.x = Math.max(-L, Math.min(L, h.x + h.dx * k * v * dt)); h.z = Math.max(-L, Math.min(L, h.z + h.dz * k * v * dt));
      const R = h.r, R2 = (R + 6.5) * (R + 6.5), mg = h.mg ? R * (1.05 + h.mg * 0.07) : 0;
      for (const o of objs) {
        if (o.s) continue; const dx = h.x - o.x, dz = h.z - o.z, d2 = dx * dx + dz * dz; if (d2 > R2) continue;
        const K = KINDS[o.k], r = K[3], d = Math.sqrt(d2);
        if (r < R * 0.98 && d < Math.max(R * 0.45, R - r * 0.35)) { o.s = 1; o.h = i; o.y = 0; o.vy = 0; o.a = o.w || 0; o.va = 0.6; o.ax = d > 0.01 ? dx / d : 1; o.az = d > 0.01 ? dz / d : 0; g.fall.add(o); continue; }
        if (mg && r < R * 0.9 && d < mg + r) { const p = (2 + h.mg * 0.5) * dt / d; o.x += dx * p; o.z += dz * p; o.mv = 1; }
        // ふちにかかっている物は、少しかたむく
        const lean = d < R + r * 0.75 ? Math.min(1, (R + r * 0.75 - d) / r) * (r < R ? 0.2 : 0.07) : 0;
        if (lean > 0) { o.w = (o.w || 0) + (lean - (o.w || 0)) * Math.min(1, dt * 9); o.ax = dx / (d || 1); o.az = dz / (d || 1); o.lt = g.t; g.lean.add(o); }
      }
    }
    for (const o of g.lean) if (o.s) g.lean.delete(o); else if (o.lt !== g.t) { o.w *= Math.max(0, 1 - dt * 8); if (o.w < 0.004) { o.w = 0; g.lean.delete(o); o.done = 1; } }
    for (const o of g.fall) {
      const h = g.holes[o.h], K = KINDS[o.k], tall = K[4];
      o.va += (9 / (1 + tall * 0.12)) * dt; o.a = Math.min(1.25, o.a + o.va * dt);
      o.vy -= (o.a > 0.28 ? 26 : 5) * dt * (1 + h.r * 0.12); o.y += o.vy * dt;
      const pull = Math.min(1, dt * 5.5); o.x += (h.x - o.x) * pull; o.z += (h.z - o.z) * pull;
      if (o.y < -depth(h) - tall) { o.s = 2; o.back = g.t + 24; g.fall.delete(o); if (h.dead > 0) continue; h.xp += K[5]; h.n++; ev.push({ t: 'eat', h: o.h, k: o.k, o }); const lv = levelOf(h.xp); if (lv > h.lv) { h.lv = lv; ev.push({ t: 'grow', h: o.h, lv }); } }
    }
    for (const h of g.holes) { const R = radiusOf(h.lv, h.up); h.r += (R - h.r) * Math.min(1, dt * 5); }
    if (g.holes.length > 1) for (let i = 0; i < g.holes.length; i++) for (let j = 0; j < g.holes.length; j++) {   // 大きい穴は、小さい穴を飲む
      const a = g.holes[i], b = g.holes[j]; if (i === j || a.dead > 0 || b.dead > 0 || b.safe > g.t || a.r < b.r * 1.12) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.r - b.r * 0.35) { a.xp += Math.max(20, Math.round(b.xp * 0.3)); a.kill = (a.kill || 0) + 1; b.dead = 3; b.xp = Math.round(b.xp * 0.65); b.lv = levelOf(b.xp); ev.push({ t: 'gulp', h: i, b: j }); const lv = levelOf(a.xp); if (lv > a.lv) { a.lv = lv; ev.push({ t: 'grow', h: i, lv }); } }
    }
    // ライバル戦では、飲まれた物が、しばらくすると元の場所に戻る（近くに穴がないとき）
    if (g.mode === 'battle' && (g.bk = (g.bk || 0) + dt) > 0.5) { g.bk = 0; for (const o of objs) if (o.s === 2 && g.t > (o.back || 0) && !g.holes.some((h) => Math.hypot(h.x - o.x0, h.z - o.z0) < h.r + 9)) { o.s = 0; o.x = o.x0; o.z = o.z0; o.y = 0; o.a = o.w = 0; o.done = 1; } }
    g.t += dt; return ev;
  }
  function respawn(g, h) { let best = null, bd = -1; for (const b of g.w.blocks) { let d = 1e9; for (const q of g.holes) if (q !== h && !(q.dead > 0)) d = Math.min(d, Math.hypot(q.x - b.x, q.z - b.z)); if (d > bd) { bd = d; best = b; } } h.x = best.x; h.z = best.z; h.dead = 0; h.r = radiusOf(h.lv, h.up); h.safe = g.t + 3; h.dx = h.dz = 0; h.tg = null; }

  // ---------- ライバル ----------
  const NAMES = ['もぐ太', 'ぱくぞう', 'まるこ', 'ごっくん', 'くいしんぼ', 'ぺろり', 'もりもり', 'どんぐり'];
  function think(g, i, dt) {
    const h = g.holes[i]; if (h.dead > 0) return; h.wt = (h.wt || 0) - dt; const sk = h.skill;
    let fx = 0, fz = 0, hunt = null;
    for (const q of g.holes) { if (q === h || q.dead > 0) continue; const d = Math.hypot(q.x - h.x, q.z - h.z) || 1; if (q.r > h.r * 1.12 && d < q.r + h.r + 5) { fx += (h.x - q.x) / d; fz += (h.z - q.z) / d; } else if (h.r > q.r * 1.15 && !(q.safe > g.t) && d < h.r + 7 && (!hunt || d < hunt[1])) hunt = [q, d]; }
    if (fx || fz) { const L = g.w.half * 0.92; if (Math.abs(h.x) > L) fx = -Math.sign(h.x) * 0.7; if (Math.abs(h.z) > L) fz = -Math.sign(h.z) * 0.7; const d = Math.hypot(fx, fz) || 1; h.dx = fx / d * sk; h.dz = fz / d * sk; h.tg = null; return; }
    if (h.wt <= 0 || !h.tg || h.tg.s) { h.tg = choose(g, h); h.wt = 1.1; }
    const t = hunt && sk > 0.72 ? hunt[0] : h.tg; if (!t) { h.dx = h.dz = 0; return; }
    const d = Math.hypot(t.x - h.x, t.z - h.z) || 1, q = Math.min(1, dt * 6); h.dx += ((t.x - h.x) / d * sk - h.dx) * q; h.dz += ((t.z - h.z) / d * sk - h.dz) * q;
  }
  const rank = (g) => g.holes.map((h, i) => [i, h.xp]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);

  // ---------- 遊び方ごとのはじめ方 ----------
  const limits = new Map();
  function base(mode, seed, n, theme, extra) { const g = { mode, seed, n, theme, ...extra }; g.lean = new Set(); setup(g); return g; }
  function withGoals(g, lv, ups) {
    const key = g.seed + ':' + lv; g.goals = goals(g, lv);
    if (!limits.has(key)) { const t = autoplay({ ...g, t: 0, w: town(g.seed, g.n, g.theme), fall: new Set(), lean: new Set() }, 170); limits.set(key, Math.ceil((t * Math.max(1.35, 1.75 - lv * 0.01) + 14) / 5) * 5); }
    g.limit = limits.get(key) + ups.time * 3; g.holes = [me(g, ups)]; return g;
  }
  const newLevel = (lv, ups) => { const s = spec(lv); return withGoals(base('level', hash('hole' + lv), s.n, s.theme, { level: lv }), lv, ups || up0()); };
  const newDaily = (day, ups) => { const h = hash('kyou-hole' + day); return withGoals(base('daily', h, 4, h % THEMES.length, { day, level: 20 }), 20, ups || up0()); };
  const newFree = (seed, ups) => { const g = base('free', seed, 3, seed % THEMES.length, { level: 1 }); g.goals = []; g.limit = 0; g.holes = [me(g, ups || up0())]; return g; };
  const BATTLE = 120;
  function newBattle(seed, wins) {   // ライバル戦：強化はなしで、同じ条件
    const g = base('battle', seed, 5, seed % THEMES.length, { level: 1 }), rnd = rng(seed ^ 77), nm = NAMES.slice().sort(() => rnd() - 0.5); g.goals = []; g.limit = BATTLE;
    const spots = g.w.blocks.slice().sort(() => rnd() - 0.5), ok = []; for (const b of spots) { if (ok.length < 6 && ok.every((q) => Math.hypot(q.x - b.x, q.z - b.z) > PITCH * 1.3)) ok.push(b); } for (const b of spots) if (ok.length < 6 && !ok.includes(b)) ok.push(b);
    g.holes = ok.map((b, i) => { const h = hole(b.x + (i ? 0 : 0), b.z, 0); h.name = i ? nm[i - 1] : 'あなた'; h.skill = i ? Math.min(0.97, 0.52 + i * 0.05 + Math.min(12, wins || 0) * 0.022) : 1; h.safe = 3; return h; }); return g;
  }
  const isClear = (g) => g.goals.length > 0 && g.goals.every((q) => q[2] >= q[1]);
  const stars = (g) => { const k = (g.limit - g.t) / g.limit; return k > 0.4 ? 3 : k > 0.2 ? 2 : 1; };

  // ---------- 途中の保存：町は番号から作り直せるので、飲んだ物だけを記録する ----------
  const pack = (g) => ({ mode: g.mode, seed: g.seed, n: g.n, theme: g.theme, level: g.level, day: g.day, t: g.t, limit: g.limit, pace: g.pace || 1, goals: g.goals, gone: g.w.objs.reduce((a, o, i) => { if (o.s) a.push(i); return a; }, []), holes: g.holes.map((h) => ({ ...h, tg: null })) });
  function unpack(p) { const g = base(p.mode, p.seed, p.n, p.theme, { level: p.level, day: p.day }); g.t = p.t; g.limit = p.limit; g.pace = p.pace > 0.2 && p.pace < 3 ? p.pace : 1; g.goals = p.goals; g.holes = p.holes; for (const i of p.gone) if (g.w.objs[i]) { g.w.objs[i].s = 2; g.w.objs[i].back = g.t + 5 + i % 20; } return g; }
  function valid(p) { const f = Number.isFinite; return !!(p && ['level', 'daily', 'free', 'battle'].includes(p.mode) && f(p.seed) && p.n > 1 && p.n < 6 && THEMES[p.theme] && f(p.t) && f(p.limit) && Array.isArray(p.gone) && Array.isArray(p.goals) && p.goals.every((q) => KINDS[q[0]]) && Array.isArray(p.holes) && p.holes.length && p.holes.every((h) => f(h.x) && f(h.z) && f(h.xp) && f(h.r) && h.lv >= 1)); }

  root.Engine = { PITCH, ROAD, MAXLV, KINDS, ID, THEMES, UPS, NEED, upCost, rng, hash, levelOf, radiusOf, depth, setPace, town, step, think, choose, rank, spec, newLevel, newDaily, newFree, newBattle, isClear, stars, pack, unpack, valid };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
