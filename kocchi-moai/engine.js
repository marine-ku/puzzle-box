// こっちむいてモアイ：しくみ（面づくり・モアイの向きの計算）。画面なしでも動く
// 指の場所 p=[x,y]（どちらも 0〜1）で、モアイの向きが決まる。g=[x,y] に行けば、必ず全員が目あての向きになる
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, RAD = Math.PI / 180;
  // モアイの種類。at=はじめて出るステージ
  const T = {
    yoko: { n: 'いしモアイ', at: 1, d: '指を横に動かすと、回ります。' },
    tate: { n: 'あかぼうしモアイ', at: 3, d: '指をたてに動かすと、回ります。' },
    naname: { n: 'むぎわらモアイ', at: 6, d: '指をななめに動かすと、よく回ります。どのななめかは、モアイによってちがいます。' },
    kaku: { n: 'ロボモアイ', at: 11, d: 'カクッ、カクッと、少しずつ向きを変えます。' },
    omoi: { n: 'こけモアイ', at: 16, d: '体が重くて、おくれて回ります。指を止めて、少し待ってみましょう。' },
    uzu: { n: 'うずまきモアイ', at: 21, d: '画面のまん中のまわりを、指でぐるっと回ると、いっしょに回ります。' },
    wa: { n: 'ヘッドホンモアイ', at: 31, d: '画面のまん中に、指を近づけたり、はなしたりすると回ります。' },
    hazu: { n: 'てれやモアイ', at: 36, d: '指がすぐ近くに来ると、はずかしくて、うしろを向いてしまいます。' },
    tsure: { n: 'まねっこモアイ', at: 43, d: '線でつながったモアイのまねをしながら、自分でも少し回ります。' },
    kima: { n: 'きまぐれモアイ', at: 50, d: 'ひとりでも、ゆらゆら動きます。正面を向いたときをねらいましょう。' }
  };
  const MID = [0.5, 0.5];   // うずまき・ヘッドホンモアイの、回り方の中心（画面のまん中。印は出さない）
  const ARROW_AT = 26;   // 「向く方向」の札が出はじめるステージ
  const PLACES = ['丘', '浜', '雪', '夜', '火', '海', '雲', '月'];
  const rng = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  // 並び方：うしろの列から順に、何体ずつ置くか
  const ROWS = [null, [1], [2], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [2, 3, 3], [3, 3, 3], [3, 4, 3], [4, 3, 4], [4, 4, 4]];
  function seats(n, big) { const f = n - 1, rows = big ? (f > 5 ? [1, f >> 1, f - (f >> 1)] : [1, f]) : ROWS[n], o = []; rows.forEach((c, r) => { for (let i = 0; i < c; i++) o.push({ r, c: i, of: c, rows: rows.length, x: (i + 0.5) / c, y: big && rows.length === 3 ? [0.29, 0.64, 0.86][r] : rows.length === 1 ? 0.6 : rows.length === 3 ? 0.27 + 0.285 * r : 0.34 + 0.46 * r / (rows.length - 1), big: !!big && r === 0 }); }); return o; }

  // 何体出すか。41から先は6体より多く、45・55・65…は10体の「大集合」
  const crowd = (n) => n > 40 && n % 10 === 5;
  function count(n) {
    if (crowd(n)) return 10; if (n > 20) { const w = [-1, 0, 0, 0, 0, -1, 0, 1, 1, 0][(n - 1) % 10]; return Math.max(4, Math.min(10, Math.round((n > 40 ? 6.5 + Math.min(2, (n - 41) * 0.025) : 5) + w))); }
    if (n < 11) return [0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5][n]; const w = [-1, -1, 0, 0, 0, 1, 0, 1, 1, 1][(n - 1) % 10]; return Math.max(3, Math.round(3.6 + (n - 10) * 0.032 + w));
  }
  // 何種類まぜるか。先へ進むほど多く、いずれ全種類
  const kinds = (n, num) => Math.min(num, n > 40 ? 5 + Math.floor((n - 41) / 12) + (crowd(n) ? 2 : 0) : n > 30 ? 5 : 4);
  const BASE = ['yoko', 'tate', 'naname', 'kaku', 'omoi'];
  // 21から先：1体ずつちがう種類を先にくばり、あまった席だけ、回り方がそれぞれちがう種類でうめる
  function cast(n, num, names, fresh, seat, g, R) {
    const rest = names.filter((k) => k !== fresh), o = fresh ? [fresh] : [], m = Math.min(names.length, kinds(n, num)), fill = ['naname', 'kaku', 'omoi', 'naname', 'tsure', 'kaku'].filter((k) => names.includes(k));
    while (o.length < m && rest.length) o.push(rest.splice(Math.floor(R() * rest.length), 1)[0]);
    while (o.length < num) { const k = fill[Math.floor(R() * fill.length)]; if (o.filter((q) => q === k).length < (k === 'naname' ? 3 : 2)) o.push(k); }
    for (let i = num - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    const swap = (i, j) => { [o[i], o[j]] = [o[j], o[i]]; }, h = o.indexOf('hazu'), far = seat.map((s, i) => i).filter((i) => Math.hypot(seat[i].x - g[0], seat[i].y - g[1]) >= 0.36); if (h >= 0 && !far.includes(h)) { if (far.length) swap(h, far[Math.floor(R() * far.length)]); else o[h] = 'naname'; }   // てれやは、答えの場所から遠い席へ
    const b = o.findIndex((k) => BASE.includes(k)), t = o.indexOf('tsure'); if (t >= 0 && b > t) swap(t, b); return o;   // まねっこより先に、まねされるモアイを置く
  }
  // n=ステージ番号。hard=「れんぞく」のときの番号（種類や速さを n と別にする）
  function make(n, seed) {
    for (let k = 0; k < 60; k++) { const s = build(n, (seed || n * 7 + 3) + k * 1009); if (s) return s; } return build(n, seed || n, true);
  }
  function build(n, seed, force) {
    const R = rng(seed), num = count(n), big = n % 10 === 0, seat = seats(num, big), names = Object.keys(T).filter((k) => T[k].at <= n), fresh = names.find((k) => n - T[k].at < 3 && n >= T[k].at) || null;
    const g = [0.12 + R() * 0.76, 0.12 + R() * 0.7], p0 = [0.5, 0.9], tol = (n < 10 ? 17 : Math.max(13, 16 - n * 0.03)) * RAD;
    if (Math.hypot(g[0] - p0[0], g[1] - p0[1]) < 0.32 && !force) return null;
    // この面に出す種類を2〜4つにしぼる（面ごとに味がちがうように）
    const pool = []; if (n <= 2) pool.push('yoko'); else { if (fresh) pool.push(fresh); const rest = names.filter((k) => k !== fresh), m = Math.min(names.length, 2 + Math.floor(R() * 2) + (n > 60 ? 1 : 0)); while (pool.length < m && rest.length) pool.push(rest.splice(Math.floor(R() * rest.length), 1)[0]); }
    const plan = n > 20 ? cast(n, num, names, fresh, seat, g, R) : null, lim = { kima: n > 120 ? 2 : 1, hazu: 2, tsure: 3, uzu: 2, wa: 2 }, used = {}, ms = [], speed = 0.6 + Math.min(n > 20 ? 0.26 : 0.42, n * 0.005) - (crowd(n) ? 0.06 : 0);
    const sway = R() * 6, off = Math.hypot(g[0] - MID[0], g[1] - MID[1]);
    seat.forEach((s, i) => {
      let t = plan ? plan[i] : i < pool.length ? pool[i] : pool[Math.floor(R() * pool.length)]; if (!plan && ((used[t] || 0) >= (lim[t] || 99) || (t === 'tsure' && !ms.some((q) => q.t !== 'tsure' && q.t !== 'kima' && q.t !== 'hazu')))) t = names.length > 2 ? ['yoko', 'tate', 'naname'][Math.floor(R() * 3)] : names[Math.floor(R() * names.length)];
      if (t === 'naname' && n < 6) t = 'tate'; if (t === 'hazu' && Math.hypot(s.x - g[0], s.y - g[1]) < 0.36) t = 'yoko'; used[t] = (used[t] || 0) + 1;
      const m = { t, ...s, to: 0, k: speed * (0.7 + R() * 0.6) * (s.big ? 1.25 : 1) * (R() < 0.5 ? -1 : 1), a: 0, c: null, w: 0 };
      if (t === 'yoko') m.a = 0; else if (t === 'tate') m.a = 90; else m.a = Math.floor(R() * 12) * 30 + 15;
      if (t === 'uzu') { m.c = MID; m.k = (off > 0.4 && R() < 0.5 ? 3 : 2) * (R() < 0.5 ? -1 : 1); } if (t === 'wa') m.c = MID; if (t === 'kima') m.w = sway;
      if (t === 'tsure') { const o = ms.map((q, j) => j).filter((j) => BASE.includes(ms[j].t)); if (!o.length) { m.t = 'naname'; } else { m.on = o[Math.floor(R() * o.length)]; m.k *= 0.55; } }
      ms.push(m);
    });
    if (off < 0.3 && ms.some((m) => m.c) && !force) return null;   // まん中に近いと、少しの動きで大きく回って合わせにくい
    // 向く方向の札
    if (n >= ARROW_AT && (n < ARROW_AT + 3 || R() < 0.3)) { const q = 1 + Math.floor(R() * Math.max(1, num / 2 - 0.5)); for (let i = 0; i < q; i++) ms[Math.floor(R() * num)].to = [90, -90, 180][Math.floor(R() * 3)] * RAD; }
    // 答えが「線」にならないよう、回り方の向きがちがうモアイを混ぜる
    if (n >= 3 && num > 1) { const v = ms.map((m) => grad(m, ms, g)); let ok = false; for (const a of v) for (const b of v) if (Math.abs(a[0] * b[1] - a[1] * b[0]) > 0.25 * Math.hypot(...a) * Math.hypot(...b)) ok = true; if (!ok && !force) return null; }
    const S = { n, seed, g, p0, tol, ms, big, place: Math.floor((n - 1) / 10) % PLACES.length, fresh: fresh && n === T[fresh].at ? fresh : null, arrow: ms.some((m) => m.to) };
    if (!force) { for (let i = 0; i < 12; i++) { const q = i * TAU / 12, z = i % 2 ? 0.05 : 0; if (solved(S, [p0[0] + Math.cos(q) * z, p0[1] + Math.sin(q) * z], 0)) return null; } }
    return S;
  }
  const lin = (m, p, g) => m.k * ((p[0] - g[0]) * Math.cos(m.a * RAD) + (p[1] - g[1]) * Math.sin(m.a * RAD));
  function turn(m, ms, p, g) {   // 目あての向きから、何回転ずれているか
    if (m.t === 'uzu') return m.k * wrap(Math.atan2(p[1] - m.c[1], p[0] - m.c[0]) - Math.atan2(g[1] - m.c[1], g[0] - m.c[0])) / TAU;
    if (m.t === 'wa') return m.k * 1.25 * (Math.hypot(p[0] - m.c[0], p[1] - m.c[1]) - Math.hypot(g[0] - m.c[0], g[1] - m.c[1]));
    if (m.t === 'tsure') return turn(ms[m.on], ms, p, g) + lin(m, p, g); return lin(m, p, g);
  }
  function grad(m, ms, g) { const e = 0.002, f = (x, y) => turn(m, ms, [x, y], g); return [(f(g[0] + e, g[1]) - f(g[0] - e, g[1])) / (2 * e), (f(g[0], g[1] + e) - f(g[0], g[1] - e)) / (2 * e)]; }
  const STEP = 40 * RAD, NEAR = 0.24;
  // モアイ i の「行きたい向き」（ラジアン。0=正面、プラス=画面の右）
  function want(S, i, p, t) {
    const m = S.ms[i]; let a = turn(m, S.ms, p, S.g) * TAU; if (m.t === 'kaku') a = Math.round(a / STEP) * STEP;
    if (m.t === 'hazu') { const d = Math.hypot(p[0] - m.x, p[1] - m.y); a += Math.PI * Math.max(0, Math.min(1, (NEAR + 0.05 - d) / 0.05)); }
    if (m.t === 'kima') a += Math.sin(t * 1.9 + m.w) * 22 * RAD; return a + m.to;
  }
  const hit = (S, i, a) => Math.abs(wrap(a - S.ms[i].to)) <= S.tol;
  const solved = (S, p, t) => S.ms.every((m, i) => hit(S, i, want(S, i, p, t)));
  // 遊んでいる最中のようす。st.a=いま見えている向き、st.ok=目あてを向いているか
  const begin = (S) => { const st = { p: [...S.p0], t: 0, a: [], ok: [], hold: 0, clear: false }; S.ms.forEach((m, i) => { st.a[i] = want(S, i, st.p, 0); st.ok[i] = hit(S, i, st.a[i]); }); return st; };
  function step(S, st, dt) {
    st.t += dt; let all = true;
    S.ms.forEach((m, i) => {
      const w = want(S, i, st.p, st.t), d = wrap(w - st.a[i]); if (m.t === 'omoi') st.a[i] += Math.sign(d) * Math.min(Math.abs(d), dt * 3.4); else st.a[i] += d * (1 - Math.exp(-dt * (m.t === 'kaku' ? 26 : 34)));
      st.ok[i] = hit(S, i, m.t === 'omoi' ? st.a[i] : w); if (!st.ok[i]) all = false;
    });
    st.hold = all ? st.hold + dt : 0; if (st.hold > 0.13) st.clear = true; return st.clear;
  }
  // 星の数のめやす（秒）
  const par = (S) => { const c = S.ms.length; return [Math.round(9 + c * 2.2), Math.round(22 + c * 4)]; };
  const stars = (S, sec, hint) => { const [a, b] = par(S); return hint ? 1 : sec <= a ? 3 : sec <= b ? 2 : 1; };
  // れんぞく：k 体目の面。だんだんむずかしく、もらえる時間はへっていくので、必ずいつか終わる
  const RUN = { first: 30, level: (k) => Math.min(260, 3 + Math.floor(k * 1.7 + k * k * 0.08)), bonus: (k) => Math.max(1.2, 11 * Math.pow(0.94, k)) };
  root.Moai = { T, ARROW_AT, PLACES, make, seats, count, crowd, want, hit, solved, begin, step, par, stars, wrap, turn, RUN, NEAR, TAU, RAD };
  if (typeof module !== 'undefined') module.exports = root.Moai;
})(typeof window === 'undefined' ? globalThis : window);
