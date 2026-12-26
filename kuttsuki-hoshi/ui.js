// くっつき星：画面（canvas への描画・操作・アニメーション・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => parts.length || rings.length || pops.length || hangT < 1 || flash > 0 || (g && sheet.hidden && (g.danger > 0.2 || g.stars.some((s) => { const v = s.b.getLinearVelocity(); return s.b.isAwake() && v.x * v.x + v.y * v.y > 0.0016; })));
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const T = E.TIERS;
  const $ = (id) => document.getElementById(id);
  const KEY = 'kuttsuki-hoshi-v1';
  const TAU = Math.PI * 2;
  const validGame = (g) => g && g.v === 1 && Array.isArray(g.stars) && g.stars.every((s) => s.t >= 0 && s.t < T.length && isFinite(s.x) && isFinite(s.y)) &&
    g.cur >= 0 && g.cur < T.length && (g.mode === 'endless' || g.mode === 'daily');
  const fresh = () => ({ v: 1, sound: true, mode: 'endless', best: 0, maxTier: 0, made: {}, games: { endless: null, daily: null },
    daily: { day: '', best: 0, streak: 0, last: '', days: 0 }, stats: { games: 0, merges: 0, drops: 0 }, at: 0 });

  let save = fresh();
  let g = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function syncCur() { if (g) { save.games[g.mode] = g.toJSON(); save.mode = g.mode; } }
  function persist() {
    syncCur();
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s);
    out.daily = Object.assign(fresh().daily, s.daily || {});
    out.stats = Object.assign(fresh().stats, s.stats || {});
    out.games = Object.assign(fresh().games, s.games || {});
    out.made = s.made || {};
    for (const k of Object.keys(out.games)) if (!validGame(out.games[k])) out.games[k] = null;
    return out;
  }
  // 遊んでいる間は、ときどき保存する（星は動きつづけるので、落としたときと合体したときに、まとめて）
  let saveT = 0;
  function saveSoon() { if (!saveT) saveT = setTimeout(() => { saveT = 0; persist(); }, 1200); }

  // ---------- 星の絵 ----------
  function hexRgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function dot(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); }
  // t 段目の星を、中心 0,0・半径 R で描く（顔つき）
  function starArt(c, t, R) {
    const col = T[t][2];
    c.save();
    // からだ
    c.beginPath(); c.arc(0, 0, R, 0, TAU);
    const gr = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    gr.addColorStop(0, mix(col, '#ffffff', 0.45)); gr.addColorStop(0.7, col); gr.addColorStop(1, mix(col, '#1a1040', 0.25));
    c.fillStyle = gr; c.fill();
    c.save(); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();
    // もよう
    if (t === 0) { c.fillStyle = '#fff7c9'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? R * 0.3 : R * 0.62; c.lineTo(Math.cos(a) * d, Math.sin(a) * d - R * 0.05); } c.closePath(); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1; }
    if (t === 2) { for (const [x, y] of [[0.5, -0.5], [-0.55, 0.45], [0.6, 0.35]]) dot(c, x * R, y * R, R * 0.07, '#e8f7ff'); }
    if (t === 3) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = R * 0.1; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(R * 0.2, -R * 0.6 + i * R * 0.25); c.lineTo(R * 1.1, -R * 0.95 + i * R * 0.25); c.stroke(); } }
    if (t === 4) { for (const [x, y, r] of [[-0.45, -0.35, 0.16], [0.5, 0.35, 0.2], [0.15, -0.6, 0.1], [-0.5, 0.45, 0.12]]) dot(c, x * R, y * R, r * R, 'rgba(200,170,90,.35)'); }
    if (t === 5) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = R * 0.08; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-R, -R * 0.6 + i * R * 0.18); c.quadraticCurveTo(-R * 0.3, -R * 0.75 + i * R * 0.18, R * 0.1, -R * 0.55 + i * R * 0.2); c.stroke(); } }
    if (t === 6) { for (const [x, y, r] of [[-0.5, -0.4, 0.18], [0.55, 0.45, 0.14], [0.35, -0.55, 0.1]]) dot(c, x * R, y * R, r * R, 'rgba(150,40,20,.35)'); }
    if (t === 7) { c.fillStyle = '#5fcf6a'; c.beginPath(); c.ellipse(-R * 0.45, -R * 0.35, R * 0.35, R * 0.22, 0.5, 0, TAU); c.ellipse(R * 0.5, R * 0.45, R * 0.4, R * 0.25, -0.4, 0, TAU); c.ellipse(R * 0.55, -R * 0.6, R * 0.2, R * 0.12, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(0, -R * 0.92, R * 0.5, R * 0.14, 0, 0, TAU); c.fill(); }
    if (t === 8) { c.fillStyle = 'rgba(160,90,40,.35)'; for (const y of [-0.65, -0.25, 0.55]) c.fillRect(-R, y * R, R * 2, R * 0.16); dot(c, R * 0.45, R * 0.3, R * 0.16, 'rgba(200,70,40,.6)'); }
    if (t === 9) { c.fillStyle = 'rgba(180,130,40,.25)'; for (const y of [-0.6, 0.45]) c.fillRect(-R, y * R, R * 2, R * 0.14); }
    if (t === 10) { c.fillStyle = 'rgba(255,240,150,.4)'; dot(c, -R * 0.4, -R * 0.45, R * 0.25, 'rgba(255,250,200,.45)'); }
    c.restore();
    // ふち
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.lineWidth = Math.max(1, R * 0.06); c.strokeStyle = mix(col, '#1a1040', 0.45); c.stroke();
    // こんぺいとうのつぶつぶ
    if (t === 1) for (let i = 0; i < 8; i++) { const a = i * TAU / 8; dot(c, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, R * 0.17, col); c.strokeStyle = mix(col, '#1a1040', 0.45); c.lineWidth = R * 0.05; c.stroke(); }
    // どせいの輪
    if (t === 9) { c.save(); c.rotate(-0.35); c.beginPath(); c.ellipse(0, R * 0.05, R * 1.25, R * 0.3, 0, 0.15, Math.PI - 0.15); c.strokeStyle = '#fff3c4'; c.lineWidth = R * 0.14; c.stroke(); c.restore(); }
    // 顔
    const ink = '#2a1c4a', er = R * (t < 2 ? 0.13 : 0.1), ey = -R * 0.02, ex = R * (t < 2 ? 0.3 : 0.28);
    dot(c, -ex, ey, er, ink); dot(c, ex, ey, er, ink);
    dot(c, -ex + er * 0.35, ey - er * 0.35, er * 0.4, '#fff'); dot(c, ex + er * 0.35, ey - er * 0.35, er * 0.4, '#fff');
    c.beginPath(); c.arc(0, ey + R * 0.12, R * 0.14, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = ink; c.lineWidth = Math.max(1, R * 0.06); c.lineCap = 'round'; c.stroke();
    c.globalAlpha = 0.55; dot(c, -ex - R * 0.12, ey + R * 0.2, R * 0.1, '#ff7aa0'); dot(c, ex + R * 0.12, ey + R * 0.2, R * 0.1, '#ff7aa0'); c.globalAlpha = 1;
    // つや
    c.beginPath(); c.ellipse(-R * 0.42, -R * 0.52, R * 0.22, R * 0.11, -0.6, 0, TAU); c.fillStyle = 'rgba(255,255,255,.5)'; c.fill();
    c.restore();
  }
  const cache = new Map();
  function sprite(t, R) {
    const k = t + '|' + Math.round(R * 4);
    let s = cache.get(k);
    if (s) return s;
    const pad = t === 9 ? R * 0.35 : 2;
    s = document.createElement('canvas');
    const size = Math.ceil((R + pad) * 2 * dpr);
    s.width = s.height = Math.max(2, size);
    const c = s.getContext('2d'); c.scale(dpr, dpr); c.translate(R + pad, R + pad);
    starArt(c, t, R);
    s.half = R + pad;
    cache.set(k, s);
    return s;
  }
  function iconCanvas(t, size, locked) {
    const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3);
    c.width = c.height = Math.ceil(size * d); c.style.width = c.style.height = size + 'px';
    const x = c.getContext('2d'); x.scale(d, d); x.translate(size / 2, size / 2);
    const R = size * 0.38;
    if (locked) { x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fillStyle = '#cfc6e4'; x.fill(); x.fillStyle = '#fff'; x.font = `800 ${Math.round(R)}px "M PLUS Rounded 1c",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 2); }
    else starArt(x, t, t === 9 ? R * 0.8 : R);
    return c;
  }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, S = 40, ox = 0, oy = 0, stripH = 40;
  const sky = [];
  function layout() {
    const r = $('table').getBoundingClientRect();
    const nd = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    if (nd !== dpr) cache.clear();
    dpr = nd; W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    stripH = Math.max(34, Math.min(48, W / 12));
    const ns = Math.min((W - 28) / E.BW, (H - stripH - 26) / (E.BH + 1.35));
    if (Math.abs(ns - S) > 0.01) cache.clear();
    S = ns;
    ox = W / 2; oy = H - stripH - 12; // 箱の底のまん中
    sky.length = 0;
    for (let i = 0; i < 46; i++) sky.push({ x: Math.random() * W, y: Math.random() * (H - stripH), r: Math.random() * 1.3 + 0.4, p: Math.random() * TAU });
  }
  const X = (x) => ox + x * S, Y = (y) => oy - y * S;

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), gg = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      gg.gain.setValueAtTime(0.0001, t0 + at); gg.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(gg).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'drop') tone(700, 380, 0.12, 0, 'sine', 0.13);
    else if (kind === 'merge') { const f = 380 * Math.pow(1.122, n || 0); tone(f, f * 1.5, 0.14, 0, 'triangle', 0.16); tone(f * 1.5, f * 2, 0.12, 0.06, 'sine', 0.1); }
    else if (kind === 'super') [0, 0.08, 0.16, 0.24, 0.36, 0.5].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52, 3][i]; tone(f, f, 0.3, a, 'triangle', 0.15); });
    else if (kind === 'new') [0, 0.1, 0.2].forEach((a, i) => tone(660 * 1.26 ** i, 680 * 1.26 ** i, 0.2, a, 'triangle', 0.14));
    else if (kind === 'sweep') tone(900, 300, 0.3, 0, 'sine', 0.15);
    else if (kind === 'warn') tone(330, 320, 0.08, 0, 'square', 0.04);
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 操作 ----------
  let holding = false, clock = 0, hangT = 1;
  const parts = [], rings = [], pops = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const toWorld = (e) => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left - ox) / S; };
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden || !g || busy) return;
    if (g.status === 'over') { showOver(false); return; }
    holding = true; g.aim(toWorld(e));
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* なくても動く */ }
  });
  cv.addEventListener('pointermove', (e) => { if (!g || !sheet.hidden || g.status !== 'play') return; if (holding || e.pointerType === 'mouse') g.aim(toWorld(e)); });
  cv.addEventListener('pointerup', (e) => {
    if (!holding) return;
    holding = false;
    if (!g || g.status !== 'play' || !sheet.hidden) return;
    g.aim(toWorld(e));
    if (g.drop()) { snd('drop'); hangT = 0; save.stats.drops++; hud(); saveSoon(); }
  });
  cv.addEventListener('pointercancel', () => { holding = false; });

  function burst(x, y, col, n, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = S * (sp || 1) * (1.5 + Math.random() * 3.5);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - S, life: 0, max: 0.45 + Math.random() * 0.4, c: i % 3 ? col : '#fff', r: S * (0.04 + Math.random() * 0.05) });
    }
  }
  function onEvents(evs) {
    for (const ev of evs) {
      if (ev.type === 'merge') {
        const x = X(ev.x), y = Y(ev.y);
        burst(x, y, T[ev.t][2], 8 + ev.t * 2);
        rings.push({ x, y, r: T[ev.t][1] * S, t: 0, c: T[ev.t][2] });
        pops.push({ text: '+' + ev.pts, x, y: y - T[ev.t][1] * S, life: 0 });
        snd('merge', ev.t);
        save.made[ev.t] = (save.made[ev.t] || 0) + 1;
        save.stats.merges++;
        if (ev.t > save.maxTier) { save.maxTier = ev.t; setTimeout(() => { snd('new'); toast('はじめての「' + T[ev.t][0] + '」！'); }, 150); }
        saveSoon();
      } else if (ev.type === 'super') {
        const x = X(ev.x), y = Y(ev.y);
        burst(x, y, '#ffe07a', 60, 2.2);
        rings.push({ x, y, r: T[ev.t][1] * S * 1.5, t: 0, c: '#fff3b0' });
        pops.push({ text: 'ちょうしんせい！ +' + E.SUPER, x: W / 2, y: H * 0.35, life: 0, big: true });
        flash = 1;
        save.made.super = (save.made.super || 0) + 1;
        snd('super'); saveSoon();
      } else if (ev.type === 'sweep+') { setTimeout(() => toast('はらう +1'), 300); }
      else if (ev.type === 'over') { over(); }
    }
    if (evs.length) hud();
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), flash = 0, warnT = 0;
  function update(dt) {
    clock += dt;
    if (g && sheet.hidden && !document.hidden && !busy) onEvents(g.step(dt));
    hangT = Math.min(1, hangT + dt * 3);
    flash = Math.max(0, flash - dt * 1.5);
    if (g && g.danger > 0.2 && g.status === 'play' && clock - warnT > 0.5) { warnT = clock; snd('warn'); }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += S * 8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt; if (rings[i].t > 0.45) rings.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > (pops[i].big ? 1.8 : 0.9)) pops.splice(i, 1); }
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // 夜空の星
    for (const s of sky) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 1.6 + s.p); dot(ctx, s.x, s.y, s.r, '#fff'); }
    ctx.globalAlpha = 1;
    if (!g) return;
    const bw = E.BW * S, bh = E.BH * S, bx = X(-E.BW / 2), by = Y(E.BH);
    // 箱
    ctx.fillStyle = 'rgba(160,170,255,.07)'; ctx.fillRect(bx, by, bw, bh);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(210,215,255,.55)'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 2, by - S * 0.3); ctx.lineTo(bx - 2, oy + 2); ctx.lineTo(bx + bw + 2, oy + 2); ctx.lineTo(bx + bw + 2, by - S * 0.3); ctx.stroke();
    // 線
    const ly = Y(E.LINE), dg = g.danger;
    ctx.setLineDash([8, 7]); ctx.lineWidth = 2.5;
    ctx.strokeStyle = dg > 0 ? `rgba(255,${120 - dg * 80},${120 - dg * 80},${0.6 + 0.4 * Math.sin(clock * 14)})` : 'rgba(255,180,200,.45)';
    ctx.beginPath(); ctx.moveTo(bx, ly); ctx.lineTo(bx + bw, ly); ctx.stroke(); ctx.setLineDash([]);
    // 落とす星と、落ちる場所のめやす
    if (g.status === 'play') {
      const t = g.cur, x = X(g.clampX(g.aimX)), y = Y(E.DROP_Y), R = T[t][1] * S;
      if (g.canDrop()) {
        ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.setLineDash([3, 6]);
        ctx.beginPath(); ctx.moveTo(x, y + R); ctx.lineTo(x, oy); ctx.stroke(); ctx.setLineDash([]);
      }
      const k = g.canDrop() ? Math.min(1, hangT * 1.5) : 0;
      if (k > 0) { const sp = sprite(t, R); ctx.globalAlpha = k; ctx.drawImage(sp, x - sp.half * k, y - sp.half * k, sp.half * 2 * k, sp.half * 2 * k); ctx.globalAlpha = 1; }
    }
    // 星
    for (const s of g.stars) {
      const p = s.b.getPosition(), R = T[s.t][1] * S, sp = sprite(s.t, R);
      const x = X(p.x), y = Y(p.y);
      if (s.t === T.length - 1) { const gl = ctx.createRadialGradient(x, y, R * 0.8, x, y, R * 1.6); gl.addColorStop(0, 'rgba(255,200,80,.45)'); gl.addColorStop(1, 'rgba(255,200,80,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, R * 1.6, 0, TAU); ctx.fill(); }
      const pop = s.age < 0.75 && s.age > 0.55 ? 1 + Math.sin((s.age - 0.55) / 0.2 * Math.PI) * 0.12 : 1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-s.b.getAngle()); ctx.scale(pop, pop);
      ctx.drawImage(sp, -sp.half, -sp.half, sp.half * 2, sp.half * 2);
      ctx.restore();
      if (s.over > 0) { ctx.globalAlpha = Math.min(0.6, s.over / E.OVER_TIME); ctx.lineWidth = 3; ctx.strokeStyle = '#ff5a6e'; ctx.beginPath(); ctx.arc(x, y, R + 3, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    for (const r of rings) { const k = r.t / 0.45; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4 * (1 - k) + 1; ctx.strokeStyle = r.c; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1 + k * 0.9), 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); dot(ctx, p.x, p.y, p.r, p.c); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pops) {
      const max = p.big ? 1.8 : 0.9, sz = Math.round(p.big ? Math.max(22, S * 0.55) : Math.max(15, S * 0.36)), yy = p.y - p.life * S * 0.6;
      ctx.font = `800 ${sz}px "M PLUS Rounded 1c", sans-serif`;
      ctx.globalAlpha = Math.min(1, 3 * (1 - p.life / max)); ctx.lineWidth = Math.max(3, sz * 0.22); ctx.strokeStyle = '#1a1040'; ctx.lineJoin = 'round';
      ctx.strokeText(p.text, p.x, yy); ctx.fillStyle = p.big ? '#ffe07a' : '#fff'; ctx.fillText(p.text, p.x, yy);
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = `rgba(255,245,200,${flash * 0.5})`; ctx.fillRect(0, 0, W, H); }
    // しんかの順番（下の帯）：作ったことのある星だけ色つき
    const n = T.length, gap = (W - 20) / n, cy = H - stripH / 2 - 2;
    for (let i = 0; i < n; i++) {
      const cx = 10 + gap * (i + 0.5), R = Math.min(gap * 0.42, stripH * 0.42) * (0.55 + 0.45 * i / (n - 1));
      if (i <= save.maxTier || i <= 4) { const sp = sprite(i, R); ctx.drawImage(sp, cx - sp.half, cy - sp.half, sp.half * 2, sp.half * 2); }
      else { ctx.globalAlpha = 0.35; dot(ctx, cx, cy, R, '#b9b8e8'); ctx.globalAlpha = 1; }
      if (i < n - 1) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); const ax = cx + gap / 2; ctx.moveTo(ax - 2, cy - 3); ctx.lineTo(ax + 2, cy); ctx.lineTo(ax - 2, cy + 3); ctx.fill(); }
    }
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); if (due(now)) draw(); requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  function hud() {
    $('modeLabel').textContent = g.mode === 'daily' ? 'きょう ' + dayLabel(g.day) : 'スコア';
    $('score').textContent = fmtN(g.score);
    const best = g.mode === 'daily' ? (save.daily.day === g.day ? save.daily.best : 0) : save.best;
    $('best').textContent = fmtN(Math.max(best, g.score));
    $('sweepN').textContent = g.sweeps;
    $('sweepBtn').disabled = g.sweeps <= 0 || g.status !== 'play' || !g.stars.some((s) => s.t <= 1);
    const nc = $('nextCv'), d = Math.min(window.devicePixelRatio || 1, 3);
    if (nc.dataset.t !== String(g.next) || nc.width !== 40 * d) {
      nc.dataset.t = g.next; nc.width = nc.height = 40 * d;
      const x = nc.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, 40, 40); x.translate(20, 20);
      starArt(x, g.next, 10 + g.next * 2.2);
    }
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする。
  // 2回目のタップでの拡大だけを止めて、そのタップはボタンを押したことにする（ボタンの連打がそのまま効く）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400;
    lastTouchEnd = now;
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select,canvas')) return;
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('sweepBtn').addEventListener('click', () => {
    if (busy || !g) return;
    const gone = g.sweep();
    if (!gone) return;
    snd('sweep');
    for (const s of gone) burst(X(s.x), Y(s.y), T[s.t][2], 6);
    toast('小さい星を はらいました');
    hud(); persist();
  });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('drop'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    holding = false;
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-star]').forEach((el) => { const [t, s, l] = el.dataset.star.split(':'); el.replaceWith(iconCanvas(+t, +s || 40, l === 'x')); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
    persist();
  }
  const close = () => { sheet.hidden = true; last = performance.now(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const art = () => `<div class="art"><span data-star="0:26"></span><span data-star="2:34"></span><span data-star="4:44"></span><span data-star="7:56"></span></div>`;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const cur = g.mode;
    const playLabel = (m) => (cur === m && g.status === 'play' ? (first ? 'つづきをあそぶ' : 'もどる') : 'あそぶ');
    const dOk = save.daily.day === today();
    const streak = save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0;
    dialog(`
      ${art()}
      <h2>くっつき星</h2>
      <p class="sub">左右に動かして、指をはなすと星が落ちます。同じ星どうしがふれると、くっついて大きくなります</p>
      <div class="btns">
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">エンドレス　${playLabel('endless')}<small>ベスト ${fmtN(save.best)}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの1回　${cur === 'daily' && g.day === today() ? playLabel('daily') : 'あそぶ'}<small>${dOk ? 'きょうのベスト ' + fmtN(save.daily.best) : 'きょうはまだ遊んでいません'}${streak ? '・' + streak + '日つづけて遊んでいます' : '・毎日おなじ順番で星が出ます'}</small></button>
        <div class="row">
          <button type="button" data-a="book">ほしぞら図鑑</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    { endless: () => switchMode('endless'), daily: () => switchMode('daily'), book: () => showBook(), help: () => showHelp(), account: () => accountAct() });
  }
  function switchMode(m) {
    if (g.mode === m && (m !== 'daily' || g.day === today())) { close(); if (g.status === 'over') showOver(false); return; }
    persist();
    const s = save.games[m];
    let ng;
    if (m === 'daily') ng = s && s.day === today() ? new E.Game({ saved: s }) : E.newDaily(today());
    else ng = s ? new E.Game({ saved: s }) : new E.Game({ mode: 'endless' });
    close();
    begin(ng);
    if (g.status === 'over') showOver(false);
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>箱の上で指を左右に動かして位置を決め、指をはなすと星が落ちます（マウスなら、動かしてクリック）。</li>
        <li><b>同じ星どうし</b>がふれると、くっついて1段大きな星になります。大きいほど点が高くなります。</li>
        <li>いちばん大きい<b>たいよう</b>どうしがくっつくと「ちょうしんせい」で消えて、<b>+${E.SUPER}</b>。</li>
        <li>星が<b>点線より上</b>にはみ出したまま、しばらくたつと、おしまいです（赤く光ったら注意）。</li>
        <li>右上の「つぎ」に、その次に落ちる星が出ています。落ちてくるのは小さい5つだけです。</li>
        <li><b>はらう</b>：いちばん小さい2つ（ほしくず・こんぺいとう）を、ぜんぶ消します。${fmtN(E.SWEEP_EVERY)}点ごとに1回ふえます（${E.SWEEP_MAX}回まで）。</li>
        <li>おしまいになっても、1回だけ「つづける」ができます。</li>
      </ul>
      <p class="sub">下の帯は、星が大きくなる順番です。きょうの1回は、その日はだれでもおなじ順番で星が出ます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showBook() {
    const cells = T.map((t, i) => {
      const open = i <= Math.max(save.maxTier, 4) && (i <= 4 || save.made[i]);
      return open ? `<div><span data-star="${i}:46"></span><b>${t[0]}</b>${i <= 4 ? '' : fmtN(save.made[i]) + 'こ'}</div>` : `<div class="locked"><span data-star="${i}:46:x"></span><b>？</b>まだ</div>`;
    }).join('');
    dialog(`
      <h2>ほしぞら図鑑</h2>
      <p class="sub">くっつけて作った星です（小さい5つは、はじめから落ちてきます）</p>
      <div class="book">${cells}<div><span data-star="10:46${save.made.super ? '' : ':x'}"></span><b>ちょうしんせい</b>${fmtN(save.made.super)}回</div></div>
      <table>
        <tr><td>エンドレスのベスト</td><td>${fmtN(save.best)}</td></tr>
        <tr><td>遊んだ回数</td><td>${fmtN(save.stats.games)}</td></tr>
        <tr><td>きょうの1回で遊んだ日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>くっつけた回数</td><td>${fmtN(save.stats.merges)}</td></tr>
        <tr><td>落とした星</td><td>${fmtN(save.stats.drops)}</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }

  // ---------- おしまい ----------
  async function over() {
    busy = true;
    let rec = false;
    if (!g.recorded) {
      g.recorded = true;
      save.stats.games++;
      if (g.mode === 'endless') { if (g.score > save.best) { rec = g.score > 0; save.best = g.score; } }
      else {
        const d = save.daily;
        if (d.day !== g.day) { d.day = g.day; d.best = 0; }
        if (g.score > d.best) { d.best = g.score; rec = g.score > 0; }
        if (d.last !== g.day) { d.streak = d.last === yesterday() && g.day === today() ? d.streak + 1 : 1; d.last = g.day; d.days++; }
      }
    }
    persist(); cloudNow();
    snd(rec ? 'win' : 'lose');
    await sleep(700);
    busy = false;
    showOver(rec);
  }
  function showOver(rec) {
    const best = g.mode === 'endless' ? save.best : save.daily.best;
    dialog(`
      <div class="art"><span data-star="${g.maxTier}:60"></span></div>
      <h2>おしまい</h2>
      ${rec ? '<p><span class="new">ベスト記録！</span></p>' : ''}
      <div class="nums"><div><span>スコア</span><b>${fmtN(g.score)}</b></div><div><span>${g.mode === 'daily' ? 'きょうのベスト' : 'ベスト'}</span><b>${fmtN(best)}</b></div><div><span>大きな星</span><b style="font-size:17px">${T[g.maxTier][0]}</b></div></div>
      ${g.mode === 'daily' ? `<p class="sub">${save.daily.streak}日つづけて遊んでいます。あしたは新しい順番になります</p>` : ''}
      <div class="btns">
        ${g.cont ? '' : '<button type="button" class="main" data-a="more">つづける（1回だけ）<small>線の近くの星と、小さい星を消します</small></button>'}
        <button type="button" class="${g.cont ? 'main' : ''}" data-a="retry">${g.mode === 'daily' ? 'きょうの1回をもう一度' : 'もう一度あそぶ'}</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { const gone = g.rescue(); close(); if (gone) { snd('sweep'); for (const s of gone) burst(X(s.x), Y(s.y), T[s.t][2], 5); hud(); persist(); } },
      retry: () => { close(); begin(g.mode === 'daily' ? E.newDaily(today()) : new E.Game({ mode: 'endless' })); },
      menu: () => showMenu(false)
    });
  }

  function begin(ng) {
    g = ng; holding = false; parts.length = 0; rings.length = 0; pops.length = 0; hangT = 0;
    hud(); persist();
  }

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。おしまいのときと、画面を閉じたときは、すぐに保存する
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
    if (window.SiteCloud) return window.SiteCloud.open('kuttsuki');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/kuttsuki') : null;
  }
  const progress = (x) => (x.best || 0) * 1000 + ((x.stats && x.stats.drops) || 0);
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
          while (busy) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          begin(loadMode(save.mode));
          if (!sheet.hidden) showMenu(true);
          toast('続きを読み込みました');
        }
      }
      cloudRef = ref;
      if (save.at) { cloudDirty = true; cloudSave(); }
      if (login) toast('ログインしました');
    } catch (e) { /* アカウントに保存できないときは、この端末だけで続ける */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); cloudNow(); } });
  window.addEventListener('pagehide', () => { persist(); cloudNow(); });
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
  function loadMode(m) {
    const s = save.games[m];
    if (m === 'daily') return s && s.day === today() ? new E.Game({ saved: s }) : E.newDaily(today());
    return s ? new E.Game({ saved: s }) : new E.Game({ mode: 'endless' });
  }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s);
    else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    layout();
    new ResizeObserver(layout).observe($('table'));
    soundLabel();
    begin(loadMode(save.mode));
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
