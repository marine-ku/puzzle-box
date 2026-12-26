// いとつなぎ：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => stroke || parts.length || (winT >= 0 && winT < 2.5) || Object.keys(flash).length;
  // 時間がたっても絵が変わらないとき。このときは、念のための1秒に1回だけにする（はじめのステージでは、お手本の糸が動いている）
  const still = () => !(st && st.mode === 'level' && st.level === 1 && !st.n);
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    const gap = quiet < 700 || moving ? 10 : quiet > 1500 && t - movedAt > 1500 && still() ? 1000 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine, Motifs = window.Motifs;
  const $ = (id) => document.getElementById(id);
  const KEY = 'ito-tsunagi-v1', TAU = Math.PI * 2, PER = 12, HINTS = 3, TIME = 180;   // PER：星いくつで、ししゅうが1枚できるか
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, games: { level: null, daily: null, time: null },
    daily: { stars: 0, streak: 0, last: '', days: 0, total: 0 }, time: { best: 0, plays: 0 }, stats: { cleared: 0, perfect: 0, cells: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = { ...st }; save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s);
    for (const k of ['daily', 'time', 'stats', 'games', 'stars', 'told']) out[k] = Object.assign(fresh()[k], s[k] || {});
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 色と布 ----------
  // [糸の色, こい色, しるし]
  const COL = [['#e8384f', '#9c1830', 'heart'], ['#2f7fe6', '#174c98', 'drop'], ['#f5b400', '#a87200', 'star'], ['#27a05a', '#116636', 'clover'], ['#9a53e0', '#602a9c', 'dia'], ['#ff8126', '#b24e07', 'tri'],
    ['#22b8cc', '#0d7280', 'ring'], ['#ff7ab0', '#c03d78', 'flower'], ['#8a5a34', '#56341a', 'square'], ['#a2c51c', '#647c08', 'cross'], ['#3c4a68', '#1c2436', 'moon'], ['#a9b2c0', '#6b7484', 'dot']];
  // 布は10ステージごとに変わる：[名前, 地の色, もようの色, もよう, まわりの色]
  const CLOTH = [['あさの布', '#f6ecd8', '#e6d6b6', 'weave', '#7b5b45'], ['いちごの水玉', '#ffeef1', '#ffc9d4', 'dots', '#a84660'], ['そらのしま', '#eaf5ff', '#c4e0f8', 'stripe', '#3a6da0'], ['わかばのチェック', '#f0f8e2', '#cfe6ae', 'check', '#4c7a3c'],
    ['レモンの水玉', '#fffadd', '#f8e49a', 'dots', '#9a7420'], ['ラベンダーのしま', '#f5efff', '#dccbf6', 'stripe', '#66509c'], ['ミントのチェック', '#e8faf4', '#b8e8d6', 'check', '#2f7a70'], ['ももの布', '#fff1e6', '#f8d6bc', 'weave', '#a55f3f']];
  const clothNo = () => (st.mode === 'time' ? st.k : st.mode === 'daily' ? E.hash(st.day) : Math.floor((st.level - 1) / 10)) % CLOTH.length;
  const oval = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  function sign(g, k, x, y, r, c) {
    g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = g.strokeStyle = c; g.lineWidth = 0.42; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    const poly = (n, a, q, t) => { for (let i = 0; i < n; i++) { const z = q && i % 2 ? q : a, f = -Math.PI / 2 + (t || 0) + i * TAU / n; g.lineTo(Math.cos(f) * z, Math.sin(f) * z); } g.closePath(); g.fill(); };
    if (k === 'heart') { g.moveTo(0, 0.9); g.bezierCurveTo(-1.5, -0.1, -0.8, -1.2, 0, -0.4); g.bezierCurveTo(0.8, -1.2, 1.5, -0.1, 0, 0.9); g.fill(); } else if (k === 'drop') { g.moveTo(0, -1); g.quadraticCurveTo(0.8, 0, 0.62, 0.45); g.arc(0, 0.35, 0.63, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-0.8, 0, 0, -1); g.fill(); }
    else if (k === 'star') poly(10, 1, 0.45); else if (k === 'dia') poly(4, 1); else if (k === 'tri') poly(3, 1); else if (k === 'square') g.fillRect(-0.7, -0.7, 1.4, 1.4); else if (k === 'dot') { g.arc(0, 0, 0.7, 0, TAU); g.fill(); }
    else if (k === 'ring') { g.arc(0, 0, 0.65, 0, TAU); g.stroke(); } else if (k === 'cross') { g.moveTo(-0.6, -0.6); g.lineTo(0.6, 0.6); g.moveTo(0.6, -0.6); g.lineTo(-0.6, 0.6); g.stroke(); } else if (k === 'moon') { g.arc(0, 0, 0.85, 0.6, 5.2); g.quadraticCurveTo(-0.5, 0, 0.7, 0.48); g.fill(); }
    else { const n = k === 'clover' ? 4 : 5; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / n + (n === 4 ? 0.785 : 0); g.moveTo(Math.cos(a) * 0.52 + 0.42, Math.sin(a) * 0.52); g.arc(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.42, 0, TAU); } g.fill(); }
    g.restore();
  }

  // ---------- 配置と、動かない絵（1回だけ描いておく） ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, U = 40, ox = 0, oy = 0, under = null, G = null;
  const cx = (n) => ox + (n % G.N % st.b.cols + 0.5) * U, cy = (n) => oy + (Math.floor(n % G.N / st.b.cols) + 0.5) * U;
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return;
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (st) paint();
  }
  function paint() {
    const b = st.b, T = CLOTH[clothNo()], pad = b.tunnels.length ? 22 : 13; G = E.graph(b);
    U = Math.min((W - pad * 2) / b.cols, (H - pad * 2) / b.rows, 78); ox = (W - U * b.cols) / 2; oy = (H - U * b.rows) / 2;
    under = document.createElement('canvas'); under.width = cv.width; under.height = cv.height; const g = under.getContext('2d'); g.scale(dpr, dpr);
    document.documentElement.style.setProperty('--bg', T[4]);
    const bw = U * b.cols, bh = U * b.rows, m = pad - 5;
    rr(g, ox - m, oy - m + 5, bw + m * 2, bh + m * 2, 16, 'rgba(0,0,0,.25)'); rr(g, ox - m, oy - m, bw + m * 2, bh + m * 2, 16, T[1]);
    g.save(); g.clip(); g.fillStyle = g.strokeStyle = T[2]; const x0 = ox - m, y0 = oy - m, x1 = ox + bw + m, y1 = oy + bh + m;
    if (T[3] === 'dots') { for (let j = 0, y = y0 + 5; y < y1; y += 15, j++) for (let x = x0 + 5 + j % 2 * 9; x < x1; x += 18) oval(g, x, y, 2.6, 2.6, T[2]); } else if (T[3] === 'stripe') { for (let x = x0 + 4; x < x1; x += 15) g.fillRect(x, y0, 6, y1 - y0); } else if (T[3] === 'check') { g.globalAlpha = 0.6; for (let x = x0 + 4; x < x1; x += 22) g.fillRect(x, y0, 10, y1 - y0); for (let y = y0 + 4; y < y1; y += 22) g.fillRect(x0, y, x1 - x0, 10); } else { g.lineWidth = 1; g.globalAlpha = 0.8; for (let x = x0; x < x1; x += 4) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } for (let y = y0; y < y1; y += 4) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } }
    g.restore(); g.save(); g.setLineDash([7, 5]); g.lineWidth = 1.6; g.strokeStyle = T[4]; g.globalAlpha = 0.45; rr(g, ox - m + 3.5, oy - m + 3.5, bw + m * 2 - 7, bh + m * 2 - 7, 13); g.stroke(); g.restore();
    const hole = new Set(b.holes);
    for (let i = 0; i < G.N; i++) { const x = ox + i % b.cols * U, y = oy + Math.floor(i / b.cols) * U; if (!hole.has(i)) { rr(g, x + 1.6, y + 1.6, U - 3.2, U - 3.2, U * 0.16, 'rgba(255,255,255,.72)'); g.strokeStyle = 'rgba(90,60,40,.13)'; g.lineWidth = 1; g.stroke(); } }
    for (const i of hole) { const x = ox + i % b.cols * U, y = oy + Math.floor(i / b.cols) * U; rr(g, x + 2, y + 2, U - 4, U - 4, U * 0.2, T[4]); rr(g, x + 2, y + 2, U - 4, U - 4, U * 0.2, 'rgba(0,0,0,.28)'); rr(g, x + 2, y + 5, U - 4, U - 7, U * 0.18, T[4]); g.save(); g.setLineDash([4, 3.5]); g.lineWidth = 2; g.strokeStyle = '#fff'; g.globalAlpha = 0.8; rr(g, x + 1, y + 1, U - 2, U - 2, U * 0.22); g.stroke(); g.restore(); }
    // トンネル
    b.tunnels.forEach(([k, n], q) => { const col = ['#2b8a7e', '#c2571b'][q % 2]; for (const s of [0, 1]) { g.save(); if (k === 'h') { g.translate(s ? ox + bw : ox, oy + (n + 0.5) * U); if (!s) g.rotate(Math.PI); } else { g.translate(ox + (n + 0.5) * U, s ? oy + bh : oy); g.rotate(s ? Math.PI / 2 : -Math.PI / 2); } const h = Math.min(U * 0.42, 24); rr(g, -2, -h, 20, h * 2, 7, col); rr(g, 0, -h * 0.68, 15, h * 1.36, 5, '#2a1d1a'); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (q % 2) { g.moveTo(4, -5); g.lineTo(4, 5); g.moveTo(9, -5); g.lineTo(9, 5); } else { g.moveTo(5, -5); g.lineTo(10, 0); g.lineTo(5, 5); } g.stroke(); g.restore(); } });
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'step') { const f = 392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, n)] / 12); tone(f, f, 0.09, 0, 'triangle', 0.1); }
    else if (kind === 'back') tone(330, 280, 0.06, 0, 'triangle', 0.07);
    else if (kind === 'join') { tone(660, 660, 0.12, 0, 'triangle', 0.16); tone(990, 990, 0.18, 0.08, 'triangle', 0.14); }
    else if (kind === 'no') tone(200, 150, 0.09, 0, 'triangle', 0.12);
    else if (kind === 'tool') tone(520, 1040, 0.14, 0, 'sine', 0.14);
    else if (kind === 'over') [0, 0.16, 0.32].forEach((a, i) => tone(392 / (1 + i * 0.2), 370 / (1 + i * 0.2), 0.2, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 糸をのばす ----------
  let clock = 0, stroke = null, undo = [], kb = null, flash = {}, winT = -1; let parts = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  const cellAt = (x, y) => { const c = Math.floor((x - ox) / U), r = Math.floor((y - oy) / U); return c < 0 || r < 0 || c >= st.b.cols || r >= st.b.rows ? -1 : r * st.b.cols + c; };
  // そのマスにあるもの：ボタン（はし）か、糸
  function pick(i) {
    let c = st.b.ends.findIndex((e) => e.includes(i)); if (c >= 0) return [c, st.lines[c].length > 1 && st.lines[c][st.lines[c].length - 1] === i && !E.done(st.b, c, st.lines[c]) ? st.lines[c] : [i]];
    for (const n of [i, i + G.N]) { c = st.lines.findIndex((L) => L[L.length - 1] === n); if (c >= 0) return [c, st.lines[c]]; }
    for (const n of [i, i + G.N]) { c = st.lines.findIndex((L) => L.includes(n)); if (c >= 0) return [c, st.lines[c].slice(0, st.lines[c].indexOf(n) + 1)]; }
    return null;
  }
  function grab(i) {
    const p = i >= 0 && pick(i); if (!p) return false;
    stroke = { c: p[0], base: st.lines.map((L) => L.slice()), n: st.n, lastC: st.lastC, wait: false, hist: st.lines.map((L) => L.slice()) }; put(p[1]); return true;
  }
  function put(L) { st.lines = E.cut(stroke.base, stroke.c, L); }
  function go(v, tun) {   // 糸の先を、点 v へ
    const L = st.lines[stroke.c], q = E.extend(st, G, stroke.c, L, v); if (!q) return false;
    const more = q.length > L.length; put(q); if (tun) stroke.wait = true;
    if (E.done(st.b, stroke.c, q)) { snd('join'); flash[stroke.c] = 0.5; } else snd(more ? 'step' : 'back', q.length - 2); hud(); return true;
  }
  const tipOf = () => { const L = st.lines[stroke.c]; return L[L.length - 1]; };
  function dir(d) { const q = G.adj[tipOf()].find((z) => z[1] === d); return q ? go(q[0], q[2]) : false; }
  function toward(x, y) {
    for (let k = 0; k < 24; k++) {
      const t = tipOf(), i = t % G.N, tx = i % st.b.cols, ty = Math.floor(i / st.b.cols), px = Math.floor((x - ox) / U), py = Math.floor((y - oy) / U), dx = px - tx, dy = py - ty;
      if (stroke.wait) { if (dx || dy) return; stroke.wait = false; }
      if (!dx && !dy) return;
      const h = dx > 0 ? 1 : 3, v = dy > 0 ? 2 : 0, fx = Math.abs(x - cx(t)), fy = Math.abs(y - cy(t)), o = fx >= fy ? [dx ? h : -1, dy ? v : -1] : [dy ? v : -1, dx ? h : -1]; let ok = false;
      for (const d of o) if (d >= 0) { const e = G.adj[t].find((z) => z[1] === d); if (!e) continue; if (e[2] && (d === 1 ? x < ox + st.b.cols * U + 2 : d === 3 ? x > ox - 2 : d === 2 ? y < oy + st.b.rows * U + 2 : y > oy - 2)) continue; if (go(e[0], e[2])) { ok = true; break; } }
      if (!ok || !stroke) return;
    }
  }
  function release() {
    if (!stroke) return; const s = stroke; stroke = null;
    if (st.lines[s.c].length === 1) st.lines[s.c] = [];
    if (JSON.stringify(st.lines) !== JSON.stringify(s.hist)) { undo.push([s.hist, s.n, s.lastC]); if (undo.length > 60) undo.shift(); if (st.lastC !== s.c) { st.n++; st.lastC = s.c; } }
    hud(); persist(); check();
  }
  function check() {
    if (E.isClear(st)) { st.status = 'clear'; busy = true; winT = 0; hud(); finish(); return; }
    if (E.joined(st) === st.b.ends.length && !save.told.full) { save.told.full = 1; toast('あいているマスも、糸でうめてください'); }
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => { if (!canPlay() || stroke) return; kb = null; const [x, y] = pos(e); if (!grab(cellAt(x, y))) return; stroke.id = e.pointerId; stroke.x = x; stroke.y = y; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } });
  cv.addEventListener('pointermove', (e) => { if (!stroke || stroke.id !== e.pointerId) return; const [x, y] = pos(e), n = Math.max(1, Math.ceil(Math.hypot(x - stroke.x, y - stroke.y) / (U * 0.45))), x0 = stroke.x, y0 = stroke.y; stroke.x = x; stroke.y = y; for (let i = 1; i <= n; i++) toward(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n); });
  const up = (e) => { if (stroke && stroke.id === e.pointerId) release(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', (e) => {
    if (!canPlay()) return; const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[e.key], N = G.N, C = st.b.cols;
    if (d !== undefined) { e.preventDefault(); if (stroke) { dir(d); kb = tipOf() % N; stroke.wait = false; if (E.done(st.b, stroke.c, st.lines[stroke.c])) release(); } else if (kb === null) kb = st.b.ends[0][0]; else { const x = kb % C + E.DX[d], y = Math.floor(kb / C) + E.DY[d]; if (x >= 0 && y >= 0 && x < C && y < st.b.rows) kb = y * C + x; } }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (stroke) release(); else if (kb !== null) { if (grab(kb)) stroke.id = 'kb'; else snd('no'); } }
  });
  cv.addEventListener('blur', () => { if (stroke && stroke.id === 'kb') release(); });
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 220; parts.push({ x: W / 2 + (Math.random() - 0.5) * U * st.b.cols, y: H / 2 + (Math.random() - 0.5) * U * st.b.rows, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0, max: 0.9 + Math.random() * 0.6, c: COL[i % 8][0], r: Math.random() * 6 }); } }

  // ---------- 毎フレーム ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let last = performance.now(), sec = -1;
  function update(dt) {
    clock += dt; for (const c in flash) if ((flash[c] -= dt) <= 0) delete flash[c];
    if (winT >= 0) winT += dt;
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (st.mode === 'time' && live(st) && !busy && sheet.hidden && !document.hidden) { st.left -= dt; const s = Math.ceil(st.left); if (s !== sec) { sec = s; hud(); if (s <= 5 && s > 0) snd('back'); if (s % 10 === 0 && !stroke) persist(); } if (st.left <= 0) { st.left = 0; stroke = null; timeUp(); } }
  }
  // 1本の糸を描く。はしの点は、縦と横を別々に描くので、同じ色でも1区間ずつ描ける
  function yarn(L, c, tip) {
    if (L.length < 2 && !tip) return; const wd = U * (0.34 + (flash[c] ? 0.1 * Math.sin(flash[c] * 6.28) : 0)), segs = [[]];
    L.forEach((n, i) => { if (i) { const e = G.adj[L[i - 1]].find((q) => q[0] === n); if (e && e[2]) { segs[segs.length - 1].push([cx(L[i - 1]) + E.DX[e[1]] * U * 0.72, cy(L[i - 1]) + E.DY[e[1]] * U * 0.72]); segs.push([[cx(n) - E.DX[e[1]] * U * 0.72, cy(n) - E.DY[e[1]] * U * 0.72]]); } } segs[segs.length - 1].push([cx(n), cy(n)]); });
    if (tip) segs[segs.length - 1].push(tip);
    ctx.lineCap = ctx.lineJoin = 'round';
    const line = (dy, col, w, dash, off) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.lineDashOffset = off || 0; for (const s of segs) { ctx.beginPath(); s.forEach(([x, y], i) => { const p = s[i - 1], n = s[i + 1]; if (p && n) ctx.arcTo(x, y + dy, n[0], n[1] + dy, Math.min(U * 0.32, Math.hypot(n[0] - x, n[1] - y) * 0.5, Math.hypot(p[0] - x, p[1] - y) * 0.5)); else ctx.lineTo(x, y + dy); }); ctx.stroke(); } ctx.setLineDash([]); };
    line(U * 0.06, 'rgba(60,30,20,.22)', wd); line(0, COL[c][1], wd); line(0, COL[c][0], wd * 0.82); ctx.lineCap = 'butt'; line(0, 'rgba(255,255,255,.3)', wd * 0.7, [U * 0.07, U * 0.1]); ctx.lineCap = 'round';
  }
  function button(n, c, big) {
    const x = cx(n), y = cy(n), r = U * 0.38 * (big || 1); oval(ctx, x, y + U * 0.06, r, r, 'rgba(60,30,20,.28)'); oval(ctx, x, y, r, r, COL[c][1]); oval(ctx, x, y - U * 0.03, r * 0.95, r * 0.93, COL[c][0]);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = U * 0.03; ctx.beginPath(); ctx.arc(x, y - U * 0.03, r * 0.77, 0, TAU); ctx.stroke(); sign(ctx, COL[c][2], x, y - U * 0.03, r * 0.5, '#fff');
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (!under) return; ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(under, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = st.b, C = b.cols;
    st.lines.forEach((L, c) => { if (L.length > 1) for (const n of L) { const x = cx(n) - U / 2, y = cy(n) - U / 2; if (b.cross.includes(n % G.N)) continue; ctx.globalAlpha = 0.17; rr(ctx, x + 1.6, y + 1.6, U - 3.2, U - 3.2, U * 0.16, COL[c][0]); ctx.globalAlpha = 1; } });
    for (const [n, c] of b.marks) { ctx.strokeStyle = COL[c][1]; ctx.lineWidth = U * 0.13; ctx.beginPath(); ctx.arc(cx(n), cy(n), U * 0.31, 0, TAU); ctx.stroke(); ctx.strokeStyle = COL[c][0]; ctx.lineWidth = U * 0.085; ctx.stroke(); if (!st.lines[c].includes(n)) sign(ctx, COL[c][2], cx(n), cy(n), U * 0.13, COL[c][0]); }
    // はし：横の道が下、縦の道が上
    const plank = (n, vert) => { ctx.save(); ctx.translate(cx(n), cy(n)); if (vert) ctx.rotate(Math.PI / 2); rr(ctx, -U * 0.5, -U * 0.27, U, U * 0.54, U * 0.06, vert ? '#b98048' : '#dcc3a0'); rr(ctx, -U * 0.5, -U * 0.2, U, U * 0.4, 0, vert ? '#e2ac6e' : '#f1e2cb'); ctx.restore(); };
    for (const n of b.cross) plank(n, false);
    const cur = stroke ? stroke.c : -1; const tipAt = (c) => { if (c !== cur || stroke.id === 'kb' || stroke.wait || E.done(b, c, st.lines[c])) return null; const t = tipOf(), dx = Math.max(-1, Math.min(1, (stroke.x - cx(t)) / U)), dy = Math.max(-1, Math.min(1, (stroke.y - cy(t)) / U)), h = Math.abs(dx) > Math.abs(dy), d = h ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; if (!G.adj[t].some((q) => q[1] === d) || Math.max(Math.abs(dx), Math.abs(dy)) < 0.15) return null; const k = Math.min(0.42, Math.max(Math.abs(dx), Math.abs(dy)) * 0.6); return [cx(t) + E.DX[d] * k * U, cy(t) + E.DY[d] * k * U]; };
    st.lines.forEach((L, c) => { if (c !== cur) yarn(L, c); }); if (cur >= 0) yarn(st.lines[cur], cur, tipAt(cur));
    for (const n of b.cross) { plank(n, true); const v = n + G.N, c = st.lines.findIndex((L) => L.includes(v)); if (c >= 0) { ctx.save(); ctx.beginPath(); ctx.rect(cx(n) - U * 0.27, cy(n) - U * 0.5, U * 0.54, U); ctx.clip(); yarn(st.lines[c], c, c === cur ? tipAt(c) : null); ctx.restore(); } }
    ctx.lineCap = 'round'; for (const w of b.walls) { const [p, q] = w.split('-').map(Number), x = (cx(p) + cx(q)) / 2, y = (cy(p) + cy(q)) / 2, v = Math.abs(p - q) === 1 && Math.floor(p / C) === Math.floor(q / C); for (const [dy, c, l] of [[U * 0.04, 'rgba(60,30,20,.3)', 0.17], [0, '#54372a', 0.16], [-U * 0.01, '#8d6048', 0.09]]) { ctx.strokeStyle = c; ctx.lineWidth = U * l; ctx.beginPath(); ctx.moveTo(x - (v ? 0 : U * 0.42), y - (v ? U * 0.42 : 0) + dy); ctx.lineTo(x + (v ? 0 : U * 0.42), y + (v ? U * 0.42 : 0) + dy); ctx.stroke(); } }
    b.ends.forEach((e, c) => e.forEach((n) => button(n, c, winT >= 0 && !calm ? 1 + 0.16 * Math.max(0, Math.sin((winT - c * 0.05) * 9)) * Math.max(0, 1 - winT) : c === cur ? 1.1 : 1)));
    if (cur >= 0 && st.lines[cur].length > 1 && !E.done(b, cur, st.lines[cur])) { const t = tipAt(cur) || [cx(tipOf()), cy(tipOf())]; ctx.globalAlpha = 0.28; oval(ctx, t[0], t[1], U * 0.5, U * 0.5, COL[cur][0]); ctx.globalAlpha = 1; }
    if (kb !== null) { ctx.strokeStyle = '#1b2a4a'; ctx.lineWidth = 3; rr(ctx, cx(kb) - U / 2 + 1, cy(kb) - U / 2 + 1, U - 2, U - 2, 8); ctx.stroke(); }
    if (st.mode === 'level' && st.level === 1 && !st.n && !stroke && !calm) { const L = b.sol[0], k = (clock * 1.6) % (L.length + 1.2), i = Math.min(L.length - 1, Math.floor(k)), j = Math.min(L.length - 1, i + 1), f = k - i > 1 ? 1 : k - i, x = cx(L[i]) + (cx(L[j]) - cx(L[i])) * f, y = cy(L[i]) + (cy(L[j]) - cy(L[i])) * f; ctx.globalAlpha = 0.5; yarn(L.slice(0, i + 1), 0, [x, y]); ctx.globalAlpha = 1; oval(ctx, x, y, U * 0.24, U * 0.24, 'rgba(255,255,255,.9)'); ctx.strokeStyle = COL[0][1]; ctx.lineWidth = 2.5; ctx.stroke(); say('ボタンから指でなぞって、同じ色をつなぎます', Math.min(H - 18, oy + b.rows * U + 34)); }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.max); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 5); rr(ctx, -5, -3, 10, 6, 2, p.c); ctx.restore(); } ctx.globalAlpha = 1;
  }
  function say(m, y) { const z = Math.min(16, W / 23); ctx.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#4a2f22'; ctx.lineWidth = z * 0.35; ctx.strokeText(m, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(m, W / 2, y); }
  function frame(now) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (st) { update(dt); if (due(now)) draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function hud() {
    const t = st.mode === 'time', T = E.total(st.b), f = E.filled(st);
    $('lvLabel').textContent = t ? 'といた数' : st.mode === 'daily' ? 'きょう' : 'ステージ'; $('lv').textContent = t ? st.k : st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('pairs').innerHTML = `${E.joined(st)}<small>/${st.b.ends.length}</small>`; $('fillLabel').textContent = t ? 'のこり時間' : 'うめたマス'; $('fill').innerHTML = t ? mmss(st.left) : `${f}<small>/${T}</small>`; $('bar').style.width = (f / T * 100) + '%';
    const on = live(st) && !busy; $('hintN').textContent = HINTS - (st.hints || 0); $('hintBtn').disabled = !on || t || (st.hints || 0) >= HINTS; $('undoBtn').disabled = !on || !undo.length; $('resetBtn').disabled = !on || !st.lines.some((L) => L.length);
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
  $('hintBtn').addEventListener('click', () => {
    if (!canPlay() || stroke || (st.hints || 0) >= HINTS) return; const b = st.b;
    // まだ答えのとおりに通っていない色を、1本つなぐ
    const same = (L, s) => L.length === s.length && (L.every((n, i) => n === s[i]) || L.every((n, i) => n === s[s.length - 1 - i]));
    const c = b.sol.map((s, i) => i).filter((i) => !same(st.lines[i], b.sol[i])).sort((p, q) => b.sol[q].length - b.sol[p].length)[0]; if (c === undefined) return;
    undo.push([st.lines.map((L) => L.slice()), st.n, st.lastC]); st.lines = E.cut(st.lines, c, b.sol[c].slice()); st.hints = (st.hints || 0) + 1; st.lastC = -1; flash[c] = 0.5; snd('join'); hud(); persist(); check();
  });
  $('undoBtn').addEventListener('click', () => { if (!canPlay() || stroke || !undo.length) return; const u = undo.pop(); st.lines = u[0]; st.n = u[1]; st.lastC = u[2]; snd('back'); hud(); persist(); });
  $('resetBtn').addEventListener('click', () => { if (!canPlay() || stroke) return; undo.push([st.lines.map((L) => L.slice()), st.n, st.lastC]); st.lines = st.lines.map(() => []); st.n = 0; st.lastC = -1; snd('back'); toast('ぜんぶほどきました'); hud(); persist(); });
  $('menuBtn').addEventListener('click', () => { if (!busy && !stroke) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0;
  function restart() { const g = { mode: st.mode, level: st.level, ...E.start(st.b) }; if (st.day) g.day = st.day; begin(g); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = c.height = w * d; c.style.width = c.style.height = w + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint(g); return c; }
  function dialog(html, actions) {
    if (stroke) release(); kb = null; card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-pic]').forEach((q) => { const [i, w, k] = q.dataset.pic.split(':').map(Number); q.replaceWith(mini(w, (g) => { rr(g, 0, 0, w, w, w * 0.12, CLOTH[Math.floor(i / 3) % CLOTH.length][1]); g.save(); g.setLineDash([4, 3]); g.strokeStyle = 'rgba(120,80,60,.35)'; g.lineWidth = 1.3; rr(g, 2.5, 2.5, w - 5, w - 5, w * 0.1); g.stroke(); g.restore(); if (k < 0) { g.font = `800 ${w * 0.4}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(120,80,60,.35)'; g.fillText('？', w / 2, w / 2); } else Motifs.draw(g, i, w, k, true); })); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); setTimeout(intro, 300); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars)) + save.daily.total;
  const ALL = Motifs.list.length, owned = () => Math.min(ALL, Math.floor(totalStars() / PER));
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => { const n = owned(), i = Math.min(n, ALL - 1); return `<div class="art"><span data-pic="${i}:124:${n >= ALL ? 1 : totalStars() % PER / PER}"></span></div>`; };
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);
  const nextPic = () => (owned() < ALL ? `<p class="sub">あと星${PER - totalStars() % PER}つで「${Motifs.list[owned()]}」が完成します</p>` : '<p class="sub">ししゅうは、ぜんぶ完成しました</p>');

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, on = st.n > 0 || st.k > 0, go = first ? 'つづきをあそぶ' : 'もどる';
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today(), tg = cur === 'time' ? st : save.games.time;
    dialog(`
      ${art()}
      <h2>いとつなぎ</h2>
      ${nextPic()}
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">ステージ ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${CLOTH[Math.floor((lvN - 1) / 10) % CLOTH.length][0]}・星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの1枚　${isToday && on ? go : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : 'まだクリアしていません'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <button type="button" class="${cur === 'time' ? 'main' : ''}" data-a="time">3分チャレンジ　${cur === 'time' && on ? go : tg ? 'つづきから' : 'あそぶ'}<small>${save.time.plays ? 'さいこう ' + save.time.best + '問' : '3分で何問とけるか'}</small></button>
        <button type="button" data-a="pics">ししゅう帳<small>${owned()} / ${ALL}枚</small></button>
        <div class="row" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-a="pick">ステージをえらぶ</button><button type="button" data-a="help">あそびかた</button></div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), time: () => switchMode('time'), pick: () => showPick(false), pics: showPics, help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist(); let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (!g) g = m === 'time' ? E.newTime(seed(), 0, TIME) : E.newLevel(save.level);
    shut(); begin({ ...g });
  }
  function showHelp() {
    const far = Math.max(save.level, st.level);
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li><b>ボタンから指でなぞって</b>、同じ色・同じしるしのボタンを糸でつなぎます。</li>
        <li>糸どうしは重なれません。ほかの糸の上を通ると、その糸は切れます。</li>
        <li>すべての色をつないで、<b>あいているマスも全部</b>糸でうめるとクリアです。</li>
        <li>糸のとちゅうや先をなぞると、そこからやりなおせます。</li>
        <li>なぞった回数が少ないほど、星がふえます。星${PER}つごとに、ししゅうが1枚できます。</li>
        <li><b>ヒント</b>は、糸を1本つないでくれます（1ステージ${HINTS}回）。1回使うと星は2つまで、2回からは1つです。</li>
      </ul>
      <h3>しかけ</h3>
      <table>${E.GIMMICKS.map((k) => (k[2] <= far || save.told[k[0]] ? `<tr><td style="white-space:nowrap;vertical-align:top"><b>${k[1]}</b></td><td style="font-weight:500;text-align:left">${k[3]}</td></tr>` : `<tr><td>？</td><td style="font-weight:500;text-align:left">ステージ${k[2]}で登場</td></tr>`)).join('')}</table>
      <p class="sub">問題は、先に答えを作ってから出しているので、かならず解けます。用意した答えとちがっても、全部うまればクリアです。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showPics() {
    const n = owned();
    dialog(`
      <h2>ししゅう帳</h2>
      ${nextPic()}
      <div class="menu">${Motifs.list.map((name, i) => `<div class="pic"><span data-pic="${i}:92:${i < n ? 1 : i === n ? totalStars() % PER / PER : -1}"></span><b>${i <= n ? name : '？'}</b></div>`).join('')}</div>
      <h3>きろく</h3>
      <table><tr><td>クリアした数</td><td>${fmtN(save.stats.cleared)}</td></tr><tr><td>集めた星</td><td>${fmtN(totalStars())}</td></tr><tr><td>1回ずつなぞってクリア</td><td>${fmtN(save.stats.perfect)}回</td></tr><tr><td>糸でうめたマス</td><td>${fmtN(save.stats.cells)}</td></tr><tr><td>きょうの1枚をクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showPick(under3) {
    const max = save.level, list = [], curN = st.mode === 'level' ? st.level : 0;
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    dialog(`
      <h2>ステージをえらぶ</h2>
      <p class="sub">クリアしたステージは、もう一度あそべます</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のステージはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    { all: () => showPick(false), u3: () => showPick(true), go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { close(); return; } shut(); persist(); begin(E.newLevel(n)); }, back: () => showMenu(menuFirst) });
  }
  const levelGame = () => save.games.level || E.newLevel(save.level);
  async function finish() {
    const done = st, before = owned(); save.stats.cleared++; save.stats.cells += E.total(done.b); if (done.n <= done.b.ends.length && !done.hints) save.stats.perfect++;
    snd('win'); burst(34);
    if (done.mode === 'time') { const next = E.newTime(done.seed, done.k + 1, done.left); save.games.time = next; persist(); await sleep(650); busy = false; begin(next, true); return; }
    const s = E.stars(done), L = done.mode === 'level'; let rec = false;
    if (L) { const prev = save.stars[done.level] || 0; save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev; if (done.level >= save.level) save.level = done.level + 1; save.games.level = null; }
    else { const d = save.daily; if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; d.total += s; } else if (s > d.stars) { d.total += s - d.stars; d.stars = s; rec = true; } save.games.daily = null; }
    persist(); cloudNow(); await sleep(1100);
    const next = L ? E.newLevel(Math.min(done.level + 1, save.level)) : levelGame(); save.games.level = next; persist(); busy = false;
    const got = owned() > before ? owned() - 1 : -1;
    dialog(`
      <h2>${L ? `ステージ ${done.level} クリア` : 'きょうの1枚<br>クリア'}</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
      ${got >= 0 ? `<div class="art"><span data-pic="${got}:150:1"></span></div><p><span class="new">ししゅう「${Motifs.list[got]}」が完成しました</span></p>` : art() + nextPic()}
      <div class="nums"><div><span>なぞった回数</span><b>${done.n}</b></div><div><span>星3つは</span><b>${done.b.ends.length + 2}回</b></div><div>${L ? `<span>星の合計</span><b>${fmtN(totalStars())}</b>` : `<span>つづけて</span><b>${save.daily.streak}日</b>`}</div></div>
      <div class="btns"><button type="button" class="main" data-a="next">${L ? `ステージ ${next.level} へ` : 'ステージにもどる'}</button><button type="button" data-a="again">もう一度${s < 3 ? '（星3つをめざす）' : ''}</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { shut(); begin({ ...next }); }, again: () => { shut(); restart(); }, menu: () => { begin({ ...next }, true); showMenu(false); } });
  }
  function timeUp() {
    const n = st.k, rec = n > save.time.best; save.time.best = Math.max(save.time.best, n); save.time.plays++; st.status = 'over'; save.games.time = null; snd('over'); persist(); cloudNow(); hud();
    dialog(`<h2>時間になりました</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<div class="nums" style="grid-template-columns:repeat(2,1fr)"><div><span>といた数</span><b>${n}問</b></div><div><span>さいこう</span><b>${save.time.best}問</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">ステージにもどる</button></div>`,
    { again: () => { shut(); begin(E.newTime(seed(), 0, TIME)); }, menu: () => { shut(); begin({ ...levelGame() }); } });
  }

  // 新しいステージをはじめる
  function begin(game, quiet) {
    st = game; stroke = null; undo = []; kb = null; busy = false; winT = -1; flash = {}; if (!quiet) parts = [];
    G = E.graph(st.b); if (W) paint(); hud(); persist(); if (!quiet) setTimeout(intro, 450);
  }
  // はじめて見るしかけの説明
  function intro() {
    if (!sheet.hidden || !live(st) || busy || stroke || st.mode === 'time' && st.k) return;
    const b = st.b, has = { hole: b.holes.length, wall: b.walls.length, cross: b.cross.length, mark: b.marks.length, tunnel: b.tunnels.length }, ks = E.GIMMICKS.filter((k) => has[k[0]] && !save.told[k[0]]); if (!ks.length) return;
    const at = { hole: () => b.holes[0], wall: () => +b.walls[0].split('-')[0], cross: () => b.cross[0], mark: () => b.marks[0][0], tunnel: () => (b.tunnels[0][0] === 'h' ? b.tunnels[0][1] * b.cols : b.tunnels[0][1]) };
    ks.forEach((k) => { save.told[k[0]] = 1; }); persist();
    dialog(`<h2>${ks.length > 1 ? 'あたらしいしかけ' : ks[0][1]}</h2>${ks.map((k) => `<div class="art"><span data-it="${k[0]}"></span></div><p>${ks.length > 1 ? `<b>${k[1]}</b><br>` : ''}${k[3]}</p>`).join('')}<div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close });
    card.querySelectorAll('[data-it]').forEach((q) => { const n = at[q.dataset.it](), w = 124, s = U * 2.3; q.replaceWith(mini(w, (g) => { rr(g, 0, 0, w, w, 18); g.clip(); g.fillStyle = CLOTH[clothNo()][4]; g.fillRect(0, 0, w, w); g.drawImage(cv, (cx(n) - s / 2) * dpr, (cy(n) - s / 2) * dpr, s * dpr, s * dpr, 0, 0, w, w); })); });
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
    if (window.SiteCloud) return window.SiteCloud.open('ito');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/ito') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10 + ((x.daily && x.daily.total) || 0) + ((x.time && x.time.plays) || 0) * 0.001;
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
          while (busy || stroke) await sleep(200);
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
    let g = save.games[save.mode]; if (save.mode === 'daily' && g && g.day !== today()) g = null;
    return g ? { ...g } : save.mode === 'daily' ? E.newDaily(today()) : save.mode === 'time' ? E.newTime(seed(), 0, TIME) : E.newLevel(save.level);
  }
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
