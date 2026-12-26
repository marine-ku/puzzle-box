// つみつみ世界の国：画面（canvas への描画・操作・CPU のうごき・音・保存・ダイアログ）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => (game && ((game.phase !== 'aim' && (game.phase !== 'over' || overAt)) || Math.abs(camYT - camY) > 0.01 || Math.abs(St - S) > 0.02 || Math.abs(hang.ta - hang.a) + Math.abs(game.hx - hang.x) + Math.abs(game.hangY() - hang.y) > 0.01 || game.pieces.some((p) => { if (p.gone || !p.b.isAwake()) return false; const v = p.b.getLinearVelocity(); return v.x * v.x + v.y * v.y > 0.0016; }))) || cpu || parts.length;
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'tsumitsumi-sekai-v1';
  const TAU = Math.PI * 2;
  const KM = E.KM;
  // 地域ごとの色（ぬり、ふち）：アジア・ヨーロッパ・アフリカ・北アメリカ・南アメリカ・オセアニア（緑は台のロシア）
  const COLORS = [['#ffd76b', '#a8800e'], ['#7cc8ee', '#2b789f'], ['#f7a65e', '#ad5c1b'], ['#f08778', '#a24233'],
    ['#b9a3e3', '#6a52a3'], ['#70d6c4', '#25897a']];
  const LEVEL_NAME = { 1: 'よわい', 2: 'ふつう', 3: 'つよい' };

  const blank = () => ({ v: 1, sound: true, best: { h: 0, c: 0 }, cpu: { 1: [0, 0], 2: [0, 0], 3: [0, 0] }, duo: 0, games: 0 });
  let save = blank();
  let game = null;

  // ---------- 保存 ----------
  function persist() {
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  const normalize = (s) => {
    const b = blank();
    if (!s || s.v !== 1) return b;
    return Object.assign(b, s, { best: Object.assign(b.best, s.best), cpu: Object.assign(b.cpu, s.cpu) });
  };

  // ---------- 配置とカメラ ----------
  const cv = $('stage');
  let ctx = cv.getContext('2d'); // ふだんは画面。記念の画像を描くあいだだけ、画像のほうに切りかえる
  let W = 0, H = 0, dpr = 1, S = 40, camX = 0, camY = E.SEA - 1, camYT = camY, shooting = false;
  function layout() {
    const r = $('table').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    S = St = scaleFor(BASE_W);
  }
  // 1単位（600km）を何ピクセルにするか。横に need 単位が入るように（縦は 9 単位以上）
  const scaleFor = (need) => Math.min(W / need, H / 9);
  const BASE_W = E.ISLAND.w + 0.8; // ロシアがまるごと入る幅
  let St = 26;
  const sx = (x) => W / 2 + (x - camX) * S;
  const sy = (y) => H - (y - camY) * S;

  // つるしている国の、表示用の位置と角度（なめらかに動かす）
  const hang = { x: 0, y: 3, a: 0, ta: 0 };

  // ---------- 形の描画 ----------
  const paths = new Map();
  // 島の国：それぞれの島から、いちばん近い本島（または先につないだ島）の点へ線をひく
  for (const sh of E.SHAPES) {
    if (sh.rings.length < 2) continue;
    const L = new Path2D(), done = [sh.rings[0]];
    for (const r of sh.rings.slice(1)) {
      let best = null;
      for (const a of r) for (const o of done) for (const b of o) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!best || d < best.d) best = { d, a, b }; }
      if (best.d > 0.04) { L.moveTo(best.a[0], best.a[1]); L.lineTo(best.b[0], best.b[1]); }
      done.push(r);
    }
    sh.links = L;
  }
  function shapePath(n) {
    if (paths.has(n)) return paths.get(n);
    const p = new Path2D();
    for (const r of E.SHAPES[n - 1].rings) {
      r.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
      p.closePath();
    }
    paths.set(n, p);
    return p;
  }
  // c：描く先、n：国、(px,py)：画面の位置、a：角度、s：1単位の画面の大きさ
  function drawShape(c, n, px, py, a, s, opt) {
    opt = opt || {};
    const sh = E.SHAPES[n - 1], col = COLORS[sh.region];
    c.save();
    c.translate(px, py); c.scale(s, -s); c.rotate(a);
    const p = shapePath(n);
    if (opt.glow) { c.shadowColor = opt.glow; c.shadowBlur = 14; }
    c.fillStyle = opt.fill || col[0]; c.fill(p);
    c.shadowBlur = 0;
    c.lineJoin = 'round';
    c.lineWidth = (opt.lw || 1.6) / s; c.strokeStyle = opt.stroke || col[1]; c.stroke(p);
    // 島の国：本島と島を点線でつなぎ、ひとまとまりの形だと分かるようにする
    if (sh.links) {
      c.setLineDash([3 / s, 3 / s]); c.lineWidth = 1.4 / s; c.stroke(sh.links); c.setLineDash([]);
    }
    c.restore();
    if (opt.label === false) return;
    // 名前はいつも横書きで、形のいちばん内側に書く
    const r = sh.label[2] * s, ca = Math.cos(a), sa = Math.sin(a);
    const lx = px + (sh.label[0] * ca - sh.label[1] * sa) * s, ly = py - (sh.label[0] * sa + sh.label[1] * ca) * s;
    const fs = Math.min(15, (r * 2 * 1.5) / sh.short.length);
    if (fs < 7) return;
    c.font = `800 ${fs}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(2, fs / 4); c.strokeStyle = '#ffffffb0'; c.strokeText(sh.short, lx, ly);
    c.fillStyle = col[1]; c.fillText(sh.short, lx, ly);
  }

  // ---------- 空・星・高さの目もり ----------
  // 空の色（高さ km ごと）。本当は 100km から宇宙だが、国を何千 km も積むので、ゆっくり暗くする
  const SKY = [[0, [159, 220, 255]], [800, [120, 194, 245]], [2500, [62, 112, 186]], [5000, [30, 44, 104]], [9000, [14, 18, 56]], [15000, [8, 10, 32]]];
  function skyAt(km) {
    if (km <= SKY[0][0]) return SKY[0][1];
    for (let i = 1; i < SKY.length; i++) {
      if (km <= SKY[i][0]) {
        const [k0, c0] = SKY[i - 1], [k1, c1] = SKY[i], t = (km - k0) / (k1 - k0);
        return c0.map((v, j) => Math.round(v + (c1[j] - v) * t));
      }
    }
    return SKY[SKY.length - 1][1];
  }
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const STARS = [];
  { let s = 12345; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 520; i++) STARS.push([r() * 30 - 15, 2 + r() * 70, 0.5 + r() * 1.3, r()]); }
  const MARKS = [[6371, '地球の半径'], [12742, '地球の直径'], [20200, 'GPS衛星'], [35786, '静止衛星']];
  const DARK_KM = 2500; // これより高いところは空が暗いので、文字を白にする

  function drawSky(t) {
    const yTop = camY + H / S, yBot = camY;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    for (let i = 0; i <= 6; i++) { const y = yTop + (yBot - yTop) * i / 6; g.addColorStop(i / 6, rgb(skyAt(Math.max(0, y) * KM))); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 星（3000km より上で見えはじめる）
    for (const st of STARS) {
      const a = Math.min(1, Math.max(0, (st[1] * KM - 3000) / 4000));
      if (a <= 0) continue;
      const x = sx(st[0]), y = sy(st[1]);
      if (y < -4 || y > H + 4 || x < -4 || x > W + 4) continue;
      ctx.globalAlpha = a * (0.55 + 0.45 * Math.sin(t * 2 + st[3] * 40));
      ctx.fillStyle = '#fff'; ctx.fillRect(x, y, st[2], st[2]);
    }
    ctx.globalAlpha = 1;
    // 高さの目もり（1000km ごと）と、目じるしの高さ
    ctx.font = '800 11px "M PLUS Rounded 1c",sans-serif'; ctx.textBaseline = 'bottom';
    const step = 1000 / KM;
    for (let k = 1; ; k++) {
      const y = sy(k * step);
      if (y < -10) break;
      if (y > H) continue;
      const km = k * 1000, dark = km >= DARK_KM;
      ctx.fillStyle = dark ? '#ffffff55' : '#1d355066';
      ctx.fillRect(0, y, 12, 1.5);
      ctx.textAlign = 'left'; ctx.fillText(km.toLocaleString('ja-JP') + 'km', 4, y - 1);
    }
    for (const [km, name] of MARKS) {
      const y = sy(km / KM);
      if (y < -10 || y > H + 10) continue;
      ctx.strokeStyle = km >= DARK_KM ? '#ffffff40' : '#1d355040'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = km >= DARK_KM ? '#ffffffa0' : '#1d3550a0'; ctx.textAlign = 'right';
      ctx.fillText(`${name}（${km.toLocaleString('ja-JP')}km）`, W - 6, y - 2);
    }
    // ひとりのときは、さいこう記録の線
    if (!shooting && game && game.mode === 'solo' && save.best.h > 0) {
      const y = sy(save.best.h / KM);
      if (y > -10 && y < H + 10) {
        ctx.strokeStyle = '#ffd66bcc'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ffd66b'; ctx.textAlign = 'right'; ctx.font = '800 12px "M PLUS Rounded 1c",sans-serif';
        ctx.lineWidth = 3; ctx.strokeStyle = '#0005'; ctx.strokeText(`さいこう ${fmt(save.best.h)}km`, W - 6, y - 3);
        ctx.fillText(`さいこう ${fmt(save.best.h)}km`, W - 6, y - 3);
      }
    }
  }

  // 台のロシア（海の上に浮かぶ）。c：描く先、tx/ty：位置を画面に直す関数、s：1単位の大きさ
  function islandPath(c, tx, ty) {
    c.beginPath();
    E.ISLAND.pts.forEach((q, i) => (i ? c.lineTo(tx(q[0]), ty(q[1])) : c.moveTo(tx(q[0]), ty(q[1]))));
    c.closePath();
  }
  function drawIsland(c, tx, ty, s, label) {
    islandPath(c, tx, ty);
    const g = c.createLinearGradient(0, ty(0), 0, ty(E.SEA));
    g.addColorStop(0, '#9fcf73'); g.addColorStop(0.5, '#86bb5e'); g.addColorStop(1, '#c9b27a');
    c.fillStyle = g; c.fill();
    c.lineJoin = 'round'; c.lineWidth = Math.max(1.2, s * 0.07); c.strokeStyle = '#4c7a32'; c.stroke();
    if (!label) return;
    const fs = Math.max(12, Math.min(30, s * 1.1));
    c.font = `800 ${fs}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4c7a3299';
    c.fillText('ロシア', tx(-1), ty(E.SEA * 0.5));
  }

  function drawSea(t) {
    const y0 = sy(E.SEA);
    if (y0 > H + 20) return;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, y0 + Math.sin(x / 26 + t * 1.6) * 3 + Math.sin(x / 11 - t * 2.3) * 1.5);
    ctx.lineTo(W, H); ctx.closePath();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 3 * S);
    g.addColorStop(0, '#2f8fd0e0'); g.addColorStop(1, '#14457ef2');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#d8f2ffcc'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W + 8; x += 8) { const y = y0 + Math.sin(x / 26 + t * 1.6) * 3 + Math.sin(x / 11 - t * 2.3) * 1.5; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }

  // ---------- しぶき ----------
  const parts = [];
  function splash(x) {
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 3 + Math.random() * 5;
      parts.push({ x, y: E.SEA, vx: Math.cos(a) * v * 0.6, vy: -Math.sin(a) * v, life: 0, max: 0.6 + Math.random() * 0.5, r: 0.06 + Math.random() * 0.08 });
    }
  }
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > p.max) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = '#e6f6ff';
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), p.r * S, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 1こま ----------
  let last = performance.now(), acc = 0, overAt = 0, sinceDraw = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    if (game) {
      const paused = !sheet.hidden && game.phase !== 'over';
      if (!paused) {
        acc += dt;
        let k = 0;
        while (acc >= E.DT && k++ < 4) { game.step(); acc -= E.DT; }
        if (acc > E.DT) acc = 0;
        runCPU(now);
        handleEvents(now);
      }
      // つるしている国
      hang.ta = game.ha;
      hang.a += (hang.ta - hang.a) * Math.min(1, dt * 18);
      hang.x += (game.hx - hang.x) * Math.min(1, dt * 30);
      const ty = game.hangY();
      hang.y += (ty - hang.y) * Math.min(1, dt * 10);
      // 大きさ：大きい国や、横に広がった山のときは引いて見る
      const e = E.extent(game.cur, game.ha);
      let span = 0;
      for (const p of game.pieces) if (!p.fell && !p.gone) { const bd = E.bounds(p); span = Math.max(span, -bd.x0, bd.x1); }
      St = scaleFor(Math.min(22, Math.max(BASE_W, e.x1 - e.x0 + 1.6, span * 2 + 0.8)));
      S += (St - S) * Math.min(1, dt * 4);
      // カメラ：つるしている国が画面の上のほうに来るように
      const vh = H / S;
      camYT = Math.max(E.SEA - 1.2, ty + e.y1 + 0.6 - vh);
      if (game.phase === 'over') camYT = Math.min(camYT, camY);
      camY += (camYT - camY) * Math.min(1, dt * 3);
      if (overAt && now > overAt) { overAt = 0; showOver(); }
    }
    sinceDraw += dt;
    if (due(now)) { draw(t, sinceDraw); sinceDraw = 0; }
    requestAnimationFrame(frame);
  }

  function draw(t, dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSky(t);
    drawIsland(ctx, sx, sy, S, true);
    if (game) {
      for (const p of game.pieces) {
        if (p.gone) continue;
        const q = p.b.getPosition();
        drawShape(ctx, p.n, sx(q.x), sy(q.y), p.b.getAngle(), S);
        if (p.fell && !p.sp && E.bounds(p).y0 < E.SEA) { p.sp = true; splash(q.x); snd('splash'); }
      }
      if (game.phase === 'aim') drawHang(t);
    }
    drawSea(t);
    drawParts(dt);
    if (cpu && !cpu.plan) {
      ctx.font = '800 14px "M PLUS Rounded 1c",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const msg = 'CPUがかんがえ中' + '.'.repeat(1 + Math.floor(t * 3) % 3);
      ctx.fillStyle = '#0006'; roundRect(W / 2 - 80, 10, 160, 28, 14); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(msg, W / 2, 24);
    }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  const fmt = (v) => v.toLocaleString('ja-JP');
  // 上の数字の欄はせまいので、1万km からは「万km」で書く
  const hudKm = (v) => (v < 10000 ? `${v}<small>km</small>` : `${(Math.floor(v / 1000) / 10).toFixed(1)}<small>万km</small>`);
  const areaText = (a) => `約${Math.round(a / 1e4)}万km²`;
  function drawHang(t) {
    const n = game.cur, sh = E.SHAPES[n - 1];
    const e = E.extent(n, hang.a);
    // 落ちる場所のめやす
    ctx.fillStyle = '#ffffff1c';
    ctx.fillRect(sx(hang.x + e.x0), sy(hang.y + e.y0), (e.x1 - e.x0) * S, sy(E.SEA) - sy(hang.y + e.y0));
    const who = game.mode === 'solo' ? null : (game.turn === 0 ? '#ff6f91' : '#4f9dff');
    drawShape(ctx, n, sx(hang.x), sy(hang.y), hang.a, S, { glow: who || '#ffffffaa' });
    // 名前の札
    const label = `${sh.name}（${areaText(sh.area)}）`;
    ctx.font = '800 14px "M PLUS Rounded 1c",sans-serif';
    const w = ctx.measureText(label).width + 20;
    let lx = sx(hang.x), ly = sy(hang.y + e.y1) - 20;
    lx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, lx)); ly = Math.max(16, ly);
    ctx.fillStyle = who || '#163152d0'; roundRect(lx - w / 2, ly - 13, w, 26, 13); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx, ly + 1);
  }

  // ---------- できごと（落ちた・つぎの番 など） ----------
  let lockUntil = 0, fallName = '';
  function handleEvents(now) {
    while (game.events.length) {
      const ev = game.events.shift();
      if (ev.type === 'fall') { if (!fallName) fallName = E.SHAPES[ev.n - 1].name; }
      else if (ev.type === 'drop') lastDrop = ev;
      else if (ev.type === 'over') { snd('over'); record(); overAt = now + 1800; hud(); }
      else if (ev.type === 'next') {
        keepStable();
        hang.a = hang.ta = game.ha; hang.y = game.hangY() + 1.2;
        lockUntil = now + 300;
        const km = Math.round(game.top * KM), prev = lastKm;
        lastKm = km;
        for (const [m, name] of MARKS) if (prev < m && km >= m) { toast(`${fmt(m)}km をこえた！ ${name}`); snd('record'); }
        if (game.mode !== 'solo') { snd('turn'); turnToast(); }
        hud();
      }
    }
  }
  let lastKm = 0;
  function turnToast() {
    if (game.mode === 'duo') toast(game.turn ? '2Pのばん' : '1Pのばん', game.turn ? 'p2' : 'p1');
    else if (game.turn === 0) toast('あなたのばん', 'p1');
  }

  // ---------- CPU ----------
  let cpu = null;
  function runCPU(now) {
    if (!game.cpuTurn()) { cpu = null; return; }
    if (!cpu) cpu = { it: E.planCPU(game, game.level), plan: null, t0: now, rotT: 0 };
    if (!cpu.plan) {
      const until = performance.now() + 9;
      while (performance.now() < until) {
        const r = cpu.it.next();
        if (r.done) { cpu.plan = r.value; cpu.t1 = now; break; }
      }
      return;
    }
    // 角度をそろえてから、横に動かして落とす
    const diff = ((cpu.plan.a - game.ha) % TAU + TAU) % TAU;
    if (diff > 0.01 && diff < TAU - 0.01) {
      if (now - cpu.rotT > 170) { cpu.rotT = now; if (diff > Math.PI) game.rotate(-1); else game.rotate(1); snd('rot'); }
      return;
    }
    const dx = cpu.plan.x - game.hx, sp = 6 / 60;
    if (Math.abs(dx) > 0.01) { game.move(game.hx + Math.sign(dx) * Math.min(Math.abs(dx), sp)); return; }
    if (now - cpu.t1 > 600 && now - cpu.t0 > 900) { game.drop(); snd('drop'); cpu = null; }
  }

  // ---------- そうさ ----------
  const sheet = $('sheet'), card = $('card');
  const canAct = () => game && sheet.hidden && game.phase === 'aim' && !game.cpuTurn() && performance.now() > lockUntil;
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    if (!canAct()) return;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* なくてもよい */ }
    drag = { id: e.pointerId, x0: e.clientX, hx0: game.hx };
    ensureAudio();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || !canAct()) return;
    game.move(drag.hx0 + (e.clientX - drag.x0) / S);
  });
  cv.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    if (canAct()) doDrop();
  });
  cv.addEventListener('pointercancel', () => { drag = null; });
  function doDrop() { if (game.drop()) snd('drop'); }
  function doRot() { if (canAct()) { game.rotate(-1); snd('rot'); } }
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
  $('rotBtn').addEventListener('click', doRot);
  $('dropBtn').addEventListener('click', () => { if (canAct()) doDrop(); });
  document.addEventListener('keydown', (e) => {
    if (!sheet.hidden) { if (e.key === 'Escape' && game && game.phase !== 'over') close(); return; }
    if (e.key === 'Escape') { showMenu(true); return; }
    if (!canAct()) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') { game.move(game.hx + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.5 : 0.1)); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'r' || k === 'R') { doRot(); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { doDrop(); e.preventDefault(); }
  });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('rot'); });
  $('menuBtn').addEventListener('click', () => showMenu(true));
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- 表示（上の数字） ----------
  const nextCv = $('nextCv');
  function hud() {
    if (!game) return;
    const box = $('whoBox');
    box.classList.remove('p1', 'p2');
    if (game.mode === 'solo') { $('whoL').textContent = 'さいこう'; $('who').innerHTML = hudKm(Math.max(save.best.h, Math.round(game.best * KM))); }
    else {
      $('whoL').textContent = 'いまのばん';
      box.classList.add(game.turn ? 'p2' : 'p1');
      $('who').textContent = game.mode === 'duo' ? (game.turn ? '2P' : '1P') : (game.turn ? 'CPU' : 'あなた');
    }
    $('height').innerHTML = hudKm(Math.round(game.top * KM));
    $('count').innerHTML = game.count + '<small>こ</small>';
    const nx = E.SHAPES[game.next - 1];
    $('next').textContent = nx.short;
    const c = nextCv.getContext('2d'), px = 28 * dpr;
    if (nextCv.width !== px) { nextCv.width = px; nextCv.height = px; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, px, px);
    const e = E.extent(game.next, 0), size = Math.max(e.x1 - e.x0, e.y1 - e.y0);
    const s = px * 0.9 / size;
    drawShape(c, game.next, px / 2 - (e.x0 + e.x1) / 2 * s, px / 2 + (e.y0 + e.y1) / 2 * s, 0, s, { label: false, lw: 1.2 * dpr });
  }

  // ---------- 音 ----------
  let ac = null, noise = null, lastHit = 0;
  function ensureAudio() {
    if (!save.sound) return null;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return null; }
    return ac;
  }
  function snd(kind, vol) {
    if (!ensureAudio()) return;
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, v) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(v || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    const hiss = (dur, f, v) => {
      if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, t0); fl.frequency.exponentialRampToValueAtTime(f / 6, t0 + dur);
      g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(fl).connect(g).connect(ac.destination); s.start(t0); s.stop(t0 + dur);
    };
    if (kind === 'rot') tone(700, 900, 0.05, 0, 'triangle', 0.12);
    else if (kind === 'drop') tone(520, 260, 0.16, 0, 'sine', 0.14);
    else if (kind === 'hit') tone(150, 70, 0.12, 0, 'sine', 0.1 + 0.25 * (vol || 0.5));
    else if (kind === 'splash') hiss(0.6, 3000, 0.3);
    else if (kind === 'turn') tone(880, 880, 0.08, 0, 'triangle', 0.1);
    else if (kind === 'record') [0, 0.08, 0.16].forEach((a, i) => tone(660 * 1.26 ** i, 680 * 1.26 ** i, 0.14, a, 'triangle', 0.13));
    else if (kind === 'over') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }
  // ぶつかった音（強さに合わせて。鳴らしすぎないように間をあける）
  function hookWorld(w) {
    w.on('post-solve', (contact, imp) => {
      const now = performance.now();
      if (now - lastHit < 90) return;
      const a = contact.getFixtureA().getBody(), b = contact.getFixtureB().getBody();
      const m = Math.min(a.getMass() || Infinity, b.getMass() || Infinity);
      const dv = (imp.normalImpulses[0] || 0) / m;
      if (dv > 1.2) { lastHit = now; snd('hit', Math.min(1, dv / 8)); }
    });
  }

  // ---------- ゲームのはじまりとおわり ----------
  function newGame(mode, level) {
    game = new E.Game(mode, { level });
    hookWorld(game.world);
    fallName = ''; overAt = 0; cpu = null; lastKm = 0; parts.length = 0;
    lastDrop = null; keepStable(); dropShot();
    hang.x = game.hx; hang.a = hang.ta = 0; hang.y = game.hangY() + 1.5;
    camY = camYT = E.SEA - 1.2;
    lockUntil = performance.now() + 300;
    hud();
    if (mode !== 'solo') turnToast();
  }
  function record() {
    const g = game;
    save.games++;
    if (g.mode === 'solo') {
      const km = Math.round(g.best * KM);
      g.newRecord = km > save.best.h;
      save.best.h = Math.max(save.best.h, km);
      save.best.c = Math.max(save.best.c, g.count);
    } else if (g.mode === 'cpu') {
      const r = save.cpu[g.level] || (save.cpu[g.level] = [0, 0]);
      if (g.loser === 1) r[0]++; else r[1]++;
    } else save.duo++;
    persist();
    cloudNow();
  }
  function showOver() {
    const g = game, km = Math.round(g.best * KM);
    const fell = fallName ? `「${esc(fallName)}」が海に落ちました` : '海に落ちました';
    const nums = `<div class="nums"><div><span>たかさ</span><b>${fmt(km)}km</b></div><div><span>つんだ数</span><b>${g.count}こ</b></div></div>`;
    const shot = makeShot();
    const btns = `<img class="shot" id="shotImg" alt="ゲームオーバーの直前に積めていたようすの画像">
      <p class="sub" id="shotHint">長押しでも画像を保存できます</p>
      <div class="btns"><button type="button" class="main" data-a="again">もういちど</button><button type="button" data-a="shot">この積み方を画像で保存</button><button type="button" data-a="menu">メニューへ</button></div>`;
    let html;
    if (g.mode === 'solo') {
      html = `<h2>おちた！</h2><p class="sub">${fell}</p>${nums}${g.newRecord ? '<p><span class="new">さいこう記録！</span></p>' : `<p class="sub">さいこう記録 ${fmt(save.best.h)}km</p>`}${btns}`;
      snd(g.newRecord ? 'win' : 'turn');
    } else if (g.mode === 'duo') {
      const w = 1 - g.loser;
      html = `<h2 class="p${w + 1}">${w + 1}Pのかち！</h2><p class="sub">${g.loser + 1}Pのばんで${fell}</p>${nums}${btns}`;
      snd('win');
    } else {
      const win = g.loser === 1, r = save.cpu[g.level];
      html = `<h2 class="${win ? 'p1' : 'p2'}">${win ? 'あなたのかち！' : 'CPUのかち…'}</h2><p class="sub">${win ? 'CPU' : 'あなた'}のばんで${fell}</p>${nums}<p class="sub">CPU（${LEVEL_NAME[g.level]}）との成績：${r[0]}勝 ${r[1]}敗</p>${btns}`;
      if (win) snd('win');
    }
    dialog(html, { again: () => { close(); newGame(g.mode, g.level); }, shot: () => saveShot(), menu: () => showMenu(false) });
    $('shotHint').hidden = !matchMedia('(pointer: coarse)').matches;
    shot.toBlob((blob) => {
      if (!blob || !$('shotImg')) return;
      shotBlob = blob; shotUrl = URL.createObjectURL(blob);
      $('shotImg').src = shotUrl;
    }, 'image/png');
  }

  // ---------- 記念の画像（ゲームオーバーの直前に積めていたようす） ----------
  // 国が止まって次の番になるたびに、積んであるようすを覚えておく。画像には、それと最後に落とした国（うすく）を描く
  let lastStable = null, lastDrop = null, shotBlob = null, shotUrl = '', downloads = null;
  function keepStable() { lastStable = { pieces: game.snapshot(), top: game.top, count: game.count }; }
  function dropShot() { if (shotUrl) URL.revokeObjectURL(shotUrl); shotBlob = null; shotUrl = ''; }
  function shotTitle() {
    const g = game, km = Math.round(lastStable.top * KM), sh = lastDrop && E.SHAPES[lastDrop.n - 1];
    const what = sh ? `${sh.name}を落としたところで、` : '';
    if (g.mode === 'solo') return [`ひとり　たかさ ${fmt(km)}km・${lastStable.count}こ`, `${what}海に落ちました`];
    if (g.mode === 'duo') return [`ふたりで対戦　${2 - g.loser}Pのかち！`, `${g.loser + 1}Pが${what}海に落ちました`];
    return [`CPU（${LEVEL_NAME[g.level]}）と対戦　${g.loser === 1 ? 'あなたのかち！' : 'CPUのかち'}`, `${g.loser === 1 ? 'CPU' : 'あなた'}が${what}海に落ちました`];
  }
  function makeShot() {
    const st = lastStable, d = lastDrop;
    let x0 = E.ISLAND.x0, x1 = E.ISLAND.x1, top = Math.max(0, st.top);
    const add = (n, x, y, a) => { const e = E.extent(n, a); x0 = Math.min(x0, x + e.x0); x1 = Math.max(x1, x + e.x1); top = Math.max(top, y + e.y1); };
    for (const p of st.pieces) add(p.n, p.x, p.y, p.a);
    if (d) add(d.n, d.x, d.y, d.a);
    const PW = 720, HEAD = 150, bottom = E.SEA - 0.9, worldH = top + 1 - bottom;
    let s = PW / (x1 - x0 + 1);
    if (worldH * s > 1700) s = 1700 / worldH;
    const PH = Math.round(worldH * s);
    const c = document.createElement('canvas');
    c.width = PW; c.height = PH + HEAD;
    const keep = [ctx, W, H, S, camX, camY, dpr];
    try {
      ctx = c.getContext('2d'); W = PW; H = PH; S = s; camX = (x0 + x1) / 2; camY = bottom; dpr = 1; shooting = true;
      ctx.setTransform(1, 0, 0, 1, 0, HEAD);
      drawSky(0);
      drawIsland(ctx, sx, sy, S, true);
      for (const p of st.pieces) drawShape(ctx, p.n, sx(p.x), sy(p.y), p.a, S);
      if (d) {
        ctx.globalAlpha = 0.6;
        drawShape(ctx, d.n, sx(d.x), sy(d.y), d.a, S, { glow: '#ffffff' });
        ctx.globalAlpha = 1;
      }
      drawSea(0);
      // 上の帯：ゲームの名前・結果・日付
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#163152'; ctx.fillRect(0, 0, PW, HEAD);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
      const f = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
      ctx.font = `800 36px ${f}`; ctx.fillText('つみつみ世界の国', 24, 50);
      const [l1, l2] = shotTitle();
      ctx.font = `800 24px ${f}`; ctx.fillStyle = '#ffd66b'; ctx.fillText(l1, 24, 92);
      ctx.font = `500 19px ${f}`; ctx.fillStyle = '#a8c4e0'; ctx.fillText(l2, 24, 126);
      const t = new Date();
      ctx.textAlign = 'right'; ctx.fillText(`${t.getFullYear()}年${t.getMonth() + 1}月${t.getDate()}日`, PW - 24, 50);
    } finally {
      [ctx, W, H, S, camX, camY, dpr] = keep; shooting = false;
    }
    return c;
  }
  async function saveShot() {
    if (!shotBlob) { toast('画像を作っています'); return; }
    const t = new Date(), pad = (v) => String(v).padStart(2, '0');
    const name = `tsumitsumi-sekai-${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}-${pad(t.getHours())}${pad(t.getMinutes())}.png`;
    // Claude で開いたとき：Claude の保存のしくみ
    if (downloads) {
      try { await downloads.save({ filename: name, data: shotBlob }); toast('保存しました'); }
      catch (e) { if (!e || e.code !== 'declined') toast('保存できませんでした'); }
      return;
    }
    // スマホ：共有メニュー（「画像を保存」を選べる）
    const file = typeof File === 'function' ? new File([shotBlob], name, { type: 'image/png' }) : null;
    if (file && matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'つみつみ世界の国' }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    // パソコンなど：ダウンロード
    const a = document.createElement('a');
    a.href = shotUrl; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- ダイアログ ----------
  let acts = {}, toastT = 0;
  function dialog(html, actions) {
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('canvas[data-art]').forEach(drawArt);
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  const close = () => { sheet.hidden = true; };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) { ensureAudio(); acts[b.dataset.a](); } });
  function toast(m, cls) {
    const t = $('toast'); t.textContent = m; t.className = 'toast on' + (cls ? ' ' + cls : '');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1200);
  }

  // メニューの絵：いくつかの国を、本当に物理で積んでみたもの
  let artCache = null;
  const byCode = (c) => E.SHAPES.find((s) => s.code === c).n;
  function drawArt(c) {
    if (!artCache) {
      const w = E.newWorld(), list = [['IND', -1.2, 0], ['FRA', 1.8, 0], ['JPN', -1.0, 0], ['EGY', 0.4, 0], ['MEX', -0.6, 0], ['AUS', 0, 0]].filter((q) => E.SHAPES.some((s) => s.code === q[0])).map(([k, x, a]) => [byCode(k), x, a]);
      const bodies = [];
      let top = 0;
      for (const [n, x, a] of list) {
        const b = E.addPiece(w, n, x, top + 1 - E.extent(n, a).y0, a);
        bodies.push({ n, b });
        for (let i = 0; i < 150; i++) w.step(E.DT, 8, 3);
        top = Math.max(0, ...bodies.map((p) => E.bounds(p).y1));
      }
      artCache = { bodies: bodies.map((p) => { const q = p.b.getPosition(); return [p.n, q.x, q.y, p.b.getAngle()]; }), top };
    }
    const cw = 240, ch = 130;
    c.width = cw * dpr; c.height = ch * dpr; c.style.width = cw + 'px'; c.style.height = ch + 'px';
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.min(cw / (E.ISLAND.w + 0.5), (ch - 8) / (artCache.top - E.SEA + 0.4));
    const ox = cw / 2, oy = 4 + (artCache.top + 0.3) * s;
    drawIsland(g, (x) => ox + x * s, (y) => oy - y * s, s, false);
    g.fillStyle = '#2f8fd0'; g.fillRect(0, oy - E.SEA * s, cw, ch);
    for (const [n, x, y, a] of artCache.bodies) drawShape(g, n, ox + x * s, oy - y * s, a, s, { label: false, lw: 1.2 });
  }

  let menuIn = false;
  function showMenu(inGame) {
    menuIn = inGame && game && game.phase !== 'over';
    const r = save.cpu, wins = [1, 2, 3].reduce((a, k) => a + r[k][0], 0), loses = [1, 2, 3].reduce((a, k) => a + r[k][1], 0);
    dialog(`
      <canvas class="art" data-art aria-hidden="true"></canvas>
      <h2>つみつみ世界の国</h2>
      <p class="sub">ロシアの上に、世界の国を落として積もう。海に落としたら負け</p>
      <div class="btns">
        ${menuIn ? '<button type="button" class="main" data-a="resume">つづける</button>' : ''}
        <button type="button" ${menuIn ? '' : 'class="main"'} data-a="solo">ひとりであそぶ（高さをきそう）</button>
        <button type="button" data-a="duo">ふたりで対戦（1台で交代）</button>
        <p class="lab">CPUと対戦</p>
        <div class="row"><button type="button" data-a="cpu1">よわい</button><button type="button" data-a="cpu2">ふつう</button><button type="button" data-a="cpu3">つよい</button></div>
        <button type="button" data-a="help">あそびかた</button>
        ${accountBtn()}
      </div>
      <p class="sub">ひとりの最高 ${fmt(save.best.h)}km（${save.best.c}こ）　・　CPU戦 ${wins}勝 ${loses}敗</p>`,
    {
      resume: () => close(),
      solo: () => { close(); newGame('solo'); },
      duo: () => { close(); newGame('duo'); },
      cpu1: () => { close(); newGame('cpu', 1); },
      cpu2: () => { close(); newGame('cpu', 2); },
      cpu3: () => { close(); newGame('cpu', 3); },
      account: () => accountAct(),
      help: () => showHelp()
    });
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>台はロシアです。上につるした国を、<b>指でドラッグ</b>して左右に動かし、<b>指をはなすと落ちます</b>（「おとす」ボタンでも落とせます）。</li>
        <li>「まわす」で45度ずつ回せます。回してから動かしましょう。</li>
        <li>国が<b>海に落ちたら負け</b>。落ちるのは置いた国でも、前に積んだ国でも同じです。</li>
        <li><b>ひとり</b>：ロシアのいちばん高いところから、どこまで高く積めるか（km）をきそいます。目じるしは静止衛星（35,786km）です。</li>
        <li><b>ふたりで対戦</b>：1台を交代で使います。落とした人の負け。</li>
        <li><b>CPUと対戦</b>：あなたが先です。</li>
        <li>大きさは<b>実際の面積の比率どおり</b>です。面積が約20万〜340万km²の75か国が出てきます（これより小さい国は、ロシアの上では小さすぎるので出てきません）。</li>
        <li>島の国は、本島と近くの大きな島をひとまとまりにしています（日本は本州・北海道・九州・四国）。点線でつながった島は、いっしょに動きます。小さな島や遠くの島は入っていません。</li>
        <li>パソコンでは ← → で動かす（Shift で大きく）、↑ で回す、↓ か Enter で落とせます。</li>
      </ul>
      <div class="legend">${E.REGIONS.map((r, i) => `<span><i style="background:${COLORS[i][0]}"></i>${r}</span>`).join('')}</div>
      <p class="sub">地図のもと：Natural Earth（国境は Natural Earth の標準のもの）</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuIn) });
  }

  // ---------- アカウントへの保存（ログインしていれば、端末をまたいでも記録が残る。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、30秒に1回まで（無料の範囲で長く使えるように）。ゲームが終わったときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() {
    if (!cloudRef) return;
    cloudDirty = true;
    if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY);
  }
  // すぐにアカウントへ保存する（ゲームが終わったとき・画面を閉じたとき）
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
    try { await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('tsumitsumi-sekai');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/tsumitsumi-sekai') : null;
  }
  const progress = (x) => ((x.best && x.best.h) || 0) * 1e5 + (x.games || 0);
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
          save = normalize(remote);
          localSave();
          soundLabel();
          hud();
          if (!sheet.hidden && card.querySelector('[data-a=solo]')) showMenu(menuIn);
          toast('記録を読み込みました');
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
    if (!sheet.hidden && card.querySelector('[data-a=account]')) showMenu(menuIn);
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
    if (s && s.v === 1) save = normalize(s);
    else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    soundLabel();
    layout();
    new ResizeObserver(layout).observe($('table'));
    newGame('solo');
    if (window.claude && window.claude.use) window.claude.use('downloads').then((d) => { downloads = d; }, () => {});
    requestAnimationFrame(frame);
    showMenu(false);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
