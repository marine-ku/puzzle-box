// くるくるタワー：塔づくり・玉の動き・しかけ・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
// 玉は塔の手前（角度は一定）ではずみ、塔のほうが回る。床は16こまに分け、こまごとに種類がある。
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, N = 16, SLOT = TAU / N, GAP = 3.2, BR = 0.3, ORB = 1.6, G = 27, JUMP = 9.7, VMAX = 17, WALLH = 2.3;
  // こまの種類
  const GAPS = -1, SOLID = 0, SPIKE = 1, CRACK = 2, GATE = 3, LOCK = 4, SWITCH = 5, BOOM = 6, BELT = 7, ZAP = 8, WEAK = 9;
  // しかけ：[記号, 名前, 説明]
  const GIMMICKS = [
    ['spike', 'とげの床', '赤いとげにのると、しっぱいです。はずんでいる間に通りすぎましょう'],
    ['crack', 'われる床', 'ひびの入った床は、1回のるとわれて、下へ行けます'],
    ['swing', 'ゆれる床', '床が左右に動きます。あなが来るのを待ちましょう'],
    ['roll', 'ころころうに', '床の上をうにが行ったり来たり。さわるとしっぱいです'],
    ['wall', 'かべ', 'かべは通りぬけられません。反対まわりで行きましょう'],
    ['spin', 'まわる床', '床がずっと回っています'],
    ['belt', 'ベルト', 'のると、矢印のほうへ流されます'],
    ['zap', 'ビリビリ床', '黄色く光っている間だけ、のるとしっぱいです'],
    ['gate', 'シャッター', 'あなが開いたり閉じたりします。開いたときに落ちましょう'],
    ['boom', 'ばくだん床', 'のると、下の床を3まいまとめてこわします'],
    ['switch', 'スイッチ', '青いスイッチをふむと、とじたあなが開きます'],
    ['dark', 'くらやみ', '近くの床しか見えません']
  ];
  const GI = {}; GIMMICKS.forEach((g, i) => { GI[g[0]] = i; });
  // ワールド：[名前, とくちょうのしかけ, 後半に出るしかけ, ボスの名前]
  const WORLDS = [
    ['くだもの畑', ['spike'], ['spike'], 'いちごだいおう'],
    ['おかしの国', ['crack'], ['boom'], 'クッキーだいおう'],
    ['海のそこ', ['swing'], ['roll'], 'うにだいおう'],
    ['こおりの山', ['wall'], ['swing'], 'ゆきだるまだいおう'],
    ['ゆうえんち', ['spin'], ['belt'], 'ピエロだいおう'],
    ['夜のまち', ['zap'], ['gate'], 'でんきだいおう'],
    ['マグマの火山', ['boom'], ['roll', 'spin'], 'マグマだいおう'],
    ['ほしぞら', ['switch'], ['gate', 'dark'], 'うちゅうだいおう']
  ];
  const KINDS = { normal: 'ふつうの塔', bonus: 'コインの塔', chase: 'おいかけてくる塔', fire: 'ほのおの塔', boss: 'ボスの塔' };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const mod = (x, m) => ((x % m) + m) % m;
  const adiff = (a, b) => mod(a - b + Math.PI, TAU) - Math.PI;   // a - b を -π〜π に
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- ステージの内容 ----------
  function spec(n) {
    const w = Math.floor((n - 1) / 10), k = (n - 1) % 10 + 1, lap = Math.floor(w / WORLDS.length), rnd = rng(n * 7919 + 13);
    const world = w % WORLDS.length, W = WORLDS[world], kind = k === 10 ? 'boss' : k === 5 ? 'chase' : k === 7 ? 'bonus' : k === 8 ? 'fire' : 'normal';
    const d = Math.min(1, (n - 1) / 95 + (k - 1) * 0.006);
    // このステージに出るしかけ：ワールドのもの＋いままでに出たもの
    const own = k >= 6 ? W[1].concat(W[2]) : W[1].slice(), past = [];
    for (let i = 0; i < (lap ? WORLDS.length : world); i++) if (i !== world) for (const g of WORLDS[i][1].concat(WORLDS[i][2])) if (g !== 'spike' && g !== 'dark' && !own.includes(g) && !past.includes(g)) past.push(g);
    const mix = [], many = Math.min(past.length, k < 3 ? 0 : (world ? 1 : 0) + (k > 7 ? 1 : 0) + lap); while (mix.length < many) { const g = past[Math.floor(rnd() * past.length)]; if (!mix.includes(g)) mix.push(g); }
    return { n, world, lap, k, kind, d, own: own.filter((g) => g !== 'spike' && g !== 'dark'), mix, dark: own.includes('dark') && k % 2 === 0, ice: world === 3, floors: kind === 'bonus' ? 18 : kind === 'boss' ? 14 + Math.min(10, w) : Math.min(50, 17 + k + Math.round(w * 2.4)), name: W[0], hp: Math.min(8, 4 + Math.floor(w / 2)) };
  }

  // ---------- 床づくり ----------
  // slots：16こまの種類。off：いまの回転。swing/spin：床の動き。wall：かべの角度。roll：ころがるうに。items：星・コインなど
  function makeFloor(rnd, i, prev, o) {
    const ri = (k) => Math.floor(rnd() * k), S = new Array(N).fill(SOLID), f = { i, y: -i * GAP, slots: S, off: 0, items: [] }, d = o.d;
    const pg = prev ? prev.gap : 0, gw = o.easy ? 4 : d < 0.12 ? 4 : d < 0.55 ? 3 : rnd() < 0.55 ? 3 : 2;
    const free = (a, w) => { for (let q = 0; q < w; q++) if (S[mod(a + q, N)] !== SOLID) return false; return true; };
    const near = (a) => Math.abs(mod(a - pg + N / 2, N) - N / 2) <= 1.5;   // 上のあなの真下
    const put = (t, w, avoid) => { for (let q = 0; q < 30; q++) { const a = ri(N); let ok = free(a, w); for (let z = 0; z < w && ok && avoid; z++) if (near(a + z)) ok = false; if (ok) { for (let z = 0; z < w; z++) S[mod(a + z, N)] = t; return a; } } return -1; };
    // いちばん大事なあな。上のあなから、ほどよくはなす
    const far = o.easy ? 2 + ri(3) : 3 + ri(d < 0.2 ? 4 : 6), at = mod(Math.round(pg) + (rnd() < 0.5 ? -1 : 1) * far - Math.floor(gw / 2), N), g = o.g;
    const hole = (t) => { for (let q = 0; q < gw; q++) S[mod(at + q, N)] = t; };
    f.gap = mod(at + (gw - 1) / 2, N); f.g = g || '';
    if (g === 'crack') { hole(CRACK); if (rnd() < 0.7) put(CRACK, 2); }
    else if (g === 'gate') { hole(GATE); f.gate = { w: 1.5 + d * 0.8, ph: rnd() * TAU }; }
    else if (g === 'switch') { hole(LOCK); put(SWITCH, 2); }
    else { hole(GAPS); if (rnd() < (o.easy ? 0.6 : 0.5 - d * 0.3)) put(GAPS, Math.max(2, gw - 1)); }
    if (g === 'boom') put(BOOM, 2);
    if (g === 'belt') { f.dir = rnd() < 0.5 ? -1 : 1; put(BELT, 4); put(BELT, 3); }
    if (g === 'zap') { f.zap = { w: 1.7 + d * 0.7, ph: rnd() * TAU }; put(ZAP, 3, true); put(ZAP, 2, true); if (d > 0.4) put(ZAP, 2, true); }
    if (g === 'spin') f.spin = (rnd() < 0.5 ? -1 : 1) * lerp(0.5, 1.05, d);
    if (g === 'swing') f.swing = { a: lerp(0.5, 0.95, d), w: lerp(0.9, 1.5, d), ph: rnd() * TAU };
    if (g === 'roll') f.roll = [{ a: mod(pg + 4 + ri(9), N) * SLOT, amp: lerp(0.5, 0.95, d), w: lerp(1, 1.7, d), ph: rnd() * TAU }];
    // とげ
    if (!o.easy && i > 0) { const m = o.spikes ? Math.min(5, Math.floor(rnd() * (1.6 + d * 4.2)) + (d > 0.05 ? 1 : 0) + (o.hot || 0)) : 0; for (let q = 0; q < m; q++) put(SPIKE, rnd() < 0.3 + d * 0.3 ? 2 : 1, true); }
    if (g === 'wall') { const c = []; for (let a = 0; a < N; a++) if (S[a] === SOLID && S[mod(a - 1, N)] === SOLID && !near(a) && !near(a - 1)) c.push(a); if (c.length) f.wall = c[ri(c.length)] * SLOT; }
    return f;
  }
  const angOf = (slot) => (slot + 0.5) * SLOT;
  const SPIKY = (f, a) => f.slots[mod(a - 1, N)] === SPIKE || f.slots[mod(a + 1, N)] === SPIKE;
  function addItems(rnd, fs, o) {
    const solid = (f) => { const c = []; f.slots.forEach((t, a) => { if (t === SOLID) c.push(a); }); return c; };
    for (const f of fs) {
      if (!f.i || f.goal || f.boss) continue;
      if (o.bonus) { const a = rnd() * N; for (let q = 0; q < 7; q++) f.items.push({ t: 'coin', a: mod(a + q * 0.9, N) * SLOT, y: 0.55 + Math.sin(q / 6 * Math.PI) * 0.7 }); continue; }
      if (o.hot && f.i % 4 === 2) { const c = solid(f), q = c.filter((a) => !SPIKY(f, a)), z = q.length ? q : c; if (z.length) { f.items.push({ t: 'fire', a: angOf(z[Math.floor(rnd() * z.length)]), y: 0.8 }); continue; } }
      const r = rnd();
      if (r < 0.3) { for (let q = 0; q < 3; q++) f.items.push({ t: 'coin', a: angOf(f.gap) - f.off, y: 0.5 + q * 0.75, inGap: 1 }); }
      else if (r < 0.52) { const c = solid(f); if (c.length) { const a = c[Math.floor(rnd() * c.length)]; for (let q = -1; q < 2; q++) f.items.push({ t: 'coin', a: angOf(a + q * 0.8), y: 1.05 - Math.abs(q) * 0.25 }); } }
      if (o.d > 0.08 && f.i > 3 && rnd() < 0.06) { const c = solid(f); if (c.length) f.items.push({ t: rnd() < 0.5 ? 'shield' : 'fire', a: angOf(c[Math.floor(rnd() * c.length)]), y: 0.8 }); }
    }
    if (o.stars) for (const p of [0.27, 0.55, 0.82]) { let i = Math.max(1, Math.round((fs.length - 1) * p)); while (fs[i] && (fs[i].goal || fs[i].boss || fs[i].spin)) i--; const f = fs[Math.max(1, i)], c = solid(f).filter((a) => Math.abs(mod(a - f.gap + N / 2, N) - N / 2) > 3); const all = c.length ? c : solid(f); f.items = f.items.filter((q) => q.inGap); f.items.push({ t: 'star', a: angOf(all.length ? all[Math.floor(rnd() * all.length)] : f.gap), y: 0.75, n: [0.27, 0.55, 0.82].indexOf(p) }); }
  }
  function bossSlots(rnd, hp, d) { const S = new Array(N).fill(SOLID), a = Math.floor(rnd() * N), b = a + 8; for (const q of [a, a + 1, a + 2, b, b + 1]) S[mod(q, N)] = WEAK; const m = 2 + Math.round(d * 3); for (let q = 0, t = 0; q < m && t < 40; t++) { const z = Math.floor(rnd() * N); if (S[z] === SOLID && S[mod(z + 1, N)] !== SPIKE && S[mod(z - 1, N)] !== SPIKE) { S[z] = SPIKE; q++; } } return S; }

  // ---------- はじめる ----------
  const base = (mode, level, sp) => ({ v: 1, mode, level, world: sp.world, sp, floors: [], rot: 0, rv: 0, push: 0, y: 1.6, vy: 0, i: 0, streak: 0, score: 0, passed: 0, coins: 0, stars: [0, 0, 0], shield: 0, fire: 0, t: 0, status: 'play', safe: 0, chase: null, ext: 0, combo: 0 });
  function newLevel(n) {
    const sp = spec(n), rnd = rng(n * 104729 + 7), st = base('level', n, sp), fs = st.floors, pool = sp.own, m = sp.floors;
    st.total = m; let prev = null, run = 0;
    for (let i = 0; i < m; i++) {
      let g = ''; const o = { d: sp.d, easy: i < 2 || sp.kind === 'bonus', spikes: n > 2 || i > 6, hot: sp.kind === 'fire' ? 2 : 0 };
      if (i > 1 && sp.kind !== 'bonus') { const r = rnd(); if (pool.length && (r < 0.42 + sp.d * 0.12 || (i === 3))) g = pool[Math.floor(rnd() * pool.length)]; else if (sp.mix.length && r < 0.72) g = sp.mix[Math.floor(rnd() * sp.mix.length)]; }
      if (g === 'boom' && run > 0) g = ''; run = g === 'boom' ? 4 : run - 1; if (sp.kind === 'chase' && (g === 'switch' || g === 'gate') && rnd() < 0.6) g = '';
      o.g = g; const f = makeFloor(rnd, i, prev, o); fs.push(f); prev = f;
    }
    const end = { i: m, y: -m * GAP, slots: new Array(N).fill(SOLID), off: 0, items: [], gap: 0, g: '' };
    if (sp.kind === 'boss') { end.boss = { hp: sp.hp, max: sp.hp, hit: 0 }; end.slots = bossSlots(rnd, sp.hp, sp.d); end.spin = lerp(0.45, 0.8, sp.d) * (rnd() < 0.5 ? -1 : 1); st.bossSeed = Math.floor(rnd() * 1e9); } else end.goal = 1;
    fs.push(end); addItems(rnd, fs, { d: sp.d, stars: sp.kind !== 'bonus', bonus: sp.kind === 'bonus', hot: sp.kind === 'fire' });
    if (sp.kind === 'chase') st.chase = { y: 11, v: GAP / lerp(1.9, 1.3, sp.d) };
    st.rot = -angOf(mod(fs[0].gap + 6, N)); for (const f of fs) moveFloor(f, 0); return st;
  }
  // どこまでも：25まいごとに景色としかけが変わる
  function newEndless(seed) { const sp = { world: 0, kind: 'endless', d: 0, own: [], mix: [], ice: false, dark: false, name: WORLDS[0][0] }, st = base('endless', 0, sp); st.seed = seed; st.total = 0; st.order = [0, 1, 2, 3, 4, 5, 6, 7]; const r = rng(seed); for (let i = 7; i > 1; i--) { const j = 1 + Math.floor(r() * i); [st.order[i], st.order[j]] = [st.order[j], st.order[i]]; } grow(st, 16); st.rot = -angOf(mod(st.floors[0].gap + 6, N)); return st; }
  const zoneOf = (st, i) => { const z = Math.floor(i / 25); return st.order[z % 8]; };
  function grow(st, to) {
    while (st.floors.length <= to) {
      const i = st.floors.length, rnd = rng(st.seed + i * 7793), z = zoneOf(st, i), W = WORLDS[z], d = Math.min(1, i / 260), pool = W[1].concat(W[2]).filter((g) => g !== 'dark' && g !== 'spike'), prev = st.floors[i - 1]; let g = '';
      if (i > 3) { const r = rnd(); if (pool.length && r < 0.45) g = pool[Math.floor(rnd() * pool.length)]; else if (i > 60 && r < 0.68) { const q = GIMMICKS[1 + Math.floor(rnd() * 10)][0]; g = q; } }
      const f = makeFloor(rnd, i, prev, { d, g, easy: i < 3, spikes: i > 5 }); f.zone = z; st.floors.push(f); addItems(rnd, [f], { d }); moveFloor(f, st.t);
    }
  }

  // ---------- 動き ----------
  function moveFloor(f, t) { if (f.spin) f.off = mod(f.spin * t + (f.so || 0), TAU); else if (f.swing) f.off = f.swing.a * Math.sin(f.swing.w * t + f.swing.ph); }
  const gateOpen = (f, t) => Math.max(0, Math.min(1, 0.5 + 1.5 * Math.sin(f.gate.w * t + f.gate.ph)));      // 0：とじている 1：開いている
  const zapOn = (f, t) => Math.sin(f.zap.w * t + f.zap.ph) > 0.1;
  const zapSoon = (f, t) => !zapOn(f, t) && zapOn(f, t + 0.45);
  const rollAt = (r, t) => r.a + r.amp * Math.sin(r.w * t + r.ph);
  const theta = (st) => mod(-st.rot, TAU);
  // 角度 th にのったときの、こまの種類。はしは少しおまけする（とげは内がわだけ、あなは少し広め）
  function slotAt(f, th, t) {
    const x = mod(th - f.off, TAU) / SLOT, a = Math.floor(x) % N, u = x - Math.floor(x), T = f.slots[a], E2 = 0.17, open = (z) => z === GAPS || (z === GATE && gateOpen(f, t) > 0.5);
    if (T === SPIKE || T === ZAP) { const q = u < E2 ? f.slots[mod(a - 1, N)] : u > 1 - E2 ? f.slots[mod(a + 1, N)] : T; if (q !== T) return [open(q) ? SOLID : q, a]; }
    return [open(T) ? GAPS : T, a];
  }
  function breakFloor(st, f, ev, why) { if (f.broken) return; f.broken = 1; ev.push({ t: 'break', i: f.i, why }); }
  function passFloor(st, f, ev) { st.i++; st.streak++; st.passed++; const p = 10 * Math.min(10, st.streak); st.score += p; ev.push({ t: 'pass', i: f.i, streak: st.streak, p }); if (st.mode === 'endless') { grow(st, st.i + 14); const z = zoneOf(st, st.i); if (z !== st.world) { st.world = z; st.sp.world = z; st.sp.ice = z === 3; st.sp.name = WORLDS[z][0]; ev.push({ t: 'zone', w: z }); } if (st.i > 6) st.floors[st.i - 6] = null; } }
  function die(st, ev, why) {
    if (st.safe > 0) return false;
    if (st.shield) { st.shield = 0; st.safe = 1.2; ev.push({ t: 'shield' }); return false; }
    st.status = 'over'; st.why = why; ev.push({ t: 'die', why }); return true;
  }
  const JV = JUMP;
  // dr：この間に塔を回したい角度
  function step(st, dt, dr) {
    const ev = []; if (st.status !== 'play') return ev; const n = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / n;
    for (let q = 0; q < n && st.status === 'play'; q++) sub(st, h, dr / n, ev); return ev;
  }
  function sub(st, dt, dr, ev) {
    st.t += dt; if (st.safe > 0) st.safe -= dt; if (st.fire > 0) st.fire -= dt;
    for (let i = Math.max(0, st.i - 1); i < Math.min(st.floors.length, st.i + 12); i++) if (st.floors[i]) moveFloor(st.floors[i], st.t);
    const f = st.floors[st.i];
    // 塔を回す。こおりの山では、すべってすぐには止まらない
    let mv = dr; if (st.sp.ice) { st.rv += (dr / dt - st.rv) * (1 - Math.exp(-dt * 7)); mv = st.rv * dt; } else st.rv = dr / dt;
    if (st.push) { const p = st.push * Math.min(1, dt * 5); mv += p; st.push -= p; if (Math.abs(st.push) < 0.004) st.push = 0; }
    st.rot += mv;
    if (f && f.wall !== undefined && !f.broken && st.y - BR < f.y + WALLH) { const w = f.wall + f.off, a = adiff(theta(st), w), lim = 0.27; if (Math.abs(a) < lim) { const s = st.side && st.side[0] === f.i ? st.side[1] : a >= 0 ? 1 : -1; st.rot -= s * lim - a; st.rv = 0; if (Math.abs(mv) > 0.002 && !(st.bump > 0)) { st.bump = 0.25; ev.push({ t: 'bump' }); } } else st.side = [f.i, a >= 0 ? 1 : -1]; }
    if (st.bump > 0) st.bump -= dt;
    // 落ちる・はずむ
    const y0 = st.y; st.vy = Math.max(-VMAX, st.vy - G * dt); st.y += st.vy * dt;
    const th = theta(st);
    if (f && !f.broken && f.roll && st.safe <= 0 && st.fire <= 0) for (const r of f.roll) if (!r.dead && Math.abs(adiff(th, rollAt(r, st.t) + f.off)) < 0.3 && st.y - BR < f.y + 0.5 && st.y > f.y) { if (st.streak >= 3) { r.dead = 1; ev.push({ t: 'pop', i: f.i }); } else if (die(st, ev, 'roll')) return; else r.dead = 1; }
    // 集める物
    for (let z = Math.max(0, st.i - 1); z <= st.i; z++) { const F = st.floors[z]; if (!F) continue; for (const it of F.items) if (!it.got && Math.abs(adiff(th, it.a + F.off)) < 0.36 && Math.abs(F.y + it.y - st.y) < 0.62) { it.got = 1; if (it.t === 'coin') st.coins++; else if (it.t === 'star') st.stars[it.n] = 1; else if (it.t === 'shield') st.shield = 1; else st.fire = 3; ev.push({ t: 'get', k: it.t, i: z }); } }
    if (f && st.vy < 0 && y0 - BR >= f.y && st.y - BR < f.y) land(st, f, th, ev);
    else if (f && st.y - BR < f.y - 0.05) { if (f.broken || slotAt(f, th, st.t)[0] === GAPS) passFloor(st, f, ev); }
    if (st.chase && st.passed > 0 && st.status === 'play') { const c = st.chase; c.y = Math.min(c.y - c.v * dt, st.y + GAP * 4.2); if (c.y < st.y + 0.5) { if (die(st, ev, 'chase')) return; c.y = st.y + GAP * 3; } }
  }
  function land(st, f, th, ev) {
    if (f.broken) { passFloor(st, f, ev); return; }
    const [T, a] = slotAt(f, th, st.t), hot = st.streak >= 3 || st.fire > 0; if (T === GAPS) { passFloor(st, f, ev); return; }
    const hop = (v) => { st.y = f.y + BR; st.vy = v || JV; };
    if (f.goal) { hop(JV * 0.8); st.status = 'clear'; ev.push({ t: 'goal' }); return; }
    if (f.boss) {
      const B = f.boss, weak = T === WEAK || hot; st.streak = 0; st.fire = 0;
      if (weak) { B.hp--; hop(13.5); ev.push({ t: 'hit', hp: B.hp }); st.score += 200; if (B.hp <= 0) { f.broken = 1; st.status = 'clear'; ev.push({ t: 'boss' }); return; } const r = rng(st.bossSeed + B.hp * 77); f.slots = bossSlots(r, B.hp, st.sp.d); f.so = f.off - (f.spin = -f.spin * 1.22) * st.t; if (B.hp <= Math.floor(B.max / 2)) f.roll = [{ a: r() * TAU, amp: 0.9, w: 1.3, ph: 0 }]; st.safe = 0.7; return; }
      if (T === SPIKE) { if (die(st, ev, 'spike')) return; } hop(); ev.push({ t: 'bounce', i: f.i, a, th }); return;
    }
    if (hot) { hop(st.fire > 0 ? 4.5 : JV * 0.9); breakFloor(st, f, ev, 'hot'); if (st.fire <= 0) st.streak = 0; st.score += 30; return; }
    if (T === SPIKE || T === ZAP && zapOn(f, st.t)) { hop(); if (die(st, ev, T === ZAP ? 'zap' : 'spike')) return; ev.push({ t: 'bounce', i: f.i, a, th }); st.streak = 0; return; }
    st.streak = 0; hop();
    if (T === CRACK) { for (let q = 1, s = a; q < N && f.slots[mod(s, N)] === CRACK; q++, s++) f.slots[mod(s, N)] = -2; for (let q = 1, s = a - 1; q < N && f.slots[mod(s, N)] === CRACK; q++, s--) f.slots[mod(s, N)] = -2; f.slots = f.slots.map((x) => (x === -2 ? GAPS : x)); f.rev = (f.rev || 0) + 1; ev.push({ t: 'crack', i: f.i }); }
    else if (T === SWITCH) { if (f.slots.includes(LOCK)) { f.slots = f.slots.map((x) => (x === LOCK ? GAPS : x)); f.rev = (f.rev || 0) + 1; ev.push({ t: 'switch', i: f.i }); } }
    else if (T === BOOM) { ev.push({ t: 'boom', i: f.i }); for (let q = 0; q < 4; q++) { const F = st.floors[f.i + q]; if (F && !F.goal && !F.boss) breakFloor(st, F, ev, 'boom'); } st.vy = 5; }
    else if (T === BELT) { st.push = -f.dir * 1.15; ev.push({ t: 'belt' }); }
    ev.push({ t: 'bounce', i: f.i, a, th });
  }

  // しっぱいしたあと・とちゅうから：いまの床の、安全なこまの上へもどす
  function revive(st) {
    const f = st.floors[st.i]; st.status = 'play'; st.streak = 0; st.fire = 0; st.push = 0; st.rv = 0; st.vy = 0; st.safe = 2.5; let best = -1, bs = -1;
    for (let a = 0; a < N; a++) { if (f.slots[a] !== SOLID && f.slots[a] !== CRACK) continue; let s = 9; for (let q = 0; q < N; q++) if (f.slots[q] === SPIKE || f.slots[q] === ZAP || (f.wall !== undefined && Math.abs(adiff(f.wall, angOf(q))) < 0.3)) s = Math.min(s, Math.abs(mod(q - a + N / 2, N) - N / 2)); if (s > bs) { bs = s; best = a; } }
    if (best < 0) best = 0; st.rot = -(angOf(best) + f.off); st.y = f.y + 1.9; st.side = null; if (st.chase) st.chase.y = st.y + GAP * 4.2;
  }
  // 保存：塔は番号から作り直せるので、場所と集めた物だけ
  function pack(st) { const items = []; for (const f of st.floors) if (f) f.items.forEach((q, k) => { if (q.got) items.push(f.i + ':' + k); }); return { v: 1, mode: st.mode, level: st.level, seed: st.seed, i: st.i, score: st.score, coins: st.coins, stars: st.stars, shield: st.shield, ext: st.ext, hp: st.mode === 'level' && st.floors[st.floors.length - 1].boss ? st.floors[st.floors.length - 1].boss.hp : 0, items: st.mode === 'level' ? items : [] }; }
  const valid = (g) => !!(g && g.v === 1 && (g.mode === 'level' ? g.level >= 1 : g.mode === 'endless') && g.i >= 0 && Array.isArray(g.stars));
  function unpack(g) {
    let st; if (g.mode === 'endless') { st = newEndless(g.seed); if (g.i) { grow(st, g.i + 14); for (let i = 0; i < g.i - 1; i++) st.floors[i] = null; st.world = st.sp.world = zoneOf(st, g.i); st.sp.ice = st.world === 3; st.sp.name = WORLDS[st.world][0]; } } else st = newLevel(g.level);
    st.i = Math.min(g.i, st.floors.length - 1); st.passed = st.i; for (let i = 0; i < st.i; i++) if (st.floors[i]) st.floors[i].broken = 1; for (const q of g.items || []) { const [i, k] = q.split(':'); const F = st.floors[i]; if (F && F.items[k]) F.items[k].got = 1; }
    st.score = g.score || 0; st.coins = g.coins || 0; st.stars = g.stars.slice(); st.shield = g.shield || 0; st.ext = g.ext || 0; const B = st.floors[st.floors.length - 1]; if (B && B.boss && g.hp > 0) B.boss.hp = g.hp; if (st.i) { revive(st); st.safe = 1.5; } return st;
  }

  // ---------- 自動で遊ぶ（確かめる用）：塔を回せる速さに限りがある人のつもりで動かす ----------
  function bot(st, dt, speed) {
    const f = st.floors[st.i]; if (!f) return 0; const th = theta(st), fall = (y) => { const h = Math.max(0, st.y - BR - y); return (st.vy + Math.sqrt(st.vy * st.vy + 2 * G * h)) / G; }, tl = fall(f.y), save = [f.off]; moveFloor(f, st.t + tl); const T = st.t + tl, sp = speed || 4.2;
    let best = 0, bc = 1e9; const hot = st.streak >= 3 || st.fire > 0, locked = f.slots.includes(LOCK);
    const goals = []; for (let a = 0; a < N; a++) { const t = f.slots[a]; if (t === GAPS || t === CRACK || t === BOOM || t === WEAK || (t === SWITCH && locked) || (t === GATE && gateOpen(f, T) > 0.6)) goals.push(angOf(a) + f.off); }
    if (!goals.length) f.slots.forEach((t, a) => { if (t === GATE) goals.push(angOf(a) + f.off); });
    for (let k = -30; k <= 30; k++) {
      const x = th + k * 0.105, dist = Math.abs(k * 0.105); let c = 0; if (dist > sp * tl + 0.05) c += 40;
      if (f.wall !== undefined) { const w = f.wall + f.off, r = adiff(w, th); if (k > 0 && r > 0 && k * 0.105 > r - 0.28) continue; if (k < 0 && r < 0 && k * 0.105 < r + 0.28) continue; }
      for (const e of [-0.14, 0, 0.14]) { const t = slotAt(f, x + e, T)[0]; if ((t === SPIKE || (t === ZAP && (zapOn(f, T) || zapSoon(f, T)))) && !hot && st.safe < tl) c += 100; if (f.roll) for (const r of f.roll) if (!r.dead && Math.abs(adiff(x + e, rollAt(r, T) + f.off)) < 0.42 && !hot) c += 100; }
      const t0 = slotAt(f, x, T)[0]; let g = 9; for (const q of goals) { let z = Math.abs(adiff(q, x)); if (f.wall !== undefined) { const w = f.wall + f.off, A = mod(x - w, TAU), Bq = mod(q - w, TAU); z = Math.abs(A - Bq); } g = Math.min(g, z); }
      c += g * 6 + dist * 0.6; if (t0 === GAPS || t0 === CRACK || t0 === BOOM || t0 === WEAK) c -= 1; if (c < bc) { bc = c; best = k * 0.105; }
    }
    moveFloor(f, st.t); if (!f.spin && !f.swing) f.off = save[0];
    return -Math.max(-sp * dt, Math.min(sp * dt, best));
  }
  root.Engine = { N, SLOT, GAP, BR, ORB, WALLH, TAU, GAPS, SOLID, SPIKE, CRACK, GATE, LOCK, SWITCH, BOOM, BELT, ZAP, WEAK, GIMMICKS, GI, WORLDS, KINDS, rng, mod, adiff, spec, newLevel, newEndless, step, theta, slotAt, gateOpen, zapOn, zapSoon, rollAt, moveFloor, revive, pack, unpack, valid, bot, zoneOf };
})(typeof window === 'undefined' ? module.exports : window);
