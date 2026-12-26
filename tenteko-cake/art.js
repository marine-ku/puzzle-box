// てんてこケーキ屋さん：絵（材料・ケーキ・お客さん・道具）。すべて canvas で描く
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const oval = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  const line = (g, pts, c, w) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const poly = (g, pts, c) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = c; g.fill(); };
  // 味の色：生地 [上, 横, こい所] ／ クリーム [上, 影, こい影]
  const BASE = { plain: ['#fbdf9b', '#f0c064', '#d89c3e'], cocoa: ['#9a6242', '#7b4830', '#5a3120'], matcha: ['#b5cf78', '#93b356', '#6d8d39'], berry: ['#ffb7c4', '#f58fa3', '#d96a82'], cheese: ['#fff0a8', '#f8d65a', '#dfae2c'], caramel: ['#e6a25a', '#cb7f37', '#a35d20'] };
  const CREAM = { plain: ['#fffdf8', '#f1e4d6', '#dccbb8'], cocoa: ['#8a5236', '#6d3d27', '#4f2919'], matcha: ['#cbe19a', '#aac873', '#86a74e'], berry: ['#ffc4d4', '#fba1b7', '#e47f98'], cheese: ['#fff3b5', '#f6dc77', '#dcb846'], caramel: ['#f0b46c', '#d8934a', '#b26f2c'] };

  // ---------- 材料（中心 0,0・おおよそ ±10 の大きさ） ----------
  const berry = (g) => { g.beginPath(); g.moveTo(0, 10.5); g.bezierCurveTo(-8, 5.5, -11.5, -2, -8, -6); g.bezierCurveTo(-5, -9, -2, -7.5, 0, -6.5); g.bezierCurveTo(2, -7.5, 5, -9, 8, -6); g.bezierCurveTo(11.5, -2, 8, 5.5, 0, 10.5); g.fillStyle = '#ee3a4f'; g.fill(); oval(g, -4, -1, 2, 3, 'rgba(255,255,255,.3)', 0.4); for (const [x, y] of [[-4, 2], [0, -1], [4, 2], [0, 5], [5, -3]]) oval(g, x, y, 0.8, 1.2, '#ffe28a'); poly(g, [[-7, -7], [-2.5, -6], [0, -3.8], [2.5, -6], [7, -7], [3, -9], [0, -10], [-3, -9]], '#4cae4c'); line(g, [[0, -9], [1, -12]], '#3c8f3d', 1.4); };
  const PIC = {
    flour: (g) => { rr(g, -7.5, -7, 15, 17, 2.5, '#e9dcc3'); rr(g, -7.5, -7, 13, 17, 2.5, '#fbf4e4'); poly(g, [[-7.5, -5], [-5, -10], [5, -10], [7.5, -5]], '#e3d2b2'); rr(g, -5.5, -1.5, 11, 8, 2, '#e8a23f'); line(g, [[0, 5], [0, 0]], '#fff', 1.2); for (const e of [-1, 1]) for (const y of [0.5, 2.5]) oval(g, e * 1.8, y, 1.4, 0.8, '#fff', e * -0.7); },
    egg: (g) => { oval(g, -3.6, 2, 6, 7.6, '#e9bd8c'); oval(g, -4, 1.5, 5.6, 7.2, '#f7d5a8'); oval(g, 4, 3, 5.8, 7.2, '#ecd9c0'); oval(g, 3.6, 2.6, 5.4, 6.8, '#fff6e8'); oval(g, 2, -0.5, 1.5, 2.2, '#fff', 0.3); },
    milk: (g) => { rr(g, -5.5, -5, 11, 15, 2.5, '#cfe2f0'); rr(g, -5.5, -5, 9.5, 15, 2.5, '#fff'); poly(g, [[-5.5, -4], [-3, -9], [3, -9], [5.5, -4]], '#e6f1f8'); rr(g, -3.5, -11, 7, 2.6, 1, '#4e9fe0'); rr(g, -5.5, 0, 11, 6, 0, '#5fb0ec'); oval(g, 0, 3, 2, 2, '#fff'); },
    berry,
    banana: (g) => { g.beginPath(); g.moveTo(-8, -7); g.bezierCurveTo(-9, 5, 0, 11, 9.5, 5); g.bezierCurveTo(3, 5, -3, 1, -4.5, -7.5); g.closePath(); g.fillStyle = '#ffd840'; g.fill(); g.beginPath(); g.moveTo(-8, -6); g.bezierCurveTo(-9, 5, 0, 11, 9.5, 5); g.bezierCurveTo(1, 8, -6, 3, -8, -6); g.fillStyle = '#eab41e'; g.fill(); line(g, [[-6.4, -7], [-6.8, -10]], '#8a6a25', 2.4); oval(g, 9.2, 5, 1.2, 1.2, '#7a5a20'); },
    cocoa: (g) => { rr(g, -7.5, -7, 15, 17, 3, '#5a3020'); rr(g, -7.5, -7, 12.5, 17, 3, '#7c4630'); rr(g, -8.5, -10, 17, 4.5, 2, '#d8b26a'); rr(g, -5.5, -2, 11, 8, 2, '#f6e3c4'); rr(g, -2.8, -0.8, 5.6, 5.6, 0.8, '#6b3a26'); line(g, [[0, -0.4], [0, 4.4]], '#a8704e', 0.8); line(g, [[-2.4, 2], [2.4, 2]], '#a8704e', 0.8); },
    blue: (g) => { for (const [x, y] of [[-4, 3], [4.4, 3.4], [0.4, -4]]) { oval(g, x, y, 5.2, 5.2, '#3c4a9c'); oval(g, x - 0.6, y - 0.8, 4.2, 4.2, '#5566c4'); oval(g, x, y - 1.6, 1.8, 1.3, '#2f3a80'); oval(g, x - 2.2, y + 0.6, 0.9, 1.4, 'rgba(255,255,255,.45)'); } },
    kiwi: (g) => { oval(g, 0.5, 1, 9.5, 8.6, '#7c5b34'); oval(g, -0.4, 0.2, 8.6, 7.6, '#9a7446'); for (const [x, y] of [[-3, -3], [2, 2], [-4, 3], [4, -2], [0, -0.5]]) line(g, [[x, y], [x + 1, y - 1.4]], '#7c5b34', 0.9); },
    matcha: (g) => { oval(g, 0, 7, 9, 3, 'rgba(0,0,0,.12)'); g.beginPath(); g.moveTo(-9, -2); g.bezierCurveTo(-9, 6, -5, 9, 0, 9); g.bezierCurveTo(5, 9, 9, 6, 9, -2); g.closePath(); g.fillStyle = '#3f3a36'; g.fill(); oval(g, 0, -2, 9, 3.4, '#5a534d'); oval(g, 0, -2.2, 7.6, 2.6, '#8fb84a'); oval(g, 0, -4.6, 5, 3.4, '#a3cc5a'); oval(g, -1.4, -5.6, 2, 1.2, '#c2e283'); },
    cherry: (g) => { line(g, [[-3.6, 3], [-1, -4], [3, -10]], '#5a8f3c', 1.4); line(g, [[4, 4], [4, -3], [3, -10]], '#5a8f3c', 1.4); oval(g, 6, -8.6, 3.6, 1.8, '#5fb04a', 0.3); oval(g, -3.8, 4.6, 5, 4.8, '#d32140'); oval(g, 4.6, 5.4, 4.8, 4.6, '#e0304e'); oval(g, -5.4, 3, 1.3, 1.7, 'rgba(255,255,255,.55)'); oval(g, 3, 3.8, 1.2, 1.6, 'rgba(255,255,255,.55)'); },
    choco: (g) => { rr(g, -8.5, -8, 17, 16.5, 2, '#4c2617'); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { rr(g, -7.4 + i * 5.1, -7 + j * 5, 4.4, 4.2, 0.8, '#7b4329'); rr(g, -7.4 + i * 5.1, -7 + j * 5, 4.4, 1.2, 0.6, '#96583a'); } },
    orange: (g) => { oval(g, 0, 1, 9.2, 8.4, '#ee8a1c'); oval(g, -0.8, 0.2, 8, 7.2, '#ffa53a'); oval(g, -4, -2, 2, 1.4, 'rgba(255,255,255,.4)', -0.5); oval(g, 0, -6.4, 1.4, 1, '#4a7a30'); oval(g, 4, -8, 3.6, 1.8, '#58a845', -0.4); },
    cookie: (g) => { oval(g, 0.4, 0.8, 9, 8.8, '#b87a3a'); oval(g, 0, 0, 8.8, 8.4, '#e0a862'); for (const [x, y] of [[-3.6, -3], [3, -3.6], [0, 1], [-4, 3.4], [4, 3.6]]) oval(g, x, y, 1.6, 1.4, '#5a3020'); },
    cheese: (g) => { poly(g, [[-9, 1], [7, -8], [9, 1]], '#ffe680'); rr(g, -9, 1, 18, 8, 1, '#f7c93c'); for (const [x, y, q] of [[-4, 5, 1.8], [3, 4, 1.3], [5.6, 7, 1.2]]) oval(g, x, y, q, q, '#dca51f'); },
    candle: (g) => { for (const [x, c, c2] of [[-4.6, '#6cc4f0', '#fff'], [0, '#ff8fb0', '#fff'], [4.6, '#ffd24a', '#fff']]) { rr(g, x - 1.5, -3, 3, 12, 1, c); line(g, [[x - 1.2, 1], [x + 1.2, -0.6]], c2, 0.9); line(g, [[x - 1.2, 5], [x + 1.2, 3.4]], c2, 0.9); oval(g, x, -6.4, 1.6, 2.8, '#ff9a2e'); oval(g, x, -5.8, 0.8, 1.6, '#ffe680'); } },
    caramel: (g) => { g.save(); g.rotate(-0.25); for (const e of [-1, 1]) poly(g, [[e * 5, 0], [e * 11.5, -5.5], [e * 10, 0], [e * 11.5, 5.5]], '#f7c86a'); rr(g, -7, -6.5, 14, 13, 3, '#a35d20'); rr(g, -7, -6.5, 14, 11, 3, '#e0923e'); rr(g, -4.6, -4.6, 9, 3, 1.5, '#f6bd74'); g.restore(); }
  };
  // 切ったあとの形
  const CUT = {
    berry, blue: (g) => { oval(g, 0, 0, 7, 7, '#3c4a9c'); oval(g, -0.8, -1, 5.6, 5.6, '#5566c4'); oval(g, 0, -2, 2.6, 1.8, '#2f3a80'); oval(g, -3, 1, 1.2, 1.8, 'rgba(255,255,255,.45)'); },
    banana: (g) => { oval(g, 0, 1.5, 9, 7.6, '#e2b430'); oval(g, 0, 0, 9, 7.6, '#fff3b8'); oval(g, 0, 0, 5.4, 4.4, '#ffe98c'); for (const a of [0, 2.1, 4.2]) oval(g, Math.cos(a) * 2, Math.sin(a) * 1.6, 0.8, 0.8, '#a8843a'); },
    kiwi: (g) => { oval(g, 0, 1.5, 9, 7.8, '#8a6538'); oval(g, 0, 0, 9, 7.8, '#8cc63e'); oval(g, 0, 0, 7.4, 6.2, '#a8da56'); for (let i = 0; i < 10; i++) oval(g, Math.cos(i * 0.628) * 4.2, Math.sin(i * 0.628) * 3.5, 0.6, 1, '#2f3a18', i * 0.628 + 1.57); oval(g, 0, 0, 2.6, 2.1, '#f2f7d0'); },
    orange: (g) => { g.beginPath(); g.arc(0, -3, 9.4, 0, Math.PI); g.closePath(); g.fillStyle = '#f08a1e'; g.fill(); g.beginPath(); g.arc(0, -3, 7.8, 0, Math.PI); g.closePath(); g.fillStyle = '#ffd08a'; g.fill(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, -2.2); g.arc(0, -2.2, 6.6, 0.12 + i * 1.02, 0.94 + i * 1.02); g.closePath(); g.fillStyle = '#ffa53a'; g.fill(); } },
    choco: (g) => { for (const [x, y, a] of [[-5, 4, 0.5], [4, 5, -0.5], [-1, 0, 0.1], [6, -2, 0.9], [-6, -3, -0.7], [1, -6, 0.4]]) { g.save(); g.translate(x, y); g.rotate(a); rr(g, -5, -2, 10, 4.2, 2, '#4c2a19'); rr(g, -5, -2, 9, 2.2, 1.1, '#9a6242'); g.restore(); } },
    cherry: (g) => { line(g, [[0, -4], [3, -11]], '#5a8f3c', 1.5); oval(g, 0, 1, 7, 6.6, '#d32140'); oval(g, -2.4, -1.4, 1.7, 2.2, 'rgba(255,255,255,.55)'); },
    cookie: PIC.cookie, candle: PIC.candle
  };
  const pic = (g, k, x, y, s, done) => { g.save(); g.translate(x, y); g.scale(s / 24, s / 24); ((done ? CUT[k] : PIC[k]) || PIC[k])(g); g.restore(); };

  // ---------- ケーキ（x,y：お皿のまん中。w：ケーキのはば） ----------
  const PLATES = [['しろ', '#ffffff', '#d9dfe8'], ['さくら', '#ffe3ea', '#f2a9bd'], ['みずたま', '#dff3ff', '#7cc0ea', 'dot'], ['きんのふち', '#fffdf4', '#e3b340'], ['ミント', '#dcf6ea', '#6fcaa3'], ['しましま', '#fff6df', '#f0a24e', 'str'], ['ラベンダー', '#efe6ff', '#a98ce0'], ['レース', '#fff', '#f59ab4', 'lace'], ['よぞら', '#35407e', '#ffd75e', 'dot'], ['にじ', '#ffffff', '#ff8f8f', 'bow']];
  const PLATE_COST = [0, 1000, 1800, 2800, 4000, 5500, 7000, 9000, 11500, 15000];
  function plate(g, x, y, w, n) {
    const P = PLATES[n] || PLATES[0], a = w * 0.72, b = w * 0.24; oval(g, x, y + w * 0.09, a, b, 'rgba(70,30,20,.16)');
    if (P[3] === 'lace') for (let i = 0; i < 20; i++) oval(g, x + Math.cos(i * TAU / 20) * a, y + Math.sin(i * TAU / 20) * b + w * 0.02, w * 0.07, w * 0.045, P[2]);
    oval(g, x, y + w * 0.045, a, b, P[2]); oval(g, x, y, a, b, P[1]);
    if (P[3] === 'dot') for (let i = 0; i < 14; i++) oval(g, x + Math.cos(i * TAU / 14) * a * 0.9, y + Math.sin(i * TAU / 14) * b * 0.88, w * 0.026, w * 0.02, P[2]);
    if (P[3] === 'str') for (let i = 0; i < 18; i++) line(g, [[x + Math.cos(i * TAU / 18) * a * 0.86, y + Math.sin(i * TAU / 18) * b * 0.84], [x + Math.cos(i * TAU / 18) * a * 0.97, y + Math.sin(i * TAU / 18) * b * 0.96]], P[2], w * 0.03);
    if (P[3] === 'bow') ['#ff8f8f', '#ffd25e', '#8fd98a', '#7fc4f5'].forEach((c, i) => { g.beginPath(); g.ellipse(x, y, a * (0.96 - i * 0.05), b * (0.95 - i * 0.06), 0, 0, TAU); g.strokeStyle = c; g.lineWidth = w * 0.022; g.stroke(); });
    else { g.beginPath(); g.ellipse(x, y, a * 0.8, b * 0.78, 0, 0, TAU); g.strokeStyle = 'rgba(120,80,60,.1)'; g.lineWidth = w * 0.015; g.stroke(); }
  }
  function drum(g, x, y, a, b, h, col) { g.beginPath(); g.moveTo(x - a, y - h); g.lineTo(x - a, y); g.ellipse(x, y, a, b, 0, Math.PI, 0, true); g.lineTo(x + a, y - h); g.closePath(); g.fillStyle = col[1]; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x + a * 0.45, y - h - b, a, h + b * 3); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x - a * 0.86, y - h - b, a * 0.2, h + b * 3); g.restore(); oval(g, x, y - h, a, b, col[0]); }
  // c：{b:[生地…], c:クリーム, t:[飾り…]}
  function cake(g, c, x, y, w, plateNo) {
    if (plateNo >= 0) plate(g, x, y, w, plateNo);
    const two = c.b.length > 1, H = w * (two ? 0.27 : 0.4); let a = w * 0.5, b = w * 0.17, top = y - w * 0.02;
    c.b.forEach((k, i) => { const col = BASE[k] || BASE.plain, aa = a * (i ? 0.76 : 1), bb = b * (i ? 0.76 : 1); drum(g, x, top, aa, bb, H, col); if (c.c) { const C = CREAM[c.c]; // 生地の間のクリームと、上からたれるクリーム
        g.save(); g.beginPath(); g.rect(x - aa - 2, top - H - bb * 2, aa * 2 + 4, H + bb * 4); g.clip(); if (!two) { g.beginPath(); g.ellipse(x, top - H * 0.44, aa, bb, 0, 0, Math.PI); g.strokeStyle = C[0]; g.lineWidth = w * 0.055; g.stroke(); } g.restore();
        const n = i ? 9 : 11; for (let q = 0; q <= n; q++) { const t = q / n * Math.PI, px = x + Math.cos(t) * aa * 0.97, py = top - H + Math.sin(t) * bb; const l = w * (0.045 + (q * 7 % 5) * 0.016); rr(g, px - w * 0.052, py - w * 0.03, w * 0.104, l + w * 0.07, w * 0.05, C[1]); }
        oval(g, x, top - H + w * 0.012, aa * 1.03, bb * 1.05, C[1]); oval(g, x, top - H - w * 0.012, aa * 1.02, bb * 1.02, C[0]); }
      top -= H + (c.c && i < c.b.length - 1 ? w * 0.012 : 0); });
    if (!c.b.length || !c.c) return;
    const k = two ? 0.76 : 1, aa = a * k, bb = b * k, C = CREAM[c.c], items = [], ring = c.t.filter((t) => RING.has(t)).sort(), n = 6;
    for (let i = 0; i < n; i++) { const t = i * TAU / n + TAU / 12, px = x + Math.cos(t) * aa * 0.72, py = top + Math.sin(t) * bb * 0.72; const who = ring[i % 2]; if (who) items.push([py, () => pic(g, who, px, py - w * 0.06 * k, w * 0.25 * k, true)]); }
    for (let i = 0; i < n; i++) { const t = i * TAU / n, px = x + Math.cos(t) * aa * 0.78, py = top + Math.sin(t) * bb * 0.78; items.push([py - 0.5, () => { oval(g, px, py, w * 0.06 * k, w * 0.042 * k, C[1]); oval(g, px, py - w * 0.018 * k, w * 0.052 * k, w * 0.036 * k, C[0]); oval(g, px, py - w * 0.045 * k, w * 0.026 * k, w * 0.024 * k, C[0]); }]); }
    const dot = c.t.find((t) => t === 'blue' || t === 'choco'); if (dot) for (let i = 0; i < 5; i++) { const t = i * TAU / 5 + 0.6, px = x + Math.cos(t) * aa * 0.36, py = top + Math.sin(t) * bb * 0.42; items.push([py, () => pic(g, dot, px, py - w * 0.03 * k, w * (dot === 'blue' ? 0.12 : 0.16) * k, true)]); }
    const tp = c.t.find((t) => t === 'cherry' || t === 'cookie' || t === 'candle'); if (tp) items.push([top + bb * 0.12, () => { oval(g, x, top - w * 0.01, w * 0.11 * k, w * 0.06 * k, C[1]); oval(g, x, top - w * 0.04 * k, w * 0.09 * k, w * 0.055 * k, C[0]); pic(g, tp, x, top - w * 0.16 * k, w * (tp === 'cherry' ? 0.22 : 0.3) * k, true); }]);
    items.sort((p, q) => p[0] - q[0]).forEach((q) => q[1]());
  }
  const RING = new Set(['berry', 'banana', 'kiwi', 'orange']);
  // 焼けた生地だけ・こげた生地
  const sponge = (g, k, x, y, w, burnt, rise = 1) => { const col = burnt ? ['#4a4240', '#322c2b', '#201c1b'] : BASE[k]; drum(g, x, y, w * 0.5, w * 0.17, w * 0.36 * rise, col); };

  // ---------- お客さん（x,y：顔のまん中。r：顔の半径。mood：0〜1 で残り時間） ----------
  const GUEST = [
    ['うさぎの ましろ', '#fff', '#ffc4d2'], ['くまの どんぐり', '#b9804e', '#f3d9b4'], ['ペンギンの ぺた', '#3f5a86', '#fff'], ['かえるの けろ', '#83cf5a', '#c8efa6'], ['ぶたの ぷう', '#ffb7c3', '#ff8fa4'], ['パンダの ささ', '#fff', '#3d3a3c'],
    ['ひよこの ぴい', '#ffe066', '#ff9f3d'], ['ひつじの もこ', '#fff8ee', '#f0cfae'], ['いぬの こむぎ', '#e8b878', '#fff3e0'], ['はりねずみの とげ', '#8a6a52', '#ffe4c8'], ['コアラの ゆう', '#a9b4c2', '#e6ecf2'], ['ぞうの ぱお', '#9cc2e0', '#ffd0dc']
  ];
  function guest(g, n, x, y, r, mood, happy) {
    const [, c, d] = GUEST[n], o = (a, b, p, q, col, t) => oval(g, x + a * r, y + b * r, p * r, q * r, col, t);
    oval(g, x, y + r * 1.45, r * 0.8, r * 0.62, ['#7fb8e8', '#f0a24e', '#ffd25e', '#ff9fb6', '#8fd0b0', '#e2738a'][n % 6]);
    if (n === 0) { for (const e of [-1, 1]) { o(e * 0.42, -1.25, 0.24, 0.72, c, e * 0.14); o(e * 0.42, -1.2, 0.12, 0.5, d, e * 0.14); } }
    if (n === 1) for (const e of [-1, 1]) { o(e * 0.72, -0.72, 0.34, 0.34, c); o(e * 0.72, -0.72, 0.18, 0.18, d); }
    if (n === 3) for (const e of [-1, 1]) { o(e * 0.5, -0.8, 0.36, 0.36, c); o(e * 0.5, -0.84, 0.25, 0.25, '#fff'); }
    if (n === 4) for (const e of [-1, 1]) { o(e * 0.72, -0.62, 0.34, 0.26, c, e * 0.5); o(e * 0.86, -0.46, 0.25, 0.2, d, e * 0.9); }
    if (n === 5) for (const e of [-1, 1]) o(e * 0.76, -0.76, 0.34, 0.34, d);
    if (n === 7) for (let i = 0; i < 11; i++) o(Math.cos(i * TAU / 11) * 0.88, Math.sin(i * TAU / 11) * 0.82 - 0.12, 0.42, 0.42, c);
    if (n === 9) for (let i = 0; i < 13; i++) { const a = Math.PI + 0.1 + i * 0.246; poly(g, [[x + Math.cos(a - 0.16) * r * 0.9, y + Math.sin(a - 0.16) * r * 0.9], [x + Math.cos(a) * r * 1.36, y + Math.sin(a) * r * 1.36], [x + Math.cos(a + 0.16) * r * 0.9, y + Math.sin(a + 0.16) * r * 0.9]], '#6b4f3c'); }
    if (n === 10) for (const e of [-1, 1]) { o(e * 0.98, -0.5, 0.46, 0.46, c); o(e * 0.98, -0.46, 0.27, 0.27, d); }
    if (n === 11) for (const e of [-1, 1]) { o(e * 1.05, 0, 0.5, 0.72, c); o(e * 1.05, 0.04, 0.32, 0.5, d); }
    o(0, 0, 1, 0.92, n === 7 ? d : c);
    if (n === 2) { o(-0.4, 0.05, 0.48, 0.56, d); o(0.4, 0.05, 0.48, 0.56, d); o(0, 0.45, 0.62, 0.4, d); }
    if (n === 7) for (const e of [-0.45, 0, 0.45]) o(e, -0.72, 0.34, 0.3, c);
    if (n === 8) { o(0, 0.36, 0.5, 0.42, d); for (const e of [-1, 1]) o(e * 0.92, 0, 0.27, 0.58, '#b97f42', e * -0.18); }
    if (n === 9) o(0, 0.2, 0.82, 0.68, d);
    if (n === 1) o(0, 0.36, 0.44, 0.34, d); if (n === 5) for (const e of [-1, 1]) o(e * 0.42, -0.02, 0.28, 0.34, d, e * 0.4);
    if (n === 6) { line(g, [[x, y - r * 0.9], [x - r * 0.15, y - r * 1.22]], '#f0b93a', r * 0.12); line(g, [[x, y - r * 0.9], [x + r * 0.18, y - r * 1.2]], '#f0b93a', r * 0.12); }
    const ey = n === 3 ? -0.84 : -0.04, ex = n === 3 ? 0.5 : 0.4, white = n === 5, ink = '#3c2a26';
    for (const e of [-1, 1]) {
      if (happy) { g.beginPath(); g.arc(x + e * ex * r, y + (ey + 0.06) * r, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = white ? '#fff' : ink; g.lineWidth = r * 0.08; g.lineCap = 'round'; g.stroke(); }
      else { o(e * ex, ey, 0.105, 0.14, white ? '#fff' : ink); if (white) o(e * ex, ey, 0.07, 0.09, ink); else o(e * ex - 0.03, ey - 0.05, 0.035, 0.045, '#fff'); if (mood < 0.3) line(g, [[x + e * (ex + 0.14) * r, y + (ey - 0.3) * r], [x + e * (ex - 0.14) * r, y + (ey - 0.2) * r]], ink, r * 0.07); }
      o(e * 0.64, 0.26, 0.15, 0.1, 'rgba(255,110,130,.4)');
    }
    if (n === 2 || n === 6) poly(g, [[x - r * 0.17, y + r * 0.14], [x + r * 0.17, y + r * 0.14], [x, y + r * 0.36]], '#ff9f3d');
    else if (n === 4) { o(0, 0.22, 0.3, 0.22, d); o(-0.1, 0.22, 0.05, 0.09, '#b5485e'); o(0.1, 0.22, 0.05, 0.09, '#b5485e'); }
    else if (n === 10) o(0, 0.14, 0.2, 0.28, '#4a4a55');
    else if (n === 11) { line(g, [[x, y + r * 0.1], [x, y + r * 0.65], [x + r * 0.2, y + r * 0.92]], '#86b0d2', r * 0.32); }
    else if (n !== 3) o(0, 0.16, 0.1, 0.07, n === 0 ? '#ff8fa4' : ink);
    if (n !== 11 && n !== 2 && n !== 6) { g.beginPath(); const my = y + r * (n === 4 ? 0.52 : 0.4); if (happy) { g.arc(x, my, r * 0.2, 0, Math.PI); g.fillStyle = '#b5384a'; g.fill(); } else { if (mood < 0.3) g.arc(x, my + r * 0.16, r * 0.15, Math.PI * 1.15, Math.PI * 1.85); else g.arc(x, my - r * 0.08, r * (n === 3 ? 0.4 : 0.15), Math.PI * 0.15, Math.PI * 0.85); g.strokeStyle = ink; g.lineWidth = r * 0.07; g.lineCap = 'round'; g.stroke(); } }
  }
  // 店長：ハムスターの「もなか」
  function chef(g, x, y, r, mood) {
    const o = (a, b, p, q, col, t) => oval(g, x + a * r, y + b * r, p * r, q * r, col, t);
    o(0, 1.32, 0.86, 0.72, '#fff'); for (const e of [-1, 1]) { o(e * 0.74, -0.66, 0.26, 0.26, '#d98f45'); o(e * 0.74, -0.64, 0.15, 0.15, '#ffc9b8'); }
    o(0, 0.05, 1.1, 0.94, '#efae66'); o(-0.44, 0.42, 0.6, 0.5, '#fff6ea'); o(0.44, 0.42, 0.6, 0.5, '#fff6ea'); o(0, 0.3, 0.3, 0.4, '#fff6ea');
    rr(g, x - r * 0.52, y - r * 1.1, r * 1.04, r * 0.42, r * 0.1, '#eef1f6'); for (const [a, b, q] of [[-0.42, -1.26, 0.34], [0.42, -1.26, 0.34], [0, -1.42, 0.42]]) o(a, b, q, q * 0.9, '#fff'); rr(g, x - r * 0.52, y - r * 0.82, r * 1.04, r * 0.14, r * 0.05, '#ff8fa8');
    for (const e of [-1, 1]) { if (mood === 'happy') { g.beginPath(); g.arc(x + e * r * 0.36, y + r * 0.06, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = '#3c2a26'; g.lineWidth = r * 0.08; g.lineCap = 'round'; g.stroke(); } else { o(e * 0.36, 0, 0.11, 0.15, '#3c2a26'); o(e * 0.36 - 0.03, -0.05, 0.04, 0.05, '#fff'); } o(e * 0.68, 0.3, 0.2, 0.14, 'rgba(255,120,130,.45)'); }
    o(0, 0.17, 0.1, 0.07, '#b5604e'); g.beginPath(); g.arc(x, y + r * 0.34, r * 0.17, 0, Math.PI); g.closePath(); g.fillStyle = '#b5384a'; g.fill(); rr(g, x - r * 0.09, y + r * 0.33, r * 0.085, r * 0.11, r * 0.02, '#fff'); rr(g, x + r * 0.005, y + r * 0.33, r * 0.085, r * 0.11, r * 0.02, '#fff');
    poly(g, [[x - r * 0.3, y + r * 0.92], [x, y + r * 1.06], [x - r * 0.3, y + r * 1.22]], '#ff6f8e'); poly(g, [[x + r * 0.3, y + r * 0.92], [x, y + r * 1.06], [x + r * 0.3, y + r * 1.22]], '#ff6f8e'); o(0, 1.06, 0.09, 0.09, '#e0486a');
  }
  window.Art = { oval, rr, line, poly, pic, plate, cake, sponge, guest, chef, BASE, CREAM, PLATES, PLATE_COST, GUEST };
})();
