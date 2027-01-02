// もりもり砦：絵（砦・敵・ボス・景色・木・手伝い役）。画像は使わず、すべてここで描く
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const E = (g, x, y, a, b, f, s, w, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.stroke(); } };
  const P = (g, d, f, s, w) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
  const R = (g, x, y, w, h, r, f, s, lw) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw || 1; g.stroke(); } };
  const grad = (g, y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  const star = (g, x, y, r, f, s, w) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, d = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); if (s) { g.strokeStyle = s; g.lineWidth = w || 2; g.lineJoin = 'round'; g.stroke(); } g.fillStyle = f; g.fill(); };
  // 力の色：[ふつう, 明るい, こい]
  const COL = { ya: ['#7fb13f', '#c6e48d', '#4c7a1f'], hi: ['#f2692c', '#ffc35a', '#b8360f'], ko: ['#52b9ea', '#d2f3ff', '#1f78ad'], iw: ['#a98d6c', '#dcc8a8', '#6b5439'], ka: ['#f6c21e', '#fff2a0', '#b07b00'], do: ['#a266d6', '#e2c3f8', '#6a349c'] };
  const LINE = '#4a3d33';

  // ---------- 砦の上にのる物（原点は台の上の面） ----------
  const flame = (g, x, y, z) => { g.save(); g.translate(x, y); g.scale(z, z); P(g, 'M0 0 C-10 0 -11 -10 -6 -15 C-5 -12 -3 -12 -3 -14 C-4 -20 0 -24 3 -27 C3 -21 9 -18 9 -9 C9 -3 6 0 0 0 Z', '#f2602a'); P(g, 'M0 0 C-6 0 -6 -7 -2 -11 C-1 -8 1 -9 1 -14 C5 -11 6 -7 5 -4 C4 -1 3 0 0 0 Z', '#ffc93f'); g.restore(); };
  const bolt = (g, x, y, z, f) => { g.save(); g.translate(x, y); g.scale(z, z); P(g, 'M3 -12 L-6 2 L0 2 L-3 12 L7 -3 L1 -3 Z', f || '#ffd21f', '#8a5c00', 1.4); g.restore(); };
  const ice = (g, x, y, w, h, a) => { g.save(); g.translate(x, y); g.rotate(a || 0); P(g, `M${-w} 0 L${-w} ${-h * 0.62} L0 ${-h} L${w} ${-h * 0.62} L${w} 0 Z`, '#7fd0f4', '#2a86bb', 1.2); P(g, `M${-w * 0.9} -1 L${-w * 0.9} ${-h * 0.6} L0 ${-h * 0.95} L${-w * 0.1} -1 Z`, '#dff7ff'); g.restore(); };
  const shroom = (g, x, y, z, c) => { g.save(); g.translate(x, y); g.scale(z, z); P(g, 'M-5 0 C-4 -5 -4 -8 -4 -11 L4 -11 C4 -8 4 -5 5 0 Z', '#fff3dd', LINE, 1); P(g, 'M-14 -10 C-14 -24 14 -24 14 -10 C9 -7 -9 -7 -14 -10 Z', c[0], c[2], 1.3); P(g, 'M-11 -13 C-10 -20 -4 -21 -1 -21 C-6 -18 -8 -16 -8 -12 Z', c[1]); E(g, 4, -16, 2.6, 2.2, '#fff8'); E(g, -3, -12.6, 1.8, 1.5, '#fff8'); E(g, 9.5, -12, 1.6, 1.4, '#fff8'); g.restore(); };
  const bow = (g, x, y, z, c, tip, gem) => { g.save(); g.translate(x, y); g.scale(z, z); g.rotate(-0.5); P(g, 'M3 -14 C11 -8 11 8 3 14', null, c[2], 4.4); P(g, 'M3 -14 C11 -8 11 8 3 14', null, c[0], 2.6); P(g, 'M3 -14 L-4 0 L3 14', null, '#fff8ea', 1); P(g, 'M-7 0 L13 0', null, '#8b5a2b', 2); P(g, 'M12 -4 L20 0 L12 4 Z', tip, LINE, 0.9); P(g, 'M-9 -3 L-5 0 L-9 3', null, '#fff', 1.6); if (gem) gem(); g.restore(); };
  const rocky = (g, x, y, r, c) => { P(g, `M${x - r} ${y + r * 0.35} L${x - r * 0.75} ${y - r * 0.6} L${x - r * 0.1} ${y - r} L${x + r * 0.7} ${y - r * 0.7} L${x + r} ${y + r * 0.1} L${x + r * 0.55} ${y + r * 0.85} L${x - r * 0.5} ${y + r * 0.9} Z`, c || '#b09c86', '#665644', 1.2); P(g, `M${x - r * 0.7} ${y - r * 0.5} L${x - r * 0.1} ${y - r * 0.9} L${x + r * 0.3} ${y - r * 0.3} L${x - r * 0.3} ${y} Z`, '#ffffff4a'); };
  const puff = (g, x, y, z, a, b) => { g.save(); g.translate(x, y); g.scale(z, z); E(g, -8, 0, 8, 6.5, b); E(g, 8, 0, 8, 6.5, b); E(g, 0, -4, 9, 8, b); E(g, -8, -1.4, 6.6, 5, a); E(g, 7, -1.4, 6.6, 5, a); E(g, -1, -5.6, 7.4, 6, a); g.restore(); };
  const spire = (g, x, y, w, h, c) => { P(g, `M${x - w} ${y} L${x} ${y - h} L${x + w} ${y} Z`, c[0], c[2], 1.1); P(g, `M${x - w * 0.6} ${y - 1} L${x} ${y - h * 0.9} L${x - w * 0.05} ${y - 1} Z`, c[1]); };
  const TOP = {
    ya: (g) => { P(g, 'M-11 0 L-9 -6 L9 -6 L11 0 Z', '#b98047', LINE, 1); bow(g, -2, -13, 0.95, COL.ya, '#dfe5ea'); },
    hi: (g) => { flame(g, 0, -3, 1); P(g, 'M-11 -6 L11 -6 L7 2 L-7 2 Z', '#6d5a52', LINE, 1); P(g, 'M-11 -6 L11 -6 L10 -3.6 L-10 -3.6 Z', '#9c8275'); },
    ko: (g) => { ice(g, -7, 1, 4, 16, -0.3); ice(g, 7, 1, 4, 15, 0.3); ice(g, 0, 2, 5.5, 27); },
    iw: (g) => { P(g, 'M-12 1 L-4 -7 M12 1 L4 -7', null, '#8b5a2b', 3.4); rocky(g, 0, -12, 11); },
    ka: (g) => { P(g, 'M0 1 L0 -10', null, '#7a6a5c', 4); P(g, 'M-6 -3 L6 -3 M-5 -7 L5 -7', null, '#c9773a', 2.4); E(g, 0, -17, 9, 9, '#ffc81f', '#a87300', 1.2); E(g, -2.6, -20, 3.6, 3, '#fff6bf'); bolt(g, 0.5, -16.5, 0.6, '#fff'); },
    do: (g) => shroom(g, 0, 1, 1.05, COL.do),
    hiko: (g) => { puff(g, 2, -25, 0.85, '#ffffff', '#cfe7f1'); P(g, 'M-12 0 C-14 -14 14 -14 12 0 Z', '#ee6a3a', '#9a2f12', 1.2); P(g, 'M10 -8 L18 -14 L19 -10 L12 -3 Z', '#ee6a3a', '#9a2f12', 1); R(g, -5, -14, 10, 4, 2, '#8ad3f2', '#2a86bb', 1); E(g, -5, -6, 3, 2.4, '#ffb18a'); },
    hiya: (g) => { bow(g, -2, -13, 1.05, COL.hi, '#ffcf4a', () => flame(g, 17, 4, 0.5)); },
    yako: (g) => { for (const [x, a] of [[-9, -0.5], [9, 0.5], [-4, -0.18], [4, 0.18]]) ice(g, x, 1, 3, 24, a); P(g, 'M-13 2 L13 2 L10 -5 L-10 -5 Z', '#4c8f3e', '#2c5a22', 1.1); },
    yaiw: (g) => { P(g, 'M-12 2 L0 -8 L12 2', null, '#6b4a2b', 4); bow(g, -3, -14, 1.35, COL.iw, '#8b97a3'); },
    yaka: (g) => { bow(g, -2, -13, 1.05, COL.ka, '#fff6a8'); bolt(g, -9, -22, 0.62); bolt(g, 9, -5, 0.5); },
    yado: (g) => { bow(g, -2, -13, 1.05, COL.do, '#8fe04a'); E(g, 12, -13, 2, 2.8, '#8fe04a'); E(g, 15, -8, 1.3, 1.9, '#8fe04a'); },
    hiiw: (g) => { puff(g, 1, -28, 0.55, '#d9d3cf', '#a79f9a'); P(g, 'M-16 2 L-6 -20 L6 -20 L16 2 Z', '#7a5a4c', '#43302a', 1.3); P(g, 'M-6 -20 L6 -20 L9 -11 L5 -13 L3 -5 L-1 -12 L-4 -8 L-8 -14 Z', '#ff6a1f'); E(g, 0, -20, 6, 2.2, '#ffd23f'); },
    hika: (g) => { for (const [x, a, c] of [[-7, -0.35, '#ff5f7e'], [7, 0.35, '#3fa7e8'], [0, 0, '#ffc81f']]) { g.save(); g.translate(x, 0); g.rotate(a); R(g, -3.4, -19, 6.8, 15, 1.5, c, LINE, 1); P(g, 'M-4.6 -18 L0 -26 L4.6 -18 Z', '#fff4d8', LINE, 1); R(g, -3.4, -13, 6.8, 2.6, 0, '#fff9'); g.restore(); } R(g, -12, -5, 24, 7, 2, '#8a5a2b', LINE, 1); },
    hido: (g) => { shroom(g, 0, 1, 1.05, COL.hi); P(g, 'M2 -20 C4 -26 9 -25 10 -28', null, '#6b5439', 1.8); star(g, 10.5, -29, 4.4, '#ffd23f', '#e2571c', 1.4); },
    koiw: (g) => { E(g, 0, -11, 13, 12.5, '#dcecf6', '#7fa6c0', 1.3); E(g, -3, -14, 8.5, 7.5, '#ffffff'); rocky(g, 7, -5, 4, '#a8967f'); P(g, 'M-9 -6 Q-4 -2 2 -3', null, '#b5d3e5', 1.6); },
    koka: (g) => { P(g, 'M-15 -6 C-9 -24 -3 -8 2 -22 C6 -30 12 -20 15 -27 L15 -14 C10 -12 7 -18 3 -10 C-2 -1 -8 -14 -15 1 Z', '#6ee7c0'); P(g, 'M-15 -6 C-9 -24 -3 -8 2 -22 C6 -30 12 -20 15 -27', null, '#c48bff', 2.6); ice(g, 0, 2, 5, 17); bolt(g, 0, -6, 0.42, '#ffe45a'); },
    kodo: (g) => { puff(g, 0, -8, 1.28, '#cdb3ea', '#8f72bd'); E(g, -5, -10, 1.5, 2, '#5a3b86'); E(g, 4, -10, 1.5, 2, '#5a3b86'); P(g, 'M-3 -6 Q-0.5 -4 2 -6', null, '#5a3b86', 1.3); },
    iwka: (g) => { P(g, 'M-9 -23 L-9 -11 A9 9 0 0 0 9 -11 L9 -23', null, '#6d1d1d', 9); P(g, 'M-9 -18 L-9 -11 A9 9 0 0 0 9 -11 L9 -18', null, '#e2463c', 6.4); P(g, 'M-9 -23 L-9 -19.5 M9 -23 L9 -19.5', null, '#eef2f5', 6.4); bolt(g, 0, -24, 0.5); },
    iwdo: (g) => { const c = ['#8b6fb0', '#cdb9e6', '#4c3470']; spire(g, -11, 2, 4.5, 15, c); spire(g, 11, 2, 4.5, 15, c); spire(g, -5, 2, 5, 22, c); spire(g, 6, 2, 5, 21, c); spire(g, 0, 4, 5.5, 26, c); },
    kado: (g) => { shroom(g, 0, 1, 1.05, ['#f3bd2a', '#fff0a6', '#9c6d00']); for (const [x, y] of [[-13, -24], [13, -23], [0, -28]]) E(g, x, y, 2.3, 2.3, '#b47ce6', '#6a349c', 0.8); bolt(g, 0, -13, 0.42, '#8a4fc4'); },
    niji: (g, w) => { ['#ff6a6a', '#ffb13f', '#ffe65a', '#6fd76f', '#58b7f2', '#a77bea'].forEach((c, i) => { g.beginPath(); g.arc(0, -3, 20 - i * 2.3, Math.PI, TAU); g.strokeStyle = c; g.lineWidth = 2.6; g.stroke(); }); for (const i of [0, 1]) { g.save(); g.translate(i ? 8 : -8, 1); g.scale(0.6, 0.6); TOP[w[i]](g); g.restore(); } }
  };
  const colOf = (w, T) => (w.length > 1 ? ['#ffe9a8', '#fff', '#c98a00'] : COL[T[w[0]].el]);
  const aimY = -31;
  // 台つきの砦。原点はマスのまん中。lv が上がると、台がりっぱになる
  function tower(g, w, lv, T) {
    const c = colOf(w, T), cb = w.length > 1 || T[w[0]].of; E(g, 0, 13, 17, 5.5, '#00000030'); const s = grad(g, -4, 15, '#f1ebe0', '#b9ad9c');
    P(g, 'M-14 -3 L14 -3 L16 11 C16 16 -16 16 -16 11 Z', s, '#6f6254', 1.3); P(g, 'M-15 5 L15 5 M-5 -2 L-5 5 M7 -2 L7 5 M-9 5 L-9 13 M2 5 L2 14 M11 5 L11 12', null, '#a2947f', 1); P(g, 'M-14.6 -1 L14.6 -1 L15 4 L-15 4 Z', c[0]); if (lv > 2) P(g, 'M-15.6 9 L15.6 9', null, '#f0b71c', 2.4); if (lv > 5) P(g, 'M-15 4.4 L15 4.4', null, '#f0b71c', 1.8); E(g, 0, -4, 15, 5, '#e6ddcf', '#6f6254', 1.2);
    if (cb) { E(g, 0, -4, 11, 3.3, c[1]); } g.save(); g.translate(0, -4); const z = 0.94 + Math.min(lv, 9) * 0.018; g.scale(z, z); (w.length > 1 ? TOP.niji : TOP[w[0]])(g, w); g.restore();
  }
  function level(g, lv) { if (lv < 2) return; g.save(); g.translate(11, 11); E(g, 0, 0, 8.4, 8.4, '#fff8e2', '#a46f00', 1.3); star(g, -3.4, 0.2, 3.6, '#f0a800'); g.fillStyle = '#5a3c00'; g.font = '800 9.5px "M PLUS Rounded 1c",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lv, 3.4, 0.6); g.restore(); }

  // ---------- 敵（原点は体のまん中、右向き、体の大きさは r=11） ----------
  const eyes = (g, y, c, mad) => { for (const x of [-2, 5.4]) { E(g, x, y, 2.5, 3.1, '#fff'); E(g, x + 0.8, y + 0.4, 1.4, 1.9, c || '#33261f'); } if (mad !== 0) P(g, `M-5 ${y - 4.6} L0.4 ${y - 3} M8.4 ${y - 4.6} L3.2 ${y - 3}`, null, c || '#33261f', 1.3); };
  const blob = (g, a, b, c) => { P(g, 'M-11.5 7 C-13 -6 -7 -11.5 0 -11.5 C7 -11.5 13 -6 11.5 7 C11 11 -11 11 -11.5 7 Z', grad(g, -11, 10, a, b), c, 1.3); P(g, 'M-8 -2 C-7.5 -6 -5 -8.4 -2 -9', null, '#ffffff8c', 2.2); };
  const MON = {
    puni: (g) => { blob(g, '#a7e36a', '#58ad35', '#33701d'); eyes(g, -1); P(g, 'M0 5 Q2 7 4 5', null, '#33261f', 1.2); },
    hashi: (g) => { P(g, 'M-4 -9 C-13 -17 -15 -22 -11 -23 C-7 -23 -1 -16 1 -10 Z', '#ffb3c8', '#a8476a', 1.2); P(g, 'M2 -10 C-3 -20 -3 -26 1 -25 C5 -24 7 -16 6 -9 Z', '#ffb3c8', '#a8476a', 1.2); blob(g, '#ffc3d4', '#ee7fa2', '#a8476a'); eyes(g, -1); P(g, 'M1 4 L3.6 4', null, '#a8476a', 1.6); },
    futo: (g) => { P(g, 'M-15 8 C-17 -8 -9 -14 0 -14 C9 -14 17 -8 15 8 C14 12 -14 12 -15 8 Z', grad(g, -14, 11, '#c3a0ee', '#7c52b8'), '#4a2c7d', 1.4); P(g, 'M-10 3 C-9 9 9 9 11 3', '#e7d6fb'); eyes(g, -3); P(g, 'M-1 4.5 Q2 2.6 5 4.5', null, '#33261f', 1.4); },
    hane: (g) => { for (const s of [-1, 1]) P(g, `M${s * 7} -3 C${s * 14} -15 ${s * 23} -13 ${s * 21} -7 C${s * 23} -4 ${s * 19} -1 ${s * 17} -2 C${s * 16} 2 ${s * 11} 3 ${s * 8} 2 Z`, '#ffffff', '#7d97ac', 1.2); blob(g, '#9fe0f7', '#4aa3cf', '#1f668d'); eyes(g, -1); },
    kame: (g) => { E(g, 11, 2, 6, 5.5, '#b6dc84', '#4e7329', 1.2); P(g, 'M-12 9 L-7 9 M5 9 L10 9', null, '#7fa94d', 5); P(g, 'M-14 7 C-14 -14 10 -14 10 7 Z', grad(g, -11, 8, '#9fb0bd', '#5f7484'), '#33444f', 1.5); P(g, 'M-7 -5 L-1 -8 L5 -4 L4 2 L-5 2 Z M-5 2 L-9 7 M4 2 L7 7 M-7 -5 L-12 -3', null, '#33444f', 1.1); E(g, 13, 0.4, 1.3, 1.8, '#33261f'); },
    futa: (g) => { blob(g, '#ffd36b', '#ee9a2b', '#a05a08'); g.save(); g.beginPath(); g.rect(1.7, -14, 14, 28); g.clip(); blob(g, '#8fd6f5', '#3f97cf', '#a05a08'); g.restore(); P(g, 'M1.7 -11.4 L1.7 9.6', null, '#7a4a10', 1.3); eyes(g, -1); },
    yuki: (g) => { blob(g, '#ffffff', '#bcd9ea', '#6d93ab'); P(g, 'M-10 -6 C-9 -15 9 -15 10 -6 Z', '#4a8fd0', '#23588a', 1.2); R(g, -11, -8, 22, 4, 2, '#fff', '#6d93ab', 1); E(g, 0, -15, 3, 3, '#fff', '#6d93ab', 1); eyes(g, 0.5); },
    iyasi: (g) => { E(g, 0, -15, 7, 2.4, null, '#ffd23f', 2); blob(g, '#fff0f4', '#f7b9cc', '#b0607c'); eyes(g, -1.5, null, 0); P(g, 'M1.6 9 C-5 4.5 -1.6 1 1.6 4 C4.8 1 8 4.5 1.6 9 Z', '#ef4f78'); },
    hino: (g) => { P(g, 'M0 10 C-14 10 -13 -4 -7 -9 C-6 -6 -4 -6 -4 -9 C-4 -15 0 -18 3 -21 C3 -14 12 -11 12 0 C12 7 7 10 0 10 Z', grad(g, -18, 10, '#ffb52e', '#ea4a1a'), '#9c2a08', 1.3); P(g, 'M1 9 C-7 9 -6 1 -2 -1 C2 -4 2 -6 3 -8 C6 -4 9 0 8 4 C7 8 5 9 1 9 Z', '#ffe070'); eyes(g, 0.5); },
    tate: (g) => { blob(g, '#d9c6a0', '#a98954', '#665027'); eyes(g, -2); P(g, 'M-11 -6 C-8 -15 8 -15 11 -6 Z', '#9aa6b1', '#4b5660', 1.2); },
    mogu: (g) => { blob(g, '#b98d68', '#7d563a', '#48301f'); P(g, 'M-11 -4 C-9 -14 9 -14 11 -4 Z', '#ffcf33', '#9c6d00', 1.2); E(g, 2, -10, 3, 2.6, '#fff8cf', '#9c6d00', 1); eyes(g, 0.5); E(g, 8, 4, 2.6, 2, '#ef8fa0'); },
    koze: (g) => { blob(g, '#ffe98a', '#e8ae1c', '#8f6300'); E(g, 1.5, -9, 5, 2.4, '#fff3b8', '#8f6300', 1); eyes(g, -1, null, 0); P(g, 'M-1 5 Q2 8 5 5', null, '#33261f', 1.2); star(g, -7, 3, 3, '#fff8d0'); }
  };
  const shieldOf = (g) => { P(g, 'M5 -5 L17 -5 L17 4 C17 9 12 11 11 12 C10 11 5 9 5 4 Z', '#6f9ad1', '#2c4f7f', 1.4); P(g, 'M11 -5 L11 11 M5 1 L17 1', null, '#dce9f8', 1.8); };
  const crown = (g, y, z) => { g.save(); g.translate(0, y); g.scale(z || 1, z || 1); P(g, 'M-7 0 L-8 -8 L-3.5 -4 L0 -10 L3.5 -4 L8 -8 L7 0 Z', '#ffd23f', '#96660a', 1); E(g, 0, -2.5, 1.5, 1.5, '#ef4f5f'); g.restore(); };
  const mouth = (g, y) => P(g, `M-4 ${y} Q2 ${y - 3} 8 ${y}`, null, '#33261f', 1.3);
  const BOSS = {
    b0: (g) => { blob(g, '#8ad957', '#37902a', '#1f5a17'); E(g, -8, 4, 1.8, 1.4, '#2f7f22'); E(g, 9, 6, 1.5, 1.1, '#2f7f22'); eyes(g, -2); mouth(g, 5); crown(g, -10); },
    b1: (g) => { E(g, 11, 3, 6.5, 6, '#c9d98a', '#5e6f29', 1.1); P(g, 'M-12 9 L-7 9 M4 9 L9 9', null, '#8fa04b', 5); P(g, 'M-15 7 C-15 -15 10 -15 10 7 Z', grad(g, -11, 8, '#d9b25a', '#8c5f1e'), '#4c310b', 1.3); for (const [x, y] of [[-10, -5], [-4, -10], [3, -9]]) P(g, `M${x - 3} ${y + 2} L${x - 1} ${y - 6} L${x + 3} ${y + 1} Z`, '#fff1cf', '#4c310b', 0.9); E(g, 13, 1, 1.4, 1.9, '#33261f'); crown(g, -13.5, 0.7); },
    b2: (g) => { P(g, 'M-3 12 L-7 8 L7 7 L-10 3 L10 1 L-12 -4 L12 -6 L-10 -11 L11 -12 L13 -6 L11 1 L8 7 L3 12 Z', grad(g, -12, 12, '#f1d28a', '#bd8a3c'), '#7c541a', 1.2); eyes(g, -4); mouth(g, 2); crown(g, -11); },
    b3: (g) => { E(g, 0, 0, 12, 11.5, grad(g, -11, 11, '#ffffff', '#b4d4e8'), '#5f8aa5', 1.3); P(g, 'M-9 6 Q0 11 9 6', '#9fc5dd'); eyes(g, -2, '#1c4664'); mouth(g, 5); for (const x of [-6, 0, 6]) ice(g, x, -9, 1.9, x ? 6 : 8, x * 0.05); },
    b4: (g) => { P(g, 'M-12 8 L-13 -3 L-7 -11 L2 -12 L11 -8 L13 2 L10 10 L-8 11 Z', grad(g, -12, 11, '#6e5149', '#3c2a26'), '#231614', 1.3); P(g, 'M-11 3 L-6 5 L-3 1 L2 7 L7 4 L12 6 M-8 -8 L-5 -6 L-3 -10', null, '#ff7a1f', 2); eyes(g, -3, '#b3250a'); flame(g, 0, -10, 0.42); flame(g, -6, -9, 0.3); flame(g, 6, -9, 0.32); },
    b5: (g) => { blob(g, '#6a63b8', '#322c70', '#1b1747'); P(g, 'M-10 -6 C-8 -16 6 -18 15 -12 C10 -12 9 -9 10 -5 Z', '#ffd98a', '#8a6410', 1.1); star(g, 15, -11, 3.2, '#fff6c0', '#8a6410', 1); eyes(g, 0, '#1b1747'); mouth(g, 6); },
    b6: (g) => { puff(g, 0, 1, 1.05, '#8d9bb5', '#4d5a76'); bolt(g, -5, 11, 0.5); bolt(g, 6, 11, 0.5); eyes(g, -3, '#232d44'); mouth(g, 2.4); crown(g, -11, 0.85); },
    b7: (g) => { E(g, 0, 0, 12, 11.5, grad(g, -11, 11, '#4c3c96', '#1a1240'), '#0f0a2a', 1.3); star(g, -7, 5, 2, '#ffe98a'); star(g, 8, 6, 1.6, '#9fe8ff'); star(g, -5, -7, 1.5, '#ffb0e0'); eyes(g, -2, '#3a0f4a'); P(g, 'M-4 3.4 L8 3.4 L6 7.6 L-2 7.6 Z', '#ff7fa8', '#0f0a2a', 1); P(g, 'M-2 3.6 L-0.8 5.4 L0.4 3.6 M3.6 3.6 L4.8 5.4 L6 3.6', '#fff'); g.save(); g.rotate(-0.25); P(g, 'M-17 1 C-17 6 17 6 17 1', null, '#ffc94a', 2); g.restore(); }
  };
  const monster = (g, k) => (MON[k] || BOSS[k])(g);

  // ---------- 景色 ----------
  const LAND = {
    mori: { a: '#a9d977', b: '#9ed06c', road: '#e6cd9c', rim: '#b79a63', leaf: '#5fa53e' }, kawa: { a: '#b5dd86', b: '#a9d47a', road: '#dfd0b0', rim: '#a79370', leaf: '#4f9f5a' }, suna: { a: '#f0d99c', b: '#ebd18f', road: '#d9a866', rim: '#a87838', leaf: '#7fae4a' }, yuki: { a: '#eef6fb', b: '#e1eef6', road: '#c9d3de', rim: '#8fa3b8', leaf: '#7fb0a0' },
    yama: { a: '#c5a594', b: '#bb9987', road: '#8f7468', rim: '#5d463c', leaf: '#a8683a' }, yoru: { a: '#5f7fa0', b: '#567596', road: '#a79fc0', rim: '#484670', leaf: '#3c6b78' }, kumo: { a: '#dff1fd', b: '#d0e9fa', road: '#fff3c9', rim: '#d0b46a', leaf: '#a9d4ee' }, hosi: { a: '#5b4b91', b: '#534488', road: '#b9a5e0', rim: '#32275f', leaf: '#8f7ad0' }
  };
  function tuft(g, id, x, y, r, L) {   // 小さなかざり。砦を置けるマスなので、じゃまに見えないほど小さくする
    if (id === 'suna') { P(g, `M${x - 5} ${y} q3 -2 5 0 q3 2 5 0`, null, '#d3b26b', 1.4); } else if (id === 'yuki') { E(g, x, y, 3.5, 1.5, '#fff'); E(g, x + 4, y + 1, 2, 1, '#cfe0ec'); } else if (id === 'hosi') star(g, x, y, 1.6 + r, '#d8c8ff'); else if (id === 'kumo') { E(g, x, y, 5, 2.4, '#fff'); E(g, x + 4, y - 1.4, 3, 2, '#fff'); } else if (id === 'yama') { P(g, `M${x - 3} ${y + 2} l2 -4 l4 1 l1 3 z`, '#a88675'); }
    else { P(g, `M${x - 3} ${y} l-2 -4 M${x} ${y} l0 -5.5 M${x + 3} ${y} l2 -4`, null, L.leaf, 1.5); if (r > 0.7) E(g, x + 7, y - 2, 1.8, 1.8, id === 'yoru' ? '#9fd0ff' : r > 0.85 ? '#fff' : '#ffd84a'); }
  }
  // ステージのまわり（画面がステージより広いときの余白）。地面の続きと、砦を置けないことが分かる茂みなど
  function ground(g, id, F, x0, y0, x1, y1) { const L = LAND[id], C = F.C; g.fillStyle = L.a; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillStyle = L.b; for (let j = Math.floor(y0 / C); j * C < y1; j++) for (let i = Math.floor(x0 / C); i * C < x1; i++) if ((i + j) & 1) g.fillRect(i * C, j * C, C, C); }
  const WILD = { mori: ['#4f9a38', '#69b84c'], kawa: ['#438f4e', '#5fb06a'], suna: ['#b98a4c', '#d6ab69'], yuki: ['#8db4ab', '#f4fafd'], yama: ['#6d5046', '#8d6a5c'], yoru: ['#2f5965', '#427685'], kumo: ['#a9d4ee', '#ffffff'], hosi: ['#6a55b0', '#9a84dc'] };
  function wild(g, id, F, x0, y0, x1, y1) {
    const c = WILD[id], r = F.rng(77), rocky = id === 'suna' || id === 'yama' || id === 'hosi', one = (x, y, z) => {
      if (rocky) { P(g, `M${x - 15 * z} ${y + 10 * z} L${x - 12 * z} ${y - 4 * z} L${x - 3 * z} ${y - 15 * z} L${x + 8 * z} ${y - 10 * z} L${x + 15 * z} ${y + 2 * z} L${x + 14 * z} ${y + 10 * z} Z`, c[0], LINE, 2); P(g, `M${x - 9 * z} ${y - 3 * z} L${x - 2 * z} ${y - 11 * z} L${x + 5 * z} ${y - 7 * z} L${x - 2 * z} ${y + 2 * z} Z`, c[1]); }
      else { for (const [a, b, q, k] of [[0, 0, 15.4, LINE], [-9, 4, 11.4, LINE], [9, 4, 11.4, LINE], [0, 0, 13.6, c[0]], [-9, 4, 9.6, c[0]], [9, 4, 9.6, c[0]], [-4, -5, 6, c[1]], [6, -1, 3.6, c[1]]]) E(g, x + a * z, y + b * z, q * z, q * z * 0.94, k); }
    };
    for (let y = Math.floor(y0 / 23) * 23, j = 0; y < y1 + 20; y += 23, j++) for (const s of [-1, 1]) for (let k = 0; ; k++) { const d = 20 + k * 26 + (j % 2) * 9 + r() * 4, x = s < 0 ? -d : F.VW + d; if (x < x0 - 24 || x > x1 + 24) break; one(x, y + r() * 5, 0.86 + r() * 0.2); }
  }
  function back(g, G, id, F) {
    const L = LAND[id], C = F.C, W = F.VW, H = G.vh, r = F.rng(G.seed + 3); g.fillStyle = L.a; g.fillRect(0, 0, W, H); g.fillStyle = L.b; for (let j = 0; j < G.rows; j++) for (let i = 0; i < F.COLS; i++) if ((i + j) % 2) g.fillRect(i * C, j * C, C, C);
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, q = r(); if (!G.way.has(F.key(Math.floor(x / C), Math.floor(y / C)))) tuft(g, id, x, y, q, L); }
    const line = (w, c, oy) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; for (const p of G.paths) { g.beginPath(); let a = null; for (const q of p.S) { const x = q.x, y = q.y + (oy || 0); if (!a && y <= 0) g.moveTo(x, y - 400); else if (!a || F.hyp(a[0] - x, a[1] - y) > 1) g.moveTo(x, y); a = [x + q.dx * q.l, y + q.dy * q.l]; g.lineTo(a[0], a[1]); } g.stroke(); } };
    line(36, '#00000022', 3); line(35, L.rim); line(30, L.road); for (let i = 0; i < 70; i++) { const p = G.paths[i % G.paths.length], q = F.at(p, r() * p.len); E(g, q[0] + (r() - 0.5) * 20, q[1] + (r() - 0.5) * 20, 1 + r() * 1.6, 0.8 + r(), L.rim + '77'); }
    for (const k in G.zone) { const z = G.zone[k], x = (k % F.COLS) * C + C / 2, y = Math.floor(k / F.COLS) * C + C / 2; if (z.k === 'doro') { E(g, x, y, 21, 13, '#7a5433'); E(g, x - 5, y - 2, 9, 4, '#946a43'); E(g, x + 8, y + 4, 3.4, 2, '#5f3f25'); } else for (const d of [-9, 3]) P(g, `M${x + d * z.d} ${y - 8} l${8 * z.d} 8 l${-8 * z.d} 8`, null, '#fff', 4); }
    for (const k in G.tiles) { const x = (k % F.COLS) * C, y = Math.floor(k / F.COLS) * C, c = { aka: ['#ff8a7a', '#c22f1e'], ao: ['#8ecbff', '#1d6ec0'], ki: ['#ffe36a', '#b98600'] }[G.tiles[k]]; R(g, x + 2, y + 2, C - 4, C - 4, 9, c[0], c[1], 2.4); tileMark(g, G.tiles[k], x + C / 2, y + C / 2); }
    for (const [i, j] of G.lamps) lamp(g, i * C + C / 2, j * C + C / 2);
    const W0 = G.road.warp; if (W0 >= 0) { const p = G.paths[0]; for (let i = 1; i < p.S.length; i++) { const a = p.S[i - 1], b = p.S[i], ex = a.x + a.dx * a.l, ey = a.y + a.dy * a.l; if (F.hyp(ex - b.x, ey - b.y) > 1) { hole(g, ex, ey); hole(g, b.x, b.y); } } }
  }
  function tileMark(g, k, x, y) { g.save(); g.translate(x, y); if (k === 'aka') P(g, 'M-7 8 L6 -7 M6 -7 L0 -7 M6 -7 L6 -1 M-8 2 L-2 8', null, '#fff', 3.2); else if (k === 'ao') { E(g, 0, 0, 9, 9, null, '#fff', 2.6); E(g, 0, 0, 3, 3, '#fff'); } else P(g, 'M-7 -7 L0 0 L-7 7 M1 -7 L8 0 L1 7', null, '#fff', 3.2); g.restore(); }
  const hole = (g, x, y) => { E(g, x, y, 17, 15, '#6a46b8'); E(g, x, y, 13, 11, '#3f2486'); E(g, x, y, 8, 6.6, '#1c0f4a'); E(g, x, y, 17, 15, null, '#c9a8ff', 1.8); };
  const lamp = (g, x, y) => { E(g, x, y, 84, 84, '#ffe79a1f'); E(g, x, y, 50, 50, '#ffe79a26'); E(g, x, y + 14, 9, 3.4, '#0003'); R(g, x - 2, y - 6, 4, 20, 1, '#4a3f52'); R(g, x - 7, y - 20, 14, 15, 3, '#ffe58a', '#4a3f52', 2); P(g, `M${x - 9} ${y - 20} L${x} ${y - 27} L${x + 9} ${y - 20} Z`, '#4a3f52'); };
  const rock = (g) => { E(g, 0, 12, 15, 4.5, '#0003'); rocky(g, 0, 0, 14, '#a5a39a'); P(g, 'M-12 -6 C-9 -14 2 -15 9 -10 C5 -6 1 -9 -2 -5 C-5 -2 -9 -2 -12 -6 Z', '#79ad4c'); };
  const box = (g) => { E(g, 0, 13, 16, 4.5, '#0003'); R(g, -14, -4, 28, 17, 2, '#b3722f', '#5b3510', 1.5); P(g, 'M-15 -4 C-15 -15 15 -15 15 -4 Z', '#d08b3d', '#5b3510', 1.5); P(g, 'M-9 -11 L-9 13 M9 -11 L9 13', null, '#f0c043', 3); R(g, -4, -6, 8, 8, 2, '#ffe07a', '#7a5200', 1.2); };
  // 木の実は、星がたまると種類がふえる
  const FRUIT = [(g) => { E(g, 0, 0, 4.4, 4.2, g.fillStyle); E(g, -1.4, -1.4, 1.2, 1.1, '#fffa'); P(g, 'M0 -4 L1 -6.4', null, '#5b3a18', 1.2); }, (g) => { star(g, 0, 0, 5.4, g.fillStyle, '#0003', 1); }, (g) => { P(g, 'M0 5 C-8.5 -0.6 -4.6 -6.2 0 -2.6 C4.6 -6.2 8.5 -0.6 0 5 Z', g.fillStyle); E(g, -2.6, -2, 1.1, 1, '#fffa'); }, (g) => { const f = g.fillStyle; E(g, -2.6, 1.6, 2.9, 2.9, f); E(g, 2.8, 1.8, 2.9, 2.9, f); P(g, 'M-2.6 -1 L0.6 -6 L2.8 -1', null, '#5b3a18', 1); }, (g) => { const f = g.fillStyle; for (let i = 0; i < 5; i++) E(g, Math.cos(i * TAU / 5) * 2.9, Math.sin(i * TAU / 5) * 2.9, 2.1, 2.1, f); E(g, 0, 0, 1.7, 1.7, '#fff6b0'); }, (g) => { const f = g.fillStyle; R(g, -3.4, -3, 6.8, 7, 2.6, f, '#0003', 0.8); P(g, 'M-3.4 0 L3.4 0', null, '#fff8', 1.4); R(g, -1.6, -5.6, 3.2, 2.4, 1, '#8a5a2b'); }];
  const fruitCol = (i) => (i ? `hsl(${(i * 137.5 + 2) % 360} 88% ${[56, 66, 76][i % 3]}%)` : '#ea3f3a');
  const fruit = (g, i) => { g.save(); g.fillStyle = fruitCol(i); FRUIT[i % FRUIT.length](g); g.restore(); };
  const SPOT = [[-14, -22], [13, -25], [0, -36], [-25, -10], [24, -12], [-3, -14], [-19, -35], [19, -38], [9, -8], [-11, -3], [32, -24], [-33, -23], [2, -47], [14, -2], [-27, -30]];
  function tree(g, id, n, fr) { const L = LAND[id], a = id === 'yuki' ? '#8fc0a8' : id === 'hosi' ? '#7ccfc0' : '#57a83d', b = id === 'yuki' ? '#6a9f88' : id === 'hosi' ? '#4b9f95' : '#3f8a2c', c = id === 'yuki' ? '#d5eee3' : '#8fd163'; E(g, 0, 13, 27, 7, '#0003'); P(g, 'M-7 13 C-5 2 -6 -4 -9 -10 L9 -10 C6 -4 5 2 8 13 C4 10 -3 10 -7 13 Z', '#8d5f38', '#56361a', 1.3); for (const [x, y, r] of [[-22, -18, 17], [22, -20, 17], [0, -30, 23], [-12, -8, 13], [13, -9, 13]]) E(g, x, y, r + 1.4, r + 0.6, b); for (const [x, y, r] of [[-22, -20, 15], [22, -22, 15], [0, -32, 21], [-12, -10, 11.5], [13, -11, 11.5]]) E(g, x, y, r, r, a); for (const [x, y, r] of [[-26, -26, 6], [-5, -42, 8], [19, -29, 6]]) E(g, x, y, r, r * 0.7, c + '99'); for (let i = 0; i < Math.min(n, SPOT.length); i++) { g.save(); g.translate(SPOT[i][0], SPOT[i][1]); fruit(g, fr || 0); g.restore(); } }

  // ---------- 手伝い役（顔）・わざ ----------
  const face = (g, f, s) => E(g, 0, 2, 21, 18, f, s, 1.5), two = (g, y, d) => { for (const x of [-d, d]) { E(g, x, y, 2.5, 3.2, '#33261f'); E(g, x - 0.8, y - 1.1, 0.9, 1, '#fff'); } }, cheek = (g, y, d) => { for (const x of [-d, d]) E(g, x, y, 3.4, 2.1, '#ff9d9d90'); }, smile = (g, y) => P(g, `M-4 ${y} Q-2 ${y + 3} 0 ${y} Q2 ${y + 3} 4 ${y}`, null, '#33261f', 1.4);
  const HELP = {
    risu: (g) => { P(g, 'M12 20 C34 22 36 -6 24 -16 C18 -21 12 -14 17 -9 C23 -3 20 8 12 10 Z', '#c77b3c', '#7a431a', 1.5); E(g, -13, -13, 5, 6, '#c77b3c', '#7a431a', 1.4); E(g, 11, -13, 5, 6, '#c77b3c', '#7a431a', 1.4); E(g, -1, 2, 19, 17, '#d98d4c', '#7a431a', 1.5); E(g, -1, 9, 12, 8.5, '#fff0da'); two(g, 1, 8); E(g, -1, 6, 2.2, 1.6, '#5a2f12'); smile(g, 8.5); cheek(g, 8, 13); },
    kuma: (g) => { for (const x of [-15, 15]) { E(g, x, -12, 7.5, 7.5, '#a56f4a', '#6b4226', 1.5); E(g, x, -11, 3.6, 3.6, '#e3b48d'); } face(g, '#b57f58', '#6b4226'); E(g, 0, 8.5, 9, 6.8, '#f2d9bd'); two(g, 1, 9); E(g, 0, 5.5, 3, 2.1, '#3b2415'); smile(g, 8.5); cheek(g, 8, 15); },
    usagi: (g) => { for (const x of [-8, 8]) { E(g, x, -20, 5.4, 14, '#fff', '#a79aa5', 1.5, x * 0.02); E(g, x, -19, 2.5, 9.5, '#ffc2cf', null, 0, x * 0.02); } face(g, '#fff', '#a79aa5'); two(g, 1, 9); E(g, 0, 6, 2.2, 1.6, '#ef7f95'); smile(g, 8.5); cheek(g, 8, 14); },
    fukuro: (g) => { E(g, 0, 1, 21, 20, '#9a7a5c', '#58412c', 1.5); P(g, 'M-20 -6 C-14 -18 14 -18 20 -6 C12 -13 5 -10 0 -3 C-5 -10 -12 -13 -20 -6 Z', '#6f543b'); for (const x of [-8.5, 8.5]) { E(g, x, 0, 9, 9, '#fff6e3', '#58412c', 1); E(g, x, 0.5, 4, 4.4, '#33261f'); E(g, x - 1.3, -1, 1.3, 1.4, '#fff'); } P(g, 'M-3.4 5 L3.4 5 L0 11 Z', '#f6ae2e', '#9a6508', 1); },
    kitsune: (g) => { for (const s of [-1, 1]) { P(g, `M${s * 6} -12 L${s * 19} -25 L${s * 21} -4 Z`, '#ee8a35', '#8d4310', 1.5); P(g, `M${s * 12} -12 L${s * 18} -20 L${s * 19} -7 Z`, '#4a2b1c'); } P(g, 'M-22 -3 C-20 -16 20 -16 22 -3 C18 9 8 13 0 21 C-8 13 -18 9 -22 -3 Z', '#f0913c', '#8d4310', 1.5); P(g, 'M-20 2 C-12 1 -6 5 0 10 C6 5 12 1 20 2 C15 11 7 14 0 21 C-7 14 -15 11 -20 2 Z', '#fff4e4'); two(g, -1, 9); E(g, 0, 17, 3, 2.3, '#33261f'); },
    hari: (g) => { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = Math.PI * 0.86 + i * Math.PI * 1.28 / 22, d = i % 2 ? 20 : 27; g.lineTo(Math.cos(a) * d, 1 + Math.sin(a) * d); } g.closePath(); g.fillStyle = '#7d6350'; g.fill(); g.strokeStyle = '#4a372a'; g.lineWidth = 1.4; g.stroke(); E(g, 0, 6, 17, 14, '#f5dcbb', '#8b6a4a', 1.4); two(g, 4, 7.5); E(g, 0, 9, 2.8, 2.1, '#33261f'); smile(g, 12); cheek(g, 11, 12); },
    tanu: (g) => { for (const x of [-15, 15]) { E(g, x, -12, 6.5, 6.5, '#6b5140', '#3f2d22', 1.5); E(g, x, -11, 3, 3, '#c9a98a'); } face(g, '#b08d6c', '#4f3a2b'); for (const s of [-1, 1]) E(g, s * 9.5, 2, 8, 6.4, '#584032', null, 0, s * 0.5); E(g, 0, 10, 7.5, 5.6, '#f4e2c8'); for (const x of [-8.5, 8.5]) { E(g, x, 1, 3, 3.5, '#fff'); E(g, x, 1.4, 1.9, 2.5, '#2b1e16'); } E(g, 0, 7.4, 2.8, 2, '#2b1e16'); smile(g, 10.4); },
    kaeru: (g) => { for (const x of [-11, 11]) { E(g, x, -12, 8.5, 8.5, '#6fbf4a', '#35701f', 1.5); E(g, x, -12.5, 5.5, 5.8, '#fff'); E(g, x, -12, 3, 3.6, '#22301a'); } E(g, 0, 3, 22, 16, '#7ecb56', '#35701f', 1.5); P(g, 'M-12 6 Q0 15 12 6', null, '#35701f', 1.8); cheek(g, 5, 16); }
  };
  const SP = { inseki: (g) => { P(g, 'M16 -18 L-2 4 L6 9 Z', '#ffb13f'); P(g, 'M12 -20 L-8 -2 L0 6 Z', '#ffe07a'); star(g, -5, 6, 11, '#ffd23f', '#b06a00', 2); }, fubuki: (g) => { for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); P(g, 'M0 -16 L0 16 M-5 -12 L0 -7 L5 -12 M-5 12 L0 7 L5 12', null, '#2f8fd0', 3); g.restore(); } }, kaze: (g) => P(g, 'M-15 -6 L8 -6 C15 -6 15 -16 8 -15 M-15 1 L13 1 M-15 8 L4 8 C11 8 11 17 4 16', null, '#3aa58a', 3.4), ouen: (g) => { P(g, 'M-12 15 L-12 -15', null, '#8a5a2b', 3); P(g, 'M-11 -15 C-3 -19 4 -10 14 -14 L14 1 C4 5 -3 -4 -11 0 Z', '#ff6a6a', '#a32626', 1.5); star(g, 2, -7, 5, '#fff'); }, minori: (g) => { g.save(); g.scale(2.7, 2.7); fruit(g, 0); g.restore(); E(g, 9, 9, 7, 7, '#ffd23f', '#a46f00', 1.6); } };
  const coin = (g, r) => { E(g, 0, 0, r, r, '#ffd23f', '#a46f00', r * 0.18); E(g, 0, 0, r * 0.6, r * 0.6, null, '#d99b00', r * 0.16); };
  root.FortArt = { E, P, R, star, COL, LINE, tower, level, monster, shieldOf, back, ground, wild, rock, box, tree, fruit, hole, lamp, tileMark, LAND, help: (g, k) => HELP[k](g), spell: (g, k) => SP[k](g), coin, bolt, flame, puff, rocky, ice };
})(window);
