// てんてこケーキ屋さん：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、待っているときは約20回、メニューの間は約1回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => press.size || fx.length || parts.length || ghosts.length;
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    // メニューの間はお店が止まっていて絵が変わらないので、念のための1秒に1回だけにする
    const gap = !sheet.hidden ? (quiet > 1500 && t - movedAt > 1500 ? 1000 : 95) : quiet < 500 || moving ? 10 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine, A = window.Art, { oval, rr, line, poly, pic } = A;
  const $ = (id) => document.getElementById(id);
  const KEY = 'tenteko-cake-v1', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, sound: true, help: true, mode: 'level', level: 1, stars: {}, told: {}, coins: 0, up: {}, plate: 0, plates: [0], book: {}, guests: {}, games: { level: null, daily: null, rush: null, free: null },
    daily: { stars: 0, streak: 0, last: '', days: 0, total: 0 }, rush: { best: 0, plays: 0 }, stats: { served: 0, earned: 0, burnt: 0, combo: 0, tiers: 0 }, at: 0 });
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
    for (const k of ['daily', 'rush', 'stats', 'games', 'stars', 'told', 'up', 'book', 'guests']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!Array.isArray(out.plates) || !out.plates.length) out.plates = [0];
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 景色（10ステージごとに変わる） ----------
  // [名前, 空, 空の下, 窓の外のかざり, ひさし1, ひさし2, カウンター, カウンターの横, キッチン1, キッチン2, 外わく]
  const THEMES = [
    ['町のケーキ屋さん', '#bfe8fb', '#e8f8d8', 'town', '#ff8fa8', '#fff', '#e9b27a', '#c07f45', '#fff3e6', '#ffe9d6', '#a8486a'], ['海べのお店', '#9fe0f5', '#5fc0e6', 'sea', '#4fa9e0', '#fff', '#f2d29a', '#c99a55', '#eef9ff', '#dff1fb', '#2e6f9e'],
    ['花ばたけ', '#cdeffc', '#9fd67a', 'flower', '#ffb93f', '#fff', '#d99a6a', '#a5683c', '#fdf8e4', '#f8efcc', '#4b7f3a'], ['雪の町', '#c9ddf0', '#f6fbff', 'snow', '#5f86d0', '#fff', '#c98f6a', '#935d3d', '#f2f5fb', '#e4eaf5', '#3f5a94'],
    ['夕やけ通り', '#ffc59a', '#f59a7a', 'dusk', '#e2664f', '#ffe9c9', '#b9764a', '#84492a', '#fff0e2', '#fde2cc', '#8f3d34'], ['おまつりの夜', '#2f3a78', '#4a4f96', 'night', '#e24a5c', '#fff', '#c98a4a', '#8d5526', '#f3ecf8', '#e6dcf0', '#2c2f66'],
    ['さくら通り', '#dff0fb', '#cfe8b8', 'sakura', '#ff9fc0', '#fff', '#c77f6a', '#8f4d3c', '#fff1f5', '#ffe2ea', '#9c4a6e'], ['森のおくのお店', '#bfe3c8', '#7fb974', 'wood', '#5fa35a', '#fff6dc', '#a87647', '#74482a', '#f6f3e2', '#eae5cb', '#3c6440']
  ];
  const themeNo = () => (st.mode === 'level' ? Math.floor((st.level - 1) / 10) : E.hash(st.mode === 'daily' ? st.day : st.mode + st.seed)) % THEMES.length;

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, under = null, zones = [], G = {};
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return;
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; drawnAt = 0; kept.clear(); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (st) paintRoom();
  }
  const shelf = () => E.ITEMS.filter((q) => q[2] <= st.level).map((q) => q[0]);
  function place() {
    const sh = Math.max(84, Math.min(124, H * 0.17)), sp = Math.max(25, Math.min(36, H * 0.056)), R = H - sh - sp, y1 = R * 0.35, y2 = y1 + R * 0.255, y3 = y2 + R * 0.195, y4 = R;
    G = { y1, y2, y3, y4, strip: [y4, sp], shelf: [y4 + sp, sh] }; zones = [];
    const row = (k, n, x, w, y, h, max) => { const c = Math.min(w / n, max || 1e9), x0 = x + (w - c * n) / 2; for (let i = 0; i < n; i++) zones.push({ k, i, x: x0 + c * i, y, w: c, h }); };
    row('seat', st.seats.length, 4, W - 8, 0, y1, 150); row('stand', st.stands.length, 6, W - 12, y1, y2 - y1, 170);
    const bw = Math.max(48, W * 0.15); row('oven', st.ovens.length, 6, W - 12 - bw, y2, y3 - y2, 130); zones.push({ k: 'bin', i: 0, x: W - bw - 4, y: y2, w: bw, h: y3 - y2 });
    const m = st.bowls.length + st.boards.length, c = Math.min((W - 12) / m, 125), x0 = (W - c * m) / 2; for (let i = 0; i < m; i++) zones.push(i < st.bowls.length ? { k: 'bowl', i, x: x0 + c * i, y: y3, w: c, h: y4 - y3 } : { k: 'board', i: i - st.bowls.length, x: x0 + c * i, y: y3, w: c, h: y4 - y3 });
    const S = shelf(), cols = S.length <= 5 ? S.length : Math.ceil(S.length / 2), rows = S.length > 5 ? 2 : 1, cw = (W - 12) / cols, ch = (sh - 8) / rows;
    S.forEach((v, i) => zones.push({ k: 'raw', v, x: 6 + (i % cols) * cw, y: y4 + sp + 4 + Math.floor(i / cols) * ch, w: cw, h: ch }));
  }
  const zone = (k, i) => zones.find((z) => z.k === k && (k === 'raw' ? z.v === i : z.i === i));
  const mid = (z) => [z.x + z.w / 2, z.y + z.h * (z.k === 'seat' ? 0.6 : z.k === 'raw' ? 0.5 : 0.52)];

  // ---------- とっておく絵（材料とケーキは部品が多いので、1回描いたら使い回す） ----------
  const kept = new Map();
  function stamp(g, key, x, y, up, down, side, paint) {
    let c = kept.get(key);
    if (c) kept.delete(key); else { c = document.createElement('canvas'); c.width = Math.ceil(side * 2 * dpr); c.height = Math.ceil((up + down) * dpr); const q = c.getContext('2d'); q.scale(dpr, dpr); paint(q, side, up); }
    kept.set(key, c); if (kept.size > 120) kept.delete(kept.keys().next().value);   // 長く使っていないものから捨てる
    g.drawImage(c, Math.round((x - side) * dpr) / dpr, Math.round((y - up) * dpr) / dpr, c.width / dpr, c.height / dpr);
  }
  const picS = (g, k, x, y, s, done) => stamp(g, k + '/' + s.toFixed(1) + (done ? '/1' : ''), x, y, s * 0.8, s * 0.8, s * 0.8, (q, a, b) => pic(q, k, a, b, s, done));
  const cakeS = (g, c, x, y, w, plate) => stamp(g, [c.b, c.c, c.t, w.toFixed(1), plate].join('/'), x, y, w * 1.35, w * 0.45, w * 0.85, (q, a, b) => A.cake(q, c, a, b, w, plate));

  // ---------- 動かない絵（お店の中。1回だけ描いておく） ----------
  const SCENE = {
    town: (g, R, y) => { for (let i = 0; i < 7; i++) { const w = W / 6, x = i * w - w * 0.4, h = y * (0.3 + R() * 0.22), c = ['#ffd9b0', '#ffc3b8', '#cfe3f5', '#fbe6a8'][i % 4]; rr(g, x, y - h, w * 0.92, h + 4, 3, c); poly(g, [[x - 3, y - h], [x + w * 0.46, y - h - y * 0.14], [x + w * 0.95, y - h]], ['#d9735e', '#6f9cc9', '#b98a5c'][i % 3]); for (const q of [0.24, 0.62]) rr(g, x + w * q * 0.92, y - h * 0.7, w * 0.16, h * 0.26, 2, '#fff8'); } },
    sea: (g, R, y) => { for (let i = 0; i < 14; i++) { const a = R() * W, b = y * (0.58 + R() * 0.4); line(g, [[a, b], [a + 16, b]], '#ffffff90', 2.5); } for (const q of [0.2, 0.75]) { poly(g, [[W * q - 16, y * 0.62], [W * q + 16, y * 0.62], [W * q + 10, y * 0.7], [W * q - 10, y * 0.7]], '#e8604f'); poly(g, [[W * q, y * 0.6], [W * q, y * 0.36], [W * q + 14, y * 0.6]], '#fff'); } },
    flower: (g, R, y) => { for (let i = 0; i < 46; i++) { const x = R() * W, z = y * (0.6 + R() * 0.38), c = ['#ff8fae', '#ffd24a', '#fff', '#c79bf0'][i % 4]; for (let k = 0; k < 5; k++) oval(g, x + Math.cos(k * 1.257) * 3.4, z + Math.sin(k * 1.257) * 3.4, 2.4, 2.4, c); oval(g, x, z, 1.9, 1.9, '#f0a02e'); } },
    snow: (g, R, y) => { for (let i = 0; i < 6; i++) { const x = W * (i + 0.5) / 6, h = y * (0.34 + R() * 0.12); for (const q of [1, 0.72, 0.44]) { poly(g, [[x - h * 0.42 * q, y - h * (1 - q)], [x, y - h * (1.42 - q)], [x + h * 0.42 * q, y - h * (1 - q)]], '#5f9f94'); poly(g, [[x - h * 0.2 * q, y - h * (1.2 - q)], [x, y - h * (1.42 - q)], [x + h * 0.2 * q, y - h * (1.2 - q)]], '#fff'); } } for (let i = 0; i < 40; i++) oval(g, R() * W, R() * y, 1.8, 1.8, '#fff'); },
    dusk: (g, R, y) => { oval(g, W * 0.76, y * 0.5, y * 0.16, y * 0.16, '#fff1c4'); for (let i = 0; i < 9; i++) { const w = W / 8; rr(g, i * w - 10, y * (0.55 + R() * 0.2), w * 0.9, y, 2, '#a8584e'); rr(g, i * w, y * 0.84, 6, 8, 1, '#ffdf8a'); } },
    night: (g, R, y) => { for (let i = 0; i < 30; i++) oval(g, R() * W, R() * y * 0.7, 1.3, 1.3, '#fff'); for (let i = 0; i < 9; i++) { const x = W * (i + 0.5) / 9, z = y * (0.42 + 0.06 * Math.sin(i * 2)); oval(g, x, z, 9, 11, ['#ff6b5e', '#ffd24a', '#ff9a4a'][i % 3]); rr(g, x - 5, z - 12, 10, 3, 1, '#3a2a40'); rr(g, x - 5, z + 9, 10, 3, 1, '#3a2a40'); } },
    sakura: (g, R, y) => { for (let i = 0; i < 6; i++) { const x = W * (i + 0.5) / 6; rr(g, x - 4, y * 0.62, 8, y * 0.4, 2, '#8a5a48'); for (const [a, b, q] of [[-14, 0, 19], [14, 0, 19], [0, -13, 21]]) oval(g, x + a, y * 0.58 + b, q, q * 0.86, '#ffc1d5'); } for (let i = 0; i < 26; i++) oval(g, R() * W, R() * y, 2.6, 1.7, '#ff9fbf', R() * 3); },
    wood: (g, R, y) => { for (let i = 0; i < 8; i++) { const x = W * (i + 0.3) / 7.5, h = y * (0.5 + R() * 0.2); rr(g, x - 5, y - h * 0.5, 10, h * 0.5, 2, '#7a5436'); oval(g, x, y - h * 0.72, 24, h * 0.34, i % 2 ? '#4f9450' : '#66a95a'); } }
  };
  function paintRoom() {
    place(); const T = THEMES[themeNo()], k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; const g = k.getContext('2d'); g.scale(dpr, dpr); under = k; const R = E.rng(themeNo() * 77 + 5);
    const { y1, y2, y3 } = G; g.fillStyle = T[1]; g.fillRect(0, 0, W, y1); const sk = g.createLinearGradient(0, 0, 0, y1); sk.addColorStop(0, T[1]); sk.addColorStop(1, T[2]); g.fillStyle = sk; g.fillRect(0, 0, W, y1); SCENE[T[3]](g, R, y1); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, W, y1);
    // ひさし
    const n = Math.round(W / 26), aw = W / n, ah = Math.max(9, y1 * 0.075); for (let i = 0; i < n; i++) { const c = i % 2 ? T[5] : T[4]; g.fillStyle = c; g.fillRect(i * aw, 0, aw + 0.5, ah); g.beginPath(); g.arc((i + 0.5) * aw, ah, aw / 2, 0, Math.PI); g.fill(); } g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, ah - 2, W, 2);
    // キッチン
    const ts = 28; for (let y = y1; y < H; y += ts) for (let x = 0; x < W; x += ts) { g.fillStyle = (Math.round((y - y1) / ts) + Math.round(x / ts)) % 2 ? T[8] : T[9]; g.fillRect(x, y, ts + 0.5, ts + 0.5); }
    g.fillStyle = T[7]; g.fillRect(0, y1 - 5, W, 11); g.fillStyle = T[6]; g.fillRect(0, y1 - 8, W, 7); g.fillStyle = 'rgba(80,40,20,.1)'; g.fillRect(0, y1 + 6, W, 5);
    for (const y of [y2, y3]) { g.fillStyle = 'rgba(120,70,40,.13)'; g.fillRect(8, y - 3, W - 16, 3); }
    // 台
    for (const z of zones) {
      const [cx] = mid(z), b = z.y + z.h;
      if (z.k === 'bowl' || z.k === 'board' || z.k === 'stand') oval(g, cx, b - z.h * 0.13, z.w * 0.42, z.h * 0.1, 'rgba(110,60,40,.1)');
      if (z.k === 'raw') { rr(g, z.x + 2, z.y + 2, z.w - 4, z.h - 4, 11, '#e3bf98'); rr(g, z.x + 2, z.y + 2, z.w - 4, z.h - 7, 11, '#fffaf2'); }
    }
    document.documentElement.style.setProperty('--bg', T[10]);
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
    if (kind === 'put') tone(520, 760, 0.07, 0, 'triangle', 0.14);
    else if (kind === 'mix') tone(260 + n * 160, 300 + n * 180, 0.05, 0, 'sine', 0.07);
    else if (kind === 'cut') { tone(1300, 500, 0.035, 0, 'square', 0.05); tone(220, 130, 0.05, 0.01, 'triangle', 0.16); }
    else if (kind === 'done') { tone(700, 700, 0.07, 0, 'sine', 0.13); tone(1050, 1050, 0.12, 0.07, 'sine', 0.13); }
    else if (kind === 'ding') { tone(1568, 1568, 0.4, 0, 'sine', 0.16); tone(2093, 2093, 0.4, 0.12, 'sine', 0.1); }
    else if (kind === 'burn') { tone(220, 120, 0.3, 0, 'sawtooth', 0.08); tone(170, 90, 0.3, 0.12, 'sawtooth', 0.07); }
    else if (kind === 'serve') [0, 0.07, 0.14].forEach((a, i) => tone(784 * [1, 1.26, 1.5][i] * (1 + Math.min(5, n - 1) * 0.06), 784 * [1, 1.26, 1.5][i], 0.12, a, 'triangle', 0.15));
    else if (kind === 'come') { tone(880, 880, 0.12, 0, 'sine', 0.09); tone(698, 698, 0.2, 0.11, 'sine', 0.09); }
    else if (kind === 'leave') { tone(420, 330, 0.18, 0, 'triangle', 0.13); tone(330, 220, 0.3, 0.18, 'triangle', 0.13); }
    else if (kind === 'no') tone(210, 170, 0.12, 0, 'triangle', 0.13);
    else if (kind === 'bin') tone(300, 90, 0.18, 0, 'triangle', 0.15);
    else if (kind === 'buy') [0, 0.06, 0.12].forEach((a, i) => tone(988 + i * 330, 988 + i * 330, 0.1, a, 'square', 0.05));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 操作 ----------
  let clock = 0, pend = null, binOn = false, sel = -1, kb = null, savedAt = 0;
  const press = new Map(), pop = new Map(); let parts = [], fx = [], ghosts = [], seatT = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const playing = () => st && live(st) && !busy && sheet.hidden;
  const burst = (x, y, n, cs) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, max: 0.5 + Math.random() * 0.4, c: cs[i % cs.length] }); } };
  const GAY = ['#ff6f8e', '#ffd24a', '#6fc8ff', '#7fd98a', '#fff'];
  const float = (x, y, m, c) => fx.push({ t: 0, max: 1.1, x, y, m, c });
  const bump = (z) => pop.set(z.k + (z.k === 'raw' ? z.v : z.i), 0.22);
  const srcOf = (z) => (z.k === 'raw' ? { k: 'raw', v: z.v } : ['bowl', 'board', 'oven'].includes(z.k) && E.hold(st, z) ? { k: z.k, i: z.i } : null);
  const full = (z) => (z.k === 'bowl' ? st.bowls[z.i].in.length > 0 : z.k === 'board' ? st.boards[z.i] : z.k === 'oven' ? st.ovens[z.i] : z.k === 'stand' ? st.stands[z.i] : null);
  // 手に持っているものの絵
  function drawHeld(g, h, x, y, s) { if (h.t === 'raw' || h.t === 'top') picS(g, h.v, x, y, s, h.t === 'top'); else if (h.t === 'base' && h.baked) A.sponge(g, h.v, x, y + s * 0.2, s * 1.1); else { const c = h.t === 'cream' ? A.CREAM[h.v] : A.BASE[h.v]; oval(g, x, y, s * 0.42, s * 0.34, c[1]); oval(g, x, y - s * 0.05, s * 0.38, s * 0.28, c[0]); } }
  function doMove(src, dst) {
    const h = E.hold(st, src), a = mid(zone(src.k, src.k === 'raw' ? src.v : src.i)), z = zone(dst.k, dst.i), b = mid(z); if (!E.move(st, src, dst)) return false;
    fx.push({ t: 0, max: 0.17, a, b, h: { ...h } }); snd('put'); bump(z); pend = null; persist(); return true;
  }
  const why = (src) => {
    const h = E.hold(st, src), q = h.t === 'raw' ? E.item(h.v) : null;
    if (h.t === 'cream') return 'スポンジを飾り台にのせてから、ぬります'; if (h.t === 'top') return 'クリームをぬったケーキに、のせられます'; if (h.t === 'base') return h.baked ? '飾り台があいていません' : 'オーブンがあいていません';
    return q[3] === 'cut' ? 'まないたがあいていません' : q[3] === 'raw' ? 'クリームをぬったケーキに、のせられます' : q[3] === 'flav' ? '小麦粉とたまご、またはミルクのボウルに入れます' : 'ボウルがあいていません';
  };
  function toss(z) {
    if (!full(z)) { toast('捨てるものを選んでください'); return; }
    if (E.discard(st, z)) { const [x, y] = mid(z); burst(x, y, 8, ['#b8a89c', '#d8ccc0']); snd('bin'); binOn = false; persist(); }
  }
  function tap(z) {
    if (!playing()) return;
    if (pend) { const d = pend.list.find((q) => q.k === z.k && q.i === z.i); if (d) { doMove(pend.src, d); return; } const same = pend.src.k === z.k && (z.k === 'raw' ? pend.src.v === z.v : pend.src.i === z.i); pend = null; if (same) return; }
    if (z.k === 'bin') { binOn = !binOn; if (binOn) toast('捨てるものを押してください'); return; }
    if (binOn) { if (z.k === 'raw' || z.k === 'seat') { binOn = false; } else { toss(z); return; } }
    if (z.k === 'seat') { if (st.seats[z.i]) { sel = st.seats[z.i].o.id; bump(z); snd('put'); } return; }
    if (z.k === 'stand') {
      const c = st.stands[z.i]; if (!c) { toast('焼けた生地をのせる台です'); return; }
      const r = E.wanted(st, z.i) >= 0; if (r) { give(z); return; }
      snd('no'); toast(!c.c ? 'クリームをぬってください' : !c.t.length ? '飾りをのせてください' : 'この形の注文はありません'); return;
    }
    if (z.k === 'oven') { const o = st.ovens[z.i]; if (o && E.ovenState(st, o) === 'burnt') { toss(z); return; } if (!o || !E.hold(st, z)) { toast(o ? 'まだ焼いているところです' : 'まぜた生地を焼きます'); return; } }
    if (z.k === 'bowl' && !E.hold(st, z)) {
      const b = st.bowls[z.i]; if (E.mixable(b)) { stir(z, true); return; } toast(!b.in.length ? '小麦粉とたまごで生地、ミルクでクリームができます' : b.in.includes('flour') ? 'たまごも入れてください' : '小麦粉も入れてください'); return;
    }
    if (z.k === 'board' && !E.hold(st, z)) { if (st.boards[z.i]) chop(z); else toast('バナナなどを切る台です'); return; }
    const src = srcOf(z), r = E.route(st, src); bump(z);
    if (r.dst) doMove(src, r.dst); else if (r.list.length) { pend = { src, list: r.list }; snd('put'); toast('光っている所から選んでください'); } else { snd('no'); toast(why(src)); }
  }
  function stir(z, one, turn) { const b = st.bowls[z.i], p0 = b.p, ok = one ? E.mixTap(st, z.i) : E.mix(st, z.i, turn); b.a = (b.a || 0) + (one ? 0.9 : turn * TAU); if (Math.floor(b.p * 8) !== Math.floor(p0 * 8)) snd('mix', b.p); if (ok) { snd('done'); bump(z); const [x, y] = mid(z); burst(x, y, 8, ['#fff', '#ffe08a']); persist(); } return ok; }
  function chop(z) { const ok = E.cut(st, z.i), [x, y] = mid(z); snd('cut'); pop.set('knife' + z.i, 0.14); burst(x, y, 3, ['#fff']); if (ok) { snd('done'); bump(z); persist(); } return ok; }
  function give(z) {
    const c = st.stands[z.i], r = E.serve(st, z.i); if (!r) return; const s = zone('seat', r.seat), [x, y] = mid(s), a = mid(z);
    fx.push({ t: 0, max: 0.26, a, b: [x, y], cake: c }); ghosts.push({ t: 0, max: 1, who: r.o.who, z: s, happy: true }); snd('serve', r.combo); burst(x, y, 16, GAY);
    float(x, y - 14, '+' + r.sum, '#fff27a'); if (r.combo > 1) float(x, y + 10, 'つづけて' + r.combo + 'こ！', '#fff');
    const k = r.o.base[0] + '-' + r.o.cream, first = !save.book[k]; save.book[k] = (save.book[k] || 0) + 1; save.guests[r.o.who] = (save.guests[r.o.who] || 0) + 1; save.stats.served++; save.stats.earned += r.sum; save.stats.combo = Math.max(save.stats.combo, r.combo); if (r.o.base.length > 1) save.stats.tiers++;
    if (first) { save.coins += 100; toast('はじめてのケーキ！ 図鑑にのりました（+100コイン）'); } else if (save.guests[r.o.who] % 5 === 0 && save.guests[r.o.who] <= 25) { save.coins += 300; toast(A.GUEST[r.o.who][0] + 'と、もっとなかよくなりました（+300コイン）'); }
    if (st.mode === 'free') save.coins += Math.round(r.sum / 20) * 10;
    sel = -1; hud(); persist(); if (!live(st)) finish();
  }
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hitZone = (x, y) => zones.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
  cv.addEventListener('pointerdown', (e) => {
    if (!playing()) return; kb = null; const [x, y] = at(e), z = hitZone(x, y); if (!z) { pend = null; return; }
    try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ }
    const b = z.k === 'bowl' && st.bowls[z.i], c = z.k === 'board' && st.boards[z.i], free = !pend && !binOn;
    press.set(e.pointerId, { z, x0: x, y0: y, x, y, len: 0, mode: free && b && E.mixable(b) ? 'mix' : free && c && c.p < 1 ? 'cut' : 'pick', src: free ? srcOf(z) || (z.k === 'stand' && st.stands[z.i] ? { k: 'stand', i: z.i } : null) : null });
  });
  cv.addEventListener('pointermove', (e) => {
    const p = press.get(e.pointerId); if (!p) return; const [x, y] = at(e), d = Math.hypot(x - p.x, y - p.y); p.x = x; p.y = y; p.len += d; if (!playing()) return;
    if (p.mode === 'mix' && p.len > 6) { const b = st.bowls[p.z.i]; if (!E.mixable(b)) { p.mode = 'end'; return; } if (stir(p.z, false, d / (TAU * Math.min(30, p.z.w * 0.28)))) p.mode = 'end'; }
    else if (p.mode === 'cut' && p.len > 26) { p.len = 0; p.cut = 1; const c = st.boards[p.z.i]; if (!c || c.p >= 1) p.mode = 'end'; else if (chop(p.z)) p.mode = 'end'; }
    else if (p.mode === 'pick' && !p.carry && p.src && Math.hypot(x - p.x0, y - p.y0) > 11) { p.carry = p.src.k === 'stand' ? { t: 'cake' } : E.hold(st, p.src); p.list = p.src.k === 'stand' ? [] : E.targets(st, p.src); }
  });
  function lift(e) {
    const p = press.get(e.pointerId); if (!p) return; press.delete(e.pointerId); if (!playing() || p.mode === 'end' || e.type === 'pointercancel') return;
    if (p.carry) {
      const z = hitZone(p.x, p.y); if (!z || z === p.z) return;
      if (z.k === 'bin') { if (p.src.k !== 'raw') toss(p.src); return; }
      if (p.src.k === 'stand') { if (z.k === 'seat' && E.wanted(st, p.src.i) >= 0) give(zone('stand', p.src.i)); return; }
      if (!p.list.some((d) => d.k === z.k && d.i === z.i) || !doMove(p.src, { k: z.k, i: z.i })) { snd('no'); toast(why(p.src)); }
      return;
    }
    if (p.mode === 'mix' && p.len > 6) return; if (p.mode === 'cut' && p.cut) return; tap(p.z);
  }
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('keydown', (e) => {
    if (!playing()) return; const k = e.key;
    if (k.startsWith('Arrow')) { e.preventDefault(); if (!kb) { kb = zone('raw', 'flour'); return; } const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], [x, y] = mid(kb); let best = null, bv = 1e9; for (const z of zones) { if (z === kb) continue; const [a, b] = mid(z), m = (a - x) * dx + (b - y) * dy, o = Math.abs((a - x) * dy) + Math.abs((b - y) * dx); if (m > 8 && m + o * 1.6 < bv) { bv = m + o * 1.6; best = z; } } if (best) kb = best; }
    else if ((k === ' ' || k === 'Enter') && kb) { e.preventDefault(); tap(kb); } else if (k === 'Escape') { pend = null; binOn = false; }
  });

  // ---------- 毎フレーム ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let last = performance.now();
  const curSeat = () => { let i = st.seats.findIndex((s) => s && s.o.id === sel); if (i < 0) { st.seats.forEach((s, k) => { if (s && (i < 0 || s.left < st.seats[i].left)) i = k; }); if (i >= 0) sel = st.seats[i].o.id; } return i; };
  function update(dt) {
    clock += dt;
    if (playing()) {
      for (const q of E.tick(st, dt)) {
        if (q.t === 'come') { seatT[q.i] = clock; snd('come'); hud(); } else if (q.t === 'ding') { snd('ding'); bump(zone('oven', q.i)); }
        else if (q.t === 'burn') { snd('burn'); save.stats.burnt++; toast('こげてしまいました。オーブンを押すと捨てられます'); }
        else if (q.t === 'leave') { snd('leave'); ghosts.push({ t: 0, max: 1, who: q.o.who, z: zone('seat', q.i), happy: false }); hud(); }
      }
      if (!live(st)) finish(); else if (clock - savedAt > 3) { savedAt = clock; persist(); }
    }
    for (const [o, t] of pop) { if (t - dt <= 0) pop.delete(o); else pop.set(o, t - dt); }
    for (const a of [fx, ghosts]) for (let i = a.length - 1; i >= 0; i--) { a[i].t += dt; if (a[i].t > a[i].max) a.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
  }
  const font = (z) => `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`;
  function text(g, m, x, y, z, c, edge, al) { g.font = font(z); g.textAlign = al || 'center'; g.textBaseline = 'middle'; if (edge) { g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = z * 0.3; g.strokeText(m, x, y); } g.fillStyle = c; g.fillText(m, x, y); }
  const pill = (g, m, x, y, z, bg, c) => { g.font = font(z); const w = g.measureText(m).width + z * 1.1; rr(g, x - w / 2, y - z * 0.82, w, z * 1.64, z * 0.82, bg); text(g, m, x, y + z * 0.05, z, c); };
  const grow = (z) => { const p = pop.get(z.k + (z.k === 'raw' ? z.v : z.i)) || 0; return 1 + Math.sin(p / 0.22 * Math.PI) * 0.1; };
  const zoomed = (g, x, y, k, f) => { if (k === 1) { f(); return; } g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); f(); g.restore(); };
  const faceY = (z) => z.y + Math.max(11, z.h * 0.09) + z.h * 0.17;
  function drawSeat(g, z) {
    const s = st.seats[z.i], [cx] = mid(z), r = Math.min(z.h * 0.115, z.w * 0.2), by = z.y + z.h - 8; if (!s) return;
    const a = Math.min(1, (clock - (seatT[z.i] === undefined ? -9 : seatT[z.i])) / 0.35), k = s.left / s.max, free = st.mode === 'free', shake = k < 0.2 && !free && !calm ? Math.sin(clock * 22) * 1.4 : 0;
    g.save(); g.globalAlpha = a; g.translate(shake, (1 - a) * 24);
    A.guest(g, s.o.who, cx, faceY(z), r, free ? 1 : k, false);
    const y0 = z.y + z.h * 0.42, h = by - y0, w = Math.min(z.w - 6, h * 1.15), x0 = cx - w / 2, on = s.o.id === sel;
    rr(g, x0 - (on ? 3 : 0), y0 - (on ? 3 : 0), w + (on ? 6 : 0), h + (on ? 6 : 3), 13, on ? '#ff6f8e' : 'rgba(90,50,30,.2)'); rr(g, x0, y0, w, h, 11, s.o.kind === 'vip' ? '#fff3c4' : s.o.kind === 'hurry' ? '#ffe4dd' : '#fff'); poly(g, [[cx - 7, y0 + 1], [cx, y0 - 7], [cx + 7, y0 + 1]], on ? '#ff6f8e' : '#fff');
    const cw = Math.min(w * 0.66, h * 0.72); zoomed(g, cx, y0 + h * 0.5, grow(z), () => cakeS(g, { b: s.o.base, c: s.o.cream, t: s.o.tops }, cx, y0 + h * 0.71, cw, 0));
    if (s.o.kind !== 'n') pill(g, s.o.kind === 'vip' ? 'おとくい' : 'いそぎ', cx, y0 + 5, Math.min(11, w / 7), s.o.kind === 'vip' ? '#e09a00' : '#e0453a', '#fff');
    if (!free) { const bw = w - 14; rr(g, x0 + 7, by - 11, bw, 6, 3, '#eadad2'); rr(g, x0 + 7, by - 11, Math.max(6, bw * k), 6, 3, k > 0.5 ? '#5cbf6a' : k > 0.25 ? '#f5a623' : '#e8413c'); }
    g.restore();
  }
  function drawStand(g, z) {
    const c = st.stands[z.i], [cx] = mid(z), two = c && c.b.length > 1, w = Math.min(z.w * 0.62, z.h * (two ? 0.72 : 0.82)), y = z.y + z.h * 0.76, ok = c && E.wanted(st, z.i) >= 0;
    if (ok) { const q = calm ? 0.5 : 0.5 + Math.sin(clock * 6) * 0.2; oval(g, cx, y - w * 0.2, w * 0.85, w * 0.6, `rgba(255,226,100,${q})`); }
    zoomed(g, cx, y, grow(z), () => { if (c) cakeS(g, c, cx, y, w, save.plate); else { A.plate(g, cx, y, w, save.plate); text(g, '飾り台', cx, y - 1, Math.min(12, w * 0.15), save.plate === 8 ? '#c9d2ff' : '#b99a8c'); } });
    if (ok) pill(g, 'わたす', cx, z.y + z.h - 11, 13, '#ff4f78', '#fff');
  }
  function drawOven(g, z) {
    const o = st.ovens[z.i], [cx] = mid(z), w = Math.min(z.w - 8, z.h * 1.25), h = z.h - 10, x = cx - w / 2, y = z.y + 5, s = o && E.ovenState(st, o), hot = s === 'bake' || s === 'ready';
    zoomed(g, cx, y + h / 2, grow(z), () => {
      rr(g, x, y + 3, w, h, 10, '#8f3d34'); rr(g, x, y, w, h, 10, s === 'ready' ? '#ff8a6a' : '#e0705c'); rr(g, x + w * 0.08, y + h * 0.1, w * 0.84, h * 0.62, 7, '#5a2c28'); rr(g, x + w * 0.12, y + h * 0.14, w * 0.76, h * 0.54, 5, hot ? '#ffab57' : s === 'burnt' ? '#54403c' : '#7c4a42');
      if (hot && !calm) { g.globalAlpha = 0.35 + Math.sin(clock * 7 + z.i) * 0.15; rr(g, x + w * 0.12, y + h * 0.14, w * 0.76, h * 0.54, 5, '#ffdc7a'); g.globalAlpha = 1; }
      if (o) { const t = o.t / E.bakeLen(st); g.save(); g.beginPath(); g.rect(x + w * 0.12, y + h * 0.14, w * 0.76, h * 0.54); g.clip(); A.sponge(g, o.b, cx, y + h * 0.58, Math.min(w * 0.5, h * 0.66), s === 'burnt', Math.min(1, 0.35 + t * 0.65)); g.restore(); }
      if (o && s !== 'burnt') { const bx = x + w * 0.08, bw = w * 0.84, by = y + h * 0.79, L = E.bakeLen(st), Q = E.readyLen(st); rr(g, bx, by, bw, h * 0.11, h * 0.055, '#5a2c28'); if (s === 'bake') rr(g, bx, by, Math.max(h * 0.11, bw * o.t / L), h * 0.11, h * 0.055, '#ffd24a'); else rr(g, bx, by, st.mode === 'free' ? bw : Math.max(h * 0.11, bw * (1 - (o.t - L) / Q)), h * 0.11, h * 0.055, st.mode === 'free' || o.t - L < Q * 0.55 ? '#6fdc6a' : '#ff4a3a'); }
      else if (!o) for (const q of [0.3, 0.5, 0.7]) oval(g, x + w * q, y + h * 0.85, h * 0.05, h * 0.05, '#ffd9b8');
    });
    if (s === 'ready') pill(g, '焼けた！', cx, y + h * 0.2, Math.min(13, w * 0.15), '#fff', '#c9402e');
    if (s === 'burnt') { if (!calm) for (let i = 0; i < 3; i++) { const k = (clock * 0.5 + i / 3) % 1; oval(g, cx + Math.sin(k * 6 + i) * 6 + (i - 1) * 10, y + h * 0.2 - k * 24, 5 + k * 6, 5 + k * 6, `rgba(80,70,70,${0.4 * (1 - k)})`); } pill(g, 'こげた', cx, y + h * 0.85, Math.min(12, w * 0.14), '#4a4240', '#fff'); }
  }
  function drawBowl(g, z) {
    const b = st.bowls[z.i], [cx] = mid(z), w = Math.min(z.w * 0.78, z.h * 1.05), y = z.y + z.h * 0.4, a = w / 2, e = w * 0.17, bot = z.y + z.h * 0.86, can = E.mixable(b);
    zoomed(g, cx, y, grow(z), () => {
      oval(g, cx, bot, a * 0.55, e * 0.5, 'rgba(90,50,30,.16)'); g.beginPath(); g.moveTo(cx - a, y); g.bezierCurveTo(cx - a * 0.95, bot - 4, cx - a * 0.5, bot, cx, bot); g.bezierCurveTo(cx + a * 0.5, bot, cx + a * 0.95, bot - 4, cx + a, y); g.closePath(); g.fillStyle = z.i ? '#8fd0b0' : '#8cc4ee'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(cx - a * 0.78, y, a * 0.16, bot - y); g.restore(); oval(g, cx, y, a, e, z.i ? '#c3ecd6' : '#c4e4fb'); oval(g, cx, y + e * 0.06, a * 0.9, e * 0.82, z.i ? '#6fb594' : '#6fa9d8');
      const mixed = b.p > 0 || b.r;
      if (mixed) { const f = b.in.find((q) => A.BASE[q]) || 'plain', c = b.in.includes('milk') ? A.CREAM[f] : A.BASE[f]; oval(g, cx, y + e * 0.14, a * 0.84, e * 0.72, c[1]); oval(g, cx, y + e * 0.06, a * 0.82, e * 0.66, c[0]); g.save(); g.translate(cx, y + e * 0.06); g.scale(1, e * 0.66 / (a * 0.82)); g.rotate(b.a || 0); g.strokeStyle = c[1]; g.lineWidth = a * 0.07; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 22; i++) { const t = i * 0.42, q = a * 0.66 * i / 22; g.lineTo(Math.cos(t) * q, Math.sin(t) * q); } g.stroke(); g.restore(); }
      if (!mixed) { const n = b.in.length, s = Math.min(w * 0.44, 38); b.in.forEach((k, i) => picS(g, k, cx + (i - (n - 1) / 2) * s * 0.78, y - s * 0.12 + (n > 2 && i === 1 ? -s * 0.2 : 0), s)); }
      if (b.r) { if (b.r.t === 'cream') { const c = A.CREAM[b.r.v]; for (const [dx, dy, q] of [[-0.3, 0, 0.26], [0.3, 0, 0.26], [0, -0.05, 0.34], [0, -0.32, 0.2]]) oval(g, cx + dx * a, y + dy * a * 0.8, q * a, q * a * 0.62, dy < -0.1 ? c[0] : c[1]); oval(g, cx, y - a * 0.1, a * 0.28, a * 0.15, c[0]); } }
      else if (mixed) { const t = b.a || 0, px = cx + Math.cos(t) * a * 0.45, py = y + Math.sin(t) * e * 0.4; line(g, [[px, py], [px + a * 0.36, py - a * 0.95]], '#c08a55', w * 0.07); for (const q of [-0.1, 0, 0.1]) line(g, [[px + a * 0.1, py - a * 0.26], [px + q * a, py]], '#e8edf2', w * 0.025); }
    });
    if (can) { rr(g, cx - a * 0.8, bot - 5, a * 1.6, 7, 3.5, '#fff'); rr(g, cx - a * 0.8, bot - 5, Math.max(7, a * 1.6 * b.p), 7, 3.5, '#ffb02e'); if (!b.p) pill(g, 'まぜる', cx, bot - 12, Math.min(12.5, w * 0.17), '#fff', '#b2365e'); }
    if (b.r) pill(g, b.r.t === 'cream' ? 'クリーム' : '生地', cx, bot - 6, Math.min(12, w * 0.16), '#fff', '#5a3b30');
  }
  function drawBoard(g, z) {
    const b = st.boards[z.i], [cx] = mid(z), w = Math.min(z.w - 10, z.h * 1.25), h = w * 0.5, y = z.y + z.h * 0.6, s = Math.min(w * 0.52, 46);
    zoomed(g, cx, y, grow(z), () => {
      rr(g, cx - w / 2, y - h / 2 + 5, w, h, 9, '#b67c45'); rr(g, cx - w / 2, y - h / 2, w, h, 9, '#e8bd85'); for (const q of [0.3, 0.55, 0.78]) line(g, [[cx - w * 0.4, y - h / 2 + h * q], [cx + w * 0.34, y - h / 2 + h * q]], 'rgba(160,100,50,.2)', 1.5); oval(g, cx + w * 0.42, y - h * 0.3, 3.2, 3.2, '#b67c45');
      if (b && b.p >= 1) for (const [dx, dy] of [[-0.26, 0.06], [0.24, 0.1], [0, -0.12]]) picS(g, b.k, cx + dx * w, y + dy * h - 2, s * 0.72, true);
      else if (b) { picS(g, b.k, cx, y - 4, s); for (let i = 1; i <= 3; i++) if (b.p > i * 0.24) line(g, [[cx - s * 0.5 + s * i * 0.25, y - s * 0.46], [cx - s * 0.5 + s * i * 0.25, y + s * 0.3]], '#fffc', 2.4); }
      const kn = pop.get('knife' + z.i) || 0; if (!b || b.p < 1) { const kx = b ? cx - s * 0.5 + s * Math.min(0.9, b.p + 0.18) : cx + w * 0.16, ky = b ? y - s * (kn ? 0.2 : 0.62) : y - h * 0.1; g.save(); g.translate(kx, ky); if (!b) g.rotate(1.2); g.beginPath(); g.moveTo(-2, 0); g.lineTo(-2, -s * 0.62); g.lineTo(s * 0.2, -s * 0.62); g.quadraticCurveTo(s * 0.24, -s * 0.1, -2, 0); g.fillStyle = '#e6ecf2'; g.fill(); rr(g, -3, -s, s * 0.17, s * 0.42, 3, '#7a4a34'); g.restore(); }
    });
    if (b) pill(g, b.p >= 1 ? 'のせる' : '切る', cx, y + h / 2 + 3, Math.min(12.5, w * 0.15), '#fff', '#b2365e');
  }
  function drawBin(g, z) { const [cx, cy] = mid(z), w = Math.min(z.w * 0.6, z.h * 0.5), h = w * 1.05, y = cy - h * 0.42; if (binOn) oval(g, cx, cy, w * 0.95, w * 0.95, 'rgba(255,90,90,.35)'); rr(g, cx - w * 0.42, y, w * 0.84, h, 6, '#7f95a3'); for (const q of [-0.2, 0, 0.2]) line(g, [[cx + q * w, y + h * 0.25], [cx + q * w * 0.9, y + h * 0.8]], '#a9bcc7', 3); rr(g, cx - w * 0.52, y - 5, w * 1.04, 8, 4, binOn ? '#ff6b6b' : '#5f7583'); rr(g, cx - w * 0.14, y - 10, w * 0.28, 6, 3, '#5f7583'); text(g, 'すてる', cx, y + h + 10, 11.5, '#80605a'); }
  // えらんだ注文のレシピ
  function drawStrip(g) {
    const [y, h] = G.strip, i = curSeat(), s = Math.min(h * 0.76, 27), cy = y + h / 2; rr(g, 6, y + 1, W - 12, h - 3, 10, '#ffffffee'); if (i < 0) { text(g, st.next < 1 ? 'もうすぐお客さんが来ます' : 'つぎのお客さんを待っています', W / 2, cy, 13, '#a07468'); return; }
    const o = st.seats[i].o, gs = [...o.base.map((b) => ['#ffe7bd', ['flour', 'egg'].concat(b === 'plain' ? [] : b), 0]), ['#ffdfe8', ['milk'].concat(o.cream === 'plain' ? [] : o.cream), 0], ['#dff2d6', o.tops, 1]], n = gs.reduce((a, q) => a + q[1].length, 0), gap = 13, k = Math.min(s, (W - 34 - gap * gs.length) / n), tot = n * k + gap * (gs.length - 1) + 6 * gs.length; let x = (W - tot) / 2;
    gs.forEach(([c, list, done], q) => { const w = list.length * k + 6; rr(g, x, cy - h * 0.38, w, h * 0.74, 8, c); list.forEach((v, j) => picS(g, v, x + 3 + (j + 0.5) * k, cy, k * 0.98, done && v !== 'choco')); x += w; if (q < gs.length - 1) poly(g, [[x + 4, cy - 5], [x + 10, cy], [x + 4, cy + 5]], '#d98a9c'); x += gap; });
  }
  function drawShelf(g) { for (const z of zones) if (z.k === 'raw') { const [cx, cy] = mid(z), s = Math.min(z.w * 0.78, z.h * 0.8, 44); zoomed(g, cx, cy, grow(z), () => picS(g, z.v, cx, cy - 1, s)); } }
  const ring = (g, z, c, w) => { rr(g, z.x + 3, z.y + 3, z.w - 6, z.h - 6, 14); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  // 手伝い：つぎに押す所
  const helping = () => save.help && (st.mode === 'level' ? st.level <= 3 : false);
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); if (!under) return; ctx.drawImage(under, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const g = ctx; curSeat();
    for (const z of zones) if (z.k === 'seat') drawSeat(g, z);
    for (const q of ghosts) { const [cx] = mid(q.z), k = q.t / q.max; g.globalAlpha = Math.min(1, (1 - k) * 2); A.guest(g, q.who, cx + (q.happy ? 0 : k * 26), faceY(q.z) - (q.happy ? Math.abs(Math.sin(k * 9)) * 8 : 0), Math.min(q.z.h * 0.115, q.z.w * 0.2), q.happy ? 1 : 0, q.happy); g.globalAlpha = 1; }
    for (const z of zones) if (z.k === 'stand') drawStand(g, z); else if (z.k === 'oven') drawOven(g, z); else if (z.k === 'bin') drawBin(g, z); else if (z.k === 'bowl') drawBowl(g, z); else if (z.k === 'board') drawBoard(g, z);
    drawStrip(g); drawShelf(g);
    const blink = calm ? 0.9 : 0.65 + Math.sin(clock * 7) * 0.35, carry = [...press.values()].filter((p) => p.carry);
    for (const d of (pend ? pend.list : []).concat(...carry.map((p) => p.list))) ring(g, zone(d.k, d.i), `rgba(255,79,120,${blink})`, 4);
    if (pend) ring(g, zone(pend.src.k, pend.src.k === 'raw' ? pend.src.v : pend.src.i), '#ffb02e', 4);
    if (binOn) for (const z of zones) if (['bowl', 'board', 'oven', 'stand'].includes(z.k) && full(z)) ring(g, z, `rgba(230,60,60,${blink})`, 4);
    if (kb) ring(g, kb, '#1f6fd0', 3.5);
    if (helping() && playing() && !pend && !binOn && !carry.length) { const i = curSeat(), h = i >= 0 && E.guide(st, st.seats[i].o); if (h) { if (h.z) { const z = zone(h.z.k, h.z.k === 'raw' ? h.z.v : h.z.i), [x] = mid(z), d = calm ? 0 : Math.abs(Math.sin(clock * 4)) * 6; ring(g, z, `rgba(255,150,0,${blink})`, 4); poly(g, [[x - 9, z.y - 12 - d], [x + 9, z.y - 12 - d], [x, z.y + 1 - d]], '#ff8a00'); } const y = G.y2 - 4; g.font = font(14); const w = g.measureText(h.m).width + 26; rr(g, W / 2 - w / 2, y - 15, w, 30, 15, 'rgba(74,43,38,.9)'); text(g, h.m, W / 2, y + 0.5, 14, '#fff'); } }
    for (const q of fx) { const k = q.t / q.max; if (q.m) { g.globalAlpha = Math.min(1, (1 - k) * 2.4); text(g, q.m, Math.max(62, Math.min(W - 62, q.x)), q.y - k * 34, 18, q.c, '#7a2f45'); g.globalAlpha = 1; } else { const x = q.a[0] + (q.b[0] - q.a[0]) * k, y = q.a[1] + (q.b[1] - q.a[1]) * k - Math.sin(k * Math.PI) * 26; if (q.cake) cakeS(g, q.cake, x, y, 58, save.plate); else drawHeld(g, q.h, x, y, 34); } }
    for (const p of carry) { if (p.src.k === 'stand') { const c = st.stands[p.src.i]; if (c) cakeS(g, c, p.x, p.y - 10, 62, save.plate); } else drawHeld(g, p.carry, p.x, p.y - 22, 46); }
    for (const p of parts) { g.globalAlpha = 1 - p.t / p.max; oval(g, p.x, p.y, 3.4, 3.4, p.c); } g.globalAlpha = 1;
  }
  function frame(now) { const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; if (st) { update(dt); if (due(now)) draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP'), sum = (a) => a.reduce((x, y) => x + y, 0);
  const starRow = (n) => [1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('');
  function hud() {
    const m = st.mode, rush = m === 'rush', free = m === 'free';
    $('lvLabel').textContent = { level: 'ステージ', daily: 'きょう', rush: '行列', free: 'のんびり' }[m]; $('lv').textContent = m === 'level' ? st.level : m === 'daily' ? dayLabel(st.day) : st.served + '人';
    $('cntLabel').textContent = rush ? '帰ってよいのは' : 'お客さん'; $('cnt').textContent = rush ? `あと${Math.max(0, 3 - st.lost)}人` : free ? '時間切れなし' : `あと${st.q.length - st.next + st.seats.filter(Boolean).length}人`; $('cnt').parentNode.classList.toggle('warn', rush && st.lost >= 2);
    const s = st.line ? E.stars(st) : 0; $('parLabel').textContent = st.line ? (s < 3 ? `★${s + 1}は${fmtN(st.line[s])}から` : '売上') : '売上'; $('par').textContent = fmtN(st.coins); $('st').innerHTML = st.line ? starRow(s) : '';
  }
  let toastT = 0;
  // お知らせは、上のステージ・売上の欄に重ねて出す（レシピ・材料・ボウルをかくさないため）
  function toast(m) { const t = $('toast'), q = $('lv').closest('.hud').getBoundingClientRect(); t.textContent = m; t.style.top = q.top + q.height / 2 + 'px'; t.style.width = q.width + 'px'; t.style.minHeight = q.height + 'px'; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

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
  $('helpBtn').addEventListener('click', () => { if (!busy) showRecipe(close); });
  $('shopBtn').addEventListener('click', () => { if (!busy) showShop('up', close); });
  $('againBtn').addEventListener('click', () => { if (!busy) showAgain(close); });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('done'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0;
  const make = (m, n) => (m === 'daily' ? E.newDaily(today(), save.up) : m === 'rush' ? E.newRush(seed(), Math.max(12, save.level), save.up) : m === 'free' ? E.newFree(seed(), Math.max(12, save.level), save.up) : E.newLevel(n || save.level, save.up));
  function restart() { begin(st.mode === 'daily' ? E.newDaily(st.day, save.up) : make(st.mode, st.level)); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing() && st.next > 0 && st.mode !== 'free') showMenu(false); });

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint(g); return c; }
  // data-p="item:記号:大きさ:切った形" "cake:生地:クリーム:飾り+飾り:大きさ:皿" "guest:番号:大きさ:うれしい" "chef:大きさ:気分"
  function paintArt() {
    card.querySelectorAll('[data-p]').forEach((q) => {
      const a = q.dataset.p.split(':');
      if (a[0] === 'item') { const w = +a[2]; q.replaceWith(mini(w, w, (g) => pic(g, a[1], w / 2, w / 2, w * 0.92, a[3] === '1'))); }
      if (a[0] === 'cake') { const w = +a[4], b = a[1].split('+'); q.replaceWith(mini(w, w * (b.length > 1 ? 0.95 : 0.82), (g) => A.cake(g, { b, c: a[2] || null, t: a[3] ? a[3].split('+') : [] }, w / 2, w * (b.length > 1 ? 0.76 : 0.6), w * 0.66, a[5] === undefined ? save.plate : +a[5]))); }
      if (a[0] === 'plate') { const w = +a[2]; q.replaceWith(mini(w, w * 0.6, (g) => A.plate(g, w / 2, w * 0.28, w * 0.66, +a[1]))); }
      if (a[0] === 'guest') { const w = +a[2]; q.replaceWith(mini(w, w * 1.05, (g) => A.guest(g, +a[1], w / 2, w * 0.52, w * 0.29, 1, a[3] === '1'))); }
      if (a[0] === 'chef') { const w = +a[1]; q.replaceWith(mini(w, w * 1.1, (g) => A.chef(g, w / 2, w * 0.62, w * 0.34, a[2]))); }
    });
  }
  function dialog(html, actions) {
    press.clear(); pend = null; binOn = false; card.innerHTML = html; acts = actions; sheet.hidden = false; paintArt();
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); intro(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && !b.disabled && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars)) + save.daily.total;
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${starRow(n)}</div>`;
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);
  const purse = () => `<p class="coinl purse"><i></i>${fmtN(save.coins)} コイン</p>`;
  const F = E.FLAVORS.map((f) => f[0]), kinds = () => F.reduce((a, b) => a + F.filter((c) => save.book[b + '-' + c]).length, 0);

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, on = st.next > 0, go = first ? 'つづきをあそぶ' : 'もどる', B = (m) => (cur === m ? 'main' : '');
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today();
    dialog(`
      <div class="art" style="align-items:flex-end"><span data-p="cake:plain:plain:berry+berry:86"></span><span data-p="chef:84"></span><span data-p="cake:cocoa:berry:banana+cherry:86"></span></div>
      <h2 style="font-size:29px">てんてこケーキ屋さん</h2>
      <p class="sub">注文どおりに作って、お客さんにわたそう</p>
      <div class="btns">
        <button type="button" class="${B('level')}" data-a="level">ステージ ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${THEMES[Math.floor((lvN - 1) / 10) % THEMES.length][0]}・星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${B('daily')}" data-a="daily">きょうの注文　${isToday && on ? go : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : '毎日ちがう注文がとどきます'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <button type="button" class="${B('rush')}" data-a="rush">行列チャレンジ　${cur === 'rush' && on ? go : save.games.rush ? 'つづきから' : 'あそぶ'}<small>${save.rush.plays ? 'さいこう ' + save.rush.best + '人' : '3人帰ってしまうまで続きます'}</small></button>
        <button type="button" class="${B('free')}" data-a="free">のんびりキッチン　${cur === 'free' && on ? go : save.games.free ? 'つづきから' : 'あそぶ'}<small>時間切れも、こげることもありません</small></button>
        <div class="row" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-a="shop">おみせ</button><button type="button" data-a="book">ずかん</button><button type="button" data-a="pick">ステージをえらぶ</button><button type="button" data-a="help">あそびかた</button></div>
        ${on ? '<button type="button" data-a="again">はじめからやりなおす</button>' : ''}
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), rush: () => switchMode('rush'), free: () => switchMode('free'), shop: () => showShop('up', back), book: () => showBook('cake', back), pick: () => showPick(false), help: showHelp, again: () => showAgain(back), account: () => accountAct() });
  }
  const back = () => showMenu(menuFirst);
  // 途中でも、はじめからやりなおす（まちがえて押しても大丈夫なように、1回たしかめる）
  function showAgain(no) {
    const m = st.mode, name = m === 'level' ? `ステージ ${st.level}` : m === 'daily' ? 'きょうの注文' : m === 'rush' ? '行列チャレンジ' : 'のんびりキッチン';
    dialog(`<h2>やりなおす</h2><p>${name}を、<br>はじめからやりなおします。</p><p class="sub">${m === 'free' ? 'かせいだコインは、そのまま残ります' : m === 'rush' ? 'ここまでの人数と売上は、記録やコインになりません' : 'ここまでの売上は、コインになりません'}</p>
      <div class="btns"><button type="button" class="main" data-a="yes">やりなおす</button><button type="button" data-a="no">やめる</button></div>`, { yes: () => { shut(); restart(); }, no });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist(); let g = save.games[m]; if (m === 'daily' && (!g || g.day !== today())) g = null; shut(); begin(g ? { ...g } : make(m));
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>お客さんの<b>注文の絵と同じケーキ</b>を作ります。お客さんを押すと、その注文のレシピが材料の上に出ます。</li>
        <li><b>生地</b>：小麦粉とたまごをボウルに入れ、ぐるぐるしてまぜます。ボウルを押すと、オーブンで焼きます。</li>
        <li><b>クリーム</b>：ミルクをまぜて作ります。ボウルを押すと、焼けた生地にぬります。</li>
        <li><b>かざり</b>：クリームをぬってからのせます。バナナやキウイは、まないたで切ってからのせます。</li>
        <li>できたケーキを押すと、お客さんにわたせます。早いほどチップがふえ、<b>9秒以内につぎのケーキをわたす</b>とボーナスが付きます。</li>
        <li>焼けたら、<b>こげる前に</b>オーブンを押して出してください。</li>
        <li>まちがえたら「すてる」を押して、捨てるものを選びます。</li>
        <li>押すだけでも、指で運んでも遊べます。置く所がいくつかあるときは、光った所から選びます。</li>
        <li><b>やりなおす</b>：途中でも、いまのステージをはじめからやりなおせます。</li>
        <li>メニューやレシピを開いている間は、時間が止まります。</li>
      </ul>
      <div class="btns"><button type="button" data-a="tips">つぎに押す所を光らせる（ステージ3まで）：${save.help ? 'あり' : 'なし'}</button><button type="button" class="main" data-a="back">もどる</button></div>`, { back, tips: () => { save.help = !save.help; persist(); showHelp(); } });
  }
  function showRecipe(ret) {
    const n = st.level, fl = E.FLAVORS.filter((f) => f[3] <= n), P = (k, d) => `<i data-p="item:${k}:28:${d ? 1 : 0}"></i>`, cuts = E.ITEMS.filter((q) => q[3] === 'cut' && q[2] <= n), raws = E.ITEMS.filter((q) => q[3] === 'raw' && q[2] <= n);
    dialog(`<h2>レシピ</h2><p class="sub">読んでいる間は、時間が止まります</p>
      <h3>生地（まぜて、焼く）</h3>${fl.map((f) => `<div class="rec">${P('flour')}${P('egg')}${f[0] === 'plain' ? '' : P(f[0])}<span>${f[1]}</span><i data-p="cake:${f[0]}:::46:0"></i></div>`).join('')}
      <h3>クリーム（まぜて、ぬる）</h3>${fl.map((f) => `<div class="rec">${P('milk')}${f[0] === 'plain' ? '' : P(f[0])}<span>${f[2]}</span><i data-p="cake:plain:${f[0]}::46:0"></i></div>`).join('')}
      <h3>かざり</h3><div class="rec">${raws.map((q) => P(q[0])).join('')}<span>そのままのせる</span></div>${cuts.length ? `<div class="rec">${cuts.map((q) => P(q[0])).join('')}<span>切ってからのせる</span></div>` : ''}${n >= E.TIER ? '<div class="rec"><i data-p="cake:plain+plain:plain:berry:58:0"></i><span>2だん：焼けた生地を2つ重ねてから、クリーム</span></div>' : ''}
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: ret });
  }
  function showShop(tab, ret) {
    const T = `<div class="filter"><button type="button" data-a="up" aria-pressed="${tab === 'up'}">道具</button><button type="button" data-a="plate" aria-pressed="${tab === 'plate'}">お皿</button></div>`;
    const list = tab === 'up' ? E.UPS.map(([k, n, d]) => { const l = save.up[k] || 0, c = E.UPCOST[l]; return `<div class="up"><div><b>${n}</b> <span class="lvd" aria-label="${l}段階">${[0, 1, 2, 3, 4].map((i) => (i < l ? '<i>●</i>' : '●')).join('')}</span><small>${d}</small></div><button type="button" data-a="buy" data-k="${k}" ${c === undefined || save.coins < c ? 'disabled' : ''}>${c === undefined ? 'さいこう' : fmtN(c)}</button></div>`; }).join('') + `<p class="sub">強くした道具は、つぎに始めるステージから使えます</p>`
      : `<div class="menu">${A.PLATES.map(([n], i) => { const own = save.plates.includes(i), c = A.PLATE_COST[i]; return `<button type="button" data-a="dish" data-i="${i}" class="pickb ${save.plate === i ? 'cur' : ''}" aria-pressed="${save.plate === i}" ${!own && save.coins < c ? 'disabled' : ''}><span data-p="plate:${i}:80"></span><b>${n}</b>${own ? (save.plate === i ? 'つかっています' : 'もっています') : fmtN(c) + 'コイン'}</button>`; }).join('')}</div>`;
    dialog(`<h2>おみせ</h2>${purse()}${T}${list}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: ret, up: () => showShop('up', ret), plate: () => showShop('plate', ret),
      buy: (b) => { const k = b.dataset.k, l = save.up[k] || 0, c = E.UPCOST[l]; if (c === undefined || save.coins < c) return; save.coins -= c; save.up[k] = l + 1; if (st.next === 0) st.up = { ...save.up }; snd('buy'); persist(); const s = card.scrollTop; showShop('up', ret); card.scrollTop = s; },
      dish: (b) => { const i = +b.dataset.i; if (!save.plates.includes(i)) { if (save.coins < A.PLATE_COST[i]) return; save.coins -= A.PLATE_COST[i]; save.plates.push(i); snd('buy'); } else snd('put'); save.plate = i; persist(); const s = card.scrollTop; showShop('plate', ret); card.scrollTop = s; } });
  }
  function showBook(tab, ret) {
    const T = [['cake', 'ケーキ'], ['who', '常連さん'], ['rec', 'きろく']].map(([k, n]) => `<button type="button" data-a="${k}" aria-pressed="${tab === k}">${n}</button>`).join('');
    const body = tab === 'cake' ? `<p class="sub">生地とクリームの組み合わせ　${kinds()} / ${F.length ** 2}</p><div class="menu six">${F.map((b) => F.map((c) => { const n = save.book[b + '-' + c]; return n ? `<div><span data-p="cake:${b}:${c}::46:0"></span></div>` : '<div class="no">？</div>'; }).join('')).join('')}</div><p class="sub">横の1列が、同じ生地です。はじめて作ると100コインもらえます</p>`
      : tab === 'who' ? `<p class="sub">5回わたすごとに、ハートが1つふえます</p><div class="menu">${A.GUEST.map(([n], i) => { const c = save.guests[i] || 0, h = Math.min(5, Math.floor(c / 5)); return c ? `<div><span data-p="guest:${i}:62:1"></span><b style="font-size:12px">${n}</b><span style="color:#ff5d84;letter-spacing:1px">${'♥'.repeat(h)}<i style="font-style:normal;color:#e8cfcb">${'♥'.repeat(5 - h)}</i></span></div>` : '<div class="locked"><b style="font-size:26px;line-height:2.4">？</b></div>'; }).join('')}</div>`
        : `<table><tr><td>わたしたケーキ</td><td>${fmtN(save.stats.served)}こ</td></tr><tr><td>売上の合計</td><td>${fmtN(save.stats.earned)}</td></tr><tr><td>集めた星</td><td>${fmtN(totalStars())}</td></tr><tr><td>つづけてわたした最高</td><td>${save.stats.combo}こ</td></tr><tr><td>2だんケーキ</td><td>${fmtN(save.stats.tiers)}こ</td></tr><tr><td>行列チャレンジ</td><td>${save.rush.best}人</td></tr><tr><td>こがした生地</td><td>${fmtN(save.stats.burnt)}こ</td></tr><tr><td>きょうの注文をクリアした日</td><td>${save.daily.days}日</td></tr></table>`;
    dialog(`<h2>ずかん</h2><div class="filter">${T}</div>${body}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: ret, cake: () => showBook('cake', ret), who: () => showBook('who', ret), rec: () => showBook('rec', ret) });
  }
  function showPick(under3) {
    const max = save.level, list = [], curN = st.mode === 'level' ? st.level : 0;
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    dialog(`<h2>ステージをえらぶ</h2><p class="sub">クリアしたステージは、もう一度あそべます</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のステージはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    { all: () => showPick(false), u3: () => showPick(true), go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { close(); return; } shut(); persist(); begin(E.newLevel(n, save.up)); }, back });
  }
  // ---------- おわり ----------
  async function finish() {
    if (busy) return; busy = true; const done = st, L = done.mode === 'level', D = done.mode === 'daily', ok = done.status === 'clear', s = E.stars(done); hud(); let rec = false;
    save.coins += done.coins; save.games[done.mode] = null;
    if (ok && L) { const prev = save.stars[done.level] || 0; save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev; if (done.level >= save.level) save.level = done.level + 1; }
    if (ok && D) { const d = save.daily; if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; d.total += s; } else if (s > d.stars) { d.total += s - d.stars; d.stars = s; rec = true; } }
    if (done.mode === 'rush') { rec = done.served > save.rush.best; save.rush.best = Math.max(save.rush.best, done.served); save.rush.plays++; }
    const next = L ? E.newLevel(ok ? Math.min(done.level + 1, save.level) : done.level, save.up) : save.games.level || E.newLevel(save.level, save.up); save.games.level = next; save.mode = 'level'; persist(); cloudNow();
    await sleep(900); if (ok || rec) { snd('win'); burst(W / 2, H * 0.35, 40, GAY); } await sleep(ok ? 500 : 200); busy = false;
    const cheap = E.UPS.some(([k]) => E.UPCOST[save.up[k] || 0] <= save.coins), shop = `<button type="button" data-a="shop">おみせ${cheap ? '<small>道具を強くできます</small>' : ''}</button>`;
    const nums = `<div class="nums"><div><span>わたした数</span><b>${done.served}こ</b></div><div><span>帰った人</span><b>${done.lost}人</b></div><div><span>つづけて</span><b>${done.best}こ</b></div></div><p class="coinl"><i></i><b>+${fmtN(done.coins)}</b><small>（合計 ${fmtN(save.coins)}コイン）</small></p>`;
    const show = () => (ok ? dialog(`<div class="art"><span data-p="chef:92:happy"></span></div><h2>${L ? `ステージ ${done.level} クリア` : 'きょうの注文<br>クリア'}</h2>${starsHtml(s)}${rec ? '<p><span class="new">星がふえました</span></p>' : ''}${nums}${s < 3 ? `<p class="sub">星${s + 1}つは、売上 ${fmtN(done.line[s])}から</p>` : ''}
        <div class="btns"><button type="button" class="main" data-a="next">${L ? `ステージ ${next.level} へ` : 'ステージにもどる'}</button>${shop}<button type="button" data-a="again">もう一度${s < 3 ? '（星3つをめざす）' : ''}</button><button type="button" data-a="menu">メニュー</button></div>`, A2)
      : done.mode === 'rush' ? dialog(`<div class="art"><span data-p="chef:92"></span></div><h2>おつかれさま</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<div class="nums"><div><span>わたした数</span><b>${done.served}人</b></div><div><span>さいこう</span><b>${save.rush.best}人</b></div><div><span>つづけて</span><b>${done.best}こ</b></div></div><p class="coinl"><i></i><b>+${fmtN(done.coins)}</b><small>（合計 ${fmtN(save.coins)}コイン）</small></p><div class="btns"><button type="button" class="main" data-a="again">もう一度</button>${shop}<button type="button" data-a="menu">メニュー</button></div>`, A2)
        : dialog(`<div class="art"><span data-p="chef:92"></span></div><h2>もうすこし！</h2><p>クリアまで、売上があと ${fmtN(done.line[0] - done.coins)} でした。</p>${nums}<p class="sub">かせいだコインは残ります。おみせで道具を強くすると、らくになります</p><div class="btns"><button type="button" class="main" data-a="again">もう一度</button>${shop}<button type="button" data-a="menu">メニュー</button></div>`, A2));
    const fix = (g) => ({ ...g, up: { ...save.up } });
    const A2 = { next: () => { shut(); begin(fix(next)); }, again: () => { shut(); begin(L ? E.newLevel(done.level, save.up) : D ? E.newDaily(done.day, save.up) : make('rush')); }, shop: () => showShop('up', show), menu: () => { begin(fix(next), true); showMenu(false); } };
    show();
  }

  // 新しく始める
  function begin(game, quiet) {
    st = game; busy = false; parts = []; fx = []; ghosts = []; seatT = []; pop.clear(); press.clear(); pend = null; binOn = false; kb = null; sel = -1; if (st.next === 0) st.up = { ...save.up };
    if (W) paintRoom(); hud(); persist(); if (!quiet) intro();
  }
  // 新しいものの説明
  function intro() {
    if (!sheet.hidden || !live(st) || busy) return;
    if (st.mode !== 'level') return; const q = E.NEWS.find((z) => z[0] === st.level); if (!q || save.told[q[0]]) return; save.told[q[0]] = 1; persist();
    const it = E.ITEMS.find((z) => z[2] === st.level && z[3] !== 'base'), cutIt = it && it[3] === 'cut', a = q[0] === E.TIER ? '<span data-p="cake:plain+berry:plain:berry:130"></span>' : q[0] === 17 ? '<span data-p="cake:berry:berry:berry:130"></span>' : it ? `<span data-p="item:${it[0]}:84"></span>${cutIt ? `<span data-p="item:${it[0]}:84:1"></span>` : it[3] === 'flav' ? `<span data-p="cake:${it[0]}:${it[0]}:berry:110"></span>` : ''}` : '<span data-p="chef:100:happy"></span>';
    dialog(`<h2>${q[1]}</h2><div class="art" style="align-items:center">${a}</div><p>${q[2]}</p><div class="btns"><button type="button" class="main" data-a="ok">はじめる</button></div>`, { ok: close });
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
    if (window.SiteCloud) return window.SiteCloud.open('cake');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/cake') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 100 + ((x.stats && x.stats.served) || 0) * 0.01;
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
  function resume() { let g = save.games[save.mode]; if (save.mode === 'daily' && g && g.day !== today()) g = null; return g ? { ...g } : save.mode === 'level' || save.mode === 'daily' ? make(save.mode) : E.newLevel(save.level, save.up); }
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
