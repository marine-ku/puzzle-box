// かばんの勇者：画面（描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, A = window.Art, I = E.I, $ = (id) => document.getElementById(id), KEY = 'kaban-yusha-v1', TAU = Math.PI * 2;
  const cv = $('board'), cx = cv.getContext('2d'), sheet = $('sheet'), card = $('card'), panel = $('panel'), bar = $('bar');
  const blank = () => ({ v: 1, sound: true, speed: 1, game: null, hero: 'usa', hard: 1, seen: {}, foes: {}, mixed: {}, clear: {}, told: {}, stats: { wins: 0, runs: 0, best: 0, clears: 0 }, at: 0 });
  let save = blank(), g = null, b = null, went = false, menuFirst = true;
  const FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif';

  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => (b && sheet.hidden) || (drag && drag.far) || parts.length || floats.length || shots.length || Math.abs(vt - (b ? 1 : 0)) > 0.004 || wiggle > 0;
  function due(now) {
    const quiet = now - touchedAt, m = inMotion(); if (m) movedAt = now;
    const gap = m || quiet < 500 ? 10 : quiet > 1500 && now - movedAt > 1500 ? 1000 : 95;
    if (now - drawnAt < gap) return false; drawnAt = now; return true;
  }

  // ---------- 保存 ----------
  function persist() { save.game = g; if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) { const o = blank(), r = { ...o, ...s, stats: { ...o.stats, ...(s.stats || {}) } }; const q = r.game, ok = (it) => it && I[it.id]; if (!q || !E.HEROES[q.hero] || !E.FOES[q.foe] || !Array.isArray(q.bag) || ![...q.bag, ...q.bench].every(ok) || !(q.shop || []).every(ok) || q.phase === 'over') r.game = null; else E.migrate(q); return r; }

  // ---------- 音 ----------
  let ac = null, lastS = {};
  function snd(k, n) {
    if (!save.sound) return; const now = performance.now(); if (now - (lastS[k] || 0) < 55) return; lastS[k] = now;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), v = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); };
    const song = (a, s, d, v) => a.forEach((f, i) => tone(f, f * 1.01, d || 0.16, i * s, 'triangle', v || 0.12));
    if (k === 'lift') tone(330, 470, 0.07, 0, 'triangle', 0.07); else if (k === 'put') { tone(230, 150, 0.09, 0, 'triangle', 0.13); tone(520, 500, 0.05, 0.02, 'sine', 0.05); } else if (k === 'turn') tone(420, 620, 0.08, 0, 'triangle', 0.08); else if (k === 'no') tone(180, 120, 0.14, 0, 'square', 0.035);
    else if (k === 'coin') { tone(990, 1000, 0.07, 0, 'square', 0.035); tone(1320, 1330, 0.13, 0.06, 'square', 0.035); } else if (k === 'roll') [0, 1, 2].forEach((i) => tone(300 + i * 110, 340 + i * 110, 0.06, i * 0.05, 'triangle', 0.08)); else if (k === 'mix') song([523, 659, 784, 1047], 0.07, 0.2);
    else if (k === 'hit') tone(260 + (n || 0), 110, 0.09, 0, 'sawtooth', 0.05); else if (k === 'crit') { tone(620, 160, 0.16, 0, 'sawtooth', 0.08); tone(1200, 700, 0.1, 0, 'square', 0.03); } else if (k === 'ouch') tone(170, 80, 0.13, 0, 'square', 0.05); else if (k === 'guard') tone(720, 560, 0.06, 0, 'triangle', 0.06); else if (k === 'heal') tone(600, 860, 0.13, 0, 'sine', 0.06); else if (k === 'warn') { tone(440, 440, 0.09, 0, 'square', 0.04); tone(440, 440, 0.09, 0.14, 'square', 0.04); }
    else if (k === 'sp') song([392, 523, 784], 0.05, 0.22, 0.14); else if (k === 'win') song([523, 659, 784, 1047, 1319], 0.1, 0.28); else if (k === 'lose') song([392, 349, 294, 220], 0.16, 0.3, 0.1); else if (k === 'open') tone(400, 800, 0.12, 0, 'triangle', 0.1);
  }

  // ---------- 配置 ----------
  let laid = 7, W = 0, H = 0, dpr = 1, cs = 40, bagX = 0, vt = 0, L0 = {}, L1 = {}, stamps = new Map(), bg = {};
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); stamps.clear(); bg = {};
    const [x0, nx, ny] = view(), tiny = H < 470, low = tiny || (nx > 7 && H < 640), benchH = tiny ? 40 : 50, shopH = low ? 80 : 104, sMin = low ? 54 : 78, gap = 5; laid = nx;
    cs = Math.floor(Math.min((W - 18) / nx, (H - benchH - shopH - sMin - gap * 4) / ny, 58)); bagX = Math.round((W - cs * nx) / 2) - x0 * cs; const bh = cs * ny;
    const sc = H - bh - benchH - shopH - gap * 4;
    L0 = { scene: sc, bag: sc + gap, bench: sc + bh + gap * 2 + 1, benchH, shop: sc + bh + benchH + gap * 3 + 1, shopH }; L1 = { scene: H - bh - gap * 2, bag: H - bh - gap };
    drawnAt = 0;
  }
  const bagY = () => L0.bag + (L1.bag - L0.bag) * ease(vt), sceneH = () => L0.scene + (L1.scene - L0.scene) * ease(vt), ease = (t) => t * t * (3 - 2 * t);
  const view = () => (g && g.big ? [0, 9, 7] : [1, 7, 6]);   // 見えているかばん: [左はしの列, 横のマス, たてのマス]
  function stamp(key, w, h, f) {   // 部品の多い絵は、1回描いて使い回す
    let c = stamps.get(key); if (c) return c; if (stamps.size > 220) stamps.clear();
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr)); c.w = w; c.h = h; const q = c.getContext('2d'); q.scale(dpr, dpr); f(q); stamps.set(key, c); return c;
  }
  const put = (c, x, y, w, h) => cx.drawImage(c, x, y, w || c.w, h || c.h);
  const itemS = (id, r, s, c) => { const [w, h] = E.size(id, r); return stamp(`i${id}|${r}|${s}|${c}`, w * c, h * c, (q) => A.item(q, id, r, s, c)); };
  const markS = (k, z) => stamp(`m${k}|${z}`, z, z, (q) => A.mark(q, k, 0, 0, z));
  const foeS = (id, h) => stamp(`f${id}|${h}`, h * 1.9, h * 1.55, (q) => A.foe(q, id, h * 0.95, h * 1.48, h));
  const heroS = (id, h) => stamp(`h${id}|${h}`, h * 1.5, h * 1.5, (q) => A.hero(q, id, h * 0.75, h * 1.42, h));
  const rr = (x, y, w, h, r, f, s, lw) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); if (f) { cx.fillStyle = f; cx.fill(); } if (s) { cx.strokeStyle = s; cx.lineWidth = lw || 2; cx.stroke(); } };
  function text(t, x, y, z, f, al, o, ow) { cx.font = `800 ${z}px ${FONT}`; cx.textAlign = al || 'left'; cx.textBaseline = 'middle'; if (o) { cx.lineJoin = 'round'; cx.strokeStyle = o; cx.lineWidth = ow || 4; cx.strokeText(t, x, y); } cx.fillStyle = f || '#fff'; cx.fillText(t, x, y); }

  // ---------- 背景 ----------
  const SKY = { field: ['#9fdcf5', '#e2f6d8', '#a5da8c', '#7cc268', '#63ad54'], ice: ['#9cc4ea', '#e8f4fd', '#d3e6f6', '#b7d4ec', '#eef7fd'], fire: ['#5a2a3a', '#e0683a', '#8a3f35', '#6a2f30', '#54272b'], bog: ['#6a7f8a', '#b8c99a', '#7f9a6a', '#5f7f5a', '#4d6a4a'], sea: ['#7fd0f0', '#eafaf6', '#55bcdc', '#f2dfae', '#e2c68e'], castle: ['#1d1d4a', '#5a4288', '#3d3268', '#2f2854', '#3f3860'] };
  function scenery(land, h) {
    return stamp(`bg${land}|${Math.round(h)}|${Math.round(W)}`, W, h, (q) => {
      const c = SKY[land], K = A.kit(q), gr = q.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c[0]); gr.addColorStop(0.8, c[1]); q.fillStyle = gr; q.fillRect(0, 0, W, h); const G = h - Math.min(70, h * 0.3);
      if (land === 'castle') { K.ci(W * 0.5, h * 0.22, 20, '#fff2c0'); for (let i = 0; i < 22; i++) K.ci((i * 97) % W, (i * 53) % (G * 0.7), 1.2, '#fff'); q.fillStyle = c[3]; for (const [a, w, t] of [[0.36, 26, 70], [0.44, 50, 46], [0.57, 26, 86]]) { q.fillRect(W * a, G - t, w, t); q.beginPath(); q.moveTo(W * a - 4, G - t); q.lineTo(W * a + w / 2, G - t - 24); q.lineTo(W * a + w + 4, G - t); q.fill(); } }
      if (land === 'field') { K.ci(W * 0.5, h * 0.2, 17, '#fff3b8'); for (const [a, y] of [[0.2, 0.3], [0.78, 0.18]]) for (const [d, e, r] of [[-14, 2, 9], [0, -3, 13], [15, 2, 10]]) K.ci(W * a + d, h * y + e, r, 'rgba(255,255,255,.85)'); }
      if (land === 'sea') { K.ci(W * 0.5, h * 0.2, 17, '#fff3b8'); K.po([[W * 0.5 - 26, G - 22], [W * 0.5 + 26, G - 22], [W * 0.5 + 17, G - 8], [W * 0.5 - 17, G - 8]], '#a8623a'); K.po([[W * 0.5, G - 24], [W * 0.5, G - 66], [W * 0.5 + 25, G - 30]], '#fff'); for (const [a, y] of [[0.18, 0.3], [0.82, 0.24]]) for (const [d, e, r] of [[-14, 2, 9], [0, -3, 13], [15, 2, 10]]) K.ci(W * a + d, h * y + e, r, 'rgba(255,255,255,.85)'); }
      if (land === 'ice') for (const [a, t] of [[0.15, 0.6], [0.5, 0.75], [0.84, 0.55]]) { K.po([[W * a - 80, G + 6], [W * a, G - G * t], [W * a + 80, G + 6]], '#a9c8e6'); K.po([[W * a - 24, G - G * t * 0.7], [W * a, G - G * t], [W * a + 24, G - G * t * 0.7], [W * a + 8, G - G * t * 0.62], [W * a - 6, G - G * t * 0.68]], '#fff'); }
      if (land === 'fire') { K.po([[W * 0.28, G + 8], [W * 0.44, G * 0.3], [W * 0.58, G * 0.3], [W * 0.76, G + 8]], '#4a2430'); K.po([[W * 0.44, G * 0.3], [W * 0.48, G * 0.5], [W * 0.51, G * 0.36], [W * 0.54, G * 0.56], [W * 0.58, G * 0.3]], '#ffae42'); for (let i = 0; i < 14; i++) K.ci((i * 71) % W, (i * 37) % G, 1.8, '#ffcf6a'); }
      if (land === 'bog') for (const a of [0.08, 0.42, 0.6, 0.94]) { q.strokeStyle = '#4f5f50'; q.lineWidth = 8; q.lineCap = 'round'; q.beginPath(); q.moveTo(W * a, G + 6); q.quadraticCurveTo(W * a + 8, G * 0.6, W * a - 5, G * 0.25); q.moveTo(W * a + 3, G * 0.55); q.lineTo(W * a + 24, G * 0.36); q.stroke(); }
      q.fillStyle = c[2]; q.beginPath(); q.moveTo(0, G); q.quadraticCurveTo(W * 0.3, G - 24, W * 0.55, G - 2); q.quadraticCurveTo(W * 0.8, G - 18, W, G - 4); q.lineTo(W, h); q.lineTo(0, h); q.fill();
      q.fillStyle = c[3]; q.fillRect(0, G + 9, W, h); q.fillStyle = c[4]; for (let i = 0; i < 18; i++) { q.beginPath(); q.ellipse((i * 83) % W, G + 16 + ((i * 29) % Math.max(8, h - G - 18)), 13, 3, 0, 0, TAU); q.fill(); }
    });
  }

  // ---------- かばんの絵 ----------
  function bagBase() {
    const [x0, nx, ny] = view(), key = 'bag' + g.open.join('') + cs + nx + JSON.stringify(g.shine), w = cs * nx + 14, h = cs * ny + 10, xs = [...Array(nx)].map((q, i) => x0 + i), ys = [...Array(ny)].map((q, i) => i);
    return stamp(key, w, h, (q) => {
      q.fillStyle = '#5a3a26'; q.beginPath(); q.roundRect(0, 0, w, h, 14); q.fill();
      q.translate(7 - x0 * cs, 5); const o = (x, y) => E.open(g, x, y);
      for (const [c, m] of [['#8f5528', -5], ['#b9793f', -2]]) { q.fillStyle = c; q.beginPath(); for (const y of ys) for (const x of xs) if (o(x, y)) q.roundRect(x * cs + m, y * cs + m, cs - 2 * m, cs - 2 * m, 9); q.fill('nonzero'); }
      for (const y of ys) for (const x of xs) { q.beginPath(); q.roundRect(x * cs + 2, y * cs + 2, cs - 4, cs - 4, 7); q.fillStyle = o(x, y) ? ['#dba566', '#f0c860', '#ffdd6a', '#fff09a'][g.shine[y * E.W + x] || 0] : 'rgba(255,255,255,.045)'; q.fill(); }
    });
  }
  // みがいたマスの光（品の上にも出す）
  function twinkle(x, y, n) { const z = Math.round(cs * 0.24); for (let i = 0; i < n; i++) put(stamp('tw' + z, z, z, (q) => { q.translate(z / 2, z / 2); q.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? z * 0.14 : z * 0.45; q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); q.fillStyle = '#fff'; q.strokeStyle = '#b07a00'; q.lineWidth = 1.6; q.stroke(); q.fill(); }), bagX + (x + 0.95) * cs - z * (1 + i * 0.72), bagY() + (y + 0.06) * cs); }
  let rubbing = false;   // マスをみがいているところ
  const pill = () => { const w = rubbing ? 92 : 148; return [W - 8 - w, sceneH() - 36, w, 30]; };
  function drawRub() {
    if (b || g.phase !== 'shop' || g.pol <= 0 || (drag && drag.far) || sel) return;
    if (rubbing) { for (let y = 0; y < E.H; y++) for (let x = 0; x < E.W; x++) if (E.canShine(g, x, y)) { rr(bagX + x * cs + 2.5, bagY() + y * cs + 2.5, cs - 5, cs - 5, 7, null, 'rgba(255,214,40,.95)', 2); } }
    const [x, y, w, h] = pill(); rr(x, y, w, h, 15, rubbing ? '#fff6e2' : '#ffd23f', '#8a5200', 2.5); text(rubbing ? 'おわる' : `マスをみがく ×${g.pol}`, x + w / 2, y + h / 2 + 1, 14, '#4a2f1c', 'center');
    if (rubbing) { const t = `みがくマスを、さわってください（あと${g.pol}回）`; cx.font = `800 13px ${FONT}`; const tw = cx.measureText(t).width + 24; rr(W / 2 - tw / 2, L0.bench - 15, tw, 27, 13, '#e8502f', '#fff', 2.5); text(t, W / 2, L0.bench - 1, 13, '#fff', 'center'); }
  }
  const mid = (it) => { const c = E.cells(it); return [bagX + (c.reduce((a, q) => a + q[0], 0) / c.length + 0.5) * cs, bagY() + (c.reduce((a, q) => a + q[1], 0) / c.length + 0.5) * cs]; };
  let popAt = {}, linkC = null, linkK = null;
  function bagInfo() { const k = g.bag.map((i) => [i.id, i.x, i.y, i.r, i.s].join()).join('|'); if (k !== linkK) { linkK = k; const mx = []; g.bag.forEach((a, i) => { for (const m of E.mixes(g, a)) if (g.bag.indexOf(m.q) > i) mx.push([a, m.q]); }); linkC = { ln: E.links(g), mx }; } return linkC; }
  // 2つの品がふれているところのまん中
  function joint(a, q) { let best = null; for (const [x, y] of E.cells(a)) for (const [u, v] of E.cells(q)) { const d = Math.abs(x - u) + Math.abs(y - v); if (!best || d < best[0]) best = [d, (x + u + 1) / 2, (y + v + 1) / 2]; } return [bagX + best[1] * cs, bagY() + best[2] * cs, best[0]]; }
  // つかんでいる品（または、さわって選んだ品）と相性のよい品を光らせる。桃色「合」＝合体できる、金色「★」＝近くに置くと強くなる
  const grip = () => (drag && drag.far ? { id: drag.id, s: drag.s, me: drag.it, shop: drag.shop } : sel ? { id: (sel.it || g.shop[sel.shop]).id, s: sel.it ? sel.it.s : 1, me: sel.it, shop: sel.shop } : null);
  function match(o) { const h = grip(); if (!h || b || o === h.me) return ''; const p = E.pair(h, o); return p.mix ? 'mix' : p.help ? 'help' : ''; }
  const GLOW = { mix: '#ff3d86', help: '#ffc400' };
  function ring(path, k) { const a = drag && drag.far ? pulse() : 0.6; cx.lineJoin = cx.lineCap = 'round'; for (const [c, w, o] of [[GLOW[k], 9 + a * 5, 0.3 + a * 0.3], ['#fff', 7, 1], [GLOW[k], 4, 1]]) { cx.globalAlpha = o; cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); path(); cx.stroke(); } cx.globalAlpha = 1; }
  function badge(k, x, y, z) { z = Math.round(z); put(stamp('bd' + k + z, z, z, (c) => { const K = A.kit(c); K.ci(z / 2, z / 2, z / 2 - 1.5, k === 'mix' ? '#e8407a' : '#8a5200', '#fff', 2.5); if (k === 'help') { K.sta(z / 2, z * 0.51, z * 0.32, '#ffe04a', '#8a5200', 1); return; } c.font = `800 ${z * 0.56}px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('合', z / 2, z / 2 + 1); }), x - z / 2, y - z / 2); }
  function edge(it) { const c = E.cells(it), on = (x, y) => c.some((q) => q[0] === x && q[1] === y), X = (x) => bagX + x * cs, Y = (y) => bagY() + y * cs; for (const [x, y] of c) for (const [dx, dy, p] of [[0, -1, [0, 0, 1, 0]], [0, 1, [0, 1, 1, 1]], [-1, 0, [0, 0, 0, 1]], [1, 0, [1, 0, 1, 1]]]) if (!on(x + dx, y + dy)) { cx.moveTo(X(x + p[0]), Y(y + p[1])); cx.lineTo(X(x + p[2]), Y(y + p[3])); } }
  function glowBag() {
    const l = g.bag.map((it) => [it, match(it)]).filter((q) => q[1]); for (const [it, k] of l) ring(() => edge(it), k);
    for (const [it, k] of l) { const [x, y] = E.cells(it).sort((p, q) => p[1] - q[1] || q[0] - p[0])[0]; badge(k, bagX + (x + 1) * cs - cs * 0.12, bagY() + y * cs + cs * 0.12, cs * 0.46); }
  }
  function glowSlot(o, x, y, w, h) { const k = match(o); if (!k) return; ring(() => cx.roundRect(x, y, w, h, 12), k); badge(k, x + w - 11, y + 11, 21); }
  const pulse = () => 0.5 + 0.5 * Math.sin(performance.now() / 260);
  function drawBag(now) {
    const Y = bagY(); put(bagBase(), bagX + view()[0] * cs - 7, Y - 5);
    if (!b && g.phase === 'shop' && g.cells > 0) for (let y = 0; y < E.H; y++) for (let x = 0; x < E.W; x++) if (E.canOpen(g, x, y)) { const a = bagX + x * cs, d = Y + y * cs; cx.setLineDash([5, 4]); rr(a + 4, d + 4, cs - 8, cs - 8, 7, 'rgba(255,220,120,.2)', '#ffd97a', 2); cx.setLineDash([]); text('＋', a + cs / 2, d + cs / 2 + 1, cs * 0.44, '#ffe9a8', 'center'); }
    const info = bagInfo(), foc = drag && drag.it && g.bag.includes(drag.it) ? null : sel && sel.it && g.bag.includes(sel.it) ? sel.it : null;
    for (const it of g.bag) {
      if (drag && drag.far && drag.it === it) continue; const im = itemS(it.id, it.r, it.s, cs), x = bagX + it.x * cs, y = Y + it.y * cs, p = popAt[it.u] ? (now - popAt[it.u]) / 230 : 1; let k = 1; if (p < 1) k = 1 + Math.sin(p * Math.PI) * 0.16;
      if (k !== 1) put(im, x - im.w * (k - 1) / 2, y - im.h * (k - 1) / 2, im.w * k, im.h * k); else put(im, x, y);
      if (b) cooldown(it, x, y, im); else if (I[it.id].hatch) text(`あと${I[it.id].hatch - (it.k || 0)}回`, x + im.w / 2, y + im.h - 9, 11, '#7a3f1a', 'center', '#fff', 3);
    }
    for (const k in g.shine) twinkle(k % E.W, Math.floor(k / E.W), g.shine[k]);
    if (b) return;
    for (const [a, q] of info.ln) { const hot = foc && (a === foc || q === foc), [x, y, d] = joint(a, q); if (drag && drag.far && (drag.it === a || drag.it === q)) continue; if (hot) { const [x0, y0] = mid(a), [x1, y1] = mid(q); cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.lineWidth = 7; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); cx.strokeStyle = '#ffb400'; cx.lineWidth = 3.5; cx.stroke(); } if (d === 1 && !(drag && drag.far)) { const z = Math.round(cs * 0.27); put(stamp('st' + z, z * 1.2, z * 1.2, (c) => A.kit(c).sta(z * 0.6, z * 0.62, z * 0.46, '#ffe04a', '#a86400', 2)), x - z * 0.6, y - z * 0.6); } }
    if (foc) for (const [x, y] of E.cells(foc)) { cx.strokeStyle = '#ff6a3a'; cx.lineWidth = 3; cx.beginPath(); cx.roundRect(bagX + x * cs + 2.5, Y + y * cs + 2.5, cs - 5, cs - 5, 8); cx.stroke(); }
    glowBag();
    if (!(drag && drag.far)) for (const [a, q] of info.mx) { const [x, y] = joint(a, q), z = Math.max(24, cs * 0.52); put(stamp('mx' + z, z, z, (c) => { const K = A.kit(c); K.ci(z / 2, z / 2, z / 2 - 1.5, '#e8407a', '#fff', 2.5); c.font = `800 ${z * 0.56}px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('合', z / 2, z / 2 + 1); }), x - z / 2, y - z / 2); }
  }
  function cooldown(it, x, y, im) {
    const u = b.units.find((q) => q.it === it); if (!u) return; const cl = E.shape(it.id, it.r), m = cs * 0.08;
    if (u.cd) { const p = Math.min(1, u.p + (b.done ? 0 : acc / E.DT * (E.DT / u.cd) * u.spd)), top = im.h * (1 - (u.wait ? 1 : p)); cx.fillStyle = 'rgba(58,34,20,.42)'; if (top > 1) for (const [a, d] of cl) { const y0 = d * cs + m, h = Math.min(cs - 2 * m, top - y0); if (h > 0) { cx.beginPath(); cx.roundRect(x + a * cs + m, y + y0, cs - 2 * m, h, 5); cx.fill(); } } }
    if (u.stop > 0) { for (const [a, d] of cl) rr(x + a * cs + m, y + d * cs + m, cs - 2 * m, cs - 2 * m, 5, 'rgba(120,130,160,.55)'); const z = Math.round(cs * 0.55); put(markS('stop', z), x + im.w / 2 - z / 2, y + im.h / 2 - z / 2); }
    else if (u.wait) { const z = Math.round(cs * 0.5); cx.globalAlpha = 0.55 + 0.45 * pulse(); put(markS(u.wait === 'st' ? 'sta' : 'mana', z), x + im.w / 2 - z / 2, y + im.h / 2 - z / 2); cx.globalAlpha = 1; }
  }

  // ---------- お店と荷物おき場 ----------
  const slot = (i) => { const w = (W - 12 - 4 * 5) / 5; return [6 + i * (w + 5), L0.shop, w, L0.shopH]; };
  const slots = () => Math.max(E.BENCH, g.bench.length), bslot = (i) => { const w = (W - 12) / slots(); return [6 + i * w, L0.bench, w, L0.benchH]; };
  const fitIn = (id, r, w, h) => { const [a, c] = E.size(id, r); return Math.floor(Math.min(w / a, h / c, cs * 0.8)); };
  function drawShop() {
    const off = ease(vt) * (H - L0.bench + 20); if (vt > 0.98) return; cx.save(); cx.translate(0, off);
    rr(4, L0.bench, W - 8, L0.benchH, 12, 'rgba(0,0,0,.24)'); if (!g.bench.length) text('荷物おき場（ここの品は、戦いでは使いません）', W / 2, L0.bench + L0.benchH / 2, W < 350 ? 11 : 12.5, 'rgba(255,240,215,.75)', 'center');
    g.bench.forEach((it, i) => { if (drag && drag.far && drag.it === it) return; const [x, y, w, h] = bslot(i), c = fitIn(it.id, it.r, w - 6, h - 6), im = itemS(it.id, it.r, it.s, c); if (sel && sel.it === it) rr(x + 1, y + 1, w - 2, h - 2, 9, 'rgba(255,220,120,.55)'); put(im, x + (w - im.w) / 2, y + (h - im.h) / 2); glowSlot(it, x + 1, y, w - 2, h); });
    if (drag && drag.far && drag.it) { const over = drag.py > L0.bench + L0.benchH + 2; rr(6, L0.shop, W - 12, L0.shopH, 14, over ? '#e8a53a' : 'rgba(0,0,0,.35)', '#ffd97a', 2.5); text(`ここに置くと売れます　+${E.sellPrice(g, drag.it)}コイン`, W / 2, L0.shop + L0.shopH / 2, 16, '#fff', 'center', 'rgba(70,40,20,.8)', 4); }
    else (g.shop || []).forEach((o, i) => {
      const [x, y, w, h] = slot(i); if (o.sold || (drag && drag.far && drag.shop === i)) { rr(x, y, w, h, 12, 'rgba(0,0,0,.2)'); if (o.sold) text('売り切れ', x + w / 2, y + h / 2, 12, 'rgba(255,240,215,.6)', 'center'); return; }
      const p = E.price(g, o.id), can = g.coin >= p; rr(x, y, w, h, 12, sel && sel.shop === i ? '#ffeab0' : '#fff6e2', ['', '#c9b08a', '#5aa86a', '#4a86d8', '#e0802a'][I[o.id].r], 2.5);
      const c = fitIn(o.id, o.r, w - 8, h - 42), im = itemS(o.id, o.r, 1, c); if (!can) cx.globalAlpha = 0.5; put(im, x + (w - im.w) / 2, y + 4 + (h - 42 - im.h) / 2); cx.globalAlpha = 1;
      let z = 11.5; cx.font = `800 ${z}px ${FONT}`; const nm = I[o.id].n, tw = cx.measureText(nm).width; if (tw > w - 5) z *= (w - 5) / tw; text(nm, x + w / 2, y + h - 29, z, '#4a2f1c', 'center'); const cz = 15; put(markS('coin', cz), x + w / 2 - 17, y + h - 19); text(p, x + w / 2 + 3, y + h - 11, 14.5, can ? '#4a2f1c' : '#c8402f'); if (g.half) text('半額', x + w - 4, y + 9, 10.5, '#e0455a', 'right', '#fff', 3); if (o.lock) text('とりおき', x + 4, y + 9, 10, '#fff', 'left', '#a86400', 3); if (!(sel && sel.shop === i)) glowSlot({ id: o.id, s: 1 }, x, y, w, h);
    });
    cx.restore();
  }

  // ---------- 上の場面（主人公と敵） ----------
  let hitP = 0, hitE = 0, leap = 0, wave = 0, shake = 0, wiggle = 0, showP = 1, showE = 1, warned = null;
  const groundY = (h) => h - (b || vt > 0.5 ? Math.min(66, h * 0.33) : 16), charH = (h) => Math.round(Math.min(vt > 0.5 ? 138 : 104, (groundY(h) - (vt > 0.5 ? 62 : 8)) / 1.18));
  const spot = (who) => { const h = sceneH(), y = groundY(h); return who === 'P' ? [W * 0.24, y] : [W * 0.74, y]; };
  function chips(S, x, y, w, right) {   // ついている効果
    const ks = ['block', 'poison', 'burn', 'cold', 'thorns', 'power', 'regen'].filter((k) => S[k] > 0), sz = 19; let X = x;
    ks.forEach((k, i) => { const c = Math.max(...ks.map((q) => S[q])) > 99 ? 48 : 37, col = Math.floor(w / c), a = X + (i % col) * c, d = y + Math.floor(i / col) * (sz + 2); put(markS(k, sz), a, d); text(S[k], a + sz + 1, d + sz / 2 + 1, 13, '#fff', 'left', 'rgba(30,15,8,.8)', 3.5); });
  }
  function hpBar(x, y, w, S, show, col, name) {
    text(name, x + 2, y + 7, 13, '#fff', 'left', 'rgba(30,15,8,.75)', 3.5); rr(x, y + 16, w, 17, 8, 'rgba(30,18,10,.8)'); const v = Math.max(0, S.hp / S.max); if (show > v) rr(x + 2, y + 18, Math.max(0, (w - 4) * Math.min(1, show)), 13, 6, '#fff3c0'); if (v > 0) rr(x + 2, y + 18, Math.max(6, (w - 4) * v), 13, 6, col); text(`${Math.max(0, Math.round(S.hp))}/${S.max}`, x + w / 2, y + 25.5, 12.5, '#fff', 'center', 'rgba(30,15,8,.75)', 3);
  }
  function drawScene(now) {
    const h = sceneH(), land = E.landOf(g), whole = Math.max(L1.scene, L0.scene); cx.save(); cx.beginPath(); cx.roundRect(0, 0, W, h, 14); cx.clip(); put(scenery(land, whole), 0, h - whole);
    const y = groundY(h), z = Math.max(30, charH(h)), sx = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0; cx.translate(sx, 0);
    const [px] = spot('P'), [ex] = spot('E'), F = E.FOES[g.foe], bz = Math.round(z * (F[8] === 'b' ? (vt > 0.5 ? 1 : 1.12) : F[8] === 'e' ? 1.02 : 0.88));
    const big = b && b.eu.find((u) => u.big && u.p > 0.78), dead = b && b.done;
    cx.fillStyle = 'rgba(30,20,20,.22)'; for (const q of [px, ex]) { cx.beginPath(); cx.ellipse(q, y + 2, z * 0.42, z * 0.09, 0, 0, TAU); cx.fill(); }
    const bob = b && !dead ? Math.sin(now / 210) * 2 : 0, hs = heroS(g.hero, Math.round(z)), fs = foeS(g.foe, bz);
    cx.save(); cx.translate(px + leap * 16 - hitP * 9, y - Math.abs(bob)); if (dead && !b.win) { cx.rotate(-0.5); cx.globalAlpha = 0.75; } put(hs, -hs.w / 2, -hs.h * 0.947); cx.restore();
    const hop = big ? 1 + 0.07 * pulse() : 1; cx.save(); cx.translate(ex + hitE * 11 + (big ? (Math.random() - 0.5) * 2.4 : 0), y + bob * 0.8); if (dead && b.win) { const k = Math.min(1, (now - endAt) / 500); cx.globalAlpha = 1 - k; cx.scale(1 + k * 0.3, 1 - k * 0.7); } cx.scale(hop, hop); put(fs, -fs.w / 2, -fs.h * 0.955); cx.restore();
    if (wave > 0) { const p = 1 - wave, up = Math.sin(p * Math.PI) * z * 0.62; for (const [c, d, k] of [['rgba(120,205,235,.75)', 0, 1], ['rgba(70,165,215,.7)', 14, -1]]) { cx.fillStyle = c; cx.beginPath(); cx.moveTo(-10, h); for (let x = -10; x <= W + 12; x += 12) cx.lineTo(x, y + 14 + d - up + Math.sin(x / 26 + p * 9 * k) * 6); cx.lineTo(W + 12, h); cx.fill(); } }
    if (vt > 0.6 && b) {
      cx.globalAlpha = Math.min(1, (vt - 0.6) * 3); const w = W / 2 - 14; hpBar(8, 6, w, b.P, showP, '#58c468', E.HEROES[g.hero].n); hpBar(W / 2 + 6, 6, w, b.E, showE, '#ee5a5a', b.f.name); chips(b.P, 9, 43, w); chips(b.E, W / 2 + 7, 43, w);
      // げんき・まりょく
      const by = h - 27; put(markS('sta', 18), 7, by); rr(28, by + 3, W * 0.25, 12, 6, 'rgba(30,18,10,.75)'); rr(30, by + 5, Math.max(4, (W * 0.25 - 4) * b.P.st / b.P.sm), 8, 4, '#ffd23f'); if (b.P.mana > 0 || b.units.some((u) => u.mp)) { put(markS('mana', 18), 34 + W * 0.25, by); text(b.P.mana, 55 + W * 0.25, by + 10, 14, '#fff', 'left', 'rgba(30,15,8,.8)', 3.5); }
      // 敵の技
      const n = b.eu.length, cw = W * 0.24, x0 = W - 8 - cw * 2 - 4; b.eu.forEach((u, i) => { const c = n === 1 ? 1 : i % 2, a = x0 + c * (cw + 4), d = h - 25 - (Math.ceil(n / 2) - 1 - Math.floor(i / 2)) * 24, hot = u.big && u.p > 0.78; rr(a, d, cw, 20, 7, 'rgba(30,18,10,.72)'); rr(a + 1.5, d + 1.5, Math.max(3, (cw - 3) * Math.min(1, u.p)), 17, 6, u.stop > 0 ? '#7a7f90' : u.big ? (hot && pulse() > 0.5 ? '#ff8a5a' : '#c8402f') : '#a8743a'); let zz = 11.5; cx.font = `800 ${zz}px ${FONT}`; const tw = cx.measureText(u.n).width; if (tw > cw - 6) zz *= (cw - 6) / tw; text(u.n, a + cw / 2, d + 10.5, zz, '#fff', 'center', 'rgba(30,15,8,.6)', 2.5); });
      if (big) { const t = `${big.n}！`; cx.font = `800 15px ${FONT}`; const tw = cx.measureText(t).width + 22, ty = Math.max(66, y - bz * 1.25); rr(Math.min(W - tw - 6, ex - tw / 2), ty - 13, tw, 26, 13, '#d8321f', '#fff', 2.5); text(t, Math.min(W - tw - 6, ex - tw / 2) + tw / 2, ty + 1, 15, '#fff', 'center'); }
      cx.globalAlpha = 1;
    } else if (vt < 0.4) {
      const nm = F[0], tag = F[8] === 'b' ? 'ボス' : F[8] === 'e' ? 'つよい敵' : 'つぎの相手'; cx.font = `800 14px ${FONT}`; const tw = Math.max(cx.measureText(nm).width, 78) + 18, x = W * 0.5 - tw / 2 - 2; rr(x, h / 2 - 25, tw, 50, 12, 'rgba(40,24,14,.72)'); text(tag, x + tw / 2, h / 2 - 13, 11, F[8] === 'n' ? '#ffe9a8' : '#ffb0a0', 'center'); text(nm, x + tw / 2, h / 2 + 2, 14, '#fff', 'center'); text('さわって調べる', x + tw / 2, h / 2 + 17, 10.5, '#e8d4bc', 'center');
      put(markS('heal', 17), 7, 6); text(g.hp, 27, 15.5, 14, '#fff', 'left', 'rgba(30,15,8,.8)', 3.5); g.charms.slice(0, Math.floor((W * 0.4) / 21)).forEach((k, i) => put(stamp('c' + k, 22, 22, (q) => A.charm(q, k, 0, 0, 22)), 5 + i * 20, h - 25));
    }
    cx.restore();
  }

  // ---------- 飛ぶ物・数字 ----------
  let shots = [], floats = [], parts = [], acc = 0, endAt = 0;
  const COL = { poison: '#d9a8ff', burn: '#ffb36a', thorns: '#b8f09a', tired: '#d0d0e0' };
  function float(who, t, col, z, mk, delay) { if (floats.length > 26) floats.shift(); const [x, y] = spot(who), n = floats.filter((f) => f.who === who && f.t < 0.28).length; floats.push({ who, x: x + (n % 2 ? 1 : -1) * Math.min(3, Math.ceil(n / 2)) * 25 + (Math.random() - 0.5) * 8, y: y - charH(sceneH()) * (0.6 + 0.2 * (n % 4)), s: String(t), col, z, mk, t: -(delay || 0) }); }
  function burst(x, y, n, cols) { for (let i = 0; i < n && parts.length < 70; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, t: 0, l: 0.5 + Math.random() * 0.4, r: 2 + Math.random() * 3, c: cols[i % cols.length] }); } }
  const SHOT = ['dmg', 'poison', 'burn', 'cold', 'block', 'heal', 'mana', 'sta', 'power', 'regen', 'thorns', 'stop'];
  function play(evs) {
    const now = performance.now();
    for (const e of evs) {
      if (e.k === 'fire') { const u = e.u; if (u.foe) { hitE = -1; continue; } popAt[u.it.u] = now; const ops = u.fx.length ? u.fx : u.start.length ? u.start : u.on ? u.on[1] : u.half, op = ops[0]; if (op && shots.length < 24) { const [x, y] = mid(u.it), foe = ['dmg', 'crack', 'poison', 'burn', 'cold', 'stop'].includes(op[0]), [tx, ty] = spot(foe ? 'E' : 'P'); shots.push({ x, y, tx, ty: ty - charH(sceneH()) * 0.45, t: 0, id: op[0] === 'dmg' ? u.id : null, s: u.it.s, mk: SHOT.includes(op[0]) ? op[0] : 'dmg' }); if (u.wp) leap = 1; } }
      else if (e.k === 'dmg') { const P = e.to === 'P', d = e.u && !e.u.foe ? 0.18 : 0; if (e.n > 0) float(e.to, e.n, e.kind ? COL[e.kind] : e.crit ? '#ffe04a' : P ? '#ff9a8a' : '#fff', e.crit ? 27 : e.kind ? 16 : 21, null, d); else if (e.bl) float(e.to, e.bl, '#a8d4ff', 15, 'block', d); if (!e.kind) { if (P) { hitP = 1; snd(e.n > 0 ? 'ouch' : 'guard'); if (e.n > b.P.max * 0.12) shake = 1; } else { hitE = 1; snd(e.crit ? 'crit' : e.n > 0 ? 'hit' : 'guard', Math.min(200, e.n * 4)); if (e.crit) shake = Math.max(shake, 0.6); } } }
      else if (e.k === 'heal') { if (e.n >= 1) { if (floats.filter((f) => f.who === e.to).length < 7) float(e.to, '+' + e.n, '#9af0a0', 15); if (e.to === 'P') snd('heal'); } } else if (e.k === 'st') { if (e.s !== 'sta' && floats.filter((f) => f.who === e.to).length < 5) float(e.to, '+' + e.n, '#fff', 13.5, e.s, 0.1); }
      else if (e.k === 'wave') { snd('guard'); wave = 1; if (!save.told.wave) { save.told.wave = 1; toast('波で「よろい」が半分になりました'); } } else if (e.k === 'dodge') float(e.to, 'よけた', '#cfeaff', 16); else if (e.k === 'stop') { if (e.u.foe) float('E', '止まった', '#d8dcf0', 14); else popAt[e.u.it.u] = now; }
      else if (e.k === 'half') toast(`${b.f.name}が 本気を出しました`); else if (e.k === 'revive') toast('あきらめない心で 立ち上がりました'); else if (e.k === 'tired') toast('長い戦いで、おたがいに体力がへっていきます');
    }
    evs.length = 0;
  }
  function drawFx() {
    for (const s of shots) { const p = s.t / 0.2, q = p * p, x = s.x + (s.tx - s.x) * q, y = s.y + (s.ty - s.y) * q - Math.sin(p * Math.PI) * 26; if (s.id) { const [a, d] = E.size(s.id, 0), c = Math.round(Math.min(26, 58 / Math.max(a, d))), im = stamp(`p${s.id}|${c}`, a * c, d * c, (k) => A.item(k, s.id, 0, 1, c, false)); cx.save(); cx.translate(x, y); cx.rotate(p * 5); put(im, -im.w / 2, -im.h / 2); cx.restore(); } else put(markS(s.mk, 22), x - 11, y - 11); }
    for (const p of parts) { cx.globalAlpha = Math.max(0, 1 - p.t / p.l); cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, TAU); cx.fill(); } cx.globalAlpha = 1;
    for (const f of floats) { if (f.t < 0) continue; const p = f.t / 0.85, k = p < 0.12 ? 0.6 + p * 4 : 1; cx.globalAlpha = Math.min(1, (1 - p) * 3); const y = f.y - 32 * (1 - (1 - p) * (1 - p)), z = f.z * k; if (f.mk) { const m = Math.round(f.z * 1.15); put(markS(f.mk, m), f.x - m - 1, y - m / 2); text(f.s, f.x + 1, y + 1, z, f.col, 'left', 'rgba(40,16,8,.85)', 4); } else text(f.s, f.x, y, z, f.col, 'center', 'rgba(40,16,8,.85)', 4.5); } cx.globalAlpha = 1;
  }

  // ---------- 指でつかんでいる品 ----------
  let drag = null, sel = null;
  function target() {   // いま置こうとしている場所。すこしずれていても、近くの置ける所に合わせる
    const d = drag; d.full = false; const it = { id: d.id, r: d.r }, X = (d.px - d.gx - bagX) / cs, Y = (d.py - d.gy - bagY()) / cs; let best = null;
    for (let y = Math.floor(Y) - 1; y <= Math.ceil(Y) + 1; y++) for (let x = Math.floor(X) - 1; x <= Math.ceil(X) + 1; x++) { const k = Math.hypot(x - X, y - Y); if (k > 1.15) continue; const q = E.blockers(g, d.it || it, x, y); if (!q) continue; if (!E.fits(g, d.it, q.length)) { d.full = true; continue; } const c = k + (q.length ? 0.32 : 0); if (!best || c < best.c) best = { x, y, c, swap: q.length }; }
    return best;
  }
  function drawDrag() {
    if (!drag || !drag.far) return; const im = itemS(drag.id, drag.r, drag.s, cs), t = target(), Y = bagY();
    if (t) for (const [a, c] of E.shape(drag.id, drag.r)) rr(bagX + (t.x + a) * cs + 2, Y + (t.y + c) * cs + 2, cs - 4, cs - 4, 7, t.swap ? 'rgba(255,190,60,.6)' : 'rgba(120,230,120,.62)', '#fff', 2);
    cx.globalAlpha = 0.93; put(im, drag.px - drag.gx, drag.py - drag.gy); cx.globalAlpha = 1;
    // いま指を離すとつながる品へ、線を引く
    let msg = ''; const low = drag.py - (drag.touch ? 20 : 0) >= L0.bench - 6;
    if (t && !low) {
      const p = { id: drag.id, s: drag.s, r: drag.r, x: t.x, y: t.y }, n = E.trial(g, drag.it, p, t.x, t.y), [x0, y0] = mid(p), mq = n.mix.map((m) => m.q);
      for (const [k, l] of [['help', n.help.filter((q) => !mq.includes(q))], ['mix', mq]]) for (const q of l) { const [x1, y1] = mid(q), [x, y] = joint(p, q); for (const [c, w] of [['#fff', 9], [GLOW[k], 5]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); } badge(k, x, y, cs * 0.58); }
      if (n.mix.length) { const m = n.mix[0].to; msg = `合体できます：${I[m.id].n}${m.s > 1 ? ' ' + '★'.repeat(m.s) : ''}`; } else if (n.help.length) msg = 'ここに置くと、強くなります';
    }
    if (!msg && (save.told.glow || 0) < 6 && g.bag.some(match)) msg = '光った品の近くに置くと、合体や強化ができます';
    if (msg) { cx.font = `800 13.5px ${FONT}`; const w = cx.measureText(msg).width + 26, y = L0.bag - 18; rr(W / 2 - w / 2, y - 14, w, 28, 14, '#4a2f1c', '#ffd97a', 2.5); text(msg, W / 2, y + 1, 13.5, '#fff', 'center'); }
  }
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function find(x, y) {
    const by = bagY(), a = Math.floor((x - bagX) / cs), c = Math.floor((y - by) / cs), [vx, nx, ny] = view();   // 見えているマスだけを調べる（すぐ下は、荷物おき場）
    if (a >= vx && a < vx + nx && c >= 0 && c < ny) { for (const it of g.bag) if (E.cells(it).some((q) => q[0] === a && q[1] === c)) return { it, zone: 'bag' }; return { cell: [a, c] }; }
    if (y >= L0.bench && y < L0.bench + L0.benchH + 2) { const i = Math.floor((x - 6) / ((W - 12) / slots())); return g.bench[i] ? { it: g.bench[i], zone: 'bench' } : {}; }
    if (y >= L0.shop) for (let i = 0; i < g.shop.length; i++) { const [u, v, w, h] = slot(i); if (x >= u && x <= u + w && y >= v && y <= v + h && !g.shop[i].sold) return { shop: i }; }
    if (y < sceneH()) return { scene: 1 }; return {};
  }
  const canPlay = () => g && !b && g.phase === 'shop' && sheet.hidden;
  cv.addEventListener('pointerdown', (e) => {
    if (b && b.done) return; if (!canPlay() || drag) return; went = true; holdBack(); const [x, y] = at(e), f = find(x, y); drag = { pid: e.pointerId, x0: x, y0: y, px: x, py: y, f, far: false, touch: e.pointerType === 'touch' }; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.pid !== e.pointerId) return; const [x, y] = at(e); drag.px = x; drag.py = y;
    if (!drag.far && Math.hypot(x - drag.x0, y - drag.y0) > 9) {
      const f = drag.f; if (!f.it && f.shop === undefined) { drag.far = false; return; } drag.far = true; rubbing = false; unselect(); snd('lift'); const o = f.it || g.shop[f.shop]; drag.id = o.id; drag.r = o.r || 0; drag.s = o.s || 1; drag.it = f.it || null; drag.shop = f.shop; const [w, h] = E.size(o.id, drag.r);
      if (f.zone === 'bag') { drag.gx = drag.x0 - (bagX + o.x * cs); drag.gy = drag.y0 - (bagY() + o.y * cs); } else { drag.gx = w * cs / 2; drag.gy = h * cs / 2; } if (drag.touch) drag.gy += Math.min(46, cs * 0.9);   // 指でかくれないよう、少し上に出す
    }
  });
  function up(e) {
    if (!drag || drag.pid !== e.pointerId) return; const d = drag; if (!d.far) { drag = null; if (e.type === 'pointerup' && Math.hypot(d.px - d.x0, d.py - d.y0) < 14) tap(d); return; }
    if (e.type !== 'pointerup') { drag = null; return; } if (g.bag.some(match)) save.told.glow = (save.told.glow || 0) + 1; const t = target(), item = d.it, cy = d.py - (d.touch ? 20 : 0); drag = null; let ok = false;
    const low = cy > L0.bench + L0.benchH, onBench = cy >= L0.bench - 6 && !low;
    if (item && low) { sellIt(item); return; }
    if (item) ok = t && !onBench ? E.place(g, item, t.x, t.y) : onBench ? E.toBench(g, item) : false;
    else { const o = g.shop[d.shop]; if (low) return; if (g.coin < E.price(g, o.id)) { snd('no'); toast('コインが足りません'); return; } const it = t && !onBench ? E.buy(g, d.shop, t.x, t.y) : onBench ? E.buy(g, d.shop, 'bench') : null; if (it) { bought(it); ok = true; } }
    if (ok) { snd('put'); after(); } else { snd('no'); if (onBench) toast('荷物おき場は、いっぱいです'); else if (d.full) toast('入れかえる品を出す場所がありません。荷物おき場を空けてください'); }
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function bought(it) { save.seen[it.id] = 1; snd('coin'); if (!save.told.buy) save.told.buy = 1; const [x, y] = g.bag.includes(it) ? mid(it) : [W / 2, L0.bench]; burst(x, y, 9, ['#ffe04a', '#fff', '#ffb36a']); }
  function sellIt(it) { const n = E.sell(g, it); snd('coin'); toast(`${n}コインで売りました`); unselect(); after(); }
  function after() { hud(); bars(); persist(); drawnAt = 0; }
  function tap(d) {
    const f = d.f; if (!g || b) return;
    if (g.pol > 0 && !sel) { const [x, y, w, h] = pill(); if (d.x0 >= x && d.x0 <= x + w && d.y0 >= y - 4 && d.y0 <= y + h + 4) { rubbing = !rubbing; snd('lift'); drawnAt = 0; return; } }
    if (rubbing) {
      const x = Math.floor((d.x0 - bagX) / cs), y = Math.floor((d.y0 - bagY()) / cs); if (E.polish(g, x, y)) { snd('mix'); burst(bagX + (x + 0.5) * cs, bagY() + (y + 0.5) * cs, 12, ['#ffe04a', '#fff', '#ffc400']); if (g.pol <= 0) { rubbing = false; toast('みがきおわりました'); } after(); } else if (E.open(g, x, y)) { snd('no'); toast('このマスは、もういちばん光っています'); } else { rubbing = false; drawnAt = 0; }
      return;
    }
    const mx = bagInfo().mx.find(([a, q]) => { const [x, y] = joint(a, q); return Math.hypot(x - d.x0, y - d.y0) < Math.max(17, cs * 0.34); });
    if (mx) { select({ it: mx[0] }); return; } if (f.it) { sel && sel.it === f.it ? unselect() : select({ it: f.it }); return; } if (f.shop !== undefined) { sel && sel.shop === f.shop ? unselect() : select({ shop: f.shop }); return; }
    if (f.cell && E.canOpen(g, ...f.cell)) { const big = g.big; E.openCell(g, ...f.cell); snd('open'); if (g.big && !big) { snd('win'); layout(); toast('かばんが大きくなりました！'); after(); return; } burst(bagX + (f.cell[0] + 0.5) * cs, bagY() + (f.cell[1] + 0.5) * cs, 8, ['#ffd97a', '#fff']); after(); return; }
    if (sel) { unselect(); return; } if (f.scene) showFoe();
  }

  // ---------- 品物の説明 ----------
  const WORDS = { block: ['よろい', '攻撃を、その数だけ防ぎます'], poison: ['どく', '1秒ごとに、その数だけダメージ。よろいを通りぬけ、へりません'], burn: ['もえる', '1秒ごとに、その数だけダメージ。少しずつへります'], cold: ['こおり', '1つにつき、品や技が3%おそくなります（50%まで）'], thorns: ['とげ', '武器や技が当たるたびに、相手にその数だけダメージ'], power: ['ちから', '武器のダメージが、その数だけふえます（武器でないものは半分）'], regen: ['いやし', '1秒ごとに、その数だけ回復します'], mana: ['まりょく', '魔法を使うために、ためておく力です'], sta: ['げんき', '武器を使うと、へります。時間と食べ物で回復します'], stop: ['止める', '止まっている間は、次の動きの準備が進みません'] };
  const wordsOf = (d) => { const s = new Set(); for (const k of ['fx', 'start', 'half']) for (const [q] of d[k] || []) s.add(q); if (d.on) for (const [q] of d.on[1]) s.add(q); if (d.aura && d.aura.m.add) s.add(d.aura.m.add[0]); if (d.st) s.add('sta'); return [...s].filter((k) => WORDS[k]); };
  const recipes = (id) => E.MIX.filter((k) => I[k].mix.includes(id)).map((k) => { const [p, q] = I[k].mix; return `${I[p === id ? q : p].n}→${I[k].n}`; });
  const tagHtml = (id) => `<div class="tags">${I[id].t.map((t) => `<span>${E.TAGS[t]}</span>`).join('')}</div>`;
  function select(s) { sel = s; snd('lift'); save.told.tap = 1; showPanel(); drawnAt = 0; }
  function unselect() { if (!sel) return; sel = null; panel.hidden = true; drawnAt = 0; }
  function showPanel() {
    const it = sel.it, o = it || g.shop[sel.shop], d = I[o.id], inBag = it && g.bag.includes(it), u = inBag ? E.unit(g, it) : null, wd = wordsOf(d), rc = recipes(o.id), mx = inBag ? E.mixes(g, it) : [], p = it ? 0 : E.price(g, o.id);
    panel.innerHTML = `<div class="top"><span data-i="item:${o.id}:${o.s || 1}:58"></span><div><h3>${d.n} <em>${'★'.repeat(o.s > 1 ? o.s : 0)}</em></h3>${tagHtml(o.id)}</div><button type="button" class="x" data-p="close" aria-label="とじる">✕</button></div>
      <ul class="desc">${E.describe(o.id, o.s || 1, u).map((t) => `<li>${t}</li>`).join('')}${u && u.m.shine ? `<li><b>みがいたマス：効きめ+${u.m.shine * 10}%</b></li>` : ''}</ul>${rc.length ? `<p class="words"><b>となりに置くと合体：</b>${rc.join('、')}</p>` : ''}<p class="words">${wd.map((k) => `<b>${WORDS[k][0]}</b>…${WORDS[k][1]}`).join('<br>')}</p>
      <div class="btns">${mx.map((m, i) => `<button type="button" class="mix" data-p="mix" data-n="${i}"><span data-i="item:${m.to.id}:${m.to.s}:32"></span>合体して「${I[m.to.id].n}${m.to.s > 1 ? ' ' + '★'.repeat(m.to.s) : ''}」にする</button>`).join('')}${it ? `<button type="button" data-p="turn">回す</button>${inBag ? '<button type="button" data-p="out">外に出す</button>' : '<button type="button" data-p="in">かばんへ</button>'}<button type="button" data-p="sell">売る +${E.sellPrice(g, it)}</button>` : `<button type="button" data-p="turn">回す</button><button type="button" data-p="lock">${o.lock ? 'とりおきをやめる' : 'とりおき'}</button><button type="button" class="main" data-p="buy" ${g.coin < p ? 'disabled' : ''}>買う ${p}コイン</button>`}</div>`;
    fill(panel); panel.hidden = false; panel.scrollTop = 0;
  }
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv && !e.target.closest('button:disabled')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  panel.addEventListener('click', (e) => {
    const q = e.target.closest('[data-p]'); if (!q || !sel) return; const a = q.dataset.p, it = sel.it;
    if (a === 'close') unselect(); else if (a === 'sell') sellIt(it);
    else if (a === 'turn') { if (it) { if (!E.turn(g, it)) { snd('no'); toast('回す場所がありません'); return; } if (g.bench.includes(it)) toast('入らないので、荷物おき場に出しました'); } else g.shop[sel.shop].r = ((g.shop[sel.shop].r || 0) + 1) % 4; snd('turn'); after(); showPanel(); }
    else if (a === 'out') { if (E.toBench(g, it)) { snd('put'); unselect(); after(); } else { snd('no'); toast('荷物おき場は、いっぱいです'); } }
    else if (a === 'in') { const p = E.findSpot(g, it, true); if (p) { it.r = p.r; E.place(g, it, p.x, p.y); snd('put'); after(); showPanel(); } else { snd('no'); toast('入る場所がありません'); } }
    else if (a === 'lock') { const o = g.shop[sel.shop]; o.lock = o.lock ? 0 : 1; snd('put'); if (o.lock) toast('引き直しても、次の日も残ります'); after(); unselect(); }
    else if (a === 'buy') { const n = E.buy(g, sel.shop); if (n) { bought(n); sel = null; panel.hidden = true; after(); if (g.bench.includes(n)) toast('かばんに入らないので、荷物おき場に置きました'); } else { snd('no'); toast('入る場所がありません'); } }
    else if (a === 'mix') { const m = E.mixes(g, it)[+q.dataset.n]; if (!m) return; const n = E.fuse(g, it, m.q); if (!n) return; save.seen[n.id] = 1; const nw = I[n.id].mix && !save.mixed[n.id]; if (nw) save.mixed[n.id] = 1; snd('mix'); const [x, y] = g.bag.includes(n) ? mid(n) : [W / 2, L0.bench]; burst(x, y, 24, ['#ff8fb8', '#ffe04a', '#fff']); popAt[n.u] = performance.now(); toast(nw ? `新しい合体！「${I[n.id].n}」` : `「${I[n.id].n}${n.s > 1 ? ' ' + '★'.repeat(n.s) : ''}」になりました`); sel = null; panel.hidden = true; after(); }
  });

  // ---------- 上と下の表示 ----------
  function hud() {
    if (!g) return; $('land').textContent = E.LANDS[E.landOf(g)].n; $('day').textContent = `${g.day}日目${g.day <= E.LAST ? ` / ${E.LAST}` : ''}`; $('coin').textContent = g.coin; $('hearts').innerHTML = '♥'.repeat(g.hearts) + `<i>${'♥'.repeat(Math.max(0, E.HEARTS - g.hearts))}</i>`; $('hearts').setAttribute('aria-label', `のこり${g.hearts}`);
  }
  let barK = '';
  function bars() {
    const k = b ? 'b' + save.speed + g.hero : 's' + E.rerollCost(g) + (g.coin < E.rerollCost(g) ? 'x' : ''); if (k === barK) return; barK = k;
    bar.innerHTML = b ? `<button type="button" data-b="speed">はやさ<small>${['', 'ふつう', '2ばい', '3ばい'][save.speed]}</small></button><button type="button" class="sp" data-b="sp"><i></i><span>${E.HEROES[g.hero].sp}</span></button><button type="button" data-b="skip">とばす</button>` : `<button type="button" data-b="roll" ${g.coin < E.rerollCost(g) ? 'disabled' : ''}>引き直す<small>${E.rerollCost(g) ? '1コイン' : '無料'}</small></button><button type="button" class="main" data-b="go">たたかう！</button>`;
  }
  bar.addEventListener('click', (e) => {
    const q = e.target.closest('[data-b]'); if (!q || !sheet.hidden || !g) return; const a = q.dataset.b; went = true;
    if (a === 'speed') { save.speed = (save.speed % 3) + 1; bars(); persist(); } else if (a === 'sp') useSp(); else if (a === 'skip') { if (!b || b.done) return; let n = 0; while (!b.done && n++ < 2000) { E.step(b); if (b.sp >= 1) E.special(b); } b.ev.length = 0; shots = []; floats = []; finish(); }
    else if (a === 'roll') { if (!canPlay()) return; unselect(); if (E.reroll(g)) { snd('roll'); barK = ''; after(); } else { snd('no'); toast('コインが足りません'); } } else if (a === 'go') fight();
  });
  function useSp() { if (!b || b.done || b.sp < 1) return; E.special(b); snd('sp'); const [x, y] = spot('P'); burst(x, y - 40, 24, ['#ffe04a', '#fff', '#ff9a5a']); toast(`${E.HEROES[g.hero].sp}！`); play(b.ev); if (b.done) finish(); }

  // ---------- 戦い ----------
  function fight() {
    if (!canPlay()) return; unselect(); rubbing = false; if (!g.bag.length) { toast('かばんに品を入れましょう'); return; }
    if (g.pol > 0 && !save.told.pol) { save.told.pol = 1; toast('「マスをみがく」で、上の品を強くできます'); snd('no'); return; }
    if (g.cells > 0 && !save.told.cell) { save.told.cell = 1; toast('「＋」のマスをさわると、かばんを広げられます'); snd('no'); return; }
    const inUse = g.bag.some((i) => { const d = I[i.id]; return d.fx && d.fx.some((q) => ['dmg', 'poison', 'burn'].includes(q[0])); }); if (!inUse && !g.warn) { g.warn = 1; toast('攻撃する品が、かばんにありません。もう一度押すと戦います'); return; }
    g.warn = 0; persist(); b = E.battle(g); acc = -0.75; showP = showE = 1; floats = []; shots = []; popAt = {}; warned = null; barK = ''; bars(); snd('sp'); save.foes[g.foe] = 1; if (!save.told.sp) { save.told.sp = 1; toast('戦いは自動で進みます。下の「とっておき」がたまったら、押してください'); } else if (E.LANDS[b.land].rule && g.day % 4 === 1) toast(E.LANDS[b.land].d);
  }
  function finish() { if (endAt) return; $('toast').classList.remove('on'); endAt = performance.now(); snd(b.win ? 'win' : 'lose'); if (b.win) { const [x, y] = spot('E'); burst(x, y - 40, 34, ['#ffe04a', '#fff', '#ff9a5a', '#8fe0a0']); } const bb = b; setTimeout(() => { if (b === bb) done(); }, 950); }
  function sumHtml(q) {
    const NM = { poison: 'どく', burn: 'もえる', thorns: 'とげ', regen: 'いやし', special: E.HEROES[g.hero].sp, vamp: '吸いとる指輪', moon: '月のしずく' }, rows = Object.entries(q.sum).map(([k, s]) => ({ k, ...s, v: s.dmg + s.heal + s.block })).filter((s) => s.v > 0).sort((a, c) => c.v - a.v).slice(0, 6), top = rows.length ? rows[0].v : 1;
    return `<h3>活躍した品</h3><ul class="sum">${rows.map((s) => `<li>${s.id && I[s.id] ? `<span data-i="item:${s.id}:1:30"></span>` : `<span data-i="mark:${['poison', 'burn', 'thorns', 'regen'].includes(s.k) ? s.k : 'power'}:28"></span>`}<div>${s.id && I[s.id] ? I[s.id].n : NM[s.k] || s.k}<div class="g"><i style="width:${Math.round(s.v / top * 100)}%"></i></div></div><b>${[s.dmg ? `攻撃${s.dmg}` : '', s.block ? `防御${s.block}` : '', s.heal ? `回復${s.heal}` : ''].filter(Boolean).join(' ')}</b></li>`).join('')}</ul>`;
  }
  function done() {
    const q = b, foe = g.foe, day = g.day, o = E.settle(g, q); b = null; endAt = 0; barK = ''; floats = []; shots = []; if (o.win) { save.stats.wins++; save.stats.best = Math.max(save.stats.best, day); } for (const h of o.hatch) { save.seen[h.id] = 1; } if (o.clear) { save.stats.clears++; save.clear[g.hero] = Math.max(save.clear[g.hero] || 0, g.hard); g.ask = 1; }
    const fresh = Object.entries(E.HEROES).filter(([, h]) => o.win && h.need === save.stats.wins); hud(); if (!g.shop || g.phase === 'shop') bars(); persist(); cloudNow();
    if (g.phase === 'over') { over(q, day, foe); return; }
    if (o.win) dialog(`<p><span class="new">${day}日目</span></p><h2>${E.FOES[foe][0]}に<br>勝ちました！</h2><div class="nums"><div>コイン<b>+${o.coin}</b></div><div>最大体力<b>+7</b></div>${o.cells ? `<div>かばん<b>+${o.cells}マス</b></div>` : ''}${o.pol ? `<div>みがく<b>+${o.pol}回</b></div>` : ''}${o.heart ? '<div>ハート<b>+1</b></div>' : ''}</div>${o.hatch.length ? '<p><b>なぞのたまごから、子りゅうが生まれました！</b></p>' : ''}${fresh.map(([k, h]) => `<p><span class="new">新しい主人公</span><br><span data-i="hero:${k}:70"></span><br><b>${h.n}</b>をえらべるようになりました</p>`).join('')}${sumHtml(q)}<div class="btns"><button type="button" class="main" data-a="next">つぎへ</button></div>`, { next: flow });
    else dialog(`<p><span class="new">${day}日目</span></p><h2>負けてしまいました</h2><p>のこりのハートは ${g.hearts}つです。<br>${o.coin}コインをもらい、お店の品も新しくなりました。<br>並べ方を変えて、同じ相手にもう一度いどめます。</p><p class="sub">${E.FOES[foe][7]}</p>${sumHtml(q)}<div class="btns"><button type="button" class="main" data-a="next">立てなおす</button><button type="button" data-a="foe">相手をしらべる</button></div>`, { next: flow, foe: () => showFoe(flow) });
  }
  function over(q, day, foe) {
    const h = g.hero, best = save.stats.best; const items = g.bag.slice(0, 40).map((i) => `<div><span data-i="item:${i.id}:${i.s}:40"></span></div>`).join(''), old = g; save.stats.runs++; g = null; save.game = null; persist(); cloudNow(); g = old;
    dialog(`<p><span class="new">旅のおわり</span></p><h2>${day}日目まで<br>進みました</h2><p>${E.FOES[foe][0]}に力つきました。<br>いちばん遠くまで勝てたのは ${best}日目です。</p><p class="sub">${E.FOES[foe][7]}</p>${sumHtml(q)}<h3>さいごのかばん</h3><div class="grid">${items}</div><div class="btns"><button type="button" class="main" data-a="again">もう一度、旅に出る</button><button type="button" data-a="menu">メニュー</button></div>`, { again: () => { g = null; showHeroes(); }, menu: () => { g = null; showMenu(true); } });
  }
  // いまの旅の続きに合った画面を出す
  function flow() {
    if (!g) { showMenu(true); return; } hud(); bars();
    if (g.ask) { showClear(); return; } if (g.offer) { showOffer(); return; } if (g.phase === 'road') { if (!g.roads) E.makeRoads(g); showRoads(); return; } if (g.ev) { showEvent(); return; } close();
  }
  function showClear() {
    const nh = g.hard + 1; dialog(`<div class="title"><span data-i="hero:${g.hero}:92"></span></div><p><span class="new">旅の目的をはたしました</span></p><h2>よふけの王を<br>たおしました！</h2><p>${E.HEROES[g.hero].n}、むずかしさ${g.hard}でのクリアです。<br>つぎの旅で<b>むずかしさ${nh}</b>をえらべます。</p><p class="sub">このまま、どこまで行けるか試すこともできます。敵は、日ごとに強くなりつづけます。</p><div class="btns"><button type="button" class="main" data-a="go">さらに先へ進む</button><button type="button" data-a="end">ここで旅をおえる</button></div>`,
      { go: () => { g.ask = 0; persist(); flow(); }, end: () => { save.stats.runs++; save.hard = nh; g = null; persist(); cloudNow(); showHeroes(); } });
  }
  function showOffer() { dialog(`<h2>おまもりを<br>1つえらびましょう</h2><p class="sub">旅がおわるまで、ずっと効きつづけます</p><div class="picks">${g.offer.map((k) => `<button type="button" data-a="pick" data-k="${k}"><span data-i="charm:${k}:52"></span><div><b>${E.C[k][0]}</b><small>${E.C[k][1]}</small></div></button>`).join('')}</div>`, { pick: (q) => { E.charm(g, q.dataset.k); snd('mix'); persist(); flow(); } }); }
  function showRoads() {
    const land = E.landOf(g), L = E.LANDS[land], first = (g.day - 1) % 4 === 0, boss = E.isBoss(g.day), left = 4 - ((g.day - 1) % 4);
    dialog(`<p><span class="new">${first ? '新しい土地' : `${g.day}日目`}</span></p><h2>${first ? L.n : boss ? 'ボスとの戦いです' : '道をえらびましょう'}</h2><p class="sub">${first || L.rule ? L.d + '<br>' : ''}${boss ? '' : `ボスまで、あと${left - 1}日`}</p><div class="roads">${g.roads.map((r, i) => { const f = E.FOES[r.foe], v = E.ROADS[r.ev]; return `<button type="button" data-a="go" data-n="${i}" class="${f[8] === 'n' ? '' : 'strong'}"><span data-i="foe:${r.foe}:${f[8] === 'b' ? 58 : 54}"></span><div><b>${f[0]}</b><small>${f[7]}</small></div><div class="ev"><b>${v[0]}</b>　${v[1]}</div></button>`; }).join('')}</div><div class="btns"><button type="button" data-a="bag">かばんの中を見る</button></div>`,
      { go: (q) => { const ev = E.choose(g, +q.dataset.n); snd('open'); persist(); if (g.ev) showEvent(); else { close(); hud(); barK = ''; bars(); toast({ spring: '最大体力が12ふえました', cloth: g.pol > 0 && !g.cells ? '広げきったので、かわりにマスを3回みがけます' : 'かばんを3マス広げられます', shine: 'マスを3回みがけます', master: 'お店に、合体できる品がならびました', camp: 'たき火で、しっかり休みました', purse: 'コインを9まいひろいました', market: 'きょうのお店は、すべて半額です', charm: '勝つと、おまもりが手に入ります' }[ev] || ''); } }, bag: () => showBag(showRoads) });
  }
  function showBag(back) { dialog(`<h2>かばんの中</h2><div class="grid">${[...g.bag, ...g.bench].map((i) => `<div><span data-i="item:${i.id}:${i.s}:44"></span>${I[i.id].n}</div>`).join('')}</div>${g.charms.length ? `<h3>おまもり</h3><div class="picks">${charmRows()}</div>` : ''}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back }); }
  const charmRows = () => g.charms.map((k) => `<div class="word" style="grid-template-columns:36px 1fr"><span data-i="charm:${k}:34"></span><span><b>${E.C[k][0]}</b>　${E.C[k][1]}</span></div>`).join('');
  function showEvent() {
    const v = g.ev; if (v.k === 'chest') { v.ids.forEach((k) => { save.seen[k] = 1; }); dialog(`<h2>たから箱を<br>見つけました</h2><p class="sub">1つだけもらえます</p><div class="picks">${v.ids.map((k) => `<button type="button" data-a="pick" data-k="${k}"><span data-i="item:${k}:1:54"></span><div><b>${I[k].n}</b><small>${E.describe(k, 1).join('。')}</small></div></button>`).join('')}</div><div class="btns"><button type="button" data-a="skip">もらわずに進む</button></div>`, { pick: (q) => { if (!E.gain(g, E.make(g, q.dataset.k))) { toast('入る場所がありません'); return; } g.ev = null; snd('coin'); after(); flow(); }, skip: () => { g.ev = null; persist(); flow(); } }); return; }
    const sm = v.k === 'smith', ls = [...g.bag, ...g.bench].filter((i) => i.id !== 'egg' && (sm ? i.s < 3 : I[i.id].r < 4)); if (!ls.length) { g.ev = null; persist(); flow(); return; }
    dialog(`<h2>${sm ? 'かじ屋さん' : 'こうかん屋さん'}</h2><p>${sm ? '強くする品を、1つえらびましょう' : '1つえらぶと、もっとめずらしい品にかわります。<br>何になるかは、おたのしみです'}</p><div class="grid">${ls.map((i) => `<button type="button" data-a="pick" data-u="${i.u}"><span data-i="item:${i.id}:${i.s}:46"></span>${I[i.id].n}</button>`).join('')}</div><div class="btns"><button type="button" data-a="skip">何もしないで進む</button></div>`,
      { pick: (q) => { const it = ls.find((i) => i.u === +q.dataset.u); if (sm) { E.smith(g, it); toast(`「${I[it.id].n} ${'★'.repeat(it.s)}」になりました`); } else { const n = E.trade(g, it); save.seen[n.id] = 1; toast(`「${I[n.id].n}」にかわりました`); } snd('mix'); after(); flow(); }, skip: () => { g.ev = null; persist(); flow(); } });
  }
  function showFoe(back) {
    const f = E.foeStats(g, g.foe), L = E.LANDS[E.landOf(g)]; dialog(`<div class="art"><span data-i="foe:${g.foe}:100"></span></div><h2>${f.name}</h2><p>体力 <b>${f.hp}</b>${f.dodge ? '　攻撃を25%よける' : ''}</p><p>${f.tip}</p><ul class="skills">${f.start.length ? `<li><b>はじめに</b>　${E.opText(f.start, 1)}</li>` : ''}${f.skills.map((s) => `<li class="${s.big ? 'big' : ''}"><b>${s.n}</b>${s.big ? '（大技）' : ''}　${s.cd}秒ごと<br>${E.opText(s.fx, 1)}</li>`).join('')}${f.half.length ? `<li><b>体力が半分になると</b>　${E.opText(f.half, 1)}</li>` : ''}</ul>${L.rule ? `<p class="sub"><b>${L.n}</b>　${L.d}</p>` : ''}<div class="btns"><button type="button" class="main" data-a="ok">もどる</button></div>`, { ok: typeof back === 'function' ? back : close });
  }

  // ---------- 画面の上に出す箱 ----------
  let acts = {};
  function fill(el) {
    for (const s of el.querySelectorAll('[data-i]')) { const [k, a, p, q] = s.dataset.i.split(':'), c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); let w, h, f; if (k === 'item') { const [m, n] = E.size(a, 0), z = +q, u = Math.min(z / m, z / n, z * 0.62); w = m * u; h = n * u; f = (x) => A.item(x, a, 0, +p, u); } else if (k === 'mark' || k === 'charm') { w = h = +p; f = (x) => (k === 'mark' ? A.mark : A.charm)(x, a, 0, 0, w); } else { const z = +p; w = z * (k === 'foe' ? 1.42 : 1.15); h = z * 1.36; f = (x) => (k === 'foe' ? A.foe : A.hero)(x, a, w / 2, h - z * 0.05, z * 0.92); }
      c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); c.style.cssText = `width:${w}px;height:${h}px`; const x = c.getContext('2d'); x.scale(d, d); f(x); s.replaceWith(c); }
  }
  function dialog(html, a) { unselect(); card.innerHTML = html; acts = a; fill(card); sheet.hidden = false; card.scrollTop = 0; drawnAt = 0; }
  function close() { sheet.hidden = true; acts = {}; touchedAt = performance.now(); drawnAt = 0; }
  card.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (q && acts[q.dataset.a]) acts[q.dataset.a](q); });
  let toastT = 0; function toast(t) { if (!t) return; const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1500 + t.length * 45); }

  // ---------- メニュー ----------
  function showMenu(first) {
    menuFirst = first; const on = !!g && g.phase !== 'over';
    dialog(`<div class="title">${['kuma', 'usa', 'kitsu'].map((k, i) => `<span data-i="hero:${k}:${i === 1 ? 88 : 72}"></span>`).join('')}</div><h2>かばんの勇者</h2><p class="sub">道具をかばんに詰めて、旅をしましょう</p>
      <div class="btns"><button type="button" class="main" data-a="play">${on ? `つづきから<small>${E.HEROES[g.hero].n}・${g.day}日目</small>` : '旅に出る'}</button>${on ? '<button type="button" data-a="again">はじめから</button>' : ''}
      <div class="two"><button type="button" data-a="help">あそびかた</button><button type="button" data-a="zukan">図鑑</button>${on ? '<button type="button" data-a="charms">おまもり</button><button type="button" data-a="rec">きろく</button>' : '<button type="button" data-a="rec">きろく</button>'}<button type="button" data-a="sound">音 ${save.sound ? 'あり' : 'なし'}</button></div>${accountBtn()}</div>`,
    { play: () => { if (on) { if (b) close(); else flow(); } else if (!save.stats.runs && !save.stats.wins) begin('usa', 1); else showHeroes(); }, again: () => dialog('<h2>はじめから？</h2><p>いまの旅は、ここでおわりになります。<br>図鑑ときろくは残ります。</p><div class="btns"><button type="button" class="main" data-a="ok">はじめから</button><button type="button" data-a="no">もどる</button></div>', { ok: showHeroes, no: () => showMenu(menuFirst) }),
      help: () => showHelp(() => showMenu(menuFirst)), zukan: () => showZukan('item'), rec: showRec, charms: () => dialog(`<h2>おまもり</h2>${g.charms.length ? charmRows() : '<p>まだ持っていません。<br>つよい敵やボスに勝つと、1つえらべます。</p>'}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) }), sound: () => { save.sound = !save.sound; persist(); showMenu(menuFirst); snd('coin'); }, account: () => accountAct() });
  }
  $('menuBtn').addEventListener('click', () => { if (endAt || !sheet.hidden) return; showMenu(false); });
  function showHeroes() {
    const max = Math.max(1, ...Object.values(save.clear).map((v) => v + 1)); save.hard = Math.min(save.hard || 1, max);
    dialog(`<h2>だれと旅をしますか？</h2><div class="picks">${Object.entries(E.HEROES).map(([k, h]) => { const ok = save.stats.wins >= h.need; return ok ? `<button type="button" data-a="pick" data-k="${k}"><span data-i="hero:${k}:62"></span><div><b>${h.n}</b>${save.clear[k] ? `　<small style="display:inline">クリア ${save.clear[k]}</small>` : ''}<small>${h.d}</small><small><b style="font-size:13.5px">${h.sp}</b>　${h.sd}</small></div></button>` : `<button type="button" disabled><div><b>？？？</b><small>あと${h.need - save.stats.wins}回 勝つと、えらべます</small></div></button>`; }).join('')}</div>${max > 1 ? `<h3>むずかしさ ${save.hard}</h3><div class="two"><button type="button" class="home" data-a="less" ${save.hard <= 1 ? 'disabled' : ''}>下げる</button><button type="button" class="home" data-a="more" ${save.hard >= max ? 'disabled' : ''}>上げる</button></div>` : ''}<div class="btns"><button type="button" data-a="back">もどる</button></div>`,
      { pick: (q) => begin(q.dataset.k, save.hard), less: () => { save.hard--; keep(showHeroes); }, more: () => { save.hard++; keep(showHeroes); }, back: () => showMenu(true) });
  }
  const keep = (f) => { const y = card.scrollTop; f(); card.scrollTop = y; };
  function begin(h, hard) { rubbing = false; g = E.newRun(h, hard); save.hero = h; b = null; endAt = 0; vt = 0; sel = null; linkK = null; barK = ''; stamps.clear(); for (const i of g.bag) save.seen[i.id] = 1; hud(); bars(); persist(); snd('open'); if (!save.told.intro) { save.told.intro = 1; persist(); showHelp(close, true); } else close(); }
  function showHelp(back, first) {
    dialog(`${first ? '<p><span class="new">はじめての旅</span></p>' : ''}<h2>あそびかた</h2><ul class="help"><li><b>下のお店の品を、指でかばんまで動かす</b>と、買って詰められます。</li><li>品をさわると、説明が出ます。「回す」と向きが変わります。</li><li><b>となりどうしで強くなる品</b>があります。効いている所に、黄色い星が出ます。</li><li><b>「合」のしるし</b>が出たら、合体できます。同じ品を2つ並べると、★がついて強くなります。</li><li><b>品を持つと、相性のよい品が光ります。</b>桃色の「合」は合体できる品、金色の★は、となりなど近くに置くと強くなる品です。</li><li>準備ができたら「たたかう！」。戦いは自動で進みます。</li><li>とっておきの技だけは、自分で押します。敵の大技に合わせるのがコツです。</li></ul>${first ? '' : `<h3>旅のすすめかた</h3><ul class="help"><li>勝つと、コインとかばんのマスがもらえ、次の道をえらべます。</li><li>かばんは、すべて広げるとひとまわり大きくなります。それも広げきると、かわりに「マスをみがく」ことができます。みがいたマスの上の品は、1段につき効きめが10%ふえます（1マス3段まで）。</li><li>4日ごとにボスが出ます。16日目の「よふけの王」をたおせばクリアです。</li><li>負けるとハートが1つへります。3つなくなると、旅はおわりです。</li><li>25秒をすぎると、おたがいに体力がへっていきます。</li></ul><h3>しるしの意味</h3>${Object.keys(WORDS).map((k) => `<div class="word"><span data-i="mark:${k}:26"></span><span><b>${WORDS[k][0]}</b>　${WORDS[k][1]}</span></div>`).join('')}`}<div class="btns"><button type="button" class="main" data-a="ok">${first ? 'はじめる' : 'もどる'}</button></div>`, { ok: back });
  }
  function showZukan(tab) {
    const T = [['item', '品物'], ['mix', '合体'], ['foe', '敵']], ks = Object.keys(I), fs = Object.keys(E.FOES); let body = '';
    if (tab === 'item') body = `<p class="sub">${ks.filter((k) => save.seen[k]).length} / ${ks.length}しゅるい</p><div class="grid">${ks.map((k) => (save.seen[k] ? `<button type="button" data-a="one" data-k="${k}"><span data-i="item:${k}:1:44"></span>${I[k].n}</button>` : '<div class="no"><span class="q">？</span>？？？</div>')).join('')}</div>`;
    if (tab === 'mix') body = `<p class="sub">となりに置くと「合」のしるしが出ます<br>作ったことがある合体 ${E.MIX.filter((k) => save.mixed[k]).length} / ${E.MIX.length}</p>${E.MIX.map((k) => { const [p, q] = I[k].mix, m = (z) => `<span><i data-i="item:${z}:1:38"></i>${I[z].n}</span>`; return `<div class="mixr">${m(p)}＋${m(q)}＝${save.mixed[k] ? m(k) : '<span><b style="font-size:24px">？</b>？？？</span>'}</div>`; }).join('')}`;
    if (tab === 'foe') body = `<p class="sub">${fs.filter((k) => save.foes[k]).length} / ${fs.length}しゅるい</p><div class="grid">${fs.map((k) => (save.foes[k] ? `<div><span data-i="foe:${k}:46"></span>${E.FOES[k][0]}</div>` : '<div class="no"><span class="q">？</span>？？？</div>')).join('')}</div>`;
    dialog(`<h2>図鑑</h2><div class="tabs">${T.map(([k, n]) => `<button type="button" data-a="tab" data-k="${k}" class="${k === tab ? 'cur' : ''}">${n}</button>`).join('')}</div>${body}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { tab: (q) => showZukan(q.dataset.k), back: () => showMenu(menuFirst), one: (q) => { const k = q.dataset.k, y = card.scrollTop; dialog(`<div class="art"><span data-i="item:${k}:1:110"></span></div><h2>${I[k].n}</h2><div class="tags" style="justify-content:center">${I[k].t.map((t) => `<span>${E.TAGS[t]}</span>`).join('')}</div><ul class="desc" style="text-align:left">${E.describe(k, 1).map((t) => `<li>${t}</li>`).join('')}</ul>${recipes(k).length ? `<p class="words">合体：${recipes(k).join('、')}</p>` : ''}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => { showZukan('item'); card.scrollTop = y; } }); } });
  }
  function showRec() { dialog(`<h2>きろく</h2><div class="nums"><div>勝った回数<b>${save.stats.wins}</b></div><div>いちばん遠く<b>${save.stats.best}日目</b></div><div>クリア<b>${save.stats.clears}回</b></div></div>${Object.entries(E.HEROES).map(([k, h]) => `<div class="word" style="grid-template-columns:52px 1fr"><span data-i="hero:${k}:40"></span><span><b>${save.stats.wins >= h.need ? h.n : '？？？'}</b>　${save.clear[k] ? `むずかしさ${save.clear[k]}までクリア` : 'まだクリアしていません'}</span></div>`).join('')}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) }); }

  // ---------- 毎回の計算と描画 ----------
  let last = 0;
  function update(dt) {
    const to = b ? 1 : 0; vt += (to - vt) * Math.min(1, dt * 7); if (Math.abs(vt - to) < 0.004) vt = to;
    const dec = (v, k) => Math.max(0, v - dt * k); hitP = dec(hitP, 6); hitE = hitE < 0 ? Math.min(0, hitE + dt * 6) : dec(hitE, 6); leap = dec(leap, 5); wave = dec(wave, 0.9); shake = dec(shake, 4); wiggle = dec(wiggle, 1);
    for (const s of shots) s.t += dt; shots = shots.filter((s) => s.t < 0.2); for (const f of floats) f.t += dt; floats = floats.filter((f) => f.t < 0.85); for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; } parts = parts.filter((p) => p.t < p.l);
    if (!b) return; const sp = [0, 1, 2, 3.2][save.speed];
    if (sheet.hidden && !b.done) { acc += dt * sp; while (acc >= E.DT && !b.done) { acc -= E.DT; E.step(b); } play(b.ev); const w = b.eu.find((u) => u.big && u.p > 0.78); if (w && warned !== w) { snd('warn'); warned = w; } if (!w) warned = null; if (b.done) { acc = 0; finish(); } }
    showP += (Math.max(0, b.P.hp / b.P.max) - showP) * Math.min(1, dt * 5); showE += (Math.max(0, b.E.hp / b.E.max) - showE) * Math.min(1, dt * 5);
    const q = bar.querySelector('.sp'); if (q) { q.firstElementChild.style.width = Math.round(b.sp * 100) + '%'; q.classList.toggle('on', b.sp >= 1); }
  }
  function coach() {   // はじめのうちだけ出る、ひとこと案内
    if (b || !g || g.phase !== 'shop' || !sheet.hidden || (drag && drag.far) || sel) return; let t = '', y = 0; if (!save.told.buy) { t = 'お店の品を、かばんまで動かしてみましょう'; y = L0.shop - 16; } else if (g.cells > 0 && save.stats.wins <= 2) { t = `「＋」をさわると、あと${g.cells}マス広げられます`; y = L0.bag + 2; } else if (!save.told.tap) { t = '品をさわると、くわしい説明が見られます'; y = L0.bench - 14; } else return;
    cx.font = `800 13.5px ${FONT}`; const w = cx.measureText(t).width + 26; rr(W / 2 - w / 2, y - 14, w, 28, 14, '#e8502f', '#fff', 2.5); text(t, W / 2, y + 1, 13.5, '#fff', 'center');
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (g) update(dt); if (g && laid !== view()[1]) layout(); if (!W || !due(now)) return;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); if (!g) { put(scenery('field', H), 0, 0); return; }
    drawScene(now); drawBag(now); drawShop(); drawFx(); drawDrag(); drawRub(); coach();
  }

  // ---------- 「戻る」で、まちがえて閉じないようにする ----------
  let held = false;
  function holdBack() { if (held) return; try { history.pushState({ kaban: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (sheet.hidden) { drag = null; persist(); showMenu(false); } else history.back(); });
  addEventListener('keydown', (e) => { if (e.key === ' ' && b) { e.preventDefault(); useSp(); } if ((e.key === 'r' || e.key === 'R') && drag && drag.far) { const [, h] = E.size(drag.id, drag.r); if (!drag.it) { drag.r = (drag.r + 1) % 4; g.shop[drag.shop].r = drag.r; drag.gy = h * cs / 2; } } if (e.key === 'Escape' && sel) unselect(); });

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // 遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。戦いのあとと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() { if (!cloudRef) return; cloudDirty = true; if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY); }
  function cloudNow() { if (!cloudRef || !cloudDirty) return; cloudRush = true; if (cloudBusy) return; clearTimeout(cloudTimer); cloudTimer = 0; cloudSave(); }
  async function cloudSave() {
    cloudTimer = 0; if (!cloudRef || cloudBusy || !cloudDirty) return; cloudBusy = true; cloudDirty = false; cloudRush = false; let ok = true;
    try { await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false; if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('kaban'); if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); return id ? db.doc('data/users/' + id + '/kaban') : null;
  }
  const progress = (x) => ((x.stats && x.stats.wins) || 0) * 100 + ((x.stats && x.stats.clears) || 0) * 1000 + Object.keys(x.seen || {}).length;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function cloudInit(login) {
    try {
      const ref = await openCloud(); if (!ref) return; let timer = 0;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]); clearTimeout(timer);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return;   // 保存があるか分からないときは、上書きしない
      if (snap.exists) {
        let remote = null; try { remote = JSON.parse(snap.data().save); } catch (e) { remote = null; }
        const newer = remote && (remote.at || 0) > (save.at || 0), ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : bootFresh || newer)) { while (b || (went && sheet.hidden)) await sleep(200); save = merge(remote); localSave(); g = save.game; linkK = null; barK = ''; stamps.clear(); if (g) { hud(); bars(); } showMenu(true); toast('続きを読み込みました'); }
      }
      cloudRef = ref; if (save.at) { cloudDirty = true; cloudSave(); } if (login) toast('ログインしました');
    } catch (e) { /* アカウントに保存できないときは、この端末だけで続ける */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cloudNow(); }); window.addEventListener('pagehide', cloudNow);
  if (window.SiteCloud) window.SiteCloud.onChange((signed) => { cloudRef = null; if (signed && ready) cloudInit(true); if (!sheet.hidden && card.querySelector('[data-a=account]')) showMenu(menuFirst); });
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function accountBtn() { const c = window.SiteCloud; return c ? `<button type="button" data-a="account">${c.signedIn() ? 'ログアウト（' + esc(c.name() || 'ログイン中') + '）' : 'Googleでログインして保存'}</button>` : ''; }
  async function accountAct() { const c = window.SiteCloud; try { if (c.signedIn()) { await c.signOut(); toast('ログアウトしました'); } else await c.signIn(); } catch (e) { toast('ログインできませんでした'); } }

  // ---------- はじまり ----------
  function start(data) {
    let s = data && data.save; if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true; const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    g = save.game; layout(); new ResizeObserver(layout).observe($('table')); if (g) { hud(); bars(); } else { $('land').textContent = 'かばんの勇者'; $('day').textContent = '旅のしたく'; $('coin').textContent = '0'; $('hearts').textContent = '♥♥♥'; }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { stamps.clear(); drawnAt = 0; }); requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
