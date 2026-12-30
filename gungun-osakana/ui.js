// ぐんぐんおさかな：画面（描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Sea, A = window.SeaArt, $ = (id) => document.getElementById(id), KEY = 'gungun-osakana-v1', TAU = Math.PI * 2;
  const cv = $('board'), cx = cv.getContext('2d'), bk = $('back'), sheet = $('sheet'), card = $('card');
  const blank = () => ({ v: 1, sound: true, slow: false, me: 'medaka', color: {}, best: 0, bestK: 0, bests: {}, seas: {}, runs: 0, pearl: 0, seen: {}, places: 0, m: null, mi: 0, swap: true, told: {}, rule: 2, game: null, at: 0 });
  let save = blank(), G = null, phase = 'none', went = false, menuFirst = true, todoDone = [];   // phase: none=まだ / play / over
  const FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif', cl = (v, a, b) => Math.max(a, Math.min(b, v)), sz = (v) => E.fmt(v).join('');

  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  let touchedAt = 0, drawnAt = -1e4;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const playing = () => phase === 'play' && sheet.hidden;
  function due(now) { const gap = playing() || parts.length || floats.length ? 10 : 1000; if (now - drawnAt < gap) return false; drawnAt = now; return true; }

  // ---------- 保存 ----------
  function persist() { save.game = phase === 'play' && G && !G.over ? E.pack(G) : null; if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) { const r = { ...blank(), ...s }; if (s.rule !== 2) { r.rule = 2; r.best = 0; r.bestK = 0; r.bests = {}; r.seas = {}; r.m = null; r.mi = 0; r.game = null; }   /* 育ち方を変えたので、前の記録とおだいは作り直す */ if (!E.ME[r.me]) r.me = 'medaka'; if (r.game && !(r.game.s > 0 && r.game.left > 0 && E.ME[r.game.me])) r.game = null; if (!Array.isArray(r.m) || r.m.some((q) => !q || !q.k || (q.k === 'one' && !E.F[q.f]))) r.m = null; return r; }
  function todos() { if (!save.m) { save.m = [0, 1, 2].map((i) => E.mission(i, save.seen)); save.mi = 3; } return save.m; }

  // ---------- 音 ----------
  let ac = null, lastS = {};
  const SCALE = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568];
  function snd(k, n) {
    if (!save.sound) return; const now = performance.now(); if (now - (lastS[k] || 0) < (k === 'eat' ? 38 : 60)) return; lastS[k] = now;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), v = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); }, song = (a, s, d, v) => a.forEach((f, i) => tone(f, f * 1.01, d, i * s, 'triangle', v || 0.11));
    if (k === 'eat') { const f = SCALE[Math.min(SCALE.length - 1, n)]; tone(f * 0.7, f, 0.07, 0, 'triangle', 0.1); tone(190, 110, 0.05, 0, 'sine', 0.09); } else if (k === 'bigEat') { tone(220, 90, 0.16, 0, 'triangle', 0.18); tone(660, 990, 0.14, 0.04, 'triangle', 0.09); }
    else if (k === 'hurt') { tone(240, 70, 0.24, 0, 'sawtooth', 0.09); tone(140, 60, 0.2, 0.05, 'square', 0.04); } else if (k === 'guard') { tone(900, 500, 0.14, 0, 'sine', 0.1); tone(1400, 700, 0.1, 0.03, 'sine', 0.05); } else if (k === 'bub') song([659, 880, 1175], 0.05, 0.14, 0.09); else if (k === 'gold') song([1175, 1568, 1976], 0.05, 0.16, 0.09); else if (k === 'combo') song([784, 988, 1175, 1568], 0.05, 0.16, 0.08);
    else if (k === 'place') { tone(110, 330, 0.7, 0, 'sine', 0.16); song([523, 659, 784, 1047, 1319], 0.09, 0.3, 0.12); } else if (k === 'warn') { tone(300, 300, 0.1, 0, 'triangle', 0.09); tone(300, 300, 0.1, 0.16, 'triangle', 0.09); } else if (k === 'tick') tone(880, 880, 0.05, 0, 'triangle', 0.07); else if (k === 'over') song([784, 659, 523, 659, 784, 1047], 0.13, 0.3, 0.11); else if (k === 'todo') song([880, 1109, 1319], 0.08, 0.22, 0.09); else tone(420, 620, 0.07, 0, 'triangle', 0.08);
  }

  // ---------- 配置と、絵の使い回し ----------
  let W = 0, H = 0, dpr = 1, U = 1, stamps = new Map(), backK = -1;   // U=しくみの1点が、画面の何点か
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2); U = W / E.VW;
    for (const c of [cv, bk]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } stamps.clear(); backK = -1; if (G) { G.vh = H / U; G.y = cl(G.y, 14, G.vh - 14); } drawnAt = -1e4;
  }
  const newCan = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const STEPS = [16, 24, 34, 48, 68, 96, 136, 192, 270, 380];
  // 魚の絵。len=長さ（画面の点）、rim=赤いふち（ぶつかるとあぶない魚）
  function sprite(key, a, len, w, rim, puff) {   // rim='me' は、自分の魚の白いふち
    let s = STEPS[0]; for (const q of STEPS) { s = q; if (q >= len * 0.92) break; } const k = `${key}|${s}|${w}|${rim || 0}|${puff}`; let c = stamps.get(k);
    if (!c) {
      if (stamps.size > 190) stamps.clear(); const S = s * dpr, r = rim ? Math.max(2, s * 0.02) * dpr : 0; c = newCan(S * 1.36 + r * 2, S * (a[0] === 'fish' || a[0] === 'eel' || a[0] === 'whale' ? 1.02 : 1.5) + r * 2); const g = c.getContext('2d'), paint = (q) => { q.translate(c.width / 2, c.height / 2); q.scale(S, S); A.fish(q, a, w, { bad: rim === true, puff: puff / 3 }); };
      if (rim) { const t = newCan(c.width, c.height), q = t.getContext('2d'); q.save(); paint(q); q.restore(); const m = newCan(c.width, c.height), h = m.getContext('2d'); h.drawImage(t, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = rim === 'me' ? '#ffffff' : '#ff4a3d'; h.fillRect(0, 0, m.width, m.height); for (let i = 0; i < 12; i++) g.drawImage(m, Math.cos(i * TAU / 12) * r, Math.sin(i * TAU / 12) * r); g.drawImage(t, 0, 0); } else paint(g);
      c.s = s; stamps.set(k, c);
    } return c;
  }
  function drawFish(g, key, a, x, y, len, dir, w, rim, puff, rot, sx, sy) { const c = sprite(key, a, len, w, rim, puff || 0), k = len / c.s / dpr; g.save(); g.translate(x, y); g.scale(dir * (sx || 1), sy || 1); if (rot) g.rotate(rot); g.drawImage(c, -c.width * k / 2, -c.height * k / 2, c.width * k, c.height * k); g.restore(); }
  function text(t, x, y, z, f, al, o, ow) { cx.font = `800 ${z}px ${FONT}`; cx.textAlign = al || 'center'; cx.textBaseline = 'middle'; if (o) { cx.lineJoin = 'round'; cx.strokeStyle = o; cx.lineWidth = ow || 4; cx.strokeText(t, x, y); } cx.fillStyle = f || '#fff'; cx.fillText(t, x, y); }
  const rr = (x, y, w, h, r, f, s, lw) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); if (f) { cx.fillStyle = f; cx.fill(); } if (s) { cx.strokeStyle = s; cx.lineWidth = lw || 2; cx.stroke(); } };
  // 色ちがい。0=もとの色。真珠がたまるごとに、終わりなくふえる
  const colorAt = (i) => i * 4, colorN = () => 1 + Math.floor(save.pearl / 4);
  function hsl(c) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; } return [h * 60, s * 100, l * 100]; }
  function hex(h, s, l) { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, '0'); return '#' + f(0) + f(8) + f(4); }
  const painted = {};
  const look = (me, i) => tint(E.ME[me].a, i, me);
  function tint(a, i, key) {   // i番目の色ちがい
    if (!i) return a; const k = key + i; if (painted[k]) return painted[k]; const p = { ...a[1] }, turn = i * 137.5, s0 = [1, 1.15, 0.55][i % 3], l0 = [0, 6, 10, -8][i % 4];
    for (const q of ['c', 'b', 'f', 'd', 'pc']) if (typeof p[q] === 'string') { let [h, s, l] = hsl(p[q]); if (q === 'c' && s < 25) s = 55; if (q === 'c') l = cl(l, 34, 72); h = (h + turn + (q === 'f' ? 40 * (i % 2) : 0)) % 360; p[q] = hex(h, cl(s * s0, 0, 100), q === 'd' ? l : cl(l + (q === 'b' ? 0 : l0), 12, 97)); } return (painted[k] = [a[0], p]);
  }
  const myLook = () => look(save.me, Math.min(colorN() - 1, save.color[save.me] || 0)), meKey = () => `me${G.me}${save.color[G.me] || 0}`;

  // ---------- 背景 ----------
  function drawBack() {
    const k = G ? E.place(G.k) : 0; if (backK === k) return; const g = bk.getContext('2d'), old = backK >= 0 && G && G.zoom > 0; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (old) { const p = 1 - G.zoom; if (!drawBack.a) { drawBack.a = newCan(W * dpr, H * dpr); drawBack.a.getContext('2d').drawImage(bk, 0, 0); drawBack.b = newCan(W * dpr, H * dpr); const q = drawBack.b.getContext('2d'); q.scale(dpr, dpr); A.back(q, W, H, E.PLACES[k]); } const x = G.x * U, y = G.y * U, z0 = 1 - p * 0.45, z1 = 1.7 - 0.7 * p * (2 - p); g.globalAlpha = 1; g.drawImage(drawBack.b, x - x * z1, y - y * z1, W * z1, H * z1); g.globalAlpha = Math.max(0, 1 - p * 1.7); g.drawImage(drawBack.a, x - x * z0, y - y * z0, W * z0, H * z0); g.globalAlpha = 1; return; }
    A.back(g, W, H, E.PLACES[k]); backK = k; drawBack.a = drawBack.b = null;
  }

  // ---------- 描く ----------
  let parts = [], floats = [], chomp = 0, shake = 0, flash = 0, disp = 1, airs = [], msg = null, dark = null;
  const POW = { star: '#ffc21a', suck: '#8a6cf0', slow: '#3fb4d8', twice: '#f0609a' };
  function burst(x, y, n, cs, v) { for (let i = 0; i < n && parts.length < 90; i++) { const a = Math.random() * TAU, s = (v || 90) * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: 0.35 + Math.random() * 0.35, r: 1.6 + Math.random() * 3, c: cs[i % cs.length] }); } }
  const wide = (t, z) => { cx.font = `800 ${z}px ${FONT}`; return cx.measureText(t).width / 2 + 8; };   // 文字がはしで切れないように
  const float = (t, x, y, z, c) => { if (floats.length < 14) floats.push({ t, x: cl(x, wide(t, z), W - wide(t, z)), y, z, c, a: 0 }); };
  const wag = (p, v) => Math.round(Math.sin(p * v));
  function draw(now) {
    drawBack(); cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); if (!G || phase === 'none') return; const t = now / 1000; if (shake > 0) cx.translate(Math.sin(t * 90) * shake * 5, Math.cos(t * 77) * shake * 4);
    for (const a of airs) { cx.beginPath(); cx.arc(a.x + Math.sin(a.p + t * 2) * 4, a.y, a.r, 0, TAU); cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 1.4; cx.stroke(); }
    const pull = Math.max(E.has(G, 'suck') ? 125 : 0, E.ME[G.me].suck || 0); if (pull) { cx.beginPath(); cx.arc(G.x * U, G.y * U, (pull + E.lenOf('me_' + G.me, G.s, G.z) * 0.4) * U * (0.94 + 0.06 * Math.sin(t * 6)), 0, TAU); cx.fillStyle = 'rgba(200,185,255,.16)'; cx.fill(); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2; cx.stroke(); }
    const L = [...G.fish].sort((a, b) => b.l - a.l), one = (f) => {
      const len = E.lenOf(f.id, f.l, G.z) * U, x = f.x * U, y = f.y * U; if (x < -len * 0.7 || x > W + len * 0.7) return; const st = E.state(G, f), puff = E.F[f.id].puff ? 2 : 0;
      if (f.gold) { cx.beginPath(); cx.ellipse(x, y, len * 0.72, len * 0.5, 0, 0, TAU); cx.fillStyle = `rgba(255,232,110,${0.42 + 0.16 * Math.sin(t * 14)})`; cx.fill(); } drawFish(cx, f.gold ? f.id + 'g' : f.id + (f.y0 || ''), f.gold ? goldLook(f.id) : tint(E.F[f.id].a, f.y0 || 0, 'f_' + f.id), x, y, len, f.dir, wag(f.p, 5 + f.v / 24), st < 0, puff);
    }; L.forEach(one);
    for (const b of G.bub) { cx.save(); cx.translate((b.x + Math.sin(b.p * 1.6) * 9) * U, b.y * U); A.bub(cx, b.k, 19 * U); cx.restore(); }
    drawMe(t);
    if (E.SEAS[G.sea].dark) night();
    for (const w of G.warn) { const x = w.side ? W - 21 : 21, y = cl(w.y * U, 24, H - 24), q = 0.75 + 0.25 * Math.sin(t * 16), z = 16; cx.globalAlpha = q; cx.beginPath(); cx.arc(x, y, z, 0, TAU); cx.fillStyle = w.gold ? '#ffd23f' : '#ff4a3d'; cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2.5; cx.stroke(); text(w.gold ? '★' : '!', x, y + 1, z * 1.25, w.gold ? '#7a5200' : '#fff'); cx.globalAlpha = 1; }
    for (const p of parts) { cx.globalAlpha = Math.max(0, 1 - p.t / p.l); cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, TAU); cx.fill(); } cx.globalAlpha = 1;
    for (const f of floats) { cx.globalAlpha = Math.min(1, (0.8 - f.a) * 4); text(f.t, f.x, f.y - 30 * Math.min(1, f.a * 2.2), f.z * (f.a < 0.08 ? 0.6 + f.a * 5 : 1), f.c, 'center', 'rgba(10,38,64,.8)', 4); } cx.globalAlpha = 1;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); gauge(t); if (flash > 0) { cx.fillStyle = `rgba(255,70,60,${flash * 0.3})`; cx.fillRect(0, 0, W, H); }
    if (msg) { const p = msg.t / msg.l, a = Math.min(1, p * 8, (1 - p) * 5); cx.globalAlpha = Math.max(0, a); const y = H * 0.27, z = Math.min(34, W * 0.088) * (0.85 + 0.15 * Math.min(1, p * 8)); text(msg.a, W / 2, y, z, '#fff', 'center', '#134a78', 7); if (msg.b) text(msg.b, W / 2, y + z * 0.95, 16, '#ffe98a', 'center', '#134a78', 5); cx.globalAlpha = 1; }
  }
  const goldC = {}; function goldLook(id) { if (goldC[id]) return goldC[id]; const a = E.F[id].a; return (goldC[id] = [a[0], { ...a[1], c: '#ffcf2e', b: '#fff4b8', f: '#ffb01f', d: '#8a5a00', pc: '#e89a10' }]); }
  function drawMe(t) {
    const id = 'me_' + G.me, len = E.lenOf(id, G.s, G.z) * U, x = G.x * U, y = G.y * U, sp = Math.hypot(G.vx, G.vy), q = Math.max(0, chomp), r = Math.max(len, E.hOf(id, G.s, G.z) * U) * 0.62;
    if (E.has(G, 'star')) { cx.beginPath(); cx.arc(x, y, r * (1.12 + 0.08 * Math.sin(t * 12)), 0, TAU); cx.fillStyle = 'rgba(255,214,64,.42)'; cx.fill(); } if (G.safe > 0 && G.zoom <= 0 && Math.floor(t * 11) % 2) cx.globalAlpha = 0.45;
    const a = E.ME[G.me].a; drawFish(cx, meKey(), look(G.me, Math.min(colorN() - 1, save.color[G.me] || 0)), x, y, len, G.dir, wag(t, 7 + sp / 24), 'me', a[1] && a[0] === 'puff' ? (G.safe > 0 ? 3 : 0) : 0, cl(G.vy / 520, -0.45, 0.45), 1 + q * 0.16, 1 + q * 0.1); cx.globalAlpha = 1;
    if (G.shield) { cx.beginPath(); cx.arc(x, y, r * 1.12, 0, TAU); cx.fillStyle = 'rgba(190,255,190,.16)'; cx.fill(); cx.strokeStyle = '#dfffd8'; cx.lineWidth = G.shield > 1 ? 5 : 2.6; cx.stroke(); }
    if (G.combo > 4) text(`${G.combo}れんぞく`, cl(x, 60, W - 60), Math.max(54, y - r - 12), Math.min(20, 13 + G.combo * 0.2), G.combo >= 30 ? '#ffb0d0' : G.combo >= 15 ? '#ffe98a' : '#fff', 'center', 'rgba(10,38,64,.75)', 4);
  }
  function night() {   // まわりを暗くする。自分のまわりだけ明るい
    if (!dark || dark.w !== W || dark.h !== H) { dark = newCan(W * 1.0, H * 1.0); dark.w = W; dark.h = H; dark.R = Math.max(W, H) * 1.6; const R = 300; dark.hole = newCan(R * 2, R * 2); const g = dark.hole.getContext('2d'), q = g.createRadialGradient(R, R, R * 0.36, R, R, R); q.addColorStop(0, 'rgba(4,10,36,0)'); q.addColorStop(0.55, 'rgba(4,10,36,.62)'); q.addColorStop(1, 'rgba(4,10,36,.86)'); g.fillStyle = q; g.fillRect(0, 0, R * 2, R * 2); }
    const R = 175 * U * 1.25, x = G.x * U, y = G.y * U; cx.drawImage(dark.hole, x - R, y - R, R * 2, R * 2); cx.fillStyle = 'rgba(4,10,36,.86)'; cx.fillRect(-9, -9, W + 18, y - R + 9); cx.fillRect(-9, y + R, W + 18, H - y - R + 9); cx.fillRect(-9, y - R, x - R + 9, R * 2); cx.fillRect(x + R, y - R, W - x - R + 9, R * 2);
  }
  function gauge(t) {   // 次の場所までの目もりと、使っている力
    const b = E.base(G.k), p = cl(Math.log(G.s / b) / Math.log(E.STEP), 0, 1), k = E.place(G.k), nx = E.PLACES[Math.min(k + 1, E.PLACES.length - 1)].n, w = W - 24; rr(12, 10, w, 13, 6.5, 'rgba(6,34,60,.5)'); if (p > 0.02) rr(14, 12, Math.max(9, (w - 4) * p), 9, 4.5, '#ffd23f'); text(E.PLACES[k].n, 14, 33, 12.5, '#fff', 'left', 'rgba(6,34,60,.65)', 3.5); text(G.k >= E.PLACES.length - 1 ? 'もっと先へ' : `つぎは ${save.places > k ? nx : '？？？'}`, W - 14, 33, 12.5, '#fff', 'right', 'rgba(6,34,60,.65)', 3.5);
    let y = H - 24; for (const q in POW) if (E.has(G, q)) { const m = E.BUB[q], l = G.pw[q] / m.s; rr(10, y - 12, 104, 25, 12.5, 'rgba(6,34,60,.6)'); rr(12, y - 10, Math.max(21, 100 * l), 21, 10.5, POW[q]); text(m.l, 62, y + 1, 13, '#fff', 'center', 'rgba(6,34,60,.55)', 3); y -= 30; }
  }

  // ---------- 1回の遊び ----------
  let lastT = 0, tick = 99, tellT = 0, saveT = 0;
  function begin(sea) { G = E.newRun({ me: save.me, sea, vh: H / U }); play0(); say(E.SEAS[sea].n === 'おだやかな海' ? 'スタート！' : E.SEAS[sea].n, '小さい魚を食べて、大きくなろう', 1.7); persist(); }
  function play0() { phase = 'play'; went = true; parts = []; floats = []; airs = []; chomp = shake = flash = 0; tick = 99; drag = null; todoDone = todos().map((q) => E.missionNow(q, G) >= q.v); backK = -1; drawBack.a = null; lastT = 0; disp = G.s; tellT = 0; hud(true); shut(); }
  const say = (a, b, l) => { msg = { a, b, t: 0, l: l || 1.6 }; };
  function frame(now) {
    requestAnimationFrame(frame); if (!due(now)) return; let dt = lastT ? Math.min(0.034, (now - lastT) / 1000) : 0.016; lastT = now;
    if (playing()) { if (save.slow) dt *= 0.78; keys(dt); react(E.step(G, dt), dt); }
    for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; } parts = parts.filter((p) => p.t < p.l); for (const f of floats) f.a += dt; floats = floats.filter((f) => f.a < 0.8);
    if (playing()) { chomp -= dt * 7; shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 3); if (msg && (msg.t += dt) > msg.l) msg = null; for (const a of airs) { a.y -= a.v * dt; } airs = airs.filter((a) => a.y > -8); if (airs.length < 9 && Math.random() < dt * 1.6) airs.push({ x: Math.random() * W, y: H + 6, r: 1.6 + Math.random() * 3.6, v: 26 + Math.random() * 40, p: Math.random() * 6 }); hud(); }
    draw(now);
  }
  function react(ev, dt) {
    for (const e of ev) {
      const x = (e.f ? e.f.x : G.x) * U, y = (e.f ? e.f.y : G.y) * U;
      if (e.k === 'eat') { save.seen[e.f.id] = (save.seen[e.f.id] || 0) + 1; chomp = 1; burst(x, y, 9, e.f.gold ? ['#ffe04a', '#fff'] : ['#ffffff', '#cfeeff'], 105); if (e.f.gold) { snd('gold'); float('きんの魚！', x, y, 19, '#ffe04a'); } else if (e.q > 1) { snd('bigEat'); shake = Math.max(shake, 0.4); float('ガブッ！', x, y, 21, '#ffd9a0'); } else snd('eat', e.n); }
      else if (e.k === 'can') float(`${E.F[e.id].n}が食べられます`, G.x * U, G.y * U + 44, 15, '#d8ffc8');
      else if (e.k === 'hurt') { snd('hurt'); shake = 1; flash = 1; burst(G.x * U, G.y * U, 16, ['#ffffff', '#ffb0a0'], 170); float('小さくなった…', G.x * U, G.y * U - 26, 17, '#ffb8ae'); if (e.ink) burst(G.x * U, G.y * U, 26, ['#2a2440', '#443a66'], 260); if (navigator.vibrate) try { navigator.vibrate(40); } catch (q) { /* なくてもよい */ } }
      else if (e.k === 'guard') { snd('guard'); shake = 0.4; burst(G.x * U, G.y * U, 18, ['#dfffd8', '#8ff08a'], 190); float('セーフ！', G.x * U, G.y * U - 26, 19, '#c9ffc0'); }
      else if (e.k === 'shield') { snd('guard'); float('バリアがもどりました', G.x * U, G.y * U - 26, 14, '#c9ffc0'); } else if (e.k === 'combo') { snd('combo'); float(`${e.n}れんぞく！`, W / 2, H * 0.36, 24, '#ffe98a'); }
      else if (e.k === 'bub') { snd('bub'); burst(e.x * U, e.y * U, 12, ['#ffffff', '#bff0ff'], 130); float(E.BUB[e.b].n, G.x * U, G.y * U - 30, 15, '#fff'); }
      else if (e.k === 'place') { snd('place'); const fresh = G.k > save.places; if (fresh) { save.places = G.k; save.pearl += 2; } drawBack.a = null; if (e.n < E.PLACES.length) say(E.PLACES[e.n].n, fresh ? 'はじめて来ました！　真珠+2' : '海が広がりました', 1.9); else say('もっと先の、星の海', sz(G.s), 1.7); persist(); }
      else if (e.k === 'over') { finish(); return; }
    }
    const T = Math.ceil(G.left); if (T !== tick && T <= 10 && T > 0) snd('tick'); tick = T;
    if ((tellT -= dt) <= 0) { tellT = 0.4; todos().forEach((q, i) => { if (!todoDone[i] && E.missionNow(q, G) >= q.v) { todoDone[i] = true; snd('todo'); toast('おだい達成！　' + E.missionText(q)); } }); if (!save.told.red && G.fish.some((f) => E.state(G, f) < 0 && f.x > 40 && f.x < 340)) { save.told.red = 1; toast('赤いふちの魚は、自分より大きい魚です。よけましょう'); } }
    if ((saveT += dt) > 5) { saveT = 0; persist(); }
  }
  let hudK = '';
  function hud(force) {
    if (!G) return; disp += (G.s - disp) * 0.25; if (Math.abs(disp - G.s) < G.s * 0.004 || force) disp = G.s; const [v, u] = E.fmt(disp), T = Math.ceil(G.left), k = v + u + T; if (k === hudK && !force) return; hudK = k; $('size').textContent = v; $('sizeU').textContent = u; $('time').textContent = T; $('timeBox').classList.toggle('hot', T <= 10); $('placeL').textContent = save.best ? `きろく ${sz(save.best)}` : '大きさ';
  }
  const LIKE = [[0.8, '米つぶ'], [2, 'おはじき'], [4, 'ピンポン玉'], [7, 'みかん'], [17, 'えんぴつ'], [30, 'ものさし'], [60, 'こうもりがさ'], [100, 'ギター'], [170, 'おとなの人'], [450, '自動車'], [1100, 'バス'], [2000, '電車1両'], [5000, '50メートルのプール'], [12000, '野球場'], [33300, '東京タワー'], [63400, '東京スカイツリー'], [377600, '富士山'], [1e6, '空を飛ぶ飛行機までの高さ'], [1e7, '宇宙の入り口までの高さ'], [3.47e8, '月'], [1.27e9, '地球'], [1.39e11, '太陽'], [1.5e13, '地球から太陽までの道のり']];
  const likeOf = (s) => { let b = LIKE[0]; for (const q of LIKE) if (Math.abs(Math.log(q[0] / s)) < Math.abs(Math.log(b[0] / s))) b = q; return b[1]; };
  function finish() {
    phase = 'over'; snd('over'); const top = G.top, rec = top > save.best, before = save.pearl, sea = G.sea; if (rec) { save.best = top; save.bestK = G.topK; } save.bests[G.me] = Math.max(save.bests[G.me] || 0, top); save.seas[sea] = Math.max(save.seas[sea] || 0, top); save.runs++; save.swap = true; if (G.topK >= 2) save.pearl++;
    const rows = todos().map((q, i) => { const now = E.missionNow(q, G), ok = now >= q.v, gain = 1 + Math.min(2, Math.floor((q.i || 0) / 15)); if (ok) save.pearl += gain; const s = q.k === 'size' || q.k === 'sea' || q.k === 'me'; return `<div class="${ok ? 'ok' : ''}"><span>${E.missionText(q)}</span><b>${ok ? `達成！ 真珠+${gain}` : s ? sz(Math.max(1, now)) : `${now} / ${q.v}`}</b></div>`; }); save.m = save.m.map((q) => (E.missionNow(q, G) >= q.v ? nextTodo() : q));
    const got = Object.keys(E.ME).filter((k) => E.ME[k].at > before && E.ME[k].at <= save.pearl); persist(); cloudNow(); setTimeout(() => {
      if (phase !== 'over') return; ask(`<h2>時間です</h2><p class="big">${E.fmt(top)[0]}<small> ${E.fmt(top)[1]}</small></p>${rec && save.runs > 1 ? '<p><span class="new">新記録です！</span></p>' : `<p class="sub">きろく ${sz(save.best)}</p>`}<p>「${likeOf(top)}」くらいの大きさです。</p><p class="sub nb"><span>${E.PLACES[E.place(G.topK)].n}まで</span><span>${G.n}ぴき食べた</span><span>${G.best}れんぞく</span></p><h3>おだい</h3><div class="todo">${rows.join('')}</div>${got.map((k) => `<p><span class="new">新しい魚「${E.ME[k].n}」が使えます</span></p>`).join('')}<div class="btns"><button type="button" class="main" data-a="again">もう一度</button><div class="two"><button type="button" data-a="me">魚をえらぶ</button><button type="button" data-a="menu">メニュー</button></div></div>`, { again: ready2, me: () => showMe(0, true), menu: () => showMenu(false) });
    }, 750);
  }
  function nextTodo() { const i = save.mi++; let q; for (let n = 0; n < 20; n++) { q = E.mission(i, save.seen, n); if (!save.m.some((o) => o.k === q.k) && !(q.k === 'me' && save.pearl < 3)) break; } q.i = i; return q; }   // いま出ているおだいとは、ちがう種類にする
  // 海をえらんで始める。1回目は、いつもの海
  function ready2() { if (save.runs < 1) { begin('calm'); return; } const o = Object.keys(E.SEAS).filter((k) => k !== 'calm'), p = []; while (p.length < 2) p.push(o.splice(Math.floor(Math.random() * o.length), 1)[0]); showSea(['calm', ...p]); }
  function showSea(l) { ask(`<h2>どの海にしますか？</h2><p class="sub">「おだやかな海」のほかは、毎回かわります。</p><div class="pick">${l.map((k) => `<button type="button" data-a="go" data-v="${k}"><b>${E.SEAS[k].n}</b>${E.SEAS[k].d}${save.seas[k] ? `<br><span class="sub">きろく ${sz(save.seas[k])}</span>` : ''}</button>`).join('')}</div><div class="btns"><button type="button" data-a="menu">メニュー</button></div>`, { go: (k) => begin(k), menu: () => showMenu(menuFirst) }); }

  // ---------- 操作：なぞった分だけ、自分の魚が動く（指が魚にかくれない） ----------
  let drag = null; const held2 = {};
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / U, (e.clientY - r.top) / U]; };
  cv.addEventListener('pointerdown', (e) => { if (!playing() || drag) return; went = true; holdBack(); const [x, y] = at(e); drag = { id: e.pointerId, x, y }; E.brake(G); try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } if (e.pointerType === 'mouse') { G.tx = x; G.ty = y; } });
  cv.addEventListener('pointermove', (e) => { if (!playing()) return; const [x, y] = at(e); if (e.pointerType === 'mouse') { G.tx = x; G.ty = y; return; } if (!drag || drag.id !== e.pointerId) return; const k = 1.3; G.tx = cl(G.tx + (x - drag.x) * k, 0, E.VW); G.ty = cl(G.ty + (y - drag.y) * k, 0, G.vh); drag.x = x; drag.y = y; const a = G.tx - G.x, b = G.ty - G.y, r = Math.hypot(a, b) / 170; if (r > 1) { G.tx = G.x + a / r; G.ty = G.y + b / r; } });
  const drop = (e) => { if (drag && drag.id === e.pointerId) { drag = null; if (G && e.pointerType !== 'mouse') E.brake(G); } }; cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  addEventListener('keydown', (e) => { if (KEYS[e.key] && playing()) { held2[e.key] = 1; e.preventDefault(); } else if (e.key === 'Escape' && playing()) showMenu(false); }); addEventListener('keyup', (e) => { delete held2[e.key]; });
  let keyed = false; function keys() { let x = 0, y = 0; for (const k in held2) { x += KEYS[k][0]; y += KEYS[k][1]; } if (x || y) { const d = Math.hypot(x, y); G.tx = G.x + x / d * 62; G.ty = G.y + y / d * 62; keyed = true; } else if (keyed) { keyed = false; E.brake(G); } }

  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv && !e.target.closest('button:disabled')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { snd('tap'); if (sheet.hidden) showMenu(false); });

  // ---------- ダイアログ ----------
  let acts = {};
  function pic(id, z, w) { const c = newCan(z * 2, (w || z * 0.72) * 2); c.style.width = z + 'px'; c.style.height = (w || z * 0.72) + 'px'; const g = c.getContext('2d'), [t, k, i] = id.split(':'), a = t === 'me' ? look(k, +i || 0) : E.F[t].a, f = E.FORM[t === 'me' ? 'me_' + k : t], L = Math.min(z * 0.84, (w || z * 0.72) * 0.8 / Math.max(f[1], 0.2)); g.scale(2, 2); g.translate(z / 2, (w || z * 0.72) / 2); g.scale(L, L); A.fish(g, a, 0.4, {}); return c; }
  function ask(html, a) { card.innerHTML = html; acts = a; card.querySelectorAll('[data-p]').forEach((e) => { const [id, z, w] = e.dataset.p.split('|'); e.replaceWith(pic(id, +z, +w || 0)); }); sheet.hidden = false; card.scrollTop = 0; drag = null; for (const k in held2) delete held2[k]; drawnAt = -1e4; }
  function shut() { sheet.hidden = true; drawnAt = -1e4; lastT = 0; }
  card.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (!q || q.disabled) return; const f = acts[q.dataset.a]; if (f) { snd('tap'); holdBack(); f(q.dataset.v, q); } });
  let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1200 + t.length * 50); }
  const backBtn = '<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>', home = () => showMenu(menuFirst);
  function showMenu(first) {
    menuFirst = first; const on = phase === 'play'; if (on) persist(); const me = `me:${save.me}:${Math.min(colorN() - 1, save.color[save.me] || 0)}`;
    ask(`<div class="title"><span data-p="kumano|46"></span><span data-p="${me}|118|88"></span><span data-p="iwashi|58"></span></div><h2>${first ? 'ぐんぐんおさかな' : 'メニュー'}</h2>${save.runs ? `<p class="sub">きろく ${save.best ? sz(save.best) : 'まだ'}　／　真珠 ${save.pearl}こ</p>` : '<p>小さい魚を食べて、大きい魚をよけて、時間内にどこまで大きくなれるかに挑戦しましょう。</p>'}<div class="btns">${on ? `<button type="button" class="main" data-a="go">つづきから<small>${sz(G.s)}　のこり${Math.ceil(G.left)}秒</small></button><button type="button" data-a="new">はじめから</button>` : '<button type="button" class="main" data-a="new">はじめる</button>'}<div class="two"><button type="button" data-a="me">魚をえらぶ</button><button type="button" data-a="todo">おだい</button><button type="button" data-a="book">おさかなずかん</button><button type="button" data-a="help">あそびかた</button><button type="button" data-a="slow">はやさ　${save.slow ? 'ゆっくり' : 'ふつう'}</button><button type="button" data-a="sound">音　${save.sound ? 'あり' : 'なし'}</button></div>${accountBtn()}</div>`, {
      go: () => { shut(); went = true; say('つづき！', '', 0.9); G.safe = Math.max(G.safe, 1.5); }, new: () => { if (save.told.help) ready2(); else { save.told.help = 1; showHelp(true); } }, me: () => showMe(0), todo: showTodo, book: showBook, help: () => showHelp(false), account: accountAct,
      slow: () => { save.slow = !save.slow; persist(); showMenu(first); }, sound: () => { save.sound = !save.sound; persist(); snd('tap'); showMenu(first); }
    });
  }
  function showHelp(go) { ask(`<h2>あそびかた</h2><ul class="help"><li>画面をなぞると、なぞった分だけ、自分の魚が動きます。</li><li><b>自分より小さい魚</b>にさわると、食べて大きくなります。</li><li><b>赤いふちの魚</b>は、自分より大きい魚です。ぶつかると、少し小さくなってしまいます。</li><li>赤いふちがない魚は、どれも食べられます。</li><li>どの魚も、横にまっすぐ泳ぐだけです。すき間をねらいましょう。</li><li>ぶつからずに続けて食べるほど、よく育ちます。</li><li>あわにさわると、力が使えます。</li></ul><p>時間は90秒です。どこまで大きくなれるでしょうか。</p><div class="btns"><button type="button" class="main" data-a="back">${go ? 'はじめる' : 'もどる'}</button></div>`, { back: () => (go ? ready2() : home()) }); }
  let fromEnd = false;
  function showMe(top, end) {
    if (end !== undefined || top === 0) fromEnd = !!end; const on = phase === 'play', n = colorN();
    ask(`<h2>魚をえらぶ</h2><p class="sub">真珠 ${save.pearl}こ　おだいをこなすと、ふえます。${on ? '<br>いまの1回が終わったら、変わります。' : ''}</p><div class="pick">${Object.entries(E.ME).map(([k, m]) => (m.at <= save.pearl ? `<button type="button" class="me ${k === save.me ? 'cur' : ''}" data-a="set" data-v="${k}"><span data-p="me:${k}:${Math.min(n - 1, save.color[k] || 0)}|70|58"></span><span><b>${m.n}</b>${m.d}${save.bests[k] ? `<br><span class="sub">きろく ${sz(save.bests[k])}</span>` : ''}</span></button>` : `<button type="button" class="me" disabled><span class="q">？</span><span><b>？？？</b>真珠が${m.at}こで使えます。</span></button>`)).join('')}</div><h3>「${E.ME[save.me].n}」の色</h3><p class="sub">真珠4こごとに、終わりなくふえます。</p><div class="grid">${Array.from({ length: n + 2 }, (_, i) => (i < n ? `<button type="button" data-a="col" data-v="${i}" class="${(save.color[save.me] || 0) === i ? 'cur' : ''}" aria-label="色${i + 1}"><span data-p="me:${save.me}:${i}|64|50"></span></button>` : `<button type="button" disabled><span class="q" style="height:32px">？</span>真珠${colorAt(i)}こ</button>`)).join('')}</div>${backBtn}`, { set: (k) => { save.me = k; persist(); showMe(card.scrollTop); }, col: (i) => { save.color[save.me] = +i; stamps.clear(); persist(); showMe(card.scrollTop); }, back: () => (fromEnd ? ready2() : home()) }); card.scrollTop = top || 0;
  }
  function showTodo() { const on = phase === 'play'; ask(`<h2>おだい</h2><p class="sub">できると真珠がもらえて、新しいおだいが出ます。${save.swap ? '<br>1回遊ぶごとに、1つとりかえられます。' : ''}</p><div class="todo">${todos().map((q, i) => { const s = ['size', 'sea', 'me'].includes(q.k), v = on ? E.missionNow(q, G) : 0; return `<div><span>${E.missionText(q)}${on ? `<small>いま ${s ? (v ? sz(v) : 'まだ') : v}</small>` : ''}</span>${save.swap && !on ? `<button type="button" data-a="sw" data-v="${i}">とりかえる</button>` : ''}</div>`; }).join('')}</div>${backBtn}`, { sw: (i) => { save.m[+i] = nextTodo(); save.swap = false; persist(); showTodo(); }, back: home }); }
  function showBook() { const n = Object.keys(E.F), have = n.filter((k) => save.seen[k]).length; ask(`<h2>おさかなずかん</h2><p class="sub">${have} / ${n.length}種類　食べた魚がのります。<br>同じ魚は、いつも同じ大きさです。</p>${E.PLACES.map((p, k) => { const o = n.filter((f) => E.F[f].k === k); return `<h3>${save.places >= k ? p.n : '？？？'}</h3><div class="grid">${o.map((f) => (save.seen[f] ? `<div class="fi"><span data-p="${f}|66|50"></span>${E.F[f].n}<small>${sz(E.sizeOf(f))}<br>${save.seen[f]}ひき</small></div>` : '<div class="fi"><span class="q" style="height:50px">？</span>？？？<small>　</small></div>')).join('')}</div>`; }).join('')}${backBtn}`, { back: home }); }

  // ---------- 「戻る」で、まちがえて閉じないようにする ----------
  let held = false;
  function holdBack() { if (held) return; try { history.pushState({ sea: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (sheet.hidden) { drag = null; showMenu(false); } else history.back(); });

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // 遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。1回が終わったときと、画面を閉じたときは、すぐに保存する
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
    if (window.SiteCloud) return window.SiteCloud.open('gungun'); if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); return id ? db.doc('data/users/' + id + '/gungun') : null;
  }
  const progress = (x) => (x.pearl || 0) * 100 + (x.runs || 0) + Math.log10(Math.max(1, x.best || 1));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function cloudInit(login) {
    try {
      const ref = await openCloud(); if (!ref) return; let timer = 0;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]); clearTimeout(timer);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return;   // 保存があるか分からないときは、上書きしない
      if (snap.exists) {
        let remote = null; try { remote = JSON.parse(snap.data().save); } catch (e) { remote = null; }
        const newer = remote && (remote.at || 0) > (save.at || 0), ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : bootFresh || newer)) { while (went && sheet.hidden) await sleep(200); save = merge(remote); localSave(); open(); showMenu(true); toast('続きを読み込みました'); }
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
  function open() { phase = 'none'; G = null; backK = -1; if (save.game) { G = E.unpack(save.game, H / U); const q = went; play0(); went = q; } else { const c = cx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); } went = false; msg = null; drawBack(); hud(true); }
  function start(data) {
    let s = data && data.save; if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true; const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    layout(); open(); new ResizeObserver(layout).observe($('table')); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawnAt = -1e4; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) showMenu(false); });
    requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
