// あわあわ水族館：画面（canvas への描画・玉の動き・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => fly || pops.length || falls.length || swims.length || parts.length || rings.length || texts.length || zaps.length || jolt || pushOff < 0 || swapT > 0 || kick > 0 || wait > 0 || (st && cam !== camTo());
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : tank ? 30 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine, Sea = window.Sea, T = E.T;
  const $ = (id) => document.getElementById(id);
  const KEY = 'awaawa-suizokukan-v1';
  const TAU = Math.PI * 2, PER = 4;   // PER：星いくつで、いきものが1ぴき増えるか
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, games: { level: null, daily: null, endless: null },
    daily: { stars: 0, streak: 0, last: '', days: 0, total: 0 }, endless: { best: 0, plays: 0 }, stats: { popped: 0, dropped: 0, cleared: 0, pens: 0, most: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function syncCur() { if (st && st.status !== 'clear') { save.games[st.mode] = st.status === 'over' ? null : E.clone(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s);
    for (const k of ['daily', 'endless', 'stats', 'games', 'stars', 'told']) out[k] = Object.assign(fresh()[k], s[k] || {});
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 玉の絵（1こずつ作っておいて、はりつける） ----------
  const EMBLEM = [['crab', '#ffd3cd', '#8c1226', '#fff'], ['star', '#fff3b8', '#b06f00', '#fff'], ['whale', '#cfe8ff', '#0f4391', '#fff'], ['turtle', '#c6f5c4', '#0c5a2b', '#effff0'], ['jelly', '#ecd8ff', '#5a21a3', '#fff'], ['fish', '#ffe3c2', '#a34000', '#fff'], ['seal', '#ffffff', '#6d8299', '#f4f8fb']]
    .map(([type, a, b, l]) => ({ type, a, b, l, hole: b }));
  const BABY = { type: 'penguin', a: '#aebccc', b: '#6f8096', l: '#fff' };
  const oval = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  function bolt(g, s, c, line) { g.beginPath(); [[0.08, -0.62], [-0.34, 0.08], [-0.04, 0.08], [-0.12, 0.62], [0.36, -0.14], [0.05, -0.14]].forEach(([x, y]) => g.lineTo(x * s, y * s)); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = line; g.lineWidth = s * 0.16; g.stroke(); g.fillStyle = c; g.fill(); }
  function sphere(g, r, base, dark, light) {
    const q = g.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.08, 0, 0, r);
    q.addColorStop(0, light); q.addColorStop(0.38, base); q.addColorStop(0.82, base); q.addColorStop(1, dark);
    oval(g, 0, 0, r, r, dark); oval(g, 0, 0, r * 0.95, r * 0.95, q);
  }
  function gloss(g, r) { oval(g, -r * 0.42, -r * 0.52, r * 0.26, r * 0.14, 'rgba(255,255,255,.85)', -0.65); g.beginPath(); g.arc(0, 0, r * 0.8, 0.12 * Math.PI, 0.42 * Math.PI); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.stroke(); }
  // まん中が原点、r は半径
  function drawBall(g, v, r) {
    const c = E.colOf(v), t = E.typeOf(v), K = E.COLORS[c];
    if (t === T.STONE) {
      g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2, q = r * (i % 2 ? 0.93 : 1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#4b5661'; g.fill();
      g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2, q = r * (i % 2 ? 0.8 : 0.87); g.lineTo(Math.cos(a) * q - r * 0.03, Math.sin(a) * q - r * 0.06); } g.closePath(); g.fillStyle = '#8d99a5'; g.fill();
      oval(g, -r * 0.3, -r * 0.4, r * 0.32, r * 0.17, '#b8c2cb', -0.4); oval(g, r * 0.32, r * 0.2, r * 0.14, r * 0.1, '#6b7783'); oval(g, -r * 0.25, r * 0.4, r * 0.1, r * 0.07, '#6b7783'); return;
    }
    if (t === T.URCHIN) {
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.beginPath(); g.moveTo(Math.cos(a - 0.13) * r * 0.6, Math.sin(a - 0.13) * r * 0.6); g.lineTo(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02); g.lineTo(Math.cos(a + 0.13) * r * 0.6, Math.sin(a + 0.13) * r * 0.6); g.closePath(); g.fillStyle = i % 2 ? '#2a1838' : '#46295c'; g.fill(); }
      oval(g, 0, 0, r * 0.66, r * 0.66, '#3a214d'); oval(g, -r * 0.2, -r * 0.28, r * 0.24, r * 0.13, '#6e4a8c', -0.5);
      for (const s of [-1, 1]) { oval(g, s * r * 0.22, r * 0.02, r * 0.15, r * 0.17, '#fff'); oval(g, s * r * 0.2, r * 0.05, r * 0.08, r * 0.1, '#1d1030'); g.beginPath(); g.moveTo(s * r * 0.4, -r * 0.24); g.lineTo(s * r * 0.1, -r * 0.13); g.strokeStyle = '#fff'; g.lineWidth = r * 0.07; g.stroke(); } return;
    }
    if (t === T.BOMB) {
      g.beginPath(); g.moveTo(r * 0.4, -r * 0.6); g.quadraticCurveTo(r * 0.7, -r * 0.95, r * 0.85, -r * 0.62); g.strokeStyle = '#e9d5a0'; g.lineWidth = r * 0.12; g.lineCap = 'round'; g.stroke();
      g.save(); g.translate(-r * 0.05, r * 0.08); sphere(g, r * 0.88, '#3b4256', '#141824', '#9aa6c4'); g.restore(); g.save(); g.translate(r * 0.4, -r * 0.56); g.rotate(0.7); g.fillStyle = '#6a748d'; g.fillRect(-r * 0.2, -r * 0.1, r * 0.4, r * 0.2); g.restore();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; oval(g, r * 0.85 + Math.cos(a) * r * 0.16, -r * 0.6 + Math.sin(a) * r * 0.16, r * 0.06, r * 0.06, i % 2 ? '#ffdf6b' : '#ff8a3d'); } oval(g, r * 0.85, -r * 0.6, r * 0.11, r * 0.11, '#fff3b8');
      for (const s of [-1, 1]) { oval(g, s * r * 0.26 - r * 0.05, r * 0.06, r * 0.14, r * 0.17, '#fff'); oval(g, s * r * 0.24 - r * 0.04, r * 0.09, r * 0.08, r * 0.1, '#141824'); } g.beginPath(); g.arc(-r * 0.05, r * 0.26, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI); g.strokeStyle = '#fff'; g.lineWidth = r * 0.07; g.stroke(); gloss(g, r * 0.85); return;
    }
    if (t === T.BOLT) { sphere(g, r, '#1f3f8f', '#0b1c4d', '#7fb2ff'); g.beginPath(); g.arc(0, 0, r * 0.84, 0, TAU); g.strokeStyle = '#7fe6ff'; g.lineWidth = r * 0.08; g.setLineDash([r * 0.3, r * 0.2]); g.stroke(); g.setLineDash([]); bolt(g, r * 1.05, '#ffe14a', '#0b1c4d'); gloss(g, r); return; }
    if (t === T.HIDE) {
      sphere(g, r, '#7b8794', '#46525f', '#c6d0d9'); for (const [x, y, q] of [[-0.4, 0.25, 0.36], [0.02, 0.38, 0.4], [0.42, 0.22, 0.34], [-0.2, -0.2, 0.4], [0.25, -0.2, 0.38]]) oval(g, x * r, y * r, q * r, q * r, '#dbe3ea');
      g.font = `800 ${r * 1.15}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#46525f'; g.fillText('?', 0, r * 0.1); return;
    }
    if (t === T.PEN) {
      oval(g, 0, 0, r, r, 'rgba(255,255,255,.9)'); const q = g.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 0.94); q.addColorStop(0, '#d9f6ff'); q.addColorStop(1, '#7fd3ee'); oval(g, 0, 0, r * 0.92, r * 0.92, q);
      Sea.draw(g, BABY, 0, 0, r * 0.74, 0); gloss(g, r); return;
    }
    sphere(g, r, K[1], K[2], K[3]);
    Sea.draw(g, EMBLEM[c], 0, r * 0.04, r * (c === 2 || c === 6 || c === 5 ? 0.62 : 0.6), 0); gloss(g, r);
    if (t === T.ICE) {
      oval(g, 0, 0, r, r, 'rgba(214,244,255,.4)'); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; g.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94); } g.closePath(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.12; g.lineJoin = 'round'; g.stroke();
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.1); g.lineTo(-r * 0.1, -r * 0.5); g.moveTo(-r * 0.4, r * 0.25); g.lineTo(r * 0.3, -r * 0.42); g.moveTo(r * 0.1, r * 0.5); g.lineTo(r * 0.55, r * 0.08); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = r * 0.1; g.lineCap = 'round'; g.stroke();
    }
    if (t === T.CHANGE) { ['#ff5d6e', '#ffd23f', '#4fd07a', '#4aa0ff', '#b070ff', '#ff9a3d'].forEach((q, i) => { g.beginPath(); g.arc(0, 0, r * 0.86, i * TAU / 6, (i + 0.72) * TAU / 6); g.strokeStyle = '#fff'; g.lineWidth = r * 0.26; g.lineCap = 'butt'; g.stroke(); g.strokeStyle = q; g.lineWidth = r * 0.17; g.stroke(); }); }
  }
  function drawTool(g, k, r) {
    if (k === 'bomb') return drawBall(g, E.val(0, T.BOMB), r);
    if (k === 'beam') { sphere(g, r, '#23c4d8', '#0a6474', '#d6fbff'); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; for (const y of [-0.28, 0.12, 0.52]) { g.beginPath(); g.moveTo(-r * 0.42, y * r + r * 0.2); g.lineTo(0, y * r - r * 0.2); g.lineTo(r * 0.42, y * r + r * 0.2); g.lineWidth = r * 0.17; g.stroke(); } gloss(g, r); return; }
    oval(g, 0, 0, r, r, '#fff'); ['#ff5d6e', '#ff9a3d', '#ffd83f', '#4fd07a', '#4aa0ff', '#b070ff'].forEach((c, i) => { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.93, i * TAU / 6 - 1, (i + 1) * TAU / 6 - 1 + 0.01); g.closePath(); g.fillStyle = c; g.fill(); }); oval(g, 0, 0, r * 0.36, r * 0.36, '#fff'); gloss(g, r);
  }
  const TOOL = { rain: ['にじ玉', 'どの色とでもつながります'], bomb: ['ばくだん', 'まわりをまとめて消します'], beam: ['ジェット', 'まっすぐ通る玉をぜんぶ消します'] };
  const cache = new Map();
  function sprite(key, px, paint) {   // px は直径
    let c = cache.get(key);
    if (!c) { const n = Math.ceil(px * 1.24); c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.translate(n / 2, n / 2); paint(g, px / 2); cache.set(key, c); }
    return c;
  }
  function put(g, key, x, y, s, paint) { const c = sprite(key, cell * dpr, paint), w = c.width / dpr * s; g.drawImage(c, x - w / 2, y - w / 2, w, w); }
  const ball = (g, v, x, y, s) => { const t = E.typeOf(v), k = t === T.BOMB || t === T.BOLT || t === T.STONE || t === T.URCHIN || t === T.PEN || t === T.HIDE ? E.val(0, t) : v; put(g, k, x, y, s === undefined ? 1 : s, (q, r) => drawBall(q, k, r * 0.97)); };
  const toolBall = (g, k, x, y, s) => put(g, k, x, y, s === undefined ? 1 : s, (q, r) => drawTool(q, k, r * 0.97));
  function mini(w, h, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2, h / 2); paint(g); return c; }

  // ---------- 海の景色（10レベルごとに変わる） ----------
  const THEMES = [
    ['あさせの海', '#5cc9e6', '#1d85b8', '#0f5488', '#2fa084', '#ff8f7a', '#e9cf95'], ['さんごの森', '#47b9d6', '#176d9c', '#0d3f70', '#ff7f8e', '#ffb15c', '#e2bf8e'],
    ['ゆうやけ湾', '#ff9d7d', '#a34a7c', '#472a66', '#7a3568', '#ffb37a', '#8d5570'], ['こんぶの林', '#5bbf9a', '#1c7568', '#0c3f47', '#2f9e55', '#8ccf5a', '#8d9b62'],
    ['ふかい海', '#2a62b0', '#16356f', '#0a1a42', '#3f5fc0', '#65d6e8', '#33457c'], ['こおりの海', '#c4ecf7', '#5a9fc6', '#2a5f8e', '#dff6ff', '#9fd8ee', '#e6f4fa'],
    ['ひかりの洞くつ', '#4a4fa8', '#2b2768', '#15123d', '#59e0c8', '#c17bff', '#4a4488'], ['ももいろ入り江', '#ffb3c6', '#c4628f', '#6a2f62', '#ff7fa8', '#ffd98a', '#d99ab0']
  ];
  const themeNo = () => (st.mode === 'level' ? Math.floor((st.level - 1) / 10) : st.mode === 'daily' ? [...st.day].reduce((a, c) => a + c.charCodeAt(0), 0) : 4) % THEMES.length;
  let bg = null, bgKey = '';
  function scenery(g, w, h, th, seed) {
    let s = seed; const R = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, th[1]); q.addColorStop(0.45, th[2]); q.addColorStop(1, th[3]); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { const x = w * (0.02 + i * 0.24), k = w * (0.05 + R() * 0.07), l = g.createLinearGradient(0, 0, 0, h * 0.8); l.addColorStop(0, 'rgba(255,255,255,.2)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(x, -5); g.lineTo(x + k, -5); g.lineTo(x + k * 2.6 - w * 0.2, h * 0.8); g.lineTo(x - k - w * 0.2, h * 0.8); g.fill(); }
    // とおくの岩
    g.globalAlpha = 0.4; g.fillStyle = th[3]; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(w * (i - 0.5) / 8, h * (0.74 + R() * 0.1), w * i / 8, h * (0.8 + (i % 2) * 0.07)); g.lineTo(w, h); g.fill(); g.globalAlpha = 1;
    const sand = h - Math.min(46, h * 0.09), u = Math.min(w, 460) / 10;
    for (let i = 0; i < 11; i++) {   // 海そう・さんご（まん中はあける）
      const f = R(), x = (i % 2 ? w * f * 0.3 : w * (1 - f * 0.3)), tall = u * (1.4 + R() * 2.4), c = i % 3 ? th[4] : th[5];
      g.strokeStyle = c; g.lineCap = 'round'; g.globalAlpha = 0.85;
      if (i % 3) { g.lineWidth = u * 0.22; g.beginPath(); g.moveTo(x, h); g.bezierCurveTo(x - u * 0.7, h - tall * 0.4, x + u * 0.7, h - tall * 0.7, x, h - tall - 10); g.stroke(); }
      else { g.lineWidth = u * 0.24; for (const [a, b, c2, d] of [[0, 0, 0, -1], [0, -0.4, -0.45, -0.85], [0, -0.35, 0.45, -0.8], [-0.25, -0.62, -0.1, -1], [0.26, -0.58, 0.18, -0.95]]) { g.beginPath(); g.moveTo(x + a * tall * 0.6, h - 6 + b * tall * 0.7); g.lineTo(x + c2 * tall * 0.6, h - 6 + d * tall * 0.7); g.stroke(); } }
    }
    g.globalAlpha = 1; g.fillStyle = th[6]; g.beginPath(); g.moveTo(0, h); g.lineTo(0, sand + 10); g.quadraticCurveTo(w * 0.25, sand - 8, w * 0.5, sand + 6); g.quadraticCurveTo(w * 0.75, sand + 18, w, sand); g.lineTo(w, h); g.fill();
    g.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < 24; i++) g.fillRect(R() * w, sand + 14 + R() * 30, 4, 2);
  }
  function backdrop() {
    const n = themeNo(), k = n + '/' + W + '/' + H + '/' + dpr;
    if (k === bgKey) return;
    bgKey = k; bg = document.createElement('canvas'); bg.width = Math.max(1, Math.round(W * dpr)); bg.height = Math.max(1, Math.round(H * dpr));
    const g = bg.getContext('2d'); g.scale(dpr, dpr); scenery(g, W, H, THEMES[n], n * 77 + 5);
    if (bx > 6) { g.fillStyle = 'rgba(0,20,40,.28)'; g.fillRect(0, 0, bx, H); g.fillRect(W - bx, 0, bx, H); }
    document.documentElement.style.setProperty('--bg', THEMES[n][3]);
  }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, cell = 36, bx = 0, V = 14, cam = 0;
  function layout() {
    const r = $('table').getBoundingClientRect();
    if (!r.width || !r.height) return;
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const c = Math.min(W / E.COLS, H / E.MINV); if (Math.abs(c - cell) > 0.01) { cell = c; cache.clear(); }
    V = H / cell; bx = (W - cell * E.COLS) / 2;
    if (st) { cam = camTo(); backdrop(); }
  }
  const camTo = () => E.shooterY(st, V) - (V - E.BASE);
  const X = (x) => bx + x * cell, Y = (y) => (y - cam) * cell;
  const SX = () => X(E.COLS / 2), SY = () => (V - E.BASE) * cell;

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n, wait) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime + (wait || 0);
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    const scale = (k) => 440 * 2 ** ([0, 2, 4, 7, 9][k % 5] / 12 + Math.floor(k / 5));
    if (kind === 'fire') { tone(260, 620, 0.12, 0, 'sine', 0.2); tone(130, 90, 0.08, 0, 'triangle', 0.12); }
    else if (kind === 'stick') tone(330, 210, 0.07, 0, 'sine', 0.16);
    else if (kind === 'pop') { const f = scale(Math.min(n, 13)); tone(f, f * 1.5, 0.09, 0, 'sine', 0.17); }
    else if (kind === 'fall') { const f = scale(Math.min(n, 13)) * 1.5; tone(f, f * 0.98, 0.16, 0, 'triangle', 0.1); }
    else if (kind === 'boom') { tone(150, 40, 0.35, 0, 'sawtooth', 0.14); tone(80, 35, 0.4, 0, 'square', 0.08); }
    else if (kind === 'zap') { tone(900, 200, 0.2, 0, 'sawtooth', 0.08); tone(1400, 400, 0.14, 0.05, 'square', 0.05); }
    else if (kind === 'lost') { tone(300, 120, 0.18, 0, 'square', 0.07); }
    else if (kind === 'pen') [0, 0.08, 0.16].forEach((a, i) => tone(880 * 1.26 ** i, 900 * 1.26 ** i, 0.13, a, 'triangle', 0.13));
    else if (kind === 'tool') { tone(520, 1040, 0.14, 0, 'sine', 0.15); }
    else if (kind === 'swap') tone(500, 640, 0.07, 0, 'sine', 0.12);
    else if (kind === 'push') tone(120, 95, 0.2, 0, 'triangle', 0.2);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- ねらう・打つ ----------
  let aim = null, press = null, tool = null, fly = null, wait = 0, swapT = 0, kick = 0, clock = 0;
  let vg = { g: [], par: 0 }, pushOff = 0;            // 画面に出している盤
  let pops = [], falls = [], swims = [], parts = [], texts = [], rings = [], jolt = null, zaps = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canShoot = () => st && !busy && sheet.hidden && !fly && wait <= 0 && st.status === 'play' && Math.abs(cam - camTo()) < 0.05 && pushOff > -0.05;
  const loaded = () => tool || (st.cur >= 0 ? 'ball' : null);
  const LIM = 1.32;
  function aimAt(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left - SX(), y = e.clientY - r.top - SY();
    if (y > -cell * 0.35) return null;
    return Math.max(-LIM, Math.min(LIM, Math.atan2(x, -y)));
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!st || busy || !sheet.hidden || st.status !== 'play') return;
    if (press !== null) return;
    press = e.pointerId; try { cv.setPointerCapture(press); } catch (x) { /* なくてもよい */ }
    aim = aimAt(e); press0 = [e.clientX, e.clientY];
  });
  let press0 = [0, 0];
  cv.addEventListener('pointermove', (e) => { if (press === e.pointerId) aim = aimAt(e); else if (press === null && e.pointerType === 'mouse' && sheet.hidden) aim = aimAt(e); });
  cv.addEventListener('pointerup', (e) => {
    if (press !== e.pointerId) return;
    press = null; const a = aimAt(e);
    if (a === null) { aim = null; if (Math.hypot(e.clientX - press0[0], e.clientY - press0[1]) < 14) doSwap(); return; }
    if (e.pointerType !== 'mouse') aim = null;
    shoot(a);
  });
  cv.addEventListener('pointercancel', () => { press = null; aim = null; });
  cv.addEventListener('pointerleave', () => { if (press === null) aim = null; });
  cv.addEventListener('keydown', (e) => {
    if (!sheet.hidden || !st) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { aim = Math.max(-LIM, Math.min(LIM, (aim || 0) + (e.key === 'ArrowLeft' ? -0.03 : 0.03))); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { if (aim === null) aim = 0; shoot(aim); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { doSwap(); e.preventDefault(); }
  });
  function doSwap() { if (!canShoot()) return; if (tool) { pickTool(tool); return; } if (E.swap(st)) { swapT = 0.18; snd('swap'); persist(); } }
  function pickTool(k) {
    if (!st || busy || st.status !== 'play') return;
    if (tool === k) tool = null;
    else if (st.tools[k] > 0) { tool = k; if (!save.told['t' + k]) { save.told['t' + k] = 1; toast(TOOL[k][0] + '：' + TOOL[k][1]); } }
    if (!tool && st.cur < 0) autoTool();
    snd('swap'); hud();
  }
  function autoTool() { if (st.status === 'play' && st.cur < 0 && !tool) tool = E.TOOLS.find((k) => st.tools[k] > 0) || null; }
  function shoot(a) {
    if (!canShoot() || !loaded()) return;
    const old = { g: st.g.slice(), par: st.par }, use = tool === 'ball' ? null : tool;
    const ev = E.fire(st, a, V, use);
    if (!ev) return;
    const pts = ev.path, seg = []; let L = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
    fly = { ev, old, pts, seg, L, s: 0, v: ev.ball, tool: use, trail: [] };
    if (use) tool = null;
    kick = 1; snd(use === 'beam' ? 'zap' : 'fire');
    save.stats.popped += ev.pops.length; save.stats.dropped += ev.drops.length; save.stats.pens += ev.saved; save.stats.most = Math.max(save.stats.most, ev.pops.length + ev.drops.length);
    hudShots(); persist();
  }
  function flyPos(f) { let s = f.s; for (let i = 0; i < f.seg.length; i++) { if (s <= f.seg[i] || i === f.seg.length - 1) { const k = f.seg[i] ? Math.min(1, s / f.seg[i]) : 1, a = f.pts[i], b = f.pts[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } s -= f.seg[i]; } return f.pts[0]; }
  function land() {
    const { ev, old, tool: use } = fly, P = (i) => E.pos(old, i); fly = null;
    const all = ev.pops.length + ev.drops.length;
    let end = 0;
    ev.pops.forEach((p, n) => { const [x, y] = P(p.i), at = p.d * 0.05; end = Math.max(end, at); pops.push({ x, y, v: p.v, at, n }); if (n < 16) snd(E.typeOf(p.v) === T.PEN ? 'pen' : 'pop', n, at); });
    for (const b of ev.blast) { const [x, y] = P(b.i), at = b.d * 0.05; if (b.t === T.BOMB) { rings.push({ x, y, t: -at, r: use === 'bomb' ? 2.4 : 2.2, c: '#ffd76b' }); snd('boom', 0, at); } else { zaps.push({ y, t: -at }); snd('zap', 0, at); } }
    ev.thaw.forEach((q) => { const [x, y] = P(q.i); rings.push({ x, y, t: -q.d * 0.05, r: 0.8, c: '#e8fbff' }); });
    const base = ev.pops.length ? 0.12 : 0;
    ev.drops.forEach((p, n) => { const [x, y] = P(p.i), at = base + (y - 0.5) * 0.012 + (n % 5) * 0.012; falls.push({ x, y, v: p.v, at, vx: (Math.random() - 0.5) * 2.4, vy: -1 - Math.random() * 2, n }); if (n < 14) snd(E.typeOf(p.v) === T.PEN ? 'pen' : 'fall', n, at + 0.25 + n * 0.045); });
    if (ev.rest) ev.rest.forEach((p, n) => { const [x, y] = E.pos(old, p.i); pops.push({ x, y, v: p.v, at: 0.35 + (ev.rest.length - n) * 0.012, n }); if (n % 4 === 0 && n < 60) snd('pop', n / 4, 0.35 + n * 0.02); });
    if (ev.lost) { const q = ev.path[ev.path.length - 1]; burst(q[0], q[1], ev.ball >= 0 ? E.COLORS[ev.ball][1] : '#fff', 10); snd('lost'); }
    else if (!all && ev.cell >= 0) snd('stick');
    if (ev.cell >= 0) { const [x, y] = P(ev.cell); jolt = { x, y, t: 0 }; }
    if (all) {
      const m = ev.drops.length, q = ev.cell >= 0 ? P(ev.cell) : ev.path[ev.path.length - 1];
      if (all >= 6) texts.push({ x: E.COLS / 2, y: cam + V * 0.5, t: 0, s: 1.05, m: all + 'こ' + (m >= 6 ? ' まとめて落とした！' : ' 消えた！') });
      if (st.mode === 'endless') texts.push({ x: Math.max(1.5, Math.min(8.5, q[0])), y: q[1], t: 0, s: 0.8, m: '+' + ev.points.toLocaleString('ja-JP') });
      else if (ev.combo >= 3) texts.push({ x: Math.max(1.8, Math.min(8.2, q[0])), y: q[1] + 0.9, t: 0, s: 0.62, m: ev.combo + 'れんぞく' });
    }
    if (ev.sweep) texts.push({ x: 5, y: cam + V * 0.36, t: 0, s: 1.1, m: 'ぜんぶ消した！ +1,000' });
    if (ev.gift.length) { toast('道具「' + ev.gift.map((k) => TOOL[k][0]).join('」「') + '」をもらいました'); snd('tool', 0, 0.3); }
    vg = { g: st.g.slice(), par: st.par };
    if (ev.push) { pushOff = -ev.push * E.RH; snd('push', 0, 0.2); if (jolt) jolt.y += ev.push * E.RH; }
    wait = all ? Math.min(0.5, 0.14 + end * 0.6) : 0.06;
    autoTool(); hud(); persist();
    if (st.status !== 'play') finish(ev, end);
    else if (st.cur < 0 && !save.told.zero) { save.told.zero = 1; toast('打てる数が0に。のこった道具でまだ打てます'); }
  }
  async function finish(ev, end) {
    busy = true; hud();
    await sleep(600 + end * 1000 + (ev.rest ? 500 : 0));
    busy = false;
    if (st.status === 'clear') win(); else if (st.status === 'out') { snd('lose'); showOut(); } else if (st.status === 'over') showOver();
  }
  function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 4.5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: 0.35 + Math.random() * 0.35, c: i % 3 ? col : '#ffffff', r: 0.05 + Math.random() * 0.09, o: i % 2 }); } }

  // ---------- 毎フレーム ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const drift = Array.from({ length: 14 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.37) % 1, r: 3 + (i * 7) % 9, v: 0.02 + (i % 5) * 0.008 }));
  let last = performance.now(), sinceDraw = 0;
  function update(dt) {
    clock += dt; if (wait > 0) wait -= dt; if (swapT > 0) swapT -= dt; kick = Math.max(0, kick - dt * 5);
    if (fly) { fly.trail.push(flyPos(fly)); if (fly.trail.length > 8) fly.trail.shift(); fly.s += dt * (fly.tool === 'beam' ? 46 : 30); if (fly.s >= fly.L) land(); }
    if (!fly) { const to = camTo(); cam += (to - cam) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - cam) < 0.02) cam = to; }
    if (pushOff < 0) { pushOff += dt * 4.5; if (pushOff > 0) pushOff = 0; }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.at -= dt; if (p.at > 0) continue;
      const t = E.typeOf(p.v), c = t === T.STONE ? '#8d99a5' : t === T.PEN ? '#9fe3f7' : E.COLORS[E.colOf(p.v)][1];
      rings.push({ x: p.x, y: p.y, t: 0, r: 0.72, c }); burst(p.x, p.y, c, pops.length > 40 ? 3 : 6);
      if (t === T.PEN || (t === T.NORMAL && (p.n < 12 || p.n % 4 === 0))) swims.push({ x: p.x, y: p.y, c: E.colOf(p.v), pen: t === T.PEN, t: 0, s: Math.random() * TAU, d: Math.random() < 0.5 ? -1 : 1 });
      pops.splice(i, 1);
    }
    for (let i = falls.length - 1; i >= 0; i--) {
      const p = falls[i]; if (p.at > 0) { p.at -= dt; continue; }
      p.vy += 34 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 0.5 || p.x > 9.5) { p.vx = -p.vx; p.x = Math.max(0.5, Math.min(9.5, p.x)); }
      if (p.y - cam > V - 0.7) { const t = E.typeOf(p.v); burst(p.x, cam + V - 0.7, t ? '#dfe8ee' : E.COLORS[E.colOf(p.v)][1], 5); if (t === T.PEN || p.n % 3 === 0 && !t) swims.push({ x: p.x, y: cam + V - 0.9, c: E.colOf(p.v), pen: t === T.PEN, t: 0, s: 0, d: p.vx < 0 ? -1 : 1 }); falls.splice(i, 1); }
    }
    for (let i = swims.length - 1; i >= 0; i--) { const s = swims[i]; s.t += dt; s.y -= dt * (2 + s.t * 5); s.x += s.d * dt * 1.2 + Math.sin(s.s + s.t * 7) * dt * 1.5; if (s.t > 1.5) swims.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vx *= 1 - 3 * dt; p.vy = p.vy * (1 - 3 * dt) - 3 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    for (const [L, m] of [[rings, 0.35], [texts, 1.15], [zaps, 0.4]]) for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t > m) L.splice(i, 1); }
    if (jolt) { jolt.t += dt; if (jolt.t > 0.3) jolt = null; }
  }
  function text(m, x, y, size, fill, line) {
    ctx.font = `800 ${Math.round(size)}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = size * 0.26; ctx.strokeText(m, x, y); } ctx.fillStyle = fill; ctx.fillText(m, x, y);
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (!bg) return; ctx.drawImage(bg, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const d of drift) { const y = (1 - ((d.y + (calm ? 0 : clock * d.v)) % 1)) * (H + 30) - 15, x = d.x * W + Math.sin(clock + d.r) * 6; ctx.beginPath(); ctx.arc(x, y, d.r, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.save(); ctx.beginPath(); ctx.rect(bx, 0, cell * E.COLS, H); ctx.clip();
    const sx = SX(), sy = SY();
    // 天井
    if (cam < 0.3 || st.mode === 'endless') { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(bx, Y(0) - 3, cell * E.COLS, 5); }
    if (st.mode === 'endless') { const y = Y(0.5 + (E.DEAD - 0.5) * E.RH), near = E.lowRow(st) >= E.DEAD - 3; ctx.setLineDash([10, 8]); ctx.strokeStyle = near ? `rgba(255,110,110,${0.65 + Math.sin(clock * 8) * 0.3})` : 'rgba(255,255,255,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + cell * E.COLS, y); ctx.stroke(); ctx.setLineDash([]); }
    // ねらいの線
    const ld = loaded(), show = aim !== null && ld && sheet.hidden && !busy && !fly && st.status === 'play';
    if (show && canShoot()) {
      const tr = E.trace(st, aim, E.shooterY(st, V), tool === 'beam'), col = tool ? '#ffffff' : E.COLORS[st.cur][3];
      if (tool === 'beam') { ctx.strokeStyle = 'rgba(140,240,255,.4)'; ctx.lineWidth = cell * 1.4; ctx.lineJoin = 'round'; ctx.beginPath(); tr.pts.forEach(([x, y]) => ctx.lineTo(X(x), Y(y))); ctx.stroke(); }
      let carry = 0.75 + (calm ? 0 : (clock * 1.6) % 0.55); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,30,60,.45)'; ctx.lineWidth = 1.5;
      for (let i = 1; i < tr.pts.length; i++) { const a = tr.pts[i - 1], b = tr.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; for (; s < l; s += 0.55) { ctx.beginPath(); ctx.arc(X(a[0] + (b[0] - a[0]) * s / l), Y(a[1] + (b[1] - a[1]) * s / l), cell * 0.095, 0, TAU); ctx.fill(); ctx.stroke(); } carry = s - l; }
      if (tr.cell >= 0) { const [x, y] = E.pos(st, tr.cell); ctx.globalAlpha = 0.55; if (tool) toolBall(ctx, tool, X(x), Y(y), 0.94); else ball(ctx, E.val(st.cur), X(x), Y(y), 0.94); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(X(x), Y(y), cell * 0.5, 0, TAU); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    // 盤
    const B = fly ? fly.old : vg;
    for (let i = 0; i < B.g.length; i++) {
      const v = B.g[i]; if (!v) continue;
      let [x, y] = E.pos(B, i); y += pushOff; const py = Y(y); if (py < -cell || py > H + cell) continue;
      if (jolt) { const dx = x - jolt.x, dy = y - jolt.y, d = Math.hypot(dx, dy); if (d < 2.3 && d > 0.1) { const k = Math.sin(jolt.t / 0.3 * Math.PI) * 0.16 * (1 - d / 2.3) / d; x += dx * k; y += dy * k; } }
      const t = E.typeOf(v); let s = 1; if (t === T.PEN) y += Math.sin(clock * 3 + i) * 0.03; else if (t === T.BOMB) s = 1 + Math.sin(clock * 5 + i) * 0.03;
      ball(ctx, v, X(x), Y(y), s);
    }
    for (const p of pops) ball(ctx, p.v, X(p.x), Y(p.y), 1 + (p.at < 0.06 ? 0.12 : 0));
    // たこ・次の玉
    const oy = sy + cell * (0.95 + kick * 0.12);
    ctx.save(); ctx.translate(sx, oy); if (aim !== null) ctx.rotate(aim * 0.12); ctx.scale(1 + kick * 0.08, 1 - kick * 0.1); Sea.draw(ctx, OCTO, 0, 0, cell * 1.02, clock); ctx.restore();
    const nx = sx - cell * 2.3, ny = sy + cell * 0.75, f = swapT > 0 ? swapT / 0.18 : 0;
    if (st.nxt >= 0) { oval(ctx, nx, ny, cell * 0.62, cell * 0.62, 'rgba(0,25,50,.35)'); ball(ctx, E.val(st.nxt), nx + (sx - nx) * f, ny + (sy - ny) * f - Math.sin(f * Math.PI) * cell * 0.4, 0.82 + f * 0.18); text('つぎ', nx, ny + cell * 0.82, Math.max(11, cell * 0.33), '#fff', 'rgba(0,30,60,.6)'); }
    if (!fly && ld) { const g = st.nxt >= 0 ? f : 0; if (tool) { const k = 1 + Math.sin(clock * 6) * 0.05; toolBall(ctx, tool, sx, sy, k); } else ball(ctx, E.val(st.cur), sx + (nx - sx) * g, sy + (ny - sy) * g, 1); }
    if (st.mode === 'endless') { const x = sx + cell * 2.6; text('ふえるまで', x, ny - cell * 0.42, Math.max(11, cell * 0.33), '#fff', 'rgba(0,30,60,.6)'); text(st.tick + '発', x, ny + cell * 0.22, cell * 0.72, st.tick <= 1 ? '#ffb4a4' : '#fff', 'rgba(0,30,60,.6)'); }
    // 飛んでいる玉
    if (fly) {
      const [x, y] = flyPos(fly), c = fly.tool ? '#ffffff' : E.COLORS[fly.v][1];
      fly.trail.forEach(([a, b], i) => { ctx.globalAlpha = (i + 1) / fly.trail.length * 0.35; oval(ctx, X(a), Y(b), cell * 0.42 * (i + 1) / fly.trail.length, cell * 0.42 * (i + 1) / fly.trail.length, c); }); ctx.globalAlpha = 1;
      if (fly.tool === 'beam') { ctx.strokeStyle = 'rgba(150,245,255,.75)'; ctx.lineWidth = cell * 1.1; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); let s = fly.s; ctx.moveTo(X(fly.pts[0][0]), Y(fly.pts[0][1])); for (let i = 0; i < fly.seg.length && s > fly.seg[i]; i++) { ctx.lineTo(X(fly.pts[i + 1][0]), Y(fly.pts[i + 1][1])); s -= fly.seg[i]; } ctx.lineTo(X(x), Y(y)); ctx.stroke(); }
      if (fly.tool) toolBall(ctx, fly.tool, X(x), Y(y), 1); else ball(ctx, E.val(fly.v), X(x), Y(y), 1);
    }
    for (const p of falls) ball(ctx, p.v, X(p.x), Y(p.y), 1);
    for (const r of rings) { if (r.t < 0) continue; const k = r.t / 0.35; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(X(r.x), Y(r.y), cell * r.r * (0.55 + k * 0.6), 0, TAU); ctx.strokeStyle = r.c; ctx.lineWidth = cell * 0.16 * (1 - k) + 1; ctx.stroke(); }
    for (const z of zaps) { if (z.t < 0) continue; ctx.globalAlpha = 1 - z.t / 0.4; for (const [c, w] of [['#7fe6ff', 0.34], ['#ffffff', 0.14]]) { ctx.beginPath(); for (let i = 0; i <= 20; i++) ctx.lineTo(X(i / 2), Y(z.y) + Math.sin(i * 2.7 + Math.floor(z.t * 30) * 1.9) * cell * 0.26); ctx.strokeStyle = c; ctx.lineWidth = cell * w; ctx.lineJoin = 'round'; ctx.stroke(); } }
    for (const p of parts) { ctx.globalAlpha = 1 - p.t / p.max; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r * cell, 0, TAU); if (p.o) { ctx.strokeStyle = p.c; ctx.lineWidth = 1.5; ctx.stroke(); } else { ctx.fillStyle = p.c; ctx.fill(); } }
    ctx.globalAlpha = 1;
    for (const s of swims) { ctx.globalAlpha = Math.min(1, (1.5 - s.t) * 2); Sea.draw(ctx, s.pen ? BABY : EMBLEM[s.c], X(s.x), Y(s.y), cell * (s.pen ? 0.62 : 0.4), clock, s.d < 0); } ctx.globalAlpha = 1;
    for (const t of texts) { const k = Math.min(1, t.t / 0.16); ctx.globalAlpha = Math.min(1, (1.15 - t.t) * 3); let z = cell * t.s * (0.6 + k * 0.4); z = Math.min(z, W * 0.92 / Math.max(1, t.m.length) * 1.05); text(t.m, X(t.x), Y(t.y - t.t * 0.7), z, '#fff', '#0b4a6e'); } ctx.globalAlpha = 1;
    if (st.mode === 'level' && st.level === 1 && st.fired < 2 && !fly && aim === null) { const y = sy - cell * 2.1, z = Math.min(17, cell * 0.47); text('画面をなぞってねらい、はなすと打ちます', sx, y, z, '#fff', '#0b4a6e'); text('同じ色を3つつなげると消えます', sx, y + z * 1.5, z, '#fff', '#0b4a6e'); }
    ctx.restore();
  }
  const OCTO = { type: 'octo', a: '#ff7f6b', b: '#c9452f', l: '#ffd9cf' };
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; sinceDraw += dt; if (st) update(dt); if (due(now)) { if (st) draw(); if (tank) drawTank(sinceDraw); sinceDraw = 0; } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  function hudShots() {
    const e = st.mode === 'endless';
    $('shotLabel').textContent = e ? 'スコア' : '打てる数'; $('shots').textContent = e ? fmtN(st.score) : st.shots;
    const s = E.stars(st); $('st').innerHTML = e ? '' : [1, 2, 3].map((i) => `<span class="${i <= s ? 'on' : ''}">★</span>`).join('');
    $('shotStat').classList.toggle('low', !e && st.shots <= 5);
  }
  function hud() {
    const e = st.mode === 'endless';
    $('lvLabel').textContent = e ? 'モード' : st.mode === 'daily' ? 'きょうの海' : 'レベル'; $('lv').textContent = e ? 'エンドレス' : st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('lv').style.fontSize = e ? '16px' : '';
    $('goalLabel').textContent = e ? 'さいこう' : st.goal === 'pen' ? 'まいごペンギン' : 'のこりの玉';
    $('goal').textContent = e ? fmtN(Math.max(save.endless.best, st.score)) : st.goal === 'pen' ? 'あと ' + E.pens(st) : st.g.filter(Boolean).length;
    hudShots();
    const g = $('gauge'); g.firstElementChild.style.width = st.gauge / E.GAUGE * 100 + '%'; g.setAttribute('aria-valuenow', st.gauge);
    for (const b of $('tools').children) { const k = b.dataset.k; b.querySelector('i').textContent = st.tools[k]; b.disabled = busy || st.status !== 'play' || st.tools[k] <= 0; b.setAttribute('aria-pressed', String(tool === k)); }
    $('resetBtn').disabled = busy || st.fired + st.used === 0;
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1700); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400;
    lastTouchEnd = now;
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault();
    if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  for (const k of E.TOOLS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tool'; b.dataset.k = k; b.id = 'tool-' + k;
    b.append(mini(26, 26, (g) => drawTool(g, k, 11.5)), TOOL[k][0], document.createElement('i')); b.addEventListener('click', () => pickTool(k)); $('tools').append(b);
  }
  $('resetBtn').addEventListener('click', () => {
    if (busy) return;
    dialog(`<h2>やりなおす</h2><p>${st.mode === 'endless' ? 'エンドレスを、はじめからやりなおします。いまのスコアは、さいこう記録にだけ残ります。' : (st.mode === 'daily' ? 'きょうの海' : 'レベル ' + st.level) + 'を、はじめからやりなおします。道具の数も元にもどります。'}</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button><button type="button" data-a="no">やめる</button></div>`,
    { yes: () => { shut(); restart(); }, no: close });
  });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('pop', 3); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const best = () => { if (st.mode === 'endless' && st.score > save.endless.best) save.endless.best = st.score; };
  function restart() { best(); begin(st.mode === 'endless' ? newEndless() : st.mode === 'daily' ? E.newDaily(st.day) : E.newLevel(st.level)); }
  const newEndless = () => E.newEndless((Math.random() * 2 ** 31) | 0);

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {}, tank = null;
  function dialog(html, actions) {
    tank = null; press = null; aim = null; card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-ball]').forEach((q) => { const [v, w] = q.dataset.ball.split(':').map(Number); q.replaceWith(mini(w, w, (g) => drawBall(g, v, w * 0.42))); });
    card.querySelectorAll('[data-tool]').forEach((q) => q.replaceWith(mini(40, 40, (g) => drawTool(g, q.dataset.tool, 17))));
    card.querySelectorAll('[data-sea]').forEach((q) => { const [i, w, off] = q.dataset.sea.split(':').map(Number); q.replaceWith(mini(w, w, (g) => { if (off) g.filter = 'brightness(0) opacity(.22)'; Sea.draw(g, Sea.BOOK[i], 0, 0, w * 0.42, 0.6); })); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; tank = null; };
  const close = () => { shut(); hud(); if (st.status === 'out') showOut(); else if (st.status === 'over') showOver(); else setTimeout(intro, 300); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0) + save.daily.total;
  const ALL = Sea.BOOK.length;
  const friends = () => Math.min(ALL * 2, 1 + Math.floor(totalStars() / PER));   // 60をこえた分は、きらきらになる
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => '<div class="art">' + [0, 1, 2, 3, 4].map((c) => `<span data-ball="${E.val(c)}:54"></span>`).join('') + '</div>';
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);
  const played = (g) => g && g.fired + g.used > 0;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const lg = st.mode === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, cur = st.mode, on = played(st) && st.status === 'play';
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today(), go = first ? 'つづきをあそぶ' : 'もどる';
    const eg = cur === 'endless' ? st : save.games.endless;
    dialog(`
      ${art()}
      <h2>あわあわ水族館</h2>
      <p class="sub">同じ色を3つ以上つなげて消すパズルです</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">レベル ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${THEMES[Math.floor((lvN - 1) / 10) % THEMES.length][0]}・星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの海　${isToday && on ? go : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : 'まだクリアしていません'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">エンドレス　${cur === 'endless' && on ? go : played(eg) ? 'つづきから' : 'あそぶ'}<small>さいこう ${fmtN(save.endless.best)}点</small></button>
        <button type="button" data-a="tank">水族館を見る<small>なかま ${Math.min(ALL, friends())} / ${ALL}</small></button>
        <div class="row" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-a="pick">レベルをえらぶ</button><button type="button" data-a="help">あそびかた</button></div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), endless: () => switchMode('endless'), pick: () => showPick(false), tank: showTank, help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist();
    let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (m === 'endless' && !g) g = newEndless();
    if (m === 'level' && !g) g = E.newLevel(save.level);
    shut(); begin(E.clone(g));
  }
  function showHelp() {
    const li = (q, a, b) => `<li style="display:flex;gap:10px;align-items:center;margin:8px 0">${q}<span><b>${a}</b><br>${b}</span></li>`;
    const far = Math.max(save.level, st.level);
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>なぞってねらい</b>、指をはなすと打ちます。横のかべで<b>はね返ります</b>。たこより下で指をはなすと、打つのをやめられます。</li>
        <li><b>同じ色が3つ以上</b>つながると消えます。上とのつながりがなくなった玉は、<b>まとめて落ちます</b>。</li>
        <li><b>たこのあたり</b>をタップすると、「つぎ」の玉と入れかわります。</li>
        <li>打てる数のうちに、玉をぜんぶ消す（まいごのペンギンがいる海では、ぜんぶ助ける）とクリア。たくさん残すほど星がふえます。</li>
        <li><b>星${PER}つ</b>ごとに、水族館のなかまが1ぴきふえます。</li>
      </ul>
      <h3>道具</h3>
      <ul style="list-style:none;padding:0">${E.TOOLS.map((k) => li(`<span data-tool="${k}"></span>`, TOOL[k][0], TOOL[k][1] + '。')).join('')}</ul>
      <p class="sub">はじめに1つずつ。玉を${E.GAUGE}こ消すごとに1つもらえます。道具は「打てる数」をへらしません。</p>
      <h3>しかけ</h3>
      <ul style="list-style:none;padding:0">${E.GIMMICKS.map((k) => (k[2] <= far || save.told[k[0]] ? li(`<span data-ball="${E.val(k[0] === T.ICE ? 0 : 3, k[0])}:40"></span>`, k[1], k[3]) : `<li class="sub">？　レベル${k[2]}で登場</li>`)).join('')}</ul>
      <p class="sub">ステージは自動で作り、自動で遊ぶプログラムが道具なしで解けた回数をもとに「打てる数」を決めています。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showTank() {
    const n = friends(), have = Math.min(ALL, n), gold = Math.max(0, n - ALL), t = totalStars(), rest = PER - (t % PER);
    const owned = Sea.ORDER.slice(0, have), shine = new Set(Sea.ORDER.slice(0, gold));
    dialog(`
      <h2>わたしの水族館</h2>
      <canvas class="tank" id="tank" aria-label="なかまになったいきものが泳いでいます"></canvas>
      <p><b>なかま ${have} / ${ALL}</b>${gold ? `　きらきら ${gold} / ${ALL}` : ''}</p>
      ${n >= ALL * 2 ? '<p class="sub">ぜんぶそろいました。おめでとうございます！</p>' : `<div class="pbar"><i style="width:${(t % PER) / PER * 100}%"></i></div><p class="sub">あと星${rest}つで、${n < ALL ? '新しいなかまが来ます' : 'なかまが1ぴき、きらきらになります'}</p>`}
      <div class="menu">${Sea.BOOK.map((o, i) => (owned.includes(i) ? `<div class="${o.rare ? 'rare' : ''}"><span data-sea="${i}:58:0"></span><b>${o.name}</b>${shine.has(i) ? 'きらきら' : o.rare ? 'めずらしい' : ''}</div>` : `<div class="locked"><span data-sea="${i}:58:1"></span><b>？</b></div>`)).join('')}</div>
      <h3>きろく</h3>
      <table>
        <tr><td>クリアしたレベル</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>集めた星</td><td>${fmtN(t)}</td></tr>
        <tr><td>消した玉</td><td>${fmtN(save.stats.popped)}こ</td></tr>
        <tr><td>落とした玉</td><td>${fmtN(save.stats.dropped)}こ</td></tr>
        <tr><td>1回でいちばん多く</td><td>${fmtN(save.stats.most)}こ</td></tr>
        <tr><td>助けたペンギン</td><td>${fmtN(save.stats.pens)}ぴき</td></tr>
        <tr><td>きょうの海をクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>エンドレスのさいこう</td><td>${fmtN(save.endless.best)}点</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
    const c = $('tank'), r = c.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    c.width = r.width * d; c.height = r.height * d;
    const back = document.createElement('canvas'); back.width = c.width; back.height = c.height; const g = back.getContext('2d'); g.scale(d, d); scenery(g, r.width, r.height, THEMES[0], 9);
    const size = have > 40 ? 13 : have > 20 ? 16 : have > 8 ? 20 : 26, floor = ['crab', 'star', 'octo'];
    tank = { g: c.getContext('2d'), back, w: r.width, h: r.height, d, t: 0, list: owned.map((i, k) => { const o = Sea.BOOK[i], low = floor.includes(o.type), a = (k * 0.7549 + 0.3) % 1, b = (k * 0.5698 + 0.15) % 1; return { o, low, x: a * r.width, y: low ? r.height - 12 - b * 14 : 20 + b * (r.height - 62), v: (low ? 6 : 12 + (k * 7) % 14) * (k % 2 ? 1 : -1), s: k, R: size * (o.type === 'whale' ? 1.35 : low ? 0.85 : 1), gold: shine.has(i) }; }) };
  }
  function drawTank(dt) {
    const { g, back, w, d, list } = tank; if (!calm) tank.t += dt; const t = tank.t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(d, 0, 0, d, 0, 0);
    for (const f of list) {
      if (!calm) f.x += f.v * dt; if (f.x < f.R) f.v = Math.abs(f.v); if (f.x > w - f.R) f.v = -Math.abs(f.v);
      const y = f.y + (f.low ? 0 : Math.sin(t * 1.2 + f.s) * 5);
      Sea.draw(g, f.o, f.x, y, f.R, t + f.s, f.v < 0);
      if (f.gold) { const a = t * 2 + f.s, x = f.x + Math.cos(a) * f.R, q = y + Math.sin(a * 1.3) * f.R, z = 3 + Math.sin(t * 5 + f.s) * 2; g.fillStyle = '#fff7b8'; g.beginPath(); g.moveTo(x, q - z * 1.6); g.quadraticCurveTo(x, q, x + z * 1.6, q); g.quadraticCurveTo(x, q, x, q + z * 1.6); g.quadraticCurveTo(x, q, x - z * 1.6, q); g.quadraticCurveTo(x, q, x, q - z * 1.6); g.fill(); }
    }
  }
  function showPick(under3) {
    const max = save.level, list = [];
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    const curN = st.mode === 'level' ? st.level : 0;
    dialog(`
      <h2>レベルをえらぶ</h2>
      <p class="sub">クリアしたレベルは、もう一度あそべます（先の進み具合は変わりません）</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のレベルはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    {
      all: () => showPick(false), u3: () => showPick(true),
      go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { close(); return; } shut(); persist(); begin(E.newLevel(n)); },
      back: () => showMenu(menuFirst)
    });
  }
  function showOut() {
    const n = st.goal === 'pen' ? E.pens(st) : st.g.filter(Boolean).length;
    dialog(`
      <div class="art">${st.goal === 'pen' ? `<span data-ball="${E.val(0, T.PEN)}:80"></span>` : art()}</div>
      <h2>玉がなくなった</h2>
      <p>${st.goal === 'pen' ? `まいごのペンギンが、あと${n}ぴき。` : `のこりの玉は、あと${n}こ。`}</p>
      <div class="btns">
        ${st.plus ? '' : `<button type="button" class="main" data-a="plus">あと${E.PLUS}つもらって続ける<small>1ステージに1回・星は1つになります</small></button>`}
        <button type="button" class="${st.plus ? 'main' : ''}" data-a="reset">はじめからやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    { plus: () => { shut(); E.plus(st); hud(); persist(); snd('tool'); }, reset: () => { shut(); restart(); }, menu: () => showMenu(false) });
  }
  function showOver() {
    const rec = st.score > save.endless.best; if (!st.counted) { st.counted = true; save.endless.plays++; } best(); persist(); cloudNow(); snd(rec ? 'win' : 'lose');
    dialog(`
      ${art()}
      <h2>${fmtN(st.score)}点</h2>
      ${rec ? '<p><span class="new">さいこう記録です</span></p>' : `<p class="sub">さいこう ${fmtN(save.endless.best)}点</p>`}
      <div class="nums"><div><span>消した玉</span><b>${fmtN(st.removed)}</b></div><div><span>打った数</span><b>${fmtN(st.fired)}</b></div><div><span>遊んだ回数</span><b>${fmtN(save.endless.plays)}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度あそぶ</button><button type="button" data-a="level">レベルにもどる</button></div>`,
    { again: () => { shut(); begin(newEndless()); }, level: () => { shut(); begin(save.games.level ? E.clone(save.games.level) : E.newLevel(save.level)); } });
  }
  async function win() {
    busy = true;
    const done = st, s = E.stars(done), L = done.mode === 'level', before = friends(); let rec = false;
    snd('win'); for (let i = 0; i < 6; i++) burst(1 + i * 1.6, cam + V * (0.3 + (i % 3) * 0.12), E.COLORS[i][1], 12);
    if (L) {
      const prev = save.stars[done.level] || 0, adv = done.level >= save.level;
      save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev; if (adv) save.level = done.level + 1;
      save.stats.cleared++; save.games.level = null;
    } else {
      const d = save.daily;
      if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; d.total += s; } else if (s > d.stars) { d.total += s - d.stars; d.stars = s; rec = true; }
      save.games.daily = null;
    }
    persist(); cloudNow();
    await sleep(700);
    const next = L ? E.newLevel(Math.min(done.level + 1, save.level)) : save.games.level || E.newLevel(save.level);
    save.games.level = next; persist();
    busy = false;
    const after = friends(), got = after > before ? Sea.ORDER[(after - 1) % ALL] : -1, o = got >= 0 ? Sea.BOOK[got] : null;
    dialog(`
      <h2>${L ? `レベル ${done.level} クリア` : 'きょうの海<br>クリア'}</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
      ${o ? `<div class="got"><span data-sea="${got}:84:0"></span><span>${after > ALL ? 'きらきらになりました' : o.rare ? 'めずらしいなかまが来ました' : '新しいなかまが来ました'}<br><b style="font-size:19px">${o.name}</b></span></div>` : after < ALL * 2 ? `<div class="pbar"><i style="width:${(totalStars() % PER) / PER * 100}%"></i></div><p class="sub">あと星${PER - totalStars() % PER}つで、${after < ALL ? '新しいなかまが来ます' : 'なかまがきらきらになります'}</p>` : ''}
      <div class="nums"><div><span>のこした玉</span><b>${done.shots}</b></div><div><span>消した玉</span><b>${fmtN(done.removed)}</b></div><div>${L ? `<span>星の合計</span><b>${fmtN(totalStars())}</b>` : `<span>つづけて</span><b>${save.daily.streak}日</b>`}</div></div>
      <div class="btns">
        <button type="button" class="main" data-a="next">${L ? `レベル ${next.level} へ` : 'レベルにもどる'}</button>
        ${s < 3 ? '<button type="button" data-a="again">もう一度（星3つをめざす）</button>' : ''}
        <button type="button" data-a="tank">水族館を見る</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      next: () => { shut(); begin(E.clone(next)); },
      again: () => { shut(); begin(L ? E.newLevel(done.level) : E.newDaily(done.day)); },
      tank: () => { begin(E.clone(next), true); menuFirst = false; showTank(); },
      menu: () => { begin(E.clone(next), true); showMenu(false); }
    });
  }

  // 新しい海をはじめる
  function begin(game, quiet) {
    st = game; tool = null; fly = null; wait = 0; aim = null; press = null; jolt = null; pushOff = 0; busy = false;
    pops = []; falls = []; swims = []; texts = []; rings = []; zaps = [];
    vg = { g: st.g.slice(), par: st.par }; const to = camTo(); cam = Math.max(0, to - 0) + (st.fired || quiet ? 0 : 3); if (calm) cam = to;
    backdrop(); autoTool(); hud(); persist();
    if (!quiet) setTimeout(intro, 450);
  }
  // はじめて見るしかけの説明
  function intro() {
    if (!sheet.hidden || !st || busy) return;
    const has = new Set(st.g.filter(Boolean).map(E.typeOf)), ks = E.GIMMICKS.filter((k) => has.has(k[0]) && !save.told[k[0]]);
    if (!ks.length) return;
    ks.forEach((k) => { save.told[k[0]] = 1; }); persist();
    dialog(`<h2>${ks.length > 1 ? 'しかけの説明' : ks[0][1]}</h2>${ks.map((k) => `<div class="art"><span data-ball="${E.val(k[0] === T.ICE ? 0 : 3, k[0])}:${ks.length > 1 ? 56 : 92}"></span></div><p>${ks.length > 1 ? `<b>${k[1]}</b><br>` : ''}${k[3]}</p>`).join('')}
      <div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close });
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
    if (window.SiteCloud) return window.SiteCloud.open('awaawa');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/awaawa') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10 + ((x.daily && x.daily.total) || 0) + Math.min(0.9, ((x.endless && x.endless.best) || 0) / 1e7);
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
          while (busy || fly) await sleep(200);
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
  function resume() {
    let g = save.games[save.mode];
    if (save.mode === 'daily' && g && g.day !== today()) g = null;
    return g ? E.clone(g) : save.mode === 'daily' ? E.newDaily(today()) : save.mode === 'endless' ? newEndless() : E.newLevel(save.level);
  }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    st = resume();
    soundLabel(); layout();
    new ResizeObserver(layout).observe($('table'));
    begin(st, true);
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => cache.clear());
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
