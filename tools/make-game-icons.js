// トップページに並べるゲームのアイコン（<フォルダ名>-icon.jpg、256×256）を描くスクリプト
// 使い方（このリポジトリのルートで）: node tools/make-game-icons.js [フォルダ名…]  → ルートに <フォルダ名>-icon.jpg ができる（Playwright が要る）
// 絵はそれぞれのゲームの色と描き方をまねて、ブラウザの canvas で描く。ゲームを足したら、下の ICONS に描き方を1つ足す。
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

// ---------- つみつみ都道府県：形はゲームのデータ（tsumitsumi-todofuken/engine.js）から取る ----------
function tsumitsumiData() {
  const E = require(path.join(root, 'tsumitsumi-todofuken', 'engine.js'));
  const COLORS = [['#7cc8ee', '#2b789f'], ['#9bd67c', '#468a2e'], ['#ffd76b', '#a8800e'], ['#f7a65e', '#ad5c1b'], ['#f59bb6', '#ad4a6a'], ['#b9a3e3', '#6a52a3'], ['#70d6c4', '#25897a'], ['#f08778', '#a24233']];
  const byName = (s) => E.SHAPES.find((x) => x.short === s);
  const put = (name, x, y, a) => {
    const s = byName(name), c = Math.cos(a), si = Math.sin(a);
    return { col: COLORS[s.region], pts: s.pts.map(([px, py]) => [x + px * c - py * si, y + px * si + py * c]) };
  };
  // 物理エンジンで実際に積んで止まった置き方（鹿児島・千葉・山口）と、上で落とすのを待っている香川
  return {
    island: E.ISLAND.pts, sea: E.SEA, peak: E.ISLAND.peakX,
    pieces: [put('鹿児島', 0.541, 0.762, 1.142), put('千葉', -0.284, 2.354, 1.894), put('山口', 0.717, 3.628, -0.241)],
    hang: put('香川', 0.62, 6.25, 0)
  };
}

// ---------- つみつみ世界の国：形はゲームのデータ（tsumitsumi-sekai/engine.js）から取る ----------
function sekaiData() {
  const E = require(path.join(root, 'tsumitsumi-sekai', 'engine.js'));
  const COLORS = [['#ffd76b', '#a8800e'], ['#7cc8ee', '#2b789f'], ['#f7a65e', '#ad5c1b'], ['#f08778', '#a24233'], ['#b9a3e3', '#6a52a3'], ['#70d6c4', '#25897a']];
  const put = (code, x, y, a) => {
    const s = E.SHAPES.find((q) => q.code === code), c = Math.cos(a), si = Math.sin(a);
    return { col: COLORS[s.region], rings: s.rings.map((r) => r.map(([px, py]) => [x + px * c - py * si, y + px * si + py * c])) };
  };
  // 物理エンジンで実際に積んで止まった置き方（サウジアラビア・フランス・日本）
  return {
    island: E.ISLAND.pts, sea: E.SEA, top: 2.94,
    pieces: [put('SAU', -0.867, -0.806, 0.556), put('FRA', 0.223, 0.603, -1.98), put('JPN', -0.886, 1.396, 0.131)]
  };
}
// てんてこケーキ屋さん：ゲームの絵（art.js）をそのまま使う
const cakeData = () => require('fs').readFileSync(require('path').join(__dirname, '..', 'tenteko-cake', 'art.js'), 'utf8');
const DATA = { 'yurayura-crane': () => ['phys', 'engine', 'art'].map((f) => fs.readFileSync(path.join(root, 'yurayura-crane', f + '.js'), 'utf8')).join('\n'), 'morimori-toride': () => fs.readFileSync(path.join(root, 'morimori-toride', 'art.js'), 'utf8'), 'tsumitsumi-todofuken': tsumitsumiData, 'tsumitsumi-sekai': sekaiData, 'tenteko-cake': cakeData };

