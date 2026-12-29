// ぴょんぴょんホッピング：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, $ = (id) => document.getElementById(id), KEY = 'pyonpyon-hopping-v1', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, sound: true, mode: 'climb', best: 0, bestT: {}, told: {}, met: {}, games: { climb: null, time: null }, coin: 0, have: { 0: 1 }, skin: 0, haveL: { 0: 1 }, pen: 0, pace: 1, medal: {}, stats: { plays: 0, lands: 0, justs: 0, chain: 0, berry: 0, coins: 0, wing: 0, hits: 0, rocket: 0, tplays: 0 } });
  let save = fresh(), st = null, busy = false;

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = E.pack(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1;
    for (const k of ['stats', 'games', 'bestT', 'told', 'have', 'haveL', 'medal']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!out.have[out.skin] || !SKINS[out.skin]) out.skin = 0; if (!out.haveL[out.pen] || !STICKS[out.pen]) out.pen = 0;
    if (out.mode !== 'time') out.mode = 'climb';
    for (const k of ['climb', 'time']) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- キャラクター：[名前, ねだん, 形, 体の色, もようの色, 服の色] ----------
  const SKINS = [['うさぎ', 0, 'rabbit', '#fff4f6', '#ffb0c4', '#ff7f9f'], ['かえる', 40, 'frog', '#7ccf55', '#e9f7c8', '#f5a13a'], ['ひよこ', 40, 'chick', '#ffe04a', '#ff9427', '#6cc06a'], ['くま', 60, 'bear', '#c98a52', '#f0cfa0', '#e8574e'], ['ぺんぎん', 60, 'penguin', '#4a5f94', '#ffffff', '#ffb83f'], ['こぶた', 80, 'pig', '#ffb9c9', '#f2839c', '#6aa8e8'], ['はりねずみ', 80, 'hedge', '#ffe6c4', '#8a5a3c', '#5aa9e6'], ['ぱんだ', 100, 'panda', '#ffffff', '#3b3b46', '#4fb58a'], ['いぬ', 100, 'dog', '#f3d3a2', '#a8683a', '#e2566b'], ['さる', 120, 'monkey', '#a56a40', '#f7d2a6', '#ffd23f'], ['こあら', 120, 'koala', '#a9b4c4', '#5b6474', '#f2c23a'], ['ひつじ', 150, 'sheep', '#fffaf0', '#d8b69a', '#8f7fe0'], ['ぞう', 150, 'elephant', '#9db8de', '#c9d9f2', '#f58fa8'], ['ゆきだるま', 180, 'snow', '#ffffff', '#ff8a3c', '#4a7fc8'], ['ロボット', 200, 'robot', '#b9c8d8', '#6f849c', '#f07a5a'], ['おばけ', 250, 'ghost', '#f2edff', '#b9a5f0', '#7a5fc0'], ['うちゅうじん', 300, 'alien', '#8fe0a0', '#4fae6a', '#7f6ae0'], ['きんのうさぎ', 500, 'rabbit', '#ffd23f', '#fff3b0', '#c8315a']];
  // ホッピングのきせかえ：[名前, ねだん, もよう, 色の列]
  const STICKS = [['あか', 0, 'plain', ['#f2505e']], ['あお', 20, 'plain', ['#3f8ff0']], ['みどり', 20, 'plain', ['#45b860']], ['きいろ', 20, 'plain', ['#ffd02e']], ['しろ', 20, 'plain', ['#ffffff']], ['くろ', 20, 'plain', ['#3d3a4e']], ['あかしろ', 50, 'band', ['#f2505e', '#ffffff']], ['みつばち', 50, 'band', ['#ffd02e', '#3d3a4e']], ['そらしま', 50, 'band', ['#ffffff', '#5ab4f5']], ['いちごミルク', 50, 'band', ['#ffb3cb', '#ffffff', '#ff7f9f']], ['まっちゃ', 50, 'band', ['#8fbf5a', '#fff6dc']], ['ゆうやけ', 60, 'grad', ['#ffd45a', '#ff7a5a', '#b04a9a']], ['うみ', 60, 'grad', ['#a5f0e8', '#3fa8e8', '#2a4fb0']], ['ぶどう', 60, 'grad', ['#e0a5f5', '#6a3fb0']], ['わかば', 60, 'grad', ['#f0f58a', '#4fb85a']], ['オーロラ', 100, 'grad', ['#7af0c0', '#6aa8ff', '#d58af5', '#ff9fc0']], ['にじ', 200, 'band', ['#ff5a66', '#ff9f38', '#ffe044', '#5cd068', '#4aa4f5', '#a06ae8']], ['きん', 400, 'grad', ['#fff6c0', '#ffcf38', '#c98a10', '#fff0a0']]];
  const O = (g, x, y, rx, ry, c, a) => { g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, a || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  function animal(g, x, y, r, [k, a, b], look, off) {
    g.save(); g.translate(x, y); g.scale(r, r); if (a === 'rainbow') { const q = g.createLinearGradient(-1, -1, 1, 1); ['#ff7f9f', '#ffc05c', '#fff07a', '#8fe08a', '#7cc6f7', '#c79af5'].forEach((c, i) => q.addColorStop(i / 5, c)); a = q; } if (off) a = b = '#c9cfdd';
    const ink = '#33233f', o = (X, Y, w, h, c, z) => O(g, X, Y, w, h, c, z), lx = look ? Math.cos(look[0]) * 0.07 : 0, ly = look ? Math.sin(look[0]) * 0.05 : 0; let ey = 0.02, ex = 0.34, blush = 1, mouth = 1;
    if (k === 'rabbit') for (const s of [-1, 1]) { o(s * 0.38, -1.12, 0.23, 0.56, a, s * 0.12); o(s * 0.38, -1.08, 0.11, 0.38, off ? a : b, s * 0.12); }
    if (['bear', 'panda', 'koala', 'monkey'].includes(k)) for (const s of [-1, 1]) { const z = k === 'koala' ? 0.44 : 0.33; o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z, z, k === 'panda' ? b : a); if (k !== 'panda') o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z * 0.55, z * 0.55, b); }
    if (k === 'hedge') { g.fillStyle = b; g.beginPath(); for (let i = 0; i <= 30; i++) { const z = Math.PI * 0.8 + i / 30 * Math.PI * 1.4, R = i % 2 ? 1.12 : 1.46; g.lineTo(Math.cos(z) * R, 0.06 + Math.sin(z) * R); } g.fill(); for (const s of [-1, 1]) { o(s * 0.8, -0.5, 0.27, 0.27, a); o(s * 0.8, -0.48, 0.15, 0.15, '#f2a08c'); } }
    if (k === 'elephant') for (const s of [-1, 1]) { o(s * 1, -0.12, 0.52, 0.62, a); o(s * 1, -0.12, 0.33, 0.42, b); }
    if (k === 'frog') for (const s of [-1, 1]) o(s * 0.5, -0.78, 0.33, 0.33, a);
    if (k === 'pig') for (const s of [-1, 1]) { g.fillStyle = b; g.beginPath(); g.moveTo(s * 0.35, -0.85); g.lineTo(s * 0.88, -1.1); g.lineTo(s * 0.86, -0.45); g.fill(); }
    if (k === 'sheep') for (let i = 0; i < 10; i++) o(Math.cos(i * TAU / 10) * 0.86, Math.sin(i * TAU / 10) * 0.82, 0.36, 0.36, a);
    if (k === 'octo') for (let i = -2; i < 3; i++) o(i * 0.38, 0.82, 0.24, 0.3, a);
    if (k === 'turtle') { o(0, 0.1, 1.12, 1, b); for (const s of [-1, 1]) o(s * 0.88, 0.7, 0.28, 0.26, a); }
    if (k === 'robot') { g.fillStyle = b; g.fillRect(-0.06, -1.32, 0.12, 0.4); o(0, -1.34, 0.15, 0.15, '#ff6a7e'); }
    if (k === 'alien') for (const s of [-1, 1]) { g.strokeStyle = a; g.lineWidth = 0.1; g.beginPath(); g.moveTo(s * 0.3, -0.8); g.lineTo(s * 0.55, -1.28); g.stroke(); o(s * 0.55, -1.32, 0.15, 0.15, '#ffe14a'); }
    if (k === 'robot') { g.fillStyle = a; g.beginPath(); g.roundRect ? g.roundRect(-0.94, -0.92, 1.88, 1.84, 0.36) : g.rect(-0.94, -0.92, 1.88, 1.84); g.fill(); } else if (k === 'ghost') { g.fillStyle = a; g.beginPath(); g.arc(0, -0.08, 0.92, Math.PI, 0); g.lineTo(0.92, 0.86); for (let i = 0; i < 4; i++) g.quadraticCurveTo(0.92 - i * 0.46 - 0.12, 1.12, 0.92 - i * 0.46 - 0.23, 0.82), g.lineTo(0.92 - (i + 1) * 0.46, 0.9); g.fill(); } else o(0, 0, k === 'sheep' ? 0.76 : 0.96, k === 'sheep' ? 0.74 : 0.92, k === 'sheep' ? '#f7dcc4' : a);
    if (k === 'berry' && !off) { for (const [X, Y] of [[-0.6, 0.3], [0.6, 0.3], [0, 0.66], [-0.35, 0.62], [0.35, 0.62], [-0.7, -0.15], [0.7, -0.15]]) o(X, Y, 0.05, 0.08, '#ffe08a'); g.fillStyle = b; g.beginPath(); for (let i = 0; i < 11; i++) { const z = i * TAU / 10, R = i % 2 ? 0.26 : 0.62; g.lineTo(Math.cos(z) * R, -0.8 + Math.sin(z) * R * 0.5); } g.fill(); }
    if (k === 'melon' && !off) { g.strokeStyle = b; g.lineWidth = 0.15; for (const s of [-0.72, -0.3, 0.3, 0.72]) { g.beginPath(); g.ellipse(0, 0, Math.abs(s), 0.9, 0, s < 0 ? 2.1 : -1.05, s < 0 ? 4.2 : 1.05); g.stroke(); } }
    if (k === 'dog') for (const s of [-1, 1]) o(s * 0.88, -0.2, 0.25, 0.55, b, s * -0.25);
    if (k === 'penguin') { for (const s of [-1, 1]) o(s * 0.3, 0.02, 0.44, 0.5, b); o(0, 0.35, 0.62, 0.46, b); }
    if (k === 'panda') for (const s of [-1, 1]) o(s * 0.36, 0.02, 0.25, 0.3, b, s * 0.4);
    if (k === 'monkey') { for (const s of [-1, 1]) o(s * 0.28, -0.08, 0.4, 0.42, b); o(0, 0.34, 0.6, 0.42, b); }
    if (k === 'bear') o(0, 0.34, 0.38, 0.28, b);
    if (k === 'hedge') { g.fillStyle = b; g.beginPath(); g.moveTo(-0.86, -0.3); g.quadraticCurveTo(-0.5, -0.52, -0.3, -0.36); g.quadraticCurveTo(-0.14, -0.24, 0, -0.1); g.quadraticCurveTo(0.14, -0.24, 0.3, -0.36); g.quadraticCurveTo(0.5, -0.52, 0.86, -0.3); g.quadraticCurveTo(0.7, -1.02, 0, -1.02); g.quadraticCurveTo(-0.7, -1.02, -0.86, -0.3); g.fill(); ey = 0.06; ex = 0.42; o(lx, 0.34, 0.34, 0.26, '#fff6e8'); }
    if (k === 'frog') { ey = -0.76; ex = 0.5; for (const s of [-1, 1]) o(s * 0.5, -0.78, 0.23, 0.23, '#fff'); }
    if (k === 'snow') { g.fillStyle = off ? a : '#3f5f9f'; g.fillRect(-0.62, -0.95, 1.24, 0.14); g.fillRect(-0.42, -1.42, 0.84, 0.5); }
    if (k === 'alien') for (const s of [-1, 1]) o(s * 0.38 + lx, 0.02 + ly, 0.24, 0.32, '#2a1840', s * -0.35);
    const w = k === 'panda' && !off ? '#fff' : ink; for (const s of [-1, 1]) { if (k !== 'alien') o(s * ex + lx, ey + ly, 0.12, 0.17, w); o(s * ex + lx + 0.04, ey + ly - 0.06, 0.045, 0.06, w === ink ? '#fff' : ink); if (blush && !off) o(s * 0.62, 0.27, 0.14, 0.09, 'rgba(255,110,140,.5)'); }
    if (k === 'chick' || k === 'penguin') { g.fillStyle = k === 'chick' ? b : '#ffa62e'; g.beginPath(); g.moveTo(-0.2 + lx, 0.18); g.lineTo(0.2 + lx, 0.18); g.lineTo(lx, 0.42); g.fill(); mouth = 0; }
    if (k === 'pig') { o(lx, 0.27, 0.27, 0.19, b); for (const s of [-1, 1]) o(s * 0.09 + lx, 0.27, 0.05, 0.08, '#a8405c'); mouth = 0; }
    if (k === 'koala') { o(lx, 0.12, 0.15, 0.24, b); }
    if (k === 'elephant') { g.strokeStyle = b; g.lineCap = 'round'; g.lineWidth = 0.26; g.beginPath(); g.moveTo(lx, 0.2); g.quadraticCurveTo(lx, 0.72, 0.3, 0.74); g.stroke(); mouth = 0; }
    if (k === 'snow') { g.fillStyle = b; g.beginPath(); g.moveTo(-0.05, 0.1); g.lineTo(0.42, 0.24); g.lineTo(-0.05, 0.3); g.fill(); mouth = 0; }
    if (k === 'hedge') { o(lx, 0.22, 0.17, 0.13, ink); o(lx - 0.05, 0.18, 0.05, 0.035, '#fff'); }
    if (['bear', 'dog', 'panda'].includes(k)) o(lx, 0.2, 0.11, 0.08, k === 'panda' && !off ? b : ink);
    if (mouth) { g.strokeStyle = ink; g.lineWidth = 0.08; g.lineCap = 'round'; g.beginPath(); g.arc(lx, k === 'frog' ? 0.05 : 0.3, k === 'frog' ? 0.36 : 0.15, 0.3, Math.PI - 0.3); g.stroke(); }
    g.restore();
  }
  function star(g, x, y, r, c, o) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = r * 0.34; g.stroke(); } g.fillStyle = c; g.fill(); }
  function rr(g, x, y, w, h, r, c) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } }
  function path(g, pts, c, w) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function label(g, m, x, y, z, c, o) { g.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o !== null) { g.strokeStyle = o || '#3a2348'; g.lineWidth = z * 0.28; g.strokeText(m, x, y); } g.fillStyle = c || '#fff'; g.fillText(m, x, y); }

  function crowPic(g, x, y, d, t, k) { k = k || 1; const f = Math.sin(t * 13) * 0.75; g.save(); g.translate(x, y); g.scale(d * k, k); for (const s of [1, 0]) { g.save(); g.translate(-2, -4); g.rotate(s ? f - 0.35 : f + 0.1); g.fillStyle = s ? '#2b2740' : '#4c466e'; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-24, -26, -30, -20); g.quadraticCurveTo(-20, -2, 8, 4); g.fill(); g.restore(); } g.fillStyle = '#35304e'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-30, 4); g.lineTo(-27, 11); g.lineTo(-10, 9); g.fill(); O(g, 0, 3, 17, 12, '#35304e'); O(g, 14, -4, 11, 10.5, '#35304e'); g.fillStyle = '#f5a524'; g.beginPath(); g.moveTo(22, -8); g.lineTo(36, -2); g.lineTo(22, 2); g.fill(); O(g, 17, -7, 4, 4.6, '#fff'); O(g, 18.4, -6.6, 2, 2.5, '#1a1628'); g.restore(); }

  // ---------- 場所ごとの景色：空の上・下・雲の色・画面の地の色 ----------
  const LOOK = [
    { sky: ['#7fd0fa', '#e8fbe4'], cloud: '#ffffff', bg: '#2f7f9a' }, { sky: ['#7cc3a2', '#e3f3c4'], cloud: '#4f9f62', bg: '#2f6b50' }, { sky: ['#3fa4f2', '#c9ecff'], cloud: '#ffffff', bg: '#2a6fae' }, { sky: ['#f98a7a', '#ffe6a8'], cloud: '#ffd9b8', bg: '#a84a4a' },
    { sky: ['#465277', '#93a0ba'], cloud: '#6b7795', bg: '#353f5e' }, { sky: ['#93bdea', '#f3faff'], cloud: '#ffffff', bg: '#3f6fa5' }, { sky: ['#1c2459', '#6165b4'], cloud: '#3f4892', bg: '#1a2050' }, { sky: ['#110d30', '#4a2c82'], cloud: '#3a2468', bg: '#130f35' },
    { sky: ['#a7b8ff', '#fff0f6'], cloud: '#ffffff', bg: '#5f6fc0' }, { sky: ['#0d2447', '#1f6a74'], cloud: '#2a5f80', bg: '#0f2a4a' }, { sky: ['#0b1030', '#2c3a78'], cloud: '#39457f', bg: '#0f1538' }, { sky: ['#ff9fc6', '#fff3cf'], cloud: '#ffffff', bg: '#b84a80' }
  ];
  // 12こ目より先の空の色（engine.js の TINTS と同じならび）
  const TINT = [['#ff9ec4', '#ffe9f2', '#b04a7c'], ['#7fdcf5', '#e9fcff', '#2f8aa8'], ['#9fdc6a', '#f4fbd2', '#4f8a3a'], ['#ffd94a', '#fffbe0', '#a8861c'], ['#a78bea', '#f0e6ff', '#5f489f'], ['#c0304f', '#ffb08a', '#7a2038'], ['#101a4c', '#4a5cb0', '#111a48'], ['#0f8a78', '#a8f0d5', '#0d5f55'], ['#4a1f72', '#c07ad5', '#3a1a5c'], ['#f58a2f', '#ffe7b8', '#a85618']];
  const palOf = (z) => { const q = E.zone(st, z); return q.tint < 0 ? LOOK[q.look] : { sky: TINT[q.tint], cloud: LOOK[q.look].cloud, bg: TINT[q.tint][2] }; };
  let W = 0, H = 0, dpr = 1, Z = 1, OX = 0, OY = 0, stamps = {}, skies = {}, drawnAt = 0, clock = 0, shake = 0;
  const cv = $('board'), ctx = cv.getContext('2d', { alpha: false }), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);   /* 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる） */
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); Z = Math.min(W / E.W, H / E.VIEW); OX = (W - E.W * Z) / 2; OY = (H - E.VIEW * Z) * 0.7; stamps = {}; skies = {};
  }
  // 同じ絵は1回だけ描いて使い回す
  function stamp(key, w, h, f) { let s = stamps[key]; if (!s) { if (Object.keys(stamps).length > 90) stamps = {}; const k = Z * dpr; s = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k); const g = s.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); f(g); s.W = w; s.H = h; stamps[key] = s; } return s; }
  const put = (s, x, y, z) => { z = z || 1; ctx.drawImage(s, x - s.W * z / 2, y - s.H / 2, s.W * z, s.H); };
  const puff = (g, x, y, z, c) => { for (const [a, b, q] of [[-26, 5, 16], [-6, -6, 22], [18, -1, 18], [34, 7, 11], [4, 9, 20]]) O(g, x + a * z, y + b * z, q * z, q * z * 0.8, c); };
  function skyPic(g, w, h, i, L) {
    L = L || LOOK[i]; const q = g.createLinearGradient(0, 0, 0, h), r = E.rng(i * 91 + 3); q.addColorStop(0, L.sky[0]); q.addColorStop(1, L.sky[1]); g.fillStyle = q; g.fillRect(0, 0, w, h); const u = w / 360;
    if (i === 0 || i === 2) { O(g, w * 0.8, h * 0.14, 44 * u, 44 * u, 'rgba(255,255,255,.3)'); O(g, w * 0.8, h * 0.14, 28 * u, 28 * u, '#fffbe0'); } if (i === 3) { O(g, w * 0.5, h * 0.72, 92 * u, 92 * u, 'rgba(255,240,190,.4)'); O(g, w * 0.5, h * 0.72, 62 * u, 62 * u, '#fff0bd'); }
    if (i === 6) { g.save(); g.translate(w * 0.78, h * 0.18); g.rotate(0.5); g.fillStyle = '#fff4c0'; g.beginPath(); g.arc(0, 0, 34 * u, Math.PI * 0.42, Math.PI * 1.58); g.quadraticCurveTo(-24 * u, 0, 34 * u * Math.cos(Math.PI * 0.42), 34 * u * Math.sin(Math.PI * 0.42)); g.fill(); g.restore(); }
    if (i === 7) { for (const [x, y, z, c] of [[0.25, 0.3, 90, 'rgba(210,90,190,.16)'], [0.75, 0.62, 110, 'rgba(90,120,240,.17)'], [0.5, 0.9, 80, 'rgba(255,150,120,.12)']]) for (let k = 4; k; k--) O(g, w * x, h * y, z * u * k / 3, z * u * k / 5, c, -0.4); }
    if (i === 8) ['#ff8f9a', '#ffbf7a', '#fff09a', '#a5e8a0', '#8fc8f8', '#c0a5f5'].forEach((c, k) => { g.globalAlpha = 0.55; g.strokeStyle = c; g.lineWidth = 15 * u; g.beginPath(); g.arc(w * 0.5, h * 0.78, w * 0.62 - k * 15 * u, Math.PI, 0); g.stroke(); g.globalAlpha = 1; });
    if (i === 9) for (const [c, y, a, n] of [['90,240,190', 0.2, 30, 1.2], ['120,170,255', 0.36, 36, 0.9], ['225,120,240', 0.52, 28, 1.5]]) for (let x = 0; x < w; x += 3 * u) { const Y = h * y + Math.sin(x / w * TAU * n) * a * u, l = (90 + 50 * Math.sin(x / w * 23 + y * 9)) * u, f = g.createLinearGradient(0, Y - l, 0, Y + 16 * u); f.addColorStop(0, `rgba(${c},0)`); f.addColorStop(0.85, `rgba(${c},.45)`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x, Y - l, 3.2 * u, l + 16 * u); }
    if (i === 10) { O(g, w * 0.5, h * 0.44, 150 * u, 150 * u, 'rgba(255,248,205,.12)'); O(g, w * 0.5, h * 0.44, 126 * u, 126 * u, '#f3e7b4'); for (const [x, y, z] of [[-50, -40, 24], [44, -58, 15], [30, 34, 30], [-46, 52, 17], [-2, -8, 11], [82, -4, 13], [-88, 6, 12]]) { O(g, w * 0.5 + x * u, h * 0.44 + y * u, z * u, z * 0.9 * u, '#dccb90'); O(g, w * 0.5 + (x + 2) * u, h * 0.44 + (y + 2) * u, z * 0.84 * u, z * 0.74 * u, '#e6d8a2'); } }
    if (i === 11) for (let k = 0; k < 46; k++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6); rr(g, -6 * u, -2 * u, 12 * u, 4 * u, 2 * u, ['#ffffff', '#ffe27a', '#9fe3f0', '#ff7fae', '#b8eb9a'][k % 5]); g.restore(); }
    if (i === 6 || i === 7 || i === 9 || i === 10) for (let k = 0; k < 70; k++) { const z = (0.6 + r() * 1.3) * u; O(g, r() * w, r() * h, z, z, k % 5 ? '#fff' : '#ffe9a0'); }
  }
  const sky = (z) => { const q = E.zone(st, z), i = q.look, key = i + '_' + q.tint; let s = skies[key]; if (!s) { if (Object.keys(skies).length > 2) skies = {}; s = document.createElement('canvas'); s.width = cv.width; s.height = cv.height; skyPic(s.getContext('2d', { alpha: false }), s.width, s.height, i, palOf(z)); skies[key] = s; } return s; };
  // 遠くにうかぶ飾り（場所ごとに3種）
  function decoPic(g, i, k) {
    const L = LOOK[i];
    if (i === 1) { const s = k % 2 ? 1 : -1; for (const [x, y, z, c] of [[0, 10, 42, '#3c8a5a'], [26 * s, -8, 34, '#55a56c'], [-20 * s, -12, 32, '#55a56c'], [6 * s, -24, 26, '#7cc487']]) O(g, x, y, z, z * 0.72, c); if (k === 2) for (const [x, y] of [[-18, 0], [12, 12], [22, -14]]) O(g, x, y, 5, 5, '#f2606a'); }
    else if (i === 9) star(g, 0, 0, 7 + k * 3, k ? '#c8fff0' : '#ffe9a0');
    else if (i === 10) { if (k === 0) { O(g, 0, 0, 22, 22, '#6fa8e8'); O(g, -6, -5, 10, 7, '#8fdca0'); O(g, 8, 7, 8, 5, '#8fdca0'); O(g, 4, -10, 9, 3, '#ffffff'); } else if (k === 1) { path(g, [[-16, 0], [16, 0]], '#c8d0e2', 5); for (const s of [-1, 1]) { rr(g, s * 26 - 12, -9, 24, 18, 3, '#4a7fd0'); path(g, [[s * 26, -8], [s * 26, 8]], '#9fc4f5', 1.6); } O(g, 0, 0, 9, 9, '#f2f5ff'); O(g, 0, 0, 4, 4, '#ffb83f'); } else star(g, 0, 0, 10, '#ffe9a0'); }
    else if (i === 11) { if (k === 0) { path(g, [[0, 10], [0, 58]], '#fff', 5); O(g, 0, 0, 26, 26, '#ff7fae'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); for (let q = 0; q < 40; q++) g.lineTo(Math.cos(q * 0.36) * q * 0.56, Math.sin(q * 0.36) * q * 0.56); g.stroke(); } else if (k === 1) { for (const s of [-1, 1]) { g.fillStyle = '#7ad5e8'; g.beginPath(); g.moveTo(s * 15, 0); g.lineTo(s * 36, -13); g.lineTo(s * 36, 13); g.fill(); } O(g, 0, 0, 20, 17, '#a8ecf7'); path(g, [[-7, -13], [-2, 13]], '#fff', 5); path(g, [[7, -13], [12, 11]], '#fff', 5); } else { for (const [y, c] of [[14, '#c98a52'], [-14, '#c98a52']]) rr(g, -28, y - 6, 56, 13, 6, c); rr(g, -26, -8, 52, 16, 6, '#fff6e2'); O(g, -12, -15, 2, 2, '#fff0c8'); O(g, 10, -13, 2, 2, '#fff0c8'); } }
    else if (i === 6) { if (k) { star(g, 0, 0, 11 + k * 3, '#ffe58a'); } else puff(g, 0, 0, 1.1, 'rgba(120,130,215,.5)'); }
    else if (i === 7) { if (k === 0) { O(g, 0, 0, 27, 27, '#f0a45a'); O(g, -6, -8, 13, 7, '#ffc890'); O(g, 6, 9, 15, 5, '#d5803a'); g.strokeStyle = '#ffe3b0'; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 45, 11, -0.3, -0.25, Math.PI + 0.25); g.stroke(); } else if (k === 1) { O(g, 0, 0, 20, 20, '#7ab8f0'); O(g, -5, -4, 9, 6, '#8fe0a0'); O(g, 8, 7, 7, 5, '#8fe0a0'); } else { O(g, 0, 0, 16, 16, '#d9d3ea'); O(g, -5, -4, 4, 4, '#b5adcc'); O(g, 6, 3, 5, 5, '#b5adcc'); } }
    else { g.globalAlpha = i === 4 ? 0.9 : 0.75; puff(g, 0, 0, 0.9 + k * 0.35, L.cloud); g.globalAlpha = 1; }
  }
  const zoneLook = (z) => E.zone(st, z).look;

  // ---------- 乗れる物の絵（中央が x=0、乗る面が y=0） ----------
  const face = (g, y, z) => { for (const s of [-1, 1]) { O(g, s * 7 * z, y, 1.9 * z, 2.7 * z, '#33233f'); O(g, s * 12 * z, y + 4 * z, 2.6 * z, 1.6 * z, 'rgba(255,110,140,.55)'); } g.strokeStyle = '#33233f'; g.lineWidth = 1.4 * z; g.lineCap = 'round'; g.beginPath(); g.arc(0, y + 2 * z, 3 * z, 0.35, Math.PI - 0.35); g.stroke(); };
  const TAG = { awa: 74, fusen: 78, kinoko: 64, rocket: 100, kasa: 64, kujira: 66, hoshi: 56 };   // はじめての物につける名札の位置
  const MOSS = ['#7cc45a', '#4fa86a', '#ffffff', '#ffc06a', '#8a9a7a', '#ffffff', '#8f9af0', '#d58af5', '#ffb3d5', '#6fe8c0', '#f3e7b4', '#ff8fb8'];   // 丸太の上のかざりは、場所の色に合わせる
  function ridePic(g, k, w, ride, look) {
    const h = w / 2;
    if (k === 'maruta') { rr(g, -h, -1, w, 21, 10, '#7d4f28'); rr(g, -h, -1, w, 17, 9, '#b57b45'); rr(g, -h + 8, 1, w - 22, 4, 2, '#d39c62'); for (const [x, y, l] of [[-h + 14, 9, w * 0.3], [2, 13, w * 0.24]]) path(g, [[x, y], [x + l, y]], '#8f5c31', 1.8); O(g, h - 8, 9.5, 8, 10, '#7d4f28'); O(g, h - 8, 8.5, 7, 9, '#efcf9a'); O(g, h - 8, 8.5, 4, 5.4, '#d3a566'); O(g, h - 8, 8.5, 1.6, 2.2, '#efcf9a'); for (const [x, z] of [[-h + 16, 9], [-h + 28, 7]]) O(g, x, 1, z, 3.4, MOSS[look || 0]); }
    else if (k === 'happa') { for (const [c, o] of [['#3f8a3a', 3], ['#74c454', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-h, 4 + o); g.quadraticCurveTo(-h * 0.4, -8 + o, h * 0.4, 0 + o); g.quadraticCurveTo(h * 0.8, 1 + o, h + 4, -7 + o); g.quadraticCurveTo(h * 0.72, 22 + o, 0, 21 + o); g.quadraticCurveTo(-h * 0.7, 20 + o, -h, 4 + o); g.fill(); } path(g, [[-h - 9, 5], [-h * 0.4, 9], [h * 0.8, 2]], '#d5f0a0', 2.2); for (const x of [-0.4, 0, 0.4]) { path(g, [[x * h, 9], [x * h + 11, 1]], '#a4dc7a', 1.5); path(g, [[x * h, 9], [x * h + 9, 17]], '#a4dc7a', 1.5); } }
    else if (k === 'kinoko') { rr(g, -12, 14, 24, 28, 10, '#e2cba2'); rr(g, -12, 14, 19, 27, 9, '#fbeed2'); face(g, 28, 0.8); for (const [c, o] of [['#c02c44', 2], ['#f2505e', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-h, 17 + o); g.bezierCurveTo(-h, -6 + o, -h * 0.4, -2, 0, -2); g.bezierCurveTo(h * 0.4, -2, h, -6 + o, h, 17 + o); g.quadraticCurveTo(0, 25 + o, -h, 17 + o); g.fill(); } for (const [x, y, z] of [[-14, 8, 5], [6, 5, 6], [20, 12, 4]]) O(g, x, y, z, z * 0.8, '#fff'); }
    else if (k === 'kumo') { for (const [c, o] of [['#bcd3ee', 4], ['#ffffff', 0]]) { for (const [x, y, z] of [[-0.68, 13, 13], [-0.3, 11, 14], [0.12, 11, 14], [0.5, 12, 13], [0.8, 14, 9]]) O(g, x * h, y + o, z * w / 86, z * 0.86, c); rr(g, -h * 0.86, 0 + o, w * 0.86, 16, 8, c); } face(g, 11, 0.8); }
    else if (k === 'fusen') { path(g, [[0, 48], [3, 58], [-2, 68]], '#fff', 1.6); g.fillStyle = '#d9486a'; g.beginPath(); g.moveTo(-5, 51); g.lineTo(5, 51); g.lineTo(0, 44); g.fill(); O(g, 0, 23, h, 25, '#d9486a'); O(g, 0, 21.5, h - 2, 23, '#ff7a94'); O(g, -h * 0.45, 12, 8, 6, '#ffd0da', -0.5); face(g, 24, 1); }
    else if (k === 'kasa') { path(g, [[0, 6], [0, 48]], '#8a5a34', 3.4); g.strokeStyle = '#8a5a34'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.arc(-5, 48, 5, 0, Math.PI); g.stroke(); const n = 4; for (let q = 0; q < n; q++) { const a = -h + q * w / n, b = a + w / n; g.fillStyle = ['#ffd84a', '#ff9a5a'][q % 2]; g.beginPath(); g.moveTo(0, -1); g.quadraticCurveTo(a * 0.8, -1, a, 25); g.quadraticCurveTo((a + b) / 2, 17, b, 25); g.quadraticCurveTo(b * 0.8, -1, 0, -1); g.fill(); } rr(g, -9, -2, 18, 5, 2.5, '#d8703a'); }
    else if (k === 'iwa') { for (const [c, o] of [['#5b6078', 3], ['#8d93ab', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-h, 6 + o); g.lineTo(-h + 8, 0 + o * 0.3); g.lineTo(h - 7, 0 + o * 0.3); g.lineTo(h, 9 + o); g.lineTo(h - 11, 30 + o); g.lineTo(6, 38 + o); g.lineTo(-h + 13, 29 + o); g.closePath(); g.fill(); } path(g, [[-h + 10, 3], [h - 10, 3]], '#c4c9da', 3); path(g, [[-12, 6], [-5, 15], [-12, 24]], '#6a7089', 1.8); face(g, 17, 0.9); }
    else if (k === 'koori') { rr(g, -h, 0, w, 25, 7, '#5fb2dd'); rr(g, -h, 0, w, 21, 7, '#b2e6fb'); rr(g, -h + 4, 2, w - 8, 5, 2.5, '#ffffff'); for (const x of [-0.55, 0.05, 0.5]) path(g, [[x * h, 18], [x * h + 8, 10]], '#eafaff', 2.6); for (const x of [-0.7, -0.2, 0.4, 0.75]) { g.fillStyle = '#8fd3f0'; g.beginPath(); g.moveTo(x * h - 5, 22); g.lineTo(x * h + 5, 22); g.lineTo(x * h, 35); g.fill(); } }
    else if (k === 'tissue') { g.fillStyle = '#d5e4f2'; g.beginPath(); g.moveTo(-14, 5); g.quadraticCurveTo(-19, -11, -8, -8); g.quadraticCurveTo(-2, ride ? -6 : -20, 5, -8); g.quadraticCurveTo(17, -13, 13, 5); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-11, 5); g.quadraticCurveTo(-15, -8, -6, -6); g.quadraticCurveTo(0, ride ? -4 : -16, 6, -5); g.quadraticCurveTo(14, -9, 10, 5); g.fill(); g.fillStyle = '#4a8fd0'; g.beginPath(); g.moveTo(-h, 9); g.lineTo(-h + 9, 0); g.lineTo(h - 9, 0); g.lineTo(h, 9); g.fill(); g.fillStyle = '#83c0f2'; g.beginPath(); g.moveTo(-h + 4, 8); g.lineTo(-h + 11, 1.5); g.lineTo(h - 11, 1.5); g.lineTo(h - 4, 8); g.fill(); O(g, 0, 5, 19, 2.6, '#2f6aa8'); g.fillStyle = '#ffffff'; g.fillRect(-10, 1, 20, 4.4); rr(g, -h, 8, w, 24, 3, '#4a8fd0'); rr(g, -h, 8, w, 20, 3, '#6db2ee'); for (const x of [-0.72, 0.72]) for (let a = 0; a < 5; a++) O(g, x * h + Math.cos(a * TAU / 5) * 3.6, 19 + Math.sin(a * TAU / 5) * 3.6, 2.6, 2.6, '#fff'); face(g, 17, 0.95); }
    else if (k === 'zabuton') { for (const [c, o] of [['#8a3fa0', 4], ['#c06ad5', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-h, 3 + o); g.quadraticCurveTo(0, -4 + o * 0.5, h, 3 + o); g.quadraticCurveTo(h - 7, 12 + o, h, 21 + o); g.quadraticCurveTo(0, 27 + o, -h, 21 + o); g.quadraticCurveTo(-h + 7, 12 + o, -h, 3 + o); g.fill(); } for (const x of [-0.62, 0.62]) for (const [a, b] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) O(g, x * h + a, 12 + b, 2.7, 2.7, '#ffe27a'); for (const s of [-1, 1]) for (const y of [3, 21]) { path(g, [[s * h, y], [s * (h + 6), y + 4]], '#ffd23f', 3); O(g, s * (h + 6), y + 5, 3, 3.4, '#ffd23f'); } face(g, 11, 0.95); }
    else if (k === 'awa') { O(g, 0, 28, h, 29, 'rgba(255,255,255,.28)'); g.strokeStyle = '#ffffff'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(0, 28, h - 1, 28, 0, 0, TAU); g.stroke(); for (const [c, a, b] of [['#ff9fd0', 0.2, 1.2], ['#9fe8ff', 1.4, 2.5], ['#fff09a', 2.8, 3.6]]) { g.strokeStyle = c; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 28, h - 5, 23.5, 0, a, b); g.stroke(); } O(g, -h * 0.45, 13, 7, 5, '#ffffff', -0.6); O(g, -h * 0.66, 23, 2.6, 2.6, '#ffffff'); }
    else if (k === 'hoshi') { for (const [x, y, l, c] of [[8, -2, 34, '#ffe9a0'], [14, 8, 40, '#ffd0e4'], [6, 18, 32, '#c4ecff']]) path(g, [[x, y + 9], [x + l, y + 1]], c, 5); rr(g, -h, -1, w * 0.8, 8, 4, '#f0a81e'); g.save(); g.translate(-7, 15); star(g, 0, 0, 25, '#ffd23f', '#e09a18'); star(g, 0, 0, 25, '#ffdf5a'); g.restore(); rr(g, -h, -1, w, 6, 3, '#fff0a8'); g.save(); g.translate(-7, 0); face(g, 14, 0.9); g.restore(); }
    else if (k === 'kujira') { for (const [c, o] of [['#2f6aa8', 3], ['#5a9fe0', 0]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-h, 20 + o); g.bezierCurveTo(-h, -4 + o * 0.3, -h * 0.6, -1, 0, -1); g.bezierCurveTo(h * 0.55, -1, h * 0.72, 8 + o, h * 0.88, 2 + o); g.quadraticCurveTo(h * 0.8, -12 + o, h * 1.06, -13 + o); g.quadraticCurveTo(h * 1.02, 0 + o, h * 1.2, -3 + o); g.quadraticCurveTo(h * 1.12, 18 + o, h * 0.74, 30 + o); g.quadraticCurveTo(0, 56 + o, -h * 0.7, 40 + o); g.quadraticCurveTo(-h, 34 + o, -h, 20 + o); g.fill(); } g.fillStyle = '#eaf6ff'; g.beginPath(); g.moveTo(-h * 0.97, 27); g.quadraticCurveTo(-h * 0.2, 32, h * 0.5, 32); g.quadraticCurveTo(-h * 0.1, 50, -h * 0.68, 39); g.quadraticCurveTo(-h * 0.95, 35, -h * 0.97, 27); g.fill(); O(g, -h * 0.62, 17, 3.2, 4.4, '#1e2f4a'); O(g, -h * 0.6, 15, 1.2, 1.6, '#fff'); O(g, -h * 0.44, 24, 5, 3, '#ffa9be'); O(g, 0, 0, 7, 2.2, '#2f6aa8'); g.fillStyle = '#2f7ac0'; g.beginPath(); g.moveTo(-4, 26); g.quadraticCurveTo(12, 30, 20, 42); g.quadraticCurveTo(4, 44, -4, 26); g.fill(); }
    else if (k === 'ufo') { O(g, 0, 17, h, 13, '#6a70a8'); O(g, 0, 14, h, 12, '#c4cbea'); O(g, 0, 11, h * 0.74, 8, '#eef1ff'); rr(g, -h * 0.72, -1, h * 1.44, 8, 4, '#ff9fc0'); rr(g, -h * 0.72, -1, h * 1.44, 5, 2.5, '#ffd0e0'); for (const [x, c] of [[-0.74, '#ffe14a'], [-0.38, '#7fe08a'], [0, '#ff7a94'], [0.38, '#7fd0ff'], [0.74, '#ffe14a']]) O(g, x * h, 18 + (1 - x * x) * 5, 3.6, 3.4, c); }
    else if (k === 'donut') { rr(g, -h, 1, w, 24, 12, '#b8783a'); rr(g, -h, 0, w, 21, 10.5, '#eab36a'); g.fillStyle = '#ff8fb8'; g.beginPath(); g.moveTo(-h + 1, 9); g.quadraticCurveTo(-h, -1, -h + 12, -1); g.lineTo(h - 12, -1); g.quadraticCurveTo(h, -1, h - 1, 9); for (let q = 0; q < 6; q++) { const x = h - 1 - q * (w - 2) / 6, x2 = x - (w - 2) / 6; g.quadraticCurveTo((x + x2) / 2, q % 2 ? 11 : 20, x2, 9); } g.fill(); for (const [x, y, c, a] of [[-0.7, 5, '#fff', 0.4], [-0.4, 8, '#ffe27a', -0.5], [-0.1, 4, '#9fe3f0', 0.8], [0.2, 8, '#fff', -0.2], [0.5, 4, '#b8eb9a', 0.5], [0.75, 7, '#ffe27a', -0.7]]) { g.save(); g.translate(x * h, y); g.rotate(a); rr(g, -3.4, -1.1, 6.8, 2.2, 1.1, c); g.restore(); } }
    else if (k === 'fune') { g.fillStyle = '#a8443a'; g.beginPath(); g.moveTo(-h, 0); g.lineTo(h, 0); g.quadraticCurveTo(h * 0.75, 31, 0, 31); g.quadraticCurveTo(-h * 0.75, 31, -h, 0); g.fill(); g.fillStyle = '#f0705c'; g.beginPath(); g.moveTo(-h, 0); g.lineTo(h, 0); g.quadraticCurveTo(h * 0.72, 26, 0, 26); g.quadraticCurveTo(-h * 0.72, 26, -h, 0); g.fill(); rr(g, -h - 3, -2, w + 6, 7, 3.5, '#fff3dc'); for (const x of [-20, 0, 20]) { O(g, x, 14, 5.6, 5.6, '#fff3dc'); O(g, x, 14, 3.8, 3.8, '#8fd6fb'); } }
    else if (k === 'rocket') { if (ride) { O(g, 0, 76, 11, 20, '#ff9a3a'); O(g, 0, 74, 6, 13, '#fff09a'); } for (const s of [-1, 1]) { g.fillStyle = '#d9486a'; g.beginPath(); g.moveTo(s * 13, 34); g.lineTo(s * 28, 62); g.lineTo(s * 12, 57); g.fill(); } rr(g, -17, 4, 34, 58, 15, '#aab6cc'); rr(g, -17, 4, 28, 58, 14, '#f4f7ff'); O(g, 0, 27, 8.5, 8.5, '#d9486a'); O(g, 0, 27, 6, 6, '#8fe0ff'); rr(g, -12, 58, 24, 7, 3, '#7a869e'); rr(g, -h, -1, w, 9, 4.5, '#b83a58'); rr(g, -h, -1, w, 6, 3, '#f2607c'); }
  }
  const SHOW = Object.fromEntries(Object.entries(E.RIDES).map(([k, v]) => [k, v[2]]));
  function island(g, x, y, w) { const h = w / 2; g.fillStyle = '#7a5232'; g.beginPath(); g.moveTo(x - h, y + 6); g.quadraticCurveTo(x - h * 0.5, y + 46, x, y + 62); g.quadraticCurveTo(x + h * 0.5, y + 46, x + h, y + 6); g.fill(); rr(g, x - h, y, w, 18, 9, '#4f9a44'); rr(g, x - h, y, w, 12, 6, '#8bd86a'); for (let q = 0; q < 5; q++) O(g, x - h * 0.7 + q * h * 0.34, y + 27 + (q % 2) * 9, 5, 3.6, '#96694a'); }
  function ground(g, y, x0, x1) {
    // y は地面の高さ（画面の座標）
    g.fillStyle = '#b5e6a8'; for (const [x, a, b] of [[60, 120, 74], [300, 150, 96]]) { g.beginPath(); g.ellipse(x, y + 10, a, b, 0, Math.PI, 0); g.fill(); } g.fillStyle = '#93d684'; for (const [x, a, b] of [[190, 130, 52], [-10, 110, 48], [380, 100, 44]]) { g.beginPath(); g.ellipse(x, y + 10, a, b, 0, Math.PI, 0); g.fill(); }
    for (const [x, z] of [[34, 1], [322, 1.15], [282, 0.8]]) { rr(g, x - 4 * z, y - 26 * z, 8 * z, 30 * z, 3, '#8f6238'); O(g, x, y - 42 * z, 22 * z, 24 * z, '#4fa548'); O(g, x - 5 * z, y - 49 * z, 13 * z, 13 * z, '#7cc95e'); }
    g.fillStyle = '#5aa546'; g.fillRect(x0, y, x1 - x0, 400); g.fillStyle = '#83d166'; g.fillRect(x0, y, x1 - x0, 15); for (let q = 0, x = x0; x < x1; x += 13, q++) { g.beginPath(); g.fillStyle = '#83d166'; g.moveTo(x, y + 14); g.lineTo(x + 6, y + 22 + (q % 3) * 3); g.lineTo(x + 12, y + 14); g.fill(); }
    for (let q = 0; q < 9; q++) { const x = 18 + q * 41 + (q % 3) * 6, Y = y + 28 + (q * 37) % 40; for (let a = 0; a < 5; a++) O(g, x + Math.cos(a * TAU / 5) * 3, Y + Math.sin(a * TAU / 5) * 3, 2.3, 2.3, ['#fff', '#ffb3cf', '#fff07a'][q % 3]); O(g, x, Y, 1.7, 1.7, '#f5a524'); }
  }

  // ---------- 取る物・じゃまをする物 ----------
  function itemPic(g, k, r) {
    const o = (x, y, a, b, c, t) => O(g, x * r, y * r, a * r, b * r, c, t);
    if (k === 'coin') { o(0, 0.06, 1, 1, '#c98410'); o(0, 0, 0.96, 0.94, '#ffcf38'); o(0, 0, 0.7, 0.7, '#f5b01e'); star(g, 0, 0, r * 0.46, '#fff3b0'); o(-0.44, -0.5, 0.2, 0.12, '#fff', -0.7); }
    else if (k === 'berry') { g.fillStyle = '#c2273c'; const b = (z) => { g.beginPath(); g.moveTo(0, 1.05 * r * z); g.bezierCurveTo(-0.9 * r * z, 0.5 * r, -1.05 * r * z, -0.55 * r, -0.45 * r, -0.6 * r * z); g.quadraticCurveTo(0, -0.72 * r, 0.45 * r, -0.6 * r * z); g.bezierCurveTo(1.05 * r * z, -0.55 * r, 0.9 * r * z, 0.5 * r, 0, 1.05 * r * z); g.fill(); }; b(1.08); g.fillStyle = '#ff4a5e'; b(0.97); for (const [x, y] of [[-0.42, -0.12], [0, -0.2], [0.42, -0.12], [-0.22, 0.24], [0.22, 0.24], [0, 0.6]]) o(x, y, 0.06, 0.1, '#ffe08a'); g.fillStyle = '#5cb544'; g.beginPath(); for (let i = 0; i < 11; i++) { const z = i * TAU / 10, R = i % 2 ? 0.26 : 0.68; g.lineTo(Math.cos(z) * R * r, (-0.64 + Math.sin(z) * R * 0.46) * r); } g.fill(); path(g, [[0, -0.7 * r], [0.08 * r, -1.05 * r]], '#5cb544', r * 0.14); o(-0.5, -0.3, 0.12, 0.2, '#ffc0c8', 0.4); }
    else { for (const s of [-1, 1]) for (const [a, y, l] of [[0.5, -0.24, 1.25], [0.15, 0.06, 1.05], [-0.25, 0.34, 0.75]]) { g.save(); g.translate(s * 0.1 * r, y * r); g.scale(s, 1); g.rotate(-a); o(l * 0.5, 0, l * 0.58, 0.24, '#9fc4ea'); o(l * 0.5, -0.03, l * 0.54, 0.19, '#fff'); g.restore(); } g.strokeStyle = '#ffd23f'; g.lineWidth = r * 0.16; g.beginPath(); g.ellipse(0, -0.86 * r, r * 0.42, r * 0.15, 0, 0, TAU); g.stroke(); }
  }
  function foePic(g, k, t, z) {
    if (k === 'toge') { g.save(); g.rotate(t * 1.6); g.fillStyle = '#5a2f78'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, q = i % 2 ? 11 : 19; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); O(g, 0, 0, 12, 12, '#8a56b0'); O(g, -4, -5, 4, 3, '#c79ae0'); for (const s of [-1, 1]) { O(g, s * 4, 1, 2.6, 3, '#fff'); O(g, s * 3.6, 1.6, 1.4, 1.8, '#22142e'); path(g, [[s * 7.5, -4.5], [s * 2, -2.4]], '#22142e', 1.6); } }
    else if (k === 'inseki') { for (const [d, r, c] of [[30, 6, 'rgba(255,150,60,.35)'], [20, 10, 'rgba(255,160,60,.55)'], [10, 14, 'rgba(255,190,80,.8)']]) O(g, -d * 0.33, -d, r, r * 1.2, c); O(g, 0, 0, 16, 15, '#6a4a48'); O(g, -2, -2, 13, 12, '#93695f'); O(g, 4, 4, 4, 3.4, '#6a4a48'); O(g, -6, -5, 3.4, 3, '#6a4a48'); O(g, -5, 5, 2.4, 2, '#6a4a48'); }
    else { const c = z ? '#4a4a72' : '#6a6f94'; if (z === 2) { g.globalAlpha = 0.95; path(g, [[0, 12], [-9, 60], [8, 76], [-7, 130], [9, 146], [0, 210]], '#fff7b0', 9); path(g, [[0, 12], [-9, 60], [8, 76], [-7, 130], [9, 146], [0, 210]], '#ffd23f', 4.5); g.globalAlpha = 1; } else if (z === 1 && Math.sin(t * 26) > 0) path(g, [[0, 16], [-5, 28], [5, 31], [0, 44]], '#ffe14a', 3.4); for (const [x, y, r] of [[-20, 5, 12], [-5, -5, 17], [13, -1, 14], [25, 7, 9], [3, 8, 15]]) O(g, x, y, r, r * 0.8, c); for (const s of [-1, 1]) { O(g, s * 7, 2, 2.6, 3.4, '#fff'); O(g, s * 7, 2.8, 1.5, 2, '#1a1628'); path(g, [[s * 12, -5], [s * 4, -2]], '#1a1628', 1.8); } }
  }

  // ---------- キャラクターとホッピング（y は先っぽ） ----------
  function stickPic(g, i, y0, y1) {
    const [, , p, c] = STICKS[i], h = y1 - y0; rr(g, -4.5, y0 - 1, 9, h + 2, 4, i === 4 ? '#8fa3b8' : '#33304a'); g.save(); rr(g, -3.2, y0, 6.4, h, 3); g.clip(); if (p === 'grad') { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((a, k) => q.addColorStop(k / (c.length - 1), a)); g.fillStyle = q; g.fillRect(-4, y0, 8, h); } else if (p === 'band') for (let y = y0, k = 0; y < y1; y += 4.4, k++) { g.fillStyle = c[k % c.length]; g.fillRect(-4, y, 8, 4.6); } else { g.fillStyle = c[0]; g.fillRect(-4, y0, 8, h); } g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-2.2, y0, 1.6, h); g.restore();
  }
  function chara(g, x, y, i, pen, o) {
    const s = SKINS[i], c = o.c || 0, sq = c * 9 - (o.up || 0) * 3, bar = (Y, w) => { rr(g, -w / 2 - 1, Y - 3.2, w + 2, 6.6, 3.3, '#33304a'); rr(g, -w / 2, Y - 2.2, w, 4.6, 2.3, STICKS[pen][3][0]); }; g.save(); g.translate(x, y); if (o.a) g.rotate(o.a);
    // ばね
    const top = -17 + sq, n = 4; O(g, 0, -1.5, 4.6, 2.6, '#33304a'); g.strokeStyle = '#5b6478'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); for (let q = 0; q <= n * 2; q++) g.lineTo(q % 2 ? 5 : -5, -3 + (top + 3) * q / (n * 2)); g.stroke(); g.strokeStyle = '#d5dcea'; g.lineWidth = 1.2; g.stroke();
    g.translate(0, sq); stickPic(g, pen, -52, -15); bar(-17, 24); for (const q of [-1, 1]) O(g, q * 8, -20.5, 5.6, 4, s[2] === 'chick' || s[2] === 'penguin' ? '#ff9427' : s[4]);
    if (s[2] === 'hedge') { g.fillStyle = s[4]; g.beginPath(); for (let q = 0; q < 30; q++) { const a = q / 30 * TAU, R = q % 2 ? 14 : 19; g.lineTo(Math.cos(a) * R, -31 + Math.sin(a) * R * 0.9); } g.fill(); } rr(g, -10.5, -42, 21, 22, 9, s[5]); path(g, [[-5, -27], [5, -27]], 'rgba(255,255,255,.55)', 2); stickPic(g, pen, -40, -17); bar(-37, 25);
    for (const q of [-1, 1]) { path(g, [[q * 9, -33], [q * 15, -30], [q * 12, -37]], s[4], 6.6); path(g, [[q * 9, -33], [q * 15, -30], [q * 12, -37]], s[3], 4.6); }
    animal(g, 0, -53 + c * 2, 14, [s[2], s[3], s[4]], o.d ? [o.d > 0 ? 0 : Math.PI] : null); if (o.stun) for (let q = 0; q < 3; q++) star(g, Math.cos(o.t * 6 + q * 2.1) * 17, -72 + Math.sin(o.t * 6 + q * 2.1) * 4, 4.4, '#ffe14a', '#8a6410'); g.restore();
  }

  // ---------- 画面を描く ----------
  const hash = (n) => { let t = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  let camNow = 0, lean = 0, bounce = {}, trail = [];
  const Y = (h) => E.VIEW - (h - camNow);
  function render(dt) {
    const p = st.p; camNow = st.cam; const x0 = -OX / Z, x1 = E.W + OX / Z, y0 = -OY / Z, y1 = (H - OY) / Z, mid = camNow + 320, zn = E.zoneOf(mid), into = (mid - zn * E.ZONE) / 320;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; const a = zoneLook(zn); if (into < 1 && zn) { ctx.drawImage(sky(zn - 1), 0, 0); ctx.globalAlpha = Math.max(0, into); ctx.drawImage(sky(zn), 0, 0); ctx.globalAlpha = 1; } else ctx.drawImage(sky(zn), 0, 0);
    const sx = shake > 0 && !calm ? Math.sin(clock * 70) * shake * 5 : 0; ctx.setTransform(dpr * Z, 0, 0, dpr * Z, (OX + sx) * dpr, OY * dpr);
    // 遠くの飾り。カメラより、ゆっくり動く。乗れる物とまぎれないように、うすく描く
    const dc = camNow * 0.4, k0 = Math.floor((dc - 80) / 150); for (let k = k0; k < k0 + 6 + (y1 - y0 > 700 ? 2 : 0); k++) { if (k < 2) continue; const y = E.VIEW - (k * 150 + hash(k) * 70 - dc), look = zoneLook(E.zoneOf(Math.max(0, camNow + E.VIEW - y))), kind = Math.floor(hash(k + 500) * 3), side = look === 1 ? (k % 2 ? x0 + 8 : x1 - 8) : x0 + hash(k + 900) * (x1 - x0); ctx.globalAlpha = look === 1 ? 0.75 : 0.42; put(stamp('d' + look + kind, 150, 130, (g) => decoPic(g, look, kind)), side, y); } ctx.globalAlpha = 1;
    if (st.start === 0 && camNow < 520) ground(ctx, Y(0), x0, x1);
    // 高さの目もり
    for (let m = Math.ceil(camNow / 500) * 50; m * 10 < camNow + 700; m += 50) if (m > 0) { const y = Y(m * 10); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x0, y, 26 - x0, 2); put(stamp('m' + m, 70, 24, (g) => label(g, m + 'm', 0, 0, 13, '#fff', 'rgba(40,40,80,.55)')), 32, y - 11); }
    const best = st.mode === 'climb' ? save.best * 10 : maxT() * 10 + st.base; if (best > st.base + 200 && best > camNow - 20 && best < camNow + 720) { const y = Y(best); ctx.fillStyle = '#ffe14a'; for (let x = x0; x < x1; x += 18) ctx.fillRect(x, y - 1.5, 10, 3); put(stamp('best', 130, 26, (g) => label(g, 'さいこう記録', 0, 0, 14, '#ffe14a')), 302, y - 13); }
    // 乗れる物
    // この場所で新しく出た物のうち、いちばん近い1つにだけ、名札をつける
    const zt = E.zoneAt(st, st.high), nk = zt.fresh ? zt.rides[0] : ''; let tag = null; if (nk && !(save.met[nk] > 1)) for (const o of st.objs) if (o.k === nk && o.y > p.y - 60 && (!tag || o.y < tag.y)) tag = o;
    for (const o of st.objs) { const y = Y(o.y); if (y < y0 - 90 || y > y1 + 20 || o.k === 'jimen') continue; if (o.k === 'shima') { island(ctx, o.x, y, o.w); continue; }
      const q = bounce[o.id] || 0, dip = Math.sin(q * 9) * q * 8, B = SHOW[o.k], on = o.ride > 0 && (o.k === 'tissue' || (o.k === 'rocket' && o.ride > 0.35)); let dx = 0; if ((o.k === 'awa' && o.ride) || (o.k === 'kujira' && o.ride > 0.9) || (o.k === 'rocket' && o.ride && o.ride < 0.5) || (o.k === 'fusen' && o.ride > 2)) dx = Math.sin(clock * 60) * 1.4;
      if (o.k === 'happa' || o.k === 'kasa' || o.k === 'ufo') { ctx.save(); ctx.translate(o.x, y + dip); ctx.rotate(o.k === 'happa' ? Math.cos(o.t * 1.15 + o.ph) * 0.12 : o.k === 'kasa' ? Math.cos(o.t * 1.7 + o.ph) * 0.13 : Math.cos(o.t * 2 + o.ph) * 0.07); put(stamp('r' + o.k, B + 34, 200, (g) => ridePic(g, o.k, B)), 0, 0, o.w / B); ctx.restore(); } else if (o.k === 'hoshi' && o.vx > 0) { ctx.save(); ctx.translate(o.x, y + dip); ctx.scale(-1, 1); put(stamp('rhoshi', B + 34, 200, (g) => ridePic(g, o.k, B)), 0, 0, o.w / B); ctx.restore(); } else put(stamp('r' + o.k + (on ? 1 : 0) + (o.k === 'maruta' ? a : ''), B + 34, 200, (g) => ridePic(g, o.k, B, on, a)), o.x + dx, y + dip, o.w / B);
      if (o.k === 'fune') for (const s of [-1, 1]) { const l = 15 * Math.abs(Math.sin(clock * 24 + s)); path(ctx, [[o.x + s * (o.w / 2 + 2), y + 3], [o.x + s * (o.w / 2 + 2), y - 9]], '#7a4a34', 2.6); path(ctx, [[o.x + s * (o.w / 2 + 2) - l, y - 10], [o.x + s * (o.w / 2 + 2) + l, y - 10]], 'rgba(255,255,255,.9)', 3); }
      ctx.globalAlpha = 1; if (o === tag) { const q0 = E.RIDES[o.k]; put(stamp('tag' + o.k, 150, 50, (g) => { label(g, q0[0], 0, -8, 14, '#fff'); label(g, q0[4], 0, 9, 12.5, '#ffe14a'); }), E.clamp(o.x, 58, 302), y + (TAG[o.k] || 48)); }
      if (q) { const n = q - dt; if (n > 0) bounce[o.id] = n; else delete bounce[o.id]; } }
    for (const i of st.items) { const y = Y(i.y); if (y < y0 - 30 || y > y1 + 30) continue; const f = Math.sin(clock * 3 + i.x) * 2.5; if (i.k === 'coin') put(stamp('coin', 30, 30, (g) => itemPic(g, 'coin', 10)), i.x, y + f, 0.35 + 0.65 * Math.abs(Math.cos(clock * 2.6 + i.x))); else { O(ctx, i.x, y + f, 23 + Math.sin(clock * 4) * 1.5, 23 + Math.sin(clock * 4) * 1.5, 'rgba(255,255,255,.42)'); put(stamp(i.k, 60, 54, (g) => itemPic(g, i.k, 15)), i.x, y + f); } }
    for (const f of st.foes) { const y = Y(f.y); if (f.k === 'karasu') { if (f.x < 0 || f.x > E.W) O(ctx, f.x < 0 ? 12 : 348, y, 9, 9, '#ff5d6e'); crowPic(ctx, f.x, y, f.d, f.t || 0, 0.92); } else { ctx.save(); ctx.translate(f.x, y); if (f.k === 'inseki') ctx.scale(f.d, 1); foePic(ctx, f.k, f.t || 0, f.z); ctx.restore(); if (y < y0 + 4 && f.k !== 'kaminari') { ctx.fillStyle = '#ff5d6e'; ctx.beginPath(); ctx.moveTo(f.x - 9, y0 + 8); ctx.lineTo(f.x + 9, y0 + 8); ctx.lineTo(f.x, y0 + 22); ctx.fill(); } } }
    // とどく高さの目じるし
    if (p.on && p.charge > 0) { const v = E.lerp(300, E.topV(st), p.charge) * (p.boost ? 1.22 : 1), g = 900 * (E.foesAt(st, p.y).includes('karui') ? 0.72 : 1), ty = Math.max(y0 + 26, Y(p.y + v * v / 2 / g)); ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let y = Y(p.y) - 84; y > ty + 12; y -= 15) { ctx.beginPath(); ctx.arc(p.x, y, 2.4, 0, TAU); ctx.fill(); } const c = p.charge >= 1 ? '#ffe14a' : '#fff'; path(ctx, [[p.x - 13, ty + 9], [p.x, ty], [p.x + 13, ty + 9]], '#3a2348', 8); path(ctx, [[p.x - 13, ty + 9], [p.x, ty], [p.x + 13, ty + 9]], c, 4.4); }
    // キャラクター
    const py = Y(p.y), far = p.on ? 0 : E.clamp((p.want - p.x) * 0.012, -0.32, 0.32); lean += (far - lean) * Math.min(1, dt * 12); if (p.warp > 0 || p.boost || p.vy > 720) { trail.push([p.x, p.y, 0]); } for (let i = trail.length - 1; i >= 0; i--) { const q = trail[i]; q[2] += dt; if (q[2] > 0.45) { trail.splice(i, 1); continue; } O(ctx, q[0], Y(q[1]) - 24, 11 * (1 - q[2] * 2), 11 * (1 - q[2] * 2), p.warp > 0 ? ['#ff8fa8', '#ffe14a', '#8fe0ff'][i % 3] : 'rgba(255,240,150,.5)'); }
    if (live(st) || p.y > st.cam - 45) { if (p.warp > 0) { ctx.save(); ctx.translate(p.x, py - 40); ctx.scale(1.4, 1.4); itemPic(ctx, 'wing', 20); ctx.restore(); } if (st.guard > 0) { ctx.strokeStyle = 'rgba(140,230,255,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, py - 36, 31, 41, 0, 0, TAU); ctx.stroke(); } if (!(p.safe > 0 && Math.sin(clock * 34) > 0.35)) chara(ctx, p.x, py, save.skin, save.pen, { c: p.charge, up: p.on ? 0 : p.vy > 0 ? 1 : 0.3, a: p.stun > 0 ? Math.sin(clock * 18) * 0.4 : lean, d: Math.abs(p.want - p.x) > 3 ? p.dir : 0, t: clock, stun: p.stun > 0 }); if (p.charge > 0) { rr(ctx, p.x - 23, py + 7, 46, 9, 4.5, '#3a2348'); rr(ctx, p.x - 21, py + 9, 42 * p.charge, 5, 2.5, p.charge >= 1 ? '#ffe14a' : '#7fe08a'); } if (p.boost && p.on) star(ctx, p.x + 24, py - 66, 8, '#ffe14a', '#8a6410'); }
    weather(zn, x0, x1, y0, y1);
    for (const q of parts) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - q.t / q.max); ctx.translate(q.x, q.y); ctx.rotate(q.r + q.t * 5); ctx.fillStyle = q.c; ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore(); } ctx.globalAlpha = 1;
    for (const q of pops) { ctx.globalAlpha = Math.min(1, (1 - q.t) * 3); const wd = Math.min(175, q.s.length * 8.5 * q.k + 8); label(ctx, q.s, E.clamp(q.x, wd, 360 - wd), Math.max(y0 + 30, q.y - q.t * 30), 17 * q.k * Math.min(1, 0.6 + q.t * 5), q.c || '#fff'); } ctx.globalAlpha = 1;
    let ix = 20; for (const [k, n] of [['wing', st.wing], ['guard', st.guard]]) if (n) { if (k === 'wing') put(stamp('wing', 60, 54, (g) => itemPic(g, 'wing', 15)), ix, y0 + 26, 0.8); else { O(ctx, ix, y0 + 26, 12, 12, 'rgba(140,230,255,.45)'); ctx.strokeStyle = '#8fe6ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ix, y0 + 26, 12, 0, TAU); ctx.stroke(); } label(ctx, '×' + n, ix + 27, y0 + 28, 15); ix += 66; }
    if (sheet.hidden && live(st)) { if (paused) { ctx.fillStyle = 'rgba(30,24,60,.55)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); label(ctx, 'ひとやすみ中', 180, 270, 26); label(ctx, 'さわると、つづきから遊べます', 180, 306, 16); } else hint(); }
  }
  function weather(zn, x0, x1, y0, y1) {
    const look = zoneLook(zn), w = x1 - x0, h = y1 - y0; if (look === 4 && !calm) { ctx.strokeStyle = 'rgba(210,225,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k < 26; k++) { const x = x0 + (hash(k) * w + clock * 40) % w, y = y0 + (hash(k + 40) * h + clock * 620) % h; ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 15); } ctx.stroke(); } else if (look === 5) { ctx.fillStyle = '#fff'; ctx.beginPath(); for (let k = 0; k < 26; k++) { const x = x0 + (hash(k) * w + Math.sin(clock + k) * 14 + w) % w, y = y0 + (hash(k + 40) * h + clock * (34 + (k % 4) * 9) + camNow * 0.7) % h, r = 1.6 + (k % 3); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); }
    const v = E.windAt(st), s = E.windSoon(st); if (v) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < 12; k++) { const x = x0 + ((hash(k + 7) * w + clock * v * 6) % w + w) % w, y = y0 + hash(k + 70) * h; ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(v) * 34, y); } ctx.stroke(); } if (s && Math.sin(clock * 14) > -0.3) for (let q = 0; q < 3; q++) { const x = 180 + s * (q * 26 - 26), y = y0 + 74; path(ctx, [[x - s * 7, y - 11], [x + s * 5, y], [x - s * 7, y + 11]], '#3a2348', 10); path(ctx, [[x - s * 7, y - 11], [x + s * 5, y], [x - s * 7, y + 11]], '#ffe14a', 5.4); }
  }
  // はじめて遊ぶときの、その場の案内
  function hint() { if (st.p.on && st.p.need > 0.7) { const y = Math.max(60, Y(st.p.y) - 116); label(ctx, 'いちど指をはなします', 180, y, 17); label(ctx, 'もういちど長おしすると、とべます', 180, y + 25, 14, '#ffe9a0'); return; } if (save.stats.lands + st.lands > 5 || st.t > 60) return; const p = st.p, m = p.on ? (p.charge > 0 ? ['いきおいがたまったら、はなします', '矢印のところまで、とべます'] : ['画面を長おしして、はなすとジャンプ', '長くおすほど、高くとべます']) : ['空中では、指を左右になぞって動きます', '落ちてくる物の上に乗りましょう']; const y = Math.min(500, Y(p.y) + 52); label(ctx, m[0], 180, y, 17); label(ctx, m[1], 180, y + 25, 14, '#ffe9a0'); }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); };
    const arp = (f, m, g, d, v) => m.forEach((a, i) => tone(f * a, f * a * 1.01, d, i * g, 'triangle', v)), up = Math.pow(2, Math.min(12, n || 0) / 12);
    if (kind === 'jump') tone(230 + n * 130, 520 + n * 380, 0.2, 0, 'sine', 0.13); else if (kind === 'land') tone(240, 130, 0.09, 0, 'triangle', 0.1); else if (kind === 'just') { tone(660 * up, 670 * up, 0.12, 0, 'triangle', 0.13); tone(990 * up, 1000 * up, 0.14, 0.06, 'sine', 0.09); } else if (kind === 'spring') tone(300, 980, 0.26, 0, 'sine', 0.14); else if (kind === 'full') tone(1180, 1180, 0.05, 0, 'square', 0.03); else if (kind === 'coin') { tone(988, 988, 0.07, 0, 'triangle', 0.1); tone(1319, 1319, 0.14, 0.06, 'triangle', 0.1); }
    else if (kind === 'berry') arp(523, [1, 1.26, 1.5, 2, 2.52], 0.07, 0.18, 0.13); else if (kind === 'wing') arp(784, [1, 1.26, 1.5, 2], 0.09, 0.22, 0.11); else if (kind === 'hit') { tone(210, 80, 0.28, 0, 'sawtooth', 0.09); tone(150, 60, 0.26, 0.05, 'square', 0.05); } else if (kind === 'zap') { tone(1500, 90, 0.2, 0, 'sawtooth', 0.07); tone(90, 40, 0.3, 0.04, 'square', 0.05); } else if (kind === 'miss') tone(200, 90, 0.12, 0, 'sine', 0.09); else if (kind === 'crow') { tone(520, 380, 0.13, 0, 'sawtooth', 0.05); tone(500, 360, 0.16, 0.18, 'sawtooth', 0.05); } else if (kind === 'wind') tone(320, 180, 0.6, 0, 'sine', 0.05); else if (kind === 'tick') tone(880, 880, 0.07, 0, 'square', 0.04);
    else if (kind === 'tool') { tone(620, 940, 0.12, 0, 'triangle', 0.13); tone(940, 1240, 0.12, 0.08, 'triangle', 0.1); } else if (kind === 'rocket') tone(110, 420, 0.9, 0, 'sawtooth', 0.05); else if (kind === 'over') arp(392, [1, 0.8, 0.63], 0.15, 0.22, 0.14); else if (kind === 'win') arp(523, [1, 1.26, 1.5, 2, 2.52], 0.11, 0.25, 0.15);
  }

  // ---------- 横になぞったとき、ブラウザの「前のページに戻る」が動かないようにする ----------
  // 1. 遊んでいる間は、指をふれた時のブラウザの動きを止める（iPhone の、画面の端からなぞって戻る操作）
  document.addEventListener('touchstart', (e) => { if (canPlay() && e.cancelable && !e.target.closest('button,a')) e.preventDefault(); }, { passive: false });
  // 2. それでも戻ったとき（Android の戻る操作など）は、1回目はページを出ずに、ゲームを止めるだけにする。続けてもう1回で、ほんとうに戻る
  let held = !!(history.state && history.state.hop);
  function holdBack() { if (held) return; try { history.pushState({ hop: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (canPlay()) { letGo(); paused = true; persist(); } else if (!sheet.hidden) history.back(); });

  // ---------- 操作：長おしで力をためて、はなすとジャンプ。空中では、左右になぞって動く ----------
  const PACES = [['ゆっくり', 0.8], ['ふつう', 1], ['はやい', 1.2]], SWIPE = 1.35;
  let drag = null, idle = 0, paused = false, pops = [], parts = [], inp = { hold: false, dx: 0, tap: false }, block = false, went = false;
  const keys = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  const atX = (e) => (e.clientX - cv.getBoundingClientRect().left - OX) / Z;
  const letGo = () => { drag = null; inp = { hold: false, dx: 0, tap: false }; for (const k of Object.keys(keys)) keys[k] = false; };
  function press(e) { if (!canPlay() || drag) return; holdBack(); idle = 0; went = true; if (paused) { paused = false; return; } drag = { id: e.pointerId, x: atX(e), x0: atX(e), t: performance.now() }; inp.hold = true; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } }
  // 画面の外がわの細いふちからでも、操作できる
  document.addEventListener('pointerdown', (e) => { const b = cv.getBoundingClientRect(); if (e.target === cv || (e.clientY > b.top && e.clientY < b.bottom && !e.target.closest('button,a'))) press(e); });
  cv.addEventListener('pointermove', (e) => { if (!canPlay() || paused) return; if (drag && drag.id === e.pointerId) { const x = atX(e); inp.dx += (x - drag.x) * (e.pointerType === 'mouse' ? 1 : SWIPE); drag.x = x; idle = 0; } else if (!drag && e.pointerType === 'mouse') { inp.dx += atX(e) - st.p.want; idle = 0; } });
  const up = (e) => { if (!drag || drag.id !== e.pointerId) return; if (e.type === 'pointerup' && performance.now() - drag.t < 200 && Math.abs(drag.x - drag.x0) < 10) inp.tap = true; drag = null; inp.hold = false; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  // キーボード：スペースで力をためる、左右の矢印で動く
  document.addEventListener('keydown', (e) => { if (!canPlay() || !['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code) || (e.target.closest && e.target.closest('button'))) return; e.preventDefault(); idle = 0; paused = false; keys[e.code] = true; if (e.code === 'Space') { if (!e.repeat) { inp.hold = true; inp.tap = !st.p.on; } } });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') inp.hold = false; });

  const say = (s, x, y, k, c) => { for (const q of pops) if (q.t < 0.8 && Math.abs(q.x - x) < 90 && Math.abs(q.y - y) < 40) y = Math.min(y, q.y - 24); pops.push({ s, x, y, k: k || 1, c, t: 0 }); if (pops.length > 9) pops.shift(); };
  function chips(x, y, n, col) { for (let i = 0; i < (calm ? 3 : n); i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, t: 0, max: 0.4 + Math.random() * 0.35, c: Array.isArray(col) ? col[i % col.length] : col, r: Math.random() * 6 }); } if (parts.length > 130) parts.splice(0, parts.length - 130); }
  const RC = { maruta: '#b57b45', happa: '#74c454', kinoko: '#f2505e', kumo: '#ffffff', fusen: '#ff7a94', kasa: '#ffd84a', iwa: '#8d93ab', tissue: '#ffffff', zabuton: '#c06ad5', awa: '#dff6ff', hoshi: '#ffdf5a', kujira: '#5a9fe0', ufo: '#c4cbea', donut: '#ff8fb8', koori: '#b2e6fb', fune: '#f0705c', rocket: '#f4f7ff', jimen: '#83d166', shima: '#8bd86a' };
  function onEvents(ev) {
    for (const e of ev) {
      const y = e.y === undefined ? 0 : Y(e.y);
      if (e.t === 'land' && E.RIDES[e.k]) { save.told[e.k] = 1; if (!(save.met[e.k] > 1)) save.met[e.k] = (save.met[e.k] || 0) + 1; } if (e.t === 'jump') { snd('jump', e.c + (e.s ? 0.4 : 0)); chips(e.x, y, e.s ? 16 : 5, e.s ? ['#ffe14a', '#fff'] : '#fff'); if (e.s) say('スーパージャンプ！', e.x, y - 118, 1.15, '#ffe14a'); }
      else if (e.t === 'land') { const o = st.objs.find((q) => q.id === st.p.on); if (o) bounce[o.id] = 0.35; if (e.k === 'rocket') snd('rocket'); if (e.just) { snd('just', e.n); chips(e.x, y, 10, ['#ffe14a', RC[e.k]]); say('ぴったり！' + (e.n > 1 ? e.n : ''), e.x, y - 78, 1.05, '#ffe14a'); save.stats.justs++; save.stats.chain = Math.max(save.stats.chain, e.n); } else { snd('land'); chips(e.x, y, 4, RC[e.k]); } if (e.k === 'rocket') save.stats.rocket++; hud(); }
      else if (e.t === 'spring') { snd('spring'); bounce[e.id] = 0.4; } else if (e.t === 'spout') { snd('spring'); chips(e.x, y, 26, ['#bfe9ff', '#ffffff', '#7fc8f5']); say('ぷしゅー！', e.x, y - 90, 1.3, '#bfe9ff'); } else if (e.t === 'full') snd('full'); else if (e.t === 'coin') { snd('coin'); chips(e.x, y, 5, ['#ffcf38', '#fff']); save.stats.coins++; hud(); } else if (e.t === 'berry') { snd('berry'); save.stats.berry++; chips(e.x, y, 20, ['#ff4a5e', '#fff', '#5cb544']); say('いちごパワー！', e.x, y - 40, 1.4, '#ffc0cc'); } else if (e.t === 'wing' && e.x !== undefined) { snd('wing'); say('天使のはね', e.x, y - 40, 1.15, '#d5f0ff'); } else if (e.t === 'wing') { snd('wing'); save.stats.wing++; toast('天使のはねで、もどってきた！'); }
      else if (e.t === 'fell') { snd('miss'); toast('落ちちゃった！　−5秒'); tickS = 0; hud(); } else if (e.t === 'gone') { snd('miss'); chips(e.x, y, 12, [RC[e.k], '#fff']); } else if (e.t === 'slip') { snd('miss'); say('つるっ', e.x, y - 60, 1.1, '#cdefff'); } else if (e.t === 'twice') { snd('jump', 0.8); chips(e.x, y, 12, ['#8fe0ff', '#fff']); }
      else if (e.t === 'hit') { snd(e.k === 'kaminari' ? 'zap' : 'hit'); shake = 0.6; save.stats.hits++; chips(e.x, y, 14, ['#ffe14a', '#fff']); say('いたっ！', e.x, y - 40, 1.25, '#ff9fa8'); if (navigator.vibrate) try { navigator.vibrate(50); } catch (q) { /* なくてもよい */ } } else if (e.t === 'guard') { snd('tool'); say('バリア！', e.x, y - 40, 1.2, '#aef0ff'); } else if (e.t === 'zap') snd('zap'); else if (e.t === 'karasu') snd('crow');
      else if (e.t === 'foe') { save.told[e.k] = 1; if (!save.met[e.k]) { save.met[e.k] = 1; toast(FOE1[e.k]); } } else if (e.t === 'zone') { snd('tool'); page(); toast(`${fmtN(e.z * E.ZONE / 10)}m　${E.zone(st, e.z).name}`); persist(); } else if (e.t === 'over') fail(e.why);
    }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), saveT = 0, tick = 0, blew = 0;
  function update(dt) {
    clock += dt; shake = Math.max(0, shake - dt * 1.8); for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1) pops.splice(i, 1); for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (!canPlay() || document.hidden || paused) return; if ((idle += dt) > 25 && !drag) { paused = true; persist(); return; } if (keys.ArrowLeft) inp.dx -= 420 * dt; if (keys.ArrowRight) inp.dx += 420 * dt;
    const c0 = st.cam, i = inp; if (block) { if (!i.hold) block = false; } onEvents(E.step(st, dt * PACES[save.pace][1], block ? { hold: false, dx: i.dx, tap: false } : i)); i.dx = 0; i.tap = false; const mv = st.cam - c0; if (mv) for (const a of [parts, pops]) for (const q of a) q.y += mv;
    if (!st || !live(st)) return; const w = E.windSoon(st); if (w && !blew) snd('wind'); blew = w; if ((saveT += dt) > 5) { saveT = 0; persist(); } if ((tick += dt) > 0.1) { tick = 0; hud(); } if (st.pend && st.p.on && !busy) powerUp();
  }
  // 描き直す回数：遊んでいる間は1秒に約60回、メニューの間は約10回。止まっているときは1秒に1回（スマホの電池と発熱をおさえる）
  let sinceDraw = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (st && W) { update(dt); sinceDraw += dt; const gap = busy || parts.length || pops.length ? 10 : !sheet.hidden ? 95 : paused ? 1000 : 10; if (now - drawnAt >= gap) { render(Math.min(0.1, sinceDraw)); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP'), alt = (g) => (g.mode === 'climb' ? Math.floor(g.high / 10) : E.meters(g));
  let hudKey = '', tickS = 0, shownBg = '';
  function page() { const c = palOf(st.zone).bg; if (c !== shownBg) { shownBg = c; document.documentElement.style.setProperty('--bg', c); } }
  function hud() {
    const T = st.mode === 'time', left = Math.ceil(st.left); if (T && left <= 10 && left !== tickS && canPlay()) { tickS = left; snd('tick'); }
    const key = [alt(st), left, st.just, st.coin, st.mode].join(); if (key === hudKey) return; hudKey = key;
    $('lvLabel').textContent = 'ぴったり'; $('lv').textContent = st.just; $('goalL').textContent = 'たかさ'; $('goal').textContent = fmtN(alt(st)) + 'm'; $('timeL').textContent = T ? 'のこり時間' : 'コイン'; $('time').textContent = T ? left + '秒' : fmtN(st.coin); $('time').classList.toggle('hot', T && left <= 10);
    $('bar').style.width = Math.min(100, T ? st.left / E.TIME * 100 : (st.high % E.ZONE) / E.ZONE * 100) + '%';
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { if (!busy) { persist(); showMenu(false); } });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0, newG = (m) => E.newGame(m, seed());

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, f) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); f(g); return c; }
  const back0 = (g, w, h, i, L) => { rr(g, 0.5, 0.5, w - 1, h - 1, Math.min(w, h) * 0.18); g.save(); g.clip(); skyPic(g, w, h, i, L); };
  function kindPic(g, w, k) {
    const ride = !!E.RIDES[k], i = Math.max(0, E.ZONES.findIndex((q) => q[1].includes(k) || q[2].includes(k))), z = w / 100; back0(g, w, w, E.ZONES[i][3]); g.translate(w / 2, w / 2); g.scale(z, z);
    if (ride) { g.translate(0, { kasa: -24, fusen: -30, rocket: -34, kinoko: -18, awa: -28, kujira: -14 }[k] || -10); if (k === 'kujira') g.scale(0.74, 0.74); ridePic(g, k, SHOW[k], k === 'rocket'); } else if (k === 'karasu') crowPic(g, 0, 0, 1, 0.1, 1.3); else if (k === 'kaze') for (const [x, y] of [[-6, -22], [12, 0], [-6, 22]]) { path(g, [[-34 + x, y], [20 + x, y]], '#fff', 5); path(g, [[10 + x, y - 9], [20 + x, y], [10 + x, y + 9]], '#fff', 5); } else if (k === 'karui') { g.scale(0.95, 0.95); chara(g, -2, 40, save.skin, save.pen, { a: 0.25, up: 1 }); } else { g.scale(1.5, 1.5); if (k === 'kaminari') g.translate(0, -8); foePic(g, k, 1.6, k === 'kaminari' ? 1 : 0); }
    g.restore();
  }
  function worldPic(g, w, h, z0) { const Q = E.zone(st, z0), i = Q.look; back0(g, w, h, i, palOf(z0)); const z = w / 200; g.save(); g.scale(z, z); const V = h / z; for (const [x, y, k] of [[34, 0.3, 0], [160, 0.62, 1]]) { g.save(); g.translate(x, V * y); g.scale(0.7, 0.7); decoPic(g, i, k); g.restore(); } if (i === 0) { g.save(); g.translate(0, 0); g.scale(200 / 360, 200 / 360); ground(g, V * 0.86 * 1.8, 0, 360); g.restore(); } const R = Q.rides; for (const [x, y, k] of [[74, 0.62, R[R.length - 1]], [142, 0.34, R[1]]]) { g.save(); g.translate(x, V * y); g.scale(0.72, 0.72); ridePic(g, k, SHOW[k]); g.restore(); } g.restore(); g.restore(); }
  const charPic = (g, w, i, pen) => { const z = w / 92; g.scale(z, z); chara(g, 46, 85, i, pen, { up: 0 }); };
  function hopPic(g, w, i) { const z = w / 62; g.scale(z, z); g.translate(31, 60); g.rotate(0.12); const bar = (Y, l) => { rr(g, -l / 2 - 1, Y - 3.4, l + 2, 7, 3.5, '#33304a'); rr(g, -l / 2, Y - 2.4, l, 5, 2.5, STICKS[i][3][0]); }; for (const [c, l] of [['#5b6478', 2.8], ['#d5dcea', 1.3]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (let q = 0; q <= 8; q++) g.lineTo(q % 2 ? 5 : -5, -3 - 11 * q / 8); g.stroke(); } O(g, 0, -1.5, 4.6, 2.6, '#33304a'); g.save(); g.scale(1.5, 1); stickPic(g, i, -53, -14); g.restore(); bar(-17, 26); bar(-50, 28); }
  function dialog(html, actions) {
    letGo(); card.innerHTML = html; acts = actions; sheet.hidden = false; idle = 0; paused = false; const each = (k, f) => card.querySelectorAll(`[data-${k}]`).forEach((q) => q.replaceWith(f(...q.dataset[k].split(':'))));
    each('ani', (i, w) => mini(+w, +w, (g) => charPic(g, +w, +i, save.pen))); each('pen', (i, w) => mini(+w, +w, (g) => hopPic(g, +w, +i))); each('item', (k, w) => mini(+w, +w, (g) => { g.translate(w / 2, w / 2 + 1); itemPic(g, k, w * 0.36); })); each('kind', (k, w) => mini(+w, +w, (g) => kindPic(g, +w, k))); each('world', (z, w, h) => mini(+w, +h, (g) => worldPic(g, +w, +h, +z)));
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; if (document.activeElement) document.activeElement.blur(); };
  const close = () => { shut(); hudKey = ''; hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const coinHtml = () => `<p class="coin">コイン <b>${fmtN(save.coin)}</b></p>`;

  // ---------- メダル：[名前, 内容, 今の数, 目標, もらえるコイン] ----------
  const FOE1 = { toge: 'とげとげの実に注意！', karasu: 'カラスに注意！', kaminari: 'かみなり雲の真下に注意！', kaze: '強い風がふきます', inseki: 'いん石に注意！', karui: '体が軽くなります' };
  const MEDALS = [['空への一歩', '200mにとどく', () => save.best, 200, 20], ['あおい空へ', '600mにとどく', () => save.best, 600, 30], ['ゆうやけ空へ', '1,000mにとどく', () => save.best, 1000, 50], ['あらしの中へ', '1,400mにとどく', () => save.best, 1400, 80], ['オーロラのもとへ', '2,000mにとどく', () => save.best, 2000, 120], ['どこまでも', '4,000mにとどく', () => save.best, 4000, 250], ['はやのぼり', '60秒で300mのぼる', () => maxT(), 300, 30], ['もっとはやく', '60秒で500mのぼる', () => maxT(), 500, 60], ['いなずまジャンパー', '60秒で700mのぼる', () => maxT(), 700, 120], ['ぴったり！', '「ぴったり」を20回', () => save.stats.justs, 20, 20], ['ねらいのたつじん', '「ぴったり」を200回', () => save.stats.justs, 200, 80], ['れんぞくぴったり', '「ぴったり」を8回つづける', () => save.stats.chain, 8, 60], ['いちごずき', 'いちごを10こ取る', () => save.stats.berry, 10, 30], ['いちごばたけ', 'いちごを60こ取る', () => save.stats.berry, 60, 100], ['コインあつめ', 'コインを100まい拾う', () => save.stats.coins, 100, 30], ['おかねもち', 'コインを1,000まい拾う', () => save.stats.coins, 1000, 150], ['乗りつぎ名人', '500回乗る', () => save.stats.lands, 500, 60], ['空のたび人', '3,000回乗る', () => save.stats.lands, 3000, 200], ['ロケットひこうし', 'ロケットに10回乗る', () => save.stats.rocket, 10, 80], ['おしゃれさん', 'きせかえを8つそろえる', () => Object.keys(save.have).length + Object.keys(save.haveL).length - 2, 8, 80]];
  const maxT = () => Math.max(0, ...Object.values(save.bestT)), ready2 = () => MEDALS.filter((m, i) => !save.medal[i] && m[2]() >= m[3]).length;
  function claim() { const out = []; MEDALS.forEach((m, i) => { if (!save.medal[i] && m[2]() >= m[3]) { save.medal[i] = 1; save.coin += m[4]; out.push(m); } }); return out; }

  let menuFirst = true;
  // トップページ（いちごおもちゃ箱）へ。サイトの外（Claude の中など）では、新しいタブで開く
  const homeBtn = () => `<a class="home" ${document.querySelector('.site-nav') ? 'href="../"' : 'href="https://marine-ku.github.io/puzzle-box/" target="_blank" rel="noopener"'}>いちごおもちゃ箱にもどる</a>`;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, g = (m) => (cur === m ? (live(st) && st.t > 0 ? st : null) : save.games[m]), c = g('climb'), t = g('time'), can = SKINS.some((s, i) => !save.have[i] && s[1] <= save.coin) || STICKS.some((s, i) => !save.haveL[i] && s[1] <= save.coin);
    dialog(`
      <div class="art"><span data-item="coin:36"></span><span data-ani="${save.skin}:112"></span><span data-item="berry:42"></span></div>
      <h2>ぴょんぴょん<br>ホッピング</h2>
      <p class="sub">落ちてくる物に飛び乗って、空の上へ</p>
      <div class="btns">
        <button type="button" class="${cur === 'climb' ? 'main' : ''}" data-a="climb">${c ? 'つづきから' : 'どこまでものぼる'}<small>${c ? `いま ${fmtN(alt(c))}m` : save.best ? 'さいこう ' + fmtN(save.best) + 'm' : '高くのぼるほど、景色が変わります'}</small></button>
        ${c ? '<button type="button" data-a="reclimb">はじめからのぼる</button>' : ''}
        <button type="button" class="${cur === 'time' ? 'main' : ''}" data-a="time">${E.TIME}秒チャレンジ${t ? '　つづきから' : ''}<small>${t ? `のこり${Math.ceil(t.left)}秒` : maxT() ? 'さいこう ' + fmtN(maxT()) + 'm' : '時間内に、どこまでのぼれるか'}</small></button>
        ${t ? '<button type="button" data-a="retime">チャレンジをはじめから</button>' : ''}
        <div class="row"><button type="button" data-a="skins">きせかえ${can ? '<small>買えます</small>' : ''}</button><button type="button" data-a="medals">メダル${ready2() ? '<small>もらえます</small>' : ''}</button><button type="button" data-a="help">あそびかた</button></div>
        <p class="pace" id="paceL">ゲームの速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        ${accountBtn()}
        ${homeBtn()}
      </div>`,
    { climb: () => switchMode('climb'), time: () => switchMode('time'), reclimb: () => { keepRun(c); restart('climb'); }, retime: () => restart('time'), pace: (b) => { save.pace = +b.dataset.n; persist(); const y = card.scrollTop; showMenu(menuFirst); card.scrollTop = y; }, skins: showSkins, medals: showMedals, help: showHelp, account: () => accountAct() });
  }
  // やめたのぼりの、高さとコインも残す
  function keepRun(g) { if (!g || !(g.t > 0)) return; save.best = Math.max(save.best, Math.floor(g.high / 10)); save.coin += g.coin; save.stats.lands += g.lands; }
  function restart(m) { shut(); if (st.mode !== m) persist(); save.games[m] = null; begin(newG(m)); }
  function switchMode(m) { if (st.mode === m && live(st)) { if (!intro()) close(); return; } persist(); const g = save.games[m]; shut(); begin(g ? E.unpack(g) : newG(m)); }
  function showHelp() {
    const seen = (k) => save.told[k], one = ([k, v]) => (seen(k) ? `<div><span data-kind="${k}:64"></span><p><b>${v[0]}</b>${v[1]}</p></div>` : '<div class="locked"><span class="q">？</span><p><b>？</b>もっと上で出てきます</p></div>');
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>長おし</b>すると力がたまり、<b>はなすとジャンプ</b>します。長くおすほど、高くとべます。</li>
        <li>空中では、指を<b>左右になぞる</b>と動きます。落ちてくる物の上に乗りましょう。</li>
        <li>さわったまま乗っても、とびません。いちど指をはなして、また長おしします。</li>
        <li>画面の下まで落ちると、おしまいです（はじめに、1回だけもどれる<b>天使のはね</b>をもっています）。乗った物も落ちていくので、早めに次へとびましょう。</li>
        <li>まん中に乗ると<b>ぴったり</b>。3回つづけると、次が<b>スーパージャンプ</b>になります。</li>
        <li>高くのぼるほど、<b>250mごとに景色が変わり、新しい物が1つずつ出てきます</b>。空は、どこまでも続きます。</li>
        <li>そのたびに、<b>パワーを1つ</b>えらべます。</li>
        <li>3,000mから先は、のぼるほど落ちる速さが上がり、いちごもめったに出ません。</li>
        <li>${E.TIME}秒チャレンジは、落ちてもおしまいになりません。時間が5秒へります。</li>
        <li>途中でやり直すときは、メニューの<b>「はじめから」</b>を押してください。</li>
      </ul>
      <h3>取るといいもの</h3>
      <div class="menu">${[['coin', 'コイン', 'きせかえに使う'], ['berry', 'いちご', '空へひとっとび'], ['wing', '天使のはね', '1回たすかる（3つまで）']].map(([k, a, b]) => `<div><span data-item="${k}:44"></span><b>${a}</b>${b}</div>`).join('')}</div>
      <h3>乗れるもの</h3><div class="gims">${Object.entries(E.RIDES).map(one).join('')}</div>
      <h3>気をつけるもの</h3><div class="gims">${Object.entries(E.FOES).map(one).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showMedals() {
    const got = claim(); if (got.length) { snd('win'); persist(); } dialog(`<h2>メダル</h2>${coinHtml()}<p class="sub">${got.length ? `${got.map((m) => `「${m[0]}」`).join('')}のコインをもらいました` : `${Object.keys(save.medal).length} / ${MEDALS.length}こ`}</p><div class="gims">${MEDALS.map((m, i) => `<div class="${save.medal[i] ? '' : 'yet'}"><span class="md ${save.medal[i] ? 'on' : ''}">★</span><p><b>${m[0]}</b>${m[1]}${save.medal[i] ? '' : `<br>${fmtN(Math.min(m[3], m[2]()))} / ${fmtN(m[3])}・${m[4]}コイン`}</p></div>`).join('')}</div>
      <h3>きろく</h3><table><tr><td>いちばん高い所</td><td>${fmtN(save.best)}m</td></tr><tr><td>${E.TIME}秒チャレンジ</td><td>${fmtN(maxT())}m</td></tr><tr><td>遊んだ回数</td><td>${fmtN(save.stats.plays + save.stats.tplays)}回</td></tr><tr><td>乗った回数</td><td>${fmtN(save.stats.lands)}回</td></tr><tr><td>ぴったり</td><td>${fmtN(save.stats.justs)}回</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showSkins() {
    const grid = (A, have, cur, kind, pic) => `<div class="menu">${A.map((k, i) => `<button type="button" data-a="${kind}" data-i="${i}" class="pickb ${cur === i ? 'cur' : ''}" aria-pressed="${cur === i}" ${!have[i] && save.coin < k[1] ? 'disabled' : ''}>${pic(i)}<b>${k[0]}</b><small>${cur === i ? '使っています' : have[i] ? 'もっています' : fmtN(k[1]) + 'コイン'}</small></button>`).join('')}</div>`, redo = () => { persist(); const y = card.scrollTop; showSkins(); card.scrollTop = y; };
    const act = (A, have, cur) => (b) => { const i = +b.dataset.i; if (!save[have][i]) { if (save.coin < A[i][1]) return; save.coin -= A[i][1]; save[have][i] = 1; snd('berry'); } else snd('tool'); save[cur] = i; redo(); };
    dialog(`<h2>きせかえ</h2>${coinHtml()}<h3>キャラクター</h3>${grid(SKINS, save.have, save.skin, 'char', (i) => `<span data-ani="${i}:72"></span>`)}<h3>ホッピング</h3>${grid(STICKS, save.haveL, save.pen, 'pen', (i) => `<span data-pen="${i}:72"></span>`)}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst), char: act(SKINS, 'have', 'skin'), pen: act(STICKS, 'haveL', 'pen') });
  }
  function intro() {
    const key = 'k_' + st.mode; if (save.told[key]) return false; const M = st.mode === 'climb' ? ['空の上まで<br>のぼろう', '画面を<b>長おしして、はなす</b>とジャンプ。空中では、指を<b>左右になぞって</b>動きます。落ちてくる物につぎつぎ飛び乗りましょう。'] : [E.TIME + '秒で<br>どこまで行ける？', '時間内に、できるだけ高くのぼります。落ちてもつづけられますが、<b>時間が5秒へります</b>。'];
    dialog(`<p><span class="new">あそびかた</span></p><div class="art"><span data-ani="${save.skin}:120"></span></div><h2>${M[0]}</h2><p>${M[1]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[key] = 1; persist(); close(); } }); return true;
  }
  // 新しい場所に着いたら：はじめて出る物の紹介と、パワー選び
  function powerUp() {
    const g = st, z = g.zone, of = E.offers(g), Q = E.zone(g, z), nw = Q.fresh ? [Q.rides[0]] : []; if (!of.length) { g.pend = 0; return; } snd('win'); nw.forEach((k) => { save.told[k] = 1; });
    dialog(`<p><span class="new">${fmtN(z * E.ZONE / 10)}m</span></p><div class="art"><span data-world="${z}:220:92"></span></div><h2>${Q.name}</h2>${z * E.ZONE === 30000 ? '<p>ここから先は、のぼるほど、落ちる速さがどんどん上がります。</p>' : ''}${nw.length ? `<p class="sub">ここから出てくる物</p><div class="gims">${nw.map((k) => `<div><span data-kind="${k}:56"></span><p><b>${(E.RIDES[k] || E.FOES[k])[0]}</b>${(E.RIDES[k] || E.FOES[k])[1]}</p></div>`).join('')}</div>` : ''}<h3>パワーを1つ、えらびましょう</h3><div class="btns charms">${of.map((k) => `<button type="button" data-a="pick" data-k="${k}">${E.POWERS[k][0]}${g.powers[k] && E.POWERS[k][2] < 9 ? `（${g.powers[k] + 1}こめ）` : ''}<small>${E.POWERS[k][1]}</small></button>`).join('')}</div>`, { pick: (b) => { E.give(g, b.dataset.k); snd('tool'); close(); persist(); if (g.pend) powerUp(); else toast(E.POWERS[b.dataset.k][0]); } });
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 240; parts.push({ x: 180, y: 300, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190, t: 0, max: 1 + Math.random() * 0.6, c: ['#ff5d6e', '#ffd23f', '#6fd3f2', '#8fdc6a', '#c58af0', '#fff'][i % 6], r: Math.random() * 6 }); } }
  async function fail(why) {
    const g = st, T = g.mode === 'time', m = alt(g), old = T ? maxT() : save.best, rec = m > old, can = !T && !g.ext && g.t > 8; busy = true; letGo(); hudKey = ''; hud(); snd(T ? 'win' : 'over'); const add = g.coin + Math.floor(E.meters(g) / 20);
    if (T) { if (m > 0) save.bestT[0] = Math.max(old, m); } else save.best = Math.max(old, m); const lands = g.lands + (g.cnt || 0); g.cnt = lands; save.stats.lands += g.lands; g.lands = 0; if (rec) burst(50); let done = false; const take = () => { if (done) return; done = true; save.coin += add; save.stats[T ? 'tplays' : 'plays']++; persist(); cloudNow(); };
    save.games[g.mode] = null; if (!can) take(); else persist(); await sleep(why === 'fall' ? 700 : 1000); busy = false; const got = can ? [] : claim(); if (got.length) persist(); const ch = Object.keys(g.powers).map((k) => E.POWERS[k][0] + (g.powers[k] > 1 ? '×' + g.powers[k] : '')).join('・');
    dialog(`<h2>${T ? 'そこまで！' : 'おしまい'}</h2><div class="art"><span data-ani="${save.skin}:96"></span></div><p class="score">${fmtN(m)}<small>m</small></p><p class="sub">「${E.zone(g, g.zone).name}」まで のぼりました</p>${rec ? '<p><span class="new">さいこう記録です</span></p>' : `<p class="sub">さいこう ${fmtN(old)}m</p>`}
      <div class="nums"><div><span>乗った数</span><b>${lands}</b></div><div><span>ぴったり</span><b>${g.justs}</b></div><div><span>コイン</span><b>+${add}</b></div></div>${ch ? `<p class="sub">パワー：${ch}</p>` : ''}${got.length ? `<div class="got"><span class="md on">★</span><span>メダル${got.length > 1 ? got.length + 'こ' : ''}　<b>＋${got.reduce((a, q) => a + q[4], 0)}コイン</b><br><small>${got.map((q) => q[0]).join('・')}</small></span></div>` : ''}
      <div class="btns">${can ? '<button type="button" class="main" data-a="more">ここからつづける<small>1回だけ使えます</small></button>' : ''}<button type="button" class="${can ? '' : 'main'}" data-a="again">${can ? 'はじめから' : 'もう一度'}</button><button type="button" data-a="menu">メニュー</button>${homeBtn()}</div>`,
    { more: () => { E.revive(g); close(); persist(); }, again: () => { take(); shut(); begin(newG(g.mode)); }, menu: () => { take(); begin(newG(g.mode), true); showMenu(false); } });
  }

  // 新しくはじめる
  function begin(game, quiet) {
    st = game; letGo(); busy = false; pops = []; if (!quiet) parts = []; bounce = {}; trail = []; lean = 0; idle = 0; paused = false; saveT = 0; shake = 0; hudKey = ''; tickS = 0; blew = 0; block = false; went = false; page(); hud(); persist(); if (!quiet && !intro()) toast(st.mode === 'time' ? E.TIME + '秒チャレンジ！' : E.zone(st, st.zone).name);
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
    if (window.SiteCloud) return window.SiteCloud.open('hopping');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/hopping') : null;
  }
  const progress = (x) => ((x.stats && x.stats.lands) || 0) * 10 + (x.best || 0) + (x.reach || 0) * 100 + Object.values(x.bestT || {}).reduce((a, c) => a + c, 0) + Object.keys(x.have || {}).length + Object.keys(x.haveL || {}).length + Object.keys(x.medal || {}).length;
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
  function resume() { const g = save.games[save.mode]; return g ? E.unpack(g) : newG(save.mode); }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    st = resume(); soundLabel(); layout();
    new ResizeObserver(layout).observe($('table'));
    begin(st, true); requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
