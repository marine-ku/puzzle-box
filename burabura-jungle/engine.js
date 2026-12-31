// ぶらぶらジャングル：動き・ステージ作り・道しらべ・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）。ボスは boss.js
(function (root) {
  'use strict';
  const G = 1300, REACH = 42, PICK = 36, RAD = Math.PI / 180, HEARTS = 3, TAU = Math.PI * 2;
  const AUTO = 40 * RAD, TOP = 66 * RAD, PUSH = 620, UP = 165, DOWN = 230, SPRING = 930, BLOOM = 74, SOON = 0.14, OWN = 0.45;
  const LANE = [120, 440, 760], WATER = 1190, STORMBACK = 520, KB = 5, SPIN = 2.9, BREAK = 3, LIT = 3.2, DARKT = 1.5;   // BLOOM=ゴールの花にさわれる広さ（花の絵と同じくらい）, KB=竹のかたさ, SPIN=歯車の速さ, BREAK=切れるまでの秒数, LIT/DARKT=光るつた
  const ITEMS = {
    hane: ['はね', '空中で、もう一度とべます'],
    tane: ['つたのたね', 'その場に、つたを生やしてつかまります'],
    kasa: ['はっぱのかさ', '3秒間、ゆっくり落ちます。左右にも動けます']
  };
  const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, ease = (u) => u * u * (3 - 2 * u);

  // ---------- 場所（ワールド）：x=その場所の場面, foes=じゃま, boss ----------
  const WORLDS = [
    { id: 'mori', name: 'あさの森', x: 'line', foes: [], boss: 'ino' },
    { id: 'taki', name: '滝つぼの谷', x: 'K', vine: 'kabuto', foes: ['taki', 'wani'], boss: 'wani' },
    { id: 'hana', name: '花ざかりの谷', x: 'G', vine: 'gomu', foes: ['pakkun', 'hachi'], boss: 'hachi' },
    { id: 'take', name: '竹やぶ', x: 'B', vine: 'take', foes: ['maruta'], boss: 'panda' },
    { id: 'iseki', name: '石の遺跡', x: 'H', vine: 'haguruma', foes: ['ishi'], boss: 'kyojin' },
    { id: 'numa', name: '雨の沼', x: 'R', vine: 'kire', foes: ['kaze'], boss: 'kaeru' },
    { id: 'suisho', name: '水晶のどうくつ', x: 'I', vine: 'hikari', foes: ['yami', 'koumori'], boss: 'kumo' },
    { id: 'yuyake', name: '夕やけの木の上', x: 'Z', vine: 'tsuna', foes: ['tori'], boss: 'washi' },
    { id: 'hi', name: '火の山', x: 'O', vine: 'omoi', foes: ['hi', 'yougan'], boss: 'tokage' },
    { id: 'hoshi', name: '星ふる雲の上', x: 'S', vine: 'nagare', foes: ['karui', 'kaminari'], boss: 'hebi' }
  ];
  const PER = 12, MAIN = WORLDS.length * PER;
  // あさの森の12ステージ。区間：line=まん中だけ、UM/ML/UML=道が分かれる（上・中・下）、gap=広い谷、up=ばねの花で上へ
  const W1 = [null,
    { kind: 'reach', sec: ['line3', 'line3'], dx: 186, len: 40, news: 'tsuta' },
    { kind: 'reach', sec: ['line2', 'UM2', 'line2'], dx: 208, news: 'climb' },
    { kind: 'reach', sec: ['UM3', 'ML3'], dx: 214, news: 'route' },
    { kind: 'reach', sec: ['line1', 'up2', 'ML2'], dx: 224, news: 'hana', spring: 1 },
    { kind: 'reach', sec: ['UM3', 'gap', 'UML2'], dx: 222, news: 'hane', items: ['hane', 'heart'] },
    { kind: 'rescue', sec: ['UML3', 'UML3'], dx: 222, news: 'rescue', items: ['heart'], spring: 1 },
    { kind: 'reach', sec: ['UM3', 'ML3', 'line2'], dx: 224, news: 'toge', thorns: 5, items: ['hane', 'heart'] },
    { kind: 'climb', rows: 15, dx: 160, news: 'noboru', thorns: 2, items: ['heart', 'hane'] },
    { kind: 'reach', sec: ['UML2', 'gap', 'UM3'], dx: 220, news: 'tane', thorns: 2, items: ['tane', 'heart', 'tane'], spring: 1 },
    { kind: 'chase', sec: ['UM3', 'line2', 'ML3', 'UM2'], dx: 220, news: 'arashi', items: ['hane', 'heart'] },
    { kind: 'reach', sec: ['UML3', 'gap', 'ML3', 'UM2'], dx: 214, news: 'kasa', thorns: 2, items: ['kasa', 'heart', 'tane', 'hane'], spring: 1 },
    { kind: 'boss', news: 'boss' }
  ];
  // ステージ n の設計図。121番からは「おくのジャングル」：場所としかけを自動でまぜる
  // run（どこまでもジャングルの番号）の一の位は、行ったことのある場所の数-1。まだ行っていない場所の物は出さない
  function specOf(n, run, alt) {
    if (!run && n <= PER) return Object.assign({ w: 0, k: n, foes: {} }, W1[n], W1[n].kind === 'boss' ? { boss: 'ino' } : null);
    const oku = run || n > MAIN, k = run ? 0 : (n - 1) % PER + 1, R = rng(n * 911 + 5 + (run || 0) * 7331 + (alt || 0) * 50021), NW = run ? run % 10 + 1 : WORLDS.length, w = oku ? Math.floor(R() * NW) : Math.floor((n - 1) / PER), o = WORLDS[w], hard = run ? Math.min(1, n / 12) : oku ? 1 : w / 9;
    const X = o.x === 'line' ? 'line2' : o.x, X2 = oku ? ((q) => (q.x === 'line' ? 'up2' : q.x))(WORLDS[Math.floor(R() * NW)]) : X, it = ['hane', 'tane', 'kasa'], pick = (a) => a[Math.floor(R() * a.length)], f = {}, foe = (i, c) => { const q = o.foes[i] || o.foes[0]; if (q) f[q] = (f[q] || 0) + c; };
    const S = { w, k, kind: 'reach', foes: f, dx: 222 + Math.round(hard * 12), items: ['heart', pick(it), 'heart'], thorns: 0, spring: w === 0 && oku ? 1 : 0, oku: oku ? 1 : 0 };
    const kind = run ? 1 + n % 4 : oku ? (k === 12 ? 12 : [1, 5, 9, 6, 8, 2, 7, 10, 3, 11, 5][k - 1]) : k;
    if (kind === 12) return { w, k, kind: 'boss', boss: o.boss, foes: {}, oku: S.oku };
    if (kind === 1) { S.sec = ['line1', X, 'line1', X2]; S.news = 'v:' + o.vine; S.items = ['heart']; }
    if (kind === 2) S.sec = [X, 'UM2', X2]; if (kind === 3) { S.sec = ['ML2', X, 'UM2']; S.thorns = 2; }
    if (kind === 4) { S.sec = ['line2', X, 'UM2']; S.news = 'f:' + o.foes[0]; foe(0, 2); } if (kind === 5) { S.sec = ['UML2', X, 'gap']; foe(0, 2); S.thorns = 1; }
    if (kind === 6) { S.kind = 'rescue'; S.sec = [X, 'UML2', 'UML2']; S.from = 1; if (o.foes[0] === 'taki' || o.foes[0] === 'yami' || o.foes[0] === 'kaze' || oku) foe(0, 1); } if (kind === 7) { S.sec = ['line1', X, 'ML3', X2]; if (o.foes[1]) S.news = 'f:' + o.foes[1]; foe(1, 2); }
    if (kind === 8) { S.kind = 'climb'; S.rows = 12 + Math.round(hard * 3); S.dx = 160; foe(1, 2); foe(0, 1); S.thorns = 1; } if (kind === 9) { S.sec = [X, 'gap', 'UM3', X2]; foe(0, 1); foe(1, 2); }
    if (kind === 10) { S.kind = 'chase'; S.sec = ['line2', X, 'UM2', 'line2', X2]; S.items = ['heart', 'hane', 'heart']; } if (kind === 11) { S.sec = ['UML2', X, 'UM3', X2, 'ML2']; foe(0, 2); foe(1, 2); S.thorns = 1; S.items = ['heart', pick(it), 'heart', pick(it), 'heart']; }
    { const cap = { maruta: 2, hi: 2, tori: 2, ishi: 3 }, m = kind === 8 || kind === 11 ? 1 : 9; for (const q of Object.keys(f)) f[q] = Math.min(f[q], m, kind === 5 ? 1 : 9, (kind === 7 || kind === 9) && (q === 'maruta' || q === 'tori') ? 1 : 9, cap[q] || 9); }
    if (run) { S.news = null; S.kind = 'reach'; S.items = R() < 0.5 ? [pick(it)] : ['heart']; for (const q of Object.keys(f)) f[q] = Math.ceil(f[q] * (0.4 + hard * 0.6)); }
    if (oku) { S.news = null; S.sec = S.sec && S.sec.slice(); const e = WORLDS[Math.floor(R() * NW)].foes[0]; if (hard > 0.5 && e && e !== 'karui' && !f[e]) f[e] = 1; }
    if (w === 9 && f.karui || w === 9 && k >= 4 || w === 9 && oku) { f.karui = 1; S.g = 0.76; S.dx = Math.round(S.dx * 1.14); } else delete f.karui;
    if (f.kaze) { S.wind = 150 + hard * 40; } if (f.yami) S.dark = 1; if (f.yougan && S.kind === 'climb') S.lava = 1; if (S.kind === 'climb') delete f.taki; if (S.kind === 'chase') delete f.yougan;
    return S;
  }

  // ---------- つかまる物の形 ----------
  // k：v=つた long=長いつた rest=ちょうちんのつた tane=たねのつた kabuto=動く gomu=高くはねる take=竹 haguruma=回る kire=切れる hikari=ついたり消えたり tsuna=すべり綱 omoi=重い実 nagare=流れ星
  const pos = (v, r, th) => (v.k === 'take' ? [v.x + r * Math.sin(th), v.y - r * Math.cos(th)] : v.k === 'tsuna' ? [v.x + r * v.ux, v.y + r * v.uy + 24] : [v.x + r * Math.sin(th), v.y + r * Math.cos(th)]);
  // 点から、つかまる物までの近さ [距離, その上の位置, 角度]
  function near(v, x, y) {
    if (v.k === 'haguruma') { const d = hyp(x - v.x, y - v.y); return [Math.abs(d - v.l), v.l, Math.atan2(x - v.x, y - v.y)]; }
    if (v.k === 'tsuna') { const q = clamp((x - v.x) * v.ux + (y - 24 - v.y) * v.uy, 4, v.l * 0.72); return [hyp(v.x + v.ux * q - x, v.y + v.uy * q + 24 - y), q, 0]; }
    const s = Math.sin(v.th), c = Math.cos(v.th); if (v.k === 'take') { const q = clamp((x - v.x) * s - (y - v.y) * c, v.l * 0.45, v.l - 4); return [hyp(v.x + s * q - x, v.y - c * q - y), q, v.th]; }
    const q = clamp((x - v.x) * s + (y - v.y) * c, 26, v.l - 4); return [hyp(v.x + s * q - x, v.y + c * q - y), q, v.th];
  }
  const anchor = (v, t) => { if (v.m) { const a = Math.sin(t * v.m.sp + v.m.ph); return [v.x0 + v.m.ax * a, v.y0 + (v.m.ay || 0) * a]; } if (v.go) { const u = ease(v.u || 0); return [v.x0 + v.go.dx * u, v.y0 + v.go.dy * u]; } return [v.x, v.y]; };
  const lit = (v, t) => (t + v.ph) % (LIT + DARKT) < LIT;
  const windAt = (st, t) => { if (!st.wind) return 0; const q = t % 9; return st.wind * (q < 3 ? Math.sin(q / 3 * Math.PI) : q > 4.5 && q < 7.5 ? -0.8 * Math.sin((q - 4.5) / 3 * Math.PI) : 0); };
  const inFall = (st, x) => st.falls.some((q) => Math.abs(q.x - x) < q.w);

  // ---------- 飛び出す勢い。ちょうどよい角度なら「ぴったり」 ----------
  const HOP = { gomu: [1.2, 330], take: [0.86, 170], haguruma: [1.75, 170], nagare: [1.25, 110] };
  function launch(st, v, r, th, w) {
    if (v.k === 'tsuna') return { vx: v.ux * w * 0.95, vy: Math.min(0, v.uy * w * 0.3) - 440, just: w > 380 };
    const q = w * r, s = v.k === 'take' ? 1 : -1, vx = q * Math.cos(th), vy = s * q * Math.sin(th), a = Math.atan2(-vy, Math.abs(vx)) / RAD, just = a >= 28 && a <= 52 && Math.abs(q) > 175, h = HOP[v.k] || [1.2, 95], k = (h[0] + (just ? 0.12 : 0)) * st.mod.far;
    return { vx: vx * k + (v.vx || 0) * 0.7, vy: vy * k - h[1] - (just ? 35 : 0), just };
  }
  const swingV = (r, A, th) => Math.sqrt(Math.max(0, 2 * G * r * (Math.cos(th) - Math.cos(A)))) / r;

  // 飛んだあとの道：点の列と、さいしょにつかまる物（近づくとひとりでにつかまる）。ph を渡すと、動く物を止めたまま調べる
  function flight(st, i, x, y, vx, vy, ph) {
    const a = { hits: [], pts: [] }, dt = 1 / 40, R0 = (ph === undefined ? st.mod.reach : REACH) - 6, mv = ph === undefined ? st.vines.filter((v) => v.m) : []; let spr = 0; const g = G * st.g, F = ph === undefined ? st.mod.fall : 1;
    for (let k = 0; k < 110; k++) {
      const t = st.t + k * dt; vy = Math.min(950 * F, vy + (inFall(st, x) ? g * 1.55 : g) * (vy > 0 ? F : 1) * dt); if (st.wind) vx += (ph === undefined ? windAt(st, t) : ph * st.wind * 0.6) * dt; x += vx * dt; y += vy * dt; if (y + 42 > st.H || x < 20 || x > st.W - 10) break;
      for (const q of st.thorns) if (hyp(q.x - x, q.y - y - 26) < q.r + 22) { a.hurt = 1; a.dead = a.dead || k; }
      if (a.hurt) break; let shut = 0; for (let d = 0; d < st.doors.length; d++) if (!st.doors[d].open && Math.abs(st.doors[d].x - x) < 24) { if (ph === undefined) shut = 1; else a.door = d + 1; } if (shut) break;
      if (vy > 0) for (const q of st.springs) if (Math.abs(q.x - x) < 40 && y + 56 > q.y - 6 && y + 56 - vy * dt <= q.y + 10 && spr < 2) { vy = -SPRING; spr++; a.spr = 1; }
      a.pts.push([Math.round(x), Math.round(y)]);
      if (ph === undefined ? hyp(st.goal.x - x, st.goal.y - y - 15) < BLOOM - 8 : Math.abs(st.goal.x - x) < 44 && Math.abs(st.goal.y - y - 20) < 50) {   // 下調べ（ph あり）は、少しきびしめに見る
        a.hits.push([-1, k, 0]); break; }
      if (k * dt < SOON) continue; for (const v of mv) { const q = anchor(v, t); v.x = q[0]; v.y = q[1]; }
      let b = -1, bd = R0, br = 0; for (let n = 0; n < st.vines.length; n++) { const u = st.vines[n], far = u.l + 60; if (n === i && k * dt < OWN || u.br > 0 || Math.abs(u.x - x) > far || Math.abs(u.y - y) > far || ph === undefined && u.k === 'hikari' && !lit(u, t)) continue; const q = near(u, x, y); if (q[0] < bd) { bd = q[0]; b = n; br = q[1]; } }
      if (b >= 0) { a.hits.push([b, k, br]); break; }
    }
    for (const v of mv) { const q = anchor(v, st.t); v.x = q[0]; v.y = q[1]; } return a;
  }
  // いま飛んだら、どう飛ぶか（画面の点線に使う）
  function preview(st) { const p = st.p; if (p.on < 0 || p.dead) return null; const v = st.vines[p.on], L = launch(st, v, p.r, v.th, v.w), a = flight(st, p.on, p.x, p.y, L.vx, L.vy); a.to = a.hits.length ? a.hits[0][0] : -2; if (a.to === p.on) a.to = -2; a.just = L.just; a.vx = L.vx; a.up = L.vy < -60; return a; }

  // ---------- 道しらべ：どこから、どう飛べば、どこへ行けるか ----------
  const AMPS = [40 * RAD, 58 * RAD], THS = [14, 24, 32, 40, 48].map((a) => a * RAD);
  function starts(v) {   // [位置, ゆれ幅, 角度, 向き, 回る速さ]
    const o = [], l = v.l; if (v.k === 'haguruma') { for (let a = 0; a < 36; a++) o.push([l, 0, a * TAU / 36, v.dir, v.dir * SPIN]); return o; }
    if (v.k === 'tsuna') { for (const u of [0.3, 0.45, 0.6, 0.75, 0.88, 1]) for (const w of [260, 380]) o.push([l * u, 0, 0, 1, w]); return o; }
    if (v.k === 'take') { for (const r of [l * 0.62, l * 0.8, l - 8]) for (const A of AMPS) for (const th of [-42, -32, -24, -16, -8].map((a) => a * RAD)) if (-th < A - 0.06) for (const d of [1, -1]) o.push([r, A, th * d, d, d * Math.sqrt(KB * (A * A - th * th))]); return o; }
    const rs = l > 400 ? [60, 120, 180, 260, 340, l - 12] : l > 280 ? [60, 110, 170, 230, l - 12] : [70, 130, l - 12]; for (const r of rs) for (const A of AMPS) for (const th of THS) if (th < A - 0.06) for (const d of [1, -1]) o.push([r, A, th * d, d, swingV(r, A, th) * d]); return o;
  }
  function setPh(st, ph, src) { for (const v of st.vines) { if (v.m) { v.x = v.x0 + v.m.ax * ph; v.y = v.y0 + (v.m.ay || 0) * ph; } else if (v.go) { const u = v === src ? (ph + 1) / 2 : 0; v.x = v.x0 + v.go.dx * u; v.y = v.y0 + v.go.dy * u; } } }
  const allPh = (st) => (st.wind || st.vines.some((v) => v.m) ? [0, -1, 1] : [0]);
  function solve(st) {
    const N = st.vines.length, arcs = [], P = allPh(st);
    for (let i = 0; i < N; i++) { const v = st.vines[i], ps = v.go ? [-1, 0, 1] : P; for (const ph of ps) { setPh(st, ph, v); for (const [r, A, th, dir, w] of starts(v)) { const L = launch(st, v, r, th, w), q = pos(v, r, th), a = flight(st, i, q[0], q[1], L.vx, L.vy, ph); if (a.hits.length && a.hits[0][0] !== i) arcs.push(Object.assign(a, { i, r, A, th, dir, ph, just: L.just })); } } }
    setPh(st, 0); for (const v of st.vines) if (v.m || v.go) { const q = anchor(v, st.t); v.x = q[0]; v.y = q[1]; } return graph(st, arcs);
  }
  function graph(st, arcs) {   // はじめから行ける所・ゴールまで行ける所。戸は、重い実のつたに行けてから通れる
    const N = st.vines.length, out = Array.from({ length: N }, () => ({})); for (const a of arcs) (out[a.i][a.hits[0][0]] = out[a.i][a.hits[0][0]] || []).push(a);
    const fw = new Set([0]), bw = new Set(), open = new Set(), ok = (L) => { let c = 0; for (const a of L) if (!a.door || open.has(a.door)) if (++c > 2) return true; return false; }; let ch = true;
    while (ch) { ch = false; for (const i of fw) for (const n of Object.keys(out[i])) if (+n >= 0 && !fw.has(+n) && ok(out[i][n])) { fw.add(+n); ch = true; } st.doors.forEach((d, k) => { if (!open.has(k + 1) && (d.open || fw.has(d.key))) { open.add(k + 1); ch = true; } }); }
    ch = true; while (ch) { ch = false; for (let i = 0; i < N; i++) if (!bw.has(i)) for (const n of Object.keys(out[i])) if ((+n === -1 || bw.has(+n)) && ok(out[i][n])) { bw.add(i); ch = true; break; } }
    return { arcs, out, fw, bw, ok: (i) => fw.has(i) && bw.has(i) };
  }

  // ---------- ステージの形 ----------
  function layout(sp, R) {
    const V = [], springs = [], doors = [], falls = [], xs = [], D = sp.dx, j = (a) => (R() - 0.5) * 2 * a, len = () => 185 + (sp.len || 0) + R() * 55;
    const add = (x, y, l, lane, k, o) => { x = Math.round(x); y = Math.round(y); V.push(Object.assign({ x, y, x0: x, y0: y, l: Math.round(l), lane, k: k || 'v', th: 0, w: 0 }, o || {})); return V.length - 1; };
    let x = 130; const kind = WORLDS[sp.w].vine;
    if (sp.kind === 'climb') {
      const top = 260, H = top + sp.rows * 178 + 330; let side = 0; add(260, H - 560, 250, 1, 'rest');
      for (let i = 1; i <= sp.rows; i++) {
        const y = H - 560 - i * 178, rest = i % 5 === 0; if (rest) { add(260 + j(20), y, 320, 1, 'rest'); continue; }
        side = side ? -side : (R() < 0.5 ? -1 : 1); const X = 260 + side * (D * 0.62 + j(16)), Y = y + j(14), sw = i % 5 === 3 || i % 5 === 1 && sp.w > 4;
        if (sw && kind === 'kabuto') add(X, Y, 318, 1, kind, { m: { ax: 46, sp: 1.2, ph: R() * 6 } }); else if (sw && kind === 'gomu') add(X, Y + 30, 300, 1, kind); else if (sw && kind === 'kire') add(X, Y, 330, 1, kind); else if (sw && kind === 'hikari') add(X, Y, 330, 1, kind, { ph: R() * 4 }); else if (sw && kind === 'haguruma') add(X, Y + 190, 86, 1, kind, { dir: -side }); else add(X, Y, 318 + R() * 30, 1);
        if (i % 5 === 2 || i % 5 === 4) add(260 - side * (D + 10 + j(12)), y + 40 + j(14), 300 + R() * 30, 0);
      }
      return { V, springs, doors, falls, W: 520, H, goal: { x: 430, y: H - 560 - sp.rows * 178 + 70 } };
    }
    add(x, 400, 235, 1, 'rest');
    sp.sec.forEach((s, si) => {
      xs.push(x); const t = s.replace(/\d/, ''), n = +(s.match(/\d/) || [2])[0];
      const lane = (L, k0, n2, sh) => { for (let i = 0; i < n2; i++) add(x + D * (k0 + i) + (sh || 0) + j(14), LANE[L] + j(30), len(), L); };
      if (t === 'line') { lane(1, 1, n); x += D * (n + 1); }
      else if (t === 'gap') { add(x + D * 0.95, LANE[1] - 60, 215, 1); lane(2, 1.35, 2); add(x + D * 2.62, LANE[1] - 10, 470, 1, 'long'); x += D * 3.55; }
      else if (t === 'up') { springs.push({ x: Math.round(x + D * 0.72), y: 905 + Math.round(j(12)) }); add(x + D * 1.14, LANE[1] + 20, 215, 1); lane(0, 1.4, n - 1); lane(1, 2.12, n - 1); x += D * (n + 1.1); }
      else if (t === 'K') { add(x + D * 1.6, 420 + j(20), 235, 1, 'kabuto', { m: { ax: Math.round(D * 0.55), sp: 1.05, ph: R() * 6 } }); add(x + D * 1.7, 650, 230, 2); x += D * 3.15; }
      else if (t === 'G') { add(x + D, 520 + j(16), 215, 1, 'gomu'); add(x + D * 1.75, 90 + j(16), 230, 0); add(x + D * 2.05, 500 + j(20), 200, 1); x += D * 3; }
      else if (t === 'B') { add(x + D * 1.2, 1150, 620 + j(20), 1, 'take'); add(x + D * 2.4, 1150, 680 + j(20), 1, 'take'); x += D * 3.5; }
      else if (t === 'H') { add(x + D * 1.15, 570 + j(16), 92, 1, 'haguruma', { dir: 1 }); add(x + D * 2.4, 520 + j(16), 92, 1, 'haguruma', { dir: 1 }); x += D * 3.6; }
      else if (t === 'R') { for (let i = 1; i < 4; i++) add(x + D * i + j(10), LANE[1] + j(26), 225, 1, 'kire'); add(x + D * 2.5, 660, 230, 2); x += D * 4; }
      else if (t === 'I') { for (let i = 1; i < 4; i++) add(x + D * i + j(10), LANE[1] + j(26), 225, 1, 'hikari', { ph: i * 1.7 + R() }); add(x + D * 1.9, 100, 230, 0); x += D * 4; }
      else if (t === 'Z') { const dx = D * 2.7, dy = 250, l = hyp(dx, dy); add(x + D * 0.62, 455, l, 1, 'tsuna', { ux: dx / l, uy: dy / l }); add(x + D * 1.6, 90, 230, 0); add(x + D * 4.05, 440, 500, 1, 'long'); x += D * 5; }
      else if (t === 'O') { const k = add(x + D, 330 + j(14), 235, 1, 'omoi', { go: { dx: 0, dy: 170, T: 1.7 }, u: 0 }); doors.push({ x: Math.round(x + D * 1.62), key: k, open: 0, q: 0 }); add(x + D * 2.2, 440 + j(16), 270, 1); x += D * 3.2; }
      else if (t === 'S') { add(x + D, 420 + j(16), 175, 1, 'nagare', { go: { dx: Math.round(D * 1.9), dy: -40, T: 3 }, u: 0 }); add(x + D * 2.6, 660, 230, 2); x += D * 3.9; }
      else {
        if (t.includes('U')) add(x + D + j(8), LANE[0] - 20, 520, 0, 'long'); else lane(1, 1, 1);
        if (t.includes('U')) lane(0, 2, n - 1, 10); lane(1, 2, n - 1, -8);
        if (t.includes('L')) { lane(2, 1.55, n - 1); if (sp.spring && si % 2 === 0) springs.push({ x: Math.round(x + D * (n + 0.62)), y: 1010 }); else add(x + D * (n + 0.6), LANE[1] + 60, 500, 2, 'long'); x += D * (sp.w || sp.oku ? 0.3 : 0.06); }
        x += D * (n + 1);
      }
      if (si < sp.sec.length - 1) add(x, 400 + j(20), sp.w || sp.oku ? 280 : 235, 1, 'rest'); else { add(x, 420, 220, 1); x += D; }
    });
    return { V, springs, doors, falls, W: Math.round(x + 260), H: WATER, xs, goal: { x: Math.round(x + 30), y: 560 } };
  }

  // ---------- じゃま。時間で決まる動きをする：{x,y,on:あぶない,warn:まえぶれ,...} ----------
  function foeAt(f, t) {
    const q = (t + f.ph) % f.per, u = q / f.per; switch (f.k) {
      case 'wani': { const a = clamp((q - 2) / 1.3, 0, 1), up = Math.sin(a * Math.PI); return { x: f.x, y: f.y + 70 - up * 360, on: up > 0.15, warn: q > 1.2 && q < 2, dir: a < 0.5 ? 1 : -1 }; }
      case 'pakkun': return { x: f.x, y: f.y, on: q > 1.7, warn: q > 1.1 && q <= 1.7, u: q > 1.7 ? Math.abs(Math.sin((q - 1.7) * 9)) : 0.12 };
      case 'hachi': return { x: f.x + Math.sin(u * TAU) * 26, y: f.y + Math.sin(u * TAU * 2) * 12 + Math.sin(u * TAU) * 52, on: true, dir: Math.cos(u * TAU) < 0 ? -1 : 1 };
      case 'maruta': return { x: f.x, y: f.y, on: true, a: u * TAU, l: 52 };
      case 'ishi': { const a = q < 1.8 ? 0 : q < 2.05 ? (q - 1.8) / 0.25 : q < 2.7 ? 1 : 1 - (q - 2.7) / (f.per - 2.7); return { x: f.x, y: f.y - 150 + a * 190, on: a > 0.25, warn: q > 1.2 && q < 1.8 }; }
      case 'koumori': return { x: f.x + Math.sin(u * TAU) * 90, y: f.y + Math.sin(u * TAU * 3) * 30, on: true, dir: Math.cos(u * TAU) < 0 ? -1 : 1 };
      case 'tori': return { x: f.x + Math.sin(u * TAU) * 260, y: f.y - Math.cos(u * TAU * 2) * 40, on: true, dir: Math.cos(u * TAU) < 0 ? -1 : 1 };
      case 'hi': { const a = q < 2 ? 0 : q < 2.2 ? (q - 2) / 0.2 : q < 3 ? 1 : Math.max(0, 1 - (q - 3) / 0.25); return { x: f.x, y: f.y, on: a > 0.4, warn: q > 1.3 && q < 2, h: a * 430 }; }
      default: { const s = q > 2.7 && q < 3.05; return { x: f.x, y: f.y, on: s, warn: q > 1.8 && q <= 2.7, h: 480 }; }   // kaminari
    }
  }
  const FR = { wani: 38, pakkun: 28, hachi: 16, ishi: 34, koumori: 17, tori: 28 };
  function foeHit(f, t, x, y) { const q = foeAt(f, t); if (!q.on) return false; if (f.k === 'maruta') { const c = Math.cos(q.a), s = Math.sin(q.a), d = clamp((x - q.x) * c + (y - q.y) * s, -q.l, q.l); return hyp(q.x + c * d - x, q.y + s * d - y) < 27; } if (f.k === 'hi') return Math.abs(x - q.x) < 30 && y > q.y - q.h; if (f.k === 'kaminari') return Math.abs(x - q.x) < 24 && y > q.y && y < q.y + q.h; return hyp(q.x - x, q.y - y) < FR[f.k] + 12; }
  const FPER = { wani: 4.2, pakkun: 3.6, hachi: 3.4, maruta: 4.6, ishi: 3.6, koumori: 6, tori: 7.5, hi: 3.6, kaminari: 4.4 };

  // ---------- ステージを作る ----------
  function base(n, sp, L) { const st = { v: 2, level: n, w: sp.w, kind: sp.kind, sp, W: L.W, H: L.H, goal: L.goal, vines: L.V, springs: L.springs || [], doors: L.doors || [], falls: L.falls || [], g: sp.g || 1, wind: sp.wind || 0, dark: sp.dark || 0, foes: [], thorns: [], fruits: [], coins: [], items: [], cages: [], hearts: HEARTS, max: HEARTS, hits: 0, item: null, rest: 0, t: 0, coin: 0, just: 0, justs: 0, best: 0, status: 'play', storm: null, lava: null, boss: null, seeds: 0, mod: MOD() }; st.p = spawn(L.V[0]); return st; }
  // なかま・パワーで変わる値
  const MOD = () => ({ far: 1, reach: REACH, climb: 1, fall: 1, magnet: 0, guard: 0, wing: 0, water: 0, thorn: 0, light: 0, coin: 1, hang: 1, calm: 1, wingT: 0 });
  // なかま（場所の番号と同じ）と、どこまでもジャングルのパワー
  const POWERS = {
    far: ['大ジャンプ', 'とぶ力が強くなります', 3], reach: ['長い手', '少し遠くても、つかまれます', 3], heart: ['ハートの実', 'ハートの数が1つふえます', 3], guard: ['まもりの葉', 'じゃまに当たっても、1回だけへいきです', 9], fall: ['ふんわり', '落ちるのが、ゆっくりになります', 3],
    climb: ['すいすい', '上り下りが、速くなります', 2], coin: ['コイン2倍', '取るコインが、2倍になります', 1], magnet: ['コインじしゃく', 'コインが、遠くから集まります', 2], calm: ['のんびり風', 'じゃまの動きが、ゆっくりになります', 2], thorn: ['かたい毛', 'とげが、へいきになります', 1], water: ['水の上ジャンプ', '落ちても、1回だけはね返ります', 9], wing: ['小さなはね', '空中で、もう一度とべます（12秒ごと）', 1]
  };
  function setup(st, bud, pow) {
    const m = st.mod = MOD(); st.bud = bud === undefined || bud === null ? -1 : bud; st.pow = (pow || []).slice(); st.max = HEARTS;
    const B = [() => { m.fall = 0.8; }, () => { m.water = 1; }, () => { m.wing = 1; }, () => { m.guard = 1; }, () => { m.thorn = 1; }, () => { m.hang = 1.9; }, () => { m.light = 1; }, () => { m.magnet = 130; }, () => { m.climb = 1.45; }, () => { m.calm = 0.72; }][st.bud]; if (B) B();
    for (const k of st.pow) { if (k === 'far') m.far += 0.06; if (k === 'reach') m.reach += 11; if (k === 'heart') st.max++; if (k === 'guard') m.guard++; if (k === 'fall') m.fall *= 0.86; if (k === 'climb') m.climb += 0.3; if (k === 'coin') m.coin = 2; if (k === 'magnet') m.magnet += 80; if (k === 'calm') m.calm *= 0.82; if (k === 'thorn') m.thorn = 1; if (k === 'water') m.water++; if (k === 'wing') m.wing = 1; }
    if (st.t === 0) st.hearts = st.max; return st;
  }
  // つぎに選べるパワー3つ
  function offers(seed, seg, pow) { const R = rng(seed * 31 + seg * 977 + 3), L = Object.keys(POWERS).filter((k) => pow.filter((q) => q === k).length < POWERS[k][2]), o = []; while (o.length < 3 && L.length) o.push(L.splice(Math.floor(R() * L.length), 1)[0]); return o; }
  // 少しゆれただけで当たる所には、とげを置かない
  const grazes = (v, x, y, A, R0) => { if (v.k === 'haguruma') return hyp(v.x - x, v.y - y) < v.l + R0 + 30; if (v.k === 'tsuna') return near(v, x, y)[0] < R0 + 16; for (let a = -A; a <= A; a += 4) { const q = near({ x: v.x, y: v.y, l: v.l + (v.k === 'take' ? 0 : 30), th: a * RAD, k: v.k }, x, y); if (q[0] < R0 && q[1] > 60) return true; } return false; };
  const ALT = 12;   // 同じ設計図で12回作れなければ、別の設計図にする（おくのジャングル・どこまでもジャングル）
  function build(n, seed, run) {
    const sp = specOf(n, run, Math.floor(seed / ALT)), R = rng(n * 7919 + seed * 104729 + 17 + (run || 0) * 31), L = layout(sp, R), st = base(n, sp, L), up = sp.kind === 'climb';
    if (sp.foes.taki) for (let k = 0, t = 0; k < Math.min(3, sp.foes.taki) && t < 30; t++) { const v = st.vines[1 + Math.floor(R() * (st.vines.length - 1))], x = v.x0 + sp.dx * 0.5; if (st.falls.some((q) => Math.abs(q.x - x) < 500) || x > st.W - 420 || v.k === 'rest' && v.x < 200) continue; st.falls.push({ x: Math.round(x), w: 46 }); k++; }
    let S = solve(st), bad = st.vines.filter((v, i) => !S.ok(i)); if (bad.some((v) => v.k !== 'v')) return null;
    if (bad.length) { if (bad.length > 2 || st.doors.length) return null; st.vines = st.vines.filter((v) => !bad.includes(v)); S = solve(st); if (st.vines.some((v, i) => !S.ok(i))) return null; }
    // とげ：道をふさがない所に置く（とげに当たる道だけを消して、まだ行けるかを見る）
    for (let k = 0, t = 0; k < (sp.thorns || 0) && t < 90; t++) {
      const i = Math.floor(R() * st.vines.length), a = st.vines[i], x = Math.round(a.x + (R() < 0.5 ? -1 : 1) * (sp.dx * (0.38 + R() * 0.2))), y = Math.round(a.y + a.l * (0.35 + R() * 1.2));
      if (x < 260 && !up || y > st.H - 90 || y < 90 || st.vines.some((v) => near(v, x, y)[0] < 66 || near(v, x, y - 34)[0] < 84 || grazes(v, x, y, 26, 46)) || st.springs.some((q) => Math.abs(q.x - x) < 80) || st.doors.some((q) => Math.abs(q.x - x) < 70) || st.thorns.some((q) => hyp(q.x - x, q.y - y) < 190) || hyp(st.goal.x - x, st.goal.y - y) < 170) continue;
      const Q = graph(st, S.arcs.filter((q) => !q.pts.some((u) => hyp(u[0] - x, u[1] + 26 - y) < 44))); if (st.vines.every((v, m) => Q.ok(m))) { st.thorns.push({ x, y, r: 21 }); S = Q; k++; }
    }
    // 動くじゃま：つたで待っている間は当たりにくい所に置く
    for (const k of Object.keys(sp.foes)) { if (!FPER[k]) continue; for (let c = 0, t = 0; c < sp.foes[k] && t < 140; t++) {
      const a = st.vines[Math.floor(R() * st.vines.length)], low = k === 'wani' || k === 'hi', x = Math.round(a.x0 + (R() < 0.5 ? -1 : 1) * sp.dx * (0.42 + R() * 0.16)), y = low ? st.H : k === 'kaminari' ? Math.max(20, Math.round(a.y0 - 90)) : Math.round(a.y0 + a.l * (0.3 + R() * 0.8)), f = { k, x, y, per: FPER[k], ph: Math.round(R() * 40) / 10 };
      if (x < (up ? 40 : k === 'tori' ? 900 : 480) || x > st.W - (up ? 40 : 260) || y < 0 || y > st.H + 1 || low && up || st.foes.some((q) => hyp(q.x - x, q.y - y) < (k === 'tori' ? 700 : 330)) || st.doors.some((q) => Math.abs(q.x - x) < 90) || st.thorns.some((q) => hyp(q.x - x, q.y - y) < 120)) continue;
      let hit = 0; for (let u = 0; u < 14; u++) { const T = u * f.per / 14, q = foeAt(f, T); if (!q.on) continue; if (st.vines.some((v) => { const D = k === 'maruta' ? 30 : k === 'tori' ? 8 : 24; for (let b = -D; b <= D; b += D) for (const r of v.k === 'haguruma' || v.k === 'tsuna' ? [] : [0.5, 0.8]) { const p = pos(v, v.l * r, b * RAD); if (foeHit(f, T, p[0], p[1] + 20)) return true; } return false; })) hit++; }
      if (hit > (k === 'tori' ? 4 : k === 'koumori' ? 3 : k === 'maruta' ? 0 : 2)) continue;
      if (k === 'maruta' || k === 'pakkun') { const m = k === 'maruta' ? 84 : 54, Q = graph(st, S.arcs.filter((q) => !q.pts.some((u) => hyp(u[0] - x, u[1] + 26 - y) < m))); if (!st.vines.every((v, i) => Q.ok(i))) continue; S = Q; }   // 動かないじゃまは、よけて通れる道を残す
      st.foes.push(f); c++;
    } }
    // 取る物：ほんとうに飛べる道の上に置く
    const free = (x, y) => st.vines.every((v) => near(v, x, y)[0] > 30), taken = [], far = (x, y, d) => taken.every((q) => hyp(q[0] - x, q[1] - y) > d) && free(x, y) && st.thorns.every((q) => hyp(q.x - x, q.y - y) > 62) && st.foes.every((q) => q.k !== 'pakkun' && q.k !== 'maruta' || hyp(q.x - x, q.y - y) > 80) && hyp(st.goal.x - x, st.goal.y - y) > 120;
    const good = S.arcs.filter((a) => a.hits[0][0] >= 0 && !(st.vines[a.i].go && a.ph < 1) && !(a.i === 0 && !up && a.dir < 0));
    const easy = (x, y) => { let c = 0; for (const a of good) for (let k = 0; k < a.hits[0][1]; k++) { const u = a.pts[k]; if (hyp(u[0] - x, u[1] - y) < 28 || hyp(u[0] - x, u[1] + 30 - y) < 28) { if (++c > 4) return true; break; } } return false; };
    const spot = (f, d, must) => { for (let t = 0; t < 260; t++) { const a = good[Math.floor(R() * good.length)], k = Math.floor(a.hits[0][1] * (0.3 + R() * 0.45)), p = a.pts[k]; if (!p || p[1] < 40 || !f(p[0], p[1] + 18, a)) continue; if (!far(p[0], p[1] + 18, d) || must && !easy(p[0], p[1] + 18)) continue; taken.push([p[0], p[1] + 18]); return { x: p[0], y: p[1] + 18, a, k }; } return null; };
    const band = (a, b) => (up ? (x, y) => { const u = 1 - (y - 260) / (st.H - 700); return u >= a && u < b; } : (x) => x >= st.W * a && x < st.W * b), lane = (y) => (y < 330 ? 0 : y < 690 ? 1 : 2), has = (l) => st.vines.some((v) => v.lane === l);
    const want = up ? [1, 1, 1, 1, 1] : [1, has(0) ? 0 : 1, has(2) ? 2 : has(0) ? 0 : 1, has(0) ? 0 : 1, has(2) ? 2 : 1]; if (R() < 0.5) want.reverse();
    if (sp.kind === 'rescue') for (let i = 0; i < 3; i++) { const f0 = L.xs[sp.from || 0] / st.W, f1 = 0.93 - f0, b = band(f0 + 0.02 + i / 3 * f1, f0 + 0.1 + (i + 1) / 3 * f1), s = spot((x, y) => lane(y) === [0, 2, 1][i] && b(x, y), 170, 1) || spot(b, 170, 1); if (!s) return null; st.cages.push({ x: s.x, y: s.y, k: i }); }
    for (let i = 0; i < 5; i++) { const b = band(0.06 + i * 0.17, 0.27 + i * 0.17), s = spot((x, y) => b(x, y) && (up || lane(y) === want[i]), 120, 1) || spot(b, 110, 1) || spot(b, 80, 1); if (!s) return null; st.fruits.push({ x: s.x, y: s.y }); }
    // 実は1回の道で全部取れる順番があること。迷子は、どこにいても迎えに行けること
    const at = (q) => S.arcs.filter((a) => a.hits[0][0] >= 0 && !(st.vines[a.i].go && a.ph < 1) && a.pts.slice(0, a.hits[0][1]).some((u) => hyp(u[0] - q.x, u[1] - q.y) < 28 || hyp(u[0] - q.x, u[1] + 30 - q.y) < 28));
    const reach = (from, back) => { const s = new Set(from); let ch = true; while (ch) { ch = false; for (let i = 0; i < st.vines.length; i++) for (const m of Object.keys(S.out[i])) if (+m >= 0 && S.out[i][m].length > 2) { if (!back && s.has(i) && !s.has(+m)) { s.add(+m); ch = true; } if (back && s.has(+m) && !s.has(i)) { s.add(i); ch = true; } } } return s; };
    let cur = new Set([0]); for (const q of st.fruits.slice().sort((a, b) => (up ? b.y - a.y : a.x - b.x))) { const F = reach(cur), A = at(q).filter((a) => F.has(a.i)); if (!A.length) return null; cur = new Set(A.map((a) => a.hits[0][0])); }
    // 迷子は、いろいろな飛び方でとどく所にいること（ぴったりの1か所からしか助けられない所には置かない）
    for (const q of st.cages) { const A = S.arcs.filter((a) => a.hits[0][0] >= 0 && a.pts.slice(0, a.hits[0][1]).some((u) => hyp(u[0] - q.x, u[1] - q.y) < 40 || hyp(u[0] - q.x, u[1] + 30 - q.y) < 40)), m = {}; A.forEach((a) => { m[a.i] = (m[a.i] || 0) + 1; }); if (A.length < 20 || Math.max(...Object.values(m)) < 9) return null; }
    for (const q of st.cages) if (reach(at(q).map((a) => a.i), true).size < st.vines.length) return null;
    (sp.items || []).forEach((k, i) => { const m = sp.items.length, b = band(0.12 + i / m * 0.7, 0.12 + (i + 1) / m * 0.72), s = spot((x, y) => b(x, y) && (k !== 'heart' || up || lane(y) !== 1), 110) || spot(b, 100); if (s) st.items.push({ x: s.x, y: s.y, k }); });
    for (let i = 0; i < Math.round(st.vines.length * 0.7); i++) { const s = spot(() => true, 84); if (!s) continue; for (const d of [-7, 0, 7]) { const p = s.a.pts[s.k + d]; if (p && p[1] > 30 && st.vines.every((v) => near(v, p[0], p[1] + 18)[0] > 22) && st.thorns.every((q) => hyp(q.x - p[0], q.y - p[1] - 18) > 52) && [...st.fruits, ...st.items, ...st.cages].every((q) => hyp(q.x - p[0], q.y - p[1] - 18) > 48) && !st.coins.some((q) => hyp(q.x - p[0], q.y - p[1] - 18) < 24)) st.coins.push({ x: p[0], y: p[1] + 18 }); } }
    if (sp.kind === 'chase') { st.storm = sp.w ? -480 : -330; st.stormV = sp.w || sp.oku ? 36 : 46; } if (sp.lava) { st.lava = st.H + 160; st.lavaV = 30; } st.sp = Object.assign({}, sp); return st;
  }
  function spawn(v, i) { v.th = 0; v.w = 0.9; const r = Math.min(v.l * 0.72, 190); return { on: i || 0, r, x: v.x, y: v.y + r, vx: 0, vy: 0, idle: true, face: 1, inv: 0, air: 0, hang: 0, last: -1, spin: 0, glide: 0, cl: 0, ox: 0, oy: 0, dead: 0, dbl: 1 }; }
  // ゴールの花の場所を決める：最後のつたから、なぞって大きくゆらさなくても（ふつうのゆれで）とどく所へ、花を寄せる。
  // ステージの形を決めたあとに花だけを動かすので、つた・実・じゃまの場所は変わらない。のぼるステージは、上へ渡っていく遊びなので、そのまま
  function goalRate(st) {   // ふつうのゆれで、とどく割合（つたの上・中・下のうち、とどきにくい所を重く見る。いちばんよいつたの分）
    let top = 0; const o = st.goal; st.vines.forEach((v, i) => {
      if (v.m || v.go || ['haguruma', 'tsuna', 'take', 'kire', 'hikari'].includes(v.k) || Math.abs(v.x - o.x) > 330 || Math.abs(v.y + v.l - o.y) > 330) return;
      const R = [0.5, 0.65, 0.8, 0.95].map((f) => { const r = v.l * f; let n = 0, c = 0; for (const d of [1, -1]) for (let k = 0; k < 9; k++) { const th = AUTO * Math.sin((k / 9 * 1.8 - 0.9) * Math.PI / 2), q = pos(v, r, th * d), L = launch(st, v, r, th * d, swingV(r, AUTO, th) * d), a = flight(st, i, q[0], q[1], L.vx, L.vy, 0); n++; if (hyp(q[0] - o.x, q[1] + 30 - o.y) < 62 || hyp(q[0] - o.x, q[1] - o.y) < 62) return -1; if (a.hits.length && a.hits[0][0] === -1) c++; } return c / n; });
      if (Math.min(...R) < 0) return; top = Math.max(top, Math.min(...R) + R.reduce((p, q) => p + q, 0) / 8);
    }); return top;
  }
  function easyGoal(st) {
    if (st.kind === 'climb') return; const g = st.goal, v = st.vines.reduce((p, q) => (q.x > p.x ? q : p)); let b = null, bs = -1;
    for (const dx of [205, 190, 220, 235]) for (const y of [690, 650, 730]) {
      const x = v.x + dx; if (st.thorns.some((q) => hyp(q.x - x, q.y - y) < 100) || st.foes.some((q) => hyp(q.x - x, q.y - y) < 150) || [...st.fruits, ...st.items, ...st.cages].some((q) => hyp(q.x - x, q.y - y) < 84)) continue;
      st.goal = { x, y }; const s = goalRate(st); if (s > bs + 0.02) { bs = s; b = st.goal; }
    } st.goal = b || g;
  }
  const cache = {}, SEEDS = { 6: 1, 10: 2, 11: 5, 18: 3, 22: 4, 23: 7, 30: 394, 42: 85, 47: 4, 54: 350, 66: 1, 69: 3, 70: 3, 71: 8, 79: 4, 89: 1, 90: 381, 102: 350, 114: 58 };   // SEEDS：下調べ（tools/simulate.js seeds）で見つけた、そのまま使える番号（なければ、その場でさがす）
  function newGame(n, run) {
    const sp = specOf(n, run); if (sp.kind === 'boss') { const st = root.JungleBoss.stage(n, sp, base); st.sp = sp; return st; }
    const key = n + '_' + (run || ''); if (!cache[key]) { let st = null; const s0 = run ? 0 : SEEDS[n] || 0; for (let k = 0; k < 400 && !st; k++) st = build(n, s0 + k, run); easyGoal(st); const ks = Object.keys(cache); if (ks.length > 6) delete cache[ks[0]]; cache[key] = JSON.stringify(st); }
    const st = JSON.parse(cache[key]); if (run) { st.run = run; st.goal.run = 1; } return st;
  }

  // ---------- 1こま進める。inp = { jump:飛ぶ（true か、おした時のつたの様子 {on,th,w,r}）, ax:左右, ay:上下（上がマイナス）, use:道具 } ----------
  function hurt(st, ev, why) {
    const p = st.p; if (p.inv > 0 || p.dead || st.status !== 'play') return false;
    if (why !== 'fall' && st.mod.guard > 0) { st.mod.guard--; p.inv = 1.7; ev.push({ t: 'guard', x: p.x, y: p.y, n: st.mod.guard }); return true; }
    if (why === 'fall' && st.mod.water > 0) { st.mod.water--; p.vy = -1000; p.last = -1; p.air = 0; p.inv = 1; ev.push({ t: 'water', x: p.x, y: st.H }); return true; }
    st.hearts--; st.hits++; st.just = 0; p.inv = 1.7; ev.push({ t: 'hit', why, x: p.x, y: p.y });
    if (st.hearts <= 0) { st.status = 'over'; ev.push({ t: 'over' }); return true; }
    if (why === 'fall') { p.dead = 0.75; return true; }
    if (p.on >= 0) { const v = st.vines[p.on]; if (v.k !== 'haguruma' && v.k !== 'tsuna') v.w *= -0.6; } else { p.vx *= -0.5; p.vy = -430; } return true;
  }
  function step(st, dt, inp) { const ev = []; if (st.status !== 'play') return ev; const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n && st.status === 'play'; i++) tick(st, dt / n, inp, ev, i === 0); return ev; }
  const amp = (w, th, r) => Math.acos(clamp(Math.cos(th) - w * w * r / (2 * G), -1, 1));
  const ampOf = (v, r) => (v.k === 'take' ? hyp(v.th, v.w / Math.sqrt(KB)) : v.k === 'haguruma' || v.k === 'tsuna' ? 0 : amp(v.w, v.th, r));
  function grab(st, i, q, ev, soft) {
    const p = st.p, v = st.vines[i], r = q[1]; if (v.k === 'haguruma') { v.th = q[2]; v.w = v.dir * SPIN; } else if (v.k === 'tsuna') v.w = clamp(p.vx * v.ux + p.vy * v.uy, 130, 330);
    else { const c = Math.cos(v.th), s = Math.sin(v.th); v.w = clamp((p.vx * c + (v.k === 'take' ? p.vy * s : -p.vy * s)) / r, -5, 5); if (v.k === 'take') v.w = clamp(v.w, -2.2, 2.2); else if (amp(v.w, v.th, r) > TOP) v.w = Math.sign(v.w) * swingV(r, TOP, Math.min(Math.abs(v.th), TOP)); }
    const [nx, ny] = pos(v, r, v.th); p.ox = p.x - nx; p.oy = p.y - ny; if (Math.abs(p.vx) > 30) p.face = Math.sign(p.vx); p.on = i; p.hang = 0; p.r = r; p.x = nx; p.y = ny; p.air = 0; p.glide = 0; p.cl = 0; p.idle = !!soft; p.spin = 0; p.dbl = 1; ev.push({ t: 'grab', i, k: v.k, x: nx, y: ny, v: hyp(p.vx, p.vy) });
    if (v.k === 'rest' && st.rest !== i) { st.rest = i; ev.push({ t: 'rest', i, x: v.x, y: v.y }); }
  }
  function leave(st, ev, extra) { const p = st.p, v = st.vines[p.on], L = launch(st, v, p.r, v.th, v.w); p.vx = L.vx; p.vy = L.vy; p.last = p.on; p.on = -1; p.air = 0; if (Math.abs(p.vx) > 25) p.face = Math.sign(p.vx); if (v.k === 'haguruma') { v.th = 0; v.w = 0; } if (L.just) { st.just++; st.justs++; st.best = Math.max(st.best, st.just); p.spin = 1; } else st.just = 0; if (!extra) ev.push({ t: 'jump', k: v.k, just: L.just, n: st.just, x: p.x, y: p.y }); }
  function useItem(st, ev) {
    const p = st.p, k = st.item; if (!k || p.dead) return; const on = p.on >= 0;
    if (k === 'kasa' && on) { ev.push({ t: 'no' }); return; }
    st.item = null; ev.push({ t: 'use', k, x: p.x, y: p.y });
    if (k === 'hane') { if (on) leave(st, ev, 1); wing(p); }
    if (k === 'kasa') { p.glide = 3; p.vy = Math.min(p.vy, 60); }
    if (k === 'tane') { const x = Math.round(on ? clamp(p.x + p.face * 190, 60, st.W - 60) : p.x + p.vx * 0.05), y = Math.round(on ? Math.max(40, p.y - 190) : p.y - 110); st.vines.push({ x, y, x0: x, y0: y, l: 250, lane: 1, k: 'tane', th: 0, w: 0 }); st.seeds++; if (!on) grab(st, st.vines.length - 1, [0, 110, 0], ev, true); }
  }
  function wing(p) { p.vy = -690; p.vx = Math.abs(p.vx) < 170 ? p.face * 270 : p.vx * 1.12; p.spin = 1; p.air = 0.1; }
  function tick(st, dt, inp, ev, first) {
    const p = st.p; st.t += dt; p.inv = Math.max(0, p.inv - dt); p.ox *= Math.exp(-14 * dt); p.oy *= Math.exp(-14 * dt); const T = st.t;
    for (let i = 0; i < st.vines.length; i++) {
      const v = st.vines[i], on = i === p.on && !p.dead; if (v.br > 0) v.br -= dt;
      if (v.go) v.u = clamp((v.u || 0) + (on ? dt / v.go.T : -dt / 2.2), 0, 1); if (v.m || v.go) { const q = anchor(v, T); v.vx = (q[0] - v.x) / dt; v.x = q[0]; v.y = q[1]; }
      if (on || v.k === 'haguruma' || v.k === 'tsuna') continue; if (v.th || v.w) { v.w += (v.k === 'take' ? -KB * v.th : -G / (v.l * 0.8) * Math.sin(v.th)) * dt; v.w *= Math.exp((v.k === 'take' ? -1.6 : -0.9) * dt); v.th += v.w * dt; if (Math.abs(v.th) + Math.abs(v.w) < 0.004) v.th = v.w = 0; }
    }
    for (const d of st.doors) { const v = st.vines[d.key]; if (!d.open && v && v.u >= 0.98) { d.open = 1; ev.push({ t: 'door', x: d.x }); } if (d.open) d.q = Math.min(1, d.q + dt * 1.6); }
    if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) { st.p = spawn(st.vines[st.rest], st.rest); st.p.inv = 1.7; const v = st.vines[st.rest]; if (st.storm !== null) st.storm = Math.min(st.storm, v.x - STORMBACK); if (st.lava !== null) st.lava = Math.max(st.lava, v.y + v.l + 330); ev.push({ t: 'back', x: st.p.x, y: st.p.y }); } return; }
    if (first && inp.use) useItem(st, ev); const g = G * st.g;
    if (p.on >= 0) {
      const v = st.vines[p.on]; p.hang += dt; if (inp.ax || inp.ay || inp.jump) p.idle = false;
      if (inp.jump && first && p.hang > 0.12) {
        const q = inp.jump; if (q.on === p.on) { const x = p.x, y = p.y; v.th = q.th; v.w = q.w; p.r = q.r; [p.x, p.y] = pos(v, p.r, v.th); p.ox += x - p.x; p.oy += y - p.y; }   // 指でふれた瞬間の勢いで飛ぶ（はなすまでのおくれを消す）
        leave(st, ev); return;
      }
      if (v.k === 'tsuna') { v.w = Math.min(470, v.w + 330 * dt); p.r += v.w * dt; p.face = 1; [p.x, p.y] = pos(v, p.r, 0); p.vx = v.ux * v.w; p.vy = v.uy * v.w; if (p.r >= v.l) { leave(st, ev); return; } }
      else if (v.k === 'haguruma') { v.th += v.w * dt; [p.x, p.y] = pos(v, p.r, v.th); p.vx = v.w * p.r * Math.cos(v.th); p.vy = -v.w * p.r * Math.sin(v.th); p.face = v.dir; }
      else {
        const ay = inp.ay || 0, ax = inp.ax || 0, r0 = p.r, bam = v.k === 'take'; p.slip = Math.max(0, (p.slip || 0) - dt); if (inFall(st, p.x) && !ay) p.slip = Math.max(p.slip, 0.01);
        const cl = (p.slip > 0 ? (p.slip > 0.02 ? 190 : 55) : (ay < 0 ? ay * UP : ay * DOWN) * st.mod.climb) * (bam ? -1 : 1); p.cl += (cl - p.cl) * Math.min(1, dt * 12); p.r = clamp(p.r + p.cl * dt, bam ? v.l * 0.45 : 34, v.l - 4);
        if (bam) { v.w += -KB * v.th * dt; const A = ampOf(v, p.r); if (ax) { v.w += ax * (ax * v.w >= 0 || Math.abs(v.w) < 0.2 ? 2.6 : 2) * dt; p.face = Math.sign(ax); } else if (A < AUTO) v.w += (Math.abs(v.w) < 0.05 ? p.face : Math.sign(v.w)) * 1.3 * dt; if (A > 1.02) v.w *= Math.exp(-5 * dt); v.th = clamp(v.th + v.w * dt, -1.2, 1.2); p.vx = v.w * p.r * Math.cos(v.th); p.vy = v.w * p.r * Math.sin(v.th); }
        else {
          v.w = clamp(v.w * r0 / p.r, -9, 9); v.w += -G / p.r * Math.sin(v.th) * dt; const A = amp(v.w, v.th, p.r);
          if (ax) { const same = ax * v.w >= 0 || Math.abs(v.w) < 0.15; v.w += ax * (same ? PUSH : PUSH * 0.75) / Math.max(110, p.r) * dt; p.face = Math.sign(ax); } else if (A < AUTO) v.w += (Math.abs(v.w) < 0.05 ? p.face : Math.sign(v.w)) * 0.85 * dt;
          if (A > TOP) v.w *= Math.exp(-5 * dt); else if (A > AUTO && !ax) v.w *= Math.exp(-0.05 * dt); v.th = clamp(v.th + v.w * dt, -1.35, 1.35); p.vx = v.w * p.r * Math.cos(v.th); p.vy = -v.w * p.r * Math.sin(v.th);
        }
        [p.x, p.y] = pos(v, p.r, v.th);
      }
      if (v.k === 'kire' && !p.idle && p.hang > BREAK * st.mod.hang) { v.br = 4.5; p.last = p.on; p.on = -1; p.air = 0.2; p.vx *= 0.8; p.vy = Math.min(p.vy, -60); st.just = 0; ev.push({ t: 'break', x: p.x, y: p.y }); }
    } else {
      p.air += dt; const f = inFall(st, p.x) ? 1.55 : 1; if (p.glide > 0) { p.glide -= dt; p.vy = Math.min(p.vy + g * dt, 95); p.vx = clamp(p.vx + (inp.ax || 0) * 620 * dt, -270, 270); } else p.vy = Math.min(950 * st.mod.fall, p.vy + g * f * (p.vy > 0 ? st.mod.fall : 1) * dt);
      if (st.wind) p.vx += windAt(st, T) * dt; if (first && inp.jump && st.mod.wing && p.dbl && T > st.mod.wingT && !p.glide) { p.dbl = 0; st.mod.wingT = T + 12; wing(p); ev.push({ t: 'wing', x: p.x, y: p.y }); }
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 24) { p.x = 24; p.vx = Math.abs(p.vx) * 0.5; } if (p.x > st.W - 14) { p.x = st.W - 14; p.vx = -Math.abs(p.vx) * 0.5; }
      for (const d of st.doors) if (!d.open && Math.abs(d.x - p.x) < 34) { const s = Math.sign(p.x - d.x) || -1; p.x = d.x + s * 34; if (p.vx * s < 0) { p.vx *= -0.35; ev.push({ t: 'bump', x: p.x, y: p.y }); } }
      if (p.air > SOON) { let b = -1, bq = [st.mod.reach]; for (let i = 0; i < st.vines.length; i++) { const v = st.vines[i]; if (i === p.last && p.air < OWN || v.br > 0 || v.k === 'hikari' && !lit(v, T)) continue; const q = near(v, p.x, p.y); if (q[0] < bq[0]) { bq = q; b = i; } } if (b >= 0) grab(st, b, bq, ev); }
      if (p.on < 0 && p.vy > 0) for (const q of st.springs) if (Math.abs(q.x - p.x) < 48 && p.y + 56 > q.y - 8 && p.y + 56 - p.vy * dt <= q.y + 14) { p.vy = -SPRING; p.air = 0; p.last = -1; p.spin = 1; ev.push({ t: 'spring', x: q.x, y: q.y }); }
      if (p.on < 0 && p.y + 40 > st.H) { ev.push({ t: 'splash', x: p.x, y: st.H }); if (p.inv > 0 && st.hearts > 0) p.dead = 0.75; else hurt(st, ev, 'fall'); return; }
    }
    // 体の中心（手の少し下）で、取る物・じゃまに当たる
    const th = p.on >= 0 && st.vines[p.on].k !== 'haguruma' && st.vines[p.on].k !== 'tsuna' && st.vines[p.on].k !== 'take' ? st.vines[p.on].th : 0, bx = p.x + Math.sin(th) * 30, by = p.y + Math.cos(th) * 30, hitd = (q) => Math.min(hyp(q.x - p.x, q.y - p.y), hyp(q.x - bx, q.y - by)), M = st.mod.magnet;
    if (M) for (const q of st.coins) if (!q.got) { const d = hyp(q.x - bx, q.y - by); if (d < M) { q.x += (bx - q.x) * dt * 7; q.y += (by - q.y) * dt * 7; } }
    for (const q of st.fruits) if (!q.got && hitd(q) < PICK + (M ? 12 : 0)) { q.got = 1; ev.push({ t: 'fruit', x: q.x, y: q.y, n: st.fruits.filter((f) => f.got).length }); }
    for (const q of st.coins) if (!q.got && hitd(q) < PICK) { q.got = 1; st.coin += st.mod.coin; ev.push({ t: 'coin', x: q.x, y: q.y }); }
    for (const q of st.cages) if (!q.got && hitd(q) < PICK + 10) { q.got = 1; ev.push({ t: 'cage', x: q.x, y: q.y, k: q.k, n: st.cages.filter((f) => f.got).length }); }
    for (const q of st.items) if (!q.got && hitd(q) < PICK + 4) { if (q.k === 'heart') { q.got = 1; if (st.hearts < st.max) st.hearts++; else st.coin += 5; ev.push({ t: 'heart', x: q.x, y: q.y }); } else if (!st.item) { q.got = 1; st.item = q.k; ev.push({ t: 'item', k: q.k, x: q.x, y: q.y }); } else if (!q.say || T - q.say > 3) { q.say = T; ev.push({ t: 'full', x: q.x, y: q.y }); } }
    if (!st.mod.thorn) for (const q of st.thorns) if (hyp(q.x - bx, q.y - by) < q.r + 13) hurt(st, ev, 'toge');
    for (const f of st.foes) if ((p.on < 0 || p.hang > 0.45) && Math.abs(f.x - bx) < 420 && foeHit(f, T * st.mod.calm, bx, by)) hurt(st, ev, f.k);
    if (st.storm !== null) { st.storm += st.stormV * dt * (p.idle ? 0.25 : 1); st.storm = Math.max(st.storm, (p.on >= 0 ? st.vines[p.on].x : p.x - 100) - 780); if (p.x < st.storm) { st.storm = p.x - STORMBACK; hurt(st, ev, 'arashi'); } }
    if (st.lava !== null) { st.lava -= st.lavaV * dt * (p.idle ? 0.2 : 1); st.lava = Math.min(st.lava, p.y + 760); if (p.y + 50 > st.lava) { st.lava = p.y + 380; hurt(st, ev, 'yougan'); if (p.on < 0 && st.status === 'play') p.vy = -760; } }
    if (st.boss) root.JungleBoss.step(st, dt, ev, hurt);
    else if (hitd({ x: st.goal.x, y: st.goal.y }) < BLOOM) { const left = st.cages.filter((q) => !q.got).length; if (left) { if (!st.needT || T - st.needT > 3) { st.needT = T; ev.push({ t: 'need', n: left }); } } else { st.status = 'win'; ev.push({ t: 'win' }); } }
  }
  const stars = (st) => (st.status !== 'win' ? 0 : 1 + (st.boss ? st.hits < 2 : st.fruits.every((q) => q.got)) + (st.hits === 0));

  // ---------- とちゅうの保存 ----------
  const bits = (a) => a.map((q) => (q.got ? 1 : 0)).join('');
  function pack(st) { return { v: 2, n: st.level, u: st.run || 0, h: st.hearts, i: st.hits, m: st.item, r: st.rest, t: Math.round(st.t * 10) / 10, c: st.coin, j: [st.just, st.justs, st.best], g: [st.fruits, st.coins, st.items, st.cages].map(bits), d: st.doors.map((q) => q.open).join(''), b: st.boss ? st.boss.hp : 0, y: st.bud === undefined ? -1 : st.bud, w: st.pow || [], q: [st.mod.guard, st.mod.water], z: st.base || 0, x: st.max }; }
  const valid = (d) => !!d && d.v === 2 && d.n > 0 && d.n < 1e6 && d.h > 0 && Array.isArray(d.g);
  function unpack(d) {
    const st = setup(newGame(d.n, d.u || undefined), d.y, d.w); if (d.q) { st.mod.guard = d.q[0]; st.mod.water = d.q[1]; } st.base = d.z || 0; if (d.x > st.max) st.max = Math.min(6, d.x); [st.fruits, st.coins, st.items, st.cages].forEach((a, k) => a.forEach((q, i) => { if ((d.g[k] || '')[i] === '1') q.got = 1; })); st.hearts = Math.min(6, d.h); st.hits = d.i || 0; st.item = ITEMS[d.m] ? d.m : null; st.t = d.t || 0; st.coin = d.c || 0; st.justs = (d.j || [])[1] || 0; st.best = (d.j || [])[2] || 0; st.doors.forEach((q, i) => { if ((d.d || '')[i] === '1') q.open = q.q = 1; });
    const v = st.vines[d.r]; if (v && v.k === 'rest') { st.rest = d.r; st.p = spawn(v, d.r); } if (st.storm !== null) st.storm = st.p.x - STORMBACK; if (st.lava !== null) st.lava = st.p.y + 420; if (st.boss && d.b > 0) st.boss.hp = d.b; return st;
  }

  const api = { G, REACH, HEARTS, ITEMS, POWERS, setup, offers, WORLDS, PER, MAIN, WATER, LANE, FLOOR: 930, RAD, BREAK, FPER, SEEDS, specOf, pos, near, anchor, lit, windAt, foeAt, foeHit, launch, preview, solve, graph, build, goalRate, newGame, step, stars, amp, ampOf, pack, unpack, valid, rng, hyp, clamp };
  if (typeof module !== 'undefined' && module.exports) { root = globalThis; module.exports = { Engine: api }; } else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
