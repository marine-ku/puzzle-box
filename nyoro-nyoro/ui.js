// にょろにょろ：画面（canvas への描画・にょろの動き・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => camTo || gest || anims.length || parts.length || pops.length || shake.size || (st && appearing());
  // 時間がたっても絵が変わらないとき。このときは、念のための1秒に1回だけにする（ヒントの間は光っている）
  const still = () => hintAt < 0;
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    const gap = quiet < 700 || moving ? 10 : quiet > 1500 && t - movedAt > 1500 && still() ? 1000 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'nyoro-nyoro-v1';
  const TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, sound: true, level: 1, stars: {}, seen: 0, out: {}, game: null,
    stats: { escaped: 0, bumps: 0, perfect: 0, cleared: 0 }, told: {}, at: 0 });

  let save = fresh();
  let st = null, busy = false;

  // ---------- 保存 ----------
  function syncCur() { if (st && st.status === 'play') save.game = st; }
  function persist() {
    syncCur();
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s);
    out.stats = Object.assign(fresh().stats, s.stats || {});
    out.stars = s.stars || {}; out.out = s.out || {}; out.told = s.told || {};
    if (!E.valid(out.game)) out.game = null;
    return out;
  }

  // ---------- 絵 ----------
  const NC = (k) => E.NYORO[k][1];
  function hexRgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // 道すじ P（マスの中心の列、しっぽ→頭→その先）の上で、しっぽが u0 にいるときの体の点
  function bodyPts(P, u0, L) {
    const at = (u) => {
      const i = Math.max(0, Math.min(P.length - 1, u)), a = Math.min(P.length - 2, Math.floor(i)), f = i - a;
      return [P[a][0] + (P[a + 1][0] - P[a][0]) * f, P[a][1] + (P[a + 1][1] - P[a][1]) * f];
    };
    const u1 = u0 + L - 1, pts = [at(u0)];
    for (let j = Math.floor(u0) + 1; j < u1; j++) pts.push(P[j]);
    pts.push(at(u1));
    return pts;
  }
  function line(g, pts) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); }
  // にょろを1匹描く。pts はピクセル（しっぽ→頭）、dir は頭の向き
  function drawSnake(g, pts, dir, k, pat, cs, o) {
    o = o || {};
    const col = NC(k), dark = mix(col, '#10301a', 0.45), lite = mix(col, '#ffffff', 0.45);
    const bw = cs * 0.56, h = pts[pts.length - 1], fx = E.DC[dir], fy = E.DR[dir], lx = -fy, ly = fx;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (o.glow) { line(g, pts); g.strokeStyle = `rgba(255,246,150,${o.glow})`; g.lineWidth = bw + cs * 0.4; g.stroke(); }
    // かげ
    g.save(); g.translate(0, cs * 0.06); line(g, pts); g.strokeStyle = 'rgba(0,40,10,.22)'; g.lineWidth = bw + cs * 0.06; g.stroke(); g.restore();
    // 体
    line(g, pts); g.strokeStyle = dark; g.lineWidth = bw + cs * 0.08; g.stroke();
    line(g, pts); g.strokeStyle = col; g.lineWidth = bw; g.stroke();
    if (pat === 1) { line(g, pts); g.setLineDash([cs * 0.16, cs * 0.2]); g.lineCap = 'butt'; g.strokeStyle = mix(col, '#ffffff', 0.38); g.lineWidth = bw * 0.92; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
    else if (pat === 2) { line(g, pts); g.setLineDash([0.01, cs * 0.34]); g.strokeStyle = lite; g.lineWidth = bw * 0.36; g.stroke(); g.setLineDash([]); }
    // つや
    g.save(); g.translate(-cs * 0.07, -cs * 0.08); line(g, pts); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = bw * 0.22; g.stroke(); g.restore();
    // 頭
    const hr = cs * 0.37;
    // した（進む向きがわかるように）
    g.beginPath(); g.moveTo(h[0] + fx * hr * 0.8, h[1] + fy * hr * 0.8); g.lineTo(h[0] + fx * hr * 1.45, h[1] + fy * hr * 1.45);
    g.strokeStyle = '#e8384f'; g.lineWidth = cs * 0.07; g.stroke();
    for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(h[0] + fx * hr * 1.4, h[1] + fy * hr * 1.4); g.lineTo(h[0] + fx * hr * 1.62 + lx * sg * hr * 0.2, h[1] + fy * hr * 1.62 + ly * sg * hr * 0.2); g.stroke(); }
    g.beginPath(); g.arc(h[0], h[1], hr, 0, TAU); g.fillStyle = col; g.fill(); g.strokeStyle = dark; g.lineWidth = cs * 0.04; g.stroke();
    g.beginPath(); g.arc(h[0] - cs * 0.08, h[1] - cs * 0.1, hr * 0.42, 0, TAU); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
    // 目
    const ex = h[0] + fx * hr * 0.3, ey = h[1] + fy * hr * 0.3;
    for (const sg of [-1, 1]) {
      const x = ex + lx * sg * hr * 0.45, y = ey + ly * sg * hr * 0.45;
      if (o.ouch) {   // ぶつかったときは ＞＜
        g.beginPath(); g.moveTo(x - hr * 0.2, y - hr * 0.2); g.lineTo(x + hr * 0.2, y + hr * 0.2); g.moveTo(x + hr * 0.2, y - hr * 0.2); g.lineTo(x - hr * 0.2, y + hr * 0.2);
        g.strokeStyle = '#1d2a22'; g.lineWidth = cs * 0.06; g.stroke();
      } else {
        g.beginPath(); g.arc(x, y, hr * 0.3, 0, TAU); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.arc(x + fx * hr * 0.1, y + fy * hr * 0.1, hr * 0.17, 0, TAU); g.fillStyle = '#1d2a22'; g.fill();
        g.beginPath(); g.arc(x + fx * hr * 0.1 - hr * 0.06, y + fy * hr * 0.1 - hr * 0.06, hr * 0.06, 0, TAU); g.fillStyle = '#fff'; g.fill();
      }
    }
    // ほっぺ
    g.globalAlpha = 0.45;
    for (const sg of [-1, 1]) { g.beginPath(); g.arc(h[0] - fx * hr * 0.15 + lx * sg * hr * 0.68, h[1] - fy * hr * 0.15 + ly * sg * hr * 0.68, hr * 0.17, 0, TAU); g.fillStyle = '#ff7a90'; g.fill(); }
    g.globalAlpha = 1;
  }
  function drawRock(g, x, y, cs) {
    const r = cs * 0.42;
    g.beginPath(); g.ellipse(x, y + cs * 0.08, r * 1.02, r * 0.86, 0, 0, TAU); g.fillStyle = 'rgba(0,40,10,.25)'; g.fill();
    const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    gr.addColorStop(0, '#c9ccc4'); gr.addColorStop(1, '#7c8278');
    g.beginPath(); g.ellipse(x, y, r, r * 0.84, 0, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = '#4f5650'; g.lineWidth = cs * 0.04; g.stroke();
    g.beginPath(); g.arc(x + r * 0.25, y + r * 0.15, r * 0.14, 0, TAU); g.arc(x - r * 0.3, y + r * 0.3, r * 0.09, 0, TAU); g.fillStyle = 'rgba(70,75,70,.35)'; g.fill();
  }
  // ダイアログ用の小さな絵（cells はマス、dir は頭の向き）
  function snakeCanvas(list, cols, rows, cs) {
    const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3);
    const w = cols * cs, h = rows * cs;
    c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); c.style.width = w + 'px'; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.scale(d, d);
    for (const s of list) drawSnake(g, s.cells.map(([r, cc]) => [(cc + 0.5) * cs, (r + 0.5) * cs]), s.dir, s.k, s.pat || 0, cs, {});
    return c;
  }
  const ART = [
    { cells: [[2, 0], [2, 1], [1, 1], [1, 2], [1, 3]], dir: 1, k: 3, pat: 1 },
    { cells: [[0, 6], [1, 6], [2, 6], [2, 5], [2, 4]], dir: 3, k: 0, pat: 0 },
    { cells: [[2, 7], [1, 7], [0, 7]], dir: 0, k: 4, pat: 2 }
  ];

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, cs = 40, bx = 0, by = 0;
  function layout() {
    const r = $('field').getBoundingClientRect();
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    place();
  }
  function place() {
    if (!st) return;
    cs = Math.min((W - 18) / st.cols, (H - 18) / st.rows, 66);
    bx = (W - cs * st.cols) / 2; by = (H - cs * st.rows) / 2;
    // 大きい盤は拡大して遊べる（1マスが 46px くらいになるまで）
    maxZoom = Math.max(1, 46 / cs);
    zm = 1; ox = 0; oy = 0; camTo = null;
    $('zoomBox').hidden = maxZoom < 1.25;
    zoomBtns();
  }

  // ---------- 拡大・ずらす ----------
  // 画面の位置 = 盤の位置 × zm + (ox, oy)
  let zm = 1, ox = 0, oy = 0, maxZoom = 1, camTo = null;
  function clampCam(z, x, y) {
    const bw = cs * st.cols * z, bh = cs * st.rows * z, m = 10;
    x = bw <= W - 2 * m ? (W - bw) / 2 - bx * z : Math.min(m - bx * z, Math.max(W - m - (bx + cs * st.cols) * z, x));
    y = bh <= H - 2 * m ? (H - bh) / 2 - by * z : Math.min(m - by * z, Math.max(H - m - (by + cs * st.rows) * z, y));
    return [x, y];
  }
  function setCam(z, x, y) { zm = Math.max(1, Math.min(maxZoom, z)); [ox, oy] = clampCam(zm, x, y); zoomBtns(); }
  // 画面の (sx, sy) を動かさずに、倍率を z にする
  function zoomAround(sx, sy, z, smooth) {
    z = Math.max(1, Math.min(maxZoom, z));
    const wx = (sx - ox) / zm, wy = (sy - oy) / zm, [x, y] = clampCam(z, sx - wx * z, sy - wy * z);
    if (smooth) camTo = { z, x, y }; else { camTo = null; setCam(z, x, y); }
  }
  function zoomBtns() { $('zoomOut').disabled = zm <= 1.01 && !(camTo && camTo.z > 1.01); $('zoomIn').disabled = zm >= maxZoom - 0.01 && !(camTo && camTo.z < maxZoom - 0.01); }
  $('zoomIn').addEventListener('click', () => zoomAround(W / 2, H / 2, (camTo ? camTo.z : zm) * 1.7, true));
  $('zoomOut').addEventListener('click', () => zoomAround(W / 2, H / 2, (camTo ? camTo.z : zm) / 1.7, true));
  // 指の動き：動かさずに離したらタップ。1本の指でずらす、2本の指で広げる・ちぢめる
  const ptrs = new Map();
  let gest = null;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden || !st) return;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* なくてもよい */ }
    ptrs.set(e.pointerId, pt(e));
    camTo = null;
    if (ptrs.size === 1) { const p = pt(e); gest = { mode: 'tap', sx: p.x, sy: p.y, ox0: ox, oy0: oy }; }
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      gest = { mode: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), wx: ((a.x + b.x) / 2 - ox) / zm, wy: ((a.y + b.y) / 2 - oy) / zm, z0: zm };
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId) || !gest) return;
    ptrs.set(e.pointerId, pt(e));
    if (gest.mode === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const z = Math.max(1, Math.min(maxZoom, gest.z0 * Math.hypot(a.x - b.x, a.y - b.y) / gest.d0));
      setCam(z, (a.x + b.x) / 2 - gest.wx * z, (a.y + b.y) / 2 - gest.wy * z);
    } else if (gest.mode === 'tap' || gest.mode === 'pan') {
      const p = pt(e), dx = p.x - gest.sx, dy = p.y - gest.sy;
      if (gest.mode === 'tap' && Math.hypot(dx, dy) > 10) gest.mode = zm > 1.01 ? 'pan' : 'none';
      if (gest.mode === 'pan') setCam(zm, gest.ox0 + dx, gest.oy0 + dy);
    }
  });
  function ptrEnd(e) {
    if (!ptrs.has(e.pointerId)) return;
    const wasTap = gest && gest.mode === 'tap' && ptrs.size === 1 && e.type === 'pointerup';
    ptrs.delete(e.pointerId);
    if (wasTap) { const p = pt(e); tapAt((p.x - ox) / zm, (p.y - oy) / zm); }
    if (!ptrs.size) gest = null;
    else if (ptrs.size === 1) { const p = [...ptrs.values()][0]; gest = { mode: 'pan', sx: p.x, sy: p.y, ox0: ox, oy0: oy }; }
  }
  cv.addEventListener('pointerup', ptrEnd);
  cv.addEventListener('pointercancel', ptrEnd);
  cv.addEventListener('wheel', (e) => {
    if (!sheet.hidden || !st || maxZoom < 1.05) return;
    e.preventDefault();
    const p = pt(e); zoomAround(p.x, p.y, zm * Math.exp(-e.deltaY * 0.0015), false);
  }, { passive: false });
  const px = (c) => bx + (c + 0.5) * cs, py = (r) => by + (r + 0.5) * cs;
  // にょろ i の道すじ（ピクセル）。ext マス先まで頭の向きにのばす
  function pathOf(i, ext) {
    const s = st.snakes[i], P = s.cells.map(([r, c]) => [px(c), py(r)]);
    const [hr, hc] = s.cells[s.cells.length - 1];
    for (let k = 1; k <= ext; k++) P.push([px(hc + E.DC[s.dir] * k), py(hr + E.DR[s.dir] * k)]);
    return P;
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'go') { const f = 420 + Math.random() * 120; tone(f, f * 2.2, 0.16, 0, 'sine', 0.14); tone(f * 1.5, f * 3, 0.1, 0.05, 'triangle', 0.06); }
    else if (kind === 'bump') { tone(160, 70, 0.16, 0, 'triangle', 0.22); tone(320, 140, 0.08, 0, 'square', 0.04); }
    else if (kind === 'hint') tone(700, 1100, 0.14, 0, 'sine', 0.13);
    else if (kind === 'pick') tone(600, 760, 0.06, 0, 'triangle', 0.12);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  let anims = [], clock = 0, hintAt = -1, hintT = 0, appear = 0;
  const parts = [], pops = [];
  const shake = new Map();          // にょろの番号（石は 'r'+マス）→ ゆれはじめた時刻
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const moving = (i) => anims.some((a) => a.i === i);
  // タップしたところにいちばん近いにょろ（少しはずれていても拾う）
  function hit(x, y) {
    const c0 = Math.floor((x - bx) / cs), r0 = Math.floor((y - by) / cs);
    const occ = E.occOf(st);
    let best = -1, bd = cs * 0.8;
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (r < 0 || r >= st.rows || c < 0 || c >= st.cols) continue;
      const o = occ[r * st.cols + c]; if (o < 0) continue;
      const d = Math.hypot(px(c) - x, py(r) - y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  // 盤の上の (x, y) をタップした
  function tapAt(x, y) {
    if (!sheet.hidden || !st || busy || st.status !== 'play') return;
    const i = hit(x, y);
    if (i < 0 || moving(i)) return;
    const s = st.snakes[i], L = s.cells.length;
    const res = E.tap(st, i);
    if (!res) return;
    if (hintAt === i) hintAt = -1;
    if (res.out) {
      save.stats.escaped++; save.out[s.color] = (save.out[s.color] || 0) + 1;
      anims.push({ i, kind: 'out', t: 0, L, dist: res.dist, P: pathOf(i, res.dist + L + Math.ceil(Math.max(W, H) / cs) + 4) });
      snd('go');
    } else {
      save.stats.bumps++;
      anims.push({ i, kind: 'bump', t: 0, L, dist: res.dist, by: res.by, P: pathOf(i, res.dist + 1), hit: false });
    }
    hud(); persist();
  }

  // ---------- 毎フレーム ----------
  let last = performance.now();
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function update(dt) {
    clock += dt; appear += dt;
    if (camTo) {
      const k = 1 - Math.exp(-dt * 12);
      zm += (camTo.z - zm) * k; ox += (camTo.x - ox) * k; oy += (camTo.y - oy) * k;
      if (Math.abs(camTo.z - zm) < 0.002 && Math.abs(camTo.x - ox) < 0.5 && Math.abs(camTo.y - oy) < 0.5) { setCam(camTo.z, camTo.x, camTo.y); camTo = null; }
      zoomBtns();
    }
    for (let n = anims.length - 1; n >= 0; n--) {
      const a = anims[n]; a.t += dt;
      if (a.kind === 'out') {
        // 画面の上で同じくらいの速さに見えるように（マスが小さいときは、マスの数では速く進む）
        a.u = (7 * a.t + 26 * a.t * a.t) * Math.min(2.5, Math.max(1, 35 / (cs * zm)));
        const tp = a.P[Math.min(a.P.length - 1, Math.floor(a.u))], tx = tp[0] * zm + ox, ty = tp[1] * zm + oy, mg = cs * zm;
        if (a.u > a.P.length - a.L || tx < -mg || tx > W + mg || ty < -mg || ty > H + mg) { anims.splice(n, 1); afterMove(); }
      } else {
        const d = a.dist + 0.32, tf = Math.max(0.06, d / 15), tb = 0.24;
        if (a.t < tf) a.u = d * (a.t / tf) * (a.t / tf);
        else {
          if (!a.hit) { a.hit = true; impact(a); }
          a.u = d * (1 - ease(Math.min(1, (a.t - tf) / tb)));
        }
        if (a.t > tf + tb + 0.25) { anims.splice(n, 1); afterMove(); }
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += cs * 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 1.3) pops.splice(i, 1); }
    for (const [k, t0] of shake) if (clock - t0 > 0.45) shake.delete(k);
    if (hintAt >= 0 && clock - hintT > 6) hintAt = -1;
  }
  function impact(a) {
    snd('bump');
    const s = st.snakes[a.i], [hr, hc] = s.cells[s.cells.length - 1];
    const r = hr + E.DR[s.dir] * (a.dist + 1), c = hc + E.DC[s.dir] * (a.dist + 1);
    shake.set(a.by === -2 ? 'r' + (r * st.cols + c) : a.by, clock);
    const x = px(hc + E.DC[s.dir] * (a.dist + 0.5)), y = py(hr + E.DR[s.dir] * (a.dist + 0.5));
    for (let k = 0; k < 6; k++) { const ang = Math.random() * TAU, v = cs * (1 + Math.random() * 2); parts.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - cs, life: 0, max: 0.35 + Math.random() * 0.2, c: '#fff6c0', r: cs * 0.05 }); }
    const hb = $('hearts'); hb.classList.remove('hit'); void hb.offsetWidth; hb.classList.add('hit');
  }
  async function afterMove() {
    if (anims.length) return;
    if (st.status === 'clear') return win();
    if (st.status === 'over') { await sleep(250); return showOver(); }
  }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = cs * (1.5 + Math.random() * 3.5);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cs * 2, life: 0, max: 0.6 + Math.random() * 0.5, c: i % 3 ? col : '#fff', r: cs * (0.06 + Math.random() * 0.06) });
    }
  }
  // 盤と、止まっているにょろは、1枚の絵にとっておく（大きい盤でも毎回描き直さない）
  const layer = document.createElement('canvas'), lctx = layer.getContext('2d');
  let layerKey = '', layerCam = null;
  function drawField(g) {
    rr(g, bx - 6, by - 6, cs * st.cols + 12, cs * st.rows + 12, cs * 0.35); g.fillStyle = '#4f9a45'; g.fill();
    g.save(); rr(g, bx, by, cs * st.cols, cs * st.rows, cs * 0.25); g.clip();
    for (let r = 0; r < st.rows; r++) for (let c = 0; c < st.cols; c++) { g.fillStyle = (r + c) % 2 ? '#8fcf68' : '#9ad873'; g.fillRect(bx + c * cs, by + r * cs, cs + 0.5, cs + 0.5); }
    g.restore();
  }
  function shakeOf(k) { const t = clock - shake.get(k); return Math.sin(t * 60) * cs * 0.06 * (1 - t / 0.45); }
  // 動いている・ゆれている・光っている・あらわれている途中のものは、とっておく絵に入れない
  const appearing = () => appear * 3 < st.snakes.length * 0.04 + 1;
  const live = (i) => moving(i) || shake.has(i) || i === hintAt || appearing();
  function drawStill(g, liveOnly) {
    for (const [r, c] of st.rocks) {
      const k = 'r' + (r * st.cols + c);
      if (shake.has(k) !== liveOnly) continue;
      drawRock(g, px(c) + (liveOnly ? shakeOf(k) : 0), py(r), cs);
    }
    const glow = hintAt >= 0 ? 0.45 + 0.35 * Math.sin((clock - hintT) * 6) : 0;
    st.snakes.forEach((s, i) => {
      if (st.gone[i] || moving(i) || live(i) !== liveOnly) return;
      const fade = Math.min(1, Math.max(0, appear * 3 - i * 0.04));
      if (fade <= 0) return;
      let pts = s.cells.map(([r, c]) => [px(c), py(r)]);
      if (shake.has(i)) { const d = shakeOf(i); pts = pts.map(([x, y]) => [x + d, y + d * 0.5]); }
      g.globalAlpha = fade;
      drawSnake(g, pts, s.dir, s.color, s.pat, cs, { glow: i === hintAt ? glow : 0 });
      g.globalAlpha = 1;
    });
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!st) return;
    // とっておく絵：中身が変わったとき、または拡大・ずらしが止まったときに描き直す。動かしている間は、前の絵をのばして使う
    const key = [st.seed, st.level, st.gone.join(''), anims.map((a) => a.i).join(','), [...shake.keys()].join(','), hintAt, appearing(), W, H, dpr].join('|');
    const moved = !layerCam || layerCam.z !== zm || layerCam.x !== ox || layerCam.y !== oy;
    const gesturing = camTo || (gest && (gest.mode === 'pan' || gest.mode === 'pinch'));
    if (key !== layerKey || (moved && !gesturing)) {
      if (layer.width !== cv.width || layer.height !== cv.height) { layer.width = cv.width; layer.height = cv.height; }
      lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, layer.width, layer.height);
      lctx.setTransform(dpr * zm, 0, 0, dpr * zm, dpr * ox, dpr * oy);
      drawField(lctx); drawStill(lctx, false);
      layerKey = key; layerCam = { z: zm, x: ox, y: oy };
    }
    const k = zm / layerCam.z;
    ctx.setTransform(k, 0, 0, k, dpr * (ox - layerCam.x * k), dpr * (oy - layerCam.y * k));
    ctx.drawImage(layer, 0, 0);
    ctx.setTransform(dpr * zm, 0, 0, dpr * zm, dpr * ox, dpr * oy);
    drawStill(ctx, true);
    for (const a of anims) {
      const s = st.snakes[a.i];
      drawSnake(ctx, bodyPts(a.P, a.u || 0, a.L), s.dir, s.color, s.pat, cs, { ouch: a.kind === 'bump' && a.hit });
    }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // 文字は画面の位置に
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pops) {
      const sz = 30, yy = p.y - p.life * 24;
      ctx.font = `800 ${sz}px "M PLUS Rounded 1c", sans-serif`;
      ctx.globalAlpha = Math.min(1, 2.5 * (1 - p.life / 1.3)); ctx.lineWidth = Math.max(3, sz * 0.22); ctx.strokeStyle = '#1d4a2b'; ctx.lineJoin = 'round';
      ctx.strokeText(p.text, p.x, yy); ctx.fillStyle = '#fff3c4'; ctx.fillText(p.text, p.x, yy);
    }
    ctx.globalAlpha = 1;
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); if (due(now)) draw(); requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  function hud() {
    $('lv').textContent = st.level;
    const h = Math.max(0, st.hearts), all = Math.max(E.HEARTS, h);
    const hb = $('hearts');
    hb.innerHTML = Array.from({ length: all }, (_, i) => `<span class="${i < h ? '' : 'off'}">♥</span>`).join('');
    hb.setAttribute('aria-label', 'ハート' + h + 'つ');
    $('left').textContent = st.gone.filter((x) => !x).length;
    $('hintN').textContent = st.hints;
    $('hintBtn').disabled = busy || st.status !== 'play' || st.hints <= 0;
    $('resetBtn').disabled = busy || st.status !== 'play' || st.taps === 0;
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1500); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする。
  // 2回目のタップでの拡大だけを止めて、そのタップはボタンを押したことにする（ボタンの連打がそのまま効く）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400;
    lastTouchEnd = now;
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault();
    if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('hintBtn').addEventListener('click', () => {
    if (busy || st.status !== 'play') return;
    if (hintAt >= 0 && !st.gone[hintAt]) { hintT = clock; return; }   // 光っているあいだは、回数をへらさない
    const i = E.hint(st); if (i < 0) return;
    hintAt = i; hintT = clock; snd('hint'); hud(); persist();
    // 拡大しているときは、光らせたにょろの頭が見えるところへ
    if (zm > 1.01) { const s = st.snakes[i], [r, c] = s.cells[s.cells.length - 1]; const [x, y] = clampCam(zm, W / 2 - px(c) * zm, H / 2 - py(r) * zm); camTo = { z: zm, x, y }; }
  });
  $('resetBtn').addEventListener('click', () => {
    if (busy || anims.length) return;
    dialog(`<h2>やりなおす</h2><p>レベル ${st.level} を、はじめからやりなおします。<br>ハートとヒントも元にもどります。</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button><button type="button" data-a="no">やめる</button></div>`,
    { yes: () => { close(); begin(E.newLevel(st.level)); }, no: close });
  });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('pick'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-art]').forEach((el) => el.replaceWith(snakeCanvas(ART, 8, 3, 26)));
    card.querySelectorAll('[data-nyoro]').forEach((el) => {
      const k = +el.dataset.nyoro, cs2 = +(el.dataset.cs || 22);
      el.replaceWith(snakeCanvas([{ cells: [[1, 0], [0, 0], [0, 1], [0, 2], [1, 2], [1, 3]], dir: 1, k, pat: +(el.dataset.pat || 0) }], 5, 2, cs2));
    });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    dialog(`
      <div class="art"><span data-art></span></div>
      <h2>にょろにょろ</h2>
      <p class="sub">にょろをタップすると、頭の向きにまっすぐ進みます。ぶつからない順に、ぜんぶ外へ出しましょう</p>
      <div class="btns">
        <button type="button" class="main" data-a="play">レベル ${st.level}　${first ? (st.taps ? 'つづきをあそぶ' : 'あそぶ') : 'もどる'}<small>星 ${totalStars()}</small></button>
        <div class="row">
          <button type="button" data-a="pick">レベルを<br>えらぶ</button>
          <button type="button" data-a="book">にょろ<br>図鑑</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    { play: close, pick: () => showPick(false), book: () => showBook(), help: () => showHelp(), account: () => accountAct() });
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>にょろをタップすると、<b>頭の向き</b>（目と、したの向き）にまっすぐ進みます。体は頭のあとについていきます。</li>
        <li>頭の前の列に何もなければ、そのまま外へ出ていきます。ほかのにょろや<b>石</b>があると、ぶつかってもどってきて、<b>ハートが1つへります</b>。</li>
        <li>ぜんぶのにょろを外へ出したらクリア。ハートは1レベルに${E.HEARTS}つで、のこったハートの数が星になります。</li>
        <li>ハートがなくなったら、1回だけハートを1つもらって続けられます（星は1つ）。</li>
      </ul>
      <h3>道具</h3>
      <ul>
        <li><b>ヒント</b>：いま出られるにょろを1匹光らせます（1レベルに${E.HINTS}回）。</li>
        <li><b>やりなおす</b>：はじめからやりなおします（ハートとヒントも元にもどります）。</li>
      </ul>
      <h3>大きい盤</h3>
      <ul>
        <li>2本の指で広げると拡大、1本の指でずらせます。左下の <b>−</b> <b>＋</b> でも拡大できます。</li>
        <li>指を動かさずに離したときだけ、にょろが動きます（ずらしているときは動きません）。</li>
      </ul>
      <p class="sub">問題は自動で作り、必ずぜんぶ出せるものだけを出しています。レベルが進むと、盤が大きく（いちばん大きいと 25×25）、にょろが長くなり、石も出てきます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showBook() {
    const intro = (k) => { for (let n = 1; n < 200; n++) if (E.spec(n).colors > k) return n; return 99; };
    const cells = E.NYORO.map((j, k) => (k < save.seen
      ? `<div><span data-nyoro="${k}" data-pat="${k % 3}" data-cs="20"></span><b>${j[0]}にょろ</b>${fmtN(save.out[k])}匹</div>`
      : `<div class="locked"><b>？</b>レベル${intro(k)}から</div>`)).join('');
    dialog(`
      <h2>にょろ図鑑</h2>
      <p class="sub">外へ出したにょろの数です</p>
      <div class="zukan">${cells}</div>
      <table>
        <tr><td>クリアしたレベル</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>星の合計</td><td>${fmtN(totalStars())}</td></tr>
        <tr><td>ノーミスでクリア</td><td>${fmtN(save.stats.perfect)}回</td></tr>
        <tr><td>外へ出したにょろ</td><td>${fmtN(save.stats.escaped)}匹</td></tr>
        <tr><td>ぶつかった回数</td><td>${fmtN(save.stats.bumps)}</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showPick(under3) {
    const max = save.level, list = [];
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    dialog(`
      <h2>レベルをえらぶ</h2>
      <p class="sub">クリアしたレベルは、もう一度あそべます（先の進み具合は変わりません）</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === st.level ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のレベルはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    {
      all: () => showPick(false), u3: () => showPick(true),
      go: (b) => { const n = +b.dataset.n; close(); if (st.level === n) return; persist(); begin(n === save.level && save.game && save.game.level === n ? E.load(save.game) : E.newLevel(n)); },
      back: () => showMenu(menuFirst)
    });
  }
  function showOver() {
    snd('lose');
    dialog(`
      <h2>ざんねん</h2>
      <p>ハートがなくなりました。<br>のこりのにょろは ${st.gone.filter((x) => !x).length}匹です。</p>
      <div class="btns">
        ${st.revived ? '' : '<button type="button" class="main" data-a="more">ハートを1つもらって続ける<small>星は1つになります</small></button>'}
        <button type="button" class="${st.revived ? 'main' : ''}" data-a="retry">はじめからやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { E.revive(st); close(); hud(); persist(); },
      retry: () => { close(); begin(E.newLevel(st.level)); },
      menu: () => { begin(E.newLevel(st.level), true); showMenu(false); }
    });
  }
  async function win() {
    busy = true; hud();
    const done = st;
    const s = E.stars(done), prev = save.stars[done.level] || 0;
    save.stars[done.level] = Math.max(prev, s);
    const rec = prev > 0 && s > prev;
    const adv = done.level >= save.level;
    if (adv) save.level = done.level + 1;
    save.stats.cleared++;
    if (!done.bumps) save.stats.perfect++;
    save.game = E.newLevel(adv ? save.level : Math.min(done.level + 1, save.level));
    persist(); cloudNow();
    snd('win');
    for (let k = 0; k < 5; k++) burst(bx + cs * st.cols * (0.15 + 0.175 * k), by + cs * st.rows * 0.5, NC(k % E.NYORO.length), 10);
    pops.push({ text: done.bumps ? 'クリア！' : 'ノーミス！', x: W / 2, y: H * 0.45, life: 0 });
    await sleep(1100);
    busy = false;
    dialog(`
      <div class="art"><span data-art></span></div>
      <h2>レベル ${done.level} クリア</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
      <div class="nums"><div><span>にょろ</span><b>${done.snakes.length}匹</b></div><div><span>ぶつかった</span><b>${done.bumps}</b></div><div><span>星の合計</span><b>${totalStars()}</b></div></div>
      <div class="btns">
        <button type="button" class="main" data-a="next">レベル ${save.game.level} へ</button>
        ${s < 3 ? `<button type="button" data-a="again">もう一度（星3つをめざす）</button>` : ''}
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      next: () => { close(); begin(E.load(save.game)); },
      again: () => { close(); begin(E.newLevel(done.level)); },
      menu: () => { begin(E.load(save.game), true); showMenu(false); }
    });
  }

  // 新しい盤面をはじめる
  function begin(game, quiet) {
    st = game; anims = []; parts.length = 0; pops.length = 0; shake.clear(); hintAt = -1;
    appear = quiet ? 9 : 0;
    place(); hud(); persist();
    // はじめて出てくる色
    if (st.colors > save.seen) {
      const ks = []; for (let k = save.seen; k < st.colors; k++) ks.push(k);
      const first = save.seen === 0;
      save.seen = st.colors; persist();
      if (!first) setTimeout(() => { if (sheet.hidden) dialog(`<div class="art">${ks.map((k) => `<span data-nyoro="${k}" data-pat="${k % 3}" data-cs="26"></span>`).join('')}</div>
        <h2>新しいにょろ</h2><p>${ks.map((k) => '<b>' + E.NYORO[k][0] + 'にょろ</b>').join('・')}が、図鑑にくわわりました。</p>
        <div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close }); }, 600);
    }
    if (quiet) return;
    if (st.level === 1 && !save.told.start) { save.told.start = true; setTimeout(() => toast('にょろをタップしてみよう'), 900); }
    if (st.rocks.length && !save.told.rock) { save.told.rock = true; setTimeout(() => toast('石は動きません'), 900); }
    else if (maxZoom >= 1.6 && !save.told.zoom) { save.told.zoom = true; setTimeout(() => toast('2本の指で広げると、拡大できます'), 900); }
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
    if (window.SiteCloud) return window.SiteCloud.open('nyoro');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/nyoro') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10;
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
          while (busy || anims.length) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          begin(save.game ? E.load(save.game) : E.newLevel(save.level), true);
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
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s);
    else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    st = save.game ? E.load(save.game) : E.newLevel(save.level);
    soundLabel();
    layout();
    new ResizeObserver(layout).observe($('field'));
    begin(st);
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
