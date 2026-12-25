// ひっぱりゴルフ：玉のきせかえの絵（まん中が原点、R は半径）
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const KINDS = [
    ['たこ', '#f0445a', '#a81f36'], ['ペンギン', '#3b8bf0', '#1c57ab'], ['ひよこ', '#ffcb1f', '#b98400'], ['かえる', '#46b84e', '#1f7a2c'], ['うさぎ', '#a565e8', '#6a32a8'],
    ['きつね', '#ff8a2a', '#b85605'], ['ぶた', '#ff9cc4', '#c25a88'], ['ぞう', '#3fc7c4', '#1a8583'], ['くま', '#9a6540', '#5f3a20'], ['ひつじ', '#f4f0e6', '#a39c8a']
  ];
  const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const tri = (g, a, b, c, d, e, f, col) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fillStyle = col; g.fill(); };
  // どうぶつの顔（まん中が原点、R は顔の半径）。色が見分けにくくても、かたちで分かるようにする
  function face(g, k, R) {
    const [, col, dark] = KINDS[k], ink = '#2b2230', S = [-1, 1];
    if (k === 0) for (const s of S) { for (const [x, y] of [[1.02, 0.5], [0.66, 0.84], [0.24, 0.98]]) { oval(g, s * R * x, R * y, R * 0.29, R * 0.25, dark); oval(g, s * R * x, R * (y - 0.03), R * 0.2, R * 0.16, col); } }
    if (k === 4) for (const s of S) { oval(g, s * R * 0.42, -R * 1.2, R * 0.27, R * 0.68, dark, s * 0.15); oval(g, s * R * 0.42, -R * 1.18, R * 0.14, R * 0.5, '#f3d5ff', s * 0.15); }
    if (k === 5) for (const s of S) { tri(g, s * R * 1.12, -R * 1.3, s * R * 0.98, R * 0.05, s * R * 0.12, -R * 0.82, dark); tri(g, s * R * 0.95, -R * 1.02, s * R * 0.86, -R * 0.25, s * R * 0.38, -R * 0.75, '#fff'); }
    if (k === 8) for (const s of S) { oval(g, s * R * 0.75, -R * 0.72, R * 0.38, R * 0.38, dark); oval(g, s * R * 0.75, -R * 0.72, R * 0.2, R * 0.2, '#e8bd94'); }
    if (k === 7) for (const s of S) { oval(g, s * R * 1.08, -R * 0.1, R * 0.52, R * 0.68, dark); oval(g, s * R * 1.08, -R * 0.08, R * 0.36, R * 0.5, '#b5efec'); }
    if (k === 3) for (const s of S) oval(g, s * R * 0.52, -R * 0.82, R * 0.38, R * 0.38, dark);
    if (k === 6) for (const s of S) oval(g, s * R * 0.8, -R * 0.66, R * 0.27, R * 0.42, dark, -s * 0.75);
    if (k === 9) for (let i = 0; i < 9; i++) oval(g, Math.cos(i * TAU / 9) * R * 0.8, Math.sin(i * TAU / 9) * R * 0.8, R * 0.42, R * 0.42, dark);
    if (k === 9) for (let i = 0; i < 9; i++) oval(g, Math.cos(i * TAU / 9) * R * 0.78, Math.sin(i * TAU / 9) * R * 0.78, R * 0.35, R * 0.35, col);
    if (k === 2) for (const a of [-0.45, 0, 0.45]) oval(g, a * R * 0.6, -R * 1.02, R * 0.11, R * 0.3, dark, a);
    oval(g, 0, 0, R, R * 0.94, dark); oval(g, 0, -R * 0.03, R * 0.88, R * 0.82, col);
    if (k === 1) { oval(g, -R * 0.3, R * 0.08, R * 0.44, R * 0.58, '#fff'); oval(g, R * 0.3, R * 0.08, R * 0.44, R * 0.58, '#fff'); }
    if (k === 5) for (const s of S) oval(g, s * R * 0.42, R * 0.36, R * 0.38, R * 0.32, '#fff');
    if (k === 8) oval(g, 0, R * 0.32, R * 0.42, R * 0.32, '#f0d0ac');
    if (k === 9) oval(g, 0, R * 0.1, R * 0.62, R * 0.62, '#6b5a52');
    if (k === 3) { for (const s of S) { oval(g, s * R * 0.52, -R * 0.82, R * 0.27, R * 0.27, '#fff'); oval(g, s * R * 0.5, -R * 0.8, R * 0.14, R * 0.17, ink); } } else for (const s of S) { oval(g, s * R * 0.36, -R * 0.08, R * 0.13, R * 0.17, k === 9 ? '#fff' : ink); if (k !== 9) oval(g, s * R * 0.36 + R * 0.04, -R * 0.14, R * 0.05, R * 0.06, '#fff'); }
    g.strokeStyle = ink; g.lineWidth = R * 0.09; g.lineCap = 'round';
    if (k === 1 || k === 2) tri(g, -R * 0.2, R * 0.14, R * 0.2, R * 0.14, 0, R * 0.44, k === 2 ? '#ff7f1c' : '#ffa21c');
    else if (k === 0) { oval(g, 0, R * 0.34, R * 0.21, R * 0.19, dark); oval(g, 0, R * 0.34, R * 0.1, R * 0.09, '#fff'); }
    else if (k === 3) { g.beginPath(); g.arc(0, -R * 0.12, R * 0.58, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke(); }
    else if (k === 6) { oval(g, 0, R * 0.24, R * 0.34, R * 0.25, '#ff6fa3'); oval(g, -R * 0.12, R * 0.24, R * 0.06, R * 0.1, '#a83867'); oval(g, R * 0.12, R * 0.24, R * 0.06, R * 0.1, '#a83867'); }
    else if (k === 7) { g.lineWidth = R * 0.36; g.strokeStyle = dark; g.beginPath(); g.moveTo(0, R * 0.12); g.quadraticCurveTo(0, R * 0.85, R * 0.4, R * 0.86); g.stroke(); g.lineWidth = R * 0.24; g.strokeStyle = '#7fe0dc'; g.stroke(); }
    else { oval(g, 0, R * 0.17, R * 0.12, R * 0.09, k === 9 ? '#f3a7b4' : ink); g.beginPath(); g.arc(-R * 0.12, R * 0.27, R * 0.12, 0.1 * Math.PI, 0.9 * Math.PI); g.moveTo(R * 0.24, R * 0.31); g.arc(R * 0.12, R * 0.27, R * 0.12, 0.1 * Math.PI, 0.9 * Math.PI); if (k === 9) g.strokeStyle = '#f3a7b4'; g.stroke(); }
    if (k !== 9 && k !== 3) for (const s of S) oval(g, s * R * 0.62, R * 0.2, R * 0.13, R * 0.08, '#ff5f7a55');
  }
  const dark = (g, R) => { const q = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.2, 0, 0, R); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(0.35, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,30,.35)'); oval(g, 0, 0, R, R, q); };
  const base = (c) => (g, R) => oval(g, 0, 0, R, R, c);
  const clip = (g, R, f) => { g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); f(); g.restore(); };
  const starP = (g, x, y, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); };
  const heart = (g, x, y, r, c) => { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.2, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); g.fillStyle = c; g.fill(); };
  const animal = (k) => (g, R) => { oval(g, 0, 0, R, R, KINDS[k][1]); oval(g, 0, 0, R * 0.93, R * 0.93, '#fff'); face(g, k, R * 0.62); };
  const leaf = (g, R) => { oval(g, R * 0.22, -R * 0.86, R * 0.26, R * 0.12, '#3f9c46', -0.5); g.fillStyle = '#7a5230'; g.fillRect(-R * 0.05, -R * 1.05, R * 0.1, R * 0.28); };
  const B = [
    ['しろい玉', (g, R) => { oval(g, 0, 0, R, R, '#fff'); for (let i = 0; i < 7; i++) { const a = i * TAU / 6; oval(g, i < 6 ? Math.cos(a) * R * 0.52 : 0, i < 6 ? Math.sin(a) * R * 0.52 : 0, R * 0.09, R * 0.09, '#c9d3dc'); } }],
    ['ひよこ', animal(2)], ['あかい玉', base('#f2495c')], ['うさぎ', animal(4)], ['いちご', (g, R) => { oval(g, 0, 0, R, R, '#ff4a5f'); for (const [x, y] of [[-0.5, 0], [0, 0.1], [0.5, 0], [-0.25, 0.45], [0.27, 0.45], [-0.25, -0.35], [0.27, -0.35]]) oval(g, x * R, y * R, R * 0.06, R * 0.1, '#ffe08a'); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) oval(g, a * R * 0.5, -R * 0.82, R * 0.13, R * 0.27, '#3fae4a', a); }],
    ['しましま', (g, R) => { oval(g, 0, 0, R, R, '#fff'); clip(g, R, () => { g.fillStyle = '#3f8bf0'; for (const x of [-0.8, -0.15, 0.5]) g.fillRect(x * R, -R, R * 0.32, R * 2); }); }],
    ['くま', animal(8)], ['みずたま', (g, R) => { oval(g, 0, 0, R, R, '#ff9ec2'); clip(g, R, () => { for (const [x, y] of [[-0.5, -0.4], [0.1, -0.65], [0.6, -0.2], [0, 0], [-0.6, 0.3], [0.45, 0.5], [-0.1, 0.7]]) oval(g, x * R, y * R, R * 0.19, R * 0.19, '#fff'); }); }],
    ['みかん', (g, R) => { oval(g, 0, 0, R, R, '#ff9d2e'); for (const [x, y] of [[-0.4, 0.2], [0.3, 0.4], [0.45, -0.1], [-0.1, 0.6]]) oval(g, x * R, y * R, R * 0.04, R * 0.04, '#d97a10'); leaf(g, R); }],
    ['ペンギン', animal(1)], ['あおい玉', base('#2f86ee')], ['ほし', (g, R) => { oval(g, 0, 0, R, R, '#30408f'); starP(g, 0, 0, R * 0.72, '#ffd83f'); }],
    ['かえる', animal(3)], ['サッカー', (g, R) => { oval(g, 0, 0, R, R, '#fff'); clip(g, R, () => { const pent = (x, y, r, t) => { g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + Math.cos(t + i * TAU / 5) * r, y + Math.sin(t + i * TAU / 5) * r); g.closePath(); g.fillStyle = '#26303c'; g.fill(); }; pent(0, 0, R * 0.36, -Math.PI / 2); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; pent(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, R * 0.34, a + Math.PI); g.beginPath(); g.moveTo(Math.cos(a) * R * 0.36, Math.sin(a) * R * 0.36); g.lineTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); g.strokeStyle = '#26303c'; g.lineWidth = R * 0.08; g.stroke(); } }); }],
    ['すいか', (g, R) => { oval(g, 0, 0, R, R, '#3fa24a'); clip(g, R, () => { g.strokeStyle = '#1d5d2a'; g.lineWidth = R * 0.17; for (const x of [-0.75, -0.28, 0.28, 0.75]) { g.beginPath(); g.moveTo(x * R * 0.3, -R); g.quadraticCurveTo(x * R * 1.6, 0, x * R * 0.3, R); g.stroke(); } }); }],
    ['ぶた', animal(6)], ['みどりの玉', base('#3fb35c')], ['ハート', (g, R) => { oval(g, 0, 0, R, R, '#fff0f4'); heart(g, 0, R * 0.06, R * 0.62, '#ff4f7a'); }],
    ['きつね', animal(5)], ['バスケット', (g, R) => { oval(g, 0, 0, R, R, '#ee8136'); clip(g, R, () => { g.strokeStyle = '#4a2410'; g.lineWidth = R * 0.09; g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.moveTo(0, -R); g.lineTo(0, R); g.moveTo(-R * 0.75, -R * 0.75); g.quadraticCurveTo(-R * 0.1, 0, -R * 0.75, R * 0.75); g.moveTo(R * 0.75, -R * 0.75); g.quadraticCurveTo(R * 0.1, 0, R * 0.75, R * 0.75); g.stroke(); }); }],
    ['ドーナツ', (g, R) => { oval(g, 0, 0, R, R, '#d99a55'); oval(g, 0, 0, R * 0.86, R * 0.86, '#ff8fb6'); oval(g, 0, 0, R * 0.32, R * 0.32, '#b87a3b'); oval(g, 0, 0, R * 0.24, R * 0.24, '#5d8f4f'); ['#fff', '#ffe14a', '#7fd4ff', '#fff', '#8ee38e', '#ffe14a', '#fff', '#7fd4ff'].forEach((c, i) => oval(g, Math.cos(i * 0.8) * R * 0.58, Math.sin(i * 0.8) * R * 0.58, R * 0.11, R * 0.045, c, i * 1.9)); }],
    ['たこ', animal(0)], ['むらさきの玉', base('#9a5cf0')], ['ちきゅう', (g, R) => { oval(g, 0, 0, R, R, '#2f8fe8'); clip(g, R, () => { oval(g, -R * 0.35, -R * 0.35, R * 0.42, R * 0.3, '#52b85a', 0.5); oval(g, -R * 0.1, R * 0.35, R * 0.26, R * 0.42, '#52b85a', -0.3); oval(g, R * 0.62, -R * 0.05, R * 0.3, R * 0.42, '#52b85a', 0.3); oval(g, R * 0.1, -R * 0.75, R * 0.5, R * 0.09, '#ffffffcc', 0.1); oval(g, R * 0.2, R * 0.12, R * 0.4, R * 0.07, '#ffffffaa', -0.2); }); }],
    ['ひつじ', animal(9)], ['うずまき', (g, R) => { oval(g, 0, 0, R, R, '#fff'); clip(g, R, () => { for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 1.1, i * TAU / 6, (i + 0.5) * TAU / 6); g.closePath(); g.fillStyle = '#ff5d73'; g.fill(); } }); oval(g, 0, 0, R * 0.2, R * 0.2, '#fff'); }],
    ['つき', (g, R) => { oval(g, 0, 0, R, R, '#f5dd86'); for (const [x, y, r] of [[-0.35, -0.3, 0.22], [0.3, 0.15, 0.28], [-0.2, 0.45, 0.15], [0.35, -0.5, 0.12]]) oval(g, x * R, y * R, r * R, r * R, '#d8ba5c'); }],
    ['ぞう', animal(7)], ['くろい玉', base('#38404f')], ['はなび', (g, R) => { oval(g, 0, 0, R, R, '#1d2050'); for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + k * 0.3, r = R * (0.42 + k * 0.3); oval(g, Math.cos(a) * r, Math.sin(a) * r, R * 0.08, R * 0.08, ['#ff6b8a', '#ffd83f', '#6fe0ff'][(i + k) % 3]); } oval(g, 0, 0, R * 0.12, R * 0.12, '#fff'); }],
    ['にじ', (g, R) => ['#ff5d6e', '#ff9a3d', '#ffd83f', '#4fd07a', '#4aa0ff', '#b070ff'].forEach((c, i) => oval(g, 0, 0, R * (1 - i * 0.16), R * (1 - i * 0.16), c))],
    ['チェック', (g, R) => { oval(g, 0, 0, R, R, '#ffd34a'); clip(g, R, () => { g.fillStyle = '#f0564a'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(-R + i * R / 2, -R + j * R / 2, R / 2, R / 2); }); }],
    ['クッキー', (g, R) => { oval(g, 0, 0, R, R, '#dca863'); for (const [x, y] of [[-0.4, -0.35], [0.25, -0.5], [0.5, 0.1], [-0.1, 0.1], [-0.55, 0.3], [0.2, 0.55]]) oval(g, x * R, y * R, R * 0.14, R * 0.12, '#5e3820'); }],
    ['しんじゅ', (g, R) => { const q = g.createLinearGradient(-R, -R, R, R); q.addColorStop(0, '#fff'); q.addColorStop(0.4, '#ffe3f1'); q.addColorStop(0.7, '#dcebff'); q.addColorStop(1, '#e8dcff'); oval(g, 0, 0, R, R, q); }],
    ['わくせい', (g, R) => { oval(g, 0, 0, R, R, '#e8a45c'); clip(g, R, () => { oval(g, 0, -R * 0.35, R, R * 0.14, '#f6cf94'); oval(g, 0, R * 0.2, R, R * 0.18, '#c97f3f'); oval(g, R * 0.3, R * 0.22, R * 0.24, R * 0.12, '#a85a2a'); }); }],
    ['きんの玉', (g, R) => { const q = g.createLinearGradient(-R, -R, R, R); q.addColorStop(0, '#fff3a8'); q.addColorStop(0.5, '#f5bd2a'); q.addColorStop(1, '#b97a00'); oval(g, 0, 0, R, R, q); starP(g, 0, 0, R * 0.5, '#fff8d0'); }]
  ];
  function draw(g, i, x, y, R) { g.save(); g.translate(x, y); (B[i] || B[0])[1](g, R); dark(g, R); g.restore(); }
  root.Balls = { draw, list: B.map((b) => b[0]) };
})(window);