// ---------- ブラウザの中で描く（N×N の座標で描く） ----------
const ICONS = {
  'amedama-pop': function (g, N) {
    const TAU = Math.PI * 2;
    const PAL = {
      red: ['#ff5a6e', '#c81e45', '#ffc2ca'], yellow: ['#ffd23f', '#d38f00', '#fff3b0'], blue: ['#43a8ff', '#1c5fc8', '#c6e6ff'],
      green: ['#4fd67a', '#178c41', '#c8f7d6'], purple: ['#b26bff', '#6c2bcc', '#e8d2ff']
    };
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const bg = g.createRadialGradient(N * 0.5, N * 0.38, 10, N * 0.5, N * 0.5, N * 0.75);
    bg.addColorStop(0, '#4a2a80'); bg.addColorStop(1, '#1d1233');
    g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const cell = N / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#ffffff12' : '#ffffff08'; rr(c * cell + 5, r * cell + 5, cell - 10, cell - 10, cell * 0.22); g.fill(); }
    function shapePath(color, R) {
      g.beginPath();
      if (color === 'red') g.arc(0, 0, R, 0, TAU);
      else if (color === 'yellow') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? R * 0.64 : R * 1.08; g.lineTo(Math.cos(a) * d, Math.sin(a) * d + R * 0.06); } g.closePath(); }
      else if (color === 'blue') rr(-R * 0.86, -R * 0.86, R * 1.72, R * 1.72, R * 0.36);
      else if (color === 'green') { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); }
      else { g.moveTo(0, R * 0.98); g.bezierCurveTo(-R * 1.3, R * 0.05, -R * 1.0, -R * 1.05, 0, -R * 0.45); g.bezierCurveTo(R * 1.0, -R * 1.05, R * 1.3, R * 0.05, 0, R * 0.98); }
    }
    function face(R, dy, eye) {
      g.fillStyle = '#ff7f9f66';
      g.beginPath(); g.ellipse(-R * 0.5, dy + R * 0.22, R * 0.16, R * 0.1, 0, 0, TAU); g.ellipse(R * 0.5, dy + R * 0.22, R * 0.16, R * 0.1, 0, 0, TAU); g.fill();
      g.fillStyle = eye;
      g.beginPath(); g.ellipse(-R * 0.28, dy, R * 0.1, R * 0.13, 0, 0, TAU); g.ellipse(R * 0.28, dy, R * 0.1, R * 0.13, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-R * 0.25, dy - R * 0.05, R * 0.035, 0, TAU); g.arc(R * 0.31, dy - R * 0.05, R * 0.035, 0, TAU); g.fill();
      g.strokeStyle = eye; g.lineWidth = R * 0.07; g.lineCap = 'round';
      g.beginPath(); g.arc(0, dy + R * 0.14, R * 0.13, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    }
    function candy(color, x, y, R, rot) {
      const [base, dark, light] = PAL[color];
      g.save(); g.translate(x, y); g.rotate(rot || 0); g.lineJoin = 'round';
      g.shadowColor = '#0006'; g.shadowBlur = R * 0.3; g.shadowOffsetY = R * 0.12;
      shapePath(color, R); g.strokeStyle = dark; g.lineWidth = R * 0.34; g.stroke();
      g.shadowColor = 'transparent';
      const gr = g.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.25);
      gr.addColorStop(0, light); gr.addColorStop(0.45, base); gr.addColorStop(1, dark);
      shapePath(color, R); g.fillStyle = gr; g.fill(); g.strokeStyle = base; g.lineWidth = R * 0.12; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-R * 0.36, -R * 0.44, R * 0.26, R * 0.13, -0.6, 0, TAU); g.fill();
      face(color === 'purple' ? R * 0.9 : R, color === 'purple' ? R * 0.05 : R * 0.08, '#3b1630');
      g.restore();
    }
    function sparkle(x, y, r, c) {
      g.fillStyle = c; g.beginPath();
      g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
    }
    // まん中の赤があめがはじけるところ
    g.save(); g.translate(N * 0.5, N * 0.53);
    g.strokeStyle = '#fff3b0'; g.lineCap = 'round'; g.lineWidth = 6;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; g.beginPath(); g.moveTo(Math.cos(a) * 78, Math.sin(a) * 78); g.lineTo(Math.cos(a) * 96, Math.sin(a) * 96); g.stroke(); }
    g.restore();
    candy('blue', 62, 66, 30, -0.12);
    candy('yellow', 196, 62, 33, 0.15);
    candy('green', 58, 196, 30, 0.1);
    candy('purple', 198, 198, 34, -0.1);
    candy('red', N * 0.5, N * 0.53, 54, 0);
    sparkle(124, 30, 11, '#ffd23f'); sparkle(232, 128, 8, '#fff'); sparkle(22, 124, 8, '#ffd23f'); sparkle(130, 232, 8, '#fff');
  },

  'kasane-tile': function (g, N) {
    const TAU = Math.PI * 2, INK = '#3a2a2a';
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
    const oval = (x, y, rx, ry, rot, c, line) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
    const shine = (x, y, rx, ry) => oval(x, y, rx, ry, -0.6, 'rgba(255,255,255,.55)');
    const eyes = (dx, y, r) => { dot(-dx, y, r, INK); dot(dx, y, r, INK); dot(-dx + r * 0.35, y - r * 0.35, r * 0.35, '#fff'); dot(dx + r * 0.35, y - r * 0.35, r * 0.35, '#fff'); };
    const cheeks = (dx, y, R) => { oval(-dx, y, R * 0.13, R * 0.08, 0, '#ff8a9a99'); oval(dx, y, R * 0.13, R * 0.08, 0, '#ff8a9a99'); };
    const mixHex = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const PIC = {
      apple: ['#e53935', (R, L) => {
        g.beginPath(); g.moveTo(R * 0.05, -R * 0.45); g.quadraticCurveTo(R * 0.12, -R * 0.8, R * 0.3, -R * 0.95); g.strokeStyle = '#6d4c41'; g.lineWidth = L * 1.4; g.stroke();
        g.beginPath(); g.moveTo(0, -R * 0.5);
        g.bezierCurveTo(R * 0.55, -R * 0.85, R * 1.1, -R * 0.3, R * 0.75, R * 0.45);
        g.bezierCurveTo(R * 0.5, R * 1.0, R * 0.1, R * 0.85, 0, R * 0.75);
        g.bezierCurveTo(-R * 0.1, R * 0.85, -R * 0.5, R * 1.0, -R * 0.75, R * 0.45);
        g.bezierCurveTo(-R * 1.1, -R * 0.3, -R * 0.55, -R * 0.85, 0, -R * 0.5);
        g.fillStyle = '#e53935'; g.fill(); g.strokeStyle = INK; g.lineWidth = L; g.stroke();
        oval(R * 0.38, -R * 0.72, R * 0.3, R * 0.14, -0.5, '#43a047', L * 0.8);
        shine(-R * 0.4, -R * 0.15, R * 0.18, R * 0.1);
      }],
      chick: ['#fbc02d', (R, L) => {
        const col = '#fbc02d';
        for (const a of [-0.35, 0, 0.35]) oval(Math.sin(a) * R * 0.3, -R * 0.82, R * 0.08, R * 0.2, a, col, L * 0.7);
        oval(0, R * 0.1, R * 0.85, R * 0.8, 0, col, L);
        oval(R * 0.62, R * 0.3, R * 0.2, R * 0.3, -0.6, '#f9a825');
        eyes(R * 0.3, -R * 0.05, R * 0.1);
        g.beginPath(); g.moveTo(-R * 0.14, R * 0.12); g.lineTo(R * 0.14, R * 0.12); g.lineTo(0, R * 0.34); g.closePath(); g.fillStyle = '#ef6c00'; g.fill();
        cheeks(R * 0.5, R * 0.2, R);
      }],
      bear: ['#8d5a3b', (R, L) => {
        const col = '#8d5a3b';
        oval(-R * 0.6, -R * 0.58, R * 0.26, R * 0.26, 0, col, L); oval(R * 0.6, -R * 0.58, R * 0.26, R * 0.26, 0, col, L);
        dot(-R * 0.6, -R * 0.58, R * 0.12, '#d7a77f'); dot(R * 0.6, -R * 0.58, R * 0.12, '#d7a77f');
        oval(0, R * 0.08, R * 0.85, R * 0.78, 0, col, L);
        oval(0, R * 0.32, R * 0.36, R * 0.27, 0, '#d7a77f');
        oval(0, R * 0.22, R * 0.12, R * 0.08, 0, INK);
        eyes(R * 0.33, -R * 0.08, R * 0.09);
        cheeks(R * 0.55, R * 0.25, R);
      }]
    };
    // ゲームと同じタイル（下に厚み、クリーム色、まん中に絵）。dim：下の段（少し暗い）
    function tile(kind, x, y, w, rot, dim) {
      const h = w * 1.12, d = w * 0.09, [col, pic] = PIC[kind];
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot || 0); g.translate(-w / 2, -h / 2);
      g.shadowColor = '#0007'; g.shadowBlur = w * 0.14; g.shadowOffsetY = w * 0.06;
      rr(d, d, w, h, w * 0.16); g.fillStyle = '#b49a6c'; g.fill();
      g.shadowColor = 'transparent';
      rr(d * 0.5, d * 0.5, w, h, w * 0.16); g.fillStyle = '#d9c39a'; g.fill();
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.55, '#f8efdc'); gr.addColorStop(1, mixHex('#f1e4c8', col, 0.28));
      rr(0, 0, w, h, w * 0.16); g.fillStyle = gr; g.fill();
      g.strokeStyle = '#c9b48a'; g.lineWidth = w * 0.025; g.stroke();
      g.save(); g.translate(w / 2, h / 2); g.lineJoin = 'round'; g.lineCap = 'round'; pic(w * 0.36, w * 0.36 * 0.08); g.restore();
      if (dim) { rr(0, 0, w, h, w * 0.16); g.fillStyle = '#0f3a3f55'; g.fill(); }
      g.restore();
    }
    const bg = g.createRadialGradient(N * 0.5, N * 0.4, 10, N * 0.5, N * 0.5, N * 0.75);
    bg.addColorStop(0, '#1f7078'); bg.addColorStop(1, '#0c3136');
    g.fillStyle = bg; g.fillRect(0, 0, N, N);
    // 下の段に2まい、その上に1まい重なっている
    tile('chick', 26, 104, 96, -0.06, true);
    tile('apple', 136, 100, 96, 0.06, true);
    tile('bear', 72, 40, 112, 0, false);
    // 手前のトレイ（3つそろえると消える）
    g.fillStyle = '#0a272b'; rr(28, 222, 200, 26, 13); g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = i < 2 ? '#8d5a3b' : '#ffffff1a'; rr(40 + i * 37, 229, 28, 12, 6); g.fill(); }
  },

  'tsumitsumi-todofuken': function (g, N, D) {
    const yTop = 7.1, S = N / (yTop - D.sea + 0.7), cx = D.peak;
    const tx = (x) => N / 2 + (x - cx) * S, ty = (y) => (yTop - y) * S;
    const poly = (pts) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1])))); g.closePath(); };
    const sky = g.createLinearGradient(0, 0, 0, N);
    sky.addColorStop(0, '#0b1238'); sky.addColorStop(0.4, '#1e3c82'); sky.addColorStop(0.75, '#4e8fd6'); sky.addColorStop(1, '#a8e0ff');
    g.fillStyle = sky; g.fillRect(0, 0, N, N);
    g.fillStyle = '#fff';
    for (const [x, y, r] of [[28, 26, 1.8], [62, 52, 1.2], [214, 22, 2], [236, 64, 1.3], [22, 90, 1.2], [188, 48, 1.1], [240, 110, 1], [44, 132, 1]]) { g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // 北海道（台）
    poly(D.island);
    const ig = g.createLinearGradient(0, ty(0), 0, ty(D.sea));
    ig.addColorStop(0, '#a7d67a'); ig.addColorStop(0.6, '#86bb5e'); ig.addColorStop(1, '#c9b27a');
    g.fillStyle = ig; g.fill(); g.lineJoin = 'round'; g.lineWidth = 2.4; g.strokeStyle = '#4c7a32'; g.stroke();
    // 海
    const sy = ty(D.sea), sg = g.createLinearGradient(0, sy, 0, N);
    sg.addColorStop(0, '#2f86d6'); sg.addColorStop(1, '#174a8c');
    g.fillStyle = sg; g.beginPath(); g.moveTo(0, sy);
    for (let x = 0; x <= N; x += 4) g.lineTo(x, sy + Math.sin(x / 11) * 2.2);
    g.lineTo(N, N); g.lineTo(0, N); g.fill();
    // 積んだ県
    for (const p of D.pieces) { poly(p.pts); g.fillStyle = p.col[0]; g.fill(); g.lineWidth = 2.2; g.strokeStyle = p.col[1]; g.stroke(); }
    // 落とすのを待っている県と、落ちる線
    const hx = tx(D.hang.pts.reduce((s, q) => s + q[0], 0) / D.hang.pts.length);
    const hy = Math.max(...D.hang.pts.map((q) => ty(q[1])));
    g.setLineDash([5, 6]); g.strokeStyle = '#ffffffaa'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(hx, hy + 5); g.lineTo(hx, ty(5.0)); g.stroke(); g.setLineDash([]);
    poly(D.hang.pts); g.shadowColor = '#fff8'; g.shadowBlur = 12; g.fillStyle = D.hang.col[0]; g.fill(); g.shadowBlur = 0;
    g.lineWidth = 2.2; g.strokeStyle = D.hang.col[1]; g.stroke();
  },

  'tsumitsumi-sekai': function (g, N, D) {
    const yTop = D.top + 1.3, S = N / (yTop - D.sea + 0.55), cx = -0.4;
    const tx = (x) => N / 2 + (x - cx) * S, ty = (y) => (yTop - y) * S;
    const ring = (pts) => { pts.forEach((q, i) => (i ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1])))); g.closePath(); };
    const sky = g.createLinearGradient(0, 0, 0, N);
    sky.addColorStop(0, '#0b1238'); sky.addColorStop(0.45, '#1e3c82'); sky.addColorStop(0.8, '#4e8fd6'); sky.addColorStop(1, '#a8e0ff');
    g.fillStyle = sky; g.fillRect(0, 0, N, N);
    g.fillStyle = '#fff';
    for (const [x, y, r] of [[26, 24, 1.8], [70, 44, 1.2], [210, 20, 2], [236, 58, 1.3], [24, 84, 1.2], [186, 40, 1.1], [238, 100, 1], [52, 120, 1]]) { g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // ロシア（台）
    g.beginPath(); ring(D.island);
    const ig = g.createLinearGradient(0, ty(0), 0, ty(D.sea));
    ig.addColorStop(0, '#a7d67a'); ig.addColorStop(0.6, '#86bb5e'); ig.addColorStop(1, '#c9b27a');
    g.fillStyle = ig; g.fill(); g.lineJoin = 'round'; g.lineWidth = 2.2; g.strokeStyle = '#4c7a32'; g.stroke();
    // 海
    const sy = ty(D.sea), sg = g.createLinearGradient(0, sy, 0, N);
    sg.addColorStop(0, '#2f86d6'); sg.addColorStop(1, '#174a8c');
    g.fillStyle = sg; g.beginPath(); g.moveTo(0, sy);
    for (let x = 0; x <= N; x += 4) g.lineTo(x, sy + Math.sin(x / 11) * 2);
    g.lineTo(N, N); g.lineTo(0, N); g.fill();
    // 積んだ国（日本は4つの島がひとまとまり）
    for (const p of D.pieces) {
      g.beginPath(); for (const r of p.rings) ring(r);
      g.fillStyle = p.col[0]; g.fill(); g.lineWidth = 2; g.strokeStyle = p.col[1]; g.stroke();
    }
    // 地球のまわりをまわる衛星（高く積むゲームのしるし）
    g.save(); g.translate(206, 70); g.rotate(-0.5);
    g.fillStyle = '#7cc8ee'; g.fillRect(-22, -6, 14, 12); g.fillRect(8, -6, 14, 12);
    g.strokeStyle = '#2b789f'; g.lineWidth = 1.5; g.strokeRect(-22, -6, 14, 12); g.strokeRect(8, -6, 14, 12);
    g.fillStyle = '#e8edf5'; g.fillRect(-7, -8, 14, 16); g.strokeStyle = '#8a96a8'; g.strokeRect(-7, -8, 14, 16);
    g.restore();
  },

  'purun-block': function (g, N) {
    // ゲームと同じ、つやのあるゼリーのブロック。盤の上に、そろいかけの列と、上から置こうとしている T のピース
    const TAU = Math.PI * 2;
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const JELLY = ['#ff4f6d', '#ff9a3c', '#ffcf2e', '#4fcf6a', '#33b4ff', '#9a6bff', '#ff74cf'];
    function strawberry(R) {
      g.beginPath(); g.moveTo(0, R * 0.95);
      g.bezierCurveTo(-R * 0.55, R * 0.7, -R * 0.95, R * 0.05, -R * 0.8, -R * 0.4);
      g.bezierCurveTo(-R * 0.65, -R * 0.75, -R * 0.2, -R * 0.65, 0, -R * 0.55);
      g.bezierCurveTo(R * 0.2, -R * 0.65, R * 0.65, -R * 0.75, R * 0.8, -R * 0.4);
      g.bezierCurveTo(R * 0.95, R * 0.05, R * 0.55, R * 0.7, 0, R * 0.95);
      g.fillStyle = '#ff3b5c'; g.fill(); g.strokeStyle = '#4a1d40'; g.lineWidth = R * 0.1; g.stroke();
      for (const [x, y] of [[-0.4, -0.15], [0, -0.2], [0.4, -0.15], [-0.22, 0.2], [0.22, 0.2], [0, 0.55]]) { g.beginPath(); g.ellipse(x * R, y * R, R * 0.05, R * 0.08, 0, 0, TAU); g.fillStyle = '#ffe27a'; g.fill(); }
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55; g.beginPath(); g.ellipse(Math.cos(a) * R * 0.28, -R * 0.57 + Math.sin(a) * R * 0.1, R * 0.24, R * 0.09, a, 0, TAU); g.fillStyle = '#3fae3a'; g.fill(); }
    }
    function cell(x, y, s, col, berry) {
      const c = berry ? '#fff1e4' : col, m = s * 0.04, w = s - m * 2, r = s * 0.24;
      rr(x + m, y + m + s * 0.03, w, w - s * 0.02, r); g.fillStyle = mix(c, '#2a0a20', 0.45); g.fill();
      const gr = g.createLinearGradient(0, y + m, 0, y + m + w);
      gr.addColorStop(0, mix(c, '#ffffff', 0.35)); gr.addColorStop(0.5, c); gr.addColorStop(1, mix(c, '#3a0a2a', 0.22));
      rr(x + m, y + m, w, w - s * 0.04, r); g.fillStyle = gr; g.fill();
      g.strokeStyle = mix(c, '#3a0a2a', 0.35); g.lineWidth = s * 0.03; g.stroke();
      rr(x + m + s * 0.14, y + m + s * 0.09, w * 0.56, s * 0.16, s * 0.08); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
      if (berry) { g.save(); g.translate(x + s / 2, y + s * 0.52); strawberry(s * 0.32); g.restore(); }
    }
    const bg = g.createRadialGradient(N * 0.5, N * 0.35, 10, N * 0.5, N * 0.5, N * 0.8);
    bg.addColorStop(0, '#5a2a63'); bg.addColorStop(1, '#2a0f30');
    g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const s = 50, ox = (N - s * 4) / 2, oy = (N - s * 4) / 2 + 6;
    rr(ox - 6, oy - 6, s * 4 + 12, s * 4 + 12, 18); g.fillStyle = '#1f0b26'; g.fill();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { rr(ox + c * s + 3, oy + r * s + 3, s - 6, s - 6, 11); g.fillStyle = (r + c) % 2 ? '#311439' : '#2c1134'; g.fill(); }
    // 下の2段（右下があいていて、T のピースで1列そろう）
    const board = [[2, 0, 3], [2, 2, -1], [3, 0, 0], [3, 1, 4], [3, 2, 2], [1, 0, 1], [2, 3, 6]];
    for (const [r, c, k] of board) cell(ox + c * s, oy + r * s, s, JELLY[Math.max(0, k)], k < 0);
    // 置こうとしている T のピース（少し浮いて、影つき）
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 7;
    for (const [r, c] of [[0, 1], [0, 2], [0, 3], [1, 2]]) cell(ox + c * s + 6, oy + r * s - 12, s, JELLY[5]);
    g.restore();
  },

  'irowake-juice': function (g, N) {
    // ゲームと同じ、木の棚に並んだジュースのコップ。左はまざったコップ、右はそろってストローの立ったコップ
    const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const C = ['#ff3b5c', '#ff9420', '#ffe13a', '#33c0ff', '#9547de', '#86dc50'];
    const bg = g.createLinearGradient(0, 0, 0, N);
    bg.addColorStop(0, '#5a3524'); bg.addColorStop(1, '#2a170e');
    g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const glass = (x, y, w, h, layers, straw) => {
      const r = w * 0.38, lh = (h - w * 0.2) / 4, bottom = y + h - w * 0.08;
      const path = (px, py, pw, ph) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + ph - r); g.arcTo(px, py + ph, px + r, py + ph, r); g.lineTo(px + pw - r, py + ph); g.arcTo(px + pw, py + ph, px + pw, py + ph - r, r); g.lineTo(px + pw, py); };
      if (straw) {
        const sx = x + w * 0.6; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(sx, y + h * 0.4); g.lineTo(sx + w * 0.3, y - w * 0.5); g.lineTo(sx + w * 0.62, y - w * 0.58);
        g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(); g.setLineDash([8, 8]); g.strokeStyle = '#ff5c5c'; g.stroke(); g.setLineDash([]);
      }
      g.save(); path(x + 3, y, w - 6, h - 3); g.closePath(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, y, w, h);
      layers.forEach((k, i) => {
        const col = C[k], yy = bottom - (i + 1) * lh;
        const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, mix(col, '#000000', 0.12)); gr.addColorStop(0.35, mix(col, '#ffffff', 0.15)); gr.addColorStop(1, mix(col, '#000000', 0.2));
        g.fillStyle = gr; g.fillRect(x, yy, w, lh + 0.6);
      });
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, bottom - layers.length * lh, w, 3);
      g.restore();
      path(x, y, w, h); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
      g.beginPath(); g.moveTo(x + w * 0.2, y + h * 0.1); g.lineTo(x + w * 0.2, y + h * 0.7); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 4; g.stroke();
    };
    // 棚
    g.fillStyle = '#1a0d06'; g.fillRect(0, 216, N, 16);
    const sh = g.createLinearGradient(0, 206, 0, 220); sh.addColorStop(0, '#c4884f'); sh.addColorStop(1, '#7c4b2a');
    g.fillStyle = sh; g.fillRect(0, 206, N, 14);
    glass(22, 66, 62, 140, [3, 0, 1, 0]);
    glass(97, 66, 62, 140, [1, 2, 4]);
    glass(172, 66, 62, 140, [0, 0, 0, 0], true);
  },

  'kuttsuki-hoshi': function (g, N) {
    // ゲームと同じ、顔のついたまるい星。夜空の箱に、ちきゅう・つき・小さい星が積もっている
    const TAU = Math.PI * 2;
    const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); };
    const bg = g.createLinearGradient(0, 0, 0, N);
    bg.addColorStop(0, '#0a0d2a'); bg.addColorStop(0.7, '#1b1f55'); bg.addColorStop(1, '#2c2464');
    g.fillStyle = bg; g.fillRect(0, 0, N, N);
    g.globalAlpha = 0.85;
    for (const [x, y, r] of [[30, 30, 1.8], [80, 18, 1.3], [200, 26, 2], [236, 40, 1.3], [170, 14, 1.1], [52, 52, 1.1]]) dot(x, y, r, '#fff');
    g.globalAlpha = 1;
    const star = (cx, cy, R, col, deco) => {
      g.save(); g.translate(cx, cy);
      g.beginPath(); g.arc(0, 0, R, 0, TAU);
      const gr = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R); gr.addColorStop(0, mix(col, '#ffffff', 0.45)); gr.addColorStop(0.7, col); gr.addColorStop(1, mix(col, '#1a1040', 0.25));
      g.fillStyle = gr; g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); if (deco) deco(R); g.restore();
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.lineWidth = Math.max(1.5, R * 0.06); g.strokeStyle = mix(col, '#1a1040', 0.45); g.stroke();
      const ink = '#2a1c4a', er = R * 0.11, ex = R * 0.28;
      dot(-ex, 0, er, ink); dot(ex, 0, er, ink); dot(-ex + er * 0.35, -er * 0.35, er * 0.4, '#fff'); dot(ex + er * 0.35, -er * 0.35, er * 0.4, '#fff');
      g.beginPath(); g.arc(0, R * 0.12, R * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); g.strokeStyle = ink; g.lineWidth = Math.max(1.5, R * 0.06); g.lineCap = 'round'; g.stroke();
      g.globalAlpha = 0.55; dot(-ex - R * 0.12, R * 0.2, R * 0.1, '#ff7aa0'); dot(ex + R * 0.12, R * 0.2, R * 0.1, '#ff7aa0'); g.globalAlpha = 1;
      g.beginPath(); g.ellipse(-R * 0.42, -R * 0.52, R * 0.22, R * 0.11, -0.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
      g.restore();
    };
    // 箱と、あふれる線
    g.strokeStyle = 'rgba(210,215,255,.65)'; g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(16, 70); g.lineTo(16, 240); g.lineTo(240, 240); g.lineTo(240, 70); g.stroke();
    g.setLineDash([9, 8]); g.strokeStyle = 'rgba(255,170,200,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 92); g.lineTo(234, 92); g.stroke(); g.setLineDash([]);
    star(82, 176, 60, '#4aa3ff', (R) => { g.fillStyle = '#5fcf6a'; g.beginPath(); g.ellipse(-R * 0.45, -R * 0.4, R * 0.35, R * 0.22, 0.5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(R * 0.5, R * 0.5, R * 0.4, R * 0.25, -0.4, 0, TAU); g.fill(); });
    star(186, 196, 41, '#fff0bf', (R) => { for (const [x, y, r] of [[-0.5, -0.45, 0.16], [0.5, 0.4, 0.2], [0.2, -0.62, 0.1]]) dot(x * R, y * R, r * R, 'rgba(190,160,80,.35)'); });
    star(196, 131, 24, '#ff9fd0');
    // 落とす前の星
    star(128, 40, 22, '#ffe27a');
  },

  'nyoro-nyoro': function (g, N) {
    // ゲームと同じ、草の市松の野原にからまったにょろ。右上の1匹は外へ出ていくところ
    const TAU = Math.PI * 2;
    const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
    const cs = 48, ox = 56, oy = 62;
    g.fillStyle = '#1d4a2b'; g.fillRect(0, 0, N, N);
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    rr(ox - cs / 2 - 7, oy - cs / 2 - 7, cs * 4 + 14, cs * 4 + 14, 18); g.fillStyle = '#4f9a45'; g.fill();
    g.save(); rr(ox - cs / 2, oy - cs / 2, cs * 4, cs * 4, 12); g.clip();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? '#8fcf68' : '#9ad873'; g.fillRect(ox - cs / 2 + c * cs, oy - cs / 2 + r * cs, cs, cs); }
    g.restore();
    const P = (r, c) => [ox + c * cs, oy + r * cs];
    const line = (pts) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); };
    const snake = (cells, dir, col, pat) => {
      const pts = cells.map(([r, c]) => P(r, c)), dark = mix(col, '#10301a', 0.45), bw = cs * 0.56, h = pts[pts.length - 1];
      const fx = DC[dir], fy = DR[dir], lx = -fy, ly = fx;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.save(); g.translate(0, 4); line(pts); g.strokeStyle = 'rgba(0,40,10,.25)'; g.lineWidth = bw + 3; g.stroke(); g.restore();
      line(pts); g.strokeStyle = dark; g.lineWidth = bw + 4; g.stroke();
      line(pts); g.strokeStyle = col; g.lineWidth = bw; g.stroke();
      if (pat === 1) { line(pts); g.setLineDash([8, 10]); g.lineCap = 'butt'; g.strokeStyle = mix(col, '#ffffff', 0.38); g.lineWidth = bw * 0.92; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (pat === 2) { line(pts); g.setLineDash([0.01, 17]); g.strokeStyle = mix(col, '#ffffff', 0.45); g.lineWidth = bw * 0.36; g.stroke(); g.setLineDash([]); }
      g.save(); g.translate(-4, -4); line(pts); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = bw * 0.22; g.stroke(); g.restore();
      const hr = cs * 0.4;
      g.beginPath(); g.moveTo(h[0] + fx * hr * 0.8, h[1] + fy * hr * 0.8); g.lineTo(h[0] + fx * hr * 1.45, h[1] + fy * hr * 1.45); g.strokeStyle = '#e8384f'; g.lineWidth = 4; g.stroke();
      for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(h[0] + fx * hr * 1.4, h[1] + fy * hr * 1.4); g.lineTo(h[0] + fx * hr * 1.65 + lx * sg * hr * 0.22, h[1] + fy * hr * 1.65 + ly * sg * hr * 0.22); g.stroke(); }
      g.beginPath(); g.arc(h[0], h[1], hr, 0, TAU); g.fillStyle = col; g.fill(); g.strokeStyle = dark; g.lineWidth = 2.5; g.stroke();
      g.beginPath(); g.arc(h[0] - 4, h[1] - 5, hr * 0.42, 0, TAU); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
      for (const sg of [-1, 1]) {
        const x = h[0] + fx * hr * 0.3 + lx * sg * hr * 0.45, y = h[1] + fy * hr * 0.3 + ly * sg * hr * 0.45;
        g.beginPath(); g.arc(x, y, hr * 0.3, 0, TAU); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.arc(x + fx * hr * 0.1, y + fy * hr * 0.1, hr * 0.17, 0, TAU); g.fillStyle = '#1d2a22'; g.fill();
        g.beginPath(); g.arc(x + fx * hr * 0.1 - 1.5, y + fy * hr * 0.1 - 1.5, hr * 0.06, 0, TAU); g.fillStyle = '#fff'; g.fill();
      }
      g.globalAlpha = 0.45;
      for (const sg of [-1, 1]) { g.beginPath(); g.arc(h[0] - fx * hr * 0.15 + lx * sg * hr * 0.68, h[1] - fy * hr * 0.15 + ly * sg * hr * 0.68, hr * 0.17, 0, TAU); g.fillStyle = '#ff7a90'; g.fill(); }
      g.globalAlpha = 1;
    };
    snake([[3, 0], [2, 0], [2, 1], [3, 1], [3, 2], [3, 3]], 1, '#3cc4ff', 2);
    snake([[0, 0], [1, 0], [1, 1], [1, 2], [0, 2]], 0, '#7ed957', 1);
    snake([[1, 3], [2, 3], [2, 2]], 3, '#ffd23a', 0);
    snake([[0.35, 3], [-0.72, 3]], 0, '#ff4d6d', 0);
  },

  'warawara-piyo': function (g, N) {
    const TAU = Math.PI * 2;
    const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
    function chick(g, R, skin, front, f) {
      const col = '#ffd93b', dark = '#e8a800';
      g.lineJoin = g.lineCap = 'round';
      g.strokeStyle = '#ff8a1c'; g.lineWidth = R * 0.2;
      for (const s of [-1, 1]) { const up = f * s > 0 ? R * 0.22 : 0; g.beginPath(); g.moveTo(s * R * 0.35, -R * 0.4); g.lineTo(s * R * 0.35, -R * 0.08 - up); g.lineTo(s * R * 0.58, -R * 0.02 - up); g.stroke(); }
      const y = -R * 1.12;
      oval(g, 0, y, R * 1.02, R * 0.98, dark); oval(g, 0, y - R * 0.05, R * 0.92, R * 0.88, col);
      for (const s of [-1, 1]) { oval(g, s * R * 0.9, y + R * 0.12, R * 0.24, R * 0.44, dark, -s * (0.35 + 0.3 * Math.abs(f))); oval(g, s * R * 0.87, y + R * 0.08, R * 0.17, R * 0.36, col, -s * (0.35 + 0.3 * Math.abs(f))); }
      oval(g, -R * 0.32, y - R * 0.45, R * 0.26, R * 0.14, 'rgba(255,255,255,.5)', -0.5);
      if (front) {
        g.fillStyle = '#ff7f9f77'; oval(g, -R * 0.55, y + R * 0.18, R * 0.17, R * 0.11, '#ff7f8f88'); oval(g, R * 0.55, y + R * 0.18, R * 0.17, R * 0.11, '#ff7f8f88');
        for (const s of [-1, 1]) { oval(g, s * R * 0.34, y - R * 0.06, R * 0.12, R * 0.15, '#3a2410'); oval(g, s * R * 0.34 + R * 0.04, y - R * 0.11, R * 0.045, R * 0.045, '#fff'); }
        g.beginPath(); g.moveTo(-R * 0.17, y + R * 0.08); g.lineTo(R * 0.17, y + R * 0.08); g.lineTo(0, y + R * 0.32); g.closePath(); g.fillStyle = '#ff8a1c'; g.fill();
      } else { g.beginPath(); g.moveTo(-R * 0.2, y + R * 0.4); g.lineTo(0, y + R * 0.72); g.lineTo(R * 0.2, y + R * 0.4); g.closePath(); g.fillStyle = dark; g.fill(); }
      const t = y - R * 0.85;
      g.strokeStyle = dark; g.lineWidth = R * 0.13; g.beginPath(); g.moveTo(0, t); g.quadraticCurveTo(-R * 0.05, t - R * 0.25, R * 0.16, t - R * 0.32); g.moveTo(0, t); g.quadraticCurveTo(-R * 0.18, t - R * 0.1, -R * 0.22, t - R * 0.25); g.stroke();
    }
    const sky = g.createLinearGradient(0, 0, 0, 90); sky.addColorStop(0, '#7fd0f7'); sky.addColorStop(1, '#e4f8ff'); g.fillStyle = sky; g.fillRect(0, 0, N, N);
    g.fillStyle = '#8ed35f'; g.fillRect(0, 74, N, N);
    const quad = (a, b, y1, c, d, y2, col) => { g.beginPath(); g.moveTo(a, y1); g.lineTo(b, y1); g.lineTo(d, y2); g.lineTo(c, y2); g.closePath(); g.fillStyle = col; g.fill(); };
    quad(84, 172, 74, -50, 306, N, '#fff7df'); quad(88, 168, 74, -36, 292, N, '#f5dba4');
    // 青いゲート（×）
    g.fillStyle = 'rgba(48,146,255,.8)'; g.fillRect(42, 20, 172, 92); g.fillStyle = '#1667cc'; g.fillRect(42, 20, 172, 10);
    g.fillStyle = '#fff'; for (const x of [34, 212]) { g.beginPath(); g.roundRect(x, 12, 11, 106, 5); g.fill(); }
    g.lineCap = 'round'; for (const [c, w] of [['#1257ad', 26], ['#fff', 14]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(107, 45); g.lineTo(149, 87); g.moveTo(149, 45); g.lineTo(107, 87); g.stroke(); }
    // ひよこの群れ
    for (const [x, y, R] of [[80, 158, 22], [128, 150, 22], [176, 158, 22], [50, 194, 27], [206, 194, 27], [102, 190, 27], [154, 190, 27], [24, 244, 32], [232, 244, 32], [76, 240, 34], [180, 240, 34], [128, 250, 44]]) { oval(g, x, y, R * 0.8, R * 0.25, 'rgba(90,60,20,.25)'); g.save(); g.translate(x, y); chick(g, R, 0, true, 0); g.restore(); }
  },

  'omukae-parking': function (g, N) {
    const TAU = Math.PI * 2, E = { KINDS: [['たこ', '#f0445a', '#a81f36'], ['ペンギン', '#3b8bf0', '#1c57ab'], ['ひよこ', '#ffcb1f', '#b98400'], ['かえる', '#46b84e', '#1f7a2c'], ['うさぎ', '#a565e8', '#6a32a8']] };
    function rr(g, x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
    const tri = (g, a, b, c, d, e, f, col) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fillStyle = col; g.fill(); };
    function face(g, k, R) {
      const [, col, dark] = E.KINDS[k], ink = '#2b2230', S = [-1, 1];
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
    const putFace = (g, k, x, y, R) => { g.save(); g.translate(x, y); face(g, k, R); g.restore(); };
    function drawCar(g, c, w, L, a, opt) {
      const hid = opt && opt.hid, [, col, dark] = hid ? ['', '#8d97a6', '#566072'] : E.KINDS[c.k];
      g.fillStyle = '#1d2733'; for (const s of [-1, 1]) for (const y of [-L * 0.3, L * 0.3]) { rr(g, s * w * 0.5 - w * 0.09, y - w * 0.15, w * 0.18, w * 0.3, w * 0.07); g.fill(); }
      rr(g, -w / 2, -L / 2, w, L, w * 0.27); g.fillStyle = dark; g.fill();
      rr(g, -w * 0.45, -L / 2 + w * 0.05, w * 0.9, L - w * 0.13, w * 0.24); g.fillStyle = col; g.fill();
      for (const s of [-1, 1]) { oval(g, s * w * 0.3, -L / 2 + w * 0.09, w * 0.1, w * 0.055, '#fff6c2'); rr(g, s * w * 0.3 - w * 0.09, L / 2 - w * 0.12, w * 0.18, w * 0.07, 2); g.fillStyle = '#d8263f'; g.fill(); }
      // 窓
      const y0 = -L / 2 + w * 0.27;
      g.beginPath(); g.moveTo(-w * 0.36, y0 + w * 0.2); g.quadraticCurveTo(0, y0 - w * 0.16, w * 0.36, y0 + w * 0.2); g.lineTo(w * 0.3, y0 + w * 0.32); g.lineTo(-w * 0.3, y0 + w * 0.32); g.closePath(); g.fillStyle = '#24405e'; g.fill();
      if (c.len === 3) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { rr(g, s * w * 0.39 - w * 0.045, -L * 0.16 + i * L * 0.15, w * 0.09, L * 0.1, 2); g.fillStyle = '#24405e'; g.fill(); }
      const top = y0 + w * 0.36, bot = L / 2 - w * 0.2;
      rr(g, -w * 0.32, top, w * 0.64, bot - top, w * 0.14); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill();
      // 矢印
      const parked = opt && opt.parked, R = w * 0.27;
      const fy = parked ? (top + bot) / 2 : bot - R * 1.12, room = fy - R * 1.2 - top;
      if (!parked) {
        const ay = c.len === 3 ? top + room * 0.52 : top + w * 0.1, h = w * (c.len === 3 ? 0.2 : 0.17);
        g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(-w * 0.21, ay + h * 0.6); g.lineTo(0, ay - h * 0.6); g.lineTo(w * 0.21, ay + h * 0.6); if (c.len === 3) { g.moveTo(0, ay - h * 0.4); g.lineTo(0, ay + h * 1.5); }
        g.strokeStyle = dark; g.lineWidth = w * 0.2; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = w * 0.115; g.stroke();
      }
      g.save(); g.translate(0, fy); g.rotate(-a);
      oval(g, 0, 0, R * 1.2, R * 1.2, '#fff');
      if (hid) { g.font = `800 ${Math.round(R * 1.9)}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4b5667'; g.fillText('?', 0, R * 0.1); }
      else putFace(g, c.k, 0, R * 0.12, R * 0.8);
      g.restore();
    }
    g.fillStyle = '#7f8b9d'; g.fillRect(0, 0, N, N);
    g.strokeStyle = '#ffffff66'; g.lineWidth = 5; g.setLineDash([16, 12]); for (const x of [0, 85, 171, 256]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, N); g.stroke(); } g.setLineDash([]);
    const put = (k, x, y, w, L, a) => { g.save(); g.translate(x + 4, y + 8); g.rotate(a); rr(g, -w / 2, -L / 2, w, L, w * 0.27); g.fillStyle = 'rgba(15,25,40,.35)'; g.fill(); g.restore(); g.save(); g.translate(x, y); g.rotate(a); drawCar(g, { k, len: 2 }, w, L, a, {}); g.restore(); };
    put(1, 38, 78, 68, 140, 0); put(3, 38, 226, 68, 140, 0); put(2, 218, 60, 68, 140, Math.PI); put(4, 218, 208, 68, 140, Math.PI);
    put(0, 128, 128, 88, 190, 0);
  },
  'awaawa-suizokukan': function (g, N) {
    // 玉といきものの描き方は、ゲーム（awaawa-suizokukan の creatures.js・ui.js）と同じ
    const TAU = Math.PI * 2, INK = '#1f2440';
    const el = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
    const pa = (g, d, c, w, s) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.strokeStyle = s; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
    const eye = (g, x, y, r, white) => { if (white) el(g, x, y, r * 1.6, r * 1.6, '#fff'); el(g, x, y, r, r * 1.12, INK); el(g, x + r * 0.32, y - r * 0.4, r * 0.38, r * 0.38, '#fff'); };
    const smile = (g, x, y, w) => { g.beginPath(); g.arc(x, y - w * 0.4, w, 0.2 * Math.PI, 0.8 * Math.PI); g.strokeStyle = INK; g.lineWidth = Math.max(0.05, w * 0.3); g.lineCap = 'round'; g.stroke(); };
    const cheeks = (g, x, y, d) => { for (const s of [-1, 1]) el(g, x + s * d, y, 0.11, 0.07, 'rgba(255,90,120,.45)'); };
    const clipBody = (g, d, o) => pa(g, d, o.a);
    const crab = (g, o, t) => {
      const k = Math.sin(t * 5) * 0.08;
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) pa(g, `M${s * 0.5} ${0.25 + i * 0.1}Q${s * 0.85} ${0.2 + i * 0.16} ${s * (0.9 - i * 0.12)} ${0.52 + i * 0.13 + (i % 2 ? k : -k)}`, null, 0.1, o.b);
        pa(g, `M${s * 0.55} 0.05Q${s * 0.85} -0.05 ${s * 0.74} ${-0.35 + k}`, null, 0.14, o.b);
        g.save(); g.translate(s * 0.72, -0.5 + k); g.rotate(s * 0.25); el(g, 0, 0, 0.27, 0.27, o.a); pa(g, `M0 -0.02L${-0.13} -0.36L0.13 -0.36Z`, o.hole || o.b); g.restore();
        pa(g, `M${s * 0.2} -0.2L${s * 0.23} -0.5`, null, 0.08, o.b); eye(g, s * 0.24, -0.54, 0.1, true);
      }
      clipBody(g, 'M-0.68 0.15C-0.65 -0.45 0.65 -0.45 0.68 0.15C0.6 0.75 -0.6 0.75 -0.68 0.15Z', o);
      smile(g, 0, 0.2, 0.14); cheeks(g, 0, 0.14, 0.42);
    };
    const star = (g, o, t) => {
      g.save(); g.rotate(Math.sin(t * 1.5) * 0.12); let d = '';
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, b = a + TAU / 10, c = a - TAU / 10; const P = (q, r) => `${(Math.cos(q) * r).toFixed(3)} ${(Math.sin(q) * r).toFixed(3)}`; d += `${i ? 'L' : 'M'}${P(c, 0.48)}L${P(a - 0.14, 0.9)}Q${P(a, 1.06)} ${P(a + 0.14, 0.9)}L${P(b, 0.48)}`; }
      d += 'Z'; pa(g, d, o.a, 0.16, o.a); clipBody(g, d, o);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (const r of [0.56, 0.78]) el(g, Math.cos(a) * r, Math.sin(a) * r, 0.06, 0.06, o.b); }
      eye(g, -0.18, -0.06, 0.09); eye(g, 0.18, -0.06, 0.09); smile(g, 0, 0.1, 0.1); cheeks(g, 0, 0.1, 0.33); g.restore();
    };
    const whale = (g, o, t) => {
      const k = Math.sin(t * 3) * 0.1;
      pa(g, `M-0.62 0.1Q-0.85 ${-0.05 + k} -0.82 ${-0.3 + k}Q-1.12 ${-0.5 + k} -1.02 ${-0.72 + k}Q-0.8 ${-0.7 + k} -0.72 ${-0.42 + k}Q-0.6 ${-0.72 + k} -0.4 ${-0.7 + k}Q-0.38 ${-0.42 + k} -0.6 ${-0.28 + k}Q-0.55 -0.1 -0.35 -0.1Z`, o.a);
      const d = 'M0.98 0.1C0.98 -0.65 -0.1 -0.68 -0.35 -0.15C-0.45 0 -0.6 0 -0.75 0.05C-0.6 0.75 0.1 0.8 0.45 0.7C0.8 0.62 0.98 0.4 0.98 0.1Z';
      clipBody(g, d, o); g.save(); g.clip(new Path2D(d)); el(g, 0.35, 0.72, 0.85, 0.38, o.l); g.restore();
      el(g, 0.12, 0.5, 0.24, 0.11, o.b, 0.6 + k); eye(g, 0.55, 0.02, 0.1); smile(g, 0.78, 0.18, 0.1); el(g, 0.5, 0.22, 0.1, 0.06, 'rgba(255,90,120,.45)');
      pa(g, 'M0.3 -0.6Q0.3 -0.85 0.12 -0.88M0.3 -0.6Q0.32 -0.88 0.52 -0.88', null, 0.07, '#e4f7ff');
    };
    const octo = (g, o, t) => {
      for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.25, k = Math.sin(t * 3 + i * 1.3) * 0.1; pa(g, `M${x * 0.8} 0.2Q${x * 1.1} 0.6 ${x * 1.55 + k} 0.82`, null, 0.24, i % 2 ? o.b : o.a); }
      clipBody(g, 'M-0.62 0.2C-0.95 -1.15 0.95 -1.15 0.62 0.2Q0.4 0.5 0 0.5Q-0.4 0.5 -0.62 0.2Z', o);
      el(g, -0.32, -0.55, 0.15, 0.08, 'rgba(255,255,255,.5)', -0.6);
      eye(g, -0.24, -0.08, 0.1); eye(g, 0.24, -0.08, 0.1); el(g, 0, 0.17, 0.13, 0.11, o.b); el(g, 0, 0.17, 0.065, 0.055, INK); cheeks(g, 0, 0.12, 0.42);
    };
    const bg = g.createLinearGradient(0, 0, 0, N); bg.addColorStop(0, '#5cc9e6'); bg.addColorStop(0.55, '#1d85b8'); bg.addColorStop(1, '#0f5488'); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    g.fillStyle = 'rgba(255,255,255,.16)'; for (const x of [40, 130, 215]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 26, 0); g.lineTo(x + 6, N); g.lineTo(x - 50, N); g.fill(); }
    const at = (f, o, x, y, R) => { g.save(); g.translate(x, y); g.scale(R, R); f(g, o, 0); g.restore(); };
    const ball = (x, y, r, [base, dark, light], f, o, k) => {
      el(g, x, y + 4, r, r, 'rgba(0,40,80,.3)'); el(g, x, y, r, r, dark);
      const q = g.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.08, x, y, r); q.addColorStop(0, light); q.addColorStop(0.38, base); q.addColorStop(0.82, base); q.addColorStop(1, dark); el(g, x, y, r * 0.95, r * 0.95, q);
      at(f, o, x, y + r * 0.04, r * k); el(g, x - r * 0.42, y - r * 0.52, r * 0.26, r * 0.14, 'rgba(255,255,255,.85)', -0.65);
    };
    const RED = ['#f2435a', '#a3142f', '#ffc3c4'], YEL = ['#ffc928', '#b57400', '#fff2ad'], BLU = ['#2f8df5', '#124a9e', '#bfe0ff'];
    const red = (x, y) => ball(x, y, 43, RED, crab, { a: '#ffd3cd', b: '#8c1226', l: '#fff', hole: '#8c1226' }, 0.62), yel = (x, y) => ball(x, y, 43, YEL, star, { a: '#fff3b8', b: '#b06f00', l: '#fff' }, 0.6), blu = (x, y) => ball(x, y, 43, BLU, whale, { a: '#cfe8ff', b: '#0f4391', l: '#fff' }, 0.62);
    red(41, 38); blu(128, 38); yel(215, 38); yel(84, 112); 
    g.fillStyle = '#fff'; for (const [x, y] of [[143, 150], [153, 131], [163, 112]]) el(g, x, y, 5.5, 5.5, '#fff');
    at(octo, { a: '#ff7f6b', b: '#c9452f', l: '#ffd9cf' }, 128, 236, 62);
    ball(128, 172, 36, YEL, star, { a: '#fff3b8', b: '#b06f00', l: '#fff' }, 0.6);
  },
  'hippari-golf': function (g, N) {
    const TAU = Math.PI * 2, el = (x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#86d873' : '#74c862'; g.fillRect(i * 64, j * 64, 64, 64); }
    // 木のわく（左と上）
    const beam = (dy, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(14, N + 30); g.lineTo(14, 14 + dy); g.lineTo(N + 30, 14 + dy); g.stroke(); g.beginPath(); g.moveTo(14, 78 + dy); g.lineTo(78, 14 + dy); g.stroke(); };
    g.save(); g.translate(8, 12); beam(6, 'rgba(0,40,20,.2)', 30); g.restore(); beam(8, '#8f5a2a', 30); beam(0, '#d9954f', 30); beam(-5, 'rgba(255,255,255,.35)', 7);
    // カップと旗
    el(178, 116, 45, 42, '#fff'); el(178, 116, 39, 36, '#14301a'); el(178, 123, 33, 27, '#0a1c0e');
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(178, 118); g.lineTo(178, 22); g.stroke();
    g.beginPath(); g.moveTo(178, 18); g.quadraticCurveTo(212, 20, 244, 44); g.quadraticCurveTo(212, 58, 178, 72); g.closePath(); g.fillStyle = '#ff4f5e'; g.fill();
    for (const [x, y, r] of [[112, 158, 7], [128, 146, 6], [142, 135, 5]]) el(x, y, r, r, '#fff');
    // いちごの玉
    const x = 76, y = 190, R = 50; el(x + 6, y + 14, R, R * 0.92, 'rgba(0,40,20,.28)'); el(x, y, R, R, '#ff4a5f');
    for (const [a, b] of [[-0.5, 0], [0, 0.1], [0.5, 0], [-0.25, 0.45], [0.27, 0.45], [-0.25, -0.3], [0.27, -0.3]]) el(x + a * R, y + b * R, R * 0.06, R * 0.1, '#ffe08a');
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) el(x + a * R * 0.5, y - R * 0.82, R * 0.14, R * 0.29, '#3fae4a', a);
    const q = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.65)'); q.addColorStop(0.35, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(80,0,20,.4)'); el(x, y, R, R, q);
  },
  'ito-tsunagi': function (g, N) {
    const TAU = Math.PI * 2, el = (x, y, a, b, c) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = c; g.fill(); };
    g.fillStyle = '#ffeef1'; g.fillRect(0, 0, N, N); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) el(i * 32 + (j % 2) * 16, j * 32, 5, 5, '#ffc9d4');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.roundRect(6 + i * 82, 6 + j * 82, 80, 80, 14); g.fillStyle = 'rgba(255,255,255,.72)'; g.fill(); }
    const at = (i, j) => [46 + i * 82, 46 + j * 82];
    const yarn = (pts, c, d) => { const line = (dy, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => { const [x, y] = at(...p), a = pts[i - 1], b = pts[i + 1]; if (a && b) g.arcTo(x, y + dy, at(...b)[0], at(...b)[1] + dy, 28); else g.lineTo(x, y + dy); }); g.stroke(); g.setLineDash([]); }; g.lineCap = g.lineJoin = 'round'; line(6, 'rgba(60,30,20,.22)', 34); line(0, d, 34); line(0, c, 27); g.lineCap = 'butt'; line(0, 'rgba(255,255,255,.35)', 23, [6, 8]); };
    yarn([[0, 0], [2, 0], [2, 1]], '#e8384f', '#9c1830'); yarn([[0, 1], [0, 2], [2, 2]], '#2f7fe6', '#174c98');
    const btn = (i, j, c, d, sign) => { const [x, y] = at(i, j), r = 37; el(x, y + 6, r, r, 'rgba(60,30,20,.28)'); el(x, y, r, r, d); el(x, y - 3, r * 0.95, r * 0.93, c); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 3, r * 0.77, 0, TAU); g.stroke(); g.save(); g.translate(x, y - 3); g.scale(18, 18); g.fillStyle = '#fff'; g.beginPath(); sign(); g.fill(); g.restore(); };
    const heart = () => { g.moveTo(0, 0.9); g.bezierCurveTo(-1.5, -0.1, -0.8, -1.2, 0, -0.4); g.bezierCurveTo(0.8, -1.2, 1.5, -0.1, 0, 0.9); }, drop = () => { g.moveTo(0, -1); g.quadraticCurveTo(0.8, 0, 0.62, 0.45); g.arc(0, 0.35, 0.63, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-0.8, 0, 0, -1); }, star = () => { for (let i = 0; i < 10; i++) { const z = i % 2 ? 0.45 : 1, f = -Math.PI / 2 + i * TAU / 10; g.lineTo(Math.cos(f) * z, Math.sin(f) * z); } g.closePath(); };
    btn(0, 0, '#e8384f', '#9c1830', heart); btn(2, 1, '#e8384f', '#9c1830', heart); btn(0, 1, '#2f7fe6', '#174c98', drop); btn(2, 2, '#2f7fe6', '#174c98', drop); btn(1, 1, '#f5b400', '#a87200', star);
  },
  'pakupaku-hole': function (g, N) {
    // ゲームは3Dなので、同じ色で、ななめ上から見た絵にする
    const TAU = Math.PI * 2, el = (x, y, a, b, c) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fillStyle = c; g.fill(); }, P = (c, ...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); g.fillStyle = c; g.fill(); };
    g.fillStyle = '#9edb84'; g.fillRect(0, 0, N, N); P('#e6ddcf', 0, 96, N, 96, N, 236, 0, 236); P('#7b8494', 0, 106, N, 106, N, 226, 0, 226); for (const x of [-4, 226]) { g.fillStyle = '#fff'; g.fillRect(x, 162, 34, 8); }
    const tree = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); el(6, 4, 30, 10, 'rgba(0,50,30,.2)'); g.fillStyle = '#a56f42'; g.fillRect(-6, -28, 12, 32); el(0, -46, 31, 29, '#4bab52'); el(-9, -56, 15, 13, '#6bcc6d'); g.restore(); };
    tree(34, 82, 1.05); tree(226, 78, 1);
    // 穴
    el(128, 172, 108, 74, '#8a5cf0'); g.save(); g.beginPath(); g.ellipse(128, 172, 95, 63, 0, 0, TAU); g.clip(); const q = g.createLinearGradient(0, 108, 0, 215); q.addColorStop(0, '#5a37b8'); q.addColorStop(1, '#07040f'); g.fillStyle = q; g.fillRect(0, 90, N, 160); g.restore();
    // 落ちていく家：下のほうは穴のふちで隠れる
    g.save(); g.beginPath(); g.rect(0, 0, N, 172); g.ellipse(128, 172, 95, 63, 0, 0, Math.PI); g.clip(); g.translate(120, 122); g.rotate(-0.24);
    P('#e9dcc0', 34, -18, 74, -34, 74, 38, 34, 58); P('#fff8ec', -50, -18, 34, -18, 34, 58, -50, 58); P('#c98f00', 34, -18, 78, -36, 48, -76, 8, -66); P('#ffc53a', -60, -14, 44, -14, 14, -70, -32, -70); g.fillStyle = '#b0603f'; g.fillRect(12, -88, 16, 26);
    g.fillStyle = '#8a5531'; g.fillRect(-19, 16, 25, 42); for (const x of [-43, 12]) { g.fillStyle = '#fff'; g.fillRect(x - 2, 1, 22, 24); g.fillStyle = '#8fd6f5'; g.fillRect(x, 3, 18, 20); } g.fillStyle = '#8fd6f5'; P('#8fd6f5', 45, 0, 64, -8, 64, 14, 45, 23); g.restore();
    // りんご
    const ap = (x, y, r) => { el(x + 3, y + r * 0.8, r, r * 0.4, 'rgba(0,30,30,.25)'); el(x, y, r, r * 0.95, '#ee3b4a'); el(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.2, '#ffb3b8'); g.strokeStyle = '#6d4527'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - r * 0.8); g.lineTo(x + 2, y - r * 1.25); g.stroke(); el(x + r * 0.45, y - r * 1.15, r * 0.35, r * 0.18, '#4bab52'); }; ap(188, 178, 17); ap(226, 238, 17); ap(28, 238, 16);
  },
  'tenteko-cake': function (g, N, src) {
    (0, eval)(src); const A = window.Art, TAU = Math.PI * 2;
    const bg = g.createLinearGradient(0, 0, 0, N); bg.addColorStop(0, '#ffb3c6'); bg.addColorStop(1, '#ff7f9f'); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    g.save(); g.translate(N / 2, 150); g.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -230); g.lineTo(24, -230); g.fill(); } g.restore();
    g.fillStyle = '#e9b27a'; g.fillRect(0, 204, N, 52); g.fillStyle = '#f6cc99'; g.fillRect(0, 204, N, 8);
    A.chef(g, N / 2, 108, 53, 'happy');
    A.cake(g, { b: ['plain'], c: 'plain', t: ['berry', 'berry'] }, N / 2, 234, 118, 0);
  },
  // くるくるタワー：らせんの床と、はずむいちごの玉
  'kurukuru-tower': function (g, N) {
    const TAU = Math.PI * 2, bg = g.createLinearGradient(0, 0, 0, N); bg.addColorStop(0, '#5cc4f7'); bg.addColorStop(1, '#fff0b8'); g.fillStyle = bg; g.fillRect(0, 0, N, N);
    const O = (x, y, a, b, c) => { g.beginPath(); g.ellipse(x, y, a, b || a, 0, 0, TAU); g.fillStyle = c; g.fill(); }, C = N / 2;
    for (const [x, y, r] of [[34, 62, 20], [58, 54, 24], [82, 66, 16], [206, 44, 17], [226, 50, 20]]) O(x, y, r, r * 0.8, '#ffffffd0');
    const floor = (y, R, a0, a1, top, side, h) => { const Q = R * 0.36, arc = (a, b, dy, back) => { const n = 40; for (let i = 0; i <= n; i++) { const t = back ? b + (a - b) * i / n : a + (b - a) * i / n; g.lineTo(C + Math.cos(t) * R, y + dy + Math.sin(t) * Q); } }; for (let d = h; d > 0; d -= 1) { g.beginPath(); g.moveTo(C, y + d); arc(a0, a1, d); g.closePath(); g.fillStyle = side; g.fill(); } g.beginPath(); g.moveTo(C, y); arc(a0, a1, 0); g.closePath(); g.fillStyle = top; g.fill(); };
    const pole = (a, b) => { const q = g.createLinearGradient(C - 26, 0, C + 26, 0); q.addColorStop(0, '#e9d3bd'); q.addColorStop(0.4, '#fffaf0'); q.addColorStop(1, '#d9bfa8'); g.fillStyle = q; g.fillRect(C - 26, a, 52, b - a); };
    pole(0, N); floor(226, 104, 0.2, 5.6, '#ff9f68', '#c06a3a', 18); pole(150, 226); O(C, 226, 26, 9.4, '#eedcc8'); floor(160, 104, 1.95, 7.1, '#8fdc6a', '#5a9f3f', 18); floor(160, 104, 1.95, 2.75, '#e8344a', '#9c1c30', 18); g.fillStyle = '#ffc9d0'; for (const [x, y] of [[62, 176], [80, 184], [46, 168]]) { g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.lineTo(x, y - 17); g.fill(); } pole(60, 160); O(C, 160, 26, 9.4, '#eedcc8'); g.save(); g.beginPath(); g.rect(0, 0, N, 152); g.clip(); pole(0, 152); g.restore();
    g.strokeStyle = '#ffffffc0'; g.lineWidth = 6; g.lineCap = 'round'; for (const [x, y] of [[104, 34], [128, 22], [152, 34]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 26); g.stroke(); }
    const X = C, Y = 92, R = 48, q = g.createRadialGradient(X - 16, Y - 20, 6, X, Y, R * 1.05); q.addColorStop(0, '#ff8c98'); q.addColorStop(0.5, '#f8435c'); q.addColorStop(1, '#cf2744'); O(X, Y, R, R, q); for (const [x, y] of [[-32, -4], [32, -4], [-27, 22], [27, 22], [0, 35], [-14, 33], [14, 33]]) O(X + x, Y + y, 2.6, 4, '#ffe08a');
    g.fillStyle = '#4fb14a'; g.beginPath(); for (let i = 0; i < 13; i++) { const a = i * TAU / 12, r = i % 2 ? 14 : 34; g.lineTo(X + Math.cos(a) * r, Y - 40 + Math.sin(a) * r * 0.42); } g.fill(); for (const s of [-1, 1]) { O(X + s * 15, Y, 5.4, 7.6, '#3a2430'); O(X + s * 15 + 2, Y - 3, 2, 2.6, '#fff'); O(X + s * 28, Y + 12, 6, 4, '#ff9fb4'); } g.strokeStyle = '#3a2430'; g.lineWidth = 3.4; g.beginPath(); g.arc(X, Y + 8, 7, 0.3, Math.PI - 0.3); g.stroke();
  },
  // ぬりぬりじんとり：線を引いて走るうさぎ
  'nurinuri-jintori': function (g, N) {
    const TAU = Math.PI * 2, O = (x, y, a, b, c, t) => { g.beginPath(); g.ellipse(x, y, a, b, t || 0, 0, TAU); g.fillStyle = c; g.fill(); }; g.fillStyle = '#f7f1d8'; g.fillRect(0, 0, N, N); for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) O(x * 32 + (y % 2) * 16, y * 32, 3, 3, '#e6dcb4');
    const land = (pts, c, d) => { for (const [k, dy] of [[d, 14], [c, 0]]) { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y + dy)); g.closePath(); g.fillStyle = k; g.fill(); } g.save(); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.clip(); g.fillStyle = 'rgba(255,255,255,.17)'; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if ((x + y) % 2) g.fillRect(x * 40, y * 40, 40, 40); g.restore(); };
    land([[176, -20], [280, -20], [280, 84], [214, 84], [176, 46]], '#3f8ff5', '#27589c'); land([[-20, 104], [40, 104], [92, 156], [92, 204], [132, 244], [132, 280], [-20, 280]], '#ff6f91', '#b84a6c');
    g.lineCap = g.lineJoin = 'round'; for (const [c, dy] of [['#b84a6c', 9], ['#ffb0c4', 0]]) { g.strokeStyle = c; g.lineWidth = 34; g.beginPath(); g.moveTo(26, 128 + dy); g.lineTo(26, 58 + dy); g.quadraticCurveTo(26, 34 + dy, 52, 34 + dy); g.lineTo(104, 34 + dy); g.quadraticCurveTo(150, 34 + dy, 150, 84 + dy); g.lineTo(162, 150 + dy); g.stroke(); }
    const X = 162, Y = 168, r = 56; O(X, Y + 44, r * 0.95, r * 0.36, 'rgba(60,30,60,.25)'); O(X, Y + 5, r * 1.1, r * 1.04, '#b84a6c'); for (const s of [-1, 1]) { O(X + s * 21, Y - 63, 13, 32, '#fff4f6', s * 0.12); O(X + s * 21, Y - 61, 6.4, 22, '#ffb0c4', s * 0.12); } O(X, Y, r * 0.98, r * 0.92, '#fff4f6'); for (const s of [-1, 1]) { O(X + s * 20 + 2, Y, 7, 10, '#33233f'); O(X + s * 20 + 4.4, Y - 3.6, 2.6, 3.5, '#fff'); O(X + s * 36, Y + 15, 8, 5, '#ffa9be'); } g.strokeStyle = '#33233f'; g.lineWidth = 4.4; g.beginPath(); g.arc(X + 2, Y + 16, 8.6, 0.3, Math.PI - 0.3); g.stroke();
  },
  // りんごころりん：ななめの板を転がるりんごと、カゴ
  'ringo-kororin': function (g, N) {
    const TAU = Math.PI * 2, O = (x, y, a, b, c, t) => { g.beginPath(); g.ellipse(x, y, a, b, t || 0, 0, TAU); g.fillStyle = c; g.fill(); }, L = (p, c, w) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#8fd6fb'); q.addColorStop(1, '#e9fbe0'); g.fillStyle = q; g.fillRect(0, 0, N, N); O(128, 262, 190, 60, '#7cc957');
    for (const [y, c, r] of [[6, '#4fa548', 30], [-6, '#6cc25a', 28]]) for (let x = -6; x < 280; x += 36) O(x, y, r, r * 0.8, c);
    const A = [18, 118], B = [150, 182]; L([A, B], '#8a5528', 32); L([A, B], '#d79a58', 22); L([[24, 117], [142, 174]], '#b87838', 4);
    const apple = (X, Y, r, t) => { g.save(); g.translate(X, Y); g.rotate(t); const b = (k, dy, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, (-0.62 + dy) * r); for (const s of [1, -1]) { if (s > 0) { g.bezierCurveTo(0.5 * r * k, (-1.12 + dy) * r, 1.16 * r * k, (-0.74 + dy) * r, 1.02 * r * k, (0.1 + dy) * r); g.bezierCurveTo(0.9 * r * k, (0.86 + dy) * r, 0.42 * r * k, (1.08 + dy) * r, 0, (0.84 + dy) * r); } else { g.bezierCurveTo(-0.42 * r * k, (1.08 + dy) * r, -0.9 * r * k, (0.86 + dy) * r, -1.02 * r * k, (0.1 + dy) * r); g.bezierCurveTo(-1.16 * r * k, (-0.74 + dy) * r, -0.5 * r * k, (-1.12 + dy) * r, 0, (-0.62 + dy) * r); } } g.fill(); }; b(1.06, 0.05, '#b81f37'); b(0.96, 0, '#f2414f'); O(-0.46 * r, -0.28 * r, 0.18 * r, 0.32 * r, 'rgba(255,190,185,.75)', 0.5); L([[0, -0.58 * r], [0.1 * r, -1.1 * r]], '#7a4a24', r * 0.17); g.translate(0.12 * r, -0.88 * r); g.rotate(-0.25); g.fillStyle = '#5cb544'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.36, -r * 0.5, r * 0.86, -r * 0.1); g.quadraticCurveTo(r * 0.4, r * 0.28, 0, 0); g.fill(); g.restore(); };
    apple(100, 88, 50, 0.3); O(196, 178, 54, 13, '#5a3a1c'); apple(178, 170, 21, -0.2); apple(214, 172, 21, 0.3);
    for (const [n, c] of [[0, '#8f5a2a'], [5, '#d99a54']]) { g.fillStyle = c; g.beginPath(); g.moveTo(140 + n, 180); g.lineTo(252 - n, 180); g.lineTo(236 - n, 238 - n); g.quadraticCurveTo(196, 252 - n, 156 + n, 238 - n); g.fill(); } for (let i = -2; i < 3; i++) L([[196 + i * 21, 194], [196 + i * 16, 232]], 'rgba(0,0,0,.14)', 6);
    g.beginPath(); g.ellipse(196, 180, 56, 13, 0, 0, Math.PI); g.lineCap = 'round'; g.strokeStyle = '#8f5a2a'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#eab26a'; g.lineWidth = 7; g.stroke();
  },
  // ぴょんぴょんホッピング：雲の上の丸太から、ホッピングでとび上がるうさぎ
  'pyonpyon-hopping': function (g, N) {
    const TAU = Math.PI * 2, O = (x, y, a, b, c, t) => { g.beginPath(); g.ellipse(x, y, a, b, t || 0, 0, TAU); g.fillStyle = c; g.fill(); }, L = (p, c, w) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#4fb0f5'); q.addColorStop(1, '#d6f2ff'); g.fillStyle = q; g.fillRect(0, 0, N, N); for (const [x, y, z] of [[34, 60, 1], [222, 128, 1.1], [16, 178, 0.8]]) for (const [a, b, r] of [[-26, 5, 16], [-4, -6, 23], [20, 0, 18], [2, 9, 20]]) O(x + a * z, y + b * z, r * z, r * z * 0.8, 'rgba(255,255,255,.85)');
    L([[70, 232], [196, 232]], '#7d4f28', 42); L([[70, 228], [196, 228]], '#b57b45', 34); L([[84, 222], [160, 222]], '#d39c62', 5); O(200, 229, 18, 21, '#7d4f28'); O(200, 228, 14, 17, '#efcf9a'); O(200, 228, 7, 9, '#d3a566');
    g.save(); g.translate(130, 209); g.rotate(0.1); g.scale(0.92, 0.92); const S = []; for (let i = 0; i <= 8; i++) S.push([i % 2 ? 15 : -15, -4 - i * 5]); L(S, '#5b6478', 10); L(S, '#dfe6f2', 5); L([[0, -48], [0, -112]], '#33304a', 24); L([[0, -48], [0, -112]], '#f2505e', 16);
    L([[-30, -50], [30, -50]], '#33304a', 18); L([[-30, -50], [30, -50]], '#f2505e', 11); for (const s of [-1, 1]) O(s * 22, -62, 16, 11, '#ffb0c4'); L([[0, -72], [0, -84]], '#ff9fb8', 48); L([[0, -58], [0, -104]], '#33304a', 20); L([[0, -58], [0, -104]], '#f2505e', 13);
    for (const s of [-1, 1]) { O(s * 21, -186, 13, 30, '#ffd3de', s * 0.16); O(s * 21, -185, 10.5, 27, '#fff4f6', s * 0.16); O(s * 21, -183, 5, 18, '#ffb0c4', s * 0.16); } O(0, -134, 48, 45, '#ffd3de'); O(0, -136, 46, 43, '#fff4f6'); L([[-34, -98], [34, -98]], '#33304a', 16); L([[-34, -98], [34, -98]], '#f2505e', 9); for (const s of [-1, 1]) O(s * 33, -98, 10, 10, '#fff4f6');
    for (const s of [-1, 1]) { O(s * 17, -138, 6, 8.6, '#33233f'); O(s * 17 + 2, -141, 2.2, 3, '#fff'); O(s * 31, -126, 7, 4.6, '#ffa9be'); } g.strokeStyle = '#33233f'; g.lineWidth = 3.6; g.beginPath(); g.arc(0, -127, 7, 0.3, Math.PI - 0.3); g.stroke(); g.restore();
  },
  'burabura-jungle': function (g, N) {
    const TAU = Math.PI * 2, O = (x, y, a, b, c, t) => { g.beginPath(); g.ellipse(x, y, a, b, t || 0, 0, TAU); g.fillStyle = c; g.fill(); }, L = (p, c, w) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, leaf = (x, y, l, a, c, d) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0); g.fillStyle = c; g.fill(); g.beginPath(); g.moveTo(2, 0); g.lineTo(l * 0.85, 0); g.strokeStyle = d; g.lineWidth = 2.4; g.stroke(); g.restore(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#fff3b8'); q.addColorStop(0.55, '#b5e6a4'); q.addColorStop(1, '#4fae86'); g.fillStyle = q; g.fillRect(0, 0, N, N); for (const [x, w] of [[22, 26], [214, 34]]) { g.fillStyle = 'rgba(60,140,100,.3)'; g.fillRect(x, 0, w, N); }
    const K = '#5a321c', M = '#8f552f', F = '#ffe0b8', V = [[78, -8], [92, 60], [120, 120], [158, 214]]; L(V, '#2f6b22', 19); L(V, '#6fc043', 12); leaf(118, 116, 34, -0.7, '#57ab38', '#a6e07a'); leaf(150, 194, 34, 2.7, '#57ab38', '#a6e07a');
    for (const [x, y, l, a] of [[-6, 6, 76, 0.5], [36, -4, 78, 0.9], [84, -10, 70, 1.5], [130, -6, 74, 1.1], [178, -8, 80, 1.6], [226, -6, 78, 2.1], [262, 10, 74, 2.6]]) leaf(x, y, l, a, '#3f9440', '#8bd268');
    L([[178, 196], [214, 214], [224, 184], [206, 172]], K, 15); L([[178, 196], [214, 214], [224, 184], [206, 172]], M, 8); g.beginPath(); g.moveTo(150, 152); g.quadraticCurveTo(206, 112, 246, 134); g.quadraticCurveTo(222, 150, 240, 170); g.quadraticCurveTo(196, 156, 156, 172); g.fillStyle = '#e63f45'; g.fill();
    for (const s of [0, 1]) { const p = [[142 + s * 26, 206], [124 + s * 52, 236]]; L(p, K, 26); L(p, M, 18); O(p[1][0], p[1][1], 11, 9, F); } O(150, 184, 40, 42, K); O(150, 184, 35, 37, M); O(142, 190, 22, 25, F);
    L([[130, 160], [98, 78]], K, 24); L([[130, 160], [98, 78]], M, 16); O(97, 74, 14, 14, K); O(97, 74, 10, 10, F);
    for (const s of [-1, 1]) { O(140 + s * 53, 124, 20, 21, K); O(140 + s * 53, 124, 12, 13, F); } O(140, 120, 55, 50, K); O(140, 120, 50, 45, M); L([[140, 78], [132, 60]], K, 9); L([[142, 78], [150, 58]], K, 9); O(119, 117, 24, 23, F); O(161, 117, 24, 23, F); O(140, 138, 36, 25, F);
    for (const s of [-1, 1]) { O(140 + s * 19, 118, 7, 9.6, '#33201a'); O(142 + s * 19, 114, 2.6, 3.4, '#fff'); O(140 + s * 34, 134, 8, 5, '#ff9d8a'); } O(140, 129, 5, 3.6, K); g.beginPath(); g.moveTo(125, 138); g.quadraticCurveTo(140, 162, 155, 138); g.closePath(); g.fillStyle = '#a8323a'; g.fill();
    const f = g.createRadialGradient(222, 66, 4, 222, 66, 44); f.addColorStop(0, 'rgba(255,240,150,.95)'); f.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = f; g.fillRect(170, 14, 86, 104); O(222, 68, 19, 18, '#d86a10'); O(222, 67, 16.5, 15.5, '#ffa62b'); O(216, 60, 5, 4, '#ffe6a8'); leaf(222, 52, 18, -0.7, '#3f9440', '#8bd268');
  },
  // かばんの勇者：口のあいたかばんから、剣・盾・りんご・薬がのぞく
  'kaban-yusha': function (g, N) {
    const K = '#4a2a18', P = (d, f, w) => { const p = new Path2D(d); g.lineJoin = g.lineCap = 'round'; if (w !== 0) { g.strokeStyle = K; g.lineWidth = w || 9; g.stroke(p); } if (f) { g.fillStyle = f; g.fill(p); } };
    const C = (x, y, r, f, w) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (w !== 0) { g.strokeStyle = K; g.lineWidth = w || 9; g.stroke(); } g.fillStyle = f; g.fill(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#8fdcf5'); q.addColorStop(1, '#d9f3b8'); g.fillStyle = q; g.fillRect(0, 0, N, N); g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(128, 120); g.arc(128, 120, 230, a, a + Math.PI / 12); g.fill(); }
    g.save(); g.translate(92, 116); g.rotate(-0.32); P('M-17 40L-17 -78L0 -104L17 -78L17 40Z', '#f3f7fb'); P('M0 -98L14 -76L14 40L0 40Z', '#b7c6d8', 0); P('M-34 34L34 34L34 48L-34 48Z', '#ffc62e'); g.restore();
    g.save(); g.translate(172, 92); g.rotate(0.2); P('M-44 -44Q0 -66 44 -44L44 8Q38 48 0 66Q-38 48 -44 8Z', '#e6eef6'); P('M-32 -34Q0 -50 32 -34L32 6Q28 34 0 50Q-28 34 -32 6Z', '#4a8fe0', 0); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 10 : 22; g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 2); } g.closePath(); g.fillStyle = '#ffd23f'; g.fill(); g.restore();
    P('M128 118C156 90 172 134 128 160C84 134 100 90 128 118Z', '#ea4340'); P('M128 114L134 96', null, 8); P('M136 100Q152 84 162 96Q150 110 136 100Z', '#63b84a', 6);
    P('M30 138Q128 120 226 138L234 218Q232 246 206 246L50 246Q24 246 22 218Z', '#b8743a', 11); P('M34 142Q128 126 222 142L226 178Q128 196 30 178Z', '#d99a55', 0);
    P('M22 176Q128 196 234 176L234 186Q128 206 22 186Z', '#8a4f25', 0); P('M104 170L152 170L152 220Q128 232 104 220Z', '#ffd9a0', 8); C(128, 200, 10, '#ffc62e', 7); for (const x of [58, 198]) P(`M${x - 9} 150L${x + 9} 150L${x + 9} 240L${x - 9} 240Z`, '#8a4f25', 6);
  },
  // こっちむいてモアイ：正面を向いた石のモアイ
  'kocchi-moai': function (g, N) {
    const K = '#4a3a2c', P = (d, f, w) => { const p = new Path2D(d); g.lineJoin = g.lineCap = 'round'; if (w !== 0) { g.strokeStyle = K; g.lineWidth = w || 9; g.stroke(p); } if (f) { g.fillStyle = f; g.fill(p); } };
    const O = (x, y, a, b, f) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fillStyle = f; g.fill(); }, lg = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
    g.fillStyle = lg(0, 180, '#5fc0f2', '#d8f4fb'); g.fillRect(0, 0, N, N); O(212, 44, 23, 23, '#fff3b0'); for (const [x, y, r] of [[36, 48, 17], [58, 40, 21], [80, 50, 16]]) O(x, y, r, r * 0.8, '#ffffffe6'); P('M0 172Q70 140 140 164T256 158L256 256L0 256Z', lg(150, 256, '#a8dc70', '#63a93f'), 0);
    O(130, 238, 92, 17, '#3f7a2c80'); P('M46 226Q46 212 62 212L196 212Q212 212 212 226Q212 246 129 246Q46 246 46 226Z', '#ffd95a'); P('M52 230Q129 250 206 230Q200 242 129 242Q58 242 52 230Z', '#e0a92e', 0);
    for (const s of [-1, 1]) P(`M${129 + s * 66} 98L${129 + s * 82} 100L${129 + s * 82} 160L${129 + s * 66} 164Z`, '#bcae90'); P('M72 60Q74 34 100 34L158 34Q184 34 186 60L194 184Q196 222 168 222L90 222Q62 222 64 184Z', lg(34, 222, '#f2e4c0', '#b9a67c'));
    O(100, 122, 27, 21, '#8a7655'); O(158, 122, 27, 21, '#8a7655'); O(100, 128, 24, 17, '#b7a37a'); O(158, 128, 24, 17, '#b7a37a');   // まゆの下のかげ
    P('M76 92Q129 84 182 92Q188 104 180 110Q129 104 78 110Q70 104 76 92Z', '#efe0b8', 6); P('M118 100L140 100L152 152Q152 170 129 170Q106 170 106 152Z', lg(96, 170, '#f3e6c4', '#d8c799'), 6); P('M116 108L142 108L140 98L118 98Z', '#efe0b8', 0);
    P('M100 189Q129 200 158 189Q156 204 129 206Q102 204 100 189Z', '#6d5a3e', 0); for (const [x, y, a] of [[92, 56, 9], [166, 70, 7], [84, 164, 7], [176, 176, 8], [150, 48, 5]]) O(x, y, a, a * 0.6, '#a8956a66');
  },
  'gungun-osakana': function (g, N) {
    const lg = (a, b) => { const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, a); q.addColorStop(1, b); return q; }, O = (x, y, a, b, f, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, Math.PI * 2); g.fillStyle = f; g.fill(); };
    const P = (d, f, k, w) => { const p = new Path2D(d); g.lineJoin = g.lineCap = 'round'; if (w) { g.strokeStyle = k; g.lineWidth = w; g.stroke(p); } if (f) { g.fillStyle = f; g.fill(p); } return p; };
    g.fillStyle = lg('#7fdcff', '#1c6cb5'); g.fillRect(0, 0, N, N); for (const x of [18, 96, 178]) P(`M${x} 0L${x + 36} 0L${x + 70} 220L${x - 18} 220Z`, 'rgba(255,255,255,.13)'); for (const [x, c] of [[26, '#e0608c'], [226, '#e88a4c'], [60, '#9a68cc']]) for (const a of [-20, 0, 20]) P(`M${x} 256Q${x} 236 ${x + a} ${a ? 220 : 208}`, null, c, 13);
    const D = '#8f420c', F = '#ff7a2e', W = 9, tail = 'M62 132Q26 78 10 96Q0 132 10 170Q26 186 62 132Z', fin = 'M80 84Q104 36 146 58L150 80Z', body = 'M212 116C196 66 146 56 110 72C82 84 66 108 52 122L52 142C70 160 86 184 118 192C156 200 194 186 206 160L170 142Z';
    for (const d of [tail, fin, body]) P(d, '#fff', '#fff', W + 13); for (const d of [tail, fin]) P(d, F, D, W); const b = P(body, '#ff9d2e', D, W); g.save(); g.clip(b); O(136, 192, 92, 40, '#fff0c9'); O(128, 78, 52, 9, 'rgba(255,255,255,.45)', -0.06); g.restore();
    P('M212 116L170 142L206 160Q190 146 212 116Z', '#a5283a'); P('M104 138Q84 132 78 156Q98 172 112 156Z', F, D, 7); O(164, 100, 18, 19, D); O(164, 100, 14, 15, '#fff'); O(168, 101, 9, 10, '#1d1a26'); O(171, 97, 3.4, 3.4, '#fff');
    g.save(); g.translate(224, 142); for (const [d, f] of [['M-14 0L-30 -13Q-25 0 -30 13Z', '#4f9a3a'], ['M22 0Q12 -16 -4 -14Q-14 -10 -18 0Q-14 10 -4 14Q12 16 22 0Z', '#a5e06a']]) P(d, f, '#2f5a1c', 7); O(9, -4, 4.6, 5, '#1d1a26'); O(10.5, -5.5, 1.6, 1.6, '#fff'); g.restore();
    for (const [x, y, r] of [[222, 52, 11], [200, 30, 7], [238, 82, 6]]) { O(x, y, r, r, 'rgba(255,255,255,.35)'); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
  },
  'suisui-kukou': function (g, N) {
    const P = (d, f, k, w) => { const p = new Path2D(d); g.lineJoin = g.lineCap = 'round'; if (f) { g.fillStyle = f; g.fill(p); } if (w) { g.strokeStyle = k; g.lineWidth = w; g.stroke(p); } }, R = (x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); }, K = '#26384a';
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#5fd0e6'); q.addColorStop(1, '#2f9fcb'); g.fillStyle = q; g.fillRect(0, 0, N, N); for (const [x, y] of [[20, 34], [58, 84], [196, 226], [214, 172]]) P(`M${x} ${y}q8 -7 16 0t16 0`, null, '#ffffff66', 4);
    g.save(); g.translate(62, 196); g.rotate(-0.62); R(-92, -58, 184, 116, 58, '#ffffff40'); R(-84, -50, 168, 100, 50, '#ffe9b0'); R(-73, -39, 146, 78, 39, '#8fd36c'); R(-66, -25, 132, 50, 9, '#ef4b43'); R(-61, -20, 122, 40, 6, '#5b6674'); for (let i = 0; i < 4; i++) R(38, -15 + i * 8, 15, 5, 1, '#fff'); for (const x of [-50, -24, 2]) R(x, -3, 16, 6, 1, '#fff'); g.restore();   // 島の滑走路
    P('M112 160Q142 138 152 116', null, '#fff', 17); P('M112 160Q142 138 152 116', null, '#ef4b43', 9);   // 指で引いた線
    const jet = (c) => { for (const s of [1, -1]) { g.save(); g.scale(1, s); P('M4 -2 L-4 -16.5 Q-5 -18 -7.5 -17.6 L-9 -17.2 L-4.6 -2 Z', c || '#ef4b43', c || K, 1.6); if (!c) { P('M-7.4 -15.6 L-5.8 -16 L-0.8 -4 L-3.2 -4 Z', '#ffffff66'); } R(-3.4, -10, 6.6, 3.6, 1.8, c || K); if (!c) R(-2.6, -9.3, 5, 2.2, 1.1, '#dfe7ee'); P('M-10.5 -1 L-15.5 -7.6 L-17.4 -7.4 L-15.4 -1 Z', c || '#ef4b43', c || K, 1.6); g.restore(); } P('M16.5 0 Q15.4 -4.4 9.5 -4.7 L-10 -4 Q-15.4 -2.2 -17.4 0 Q-15.4 2.2 -10 4 L9.5 4.7 Q15.4 4.4 16.5 0 Z', c || '#fff', c || K, 1.7); if (!c) { P('M-17 0 L-7 -1.1 L-7 1.1 Z', '#b92a27'); P('M12.4 -3 Q14.8 0 12.4 3 L10.2 2.7 Q11.4 0 10.2 -2.7 Z', '#4b9bd6'); for (let x = -6; x < 8; x += 3.4) { R(x, -3.2, 1.7, 1.3, 0.4, '#8fb6d4'); R(x, 1.9, 1.7, 1.3, 0.4, '#8fb6d4'); } } };
    for (const [x, y, c] of [[180, 106, '#0b223840'], [167, 88, null]]) { g.save(); g.translate(x, y); g.rotate(2.2); g.scale(4.35, 4.35); jet(c); g.restore(); }
  },
  'morimori-toride': function (g, N, src) {   // 絵は、ゲームの art.js をそのまま使う
    const w = {}; new Function('window', src)(w); const A = w.FortArt, T = { hi: { el: 'hi' }, ko: { el: 'ko' } }, at = (x, y, z, f) => { g.save(); g.translate(x, y); g.scale(z, z); f(); g.restore(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#b9e488'); q.addColorStop(1, '#8cc95c'); g.fillStyle = q; g.fillRect(0, 0, N, N);
    for (const [k, c] of [[86, '#b79a63'], [74, '#e9d2a2']]) { g.beginPath(); g.moveTo(290, 212); g.lineTo(150, 212); g.quadraticCurveTo(108, 212, 108, 170); g.lineTo(108, -20); g.strokeStyle = c; g.lineWidth = k; g.lineJoin = 'round'; g.stroke(); }
    at(196, 112, 3.5, () => A.tower(g, ['ko'], 1, T)); at(74, 186, 4.9, () => A.tower(g, ['hi'], 1, T)); at(194, 212, 3.5, () => A.monster(g, 'puni'));
  },
  'yurayura-crane': function (g, N, src) {   // 絵は、ゲームの art.js をそのまま使う
    new Function(src)(); const A = globalThis.CraneArt, E = globalThis.Crane, at = (x, y, z, r, k) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(z, z); A.prize(g, k, E.K); g.restore(); };
    const q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, '#ff9cc0'); q.addColorStop(1, '#ffdbe7'); g.fillStyle = q; g.fillRect(0, 0, N, N);
    g.beginPath(); g.moveTo(128, -10); g.lineTo(128, 30); g.strokeStyle = A.INK; g.lineWidth = 15; g.stroke(); g.strokeStyle = '#dfe5ee'; g.lineWidth = 7; g.stroke();
    at(34, 232, 2.3, -0.3, 'kaeru'); at(226, 234, 2.3, 0.25, 'buta');
    g.save(); g.translate(128, 46); g.scale(2.05, 2.05); A.crane(g, 'futsu', E.CR, 0.06); g.restore(); at(128, 134, 2.1, 0.06, 'kuma');
  }
};

(async () => {
  const want = process.argv.slice(2);
  const names = want.length ? want : Object.keys(ICONS);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent('<html><body style="margin:0"></body></html>');
  for (const name of names) {
    if (!ICONS[name]) { console.log('描き方がありません: ' + name); process.exitCode = 1; continue; }
    const data = DATA[name] ? DATA[name]() : null;
    // 2倍の大きさで描いてから 256×256 に縮める（線がなめらかになる）
    const url = await p.evaluate(([src, data]) => {
      const N = 256, big = document.createElement('canvas'); big.width = big.height = N * 2;
      const g = big.getContext('2d'); g.scale(2, 2);
      (0, eval)('(' + src + ')')(g, N, data);
      const out = document.createElement('canvas'); out.width = out.height = N;
      const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(big, 0, 0, N, N);
      return out.toDataURL('image/jpeg', 0.88);
    }, [ICONS[name].toString(), data]);
    fs.writeFileSync(path.join(root, name + '-icon.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('できました: ' + name + '-icon.jpg');
  }
  await b.close();
})();
