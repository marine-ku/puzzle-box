// いろわけジュース：画面（canvas への描画・注ぐアニメーション・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => anim || parts.length || pops.length || shake.size || vis.some((v, i) => v && pos[i] && (Math.abs(v.x - pos[i].x) + Math.abs(v.y - pos[i].y) > 0.3 || Math.abs(v.lift - (i === sel ? cw * 0.55 : 0)) > 0.3));
  // 時間がたっても絵が変わらないとき。このときは、念のための1秒に1回だけにする
  const still = () => true;
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    const gap = quiet < 700 || moving ? 10 : quiet > 1500 && t - movedAt > 1500 && still() ? 1000 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const CAP = E.CAP;
  const $ = (id) => document.getElementById(id);
  const KEY = 'irowake-juice-v1';
  const TAU = Math.PI * 2;
  const validGame = (g) => g && Array.isArray(g.cups) && g.cups.every((c) => Array.isArray(c) && c.length <= CAP && c.every((x) => x >= 0 && x < E.JUICES.length)) &&
    Array.isArray(g.hid) && g.hid.length === g.cups.length && g.status === 'play' && (g.mode === 'level' || g.mode === 'daily');
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, seen: 0, made: {}, games: { level: null, daily: null },
    daily: { day: '', best: 0, streak: 0, last: '', days: 0 }, stats: { pours: 0, cleared: 0 }, at: 0 });

  let save = fresh();
  let st = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function syncCur() { if (st && st.status === 'play') { save.games[st.mode] = st; save.mode = st.mode; } }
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
    out.stars = s.stars || {}; out.made = s.made || {};
    for (const k of Object.keys(out.games)) if (!validGame(out.games[k])) out.games[k] = null;
    return out;
  }

  // ---------- 絵 ----------
  const JC = (k) => E.JUICES[k][1];
  function hexRgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // 色の見分けがつきにくくても分かるように、層ごとに小さなしるしを描く
  function symbol(g, kind, x, y, r, col) {
    g.save(); g.translate(x, y); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = r * 0.35; g.lineJoin = 'round';
    g.beginPath();
    if (kind === 'heart') { g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.6, -r * 1.1, 0, -r * 0.35); g.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.3, -r * 0.1, 0, r * 0.9); g.fill(); }
    else if (kind === 'circle') { g.arc(0, 0, r * 0.8, 0, TAU); g.fill(); }
    else if (kind === 'tri') { g.moveTo(0, -r * 0.9); g.lineTo(r * 0.9, r * 0.7); g.lineTo(-r * 0.9, r * 0.7); g.closePath(); g.fill(); }
    else if (kind === 'diamond') { g.moveTo(0, -r); g.lineTo(r * 0.8, 0); g.lineTo(0, r); g.lineTo(-r * 0.8, 0); g.closePath(); g.fill(); }
    else if (kind === 'drop') { g.moveTo(0, -r); g.quadraticCurveTo(r * 0.9, r * 0.1, 0, r * 0.9); g.quadraticCurveTo(-r * 0.9, r * 0.1, 0, -r); g.fill(); }
    else if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.42 : r; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); }
    else if (kind === 'flower') { for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.moveTo(Math.cos(a) * r * 0.55 + r * 0.38, Math.sin(a) * r * 0.55); g.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.38, 0, TAU); } g.fill(); }
    else if (kind === 'moon') { g.arc(0, 0, r * 0.85, 0.6, TAU - 0.6); g.arc(r * 0.45, 0, r * 0.6, TAU - 1.2, 1.2, true); g.closePath(); g.fill(); }
    else if (kind === 'ring') { g.arc(0, 0, r * 0.65, 0, TAU); g.stroke(); }
    else if (kind === 'square') { g.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.fill(); }
    else if (kind === 'cross') { g.rect(-r * 0.25, -r * 0.85, r * 0.5, r * 1.7); g.rect(-r * 0.85, -r * 0.25, r * 1.7, r * 0.5); g.fill(); }
    else { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); } g.closePath(); g.fill(); }
    g.restore();
  }
  const symCol = (k) => (k === 8 ? 'rgba(120,90,60,.45)' : 'rgba(255,255,255,.55)');
  // コップのかたち（左上 x,y、幅 w、高さ h）
  function glassPath(g, x, y, w, h) {
    const r = w * 0.38;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h - r); g.arcTo(x, y + h, x + r, y + h, r); g.lineTo(x + w - r, y + h);
    g.arcTo(x + w, y + h, x + w, y + h - r, r); g.lineTo(x + w, y);
  }
  const lhOf = (w, h) => (h - w * 0.34) / CAP;  // 1層の高さ
  // コップを1つ描く。layers は下から。fill は見えている量（層の数、小数もある）
  function drawGlass(g, x, y, w, h, cup, hid, opts) {
    opts = opts || {};
    const lh = lhOf(w, h), bottom = y + h - w * 0.06;
    const amount = opts.amount != null ? opts.amount : cup.length;
    // 中身（コップの内側で切りぬく）
    g.save();
    glassPath(g, x + w * 0.06, y, w * 0.88, h - w * 0.06); g.closePath(); g.clip();
    const full = Math.floor(amount), part = amount - full;
    for (let i = 0; i < Math.min(cup.length, Math.ceil(amount)); i++) {
      const hh = i < full ? lh : lh * part;
      const yy = bottom - i * lh - hh;
      const k = cup[i], hidden = i < hid;
      const col = hidden ? '#5a4436' : JC(k);
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, mix(col, '#000000', 0.12)); gr.addColorStop(0.35, mix(col, '#ffffff', 0.12)); gr.addColorStop(1, mix(col, '#000000', 0.2));
      g.fillStyle = gr; g.fillRect(x, yy, w, hh + 0.6);
      // 表面（いちばん上の層の上のふち）
      if (i === Math.ceil(amount) - 1) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, yy, w, Math.max(1.5, lh * 0.08)); }
      if (hh > lh * 0.6) {
        if (hidden) { g.fillStyle = 'rgba(255,240,220,.7)'; g.font = `800 ${Math.round(lh * 0.55)}px "M PLUS Rounded 1c",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + w / 2, yy + hh / 2 + 1); }
        else if (save.sym !== false) symbol(g, E.JUICES[k][2], x + w / 2, yy + hh / 2, Math.min(lh, w) * 0.2, symCol(k));
      }
    }
    g.restore();
    // ガラス
    glassPath(g, x, y, w, h);
    g.lineWidth = Math.max(2, w * 0.06); g.strokeStyle = opts.sel ? '#ffe9a8' : opts.light ? '#c2a688' : 'rgba(255,255,255,.75)'; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
    g.beginPath(); g.moveTo(x + w * 0.2, y + h * 0.1); g.lineTo(x + w * 0.2, y + h * 0.75); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1.5, w * 0.06); g.stroke();
    // ふち
    g.beginPath(); g.moveTo(x - w * 0.04, y); g.lineTo(x + w * 1.04, y); g.strokeStyle = opts.light ? '#c2a688' : 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(2, w * 0.07); g.stroke();
    // そろったコップにはストロー
    if (opts.straw) {
      const sx = x + w * 0.62, k = cup[0];
      g.save(); g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx, y + h * 0.35); g.lineTo(sx + w * 0.32, y - w * 0.55); g.lineTo(sx + w * 0.55, y - w * 0.6);
      g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.13; g.stroke();
      g.setLineDash([w * 0.12, w * 0.12]); g.strokeStyle = k === 0 || k === 6 ? '#ff7aa8' : '#ff5c5c'; g.lineWidth = w * 0.13; g.stroke(); g.setLineDash([]);
      g.restore();
    }
  }
  function glassCanvas(cup, w, hid) {
    const h = w * 2.6, pad = w * 0.7;
    const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3);
    c.width = Math.ceil((w + pad * 2) * d); c.height = Math.ceil((h + pad * 1.2) * d);
    c.style.width = (w + pad * 2) + 'px'; c.style.height = (h + pad * 1.2) + 'px';
    const g = c.getContext('2d'); g.scale(d, d);
    drawGlass(g, pad, pad, w, h, cup, hid || 0, { light: true, straw: cup.length === CAP && cup.every((x) => x === cup[0]) });
    return c;
  }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, cw = 40, ch = 100;
  let pos = [];      // コップの位置（目標）
  const vis = [];    // コップの見た目の位置（なめらかに動く）
  function layout() {
    const r = $('table').getBoundingClientRect();
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    place(true);
  }
  function place(snap) {
    if (!st) return;
    const n = st.cups.length, rows = n <= 5 ? 1 : n <= 14 ? 2 : 3;
    const per = Math.ceil(n / rows);
    cw = Math.min((W - 16) / per * 0.68, 72);
    ch = cw * 2.6;
    const rowH = () => ch + cw * 1.25;
    while (rows * rowH() > H - 20 && cw > 14) { cw *= 0.94; ch = cw * 2.6; }
    const total = rows * rowH();
    const y0 = (H - total) / 2 + cw * 0.85;
    pos = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), inRow = row < rows - 1 ? per : n - per * (rows - 1), col = i - row * per;
      const gap = (W - 16) / per;
      const x = W / 2 + (col - (inRow - 1) / 2) * gap - cw / 2;
      pos.push({ x, y: y0 + row * rowH(), row });
    }
    for (let i = 0; i < n; i++) { if (!vis[i] || snap) vis[i] = { x: pos[i].x, y: pos[i].y, lift: 0 }; }
    vis.length = n;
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
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'pick') tone(600, 760, 0.06, 0, 'triangle', 0.12);
    else if (kind === 'pour') { for (let i = 0; i < 3 + (n || 1); i++) { const f = 300 + Math.random() * 200; tone(f, f * 1.6, 0.06, 0.12 + i * 0.07, 'sine', 0.1); } }
    else if (kind === 'nope') tone(190, 150, 0.1, 0, 'triangle', 0.14);
    else if (kind === 'done') [0, 0.07, 0.14].forEach((a, i) => tone(880 * 1.26 ** i, 900 * 1.26 ** i, 0.16, a, 'triangle', 0.13));
    else if (kind === 'reveal') tone(500, 1000, 0.1, 0, 'sine', 0.12);
    else if (kind === 'tool') tone(400, 800, 0.15, 0, 'sine', 0.15);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  let sel = -1, anim = null, clock = 0;
  const parts = [], pops = [];
  const shake = new Map();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const T1 = 0.16, T2 = 0.34, T3 = 0.16;   // 動く・注ぐ・もどる
  function hit(px, py) {
    for (let i = 0; i < st.cups.length; i++) {
      const p = pos[i]; if (!p) continue;
      if (px >= p.x - cw * 0.3 && px <= p.x + cw * 1.3 && py >= p.y - cw * 0.9 && py <= p.y + ch + cw * 0.3) return i;
    }
    return -1;
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden || !st || busy) return;
    if (st.status !== 'play') return;
    const r = cv.getBoundingClientRect();
    const i = hit(e.clientX - r.left, e.clientY - r.top);
    if (anim) return;
    if (i < 0) { sel = -1; return; }
    if (sel < 0) {
      if (!st.cups[i].length || E.done(st.cups[i])) { shake.set(i, clock); snd('nope'); return; }
      sel = i; snd('pick'); return;
    }
    if (i === sel) { sel = -1; return; }
    if (!E.canPour(st.cups, sel, i)) {
      // 注げないとき：そのコップに中身があれば、そちらをえらびなおす
      if (st.cups[i].length && !E.done(st.cups[i])) { sel = i; snd('pick'); } else { shake.set(i, clock); snd('nope'); }
      return;
    }
    doPour(sel, i);
  });

  function doPour(a, b) {
    const before = { a: st.cups[a].slice(), b: st.cups[b].slice(), ha: st.hid[a], hb: st.hid[b] };
    const res = E.pour(st, a, b);
    sel = -1;
    if (!res) return;
    save.stats.pours++;
    anim = { a, b, res, before, t: 0, dir: pos[a].x < pos[b].x ? 1 : -1 };
    snd('pour', res.k);
    hud(); persist();
  }
  async function afterPour(res) {
    if (res.reveal) { snd('reveal'); }
    if (res.complete) {
      const k = st.cups[res.b][0], p = vis[res.b];
      snd('done');
      save.made[k] = (save.made[k] || 0) + 1;
      burst(p.x + cw / 2, p.y + ch * 0.3, JC(k), 14);
      pops.push({ text: E.JUICES[k][0] + 'ジュース！', x: p.x + cw / 2, y: p.y - cw * 0.3, life: 0 });
      persist();
    }
    if (st.status === 'clear') return win();
    if (res.stuck) { await sleep(300); showStuck(); }
  }
  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = cw * (1.5 + Math.random() * 3.5);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cw * 2, life: 0, max: 0.5 + Math.random() * 0.4, c: i % 3 ? col : '#fff', r: cw * (0.05 + Math.random() * 0.06) });
    }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now();
  function update(dt) {
    clock += dt;
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], p = pos[i]; if (!v || !p) continue;
      const k = 1 - Math.exp(-dt * 14);
      v.x += (p.x - v.x) * k; v.y += (p.y - v.y) * k;
      const lift = i === sel ? cw * 0.55 : 0;
      v.lift += (lift - v.lift) * (1 - Math.exp(-dt * 18));
    }
    if (anim) {
      anim.t += dt;
      if (anim.t >= T1 + T2 + T3) { const r = anim.res; anim = null; afterPour(r); }
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += cw * 16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 1.3) pops.splice(i, 1); }
    for (const [i, t0] of shake) if (clock - t0 > 0.4) shake.delete(i);
  }
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!st) return;
    // 棚
    const rows = new Set(pos.map((p) => p.y));
    for (const y of rows) {
      const sy = y + ch + 2;
      ctx.fillStyle = '#1a0d06'; ctx.fillRect(8, sy + 6, W - 16, cw * 0.22);
      const gr = ctx.createLinearGradient(0, sy, 0, sy + cw * 0.22); gr.addColorStop(0, '#b77a4a'); gr.addColorStop(1, '#7c4b2a');
      rr(ctx, 8, sy, W - 16, cw * 0.22, 6); ctx.fillStyle = gr; ctx.fill();
    }
    const done = st.status === 'clear';
    for (let i = 0; i < st.cups.length; i++) {
      if (anim && i === anim.a) continue;
      const v = vis[i];
      let x = v.x, y = v.y - v.lift;
      if (shake.has(i)) x += Math.sin((clock - shake.get(i)) * 50) * cw * 0.08 * (1 - (clock - shake.get(i)) / 0.4);
      let cup = st.cups[i], amount = cup.length, hid = st.hid[i];
      if (anim && i === anim.b) {
        const f = Math.max(0, Math.min(1, (anim.t - T1) / T2));
        cup = st.cups[i]; amount = anim.before.b.length + anim.res.k * f;
      }
      const straw = E.done(st.cups[i]) && !(anim && i === anim.b && anim.t < T1 + T2);
      drawGlass(ctx, x, y, cw, ch, cup, hid, { amount, sel: i === sel, straw: straw || (done && cup.length === CAP) });
    }
    // 注いでいるコップ
    if (anim) {
      const a = anim.a, b = anim.b, va = vis[a], vb = vis[b];
      const t = anim.t, d = anim.dir;
      const home = { x: va.x + cw / 2, y: va.y - cw * 0.55 + ch / 2 };
      const tgt = { x: vb.x + cw / 2 - d * cw * 0.95, y: vb.y - ch * 0.42 };
      let k, ang;
      if (t < T1) { k = ease(t / T1); ang = d * 1.15 * k; }
      else if (t < T1 + T2) { k = 1; ang = d * (1.15 + 0.25 * Math.sin((t - T1) / T2 * Math.PI)); }
      else { k = 1 - ease((t - T1 - T2) / T3); ang = d * 1.15 * k; }
      const cx = home.x + (tgt.x - home.x) * k, cy = home.y + (tgt.y - home.y) * k;
      const f = Math.max(0, Math.min(1, (t - T1) / T2));
      const amount = anim.before.a.length - anim.res.k * f;
      // 流れ
      if (t >= T1 && t < T1 + T2) {
        const lx = cx + Math.cos(ang) * (d * cw / 2) - Math.sin(ang) * (-ch / 2), ly = cy + Math.sin(ang) * (d * cw / 2) + Math.cos(ang) * (-ch / 2);
        const surf = vb.y + ch - cw * 0.06 - lhOf(cw, ch) * (anim.before.b.length + anim.res.k * f);
        ctx.strokeStyle = JC(anim.res.color); ctx.lineCap = 'round';
        ctx.lineWidth = cw * 0.16 * (1 - Math.abs(f - 0.5) * 0.8);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(vb.x + cw / 2, ly, vb.x + cw / 2, surf); ctx.stroke();
      }
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      drawGlass(ctx, -cw / 2, -ch / 2, cw, ch, anim.before.a, anim.before.ha, { amount });
      ctx.restore();
    }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pops) {
      const sz = Math.round(Math.max(15, cw * 0.42)), yy = p.y - p.life * cw * 0.7;
      ctx.font = `800 ${sz}px "M PLUS Rounded 1c", sans-serif`;
      const x = Math.max(sz * 3, Math.min(W - sz * 3, p.x));
      ctx.globalAlpha = Math.min(1, 2.5 * (1 - p.life / 1.3)); ctx.lineWidth = Math.max(3, sz * 0.22); ctx.strokeStyle = '#3a1e0e'; ctx.lineJoin = 'round';
      ctx.strokeText(p.text, x, yy); ctx.fillStyle = '#fff3c4'; ctx.fillText(p.text, x, yy);
    }
    ctx.globalAlpha = 1;
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); if (due(now)) draw(); requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  function hud() {
    $('lvLabel').textContent = st.mode === 'daily' ? 'きょうの1杯' : 'レベル';
    $('lv').textContent = st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('moves').textContent = st.moves;
    $('par').textContent = st.par;
    $('undoN').textContent = st.undo; $('addN').textContent = st.added ? 0 : 1;
    $('undoBtn').disabled = busy || st.status !== 'play' || st.undo <= 0 || !st.hist.length;
    $('addBtn').disabled = busy || st.status !== 'play' || st.added;
    $('resetBtn').disabled = busy || st.status !== 'play' || st.moves === 0;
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
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault();
    if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('undoBtn').addEventListener('click', () => { if (anim || busy || !E.undo(st)) return; sel = -1; snd('tool'); hud(); persist(); });
  $('addBtn').addEventListener('click', () => { if (anim || busy || !E.addCup(st)) return; sel = -1; snd('tool'); place(false); vis[vis.length - 1] = { x: pos[pos.length - 1].x, y: -ch, lift: 0 }; toast('コップを1つ足しました'); hud(); persist(); });
  $('resetBtn').addEventListener('click', () => {
    if (anim || busy) return;
    dialog(`<h2>やりなおす</h2><p>${st.mode === 'daily' ? 'きょうの1杯' : 'レベル ' + st.level}を、はじめの並びからやりなおします。<br>もどす・コップ+1 の回数も元にもどります。</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button><button type="button" data-a="no">やめる</button></div>`,
    { yes: () => { close(); restart(); }, no: close });
  });
  $('menuBtn').addEventListener('click', () => { if (!busy && !anim) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('pick'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  function restart() { begin(st.mode === 'daily' ? E.newDaily(st.day) : E.newLevel(st.level)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    sel = -1;
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-cup]').forEach((el) => { const [k, w] = el.dataset.cup.split(':').map(Number); el.replaceWith(glassCanvas([k, k, k, k], w || 22)); });
    card.querySelectorAll('[data-mix]').forEach((el) => el.replaceWith(glassCanvas(el.dataset.mix ? el.dataset.mix.split(',').map(Number) : [], el.dataset.w ? +el.dataset.w : 22)));
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => `<div class="art"><span data-mix="0,1,0,4"></span><span data-cup="2"></span><span data-mix="5,4,1"></span><span data-cup="0"></span></div>`;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const lg = save.games.level, lvN = lg ? lg.level : save.level;
    const dOk = save.daily.last === today();
    const cur = st.mode;
    const playLabel = (m) => (cur === m && st.status === 'play' ? (first ? 'つづきをあそぶ' : 'もどる') : 'あそぶ');
    const streak = save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0;
    dialog(`
      ${art()}
      <h2>いろわけジュース</h2>
      <p class="sub">コップをタップしてえらび、注ぎたいコップをタップ。1つのコップを1色にそろえます</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">レベル ${lvN}　${playLabel('level')}<small>星 ${totalStars()}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの1杯　${cur === 'daily' && st.day === today() ? playLabel('daily') : 'あそぶ'}<small>${dOk ? 'きょうはクリア（いちばん少ない手数 ' + save.daily.best + '）' : 'まだクリアしていません'}${streak ? '・' + streak + '日つづけてクリア' : ''}</small></button>
        <div class="row">
          <button type="button" data-a="pick">レベルを<br>えらぶ</button>
          <button type="button" data-a="book">メニュー表</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    {
      level: () => switchMode('level'), daily: () => switchMode('daily'),
      pick: () => showPick(false), book: () => showBook(), help: () => showHelp(),
      account: () => accountAct()
    });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist();
    let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (m === 'level' && !g) g = E.newLevel(save.level);
    close();
    begin(E.load(g));
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>コップをタップしてえらび（少し持ち上がります）、注ぎたいコップをタップします。</li>
        <li>注げるのは、<b>空のコップ</b>か、<b>いちばん上が同じ色</b>のコップだけ。同じ色が続いていれば、入るだけまとめて注ぎます。</li>
        <li>コップは<b>${CAP}層</b>まで。どのコップも1色ずつそろったらクリアです。</li>
        <li>色の見分けがつきにくいときは、層の<b>しるし</b>（ハート・まる・星など）を見てください。</li>
        <li><b>?</b> の層（下の層が見えないレベル）は、上の層を注いでどけると見えます。</li>
      </ul>
      <h3>道具</h3>
      <ul>
        <li><b>もどす</b>：1つ前にもどします（1レベルに${E.UNDO}回）。</li>
        <li><b>コップ+1</b>：空のコップを1つ足します（1レベルに1回。使うと星は2つまで）。</li>
        <li><b>やりなおす</b>：はじめの並びからやりなおします。</li>
      </ul>
      <p class="sub">星は手数で決まります。「目安」は自動で解いたときの手数です。問題は自動で作り、必ず解けるものだけを出しています。<br>きょうの1杯は、その日はだれでも同じ問題です。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  // ジュースのメニュー表（集めたジュース）
  function showBook() {
    const intro = (k) => { for (let n = 1; n < 200; n++) if (E.spec(n).colors > k) return n; return 99; };
    const cells = E.JUICES.map((j, k) => {
      const open = k < save.seen;
      return open ? `<div><span data-cup="${k}:20"></span><b>${j[0]}</b>${fmtN(save.made[k])}杯</div>`
        : `<div class="locked"><span data-mix="" data-w="20"></span><b>？</b>レベル${intro(k)}から</div>`;
    }).join('');
    const streak = save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0;
    dialog(`
      <h2>メニュー表</h2>
      <p class="sub">そろえたジュースの数です</p>
      <div class="menu">${cells}</div>
      <table>
        <tr><td>クリアしたレベル</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>星の合計</td><td>${fmtN(totalStars())}</td></tr>
        <tr><td>きょうの1杯をクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>つづけてクリアした日</td><td>${fmtN(streak)}日</td></tr>
        <tr><td>注いだ回数</td><td>${fmtN(save.stats.pours)}</td></tr>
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
    if (st.status !== 'play') return;
    dialog(`
      <h2>動かせません</h2>
      <p>注げるところがなくなりました。</p>
      <div class="btns">
        ${st.undo > 0 && st.hist.length ? `<button type="button" class="main" data-a="undo">もどす（のこり ${st.undo}回）</button>` : ''}
        ${st.added ? '' : `<button type="button" class="${st.undo > 0 && st.hist.length ? '' : 'main'}" data-a="add">コップを1つ足す</button>`}
        <button type="button" data-a="reset">はじめからやりなおす</button>
      </div>`,
    {
      undo: () => { close(); E.undo(st); hud(); persist(); },
      add: () => { close(); $('addBtn').click(); },
      reset: () => { close(); restart(); }
    });
  }
  async function win() {
    busy = true; hud();
    const done = st;
    let s = 0, rec = false;
    if (done.mode === 'level') {
      s = E.stars(done);
      const prev = save.stars[done.level] || 0;
      save.stars[done.level] = Math.max(prev, s);
      rec = prev > 0 && s > prev;
      const adv = done.level >= save.level;
      if (adv) save.level = done.level + 1;
      save.stats.cleared++;
      save.games.level = E.newLevel(adv ? save.level : Math.min(done.level + 1, save.level));
    } else {
      const d = save.daily;
      if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.best = done.moves; }
      else d.best = Math.min(d.best || done.moves, done.moves);
      save.games.daily = null;
    }
    persist(); cloudNow();
    await sleep(500);
    snd('win');
    for (let i = 0; i < done.cups.length; i++) if (done.cups[i].length) burst(vis[i].x + cw / 2, vis[i].y + ch * 0.4, JC(done.cups[i][0]), 8);
    await sleep(900);
    busy = false;
    if (done.mode === 'level') {
      dialog(`
        ${art()}
        <h2>レベル ${done.level} クリア</h2>
        ${starsHtml(s)}
        ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
        <div class="nums"><div><span>手数</span><b>${done.moves}</b></div><div><span>目安</span><b>${done.par}</b></div><div><span>星の合計</span><b>${totalStars()}</b></div></div>
        <div class="btns">
          <button type="button" class="main" data-a="next">レベル ${save.games.level.level} へ</button>
          ${s < 3 ? `<button type="button" data-a="again">レベル ${done.level} をもう一度（星3つをめざす）</button>` : ''}
          <button type="button" data-a="menu">メニュー</button>
        </div>`,
      {
        next: () => { close(); begin(E.load(save.games.level)); },
        again: () => { close(); begin(E.newLevel(done.level)); },
        menu: () => { begin(E.load(save.games.level), true); showMenu(false); }
      });
    } else {
      dialog(`
        ${art()}
        <h2>きょうの1杯 クリア</h2>
        <div class="nums"><div><span>手数</span><b>${done.moves}</b></div><div><span>いちばん少ない</span><b>${save.daily.best}</b></div><div><span>つづけて</span><b>${save.daily.streak}日</b></div></div>
        <p class="sub">あしたは新しい問題になります。もう一度、少ない手数をめざすこともできます</p>
        <div class="btns">
          <button type="button" class="main" data-a="lv">レベルにもどる</button>
          <button type="button" data-a="again">きょうの1杯をもう一度</button>
        </div>`,
      {
        lv: () => { close(); begin(E.load(save.games.level || E.newLevel(save.level))); },
        again: () => { close(); begin(E.newDaily(done.day)); }
      });
    }
  }

  // 新しい盤面をはじめる
  function begin(game, quiet) {
    st = game; sel = -1; anim = null; parts.length = 0; pops.length = 0; shake.clear();
    place(true);
    if (!quiet) for (let i = 0; i < vis.length; i++) vis[i].y = -ch - i * cw * 0.4;
    hud(); persist();
    // はじめて出てくるジュース
    if (st.mode === 'level' && st.colors > save.seen) {
      const ks = []; for (let k = save.seen; k < st.colors; k++) ks.push(k);
      const first = save.seen === 0;
      save.seen = st.colors; persist();
      if (!first) setTimeout(() => { if (sheet.hidden) dialog(`<div class="art">${ks.map((k) => `<span data-cup="${k}:26"></span>`).join('')}</div>
        <h2>新しいジュース</h2><p>${ks.map((k) => '<b>' + E.JUICES[k][0] + '</b>').join('・')}が、メニューにくわわりました。</p>
        <div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close }); }, 500);
    }
    if (st.mode === 'level' && st.hidden && !save.toldHidden) { save.toldHidden = true; setTimeout(() => toast('? の層は、上をどけると見えます'), 700); }
    if (st.mode === 'level' && st.hard && !st.moves) setTimeout(() => toast('手ごわいレベル：空のコップは1つ'), 700);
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
    if (window.SiteCloud) return window.SiteCloud.open('irowake');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/irowake') : null;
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
          while (busy || anim) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          let g = save.games[save.mode];
          if (save.mode === 'daily' && g && g.day !== today()) g = null;
          begin(g ? E.load(g) : E.newLevel(save.level), true);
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
    let g = save.games[save.mode];
    if (save.mode === 'daily' && g && g.day !== today()) g = null;
    st = g ? E.load(g) : save.mode === 'daily' ? E.newDaily(today()) : E.newLevel(save.level);
    soundLabel();
    layout();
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
