// あめだまポップ：画面（canvas への描画・アニメーション・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => parts.length || fxs.length || pops.length || waiters.length || [...sprites.values()].some((s) => s.dying || s.gather || s.mode === 'slide' || s.y < s.ty || s.sq > 0 || s.wig > 0 || s.flash > 0 || Math.abs(1 - s.sc) > 0.01);
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'amedama-pop-v1';
  const PAL = {
    red: ['#ff5a6e', '#c81e45', '#ffc2ca'], yellow: ['#ffd23f', '#d38f00', '#fff3b0'], blue: ['#43a8ff', '#1c5fc8', '#c6e6ff'],
    green: ['#4fd67a', '#178c41', '#c8f7d6'], purple: ['#b26bff', '#6c2bcc', '#e8d2ff']
  };
  const NAMES = { red: 'いちご', yellow: 'レモン', blue: 'ソーダ', green: 'メロン', purple: 'ぶどう', crate: 'チョコ' };
  const TAU = Math.PI * 2;

  let save = { v: 1, mode: 'stage', stage: 1, best: { stage: 1, relax: 0 }, stars: 0, sound: true, games: {} };
  let st = null, busy = false, hintMap = null;
  const sprites = new Map(), parts = [], fxs = [], pops = [], waiters = [];

  // ---------- 保存 ----------
  // 遊んでいる盤面の置き場所：ステージ・のんびり・やりなおし（クリアしたステージをもう一度）
  const slotOf = (g) => (g.replay ? 'replay' : g.mode);
  function persist() {
    save.games[slotOf(st)] = st;
    if (st.mode === 'relax' && st.score > save.best.relax) save.best.relax = st.score;
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境でも遊べる */ } }
  function loadGame(mode) {
    const g = save.games[mode];
    if (g && g.grid && (g.status === 'play' || g.status === 'lost')) return E.load(g);
    return mode === 'relax' ? E.newGame('relax') : E.newGame('stage', save.stage);
  }
  function replayGame(n) { const g = E.newGame('stage', n); g.replay = true; return g; }

  // ---------- 星（ステージごとの一番よい数を覚える） ----------
  // starsBy[ステージ] = 星の数。ステージごとの記録がなかったころの星は legacy にまとめて持ち、
  // 記録のないステージの数に合わせて合計に足す（やりなおして記録がつくと、その分だけ減らす）
  function fixStars() {
    if (!save.starsBy) { save.starsBy = {}; save.legacy = { n: save.stage - 1, stars: save.stars || 0 }; }
    save.stars = totalStars();
  }
  function totalStars() {
    let sum = 0;
    for (const k in save.starsBy) sum += save.starsBy[k];
    const lg = save.legacy;
    if (lg && lg.n > 0) {
      let un = 0;
      for (let i = 1; i <= lg.n; i++) if (!save.starsBy[i]) un++;
      sum += Math.round(lg.stars * un / lg.n);
    }
    return sum;
  }
  const starsOf = (n) => save.starsBy[n] || 0;

  // ---------- 描画の準備 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, cell = 40, ox = 0, oy = 0, dpr = 1, bg = null;
  const cache = new Map();

  function layout() {
    const r = $('jar').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cell = Math.floor(Math.min((W - 16) / E.COLS, (H - 16) / E.ROWS));
    ox = Math.round((W - cell * E.COLS) / 2); oy = Math.round((H - cell * E.ROWS) / 2);
    cache.clear();
    bg = document.createElement('canvas');
    bg.width = cv.width; bg.height = cv.height;
    const g = bg.getContext('2d');
    g.scale(dpr, dpr);
    for (let r2 = 0; r2 < E.ROWS; r2++) for (let c = 0; c < E.COLS; c++) {
      g.fillStyle = (r2 + c) % 2 ? '#ffffff0d' : '#ffffff06';
      rr(g, ox + c * cell + 2, oy + r2 * cell + 2, cell - 4, cell - 4, cell * 0.22); g.fill();
    }
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ---------- あめの絵 ----------
  function shapePath(g, color, R) {
    g.beginPath();
    if (color === 'red') g.arc(0, 0, R, 0, TAU);
    else if (color === 'yellow') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? R * 0.64 : R * 1.08; g.lineTo(Math.cos(a) * d, Math.sin(a) * d + R * 0.06); } g.closePath(); }
    else if (color === 'blue') rr(g, -R * 0.86, -R * 0.86, R * 1.72, R * 1.72, R * 0.36);
    else if (color === 'green') { for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); }
    else { g.moveTo(0, R * 0.98); g.bezierCurveTo(-R * 1.3, R * 0.05, -R * 1.0, -R * 1.05, 0, -R * 0.45); g.bezierCurveTo(R * 1.0, -R * 1.05, R * 1.3, R * 0.05, 0, R * 0.98); }
  }
  function shine(g, x, y, rx, ry, a) {
    g.save(); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, rx, ry, -0.6, 0, TAU); g.fill(); g.restore();
  }
  function face(g, R, dy, eye) {
    g.fillStyle = '#ff7f9f66';
    g.beginPath(); g.ellipse(-R * 0.5, dy + R * 0.22, R * 0.16, R * 0.1, 0, 0, TAU); g.ellipse(R * 0.5, dy + R * 0.22, R * 0.16, R * 0.1, 0, 0, TAU); g.fill();
    g.fillStyle = eye;
    g.beginPath(); g.ellipse(-R * 0.28, dy, R * 0.1, R * 0.13, 0, 0, TAU); g.ellipse(R * 0.28, dy, R * 0.1, R * 0.13, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(-R * 0.25, dy - R * 0.05, R * 0.035, 0, TAU); g.arc(R * 0.31, dy - R * 0.05, R * 0.035, 0, TAU); g.fill();
    g.strokeStyle = eye; g.lineWidth = R * 0.07; g.lineCap = 'round';
    g.beginPath(); g.arc(0, dy + R * 0.14, R * 0.13, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  }
  function candy(g, color, R) {
    const [base, dark, light] = PAL[color];
    g.lineJoin = 'round';
    shapePath(g, color, R); g.strokeStyle = dark; g.lineWidth = R * 0.34; g.stroke();
    const gr = g.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.25);
    gr.addColorStop(0, light); gr.addColorStop(0.45, base); gr.addColorStop(1, dark);
    shapePath(g, color, R); g.fillStyle = gr; g.fill(); g.strokeStyle = base; g.lineWidth = R * 0.12; g.stroke();
    shine(g, -R * 0.36, -R * 0.44, R * 0.26, R * 0.13, 0.75);
    face(g, color === 'purple' ? R * 0.9 : R, color === 'purple' ? R * 0.05 : R * 0.08, '#3b1630');
  }
  function rocket(g, R, vertical) {
    if (vertical) g.rotate(Math.PI / 2);
    const L = R * 1.02, h = R * 0.46;
    g.fillStyle = '#ffd23f';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * L, -h * 0.5); g.lineTo(s * (L + R * 0.22), 0); g.lineTo(s * L, h * 0.5); g.fill(); }
    rr(g, -L, -h, L * 2, h * 2, h); g.fillStyle = '#5a2350'; g.fill();
    rr(g, -L + R * 0.07, -h + R * 0.07, L * 2 - R * 0.14, h * 2 - R * 0.14, h - R * 0.07);
    const gr = g.createLinearGradient(0, -h, 0, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e4d6ef'); g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    g.fillStyle = '#ff5d8f'; g.fillRect(-L, -h, L * 0.42, h * 2); g.fillRect(L * 0.58, -h, L * 0.42, h * 2);
    g.fillStyle = '#43a8ff'; g.fillRect(-R * 0.1, -h, R * 0.2, h * 2);
    g.restore();
    g.strokeStyle = '#5a2350'; g.lineWidth = R * 0.08; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * R * 0.4, -h * 0.45); g.lineTo(s * R * 0.62, 0); g.lineTo(s * R * 0.4, h * 0.45); g.stroke(); }
  }
  function bomb(g, R) {
    g.strokeStyle = '#c9a26b'; g.lineWidth = R * 0.12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(R * 0.2, -R * 0.7); g.quadraticCurveTo(R * 0.55, -R * 1.1, R * 0.75, -R * 0.85); g.stroke();
    star(g, R * 0.78, -R * 0.88, R * 0.26, '#ffd23f');
    g.fillStyle = '#7d7aa0'; rr(g, -R * 0.08, -R * 0.86, R * 0.42, R * 0.3, R * 0.08); g.fill();
    const gr = g.createRadialGradient(-R * 0.3, -R * 0.2, R * 0.08, 0, R * 0.1, R * 0.95);
    gr.addColorStop(0, '#7a6bc4'); gr.addColorStop(0.5, '#3b2d78'); gr.addColorStop(1, '#1d1442');
    g.beginPath(); g.arc(0, R * 0.12, R * 0.86, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = '#120a2a'; g.lineWidth = R * 0.08; g.stroke();
    shine(g, -R * 0.36, -R * 0.2, R * 0.22, R * 0.11, 0.55);
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(-R * 0.25, R * 0.2, R * 0.12, R * 0.15, 0, 0, TAU); g.ellipse(R * 0.25, R * 0.2, R * 0.12, R * 0.15, 0, 0, TAU); g.fill();
    g.fillStyle = '#1d1442';
    g.beginPath(); g.arc(-R * 0.23, R * 0.23, R * 0.06, 0, TAU); g.arc(R * 0.27, R * 0.23, R * 0.06, 0, TAU); g.fill();
  }
  function star(g, x, y, R, col) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? R * 0.42 : R; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath(); g.fillStyle = col; g.fill();
  }
  function rainbow(g, R, color) {
    const cols = ['#ff5a6e', '#ffd23f', '#4fd67a', '#43a8ff', '#b26bff'];
    for (let i = 0; i < 10; i++) {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.95, i * TAU / 10 - Math.PI / 2, (i + 1) * TAU / 10 - Math.PI / 2); g.closePath();
      g.fillStyle = cols[i % 5]; g.fill();
    }
    g.beginPath(); g.arc(0, 0, R * 0.95, 0, TAU); g.strokeStyle = '#fff'; g.lineWidth = R * 0.12; g.stroke();
    const p = PAL[color] || PAL.purple;
    const gr = g.createRadialGradient(-R * 0.12, -R * 0.15, R * 0.04, 0, 0, R * 0.45);
    gr.addColorStop(0, p[2]); gr.addColorStop(1, p[0]);
    g.beginPath(); g.arc(0, 0, R * 0.42, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = R * 0.1; g.stroke();
    shine(g, -R * 0.42, -R * 0.5, R * 0.22, R * 0.1, 0.8);
    star(g, R * 0.62, -R * 0.66, R * 0.22, '#fff');
  }
  function choco(g, R, hp) {
    rr(g, -R * 0.96, -R * 0.96, R * 1.92, R * 1.92, R * 0.26); g.fillStyle = '#3d2214'; g.fill();
    rr(g, -R * 0.86, -R * 0.86, R * 1.72, R * 1.72, R * 0.2); g.fillStyle = '#6b3d22'; g.fill();
    const s = R * 0.86, gap = R * 0.07;
    for (const [x, y] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      const X = x * s + gap, Y = y * s + gap, w = s - gap * 2;
      rr(g, X, Y, w, w, R * 0.12); g.fillStyle = '#8e5733'; g.fill();
      g.fillStyle = '#b47a4e'; g.fillRect(X + w * 0.15, Y + w * 0.1, w * 0.7, R * 0.06);
    }
    if (hp >= 2) {
      rr(g, -R * 1.0, -R * 1.0, R * 2.0, R * 2.0, R * 0.28);
      const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#f4f2ff'); gr.addColorStop(0.5, '#b9b5d6'); gr.addColorStop(1, '#e9e6f8');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#6e6a92'; g.lineWidth = R * 0.08; g.stroke();
      g.save(); g.clip(); g.strokeStyle = '#ffffff99'; g.lineWidth = R * 0.08;
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * R * 0.6 - R, -R); g.lineTo(i * R * 0.6 + R, R); g.stroke(); }
      g.fillStyle = '#ff5d8f'; g.fillRect(-R, -R * 0.2, R * 2, R * 0.4); g.restore();
      star(g, 0, 0, R * 0.32, '#ffd23f');
    }
  }
  function paint(g, t, size) {
    const R = size * 0.4;
    if (t.type === 'n') candy(g, t.color, R);
    else if (t.type === 'rh' || t.type === 'rv') rocket(g, R, t.type === 'rv');
    else if (t.type === 'bomb') bomb(g, R);
    else if (t.type === 'rainbow') rainbow(g, R, t.color);
    else if (t.type === 'crate') choco(g, R, t.hp);
  }
  function img(t, size) {
    const k = `${t.type}|${t.color}|${t.type === 'crate' ? t.hp : ''}|${size}`;
    let c = cache.get(k);
    if (!c) {
      c = document.createElement('canvas');
      const px = Math.ceil(size * 1.3 * dpr);
      c.width = c.height = px;
      const g = c.getContext('2d');
      g.translate(px / 2, px / 2); g.scale(dpr, dpr);
      paint(g, t, size);
      cache.set(k, c);
    }
    return c;
  }
  function icon(t, css) {
    const c = document.createElement('canvas');
    const d = Math.min(window.devicePixelRatio || 1, 3);
    c.width = c.height = Math.round(css * d);
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2); g.scale(d, d);
    paint(g, t, css * 0.92);
    return c;
  }
  const HINT = { rocket: { type: 'rh' }, bomb: { type: 'bomb' }, rainbow: { type: 'rainbow', color: 'purple' } };

  // ---------- 盤面の上のあめ ----------
  function mkSprite(t, x, y) {
    return { id: t.id, type: t.type, color: t.color, hp: t.hp, x, y, tx: x, ty: y, vy: 0, mode: 'fall', sc: 1, sq: 0, wig: 0, flash: 0, armed: false, dying: 0, gather: false };
  }
  function sync(instant) {
    const fresh = new Array(E.COLS).fill(0), alive = new Set();
    for (let r = 0; r < E.ROWS; r++) for (let c = 0; c < E.COLS; c++) { const t = st.grid[r][c]; if (t && !sprites.has(t.id)) fresh[c]++; }
    for (let r = 0; r < E.ROWS; r++) for (let c = 0; c < E.COLS; c++) {
      const t = st.grid[r][c];
      if (!t) continue;
      alive.add(t.id);
      let s = sprites.get(t.id);
      if (!s) { s = mkSprite(t, c, instant ? r : r - fresh[c] - 0.6); sprites.set(t.id, s); }
      s.type = t.type; s.color = t.color; s.hp = t.hp; s.armed = false;
      s.tx = c; s.ty = r;
      s.mode = (Math.abs(s.x - c) > 0.01 || s.y > r + 0.01) ? 'slide' : 'fall';
    }
    for (const [id, s] of sprites) if (!alive.has(id) && !s.dying && !s.gather) sprites.delete(id);
  }
  function settled() {
    return new Promise((res) => { waiters.push({ res, until: performance.now() + 2500 }); });
  }
  const isCalm = () => { for (const s of sprites.values()) if (s.dying || s.gather || Math.abs(s.x - s.tx) > 0.01 || Math.abs(s.y - s.ty) > 0.01) return false; return true; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- 効果 ----------
  const px = (c) => ox + (c + 0.5) * cell, py = (r) => oy + (r + 0.5) * cell;
  function burst(s, color, n) {
    const x = px(s.x), y = py(s.y);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = cell * (2 + Math.random() * 4);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cell * 2, life: 0, max: 0.4 + Math.random() * 0.3, color: i % 4 === 3 ? '#ffffff' : color, r: cell * (0.06 + Math.random() * 0.07) });
    }
  }
  function applyItem(it) {
    const s = sprites.get(it.id);
    if (!s) return;
    if (it.k === 'pop') { s.dying = 0.001; burst(s, PAL[it.color] ? PAL[it.color][0] : '#fff', 7); }
    else if (it.k === 'fire') { s.dying = 0.001; s.flash = 1; burst(s, '#fff3b0', 10); }
    else if (it.k === 'arm') { s.armed = true; }
    else if (it.k === 'gather') { s.gather = true; s.tx = it.c; s.ty = it.r; s.mode = 'slide'; }
    else if (it.k === 'conv') { s.type = it.type; s.flash = 1; s.sc = 1.35; }
    else if (it.k === 'hit') { s.hp = it.hp; burst(s, '#8e5733', 8); if (it.hp <= 0) s.dying = 0.001; else { s.wig = 1; s.flash = 0.6; } }
  }
  function popup(text, r, c) { pops.push({ text, x: px(c), y: py(r), life: 0 }); }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000);
    } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    const noise = (dur, freq, vol) => {
      const b = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
      s.connect(f).connect(g).connect(ac.destination); s.start();
    };
    const base = 520 * 2 ** (Math.min(n || 2, 12) / 14);
    if (kind === 'pop') { tone(base, base * 1.7, 0.12, 0, 'sine', 0.22); tone(base * 1.5, base * 2.2, 0.08, 0.03, 'triangle', 0.08); }
    else if (kind === 'nope') tone(200, 150, 0.12, 0, 'triangle', 0.15);
    else if (kind === 'make') [0, 0.07, 0.14].forEach((a, i) => tone(660 * 1.26 ** i, 700 * 1.26 ** i, 0.12, a, 'triangle', 0.15));
    else if (kind === 'zip') { tone(1200, 240, 0.3, 0, 'sawtooth', 0.05); noise(0.3, 3000, 0.15); }
    else if (kind === 'boom') { noise(0.5, 900, 0.5); tone(120, 50, 0.4, 0, 'sine', 0.3); }
    else if (kind === 'zap') { for (let i = 0; i < 5; i++) tone(900 + i * 220, 1400 + i * 220, 0.08, i * 0.04, 'square', 0.04); }
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => tone(523 * [1, 1.26, 1.5, 2, 2.52][i], 523 * [1, 1.26, 1.5, 2, 2.52][i], 0.25, a, 'triangle', 0.16));
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
    else if (kind === 'shuffle') for (let i = 0; i < 6; i++) tone(500 + Math.random() * 500, 700, 0.06, i * 0.05, 'triangle', 0.06);
  }

  // ---------- 動きの再生 ----------
  async function play(res) {
    for (let i = 0; i < res.waves.length; i++) {
      const w = res.waves[i];
      let maxD = 0, popped = 0;
      for (const it of w.items) {
        maxD = Math.max(maxD, it.d || 0);
        if (it.k === 'pop' || it.k === 'gather') popped++;
        if (it.d) setTimeout(() => applyItem(it), it.d); else applyItem(it);
      }
      for (const f of w.fx) fxs.push(Object.assign({ life: 0 }, f));
      const ks = new Set(w.fx.map((f) => f.k));
      if (ks.has('flash') || ks.has('ring')) snd('boom');
      else if (ks.has('row') || ks.has('col')) snd('zip');
      else if (ks.has('zap')) snd('zap');
      else if (popped) snd('pop', popped);
      if (i === 0 && res.created) {
        await sleep(150);
        const cr = res.created, s = mkSprite(cr, cr.c, cr.r);
        s.sc = 0.2; s.flash = 1;
        sprites.set(cr.id, s);
        snd('make');
      }
      await sleep(maxD + 170);
    }
    if (res.points && res.r != null) popup('+' + res.points, res.r, res.c);
    hud();
    sync(false);
    await settled();
  }

  async function doTap(r, c) {
    const res = E.tap(st, r, c);
    if (!res) return;
    if (res.nope) { const s = sprites.get(st.grid[r][c].id); if (s) s.wig = 1; snd('nope'); return; }
    busy = true; hintMap = null;
    await play(res);
    await after();
    busy = false;
  }

  async function after() {
    persist();
    if (st.status === 'won') return winSeq();
    if (st.status === 'lost') { snd('lose'); hud(); return showLose(); }
    if (E.ensureMoves(st)) { toast('シャッフル'); snd('shuffle'); sync(false); await settled(); persist(); }
    hintMap = E.hints(st);
  }

  async function winSeq() {
    const f = st.moves / st.movesTotal;
    const stars = st.extraUsed ? 1 : f >= 0.3 ? 3 : f >= 0.12 ? 2 : 1;
    const before = starsOf(st.stage);
    if (stars > before) save.starsBy[st.stage] = stars;
    save.stars = totalStars();
    if (!st.replay) {
      save.stage = st.stage + 1;
      save.best.stage = Math.max(save.best.stage, save.stage);
    }
    persist();
    cloudNow();
    hud();
    toast('クリア！'); snd('win');
    await sleep(1000);
    if (st.moves > 0) { const b = E.bonus(st); hud(); await play(b); await sleep(250); }
    for (let i = 0; i < 4; i++) { const fr = E.fireAll(st); if (!fr) break; await play(fr); }
    persist(); hud();
    showWin(stars, before);
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), clock = 0;
  function update(dt) {
    clock += dt;
    for (const [id, s] of sprites) {
      if (s.dying) { s.dying += dt; if (s.dying > 0.2) sprites.delete(id); continue; }
      if (s.gather || s.mode === 'slide') {
        const k = 1 - Math.exp(-dt * (s.gather ? 26 : 14));
        s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
        if (Math.abs(s.x - s.tx) < 0.02 && Math.abs(s.y - s.ty) < 0.02) {
          s.x = s.tx; s.y = s.ty;
          if (s.gather) { sprites.delete(id); continue; }
          s.mode = 'fall';
        }
      } else if (s.y < s.ty) {
        s.vy += 70 * dt; s.y += s.vy * dt; s.x = s.tx;
        if (s.y >= s.ty) { s.y = s.ty; if (s.vy > 3) s.sq = 0.16 * Math.min(1, s.vy / 14); s.vy = 0; }
      }
      s.sq = Math.max(0, s.sq - dt * 1.3);
      s.wig = Math.max(0, s.wig - dt * 3);
      s.flash = Math.max(0, s.flash - dt * 2.5);
      s.sc += (1 - s.sc) * (1 - Math.exp(-dt * 12));
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt; p.vy += cell * 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) parts.splice(i, 1);
    }
    for (let i = fxs.length - 1; i >= 0; i--) { fxs[i].life += dt; if (fxs[i].life > 0.5) fxs.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 0.9) pops.splice(i, 1); }
    if (waiters.length) {
      const now = performance.now(), calm = isCalm();
      for (let i = waiters.length - 1; i >= 0; i--) if (calm || now > waiters[i].until) { waiters[i].res(); waiters.splice(i, 1); }
    }
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (bg) ctx.drawImage(bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(ox - cell * 0.2, oy - cell * 0.2, cell * (E.COLS + 0.4), cell * (E.ROWS + 0.4)); ctx.clip();
    const order = [...sprites.values()].sort((a, b) => (a.dying ? 1 : 0) - (b.dying ? 1 : 0) || (a.gather ? 1 : 0) - (b.gather ? 1 : 0));
    const pulse = 1 + Math.sin(clock * 5) * 0.08;
    for (const s of order) {
      if (s.y < -0.6) continue;
      const x = px(s.x), y = py(s.y), im = img(s, cell);
      let sc = s.sc, a = 1;
      if (s.dying) { sc *= 1 + s.dying * 1.6; a = Math.max(0, 1 - s.dying / 0.2); }
      if (s.armed) sc *= 1.1 + Math.sin(clock * 30) * 0.06;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x, y + cell * 0.4);
      ctx.scale(sc * (1 + s.sq), sc * (1 - s.sq));
      ctx.translate(0, -cell * 0.4);
      if (s.wig) ctx.rotate(Math.sin(clock * 45) * s.wig * 0.22);
      if (s.flash || s.armed) {
        const fa = s.armed ? 0.8 : s.flash;
        const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 0.7);
        gr.addColorStop(0, `rgba(255,250,220,${fa})`); gr.addColorStop(1, 'rgba(255,250,220,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, cell * 0.7, 0, TAU); ctx.fill();
      }
      ctx.drawImage(im, -im.width / dpr / 2, -im.height / dpr / 2, im.width / dpr, im.height / dpr);
      ctx.restore();
      const h = !busy && hintMap && hintMap.get(s.id);
      if (h) {
        const hi = img(HINT[h], cell * 0.5), sz = hi.width / dpr * pulse;
        ctx.beginPath(); ctx.arc(x + cell * 0.28, y + cell * 0.28, cell * 0.21 * pulse, 0, TAU); ctx.fillStyle = '#ffffffe6'; ctx.fill();
        ctx.drawImage(hi, x + cell * 0.28 - sz / 2, y + cell * 0.28 - sz / 2, sz, sz);
      }
    }
    ctx.restore();
    for (const f of fxs) drawFx(f);
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `800 ${Math.round(cell * 0.5)}px "M PLUS Rounded 1c", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pops) {
      const a = Math.min(1, 2 * (1 - p.life / 0.9)), yy = p.y - p.life * cell * 1.4;
      ctx.globalAlpha = a; ctx.lineWidth = cell * 0.12; ctx.strokeStyle = '#3b1630'; ctx.strokeText(p.text, p.x, yy);
      ctx.fillStyle = '#fff4b8'; ctx.fillText(p.text, p.x, yy);
    }
    ctx.globalAlpha = 1;
  }

  function drawFx(f) {
    const t = f.life, a = Math.max(0, 1 - t / 0.5);
    ctx.save();
    if (f.k === 'row' || f.k === 'col') {
      const horiz = f.k === 'row', len = horiz ? E.COLS : E.ROWS;
      const x0 = horiz ? ox : px(f.c) - cell * 0.4, y0 = horiz ? py(f.r) - cell * 0.4 : oy;
      ctx.globalAlpha = a * 0.55; ctx.fillStyle = '#fff6c8';
      ctx.fillRect(x0, y0, horiz ? cell * len : cell * 0.8, horiz ? cell * 0.8 : cell * len);
      ctx.globalAlpha = a;
      const d = t * 38;
      for (const s of [-1, 1]) {
        const hx = horiz ? px(f.c + s * d) : px(f.c), hy = horiz ? py(f.r) : py(f.r + s * d);
        const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, cell * 0.6);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#ffd23f'); gr.addColorStop(1, 'rgba(255,93,143,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(hx, hy, cell * 0.6, 0, TAU); ctx.fill();
      }
    } else if (f.k === 'ring') {
      const rad = (f.rad + 0.7) * cell * Math.min(1, t / 0.25);
      ctx.globalAlpha = a; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = cell * 0.25 * a;
      ctx.beginPath(); ctx.arc(px(f.c), py(f.r), rad, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#fff6c8'; ctx.fill();
    } else if (f.k === 'zap') {
      ctx.globalAlpha = a; ctx.strokeStyle = (PAL[f.color] || PAL.purple)[2]; ctx.lineWidth = cell * 0.08; ctx.lineCap = 'round';
      for (const [y, x] of f.to) { ctx.beginPath(); ctx.moveTo(px(f.c), py(f.r)); ctx.lineTo(px(x), py(y)); ctx.stroke(); }
    } else if (f.k === 'flash') {
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#fffbea'; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (due(now)) draw();
    requestAnimationFrame(frame);
  }

  // ---------- 上下の表示 ----------
  let goalSig = '';
  const prevLeft = {};
  function hud() {
    const stage = st.mode === 'stage';
    $('lvLabel').textContent = st.replay ? 'やりなおし' : stage ? 'ステージ' : 'モード';
    $('lvNum').textContent = stage ? st.stage : 'のんびり';
    $('lvNum').classList.toggle('small', !stage);
    $('moves').textContent = stage ? st.moves : '∞';
    $('movesUnit').textContent = stage ? '手' : '手数なし';
    $('movesBox').classList.toggle('low', stage && st.status === 'play' && st.moves <= 5);
    $('movesBox').classList.toggle('relax', !stage);
    $('score').textContent = st.score.toLocaleString('ja-JP');
    const box = $('goals');
    if (!stage) {
      const best = Math.max(save.best.relax, st.score);
      box.innerHTML = `<div class="goal best"><span>ベスト</span><b>${best.toLocaleString('ja-JP')}</b></div>`;
      goalSig = '';
      return;
    }
    const sig = st.stage + ':' + st.goals.map((g) => g.key).join(',') + ':' + st.goals.map((g) => g.need).join(',');
    if (sig !== goalSig) {
      goalSig = sig;
      box.innerHTML = '';
      for (const g of st.goals) {
        const d = document.createElement('div');
        d.className = 'goal'; d.dataset.k = g.key;
        d.setAttribute('aria-label', NAMES[g.key]);
        d.appendChild(icon(g.key === 'crate' ? { type: 'crate', hp: 1 } : { type: 'n', color: g.key }, 34));
        d.appendChild(document.createElement('b'));
        box.appendChild(d);
        prevLeft[g.key] = g.left;
      }
    }
    for (const g of st.goals) {
      const d = box.querySelector(`[data-k="${g.key}"]`);
      d.querySelector('b').textContent = g.left > 0 ? g.left : '';
      d.classList.toggle('done', g.left <= 0);
      if (prevLeft[g.key] !== g.left) { d.classList.remove('bump'); void d.offsetWidth; d.classList.add('bump'); prevLeft[g.key] = g.left; }
    }
  }

  let toastT = 0;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1100);
  }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions, art) {
    card.innerHTML = html;
    acts = actions;
    if (art) { const slot = card.querySelector('.art'); if (slot) art(slot); }
    sheet.hidden = false;
    const b = card.querySelector('button.main') || card.querySelector('button');
    if (b) b.focus({ preventScroll: true });
  }
  function close() { sheet.hidden = true; }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (b && acts[b.dataset.a]) acts[b.dataset.a]();
  });

  function artCandies(slot) {
    const row = [{ type: 'n', color: 'red' }, { type: 'n', color: 'yellow' }, { type: 'rh' }, { type: 'n', color: 'blue' }, { type: 'n', color: 'green' }, { type: 'n', color: 'purple' }];
    slot.style.display = 'flex'; slot.style.justifyContent = 'center'; slot.style.alignItems = 'center'; slot.style.gap = '2px';
    row.forEach((t, i) => { const c = icon(t, 54); c.style.width = c.style.height = '54px'; c.style.transform = `translateY(${i % 2 ? 10 : -6}px) rotate(${(i - 2.5) * 6}deg)`; slot.appendChild(c); });
  }

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const sg = save.games.stage, cont = slotOf(st) === 'stage' ? st : sg;
    const stageNo = cont && cont.status !== 'won' ? cont.stage : save.stage;
    const replay = slotOf(st) === 'replay' && st.status !== 'won';
    const stageMain = st.mode === 'stage' && !replay;
    const cleared = save.stage - 1;
    dialog(`
      <div class="art"></div>
      <h2>あめだまポップ</h2>
      <p class="sub">同じ色のあめが2つ以上つながったところをタップ</p>
      <div class="btns">
        ${replay ? `<button type="button" data-a="back" class="main">${first ? 'やりなおしのつづき' : 'やりなおしにもどる'}（ステージ ${st.stage}）</button>` : ''}
        <button type="button" data-a="stage" class="${stageMain ? 'main' : ''}">ステージ ${stageNo} ${stageMain && !first ? 'にもどる' : 'をあそぶ'}</button>
        ${cleared > 0 ? '<button type="button" data-a="pick">クリアしたステージをえらぶ</button>' : ''}
        <button type="button" data-a="relax" class="${stageMain || replay ? '' : 'main'}">のんびりモード${stageMain || replay || first ? '' : 'にもどる'}</button>
        <button type="button" data-a="help">あそびかた</button>
        ${accountBtn()}
        ${st.mode === 'relax' ? '<button type="button" data-a="fresh">のんびり：新しい盤面にする</button>' : ''}
      </div>
      <p class="sub">これまでの星 ${save.stars}${cleared > 0 ? ` / ${cleared * 3}` : ''}　・　のんびりのベスト ${Math.max(save.best.relax, st.mode === 'relax' ? st.score : 0).toLocaleString('ja-JP')}</p>`,
    {
      back: () => { close(); if (st.status === 'lost') showLose(); },
      stage: () => { close(); switchMode('stage'); },
      pick: () => showPick(false, first),
      relax: () => { close(); switchMode('relax'); },
      account: () => accountAct(),
      help: () => showHelp(first),
      fresh: () => { close(); st = E.newGame('relax'); dropIn(); }
    }, artCandies);
  }

  function showHelp(first) {
    const li = (t, text) => `<li style="display:flex;gap:10px;align-items:center"><span data-ic="${t}"></span><span>${text}</span></li>`;
    dialog(`
      <h2>あそびかた</h2>
      <ul style="list-style:none;padding:0">
        ${li('n', '同じ色のあめが<b>2つ以上</b>つながったところをタップすると消えます。')}
        ${li('rh', '<b>5〜6個</b>でロケット。横か縦の1列を消します。')}
        ${li('bomb', '<b>7〜8個</b>でばくだん。まわりをまとめて消します。')}
        ${li('rainbow', '<b>9個以上</b>でにじ玉。まんなかの色のあめを全部消します。')}
        ${li('combo', '特別なあめどうしが<b>となり</b>にあるときにタップすると、合体してもっと大きく消えます。')}
        ${li('crate', 'チョコは、となりであめを消すか、特別なあめで割れます。銀紙つきは2回。')}
      </ul>
      <p class="sub">大きな組には、できるもののしるしが出ます。ステージは目標を手数内に集めるとクリアで、残った手はロケットになってボーナスになります。盤面は毎回ランダムで、ステージはどこまでも続きます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(first) });
    const ic = { n: { type: 'n', color: 'red' }, rh: { type: 'rh' }, bomb: { type: 'bomb' }, rainbow: { type: 'rainbow', color: 'blue' }, combo: { type: 'rv' }, crate: { type: 'crate', hp: 2 } };
    card.querySelectorAll('[data-ic]').forEach((s) => { const c = icon(ic[s.dataset.ic], 40); c.style.width = c.style.height = '40px'; c.style.flex = 'none'; s.replaceWith(c); });
  }

  // クリアしたステージの一覧。星の数を見て、えらんだステージを新しい盤面でもう一度あそぶ
  function showPick(onlyShort, first) {
    const cleared = save.stage - 1;
    const lg = save.legacy;
    const list = [];
    for (let n = 1; n <= cleared; n++) {
      const k = starsOf(n), unknown = !k && lg && n <= lg.n;
      if (onlyShort && k >= 3) continue;
      list.push(`<button type="button" class="st${k >= 3 ? ' full' : ''}" data-a="go" data-n="${n}" aria-label="ステージ ${n}、${unknown ? '星の記録なし' : '星 ' + k}">
        <b>${n}</b><span>${unknown ? '<em>記録なし</em>' : [1, 2, 3].map((i) => i <= k ? '<i>★</i>' : '★').join('')}</span></button>`);
    }
    const short = (() => { let c = 0; for (let n = 1; n <= cleared; n++) if (starsOf(n) < 3) c++; return c; })();
    dialog(`
      <h2>ステージをえらぶ</h2>
      <p class="sub">クリアしたステージを、新しい盤面でもう一度あそべます。星がふえると記録が更新されます（先のステージの進み具合はそのまま）。</p>
      <div class="seg" role="group" aria-label="表示するステージ">
        <button type="button" data-a="all" aria-pressed="${!onlyShort}">ぜんぶ</button>
        <button type="button" data-a="short" aria-pressed="${onlyShort}">星3つ未満（${short}）</button>
      </div>
      <div class="picks">${list.join('') || '<p class="sub">ぜんぶ星3つです！</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    {
      all: () => showPick(false, first),
      short: () => showPick(true, first),
      go: () => {},
      back: () => showMenu(first)
    });
    card.querySelectorAll('[data-a=go]').forEach((b) => b.addEventListener('click', () => startReplay(+b.dataset.n)));
    const firstShort = card.querySelector('.picks .st:not(.full)');
    if (firstShort && !onlyShort) firstShort.scrollIntoView({ block: 'nearest' });
  }
  function startReplay(n) {
    close();
    save.games[slotOf(st)] = st;
    save.mode = 'replay';
    st = replayGame(n);
    dropIn();
  }

  function showWin(stars, before) {
    const replay = !!st.replay;
    const up = stars > before && before > 0;
    dialog(`
      <div class="stars">${[1, 2, 3].map((i) => i <= stars ? '<i>★</i>' : '★').join('')}</div>
      <h2>ステージ ${st.stage} クリア</h2>
      <p>スコア <b>${st.score.toLocaleString('ja-JP')}</b></p>
      ${replay ? `<p>${up ? `<b>記録更新！</b>（星 ${before} → ${stars}）` : stars > before ? `星 ${stars} を記録しました` : `このステージの記録は星 ${before}`}</p>` : ''}
      <p class="sub">これまでの星 ${save.stars} / ${(save.stage - 1) * 3}</p>
      <div class="btns">${replay
        ? `${stars < 3 ? '<button type="button" class="main" data-a="again">もう一度（新しい盤面）</button>' : ''}
           <button type="button" class="${stars < 3 ? '' : 'main'}" data-a="pick">ステージをえらぶ</button>
           <button type="button" data-a="cont">ステージ ${(save.games.stage && save.games.stage.status !== 'won' ? save.games.stage.stage : save.stage)} のつづきへ</button>`
        : '<button type="button" class="main" data-a="next">つぎのステージへ</button><button type="button" data-a="menu">メニュー</button>'}</div>`,
    {
      next: () => { close(); st = E.newGame('stage', save.stage); dropIn(); },
      menu: () => { st = E.newGame('stage', save.stage); dropIn(); showMenu(false); },
      again: () => { close(); st = replayGame(st.stage); dropIn(); },
      pick: () => { delete save.games.replay; showPick(false, false); },
      cont: () => { close(); delete save.games.replay; switchMode('stage'); }
    });
  }

  function showLose() {
    const left = st.goals.filter((g) => g.left > 0);
    dialog(`
      <h2>あと少し！</h2>
      <p>手数がなくなりました。のこりは</p>
      <div class="left">${left.map((g) => `<div class="goal" data-k="${g.key}"><b>${g.left}</b></div>`).join('')}</div>
      <div class="btns">
        ${st.extraUsed ? '' : '<button type="button" class="main" data-a="more">+5手でつづける</button>'}
        <button type="button" class="${st.extraUsed ? 'main' : ''}" data-a="retry">新しい盤面でやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { close(); E.addMoves(st, 5); persist(); hud(); hintMap = E.hints(st); },
      retry: () => { close(); st = st.replay ? replayGame(st.stage) : E.newGame('stage', st.stage); dropIn(); },
      menu: () => showMenu(false)
    });
    card.querySelectorAll('.left .goal').forEach((d) => {
      const k = d.dataset.k, c = icon(k === 'crate' ? { type: 'crate', hp: 1 } : { type: 'n', color: k }, 34);
      c.style.width = c.style.height = '34px';
      d.prepend(c);
    });
  }

  function dropIn() {
    sprites.clear(); parts.length = 0; fxs.length = 0; pops.length = 0;
    hintMap = null; busy = true;
    sync(false); hud(); persist();
    settled().then(() => { busy = false; hintMap = E.hints(st); });
  }

  function switchMode(m) {
    if (slotOf(st) === m) { if (st.status === 'lost') showLose(); return; }
    save.games[slotOf(st)] = st;
    save.mode = m;
    st = loadGame(m);
    dropIn();
    if (st.status === 'lost') setTimeout(showLose, 600);
  }

  // ---------- 入力 ----------
  cv.addEventListener('pointerdown', (e) => {
    if (busy || !sheet.hidden || !st) return;
    const r = cv.getBoundingClientRect();
    const c = Math.floor((e.clientX - r.left - ox) / cell), rw = Math.floor((e.clientY - r.top - oy) / cell);
    if (c < 0 || c >= E.COLS || rw < 0 || rw >= E.ROWS) return;
    if (st.status === 'lost') return showLose();
    doTap(rw, c);
  });
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする。
  // 2回目のタップでの拡大だけを止めて、そのタップはボタンを押したことにする（まわす・ボタンの連打がそのまま効く）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400;
    lastTouchEnd = now;
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('pop', 3); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }


  // ---------- Claude のアカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。クリアしたときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() {
    if (!cloudRef) return;
    cloudDirty = true;
    if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY);
  }
  // すぐにアカウントへ保存する（クリアしたとき・画面を閉じたとき）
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
    try { await cloudRef.set({ save: JSON.stringify((save.games[slotOf(st)] = st, save)), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('amedama');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/amedama') : null;
  }
  const progress = (x) => ((x.best && x.best.stage) || x.stage || 1) * 1e6 + (x.stars || 0);
  // login：あとからログインしたとき。進んでいるほうの保存で続ける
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
        // この端末に保存がなかったとき、またはアカウントの保存のほうが新しいときは、そちらで続ける
        const newer = (remote && (remote.at || 0) > (save.at || 0));
        const ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : (bootFresh || newer))) {
          while (busy) await sleep(200);
          save = Object.assign({ v: 1, mode: 'stage', stage: 1, best: { stage: 1, relax: 0 }, stars: 0, sound: true, games: {} }, remote);
          fixStars();
          localSave();
          st = loadGame(save.mode);
          soundLabel(); dropIn();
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
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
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
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = Object.assign(save, s, { best: Object.assign({}, save.best, s.best), games: s.games || {} });
    else bootFresh = true;
    fixStars();
    if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => { save.games[slotOf(st)] = st; return { save }; });
    st = loadGame(save.mode);
    layout();
    new ResizeObserver(layout).observe($('jar'));
    soundLabel();
    dropIn();
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
