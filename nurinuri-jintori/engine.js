// ぬりぬりじんとり：島づくり・陣地・ライバルの考え・しかけ・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
// 島は細かいますの集まり。own＝だれの陣地か、trail＝だれの線か、block＝通れない所（1:海や岩 2:とびら）、floor＝床のしかけ
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, SPEED = 9.4, BASE = 3.2;
  const BOOST = 1, ICE = 2, MUD = 3, WIND = 4;   // 床のしかけ。風は 4〜7（右・下・左・上）
  const GIMMICKS = [
    ['boost', 'ダッシュ床', '矢印の床にのると、少しの間はやく走れます'],
    ['bomb', 'ペンキばくだん', '囲むとはじけて、まわりがまるく自分の色になります'],
    ['rock', 'いわと水たまり', '通れません。でも、囲むときの「かべ」として使えます'],
    ['fount', 'ペンキのふんすい', '自分の陣地に入れると、まわりを少しずつぬってくれます'],
    ['ice', 'つるつる氷', 'すべって、すぐには曲がれません'],
    ['slime', 'けしけしスライム', '歩いた所の色を消してしまいます。囲むとたおせます'],
    ['mud', 'どろぬま', '走るのがおそくなります。線を長く引くときは気をつけて'],
    ['warp', 'ワープ', '同じ色の輪の間を、いっしゅんで移動します。線もつながったままです'],
    ['wind', 'かぜの道', '矢印のほうへ流されます。追い風なら速く走れます'],
    ['gate', 'かぎととびら', 'かぎを取るか囲むと、とびらが開いて中へ入れます'],
    ['saw', 'とげぐるま', '線にさわられると切れてしまいます。自分の陣地の中にいれば平気です'],
    ['dark', 'こいきり', '遠くが見えません。地図をたよりに進みましょう']
  ];
  const GI = {}; GIMMICKS.forEach((g, i) => { GI[g[0]] = i; });
  // ワールド：[名前, とくちょうのしかけ, 後半に出るしかけ, ボス]
  const WORLDS = [
    ['みどりの草原', ['boost'], ['bomb'], 'モグラだいおう'],
    ['あおい砂浜', ['rock'], ['fount'], 'カニだいおう'],
    ['しろい雪原', ['ice'], ['slime'], 'ゆきだまだいおう'],
    ['もりのぬま', ['mud'], ['warp'], 'カエルだいおう'],
    ['おかしのまち', ['wind'], ['bomb', 'fount'], 'ケーキだいおう'],
    ['すなのいせき', ['gate'], ['saw'], 'サソリだいおう'],
    ['からくり工場', ['saw'], ['wind', 'warp'], 'ロボだいおう'],
    ['そらのしま', ['warp'], ['dark', 'slime'], 'りゅうだいおう']
  ];
  const KINDS = { area: '広くぬる', treasure: '宝さがし', time: '広さくらべ', hunt: 'おいかけっこ', boss: 'ボスとたいけつ' };
  const PLAN = ['area', 'treasure', 'time', 'area', 'hunt', 'treasure', 'time', 'area', 'hunt', 'boss'];
  const SHAPES = ['しかくい島', 'まるい島', '十字の島', 'ドーナツ島', 'すなどけい島', 'ハート島', '花の島', 'はなれ島', '4つの部屋', 'ほしの島', 'くねくね島', 'ひしがた島', 'でこぼこ島'];
  // ライバルの性格：[名前, 線の長さ, 用心, 攻める, 考える間]
  const MINDS = [['のんびり', 0.7, 1.5, 0.1, 0.42], ['よくばり', 1.45, 0.8, 0.12, 0.34], ['おこりんぼ', 0.85, 1, 0.75, 0.26], ['しんちょう', 0.95, 1.9, 0.2, 0.24]];
  const ITEMS = { shield: 'シールド', speed: 'スピード', freeze: 'こおれ', brush: 'ふとい筆' };

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mod = (x, m) => ((x % m) + m) % m, lerp = (a, b, t) => a + (b - a) * t, adiff = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI, hyp = Math.hypot;

  // ---------- ステージの内容 ----------
  function spec(n) {
    const w = Math.floor((n - 1) / 10), k = (n - 1) % 10 + 1, world = w % WORLDS.length, lap = Math.floor(w / WORLDS.length), rnd = rng(n * 6151 + 5), W = WORLDS[world], kind = PLAN[k - 1];
    // 2しゅうめからは、むずかしさに上限をつける（形としかけの組み合わせだけが変わりつづける）
    const d = lap ? 0.42 + world * 0.03 : Math.min(1, (n - 1) / 95);
    const own = k >= 6 ? W[1].concat(W[2]) : W[1].slice(), past = [];
    for (let i = 0; i < (lap ? WORLDS.length : world); i++) if (i !== world) for (const g of WORLDS[i][1].concat(WORLDS[i][2])) if (g !== 'dark' && !own.includes(g) && !past.includes(g)) past.push(g);
    const mix = [], many = Math.min(past.length, lap ? (k > 5 ? 3 : 2) : (k > 2 && world ? 1 : 0) + (k > 7 && world > 1 ? 1 : 0)); while (mix.length < many) { const g = past[Math.floor(rnd() * past.length)]; if (!mix.includes(g)) mix.push(g); }
    let shape = n < 3 ? n - 1 : kind === 'boss' ? [1, 0, 11, 6, 1, 0, 6, 1][world] : world === 7 && k % 3 === 1 ? 7 : Math.floor(rnd() * SHAPES.length);
    const foes = n === 1 ? 1 : kind === 'boss' ? 0 : Math.min(lap ? 4 : 6, 2 + Math.floor(d * 3.4 + rnd() * 1.2) + (kind === 'time' ? 1 : 0));
    const sp = { n, world, lap, k, kind, d, gims: (n === 1 ? [] : own.concat(mix)).filter((g) => g !== 'dark' && !(g === 'saw' && kind === 'boss')), own, mix, dark: own.includes('dark') && k % 2 === 0, shape, foes, size: Math.round(50 + d * 14 + foes * 4), seed: n * 104729 + 11, name: W[0] };
    sp.goal = kind === 'area' ? Math.round((n < 4 ? 30 : lerp(30, 36, d)) - Math.max(0, foes - 3) * 2) : kind === 'treasure' ? Math.min(7, 3 + Math.floor(d * 4)) : kind === 'hunt' ? Math.min(6, 2 + Math.floor(d * 4)) : kind === 'time' ? 80 : lap ? 4 : Math.min(6, 3 + Math.floor(w / 3)); return sp;
  }
  // かちぬき島めぐり：1つの島をぬるごとに、次の島へ
  function specRound(seed, r) {
    const rnd = rng(seed + r * 9973), world = Math.floor(rnd() * 8), d = Math.min(1, r / 14), all = GIMMICKS.map((g) => g[0]).filter((g) => g !== 'dark'), gims = WORLDS[world][1].slice(); while (gims.length < Math.min(4, 1 + Math.floor(r / 3))) { const g = all[Math.floor(rnd() * all.length)]; if (!gims.includes(g)) gims.push(g); }
    const foes = Math.min(6, 2 + Math.floor(r / 3)); return { n: r + 1, world, lap: 0, k: 1, kind: 'area', d, gims, own: gims, mix: [], dark: r > 5 && rnd() < 0.2, shape: r ? Math.floor(rnd() * SHAPES.length) : 1, foes, size: Math.round(52 + d * 10 + foes * 4), seed: seed + r * 7793, name: WORLDS[world][0], goal: Math.round(lerp(30, 38, d)) - Math.max(0, foes - 3) * 2 };
  }

  // ---------- 島の形：-1〜1 の場所が島の中か ----------
  function shapeAt(s, x, y, ph) {
    const r = hyp(x, y), a = Math.atan2(y, x);
    if (s === 0) return Math.abs(x) < 0.95 && Math.abs(y) < 0.95 && (Math.abs(x) < 0.8 || Math.abs(y) < 0.8 || hyp(Math.abs(x) - 0.8, Math.abs(y) - 0.8) < 0.15);
    if (s === 1) return r < 0.97;
    if (s === 2) return r < 0.99 && (Math.abs(x) < 0.42 || Math.abs(y) < 0.42);
    if (s === 3) return r < 0.98 && r > 0.34;
    if (s === 4) return Math.abs(y) < 0.94 && Math.abs(x) < 0.34 + 0.6 * Math.abs(y) ** 1.3;
    if (s === 5) { const X = x * 1.18, Y = -y * 1.15 + 0.18; return (X * X + Y * Y - 1 * 0.86) ** 3 - X * X * Y ** 3 * 1.15 < 0; }
    if (s === 6) return r < 0.72 + 0.25 * Math.cos(a * 5 + ph);
    if (s === 7) { for (let i = 0; i < 4; i++) { const q = i * TAU / 4 + 0.785; if (hyp(x - Math.cos(q) * 0.62, y - Math.sin(q) * 0.62) < 0.36) return true; } return r < 0.3 || (r < 0.72 && Math.min(Math.abs(x - y), Math.abs(x + y)) < 0.13); }
    if (s === 8) return Math.abs(x) < 0.96 && Math.abs(y) < 0.96 && !(Math.min(Math.abs(x), Math.abs(y)) < 0.05 && !(r < 0.2) && !(Math.abs(Math.max(Math.abs(x), Math.abs(y)) - 0.55) < 0.15));
    if (s === 9) { const q = mod(a + Math.PI / 2, TAU / 5) - TAU / 10, t = Math.abs(q) / (TAU / 10); return r < lerp(0.58, 0.99, t ** 1.4); }
    if (s === 10) return Math.abs(y) < 0.96 && Math.abs(x - 0.42 * Math.sin(y * 3.6 + (ph > 3 ? 3.14 : 0))) < 0.5;
    if (s === 11) return Math.abs(x) + Math.abs(y) < 1.12 && Math.max(Math.abs(x), Math.abs(y)) < 0.96;
    return r < 0.8 + 0.09 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 5 - ph * 2);
  }

  // ---------- 島をつくる ----------
  function make(mode, sp, ups) {
    const rnd = rng(sp.seed), M = sp.size, Q = M * M, u = Object.assign({ speed: 0, base: 0, heart: 0, tool: 0 }, ups);
    const st = { v: 1, mode, level: mode === 'level' ? sp.n : 0, sp, world: sp.world, M, own: new Uint8Array(Q), trail: new Uint8Array(Q), block: new Uint8Array(Q), floor: new Uint8Array(Q), avoid: new Uint8Array(Q), players: [], objs: [], items: [], coins: [], saws: [], slimes: [], warps: [], boss: null, land: new Int32Array(9), t: 0, status: 'play', kills: 0, got: 0, coin: 0, ups: u, seed: 0, round: 0, itemT: 7, rs: sp.seed + 77, dirty: [], misses: 0, ext: 0 };
    const at = (x, y) => (x < 0 || y < 0 || x >= M || y >= M ? -1 : y * M + x), ph = rnd() * TAU;
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (x < 1 || y < 1 || x > M - 2 || y > M - 2 || !shapeAt(sp.shape, (x + 0.5) / M * 2 - 1, (y + 0.5) / M * 2 - 1, ph)) st.block[y * M + x] = 1;
    const biggest = () => { const lab = new Int32Array(Q), sz = [0]; let n = 0; const q = []; for (let i = 0; i < Q; i++) if (!st.block[i] && !lab[i]) { n++; sz[n] = 0; lab[i] = n; q.length = 0; q.push(i); while (q.length) { const c = q.pop(); sz[n]++; for (const z of [c - 1, c + 1, c - M, c + M]) if (!st.block[z] && !lab[z]) { lab[z] = n; q.push(z); } } } let b = 1; for (let i = 2; i <= n; i++) if (sz[i] > sz[b]) b = i; for (let i = 0; i < Q; i++) if (!st.block[i] && lab[i] !== b) st.block[i] = 1; };
    biggest();
    const clear = (x, y, r) => { for (let a = -Math.ceil(r); a <= r; a++) for (let b = -Math.ceil(r); b <= r; b++) if (a * a + b * b <= r * r) { const c = at(Math.floor(x) + a, Math.floor(y) + b); if (c < 0 || st.block[c]) return false; } return true; };
    const used = []; const spot = (r, gap, tries) => { for (let q = 0; q < (tries || 260); q++) { const x = 2 + rnd() * (M - 4), y = 2 + rnd() * (M - 4); if (!clear(x, y, r)) continue; if (used.some((s) => hyp(s[0] - x, s[1] - y) < gap + s[2])) continue; return [Math.floor(x) + 0.5, Math.floor(y) + 0.5]; } return null; };
    // 陣地の場所：なるべくはなす
    const n = sp.foes + 1, seats = []; for (let i = 0; i < n; i++) { let b = null, bd = -1; for (let q = 0; q < 90; q++) { const x = 3 + rnd() * (M - 6), y = 3 + rnd() * (M - 6); if (!clear(x, y, 5) && !(q > 60 && clear(x, y, 3.6))) continue; const e = seats.length ? Math.min(...seats.map((s) => hyp(s[0] - x, s[1] - y))) : 30 - Math.abs(hyp(x - M / 2, y - M / 2) - M * 0.3); if (e > bd) { bd = e; b = [Math.floor(x) + 0.5, Math.floor(y) + 0.5]; } } if (b) { seats.push(b); used.push([b[0], b[1], 6]); } }
    // 床・置き物のしかけ
    const patch = (x, y, r, f) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (hyp(a, b) <= r + 0.3) { const c = at(Math.floor(x) + a, Math.floor(y) + b); if (c >= 0 && !st.block[c]) st.floor[c] = f; } };
    const size = M / 64, times = (k) => Math.max(1, Math.round(k * size * size)); st.doors = []; const has = (g) => sp.gims.includes(g);
    if (has('rock')) for (let i = 0; i < times(5); i++) { const r = 1.6 + rnd() * 1.6, s = spot(r + 2.2, 3); if (!s) continue; used.push([s[0], s[1], r + 1]); for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (hyp(a, b) < r) st.block[at(Math.floor(s[0]) + a, Math.floor(s[1]) + b)] = 3; }
    if (has('gate')) for (let i = 0; i < times(1.3); i++) { const s = spot(8, 4, 500); if (!s) continue; used.push([s[0], s[1], 8]); const id = st.doors.length; const cells = []; for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) { const h = hyp(a, b); if (h <= 6.4 && h > 5.2) { const c = at(Math.floor(s[0]) + a, Math.floor(s[1]) + b); st.block[c] = 2; cells.push(c); } } st.doors.push({ x: s[0], y: s[1], r: 5, open: 0, cells }); const k = spot(3, 3); if (k) { used.push([k[0], k[1], 3]); st.objs.push({ t: 'key', x: k[0], y: k[1], door: id }); } else { for (const c of cells) st.block[c] = 0; st.doors[id].open = 1; } for (let q = 0; q < 6; q++) st.coins.push({ x: s[0] + Math.cos(q * TAU / 6) * 2.6, y: s[1] + Math.sin(q * TAU / 6) * 2.6 }); }
    if (has('boost')) for (let i = 0; i < times(4); i++) { const s = spot(2.4, 2); if (s) { used.push([s[0], s[1], 2]); patch(s[0], s[1], 1, BOOST); st.objs.push({ t: 'boost', x: s[0], y: s[1] }); } }
    if (has('ice')) for (let i = 0; i < times(4); i++) { const s = spot(3, 5); if (s) { used.push([s[0], s[1], 2]); patch(s[0], s[1], 3 + Math.floor(rnd() * 3), ICE); } }
    if (has('mud')) for (let i = 0; i < times(4); i++) { const s = spot(2.6, 4); if (s) { used.push([s[0], s[1], 2]); patch(s[0], s[1], 2 + Math.floor(rnd() * 3), MUD); } }
    if (has('wind')) for (let i = 0; i < times(3); i++) { const s = spot(3, 5); if (!s) continue; used.push([s[0], s[1], 4]); const dir = Math.floor(rnd() * 4), L = 8 + Math.floor(rnd() * 6), hz = dir % 2 === 0; for (let a = -L; a <= L; a++) for (let b = -1; b <= 2; b++) { const c = at(Math.floor(s[0]) + (hz ? a : b), Math.floor(s[1]) + (hz ? b : a)); if (c >= 0 && !st.block[c]) st.floor[c] = WIND + dir; } }
    if (has('bomb')) for (let i = 0; i < times(4); i++) { const s = spot(3, 5); if (s) { used.push([s[0], s[1], 4]); st.objs.push({ t: 'bomb', x: s[0], y: s[1], r: 5.5 + rnd() * 2 }); } }
    if (has('fount')) for (let i = 0; i < times(2.4); i++) { const s = spot(4, 7); if (s) { used.push([s[0], s[1], 5]); st.objs.push({ t: 'fount', x: s[0], y: s[1], r: 1, o: 0 }); } }
    if (has('warp')) for (let i = 0; i < Math.min(3, times(1.6)); i++) { const a = spot(2.6, 4); if (!a) continue; used.push([a[0], a[1], 3]); let b = null; for (let q = 0; q < 12 && !(b && hyp(a[0] - b[0], a[1] - b[1]) > M * 0.4); q++) b = spot(2.6, 4) || b; if (b) { used.push([b[0], b[1], 3]); st.warps.push([a, b]); } }
    if (has('saw')) for (let i = 0; i < times(1.5 + sp.d * 0.9); i++) { const s = spot(4, 5); if (!s) continue; used.push([s[0], s[1], 5]); const ln = rnd() < 0.5, S = { x: s[0], y: s[1], ln, r: ln ? 5 + rnd() * 4 : 3 + rnd() * 2, a: rnd() * TAU, w: (rnd() < 0.5 ? -1 : 1) * (ln ? lerp(0.9, 1.3, sp.d) : lerp(1.1, 1.6, sp.d)), ph: rnd() * TAU }; st.saws.push(S); for (let q = 0; q < 64; q++) { const [x, y] = sawAt(S, q / 64 * TAU / Math.abs(S.w)); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = at(Math.floor(x) + a, Math.floor(y) + b); if (c >= 0) st.avoid[c] = 1; } } }
    if (has('slime')) for (let i = 0; i < times(2); i++) { const s = spot(3, 8); if (s) st.slimes.push({ x: s[0], y: s[1], a: rnd() * TAU, t: 0 }); }
    if (sp.kind === 'treasure') { for (let i = 0; i < sp.goal; i++) { const s = spot(3, 4, 900) || spot(2, 1, 900) || seats[0]; used.push([s[0], s[1], 4]); st.objs.push({ t: 'chest', x: s[0], y: s[1] }); } }
    for (let i = 0; i < times(7); i++) { const s = spot(1.5, 1); if (s) for (let q = 0; q < 3; q++) { const x = s[0] + (q - 1) * 1.7; if (clear(x, s[1], 0.6)) st.coins.push({ x, y: s[1] }); } }
    st.free = 0; for (let i = 0; i < Q; i++) if (!st.block[i] || st.block[i] === 2) st.free++;
    // 走る人：1番が自分
    const minds = []; for (let i = 0; i < n; i++) minds.push(sp.n < 4 && mode === 'level' ? 0 : Math.floor(rnd() * 4)); if (sp.kind === 'hunt') minds.forEach((q, i) => { if (q === 3 && i % 2) minds[i] = 1; });
    seats.forEach((s, i) => { const p = { id: i + 1, x: s[0], y: s[1], a: rnd() * TAU, ta: 0, pts: [], cells: [], dead: 0, safe: 1.5, shield: 0, fast: 0, brush: 0, stop: 0, face: i ? Math.floor(rnd() * 100) : 0, mind: minds[i], sk: i ? lerp(0.25, 1, sp.d) : 1, th: rnd() * 0.4, path: [], act: '', homeD: 0, kills: 0, wx: 0, ice: 0 }; p.ta = p.a; st.players.push(p); disc(st, p.x, p.y, i ? BASE : BASE + u.base * 0.5, p.id); });
    st.me = st.players[0]; st.lives = st.maxLives = 3 + u.heart + (sp.kind === 'boss' ? 1 : 0);
    if (sp.kind === 'boss') { const s = [M / 2, M / 2], q = clear(s[0], s[1], 4) ? s : spot(4, 6) || s; st.boss = { x: q[0], y: q[1], a: 0, hp: sp.goal, max: sp.goal, stun: 2, dash: 0, wait: 0, cd: 5, tx: q[0], ty: q[1], tt: 0 }; }
    return st;
  }
  const newLevel = (n, ups) => make('level', spec(n), ups);
  function newEndless(seed, ups, round, lives, coin) { const st = make('endless', specRound(seed, round || 0), ups); st.seed = seed; st.round = round || 0; if (lives) st.lives = lives; st.coin = coin || 0; return st; }

  const sawAt = (s, t) => { const q = s.w * t + s.ph; return s.ln ? [s.x + Math.cos(s.a) * s.r * Math.sin(q), s.y + Math.sin(s.a) * s.r * Math.sin(q)] : [s.x + Math.cos(q) * s.r, s.y + Math.sin(q) * s.r]; };
  const cellOf = (st, x, y) => Math.floor(y) * st.M + Math.floor(x);
  function setOwn(st, c, id) { const o = st.own[c]; if (o === id) return false; if (o) st.land[o]--; if (id) st.land[id]++; st.own[c] = id; return true; }
  function disc(st, x, y, r, id, neutral) { const M = st.M, ch = []; for (let a = Math.floor(y - r); a <= y + r; a++) for (let b = Math.floor(x - r); b <= x + r; b++) { if (a < 0 || b < 0 || a >= M || b >= M || hyp(b + 0.5 - x, a + 0.5 - y) > r) continue; const c = a * M + b; if (st.block[c] || (neutral && st.own[c])) continue; if (setOwn(st, c, id)) ch.push(c); } if (ch.length) mark(st, ch); return ch; }
  // 見た目を描き直す範囲をおぼえておく
  function mark(st, cs) { const M = st.M; let x0 = M, y0 = M, x1 = 0, y1 = 0; for (const c of cs) { const x = c % M, y = (c / M) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } st.dirty.push([x0, y0, x1, y1]); }
  const pct = (st, id) => st.land[id] / st.free * 100;
  const rank = (st) => st.players.map((p) => p.id).sort((a, b) => st.land[b] - st.land[a] || a - b);

  // ---------- 囲んだ所を自分のものにする ----------
  // 線を陣地にしてから、自分の陣地で切りはなされた場所を調べ、いちばん広い所いがいをぬる（海や岩もかべになる）
  function capture(st, p, ev) {
    const M = st.M, id = p.id, own = st.own, ch = [], lab = new Int16Array(M * M), sz = [0], q = new Int32Array(M * M); let n = 0;
    for (const c of p.cells) { if (st.trail[c] === id) st.trail[c] = 0; if (!st.block[c] && setOwn(st, c, id)) ch.push(c); } p.cells = []; p.pts = [];
    for (let i = 0; i < M * M; i++) if (!lab[i] && own[i] !== id && st.block[i] !== 1 && st.block[i] !== 3 && st.block[i] !== 2) { n++; let h = 0, t = 0; q[t++] = i; lab[i] = n; while (h < t) { const c = q[h++]; for (let z = 0; z < 4; z++) { const e = z === 0 ? c - 1 : z === 1 ? c + 1 : z === 2 ? c - M : c + M; if (!lab[e] && own[e] !== id && !st.block[e]) { lab[e] = n; q[t++] = e; } } } sz[n] = t; }
    let big = 1; for (let i = 2; i <= n; i++) if (sz[i] > sz[big]) big = i;
    // とじたとびらの中は、囲んだことにしない
    const keep = {}; for (const d of st.doors) if (!d.open) keep[lab[cellOf(st, d.x, d.y)]] = 1;
    let inBoss = false; const B = st.boss; if (B) { const l = lab[cellOf(st, B.x, B.y)]; inBoss = l && l !== big; }
    for (let i = 0; i < M * M; i++) { const l = lab[i]; if (l && l !== big && !keep[l] && setOwn(st, i, id)) ch.push(i); }
    if (ch.length) mark(st, ch); ev.push({ t: 'cap', id, n: ch.length, cells: ch, x: p.x, y: p.y }); after(st, p, ch, ev);
    if (inBoss && id === 1) hitBoss(st, ev);
  }
  // 広がったあとの始末：囲んだ置き物・消えた陣地
  function after(st, p, ch, ev) {
    const set = new Set(ch);
    for (const o of st.objs) { if (o.done || !set.has(cellOf(st, o.x, o.y))) continue; if (o.t === 'chest' && p.id === 1) { o.done = 1; st.got++; ev.push({ t: 'chest', x: o.x, y: o.y }); } else if (o.t === 'bomb') { o.done = 1; const c = disc(st, o.x, o.y, o.r, p.id); ev.push({ t: 'bomb', x: o.x, y: o.y, r: o.r, id: p.id, cells: c }); after(st, p, c, ev); } else if (o.t === 'key') openDoor(st, o, ev); }
    if (p.id === 1) for (const c of st.coins) if (!c.got && set.has(cellOf(st, c.x, c.y))) { c.got = 1; st.coin++; ev.push({ t: 'coin', x: c.x, y: c.y }); }
    for (const s of st.slimes) if (!s.dead && set.has(cellOf(st, s.x, s.y))) { s.dead = 1; if (p.id === 1) st.coin += 5; ev.push({ t: 'slime', x: s.x, y: s.y, id: p.id }); }
    for (const o of st.players) if (o !== p && !o.dead && st.land[o.id] === 0) kill(st, o, p, ev, 'land');
  }
  function openDoor(st, o, ev) { o.done = 1; const d = st.doors[o.door]; d.open = 1; for (const c of d.cells) st.block[c] = 0; mark(st, d.cells); ev.push({ t: 'door', x: d.x, y: d.y }); }
  function hitBoss(st, ev) { const B = st.boss; B.hp--; ev.push({ t: 'hit', x: B.x, y: B.y, hp: B.hp }); if (B.hp <= 0) return; for (let q = 0; q < 200; q++) { const x = 4 + rand(st) * (st.M - 8), y = 4 + rand(st) * (st.M - 8), c = cellOf(st, x, y); if (st.block[c] || st.own[c] === 1 || (q < 120 && hyp(x - st.me.x, y - st.me.y) < st.M * 0.3)) continue; B.x = x; B.y = y; break; } B.stun = 1.2; B.dash = B.wait = 0; B.cd = 4; if (B.hp <= B.max / 2 && !B.half) { B.half = 1; for (let i = 0; i < 2; i++) st.slimes.push({ x: B.x, y: B.y, a: i * 3 + 1, t: 0 }); } }
  const rand = (st) => { st.rs = (st.rs * 1103515245 + 12345) & 0x7fffffff; return st.rs / 0x7fffffff; };

  // ---------- たおれる・もどる ----------
  function wipe(st, p) { for (const c of p.cells) if (st.trail[c] === p.id) st.trail[c] = 0; p.cells = []; p.pts = []; }
  function kill(st, p, by, ev, why) {
    if (p.dead > 0 || (p.safe > 0 && why !== 'land')) return; if (p.shield && why !== 'land') { p.shield = 0; p.safe = 1.6; ev.push({ t: 'shield', id: p.id, x: p.x, y: p.y }); return; }
    ev.push({ t: 'kill', id: p.id, by: by ? by.id : 0, why, x: p.x, y: p.y }); wipe(st, p); p.fast = p.brush = p.stop = 0; p.shield = 0;
    if (p.id === 1) { st.lives--; st.misses++; p.dead = 1.5; if (st.lives <= 0 && st.status === 'play') { st.status = 'over'; st.why = why; ev.push({ t: 'over', why }); } return; }
    if (by) by.kills++; if (by && by.id === 1) { st.kills++; st.coin += 3; } p.dead = 4.5; const ch = []; for (let i = 0; i < st.own.length; i++) if (st.own[i] === p.id) { setOwn(st, i, 0); ch.push(i); } if (ch.length) mark(st, ch);
  }
  function respawn(st, p, ev) {
    const M = st.M; p.dead = 0; p.safe = 1.8; p.path = []; p.act = '';
    if (st.land[p.id] > 0) { let b = -1, bs = -1; for (let q = 0; q < 160; q++) { let c = Math.floor(rand(st) * M * M), z = 0; while (st.own[c] !== p.id && z++ < M * M) c = (c + 1) % (M * M); let r = 0; while (r < 5 && [c - r, c + r, c - r * M, c + r * M].every((e) => st.own[e] === p.id)) r++; if (r > bs) { bs = r; b = c; } } p.x = b % M + 0.5; p.y = ((b / M) | 0) + 0.5; }
    else { let b = null, bd = -1; for (let q = 0; q < 220; q++) { const x = 4 + rand(st) * (M - 8), y = 4 + rand(st) * (M - 8); let ok = true, e = 0; for (let k = 0; k < 9 && ok; k++) { const c = cellOf(st, x + Math.cos(k) * (k ? 3 : 0), y + Math.sin(k) * (k ? 3 : 0)); if (st.block[c]) ok = false; if (st.own[c]) e += 6; } if (!ok) continue; const d = Math.min(...st.players.map((o) => (o === p || o.dead ? 99 : hyp(o.x - x, o.y - y)))) - e; if (d > bd || !b) { bd = d; b = [x, y]; } } if (!b) { p.dead = 1; return; } p.x = Math.floor(b[0]) + 0.5; p.y = Math.floor(b[1]) + 0.5; disc(st, p.x, p.y, BASE, p.id); for (const o of st.players) if (o !== p && !o.dead && st.land[o.id] === 0) disc(st, o.x, o.y, 1.5, o.id); }
    ev.push({ t: 'spawn', id: p.id, x: p.x, y: p.y });
  }

  // ---------- 1こまぶん進める。dir：自分の向き（null なら、そのまま） ----------
  function step(st, dt, dir) {
    const ev = []; if (st.status !== 'play') return ev; st.t += dt; const R = SPEED * (1 + st.ups.speed * 0.025);
    if (dir !== null && dir !== undefined) st.me.ta = dir;
    for (const p of st.players) {
      if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) respawn(st, p, ev); continue; } for (const k of ['safe', 'fast', 'brush', 'stop', 'wx', 'boost']) if (p[k] > 0) p[k] -= dt;
      if (p.id > 1 || st.auto) think(st, p, dt); if (p.stop > 0) continue;
      const c = cellOf(st, p.x, p.y), f = st.floor[c]; p.a += Math.max(-1, Math.min(1, adiff(p.ta, p.a) / (dt * (f === ICE ? 2.6 : 9.5)))) * dt * (f === ICE ? 2.6 : 9.5);
      if (f === BOOST && !(p.boost > 0.5)) { p.boost = 0.9; if (p.id === 1) ev.push({ t: 'boost' }); }
      let v = p.id === 1 ? R : SPEED * lerp(0.8, 0.95, st.sp.d); if (p.boost > 0) v *= 1.55; if (p.fast > 0) v *= 1.4; if (f === MUD) v *= 0.56; let vx = Math.cos(p.a) * v, vy = Math.sin(p.a) * v; if (f >= WIND) { const q = (f - WIND) * Math.PI / 2; vx += Math.cos(q) * 4.5; vy += Math.sin(q) * 4.5; }
      const L = hyp(vx, vy) * dt, n = Math.max(1, Math.ceil(L / 0.34));
      for (let i = 0; i < n && !p.dead && st.status === 'play'; i++) walk(st, p, vx * dt / n, vy * dt / n, ev);
      if (!p.dead && !(p.wx > 0)) for (const w of st.warps) for (let k = 0; k < 2; k++) if (hyp(p.x - w[k][0], p.y - w[k][1]) < 1.1 && !(p.wx > 0)) { const o = w[1 - k]; if (p.pts.length) p.pts.push([p.x, p.y], null); p.x = o[0]; p.y = o[1]; p.wx = 1.2; p.path = []; if (p.id === 1) ev.push({ t: 'warp', x: o[0], y: o[1] }); }
    }
    world(st, dt, ev); return ev;
  }
  const solid = (st, x, y) => { const b = st.block[cellOf(st, x, y)]; return b !== 0; };
  function walk(st, p, dx, dy, ev) {
    const M = st.M, id = p.id, r = 0.42; const free = (x, y) => !solid(st, x - r, y - r) && !solid(st, x + r, y - r) && !solid(st, x - r, y + r) && !solid(st, x + r, y + r);
    if (free(p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; } else { const l = hyp(dx, dy); if (free(p.x + dx, p.y)) p.x += dx; else if (free(p.x, p.y + dy)) p.y += dy; else if (free(p.x + dx, p.y + l)) { p.x += dx; p.y += l; } else if (free(p.x + dx, p.y - l)) { p.x += dx; p.y -= l; } }
    const cx = Math.floor(p.x), cy = Math.floor(p.y), c = cy * M + cx, home = st.own[c] === id, R = p.brush > 0 ? 1.8 : 0.78, k = Math.ceil(R);
    for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) {
      const h = hyp(cx + b + 0.5 - p.x, cy + a + 0.5 - p.y); if (h > R) continue; const q = c + a * M + b, o = st.trail[q];
      if (o && o !== id && h < 0.78) { const v = st.players[o - 1]; if (!v.dead && !(v.safe > 0)) { if (!home && hyp(v.x - p.x, v.y - p.y) < 1.4 && p.cells.length > v.cells.length) { kill(st, p, v, ev, 'trail'); return; } kill(st, v, p, ev, 'trail'); if (p.dead || st.status !== 'play') return; } }
      if (!home && !st.block[q] && st.own[q] !== id && st.trail[q] !== id && !st.trail[q]) { st.trail[q] = id; p.cells.push(q); }
    }
    if (home) { if (p.pts.length) capture(st, p, ev); } else { const l = p.pts[p.pts.length - 1]; if (!l || hyp(l[0] - p.x, l[1] - p.y) > 0.55) p.pts.push([p.x, p.y, p.brush > 0 ? 1 : 0]); }
    if (st.sp.kind === 'area' && id === 1) goal(st, ev);
  }
  function goal(st, ev) { if (st.status !== 'play') return; const k = st.sp.kind, g = st.sp.goal; if (k === 'area' ? pct(st, 1) >= g : k === 'treasure' ? st.got >= g : k === 'hunt' ? st.kills >= g : k === 'boss' ? st.boss.hp <= 0 : false) { st.status = 'clear'; ev.push({ t: 'clear' }); } else if (k === 'time' && st.t >= g) { if (rank(st)[0] === 1) { st.status = 'clear'; ev.push({ t: 'clear' }); } else { st.status = 'over'; st.why = 'rank'; ev.push({ t: 'over', why: 'rank' }); } } }
  // しかけ・道具・ボスの動き
  function world(st, dt, ev) {
    const M = st.M, me = st.me;
    for (const s of st.saws) { const [x, y] = sawAt(s, st.t); s.px = x; s.py = y; cut(st, x, y, 1.15, ev, 'saw'); }
    for (const s of st.slimes) { if (s.dead) continue; s.t -= dt; if (s.t <= 0) { s.t = 1 + rand(st) * 2; s.a += (rand(st) - 0.5) * 2.4; } const nx = s.x + Math.cos(s.a) * 2.6 * dt, ny = s.y + Math.sin(s.a) * 2.6 * dt; if (solid(st, nx + Math.cos(s.a), ny + Math.sin(s.a))) { s.a += 2 + rand(st); s.t = 1; } else { s.x = nx; s.y = ny; } if ((s.e = (s.e || 0) - dt) <= 0) { s.e = 0.16; disc(st, s.x, s.y, 1.5, 0); } }
    for (const o of st.objs) { if (o.done) continue; const c = cellOf(st, o.x, o.y); if (o.t === 'fount') { const w = st.own[c]; if (w !== o.o) { o.o = w; o.r = 1; } if (w && o.r < 8.5) { o.r += dt * 0.65; if ((o.e = (o.e || 0) - dt) <= 0) { o.e = 0.35; const ch = disc(st, o.x, o.y, o.r, w, true); if (ch.length) after(st, st.players[w - 1], ch, ev); } } } else if (o.t === 'key') { if (!me.dead && hyp(me.x - o.x, me.y - o.y) < 1.5) openDoor(st, o, ev); } }
    if (!me.dead) { for (const c of st.coins) if (!c.got && Math.abs(c.x - me.x) < 1.3 && Math.abs(c.y - me.y) < 1.3) { c.got = 1; st.coin++; ev.push({ t: 'coin', x: c.x, y: c.y }); } }
    // 道具
    if ((st.itemT -= dt) <= 0) { st.itemT = 9 + rand(st) * 5; if (st.items.length < 3 && (st.sp.n > 1 || st.mode === 'endless')) for (let q = 0; q < 60; q++) { const x = 3 + rand(st) * (M - 6), y = 3 + rand(st) * (M - 6); if (solid(st, x, y) || solid(st, x + 1, y) || solid(st, x - 1, y) || solid(st, x, y + 1) || solid(st, x, y - 1) || hyp(x - me.x, y - me.y) > 34) continue; st.items.push({ t: Object.keys(ITEMS)[Math.floor(rand(st) * (st.sp.foes ? 4 : 2))], x, y, life: 20 }); break; } }
    for (let i = st.items.length - 1; i >= 0; i--) { const o = st.items[i]; if ((o.life -= dt) <= 0) { st.items.splice(i, 1); continue; } for (const p of st.players) if (!p.dead && hyp(p.x - o.x, p.y - o.y) < 1.7) { const k = p.id === 1 ? 1 + st.ups.tool * 0.15 : 0.7; if (o.t === 'shield') p.shield = 1; else if (o.t === 'speed') p.fast = 5 * k; else if (o.t === 'brush') p.brush = 7 * k; else for (const v of st.players) if (v !== p && !v.dead) v.stop = (v.id === 1 ? 1.2 : 3.5 * k); st.items.splice(i, 1); ev.push({ t: 'item', k: o.t, id: p.id, x: o.x, y: o.y }); break; } }
    const B = st.boss; if (B && B.hp > 0) bossMove(st, B, dt, ev);
    if (st.sp.kind !== 'area') goal(st, ev);
  }
  function cut(st, x, y, r, ev, why) {
    const M = st.M; for (let a = Math.floor(y - r); a <= y + r; a++) for (let b = Math.floor(x - r); b <= x + r; b++) { if (a < 0 || b < 0 || a >= M || b >= M || hyp(b + 0.5 - x, a + 0.5 - y) > r) continue; const o = st.trail[a * M + b]; if (o) kill(st, st.players[o - 1], null, ev, why); }
    for (const p of st.players) if (!p.dead && hyp(p.x - x, p.y - y) < r + 0.6 && st.own[cellOf(st, p.x, p.y)] !== p.id) kill(st, p, null, ev, why);
  }
  function bossMove(st, B, dt, ev) {
    const me = st.me, slow = lerp(2.4, 3.7, st.sp.d); if (B.stun > 0) { B.stun -= dt; return; } B.cd -= dt; B.tt -= dt;
    if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) B.dash = 0.85; return; }
    if (B.cd <= 0) { B.cd = lerp(7, 4.5, st.sp.d) * (B.half ? 0.75 : 1); B.wait = 0.75; const p = me.pts.filter(Boolean), q = p.length ? p[Math.floor(p.length / 2)] : [me.x, me.y]; B.a = Math.atan2(q[1] - B.y, q[0] - B.x); ev.push({ t: 'ready', x: B.x, y: B.y }); return; }
    let v = slow; if (B.dash > 0) { B.dash -= dt; v = 13; if (B.dash <= 0) { B.stun = B.half ? 3.4 : 4.2; return; } } else if (B.tt <= 0) { B.tt = 1.2; let q = null, bd = 11; for (const z of me.pts) if (z) { const d = hyp(z[0] - B.x, z[1] - B.y); if (d < bd) { bd = d; q = z; } } if (q && rand(st) < 0.5) B.a = Math.atan2(q[1] - B.y, q[0] - B.x); else B.a += (rand(st) - 0.5) * 2.2; }
    const nx = B.x + Math.cos(B.a) * v * dt, ny = B.y + Math.sin(B.a) * v * dt; const fx = nx + Math.cos(B.a) * 1.6, fy = ny + Math.sin(B.a) * 1.6, wall = solid(st, fx, fy), land = !wall && st.own[cellOf(st, fx, fy)] === 1; if (wall || land) { if (land && B.dash > 0) { disc(st, fx, fy, 2.4, 0); ev.push({ t: 'crash', x: fx, y: fy }); if (st.land[1] === 0 && !me.dead) kill(st, me, null, ev, 'land'); } B.a = (land ? B.a + Math.PI : Math.atan2(st.M / 2 - B.y, st.M / 2 - B.x)) + (rand(st) - 0.5) * 1.6; if (B.dash > 0) B.stun = B.half ? 3.4 : 4.2; B.dash = 0; B.tt = 0.9; } else { B.x = nx; B.y = ny; }
    cut(st, B.x, B.y, 1.75, ev, 'boss');
  }

  // ---------- 考える（ライバルと、確かめる用の自動プレイ） ----------
  let PV = new Int32Array(0), QU = new Int32Array(0);
  // 広さ優先の道さがし。test がはじめて成り立つますまでの道（ますの列）。あぶない所はよける
  function route(st, x, y, test, risky, max) {
    const M = st.M, s = cellOf(st, x, y); if (PV.length < M * M) { PV = new Int32Array(M * M); QU = new Int32Array(M * M); } PV.fill(-1); PV[s] = s; let h = 0, t = 0; QU[t++] = s;
    while (h < t && t < (max || 1e9)) { const c = QU[h++]; if (test(c) && c !== s) { const r = []; let z = c; while (z !== s) { r.push(z); z = PV[z]; } return r.reverse(); } for (let k = 0; k < 8; k++) { const dx = k < 4 ? [1, -1, 0, 0][k] : [1, 1, -1, -1][k - 4], dy = k < 4 ? [0, 0, 1, -1][k] : [1, -1, 1, -1][k - 4], e = c + dx + dy * M; if (PV[e] >= 0 || st.block[e] || (!risky && st.avoid[e])) continue; if (k > 3 && (st.block[c + dx] || st.block[c + dy * M])) continue; PV[e] = c; QU[t++] = e; } } return null;
  }
  const homeRoute = (st, p) => route(st, p.x, p.y, (c) => st.own[c] === p.id) || route(st, p.x, p.y, (c) => st.own[c] === p.id, true);
  const goTo = (st, x0, y0, x, y) => { const M = st.M, cx = Math.max(1, Math.min(M - 2, Math.floor(x))), cy = Math.max(1, Math.min(M - 2, Math.floor(y))), g = cy * M + cx; const near = (c) => Math.abs(c % M - cx) <= 1 && Math.abs(((c / M) | 0) - cy) <= 1; if (!st.block[g] && !st.avoid[g]) return route(st, x0, y0, near); return null; };
  const pts = (st, r) => (r || []).filter((_, i) => i % 2 === 1 || i === r.length - 1).map((c) => [c % st.M + 0.5, ((c / st.M) | 0) + 0.5]);
  function follow(p) { while (p.path.length && hyp(p.path[0][0] - p.x, p.path[0][1] - p.y) < 1.3) p.path.shift(); if (p.path.length) { const q = p.path[Math.min(1, p.path.length - 1)]; p.ta = Math.atan2(q[1] - p.y, q[0] - p.x); return true; } return false; }
  // T のまわりをぐるっと囲む道
  function around(st, p, T, r) {
    let b = -1, bd = 1e9; const M = st.M; for (let i = 0; i < M * M; i++) if (st.own[i] === p.id) { const d = hyp(i % M + 0.5 - T[0], ((i / M) | 0) + 0.5 - T[1]); if (d < bd) { bd = d; b = i; } } if (b < 0) return null; const hx = b % M + 0.5, hy = ((b / M) | 0) + 0.5, a = Math.atan2(T[1] - hy, T[0] - hx), s = rand(st) < 0.5 ? 1 : -1;
    let x = p.x, y = p.y, out = []; for (const q of [-1.9 * s, -0.95 * s, 0, 0.95 * s, 1.9 * s]) { let e = null; for (const k of [1, 0.65, 1.4]) { const X = T[0] + Math.cos(a + q) * r * k, Y = T[1] + Math.sin(a + q) * r * k; e = goTo(st, x, y, X, Y); if (e) break; } if (!e || e.length > 60) continue; const z = pts(st, e); if (!z.length) continue; out = out.concat(z); [x, y] = z[z.length - 1]; } return out.length > 3 ? out : null;
  }
  function think(st, p, dt) {
    const M = st.M, mind = p.id === 1 ? [0, 0.95, 1.55, 0.35, 0.16] : MINDS[p.mind], out = p.cells.length > 0; p.th -= dt; const mv = follow(p); if (p.th > 0 && mv) return; if (p.th > 0 && !mv && out) p.th = 0; if (p.th > 0) return; p.th = mind[4] * (1.5 - p.sk * 0.5) * (0.8 + rand(st) * 0.4);
    if (out) {
      const r = homeRoute(st, p); p.homeD = r ? r.length : 99; if (!r) { p.path = []; p.ta += 0.7; return; }
      let th = 99; const near = (x, y, k) => { for (let i = 0; i < p.pts.length; i += 2) { const q = p.pts[i]; if (q) th = Math.min(th, (hyp(q[0] - x, q[1] - y) - 1) / k); } }; for (const o of st.players) if (o !== p && !o.dead && !(o.stop > 1)) near(o.x, o.y, o.fast > 0 ? 1.4 : 1); if (st.boss && st.boss.hp > 0 && p.id === 1 && !(st.boss.stun > 0.8)) near(st.boss.x, st.boss.y, st.boss.dash > 0 || st.boss.wait > 0 ? 1.4 : 0.6);
      const lim = mind[2] * lerp(0.6, 1, p.sk), long = (18 + 22 * mind[1]) * (p.id === 1 ? 1.5 : lerp(0.8, 1.15, st.sp.d)); if (p.act !== 'home' && (th < p.homeD * lim + 1.5 || p.pts.length * 0.55 + p.homeD > long * 1.6 || (!mv && p.act !== 'hunt'))) { p.act = 'home'; p.path = pts(st, r); } else if (p.act === 'home') p.path = pts(st, r);
      if (p.act === 'home') return;
    } else p.homeD = 0;
    // 近くの相手の線をねらう
    let best = null, bs = 0; for (const o of st.players) if (o !== p && !o.dead && !(o.safe > 0) && o.cells.length) { if (p.id !== 1 && rand(st) > mind[3] * p.sk + (st.own[cellOf(st, o.x, o.y)] === p.id ? 0.35 : 0)) continue; let oh = 99; if (o.id === 1) { for (let i = 0; i < M * M; i += 3) if (st.own[i] === 1) oh = Math.min(oh, hyp(i % M - o.x, ((i / M) | 0) - o.y)); } else oh = o.homeD || 8; for (let i = 0; i < o.pts.length; i += 2) { const q = o.pts[i]; if (!q) continue; const d = hyp(q[0] - p.x, q[1] - p.y); if (d > (p.id === 1 ? 20 : 15)) continue; const s = oh * 0.9 - d; if (s > bs) { bs = s; best = q; } } }
    if (best) { const r = goTo(st, p.x, p.y, best[0], best[1]); if (r && r.length < 30) { p.act = 'hunt'; p.path = pts(st, r); if (p.path.length) return; } }
    if (out && mv) return; if (p.act === 'hunt' && out) { p.act = 'home'; return; }
    // ボスは、突進のあとに目を回している間がねらい目。それまでは陣地の中で待つ
    if (p.id === 1 && st.boss && st.boss.hp > 0) { const B = st.boss, d = hyp(B.x - p.x, B.y - p.y); if (B.stun > 1.9 && d < 26) { const q = around(st, p, [B.x, B.y], 3); if (q) { p.act = 'loop'; p.path = q; return; } } if (d < 24 && !(B.stun > 0)) { let b = null, bd = 1e9; for (let i = 0; i < 40; i++) { const c = Math.floor(rand(st) * M * M); if (st.own[c] !== 1) continue; const x = c % M + 0.5, y = ((c / M) | 0) + 0.5, e = hyp(x - B.x, y - B.y) + (st.own[c + 2] === 1 && st.own[c - 2] === 1 && st.own[c + 2 * M] === 1 && st.own[c - 2 * M] === 1 ? 0 : 30); if (e < bd) { bd = e; b = [x, y]; } } if (b) { p.path = [b]; p.act = 'wait'; p.ta = Math.atan2(b[1] - p.y, b[0] - p.x); return; } } }
    // 目あて（宝・ボス・ばくだん）を囲みに行く
    if (p.id === 1 || rand(st) < 0.12) { const T = []; if (p.id === 1) { for (const o of st.objs) if (!o.done && (o.t === 'chest' || o.t === 'key' || o.t === 'bomb')) { const c = cellOf(st, o.x, o.y); if (o.t === 'chest' && st.block[c]) continue; T.push([o.x, o.y, o.t === 'chest' ? 0 : st.sp.kind === 'area' || st.sp.kind === 'time' ? 6 : 16]); } if (st.boss && st.boss.hp > 0) T.push([st.boss.x, st.boss.y, 0, st.boss.stun > 1.5 ? 3.6 : 6.5]); } else for (const o of st.objs) if (!o.done && o.t === 'bomb') T.push([o.x, o.y, 0]);
      T.sort((a, b) => hyp(a[0] - p.x, a[1] - p.y) + a[2] - hyp(b[0] - p.x, b[1] - p.y) - b[2]); const g = T[0]; if (g && !(g[3] && st.boss.stun < 1.6 && hyp(g[0] - p.x, g[1] - p.y) < 9) && (st.sp.kind === 'treasure' || (st.sp.kind === 'boss' && (st.boss.stun > 1.2 || rand(st) < 0.35)) || rand(st) < 0.5)) { const near = hyp(g[0] - p.x, g[1] - p.y); if (near < (g[3] ? 16 : 24)) { const r = around(st, p, g, g[3] || 3.2); if (r) { p.act = 'loop'; p.path = r; return; } } else { const a = Math.atan2(g[1] - p.y, g[0] - p.x); if (loop(st, p, a, mind)) return; } } }
    let ba = null, bv = -1e9; for (let k = 0; k < 9; k++) { const a = rand(st) * TAU, L = 9 + 9 * mind[1]; let v = 0; for (let q = 3; q < L; q += 2) { const c = cellOf(st, Math.max(0, Math.min(M - 1, p.x + Math.cos(a) * q)), Math.max(0, Math.min(M - 1, p.y + Math.sin(a) * q))); v += st.block[c] ? -1.2 : st.own[c] === p.id ? -0.25 : st.own[c] ? 1.2 : 1; } for (const o of st.players) if (o !== p && !o.dead) v -= Math.max(0, 9 - hyp(o.x - p.x - Math.cos(a) * L * 0.6, o.y - p.y - Math.sin(a) * L * 0.6)) * 0.35 * mind[2]; if (v > bv) { bv = v; ba = a; } }
    if (!loop(st, p, ba, mind)) { p.ta = rand(st) * TAU; }
  }
  function loop(st, p, a, mind) {
    // 自分の陣地のはしまで行ってから、四角く回って帰る
    let e = 0; while (e < st.M && st.own[cellOf(st, clampM(st, p.x + Math.cos(a) * e), clampM(st, p.y + Math.sin(a) * e))] === p.id) e++; const L = (5 + 8 * mind[1] * (0.6 + rand(st) * 0.6)) * (p.id === 1 ? 1.1 : lerp(0.7, 1.1, st.sp.d)), W = L * (0.7 + rand(st) * 0.7), s = rand(st) < 0.5 ? 1 : -1, C = Math.cos(a), S = Math.sin(a), P = [[e + L, 0], [e + L, W * s], [Math.max(1, e - 2), W * s]];
    let x = p.x, y = p.y, out = []; for (const [f, g] of P) { const r = goTo(st, x, y, p.x + C * f - S * g, p.y + S * f + C * g); if (!r || r.length > 45 + e) continue; const z = pts(st, r); if (z.length) { out = out.concat(z); [x, y] = z[z.length - 1]; } } if (out.length < 3) return false; p.act = 'loop'; p.path = out; return true;
  }
  const clampM = (st, v) => Math.max(0, Math.min(st.M - 1, v));

  // ---------- 保存 ----------
  function pack(st) {
    let s = '', c = st.own[0], n = 0; const put = () => { s += c + (n > 1 ? n.toString(36) : '') + ','; }; for (let i = 0; i < st.own.length; i++) if (st.own[i] === c) n++; else { put(); c = st.own[i]; n = 1; } put();
    return { v: 1, mode: st.mode, level: st.level, seed: st.seed, round: st.round, ups: st.ups, t: Math.round(st.t * 10) / 10, own: s, lives: st.lives, kills: st.kills, got: st.got, coin: st.coin, misses: st.misses, ext: st.ext, hp: st.boss ? st.boss.hp : 0, objs: st.objs.map((o) => (o.done ? 1 : 0)).join(''), coins: st.coins.map((o) => (o.got ? 1 : 0)).join(''), slimes: st.slimes.map((o) => (o.dead ? 1 : 0)).join('') };
  }
  const valid = (g) => !!(g && g.v === 1 && (g.mode === 'level' ? g.level >= 1 : g.mode === 'endless') && typeof g.own === 'string' && g.lives > 0);
  function unpack(g) {
    const st = g.mode === 'level' ? newLevel(g.level, g.ups) : newEndless(g.seed, g.ups, g.round), own = []; for (const q of g.own.split(',')) if (q) { const c = +q[0], n = q.length > 1 ? parseInt(q.slice(1), 36) : 1; for (let i = 0; i < n; i++) own.push(c); } if (own.length !== st.own.length) return st; if (!(g.t > 0)) return st;
    st.land.fill(0); st.own.fill(0); [...g.objs].forEach((q, i) => { if (q === '1' && st.objs[i]) { st.objs[i].done = 1; if (st.objs[i].t === 'key') { const d = st.doors[st.objs[i].door]; d.open = 1; for (const c of d.cells) st.block[c] = 0; } } }); own.forEach((o, i) => { if (o && !st.block[i] && st.players[o - 1]) setOwn(st, i, o); }); [...g.coins].forEach((q, i) => { if (q === '1' && st.coins[i]) st.coins[i].got = 1; }); [...(g.slimes || '')].forEach((q, i) => { if (q === '1' && st.slimes[i]) st.slimes[i].dead = 1; });
    for (const k of ['t', 'lives', 'kills', 'got', 'coin', 'misses', 'ext']) st[k] = g[k] || 0; if (st.ext && st.sp.kind === 'time') st.sp.goal += 30; if (st.boss && g.hp > 0) { st.boss.hp = g.hp; st.boss.half = g.hp <= st.boss.max / 2 ? 1 : 0; } for (const p of st.players) respawn(st, p, []); st.dirty = []; return st;
  }
  function revive(st) { st.status = 'play'; st.lives = 2; st.ext = 1; if (st.why === 'rank') { st.sp.goal += 30; st.lives = Math.max(2, st.lives); } if (st.me.dead > 0) st.me.dead = 0.4; }
  // クリアの星：1つめはクリア、2つめは1回もしっぱいしない、3つめは早さ（広さくらべは差をつけて勝つ）
  const par = (sp) => (sp.kind === 'area' ? 50 + sp.goal * 1.5 : sp.kind === 'treasure' ? 25 + sp.goal * 22 : sp.kind === 'hunt' ? 35 + sp.goal * 25 : 40 + sp.goal * 25);
  function starsOf(st) { const s = [1, st.misses ? 0 : 1, 0]; if (st.sp.kind === 'time') { const r = rank(st); s[2] = !r[1] || st.land[1] >= st.land[r[1]] * 1.3 ? 1 : 0; } else s[2] = st.t <= par(st.sp) ? 1 : 0; return s; }
  root.Engine = { TAU, SPEED, BOOST, ICE, MUD, WIND, GIMMICKS, GI, WORLDS, KINDS, SHAPES, MINDS, ITEMS, rng, mod, spec, specRound, newLevel, newEndless, step, pct, rank, sawAt, pack, unpack, valid, revive, par, starsOf, cellOf, shapeAt };
})(typeof window === 'undefined' ? module.exports : window);
