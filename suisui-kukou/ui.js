// すいすい空港：画面（描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Sky, A = window.SkyArt, $ = (id) => document.getElementById(id), KEY = 'suisui-kukou-v1', TAU = Math.PI * 2, FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif';
  const cv = $('board'), cx = cv.getContext('2d'), bk = $('back'), sheet = $('sheet'), card = $('card'), cl = E.cl, hyp = E.hyp;
  const blank = () => ({ v: 1, sound: true, slow: false, fast: 1, stars: '', cur: 1, best: {}, help: 'inu', deco: 0, seen: {}, told: {}, count: {}, fails: 0, game: null, run: null, at: 0 });
  const sum = (t) => [...String(t || '')].reduce((a, c) => a + +c, 0), total = () => sum(save.stars), top = () => save.stars.length + 1;
  let save = blank(), G = null, phase = 'none', went = false, menuFirst = true;   // phase: none=まだ / play / end
  const base = () => E.PLACES[G.S.place].base;

  // ---------- 描き直す回数（スマホの電池と発熱をおさえる）。飛行機はゆっくりなので、線を引いていない間は1秒30回で足りる ----------
  let drawnAt = -1e4; const drags = new Map();
  const playing = () => phase === 'play' && sheet.hidden;
  function due(now) { const gap = playing() ? (drags.size ? 10 : pace > 1.2 ? 15 : 29) : parts.length ? 29 : 1000; if (now - drawnAt < gap) return false; drawnAt = now; return true; }

  // ---------- 保存 ----------
  function persist() { if (G && phase === 'play') { if (!G.over) save[G.run ? 'run' : 'game'] = E.pack(G); } if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) { const r = { ...blank(), ...s }; r.stars = String(r.stars || '').replace(/[^0-3]/g, ''); r.cur = cl(Math.floor(+r.cur) || 1, 1, r.stars.length + 1); if (!E.valid(r.game) || r.game.run) r.game = null; if (!E.valid(r.run) || !r.run.run) r.run = null; if (!E.HELP[r.help]) r.help = 'inu'; if (![1, 2, 3].includes(r.fast)) r.fast = 1; for (const k of ['best', 'seen', 'told', 'count']) if (!r[k] || typeof r[k] !== 'object') r[k] = {}; return r; }

  // ---------- 音 ----------
  let ac = null, lastS = {};
  function snd(k, n) {
    if (!save.sound) return; const now = performance.now(); if (now - (lastS[k] || 0) < 60) return; lastS[k] = now;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), v = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); }, song = (a, s, d, v) => a.forEach((f, i) => tone(f, f, d, i * s, 'triangle', v || 0.1));
    if (k === 'grab') tone(520, 620, 0.06, 0, 'triangle', 0.07); else if (k === 'snap') song([784, 1175], 0.06, 0.13, 0.1); else if (k === 'land') { const u = Math.pow(2, Math.min(9, (n || 1) - 1) / 12 * 2); tone(300, 120, 0.3, 0, 'sine', 0.09); song([523 * u, 659 * u, 784 * u], 0.07, 0.18, 0.09); } else if (k === 'inc') song([988, 740], 0.11, 0.16, 0.05); else if (k === 'near') { tone(880, 880, 0.08, 0, 'square', 0.035); tone(880, 880, 0.08, 0.14, 'square', 0.035); }
    else if (k === 'hit') { tone(300, 70, 0.35, 0, 'sawtooth', 0.09); tone(180, 60, 0.3, 0.06, 'square', 0.05); } else if (k === 'stop') { tone(900, 300, 0.4, 0, 'sine', 0.1); } else if (k === 'spin') tone(300, 900, 0.4, 0, 'sine', 0.09); else if (k === 'wind') { tone(400, 700, 0.35, 0, 'sine', 0.07); tone(700, 400, 0.35, 0.3, 'sine', 0.07); } else if (k === 'sheep') { tone(430, 380, 0.3, 0, 'sawtooth', 0.04); tone(410, 360, 0.3, 0.34, 'sawtooth', 0.04); } else if (k === 'mail') song([880, 1109, 1319], 0.06, 0.14, 0.08);
    else if (k === 'win') song([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.28, 0.12); else if (k === 'lose') song([523, 440, 392, 330], 0.17, 0.32, 0.1); else tone(420, 620, 0.07, 0, 'triangle', 0.07);
  }

  // ---------- 配置と、絵の使い回し ----------
  let W = 0, H = 0, dpr = 1, U = 1, ox = 0, oy = 0; const stamps = new Map();
  const SIZE = { janbo: 1.95, ryokaku: 1.3, shuppatsu: 1.3 }, scaleOf = (k) => SIZE[k] || 1.28;
  function layout() { const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2); for (const c of [cv, bk]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } fit(); }
  function fit() { const vh = G ? G.vh : 640; U = Math.min(W / E.VW, H / vh); ox = (W - E.VW * U) / 2; oy = (H - vh * U) / 2; stamps.clear(); drawBack(); drawnAt = -1e4; }
  const newCan = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function stamp(key, w, h, f) { let c = stamps.get(key); if (!c) { if (stamps.size > 120) stamps.clear(); const k = U * dpr; c = newCan(w * k, h * k); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(k, k); f(g); stamps.set(key, c); } return c; }
  const put = (c, z) => { const k = (z || 1) / (U * dpr); cx.drawImage(c, -c.width * k / 2, -c.height * k / 2, c.width * k, c.height * k); };
  const planeC = (k) => stamp('p' + k, 40 * scaleOf(k), 40 * scaleOf(k), (g) => { g.scale(scaleOf(k), scaleOf(k)); A.plane(g, k); }), shadeC = (k) => stamp('s' + k, 40 * scaleOf(k), 40 * scaleOf(k), (g) => { g.scale(scaleOf(k), scaleOf(k)); A.shade(g, k); }), badgeC = (k) => stamp('b' + k, 24, 24, (g) => A.badge(g, k, 1));
  function drawBack() { const g = bk.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bk.width, bk.height); const q = G || demo(), p = E.PLACES[q.S.place]; g.setTransform(dpr * U, 0, 0, dpr * U, ox * dpr, oy * dpr); A.back(g, q, p.id, p.base, E.rng, E.segD, E.ends); for (const r of q.rw) if (!r.mv && !r.spin) { g.save(); g.translate(r.x, r.y); g.rotate(r.a); A.runway(g, r, p.base); g.restore(); } }
  let demoG = null; const demo = () => demoG || (demoG = E.newGame({ n: 5, vh: 640 }));
  function text(t, x, y, z, f, o, ow, al) { cx.font = `800 ${z}px ${FONT}`; cx.textAlign = al || 'center'; cx.textBaseline = 'middle'; if (o) { cx.lineJoin = 'round'; cx.strokeStyle = o; cx.lineWidth = ow || 4; cx.strokeText(t, x, y); } cx.fillStyle = f || '#fff'; cx.fillText(t, x, y); }

  // ---------- 線のもよう。星がたまるごとに、終わりなくふえる ----------
  const SHAPE = [(g) => A.E(g, 0, 0, 3.4, 3.4, g.fillStyle), (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, d = i % 2 ? 2.1 : 4.8; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.fill(); }, (g) => A.P(g, 'M0 4.4 C-7.4 -1 -4 -5.6 0 -2.2 C4 -5.6 7.4 -1 0 4.4 Z', g.fillStyle), (g) => { const f = g.fillStyle; for (let i = 0; i < 5; i++) A.E(g, Math.cos(i * TAU / 5) * 2.8, Math.sin(i * TAU / 5) * 2.8, 2, 2, f); A.E(g, 0, 0, 1.6, 1.6, '#fff6b0'); }, (g) => { const f = g.fillStyle; A.E(g, -1, 0, 2.9, 2.5, f); for (const y of [-3, -1, 1, 3]) A.E(g, 3 - Math.abs(y) * 0.35, y, 1.1, 1, f); }, (g) => { const f = g.fillStyle; A.E(g, -2.4, 0.8, 2.6, 2.2, f); A.E(g, 2.4, 0.8, 2.6, 2.2, f); A.E(g, 0, -0.9, 3, 2.7, f); }, (g) => A.P(g, 'M-4.6 0 Q0 -5 4.8 0 Q0 5 -4.6 0 Z', g.fillStyle), (g) => A.P(g, 'M0 -4.8 L4.4 0 L0 4.8 L-4.4 0 Z', g.fillStyle)];
  const decoN = () => 1 + Math.floor(total() / 5), decoAt = (i) => i * 5, decoCol = (i) => `hsl(${(i * 137.5 + 40) % 360} 95% ${[62, 74, 86][i % 3]}%)`;
  function deco(g, i) { g.fillStyle = decoCol(i); SHAPE[i % SHAPE.length](g); if (i >= SHAPE.length * 3) A.E(g, 0, 0, 1.2, 1.2, '#fff'); }

  // ---------- 描く ----------
  let parts = [], floats = [], chutes = [], msg = null, shake = 0, flash = 0;
  function burst(x, y, n, cs, v) { for (let i = 0; i < n && parts.length < 80; i++) { const a = Math.random() * TAU, s = (v || 50) * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: 0.4 + Math.random() * 0.4, r: 1.4 + Math.random() * 2.4, c: cs[i % cs.length] }); } }
  const float = (t, x, y, z, c) => { if (floats.length < 10) { cx.font = `800 ${z}px ${FONT}`; const w = cx.measureText(t).width / 2 + 5; floats.push({ t, x: cl(x, w, E.VW - w), y: cl(y, 24, G.vh - 12), z, c, a: 0 }); } };
  const say = (a, b, l) => { msg = { a, b, t: 0, l: l || 1.9 }; };
  function lineOf(p) { const L = [[p.x, p.y], ...p.path]; if (p.goal) L.push(E.aim(G, p.goal)); return L; }
  function trace(L) { cx.beginPath(); cx.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length - 1; i++) cx.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2); cx.lineTo(L[L.length - 1][0], L[L.length - 1][1]); }
  function drawLine(p, t) {
    const L = lineOf(p); if (L.length < 2) return; const c = A.COL[E.K[p.k].to], on = !!p.goal; cx.lineCap = cx.lineJoin = 'round'; trace(L); cx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,.75)'; cx.lineWidth = on ? 6.4 : 5; cx.stroke(); cx.strokeStyle = c[on ? 0 : 1]; cx.lineWidth = on ? 3.4 : 2.4; if (!on) cx.setLineDash([5, 6]); cx.stroke(); cx.setLineDash([]);
    if (on && save.deco) { const D = stamp('d' + save.deco, 13, 13, (g) => deco(g, save.deco)); let d = 0; for (let i = L.length - 1; i > 0; i--) { const l = hyp(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); d += l; if (d > 21) { d = 0; cx.save(); cx.translate(L[i][0], L[i][1]); cx.rotate(Math.atan2(L[i][1] - L[i - 1][1], L[i][0] - L[i - 1][0])); put(D, 1.1); cx.restore(); } } }
  }
  function gateMark(r, i, t, hot) {   // 滑走路の入り口の矢印
    const c = A.COL[r.k], [x, y] = E.entry(r, r.side), shut = r.shut > 0 || r.busy > 0; if (r.k === 'H') { const q = (t * 0.7) % 1; cx.beginPath(); cx.arc(x, y, hot ? 26 + 8 * (1 - q) : 25, 0, TAU); cx.strokeStyle = hot ? '#fff' : c[2]; cx.globalAlpha = hot ? 0.5 + q * 0.5 : 0.7; cx.lineWidth = hot ? 4 : 2; cx.stroke(); cx.globalAlpha = 1; return; }
    const o = E.entry(r, r.side ^ 1), a = Math.atan2(o[1] - y, o[0] - x); cx.save(); cx.translate(x, y); cx.rotate(a); if (hot) { cx.beginPath(); cx.arc(0, 0, E.wide(G) * (0.8 + 0.12 * Math.sin(t * 7)), 0, TAU); cx.fillStyle = 'rgba(255,255,255,.45)'; cx.fill(); cx.strokeStyle = c[0]; cx.lineWidth = 2.6; cx.stroke(); }
    if (!shut) for (let k = 0; k < 3; k++) { const q = ((t * 0.9 + k / 3) % 1); cx.globalAlpha = Math.sin(q * Math.PI); cx.beginPath(); const u = -30 + q * 24; cx.moveTo(u - 5, -7); cx.lineTo(u + 3, 0); cx.lineTo(u - 5, 7); cx.lineJoin = cx.lineCap = 'round'; cx.strokeStyle = '#fff'; cx.lineWidth = 6.4; cx.stroke(); cx.strokeStyle = c[0]; cx.lineWidth = 3.6; cx.stroke(); } cx.globalAlpha = 1; cx.restore();
  }
  function draw(now) {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); if (!G || phase === 'none') return; const t = now / 1000, S = G.S; cx.setTransform(dpr * U, 0, 0, dpr * U, (ox + (shake > 0 ? Math.sin(t * 80) * shake * 5 : 0)) * dpr, oy * dpr);
    const held = [...drags.values()].filter((d) => d.on && d.p.draw).map((d) => d.p);
    G.rw.forEach((r) => { cx.save(); cx.translate(r.x, r.y); cx.rotate(r.a); if (r.mv || r.spin) put(stamp('r' + r.k + (r.mv ? 'm' : 's'), r.l + 76, r.w + 24, (g) => A.runway(g, r, base()))); if (r.busy > 0) { cx.fillStyle = 'rgba(239,75,67,.35)'; cx.fillRect(-r.l / 2, -r.w / 2, r.l, r.w); } if (r.shut > 0 || r.wait > 0) { cx.save(); if (r.wait > 0) cx.translate(0, -r.w / 2 - 6 - r.wait * 6); else cx.translate(Math.sin(t) * 5, Math.cos(t * 1.3) * 4); if (Math.cos(r.a) < 0) cx.rotate(Math.PI); A.sheep(cx, t); cx.restore(); } cx.restore(); });
    G.rw.forEach((r, i) => gateMark(r, i, t, held.some((p) => E.K[p.k].to === r.k && E.posted(G, p))));
    if (G.gate) { const hot = held.some((p) => p.k === 'shuppatsu'), [x, y] = G.gate, a = x === 0 ? Math.PI : x === E.VW ? 0 : y === 0 ? -Math.PI / 2 : Math.PI / 2, z = 1.5 + (hot ? 0.35 * Math.sin(t * 7) + 0.2 : 0); cx.save(); cx.translate(cl(x, 19, E.VW - 19), cl(y, 19, G.vh - 19)); cx.rotate(a); put(badgeC('G'), z); cx.restore(); }
    if (G.post && held.some((p) => p.k === 'yuubin' && !E.posted(G, p))) { cx.beginPath(); cx.arc(G.post[0], G.post[1], 27 + 3 * Math.sin(t * 7), 0, TAU); cx.strokeStyle = A.COL.B[0]; cx.lineWidth = 4; cx.stroke(); }
    for (const p of G.planes) if (!p.lead && p.st !== 'land') drawLine(p, t);
    for (const u of G.uzu) { cx.save(); cx.translate(u.x, u.y); A.uzu(cx, u.r * (G.help === 'pengin' ? 0.7 : 1), t); cx.restore(); }
    for (const p of G.planes) { cx.save(); const up = p.st === 'wait' ? 0 : p.st === 'land' ? 1 - Math.min(1, p.lt * 2) : p.up === undefined ? 1 : p.up; cx.globalAlpha = 0.22 * fade(p); cx.translate(p.x + 6 * up + 1, p.y + 10 * up + 1); cx.rotate(p.va || 0); put(shadeC(p.k), 0.94); cx.restore(); }
    for (const p of G.planes) onePlane(p, t, held.includes(p));
    for (const b of G.birds) if (b.vx > 0 ? b.x < -16 : b.x > E.VW + 16) birdSoon(b, t); else { cx.save(); cx.translate(b.x, b.y); cx.scale(1.15, 1.15); A.bird(cx, b, t, base()); cx.restore(); }
    for (const c of G.kumo) { cx.save(); cx.translate(c.x, c.y); cx.globalAlpha = 0.72; put(stamp('k' + c.s, c.r * 2.6, c.r * 2.2, (g) => A.cloud(g, c.r, S.place === 6)));  cx.restore(); }
    for (const c of chutes) { const q = c.t / 2; cx.save(); cx.globalAlpha = Math.min(1, (1 - q) * 3); cx.translate(c.x + Math.sin(c.t * 4 + c.s) * 4, c.y + c.t * 9); cx.scale(1.1 - q * 0.4, 1.1 - q * 0.4); A.P(cx, 'M-11 0 Q-11 -11 0 -11 Q11 -11 11 0 Q5.5 -3.4 0 0 Q-5.5 -3.4 -11 0 Z', c.c, A.LINE, 1.2); A.P(cx, 'M-10.4 0 L0 11 L10.4 0 M0 0 L0 11', null, A.LINE, 0.8); A.E(cx, 0, 13, 3.4, 3.4, '#ffe0c0', 0, A.LINE, 1); cx.restore(); }
    for (const q of G.inc) incoming(q, t);
    for (const p of parts) { cx.globalAlpha = Math.max(0, 1 - p.t / p.l); cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, TAU); cx.fill(); } cx.globalAlpha = 1;
    if (!save.told.line && phase === 'play') guide(t);
    for (const f of floats) { cx.globalAlpha = Math.min(1, (1.1 - f.a) * 4); text(f.t, f.x, f.y - 20 * Math.min(1, f.a * 2), f.z, f.c, 'rgba(16,40,66,.85)', 4); } cx.globalAlpha = 1;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); if (G.stop > 0) { cx.fillStyle = 'rgba(70,130,220,.2)'; cx.fillRect(0, 0, W, H); text(`とまれ　${Math.ceil(G.stop)}`, W / 2, 34, 24, '#fff', '#1d4f91', 6); } if (flash > 0) { cx.fillStyle = `rgba(255,70,60,${flash * 0.3})`; cx.fillRect(0, 0, W, H); }
    if (msg) { const p = msg.t / msg.l, y = H * 0.3, z = Math.min(34, W * 0.088); cx.globalAlpha = cl(Math.min(p * 8, (1 - p) * 5), 0, 1); text(msg.a, W / 2, y, z, '#fff', '#1d4f91', 7); if (msg.b) text(msg.b, W / 2, y + z, 16, '#ffe98a', '#1d3f71', 5); cx.globalAlpha = 1; }
  }
  const fade = (p) => (p.st === 'land' ? cl((1 - p.lt) * 5, 0, 1) : 1);
  function onePlane(p, t, held) {
    const to = E.K[p.k].to, z = p.st === 'land' ? 1 - 0.24 * Math.min(1, p.lt * 1.6) : p.up !== undefined ? 0.8 + 0.2 * p.up : p.st === 'wait' ? 0.8 : 1; cx.save(); cx.translate(p.x, p.y); const R = 21 * (p.k === 'janbo' ? 1.45 : 1);
    if (held) { cx.beginPath(); cx.arc(0, 0, R + 3, 0, TAU); cx.fillStyle = 'rgba(255,255,255,.42)'; cx.fill(); } if (p.near && p.st === 'fly') { const q = 0.5 + 0.5 * Math.sin(t * 15); cx.beginPath(); cx.arc(0, 0, R + 1 + q * 3, 0, TAU); cx.strokeStyle = `rgba(255,56,48,${0.55 + q * 0.45})`; cx.lineWidth = 3.6; cx.stroke(); }
    if (p.st === 'wait') { cx.beginPath(); cx.arc(0, 0, 21 + 3 * Math.sin(t * 5), 0, TAU); cx.strokeStyle = A.COL.G[0]; cx.lineWidth = 3; cx.stroke(); }
    cx.save(); cx.globalAlpha = fade(p); cx.rotate(p.va || 0); cx.scale(z, z); put(planeC(p.k)); if (p.st !== 'land' || E.K[p.k].to === 'H') { cx.scale(scaleOf(p.k), scaleOf(p.k)); if (p.st !== 'wait') A.live(cx, p.k, G.stop > 0 ? 0.3 : t + p.id); } if (G.S.place === 4 || G.S.place === 7) { const q = Math.sin(t * 5 + p.id) > 0.3; A.E(cx, -1, -14, 1.7, 1.7, q ? '#ff6a5e' : '#7a2f2c'); A.E(cx, -1, 14, 1.7, 1.7, q ? '#7dff9a' : '#2c6b3c'); } cx.restore();
    if (p.fuel !== undefined && p.st === 'fly') { const u = p.fuel / p.full; cx.beginPath(); cx.arc(0, 0, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU); cx.strokeStyle = 'rgba(20,34,54,.45)'; cx.lineWidth = 5; cx.stroke(); cx.beginPath(); cx.arc(0, 0, R + 4, -Math.PI / 2, -Math.PI / 2 + TAU * u); cx.strokeStyle = u < 0.3 ? '#ff4a3d' : '#ffd23f'; cx.lineWidth = 4; cx.stroke(); if (u < 0.3) text(Math.ceil(p.fuel), 0, R + 14, 14, '#ffd2cc', '#8e1f18', 4); }
    if (p.st === 'fly' && !p.goal && !p.lead) { cx.translate(0, -R - 5); put(badgeC(to), 0.78); } if (p.k === 'yuubin' && p.st === 'fly' && !p.got && !held) { cx.translate(15, 1); A.R(cx, -6, -4, 12, 8, 1.4, '#fff', A.LINE, 1); A.P(cx, 'M-5.6 -3.6 L0 1 L5.6 -3.6', null, '#e2554b', 1.2); } cx.restore();
  }
  function incoming(q, t) { const x = cl(q.x, 17, E.VW - 17), y = cl(q.y, 17, G.vh - 17), c = A.COL[E.K[q.k].to], b = 1 + 0.08 * Math.sin(t * 9); cx.save(); cx.translate(x, y); cx.scale(b, b); cx.rotate(q.a); A.P(cx, 'M15 -7 L25 0 L15 7 Z', c[0], '#fff', 2); cx.rotate(-q.a); A.E(cx, 0, 0, 15.5, 15.5, '#ffffff', 0, c[0], 2.6); cx.save(); cx.rotate(q.a); put(planeC(q.k), 0.62 * 1.28 / scaleOf(q.k)); cx.restore(); cx.beginPath(); cx.arc(0, 0, 15.5, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q.t / q.T)); cx.strokeStyle = q.fuel ? '#ffd23f' : c[1]; cx.lineWidth = 3.4; cx.stroke(); cx.restore(); }
  function birdSoon(b, t) { const l = b.vx > 0; cx.save(); cx.translate(l ? 20 : E.VW - 20, b.y + b.vy); cx.globalAlpha = 0.72 + 0.28 * Math.sin(t * 9); A.E(cx, 0, 0, 15, 15, '#fff', 0, '#e8573f', 2.6); cx.scale(0.62, 0.62); A.bird(cx, b, t, base()); cx.restore(); }   // もうすぐ来る鳥の知らせ
  function guide(t) {   // はじめての線の引き方を、指の絵で見せる
    const p = G.planes.find((q) => q.st === 'fly' && !q.goal && q.x > 20 && q.x < E.VW - 20 && q.y > 20 && q.y < G.vh - 20); if (!p || drags.size) return; const r = G.rw.find((q) => q.k === E.K[p.k].to); if (!r) return; const e = E.entry(r, r.side), o = E.entry(r, r.side ^ 1), l = hyp(e[0] - o[0], e[1] - o[1]) || 1, m = [e[0] + (e[0] - o[0]) / l * 60, e[1] + (e[1] - o[1]) / l * 60], u = Math.min(1, (t % 2.4) / 1.8), at = (v) => { const a = 1 - v; return [a * a * p.x + 2 * a * v * m[0] + v * v * e[0], a * a * p.y + 2 * a * v * m[1] + v * v * e[1]]; };
    cx.beginPath(); for (let v = 0; v <= u; v += 0.04) cx.lineTo(...at(v)); cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.setLineDash([2, 9]); cx.stroke(); cx.setLineDash([]); const [x, y] = at(u); cx.save(); cx.translate(x, y); A.P(cx, 'M-4 2 Q-5 -3 0 -3 Q5 -3 5 2 L5 13 Q15 13 16 20 L14 33 L-3 33 L-11 20 Q-10 15 -4 18 Z', '#ffe3c8', A.LINE, 1.8); cx.restore();
  }

  // ---------- 1回の遊び ----------
  let lastT = 0, saveT = 0, nearT = 0, hudK = '', slowmo = 0;
  const vhNow = () => cl(H / W * E.VW, 400, 760);
  function begin(n) { save.cur = n; save.game = null; G = E.newGame({ n, vh: vhNow(), help: save.help, tr: save.fails }); play0(); persist(); if (!news()) hello(); }
  function beginRun(place) { save.run = null; G = E.newGame({ run: true, place, reach: top(), seed: 1 + Math.floor(Math.random() * 1e6), vh: vhNow(), help: save.help }); play0(); persist(); if (!news()) hello(); }
  function hello() { say(G.run ? E.PLACES[G.S.place].n : `ステージ ${G.S.n}`, G.run ? 'どこまで続けられるでしょうか' : `${G.S.need}機を、ぶじにおろしましょう`, 2); }
  function play0() { phase = 'play'; went = true; parts = []; floats = []; chutes = []; msg = null; shake = flash = slowmo = 0; drags.clear(); lastT = 0; pickT = Math.floor(G.landed / 12); fit(); hud(true); shut(); }
  let pickT = 0;
  function news() {   // はじめての飛行機としかけを、1つずつ知らせる
    if (!G || phase !== 'play') return false; const k = G.S.kinds.find((q) => !save.seen[q]), f = G.S.f.find((q) => !save.seen[q]), id = k || f; if (!id) return false; save.seen[id] = 1; persist(); const sp = base() === 'space' && id === 'tori', o = k ? E.K[k] : sp ? { n: 'いん石', d: 'いん石が通ります。飛行機がぶつからないように、よけましょう。' } : E.F[f];
    ask(`<p><span class="new">${k ? 'あたらしい飛行機' : 'あたらしいしかけ'}</span></p><div class="pic"><span data-p="${sp ? 'inseki' : id}|150|92"></span></div><h2>${o.n}</h2><p>${o.d}</p>${k ? `<p class="to">おりる所　<span data-p="b:${o.to}|34|34"></span></p>` : ''}<div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { shut(); if (!news()) hello(); } }); return true;
  }
  // はやおくり。赤い輪が出ている間と「とまれ」の間は、ふつうの速さに戻る。速さは、なめらかに変える
  let pace = 1; const eased = () => save.fast > 1 && (G.stop > 0 || G.planes.some((p) => p.near && p.st === 'fly'));
  function speed(real) { const base = save.slow ? 0.72 : 1, to = save.fast > 1 && !eased() ? save.fast : base; pace += (to - pace) * Math.min(1, real * (to < pace ? 16 : 5)); if (Math.abs(to - pace) < 0.02) pace = to; return pace; }
  function frame(now) {
    requestAnimationFrame(frame); if (!due(now)) return; let dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016; lastT = now; const real = dt;
    if (playing()) { dt *= speed(real); if (slowmo > 0) { slowmo -= real; dt = real * 0.3; } for (let n = Math.ceil(dt / 0.05), d = dt / n; n > 0 && playing(); n--) react(E.step(G, d)); turnAll(dt > real ? dt : real); }
    for (const p of parts) { p.t += real; p.x += p.vx * real; p.y += p.vy * real; p.vx *= 0.94; p.vy *= 0.94; } parts = parts.filter((p) => p.t < p.l); if (sheet.hidden) { for (const f of floats) f.a += real; floats = floats.filter((f) => f.a < 1.1); for (const c of chutes) c.t += real; chutes = chutes.filter((c) => c.t < 2); shake = Math.max(0, shake - real * 2.6); flash = Math.max(0, flash - real * 2.6); if (msg && (msg.t += real) > msg.l) msg = null; }
    draw(now); if (playing()) hud();
  }
  function turnAll(dt) { for (const p of G.planes) { if (p.va === undefined) p.va = p.a; const d = E.wrap(p.a - p.va); p.va += d * Math.min(1, dt * 9); } }   // 向きは、なめらかに変える
  function react(ev) {
    for (const e of ev) {
      const p = e.p, c = p && A.COL[E.K[p.k].to];
      if (e.t === 'land' || e.t === 'out') { snd('land', e.n); burst(p.x, p.y, 10, [c[0], '#ffffff', c[2]], 60); float(e.n > 1 ? `つづけて ${e.n}機！` : e.t === 'out' ? 'いってらっしゃい！' : 'ナイス着陸！', p.x, p.y - 26, e.n > 1 ? 17 : 14, e.n > 2 ? '#ffe04a' : '#fff'); save.count[p.k] = (save.count[p.k] || 0) + 1; hud(true); }
      else if (e.t === 'hit') { snd('hit'); shake = 1; flash = 1; slowmo = 0.7; burst(e.x, e.y, 22, ['#ffffff', '#dfe6ee', '#ffc9a0'], 75); for (const q of [e.p, e.q]) if (q) chutes.push({ x: q.x, y: q.y, t: 0, s: q.id, c: A.COL[E.K[q.k].to][0] }); float('ぶつかった！　みんな無事です', e.x, e.y - 30, 14, '#ffd0c8'); buzz(60); hud(true); }
      else if (e.t === 'late') { snd('hit'); flash = 1; float('間に合いませんでした', p.x, p.y - 24, 14, '#ffd0c8'); buzz(40); hud(true); }
      else if (e.t === 'again') float(e.why === 'busy' ? '滑走路が使用中です' : 'ひつじが通っています', p.x, p.y - 26, 14, '#ffe98a'); else if (e.t === 'mail') { snd('mail'); burst(p.x, p.y, 8, ['#fff', '#ffc21f'], 50); float('手紙をうけとりました', p.x, p.y - 26, 13, '#fff'); } else if (e.t === 'spin') { snd('spin'); float('くるくる…', p.x, p.y - 26, 15, '#fff'); }
      else if (e.t === 'windSoon') { snd('wind'); toast('もうすぐ、風向きが変わります'); } else if (e.t === 'wind') { snd('wind'); say('風が変わりました', '入り口が反対になりました', 1.6); } else if (e.t === 'sheep') { snd('sheep'); toast('ひつじが、黄色い滑走路に来ます'); }
      else if (e.t === 'win' || e.t === 'over') { finish(e.t === 'win'); return; }
    }
    const now = performance.now(); if (G.planes.some((p) => p.near) && now - nearT > 1300) { nearT = now; snd('near'); } if (G.inc.some((q) => !q.rung)) { G.inc.forEach((q) => { q.rung = 1; }); snd('inc'); }
    if (G.run && Math.floor(G.landed / 12) > pickT) { pickT++; showPick(); } if (now - saveT > 5000) { saveT = now; persist(); }
  }
  const buzz = (n) => { if (navigator.vibrate) try { navigator.vibrate(n); } catch (q) { /* なくてもよい */ } };
  function hud(force) { if (!G) return; const k = [G.landed, G.hearts, G.max, G.stops, G.stop > 0, G.S.n, G.run, save.fast, eased()].join(); if (k === hudK && !force) return; hudK = k; $('nameL').textContent = G.run ? 'どこまでも' : 'ステージ'; $('name').textContent = G.run ? E.PLACES[G.S.place].n : G.S.n; $('name').classList.toggle('long', !!G.run); $('cnt').textContent = G.run ? `${G.landed}機` : `${G.landed} / ${G.S.need}`; $('heart').innerHTML = `${'♥'.repeat(G.hearts)}<i>${'♥'.repeat(Math.max(0, G.max - G.hearts))}</i>`; $('stopBtn').innerHTML = `とまれ　<small>あと${G.stops}回</small>`; $('stopBtn').disabled = G.stops <= 0 || G.stop > 0; const fb = $('fastBtn'); fb.innerHTML = `はやおくり　<small>${save.fast > 1 ? save.fast + '倍' : 'なし'}</small>`; fb.classList.toggle('on', save.fast > 1); fb.classList.toggle('hold', eased()); }
  function finish(win) {
    phase = 'end'; drags.clear(); snd(win ? 'win' : 'lose'); const g = G, n = g.S.n;
    if (g.run) { const old = save.best[g.S.place] || 0, rec = g.landed > old; if (rec) save.best[g.S.place] = g.landed; save.run = null; persist(); cloudNow(); setTimeout(() => { if (phase === 'end') ask(`<h2>おつかれさまでした</h2><p class="big">${g.landed}<small> 機</small></p>${rec && old ? '<p><span class="new">新記録です！</span></p>' : `<p class="sub">${E.PLACES[g.S.place].n}のきろく ${save.best[g.S.place] || 0}機</p>`}<div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div>`, { again: () => beginRun(g.S.place), menu: () => showMenu(false) }); }, 1000); return; }
    if (win) {
      const s = E.starsOf(g), b0 = total(), old = +save.stars[n - 1] || 0; save.stars = save.stars.slice(0, n - 1) + Math.max(old, s) + save.stars.slice(n); save.cur = Math.min(n + 1, top()); save.game = null; save.fails = 0; const b1 = total(), got = Object.keys(E.HELP).filter((k) => E.HELP[k].at > b0 && E.HELP[k].at <= b1), d = Math.floor(b1 / 5) > Math.floor(b0 / 5); persist(); if (n % 3 === 0) cloudNow(); for (let i = 0; i < 40; i++) parts.push({ x: Math.random() * E.VW, y: G.vh * 0.2 + Math.random() * 80, vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 90, t: 0, l: 1 + Math.random(), r: 2 + Math.random() * 3, c: ['#ffd23f', '#ff6a8a', '#5ac8fa', '#8fe388'][i % 4] });
      setTimeout(() => { if (phase === 'end') ask(`<h2>ステージ ${n} クリア！</h2><p class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></p><p class="sub">${s === 3 ? 'ハートを1つもへらさずに、おろせました！' : 'ハートをへらさずにクリアすると、星が3つになります。'}</p>${got.map((k) => `<div class="got"><span data-p="h:${k}|70|64"></span><p><span class="new">なかま</span><br><b>${E.HELP[k].n}</b>の管制官が来ました。</p></div>`).join('')}${d ? '<p><span class="new">新しい「線のもよう」がふえました</span></p>' : ''}${n === 5 ? '<p><span class="new">「どこまでも」が遊べます</span></p>' : ''}<div class="btns"><button type="button" class="main" data-a="next">つぎのステージ</button><div class="two"><button type="button" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div></div>`, { next: () => begin(n + 1), again: () => begin(n), menu: () => showMenu(false) }); }, 1300);
    } else { save.game = null; save.fails++; const skip = save.fails >= 3 && n >= top(); persist(); setTimeout(() => { if (phase === 'end') ask(`<h2>ハートがなくなりました</h2><p>${g.landed} / ${g.S.need}機　おろせました。</p><p class="sub">赤い輪が出たら、ぶつかりそうな合図です。<br>こまったら「とまれ」を使いましょう。</p><div class="btns"><button type="button" class="main" data-a="again">もう一度</button>${skip ? '<button type="button" data-a="skip">つぎのステージへ進む</button>' : ''}<button type="button" data-a="menu">メニュー</button></div>`, { again: () => begin(n), skip: () => { save.stars += '0'; save.fails = 0; begin(n + 1); }, menu: () => showMenu(false) }); }, 1300); }
  }
  function showPick() { const o = E.offers(G); if (!o.length) return; snd('mail'); ask(`<p><span class="new">${G.landed}機 おろしました！</span></p><h2>1つえらんでください</h2><div class="pick">${o.map((k) => `<button type="button" data-a="t" data-v="${k}"><b>${E.POW[k].n}</b>${E.POW[k].d}</button>`).join('')}</div>`, { t: (k) => { E.take(G, k); if (k === 'more') drawBack(); shut(); hud(true); persist(); say(E.POW[k].n, '', 1.2); } }); }

  // ---------- 操作：飛行機からなぞると、線が引ける。指が2本あれば、2機いっしょに引ける ----------
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / U, (e.clientY - r.top - oy) / U]; };
  cv.addEventListener('pointerdown', (e) => { if (!playing()) return; went = true; holdBack(); const [x, y] = at(e), p = E.grab(G, x, y); if (!p || [...drags.values()].some((d) => d.p === p)) return; drags.set(e.pointerId, { p, x, y, on: false }); snd('grab'); try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } });
  cv.addEventListener('pointermove', (e) => { const d = drags.get(e.pointerId); if (!d || !playing()) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of L.length ? L : [e]) { const [x, y] = at(q); if (!d.on) { if (hyp(x - d.x, y - d.y) < 7) continue; if (!G.planes.includes(d.p) || d.p.st === 'land') { drags.delete(e.pointerId); return; } d.on = true; E.startLine(G, d.p); } if (!d.p.draw) { drags.delete(e.pointerId); return; } if (E.addPoint(G, d.p, x, y) === 'snap') { snd('snap'); buzz(12); const a = E.aim(G, d.p.goal); burst(a[0], a[1], 8, ['#fff', A.COL[E.K[d.p.k].to][0]], 60); if (!save.told.line) save.told.line = 1; drags.delete(e.pointerId); return; } } });
  const drop = (e) => { const d = drags.get(e.pointerId); if (d) { if (d.on && d.p.draw) E.endLine(G, d.p); drags.delete(e.pointerId); } }; cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  function stopNow() { if (playing() && E.stop(G)) { snd('stop'); hud(true); } }
  function fastNow() { if (!playing()) return; save.fast = save.fast % 3 + 1; snd('tap'); hud(true); persist(); }
  $('fastBtn').addEventListener('click', fastNow); $('stopBtn').addEventListener('click', stopNow); addEventListener('keydown', (e) => { if (!playing()) return; if (e.key === ' ') { stopNow(); e.preventDefault(); } else if (e.key === 'f') fastNow(); else if (e.key === 'Escape') showMenu(false); });

  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv && !e.target.closest('button:disabled')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { snd('tap'); if (sheet.hidden) showMenu(false); });

  // ---------- ダイアログ ----------
  let acts = {};
  function pic(id, w, h) {
    const c = newCan(w * 2, h * 2), g = c.getContext('2d'); c.style.width = w + 'px'; c.style.height = h + 'px'; g.scale(2, 2); g.translate(w / 2, h / 2); const [t, k] = id.split(':'), z = h / 50;
    if (t === 'b') A.badge(g, k, h / 24); else if (t === 'h') { g.scale(h / 72, h / 72); g.translate(0, 3); A.help(g, k); } else if (t === 'd') { g.scale(h / 14, h / 14); if (+k) deco(g, +k); else A.E(g, 0, 0, 1.6, 1.6, '#fff'); } else if (t === 'pl') { const n = +k, q = { S: { place: n }, seed: 9, vh: h / w * 360, rw: [{ k: 'A', l: 112, w: 25, x: 120, y: 90, a: -0.5 }, { k: 'B', l: 82, w: 22, x: 262, y: 110, a: 0.3 }], hills: [], post: null, apron: null }, o = E.PLACES[n]; g.scale(w / 360, w / 360); g.translate(-180, -q.vh / 2); g.beginPath(); g.rect(0, 0, 360, q.vh); g.clip(); A.back(g, q, o.id, o.base, E.rng, E.segD, E.ends); for (const r of q.rw) { g.save(); g.translate(r.x, r.y); g.rotate(r.a); A.runway(g, r, o.base); g.restore(); } }
    else if (E.K[id]) { g.save(); g.scale(z * (id === 'janbo' ? 1.45 : 1.2), z * (id === 'janbo' ? 1.45 : 1.2)); if (id === 'nakayoshi') { g.scale(0.85, 0.85); g.translate(17, 0); A.plane(g, id); g.translate(-32, 0); } A.plane(g, id); A.live(g, id, 0.33); g.restore(); }
    else { g.scale(z, z); const rw = (r, y) => { g.save(); g.translate(0, y || 0); g.scale(0.72, 0.72); A.runway(g, r, id === 'mawaru' ? 'space' : 'land'); g.restore(); }; if (id === 'tori' || id === 'kikyu') A.bird(g, { k: id, vx: 1 }, 1); else if (id === 'inseki') A.bird(g, { k: 'tori', vx: 1 }, 0.2, 'space'); else if (id === 'hitsuji') { rw({ k: 'B', l: 82, w: 24 }); A.sheep(g, 1); } else if (id === 'fune') rw({ k: 'A', l: 90, w: 25, mv: {} }); else if (id === 'mawaru') { g.rotate(-0.35); rw({ k: 'A', l: 84, w: 25 }); g.rotate(0.35); A.P(g, 'M-36 6 A34 22 0 0 0 20 20 M20 20 L12 14 M20 20 L14 25', null, '#2f6fbf', 2.4); } else if (id === 'yama') { A.P(g, 'M-26 18 L-6 -20 L4 -4 L12 -13 L30 18 Z', '#9fb3c6', A.LINE, 1.5); A.P(g, 'M-13 -6 L-6 -20 L1 -8 L-4 -4 L-8 -8 Z M7 -7 L12 -13 L18 -3 L12 -6 Z', '#fff'); } else if (id === 'kumo') A.cloud(g, 26); else if (id === 'uzu') A.uzu(g, 23, 1); else if (id === 'isogi') { A.plane(g, 'ryokaku'); g.beginPath(); g.arc(0, 0, 22, -Math.PI / 2, Math.PI * 0.8); g.strokeStyle = '#e0a800'; g.lineWidth = 4; g.stroke(); } else if (id === 'kaze') { rw({ k: 'A', l: 90, w: 25 }, 6); A.P(g, 'M-26 -14 L22 -14 M14 -20 L24 -14 L14 -8', null, '#2f6fbf', 3); } }
    return c;
  }
  function ask(html, a) { card.innerHTML = html; acts = a; card.querySelectorAll('[data-p]').forEach((e) => { const [id, w, h] = e.dataset.p.split('|'); e.replaceWith(pic(id, +w, +h)); }); for (const d of drags.values()) if (d.on && d.p.draw) E.endLine(G, d.p); drags.clear(); sheet.hidden = false; card.scrollTop = 0; drawnAt = -1e4; }
  function shut() { sheet.hidden = true; drawnAt = -1e4; lastT = 0; }
  card.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (!q || q.disabled) return; const f = acts[q.dataset.a]; if (f) { snd('tap'); holdBack(); f(q.dataset.v, q); } });
  let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1200 + t.length * 50); }
  const backBtn = '<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>', home = () => showMenu(menuFirst);
  // ほかの遊び方の続きに切りかえる
  function resume(d) { G = E.unpack(d); play0(); if (!news()) say('つづき！', '', 1); }
  function showMenu(first) {
    menuFirst = first; const on = phase === 'play' && G && !G.over; if (on) persist(); const cur = on ? G : null, st = save.game, rn = save.run, go = cur ? `${cur.run ? `どこまでも　${cur.landed}機` : `ステージ ${cur.S.n}　${cur.landed} / ${cur.S.need}機`}` : st ? `ステージ ${st.n}　${st.l}機` : `ステージ ${save.cur}`;
    ask(`<div class="title"><span data-p="puro|66|60"></span><span data-p="ryokaku|100|84"></span><span data-p="heri|66|60"></span></div><h2>${first ? 'すいすい空港' : 'メニュー'}</h2>${save.stars ? `<p class="sub">★ ${total()}　／　ステージ ${save.stars.length} までクリア</p>` : '<p>飛行機から滑走路まで、指で線を引いて、ぶじにおろしましょう。</p>'}<div class="btns"><button type="button" class="main" data-a="go">${cur || st || save.stars ? 'つづきから' : 'はじめる'}<small>${go}</small></button>${cur ? '<button type="button" data-a="new">はじめから</button>' : ''}<div class="two"><button type="button" data-a="stage">ステージ</button><button type="button" data-a="run"${save.stars.length < 5 ? ' disabled' : ''}>どこまでも<small>${save.stars.length < 5 ? 'ステージ5クリアで' : rn && !(cur && cur.run) ? `つづき ${rn.l}機` : '記録に挑戦'}</small></button><button type="button" data-a="help">管制官<small>${E.HELP[save.help].n}</small></button><button type="button" data-a="deco">線のもよう</button><button type="button" data-a="book">ひこうきずかん</button><button type="button" data-a="how">あそびかた</button><button type="button" data-a="slow">はやさ　${save.slow ? 'ゆっくり' : 'ふつう'}</button><button type="button" data-a="sound">音　${save.sound ? 'あり' : 'なし'}</button></div>${accountBtn()}</div>`, {
      go: () => { if (cur) { shut(); went = true; if (!news()) say('つづき！', '', 0.9); } else if (st) resume(st); else if (!save.told.how) { save.told.how = 1; showHow(true); } else begin(save.cur); }, new: () => (cur.run ? beginRun(cur.S.place) : begin(cur.S.n)), stage: () => showStage(Math.floor((save.cur - 1) / 20)), run: showRun, help: () => showHelp(0), deco: () => showDeco(0), book: showBook, how: () => showHow(false), account: accountAct,
      slow: () => { save.slow = !save.slow; persist(); showMenu(first); }, sound: () => { save.sound = !save.sound; persist(); snd('tap'); showMenu(first); }
    });
  }
  function showHow(go) { ask(`<h2>あそびかた</h2><ul class="help"><li>飛行機から指でなぞると、線が引けます。飛行機は、線のとおりに飛びます。</li><li>同じ色の滑走路の、<b>矢印がある入り口</b>まで線をつなぐと、着陸します。</li><li>飛行機どうしがぶつかると、ハートが1つへります。<b>赤い輪</b>は、ぶつかりそうな合図です。</li><li>線は、何度でも引き直せます。まわり道をさせて、順番をずらしましょう。</li><li>こまったときは「<b>とまれ</b>」を押すと、5秒間、みんな止まります。その間も線が引けます。</li><li>「<b>はやおくり</b>」を押すと、2倍、3倍と速くなります。赤い輪が出ている間は、ふつうの速さに戻ります。</li><li>指が2本あれば、2機いっしょに線が引けます。</li></ul><div class="btns"><button type="button" class="main" data-a="back">${go ? 'はじめる' : 'もどる'}</button></div>`, { back: () => (go ? begin(save.cur) : home()) }); }
  function showStage(pg) { const a = pg * 20 + 1, t = top(); ask(`<h2>ステージ</h2><p class="sub">★ ${total()}　ステージは、どこまでも続きます。</p>${[0, 1].map((h) => { const s = a + h * 10, p = E.PLACES[E.placeOf(s)]; return `<h3>${s}〜${s + 9}　${s <= t ? p.n : '？？？'}</h3><div class="stages">${Array.from({ length: 10 }, (_, i) => { const n = s + i, v = +save.stars[n - 1] || 0; return `<button type="button" data-a="go" data-v="${n}" class="${n === save.cur ? 'cur' : ''}"${n > t ? ' disabled' : ''}>${n}<small>${n < t ? '★'.repeat(v) + '☆'.repeat(3 - v) : '　'}</small></button>`; }).join('')}</div>`; }).join('')}<div class="pager"><button type="button" data-a="pg" data-v="${pg - 1}"${pg ? '' : ' disabled'}>まえ</button><span>${a}〜${a + 19}</span><button type="button" data-a="pg" data-v="${pg + 1}">つぎ</button></div>${backBtn}`, { go: (n) => begin(+n), pg: (n) => showStage(Math.max(0, +n)), back: home }); }
  function showRun() { const m = Math.min(E.PLACES.length, Math.floor((top() - 1) / E.PER) + 1), r = save.run; ask(`<h2>どこまでも</h2><p class="sub">ハートがなくなるまで、何機おろせるかに挑戦します。12機おろすごとに、力を1つえらべます。</p>${r ? `<div class="btns"><button type="button" class="main" data-a="res">つづきから<small>${E.PLACES[r.place].n}　${r.l}機</small></button></div>` : ''}<h3>空港をえらぶ</h3><div class="places">${E.PLACES.map((p, i) => (i < m ? `<button type="button" data-a="go" data-v="${i}"><span data-p="pl:${i}|150|74"></span><b>${p.n}</b><small>きろく ${save.best[i] ? save.best[i] + '機' : 'まだ'}</small></button>` : `<button type="button" disabled><span class="q">？</span><b>？？？</b><small>ステージ${i * E.PER + 1}で</small></button>`)).join('')}</div>${backBtn}`, { res: () => { persist(); resume(save.run); }, go: (i) => { persist(); beginRun(+i); }, back: home }); }
  function showHelp(y) { const t = total(); ask(`<h2>管制官</h2><p class="sub">★ ${t}　1人だけ、手伝ってもらえます。${phase === 'play' ? '<br>次に始めたときから、変わります。' : ''}</p><div class="pick">${Object.entries(E.HELP).map(([k, m]) => (m.at <= t ? `<button type="button" class="me ${k === save.help ? 'cur' : ''}" data-a="set" data-v="${k}"><span data-p="h:${k}|66|60"></span><span><b>${m.n}</b>${m.d}</span></button>` : `<button type="button" class="me" disabled><span class="q">？</span><span><b>？？？</b>★${m.at}で来てくれます。</span></button>`)).join('')}</div>${backBtn}`, { set: (k) => { save.help = k; persist(); showHelp(card.scrollTop); }, back: home }); card.scrollTop = y; }
  function showDeco(y) { const n = decoN(); ask(`<h2>線のもよう</h2><p class="sub">★ ${total()}　滑走路につながった線に、もようが付きます。<br>★5こごとに、終わりなくふえます。</p><div class="grid">${Array.from({ length: n + 2 }, (_, i) => (i < n ? `<button type="button" data-a="set" data-v="${i}" class="${save.deco === i ? 'cur' : ''}" aria-label="もよう${i}"><span class="dk"><span data-p="d:${i}|40|40"></span></span>${i ? '' : 'なし'}</button>` : `<button type="button" disabled><span class="q">？</span>★${decoAt(i)}</button>`)).join('')}</div>${backBtn}`, { set: (i) => { save.deco = +i; persist(); showDeco(card.scrollTop); }, back: home }); card.scrollTop = y; }
  function showBook() { const row = (k, o) => (save.seen[k] ? `<div><span data-p="${k}|78|56"></span><span><b>${o.n}</b>${o.d}${save.count[k] ? `<br><span class="sub">${k === 'shuppatsu' ? '送り出した' : 'おろした'}数 ${save.count[k]}</span>` : ''}</span></div>` : '<div><span class="q">？</span><span><b>？？？</b>まだ会っていません。</span></div>'); ask(`<h2>ひこうきずかん</h2><div class="kinds">${Object.entries(E.K).map(([k, o]) => row(k, o)).join('')}</div><h3>しかけ</h3><div class="kinds">${Object.entries(E.F).map(([k, o]) => row(k, o)).join('')}</div>${backBtn}`, { back: home }); }

  // ---------- 「戻る」で、まちがえて閉じないようにする ----------
  let held = false;
  function holdBack() { if (held) return; try { history.pushState({ sky: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (sheet.hidden) { drags.clear(); showMenu(false); } else history.back(); });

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
    if (window.SiteCloud) return window.SiteCloud.open('kukou'); if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); return id ? db.doc('data/users/' + id + '/kukou') : null;
  }
  const progress = (x) => String(x.stars || '').length * 1000 + sum(x.stars) + Object.values(x.best || {}).reduce((a, b) => a + b, 0) / 1e4;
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
  function open() { phase = 'none'; G = null; went = false; msg = null; demoG = null; fit(); $('name').textContent = save.cur; $('cnt').textContent = '0'; $('heart').textContent = '♥♥♥'; }
  function start(data) {
    let s = data && data.save; if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true; const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    layout(); open(); new ResizeObserver(layout).observe($('table')); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawnAt = -1e4; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) showMenu(false); });
    requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
