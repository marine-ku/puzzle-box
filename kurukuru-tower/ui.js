// くるくるタワー：画面（three.js での3D描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, T = window.THREE, { N, SLOT, GAP, ORB, BR } = E;
  const $ = (id) => document.getElementById(id);
  const KEY = 'kurukuru-tower-v1', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, games: { level: null, endless: null }, coin: 0, have: { 0: 1 }, skin: 0, pace: 1, endless: { best: 0, plays: 0, score: 0 }, stats: { cleared: 0, floors: 0, broke: 0, boss: 0, streak: 0, coins: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = E.pack(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1;
    for (const k of ['endless', 'stats', 'games', 'stars', 'told', 'have']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!SKINS[out.skin] || (!out.have[out.skin] && SKINS[out.skin][1])) out.skin = 0;
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 玉のきせかえ：[名前, ねだん, もよう, 色1, 色2, 色3] ----------
  const SKINS = [['いちご', 0, 'berry', '#f8435c', '#ffe08a', '#4fb14a'], ['みかん', 40, 'fruit', '#ff9a2e', '#ffc06a', '#3f9a44'], ['レモン', 40, 'fruit', '#ffe045', '#fff3a0', '#58b04c'], ['あおりんご', 60, 'fruit', '#8fd64f', '#c0ee8a', '#6b4a2c'], ['ぶどう', 60, 'dot', '#8a55d8', '#b48af0'], ['すいか', 80, 'melon', '#4fb457', '#1f7034'],
    ['もも', 80, 'fruit', '#ffa9b9', '#ffd3da', '#5cb35a'], ['ドーナツ', 100, 'donut', '#ff9ac4', '#c98548', '#fff'], ['クッキー', 100, 'dot', '#d99a55', '#6a3d1e'], ['プリン', 120, 'half', '#ffd873', '#8a4a1c'], ['ソーダ', 120, 'dot', '#6fd3f2', '#d8f7ff'], ['ビーチボール', 150, 'beach', '#ff5d6e', '#ffffff', '#3f9bf0'],
    ['サッカーボール', 150, 'soccer', '#ffffff', '#2a2d35'], ['バスケット', 180, 'basket', '#f0803a', '#5a2a12'], ['てんとう虫', 180, 'dot', '#f0412f', '#2a2024'], ['ひよこ', 220, 'chick', '#ffd83a', '#ff9427'], ['ぺんぎん', 220, 'penguin', '#33466f', '#ffffff', '#ffa62e'], ['かえる', 260, 'half', '#e9f7c8', '#67bd4a'],
    ['こぶた', 260, 'pig', '#ffb3c4', '#f2839c'], ['ゆきだま', 300, 'dot', '#eaf5ff', '#ffffff'], ['マグマ', 400, 'magma', '#4a2220', '#ff7a1f', '#ffd23f'], ['よぞら', 500, 'star', '#26306e', '#ffe05a'], ['ちきゅう', 600, 'earth', '#2f8fe0', '#4fb457', '#ffffff'], ['きんのたま', 900, 'star', '#f5bd2a', '#fff3b0'], ['にじ', 1200, 'rainbow', '#ffffff', '#ffffff'],
    // ここから下は顔のない玉。保存は番号なので、足すときは最後に
    ['あか', 0, 'plain', '#f0374a'], ['オレンジ', 0, 'plain', '#ff8a26'], ['きいろ', 0, 'plain', '#ffd21f'], ['きみどり', 0, 'plain', '#a3dd3a'],
    ['みどり', 0, 'plain', '#2fae5a'], ['みずいろ', 0, 'plain', '#5ccdf2'], ['あお', 0, 'plain', '#2f78e8'], ['むらさき', 0, 'plain', '#8a4fdc'],
    ['ピンク', 0, 'plain', '#ff7eb3'], ['しろ', 0, 'plain', '#f7f7fb'], ['グレー', 0, 'plain', '#8d95a6'], ['くろ', 0, 'plain', '#2b2b36'],
    ['ゆうやけ', 60, 'grad', '#ff4f6d', '#ff9a3d', '#ffe06a'], ['うみ', 60, 'grad', '#1f5fd0', '#27b3e0', '#a5f5e2'], ['オーロラ', 60, 'grad', '#3be08f', '#3fa7f0', '#a04fe8'], ['わかば', 60, 'grad', '#fff06a', '#8fdc4a', '#1f9a5a'],
    ['いちごミルク', 60, 'grad', '#fff4f2', '#ffb0c4', '#f0476a'], ['よあけ', 60, 'grad', '#2b2f7a', '#c0569a', '#ffb56a'], ['ぶどうソーダ', 60, 'grad', '#7a35c8', '#a77af0', '#8fe6ff'], ['トロピカル', 60, 'grad', '#ff5fa8', '#ff9a4a', '#3fd6c0'],
    ['あかしろ', 80, 'stripe', '#f0374a', '#ffffff'], ['あおしろ', 80, 'stripe', '#2f78e8', '#ffffff'], ['みつばち', 80, 'stripe', '#ffd21f', '#2f2a2a'], ['ミントチョコ', 80, 'twist', '#8fe6c8', '#6a3d2a'],
    ['キャンディ', 80, 'twist', '#ff6fa5', '#ffffff'], ['レモンライム', 80, 'twist', '#ffe83f', '#5fc23a'], ['パステル', 80, 'stripe', '#ffb3cf', '#fff0a8', '#aee9d1', '#b9d0ff'], ['にじしま', 80, 'twist', '#ff4f5e', '#ff9a2e', '#ffe03f', '#4fc95f', '#3f9bf0', '#9a5fe0'],
    ['みずたま', 100, 'dots', '#ff6f8f', '#ffffff'], ['よるのみずたま', 100, 'dots', '#2f3a86', '#ffe05a'], ['チェック', 100, 'check', '#3fa7f0', '#ffffff'], ['マーブル', 100, 'marble', '#ff8fc0', '#8fd8ff', '#fff3a8']];
  const SKIN_GROUPS = [['ふつうの色', ['plain']], ['グラデーション', ['grad']], ['しましま', ['stripe', 'twist']], ['もよう', ['dots', 'check', 'marble']], ['かおつき', null]], NOFACE = ['plain', 'grad', 'stripe', 'twist', 'dots', 'check', 'marble'];
  const owned = (i) => !!save.have[i] || !SKINS[i][1];
  const inksOf = (i) => { const [, , p, ...c] = SKINS[i]; return p === 'rainbow' ? ['#ff4f5e', '#ff9a2e', '#ffd21f', '#4fc95f', '#3f9bf0', '#9a5fe0'] : NOFACE.includes(p) && p !== 'dots' ? c : [c[0]]; };
  // 横長の絵（球にはる）。正面は左から4分の1の所。正面だけ使えば、丸いアイコンにもなる
  function paintSkin(g, W2, i) {
    const [, , p, a, b, c] = SKINS[i], H2 = W2 / 2, u = W2 / 256, r = E.rng(i * 31 + 5), o = (x, y, rx, ry, col) => { g.fillStyle = col; for (const q of [0, 256, -256]) { g.beginPath(); g.ellipse((x + q) * u, y * u, rx * u, (ry || rx) * u, 0, 0, TAU); g.fill(); } };
    g.fillStyle = a; g.fillRect(0, 0, W2, H2);
    if (NOFACE.includes(p)) {
      const cs = SKINS[i].slice(3), n = cs.length;
      if (p === 'grad') { const q = g.createLinearGradient(0, 14 * u, 0, 114 * u); cs.forEach((k, z) => q.addColorStop(z / (n - 1), k)); g.fillStyle = q; g.fillRect(0, 0, W2, H2); }
      else if (p === 'stripe') { const m = n === 2 ? 9 : 8; for (let z = 0; z < m; z++) { g.fillStyle = cs[z % n]; g.fillRect(0, z * H2 / m, W2, H2 / m + 1); } }
      else if (p === 'twist') { const m = n === 6 ? 12 : 10, w = W2 / m; for (let z = -m; z < m; z++) { g.fillStyle = cs[(z + m * n) % n]; g.beginPath(); g.moveTo(z * w, 0); g.lineTo((z + 1) * w + 1, 0); g.lineTo((z + 1) * w + 1 + W2 / 2, H2); g.lineTo(z * w + W2 / 2, H2); g.fill(); } }
      else if (p === 'dots') for (const [y, m, s] of [[24, 8, 0], [48, 10, 0.5], [74, 10, 0], [100, 8, 0.5]]) for (let z = 0; z < m; z++) o((z + s) * 256 / m + 4, y, 7 / Math.sin(y / 128 * Math.PI), 7, b);
      else if (p === 'check') { g.fillStyle = b; for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) if ((x + y) % 2) g.fillRect(x * W2 / 16, y * H2 / 8, W2 / 16 + 0.5, H2 / 8 + 0.5); }
      else if (p === 'marble') for (let z = 0; z < 11; z++) { g.strokeStyle = cs[1 + z % 2]; g.lineWidth = (5 + r() * 8) * u; const y = z * 12, f = r() * TAU, h = 5 + r() * 8; g.beginPath(); for (let x = 0; x <= 256; x += 4) g.lineTo(x * u, (y + Math.sin(x / 256 * TAU * 2 + f) * h + Math.sin(x / 256 * TAU * 5 + f * 2) * 4) * u); g.stroke(); }
      return;
    }
    const wave = (y, amp, n, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= 256; x += 4) g.lineTo(x * u, (y + Math.sin(x / 256 * TAU * n) * amp) * u); g.lineTo(W2, 0); g.fill(); };
    if (p === 'berry') { for (let y = 36; y < 118; y += 16) for (let x = (y / 16 & 1) * 11; x < 256; x += 22) o(x, y, 2, 3.4, b); wave(19, 7, 8, c); }
    else if (p === 'fruit') { for (let q = 0; q < 26; q++) o(r() * 256, 20 + r() * 90, 2.4, 2.4, b); wave(11, 4, 6, c); }
    else if (p === 'dot') for (let q = 0; q < 8; q++) for (const y of [26, 60, 96]) { if (y === 60 && (q === 1 || q === 2 || q === 3)) continue; o(q * 32 + (y === 60 ? 0 : 16), y, 9, 9, b); }
    else if (p === 'melon') for (let q = 0; q < 10; q++) { g.strokeStyle = b; g.lineWidth = 8 * u; g.beginPath(); for (let y = 0; y <= 128; y += 6) g.lineTo((q * 25.6 + 12 + Math.sin(y / 9 + q) * 4) * u, y * u); g.stroke(); }
    else if (p === 'donut') { g.fillStyle = b; g.fillRect(0, 84 * u, W2, H2); wave(78, 6, 7, a); for (let q = 0; q < 46; q++) { g.save(); g.translate(r() * W2, (8 + r() * 62) * u); g.rotate(r() * 3); g.fillStyle = ['#fff', '#ffe14a', '#6fd3f2', '#9be07a'][q % 4]; g.fillRect(-4 * u, -1.3 * u, 8 * u, 2.6 * u); g.restore(); } }
    else if (p === 'half') wave(42, 5, 6, b);
    else if (p === 'beach') { for (let q = 0; q < 6; q++) { g.fillStyle = [a, b, c, b, '#ffd23f', b][q]; g.fillRect((q * 256 / 6 - 10) * u, 0, 256 / 6 * u + 1, H2); } o(0, 0, 300, 9, b); o(0, 128, 300, 9, b); }
    else if (p === 'soccer') for (let q = 0; q < 5; q++) { o(q * 51 + 10, 30, 11, 10, b); o(q * 51 + 36, 98, 11, 10, b); }
    else if (p === 'basket') { g.strokeStyle = b; g.lineWidth = 3 * u; for (const x of [0, 128, 256]) { g.beginPath(); g.moveTo(x * u, 0); g.lineTo(x * u, H2); g.stroke(); } g.beginPath(); g.moveTo(0, 100 * u); g.lineTo(W2, 100 * u); g.moveTo(0, 28 * u); g.lineTo(W2, 28 * u); g.stroke(); }
    else if (p === 'chick') { wave(6, 5, 9, '#fff0a0'); }
    else if (p === 'penguin') { o(64, 72, 36, 38, b); }
    else if (p === 'magma') { g.strokeStyle = b; g.lineWidth = 5 * u; for (let q = 0; q < 9; q++) { g.beginPath(); let x = q * 30, y = 0; g.moveTo(x * u, 0); while (y < 128) { y += 14 + r() * 12; x += (r() - 0.5) * 34; g.lineTo(x * u, y * u); } g.stroke(); } g.strokeStyle = c; g.lineWidth = 1.6 * u; g.stroke(); }
    else if (p === 'star') for (let q = 0; q < 24; q++) { const x = r() * 256, y = 14 + r() * 100; if (Math.abs(x - 64) < 34 && Math.abs(y - 64) < 24) continue; star(g, x * u, y * u, (4 + r() * 5) * u, b); }
    else if (p === 'earth') { for (const [x, y, w2, h2] of [[20, 44, 22, 20], [44, 92, 14, 20], [118, 40, 34, 18], [140, 80, 18, 22], [200, 50, 30, 22], [226, 96, 20, 12], [84, 34, 13, 9]]) o(x, y, w2, h2, b); o(0, 0, 300, 9, c); o(0, 128, 300, 8, c); }
    else if (p === 'rainbow') { const q = g.createLinearGradient(0, 0, W2, 0); for (let z = 0; z <= 8; z++) q.addColorStop(z / 8, `hsl(${z * 45} 95% 64%)`); g.fillStyle = q; g.fillRect(0, 0, W2, H2); }
    // 顔（正面）
    const dark = ['soccer', 'magma', 'star'].includes(p) && p !== 'soccer' && i !== 23, ey = p === 'penguin' ? 60 : 62, ink = dark ? '#fff' : '#3a2430';
    if (p === 'soccer') o(64, 66, 27, 20, a);
    for (const s of [-1, 1]) { o(64 + s * 13, ey, 4.6, 6.6, ink); o(64 + s * 13 + 1.6, ey - 2.6, 1.7, 2.1, dark ? '#3a2430' : '#fff'); o(64 + s * 22, ey + 11, 5, 3.2, '#ff7f9acc'); }
    if (p === 'chick' || p === 'penguin') { g.fillStyle = p === 'chick' ? b : c; g.beginPath(); g.moveTo(57 * u, (ey + 7) * u); g.lineTo(71 * u, (ey + 7) * u); g.lineTo(64 * u, (ey + 16) * u); g.fill(); }
    else if (p === 'pig') { o(64, ey + 9, 10, 7.4, b); o(60, ey + 9, 2, 3, '#a8405c'); o(68, ey + 9, 2, 3, '#a8405c'); }
    else { g.strokeStyle = ink; g.lineWidth = 2.6 * u; g.lineCap = 'round'; g.beginPath(); g.arc(64 * u, (ey + 7) * u, 5.6 * u, 0.25, Math.PI - 0.25); g.stroke(); }
  }
  function star(g, x, y, r, c, o) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = r * 0.34; g.stroke(); } g.fillStyle = c; g.fill(); }
  const skinTex = {}; function texOf(i) { if (!skinTex[i]) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; paintSkin(c.getContext('2d'), 512, i); skinTex[i] = c; } return skinTex[i]; }
  function ballPic(g, x, y, r, i, off) { g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); if (off) { g.fillStyle = '#cfd6e4'; g.fillRect(x - r, y - r, r * 2, r * 2); } else { g.drawImage(texOf(i), 14, 14, 228, 228, x - r, y - r, r * 2, r * 2); const q = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.05); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(0.35, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(40,10,40,.3)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } g.restore(); }

  // ---------- ワールドの見た目：空の上・下・床の色3つ・柱・とげ・まわりの飾り・画面の地の色 ----------
  const LOOK = [
    { sky: ['#8fe0ff', '#fff3c9'], floor: ['#ffd35c', '#8fdc6a', '#ff9f68'], pole: '#fff6e2', spike: '#e8344a', deco: 'cloud', bg: '#2a86b8', boss: ['#f8435c', '#4fb14a'] },
    { sky: ['#ffc4de', '#fff1f7'], floor: ['#ff8fbd', '#a8e6d8', '#ffe28c'], pole: '#8a5238', spike: '#c21f4a', deco: 'candy', bg: '#b84a7e', boss: ['#d99a55', '#6a3d1e'] },
    { sky: ['#2fb4e6', '#0b4f94'], floor: ['#ffe2a0', '#ff9d8a', '#7fe6d4'], pole: '#d8f4ff', spike: '#d42a55', deco: 'bubble', bg: '#0c4d86', boss: ['#4a3a78', '#8a6ae0'] },
    { sky: ['#cfeeff', '#8fb8e8'], floor: ['#8fd8ff', '#c9b8ff', '#7ac3f0'], pole: '#f4fbff', spike: '#e23a5e', deco: 'snow', bg: '#4a78ad', boss: ['#f7fbff', '#ff9636'] },
    { sky: ['#ffd98a', '#ff9ea8'], floor: ['#6fc8f5', '#ffe15c', '#c58af0'], pole: '#fffaf0', spike: '#d8203c', deco: 'balloon', bg: '#b8503e', boss: ['#ffffff', '#f0405a'] },
    { sky: ['#1b2050', '#6a3f8e'], floor: ['#5cd0f0', '#ff8fd0', '#8f9cff'], pole: '#c7cbea', spike: '#ff3b5c', deco: 'light', bg: '#1a1c42', boss: ['#ffd92e', '#3a3560'] },
    { sky: ['#5a1a1e', '#f0642a'], floor: ['#ffb84a', '#d0a08a', '#ffd98c'], pole: '#4a2a2a', spike: '#7a0f28', deco: 'ember', bg: '#481518', boss: ['#5a2420', '#ff8a1f'] },
    { sky: ['#0a0c2a', '#3a2a78'], floor: ['#b99aff', '#7ae0e8', '#ffd76a'], pole: '#e4def8', spike: '#ff3f6e', deco: 'star', bg: '#0c0d28', boss: ['#7ae06a', '#2a7a4a'] }
  ];

  // ---------- 3Dの準備 ----------
  const cv = $('board'), fx = $('fx'), ctx = fx.getContext('2d');
  let W = 0, H = 0, dpr = 1, R3 = null, scene, cam, tower, ballG, ball, glow, blob, pole, poleTop, quality = 0, look = LOOK[0], bossG = null, chaseG = null, shieldM = null;
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  const mat = (c, o) => new T.MeshLambertMaterial(Object.assign({ color: c }, o));
  const mats = {}, matOf = (c, o) => mats[c + (o ? JSON.stringify(o) : '')] || (mats[c + (o ? JSON.stringify(o) : '')] = mat(c, o));
  const R0 = 0.72, R1 = 2.45, TH = 0.36;
  // 頂点をじかに並べて作る立体。色つき
  function shape(fn) { const p = [], n = [], c = []; const col = new T.Color(); const quad = (a, b, d, e, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; for (const q of [a, b, d, a, d, e]) { p.push(...q); n.push(m[0] / l, m[1] / l, m[2] / l); col.set(k || '#fff'); c.push(col.r, col.g, col.b); } }; fn(quad); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; }
  const P = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  function sector(quad, a0, a1, r0, r1, y0, y1, k, side) {
    const n = Math.max(1, Math.ceil((a1 - a0) / 0.14)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; quad(P(a, r1, y1), P(b, r1, y1), P(b, r0, y1), P(a, r0, y1), k); quad(P(a, r1, y0), P(b, r1, y0), P(b, r1, y1), P(a, r1, y1), side || k); quad(P(b, r1, y0), P(a, r1, y0), P(a, r0, y0), P(b, r0, y0), side || k); }
    if (a1 - a0 < TAU - 0.01) { quad(P(a0, r0, y0), P(a0, r1, y0), P(a0, r1, y1), P(a0, r0, y1), side || k); quad(P(a1, r1, y0), P(a1, r0, y0), P(a1, r0, y1), P(a1, r1, y1), side || k); }
  }
  const cone = (quad, a, r, h, w, k) => { const c = P(a, r, 0); for (let i = 0; i < 5; i++) { const x = i / 5 * TAU, y = (i + 1) / 5 * TAU, A = [c[0] + Math.sin(x) * w, 0, c[2] + Math.cos(x) * w], B = [c[0] + Math.sin(y) * w, 0, c[2] + Math.cos(y) * w], Z = [c[0], h, c[2]]; quad(A, B, Z, Z, k); } };
  const geos = {};
  // こまのかたまり（種類 t、こまの数 w）の形。はしは、少しだけすき間をあける
  function geoOf(t, w) {
    const key = t + ':' + w; if (geos[key]) return geos[key]; const a = w >= N ? 0 : 0.012, b = w * SLOT - (w >= N ? 0 : 0.012), S2 = (q, k, s) => sector(q, a, b, R0, R1, -TH, 0, k, s);
    return (geos[key] = shape((q) => {
      if (t === E.SPIKE) { S2(q, '#ffffff', '#c9c9c9'); for (let i = 0; i < w; i++) for (const [x, r] of [[0.28, 1.35], [0.72, 1.35], [0.2, 1.95], [0.5, 1.75], [0.8, 1.95], [0.5, 2.25]]) cone(q, (i + x) * SLOT, r, 0.24, 0.1, '#ffd9de'); }
      else if (t === E.CRACK) { for (let i = 0; i < w; i++) { const m = (i + 0.45 + (i % 2) * 0.12) * SLOT, x0 = i * SLOT + 0.012, x1 = (i + 1) * SLOT - 0.012, rm = 1.5 + (i % 3) * 0.16; for (const [p, z, u, v] of [[x0, m - 0.014, R0, rm], [m + 0.014, x1, R0, rm + 0.22], [x0, m + 0.03, rm + 0.04, R1 - 0.03], [m + 0.055, x1, rm + 0.26, R1]]) sector(q, p, z, u, v, -TH * 0.62, 0, '#ffffff', '#cfcfcf'); } }
      else if (t === E.BOOM) { S2(q, '#ffffff', '#cfcfcf'); sector(q, w * SLOT * 0.22, w * SLOT * 0.78, 1.25, 2.05, 0, 0.09, '#ff5a3c', '#a8281a'); sector(q, w * SLOT * 0.36, w * SLOT * 0.64, 1.45, 1.85, 0.09, 0.13, '#ffe14a', '#c99a10'); }
      else if (t === E.SWITCH) { S2(q, '#ffffff', '#cfcfcf'); sector(q, w * SLOT * 0.16, w * SLOT * 0.84, 1.15, 2.15, 0, 0.13, '#3f8ff5', '#1c55ac'); sector(q, w * SLOT * 0.4, w * SLOT * 0.6, 1.45, 1.85, 0.13, 0.15, '#ffffff', '#ffffff'); }
      else if (t === E.LOCK) { sector(q, a, b, R0, R1, -TH * 0.8, -0.03, '#6fb2ff', '#3a78cc'); for (let i = 0; i < w * 2; i++) sector(q, (i + 0.42) * SLOT / 2, (i + 0.58) * SLOT / 2, R0, R1, -0.03, 0.02, '#dbeaff', '#dbeaff'); for (const r of [1.1, 1.6, 2.1]) sector(q, a, b, r, r + 0.07, -0.03, 0.02, '#dbeaff', '#dbeaff'); }
      else if (t === E.ZAP) { S2(q, '#ffffff', '#c4c4c4'); for (let i = 0; i < w; i++) { const m = (i + 0.5) * SLOT; for (const [u, v, r, s] of [[-0.06, 0.02, 1.9, 2.25], [-0.07, 0.07, 1.66, 1.9], [-0.02, 0.06, 1.25, 1.66]]) sector(q, m + u, m + v, r, s, 0, 0.03, '#7a5200', '#7a5200'); } }
      else if (t === E.WEAK) { S2(q, '#ffffff', '#d8b050'); for (let i = 0; i < w; i++) sector(q, (i + 0.3) * SLOT, (i + 0.7) * SLOT, 1.35, 1.85, 0, 0.07, '#ffffff', '#fff0b0'); }
      else S2(q, '#ffffff', '#c6c6c6');
    }));
  }
  const arrowG = () => geos.arrow || (geos.arrow = shape((q) => { for (const s of [-1, 1]) { const y = 0.02, m = 1.6; q([s * 0.34, y, m + s * 0.0 + 0.34 * s * s - 0.34], [s * 0.34, y, m - 0.34 + 0.22 + 0.34], [0, y, m + 0.3], [0, y, m + 0.08], '#fff'); } }));
  const VC = { vertexColors: true };
  // 塔の床1まいぶんの見た目
  const views = new Map(); let debris = [], stains = [];
  function floorColor(i) { return look.floor[i % 3]; }
  function viewOf(f) {
    let v = views.get(f.i); if (v && v.rev === (f.rev || 0) && v.slots === f.slots) return v; if (v) dropView(f.i);
    v = { rev: f.rev || 0, slots: f.slots, g: new T.Group(), parts: [], items: [] }; v.g.position.y = f.y; tower.add(v.g);
    const S = f.slots; let s0 = 0; while (s0 < N && S[s0] === S[(s0 + N - 1) % N]) s0++; if (s0 === N) s0 = 0;
    for (let k = 0; k < N;) {
      const a = (s0 + k) % N, t = S[a]; let w = 1; while (k + w < N && S[(a + w) % N] === t) w++; k += w; if (t === E.GAPS) continue;
      const base = f.goal ? '#ffd23f' : f.boss ? look.boss[0] : floorColor(f.i), c = t === E.SPIKE ? look.spike : t === E.CRACK ? '#e2ad6c' : t === E.BOOM ? '#4a4452' : t === E.SWITCH ? '#dfe9fa' : t === E.LOCK ? '#ffffff' : t === E.ZAP ? '#8b86a0' : t === E.BELT ? '#8f97ad' : t === E.WEAK ? '#ffd23f' : t === E.GATE ? '#ffffff' : base;
      const own = t === E.ZAP || t === E.WEAK, m = new T.Mesh(geoOf(t === E.BELT || t === E.GATE ? 0 : t, w), own ? mat(c, VC) : matOf(c, VC)); m.rotation.y = a * SLOT; m.userData = { t, a, w }; v.g.add(m); v.parts.push(m);
      if (t === E.GATE) { m.userData.gate = 1; const l = new T.Mesh(shape((q) => { for (let z = 0; z < 5; z++) sector(q, w * SLOT * (z + 0.28) / 5, w * SLOT * (z + 0.72) / 5, R0, R1, 0, 0.02, '#ff8a3c', '#ff8a3c'); }), matOf('#ffffff', VC)); m.add(l); }
      if (t === E.BELT) for (let z = 0; z < w; z++) { const q = new T.Mesh(arrowG(), new T.MeshBasicMaterial({ color: '#ffffff' })); const h = new T.Group(); h.add(q); q.position.z = -1.6 + 0; q.rotation.y = 0; const o = new T.Group(); o.position.set(0, 0, 1.6); q.rotation.set(0, f.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); q.position.set(f.dir > 0 ? -1.6 : 1.6, 0, 0); o.add(q); h.add(o); h.rotation.y = (z + 0.5) * SLOT; h.userData.z = z; m.add(h); (v.arrows = v.arrows || []).push([h, w]); }
      if (f.goal) { const l = new T.Mesh(geos.check || (geos.check = shape((q) => { for (let z = 0; z < 24; z++) for (let y = 0; y < 3; y++) if ((z + y) % 2) sector(q, z / 24 * TAU, (z + 1) / 24 * TAU, 1 + y * 0.48, 1.48 + y * 0.48, 0, 0.02, '#ffffff', '#ffffff'); })), matOf('#ffffff', VC)); m.add(l); }
    }
    if (f.wall !== undefined) { const m = new T.Mesh(geos.wall || (geos.wall = shape((q) => { sector(q, -0.055, 0.055, R0, R1 + 0.06, 0, E.WALLH, '#ffffff', '#b8c4d8'); for (let y = 0.3; y < 2.2; y += 0.5) sector(q, -0.062, 0.062, R0, R1 + 0.075, y, y + 0.16, '#ff7a5c', '#ff7a5c'); })), matOf('#ffffff', VC)); m.rotation.y = f.wall; v.g.add(m); v.parts.push(m); }
    if (f.roll) v.roll = f.roll.map(() => { const g = new T.Group(), b = new T.Mesh(geos.urchin || (geos.urchin = shape((q) => { const n = 26; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.4, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], t = Math.abs(y) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], l = Math.hypot(...u), U = u.map((x) => x / l), V = [d[1] * U[2] - d[2] * U[1], d[2] * U[0] - d[0] * U[2], d[0] * U[1] - d[1] * U[0]], at = (z, R) => [0, 1, 2].map((e) => d[e] * 0.16 + (U[e] * Math.cos(z) + V[e] * Math.sin(z)) * R), Z = d.map((x) => x * 0.42); for (let k = 0; k < 4; k++) q(at(k * TAU / 4, 0.12), at((k + 1) * TAU / 4, 0.12), Z, Z, i % 3 ? '#5b3f96' : '#8a63d8'); } })), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); b.position.set(0, 0.32, ORB); g.add(b); for (const s of [-1, 1]) { const e = new T.Mesh(geos.eye || (geos.eye = new T.SphereGeometry(0.075, 10, 8)), matOf('#ffffff')); e.position.set(s * 0.1, 0.4, ORB + 0.26); const k = new T.Mesh(geos.eye2 || (geos.eye2 = new T.SphereGeometry(0.04, 8, 6)), matOf('#20122e')); k.position.set(s * 0.1, 0.4, ORB + 0.32); g.add(e, k); } v.g.add(g); return g; });
    f.items.forEach((it) => { if (it.got) return; const m = itemMesh(it.t); m.position.set(...P(it.a, ORB, it.y)); v.g.add(m); v.items.push([it, m]); });
    views.set(f.i, v); return v;
  }
  function itemMesh(t) {
    if (t === 'coin') { const g = geos.coin || (geos.coin = new T.CylinderGeometry(0.2, 0.2, 0.07, 18).rotateX(Math.PI / 2)); return new T.Mesh(g, matOf('#ffcf2e', { emissive: '#7a4a00' })); }
    if (t === 'star') { if (!geos.star) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.17 : 0.37; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } geos.star = new T.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2 }); geos.star.translate(0, 0, -0.04); } return new T.Mesh(geos.star, matOf('#ffe23a', { emissive: '#a86a00' })); }
    const g = new T.Group(), b = new T.Mesh(geos.bub || (geos.bub = new T.SphereGeometry(0.32, 18, 14)), matOf('#ffffff', { transparent: true, opacity: 0.4, depthWrite: false })); g.add(b);
    const s = new T.Mesh(t === 'shield' ? geos.shi || (geos.shi = new T.OctahedronGeometry(0.2)) : geos.fir || (geos.fir = new T.ConeGeometry(0.15, 0.36, 10)), t === 'shield' ? matOf('#3fb8ff', { emissive: '#0a4a80' }) : matOf('#ff6a1f', { emissive: '#a02a00' })); g.add(s); return g;
  }
  function dropView(i) { const v = views.get(i); if (!v) return; tower.remove(v.g); v.g.traverse((m) => { if (m.userData && m.userData.gate && m.children[0]) m.children[0].geometry.dispose(); }); views.delete(i); wipe(i); }
  function shatter(f) {
    const v = views.get(f.i); if (!v) return;
    if (!calm) for (const m of v.parts) { const a = (m.userData.a || 0) * SLOT + (m.userData.w || 1) * SLOT / 2 + v.g.rotation.y; const h = new T.Group(); h.position.copy(v.g.position); h.rotation.y = v.g.rotation.y; h.add(m); tower.add(h); debris.push({ h, m, t: 0, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, vy: 3 + Math.random() * 3, r: (Math.random() - 0.5) * 7 }); }
    tower.remove(v.g); views.delete(f.i); wipe(f.i);
  }
  function boot3() {
    R3 = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' });
    scene = new T.Scene(); cam = new T.PerspectiveCamera(44, 1, 0.5, 80); scene.add(new T.HemisphereLight('#ffffff', '#c9b3d8', 2.2)); const l = new T.DirectionalLight('#fff6e4', 2); l.position.set(-3, 8, 6); scene.add(l);
    tower = new T.Group(); scene.add(tower);
    pole = new T.Mesh(new T.CylinderGeometry(R0 + 0.02, R0 + 0.02, 1, 28), mat('#fff')); scene.add(pole); poleTop = new T.Mesh(new T.CylinderGeometry(R0 + 0.12, R0 + 0.02, 0.4, 28), mat('#fff')); scene.add(poleTop);
    ballG = new T.Group(); ball = new T.Mesh(new T.SphereGeometry(BR, 28, 20), new T.MeshLambertMaterial({ color: '#fff' })); ballG.add(ball); scene.add(ballG);
    glow = new T.Mesh(new T.SphereGeometry(BR * 1.5, 18, 14), new T.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.45, depthWrite: false })); ballG.add(glow);
    shieldM = new T.Mesh(new T.SphereGeometry(BR * 1.45, 18, 14), new T.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.38, depthWrite: false })); ballG.add(shieldM);
    blob = new T.Mesh(new T.CircleGeometry(BR * 0.95, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#2a1030', transparent: true, opacity: 0.28, depthWrite: false })); scene.add(blob);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('画面を作りなおしています'); });
  }
  // 空の絵と、まわりをただよう飾り
  let decos = [];
  function decoPic(kind, i) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), o = (x, y, r, col, r2) => { g.beginPath(); g.ellipse(x, y, r, r2 || r, 0, 0, TAU); g.fillStyle = col; g.fill(); };
    if (kind === 'cloud') { for (const [x, y, r] of [[36, 74, 22], [62, 60, 30], [92, 74, 22], [64, 80, 26]]) o(x, y, r, '#ffffffe0'); }
    else if (kind === 'candy') { const k = ['#ff7fae', '#8fe0d0', '#ffd45c'][i % 3]; g.fillStyle = k; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + s * 24, 64); g.lineTo(64 + s * 54, 42); g.lineTo(64 + s * 54, 86); g.fill(); } o(64, 64, 30, k); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 9; a += 0.3) g.lineTo(64 + Math.cos(a) * a * 2.6, 64 + Math.sin(a) * a * 2.6); g.stroke(); }
    else if (kind === 'bubble') { g.strokeStyle = '#ffffffb0'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 34, 0, TAU); g.stroke(); o(52, 50, 8, '#ffffffc0'); }
    else if (kind === 'snow') { g.strokeStyle = '#ffffffe0'; g.lineWidth = 7; g.lineCap = 'round'; for (let a = 0; a < 6; a++) { g.save(); g.translate(64, 64); g.rotate(a * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.moveTo(0, -28); g.lineTo(12, -38); g.moveTo(0, -28); g.lineTo(-12, -38); g.stroke(); g.restore(); } }
    else if (kind === 'balloon') { const k = ['#ff6a7e', '#5cb8f5', '#ffd23f', '#8fdc6a'][i % 4]; g.strokeStyle = '#ffffffb0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64, 82); g.quadraticCurveTo(54, 100, 66, 124); g.stroke(); o(64, 46, 30, k, 36); o(54, 32, 7, '#ffffff90', 10); }
    else if (kind === 'light') { rr(g, 34, 14, 60, 114, 6, '#2a2c62'); for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x * 7 + y * 3 + i) % 4 ? '#ffe27a' : '#474a8a'; g.fillRect(43 + x * 16, 26 + y * 19, 10, 12); } }
    else if (kind === 'ember') { const q = g.createRadialGradient(64, 64, 2, 64, 64, 34); q.addColorStop(0, '#fff3a0'); q.addColorStop(0.4, '#ff9a2e'); q.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = q; g.fillRect(20, 20, 88, 88); }
    else if (i % 5 === 0) { o(64, 64, 26, ['#ff9f7a', '#7ad0e8'][i % 2]); g.strokeStyle = '#ffe6b0'; g.lineWidth = 6; g.beginPath(); g.ellipse(64, 64, 46, 12, -0.4, 0, TAU); g.stroke(); } else star(g, 64, 64, 26, '#fff0a0');
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function dress(w) {
    look = LOOK[w]; const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, look.sky[0]); q.addColorStop(1, look.sky[1]); g.fillStyle = q; g.fillRect(0, 0, 8, 256);
    if (scene.background) scene.background.dispose(); scene.background = new T.CanvasTexture(c); scene.background.colorSpace = T.SRGBColorSpace; pole.material.color.set(look.pole); poleTop.material.color.set(look.floor[0]); document.documentElement.style.setProperty('--bg', look.bg);
    for (const d of decos) { scene.remove(d.s); d.s.material.map.dispose(); d.s.material.dispose(); } decos = []; const r = E.rng(w + 3);
    for (let i = 0; i < 12; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: decoPic(look.deco, i), transparent: true, depthWrite: false, opacity: 0.9 })), z = look.deco === 'ember' || look.deco === 'snow' ? 0.5 : 1; s.scale.setScalar((1 + r() * 1.5) * z); decos.push({ s, x: (i % 2 ? 1 : -1) * (2.9 + r() * 3.6), z: -3.5 - r() * 5, y: r() * 26, v: 0.15 + r() * 0.5 }); scene.add(s); }
  }
  // ボスと、おいかけてくるおばけ
  function face(g, R, y, z, col) { for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(R * 0.24, 16, 12), matOf('#ffffff')); e.position.set(s * R * 0.36, y, z); const p = new T.Mesh(new T.SphereGeometry(R * 0.12, 12, 10), matOf('#20122e')); p.position.set(s * R * 0.33, y - R * 0.02, z + R * 0.17); const b = new T.Mesh(new T.BoxGeometry(R * 0.52, R * 0.12, R * 0.12), matOf(col)); b.position.set(s * R * 0.36, y + R * 0.29, z + R * 0.1); b.rotation.z = s * 0.42; g.add(e, p, b); } }
  function makeBoss(w) {
    const g = new T.Group(), [a, b] = LOOK[w].boss, R = 1.75, body = new T.Mesh(new T.SphereGeometry(R, 30, 22), mat(a)); g.add(body); g.userData.body = body; face(g, R, 0.12, R * 0.82, '#2a1a30');
    const m = new T.Mesh(new T.TorusGeometry(R * 0.26, R * 0.06, 8, 20, Math.PI), matOf('#20122e')); m.position.set(0, -R * 0.42, R * 0.88); g.add(m); for (const s of [-1, 1]) { const t = new T.Mesh(new T.ConeGeometry(R * 0.06, R * 0.14, 6), matOf('#ffffff')); t.position.set(s * R * 0.14, -R * 0.27, R * 0.92); t.rotation.x = Math.PI; g.add(t); const h = new T.Mesh(new T.ConeGeometry(R * 0.2, R * 0.62, 10), mat(b)); h.position.set(s * R * 0.92, R * 0.42, 0); h.rotation.z = -s * 0.9; g.add(h); const k = new T.Mesh(new T.SphereGeometry(R * 0.26, 12, 10), mat(b)); k.position.set(s * R * 1.02, -R * 0.4, R * 0.3); g.add(k); }
    for (let i = 0; i < 9; i++) { const d = new T.Mesh(new T.SphereGeometry(R * 0.1, 8, 6), mat(b)), x = i * 2.4 + 1.2, y = -0.75 + i * 0.13; const q = Math.sqrt(1 - y * y); if (Math.cos(x) * q > 0.45) continue; d.position.set(Math.sin(x) * q * R, y * R, Math.cos(x) * q * R); g.add(d); }
    return g;
  }
  function makeChase() { const g = new T.Group(), m = mat('#7a3fd0', { transparent: true, opacity: 0.93 }); const c = new T.Mesh(new T.CylinderGeometry(3, 2.75, 7, 36), m); c.position.y = 3.5; g.add(c); for (let i = 0; i < 14; i++) { const d = new T.Mesh(new T.SphereGeometry(0.55 + (i % 3) * 0.14, 14, 10), m), a = i / 14 * TAU; d.position.set(Math.sin(a) * 2.55, 0.05, Math.cos(a) * 2.55); g.add(d); } face(g, 2, 1.35, 2.6, '#2c0f5a'); const o = new T.Mesh(new T.SphereGeometry(0.42, 14, 10), matOf('#2c0f5a')); o.scale.set(1.3, 0.7, 0.5); o.position.set(0, 0.42, 2.92); g.add(o); return g; }
  function build3() {
    for (const i of [...views.keys()]) dropView(i); for (const d of debris) tower.remove(d.h); debris = []; stains = []; trail.length = 0;
    if (bossG) { scene.remove(bossG); bossG = null; } if (chaseG) { scene.remove(chaseG); chaseG = null; } dress(st.world); const B = st.floors[st.floors.length - 1]; if (B && B.boss) { bossG = makeBoss(st.world); bossG.position.y = B.y - 2.15; scene.add(bossG); } if (st.chase) { chaseG = makeChase(); scene.add(chaseG); } skinBall(); camY = st.y;
  }
  function skinBall() { const t = new T.CanvasTexture(texOf(save.skin)); t.colorSpace = T.SRGBColorSpace; if (ball.material.map) ball.material.map.dispose(); const first = !ball.material.map; ball.material.map = t; if (first) ball.material.needsUpdate = true; }
  const trail = []; let camY = 0, shake = 0, squash = 0, bossHit = 0, tail = [];
  function render(dt) {
    const want = Math.min(camY, Math.max(st.y - 0.2, st.floors[st.i] ? st.floors[st.i].y + 0.7 : st.y)); camY += (want - camY) * Math.min(1, dt * 9); if (camY - st.y > 3.4) camY = st.y + 3.4; if (st.y - camY > 6) camY = st.y;
    const sx = shake > 0 && !calm ? (Math.random() - 0.5) * shake * 0.5 : 0, far = Math.max(1, 0.56 / (W / H)); cam.position.set(sx, camY + 4.5 * far, 8.6 * far); cam.lookAt(sx, camY - 1.55, 0);
    tower.rotation.y = st.rot; const lastY = st.floors[st.floors.length - 1], end = lastY && !st.floors.some((f) => f && f.boss) && st.mode === 'level' ? lastY.y : lastY && lastY.boss ? lastY.y - 1.2 : camY - 24, top = Math.min(3.4, camY + 9), bot = Math.max(end, camY - 24); pole.position.y = (top + bot) / 2; pole.scale.y = Math.max(0.1, top - bot); poleTop.position.y = 3.4; poleTop.visible = camY > -8;
    for (const i of [...views.keys()]) if (i < st.i - 2 || i > st.i + 9 || !st.floors[i]) dropView(i);
    for (let i = Math.max(0, st.i - 2); i <= Math.min(st.floors.length - 1, st.i + 7); i++) {
      const f = st.floors[i]; if (!f || f.broken) continue; const v = viewOf(f); v.g.rotation.y = f.off;
      for (const m of v.parts) { const u = m.userData; if (u.gate) { const o = E.gateOpen(f, st.t); m.scale.set(1, 1, 1); m.position.y = -o * 0.02; m.visible = o < 0.98; m.scale.y = 1; m.scale.x = m.scale.z = 1; m.position.set(0, 0, 0); m.userData.o = o; const r = 1 - o; m.scale.set(0.34 + 0.66 * r, 1, 0.34 + 0.66 * r); } else if (u.t === E.ZAP) { const on = E.zapOn(f, st.t), soon = E.zapSoon(f, st.t); m.material.color.set(on ? '#ffe62e' : soon && Math.sin(clock * 34) > 0 ? '#e0c860' : '#7d7894'); m.material.emissive.set(on ? '#a87400' : '#000'); } else if (u.t === E.WEAK) m.material.emissive.setRGB(0.35 + 0.25 * Math.sin(clock * 7), 0.2, 0); }
      if (v.arrows) for (const [h, w] of v.arrows) { const z = E.mod(h.userData.z + 0.5 + clock * 1.6 * f.dir, w); h.rotation.y = z * SLOT; h.scale.setScalar(1); h.visible = z > 0.3 && z < w - 0.3; }
      if (v.roll) f.roll.forEach((r, k) => { const g = v.roll[k]; g.visible = !r.dead; g.rotation.y = E.rollAt(r, st.t); g.children[0].rotation.z = -Math.sin(r.w * st.t + r.ph) * r.amp * 5; });
      for (const q of v.items) { const [it, m] = q; if (it.got) { m.visible = false; continue; } m.rotation.y = clock * 2.4 + it.a; if (it.t !== 'coin') m.position.y = it.y + Math.sin(clock * 3 + it.a) * 0.07; }
    }
    for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.t += dt; d.vy -= 20 * dt; d.h.position.x += d.vx * dt; d.h.position.z += d.vz * dt; d.h.position.y += d.vy * dt; d.h.rotation.x += d.r * dt; d.h.scale.setScalar(Math.max(0.01, 1 - d.t / 0.75)); if (d.t > 0.7) { tower.remove(d.h); debris.splice(i, 1); } }
    for (const d of decos) { const y = E.mod(d.y + (look.deco === 'bubble' || look.deco === 'ember' || look.deco === 'balloon' ? 1 : -1) * clock * d.v - camY * 0.55, 26) - 15; d.s.position.set(d.x, camY + y, d.z); }
    const s = squash > 0 ? squash : 0, k = 1 - s * 0.38 + Math.max(0, -st.vy - 9) * 0.012; ballG.position.set(0, st.y, ORB); ball.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); ball.rotation.y = Math.max(-0.5, Math.min(0.5, st.rv * 0.09)); const hot = st.streak >= 3 || st.fire > 0; glow.visible = hot; glow.scale.setScalar(1 + Math.sin(clock * 24) * 0.12); glow.material.color.set(st.fire > 0 ? '#ff5a1f' : '#ffb32e'); shieldM.visible = !!st.shield; ballG.visible = st.status !== 'over' && !(st.safe > 0 && Math.sin(clock * 26) > 0.5);
    const f = st.floors[st.i]; blob.visible = false; if (f && !f.broken) { const [t] = E.slotAt(f, E.theta(st), st.t); if (t !== E.GAPS) { const h = Math.max(0, st.y - BR - f.y); blob.visible = ballG.visible; blob.position.set(0, f.y + 0.025, ORB); blob.scale.setScalar(Math.max(0.35, 1 - h * 0.22)); } }
    if (bossG) { bossHit = Math.max(0, bossHit - dt * 2.4); const q = 1 + Math.sin(bossHit * 14) * bossHit * 0.14; bossG.scale.set(2 - q, q, 2 - q); bossG.userData.body.material.emissive.setRGB(bossHit * 0.7, bossHit * 0.2, bossHit * 0.2); bossG.rotation.y = Math.sin(clock * 1.3) * 0.16; bossG.visible = !(st.status === 'clear' && bossHit < 0.35 && busy); }
    if (chaseG) { chaseG.position.y = st.chase.y + Math.sin(clock * 5) * 0.09; chaseG.rotation.y = Math.sin(clock * 2) * 0.1; }
    if (hot && live(st)) { tail.push([st.y, 0]); } for (const q of tail) q[1] += dt; while (tail.length && tail[0][1] > 0.28) tail.shift();
    R3.render(scene, cam);
  }
  const V1 = new T.Vector3(), proj = (x, y, z) => { V1.set(x, y, z).project(cam); return [(V1.x + 1) / 2 * W, (1 - V1.y) / 2 * H]; };
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    drawnAt = 0; fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr); if (!R3) return; R3.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.5, 1.1, 0.8][quality])); R3.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'bounce') tone(300, 190, 0.08, 0, 'sine', 0.09);
    else if (kind === 'pass') { const f = 440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, n - 1)] / 12); tone(f, f * 1.02, 0.12, 0, 'triangle', 0.12); }
    else if (kind === 'break') { tone(220, 60, 0.22, 0, 'sawtooth', 0.08); tone(900, 300, 0.09, 0, 'square', 0.04); }
    else if (kind === 'crack') tone(520, 180, 0.12, 0, 'square', 0.05);
    else if (kind === 'coin') tone(1180, 1560, 0.09, 0, 'triangle', 0.1);
    else if (kind === 'star') [0, 0.08, 0.16].forEach((a, i) => tone(784 * [1, 1.26, 1.5][i], 790 * [1, 1.26, 1.5][i], 0.18, a, 'triangle', 0.15));
    else if (kind === 'boom') { tone(140, 36, 0.4, 0, 'sawtooth', 0.14); tone(70, 30, 0.45, 0, 'sine', 0.24); }
    else if (kind === 'bump') tone(150, 110, 0.07, 0, 'triangle', 0.12);
    else if (kind === 'belt') tone(380, 560, 0.14, 0, 'sine', 0.09);
    else if (kind === 'hit') { tone(240, 640, 0.16, 0, 'square', 0.08); tone(110, 60, 0.25, 0, 'triangle', 0.2); }
    else if (kind === 'tool') tone(520, 1040, 0.14, 0, 'sine', 0.14);
    else if (kind === 'over') [0, 0.14, 0.28].forEach((a, i) => tone(392 / (1 + i * 0.25), 350 / (1 + i * 0.25), 0.2, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 操作：なぞった分だけ、塔が回る ----------
  const PACES = [['ゆっくり', 0.0095], ['ふつう', 0.0132], ['はやい', 0.018]];
  let clock = 0, drag = null, turn = 0, keys = {}, went = false, idle = 0, paused = false, pops = [], parts = [], left = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  fx.addEventListener('pointerdown', (e) => { if (!canPlay() || drag) return; idle = 0; paused = false; went = true; drag = { id: e.pointerId, x: e.clientX }; try { fx.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } });
  fx.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; idle = 0; turn += (e.clientX - drag.x) * PACES[save.pace][1]; drag.x = e.clientX; });
  const off = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
  fx.addEventListener('pointerup', off); fx.addEventListener('pointercancel', off);
  const KEYS = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 };
  document.addEventListener('keydown', (e) => { if (!KEYS[e.key] || !canPlay()) return; keys[e.key] = 1; idle = 0; paused = false; went = true; e.preventDefault(); });
  document.addEventListener('keyup', (e) => { delete keys[e.key]; }); window.addEventListener('blur', () => { keys = {}; });

  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const say = (s, y, k, c) => { pops.push({ s, y, k: k || 1, c, t: 0, j: (Math.random() - 0.5) * 60 }); if (pops.length > 10) pops.shift(); };
  function chips(n, col) { const [x, y] = proj(0, st.y, ORB); for (let i = 0; i < (calm ? 4 : n); i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 200; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0, max: 0.4 + Math.random() * 0.3, c: Array.isArray(col) ? col[i % col.length] : col, r: Math.random() * 6 }); } if (parts.length > 140) parts.splice(0, parts.length - 140); }
  // 玉がはねた所に、べちゃっとついたインク。毎回ちがう形を作り、床のはしからはみ出さないように切る
  function splat(f, th) {
    let lo = -Math.PI, hi = Math.PI; const S = f.slots, at = E.mod(th, TAU), i0 = Math.floor(at / SLOT) % N, gap = (i) => S[E.mod(i, N)] === E.GAPS, R = Math.random; if (gap(i0)) return null;
    for (let k = 1; k < N / 2; k++) if (gap(i0 + k)) { hi = (i0 + k) * SLOT - at - 0.012; break; } for (let k = 1; k < N / 2; k++) if (gap(i0 - k)) { lo = (i0 - k + 1) * SLOT - at + 0.012; break; }
    const inks = inksOf(save.skin), c = new T.Color(inks[Math.floor(R() * inks.length)]), fl = new T.Color(floorColor(f.i)), d = Math.abs(c.r - fl.r) + Math.abs(c.g - fl.g) + Math.abs(c.b - fl.b); if (d < 0.45) c.multiplyScalar(0.62);
    const lit = c.clone().lerp(new T.Color('#ffffff'), 0.4), pos = [], nor = [], col = [], cx = Math.sin(at) * ORB, cz = Math.cos(at) * ORB;
    // 点を床の中におさめる（角度と、内がわ・外がわの半径）
    const fit = (x, z) => { const X = cx + x, Z = cz + z, a = Math.max(lo, Math.min(hi, E.adiff(Math.atan2(X, Z), at))), r = Math.max(R0 + 0.03, Math.min(R1 - 0.02, Math.hypot(X, Z))); return [Math.sin(at + a) * r - cx, Math.cos(at + a) * r - cz]; };
    const fan = (x, z, rs, turn, y, k) => { const n = rs.length, m = fit(x, z), pt = rs.map((r, i) => fit(x + Math.sin(turn + i / n * TAU) * r, z + Math.cos(turn + i / n * TAU) * r)); for (let i = 0; i < n; i++) for (const q of [m, pt[i], pt[(i + 1) % n]]) { pos.push(q[0], y, q[1]); nor.push(0, 1, 0); col.push(k.r, k.g, k.b); } };
    // まん中のかたまり：なみうつふちに、とびちった細い足をはやす
    const n = 72, z0 = 0.3 + R() * 0.07, p1 = R() * TAU, p2 = R() * TAU, legs = Array.from({ length: 7 + Math.floor(R() * 4) }, (_, i, q) => [(i + R() * 0.7) / 9 * TAU, 0.1 + R() * R() * 0.42, 0.075 + R() * 0.06]), turn = R() * TAU;
    fan(0, 0, Array.from({ length: n }, (_, i) => { const a = i / n * TAU; let r = z0 * (1 + 0.1 * Math.sin(a * 3 + p1) + 0.07 * Math.sin(a * 5 + p2)); for (const [b, l, w] of legs) { const x = E.adiff(a, b) / w; r += l * Math.exp(-x * x); } return r; }), turn, 0, c);
    // 足の先のしずくと、はなれてとんだ小さなしずく
    const drop = (a, r, s) => fan(Math.sin(a) * r, Math.cos(a) * r, Array.from({ length: 10 }, (_, i) => s * (1 + 0.45 * Math.max(0, Math.cos(i / 10 * TAU)) ** 2)), a, 0, c);
    for (const [b, l] of legs) if (l > 0.16) drop(turn + b, z0 + l * 0.86, 0.05 + R() * 0.035); for (let i = 0; i < 6; i++) drop(R() * TAU, 0.52 + R() * 0.36, 0.022 + R() * 0.045);
    fan(-0.1, -0.1, Array.from({ length: 12 }, (_, i) => 0.05 + 0.045 * Math.abs(Math.cos(i / 12 * TAU))), 0.8, 0.002, lit);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return { g, x: cx, z: cz, c: '#' + c.getHexString() };
  }
  let stainN = 0;
  function wipe(i) { stains = stains.filter((q) => { if (q.i !== i) return true; q.m.geometry.dispose(); return false; }); }
  function stain(e) {
    const f = st.floors[e.i]; if (!f || f.broken || f.boss) return; const v = views.get(e.i), s = v && splat(f, e.th - f.off); if (!s) return;
    const m = new T.Mesh(s.g, matOf('#ffffff', { vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false })); m.position.set(s.x, 0.012 + (stainN = (stainN + 1) % 24) * 0.0006, s.z); m.renderOrder = stainN; if (!calm) m.scale.setScalar(0.35); v.g.add(m); stains.push({ i: e.i, m, t: 0 });
    if (stains.length > 20) { const o = stains.shift(); if (o.m.parent) o.m.parent.remove(o.m); o.m.geometry.dispose(); } chips(5, s.c);
  }
  const WHY = { spike: 'とげにあたりました', zap: 'ビリビリしました', roll: 'うににさわりました', chase: 'おばけにつかまりました' };
  function onEvents(ev) {
    for (const e of ev) {
      if (e.t === 'bounce') { squash = 1; snd('bounce'); stain(e); }
      else if (e.t === 'pass') { save.stats.floors++; save.stats.streak = Math.max(save.stats.streak, e.streak); snd('pass', e.streak); if (e.streak === 3) say('はかいパワー！', st.y + 1, 1.4, '#ffb32e'); else say(e.streak > 3 ? `+${e.p}　${e.streak}れんぞく` : '+' + e.p, st.y + 1, e.streak > 3 ? 1.25 : 1, e.streak > 3 ? '#ffe14a' : '#fff'); hud(); }
      else if (e.t === 'break') { save.stats.broke++; const f = st.floors[e.i]; if (f) shatter(f); if (e.why === 'hot') { snd('break'); shake = 0.3; chips(16, [look.floor[0], look.floor[1], '#fff']); } }
      else if (e.t === 'crack') { squash = 1; snd('crack'); chips(8, '#e2ad6c'); }
      else if (e.t === 'switch') { snd('star'); say('あながひらいた！', st.y + 1.2, 1.2, '#8fd0ff'); }
      else if (e.t === 'boom') { snd('boom'); shake = 0.7; chips(30, ['#ff6a1f', '#ffd23f', '#fff']); say('ドカン！', st.y + 1, 1.7, '#ffe14a'); }
      else if (e.t === 'belt') snd('belt'); else if (e.t === 'bump') snd('bump');
      else if (e.t === 'pop') { snd('break'); chips(12, '#8a63d8'); }
      else if (e.t === 'get') { if (e.k === 'coin') { snd('coin'); chips(4, '#ffd23f'); } else if (e.k === 'star') { snd('star'); chips(18, ['#ffe23a', '#fff']); say('星をとった！', st.y + 1.2, 1.3, '#ffe14a'); hud(); } else { snd('tool'); say(e.k === 'shield' ? '1回だけ守られます' : 'ほのおの玉！', st.y + 1.2, 1.3, e.k === 'shield' ? '#8fe0ff' : '#ff9a4a'); } }
      else if (e.t === 'shield') { snd('break'); chips(20, '#7fd8ff'); say('まもられた！', st.y + 1, 1.4, '#8fe0ff'); }
      else if (e.t === 'hit') { squash = 1; bossHit = 1; snd('hit'); shake = 0.4; chips(20, ['#ffd23f', '#fff']); say(e.hp ? 'こうげき！' : 'たおした！', st.y + 1, 1.6, '#ffe14a'); }
      else if (e.t === 'zone') { dress(e.w); toast(E.WORLDS[e.w][0]); }
      else if (e.t === 'die') fail(e.why); else if (e.t === 'goal' || e.t === 'boss') { squash = 1; win(); }
    }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), slow = 0, seen = 0, saveT = 0;
  function update(dt) {
    clock += dt; shake = Math.max(0, shake - dt * 1.6); squash = Math.max(0, squash - dt * 6.5); for (const q of stains) if (q.t < 1 && !calm) { q.t = Math.min(1, q.t + dt * 9); q.m.scale.setScalar(0.35 + 0.65 * (1 - (1 - q.t) ** 2)); }
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 0.9) pops.splice(i, 1);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (st.status === 'clear') { if (st.vy > -30) { st.vy -= 27 * dt; st.y += st.vy * dt; const f = st.floors[st.floors.length - 1], y = f.broken ? f.y - 4 : f.y + BR; if (st.y < y) { st.y = y; st.vy = f.broken ? 0 : 5.5; } } return; }
    if (!canPlay() || document.hidden) return; if ((idle += dt) > 12 && !drag) paused = true; if (paused || !went) { turn = 0; if (!went) { const f = st.floors[st.i]; st.vy -= 27 * dt; st.y += st.vy * dt; if (st.y - BR < f.y) { st.y = f.y + BR; st.vy = 9.7; squash = 1; } } return; }
    let k = 0; for (const q in keys) k += KEYS[q]; left += turn + k * 3.6 * dt; turn = 0; const m = 14 * dt, d = Math.max(-m, Math.min(m, left)); left -= d; if (Math.abs(left) > 0.8) left = Math.sign(left) * 0.8;
    onEvents(E.step(st, dt, d)); if ((saveT += dt) > 5) { saveT = 0; persist(); }
  }
  function text(m, x, y, z, c, o) { ctx.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = o || '#33205c'; ctx.lineWidth = z * 0.28; ctx.strokeText(m, x, y); ctx.fillStyle = c || '#fff'; ctx.fillText(m, x, y); }
  function overlay() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const [bx, by] = proj(0, st.y, ORB), u = proj(0, st.y - BR, ORB)[1] - by;
    if (st.sp.dark && live(st)) { const g = ctx.createRadialGradient(bx, by + u * 3, u * 3, bx, by + u * 3, u * 13); g.addColorStop(0, 'rgba(6,4,24,0)'); g.addColorStop(1, 'rgba(6,4,24,.95)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    tail.forEach(([y, a]) => { const q = proj(0, y, ORB); ctx.globalAlpha = (1 - a / 0.28) * 0.4; ctx.beginPath(); ctx.arc(q[0], q[1], u * (1 - a * 2.2), 0, TAU); ctx.fillStyle = '#ffb32e'; if (q[1] < by - u) ctx.fill(); }); ctx.globalAlpha = 1;
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.max); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 6); rr(ctx, -5, -4, 10, 8, 2, p.c); ctx.restore(); } ctx.globalAlpha = 1;
    for (const p of pops) { const [, y] = proj(0, p.y, ORB), k = p.t / 0.9; ctx.globalAlpha = Math.min(1, 2 - k * 2); text(p.s, Math.max(90, Math.min(W - 90, W / 2 + 74 + p.j * 0.4)), Math.max(60, Math.min(H - 30, y)) - k * 40, 17 * p.k * (calm ? 1 : Math.min(1, 0.6 + p.t * 5)), p.c || '#fff'); } ctx.globalAlpha = 1;
    const B = st.floors[st.floors.length - 1]; if (B && B.boss && st.i >= st.floors.length - 3 && B.boss.hp > 0) { const w = Math.min(260, W * 0.7), x = (W - w) / 2, n = B.boss.max; text(E.WORLDS[st.world][3], W / 2, 24, 17); rr(ctx, x - 3, 38, w + 6, 18, 9, '#33205c'); for (let i = 0; i < n; i++) rr(ctx, x + i * w / n + 1.5, 41, w / n - 3, 12, 5, i < B.boss.hp ? '#ff5a6e' : '#6a5a8a'); }
    if (st.fire > 0 && live(st)) { rr(ctx, bx - 30, by - u * 3.4, 60, 9, 5, '#33205c'); rr(ctx, bx - 28, by - u * 3.4 + 2, 56 * Math.min(1, st.fire / 3), 5, 3, '#ff8a2e'); }
    if (st.chase && live(st) && st.passed) { const [, y] = proj(0, st.chase.y, 2.6); if (y < 0) { const n = Math.max(1, Math.round((st.chase.y - st.y) / GAP)); text(`おばけが来ます　あと${n}階`, W / 2, 24, 16, '#ffd9ff'); } }
    if (!went && canPlay()) { const x = W / 2 + (calm ? 0 : Math.sin(clock * 2.4) * 60), y = H * 0.8; ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); ctx.strokeStyle = '#33205c'; ctx.lineWidth = 3; ctx.stroke(); text('左右になぞると、塔が回ります', W / 2, y + 42, Math.min(18, W / 20)); if (st.level === 1 && st.mode === 'level') text('あなから下へ落ちましょう', W / 2, y + 66, Math.min(15, W / 24)); }
    if (paused && canPlay()) { ctx.fillStyle = 'rgba(30,20,60,.45)'; ctx.fillRect(0, 0, W, H); text('とまっています', W / 2, H * 0.44, 24); text('さわると、つづきから動きます', W / 2, H * 0.44 + 32, 16); }
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 80 + Math.random() * 260; parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.4, y: H * 0.42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220, t: 0, max: 1 + Math.random() * 0.6, c: ['#ff5d6e', '#ffd23f', '#6fd3f2', '#8fdc6a', '#c58af0', '#fff'][i % 6], r: Math.random() * 6 }); } }
  // 重いときは、画質を少しずつ下げる
  function pace(raw) { if (document.hidden || raw > 0.5 || !sheet.hidden) return; seen++; slow += raw; if (seen < 70) return; const a = slow / seen; seen = 0; slow = 0; if (a > 0.027 && quality < 3) { quality++; layout(); } }
  // 描き直す回数：遊んでいる間は1秒に約60回、待っている間は約20回、メニューの間は約10回。止まっているときは1秒に1回（スマホの電池と発熱をおさえる）
  let drawnAt = 0, sinceDraw = 0;
  function frame(now) {
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw); last = now;
    if (st && R3) { pace(raw); update(dt); sinceDraw += dt; const gap = busy || debris.length || parts.length || pops.length ? 10 : !sheet.hidden ? 95 : paused ? 1000 : went ? 10 : 30; if (now - drawnAt >= gap) { render(Math.min(0.1, sinceDraw)); overlay(); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP'), sum = (a) => a.reduce((x, y) => x + y, 0), bits = (a) => a.filter(Boolean).length;
  function hud() {
    const L = st.mode === 'level'; $('lvLabel').textContent = L ? 'ステージ' : 'どこまでも'; $('lv').textContent = L ? st.level : st.i + '階'; $('floorL').textContent = L ? 'のこり' : 'さいこう'; $('floor').textContent = L ? Math.max(0, st.total - st.i) + '階' : save.endless.best + '階'; $('score').innerHTML = L && st.sp.kind !== 'bonus' ? st.stars.map((s) => `<i class="${s ? 'on' : ''}">★</i>`).join('') : fmtN(L ? st.coins : st.score); $('scoreL').textContent = L ? (st.sp.kind === 'bonus' ? 'コイン' : '星') : 'スコア'; $('bar').style.width = (L ? Math.min(100, st.i / st.total * 100) : (st.i % 25) * 4) + '%';
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1700); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== fx) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { if (!busy) { persist(); showMenu(false); } });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0;
  const again = () => begin(st.mode === 'level' ? E.newLevel(st.level) : E.newEndless(seed()));

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint(g); return c; }
  // しかけの絵（ななめから見た床）
  function gimPic(g, w, k) {
    const cx = w / 2, cy = w * 0.56, R = w * 0.44, L = LOOK[0], arc = (a0, a1, col, dy, r0, r1) => { g.beginPath(); const n = 14; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.lineTo(cx + Math.cos(a) * R * (r1 || 1), cy + (dy || 0) + Math.sin(a) * R * 0.5 * (r1 || 1)); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; g.lineTo(cx + Math.cos(a) * R * (r0 || 0.3), cy + (dy || 0) + Math.sin(a) * R * 0.5 * (r0 || 0.3)); } g.closePath(); g.fillStyle = col; g.fill(); }, F = L.floor[0], sideC = '#c99a2e', a0 = 0.9, a1 = 2.24, full = k === 'spin' || k === 'swing';
    arc(a1, TAU + a0, sideC, w * 0.07); arc(a1, TAU + a0, F); const seg = (c, s) => { arc(a0, a1, s, w * 0.07); arc(a0, a1, c); };
    if (k === 'spike') { seg(L.spike, '#9a1f30'); g.fillStyle = '#ffd9de'; for (const [x, y] of [[-0.2, 0.3], [0.02, 0.36], [0.24, 0.3], [-0.1, 0.2], [0.14, 0.2]]) { g.beginPath(); g.moveTo(cx + x * R - 4, cy + y * R + 3); g.lineTo(cx + x * R + 4, cy + y * R + 3); g.lineTo(cx + x * R, cy + y * R - 9); g.fill(); } }
    else if (k === 'crack') { seg('#e2ad6c', '#a87434'); g.strokeStyle = '#7a4a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - R * 0.3, cy + R * 0.18); g.lineTo(cx - R * 0.05, cy + R * 0.3); g.lineTo(cx + R * 0.05, cy + R * 0.2); g.lineTo(cx + R * 0.3, cy + R * 0.36); g.stroke(); }
    else if (k === 'zap') { seg('#ffe62e', '#b08a00'); text2(g, 'ビリ', cx, cy + R * 0.3, w * 0.13); }
    else if (k === 'boom') { seg('#4a4452', '#2a2632'); g.beginPath(); g.ellipse(cx, cy + R * 0.29, R * 0.2, R * 0.1, 0, 0, TAU); g.fillStyle = '#ff5a3c'; g.fill(); }
    else if (k === 'switch') { seg('#3f8ff5', '#1c55ac'); g.beginPath(); g.ellipse(cx, cy + R * 0.29, R * 0.12, R * 0.06, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
    else if (k === 'belt') { seg('#8f97ad', '#5c6378'); text2(g, '»»', cx, cy + R * 0.26, w * 0.22); }
    else if (k === 'gate') { arc(a0, a0 + 0.5, '#ff8a3c'); arc(a1 - 0.5, a1, '#ff8a3c'); }
    else if (k === 'wall') { seg(F, sideC); rr(g, cx + R * 0.2, cy - R * 0.45, w * 0.07, R * 0.95, 3, '#ff7a5c'); }
    else if (k === 'roll') { seg(F, sideC); g.fillStyle = '#5b3f96'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a - 0.3) * R * 0.17, cy + R * 0.16 + Math.sin(a - 0.3) * R * 0.17); g.lineTo(cx + Math.cos(a) * R * 0.34, cy + R * 0.16 + Math.sin(a) * R * 0.34); g.lineTo(cx + Math.cos(a + 0.3) * R * 0.17, cy + R * 0.16 + Math.sin(a + 0.3) * R * 0.17); g.fill(); } g.beginPath(); g.arc(cx, cy + R * 0.16, R * 0.2, 0, TAU); g.fill(); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * R * 0.08, cy + R * 0.12, R * 0.055, 0, TAU); g.fill(); } }
    else if (full) text2(g, k === 'spin' ? '⟳' : '↔', cx, cy + R * 0.3, w * 0.26);
    g.beginPath(); g.ellipse(cx, cy, R * 0.26, R * 0.13, 0, 0, TAU); g.fillStyle = '#fff6e2'; g.fill(); g.fillRect(cx - R * 0.26, cy - R * 0.9, R * 0.52, R * 0.9);
    if (k === 'dark') { const q = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.1); q.addColorStop(0, 'rgba(10,6,30,.1)'); q.addColorStop(1, 'rgba(10,6,30,.95)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }
  }
  function text2(g, m, x, y, z) { g.font = `800 ${z}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#33205c'; g.fillText(m, x, y); }
  function worldPic(g, w, h, i, lock) { const L = LOOK[i], q = g.createLinearGradient(0, 0, 0, h); rr(g, 0, 0, w, h, 12); g.clip(); q.addColorStop(0, L.sky[0]); q.addColorStop(1, L.sky[1]); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = L.pole; g.fillRect(w / 2 - w * 0.07, 0, w * 0.14, h); for (let k = 0; k < 3; k++) { const y = h * (0.24 + k * 0.3), a = k * 1.9 + 0.6; for (const [d, c] of [[h * 0.05, 'rgba(40,20,60,.35)'], [0, L.floor[k]]]) { g.beginPath(); g.ellipse(w / 2, y + d, w * 0.36, h * 0.1, 0, a, a + 5); g.lineTo(w / 2, y + d); g.fillStyle = c; g.fill(); } g.fillStyle = L.pole; g.fillRect(w / 2 - w * 0.07, y - h * 0.16, w * 0.14, h * 0.16); } if (lock) { g.fillStyle = 'rgba(210,214,228,.86)'; g.fillRect(0, 0, w, h); } }
  function dialog(html, actions) {
    drag = null; keys = {}; card.innerHTML = html; acts = actions; sheet.hidden = false; idle = 0; paused = false;
    card.querySelectorAll('[data-ball]').forEach((q) => { const [i, w, o] = q.dataset.ball.split(':').map(Number); q.replaceWith(mini(w, w, (g) => ballPic(g, w / 2, w / 2, w * 0.45, i, o))); });
    card.querySelectorAll('[data-gim]').forEach((q) => { const [k, w] = q.dataset.gim.split(':'); q.replaceWith(mini(+w, +w, (g) => gimPic(g, +w, k))); });
    card.querySelectorAll('[data-world]').forEach((q) => { const [i, w, h, l] = q.dataset.world.split(':').map(Number); q.replaceWith(mini(w, h, (g) => worldPic(g, w, h, i, l))); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars));
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => `<div class="art"><span data-ball="${(save.skin + 3) % SKINS.length}:48"></span><span data-ball="${save.skin}:76"></span><span data-ball="${(save.skin + 11) % SKINS.length}:48"></span></div>`;
  const coinHtml = () => `<p class="coin">コイン <b>${fmtN(save.coin)}</b></p>`;
  const wName = (sp) => sp.name + (sp.lap ? '・' + (sp.lap + 1) + 'しゅうめ' : '');

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, sp = E.spec(lvN), on = st.i > 0, go = first ? 'つづきをあそぶ' : 'もどる', can = SKINS.some((s, i) => !owned(i) && s[1] <= save.coin);
    dialog(`
      ${art()}
      <h2>くるくるタワー</h2>
      <p class="sub">塔を回して、玉をいちばん下まで落とそう</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">ステージ ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${wName(sp)}・${E.KINDS[sp.kind]}<br>ステージはどこまでも続きます</small></button>
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">どこまでも　${cur === 'endless' && on ? go : save.games.endless ? 'つづきから' : 'あそぶ'}<small>${save.endless.plays ? 'さいこう ' + save.endless.best + '階' : '終わりのない塔。25階ごとに景色が変わる'}</small></button>
        <div class="row two"><button type="button" data-a="worlds">ワールドをえらぶ<small>星 ${fmtN(totalStars())}</small></button><button type="button" data-a="skins">玉のきせかえ<small>コイン ${fmtN(save.coin)}${can ? '・買えます' : ''}</small></button><button type="button" data-a="gims">しかけ図鑑</button><button type="button" data-a="help">あそびかた</button></div>
        <p class="pace" id="paceL">塔の回る速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), endless: () => switchMode('endless'), pace: (b) => { save.pace = +b.dataset.n; persist(); const y = card.scrollTop; showMenu(menuFirst); card.scrollTop = y; }, worlds: () => showWorlds(), skins: showSkins, gims: showGims, help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) { if (st.mode === m) { if (m === 'level' && intro()) return; close(); return; } persist(); const g = save.games[m]; shut(); begin(g ? E.unpack(g) : m === 'endless' ? E.newEndless(seed()) : E.newLevel(save.level)); }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>左右になぞる</b>と、塔が回ります。玉は自動ではずむので、<b>あなの上</b>に来るように回してください。パソコンでは左右の矢印キーです。</li>
        <li><b>赤いとげ</b>にのるとしっぱいです。1ステージに1回は、その場から無料で続けられます（2回目からはコイン${COST}まい）。</li>
        <li>床にふれずに<b>3階つづけて落ちる</b>と「はかいパワー」。次の床を、とげでもこわせます。</li>
        <li>ステージごとに<b>星が3つ</b>かくれています。何度でも取りに行けます。</li>
        <li>コインは塔の中で集めます。玉のきせかえに使えます。</li>
        <li>回しにくいときは、メニューの<b>塔の回る速さ</b>で変えられます。</li>
      </ul>
      <h3>塔のしゅるい</h3>
      <table><tr><td>5番</td><td>おばけが上から来る</td></tr><tr><td>7番</td><td>とげのない、コインの塔</td></tr><tr><td>8番</td><td>ほのおの玉で、床をこわして進む</td></tr><tr><td>10番</td><td>金色の床でボスをこうげき</td></tr></table>
      <p class="sub">景色は8つ。ステージはどこまでも続き、81からは、しかけがまざった2しゅうめになります。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showGims() { dialog(`<h2>しかけ図鑑</h2><div class="gims">${E.GIMMICKS.map(([k, n, d]) => (save.told[k] ? `<div><span data-gim="${k}:64"></span><p><b>${n}</b>${d}</p></div>` : `<div class="locked"><span class="q">？</span><p><b>？</b>先のワールドで出てきます</p></div>`)).join('')}</div>
      <h3>きろく</h3><table><tr><td>クリアした数</td><td>${fmtN(save.stats.cleared)}</td></tr><tr><td>落ちた階</td><td>${fmtN(save.stats.floors)}階</td></tr><tr><td>こわした床</td><td>${fmtN(save.stats.broke)}まい</td></tr><tr><td>いちばん長い、れんぞく</td><td>${save.stats.streak}階</td></tr><tr><td>たおしたボス</td><td>${fmtN(save.stats.boss)}</td></tr><tr><td>どこまでも さいこう</td><td>${save.endless.best}階</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) }); }
  function showSkins() {
    dialog(`<h2>玉のきせかえ</h2>${coinHtml()}
      ${SKIN_GROUPS.map(([t, ps]) => `<h3>${t}</h3><div class="menu">${SKINS.map((k, i) => (ps ? !ps.includes(k[2]) : NOFACE.includes(k[2])) ? '' : (owned(i) ? `<button type="button" data-a="use" data-i="${i}" class="pickb ${save.skin === i ? 'cur' : ''}" aria-pressed="${save.skin === i}"><span data-ball="${i}:56"></span><b>${k[0]}</b><small>${save.skin === i ? '使っています' : 'もっています'}</small></button>` : `<button type="button" data-a="buy" data-i="${i}" class="pickb" ${save.coin < k[1] ? 'disabled' : ''}><span data-ball="${i}:56"></span><b>${k[0]}</b><small>${fmtN(k[1])}コイン</small></button>`)).join('')}</div>`).join('')}
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst), use: (b) => { save.skin = +b.dataset.i; if (R3) skinBall(); snd('tool'); persist(); const y = card.scrollTop; showSkins(); card.scrollTop = y; }, buy: (b) => { const i = +b.dataset.i; if (owned(i) || save.coin < SKINS[i][1]) return; save.coin -= SKINS[i][1]; save.have[i] = 1; save.skin = i; if (R3) skinBall(); snd('star'); persist(); const y = card.scrollTop; showSkins(); card.scrollTop = y; } });
  }
  function showWorlds() {
    const max = Math.floor((save.level - 1) / 10), n = Math.max(12, max + 4);
    dialog(`<h2>ワールド</h2><p class="sub">ステージはどこまでも続きます。81からは2しゅうめ。景色はもどっても、形は新しくなります。<br>星 ${fmtN(totalStars())}</p><div class="worlds">${Array.from({ length: n }, (_, w) => { const sp = E.spec(w * 10 + 1), lock = w > max, s = sum(Array.from({ length: 10 }, (_2, i) => save.stars[w * 10 + i + 1] || 0)); return `<button type="button" data-a="go" data-w="${w}" ${lock ? 'disabled' : ''}><span data-world="${sp.world}:104:70:${lock ? 1 : 0}"></span><b>${w + 1}　${sp.name}${sp.lap ? `<br>${sp.lap + 1}しゅうめ` : ''}</b><small>${lock ? 'まだ行けません' : '★ ' + s + ' / 27'}</small></button>`; }).join('')}</div><p class="sub">このあとも、ずっと続きます</p><div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
      { back: () => showMenu(menuFirst), go: (b) => showPick(+b.dataset.w) });
  }
  function showPick(w) {
    const sp = E.spec(w * 10 + 1), gs = E.WORLDS[sp.world], cur = st.mode === 'level' ? st.level : 0;
    dialog(`<h2>${wName(sp)}</h2><div class="art">${[...new Set(gs[1].concat(gs[2]))].map((g) => `<span data-gim="${g}:62"></span>`).join('')}</div><p class="sub">${[...new Set(gs[1].concat(gs[2]))].map((g) => E.GIMMICKS[E.GI[g]][1]).join('・')}</p>
      <div class="grid">${Array.from({ length: 10 }, (_, i) => { const n = w * 10 + i + 1, s = save.stars[n] || 0, k = E.spec(n).kind; return `<button type="button" data-a="go" data-n="${n}" class="${n === cur ? 'cur' : ''}" ${n > save.level ? 'disabled' : ''}><b>${n}</b><span>${k === 'bonus' ? 'コイン' : [1, 2, 3].map((q) => `<i class="${q <= s ? 'on' : ''}">★</i>`).join('')}</span>${k === 'chase' ? '<em>おばけ</em>' : k === 'boss' ? '<em>ボス</em>' : k === 'fire' ? '<em>ほのお</em>' : ''}</button>`; }).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">ワールドへもどる</button></div>`,
    { back: showWorlds, go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { if (!intro()) close(); return; } shut(); persist(); begin(E.newLevel(n)); } });
  }
  const levelGame = () => (save.games.level ? E.unpack(save.games.level) : E.newLevel(save.level));
  // はじめて出るしかけは、始める前に1つずつ紹介する
  function intro() {
    if (st.mode !== 'level') return false; const sp = st.sp, has = sp.own.concat(sp.mix, sp.dark ? ['dark'] : [], st.level > 2 ? ['spike'] : []), k = has.find((g) => !save.told[g]), kindK = 'k_' + sp.kind;
    if (k) { const g = E.GIMMICKS[E.GI[k]]; dialog(`<p><span class="new">新しいしかけ</span></p><div class="art"><span data-gim="${k}:130"></span></div><h2>${g[1]}</h2><p>${g[2]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[k] = 1; persist(); if (!intro()) close(); } }); return true; }
    if (sp.kind !== 'normal' && !save.told[kindK]) { const M = { chase: ['おばけが来る！', '上から、おばけがおりてきます。つかまる前に、いちばん下まで落ちてください。'], bonus: ['コインの塔', 'とげも、しかけもありません。コインをたくさん集めましょう。'], fire: ['ほのおの塔', 'とげだらけの塔です。<b>ほのおの玉</b>を取ると、3秒間どんな床もこわして落ちていけます。'], boss: [E.WORLDS[sp.world][3], '塔のいちばん下に、ボスがいます。<b>金色の床</b>に落ちると、こうげきできます。赤いとげには気をつけて。'] }[sp.kind]; dialog(`<p><span class="new">${E.KINDS[sp.kind]}</span></p><h2>${M[0]}</h2><p>${M[1]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[kindK] = 1; persist(); close(); } }); return true; }
    return false;
  }
  async function win() {
    const g = st, sp = g.sp; busy = true; drag = null; hud(); snd('win'); burst(sp.kind === 'boss' ? 80 : 44); save.stats.cleared++; if (sp.kind === 'boss') save.stats.boss++;
    const n = bits(g.stars), prev = save.stars[g.level] || 0, plus = Math.max(0, n - prev), bonus = 10 + plus * 10 + (sp.kind === 'boss' ? 40 : 0), c = g.coins + bonus, firstT = g.level >= save.level; if (sp.kind !== 'bonus') save.stars[g.level] = Math.max(prev, n); save.coin += c; save.stats.coins += g.coins; if (firstT) save.level = g.level + 1; save.games.level = null; persist(); cloudNow();
    await sleep(sp.kind === 'boss' ? 1700 : 1100); busy = false; const next = Math.min(g.level + 1, save.level), nw = firstT && g.level % 10 === 0;
    dialog(`
      <h2>${sp.kind === 'boss' ? `${E.WORLDS[sp.world][3]}を<br>たおしました` : `ステージ ${g.level} クリア`}</h2>
      ${sp.kind === 'bonus' ? '' : starsHtml(n)}
      ${plus && prev ? '<p><span class="new">星がふえました</span></p>' : ''}
      ${nw ? `<div class="got"><span data-world="${E.spec(next).world}:88:60"></span><span>次のワールドへ行けます<br><b style="font-size:19px">${wName(E.spec(next))}</b></span></div>` : ''}
      <div class="nums"><div><span>スコア</span><b>${fmtN(g.score)}</b></div><div><span>コイン</span><b>+${c}</b></div><div><span>もっている</span><b>${fmtN(save.coin)}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="next">ステージ ${next} へ<small>${E.KINDS[E.spec(next).kind]}</small></button><button type="button" data-a="again">もう一度${sp.kind !== 'bonus' && n < 3 ? '（のこりの星をさがす）' : ''}</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { shut(); begin(E.newLevel(next)); }, again: () => { shut(); again(); }, menu: () => { begin(E.newLevel(next), true); showMenu(false); } });
  }
  const COST = 20;
  async function fail(why) {
    const g = st; busy = true; drag = null; snd('over'); shake = 0.5; chips(26, [SKINS[save.skin][3], '#fff']); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* なくてもよい */ }
    if (g.mode === 'endless') { const rec = g.i > save.endless.best, c = g.coins + Math.floor(g.i / 5); save.endless.plays++; save.endless.best = Math.max(save.endless.best, g.i); save.endless.score = Math.max(save.endless.score, g.score); save.coin += c; save.games.endless = null; persist(); cloudNow(); await sleep(750); busy = false; hud();
      dialog(`<h2>${g.i}階まで<br>落ちました</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : `<p class="sub">さいこう ${save.endless.best}階</p>`}<p class="sub">${WHY[why]}</p><div class="nums"><div><span>スコア</span><b>${fmtN(g.score)}</b></div><div><span>コイン</span><b>+${c}</b></div><div><span>もっている</span><b>${fmtN(save.coin)}</b></div></div><div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">ステージにもどる</button></div>`, { again: () => { shut(); again(); }, menu: () => { shut(); begin(levelGame()); } }); return; }
    save.games.level = null; persist(); await sleep(750); busy = false; const free = !g.ext, pay = save.coin >= COST, can = free || pay, r = Math.round(g.i / g.total * 100);
    dialog(`<h2>${WHY[why]}</h2><p class="sub">ステージ ${g.level}　${r}% まで進みました</p>
      <div class="btns">${can ? `<button type="button" class="main" data-a="more">ここからつづける<small>${free ? '1回は無料' : `コイン ${COST}まい（いま ${fmtN(save.coin)}）`}</small></button>` : ''}<button type="button" class="${can ? '' : 'main'}" data-a="again">はじめから</button><button type="button" data-a="menu">メニュー</button></div>`,
    { more: () => { if (!free) save.coin -= COST; g.ext = 1; E.revive(g); left = turn = 0; shut(); hud(); persist(); }, again: () => { shut(); again(); }, menu: () => { again(); showMenu(false); } });
  }

  // 新しいステージをはじめる
  function begin(game, quiet) {
    st = game; drag = null; keys = {}; busy = false; pops = []; if (!quiet) parts = []; tail = []; went = false; idle = 0; paused = false; saveT = 0; left = turn = 0; shake = squash = bossHit = 0; if (W && R3) build3(); hud(); persist(); if (!quiet) { if (!intro()) toast(st.mode === 'level' ? `ステージ ${st.level}　${E.KINDS[st.sp.kind]}` : 'どこまでも'); }
  }

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。クリアしたときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() {
    if (!cloudRef) return;
    cloudDirty = true;
    if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY);
  }
  function cloudNow() {
    if (!cloudRef || !cloudDirty) return;
    cloudRush = true; // 保存の途中なら、それが終わってすぐにもう1回
    if (cloudBusy) return;
    clearTimeout(cloudTimer); cloudTimer = 0;
    cloudSave();
  }
  async function cloudSave() {
    cloudTimer = 0;
    if (!cloudRef || cloudBusy || !cloudDirty) return;
    cloudBusy = true; cloudDirty = false; cloudRush = false;
    let ok = true;
    try { syncCur(); await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('tower');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/tower') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 100 + Object.keys(x.have || {}).length + ((x.endless && x.endless.best) || 0) * 0.001;
  async function cloudInit(login) {
    try {
      const ref = await openCloud();
      if (!ref) return;
      let timer = 0;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]);
      clearTimeout(timer);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return; // 保存があるか分からないときは、上書きしない
      if (snap.exists) {
        let remote = null;
        try { remote = JSON.parse(snap.data().save); } catch (e) { remote = null; }
        const newer = (remote && (remote.at || 0) > (save.at || 0));
        const ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : (bootFresh || newer))) {
          while (busy || (went && canPlay())) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          begin(resume());
          if (!sheet.hidden) showMenu(true);
          toast('続きを読み込みました');
        }
      }
      cloudRef = ref;
      if (save.at) { cloudDirty = true; cloudSave(); }
      if (login) toast('ログインしました');
    } catch (e) { /* アカウントに保存できないときは、この端末だけで続ける */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cloudNow(); });
  window.addEventListener('pagehide', cloudNow);
  if (window.SiteCloud) window.SiteCloud.onChange((signed) => {
    cloudRef = null;
    if (signed && ready) cloudInit(true);
    if (!sheet.hidden && card.querySelector('[data-a=account]')) showMenu(menuFirst);
  });
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch2) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch2]);
  function accountBtn() {
    const c = window.SiteCloud;
    if (!c) return '';
    return `<button type="button" data-a="account">${c.signedIn() ? 'ログアウト（' + esc(c.name() || 'ログイン中') + '）' : 'Googleでログインして保存'}</button>`;
  }
  async function accountAct() {
    const c = window.SiteCloud;
    try { if (c.signedIn()) { await c.signOut(); toast('ログアウトしました'); } else await c.signIn(); } catch (e) { toast('ログインできませんでした'); }
  }

  // ---------- はじまり ----------
  function resume() { const g = save.games[save.mode]; return g ? E.unpack(g) : save.mode === 'endless' ? E.newEndless(seed()) : E.newLevel(save.level); }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    try { boot3(); } catch (e) { R3 = null; }
    st = resume(); soundLabel(); layout();
    new ResizeObserver(layout).observe($('table'));
    begin(st, true); requestAnimationFrame(frame); if (!R3) { dialog('<h2>3Dの画面を<br>出せませんでした</h2><p>このブラウザでは、3D（WebGL）が使えないようです。ほかのブラウザか、ほかの端末でためしてください。</p>', {}); return; } showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
