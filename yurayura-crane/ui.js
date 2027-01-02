// ゆらゆらクレーン：画面（描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Crane, A = window.CraneArt, $ = (id) => document.getElementById(id), KEY = 'yurayura-crane-v1', TAU = Math.PI * 2, FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif', K = E.K, V = E.VW;
  const cv = $('board'), cx = cv.getContext('2d'), bk = $('back'), fr = $('front'), sheet = $('sheet'), card = $('card'), cl = E.cl;
  const blank = () => ({ v: 1, sound: true, stars: '', cur: 1, best: 0, bestP: 0, crane: 'futsu', wall: 0, seen: {}, told: {}, got: {}, room: [], fails: 0, game: null, run: null, at: 0 });
  const sum = (t) => [...String(t || '')].reduce((a, c) => a + +c, 0), total = () => sum(save.stars), top = () => save.stars.length + 1, prizes = () => Object.values(save.got).reduce((a, b) => a + b, 0);
  let save = blank(), G = null, phase = 'none', went = false, menuFirst = true;   // phase: none=まだ / play / end / room=かざりべや

  // ---------- 描き直す回数（スマホの電池と発熱をおさえる）。クレーンも景品も止まっている間は、ほとんど描き直さない ----------
  let drawnAt = -1e4, drag = null, wake = 0;
  const playing = () => phase === 'play' && sheet.hidden, rooming = () => phase === 'room' && sheet.hidden;
  const lively = () => G && (G.phase !== 'move' || !G.rest || Math.abs(G.thv) > 0.02 || Math.abs(G.tx - G.cx) > 0.3 || G.tana || G.futa || G.wind || parts.length || floats.length || msg);
  function due(now) { const gap = playing() ? (drag ? 15 : lively() || now < wake ? 29 : 140) : rooming() ? (drag ? 15 : G.rest ? 250 : 29) : phase === 'end' && sheet.hidden ? 29 : parts.length ? 29 : 1000; if (now - drawnAt < gap) return false; drawnAt = now; return true; }
  const stir = (ms) => { wake = Math.max(wake, performance.now() + (ms || 700)); };

  // ---------- 保存。クレーンが上で止まっているときのようすを残しておく ----------
  function persist() { if (G && phase === 'play' && !G.over && G.phase === 'move') save[G.run ? 'run' : 'game'] = E.pack(G); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) { const r = { ...blank(), ...s }; r.stars = String(r.stars || '').replace(/[^0-3]/g, ''); r.cur = cl(Math.floor(+r.cur) || 1, 1, r.stars.length + 1); if (!E.valid(r.game) || r.game.run) r.game = null; if (!E.valid(r.run) || !r.run.run) r.run = null; if (!E.CR[r.crane]) r.crane = 'futsu'; for (const k of ['seen', 'told', 'got']) if (!r[k] || typeof r[k] !== 'object') r[k] = {}; for (const k in r.got) if (!K[k]) delete r.got[k]; r.room = (Array.isArray(r.room) ? r.room : []).filter((q) => Array.isArray(q) && K[q[0]]).slice(-24); return r; }

  // ---------- 音 ----------
  let ac = null, lastS = {};
  function snd(k, n) {
    if (!save.sound) return; const now = performance.now(); if (now - (lastS[k] || 0) < 60) return; lastS[k] = now;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), v = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); }, song = (a, s, d, v) => a.forEach((f, i) => tone(f, f, d, i * s, 'triangle', v || 0.1));
    if (k === 'down') tone(520, 300, 0.22, 0, 'triangle', 0.08); else if (k === 'close') { tone(210, 160, 0.09, 0, 'square', 0.03); tone(330, 260, 0.07, 0.1, 'triangle', 0.08); } else if (k === 'lift') tone(300, 520, 0.35, 0, 'triangle', 0.05); else if (k === 'open') { tone(300, 460, 0.1, 0, 'triangle', 0.09); } else if (k === 'bump') tone(150, 90, 0.07, 0, 'sine', 0.06); else if (k === 'got') song([784, 988, 1319], 0.07, 0.2, 0.11); else if (k === 'extra') song([659, 784], 0.07, 0.14, 0.08); else if (k === 'miss') { tone(392, 330, 0.16, 0, 'triangle', 0.08); tone(311, 247, 0.26, 0.15, 'triangle', 0.08); } else if (k === 'stick') tone(240, 620, 0.1, 0, 'sine', 0.11); else if (k === 'fuse') tone(900, 700, 0.1, 0, 'square', 0.02); else if (k === 'boom') { tone(160, 40, 0.5, 0, 'sawtooth', 0.12); tone(90, 30, 0.6, 0, 'sine', 0.16); } else if (k === 'clerk') song([659, 880, 784], 0.09, 0.16, 0.08); else if (k === 'no') tone(240, 200, 0.12, 0, 'triangle', 0.07);
    else if (k === 'win') song([523, 659, 784, 1047, 784, 1047, 1319], 0.12, 0.28, 0.12); else if (k === 'lose') song([523, 440, 392, 330], 0.17, 0.32, 0.1); else tone(420, 620, 0.07, 0, 'triangle', 0.07);
  }

  // ---------- 配置と、絵の使い回し ----------
  let W = 0, H = 0, dpr = 1, U = 1, ox = 0, oy = 0; const stamps = new Map(), FLOOR = 46;
  const tall = () => cl(H && W ? H / Math.min(W / V, H / 476) - FLOOR : 560, 430, 620);
  function layout() { const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2); for (const c of [cv, bk, fr]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } fit(); }
  function fit() { const q = G || demo(), h = q.H + FLOOR; U = Math.min(W / V, H / h); ox = (W - V * U) / 2; oy = (H - h * U) / 2 + q.H * U; stamps.clear(); drawBack(); drawnAt = -1e4; }
  const newCan = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function stamp(key, w, h, f) { let c = stamps.get(key); if (!c) { if (stamps.size > 90) stamps.clear(); const k = U * dpr; c = newCan(w * k, h * k); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.scale(k, k); f(g); stamps.set(key, c); } return c; }
  const put = (c, x, y, a) => { const k = 1 / (U * dpr), w = c.width * k, h = c.height * k; if (a) { cx.save(); cx.translate(x, y); cx.rotate(a); cx.drawImage(c, -w / 2, -h / 2, w, h); cx.restore(); } else cx.drawImage(c, x - w / 2, y - h / 2, w, h); };
  const sizeOf = (b) => b.z * (b.k === 'obako' ? 1 : E.SZ);
  const prizeC = (b) => { const z = sizeOf(b), w = (b.k === 'obako' ? 160 : 108) * z; return stamp(b.k + b.z, w, w, (g) => { g.scale(z, z); A.prize(g, b.k, K, E.big(b)); }); };
  let demoG = null; const demo = () => demoG || (demoG = E.newGame({ n: 1, H: tall() }));
  function drawBack() {
    const q = G || demo(), t = A.TH[E.PLACES[q.S.place].id]; $('table').style.background = t.d; for (const [c, f] of [[bk, 1], [fr, 0]]) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(dpr * U, 0, 0, dpr * U, ox * dpr, oy * dpr); g.save(); g.beginPath(); g.rect(0, -q.H, V, q.H + FLOOR); g.clip(); if (f) A.cabinet(g, q, E); else A.frame(g, q, E); g.restore(); }
  }
  function text(t, x, y, z, f, o, ow) { cx.font = `800 ${z}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (o) { cx.lineJoin = 'round'; cx.strokeStyle = o; cx.lineWidth = ow || 4; cx.strokeText(t, x, y); } cx.fillStyle = f || '#fff'; cx.fillText(t, x, y); }

  // ---------- 描く ----------
  let parts = [], floats = [], msg = null, shake = 0, clerkAt = null;
  function burst(x, y, n, cs, v) { for (let i = 0; i < n && parts.length < 70; i++) { const a = Math.random() * TAU, s = (v || 60) * (0.5 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, l: 0.45 + Math.random() * 0.45, r: 1.6 + Math.random() * 2.6, c: cs[i % cs.length] }); } }
  const float = (t, x, y, z, c) => { if (floats.length < 6) { cx.font = `800 ${z}px ${FONT}`; const w = cx.measureText(t).width / 2 + 16; floats.push({ t, x: cl(x, w, V - w), y, z, c, a: 0 }); } };
  const say = (a, b, l) => { msg = { a, b, t: 0, l: l || 1.7 }; stir(2500); };
  const dot = (x, y, r, f) => { cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fillStyle = f; cx.fill(); };
  function draw(now) {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); if (!G) return; const k = dpr * U, t = now / 1000, sh = shake > 0 ? Math.sin(now * 0.07) * shake * 4 : 0; cx.setTransform(k, 0, 0, k, (ox + sh) * dpr, oy * dpr); cx.save(); cx.beginPath(); cx.rect(0, -G.H, V, G.H + FLOOR); cx.clip();
    const S = G.S; if (G.floor && G.floor.vx) { const d = Math.sign(G.floor.vx); cx.strokeStyle = '#e8483c'; cx.lineWidth = 4; cx.lineCap = cx.lineJoin = 'round'; for (let i = 0; i < 4; i++) { const x = G.m(50 + i * 52) + ((t * 26 * d) % 18); cx.beginPath(); cx.moveTo(x - 5 * d, 17); cx.lineTo(x + 3 * d, 24); cx.lineTo(x - 5 * d, 31); cx.stroke(); } }
    for (const [b, n, w, f] of [[G.see, 'see', 170, A.board], [G.tana, 'tana', 110, A.shelf], [G.futa, 'futa', 130, (g) => A.lid(g, G.cw - 4)]]) if (b) put(stamp(n, w, 24, f), b.x, b.y, b.a);
    for (const b of G.W.bs) if (b.k) { if (b.fuse > 0) { const u = 0.5 + 0.5 * Math.sin(t * (10 + (3 - b.fuse) * 9)); dot(b.x, b.y, 21 + u * 5, '#ff5a3c80'); } put(prizeC(b), b.x, b.y, b.a);}
    for (const b of G.W.bs) if (b.fuse > 0) text(String(Math.ceil(b.fuse)), b.x, b.y - 32, 22, '#fff', '#b3261c', 6);
    if (G.bars) put(stamp('bars', V, 340, (g) => A.bars(g, { bars: G.bars.map((x) => x - 180) })), 180, 0); if (G.ori) put(stamp('ori', 440, 280, (g) => { g.translate(-180, 0); A.cage(g, G); }), 180, 0);
    if (phase !== 'room') craneD(t); if (S.f.includes('kaze')) { const d = S.side === 'L' ? 1 : -1; cx.save(); cx.translate(d > 0 ? 34 : V - 34, G.rail + 92); cx.scale(d, 1); if (G.wind) cx.rotate(Math.sin(now * 0.05) * 0.06); put(stamp('fan', 50, 60, A.fan), 0, 0); cx.restore(); if (Math.abs(G.wind) > 0.08) { cx.globalAlpha = Math.min(1, Math.abs(G.wind)) * 0.8; cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (t * 1.3 + i * 0.37) % 1, x = d > 0 ? 50 + u * 280 : V - 50 - u * 280, y = G.rail + 70 + (i * 41) % 150; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + d * 30, y); cx.stroke(); } cx.globalAlpha = 1; } }
    for (const p of parts) { cx.globalAlpha = 1 - p.t / p.l; dot(p.x, p.y, p.r, p.c); } cx.globalAlpha = 1;
    if (S.f.includes('yoru') && phase === 'play') { const x = G.head.x, g = cx.createLinearGradient(x - 128, 0, x + 128, 0); g.addColorStop(0, '#0d0a20f2'); g.addColorStop(0.3, '#0d0a2070'); g.addColorStop(0.42, '#0d0a2000'); g.addColorStop(0.58, '#0d0a2000'); g.addColorStop(0.7, '#0d0a2070'); g.addColorStop(1, '#0d0a20f2'); cx.fillStyle = g; cx.fillRect(0, G.rail + 6, V, G.H); }
    cx.restore(); for (const f of floats) { cx.globalAlpha = cl((1 - f.a) * 2.4, 0, 1); text(f.t, f.x, f.y - f.a * 22, f.z, f.c, '#43302ad9', 5); } cx.globalAlpha = 1;
    if (clerkAt && clerkAt.t < 1.6) { const u = clerkAt.t, y = Math.min(1, u * 5, (1.6 - u) * 5); put(stamp('clerk', 70, 100, A.clerk), clerkAt.x, -FLOOR + 60 - y * 48); }
    if (phase === 'play') guide(t);
    if (msg) { const u = msg.t, a = cl(Math.min(u * 6, (msg.l - u) * 4), 0, 1), y = -G.H * 0.55; cx.globalAlpha = a; cx.beginPath(); cx.roundRect(24, y - 42, 312, msg.b ? 84 : 60, 20); cx.fillStyle = '#43302ae0'; cx.fill(); text(msg.a, 180, y - (msg.b ? 13 : 12), 23, '#fff'); if (msg.b) text(msg.b, 180, y + 19, 14, '#ffe9c9'); cx.globalAlpha = 1; }
  }
  function craneD(t) {
    const h = G.head, k = G.crane, c = E.CR[k], z = c.z, ph = G.phase;
    if (ph === 'move' && !G.over && G.plays > 0) { const g = cx, x = h.x, y = h.y + G.reach * 0.8; g.setLineDash([3, 9]); g.lineWidth = 2.6; g.lineCap = 'round'; g.strokeStyle = A.TH[E.PLACES[G.S.place].id].dk ? '#ffffffa8' : '#43302a78'; g.beginPath(); g.moveTo(x, y); g.lineTo(x, -6); g.stroke(); g.setLineDash([]); }
    cx.beginPath(); cx.moveTo(G.cx, G.rail); cx.lineTo(h.x, h.y - 12); cx.strokeStyle = A.INK; cx.lineWidth = 5.4; cx.stroke(); cx.strokeStyle = '#cfd6e2'; cx.lineWidth = 2.4; cx.stroke(); A.R(cx, G.cx - 21, G.rail - 9, 42, 17, 6, '#ffcf3a');
    for (const b of [G.R, G.L]) if (b) put(stamp('arm' + k + b.d, 100 * z, 176 * z, (g) => A.arm(g, k, b.d, z)), b.x, b.y, b.a);
    put(stamp('head' + k, 60 * z, 60 * z, (g) => A.head(g, k, z)), h.x, h.y, h.a);
    if (ph === 'up' || ph === 'carry') { const p = E.power(G) / (G.S.hard * (1 + 0.2 * (G.boon.chikara || 0))), x = cl(h.x, 52, V - 52), y = Math.max(G.rail + 26, h.y - 34); cx.beginPath(); cx.roundRect(x - 36, y - 6, 72, 12, 6); cx.fillStyle = '#43302a'; cx.fill(); cx.beginPath(); cx.roundRect(x - 33, y - 3, 66 * cl(p, 0.05, 1), 6, 3); cx.fillStyle = p > 0.75 ? '#7ddc62' : p > 0.5 ? '#ffcf3a' : '#ff6a52'; cx.fill(); }
  }
  // はじめのうちだけ、次にすることを画面に出す
  function guide(t) {
    if (G.over || !sheet.hidden || msg) return; const s = save.told.g || 0, y = -G.H * 0.5; if (s >= 4) return; let a = '', b = '';
    if (G.phase === 'move' && s === 0) { a = '画面を左右になぞって'; b = 'ほしい景品の真上へ'; const x = 180 + Math.sin(t * 2.4) * 60; cx.globalAlpha = 0.9; dot(x, y + 62, 13, '#fff'); dot(x, y + 62, 8, '#ff7fa8'); cx.globalAlpha = 1; } else if (G.phase === 'move' && s === 1) { a = '「おろす」を押します'; b = 'ゆれが止まるのを待つと、ねらいやすいです'; } else if (G.phase === 'carry' && s === 2) { const c = Math.abs(G.cx - E.chute(G)) < 26; a = c ? '「はなす」を押します' : 'とり出し口の上まで運びます'; b = c ? '' : 'つかむ力は、だんだん弱くなります'; } else return;
    text(a, 180, y, 21, '#fff', '#43302a', 6); if (b) text(b, 180, y + 27, 14.5, '#fff3c4', '#43302a', 5);
  }

  // ---------- 進める ----------
  let lastT = 0, hudK = '';
  const craneOk = () => (E.CR[save.crane].at <= Math.max(top(), save.cur) ? save.crane : 'futsu');
  function begin(n) { if (n !== save.cur) save.fails = 0; save.cur = n; save.game = null; G = E.newGame({ n, H: tall(), crane: craneOk(), extra: Math.min(4, save.fails), ten: 1 + (save.fails > 1 ? 1 : 0) }); play0(); persist(); if (!news()) hello(); }
  function runGo(r) { G = E.runGame(r, tall(), craneOk()); play0(); persist(); if (!news()) hello(); }
  const hello = () => say(G.run ? `${G.run.lv}回めのおだい` : `ステージ ${G.S.n}`, G.run && G.run.lv > 1 ? `回数が ${G.S.give}回 ふえました` : E.PLACES[G.S.place].n, 1.5);
  function play0() { phase = 'play'; went = true; parts = []; floats = []; msg = null; shake = 0; drag = null; clerkAt = null; lastT = 0; document.body.classList.remove('room'); fit(); hud(true); shut(); }
  const box = (tag, pics, name, d, more) => { ask(`<p><span class="new">${tag}</span></p><div class="pic">${pics}</div><h2>${name}</h2><p>${d}</p>${more || ''}<div class="btns"><button type="button" class="main" data-a="ok">わかりました</button></div>`, { ok: () => { shut(); if (!news()) hello(); } }); return true; };
  // 新しいクレーン・しかけ・景品は、1つずつ説明する
  function news() {
    const see = (k) => { save.seen[k] = 1; persist(); }, f = G.S.f.find((k) => !save.seen['f_' + k]); if (f) { see('f_' + f); return box('あたらしいしかけ', `<span data-p="f:${f}|170|92"></span>`, E.F[f].n, E.F[f].d); }
    const c = Object.keys(E.CR).find((k) => k !== 'futsu' && E.CR[k].at <= Math.max(G.S.n, top()) && !save.seen['c_' + k] && !G.run); if (c) { see('c_' + c); return box('あたらしいクレーン', `<span data-p="c:${c}|150|100"></span>`, E.CR[c].n, E.CR[c].d, '<p class="sub">右下の「クレーン」で、いつでも取りかえられます。</p>'); }
    const o = E.things(G).find((b) => b.k === 'okan' && !save.seen.okan) || (save.stars.length > 1 && G.need.find((q) => q.k !== 'any' && q.k !== 'obako' && !save.seen[q.k])); if (o) { see(o.k); return box(o.k === 'okan' ? 'とくべつな景品' : 'あたらしい景品', `<span data-p="k:${o.k}|120|92"></span>`, K[o.k].n, K[o.k].d); } return false;
  }
  function frame(now) {
    requestAnimationFrame(frame); if (!due(now)) return; const real = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016; lastT = now;
    if (playing() || (phase === 'end' && sheet.hidden && G)) { let d = Math.min(real, 0.15); while (d > 0.001) { const s = Math.min(d, 0.05); d -= s; react(E.step(G, s)); } } else if (rooming()) E.roomStep(G, real);
    for (const p of parts) { p.t += real; p.x += p.vx * real; p.y += p.vy * real; p.vy += 260 * real; } parts = parts.filter((p) => p.t < p.l); if (sheet.hidden) { for (const f of floats) f.a += real * 0.8; floats = floats.filter((f) => f.a < 1); shake = Math.max(0, shake - real * 2.5); if (msg && (msg.t += real) > msg.l) msg = null; if (clerkAt) clerkAt.t += real; }
    draw(now); if (phase === 'play') hud();
  }
  const buzz = (n) => { if (navigator.vibrate) try { navigator.vibrate(n); } catch (q) { /* なくてもよい */ } }, tell = (n) => { if ((save.told.g || 0) < n) save.told.g = n; };
  let lastPh = '';
  function react(ev) {
    for (const e of ev) {
      if (e.t === 'down') snd('down'); else if (e.t === 'close') { snd('close'); buzz(12); } else if (e.t === 'open') snd('open'); else if (e.t === 'stick') { snd('stick'); } else if (e.t === 'touch') { if (G.phase === 'down') snd('bump'); }
      else if (e.t === 'empty') { snd('miss'); if (!G.over) float('つかめませんでした', 180, -G.H * 0.62, 17, '#ffe9c9'); } else if (e.t === 'lost') { snd('miss'); float('落としてしまいました', 180, -G.H * 0.62, 17, '#ffe9c9'); } else if (e.t === 'slip') snd('bump');
      else if (e.t === 'fuse') { snd('fuse'); float('火がつきました！', e.b.x, e.b.y - 54, 16, '#ffb38a'); } else if (e.t === 'boom') { snd('boom'); shake = 1; buzz(60); burst(e.x, e.y, 34, ['#ffcf3a', '#ff7a3c', '#fff', '#6b6478'], 210); stir(900); }
      else if (e.t === 'got') {
        const x = E.chute(G), c = K[e.k]; tell(4); if (!c.sp || e.k === 'zen' || e.k === 'obako') keep(e.k, e.b.z); if (e.in) keep(e.in, 1); snd(e.need ? 'got' : 'extra'); buzz(e.need ? 25 : 10); burst(x, -24, e.need ? 24 : 10, ['#ffcf3a', '#ff7fa8', '#5ac8fa', '#8fe388', '#fff'], 130);
        float(e.k === 'okan' ? 'のこり回数 ＋1！' : e.key ? 'おりが開きました！' : e.in ? `中から ${K[e.in].n}！` : `${c.n}${e.need ? ' ゲット！' : ''}`, x, -G.S.dh - 48, e.need || e.key || e.k === 'okan' ? 21 : 16, e.need || e.key || e.k === 'okan' ? '#ffe04a' : '#fff'); hud(true);
      } else if (e.t === 'win' || e.t === 'lose') finish(e.t === 'win');
    }
    if (G && G.phase !== lastPh) { if (G.phase === 'up') snd('lift'); if (G.phase === 'move' && phase === 'play' && !G.over) persist(); lastPh = G.phase; }
  }
  function keep(k, z) { save.got[k] = (save.got[k] || 0) + 1; save.seen[k] = 1; save.room.push([k, z > 1.2 ? 1.5 : 1]); if (save.room.length > 24) save.room.shift(); }
  const lbl = () => (!G || phase !== 'play' ? ['おろす', '', 0] : G.phase === 'move' ? ['おろす', G.plays > 0 ? 'つめを下ろします' : 'もう回数がありません', G.plays > 0] : G.phase === 'down' ? ['とめる', 'ここでつかみます', 1] : G.phase === 'carry' ? ['はなす', Math.abs(G.cx - E.chute(G)) < G.cw * 0.45 || G.S.side === 'C' ? 'ここで落とします' : 'とり出し口の上で', 1] : G.phase === 'open' ? ['おろす', 'もどっています', 0] : [G.phase === 'close' ? 'つかみ中' : 'もち上げ中', 'がんばって！', 0]);
  function main() { if (!playing()) return; stir(900); if (G.phase === 'move') { if (E.drop(G)) tell(2); } else if (G.phase === 'down') E.stop(G); else if (G.phase === 'carry') { if (E.release(G)) tell(3); } hud(true); }
  function clerkNow() { if (!playing()) return; if (G.ten < 1) { snd('no'); toast('店員さんは、もうよべません'); return; } if (G.phase !== 'move') { toast('クレーンが止まっているときに、よべます'); return; } const b = E.clerk(G); if (!b) { snd('no'); toast(G.S.side === 'C' ? 'この台では、置き直せません' : 'いまは、置き直せる景品がありません'); return; } snd('clerk'); clerkAt = { x: G.m(60), t: 0 }; float(`${K[b.k].n}を置き直しました`, b.x, b.y - 46, 16, '#ffe04a'); stir(2500); hud(true); setTimeout(() => { if (playing()) persist(); }, 1500); }
  function hud(force) {
    if (!G) return; const l = lbl(), k = [G.plays, G.need.map((q) => q.got).join(), G.got.length, G.ten, l.join(), G.S.n, G.run && G.run.lv, G.crane].join('|'); if (k === hudK && !force) return; hudK = k;
    $('nameL').textContent = G.run ? 'どこまでも' : 'ステージ'; $('name').textContent = G.run ? `${G.run.lv}回め` : G.S.n; $('left').textContent = G.plays; $('left').parentNode.classList.toggle('hot', G.plays <= 1); $('gotN').textContent = G.got.length + (G.run ? G.run.prizes : 0);
    const od = $('order'), ok = G.need.map((q) => q.k + (q.big || '')).join(); if (od.dataset.k !== ok) { od.dataset.k = ok; od.innerHTML = '<b>おだい</b>'; od.classList.toggle('many', G.need.length > 2); for (const q of G.need) { const s = document.createElement('span'); s.append(pic(q.k === 'any' ? 'any' : `k:${q.k}:${q.big || ''}`, q.k === 'obako' ? 62 : 38, 36)); s.insertAdjacentHTML('beforeend', `<i>${q.k === 'any' ? 'なんでも' : q.big ? '大きな' + K[q.k].n : K[q.k].n}</i><em></em>`); od.append(s); } } [...od.querySelectorAll('span')].forEach((s, i) => { const q = G.need[i], d = q.got >= q.n; s.classList.toggle('ok', d); s.querySelector('em').textContent = d ? 'できた' : `${q.got}/${q.n}`; });
    const b = $('goBtn'); b.disabled = !l[2]; b.innerHTML = `${l[0]}<small>${l[1]}</small>`; b.dataset.s = G.phase; $('tenBtn').innerHTML = `店員さん<small>${G.ten > 0 ? `あと${G.ten}回` : 'おわり'}</small>`; $('tenBtn').classList.toggle('off', G.ten < 1); $('craneBtn').innerHTML = `クレーン<small>${E.CR[G.crane].s}</small>`;
  }
  const list = (a) => { const c = {}; for (const q of a) if (!K[q.k].sp || q.k === 'obako' || q.k === 'zen') c[q.k] = (c[q.k] || 0) + 1; const k = Object.keys(c); return k.length ? `<div class="gots">${k.map((q) => `<div><span data-p="k:${q}|46|42"></span>${c[q] > 1 ? `<b>×${c[q]}</b>` : ''}</div>`).join('')}</div>` : ''; };
  function finish(win) {
    phase = 'end'; drag = null; const g = G, n = g.S.n; snd(win ? 'win' : 'lose'); if (win) for (let i = 0; i < 46; i++) parts.push({ x: Math.random() * V, y: -g.H + 20 + Math.random() * 60, vx: (Math.random() - 0.5) * 80, vy: Math.random() * 60, t: 0, l: 1.2 + Math.random(), r: 2 + Math.random() * 3, c: ['#ffcf3a', '#ff7fa8', '#5ac8fa', '#8fe388'][i % 4] }); hud(true);
    if (g.run) { const r = g.run; if (win) { const o = E.offers(r); save.run = null; setTimeout(() => { if (phase !== 'end' || G !== g) return; pickB(g, o); }, 1700); return; } const w = r.lv - 1, p = r.prizes + g.got.length, rec = w > save.best; save.best = Math.max(save.best, w); save.bestP = Math.max(save.bestP, p); save.run = null; persist(); cloudNow(); setTimeout(() => { if (phase === 'end' && G === g) ask(`<h2>おつかれさまでした</h2><p class="big">${w}<small> 回 こなしました</small></p><p class="sub">とった景品 ${p}こ</p>${rec ? '<p><span class="new">新記録です！</span></p>' : `<p class="sub">いちばん多い記録　${save.best}回</p>`}<div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div>`, { again: () => runGo(E.newRun()), menu: () => showMenu(false) }); }, 1000); return; }
    if (win) { const s = E.starsOf(g), old = +save.stars[n - 1] || 0; save.stars = save.stars.slice(0, n - 1) + Math.max(old, s) + save.stars.slice(n); save.cur = Math.min(n + 1, top()); save.game = null; save.fails = 0; persist(); if (n % 3 === 0) cloudNow(); setTimeout(() => { if (phase === 'end' && G === g) ask(`<h2>ステージ ${n} クリア！</h2><p class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></p><p class="sub">${s === 3 ? 'おみごとです！' : '回数を多くのこすと、星が3つになります。'}</p>${list(g.got)}${n === 6 ? '<p><span class="new">「どこまでも」が遊べます</span></p>' : ''}<div class="btns"><button type="button" class="main" data-a="next">つぎのステージ</button><div class="two"><button type="button" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div></div>`, { next: () => begin(n + 1), again: () => begin(n), menu: () => showMenu(false) }); }, 1900); }
    else { save.game = null; save.fails++; const skip = save.fails >= 3 && n >= top(); persist(); setTimeout(() => { if (phase === 'end' && G === g) ask(`<h2>回数がなくなりました</h2><p>おだい　${g.need.map((q) => `${q.k === 'any' ? 'なんでも' : K[q.k].n} ${q.got}/${q.n}`).join('、')}</p><p class="sub">${['景品の重さのまん中をねらって、つめを下ろしましょう。', 'ゆれが止まってから下ろすと、まっすぐ入ります。', '箱やまるい物には「きゅうばん」、重い物には「おおきなクレーン」が合います。', 'うまっている景品は、「店員さん」に置き直してもらいましょう。'][save.fails % 4]}${save.fails <= 4 ? '<br>もう一度挑むと、回数が1回ふえます。' : ''}</p>${list(g.got)}<div class="btns"><button type="button" class="main" data-a="again">もう一度</button>${skip ? '<button type="button" data-a="skip">つぎのステージへ進む</button>' : ''}<button type="button" data-a="menu">メニュー</button></div>`, { again: () => begin(n), skip: () => { save.stars += '0'; save.fails = 0; begin(n + 1); }, menu: () => showMenu(false) }); }, 1100); }
  }
  function pickB(g, o) { snd('extra'); ask(`<p><span class="new">${g.run.lv}回め クリア！</span></p><h2>1つえらんでください</h2><p class="sub">のこり ${g.plays}回は、つぎに持ちこせます。</p><div class="pick">${o.map((k) => `<button type="button" data-a="t" data-v="${k}"><b>${E.BOON[k].n}${g.boon[k] ? `　<small>いま ${g.boon[k]}つ</small>` : ''}</b>${E.BOON[k].d}</button>`).join('')}</div>`, { t: (k) => runGo(E.nextRun(g, k)) }); }

  // ---------- 操作：画面をなぞった分だけ、クレーンが動く。下ろす・はなすは、ボタンで ----------
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / U, (e.clientY - r.top - oy) / U]; };
  cv.addEventListener('pointerdown', (e) => {
    if (drag) return; if (rooming()) { const [x, y] = at(e); let b = null, d = 46; for (const q of E.things(G)) { const l = Math.hypot(q.x - x, q.y - y); if (l < d) { d = l; b = q; } } if (!b) return; holdBack(); drag = { id: e.pointerId, j: E.pinch(G, b, Math.abs(x - b.x) < 24 && Math.abs(y - b.y) < 24 ? x : b.x, Math.abs(x - b.x) < 24 && Math.abs(y - b.y) < 24 ? y : b.y) }; drag.j.h.x = x; drag.j.h.y = y; snd('stick'); }
    else if (playing()) { holdBack(); went = true; drag = { id: e.pointerId, x: e.clientX, m: 0 }; } else return; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ }
  });
  cv.addEventListener('pointermove', (e) => { const d = drag; if (!d || d.id !== e.pointerId) return; if (d.j) { const [x, y] = at(e); d.j.h.x = cl(x, 16, V - 16); d.j.h.y = cl(y, -G.H + 20, -6); G.rest = false; G.calm = 0; return; } if (!playing()) return; const dx = (e.clientX - d.x) / U * 1.25; d.x = e.clientX; d.m += Math.abs(dx); if (E.canMove(G)) { E.move(G, G.tx + dx); if (d.m > 46 && G.phase === 'move') tell(1); } });
  const upD = (e) => { if (!drag || drag.id !== e.pointerId) return; if (drag.j) { G.W.js = []; G.rest = false; G.calm = 0; } drag = null; stir(900); }; cv.addEventListener('pointerup', upD); cv.addEventListener('pointercancel', upD);
  $('goBtn').addEventListener('click', main); $('tenBtn').addEventListener('click', clerkNow); $('craneBtn').addEventListener('click', () => { if (!playing()) return; if (G.phase !== 'move') { toast('クレーンが止まっているときに、取りかえられます'); return; } snd('tap'); showCrane(); });
  addEventListener('keydown', (e) => { if (!playing()) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { E.move(G, G.tx + (e.key === 'ArrowLeft' ? -12 : 12)); stir(900); } else if (e.repeat) return; else if ((e.key === ' ' || e.key === 'ArrowDown') && e.target.tagName !== 'BUTTON') { main(); e.preventDefault(); } else if (e.key === 'Escape') showMenu(false); });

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
    const c = newCan(w * 2, h * 2), g = c.getContext('2d'); c.style.width = w + 'px'; c.style.height = h + 'px'; g.scale(2, 2); g.translate(w / 2, h / 2); const [t, k, v] = id.split(':');
    if (t === 'k') { const q = K[k], x0 = Math.min(...q.s.map((p) => Math.min(p[0], p[2]) - p[4])), x1 = Math.max(...q.s.map((p) => Math.max(p[0], p[2]) + p[4])), y0 = Math.min(...q.s.map((p) => Math.min(p[1], p[3]) - p[4])), y1 = Math.max(...q.s.map((p) => Math.max(p[1], p[3]) + p[4])), z = Math.min((w - 3) / (x1 - x0 + 5), (h - 3) / (y1 - y0 + 7), 2); g.scale(z, z); g.translate(-(x0 + x1) / 2 + q.q.cx, -(y0 + y1) / 2 + q.q.cy); A.prize(g, k, K, !!v); } else if (t === 'any') { g.scale(h / 60, h / 60); g.translate(0, 4); A.any(g); } else if (t === 'c') { const s = h / (E.CR[k].one ? 52 : 118 * E.CR[k].z); g.scale(s, s); g.translate(0, E.CR[k].one ? 1 : -32 * E.CR[k].z); A.crane(g, k, E.CR); } else if (t === 'f') { g.scale(h / 58, h / 58); A.gimmick(g, k, K); }
    else if (t === 'ttl') { const q = (n, x, y, z, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); A.prize(g, n, K); g.restore(); }; g.save(); g.translate(-10, -36); g.scale(0.72, 0.72); A.crane(g, 'futsu', E.CR, 0.14); g.restore(); q('usagi', -10, 0, 0.66, 0.08); q('kuma', -86, 30, 0.8, -0.2); q('buta', -48, 34, 0.74, 0.14); q('kaeru', 34, 33, 0.72, -0.1); q('peng', 76, 24, 0.7, 0.16); q('hiyoko', 108, 37, 0.8, 0); }
    else if (t === 'pl') { const q = E.room([], 300, +k); g.scale(w / 360, w / 360); g.translate(-180, 110); A.cabinet(g, q, E); }
    return c;
  }
  function ask(html, a) { card.innerHTML = html; acts = a; card.querySelectorAll('[data-p]').forEach((e) => { const [id, w, h] = e.dataset.p.split('|'); e.replaceWith(pic(id, +w, +h)); }); drag = null; sheet.hidden = false; card.scrollTop = 0; drawnAt = -1e4; }
  function shut() { sheet.hidden = true; drawnAt = -1e4; lastT = 0; stir(900); }
  card.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (!q || q.disabled) return; const f = acts[q.dataset.a]; if (f) { snd('tap'); holdBack(); f(q.dataset.v, q); } });
  let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1200 + t.length * 50); }
  const backBtn = '<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>', home = () => showMenu(menuFirst);
  function resume(d) { G = E.unpack(d, tall()); play0(); if (!news()) say('つづき！', `のこり ${G.plays}回です`, 1.2); }
  function showMenu(first) {
    menuFirst = first; if (phase === 'room') leave(); const on = phase === 'play' && G && !G.over; if (on) persist(); const cur = on ? G : null, st = save.game, rn = save.run, nm = (r, n, p) => `${r ? `どこまでも ${r.lv}回め` : `ステージ ${n}`}　のこり${p}回`, go = cur ? nm(cur.run, cur.S.n, cur.plays) : st ? nm(0, st.S.n, st.plays) : `ステージ ${save.cur}`, lock2 = save.stars.length < 6;
    ask(`<div class="title"><span data-p="ttl|290|124"></span></div><h2>${first ? 'ゆらゆらクレーン' : 'メニュー'}</h2>${save.stars ? `<p class="sub">★ ${total()}　／　とった景品 ${prizes()}こ</p>` : '<p>ゆれるクレーンで、ほしい景品をつかんで、<br>とり出し口まで運びましょう。</p>'}<div class="btns"><button type="button" class="main" data-a="go">${cur || st || save.stars ? 'つづきから' : 'はじめる'}<small>${go}</small></button>${cur ? '<button type="button" data-a="new">はじめから</button>' : ''}<div class="two"><button type="button" data-a="stage">ステージ</button><button type="button" data-a="run"${lock2 ? ' disabled' : ''}>どこまでも<small>${lock2 ? 'ステージ6クリアで' : rn && !(cur && cur.run) ? `つづき ${rn.run.lv}回め` : '記録に挑戦'}</small></button><button type="button" data-a="room"${save.room.length ? '' : ' disabled'}>かざりべや<small>${save.room.length ? '景品で遊ぶ' : '景品をとると'}</small></button><button type="button" data-a="book">景品ずかん<small>${Object.keys(save.got).length}種類</small></button><button type="button" data-a="gim">しかけずかん</button><button type="button" data-a="how">あそびかた</button><button type="button" data-a="sound">音　${save.sound ? 'あり' : 'なし'}</button></div>${accountBtn()}</div>`, {
      go: () => { if (cur) { shut(); went = true; if (!news()) say('つづき！', '', 0.9); } else if (st) resume(st); else if (!save.told.how) { save.told.how = 1; showHow(true); } else begin(save.cur); }, new: () => (cur.run ? runGo(E.newRun()) : begin(cur.S.n)), stage: () => showStage(Math.floor((save.cur - 1) / 20)), run: () => showRun(), room: showRoom, book: showBook, gim: showGim, how: () => showHow(false), account: accountAct, sound: () => { save.sound = !save.sound; persist(); snd('tap'); showMenu(first); }
    });
  }
  function showHow(go) { ask(`<h2>あそびかた</h2><ul class="help"><li>画面を<b>左右になぞる</b>と、なぞった分だけクレーンが動きます。</li><li>「<b>おろす</b>」を押すと、つめが下りて、つかみます。途中で「とめる」を押すと、その高さでつかみます。</li><li>つかんだら、とり出し口の上まで運んで「<b>はなす</b>」を押します。急に動かすと、大きくゆれます。</li><li>運んでいる間は、つかむ力がだんだん弱くなります。上のゲージが目じるしです。</li><li>上の「おだい」の景品を、回数がなくなるまでにとれば、クリアです。</li><li>「<b>店員さん</b>」をよぶと、おだいの景品を1つ、とりやすい所へ置き直してくれます。</li><li>「<b>クレーン</b>」で、景品に合うクレーンに取りかえられます。</li><li>とった景品は「かざりべや」にならびます。指でつまんで遊べます。</li></ul><div class="btns"><button type="button" class="main" data-a="back">${go ? 'はじめる' : 'もどる'}</button></div>`, { back: () => (go ? begin(save.cur) : home()) }); }
  function showStage(pg) { const a = pg * 20 + 1, t = top(); ask(`<h2>ステージ</h2><p class="sub">★ ${total()}　ステージは、どこまでも続きます。</p>${[0, 1].map((h) => { const s = a + h * 10, p = E.PLACES[E.placeOf(s)]; return `<h3>${s}〜${s + 9}　${s <= t ? p.n : '？？？'}</h3><div class="stages">${Array.from({ length: 10 }, (_, i) => { const n = s + i, v = +save.stars[n - 1] || 0; return `<button type="button" data-a="go" data-v="${n}" class="${n === save.cur ? 'cur' : ''}"${n > t ? ' disabled' : ''}>${n}<small>${n < t ? '★'.repeat(v) + '☆'.repeat(3 - v) : '　'}</small></button>`; }).join('')}</div>`; }).join('')}<div class="pager"><button type="button" data-a="pg" data-v="${pg - 1}"${pg ? '' : ' disabled'}>まえ</button><span>${a}〜${a + 19}</span><button type="button" data-a="pg" data-v="${pg + 1}">つぎ</button></div>${backBtn}`, { go: (n) => begin(+n), pg: (n) => showStage(Math.max(0, +n)), back: home }); }
  function showRun() { const r = save.run, c = phase === 'play' && G && !G.over && G.run; ask(`<h2>どこまでも</h2><p>おだいをこなすと、回数が少し足されて、力が1つふえます。何回こなせるかに挑戦しましょう。</p><p class="sub">きろく　${save.best}回　／　いちばん多くとった数　${save.bestP}こ</p><div class="btns">${c || r ? `<button type="button" class="main" data-a="on">つづきから<small>${(c || r.run).lv}回め</small></button><button type="button" data-a="new">はじめから</button>` : '<button type="button" class="main" data-a="new">はじめる</button>'}<button type="button" data-a="back">もどる</button></div>`, { on: () => (c ? shut() : resume(r)), new: () => runGo(E.newRun()), back: home }); }
  function showCrane() { const t = Math.max(top(), save.cur); ask(`<h2>クレーンをえらぶ</h2><div class="pick">${Object.keys(E.CR).map((k) => { const c = E.CR[k], on = c.at <= t; return `<button type="button" class="me${k === G.crane ? ' cur' : ''}" data-a="c" data-v="${k}"${on ? '' : ' disabled'}>${on ? `<span data-p="c:${k}|72|64"></span>` : '<span class="q">？</span>'}<span><b>${on ? c.n : '？？？'}</b>${on ? c.d : `ステージ${c.at}で使えます`}</span></button>`; }).join('')}</div>${backBtn}`, { c: (k) => { if (E.setCrane(G, k)) { save.crane = k; persist(); } shut(); hud(true); float(E.CR[k].n, 180, -G.H * 0.55, 20, '#ffe04a'); }, back: shut }); }
  function showBook() { const ks = Object.keys(K).filter((k) => !K[k].sp || k === 'zen' || k === 'obako'); ask(`<h2>景品ずかん</h2><p class="sub">${ks.filter((k) => save.got[k]).length} ／ ${ks.length}種類　とった数 ${prizes()}こ</p><div class="kinds">${ks.map((k) => (save.seen[k] || save.got[k] ? `<div><span data-p="k:${k}|64|58"></span><p><b>${K[k].n}</b><i>${E.G4[K[k].g]}・${K[k].m < 0.6 ? 'とても軽い' : K[k].m < 1 ? '軽い' : K[k].m < 1.4 ? 'ふつうの重さ' : K[k].m < 1.9 ? '重い' : 'とても重い'}　とった数 ${save.got[k] || 0}</i>${K[k].d}</p></div>` : `<div><span class="q">？</span><p class="sub">ステージ${K[k].at}あたりから出ます</p></div>`)).join('')}</div>${backBtn}`, { back: home }); }
  function showGim() { ask(`<h2>しかけずかん</h2><div class="kinds">${Object.keys(E.F).map((k) => (save.seen['f_' + k] ? `<div><span data-p="f:${k}|88|48"></span><p><b>${E.F[k].n}</b>${E.F[k].d}</p></div>` : `<div><span class="q">？</span><p class="sub">ステージ${E.F[k].at}で出ます</p></div>`)).join('')}</div>${backBtn}`, { back: home }); }
  // かざりべや：とった景品（新しいほうから24こ）が積みかさなる。指でつまんで動かせる
  let back = null;
  function showRoom() { back = phase === 'play' && G && !G.over ? G : null; document.body.classList.add('room'); layout(); G = E.room(save.room, tall(), cl(save.wall, 0, walls() - 1)); phase = 'room'; parts = []; floats = []; msg = null; drag = null; lastT = 0; fit(); shut(); if (!save.told.room) { save.told.room = 1; toast('景品を、指でつまんで動かせます'); } }
  const walls = () => Math.min(E.PLACES.length, 1 + Math.floor((top() - 1) / 10));
  function leave() { document.body.classList.remove('room'); drag = null; G = back; phase = back ? 'play' : 'none'; back = null; layout(); hud(true); }
  $('wallBtn').addEventListener('click', () => { if (!rooming()) return; snd('tap'); if (walls() < 2) { toast('ステージ11まで進むと、もようがふえます'); return; } save.wall = (G.S.place + 1) % walls(); G.S.place = save.wall; persist(); fit(); }); $('shakeBtn').addEventListener('click', () => { if (!rooming()) return; snd('boom'); for (const b of E.things(G)) { b.vx += (Math.random() - 0.5) * 500; b.vy -= 250 + Math.random() * 350; b.w += (Math.random() - 0.5) * 8; } G.rest = false; G.calm = 0; }); $('outBtn').addEventListener('click', () => { snd('tap'); showMenu(menuFirst); });

  let held = false;
  function holdBack() { if (held) return; try { history.pushState({ crane: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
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
    if (window.SiteCloud) return window.SiteCloud.open('crane'); if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); return id ? db.doc('data/users/' + id + '/crane') : null;
  }
  const progress = (x) => String(x.stars || '').length * 1000 + sum(x.stars) + Object.values(x.got || {}).reduce((a, b) => a + b, 0) / 1e4;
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
  function open() { phase = 'none'; G = null; went = false; msg = null; document.body.classList.remove('room'); fit(); $('name').textContent = save.cur; $('left').textContent = '－'; $('gotN').textContent = 0; }
  function start(data) {
    let s = data && data.save; if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true; const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    layout(); G = demo(); hud(true); G = null; layout(); open(); new ResizeObserver(layout).observe($('table')); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawnAt = -1e4; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && (playing() || rooming())) showMenu(false); });
    requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
