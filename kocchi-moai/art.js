// こっちむいてモアイ：背景の絵（canvas）
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  // 場所: 空の上, 空の下, 地面の奥, 地面の手前, モアイにかかる光, 台の色
  const P = [
    { sky: ['#6fc3ee', '#d8f3fb'], ground: ['#a5d670', '#6fae48'], amb: [1, 1, 1], base: '#d3bd8d' },
    { sky: ['#4fc0ea', '#d5f6f4'], ground: ['#f7e3ac', '#e6c67e'], amb: [1, 1, 0.97], base: '#c98f5a' },
    { sky: ['#9cc6e8', '#eaf5fc'], ground: ['#ffffff', '#cfe2f2'], amb: [0.95, 0.98, 1.05], base: '#8fb0cc' },
    { sky: ['#1b2358', '#4b5aa0'], ground: ['#456a68', '#2c4a52'], amb: [0.72, 0.76, 1], base: '#8a83b8' },
    { sky: ['#6b2d3a', '#f08a4a'], ground: ['#8a5148', '#5b3338'], amb: [1, 0.86, 0.78], base: '#c98a62' },
    { sky: ['#1f7fae', '#49b6cf'], ground: ['#e2d9a6', '#a9b98e'], amb: [0.78, 0.95, 1], base: '#e79a8a' },
    { sky: ['#8fb4f4', '#ffe3ee'], ground: ['#ffffff', '#e4e2f8'], amb: [1, 0.98, 1.03], base: '#f3b6cf' },
    { sky: ['#0b0d24', '#262a55'], ground: ['#c9c7cf', '#8d8b9c'], amb: [0.9, 0.9, 1], base: '#6d7ab0' }
  ];
  const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
  const poly = (c, f, ...q) => { c.fillStyle = f; c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const puff = (c, x, y, s, f) => { for (const [a, b, r] of [[-1, 0, 0.6], [0, -0.35, 0.85], [0.95, 0, 0.62], [0, 0.2, 0.8]]) oval(c, x + a * s, y + b * s, r * s, r * s * 0.8, f); };
  function hills(c, W, y, amp, n, f, ph) { c.fillStyle = f; c.beginPath(); c.moveTo(0, y + 60); for (let x = 0; x <= W; x += 6) c.lineTo(x, y - amp * (0.5 + 0.5 * Math.sin(x / W * n * TAU + ph))); c.lineTo(W, y + 60); c.fill(); }
  function back(c, W, H, k, turn) {
    const p = P[k], R = rnd(k * 97 + turn * 31 + 11), hz = Math.round(H * 0.27), g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, p.sky[0]); g.addColorStop(1, p.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, hz + 2);
    const clouds = (n, f) => { for (let i = 0; i < n; i++) puff(c, W * (0.12 + i / n + R() * 0.12), hz * (0.2 + R() * 0.4), 13 + R() * 11, f); }, stars = (n, h) => { for (let i = 0; i < n; i++) oval(c, R() * W, R() * h, 0.7 + R() * 1.3, 0.7 + R() * 1.3, i % 5 ? '#ffffffd0' : '#ffe9a0'); };
    if (k === 0) { oval(c, W * 0.82, hz * 0.34, 21, 21, '#fff3b0'); clouds(3, '#ffffffe0'); hills(c, W, hz, 30, 1.4, '#8cc878', 0.6); hills(c, W, hz + 4, 16, 2.3, '#7dbb60', 2.2); }
    if (k === 1) { oval(c, W * 0.2, hz * 0.36, 21, 21, '#fff6bf'); clouds(2, '#ffffffe0'); c.fillStyle = '#2f9fcd'; c.fillRect(0, hz * 0.7, W, hz * 0.4); c.fillStyle = '#7fd4e4'; c.fillRect(0, hz * 0.93, W, hz * 0.1); hills(c, W * 0.5, hz * 0.7 + 1, 0, 1, '#2f9fcd', 0); poly(c, '#6fae6a', [W * 0.62, hz * 0.7], [W * 0.72, hz * 0.5], [W * 0.8, hz * 0.56], [W * 0.92, hz * 0.7]); }
    if (k === 2) { for (const [x, h] of [[0.18, 0.62], [0.5, 0.8], [0.84, 0.66]]) { poly(c, '#8fa9c9', [W * (x - 0.26), hz], [W * x, hz * (1 - h)], [W * (x + 0.26), hz]); poly(c, '#ffffff', [W * (x - 0.085), hz * (1 - h * 0.67)], [W * x, hz * (1 - h)], [W * (x + 0.085), hz * (1 - h * 0.67)], [W * (x + 0.03), hz * (1 - h * 0.74)], [W * (x - 0.02), hz * (1 - h * 0.64)]); } }
    if (k === 3) { stars(60, hz * 0.85); oval(c, W * 0.8, hz * 0.36, 19, 19, '#ffeeb0'); oval(c, W * 0.8 - 8, hz * 0.36 - 4, 17, 17, '#2a3570'); hills(c, W, hz, 26, 1.6, '#2f4467', 1.2); hills(c, W, hz + 3, 13, 2.6, '#38565f', 0.2); }
    if (k === 4) { poly(c, '#4a2630', [W * 0.2, hz], [W * 0.42, hz * 0.25], [W * 0.58, hz * 0.25], [W * 0.82, hz]); poly(c, '#ff7a2a', [W * 0.42, hz * 0.25], [W * 0.58, hz * 0.25], [W * 0.545, hz * 0.45], [W * 0.52, hz * 0.36], [W * 0.49, hz * 0.62], [W * 0.46, hz * 0.4]); puff(c, W * 0.52, hz * 0.08, 20, '#8a5058'); puff(c, W * 0.64, hz * 0.02, 15, '#7a434e'); hills(c, W, hz + 3, 12, 3, '#7a4640', 1); }
    if (k === 5) { c.globalAlpha = 0.16; for (let i = 0; i < 5; i++) poly(c, '#ffffff', [W * (0.1 + i * 0.2), 0], [W * (0.17 + i * 0.2), 0], [W * (0.06 + i * 0.22), H], [W * (-0.08 + i * 0.22), H]); c.globalAlpha = 1; for (let i = 0; i < 5; i++) { const x = W * (0.08 + i * 0.21), y = hz * (0.25 + R() * 0.5), f = ['#ffb84a', '#ff8a8a', '#fff08a'][i % 3]; oval(c, x, y, 9, 5.5, f); poly(c, f, [x - 7, y], [x - 15, y - 5], [x - 15, y + 5]); oval(c, x + 4, y - 1, 1.3, 1.3, '#222'); } }
    if (k === 6) { const q = ['#ff9aa8', '#ffc98a', '#fff3a0', '#a9e6b0', '#a0c8ff']; q.forEach((f, i) => { c.strokeStyle = f; c.lineWidth = 7; c.beginPath(); c.arc(W * 0.5, hz * 1.35, W * 0.42 - i * 7, Math.PI, TAU); c.stroke(); }); for (let i = 0; i < 9; i++) puff(c, W * i / 8, hz, 20 + R() * 12, '#ffffff'); }
    if (k === 7) { stars(90, hz); oval(c, W * 0.78, hz * 0.42, 25, 25, '#4aa3e0'); oval(c, W * 0.78 - 7, hz * 0.42 - 6, 11, 8, '#7fcf7a'); oval(c, W * 0.78 + 9, hz * 0.42 + 8, 9, 6, '#7fcf7a'); hills(c, W, hz + 3, 9, 3, '#b4b2be', 1); }
    const q = c.createLinearGradient(0, hz, 0, H); q.addColorStop(0, p.ground[0]); q.addColorStop(1, p.ground[1]); c.fillStyle = q; c.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 46; i++) {   // 地面のこまかい物。手前ほど大きく
      const y = hz + 10 + (H - hz - 14) * Math.pow(R(), 0.8), z = 0.45 + 0.75 * (y - hz) / (H - hz), x = R() * W;
      if (k === 0 || k === 3) { c.strokeStyle = k ? '#5f8f78' : '#5b9a3c'; c.lineWidth = 1.8 * z; c.lineCap = 'round'; for (const d of [-4, 0, 4]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * z, y - (9 - Math.abs(d)) * z); c.stroke(); } if (i % 6 === 0) { oval(c, x + 9 * z, y - 4 * z, 3 * z, 3 * z, k ? '#cfd6ff' : ['#fff', '#ffd9e4', '#fff0a0'][i % 3]); oval(c, x + 9 * z, y - 4 * z, 1.2 * z, 1.2 * z, '#f0b02a'); } } else if (k === 1 || k === 5) { if (i % 8 === 0) { oval(c, x, y, 7 * z, 4 * z, '#ffb7a8'); oval(c, x, y - z, 4 * z, 2 * z, '#ffe0d6'); } else oval(c, x, y, 2 * z, 1.1 * z, k === 1 ? '#c9a45e' : '#8fa27c'); } else if (k === 2 || k === 6) oval(c, x, y, 26 * z, 6 * z, k === 2 ? '#e3eefa' : '#f3f0ff'); else if (k === 4) { if (i % 3) oval(c, x, y, 6 * z, 2.6 * z, '#4d2c30'); else oval(c, x, y, 14 * z, 1.7 * z, '#e8703a'); } else { oval(c, x, y, 13 * z, 4.6 * z, '#8280937a'); oval(c, x, y + 1.6 * z, 10 * z, 3 * z, '#b9b7c4'); }
    }
    if (turn % 3 === 1 && k !== 7 && k !== 3) { const s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#ff7a3a66'); s.addColorStop(1, '#ffb06a30'); c.fillStyle = s; c.fillRect(0, 0, W, H); } if (turn % 3 === 2 && k !== 7 && k !== 3) { c.fillStyle = '#1b235c70'; c.fillRect(0, 0, W, H); for (let i = 0; i < 25; i++) oval(c, R() * W, R() * hz * 0.6, 1, 1, '#ffffffc0'); }
  }
  const amb = (k, turn) => { const a = P[k].amb, t = k === 7 || k === 3 ? 0 : turn % 3; return t === 1 ? [a[0], a[1] * 0.92, a[2] * 0.82] : t === 2 ? [a[0] * 0.74, a[1] * 0.78, a[2]] : a; };
  root.MoaiArt = { P, back, amb, oval, puff };
})(window);
