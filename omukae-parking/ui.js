// おむかえパーキング：画面（canvas への描画・車とお客さんの動き・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => evq.length || hops.length || parts.length || qv !== dq || vis.some((v) => v.p === 'drive' || v.p === 'leave' || v.bump || v.shake > 0 || v.pop > 0);
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'omukae-parking-v1';
  const TAU = Math.PI * 2;
  const validGame = (g) => g && Array.isArray(g.cars) && g.cars.length && Array.isArray(g.queue) && Array.isArray(g.slots) && g.status !== 'clear' && (g.mode === 'level' || g.mode === 'daily') &&
    g.cars.every((c) => E.KINDS[c.k] && (c.len === 2 || c.len === 3));
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, met: {}, seen: 0, games: { level: null, daily: null },
    daily: { stars: 0, streak: 0, last: '', days: 0 }, stats: { people: 0, cars: 0, cleared: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function syncCur() { if (st && st.status !== 'clear') { save.games[st.mode] = { ...st, grid: undefined, hist: st.hist.slice(-3) }; save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s);
    for (const k of ['daily', 'stats', 'games', 'stars', 'met']) out[k] = Object.assign(fresh()[k], s[k] || {});
    for (const k of Object.keys(out.games)) if (!validGame(out.games[k])) out.games[k] = null;
    return out;
  }

  // ---------- 絵 ----------
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const tri = (g, a, b, c, d, e, f, col) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fillStyle = col; g.fill(); };
  // どうぶつの顔（まん中が原点、R は顔の半径）。色が見分けにくくても、かたちで分かるようにする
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
  const cache = new Map();
  function faceSp(k) {
    let c = cache.get(k);
    if (!c) { c = document.createElement('canvas'); c.width = c.height = 144; const g = c.getContext('2d'); g.translate(72, 84); face(g, k, 40); cache.set(k, c); }
    return c;
  }
  const putFace = (g, k, x, y, R) => { const u = R / 40; g.drawImage(faceSp(k), x - 72 * u, y - 84 * u, 144 * u, 144 * u); };
  // 車（まん中が原点、前は上。w ははば、L は長さ）。a は車の向き（顔とあかりの向きを直すために使う）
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
  function carCanvas(k, w, len) {
    const L = w * len * 1.12, c = document.createElement('canvas'), d = 2; c.width = (w + 8) * d; c.height = (L + 8) * d; c.style.width = w + 8 + 'px'; c.style.height = L + 8 + 'px';
    const g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2 + 4, L / 2 + 4); drawCar(g, { k, len }, w, L, 0, {}); return c;
  }
  function faceCanvas(k, w) {
    const c = document.createElement('canvas'), d = 2; c.width = c.height = w * d; c.style.width = c.style.height = w + 'px';
    const g = c.getContext('2d'); g.scale(d, d); if (k < 0) { oval(g, w / 2, w / 2, w * 0.3, w * 0.3, '#c5d2de'); } else putFace(g, k, w / 2, w * 0.58, w * 0.29); return c;
  }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, cell = 40, G = {};
  function layout() {
    const r = $('table').getBoundingClientRect();
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    place(); snap();
  }
  function place() {
    if (!st) return;
    const pd = Math.max(20, Math.min(30, H * 0.042, W / 13)), qH = pd * 3.2;                 // お客さんの列
    const n = st.slots.length, sw = Math.min((W - 12) / Math.max(n, 5), 78), sH = Math.min(sw * 1.62, H * 0.17);   // のりば
    const top = qH + sH + 6;
    cell = Math.min((W - 8) / (st.cols + 1.7), (H - top - 6) / (st.rows + 1.9), 66);
    const lw = st.cols * cell, lh = st.rows * cell, rw = cell * 0.85;
    const free = H - top - lh - rw * 2, ly = top + rw + Math.max(0, Math.min(free * 0.5, 30)), lx = (W - lw) / 2;
    const w0 = cell * 0.8, k = Math.min(sw * 0.62 / w0, (sH - 12) / (cell * 3 - cell * 0.16));
    G = { pd, qH, sw, sH, sx: (i) => W / 2 + (i - (n - 1) / 2) * sw, sy: qH + sH / 2, lx, ly, lw, lh, rw, ry: ly - rw * 0.55, by: ly + lh + rw * 0.55, xl: lx - rw * 0.55, xr: lx + lw + rw * 0.55, w0, k };
    // 列の道：左上のりばの前が先頭。右へのびて、上の段で左へもどる
    G.per = Math.floor((W - pd * 1.6) / pd);
  }
  const L0 = (c) => c.len * cell - cell * 0.16;
  const home = (c) => (c.d % 2 ? { x: G.lx + (c.c + c.len / 2) * cell, y: G.ly + (c.r + 0.5) * cell } : { x: G.lx + (c.c + 0.5) * cell, y: G.ly + (c.r + c.len / 2) * cell });
  function qPos(i) {   // 列の i 番目（小数もある）の足もと
    const { pd, per } = G, x0 = pd * 1.1, y1 = G.qH - pd * 0.55, y2 = y1 - pd * 1.35, turn = 1.35;
    if (i <= per - 1) return [x0 + i * pd, y1];
    if (i <= per - 1 + turn) { const f = (i - per + 1) / turn, a = f * Math.PI; return [x0 + (per - 1) * pd + Math.sin(a) * pd * 0.45, y1 + (y2 - y1) * (1 - Math.cos(a)) / 2]; }
    return [x0 + (per - 1) * pd - (i - per + 1 - turn) * pd, y2];
  }

  // ---------- 見た目の状態（ルールの状態を、順番に追いかけて動かす） ----------
  let vis = [], evq = [], hops = [], qv = 0, dq = 0, slotQ = [], evT = 0;
  function snap() {
    if (!st) return;
    evq = []; hops = []; dq = st.q; qv = st.q;
    slotQ = st.slots.map((i) => (i < 0 ? [] : [i]));   // のりばごとの、入る順番（速くタップしても、先に決まった車から入る）
    vis = st.cars.map((c, i) => {
      const s = st.slots.indexOf(i), h = home(c);
      if (c.s === 0) return { p: 'lot', x: h.x, y: h.y, a: c.d * Math.PI / 2, k: 1, n: 0, bump: null };
      if (c.s === 1 && s >= 0) return { p: 'park', x: G.sx(s), y: G.sy, a: 0, k: G.k, n: c.n, bump: null };
      return { p: 'gone', x: 0, y: 0, a: 0, k: 1, n: c.n, bump: null };
    });
  }
  function drive(i, slot) {
    const c = st.cars[i], v = vis[i], X = G.sx(slot), pts = [[v.x, v.y]];
    if (c.d === 1) pts.push([G.xr, v.y], [G.xr, G.ry]);
    else if (c.d === 3) pts.push([G.xl, v.y], [G.xl, G.ry]);
    else if (c.d === 0) pts.push([v.x, G.ry]);
    else { const left = v.x + X < W, x = left ? G.xl : G.xr; pts.push([v.x, G.by], [x, G.by], [x, G.ry]); }
    pts.push([X, G.ry], [X, G.sy]);
    run(v, pts); v.p = 'drive'; v.slot = slot; slotQ[slot].push(i); v.hold = v.len - (G.ry - G.sy); v.a = c.d * Math.PI / 2;
  }
  function run(v, pts) { v.pts = pts; v.seg = []; v.len = 0; for (let j = 1; j < pts.length; j++) { const l = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); v.seg.push(l); v.len += l; } v.s = 0; v.sp = cell * 6; }
  function along(v) { let s = v.s; for (let j = 0; j < v.seg.length; j++) { const l = v.seg[j]; if (s <= l || j === v.seg.length - 1) { const f = l ? Math.min(1, s / l) : 1, a = v.pts[j], b = v.pts[j + 1]; v.x = a[0] + (b[0] - a[0]) * f; v.y = a[1] + (b[1] - a[1]) * f; return l ? Math.atan2(b[0] - a[0], -(b[1] - a[1])) : v.a; } s -= l; } return v.a; }
  const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'drive') { tone(110, 220, 0.3, 0, 'sawtooth', 0.05); tone(500, 760, 0.07, 0, 'triangle', 0.12); }
    else if (kind === 'bump') { tone(170, 90, 0.12, 0.08, 'square', 0.07); tone(420, 415, 0.16, 0.16, 'square', 0.04); tone(530, 525, 0.16, 0.16, 'square', 0.04); }
    else if (kind === 'on') tone(620 * 1.06 ** (n || 0), 800 * 1.06 ** (n || 0), 0.08, 0, 'triangle', 0.12);
    else if (kind === 'go') [0, 0.08, 0.16].forEach((a, i) => tone(700 * 1.26 ** i, 720 * 1.26 ** i, 0.14, a, 'triangle', 0.12));
    else if (kind === 'tool') tone(400, 800, 0.15, 0, 'sine', 0.15);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  let clock = 0, hintCar = -1, endWait = false;
  const parts = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden || !st || busy || st.status !== 'play') return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = -1, bd = 1e9;
    st.cars.forEach((c, i) => {
      if (c.s !== 0) return;
      const h = home(c), hw = (c.d % 2 ? c.len : 1) * cell / 2, hh = (c.d % 2 ? 1 : c.len) * cell / 2;
      const dx = Math.max(0, Math.abs(x - h.x) - hw), dy = Math.max(0, Math.abs(y - h.y) - hh), d = Math.hypot(dx, dy);
      if (d < cell * 0.3 && d < bd) { bd = d; best = i; }
    });
    if (best >= 0) tapCar(best);
  });
  function tapCar(i) {
    const c = st.cars[i], v = vis[i];
    if (v.bump) return;
    const b = E.blocker(st, c);
    if (b >= 0) { v.bump = { t: 0, d: E.gap(st, c) * cell + cell * 0.1, hit: b }; snd('bump'); return; }
    const hidWas = st.hid.length, res = E.tap(st, i);
    if (!res) return;
    hintCar = -1;
    drive(i, res.slot); snd('drive');
    evq.push({ t: 'arrive', car: i }, ...res.ev);
    if (st.hid.length < hidWas) st.cars.forEach((q, j) => { if (vis[j].hid && !st.hid.includes(j)) { const h = home(q); burst(h.x, h.y, '#fff', 8); } });
    save.stats.cars++;
    for (const q of res.ev) if (q.t === 'on') { save.stats.people++; save.met[q.k] = (save.met[q.k] || 0) + 1; }
    if (st.status !== 'play') endWait = true;
    hud(); persist();
  }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 150; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.5 + Math.random() * 0.4, c: i % 3 ? col : '#fff', r: 2 + Math.random() * 3 }); }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), onN = 0;
  function update(dt) {
    clock += dt;
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i];
      v.hid = st.hid.includes(i);
      if (v.bump) { const b = v.bump, T = 0.1 + b.d / (cell * 14); b.t += dt; if (b.t >= T && !b.done) { b.done = true; vis[b.hit].shake = 0.3; } if (b.t > T * 2) v.bump = null; }
      if (v.shake > 0) v.shake -= dt;
      if (v.p !== 'drive' && v.p !== 'leave') continue;
      v.sp = Math.min(v.sp + cell * 40 * dt, cell * 17);
      v.s += v.sp * dt;
      if (v.p === 'drive') {
        if (v.s >= v.hold - 1 && slotQ[v.slot][0] !== i) { v.s = v.hold - 1; v.sp = cell * 6; }
        const a = along(v); v.a = turn(v.a, a, Math.min(1, dt * 22));
        const near = Math.max(0, Math.min(1, 1 - (v.len - v.s) / (cell * 3))); v.k = 1 + (G.k - 1) * near;
        if (v.s >= v.len) { v.p = 'park'; v.a = 0; v.k = G.k; v.x = G.sx(v.slot); v.y = G.sy; }
      } else {
        along(v); if (v.s > v.seg[0]) v.a = turn(v.a, Math.PI / 2, Math.min(1, dt * 14));
        v.k += (Math.min(1, G.k * 1.1) - v.k) * Math.min(1, dt * 6);
        if (v.s >= v.len) v.p = 'gone';
      }
    }
    // できごとを順番に見せる
    evT -= dt;
    while (evq.length && evT <= 0) {
      const e = evq[0], v = vis[e.car];
      if (e.t === 'arrive') { if (v.p !== 'park') break; evq.shift(); onN = 0; continue; }
      if (e.t === 'on') { evq.shift(); hops.push({ k: e.k, car: e.car, from: qPos(Math.max(0, e.q - qv)), t: 0 }); dq = e.q + 1; evT = evq.length > 24 ? 0.025 : evq.length > 12 ? 0.045 : 0.07; hud(); break; }
      if (hops.some((h) => h.car === e.car)) break;
      evq.shift(); slotQ[e.slot].shift(); v.p = 'leave'; run(v, [[v.x, v.y], [v.x, G.ry], [W + cell * 2.5, G.ry]]); v.sp = cell * 5; snd('go'); burst(v.x, v.y, E.KINDS[st.cars[e.car].k][1], 12);
    }
    for (let i = hops.length - 1; i >= 0; i--) { const h = hops[i]; h.t += dt / 0.26; if (h.t >= 1) { vis[h.car].n++; vis[h.car].pop = 0.15; snd('on', onN++); hops.splice(i, 1); } }
    for (const v of vis) if (v.pop > 0) v.pop -= dt;
    qv += (dq - qv) * (1 - Math.exp(-dt * 13)); if (Math.abs(dq - qv) < 0.01) qv = dq;
    if (endWait && !evq.length && !hops.length && !busy) { if (st.status === 'clear') { if (!vis.some((v) => v.p === 'leave')) { endWait = false; win(); } } else { endWait = false; if (st.status === 'stuck') { snd('lose'); showStuck(); } } }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
  }
  function text(t, x, y, size, fill, line) {
    ctx.font = `800 ${Math.round(size)}px "M PLUS Rounded 1c",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = size * 0.28; ctx.strokeText(t, x, y); } ctx.fillStyle = fill; ctx.fillText(t, x, y);
  }
  function person(k, x, y, R, hop) {
    const [, col, dark] = E.KINDS[k];
    oval(ctx, x, y, R * 0.75, R * 0.28, 'rgba(20,40,60,.22)');
    y -= hop; rr(ctx, x - R * 0.55, y - R * 0.95, R * 1.1, R * 0.95, R * 0.42); ctx.fillStyle = dark; ctx.fill(); rr(ctx, x - R * 0.43, y - R * 0.95, R * 0.86, R * 0.83, R * 0.34); ctx.fillStyle = col; ctx.fill();
    putFace(ctx, k, x, y - R * 1.35, R * 0.88);
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!st || !G.pd) return;
    const { pd, qH, sw, sH, lx, ly, lw, lh, rw } = G;
    // 草と木
    ctx.fillStyle = '#8fcf78'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#9ad884'; for (let i = 0; i < 26; i++) ctx.fillRect((i * 83.7) % W, qH + ((i * 137.3) % (H - qH)), 10, 4);
    for (let i = 0; i < 7; i++) { const x = (i + 0.4) * W / 6.6, y = H - 8 + (i % 2) * 6; if (H - (G.by + rw) > 26) { oval(ctx, x, y, 22, 20, '#4da552'); oval(ctx, x - 4, y - 6, 14, 12, '#6cc069'); } }
    // 歩道（お客さんの列）
    ctx.fillStyle = '#f6e7cb'; ctx.fillRect(0, 0, W, qH); ctx.fillStyle = '#ead6b0'; for (let x = 0; x < W; x += 34) ctx.fillRect(x, 0, 2, qH); ctx.fillRect(0, qH * 0.5, W, 2); ctx.fillStyle = '#cdb68c'; ctx.fillRect(0, qH - 5, W, 5);
    // のりば
    ctx.fillStyle = '#5d6879'; ctx.fillRect(0, qH, W, sH + 6);
    const n = st.slots.length;
    for (let i = 0; i < n; i++) {
      const x = G.sx(i) - sw / 2 + 3, plus = i >= E.SLOTS;
      rr(ctx, x, qH + 4, sw - 6, sH - 2, 10); ctx.fillStyle = plus ? '#7a6f45' : '#6d798c'; ctx.fill(); ctx.setLineDash([8, 6]); ctx.strokeStyle = plus ? '#ffd23f' : '#ffffffaa'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      if (!slotQ[i] || !slotQ[i].length) text('P', G.sx(i), G.sy, Math.min(30, sw * 0.44), '#ffffff40');
    }
    // 道路と駐車場
    const ox = lx - rw * 1.05, ow = lw + rw * 2.1;
    ctx.fillStyle = '#5d6879'; ctx.fillRect(0, qH + sH + 5, W, ly - qH - sH - 5 + 8);
    rr(ctx, ox, qH + sH, ow, G.by + rw * 0.55 - qH - sH, 18); ctx.fill();
    ctx.setLineDash([10, 9]); ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W, G.ry); ctx.lineTo(G.xl, G.ry); ctx.lineTo(G.xl, G.by); ctx.lineTo(G.xr, G.by); ctx.lineTo(G.xr, G.ry); ctx.stroke(); ctx.setLineDash([]);
    rr(ctx, lx - 3, ly - 3, lw + 6, lh + 6, 10); ctx.fillStyle = '#c3ccd8'; ctx.fill();
    rr(ctx, lx, ly, lw, lh, 8); ctx.fillStyle = '#7f8b9d'; ctx.fill();
    ctx.fillStyle = '#ffffff30'; for (let r = 0; r <= st.rows; r++) for (let c = 0; c <= st.cols; c++) if (r && c && r < st.rows && c < st.cols) { ctx.fillRect(lx + c * cell - 5, ly + r * cell - 1, 10, 2); ctx.fillRect(lx + c * cell - 1, ly + r * cell - 5, 2, 10); }
    // 車
    const paint = (i) => {
      const c = st.cars[i], v = vis[i]; let x = v.x, y = v.y;
      if (v.bump) { const b = v.bump, T = 0.1 + b.d / (cell * 14), f = b.t < T ? b.t / T : Math.max(0, 2 - b.t / T); x += E.DC[c.d] * b.d * f; y += E.DR[c.d] * b.d * f; }
      if (v.shake > 0) { x += Math.sin(v.shake * 70) * cell * 0.06; }
      const k = v.k * (v.pop > 0 ? 1.06 : 1), w = G.w0 * k, L = L0(c) * k;
      ctx.save(); ctx.translate(x, y); ctx.save(); ctx.translate(cell * 0.05, cell * 0.09); ctx.rotate(v.a); rr(ctx, -w / 2, -L / 2, w, L, w * 0.27); ctx.fillStyle = 'rgba(15,25,40,.32)'; ctx.fill(); ctx.restore();
      ctx.rotate(v.a);
      if (hintCar === i) { const p = 3 + Math.sin(clock * 8) * 2.5; rr(ctx, -w / 2 - p, -L / 2 - p, w + p * 2, L + p * 2, w * 0.32); ctx.fillStyle = '#fff04d'; ctx.fill(); }
      drawCar(ctx, c, w, L, v.a, { hid: v.hid, parked: v.p === 'park' || v.p === 'leave' });
      ctx.restore();
      if (v.p === 'park') { const m = c.cap - v.n, by = G.sy + sH / 2 - 9; rr(ctx, x - sw * 0.3, by - 10, sw * 0.6, 20, 10); ctx.fillStyle = '#fff'; ctx.fill(); text('あと' + m, x, by + 1, 13, '#22364d'); }
    };
    for (const p of ['lot', 'park', 'leave', 'drive']) for (let i = 0; i < vis.length; i++) if (vis[i].p === p && !vis[i].bump) paint(i);
    for (let i = 0; i < vis.length; i++) if (vis[i].bump) paint(i);
    // お客さんの列（後ろから描く）
    const R = pd * 0.42, max = G.per * 2 + 0.3, end = Math.min(st.queue.length, Math.floor(qv + max));
    if (st.queue.length > dq) { const [x, y] = qPos(0); oval(ctx, x, y, pd * 0.62, pd * 0.26, '#ff7a45'); oval(ctx, x, y, pd * 0.48, pd * 0.18, '#ffd2b8'); }
    for (const row of [1, 0]) for (let i = end - 1; i >= dq; i--) { const p = i - qv; if ((p > G.per - 0.4) !== !!row) continue; const [x, y] = qPos(Math.max(0, p)); if (x < pd * 0.4) continue; person(st.queue[i], x, y, R, qv !== dq ? Math.abs(Math.sin(clock * 16 + i)) * 3 : Math.max(0, Math.sin(clock * 3 + i * 1.3)) * 1.5); }
    for (const h of hops) { const v = vis[h.car], f = h.t, x = h.from[0] + (v.x - h.from[0]) * f, y = h.from[1] + (v.y - h.from[1]) * f; person(h.k, x, y, R * (1 - f * 0.3), Math.sin(f * Math.PI) * pd * 1.3); }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); oval(ctx, p.x, p.y, p.r, p.r, p.c); } ctx.globalAlpha = 1;
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (st) { update(dt); if (due(now)) draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  function hud() {
    $('lvLabel').textContent = st.mode === 'daily' ? 'きょう' : 'レベル';
    $('lv').textContent = st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('wait').textContent = st.queue.length - dq + '人';
    $('rest').textContent = st.cars.filter((c) => c.s === 0).length + '台';
    $('undoN').textContent = st.undo; $('addN').textContent = st.added ? 0 : 1; $('hintN').textContent = st.hint;
    const on = !busy && st.status !== 'clear';
    $('undoBtn').disabled = !on || st.undo <= 0 || !st.hist.length;
    $('addBtn').disabled = !on || st.added; $('hintBtn').disabled = !on || st.hint <= 0; $('resetBtn').disabled = !on || st.taps === 0;
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1500); }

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
  function doUndo() { if (busy || !E.undo(st)) return; endWait = false; hintCar = -1; place(); snap(); snd('tool'); hud(); persist(); }
  function doAdd() { if (busy || !E.addSlot(st)) return; endWait = false; place(); snap(); snd('tool'); toast('のりばを1つ足しました'); hud(); persist(); }
  function doHint() {
    if (busy || st.status !== 'play' || st.hint <= 0) return;
    const sol = E.solve(st, 3000);
    if (!sol || !sol.length) { toast(st.undo > 0 && st.hist.length ? 'このままだと、つまりそうです。「もどす」がおすすめです' : 'このままだと、つまりそうです'); return; }
    st.hint--; st.used++; hintCar = sol[0]; snd('tool'); hud(); persist();
  }
  $('undoBtn').addEventListener('click', doUndo); $('addBtn').addEventListener('click', doAdd); $('hintBtn').addEventListener('click', doHint);
  $('resetBtn').addEventListener('click', () => {
    if (busy) return;
    dialog(`<h2>やりなおす</h2><p>${st.mode === 'daily' ? 'きょうの駐車場' : 'レベル ' + st.level}を、はじめからやりなおします。<br>道具の回数も元にもどります。</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button><button type="button" data-a="no">やめる</button></div>`,
    { yes: () => { close(); restart(); }, no: close });
  });
  $('menuBtn').addEventListener('click', () => { if (!busy && st.status !== 'clear') showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('on', 0); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  function restart() { begin(st.mode === 'daily' ? E.newDaily(st.day) : E.newLevel(st.level)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-car]').forEach((el) => { const [k, w, l] = el.dataset.car.split(':').map(Number); el.replaceWith(carCanvas(k, w, l)); });
    card.querySelectorAll('[data-face]').forEach((el) => { const [k, w] = el.dataset.face.split(':').map(Number); el.replaceWith(faceCanvas(k, w)); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; hud(); if (st.status === 'stuck') endWait = true; };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => '<div class="art">' + [[0, 2], [2, 2], [1, 3], [3, 2], [4, 2]].map(([k, l]) => `<span data-car="${k}:36:${l}"></span>`).join('') + '</div>';
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const lg = save.games.level, lvN = st.mode === 'level' ? st.level : lg ? lg.level : save.level, cur = st.mode;
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today();
    const play = first ? 'つづきをあそぶ' : 'もどる';
    dialog(`
      ${art()}
      <h2>おむかえ<br>パーキング</h2>
      <p class="sub">車をタップして駐車場から出し、同じ色のお客さんを乗せます</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">レベル ${lvN}　${cur === 'level' && st.taps ? play : 'あそぶ'}<small>星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの駐車場　${isToday && st.taps ? play : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : 'まだクリアしていません'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <div class="row">
          <button type="button" data-a="pick">レベルを<br>えらぶ</button>
          <button type="button" data-a="book">お客さん<br>図鑑</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), pick: () => showPick(false), book: showBook, help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist();
    let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (m === 'level' && !g) g = E.newLevel(save.level);
    close(); begin(E.load(g));
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>車をタップすると、屋根の<b>矢印の向き</b>にまっすぐ出て、上の<b>のりば</b>へ向かいます。前にほかの車があると出られません。</li>
        <li>お客さんは、列の<b>先頭（左下）から順番</b>に、<b>同じ色（同じどうぶつ）</b>の車に乗ります。</li>
        <li>小さい車は<b>4人</b>、バスは<b>6人</b>で満員。満員になると出発して、のりばが空きます。</li>
        <li>のりばは<b>${E.SLOTS}つ</b>。ぜんぶうまって、先頭の人が乗れる車がないと、つまってしまいます。</li>
        <li>お客さんをぜんぶ乗せたらクリアです。</li>
        <li><b>?</b> の車は、出られるようになると色が見えます。</li>
      </ul>
      <h3>道具</h3>
      <ul>
        <li><b>もどす</b>：車を出す前にもどします（${E.TOOLS.undo}回）。</li>
        <li><b>のりば+1</b>：のりばを1つ足します（1回）。</li>
        <li><b>ヒント</b>：次に出すとよい車が光ります（${E.TOOLS.hint}回）。</li>
      </ul>
      <p class="sub">道具を使わずにクリアすると星3つ。1回使うごとに1つへります（さいごの1つは、かならずもらえます）。問題は自動で作り、必ず解けるものだけを出しています。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showBook() {
    const intro = (k) => { for (let n = 1; n < 200; n++) if (E.spec(n).colors > k) return n; return 99; };
    dialog(`
      <h2>お客さん図鑑</h2>
      <p class="sub">車に乗せたお客さんの数です</p>
      <div class="menu">${E.KINDS.map((j, k) => (save.met[k] ? `<div><span data-face="${k}:56"></span><b>${j[0]}</b>${fmtN(save.met[k])}人</div>` : `<div class="locked"><span data-face="-1:56"></span><b>？</b>レベル${intro(k)}から</div>`)).join('')}</div>
      <table>
        <tr><td>クリアしたレベル</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>星の合計</td><td>${fmtN(totalStars())}</td></tr>
        <tr><td>お客さんの合計</td><td>${fmtN(save.stats.people)}人</td></tr>
        <tr><td>駐車場から出した車</td><td>${fmtN(save.stats.cars)}台</td></tr>
        <tr><td>きょうの駐車場をクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>つづけてクリアした日</td><td>${fmtN(streakNow())}日</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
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
      go: (b) => { const n = +b.dataset.n; close(); if (st.mode === 'level' && st.level === n) return; persist(); begin(E.newLevel(n)); },
      back: () => showMenu(menuFirst)
    });
  }
  function showStuck() {
    const u = st.undo > 0 && st.hist.length, k = st.queue[st.q];
    dialog(`
      <div class="art"><span data-face="${k}:76"></span></div>
      <h2>のりばが満車</h2>
      <p>先頭の「${E.KINDS[k][0]}」が乗れる車が、のりばにありません。</p>
      <div class="btns">
        ${u ? `<button type="button" class="main" data-a="undo">もどす（のこり ${st.undo}回）</button>` : ''}
        ${st.added ? '' : `<button type="button" class="${u ? '' : 'main'}" data-a="add">のりばを1つ足す</button>`}
        <button type="button" class="${u || !st.added ? '' : 'main'}" data-a="reset">はじめからやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    { undo: () => { sheet.hidden = true; doUndo(); }, add: () => { sheet.hidden = true; doAdd(); }, reset: () => { sheet.hidden = true; restart(); }, menu: () => showMenu(false) });
  }
  async function win() {
    busy = true; hud();
    const done = st, s = E.stars(done); let rec = false;
    if (done.mode === 'level') {
      const prev = save.stars[done.level] || 0, adv = done.level >= save.level;
      save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev;
      if (adv) save.level = done.level + 1;
      save.stats.cleared++;
      save.games.level = E.newLevel(adv ? save.level : Math.min(done.level + 1, save.level));
    } else {
      const d = save.daily;
      if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; } else d.stars = Math.max(d.stars, s);
      save.games.daily = null;
    }
    persist(); cloudNow();
    snd('win');
    for (let i = 0; i < 6; i++) burst(W * (0.15 + i * 0.14), G.ly + G.lh * (0.25 + (i % 3) * 0.2), E.KINDS[i][1], 12);
    await sleep(900);
    busy = false;
    const L = done.mode === 'level';
    dialog(`
      ${art()}
      <h2>${L ? `レベル ${done.level} クリア` : 'きょうの駐車場<br>クリア'}</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
      <div class="nums"><div><span>お客さん</span><b>${done.queue.length}人</b></div><div><span>使った道具</span><b>${done.used}回</b></div><div>${L ? `<span>星の合計</span><b>${fmtN(totalStars())}</b>` : `<span>つづけて</span><b>${save.daily.streak}日</b>`}</div></div>
      <div class="btns">
        <button type="button" class="main" data-a="next">${L ? `レベル ${save.games.level.level} へ` : 'レベルにもどる'}</button>
        ${s < 3 ? '<button type="button" data-a="again">もう一度（星3つをめざす）</button>' : ''}
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      next: () => { sheet.hidden = true; begin(E.load(save.games.level || E.newLevel(save.level))); },
      again: () => { sheet.hidden = true; begin(L ? E.newLevel(done.level) : E.newDaily(done.day)); },
      menu: () => { begin(E.load(save.games.level || E.newLevel(save.level))); showMenu(false); }
    });
  }

  // 新しい駐車場をはじめる
  function begin(game) {
    st = game; hintCar = -1; endWait = st.status === 'stuck'; parts.length = 0;
    place(); snap(); hud(); persist();
    if (st.mode === 'level') {
      const cs = E.spec(st.level).colors;
      if (cs > save.seen) {
        const ks = []; for (let k = save.seen; k < cs; k++) ks.push(k);
        const first = save.seen === 0; save.seen = cs; persist();
        if (!first) setTimeout(() => { if (sheet.hidden) dialog(`<div class="art">${ks.map((k) => `<span data-face="${k}:84"></span>`).join('')}</div><h2>新しいお客さん</h2><p>${ks.map((k) => '<b>' + E.KINDS[k][0] + '</b>').join('・')}が、列にならぶようになりました。</p>
          <div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close }); }, 400);
      }
      if (st.hid.length && !save.toldHidden) { save.toldHidden = true; setTimeout(() => toast('? の車は、出られるようになると色が見えます'), 700); }
    }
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
    if (window.SiteCloud) return window.SiteCloud.open('omukae');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/omukae') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10 + ((x.daily && x.daily.days) || 0) * 0.001;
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
          while (busy || evq.length || hops.length) await sleep(200);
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
    return g ? E.load(g) : save.mode === 'daily' ? E.newDaily(today()) : E.newLevel(save.level);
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
    begin(st);
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
