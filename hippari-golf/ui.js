// ひっぱりゴルフ：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => roll || trail.length || pop.size || parts.length || (sink && sink.t < 1);
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : (st && st.c.items.some((o) => o.k === 'mill' || o.k === 'gate')) && sheet.hidden ? 30 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine, Balls = window.Balls;
  const $ = (id) => document.getElementById(id);
  const KEY = 'hippari-golf-v1', TAU = Math.PI * 2, PER = 5, PERT = 10;   // 星PERこで玉のきせかえ、コインPERTまいで玉のしっぽが、1つ増える
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, ball: 0, tail: 0, coins: {}, coinX: 0, one: { best: 0, plays: 0 }, games: { level: null, daily: null, round: null, one: null },
    daily: { stars: 0, streak: 0, last: '', days: 0, total: 0 }, round: { best: 0, plays: 0 }, stats: { shots: 0, cleared: 0, ones: 0, walls: 0, ponds: 0 }, at: 0 });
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
    for (const k of ['daily', 'round', 'one', 'stats', 'games', 'stars', 'told', 'coins']) out[k] = Object.assign(fresh()[k], s[k] || {});
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 景色（10コースごとに変わる） ----------
  // [名前, 外の色, 外のもよう, しば1, しば2, わくの上, わくの横, かざり]
  const THEMES = [
    ['みなとの公園', '#56b4e2', '#76c8ee', '#86d873', '#79cd67', '#d9954f', '#8f5a2a', 'sea'], ['おかの牧場', '#a9d977', '#bbe58c', '#6fcb69', '#64c05f', '#f3ead6', '#b09a72', 'tree'],
    ['さばく', '#efcb86', '#f6daa2', '#9fd070', '#94c665', '#c9683f', '#83391c', 'cactus'], ['ゆきの国', '#cfe6f3', '#e4f2fa', '#8fd6b4', '#83cba8', '#5f8fd6', '#345c9c', 'snow'],
    ['おかしの国', '#ffc3d6', '#ffd6e4', '#b8e88f', '#acde83', '#ff7fa6', '#b9446c', 'candy'], ['よるの遊園地', '#2a2f63', '#353c78', '#4aa87a', '#429c70', '#ffb83f', '#b06a10', 'light'],
    ['火山', '#6b3b3b', '#7d4844', '#8bbf6a', '#80b35f', '#4b4148', '#241d22', 'lava'], ['うちゅう', '#1b1a42', '#26245a', '#7a86d8', '#6f7bcd', '#d6dcf2', '#7d86b2', 'space'],
    ['さくらの庭', '#cfe8b8', '#ddf1cb', '#8ad27c', '#7fc771', '#b5483f', '#6f2822', 'sakura'], ['あきの森', '#d9a860', '#e4b974', '#a9bf5c', '#9eb453', '#8a5b3c', '#4f3120', 'autumn']
  ];
  const themeNo = () => (st.mode === 'round' || st.mode === 'one' ? (st.seed + st.hole) >>> 0 : st.mode === 'daily' ? E.hash(st.day) : Math.floor((st.level - 1) / 10)) % THEMES.length;
  const oval = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  const DECO = {
    sakura: (g, u, i) => { if (i % 4 === 3) { oval(g, 0, u * 0.2, u * 0.3, u * 0.1, 'rgba(0,0,0,.14)'); g.fillStyle = '#9aa0a8'; g.fillRect(-u * 0.07, -u * 0.05, u * 0.14, u * 0.26); rr(g, -u * 0.2, -u * 0.3, u * 0.4, u * 0.24, u * 0.04, '#c3c8cf'); rr(g, -u * 0.1, -u * 0.25, u * 0.2, u * 0.14, u * 0.02, '#ffe08a'); g.beginPath(); g.moveTo(-u * 0.32, -u * 0.28); g.lineTo(0, -u * 0.5); g.lineTo(u * 0.32, -u * 0.28); g.fillStyle = '#878d96'; g.fill(); return; } oval(g, 0, u * 0.3, u * 0.36, u * 0.11, 'rgba(0,0,0,.14)'); g.fillStyle = '#7a4a3a'; g.fillRect(-u * 0.06, -u * 0.05, u * 0.12, u * 0.36); for (const [x, y, q] of [[-0.2, -0.16, 0.25], [0.2, -0.16, 0.25], [0, -0.36, 0.28]]) oval(g, x * u, y * u, q * u, q * u * 0.92, '#ffb3cd'); for (const [x, y] of [[-0.22, -0.2], [0.12, -0.4], [0.24, -0.12], [-0.06, -0.24]]) oval(g, x * u, y * u, u * 0.06, u * 0.05, '#ffe3ec'); },
    autumn: (g, u, i) => { if (i % 4 === 2) { oval(g, 0, u * 0.24, u * 0.22, u * 0.08, 'rgba(0,0,0,.16)'); rr(g, -u * 0.08, -u * 0.05, u * 0.16, u * 0.3, u * 0.06, '#fff2d8'); g.beginPath(); g.ellipse(0, 0, u * 0.28, u * 0.24, 0, Math.PI, 0); g.fillStyle = '#d8453a'; g.fill(); for (const [x, y] of [[-0.13, -0.08], [0.1, -0.12]]) oval(g, x * u, y * u, u * 0.045, u * 0.04, '#fff'); return; } const c = [['#d9582f', '#f08a4a'], ['#e6a21f', '#f8cc5a'], ['#b8433a', '#de7560']][i % 3]; oval(g, 0, u * 0.3, u * 0.36, u * 0.11, 'rgba(60,30,0,.18)'); g.fillStyle = '#6d452c'; g.fillRect(-u * 0.06, -u * 0.05, u * 0.12, u * 0.36); oval(g, 0, -u * 0.25, u * 0.37, u * 0.37, c[0]); oval(g, -u * 0.12, -u * 0.36, u * 0.14, u * 0.12, c[1]); },
    sea: (g, u, i) => { if (i % 3 === 0) { oval(g, 0, u * 0.12, u * 0.5, u * 0.16, 'rgba(255,255,255,.5)'); g.beginPath(); g.moveTo(-u * 0.45, 0); g.lineTo(u * 0.45, 0); g.lineTo(u * 0.28, u * 0.2); g.lineTo(-u * 0.28, u * 0.2); g.fillStyle = '#e8604f'; g.fill(); g.beginPath(); g.moveTo(0, -u * 0.05); g.lineTo(0, -u * 0.75); g.lineTo(u * 0.4, -u * 0.05); g.fillStyle = '#fff'; g.fill(); } else { g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = u * 0.07; g.lineCap = 'round'; for (const y of [0, 0.22]) { g.beginPath(); g.moveTo(-u * 0.35 + y * u, y * u); g.quadraticCurveTo(-u * 0.15 + y * u, y * u - u * 0.13, u * 0.05 + y * u, y * u); g.quadraticCurveTo(u * 0.2 + y * u, y * u - u * 0.13, u * 0.4, y * u); g.stroke(); } } },
    tree: (g, u, i) => { oval(g, 0, u * 0.3, u * 0.38, u * 0.12, 'rgba(0,0,0,.15)'); g.fillStyle = '#8a5a34'; g.fillRect(-u * 0.07, -u * 0.05, u * 0.14, u * 0.36); if (i % 2) { oval(g, 0, -u * 0.25, u * 0.38, u * 0.38, '#3f9a4c'); oval(g, -u * 0.12, -u * 0.36, u * 0.14, u * 0.12, '#6fc268'); } else { for (const [y, w] of [[0.05, 0.42], [-0.2, 0.34], [-0.42, 0.24]]) { g.beginPath(); g.moveTo(-w * u, y * u); g.lineTo(0, y * u - u * 0.4); g.lineTo(w * u, y * u); g.fillStyle = '#2f8450'; g.fill(); } } },
    cactus: (g, u, i) => { oval(g, 0, u * 0.32, u * 0.34, u * 0.1, 'rgba(0,0,0,.14)'); if (i % 3 === 0) { oval(g, 0, u * 0.12, u * 0.36, u * 0.24, '#b98a5c'); oval(g, -u * 0.08, u * 0.03, u * 0.2, u * 0.1, '#d6ad80'); return; } g.strokeStyle = '#3f9a5a'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = u * 0.24; g.beginPath(); g.moveTo(0, u * 0.25); g.lineTo(0, -u * 0.5); g.stroke(); g.lineWidth = u * 0.15; g.beginPath(); g.moveTo(0, 0); g.lineTo(-u * 0.32, 0); g.lineTo(-u * 0.32, -u * 0.25); g.moveTo(0, -u * 0.12); g.lineTo(u * 0.3, -u * 0.12); g.lineTo(u * 0.3, -u * 0.36); g.stroke(); oval(g, 0, -u * 0.64, u * 0.1, u * 0.08, '#ff7fa0'); },
    snow: (g, u, i) => { oval(g, 0, u * 0.3, u * 0.38, u * 0.12, 'rgba(40,80,120,.16)'); if (i % 3 === 0) { oval(g, 0, u * 0.1, u * 0.3, u * 0.28, '#fff'); oval(g, 0, -u * 0.28, u * 0.21, u * 0.2, '#fff'); oval(g, -u * 0.07, -u * 0.3, u * 0.03, u * 0.04, '#333'); oval(g, u * 0.07, -u * 0.3, u * 0.03, u * 0.04, '#333'); oval(g, 0, -u * 0.22, u * 0.07, u * 0.03, '#ff8a3d'); g.fillStyle = '#e8604f'; g.fillRect(-u * 0.2, -u * 0.13, u * 0.4, u * 0.08); return; } for (const [y, w] of [[0.18, 0.42], [-0.08, 0.34], [-0.32, 0.24]]) { g.beginPath(); g.moveTo(-w * u, y * u); g.lineTo(0, y * u - u * 0.4); g.lineTo(w * u, y * u); g.fillStyle = '#4c9b86'; g.fill(); g.beginPath(); g.moveTo(-w * u * 0.5, y * u - u * 0.2); g.lineTo(0, y * u - u * 0.4); g.lineTo(w * u * 0.5, y * u - u * 0.2); g.fillStyle = '#fff'; g.fill(); } },
    candy: (g, u, i) => { if (i % 2) { g.fillStyle = '#fff'; g.fillRect(-u * 0.04, 0, u * 0.08, u * 0.42); for (let k = 4; k > 0; k--) oval(g, 0, -u * 0.16, u * 0.09 * k, u * 0.09 * k, k % 2 ? '#fff' : ['#ff6f9a', '#6fc8ff', '#ffb93f'][i % 3]); } else { oval(g, 0, u * 0.2, u * 0.36, u * 0.12, 'rgba(120,40,70,.15)'); g.beginPath(); g.moveTo(-u * 0.3, -u * 0.02); g.lineTo(u * 0.3, -u * 0.02); g.lineTo(u * 0.2, u * 0.28); g.lineTo(-u * 0.2, u * 0.28); g.fillStyle = '#c98a4b'; g.fill(); oval(g, 0, -u * 0.08, u * 0.34, u * 0.2, '#fff4d8'); oval(g, 0, -u * 0.26, u * 0.22, u * 0.15, '#fff4d8'); oval(g, 0, -u * 0.42, u * 0.09, u * 0.09, '#f0465e'); } },
    light: (g, u, i) => { if (i % 3) { oval(g, 0, 0, u * 0.05 + i % 2 * u * 0.04, u * 0.05 + i % 2 * u * 0.04, '#ffe9a0'); return; } g.strokeStyle = '#6c74c4'; g.lineWidth = u * 0.06; g.beginPath(); g.arc(0, -u * 0.1, u * 0.42, 0, TAU); g.moveTo(-u * 0.25, u * 0.45); g.lineTo(0, -u * 0.1); g.lineTo(u * 0.25, u * 0.45); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; g.moveTo(-Math.cos(a) * u * 0.42, -u * 0.1 - Math.sin(a) * u * 0.42); g.lineTo(Math.cos(a) * u * 0.42, -u * 0.1 + Math.sin(a) * u * 0.42); } g.stroke(); for (let k = 0; k < 8; k++) oval(g, Math.cos(k * TAU / 8) * u * 0.42, -u * 0.1 + Math.sin(k * TAU / 8) * u * 0.42, u * 0.09, u * 0.09, ['#ff6b8a', '#ffd83f', '#6fe0ff', '#8ee38e'][k % 4]); },
    lava: (g, u, i) => { if (i % 2) { oval(g, 0, u * 0.05, u * 0.42, u * 0.2, '#ff7a33'); oval(g, -u * 0.05, u * 0.03, u * 0.26, u * 0.11, '#ffc64a'); } else { g.beginPath(); g.moveTo(-u * 0.45, u * 0.3); g.lineTo(-u * 0.14, -u * 0.35); g.lineTo(u * 0.14, -u * 0.35); g.lineTo(u * 0.45, u * 0.3); g.fillStyle = '#4a2b2d'; g.fill(); oval(g, 0, -u * 0.34, u * 0.15, u * 0.06, '#ff8a3d'); } },
    space: (g, u, i) => { if (i % 3) { oval(g, 0, 0, u * 0.045, u * 0.045, '#fff'); oval(g, u * 0.3, u * 0.2, u * 0.03, u * 0.03, '#c9c6ff'); return; } const c = [['#e58ac0', '#ffc6e4'], ['#e8a45c', '#ffd9a0'], ['#5cc8d8', '#b0eef5']][i % 9 / 3 | 0]; oval(g, 0, 0, u * 0.3, u * 0.3, c[0]); oval(g, -u * 0.08, -u * 0.1, u * 0.14, u * 0.09, c[1], -0.4); g.beginPath(); g.ellipse(0, 0, u * 0.48, u * 0.13, -0.3, 0.1, Math.PI - 0.1); g.strokeStyle = c[1]; g.lineWidth = u * 0.06; g.stroke(); }
  };

  // ---------- 配置と、動かない絵（1回だけ描いておく） ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, U = 40, ox = 0, oy = 0, under = null, over = null;
  const X = (x) => ox + x * U, Y = (y) => oy + y * U;
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return;
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (st) paintCourse();
  }
  function paintCourse() {
    const c = st.c, [x0, y0, x1, y1] = c.box, T = THEMES[themeNo()];
    U = Math.min((W - 28) / (x1 - x0), (H - 46) / (y1 - y0), 74); ox = (W - U * (x1 - x0)) / 2 - x0 * U; oy = (H - U * (y1 - y0)) / 2 - y0 * U + 4;
    const no = st.level || (st.seed % 97) + st.hole * 7; const lay = () => { const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; const g = k.getContext('2d'); g.scale(dpr, dpr); return [k, g]; };
    // 地面
    const [fl, f] = lay(), M = E.M;
    for (const [x, y] of c.cells) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { f.fillStyle = (i + j) % 2 ? T[3] : T[4]; f.fillRect(X(x * M + i) - 0.5, Y(y * M + j) - 0.5, U + 1, U + 1); }
    f.save(); f.globalCompositeOperation = 'source-atop';
    for (const o of c.items) {
      const x = X(o.x), y = Y(o.y);
      if (o.k === 'ice') { rr(f, x - U, y - U, U * 2, U * 2, 0, '#c9eefb'); f.strokeStyle = 'rgba(255,255,255,.9)'; f.lineWidth = U * 0.06; f.lineCap = 'round'; for (const [a, b, s] of [[-0.6, -0.3, 0.5], [0.1, -0.6, 0.35], [-0.1, 0.35, 0.6], [0.45, 0.1, 0.3]]) { f.beginPath(); f.moveTo(x + a * U, y + b * U); f.lineTo(x + (a + s * 0.6) * U, y + (b - s * 0.6) * U); f.stroke(); } }
      if (o.k === 'slope') { const g = f.createLinearGradient(x - E.DX[o.d] * U, y - E.DY[o.d] * U, x + E.DX[o.d] * U, y + E.DY[o.d] * U); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(0,50,30,.32)'); f.fillStyle = g; f.fillRect(x - U * 0.95, y - U * 0.95, U * 1.9, U * 1.9); }
      if (o.k === 'sand') { oval(f, x, y, o.a * U, o.b * U, '#cfa75c'); oval(f, x, y + U * 0.05, o.a * U * 0.93, o.b * U * 0.9, '#f1d897'); for (let i = 0; i < 9; i++) oval(f, x + Math.cos(i * 2.4) * o.a * U * (0.2 + i * 0.07), y + Math.sin(i * 2.4) * o.b * U * (0.2 + i * 0.07), U * 0.025, U * 0.02, '#c9a258'); }
      if (o.k === 'pond') { oval(f, x, y, o.a * U * 1.12, o.b * U * 1.12, '#e8dcae'); oval(f, x, y, o.a * U, o.b * U, '#1f78b8'); oval(f, x, y + U * 0.05, o.a * U * 0.94, o.b * U * 0.9, '#3f9fdc'); }
    }
    f.restore();
    f.globalCompositeOperation = 'destination-out'; for (const [cx, cy, a, b] of c.corners) { f.beginPath(); f.moveTo(X(cx) + (a > 0 ? -1 : 1), Y(cy) + (b > 0 ? -1 : 1)); f.lineTo(X(cx + a), Y(cy) + (b > 0 ? -1 : 1)); f.lineTo(X(cx) + (a > 0 ? -1 : 1), Y(cy + b)); f.closePath(); f.fill(); } f.globalCompositeOperation = 'source-over';
    // わくの影（コースの上に落ちる）
    f.save(); f.globalCompositeOperation = 'source-atop'; f.strokeStyle = 'rgba(0,40,20,.2)'; f.lineWidth = U * 0.2; f.lineCap = 'round'; for (const s of c.walls) { f.beginPath(); f.moveTo(X(s[0]) + U * 0.1, Y(s[1]) + U * 0.14); f.lineTo(X(s[2]) + U * 0.1, Y(s[3]) + U * 0.14); f.stroke(); } f.restore();
    // 外の景色
    let g; [under, g] = lay();
    g.fillStyle = T[1]; g.fillRect(0, 0, W, H); const R = E.rng(no * 31 + 7); g.fillStyle = T[2];
    for (let i = 0; i < 26; i++) oval(g, R() * W, R() * H, 14 + R() * 40, 6 + R() * 14, T[2]);
    const inside = (px, py) => c.cells.some(([x, y]) => px > X(x * M) - U * 0.75 && px < X(x * M + M) + U * 0.75 && py > Y(y * M) - U * 0.8 && py < Y(y * M + M) + U * 1.1);
    const du = Math.max(26, Math.min(46, U)); const spots = []; for (let i = 0; i < 240 && spots.length < 16; i++) { const px = R() * W, py = 24 + R() * (H - 40); if (!inside(px, py) && !spots.some((s) => Math.hypot(s[0] - px, s[1] - py) < du * 1.35)) spots.push([px, py]); }
    spots.sort((a, b) => a[1] - b[1]).forEach(([px, py], i) => { g.save(); g.translate(px, py); DECO[T[7]](g, du, i + no); g.restore(); });
    const shade = document.createElement('canvas'); shade.width = fl.width; shade.height = fl.height; const sg = shade.getContext('2d'); sg.drawImage(fl, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#000'; sg.fillRect(0, 0, shade.width, shade.height);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.2; g.drawImage(shade, 0, U * 0.42 * dpr); g.globalAlpha = 1;
    sg.fillStyle = T[6]; sg.fillRect(0, 0, shade.width, shade.height); for (let k = 5; k > 0; k--) g.drawImage(shade, 0, U * 0.05 * k * dpr); g.drawImage(fl, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // わく（横の面を先に、上の面をあとに）
    const beam = (g2, dy, col, w) => { g2.strokeStyle = col; g2.lineWidth = w; g2.lineCap = g2.lineJoin = 'round'; g2.beginPath(); for (const s of c.walls) { g2.moveTo(X(s[0]), Y(s[1]) + dy); g2.lineTo(X(s[2]), Y(s[3]) + dy); } g2.stroke(); };
    let o; [over, o] = lay(); const th = U * E.WT * 2.3;
    beam(g, 0, T[6], th); beam(o, U * 0.03, T[6], th); beam(o, -U * 0.05, T[6], th); beam(o, -U * 0.11, T[5], th); beam(o, -U * 0.14, 'rgba(255,255,255,.35)', th * 0.28);
    document.documentElement.style.setProperty('--bg', ['#1c6ea4', '#3c7a3a', '#a8622f', '#3f6f9e', '#b04a74', '#191d47', '#3a2024', '#121130', '#5d7f45', '#7a4a26'][themeNo()]);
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
    if (kind === 'hit') { tone(900, 300, 0.05, 0, 'triangle', 0.12 + 0.15 * n); tone(220, 110, 0.09, 0, 'sine', 0.12 + 0.12 * n); }
    else if (kind === 'wall') tone(260, 170, 0.06, 0, 'triangle', Math.min(0.2, 0.03 + n * 0.02));
    else if (kind === 'wood') tone(360, 200, 0.07, 0, 'triangle', Math.min(0.2, 0.04 + n * 0.02));
    else if (kind === 'bump') tone(520, 1040, 0.12, 0, 'square', 0.06);
    else if (kind === 'warp') { tone(300, 1200, 0.2, 0, 'sine', 0.12); tone(1200, 500, 0.2, 0.15, 'sine', 0.1); }
    else if (kind === 'jump') tone(320, 980, 0.22, 0, 'sine', 0.16);
    else if (kind === 'crash') { tone(420, 90, 0.12, 0, 'sawtooth', 0.09); tone(700, 160, 0.09, 0.03, 'triangle', 0.14); }
    else if (kind === 'coin') { tone(988, 988, 0.07, 0, 'square', 0.05); tone(1319, 1319, 0.2, 0.07, 'square', 0.05); }
    else if (kind === 'miss') tone(330, 150, 0.3, 0, 'triangle', 0.16);
    else if (kind === 'dash') tone(300, 900, 0.2, 0, 'sawtooth', 0.06);
    else if (kind === 'pond') { tone(500, 120, 0.25, 0, 'sine', 0.2); tone(900, 300, 0.12, 0.06, 'sine', 0.08); }
    else if (kind === 'cup') [0, 0.07, 0.14].forEach((a, i) => tone(500 - i * 60, 420 - i * 60, 0.07, a, 'triangle', 0.16));
    else if (kind === 'tool') tone(520, 1040, 0.14, 0, 'sine', 0.14);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- ひっぱって打つ ----------
  let clock = 0, roll = null, drag = null, hint = null, kb = null, sink = null, acc = 0, fast = false;
  const pop = new Map(); let parts = [], trail = [], steps = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canHit = () => st && live(st) && !busy && !roll && !sink && sheet.hidden;
  const pull = () => Math.min(170, Math.max(120, Math.min(W, H) * 0.42));
  function shotOf() {
    if (kb) return kb;
    if (!drag) return null;
    const dx = drag.x0 - drag.x, dy = drag.y0 - drag.y, l = Math.hypot(dx, dy); if (l < 14) return null;
    let a = Math.atan2(dy, dx), pow = Math.min(1, (l - 14) / pull());
    if (hint) { let d = (a - hint[0]) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; if (Math.abs(d) < 0.075 && Math.abs(pow - hint[1]) < 0.09) { a = hint[0]; pow = hint[1]; } }
    return [a, pow];
  }
  cv.addEventListener('pointerdown', (e) => { if (roll) { if (!demo) fast = true; return; } if (!canHit() || drag) return; kb = null; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* なくてもよい */ } drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', (e) => { if (drag && drag.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY; } });
  cv.addEventListener('pointerup', (e) => { if (!drag || drag.id !== e.pointerId) return; drag.x = e.clientX; drag.y = e.clientY; const s = shotOf(); drag = null; if (s) hit(s); });
  cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('keydown', (e) => {
    if (!canHit()) return; const k = e.key;
    if (k.startsWith('Arrow')) { kb = kb || [-Math.PI / 2, 0.5]; if (k === 'ArrowLeft') kb[0] -= 0.05; if (k === 'ArrowRight') kb[0] += 0.05; if (k === 'ArrowUp') kb[1] = Math.min(1, kb[1] + 0.04); if (k === 'ArrowDown') kb[1] = Math.max(0.02, kb[1] - 0.04); e.preventDefault(); }
    else if ((k === ' ' || k === 'Enter') && kb) { const s = kb; kb = null; hit(s); e.preventDefault(); }
  });
  function lockAt(b) { for (const o of st.c.items) if (o.k === 'warp' && Math.hypot(o.x - b.x, o.y - b.y) < 0.62) b.lock = o.id; return b; }
  function hit([a, pow]) {
    if (!canHit()) return;
    roll = lockAt(E.ballAt(st.p)); E.launch(roll, a, pow); acc = 0; fast = false; trail = []; hint = null; st.n++; save.stats.shots++; snd('hit', pow); hud(); persist();
  }
  const mend = (c) => { for (const o of c.items) delete o.dead; return c; };   // こわれた箱をもとにもどす
  function rolled(r) {
    if (st.mode === 'one' && r !== 'cup') { miss(r); return; }
    if (r === 'cup') { sink = { x: roll.x, y: roll.y, t: 0 }; roll = null; snd('cup'); st.status = 'clear'; busy = true; hud(); burst(st.c.cup[0], st.c.cup[1], 26); finish(); return; }
    if (r === 'pond') { snd('pond'); for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; parts.push({ x: roll.x, y: roll.y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.2 - 2.4, t: 0, max: 0.6, c: i % 2 ? '#bfe8ff' : '#fff', g: 7 }); } save.stats.ponds++; roll = null; toast('ポチャン！ 打つ前の場所にもどります'); }
    else { st.p = [roll.x, roll.y]; roll = null; }
    persist(); hud();
    if (st.n === st.c.par + 5 && !save.told.skip) { save.told.skip = 1; toast('むずかしいときは「おてほん」が使えます'); }
  }
  // ワンショット：入らなかったとき
  async function miss(r) {
    snd(r === 'pond' ? 'pond' : 'miss'); roll = null; st.life--; st.p = st.c.start.slice(); mend(st.c);
    if (st.life > 0) { toast(st.life > 1 ? `おしい！ のこり${st.life}回` : 'おしい！ つぎが最後の1回です'); persist(); hud(); return; }
    const n = st.hole, rec = n > save.one.best, before = st; st.status = 'over'; busy = true; save.games.one = null; save.one.plays++; save.one.best = Math.max(save.one.best, n); hud(); persist(); cloudNow(); await sleep(500); busy = false; if (rec) { snd('win'); burst(st.c.cup[0], st.c.cup[1], 26); }
    dialog(`<h2>おわり</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<div class="nums" style="grid-template-columns:1fr 1fr"><div><span>入れた数</span><b>${n}コース</b></div><div><span>さいこう</span><b>${save.one.best}コース</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="look">入れ方を見る</button><button type="button" data-a="menu">メニュー</button></div>`,
    { again: () => { shut(); begin(E.newOne(seed())); }, look: () => { shut(); showWay(before); }, menu: () => { begin({ ...levelGame() }, true); showMenu(false); } });
  }
  // お手本の1打を見せてから、もとの画面にもどる
  async function showWay(g) {
    busy = true; hint = g.c.sol[0]; await sleep(900); clock = 0; roll = E.ballAt(g.c.start); E.launch(roll, hint[0], hint[1]); acc = 0; fast = false; snd('hit', hint[1]); demo = true;
    for (let i = 0; i < 40 && roll; i++) await sleep(200); demo = false; roll = null; await sleep(700); sink = null; hint = null; busy = false;
    dialog('<h2>こう打つと入ります</h2><div class="btns"><button type="button" class="main" data-a="again">もう一度ちょうせん</button><button type="button" data-a="menu">メニュー</button></div>', { again: () => { shut(); begin(E.newOne(seed())); }, menu: () => { begin({ ...levelGame() }, true); showMenu(false); } });
  }
  let demo = false;
  function burst(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 4; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: 0, max: 0.8 + Math.random() * 0.5, c: ['#ff5d73', '#ffd83f', '#4aa0ff', '#4fd07a', '#fff'][i % 5], g: 6 }); } }

  // ---------- 毎フレーム ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let last = performance.now();
  function update(dt) {
    if (roll) {
      acc += dt * (fast ? 3 : 1);
      while (acc >= E.DT && roll) {
        acc -= E.DT; const ev = [], r = E.step(st.c, roll, clock, ev); clock += E.DT;
        if (!demo) (st.c.coins || []).forEach((q, i) => { if (!(st.got >> i & 1) && Math.hypot(q[0] - roll.x, q[1] - roll.y) < 0.46) { st.got = (st.got || 0) | 1 << i; snd('coin'); for (let k = 0; k < 9; k++) { const a = k * TAU / 9; parts.push({ x: q[0], y: q[1], vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, t: 0, max: 0.4, c: k % 2 ? '#ffd83f' : '#fff', g: 0 }); } } });
        for (const q of ev) { if (q.t === 'crash') { q.o.dead = 1; snd('crash'); for (let k = 0; k < 12; k++) { const a = Math.random() * TAU, v = 1 + Math.random() * 3; parts.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t: 0, max: 0.6, c: k % 3 ? '#d9a566' : '#8f5f2f', g: 6 }); } } else if (q.t === 'wall' || q.t === 'wood') { snd(q.t, q.v); if (q.v > 1.5) { save.stats.walls++; for (let i = 0; i < 4; i++) parts.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, t: 0, max: 0.25, c: '#fff', g: 0 }); } } else { snd(q.t); if (q.o) pop.set(q.o, 0.25); if (q.t === 'warp') trail = []; } }
        trail.push([roll.x, roll.y, ++steps]); if (trail.length > 44) trail.shift();
        if (r !== 'roll') { if (demo) { if (r === 'cup') { sink = { x: roll.x, y: roll.y, t: 0 }; snd('cup'); } roll = null; } else rolled(r); }
      }
    } else { clock += dt; if (trail.length) trail.splice(0, 2); }
    for (const [o, t] of pop) { if (t - dt <= 0) pop.delete(o); else pop.set(o, t - dt); }
    if (sink) sink.t += dt;
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
  }
  const chev = (g, x, y, d, s, c) => { g.save(); g.translate(x, y); g.rotate(d * Math.PI / 2); g.beginPath(); g.moveTo(-s, s * 0.5); g.lineTo(0, -s * 0.5); g.lineTo(s, s * 0.5); g.strokeStyle = c; g.lineWidth = s * 0.55; g.lineCap = g.lineJoin = 'round'; g.stroke(); g.restore(); };
  function drawGround() {
    const mv = calm ? 0 : clock;
    for (const o of st.c.items) {
      const x = X(o.x), y = Y(o.y);
      if (o.k === 'slope') for (let i = -1; i <= 1; i++) { const k = ((i * 0.6 + mv * 0.5 + 0.9) % 1.8 + 1.8) % 1.8 - 0.9; for (const s of [-0.45, 0.45]) chev(ctx, x + (E.DX[o.d] * k + E.DY[o.d] * s) * U, y + (E.DY[o.d] * k + E.DX[o.d] * s) * U, o.d, U * 0.15, `rgba(255,255,255,${0.75 * (1 - Math.abs(k) / 0.95)})`); }
      else if (o.k === 'dash') { rr(ctx, x - U * 0.5, y - U * 0.5, U, U, U * 0.16, '#e8622f'); rr(ctx, x - U * 0.44, y - U * 0.44, U * 0.88, U * 0.88, U * 0.12, '#ff9b3d'); for (const i of [-0.25, 0.02, 0.29]) chev(ctx, x - E.DX[o.d] * i * U, y - E.DY[o.d] * i * U, o.d, U * 0.22, `rgba(255,255,255,${0.4 + 0.6 * Math.max(0, Math.sin(mv * 9 + i * 8))})`); }
      else if (o.k === 'jump') { const p = pop.get(o) ? 1.12 : 1, w = U * 0.46 * p; rr(ctx, x - w, y - w, w * 2, w * 2, U * 0.14, '#2f9e8f'); rr(ctx, x - w * 0.88, y - w * 0.88, w * 1.76, w * 1.76, U * 0.1, '#58d3bd'); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; for (const [q, l] of [[0.32, 0.07], [0.19, 0.06]]) { ctx.lineWidth = U * l; ctx.beginPath(); ctx.arc(x, y, U * q * (1 + (calm ? 0 : Math.sin(mv * 5) * 0.06)), 0, TAU); ctx.stroke(); } oval(ctx, x, y, U * 0.07, U * 0.07, '#fff'); }
      else if (o.k === 'mag') { for (let i = 0; i < 3; i++) { const k = 1 - (mv * 0.6 + i / 3) % 1; ctx.globalAlpha = Math.min(1, (1 - k) * 2) * 0.55; ctx.strokeStyle = '#c04a6a'; ctx.lineWidth = U * 0.04; ctx.beginPath(); ctx.arc(x, y, U * 0.95 * k, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; oval(ctx, x, y, U * 0.95, U * 0.95, 'rgba(220,70,110,.1)'); ctx.lineCap = 'butt'; ctx.lineWidth = U * 0.13; ctx.strokeStyle = '#e0364f'; ctx.beginPath(); ctx.arc(x, y + U * 0.04, U * 0.17, 0, Math.PI); ctx.moveTo(x - U * 0.17, y + U * 0.05); ctx.lineTo(x - U * 0.17, y - U * 0.1); ctx.moveTo(x + U * 0.17, y + U * 0.05); ctx.lineTo(x + U * 0.17, y - U * 0.1); ctx.stroke(); ctx.strokeStyle = '#f4f7fb'; ctx.beginPath(); for (const e of [-1, 1]) { ctx.moveTo(x + e * U * 0.17, y - U * 0.1); ctx.lineTo(x + e * U * 0.17, y - U * 0.21); } ctx.stroke(); }
      else if (o.k === 'pond') { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = U * 0.035; for (let i = 0; i < 2; i++) { const k = (mv * 0.35 + i * 0.5) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(x, y, o.a * U * 0.75 * k, o.b * U * 0.7 * k, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
      else if (o.k === 'warp') { const c = o.pair === 1 ? ['#6a35c9', '#b98bff'] : ['#0f7f9c', '#6fe6f2']; oval(ctx, x, y, U * 0.44, U * 0.44, c[1]); oval(ctx, x, y, U * 0.36, U * 0.36, c[0]); ctx.strokeStyle = c[1]; ctx.lineWidth = U * 0.055; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let k = 0; k <= 8; k++) { const a = i * TAU / 3 + k * 0.28 - mv * 3, r = U * 0.04 * k; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.stroke(); } }
    }
    // コイン（とったものは、うすい輪だけ）
    (st.c.coins || []).forEach(([a, b], i) => { const x = X(a), y = Y(b), q = U * 0.2; if (st.got >> i & 1) { ctx.strokeStyle = 'rgba(255,240,170,.45)'; ctx.lineWidth = U * 0.035; ctx.beginPath(); ctx.arc(x, y, q * 0.8, 0, TAU); ctx.stroke(); return; } const w = calm ? 1 : 0.35 + 0.65 * Math.abs(Math.cos(mv * 2.2 + i)); oval(ctx, x + U * 0.03, y + U * 0.12, q * w, q * 0.6, 'rgba(0,40,20,.22)'); oval(ctx, x, y - U * 0.03, q * w + U * 0.02, q + U * 0.02, '#b97700'); oval(ctx, x, y - U * 0.03, q * w, q, '#ffd12e'); oval(ctx, x, y - U * 0.03, q * w * 0.62, q * 0.62, '#ffec94'); });
    // カップ
    const [hx, hy] = st.c.cup; oval(ctx, X(hx), Y(hy), U * 0.37, U * 0.37, '#ffffffcc'); oval(ctx, X(hx), Y(hy), U * 0.32, U * 0.32, '#14301a'); oval(ctx, X(hx), Y(hy) + U * 0.07, U * 0.28, U * 0.24, '#0a1c0e');
  }
  function box3(x, y, w, h, z, top, side) { rr(ctx, x - w + U * 0.08, y - h + U * 0.1, w * 2, h * 2 + U * 0.04, U * 0.06, 'rgba(0,40,20,.22)'); rr(ctx, x - w, y - h, w * 2, h * 2, U * 0.06, side); rr(ctx, x - w, y - h - z, w * 2, h * 2, U * 0.06, top); rr(ctx, x - w + U * 0.05, y - h - z + U * 0.04, w * 2 - U * 0.1, U * 0.05, U * 0.02, 'rgba(255,255,255,.4)'); }
  function drawItem(o) {
    const x = X(o.x), y = Y(o.y);
    if (o.k === 'block') { box3(x, y, o.a * U, o.b * U, U * 0.16, '#e0a35c', '#94602c'); if (o.a > 0.2 && o.b > 0.2) { ctx.strokeStyle = 'rgba(120,70,25,.55)'; ctx.lineWidth = U * 0.04; const w = o.a * U * 0.62, h = o.b * U * 0.62, z = U * 0.16; ctx.beginPath(); ctx.moveTo(x - w, y - h - z); ctx.lineTo(x + w, y + h - z); ctx.moveTo(x + w, y - h - z); ctx.lineTo(x - w, y + h - z); ctx.stroke(); } }
    else if (o.k === 'crate') { const w = U * 0.29, z = U * 0.16; box3(x, y, w, w, z, '#e8c48f', '#a5794a'); ctx.strokeStyle = '#a5794a'; ctx.lineWidth = U * 0.03; ctx.strokeRect(x - w * 0.8, y - w * 0.8 - z, w * 1.6, w * 1.6); ctx.strokeStyle = '#6b4320'; ctx.lineWidth = U * 0.035; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - w * 0.25, y - w - z); ctx.lineTo(x + w * 0.1, y - w * 0.4 - z); ctx.lineTo(x - w * 0.2, y + w * 0.1 - z); ctx.lineTo(x + w * 0.2, y + w - z); ctx.moveTo(x + w * 0.1, y - w * 0.4 - z); ctx.lineTo(x + w * 0.7, y - w * 0.2 - z); ctx.moveTo(x - w * 0.2, y + w * 0.1 - z); ctx.lineTo(x - w * 0.75, y + w * 0.4 - z); ctx.stroke(); }
    else if (o.k === 'gate') { ctx.strokeStyle = 'rgba(0,30,40,.28)'; ctx.lineWidth = U * 0.1; ctx.lineCap = 'round'; ctx.beginPath(); if (o.v) { ctx.moveTo(x, y - U * 0.9); ctx.lineTo(x, y + U * 0.9); } else { ctx.moveTo(x - U * 0.9, y); ctx.lineTo(x + U * 0.9, y); } ctx.stroke(); const [a, b] = E.gatePos(o, clock), [w, h] = E.gateSize(o); box3(X(a), Y(b), w * U, h * U, U * 0.16, '#ff6f61', '#a8322b'); ctx.save(); rr(ctx, X(a) - w * U, Y(b) - h * U - U * 0.16, w * 2 * U, h * 2 * U, U * 0.06); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = -3; i < 4; i += 2) { ctx.save(); ctx.translate(X(a) + (o.v ? 0 : i * U * 0.14), Y(b) - U * 0.16 + (o.v ? i * U * 0.14 : 0)); ctx.rotate(0.7); ctx.fillRect(-U * 0.05, -U * 0.4, U * 0.1, U * 0.8); ctx.restore(); } ctx.restore(); }
    else if (o.k === 'bump') { const p = pop.get(o) || 0, r = o.r * U * (1 + p * 0.9); oval(ctx, x + U * 0.06, y + U * 0.09, r, r, 'rgba(0,40,20,.22)'); oval(ctx, x, y, r, r, '#b32852'); oval(ctx, x, y - U * 0.1, r, r, p ? '#ffd0dd' : '#ff5d8a'); oval(ctx, x, y - U * 0.1, r * 0.66, r * 0.66, '#fff'); oval(ctx, x, y - U * 0.1, r * 0.4, r * 0.4, '#ff5d8a'); }
    else if (o.k === 'mill') { const a = E.millAng(o, clock), c = Math.cos(a) * 0.72 * U, s = Math.sin(a) * 0.72 * U, z = U * 0.13; ctx.lineCap = 'round'; for (const [dy, col, w] of [[U * 0.08, 'rgba(0,40,20,.22)', 0.18], [0, '#2b5a9c', 0.17], [-z, '#4f94ea', 0.17], [-z - U * 0.02, 'rgba(255,255,255,.55)', 0.05]]) { ctx.strokeStyle = col; ctx.lineWidth = U * w; ctx.beginPath(); ctx.moveTo(x - c, y - s + dy); ctx.lineTo(x + c, y + s + dy); ctx.stroke(); } oval(ctx, x, y - z, U * 0.15, U * 0.15, '#fff'); oval(ctx, x, y - z, U * 0.09, U * 0.09, '#ffcf3f'); }
  }
  // ---------- 玉のしっぽ（コインでふえる） ----------
  const HUE = ['#ff5d6c', '#ff9f3d', '#ffe14a', '#5fd46a', '#4fb3ff', '#a77bff'];
  const petal = (g, x, y, z, a, c) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -z); g.quadraticCurveTo(z, 0, 0, z); g.quadraticCurveTo(-z, 0, 0, -z); g.fillStyle = c; g.fill(); g.restore(); };
  // [名前, 何コマごとに描くか, 描き方(g, x, y, 新しさ0〜1, 番号, 玉の半径)]
  const TAILS = [
    ['しろ', 1, (g, x, y, k, n, r) => oval(g, x, y, r * 0.75 * k, r * 0.75 * k, `rgba(255,255,255,${0.3 * k})`)],
    ['にじ', 1, (g, x, y, k, n, r) => oval(g, x, y, r * 0.8 * k, r * 0.8 * k, HUE[Math.floor(n / 5) % 6])],
    ['あわ', 4, (g, x, y, k, n, r) => { const q = r * (0.35 + (n * 7 % 5) * 0.12), e = Math.sin(n) * r * (1.4 - k); g.beginPath(); g.arc(x + e, y - e * 0.6, q, 0, TAU); g.fillStyle = 'rgba(210,245,255,.45)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.13; g.stroke(); }],
    ['ハート', 5, (g, x, y, k, n, r) => { const z = r * (0.35 + 0.4 * k); g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, z * 0.9); g.bezierCurveTo(-z * 1.5, -z * 0.1, -z * 0.8, -z * 1.2, 0, -z * 0.4); g.bezierCurveTo(z * 0.8, -z * 1.2, z * 1.5, -z * 0.1, 0, z * 0.9); g.fillStyle = n % 2 ? '#ff5d8a' : '#ffa3c0'; g.fill(); g.restore(); }],
    ['きらきら', 4, (g, x, y, k, n, r) => { const z = r * (0.3 + 0.6 * k), e = Math.sin(n * 2.1) * r * 0.7; petal(g, x + e, y - e, z, 0, '#fff3a8'); petal(g, x + e, y - e, z, Math.PI / 2, '#fff3a8'); }],
    ['ほのお', 1, (g, x, y, k, n, r) => { oval(g, x + Math.sin(n * 1.7) * r * 0.25, y - (1 - k) * r * 0.8, r * k, r * k, k > 0.75 ? '#ffe45c' : k > 0.45 ? '#ff9a2e' : 'rgba(232,66,42,.75)'); }],
    ['さくら', 4, (g, x, y, k, n, r) => petal(g, x + Math.sin(n) * r, y + Math.cos(n * 1.3) * r * 0.8, r * 0.55, n + (1 - k) * 3, n % 8 ? '#ffb3cd' : '#fff0f5')],
    ['おんぷ', 7, (g, x, y, k, n, r) => { const e = (1 - k) * r * 1.6, z = r * 0.5, c = HUE[Math.floor(n / 7) % 6]; oval(g, x, y - e, z * 0.62, z * 0.46, c, -0.4); g.strokeStyle = c; g.lineWidth = r * 0.17; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + z * 0.5, y - e - z * 0.1); g.lineTo(x + z * 0.5, y - e - z * 2); g.quadraticCurveTo(x + z * 1.3, y - e - z * 1.7, x + z * 1.2, y - e - z * 1); g.stroke(); }],
    ['ゆき', 4, (g, x, y, k, n, r) => { const z = r * 0.5, a0 = n, ex = Math.sin(n * 1.9) * r * 0.8; g.strokeStyle = '#fff'; g.lineWidth = r * 0.14; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 3; i++) { const a = a0 + i * Math.PI / 3; g.moveTo(x + ex - Math.cos(a) * z, y - Math.sin(a) * z); g.lineTo(x + ex + Math.cos(a) * z, y + Math.sin(a) * z); } g.stroke(); }],
    ['はっぱ', 5, (g, x, y, k, n, r) => petal(g, x + Math.sin(n) * r * 0.9, y + Math.cos(n) * r * 0.6, r * 0.65, n * 1.3, ['#6fcf5a', '#f0a030', '#e0603a'][n % 3])],
    ['ほうせき', 6, (g, x, y, k, n, r) => { const z = r * 0.62, c = HUE[Math.floor(n / 6) % 6]; g.beginPath(); g.moveTo(x - z, y - z * 0.2); g.lineTo(x - z * 0.5, y - z * 0.75); g.lineTo(x + z * 0.5, y - z * 0.75); g.lineTo(x + z, y - z * 0.2); g.lineTo(x, y + z * 0.9); g.closePath(); g.fillStyle = c; g.fill(); g.beginPath(); g.moveTo(x - z * 0.5, y - z * 0.75); g.lineTo(x + z * 0.5, y - z * 0.75); g.lineTo(x, y - z * 0.1); g.closePath(); g.fillStyle = 'rgba(255,255,255,.65)'; g.fill(); }],
    ['ながれ星', 1, (g, x, y, k, n, r) => { oval(g, x, y, r * 0.85 * k * k, r * 0.85 * k * k, `rgba(120,220,255,${0.55 * k})`); if (n % 5 === 0) petal(g, x, y, r * 0.8 * k, n, '#fff'); }]
  ];
  // pts: [[x, y, 番号], ...]（画面の座標、古い順）
  function drawTail(g, i, pts, r) { const T = TAILS[i] || TAILS[0], n = pts.length; pts.forEach((p, k) => { if (p[2] % T[1] === 0) { g.globalAlpha = Math.min(1, (k + 1) / n * 1.6); T[2](g, p[0], p[1], (k + 1) / n, p[2], r); } }); g.globalAlpha = 1; }
  function ballOn(x, y, k, z) { const r = E.R * U * k; if (r < 0.5) return; if (z) { oval(ctx, X(x) + U * 0.05, Y(y) + U * 0.09, r * (1 - z * 0.25), r * 0.8 * (1 - z * 0.25), 'rgba(0,30,20,.25)'); Balls.draw(ctx, save.ball, X(x), Y(y) - U * (0.03 + z * 0.55), r * (1.08 + z * 0.22)); return; } oval(ctx, X(x) + U * 0.05, Y(y) + U * 0.09, r, r * 0.9, 'rgba(0,30,20,.3)'); Balls.draw(ctx, save.ball, X(x), Y(y) - U * 0.03, r * 1.08); }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (!under) return; ctx.drawImage(under, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGround();
    const s = canHit() ? shotOf() : null, b = roll || { x: st.p[0], y: st.p[1] };
    if (hint && (canHit() || (busy && !roll && !sink)) && !s) { const L = 0.6 + hint[1] * 2.4; ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(hint[0]); ctx.globalAlpha = 0.65 + Math.sin(clock * 6) * 0.25; ctx.strokeStyle = '#fff04d'; ctx.fillStyle = '#fff04d'; ctx.lineWidth = U * 0.12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(U * 0.35, 0); ctx.lineTo(L * U, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(L * U + U * 0.3, 0); ctx.lineTo(L * U - U * 0.05, -U * 0.22); ctx.lineTo(L * U - U * 0.05, U * 0.22); ctx.fill(); ctx.restore(); }
    if (s) {   // ねらいの線：はじめのほうだけ見える
      const q = lockAt(E.ballAt(st.p)); E.launch(q, s[0], s[1]); let run = 0, t = clock; const far = 1.4 + s[1] * 4.6, pts = [[q.x, q.y]];
      for (let i = 0; i < 260 && run < far; i++) { const px = q.x, py = q.y, r = E.step(st.c, q, t, null); t += E.DT; run += Math.min(0.4, Math.hypot(q.x - px, q.y - py)); if (r !== 'roll') { pts.push([q.x, q.y]); break; } if (run > (pts.length) * 0.3) pts.push([q.x, q.y]); }
      pts.forEach(([x, y], i) => { if (!i) return; const k = 1 - i / (pts.length + 2); oval(ctx, X(x), Y(y), U * 0.085 * (0.6 + k * 0.6) + 1, U * 0.085 * (0.6 + k * 0.6) + 1, 'rgba(0,50,40,.35)'); oval(ctx, X(x), Y(y), U * 0.085 * (0.6 + k * 0.6), U * 0.085 * (0.6 + k * 0.6), '#fff'); });
      const L = 0.4 + s[1] * 1.5, c = s[1] > 0.8 ? '#ff4f3d' : s[1] > 0.45 ? '#ffb52e' : '#ffe66b'; ctx.lineCap = 'round'; for (const [w, k] of [[0.2, 'rgba(0,40,40,.4)'], [0.13, c]]) { ctx.strokeStyle = k; ctx.lineWidth = U * w; ctx.beginPath(); ctx.moveTo(X(b.x), Y(b.y)); ctx.lineTo(X(b.x - Math.cos(s[0]) * L), Y(b.y - Math.sin(s[0]) * L)); ctx.stroke(); }
    }
    if (trail.length) drawTail(ctx, save.tail, trail.map(([x, y, n]) => [X(x), Y(y), n]), E.R * U);
    // 手前にあるものほど、あとに描く
    const solid = st.c.items.filter((o) => !o.dead && ['block', 'gate', 'bump', 'mill', 'crate'].includes(o.k)), by = b.y;
    for (const o of solid) if (o.y <= by) drawItem(o);
    if (sink) { const k = Math.max(0, 1 - sink.t * 3); if (k > 0) ballOn(sink.x + (st.c.cup[0] - sink.x) * (1 - k), sink.y + (st.c.cup[1] - sink.y) * (1 - k), 0.5 + k * 0.5); }
    else { if (!roll && canHit() && !s) { ctx.strokeStyle = `rgba(255,255,255,${0.55 + Math.sin(clock * 4) * 0.3})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), U * (0.34 + Math.sin(clock * 4) * 0.04), 0, TAU); ctx.stroke(); } ballOn(b.x, b.y, 1, b.air > 0 ? Math.sin(Math.PI * (1 - b.air / 0.5)) : 0); }
    for (const o of solid) if (o.y > by) drawItem(o);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(over, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 旗
    { const fx = X(st.c.cup[0]), fy = Y(st.c.cup[1]), h = Math.max(38, U * 1.15), up = sink ? Math.min(1, sink.t * 2) * 12 : 0, w = Math.sin(calm ? 0 : clock * 4) * 3; const near = Math.hypot(b.x - st.c.cup[0], b.y - st.c.cup[1]) < 0.9; ctx.globalAlpha = near && !sink ? 0.45 : 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2.5, U * 0.06); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx, fy - up); ctx.lineTo(fx, fy - h - up); ctx.stroke(); ctx.beginPath(); ctx.moveTo(fx, fy - h - up); ctx.quadraticCurveTo(fx + h * 0.3, fy - h - up + w, fx + h * 0.58, fy - h * 0.8 - up); ctx.quadraticCurveTo(fx + h * 0.3, fy - h * 0.72 - up + w, fx, fy - h * 0.58 - up); ctx.fillStyle = '#ff4f5e'; ctx.fill(); ctx.globalAlpha = 1; }
    for (const p of parts) { ctx.globalAlpha = 1 - p.t / p.max; oval(ctx, X(p.x), Y(p.y), U * 0.07, U * 0.07, p.c); } ctx.globalAlpha = 1;
    if (st.mode === 'level' && st.level === 1 && st.n === 0 && !s && !hint) say('画面をひっぱって、はなすと打てます', H - 20);
    else if (st.mode === 'one' && st.hole === 0 && st.n === 0 && !s && canHit()) say('1打でカップに入れてください', H - 20);
    else if (fast && roll) say('はやおくり', 22);
  }
  function say(m, y) { const z = Math.min(17, W / 21); ctx.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#123f5c'; ctx.lineWidth = z * 0.35; ctx.strokeText(m, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(m, W / 2, y); }
  function frame(now) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (st) { update(dt); if (due(now)) draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const starsNow = () => Math.min(E.stars(st.status === 'clear' || !st.n ? st : { ...st, n: st.n + 1 }), st.hints ? 2 : 3);   // いま打って入れたときの星
  const HINTS = 2, sum = (a) => a.reduce((x, y) => x + y, 0);
  function hud() {
    const r = st.mode === 'round', one = st.mode === 'one';
    $('lvLabel').textContent = r ? 'ラウンド' : one ? 'ワンショット' : st.mode === 'daily' ? 'きょう' : 'コース'; $('lv').textContent = r ? st.hole + 1 + '/9' : one ? st.hole + 1 : st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('cntLabel').textContent = one ? 'のこり' : '打った数'; $('cnt').textContent = one ? '' : st.n; $('st').innerHTML = r ? '' : [1, 2, 3].map((i) => `<span class="${i <= (one ? st.life : starsNow()) ? (one ? 'on life' : 'on') : ''}">${one ? '♥' : '★'}</span>`).join('');
    $('parLabel').textContent = r ? '合計（基準）' : one ? 'さいこう' : '星3つは'; $('par').textContent = r ? `${sum(st.card) + st.n}（${sum(st.pars) + st.c.par}）` : one ? save.one.best + 'コース' : st.c.par + '打まで';
    const on = live(st) && !busy; $('hintN').textContent = HINTS - (st.hints || 0); $('hintBtn').disabled = !on || (st.hints || 0) >= HINTS || r || one; $('resetBtn').disabled = !on || (!st.n && !r && !(one && st.hole));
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
    if (!canHit() || (st.hints || 0) >= HINTS) return;
    const s = E.solve(st.c, 4, st.p); if (!s) { toast('ここからのおてほんは見つかりませんでした'); return; }
    hint = s.path[0]; st.hints = (st.hints || 0) + 1; snd('tool'); toast('黄色い矢印の向きに打ちます'); hud(); persist();
  });
  $('ballBtn').addEventListener('click', () => { if (!busy && !roll) showBalls(close); });
  $('resetBtn').addEventListener('click', () => {
    if (!canHit()) return; const r = st.mode === 'round', skip = st.mode === 'level' && st.n >= 6;
    dialog(`<h2>やりなおす</h2><p>${st.mode === 'one' ? 'ワンショットを、1コース目からやりなおします。' : r ? '9ホールのラウンドを、はじめからやりなおします。' : 'このコースを、はじめからやりなおします。'}</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button>${skip ? '<button type="button" data-a="skip">このコースをとばす<small>星はもらえません。あとで遊べます</small></button>' : ''}<button type="button" data-a="no">やめる</button></div>`,
    { yes: () => { shut(); restart(); }, skip: () => { const n = st.level; if (n >= save.level) save.level = n + 1; shut(); begin(E.newLevel(n + 1)); }, no: close });
  });
  $('menuBtn').addEventListener('click', () => { if (!busy && !roll) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0;
  function restart() { if (st.mode === 'one') begin(E.newOne(seed())); else if (st.mode === 'round') begin(E.newRound(seed())); else { const g = { mode: st.mode, level: st.level, c: mend(st.c), p: st.c.start.slice(), n: 0, got: 0, status: 'play' }; if (st.day) g.day = st.day; begin(g); } }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = c.height = w * d; c.style.width = c.style.height = w + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint(g); return c; }
  function dialog(html, actions) {
    drag = null; kb = null; card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-ball]').forEach((q) => { const [i, w, off] = q.dataset.ball.split(':').map(Number); q.replaceWith(mini(w, (g) => { if (off) { oval(g, w / 2, w / 2, w * 0.38, w * 0.38, '#b9c9bd'); return; } oval(g, w / 2, w * 0.88, w * 0.3, w * 0.06, 'rgba(0,0,0,.15)'); Balls.draw(g, i, w / 2, w / 2, w * 0.38); })); });
    card.querySelectorAll('[data-tail]').forEach((q) => { const [i, w, off] = q.dataset.tail.split(':').map(Number); q.replaceWith(mini(w, (g) => { rr(g, 0, w * 0.1, w, w * 0.8, 12, off ? '#d5ddd6' : '#6fbf66'); if (off) return; const pts = []; for (let k = 0; k < 40; k++) pts.push([w * (0.08 + k / 40 * 0.66), w * (0.62 - Math.sin(k / 40 * 3) * 0.2), k]); drawTail(g, i, pts, w * 0.13); Balls.draw(g, save.ball, w * 0.76, w * 0.59, w * 0.14); })); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); setTimeout(intro, 300); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars)) + save.daily.total;
  const ALL = Balls.list.length, owned = () => Math.min(ALL, 1 + Math.floor(totalStars() / PER));
  const bits = (n) => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1), totalCoins = () => Object.values(save.coins).reduce((a, m) => a + bits(m), 0) + save.coinX, tails = () => Math.min(TAILS.length, 1 + Math.floor(totalCoins() / PERT));
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => '<div class="art">' + [4, 1, 13, 8, 11].map((c) => `<span data-ball="${c}:54"></span>`).join('') + '</div>';
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);
  const pm = (d) => (d > 0 ? '+' + d : d === 0 ? '±0' : String(d));
  const nextBall = () => (owned() < ALL ? `<div class="pbar"><i style="width:${totalStars() % PER / PER * 100}%"></i></div><p class="sub">あと星${PER - totalStars() % PER}つで、新しい玉がもらえます</p>` : '<p class="sub">玉はぜんぶそろいました</p>');

  const nextTail = () => (tails() < TAILS.length ? `<div class="pbar"><i style="width:${totalCoins() % PERT / PERT * 100}%"></i></div><p class="sub">あとコイン${PERT - totalCoins() % PERT}まいで、新しいしっぽがもらえます</p>` : '<p class="sub">しっぽはぜんぶそろいました</p>');
  // コースのコインを、はじめてとった分だけ数える
  function bank(g) { const m = g.got || 0; if (!m) return 0; if (g.mode === 'level') { const o = save.coins[g.level] || 0, n = bits(m & ~o); save.coins[g.level] = o | m; return n; } if (g.mode === 'daily') { const d = save.daily, o = d.coinDay === g.day ? d.coinGot || 0 : 0, n = bits(m & ~o); d.coinDay = g.day; d.coinGot = o | m; save.coinX += n; return n; } const n = bits(m); save.coinX += n; return n; }
  const tailGift = (was) => (tails() > was ? `<div class="got"><span data-tail="${tails() - 1}:72"></span><span>新しいしっぽをもらいました<br><b style="font-size:19px">${TAILS[tails() - 1][0]}</b></span></div>` : '');

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, on = st.n > 0 || st.hole > 0, go = first ? 'つづきをあそぶ' : 'もどる';
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today(), rg = cur === 'round' ? st : save.games.round, og = cur === 'one' ? live(st) : save.games.one;
    dialog(`
      ${art()}
      <h2>ひっぱりゴルフ</h2>
      <p class="sub">ひっぱって、はなす。少ない打数でカップへ</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">コース ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${THEMES[Math.floor((lvN - 1) / 10) % THEMES.length][0]}・星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの1コース　${isToday && on ? go : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : 'まだクリアしていません'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <button type="button" class="${cur === 'round' ? 'main' : ''}" data-a="round">9ホールのラウンド　${cur === 'round' && on ? go : rg ? 'つづきから' : 'あそぶ'}<small>${save.round.plays ? 'さいこう 基準' + pm(save.round.best) : '合計の打数にちょうせん'}</small></button>
        <button type="button" class="${cur === 'one' ? 'main' : ''}" data-a="one">ワンショット　${cur === 'one' && on ? go : og && cur !== 'one' ? 'つづきから' : 'あそぶ'}<small>${save.one.plays ? 'さいこう ' + save.one.best + 'コース' : '1打で入れつづける。3回しっぱいで終わり'}</small></button>
        <button type="button" data-a="balls">きせかえ<small>玉 ${owned()} / ${ALL}・しっぽ ${tails()} / ${TAILS.length}（コイン ${fmtN(totalCoins())}まい）</small></button>
        <div class="row" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-a="pick">コースをえらぶ</button><button type="button" data-a="help">あそびかた</button></div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), round: () => switchMode('round'), one: () => switchMode('one'), pick: () => showPick(), balls: () => showBalls(() => showMenu(menuFirst)), help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist(); let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (!g) g = m === 'round' ? E.newRound(seed()) : m === 'one' ? E.newOne(seed()) : E.newLevel(save.level);
    shut(); begin({ ...g });
  }
  function showHelp() {
    const far = Math.max(save.level, st.level);
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面のどこでも<b>ひっぱって、はなす</b>と、反対の向きに玉が転がります。長くひっぱるほど強く打てます。</li>
        <li>白い点線は、玉が転がる道の<b>はじめのほう</b>です。壁に当たるとはね返ります。</li>
        <li>指をもとの場所にもどすと、打つのをやめられます。</li>
        <li>カップに速く入りすぎると、通りすぎてしまいます。</li>
        <li>少ない打数で入れるほど、星がふえます。<b>星${PER}つ</b>ごとに、新しい玉がもらえます。</li>
        <li>コースの<b>コイン</b>をとってカップに入れると、集めた数がふえます。<b>${PERT}まい</b>ごとに、玉のしっぽがもらえます。</li>
        <li><b>ワンショット</b>は、1打で入るコースに続けて挑戦します。3回しっぱいすると終わりです。5コースごとに1回分もどります。</li>
        <li><b>おてほん</b>は、次の打ち方を矢印で教えてくれます（1コース${HINTS}回。使うと星は2つまで）。</li>
        <li>玉が転がっているときに画面をおすと、はやおくりになります。</li>
      </ul>
      <h3>しかけ</h3>
      <table>${E.GIMMICKS.map((k) => (k[2] <= far || save.told[k[0]] ? `<tr><td style="white-space:nowrap;vertical-align:top"><b>${k[1]}</b></td><td style="font-weight:500;text-align:left">${k[3]}</td></tr>` : `<tr><td>？</td><td style="font-weight:500;text-align:left">コース${k[2]}で登場</td></tr>`)).join('')}</table>
      <p class="sub">コースは自動で作り、玉の通り道が続いていて、自動で打つプログラムがカップに入れられたものだけを出しています。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showBalls(back, tail) {
    if (tail) { showTails(back); return; }
    const n = owned();
    dialog(`
      <h2>きせかえ</h2>
      <div class="filter"><button type="button" data-a="tab" aria-pressed="true">玉</button><button type="button" data-a="tails" aria-pressed="false">しっぽ</button></div>
      ${nextBall()}
      <div class="menu">${Balls.list.map((name, i) => (i < n ? `<button type="button" data-a="use" data-i="${i}" class="pickb ${save.ball === i ? 'cur' : ''}" aria-pressed="${save.ball === i}"><span data-ball="${i}:52"></span><b>${name}</b></button>` : `<div class="locked"><span data-ball="0:52:1"></span><b>？</b></div>`)).join('')}</div>
      <h3>きろく</h3>
      <table><tr><td>クリアしたコース</td><td>${fmtN(save.stats.cleared)}</td></tr><tr><td>集めた星</td><td>${fmtN(totalStars())}</td></tr><tr><td>集めたコイン</td><td>${fmtN(totalCoins())}まい</td></tr><tr><td>1打で入れた回数</td><td>${fmtN(save.stats.ones)}回</td></tr><tr><td>打った数</td><td>${fmtN(save.stats.shots)}</td></tr><tr><td>壁に当てた数</td><td>${fmtN(save.stats.walls)}</td></tr><tr><td>池に落ちた数</td><td>${fmtN(save.stats.ponds)}</td></tr><tr><td>きょうの1コースをクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back, tab: () => {}, tails: () => showTails(back), use: (b) => { save.ball = +b.dataset.i; snd('tool'); persist(); card.querySelectorAll('.pickb').forEach((q) => { const on = +q.dataset.i === save.ball; q.classList.toggle('cur', on); q.setAttribute('aria-pressed', String(on)); }); } });
  }
  function showTails(back) {
    const n = tails();
    dialog(`
      <h2>きせかえ</h2>
      <div class="filter"><button type="button" data-a="balls" aria-pressed="false">玉</button><button type="button" data-a="tab" aria-pressed="true">しっぽ</button></div>
      ${nextTail()}
      <div class="menu">${TAILS.map(([name], i) => (i < n ? `<button type="button" data-a="use" data-i="${i}" class="pickb ${save.tail === i ? 'cur' : ''}" aria-pressed="${save.tail === i}"><span data-tail="${i}:76"></span><b>${name}</b></button>` : `<div class="locked"><span data-tail="0:76:1"></span><b>？</b></div>`)).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back, tab: () => {}, balls: () => showBalls(back), use: (b) => { save.tail = +b.dataset.i; snd('tool'); persist(); card.querySelectorAll('.pickb').forEach((q) => { const on = +q.dataset.i === save.tail; q.classList.toggle('cur', on); q.setAttribute('aria-pressed', String(on)); }); } });
  }
  function showPick(kind) {
    const max = save.level, list = [], curN = st.mode === 'level' ? st.level : 0;
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!kind || (n < max && (kind === 'u3' ? s < 3 : bits(save.coins[n] || 0) < E.spec(n).coins))) list.push(n); }
    dialog(`
      <h2>コースをえらぶ</h2>
      <p class="sub">クリアしたコースは、もう一度あそべます</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!kind}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${kind === 'u3'}">星3つ未満</button><button type="button" data-a="coin" aria-pressed="${kind === 'coin'}">コインのこり</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">あてはまるコースはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    { all: () => showPick(), u3: () => showPick('u3'), coin: () => showPick('coin'), go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { close(); return; } shut(); persist(); begin(E.newLevel(n)); }, back: () => showMenu(menuFirst) });
  }
  const levelGame = () => save.games.level || E.newLevel(save.level);
  async function finish() {
    const done = st, before = owned(), beforeT = tails(), one = done.n === 1; if (done.mode === 'one') return oneIn(done); if (one) save.stats.ones++;
    const newC = bank(done), allC = (done.c.coins || []).length;
    save.stats.cleared++; await sleep(650); snd('win'); burst(done.c.cup[0], done.c.cup[1], 30);
    if (done.mode === 'round') return holeOut(done, beforeT);
    const s = Math.min(E.stars(done), done.hints ? 2 : 3), L = done.mode === 'level'; let rec = false;
    if (L) { const prev = save.stars[done.level] || 0; save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev; if (done.level >= save.level) save.level = done.level + 1; save.games.level = null; }
    else { const d = save.daily; if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; d.total += s; } else if (s > d.stars) { d.total += s - d.stars; d.stars = s; rec = true; } save.games.daily = null; }
    persist(); cloudNow(); await sleep(750);
    const next = L ? E.newLevel(Math.min(done.level + 1, save.level)) : levelGame(); save.games.level = next; persist(); busy = false;
    const got = owned() > before ? owned() - 1 : -1;
    dialog(`
      <h2>${one ? 'ホールインワン！' : L ? `コース ${done.level} クリア` : 'きょうの1コース<br>クリア'}</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}${allC ? `<p class="coinl"><i></i>コイン <b>${bits(done.got || 0)} / ${allC}</b>${newC ? `<small>（+${newC}まい・合計${fmtN(totalCoins())}）</small>` : ''}</p>` : ''}
      ${got >= 0 ? `<div class="got"><span data-ball="${got}:72"></span><span>新しい玉をもらいました<br><b style="font-size:19px">${Balls.list[got]}</b></span></div>` : ''}${tailGift(beforeT)}${got < 0 && tails() === beforeT ? nextBall() : ''}
      <div class="nums"><div><span>打った数</span><b>${done.n}</b></div><div><span>星3つは</span><b>${done.c.par}打</b></div><div>${L ? `<span>星の合計</span><b>${fmtN(totalStars())}</b>` : `<span>つづけて</span><b>${save.daily.streak}日</b>`}</div></div>
      <div class="btns"><button type="button" class="main" data-a="next">${L ? `コース ${next.level} へ` : 'コースにもどる'}</button>${got >= 0 ? '<button type="button" data-a="use">この玉を使う</button>' : ''}<button type="button" data-a="again">もう一度${s < 3 ? '（星3つをめざす）' : ''}</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { shut(); begin({ ...next }); }, use: () => { save.ball = got; persist(); toast(Balls.list[got] + 'にかえました'); }, again: () => { shut(); restart(); }, menu: () => { begin({ ...next }, true); showMenu(false); } });
  }
  async function oneIn(done) {
    const n = done.hole + 1, rec = n > save.one.best, up = n % 5 === 0 && done.life < 3; save.one.best = Math.max(save.one.best, n);
    await sleep(500); snd('win'); burst(done.c.cup[0], done.c.cup[1], 30); toast(up ? `${n}コース！ ♥が1つもどりました` : `${n}コース入りました`);
    const next = E.newOne(done.seed, n, done.life + (up ? 1 : 0)); save.games.one = next; persist(); await sleep(900); busy = false; begin(next);
    if (rec) cloudNow();
  }
  async function holeOut(done, beforeT) {
    const cardN = done.card.concat(done.n), pars = done.pars.concat(done.c.par), base = { ...done, card: cardN, pars }, tot = sum(cardN) - sum(pars), end = done.hole >= 8;
    let next = null, rec = false;
    if (!end) { next = E.nextHole(base); save.games.round = next; } else { save.games.round = null; rec = !save.round.plays || tot < save.round.best; if (rec) save.round.best = tot; save.round.plays++; }
    persist(); cloudNow(); await sleep(750); busy = false;
    const tb = `<div class="scroll9"><table class="score"><tr><th>ホール</th>${pars.map((_, i) => `<th>${i + 1}</th>`).join('')}</tr><tr><th>基準</th>${pars.map((p) => `<td>${p}</td>`).join('')}</tr><tr><th>打数</th>${cardN.map((n, i) => `<td class="${n < pars[i] ? 'good' : n > pars[i] ? 'bad' : ''}">${n}</td>`).join('')}</tr></table></div>`;
    dialog(`<h2>${end ? 'ラウンド終了' : done.n === 1 ? 'ホールインワン！' : `ホール${done.hole + 1} クリア`}</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}${tailGift(beforeT)}
      <div class="nums"><div><span>合計</span><b>${sum(cardN)}打</b></div><div><span>基準との差</span><b>${pm(tot)}</b></div><div><span>さいこう</span><b>${save.round.plays ? pm(save.round.best) : 'ー'}</b></div></div>${tb}
      <div class="btns"><button type="button" class="main" data-a="next">${end ? 'もう一度まわる' : `ホール${done.hole + 2} へ`}</button><button type="button" data-a="menu">${end ? 'コースにもどる' : 'メニュー'}</button></div>`,
    { next: () => { shut(); begin(end ? E.newRound(seed()) : next); }, menu: () => { if (end) { shut(); begin({ ...levelGame() }); } else { begin(next, true); showMenu(false); } } });
  }

  // 新しいコースをはじめる
  function begin(game, quiet) {
    const old = game.c.v !== E.VER; st = E.renew(game); if (old && !quiet) setTimeout(() => toast('通りやすい、新しいコースになりました'), 300); roll = null; sink = null; drag = null; kb = null; hint = null; busy = false; parts = []; trail = []; pop.clear(); clock = 0;
    if (W) paintCourse(); hud(); persist(); if (!quiet) setTimeout(intro, 450);
  }
  // はじめて見るしかけの説明
  function intro() {
    if (!sheet.hidden || !live(st) || busy || roll || drag) return;
    const has = new Set(st.c.items.map((o) => o.k)), ks = E.GIMMICKS.filter((k) => has.has(k[0]) && !save.told[k[0]]); if (!ks.length) return;
    ks.forEach((k) => { save.told[k[0]] = 1; }); persist();
    dialog(`<h2>${ks.length > 1 ? 'あたらしいしかけ' : ks[0][1]}</h2>${ks.map((k) => `<div class="art"><span data-it="${k[0]}"></span></div><p>${ks.length > 1 ? `<b>${k[1]}</b><br>` : ''}${k[3]}</p>`).join('')}<div class="btns"><button type="button" class="main" data-a="ok">あそぶ</button></div>`, { ok: close });
    // コースの絵から、そのしかけの所を切り抜いて見せる
    card.querySelectorAll('[data-it]').forEach((q) => { const o = st.c.items.find((z) => z.k === q.dataset.it), w = 116, s = U * 2.1; q.replaceWith(mini(w, (g) => { rr(g, 0, 0, w, w, 18); g.clip(); g.drawImage(cv, (X(o.x) - s / 2) * dpr, (Y(o.y) - s / 2) * dpr, s * dpr, s * dpr, 0, 0, w, w); })); });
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
    if (window.SiteCloud) return window.SiteCloud.open('golf');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/golf') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10 + ((x.daily && x.daily.total) || 0) + ((x.round && x.round.plays) || 0) * 0.001 + ((x.one && x.one.plays) || 0) * 0.001;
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
          while (busy || roll) await sleep(200);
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
    return g ? { ...E.renew(g) } : save.mode === 'one' ? E.newOne(seed()) : save.mode === 'daily' ? E.newDaily(today()) : save.mode === 'round' ? E.newRound(seed()) : E.newLevel(save.level);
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
