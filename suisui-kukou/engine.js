// すいすい空港：しくみ（空港づくり・飛行機の動き・着陸・ぶつかり）。画面なしでも動く
// 広さは 横360 × たて vh。線は点の列で、飛行機はその上をたどる
(function (root) {
  'use strict';
  const VW = 360, TAU = Math.PI * 2, hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  // おりる所：A=長い滑走路 B=草の滑走路 H=ヘリポート W=水の上
  const RW = { A: { n: '長い滑走路', l: 112, w: 25 }, B: { n: '草の滑走路', l: 82, w: 22 }, H: { n: 'ヘリポート', l: 0, w: 42 }, W: { n: '水の滑走路', l: 96, w: 26 } };
  // 飛行機。to=おりる所 v=速さ r=ぶつかる大きさ at=はじめて出るステージ
  const K = {
    puro: { n: 'プロペラ機', to: 'B', v: 23, r: 10, at: 1, d: 'ゆっくり飛びます。黄色い、草の滑走路におろします。' },
    ryokaku: { n: '旅客機', to: 'A', v: 30, r: 12, at: 2, d: '赤い、長い滑走路におろします。' },
    heri: { n: 'ヘリコプター', to: 'H', v: 20, r: 10, at: 4, d: '青いヘリポートに、どの向きからでもおりられます。線が終わると、その場で少し待ちます。' },
    jetto: { n: 'ジェット機', to: 'A', v: 47, r: 10, at: 8, d: 'とても速い飛行機です。赤い滑走路におろします。ほかの飛行機に追いつかないように、気をつけましょう。' },
    nakayoshi: { n: 'なかよし2機', to: 'B', v: 25, r: 9, at: 14, d: '前の飛行機に線を引くと、後ろの1機もついて来ます。長い列になるので、横切るときに気をつけましょう。' },
    suijou: { n: '水上機', to: 'W', v: 26, r: 10, at: 21, d: '緑色の、水の滑走路におろします。' },
    janbo: { n: 'ジャンボ機', to: 'A', v: 24, r: 17, at: 37, d: '大きな飛行機です。おりたあと、しばらく滑走路がふさがります。' },
    yuubin: { n: 'ゆうびん機', to: 'B', v: 27, r: 10, at: 45, d: '手紙の印の上を通ってから、黄色い滑走路におろします。' },
    shuppatsu: { n: '出発する飛行機', to: 'G', v: 30, r: 12, at: 61, d: '空港で待っています。画面のはしの、緑の矢印まで線を引いて、送り出しましょう。' }
  };
  // しかけ
  const F = {
    tori: { n: 'わたり鳥', at: 7, d: '鳥の列が通ります。鳥には線が引けません。飛行機がぶつからないように、よけましょう。' },
    kaze: { n: '風向き', at: 11, d: 'ときどき風が変わって、滑走路に入る向きが、反対になります。矢印が光っているほうから入りましょう。' },
    hitsuji: { n: 'ひつじの散歩', at: 17, d: 'ひつじが滑走路を横切っている間は、おりられません。飛行機は、少し遠回りさせましょう。' },
    fune: { n: '動く船', at: 24, d: '船の上の滑走路です。ゆっくり動いていますが、線をつなげば、飛行機がひとりでに追いかけます。' },
    kikyu: { n: '気球', at: 28, d: 'ふわふわと、ゆっくり横切ります。線は引けないので、よけましょう。' },
    yama: { n: '高い山', at: 31, d: '山の上は飛べません。線は、山をよけて引かれます。' },
    kumo: { n: '雲', at: 34, d: '雲に入ると、飛行機が見えにくくなります。' },
    isogi: { n: 'いそぎの飛行機', at: 41, d: '丸い目もりがなくなる前に、おろしてください。間に合わないと、ハートが1つへります。' },
    uzu: { n: 'うずまき風', at: 51, d: '入ると、線が消えて、飛行機の向きが変わってしまいます。よけて線を引きましょう。' },
    mawaru: { n: '回る滑走路', at: 71, d: '滑走路が、ゆっくり回っています。線をつなげば、飛行機がひとりでに入り口へ向かいます。' }
  };
  // 場所。base：sea=海の上の島 land=陸 space=宇宙。mark=その場所でよく出るしかけ
  const PLACES = [
    { id: 'shima', n: 'みなみの島', base: 'sea', mark: 'tori' }, { id: 'maki', n: 'ひろい牧場', base: 'land', mark: 'kaze' }, { id: 'minato', n: 'みなと町', base: 'sea', mark: 'fune' }, { id: 'yuki', n: '雪の山', base: 'land', mark: 'yama' },
    { id: 'yoru', n: '夜の都会', base: 'land', mark: 'isogi' }, { id: 'sabaku', n: 'さばくの町', base: 'land', mark: 'uzu' }, { id: 'arashi', n: 'あらしの海', base: 'sea', mark: 'kumo' }, { id: 'uchu', n: '宇宙ステーション', base: 'space', mark: 'mawaru' }
  ];
  const NOSPACE = ['kaze', 'hitsuji', 'fune', 'kikyu', 'yama', 'kumo'];   // 宇宙には出さない（鳥は、いん石になる）
  const PER = 10, placeOf = (n) => Math.floor((n - 1) / PER) % PLACES.length;
  // 管制官（なかま）。at=星の数
  const HELP = {
    inu: { n: 'いぬ', at: 0, d: '「とまれ」が、1回多く使えます。' }, usagi: { n: 'うさぎ', at: 10, d: '滑走路の入り口が広くなり、線をつなぎやすくなります。' }, zou: { n: 'ぞう', at: 24, d: 'ハートが1つ多くなります。' }, fukuro: { n: 'ふくろう', at: 42, d: '次に来る飛行機が、早く分かります。' },
    kame: { n: 'かめ', at: 64, d: '飛行機が、少しゆっくりになります。' }, risu: { n: 'りす', at: 90, d: '飛行機どうしが、近くまで寄ってもぶつかりません。' }, kitsune: { n: 'きつね', at: 120, d: '「いそぎ」の時間が、1.6倍になります。' }, pengin: { n: 'ペンギン', at: 155, d: '鳥・気球・うずまき風が、半分になります。' }
  };
  // どこまでも：12機おろすごとに、1つえらぶ
  const POW = {
    heart: { n: 'ハート +1', m: 3, d: 'ハートが1つふえます。' }, wide: { n: '広い入り口', m: 2, d: '線を、滑走路につなぎやすくなります。' }, calm: { n: 'のんびり飛行', m: 3, d: 'すべての飛行機が、少しゆっくりになります。' }, slim: { n: 'すれちがい上手', m: 2, d: '近くまで寄っても、ぶつかりにくくなります。' },
    stop: { n: '「とまれ」+2', m: 9, d: '「とまれ」が、2回多く使えます。' }, more: { n: '滑走路をふやす', m: 2, d: '新しい滑走路が、1本できます。' }, radar: { n: '遠くまで見える', m: 1, d: '次に来る飛行機が、早く分かります。' }, bird: { n: '鳥よけ', m: 1, d: '鳥と気球が、来なくなります。' }
  };

  // ---------- 空港づくり ----------
  // ステージ n の設計図
  function spec(n) {
    const R = rng(n * 131 + 7), p = PLACES[placeOf(n)], sea = p.base === 'sea', ks = Object.keys(K).filter((k) => K[k].at <= n), fs = Object.keys(F).filter((k) => F[k].at <= n), nk = ks.find((k) => n - K[k].at < 3), nf = fs.find((k) => n - F[k].at < 3);
    const max = n < 4 ? 2 : n < 14 ? 3 : n < 30 ? 4 : n < 60 ? 5 : 6, kinds = nk ? [nk] : [], rest = ks.filter((k) => k !== nk && !(k === 'puro' && n > 24 && R() < 0.4)); while (kinds.length < max && rest.length) kinds.push(rest.splice(Math.floor(R() * rest.length), 1)[0]);
    const lands = new Set(kinds.map((k) => K[k].to).filter((k) => k !== 'G')); if (!lands.size) { kinds.push('ryokaku'); lands.add('A'); } const f = [];
    const can = (k) => fs.includes(k) && !(p.base === 'space' && NOSPACE.includes(k)) && !f.includes(k) && !(k === 'fune' && (!sea || !lands.has('A'))) && !(k === 'mawaru' && (p.base === 'sea' || !lands.has('A') && !lands.has('B'))) && !(k === 'hitsuji' && (sea || p.base === 'space' || !lands.has('B'))) && !(k === 'kaze' && !lands.has('A') && !lands.has('B')) && !(k === 'mawaru' && f.includes('kaze')) && !(k === 'kaze' && f.includes('mawaru')) && !(k === 'yama' && (sea || lands.size > 3));
    if (nf === 'fune' && !lands.has('A') && sea) { kinds[kinds.length - 1] = 'ryokaku'; lands.add('A'); } if (nf === 'mawaru' && !lands.has('A')) { kinds.push('ryokaku'); lands.add('A'); } if (nf === 'hitsuji' && !lands.has('B')) { kinds.push('puro'); lands.add('B'); }
    if (nf && can(nf)) f.push(nf); if (can(p.mark) && f.length < 3 && R() < 0.75) f.push(p.mark); const mf = n < 7 ? 0 : n < 24 ? 1 : n < 50 ? 2 : 3, q = fs.filter(can); while (f.length < mf && q.length) { const k = q.splice(Math.floor(R() * q.length), 1)[0]; if (can(k)) f.push(k); }
    const wave = [0, 0, 1, 0, 1, 1, 0, 1, 2, 2][(n - 1) % PER], e = Math.min(1, n / 90);
    return { n, place: placeOf(n), kinds, f, need: Math.min(24, 5 + Math.floor(n * 0.3) + wave), iv: Math.max(3.5, 7.6 - n * 0.09 - wave * 0.2) + (n > 45 ? 0 : 0), cap: Math.min(8, 2 + Math.floor(n / 7) + (wave > 1 ? 1 : 0)), sp: 0.9 + e * 0.16, fresh: { k: nk && n === K[nk].at ? nk : null, f: nf && n === F[nf].at ? nf : null } };
  }
  // どこまでも。t=おろした数がふえるほど、どこまでもむずかしくなる（いつか必ず終わる）
  function specRun(place, reach, seed) {
    const R = rng(seed), p = PLACES[place], sea = p.base === 'sea', n = Math.max(6, reach), all = Object.keys(K).filter((k) => K[k].at <= n && k !== 'puro' && k !== 'ryokaku'), kinds = ['puro', 'ryokaku']; while (kinds.length < 6 && all.length) kinds.push(all.splice(Math.floor(R() * all.length), 1)[0]);
    const f = [], fs = Object.keys(F).filter((k) => F[k].at <= n && !(k === 'fune' && !sea) && !(k === 'mawaru' && sea) && !(k === 'hitsuji' && p.base !== 'land') && !(p.base === 'space' && NOSPACE.includes(k)) && !(k === 'yama' && sea)); if (fs.includes(p.mark)) f.push(p.mark); while (f.length < 3 && fs.length) { const k = fs.splice(Math.floor(R() * fs.length), 1)[0]; if (!f.includes(k) && !(k === 'mawaru' && f.includes('kaze')) && !(k === 'kaze' && f.includes('mawaru'))) f.push(k); }
    return { n, place, kinds, f, need: 1e9, iv: 6.6, cap: 4, sp: 0.95, run: true, fresh: {} };
  }
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, u = cl(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return hyp(ax + dx * u - px, ay + dy * u - py); };
  const ends = (r) => { const c = Math.cos(r.a) * r.l / 2, s = Math.sin(r.a) * r.l / 2; return [[r.x - c, r.y - s], [r.x + c, r.y + s]]; };
  const gap = (p, q) => { const a = ends(p), b = ends(q); return Math.min(...a.map((e) => segD(...e, ...b[0], ...b[1])), ...b.map((e) => segD(...e, ...a[0], ...a[1])), segD(p.x, p.y, ...b[0], ...b[1]), segD(q.x, q.y, ...a[0], ...a[1])); };
  const crossing = (p, q) => { const [a, b] = ends(p), [c, d] = ends(q), o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  function put(G, k, R, o) {   // 滑走路を1本、ほかとぶつからない所に置く
    const m = o && o.mv ? 74 : 40;
    for (let t = 0; t < 500; t++) {
      const z = t < 300 ? 1 : 0.86, r = { k, l: RW[k].l * z, w: RW[k].w, a: k === 'H' ? 0 : Math.floor(R() * 12) * TAU / 12 + (R() - 0.5) * 0.2, side: 0, busy: 0, shut: 0, ...o }; if (r.mv) r.a = R() < 0.5 ? 0 : Math.PI; r.x = m + R() * (VW - m * 2); r.y = 62 + R() * (G.vh - 118); r.x0 = r.x; r.a0 = r.a;
      const e = ends(r), ed = r.spin ? r.l / 2 + 36 : 0; if (e.some(([x, y]) => x < 36 || x > VW - 36 || y < 44 || y > G.vh - 36) || ed && (r.x < ed || r.x > VW - ed || r.y < ed || r.y > G.vh - ed)) continue; const far = (t < 200 ? 58 : t < 350 ? 48 : 38) + (r.mv ? 14 : 0) + (r.spin ? 34 : 0);
      if (G.rw.some((q) => gap(r, q) < far + (q.mv ? 14 : 0) + (q.spin ? 34 : 0) || crossing(r, q)) || G.hills.some((h) => segD(h.x, h.y, ...e[0], ...e[1]) < h.r + 40)) continue; if (r.mv && G.rw.some((q) => Math.abs(q.y - r.y) < 60 && Math.abs(q.x - r.x) < 130)) continue; G.rw.push(r); return r;
    } return null;
  }
  function layout(G, R) {
    const S = G.S, has = (k) => S.f.includes(k), L = [...new Set(S.kinds.map((k) => K[k].to))].filter((k) => k !== 'G').sort((a, b) => 'AWBH'.indexOf(a) - 'AWBH'.indexOf(b));
    for (let z = 0; z < 40; z++) {
      G.rw = []; G.hills = []; let ok = true;
      L.forEach((k, i) => { const o = k === 'A' && has('fune') ? { mv: { ax: 34, sp: 0.21 } } : (k === 'A' || k === 'B' && !L.includes('A')) && has('mawaru') ? { spin: 0.13 * (R() < 0.5 ? -1 : 1), l: 84 } : null; if (!put(G, k, R, o)) ok = false; });
      if (has('yama')) for (let i = 0, c = 0; i < 80 && c < (S.n > 60 ? 2 : 1); i++) { const h = { x: 60 + R() * (VW - 120), y: 80 + R() * (G.vh - 160), r: 32 + R() * 10 }; if (G.rw.some((r) => segD(h.x, h.y, ...ends(r)[0], ...ends(r)[1]) < h.r + (i < 50 ? 44 : 34)) || G.hills.some((q) => hyp(q.x - h.x, q.y - h.y) < 120)) continue; G.hills.push(h); c++; }
      if (ok) break;
    }
    const spot = (d, m) => { let b = null, bs = -1; for (let t = 0; t < 60; t++) { const x = m + R() * (VW - m * 2), y = m + R() * (G.vh - m * 2), s = Math.min(...G.rw.map((r) => segD(x, y, ...ends(r)[0], ...ends(r)[1])), ...G.hills.map((h) => hyp(h.x - x, h.y - y) - h.r)); if (s > bs) { bs = s; b = [x, y]; } if (s > d) return [x, y]; } return b; };
    if (S.kinds.includes('yuubin')) G.post = spot(62, 60); if (S.kinds.includes('shuppatsu')) { G.apron = spot(48, 90); const s = R() < 0.5; G.gate = s ? [R() < 0.5 ? 0 : VW, 90 + R() * (G.vh - 180)] : [80 + R() * (VW - 160), R() < 0.5 ? 0 : G.vh]; }
    if (has('uzu')) for (let i = 0; i < (S.n > 90 ? 2 : 1); i++) { const a = R() * TAU; G.uzu.push({ x: 60 + R() * 240, y: 80 + R() * (G.vh - 160), a, v: 11, r: 30 }); } if (has('kumo')) for (let i = 0; i < (S.place === 6 ? 4 : 3); i++) G.kumo.push({ x: R() * VW, y: 40 + R() * (G.vh - 80), v: 5 + R() * 5, r: 46 + R() * 22, s: i });
  }
  function newGame(o) {
    const S = o.run ? specRun(o.place, o.reach, o.seed) : spec(o.n), h = o.help || 'inu', seed = o.seed || S.n * 97 + 11, G = { S, seed, vh: Math.round(cl(o.vh || 640, 400, 760)), help: h, run: !!o.run, t: 0, planes: [], inc: [], birds: [], rw: [], hills: [], uzu: [], kumo: [], post: null, apron: null, gate: null, landed: 0, sent: 0, max: 3 + (h === 'zou' ? 1 : 0), over: null, stop: 0, stops: 1 + (h === 'inu' ? 1 : 0), id: 1, next: 0.4, bag: [], bt: 14, wind: 22, turn: 0, sheep: 13, pow: {}, combo: 0, ct: 0, count: {}, hits: 0, wt: 0 };
    G.hearts = G.max; G.R = rng(seed * 7 + 1 + (o.tr || 0) * 1009); layout(G, rng(seed * 13 + 5)); return G;
  }
  const lv = (G, k) => G.pow[k] || 0;
  const slow = (G) => (G.help === 'kame' ? 0.9 : 1) * Math.pow(0.93, lv(G, 'calm')), slim = (G) => (G.help === 'risu' ? 0.82 : 1) * Math.pow(0.87, lv(G, 'slim')), wide = (G) => 25 + (G.help === 'usagi' ? 10 : 0) + lv(G, 'wide') * 9;
  const rOf = (G, p) => K[p.k].r * slim(G), vOf = (G, p) => (p.k === 'puro' && p.pair ? 25 : K[p.k].v) * G.S.sp * slow(G) * (G.run ? 1 + Math.min(0.25, G.landed * 0.002) : 1);
  // 滑走路の入り口。side=どちらのはしから入るか
  function entry(r, side) { if (r.k === 'H') return [r.x, r.y]; const e = ends(r); return side ? e[1] : e[0]; }

  // ---------- 線を引く ----------
  const canDraw = (p) => (p.st === 'fly' || p.st === 'wait') && !p.lead;
  function grab(G, x, y) { let b = null, bd = 34; for (const p of G.planes) { if (p.st !== 'fly' && p.st !== 'wait') continue; const d = hyp(p.x - x, p.y - y) - (p.st === 'fly' && !p.goal ? 4 : 0); if (d < bd) { bd = d; b = p; } } if (b && b.lead) b = G.planes.find((q) => q.id === b.lead) || b; return b && canDraw(b) ? b : null; }
  function startLine(G, p) { p.path = []; p.goal = null; p.hover = 0; p.draw = true; p.lx = p.x; p.ly = p.y; }
  function addPoint(G, p, x, y) {   // 指の場所まで線をのばす。滑走路につながったら 'snap'
    if (!p.draw || p.st === 'land' || p.st === 'gone') return null; x = cl(x, 6, VW - 6); y = cl(y, 6, G.vh - 6);
    for (const h of G.hills) { const d = hyp(x - h.x, y - h.y), m = h.r + 13; if (d < m) { const a = d ? Math.atan2(y - h.y, x - h.x) : 0; x = h.x + Math.cos(a) * m; y = h.y + Math.sin(a) * m; } }
    const last = p.path.length ? p.path[p.path.length - 1] : [p.x, p.y], d = hyp(x - last[0], y - last[1]); if (d >= 6) { const c = Math.ceil(d / 9); for (let i = 1; i <= c; i++) { const q = [last[0] + (x - last[0]) * i / c, last[1] + (y - last[1]) * i / c]; for (const h of G.hills) { const e = hyp(q[0] - h.x, q[1] - h.y), m = h.r + 12.5; if (e < m) { q[0] = h.x + (q[0] - h.x) / e * m; q[1] = h.y + (q[1] - h.y) / e * m; } } p.path.push(q); } round(p.path, c); }
    const g = goalAt(G, p, x, y); if (!g) return null; p.goal = g; p.draw = false; const e = aim(G, g); while (p.path.length && hyp(p.path[p.path.length - 1][0] - e[0], p.path[p.path.length - 1][1] - e[1]) < 13) p.path.pop(); return 'snap';
  }
  function round(L, c) { for (let i = Math.max(1, L.length - c - 4); i < L.length - 1; i++) { L[i][0] += ((L[i - 1][0] + L[i + 1][0]) / 2 - L[i][0]) * 0.5; L[i][1] += ((L[i - 1][1] + L[i + 1][1]) / 2 - L[i][1]) * 0.5; } }   // かくかくした線を、なめらかにする
  const posted = (G, p) => p.k !== 'yuubin' || p.got || p.path.some((q) => hyp(q[0] - G.post[0], q[1] - G.post[1]) < 21);
  function goalAt(G, p, x, y) {
    const to = K[p.k].to, w = wide(G); if (to === 'G') return hyp(G.gate[0] - x, G.gate[1] - y) < w + 9 ? { gate: 1 } : null; if (!posted(G, p)) return null;
    let b = null, bd = 1e9; G.rw.forEach((r, i) => { if (r.k !== to) return; const e = entry(r, r.side), d = hyp(e[0] - x, e[1] - y); if (d < (r.k === 'H' ? w + 3 : w) && d < bd) { bd = d; b = { r: i, side: r.side }; } }); return b;
  }
  const aim = (G, g) => (g.gate ? G.gate : entry(G.rw[g.r], g.side));
  function endLine(G, p) { p.draw = false; if (p.path.length > 1) { const a = p.path[p.path.length - 2], b = p.path[p.path.length - 1]; p.out = Math.atan2(b[1] - a[1], b[0] - a[0]); } }

  // ---------- 1こま進める ----------
  function spawnOne(G) {
    if (!G.bag.length) { G.bag = G.S.kinds.slice(); if (!G.run && G.S.fresh.k) G.bag.push(G.S.fresh.k); for (let i = G.bag.length - 1; i > 0; i--) { const j = Math.floor(G.R() * (i + 1)); [G.bag[i], G.bag[j]] = [G.bag[j], G.bag[i]]; } if (!G.run && G.S.fresh.k && !G.sent) { G.bag.splice(G.bag.lastIndexOf(G.S.fresh.k), 1); G.bag.push(G.S.fresh.k); } }
    let k = G.bag.pop(); if (k === 'shuppatsu') { if (G.planes.some((p) => p.st === 'wait')) k = G.S.kinds.find((q) => q !== 'shuppatsu'); else { G.planes.push({ id: G.id++, k, x: G.apron[0], y: G.apron[1], a: Math.atan2(G.gate[1] - G.apron[1], G.gate[0] - G.apron[0]), path: [], goal: null, st: 'wait', t: 0 }); G.sent++; return; } }
    const T = 2.2 + (G.help === 'fukuro' ? 1.6 : 0) + lv(G, 'radar') * 1.6; let b = null, bs = -1;
    for (let i = 0; i < 24; i++) { const per = (VW + G.vh) * 2, u = G.R() * per; let x, y; if (u < VW) { x = u; y = 0; } else if (u < VW + G.vh) { x = VW; y = u - VW; } else if (u < VW * 2 + G.vh) { x = u - VW - G.vh; y = G.vh; } else { x = 0; y = u - VW * 2 - G.vh; } if ((x > 0 && x < VW && (x < 46 || x > VW - 46)) || (y > 0 && y < G.vh && (y < 46 || y > G.vh - 46))) continue;
      const s = Math.min(150, ...G.planes.map((p) => hyp(p.x - x, p.y - y)), ...G.inc.map((p) => hyp(p.x - x, p.y - y)), ...G.rw.map((r) => 40 + hyp(entry(r, r.side)[0] - x, entry(r, r.side)[1] - y)), ...G.hills.map((h) => 20 + hyp(h.x - x, h.y - y) - h.r), G.gate ? hyp(G.gate[0] - x, G.gate[1] - y) + 30 : 999); if (s > bs) { bs = s; b = [x, y]; } }
    if (!b) return; const a = Math.atan2(G.vh / 2 + (G.R() - 0.5) * G.vh * 0.5 - b[1], VW / 2 + (G.R() - 0.5) * 170 - b[0]), fuel = G.S.f.includes('isogi') && G.R() < 0.3 && k !== 'janbo' && k !== 'nakayoshi' ? 1 : 0; G.inc.push({ k, x: b[0], y: b[1], a, t: T, T, fuel }); G.sent += k === 'nakayoshi' ? 2 : 1;
  }
  function enter(G, q) {
    const c = Math.cos(q.a), s = Math.sin(q.a), mk = (o) => { const p = { id: G.id++, k: q.k, x: q.x - c * 22, y: q.y - s * 22, a: q.a, path: [], goal: null, st: 'fly', t: 0, out: q.a, ...o }; G.planes.push(p); return p; }, p = mk({}); if (q.fuel) p.fuel = p.full = (q.k === 'yuubin' ? 38 : q.k === 'heri' || q.k === 'puro' ? 31 : 27) * (G.help === 'kitsune' ? 1.6 : 1);
    if (q.k === 'nakayoshi') { p.pair = 1; mk({ x: q.x - c * 52, y: q.y - s * 52, lead: p.id, pair: 1, path: [[p.x, p.y]] }); }
  }
  const inside = (G, p) => p.x > 4 && p.x < VW - 4 && p.y > 4 && p.y < G.vh - 4;
  function walk(G, p, d, ev) {   // 線にそって d だけ進む
    let n = 0; while (d > 0 && n++ < 40) {
      const g = p.path.length ? p.path[0] : p.goal ? aim(G, p.goal) : null; if (!g) { if (p.k === 'heri' && p.st === 'fly' && p.hover !== undefined && p.hover < 6 && p.hover >= 0 && p.drawn) { p.hover += d / 20; return; } p.x += Math.cos(p.a) * d; p.y += Math.sin(p.a) * d; return; }
      const dx = g[0] - p.x, dy = g[1] - p.y, l = hyp(dx, dy); if (l > 0.5) p.a = Math.atan2(dy, dx); if (l > d) { p.x += dx / l * d; p.y += dy / l * d; return; } p.x = g[0]; p.y = g[1]; d -= l;
      if (p.path.length) { p.path.shift(); p.drawn = true; } else { touch(G, p, ev); return; }
    }
  }
  function done(G, p, ev, k) { G.landed++; G.count[p.k] = (G.count[p.k] || 0) + 1; G.combo = G.ct > 0 ? G.combo + 1 : 1; G.ct = 4.5; ev.push({ t: k, p, n: G.combo }); }
  function touch(G, p, ev) {
    if (p.goal.gate) { p.st = 'gone'; done(G, p, ev, 'out'); return; } const r = G.rw[p.goal.r]; if (r.shut > 0 || r.busy > 0) { p.goal = null; ev.push({ t: 'again', p, why: r.busy > 0 ? 'busy' : 'sheep' }); return; }
    p.st = 'land'; p.lt = 0; p.ld = p.goal; if (p.k === 'janbo') r.busy = 4.2; done(G, p, ev, 'land'); const f = G.planes.find((q) => q.lead === p.id); if (f) { f.goal = p.goal; f.lead = 0; }
  }
  function lose(G, ev, o) { G.hits++; if (G.hearts > 0) G.hearts--; ev.push(o); if (G.hearts <= 0 && !G.over) { G.over = 'lose'; ev.push({ t: 'over' }); } }
  // 何秒後にどこにいるか（近づきすぎの知らせに使う）
  function ahead(G, p, s) { let d = vOf(G, p) * s, x = p.x, y = p.y; if (p.hover > 0 && !p.path.length) return [x, y]; for (let i = 0; i <= p.path.length; i++) { const g = i < p.path.length ? p.path[i] : p.goal ? aim(G, p.goal) : null; if (!g) break; const l = hyp(g[0] - x, g[1] - y); if (l > d) return [x + (g[0] - x) / l * d, y + (g[1] - y) / l * d]; d -= l; x = g[0]; y = g[1]; if (i === p.path.length) return null; } const a = p.path.length > 1 ? Math.atan2(p.path[p.path.length - 1][1] - p.path[p.path.length - 2][1], p.path[p.path.length - 1][0] - p.path[p.path.length - 2][0]) : p.a; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }
  const mates = (p, q) => p.lead === q.id || q.lead === p.id;
  function warn(G) {
    const L = G.planes.filter((p) => p.st === 'fly' && inside(G, p)), A = L.map((p) => [0, 0.5, 1, 1.5, 2].map((s) => ahead(G, p, s))); L.forEach((p) => { p.near = 0; });
    for (let i = 0; i < L.length; i++) { for (let j = i + 1; j < L.length; j++) { if (mates(L[i], L[j])) continue; const m = rOf(G, L[i]) + rOf(G, L[j]) + 5; for (let k = 0; k < 5; k++) { const a = A[i][k], b = A[j][k]; if (!a || !b) break; if (hyp(a[0] - b[0], a[1] - b[1]) < m) { L[i].near = L[j].near = 1; break; } } }
      for (const b of G.birds) for (let k = 0; k < 5; k++) { const a = A[i][k], s = k * 0.5; if (!a) break; if (hyp(a[0] - b.x - b.vx * s, a[1] - b.y - b.vy * s) < rOf(G, L[i]) + b.r + 4) { L[i].near = 1; break; } } }
  }
  function step(G, dt) {
    const ev = []; if (G.over) return ev; G.t += dt; const S = G.S, has = (k) => S.f.includes(k), still = G.stop > 0; if (still) G.stop = Math.max(0, G.stop - dt); G.ct -= dt; if (!still) for (const r of G.rw) {
      if (r.busy > 0) r.busy -= dt; if (r.shut > 0) { r.shut -= dt; if (r.shut <= 0) ev.push({ t: 'open' }); } if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) r.shut = 7; } if (r.mv) r.x = r.x0 + Math.sin(G.t * r.mv.sp + r.y) * r.mv.ax; if (r.spin) r.a += r.spin * dt;
    }
    if (still) { for (const p of G.planes) if (p.st === 'land') land(G, p, dt); G.planes = G.planes.filter((p) => p.st !== 'gone'); return ev; }
    // 来る飛行機
    const act = G.planes.filter((p) => p.st !== 'land').length + G.inc.length, L = G.landed, iv = G.run ? 6.4 * Math.pow(0.984, L) + 0.55 : S.iv, cap = G.run ? 4 + L / 11 : S.cap; G.next -= dt * (act === 0 ? 3 : 1);
    if (G.next <= 0 && act < cap && (G.run || G.landed + act < S.need)) { spawnOne(G); G.next = iv * (0.75 + G.R() * 0.5); } for (const q of G.inc) if ((q.t -= dt) <= 0) enter(G, q); G.inc = G.inc.filter((q) => q.t > 0);
    // しかけ
    if (has('kaze') && (G.wind -= dt) <= 0) { if (!G.turn) { G.turn = 1; G.wind = 4; ev.push({ t: 'windSoon' }); } else { G.turn = 0; G.wind = 24; for (const r of G.rw) if (r.k !== 'H') r.side ^= 1; ev.push({ t: 'wind' }); } }
    if (has('hitsuji') && (G.sheep -= dt) <= 0) { const r = G.rw.find((q) => q.k === 'B'); G.sheep = 26; if (r && !(r.shut > 0)) { r.wait = 3.5; ev.push({ t: 'sheep' }); } }
    const bk = ['tori', 'kikyu'].filter(has); if (bk.length && !lv(G, 'bird') && (G.bt -= dt) <= 0) { G.bt = (G.help === 'pengin' ? 34 : 17) + G.R() * 6; const k = bk[Math.floor(G.R() * bk.length)], left = G.R() < 0.5, y = 60 + G.R() * (G.vh - 120), v = k === 'tori' ? 30 : 11, a = (G.R() - 0.5) * 0.5; G.birds.push({ k, x: left ? -20 - v * 3 : VW + 20 + v * 3, y, vx: (left ? 1 : -1) * v * Math.cos(a), vy: v * Math.sin(a), r: k === 'tori' ? 13 : 13, t: 0 }); ev.push({ t: 'bird', k, left, y }); }
    for (const b of G.birds) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; } G.birds = G.birds.filter((b) => (b.vx > 0 ? b.x < VW + 50 : b.x > -50));
    const us = G.help === 'pengin' ? 0.7 : 1; for (const u of G.uzu) { u.a += (G.R() - 0.5) * dt * 1.6; u.x += Math.cos(u.a) * u.v * dt; u.y += Math.sin(u.a) * u.v * dt; if (u.x < 40 || u.x > VW - 40) { u.a = Math.PI - u.a; u.x = cl(u.x, 40, VW - 40); } if (u.y < 50 || u.y > G.vh - 50) { u.a = -u.a; u.y = cl(u.y, 50, G.vh - 50); } } for (const c of G.kumo) { c.x += c.v * dt; if (c.x > VW + 80) { c.x = -80; } }
    // 飛行機
    for (const p of G.planes) {
      p.t += dt; if (p.st === 'land') { land(G, p, dt); continue; } if (p.st === 'wait') { if (p.path.length || p.goal) { p.st = 'fly'; p.up = 0; } else continue; } if (p.up !== undefined && p.up < 1) p.up = Math.min(1, p.up + dt);
      if (p.lead) { const l = G.planes.find((q) => q.id === p.lead); if (l && l.st === 'fly') { const e = p.path.length ? p.path[p.path.length - 1] : [p.x, p.y]; if (hyp(l.x - e[0], l.y - e[1]) > 4) p.path.push([l.x, l.y]); } else if (!l) p.lead = 0; }
      walk(G, p, vOf(G, p) * dt, ev); if (p.st !== 'fly') continue; if (p.k === 'yuubin' && !p.got && hyp(p.x - G.post[0], p.y - G.post[1]) < 22) { p.got = true; ev.push({ t: 'mail', p }); }
      if (!p.path.length && !p.goal && !p.lead) { let c = Math.cos(p.a), s = Math.sin(p.a); if (p.t > 1.5) { if (p.x < 15 && c < 0 || p.x > VW - 15 && c > 0) { c = -c; p.a = Math.atan2(s, c); } if (p.y < 15 && s < 0 || p.y > G.vh - 15 && s > 0) { s = -s; p.a = Math.atan2(s, c); } } for (const h of G.hills) { const dx = p.x - h.x, dy = p.y - h.y, d = hyp(dx, dy); if (d < h.r + 12) { const nx = dx / d, ny = dy / d, k = c * nx + s * ny; if (k < 0) p.a = Math.atan2(s - 2 * k * ny, c - 2 * k * nx); } } }
      if (p.dz > 0) p.dz -= dt; else if (inside(G, p)) for (const u of G.uzu) if (hyp(u.x - p.x, u.y - p.y) < u.r * us - 4) { p.dz = 3.2; p.path = []; p.goal = null; p.draw = false; p.lead = 0; p.a = Math.atan2(p.y - u.y, p.x - u.x) + (G.R() - 0.5); ev.push({ t: 'spin', p }); break; }
      if (p.fuel !== undefined && (p.fuel -= dt) <= 0) { p.st = 'gone'; lose(G, ev, { t: 'late', p }); }
    }
    // ぶつかり
    const Q = G.planes.filter((p) => p.st === 'fly' && !(p.up < 1) && inside(G, p)); for (let i = 0; i < Q.length && !G.over; i++) { const p = Q[i]; if (p.st !== 'fly') continue; for (let j = i + 1; j < Q.length; j++) { const q = Q[j]; if (q.st !== 'fly' || mates(p, q)) continue; if (hyp(p.x - q.x, p.y - q.y) < rOf(G, p) + rOf(G, q) - 3) { p.st = q.st = 'gone'; lose(G, ev, { t: 'hit', p, q, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }); break; } } if (p.st === 'fly') for (const b of G.birds) if (hyp(p.x - b.x, p.y - b.y) < rOf(G, p) + b.r - 4) { p.st = 'gone'; lose(G, ev, { t: 'hit', p, b, x: p.x, y: p.y }); break; } }
    G.planes = G.planes.filter((p) => p.st !== 'gone'); if ((G.wt -= dt) <= 0) { G.wt = 0.15; warn(G); }
    if (!G.run && G.landed >= S.need && !G.over) { G.over = 'win'; ev.push({ t: 'win' }); } return ev;
  }
  function land(G, p, dt) { const r = G.rw[p.ld.r], T = r.k === 'H' ? 1 : p.k === 'janbo' ? 3 : 1.7; p.lt += dt / T; if (p.lt >= 1) { p.st = 'gone'; return; } if (r.k === 'H') { p.x += (r.x - p.x) * 0.2; p.y += (r.y - p.y) * 0.2; return; } const a = entry(r, p.ld.side), b = entry(r, p.ld.side ^ 1), u = 1 - (1 - p.lt) * (1 - p.lt); p.x = a[0] + (b[0] - a[0]) * u * 0.9; p.y = a[1] + (b[1] - a[1]) * u * 0.9; p.a = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  function stop(G) { if (G.stops <= 0 || G.stop > 0 || G.over) return false; G.stops--; G.stop = 5; return true; }
  // どこまでも：力をえらぶ
  function offers(G) { const R = rng(G.seed + G.landed * 31), L = Object.keys(POW).filter((k) => lv(G, k) < POW[k].m && !(k === 'heart' && G.max >= 6) && !(k === 'bird' && !G.S.f.includes('tori') && !G.S.f.includes('kikyu'))), o = []; while (o.length < 3 && L.length) o.push(L.splice(Math.floor(R() * L.length), 1)[0]); return o; }
  function take(G, k, R) { G.pow[k] = lv(G, k) + 1; if (k === 'heart') { G.max++; G.hearts++; } if (k === 'stop') G.stops += 2; if (k === 'more') { const L = G.S.kinds.map((q) => K[q].to).filter((q) => q !== 'G'), n = {}; G.rw.forEach((r) => { n[r.k] = (n[r.k] || 0) + 1; }); L.sort((a, b) => n[a] - n[b]); let r = null; const q = R || rng(G.seed + G.pow.more * 77); for (const t of L) if ((r = put(G, t, q))) { if (G.rw.some((e) => e !== r && e.k !== 'H' && e.side)) r.side = 1; r.fresh = 1; break; } } }
  const starsOf = (G) => (G.over !== 'win' ? 0 : G.hits === 0 ? 3 : G.hits === 1 ? 2 : 1);
  // とちゅうの保存。飛んでいる飛行機は、来るところからやり直す
  const pack = (G) => ({ v: 1, n: G.S.n, run: G.run ? 1 : 0, place: G.S.place, reach: G.S.n, seed: G.seed, vh: G.vh, help: G.help, h: G.hearts, m: G.max, l: G.landed, s: G.stops, x: G.hits, pow: Object.entries(G.pow), c: G.count });
  function unpack(d) { const G = newGame({ n: d.n, run: !!d.run, place: d.place, reach: d.reach, seed: d.seed, vh: d.vh, help: d.help }); for (const [k, c] of d.pow || []) if (POW[k]) { if (k === 'more') for (let i = 0; i < c; i++) take(G, k); else G.pow[k] = c; } G.max = d.m; G.hearts = d.h; G.landed = d.l; G.stops = d.s; G.hits = d.x || 0; G.count = d.c || {}; return G; }
  const valid = (d) => !!d && d.v === 1 && d.n > 0 && d.h > 0 && PLACES[d.place] && HELP[d.help];
  const api = { VW, TAU, RW, K, F, PLACES, PER, HELP, POW, placeOf, spec, newGame, entry, ends, grab, startLine, addPoint, endLine, aim, step, ahead, stop, offers, take, starsOf, pack, unpack, valid, rOf, vOf, wide, posted, rng, wrap, hyp, cl, segD };
  root.Sky = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
