// ぶらぶらジャングル：絵（モク・つた・景色・実・ボス）。画面の動きや操作は ui.js
(function () {
  'use strict';
  const TAU = Math.PI * 2, FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
  const E = (g, x, y, a, b, f, t) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b === undefined ? a : b), t || 0, 0, TAU); g.fillStyle = f; g.fill(); };
  const R = (g, x, y, w, h, r, f) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fillStyle = f; g.fill(); };
  const L = (g, p, c, w) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const P = (g, p, f) => { g.beginPath(); p.forEach((q) => g.lineTo(q[0], q[1])); g.closePath(); g.fillStyle = f; g.fill(); };
  const T = (g, t, x, y, s, f, o, al) => { g.font = `800 ${s}px ${FONT}`; g.textAlign = al || 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = s * 0.32; g.strokeText(t, x, y); } g.fillStyle = f; g.fillText(t, x, y); };
  const V = (g, x0, y0, x1, y1, c) => { const l = g.createLinearGradient(x0, y0, x1, y1); c.forEach((q, i) => l.addColorStop(i / (c.length - 1), q)); return l; };
  const glow = (g, x, y, r, c, a) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(1, c.slice(0, 7) + '00'); g.save(); g.globalAlpha *= a || 1; g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  const rng = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function leaf(g, x, y, l, a, c, c2, w) { g.save(); g.translate(x, y); g.rotate(a); w = w || 0.3; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -l * w, l * 0.7, -l * w, l, 0); g.bezierCurveTo(l * 0.7, l * w, l * 0.25, l * w, 0, 0); g.fillStyle = c; g.fill(); if (c2) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -l * w, l * 0.7, -l * w, l, 0); g.fillStyle = c2; g.fill(); } g.restore(); }
  function star(g, x, y, r, c) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.strokeStyle = c; g.lineJoin = 'round'; g.lineWidth = r * 0.25; g.fill(); g.stroke(); }

  // ---------- 時間ごとの色：空4色・遠い木・中くらいの木・近い幹2色・葉4色・日ざし・水2色・画面の地 ----------
  const PALS = {
    asa: { sky: ['#fff6cf', '#d3f3c4', '#93d8b8', '#4faa9c'], far: '#b4e2ba', mid: '#8fcaa0', trunk: ['#8fbd84', '#6fa374'], moss: '#a9dc7a', leaf: ['#2f8a4c', '#3d9f52', '#56b65a', '#7fcf5e'], sun: '#fff2a8', water: ['#7fe0d0', '#1f7f8c'], bg: '#2c6e5c' },
    hiru: { sky: ['#eafcff', '#c8f2dc', '#8ad8bf', '#3f9f9a'], far: '#a9dfc6', mid: '#7cc4a4', trunk: ['#86b58a', '#62977a'], moss: '#8fd68a', leaf: ['#23805a', '#2f9a62', '#46b36c', '#74cf7a'], sun: '#fffbd8', water: ['#7ad8e8', '#1f7499'], bg: '#256a66' },
    kiri: { sky: ['#eef4e2', '#c3ddc6', '#86b8a8', '#3f7f80'], far: '#aecfbc', mid: '#83b09c', trunk: ['#7ea58c', '#557f70'], moss: '#94c486', leaf: ['#24694c', '#2f7f56', '#459665', '#6fb277'], sun: '#fffde0', water: ['#7cc6c0', '#1d6470'], bg: '#235650' },
    arashi: { sky: ['#8f8ab8', '#7f93b0', '#5f8a96', '#2f5a68'], far: '#8298ae', mid: '#647f94', trunk: ['#6d8590', '#4a6270'], moss: '#7fa58c', leaf: ['#1f5648', '#2c6c55', '#3f8463', '#5e9c72'], sun: '#cfd4ff', water: ['#5a98a8', '#173f58'], bg: '#2a4654' },
    yuhi: { sky: ['#ffe3a0', '#ffd28e', '#e8b98a', '#7f9a7c'], far: '#e6c795', mid: '#bda67a', trunk: ['#a48a62', '#7c6a4e'], moss: '#c2b866', leaf: ['#5f7a34', '#7f9a3c', '#a8b048', '#d8c25a'], sun: '#fff0b0', water: ['#f0c890', '#5a7f80'], bg: '#5f6a42' }
  };
  function trunk(g, x, w, h, c1, c2, seed, moss) { const r = rng(seed); R(g, x - w / 2, -4, w, h + 8, 0, V(g, x - w / 2, 0, x + w / 2, 0, [c2, c1, c1, c2])); for (let k = 0; k < w * 0.3; k++) { const xx = x + (r() - 0.5) * w * 0.75, yy = r() * h; L(g, [[xx, yy], [xx + (r() - 0.5) * 3, yy + 16 + r() * 40]], c2, 1.4); } if (moss) for (let k = 0; k < h / 26; k++) { const yy = r() * h; leaf(g, x - w * 0.46 + r() * w * 0.3, yy, 7 + r() * 8, Math.PI / 2 + (r() - 0.5) * 2, moss); } }
  function bunch(g, w, h, n, sz, cols, seed) { const r = rng(seed); for (let k = 0; k < n; k++) { const d = k / n, x = (r() - 0.5) * w * (1 - d * 0.25), y = (r() * 0.55 + (1 - d) * 0.45) * h - h * 0.35; leaf(g, x, y, sz * (0.65 + r() * 0.6), Math.PI / 2 + x / w * -1.4 + (r() - 0.5) * 1.6, cols[Math.min(3, Math.floor(d * 4 * (0.6 + r() * 0.5)))], '#ffffff18'); } }
  // いちばん奥：空と、もやの中の木（横につながる）
  function farPic(g, w, h, p) {
    g.fillStyle = V(g, 0, 0, 0, h, p.sky); g.fillRect(0, 0, w, h); const wrap = (f) => { for (const d of [-w, 0, w]) { g.save(); g.translate(d, 0); f(); g.restore(); } };
    wrap(() => glow(g, w * 0.7, h * 0.12, w * 0.55, p.sun + 'ff', 0.85));
    const n = 9; for (let k = 0; k < n; k++) { const x = w * (k + 0.5) / n + ((k * 37) % 17) - 8, q = 13 + (k * 7) % 11; R(g, x - q / 2, 0, q, h, 0, p.far); }
    wrap(() => { const r = rng(7); for (let k = 0; k < 90; k++) leaf(g, r() * w, h * 0.16 * (1 - r() * r()), 30 + r() * 22, Math.PI / 2 + (r() - 0.5) * 1.8, p.far); for (let k = 0; k < 46; k++) leaf(g, w * k / 46, h * 0.86 + Math.sin(k) * 14, 44, -Math.PI / 2 + Math.sin(k * 3) * 0.7, p.far); });
    g.fillStyle = V(g, 0, h * 0.4, 0, h * 0.85, ['#ffffff00', '#ffffff66', '#ffffff00']); g.fillRect(0, h * 0.4, w, h * 0.45);
  }
  // 中ほど：木と葉のかげ（横につながる・すきまは透明）
  function midPic(g, w, h, p) {
    const wrap = (f) => { for (const d of [-w, 0, w]) { g.save(); g.translate(d, 0); f(); g.restore(); } };
    for (const [x, q] of [[0.13, 34], [0.47, 24], [0.8, 40]]) { R(g, w * x - q / 2, 0, q, h, 0, p.mid); for (let k = 0; k < 4; k++) { const y = h * (0.12 + k * 0.23) + q, d = k % 2 ? 1 : -1; g.beginPath(); g.moveTo(w * x, y); g.quadraticCurveTo(w * x + d * 50, y - 6, w * x + d * 84, y - 34); g.strokeStyle = p.mid; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(); } }
    wrap(() => { const r = rng(11); for (const [x, q] of [[0.13, 34], [0.47, 24], [0.8, 40]]) for (let k = 0; k < 4; k++) { const y = h * (0.12 + k * 0.23) + q - 34, d = k % 2 ? 1 : -1; for (let i = 0; i < 9; i++) leaf(g, w * x + d * 84 + (r() - 0.5) * 44, y + (r() - 0.5) * 24, 22 + r() * 12, Math.PI / 2 + (r() - 0.5) * 2.4, p.mid); } });
  }

  // ---------- モク。手が原点（つかまっているとき）／体の中心が原点（空中） ----------
  const LOOK = { fur: '#a5663a', line: '#5e331c', hi: '#c98a55', face: '#ffe2bb', scarf: '#f0483e', scarf2: '#b92d2c' };
  const lerp = (a, b, u) => a + (b - a) * u, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  function limb(g, S, H, b, w, A, D) { const dx = H[0] - S[0], dy = H[1] - S[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d * b, ny = dx / d * b; g.beginPath(); g.moveTo(S[0], S[1]); g.bezierCurveTo(S[0] + dx * 0.3 + nx, S[1] + dy * 0.3 + ny, S[0] + dx * 0.72 + nx, S[1] + dy * 0.72 + ny, H[0], H[1]); g.lineCap = 'round'; g.strokeStyle = D; g.lineWidth = w + 5; g.stroke(); g.strokeStyle = A; g.lineWidth = w; g.stroke(); }
  // o = { hang:0..1（手を上に）, cl:上り下りの手の動き, leg:足のゆれ, wind:スカーフのなびき, mood }
  function moku(g, o) {
    const c = o.look || LOOK, A = typeof c.fur === 'function' ? c.fur(g) : c.fur, D = c.line, F = c.face, u = o.hang, lg = o.leg || 0, cl = o.cl || 0, wv = o.wind || 0;
    g.save(); if (o.hands) g.translate(-3, 88);
    const pad = (p, r) => { E(g, p[0], p[1], r + 2.4, r + 2.4, D); E(g, p[0], p[1], r, r, F); };
    const tail = [[-8, 10], [-46, 26 + wv * 6], [-58, -14 + wv * 8], [-34, -20 + wv * 10]]; g.lineCap = 'round'; for (const [s, w] of [[D, 10], [A, 5.5]]) { g.beginPath(); g.moveTo(tail[0][0], tail[0][1]); g.bezierCurveTo(tail[1][0], tail[1][1], tail[2][0], tail[2][1], tail[3][0], tail[3][1]); g.strokeStyle = s; g.lineWidth = w; g.stroke(); }
    const f1 = mix([-44, 24], [-6 + lg * 13, 46], u), f2 = mix([12, 35], [29 + lg * 11, 38 - lg * 6], u), h1 = mix([-42, -46], [-2, -77 - cl * 9], u), h2 = mix([50, -44], [4, -90 + cl * 9], u);
    limb(g, [-6, 13], f1, lerp(-6, 8, u), 9, A, D); pad(f1, 5.5); limb(g, [-4, -23], h1, lerp(-5, -12, u), 8, A, D);
    if (u > 0.5) limb(g, [12, -18], h2, 17, 8, A, D);
    E(g, 0, -4, 19.5, 25.5, D); E(g, 0, -4, 17, 23, A); E(g, 3, 0, 11, 16, F);
    const s1 = Math.sin((o.t || 0) * 9) * 4 * (1 + wv); g.beginPath(); g.moveTo(-10, -22); g.bezierCurveTo(-34, -30 - s1, -44, -14 + s1, -66, -26 + s1 - wv * 6); g.bezierCurveTo(-56, -12, -40, -2 + s1, -10, -14); g.fillStyle = c.scarf2; g.fill(); g.beginPath(); g.moveTo(-10, -23); g.bezierCurveTo(-30, -26 + s1, -40, -8 - s1, -58, -10 - s1 - wv * 6); g.bezierCurveTo(-44, -2, -30, -6, -8, -15); g.fillStyle = c.scarf; g.fill();
    limb(g, [7, 12], f2, lerp(-9, -9, u), 9, A, D); pad(f2, 5.5); if (u > 0.5) { pad(h2, 6); pad(h1, 5.5); } else pad(h1, 5.5);
    head(g, 4, -42, c, o.mood, o.look2 || 0);
    if (u <= 0.5) { limb(g, [10, -18], h2, 6, 8, A, D); pad(h2, 6); }
    g.restore();
  }
  function head(g, hx, hy, c, mood, lx) {
    const A = typeof c.fur === 'function' ? c.fur(g) : c.fur, D = c.line, F = c.face; for (const d of [-1, 1]) { E(g, hx + d * 25, hy + 2, 10.5, 11.5, D); E(g, hx + d * 25, hy + 2, 8, 9, A); E(g, hx + d * 25, hy + 3, 4.6, 5.6, '#ffb9a0'); }
    E(g, hx, hy, 26.5, 24.5, D); E(g, hx, hy, 24, 22, A); E(g, hx - 6, hy - 10, 12, 7, c.hi + '88', -0.4);
    for (const [a, r] of [[-7, -0.35], [0, 0], [7, 0.4]]) { g.save(); g.translate(hx + a * 0.6, hy - 17); g.rotate(r); g.beginPath(); g.moveTo(-5, 4); g.quadraticCurveTo(-3, -10, 2, -14); g.quadraticCurveTo(5, -4, 5, 4); g.fillStyle = D; g.fill(); g.restore(); }
    if (c.hat) { g.save(); g.translate(hx, hy - 19); g.scale(1.05, 1.05); window.Art2.hat(g, c.hat); g.restore(); }
    g.beginPath(); g.ellipse(hx - 6, hy - 1, 11, 11.5, 0, 0, TAU); g.ellipse(hx + 9, hy - 1, 11, 11.5, 0, 0, TAU); g.ellipse(hx + 2, hy + 9, 17, 10.5, 0, 0, TAU); g.fillStyle = F; g.fill();
    const K = '#3a2015'; g.lineCap = 'round';
    if (mood === 'happy') for (const d of [-6, 9]) { g.beginPath(); g.arc(hx + d, hy + 1, 4.6, Math.PI * 1.1, -0.1 * Math.PI); g.strokeStyle = K; g.lineWidth = 2.8; g.stroke(); }
    else if (mood === 'hurt') for (const d of [-6, 9]) { const q = d < 0 ? 1 : -1; L(g, [[hx + d - 4 * q, hy - 5], [hx + d + 3 * q, hy - 1], [hx + d - 4 * q, hy + 3]], K, 2.6); }
    else { const big = mood === 'oh' ? 1.18 : 1; for (const d of [-6, 9]) { E(g, hx + d + lx, hy - 1, 4.3 * big, 5.6 * big, K); E(g, hx + d + 1.4 + lx, hy - 3.2, 1.7, 2, '#fff'); } }
    E(g, hx + 2, hy + 5, 2.7, 1.8, '#8a4a30'); E(g, hx - 13, hy + 7, 4, 2.6, '#ff9c84aa'); E(g, hx + 17, hy + 7, 4, 2.6, '#ff9c84aa');
    if (mood === 'oh' || mood === 'hurt') E(g, hx + 2, hy + 13, 4, 5, '#8c2f2a'); else { g.beginPath(); g.moveTo(hx - 5, hy + 9); g.quadraticCurveTo(hx + 2, hy + 21, hx + 10, hy + 9); g.closePath(); g.fillStyle = '#8c2f2a'; g.fill(); E(g, hx + 2, hy + 13.4, 3.8, 2, '#ff8a80'); }
  }

  // ---------- 取る物・しかけ（中心が原点） ----------
  function fruit(g, s) { g.save(); g.scale(s, s); leaf(g, 1, -10, 13, -0.6, '#5fb83f', '#8edb58'); E(g, 0, 0, 12.5, 13, '#c8640f'); E(g, 0, -0.5, 10.8, 11.4, V(g, 0, -12, 0, 12, ['#fff2a0', '#ffc02e', '#ff8a1f'])); E(g, -4, -4.5, 3.6, 4.6, '#ffffffcc', 0.5); g.restore(); }
  function coin(g, s) { g.save(); g.scale(s, s); E(g, 0, 1, 10, 10.5, '#a96a14'); E(g, 0, 0, 9.4, 9.8, '#ffd24a'); E(g, 0, 0, 6.6, 7, '#f0a92a'); leaf(g, -5, 1.5, 10, -0.3, '#fff0a8'); g.restore(); }
  function heart(g, s, c, d) { g.save(); g.scale(s, s); for (const [k, q] of [[1.22, d || '#8f1f3a'], [1, c || '#ff4f6d']]) { g.save(); g.scale(k, k); g.beginPath(); g.moveTo(0, 11); g.bezierCurveTo(-17, -1, -10, -14, 0, -6); g.bezierCurveTo(10, -14, 17, -1, 0, 11); g.fillStyle = q; g.fill(); g.restore(); } E(g, -5, -4, 2.6, 3.4, '#ffffffaa', 0.6); g.restore(); }
  function item(g, k) {
    if (k === 'heart') return heart(g, 1.2);
    if (k === 'hane') { for (const d of [-1, 1]) { g.save(); g.scale(d, 1); for (let i = 0; i < 4; i++) leaf(g, 2, 4 - i * 1.5, 21 - i * 3.4, -0.15 - i * 0.36, i % 2 ? '#d9ecff' : '#ffffff', null, 0.24); g.restore(); } star(g, 0, 3, 5.5, '#ffc52e'); }
    if (k === 'tane') { E(g, 0, 4, 9.5, 11, '#6a4320'); E(g, 0, 3, 7.6, 9, '#b07a3a'); E(g, -2.6, 0, 2, 3.4, '#ffffff77'); L(g, [[0, -6], [1, -12]], '#3f8a3a', 3); leaf(g, 1, -11, 13, -0.5, '#6cc04a', '#a2e070'); leaf(g, 1, -11, 13, Math.PI + 0.5, '#6cc04a', '#a2e070'); }
    if (k === 'kasa') { L(g, [[0, -4], [0, 14]], '#4a8434', 3.4); g.beginPath(); g.moveTo(-19, 1); g.quadraticCurveTo(-15, -17, 0, -17); g.quadraticCurveTo(15, -17, 19, 1); g.quadraticCurveTo(9.5, -5, 0, 0); g.quadraticCurveTo(-9.5, -5, -19, 1); g.fillStyle = '#58b34c'; g.fill(); for (const d of [-9, 0, 9]) L(g, [[0, -16], [d * 1.4, -2]], '#9be07a', 1.6); }
  }
  function thorn(g, r) { for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q = r * 1.42; P(g, [[Math.cos(a - 0.22) * r * 0.8, Math.sin(a - 0.22) * r * 0.8], [Math.cos(a) * q, Math.sin(a) * q], [Math.cos(a + 0.22) * r * 0.8, Math.sin(a + 0.22) * r * 0.8]], i % 2 ? '#5a2a6e' : '#74398c'); } E(g, 0, 0, r, r, '#5a2a6e'); E(g, -1, -1, r * 0.86, r * 0.86, '#8a4aa6'); for (const d of [-1, 1]) { E(g, d * r * 0.34, -1, r * 0.2, r * 0.25, '#fff'); E(g, d * r * 0.3, 1, r * 0.1, r * 0.14, '#2a1030'); L(g, [[d * r * 0.62, -r * 0.42], [d * r * 0.16, -r * 0.24]], '#3a1648', 2.6); } L(g, [[-r * 0.26, r * 0.42], [0, r * 0.32], [r * 0.26, r * 0.42]], '#3a1648', 2.4); }
  function spring(g, q) { L(g, [[0, 120], [6, 60], [0, 12]], '#3a8a48', 9); leaf(g, 5, 62, 34, -0.5, '#5fb84e', '#86d863'); leaf(g, 5, 74, 32, Math.PI + 0.5, '#5fb84e', '#86d863'); const s = 1 + q * 0.35, y = q * 14; for (let i = 0; i < 9; i++) { const a = i * TAU / 9; E(g, Math.cos(a) * 29 * s, y + 4 + Math.sin(a) * 10, 15, 8.5, i % 2 ? '#ff7fa8' : '#ff9dbd', a * 0.3); } E(g, 0, y, 23, 9, '#e8a92e'); E(g, 0, y - 2, 21, 7.4, '#ffe27a'); E(g, -5, y - 4, 9, 2.4, '#fff6c8'); }
  function flower(g, t, open) { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; g.save(); g.rotate(a + Math.sin(t * 1.4) * 0.05); g.scale(open, 1); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(8, -32, 40, -34, 60, 0); g.bezierCurveTo(40, 34, 8, 32, 0, 0); g.fillStyle = V(g, 0, 0, 60, 0, ['#ff5f97', '#ff9cc0', '#ffd3e2']); g.fill(); L(g, [[14, 0], [46, 0]], '#ff7fae', 2.4); g.restore(); } E(g, 0, 0, 19, 19, '#e79a1f'); E(g, 0, -1, 16.5, 16.5, '#ffdf5a'); for (let i = 0; i < 8; i++) E(g, Math.cos(i * TAU / 8) * 9, Math.sin(i * TAU / 8) * 9, 2, 2, '#e79a1f'); }
  // 迷子の動物：モモンガ・リス・インコ
  function friend(g, k, t) { const C = [['#b9a3c8', '#f6ecff'], ['#d9803e', '#ffe9cc'], ['#4fc4a0', '#fff2a8']][k], bl = Math.sin((t || 0) * 1.7 + k * 2) > 0.97; if (k === 1) { g.beginPath(); g.ellipse(-15, -4, 8, 15, -0.4, 0, TAU); g.fillStyle = '#b8622a'; g.fill(); } if (k === 0) { E(g, -14, 4, 9, 7, C[0], 0.5); E(g, 14, 4, 9, 7, C[0], -0.5); } if (k === 2) { leaf(g, -8, 4, 20, Math.PI - 0.3, '#2f9a7a'); leaf(g, 2, -12, 14, -1.2, '#ff7a5a'); leaf(g, -1, -12, 12, -1.8, '#ffb52e'); } else for (const d of [-1, 1]) { E(g, d * 9, -11, 4.6, 6, C[0]); E(g, d * 9, -10, 2.4, 3.6, '#ffb9b0'); } E(g, 0, 0, 14.5, 13.5, C[0]); E(g, 1, 4, 9.5, 8, C[1]); for (const d of [-4.5, 5.5]) bl ? L(g, [[d - 2, -1], [d + 2, -1]], '#33203a', 1.8) : (E(g, d, -1, 2.5, 3.2, '#33203a'), E(g, d + 0.8, -2.2, 0.9, 1.1, '#fff')); if (k === 2) P(g, [[-2, 3], [4, 3], [1, 8]], '#ff9a2e'); else E(g, 0.6, 3.4, 1.7, 1.2, '#5a3a40'); }
  function cage(g, k, t) { L(g, [[0, -60], [0, -30]], '#8a6a3a', 3); g.save(); g.translate(0, 4); if (typeof k === 'function') k(g); else friend(g, k, t); g.restore(); R(g, -25, 21, 50, 8, 4, '#a9803f'); g.beginPath(); g.arc(0, -4, 26, Math.PI, 0); g.strokeStyle = '#a9803f'; g.lineWidth = 6; g.stroke(); for (const x of [-25, -12.5, 0, 12.5, 25]) L(g, [[x, -4 - Math.sqrt(Math.max(0, 1 - x * x / 676)) * 24 * (Math.abs(x) > 24 ? 0 : 1)], [x, 22]], '#d9b060', 3.6); E(g, 0, -31, 5, 5, '#a9803f'); }
  function lantern(g, lit) { if (lit) glow(g, 0, 12, 74, '#ffd75a', 0.9); leaf(g, 0, 0, 15, 0.4, '#5fb84e', '#8fdc63'); leaf(g, 0, 0, 15, Math.PI - 0.4, '#5fb84e', '#8fdc63'); g.beginPath(); g.moveTo(-6, 0); g.bezierCurveTo(-22, 8, -17, 28, -12, 32); g.quadraticCurveTo(-6, 27, 0, 33); g.quadraticCurveTo(6, 27, 12, 32); g.bezierCurveTo(17, 28, 22, 8, 6, 0); g.closePath(); g.fillStyle = lit ? V(g, 0, 0, 0, 32, ['#fff6c0', '#ffc93a', '#ff8f2e']) : V(g, 0, 0, 0, 32, ['#f1e6d2', '#d2bfa2']); g.fill(); g.strokeStyle = lit ? '#c86a10' : '#9a8566'; g.lineWidth = 2.4; g.stroke(); for (const x of [-5, 5]) L(g, [[x * 0.6, 6], [x * 1.3, 26]], lit ? '#ffffff99' : '#ffffff66', 2); }
  function puffball(g) { L(g, [[0, 0], [0, -16]], '#7aa84a', 4); for (let i = 0; i < 18; i++) { const a = i * TAU / 18; L(g, [[0, -34], [Math.cos(a) * 22, -34 + Math.sin(a) * 22]], '#ffffffcc', 1.6); E(g, Math.cos(a) * 23, -34 + Math.sin(a) * 23, 3.4, 3.4, '#fff'); } E(g, 0, -34, 6, 6, '#e8d8a0'); }
  function nut(g, r) { E(g, 0, 0, r, r, '#4a2814'); E(g, 0, -1, r * 0.87, r * 0.88, V(g, 0, -r, 0, r, ['#d98f50', '#96502a'])); for (const [x, y] of [[-0.3, -0.35], [0.12, -0.42], [-0.06, -0.02]]) E(g, x * r, y * r, r * 0.17, r * 0.17, '#4a2814'); E(g, -r * 0.45, r * 0.15, r * 0.12, r * 0.3, '#ffffff33', 0.4); }
  // いのしし大将（足もとの中央が原点。右向き）
  function boar(g, o) {
    const t = o.t, s = o.s, run = s === 'dash' ? t * 26 : s === 'walk' ? t * 9 : 0, D = '#3e2418', A = o.flash ? '#ffb09a' : '#7a4a30', B = o.flash ? '#ffcdbb' : '#93603f'; g.save(); if (s === 'aim') g.translate(Math.sin(t * 60) * 2.4, 0); g.scale(o.dir, 1); if (s === 'dizzy' || s === 'hurt') g.rotate(Math.sin(t * 5) * 0.05); if (s === 'dash') g.rotate(0.05);
    for (const [x, ph] of [[-38, 0], [-20, 2.2], [24, 1.1], [42, 3.3]]) { const k = Math.sin(run + ph) * (run ? 11 : 0); L(g, [[x, -26], [x + k, -6]], D, 17); L(g, [[x, -26], [x + k, -7]], A, 11); R(g, x + k - 8, -8, 17, 9, 4, D); }
    g.beginPath(); g.moveTo(-62, -52); g.quadraticCurveTo(-78, -58 + Math.sin(t * 8) * 6, -74, -72); g.strokeStyle = D; g.lineWidth = 6; g.stroke();
    E(g, -8, -50, 62, 40, D); E(g, -8, -50, 58, 36, A); E(g, -14, -36, 42, 18, B); for (let i = 0; i < 8; i++) { const x = -52 + i * 12; P(g, [[x - 8, -78 - Math.sin(i * 0.5) * 9], [x - 4, -98 - Math.sin(i * 0.5) * 12], [x + 9, -78 - Math.sin(i * 0.5) * 9]], '#4a2c20'); }
    g.save(); g.translate(44, -52); g.rotate(s === 'aim' ? 0.22 : s === 'dash' ? 0.12 : 0); for (const d of [-1, 1]) { P(g, [[d * 20 - 9, -26], [d * 24 - 2, -48], [d * 20 + 11, -22]], D); P(g, [[d * 20 - 5, -26], [d * 23 - 1, -42], [d * 20 + 7, -23]], '#c98a72'); } E(g, 0, 0, 38, 35, D); E(g, 0, 0, 34.5, 31.5, A); E(g, 14, 12, 23, 17, D); E(g, 14, 11, 20, 14, '#d89a80'); E(g, 9, 10, 3.6, 5, '#6a3428'); E(g, 21, 10, 3.6, 5, '#6a3428'); for (const x of [-7, 32]) { g.beginPath(); g.moveTo(x, 24); g.quadraticCurveTo(x + (x < 0 ? -14 : 14), 14, x + (x < 0 ? -9 : 9), -6); g.quadraticCurveTo(x + (x < 0 ? -2 : 2), 10, x + (x < 0 ? 9 : -9), 20); g.closePath(); g.fillStyle = '#fff8e2'; g.strokeStyle = D; g.lineWidth = 2.6; g.fill(); g.stroke(); }
    if (s === 'dizzy' || s === 'hurt') for (const x of [-9, 17]) { L(g, [[x - 5, -14], [x + 5, -4]], D, 3); L(g, [[x + 5, -14], [x - 5, -4]], D, 3); } else if (o.calm) for (const x of [-9, 17]) { g.beginPath(); g.arc(x, -6, 6, Math.PI * 1.1, -0.1 * Math.PI); g.strokeStyle = D; g.lineWidth = 3.4; g.stroke(); } else { for (const x of [-9, 17]) { E(g, x, -8, 6.6, 7, '#fff'); E(g, x + 1.4, -7, 3.2, 3.8, '#2a1410'); } L(g, [[-19, -21], [-3, -14]], D, 5); L(g, [[28, -20], [12, -14]], D, 5); }
    leaf(g, -2, -34, 26, -0.5, '#4f9a44', '#7cc45a'); leaf(g, -2, -34, 26, Math.PI + 0.5, '#4f9a44', '#7cc45a'); star(g, -2, -36, 9, '#ffcf3a'); g.restore();
    if (s === 'dash' || s === 'aim') for (let i = 0; i < 2; i++) E(g, 92 + i * 10 + (t * 30) % 12, -42 - i * 6, 5 - i, 4 - i, '#ffffffaa'); g.restore();
    if (s === 'dizzy' || s === 'hurt') for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4; star(g, o.dir * 40 + Math.cos(a) * 34, -112 + Math.sin(a) * 9, 6, i % 2 ? '#ffe14a' : '#fff'); }
  }
  window.Art = { TAU, E, R, L, P, T, V, glow, rng, leaf, star, PALS, LOOK, trunk, bunch, farPic, midPic, moku, head, fruit, coin, heart, item, thorn, spring, flower, friend, cage, lantern, puffball, nut, boar };
})();
