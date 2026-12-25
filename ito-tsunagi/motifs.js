// いとつなぎ：ししゅうの図案。絵をかいてから、18×18のぬい目（クロスステッチ）に直す
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, N = 18;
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
  const P = (g, c, ...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); g.fillStyle = c; g.fill(); };
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const O = oval;
  // 図案は、まん中が原点、だいたい -9〜9 の大きさ
  const M = [
    ['いちご', (g) => { O(g, 0, 1, 7, 6.5, '#f0405a'); P(g, '#f0405a', -6.6, 3, 0, 9, 6.6, 3); for (const [x, y] of [[-4, 0], [0, 1], [4, 0], [-2, 4], [2, 4]]) box(g, '#ffe08a', x - 0.5, y - 0.5, 1, 1); P(g, '#3fa24a', -6, -5, -2, -4, 0, -9, 2, -4, 6, -5, 3, -2, 0, -3, -3, -2); }],
    ['ハート', (g) => { O(g, -3.7, -2, 4.3, 4.6, '#ff5d86'); O(g, 3.7, -2, 4.3, 4.6, '#ff5d86'); P(g, '#ff5d86', -7.7, 0, 0, 8.5, 7.7, 0); O(g, -4, -3, 1.6, 1.4, '#ffc3d3'); }],
    ['チューリップ', (g) => { box(g, '#3fa24a', -0.6, 0, 1.2, 9); O(g, -4, 5, 3.6, 1.5, '#5abf5c', 0.6); O(g, 4, 5, 3.6, 1.5, '#5abf5c', -0.6); O(g, 0, -3, 5, 4.5, '#ff7a45'); P(g, '#ff7a45', -5, -3, -5, -9, -2, -6, 0, -9, 2, -6, 5, -9, 5, -3); O(g, -2, -3, 1.2, 2.5, '#ffb07f'); }],
    ['きのこ', (g) => { O(g, 0, 4, 3.6, 5, '#fbe7c6'); O(g, 0, -2, 8.5, 6, '#e8483f'); O(g, -4, -3, 1.7, 1.6, '#fff'); O(g, 1.5, -5, 1.7, 1.6, '#fff'); O(g, 5, -1, 1.5, 1.4, '#fff'); box(g, '#54362b', -2, 5, 1, 1.6); box(g, '#54362b', 1, 5, 1, 1.6); }],
    ['おうち', (g) => { box(g, '#ffefcf', -6, -1, 12, 9); P(g, '#e2604c', -9, -1, 0, -9, 9, -1); box(g, '#8a5a34', -2, 3, 4, 5); box(g, '#6cc0ea', -5, 1, 2.2, 2.2); box(g, '#6cc0ea', 3, 1, 2.2, 2.2); box(g, '#9b5b3a', 4, -8, 2, 4); }],
    ['ケーキ', (g) => { box(g, '#fff2dc', -7, 0, 14, 8); box(g, '#ff94b4', -7, 3, 14, 2); O(g, 0, 0, 8, 2, '#ffd9e5'); for (const x of [-6, -2, 2, 6]) O(g, x, 1.5, 1.4, 2, '#ffd9e5'); O(g, 0, -4, 2.4, 2.4, '#ee3d55'); box(g, '#3fa24a', -1, -7.6, 2, 1.4); }],
    ['ほし', (g) => { const a = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 9, t = -Math.PI / 2 + i * Math.PI / 5; a.push(Math.cos(t) * r, Math.sin(t) * r); } P(g, '#ffc933', ...a); box(g, '#54362b', -2, -1, 1, 1.6); box(g, '#54362b', 1, -1, 1, 1.6); }],
    ['ちょうちょ', (g) => { O(g, -4.4, -3, 4.2, 4.5, '#ff9ac0'); O(g, 4.4, -3, 4.2, 4.5, '#ff9ac0'); O(g, -3.8, 4, 3.3, 3.4, '#8fc7ff'); O(g, 3.8, 4, 3.3, 3.4, '#8fc7ff'); O(g, -4.6, -3, 1.6, 1.7, '#fff'); O(g, 4.6, -3, 1.6, 1.7, '#fff'); O(g, 0, 1, 1.1, 6, '#5e4636'); box(g, '#5e4636', -3, -9, 1, 2); box(g, '#5e4636', 2, -9, 1, 2); }],
    ['かさ', (g) => { g.beginPath(); g.arc(0, 0, 8.5, Math.PI, TAU); g.fillStyle = '#4a9cf0'; g.fill(); P(g, '#ffd95a', -3, 0, 0, -8.5, 3, 0); box(g, '#8a5a34', -0.6, 0, 1.2, 8); box(g, '#8a5a34', 0, 7, 3, 1.2); box(g, '#8a5a34', 2, 5.4, 1.2, 2); }],
    ['クリスマスツリー', (g) => { for (const [y, w] of [[7, 8], [2, 6.5], [-3, 4.6]]) P(g, '#2f8f4d', -w, y, 0, y - 7, w, y); box(g, '#8a5a34', -1.2, 7, 2.4, 2); O(g, -3, 5, 1, 1, '#ff5d5d'); O(g, 3, 5, 1, 1, '#ffd23f'); O(g, 0, 1, 1, 1, '#6fd0ff'); O(g, 2, -3, 0.9, 0.9, '#ff5d5d'); O(g, 0, -8.4, 1.6, 1.4, '#ffd23f'); }],
    ['さくらんぼ', (g) => { g.strokeStyle = '#4a9a48'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-4, 3); g.quadraticCurveTo(-2, -5, 3, -8); g.quadraticCurveTo(4, -3, 4.4, 3); g.stroke(); O(g, 5.5, -7, 3.2, 1.7, '#5abf5c', 0.4); O(g, -4, 4.6, 4, 4, '#e2314e'); O(g, 4.6, 5, 4, 3.9, '#e2314e'); O(g, -5.2, 3.4, 1.1, 1.1, '#ffb3c0'); O(g, 3.4, 3.8, 1.1, 1.1, '#ffb3c0'); }],
    ['ヨット', (g) => { box(g, '#8a5a34', -0.6, -9, 1.2, 13); P(g, '#fff', 1, -8, 8, 3, 1, 3); P(g, '#ff7a6b', -1, -6, -6.5, 3, -1, 3); P(g, '#2f6fc0', -8.5, 4, 8.5, 4, 5.5, 8, -5.5, 8); }],
    ['にじ', (g) => { ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7'].forEach((c, i) => { g.beginPath(); g.arc(0, 4, 9 - i * 1.4, Math.PI, TAU); g.fillStyle = c; g.fill(); }); g.globalCompositeOperation = 'destination-out'; O(g, 0, 4, 2.2, 2.2, '#000'); g.globalCompositeOperation = 'source-over'; for (const x of [-6, 6]) { O(g, x, 5, 3, 2.3, '#e9f5ff'); } }],
    ['ひまわり', (g) => { box(g, '#3fa24a', -0.6, 3, 1.2, 6); O(g, 3, 7, 2.8, 1.2, '#5abf5c', -0.5); for (let i = 0; i < 10; i++) O(g, Math.cos(i * TAU / 10) * 4.6, -2.5 + Math.sin(i * TAU / 10) * 4.6, 2.5, 1.5, '#ffc21a', i * TAU / 10); O(g, 0, -2.5, 3.3, 3.3, '#7a4a26'); }],
    ['ティーカップ', (g) => { g.strokeStyle = '#5fb0d8'; g.lineWidth = 1.5; g.beginPath(); g.arc(6, 1, 2.6, -1.4, 1.6); g.stroke(); P(g, '#8bd0ee', -7, -3, 6, -3, 4, 6, -5, 6); box(g, '#fff', -7, -3, 13, 1.6); O(g, -0.5, 1.5, 1.6, 1.6, '#ff7fa0'); O(g, -0.5, 7.5, 8, 1.2, '#5fb0d8'); box(g, '#b9c4c9', -3, -8, 1, 3); box(g, '#b9c4c9', 1, -8, 1, 3); }],
    ['ロケット', (g) => { P(g, '#ff9a3d', -2.4, 5, 0, 9.5, 2.4, 5); P(g, '#e2464f', -3, 1, -7, 6, -3, 6); P(g, '#e2464f', 3, 1, 7, 6, 3, 6); O(g, 0, -1, 3.8, 7.6, '#e9eef5'); P(g, '#e2464f', -3, -5.4, 0, -9.4, 3, -5.4); O(g, 0, -2, 1.7, 1.7, '#3f8bf0'); }],
    ['アイスクリーム', (g) => { P(g, '#d99a50', -4.6, 1, 4.6, 1, 0, 9.5); O(g, 0, -1, 5.6, 3.6, '#ffb3cd'); O(g, 0, -5, 4.4, 3.6, '#fff3d6'); O(g, 0, -8.2, 1.3, 1.2, '#e2314e'); }],
    ['ゆきだるま', (g) => { O(g, 0, 4, 5.8, 5, '#eaf4fb'); O(g, 0, -3.6, 4.2, 4, '#f6fbff'); box(g, '#3a4a5a', -3.4, -8.6, 6.8, 1.4); box(g, '#3a4a5a', -2.2, -9.5, 4.4, 2); box(g, '#333', -2, -4.6, 1, 1); box(g, '#333', 1, -4.6, 1, 1); box(g, '#ff8a3d', -0.5, -3.4, 2, 1); box(g, '#e2464f', -4, -0.8, 8, 1.6); }]
  ];
  KINDS.forEach((k, i) => M.splice(1 + i * 2, 0, [k[0], (g) => { g.save(); g.translate(0, 0.6); face(g, i, 6.9); g.restore(); }]));
  const cache = new Map();
  // ぬい目：[x, y, 色] を、下から順に
  function stitches(i) {
    if (cache.has(i)) return cache.get(i);
    const Z = 10, c = document.createElement('canvas'); c.width = c.height = N * Z; const g = c.getContext('2d', { willReadFrequently: true });
    g.scale(Z / 1.06, Z / 1.06); g.translate(9.54, 9.54); M[i % M.length][1](g);
    const d = g.getImageData(0, 0, N * Z, N * Z).data, out = [];
    for (let y = N - 1; y >= 0; y--) for (let x = 0; x < N; x++) {
      let r = 0, gg = 0, b = 0, a = 0; for (let v = 2; v < Z - 2; v++) for (let u = 2; u < Z - 2; u++) { const q = ((y * Z + v) * N * Z + x * Z + u) * 4, w = d[q + 3]; r += d[q] * w; gg += d[q + 1] * w; b += d[q + 2] * w; a += w; }
      if (a / 36 > 120) out.push([x, y, [r / a | 0, gg / a | 0, b / a | 0]]);
    }
    cache.set(i, out); return out;
  }
  // 絵 i を、0〜1 の k だけぬったところまで描く。size は一辺の長さ
  function draw(g, i, size, k, ghost) {
    const s = stitches(i), n = Math.round(s.length * k), u = size / (N + 2); g.save(); g.translate(u, u); g.lineCap = 'round'; g.lineWidth = u * 0.34;
    s.forEach(([x, y, c], j) => {
      if (j >= n) { if (ghost) { g.fillStyle = `rgba(${c},.2)`; g.fillRect(x * u + u * 0.1, y * u + u * 0.1, u * 0.8, u * 0.8); } return; }
      const a = x * u + u * 0.17, b = y * u + u * 0.17, w = u * 0.66; g.fillStyle = `rgba(${c},.55)`; g.fillRect(x * u, y * u, u, u);
      g.strokeStyle = `rgb(${c.map((v) => v * 0.82 | 0)})`; g.beginPath(); g.moveTo(a, b); g.lineTo(a + w, b + w); g.stroke(); g.strokeStyle = `rgb(${c})`; g.beginPath(); g.moveTo(a + w, b); g.lineTo(a, b + w); g.stroke();
    }); g.restore();
  }
  root.Motifs = { list: M.map((m) => m[0]), draw };
})(window);
