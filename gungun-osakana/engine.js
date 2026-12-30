// ぐんぐんおさかな：しくみ（魚の出方・食べる・ぶつかる・育つ）。画面なしでも動く
// 位置は画面の点（横 VW=380 をもとにした大きさ）、体の大きさはセンチ。z=1センチが何点か
(function (root) {
  'use strict';
  const D = root.SeaData || require('./data.js'), { PLACES, F, ME, SEAS, BUB } = D;
  const VW = 380, TIME = 90, STEP = 5;   // STEP=次の場所までの倍率
  const gain = (k) => 0.118 * Math.pow(0.97, Math.min(k, 9));   // 1ぴきでどれだけ育つか。先の場所ほど、ゆっくり育つ
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), base = (k) => Math.pow(STEP, k), place = (k) => Math.min(k, PLACES.length - 1);
  // 画面での体の長さ。場所の中で少しずつ大きくなり、次の場所へ移ると、海が広がって小さくもどる
  const scr = (s, k) => 42 * Math.pow(Math.max(0.5, s / base(k)), 0.54);
  // 細長い魚も丸い魚も、見た目の大きさ（広さ）がそろうように、長さと高さを決める
  const ASP = { eel: [2.1, 0.3], ray: [1.05, 0.62], shark: [1.12, 0.42], whale: [1.05, 0.42], jelly: [0.72, 1.15], squid: [1.15, 0.4], octo: [0.8, 0.85], turtle: [0.95, 0.62], seahorse: [0.68, 1.45], puff: [0.8, 0.86], ship: [0.9, 0.85], balloon: [0.7, 1.3], blimp: [1.1, 0.5], star: [0.75, 0.96], planet: [0.95, 0.66], ufo: [0.92, 0.55], sub: [1, 0.6], dragon: [1.5, 0.44], shell: [0.76, 0.86], mite: [0.8, 0.9], shrimp: [1, 0.5], craw: [1.12, 0.5], tad: [1.02, 0.42], penguin: [1, 0.46], seal: [1.05, 0.44] };
  function form(a) { if (a[0] !== 'fish') return ASP[a[0]] || [1, 0.5]; const h = a[1].h; return [cl(Math.sqrt(0.46 / h), 0.8, 1.3), h]; }
  const FORM = {}; for (const id in F) FORM[id] = form(F[id].a); for (const id in ME) FORM['me_' + id] = form(ME[id].a);

  function newRun(o) {
    o = o || {}; const me = ME[o.me] ? o.me : 'medaka', sea = SEAS[o.sea] ? o.sea : 'calm', m = ME[me], q = SEAS[sea];
    const G = { me, sea, seed: o.seed || Math.floor(Math.random() * 2e9), s: 1, top: 1, k: 0, topK: 0, t: 0, left: TIME + (q.time || 0), vh: o.vh || 620, x: VW / 2, y: (o.vh || 620) * 0.5, tx: VW / 2, ty: (o.vh || 620) * 0.5, dir: 1, vx: 0, vy: 0, fish: [], bub: [], warn: [], combo: 0, best: 0, safe: 2, shield: m.shield || 0, reT: 0, pw: {}, inkT: 0, clocks: 0, zoom: 0, zf: 1, next: { fish: 0.6, bub: 13, gold: 20 }, bag: [], bagK: -1, eat: {}, n: 0, hits: 0, bigs: 0, golds: 0, bubs: 0, clean: 0, cleanBest: 0, over: false, ev: [] };
    G.r = G.seed; G.z = scr(G.s, 0) / G.s; for (let i = 0; i < 4; i++) put(G, true); return G;
  }
  function rnd(G) { G.r = (G.r + 0x6D2B79F5) | 0; let t = Math.imul(G.r ^ (G.r >>> 15), G.r | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const speed = (G) => (1 + Math.min(0.45, G.t / 90 * 0.25 + G.topK * 0.03)) * (SEAS[G.sea].v || 1);
  // その場所に出る魚。星の海の先では、色ちがいの大きな魚になる（y=何回目の先か）
  const POOL = [], sizeOf = (id, y) => F[id].s * base(F[id].k + (y || 0));
  function pool(k) { if (!POOL[k]) { const p = place(k), y = k - p; POOL[k] = Object.keys(F).filter((id) => F[id].k === p).map((id) => ({ id, y, l: sizeOf(id, y) })); } return POOL[k]; }
  // 次に出す魚。自分の大きさには合わせず、その場所の魚からくじ引き（ふくろに全種類を1つずつ入れて引くので、かたよりすぎない）
  function draw(G) {
    if (G.bagK !== G.k || !G.bag.length) { G.bagK = G.k; G.bag = pool(G.k).slice(); if (rnd(G) < (SEAS[G.sea].big || 0) * 2) G.bag.push(...G.bag.slice(-2)); }
    return G.bag.splice(Math.floor(rnd(G) * G.bag.length), 1)[0];
  }
  const lenOf = (id, l, z) => l * z * FORM[id][0], hOf = (id, l, z) => l * z * FORM[id][0] * FORM[id][1];
  function add(G, id, l, side, y, dx, v, more) {
    const len = lenOf(id, l, G.z), f = { id, l, dir: side ? -1 : 1, x: side ? VW + len * 0.6 + dx : -len * 0.6 - dx, y, v, p: rnd(G) * 6, ...more }; G.fish.push(f); return f;
  }
  const sideOf = (G) => (SEAS[G.sea].way ? 1 : rnd(G) < 0.5 ? 1 : 0);
  // 1ぴき出す。inside=はじめから画面の中のほうにいる
  function put(G, inside) {
    const huge = G.fish.some((f) => f.l * G.z > 135), no = (q) => q.l * G.z < 15 || q.l * G.z > 225 || (huge && q.l * G.z > 135); let q = draw(G); for (let i = 0; i < 12 && no(q); i++) q = draw(G);   // 小さすぎて見えない魚・大きすぎる魚は出さない。とても大きい魚は1ぴきずつ
    const d = F[q.id], side = sideOf(G), h = hOf(q.id, q.l, G.z), pad = Math.min(G.vh / 2, h * 0.5 + 6), v = (46 + rnd(G) * 44) * d.v * speed(G);
    let y = 0; for (let i = 0; i < 9; i++) { y = pad + rnd(G) * (G.vh - pad * 2); if (!G.fish.some((f) => Math.abs(f.y - y) < (h + hOf(f.id, f.l, G.z)) * 0.5 + 12 && Math.abs((side ? VW : 0) - f.x) < 190)) break; }
    const wait = !inside && v > 105 && q.l > G.s * eatMax(G) ? 0.7 : 0; add(G, q.id, q.l, side, y, inside ? -rnd(G) * 130 : wait * v, v, { y0: q.y }); if (wait) G.warn.push({ y, side, t: wait });
  }
  function gold(G) { const o = pool(G.k).filter((f) => f.l <= G.s), q = o[Math.floor(rnd(G) * o.length)]; if (!q) return; const side = sideOf(G), y = 40 + rnd(G) * (G.vh - 80), v = 185 * speed(G); add(G, q.id, q.l, side, y, v * 0.7, v, { y0: q.y, gold: 1 }); G.warn.push({ y, side, t: 0.7, gold: 1 }); }
  function bubble(G, x) {
    const o = Object.keys(BUB).filter((k) => (k !== 'clock' || G.clocks < 4) && (k !== 'shield' || G.shield < 2)); let w = rnd(G) * o.reduce((a, k) => a + BUB[k].w, 0), k = o[0]; for (const i of o) { w -= BUB[i].w; if (w <= 0) { k = i; break; } }
    G.bub.push({ k, x: x || 40 + rnd(G) * (VW - 80), y: G.vh + 26, v: 46 + rnd(G) * 16, p: rnd(G) * 6 });
  }
  const has = (G, k) => (G.pw[k] || 0) > 0;
  // いま食べられる大きさ（自分の何倍か）
  const eatMax = (G) => (has(G, 'star') ? 2.6 : ME[G.me].bite || 1);
  const state = (G, f) => (f.l <= G.s * eatMax(G) ? 1 : -1);   // 1=食べられる -1=あぶない（画面では赤いふち）。どちらでもない魚は作らない
  const touch = (dx, dy, a, b) => (dx * dx) / (a * a) + (dy * dy) / (b * b) < 1;

  // ばねのように目標へ寄せる（行きすぎない）。T=追いつくまでの目安の秒数、top=いちばん速いとき
  function glide(G, T, top, dt) {
    let dx = G.x - G.tx, dy = G.y - G.ty; const d = Math.hypot(dx, dy), lim = top * T; if (d > lim) { dx *= lim / d; dy *= lim / d; } const w = 2 / T, a = w * dt, k = 1 / (1 + a + 0.48 * a * a + 0.235 * a * a * a), ax = (G.vx + w * dx) * dt, ay = (G.vy + w * dy) * dt, x0 = G.x - dx, y0 = G.y - dy;
    G.vx = (G.vx - w * ax) * k; G.vy = (G.vy - w * ay) * k; G.x = cl(x0 + (dx + ax) * k, 14, VW - 14); G.y = cl(y0 + (dy + ay) * k, 14, G.vh - 14);
  }
  const brake = (G) => { G.tx = G.x + G.vx * 0.09; G.ty = G.y + G.vy * 0.09; };   // 指をはなしたら、少しすべって止まる

  function step(G, dt) {
    const ev = G.ev = []; if (G.over) return ev; const m = ME[G.me], sea = SEAS[G.sea]; G.t += dt; G.left -= dt; G.safe = Math.max(0, G.safe - dt); G.inkT = Math.max(0, G.inkT - dt); G.clean += dt; G.cleanBest = Math.max(G.cleanBest, G.clean);
    for (const k in G.pw) if (G.pw[k] > 0 && (G.pw[k] -= dt) <= 0) ev.push({ k: 'end', p: k }); if (m.reshield && !G.shield && (G.reT += dt) >= m.reshield) { G.reT = 0; G.shield = 1; ev.push({ k: 'shield' }); }
    // 自分：指の示す所へ、なめらかに加速して、なめらかに止まる
    const L = lenOf('me_' + G.me, G.s, G.z), Hh = hOf('me_' + G.me, G.s, G.z), sp = m.speed || 1; G.tx = cl(G.tx, 14, VW - 14); G.ty = cl(G.ty, 14, G.vh - 14); glide(G, 0.15 / Math.sqrt(sp), 560 * sp, dt); if (Math.abs(G.vx) > 26) G.dir = G.vx > 0 ? 1 : -1;
    // 場所が変わるとき：1秒ほどかけて海が広がる
    if (G.zoom > 0) { const p = Math.min(dt, G.zoom); G.zoom -= p; const f = Math.exp(Math.log(G.zf) * p / 1.0); for (const o of G.fish) { o.x = G.x + (o.x - G.x) * f; o.y = G.y + (o.y - G.y) * f; } G.zr *= f; } else G.zr = 1;
    G.z = scr(G.s, G.k) / G.s * (G.zoom > 0 ? G.zr : 1);
    // 魚は、横にまっすぐ泳ぐ
    const slow = has(G, 'slow') || G.inkT > 0 ? 0.35 : 1, pull = Math.max(has(G, 'suck') ? 125 : 0, m.suck || 0), out = [];
    for (const f of G.fish) {
      f.p += dt; const ln = lenOf(f.id, f.l, G.z), fh = hOf(f.id, f.l, G.z), st = state(G, f); f.x += f.dir * f.v * slow * dt;
      if (pull && st > 0) { const a = G.x - f.x, b = G.y - f.y, r = Math.hypot(a, b); if (r < pull + L * 0.4 && r > 1) { const w = 250 * dt / r; f.x += a * w; f.y += b * w; } }
      const ax = L * 0.36 + ln * 0.38, ay = Hh * 0.36 + fh * 0.38, ex = f.x - G.x, ey = f.y - G.y;
      if (st > 0 && touch(ex - G.dir * L * 0.08, ey, ax * 1.1 * (m.mouth || 1) + 3, ay * 1.15 * (m.mouth || 1) + 4)) { eat(G, f, ev); continue; }
      if (st < 0 && G.safe <= 0 && G.zoom <= 0 && touch(ex, ey, ax * 0.84, ay * 0.8)) bump(G, f, ev);
      if ((f.dir > 0 ? f.x > VW + ln * 0.6 + 6 : f.x < -ln * 0.6 - 6) || ln < 3) continue; out.push(f);
    }
    G.fish = out;
    for (const b of G.bub) { b.y -= b.v * dt; b.p += dt; if (Math.hypot(b.x + Math.sin(b.p * 1.6) * 9 - G.x, (b.y - G.y) * 0.95) < 19 + L * 0.34) { b.gone = 1; take(G, b, ev); } } G.bub = G.bub.filter((b) => !b.gone && b.y > -30);
    for (const w of G.warn) w.t -= dt; G.warn = G.warn.filter((w) => w.t > 0);
    // 次に出す魚
    const N = G.next; if ((N.fish -= dt) <= 0) { put(G); N.fish = (0.6 + rnd(G) * 0.8) * 0.86 * 700 / G.vh / (sea.many || 1); }
    if ((N.bub -= dt) <= 0) { bubble(G); N.bub = (15 + rnd(G) * 8) / (sea.bubble || 1) / (m.bubble || 1); } if ((N.gold -= dt) <= 0) { gold(G); N.gold = (20 + rnd(G) * 12) / (sea.gold || 1) / (m.gold || 1); }
    if (G.left <= 0) { G.left = 0; G.over = true; ev.push({ k: 'over' }); } return ev;
  }
  function eat(G, f, ev) {
    const m = ME[G.me], q = f.l / G.s; G.combo++; G.best = Math.max(G.best, G.combo); G.n++; G.eat[f.id] = (G.eat[f.id] || 0) + 1; if (q > 1) G.bigs++; if (f.gold) G.golds++;
    let g = gain(G.k) * Math.pow(Math.min(q, 1.6), 0.6) * (1 + Math.min(G.combo, 30) * 0.008 * (m.chain || 1)) * (m.grow || 1) * (SEAS[G.sea].grow || 1) * (has(G, 'twice') ? 2 : 1); if (m.picky && q < 0.35) g *= 0.6; if (f.gold) g += 0.12;
    const was = G.top; G.s *= 1 + Math.min(g, 0.42); G.top = Math.max(G.top, G.s); for (const o of pool(G.k)) if (o.l > was && o.l <= G.top) ev.push({ k: 'can', id: o.id }); ev.push({ k: 'eat', f, g, q, n: G.combo }); if (G.combo % 10 === 0) { bubble(G, cl(G.x + (rnd(G) - 0.5) * 160, 40, VW - 40)); ev.push({ k: 'combo', n: G.combo }); }
    if (G.s >= base(G.k + 1)) up(G, ev);
  }
  function up(G, ev) {
    const z0 = scr(G.s, G.k); G.k++; const z1 = scr(G.s, G.k); G.zf = z1 / z0; G.zr = z0 / z1; G.zoom = 1; G.safe = Math.max(G.safe, 1.8); G.warn = []; G.next.fish = 0.5; const first = G.k > G.topK; G.topK = Math.max(G.topK, G.k); ev.push({ k: 'place', n: G.k, first });
  }
  function bump(G, f, ev) {
    const m = ME[G.me]; G.safe = 2; G.hits++; G.clean = 0; if (G.shield) { G.shield--; G.reT = 0; ev.push({ k: 'guard', f }); return; }
    const w = 0.2 * (m.hurt || 1); G.s = Math.max(base(G.k), G.s * (1 - w)); G.combo = 0; if (m.ink) G.inkT = 3; ev.push({ k: 'hurt', f, ink: !!m.ink });
  }
  function take(G, b, ev) { G.bubs++; if (b.k === 'clock') { G.left += 5; G.clocks++; } else if (b.k === 'shield') G.shield++; else G.pw[b.k] = BUB[b.k].s; ev.push({ k: 'bub', b: b.k, x: b.x, y: b.y }); }

  // 大きさの書き方
  function fmt(s) {
    const f = (v, u) => [v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(1) : v.toFixed(2), u]; if (s < 100) return f(s, 'cm'); if (s < 1e5) return f(s / 100, 'm'); if (s < 1e9) return f(s / 1e5, 'km'); if (s < 1e13) return f(s / 1e9, '万km'); return f(s / 1e13, '億km');
  }
  // 途中の保存（魚の位置は残さず、続きからのときに出し直す）
  const KEEP = ['me', 'sea', 's', 'top', 'k', 'topK', 't', 'left', 'best', 'shield', 'clocks', 'eat', 'n', 'hits', 'bigs', 'golds', 'bubs', 'cleanBest', 'clean', 'pw'];
  const pack = (G) => { const o = {}; for (const k of KEEP) o[k] = G[k]; return o; };
  function unpack(o, vh) { const G = newRun({ me: o.me, sea: o.sea, vh }); for (const k of KEEP) if (o[k] !== undefined) G[k] = o[k]; G.fish = []; G.z = scr(G.s, G.k) / G.s; for (let i = 0; i < 4; i++) put(G, true); G.safe = 2; return G; }

  // ---------- おだい（3つずつ出る。できると真珠がもらえる。だんだんむずかしく、終わりなく続く） ----------
  const near = (v) => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 1)); return Math.round(v / e) * e; };
  function mission(i, seen, salt) {   // i=何番目のおだいか（むずかしさ）、salt=同じ番号で別のおだいにする
    let r = ((i + (salt || 0) * 7919 + 1) * 2654435761) >>> 0; const R = () => { r = (Math.imul(r ^ (r >>> 15), 2246822519) + 0x9E3779B9) >>> 0; return r / 4294967296; }; R(); const lv = i / 3;
    const kinds = i < 3 ? ['n', 'size', 'combo'] : ['n', 'size', 'combo', 'one', 'gold', 'bub', 'clean', 'bigs', 'sea', 'me'], k = i < 3 ? kinds[i] : kinds[Math.floor(R() * kinds.length)], S = Object.keys(SEAS), known = Object.keys(F).filter((f) => seen[f]);
    if (k === 'n') return { k, v: Math.min(70, Math.round(12 + lv * 1.6)) }; if (k === 'size') return { k, v: near(Math.min(1e5, 5 * Math.pow(1.3, lv))) }; if (k === 'combo') return { k, v: Math.min(45, Math.round(6 + lv)) };
    if (k === 'one' && known.length > 3) { const f = known[Math.floor(R() * known.length)]; return { k, f, v: Math.round(Math.min(9, 2 + lv * 0.2)) }; } if (k === 'gold') return { k, v: Math.min(4, 1 + Math.floor(lv / 9)) }; if (k === 'bub') return { k, v: Math.min(7, 2 + Math.floor(lv / 7)) };
    if (k === 'clean') return { k, v: Math.min(75, Math.round(18 + lv * 1.6)) }; if (k === 'bigs') return { k, v: Math.min(8, 1 + Math.floor(lv / 6)) }; const v = near(Math.min(5e4, 4 * Math.pow(1.27, lv))); if (k === 'me') return { k, v }; return { k: 'sea', sea: S[1 + Math.floor(R() * (S.length - 1))], v };
  }
  const sz = (v) => fmt(v).join('');
  const missionText = (q) => ({ n: `1回で ${q.v}ぴき食べる`, size: `${sz(q.v)}より大きくなる`, combo: `ぶつからずに ${q.v}ひき食べる`, one: `1回で「${q.f && F[q.f].n}」を ${q.v}ぴき食べる`, gold: `1回で きんの魚を ${q.v}ひき食べる`, bub: `1回で あわを ${q.v}こ取る`, clean: `${q.v}秒間 ぶつからずに泳ぐ`, bigs: `1回で 自分より大きい魚を ${q.v}ひき食べる`, sea: `「${q.sea && SEAS[q.sea].n}」で ${sz(q.v)}より大きくなる`, me: `メダカのほかの魚で ${sz(q.v)}より大きくなる` })[q.k];
  const missionNow = (q, G) => ({ n: G.n, size: G.top, combo: G.best, one: G.eat[q.f] || 0, gold: G.golds, bub: G.bubs, clean: Math.floor(G.cleanBest), bigs: G.bigs, sea: G.sea === q.sea ? G.top : 0, me: G.me !== 'medaka' ? G.top : 0 })[q.k];
  root.Sea = { ...D, VW, TIME, STEP, base, place, scr, newRun, step, brake, pack, unpack, state, sizeOf, lenOf, hOf, FORM, has, eatMax, fmt, mission, missionText, missionNow, rnd };
  if (typeof module !== 'undefined') module.exports = root.Sea;
})(typeof window === 'undefined' ? globalThis : window);
