// ぷるんブロック：画面（canvas への描画・ドラッグ・アニメーション・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => drag || back || dying.length || wob.size || parts.length || pops.length || flashes.length || handT.some((t) => t < 1);
  // 時間がたっても絵が変わらないとき。このときは、念のための1秒に1回だけにする
  const still = () => true;
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    const gap = quiet < 700 || moving ? 10 : quiet > 1500 && t - movedAt > 1500 && still() ? 1000 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const N = E.N;
  const $ = (id) => document.getElementById(id);
  const KEY = 'purun-block-v1';
  const TAU = Math.PI * 2;
  const validGame = (g) => g && Array.isArray(g.board) && g.board.length === N * N && Array.isArray(g.hand) && g.hand.length === 3 &&
    g.hand.every((p) => !p || (p.s >= 0 && p.s < E.SHAPES.length)) && ['stage', 'endless', 'daily'].includes(g.mode) && g.status !== 'clear';
  const fresh = () => ({ v: 1, sound: true, mode: 'stage', stage: 1, stars: {}, best: 0, daily: { day: '', best: 0, streak: 0, last: '', days: 0 }, games: { stage: null, endless: null, daily: null },
    stats: { lines: 0, placed: 0, combo: 0, perfect: 0, endless: 0, fruits: 0 }, at: 0 });

  let save = fresh();
  let st = null, busy = false;

  // ---------- 日づけ（その端末の日づけ） ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  // いまの盤面を保存の中へ（クリアした盤面は入れない。クリアしたときに、次のステージを入れてある）
  function syncCur() { if (st && st.status !== 'clear') { save.games[st.mode] = st; save.mode = st.mode; } }
  function persist() {
    syncCur();
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const d = fresh();
    const out = Object.assign(d, s);
    out.daily = Object.assign(fresh().daily, s.daily || {});
    out.stats = Object.assign(fresh().stats, s.stats || {});
    out.games = Object.assign(fresh().games, s.games || {});
    out.stars = s.stars || {};
    for (const k of Object.keys(out.games)) if (!validGame(out.games[k])) out.games[k] = null;
    return out;
  }

  // ---------- 色と絵 ----------
  const JELLY = ['#ff4f6d', '#ff9a3c', '#ffcf2e', '#4fcf6a', '#33b4ff', '#9a6bff', '#ff74cf'];
  const FRUIT = [['いちご', '#ff3b5c'], ['みかん', '#ff9a1f'], ['ぶどう', '#8e44d8'], ['メロン', '#8ad14c']];
  const INK = '#4a1d40';
  function hexRgb(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function dot(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); }
  function oval(g, x, y, rx, ry, rot, c, line) {
    g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (c) { g.fillStyle = c; g.fill(); }
    if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
  }
  // フルーツの絵（中心 0,0、半径 R）
  function fruit(g, k, R) {
    const L = Math.max(1, R * 0.1);
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (k === 0) { // いちご
      g.beginPath(); g.moveTo(0, R * 0.95);
      g.bezierCurveTo(-R * 0.55, R * 0.7, -R * 0.95, R * 0.05, -R * 0.8, -R * 0.4);
      g.bezierCurveTo(-R * 0.65, -R * 0.75, -R * 0.2, -R * 0.65, 0, -R * 0.55);
      g.bezierCurveTo(R * 0.2, -R * 0.65, R * 0.65, -R * 0.75, R * 0.8, -R * 0.4);
      g.bezierCurveTo(R * 0.95, R * 0.05, R * 0.55, R * 0.7, 0, R * 0.95);
      g.fillStyle = FRUIT[0][1]; g.fill(); g.strokeStyle = INK; g.lineWidth = L; g.stroke();
      for (const [x, y] of [[-0.4, -0.15], [0, -0.2], [0.4, -0.15], [-0.22, 0.2], [0.22, 0.2], [0, 0.55], [-0.5, 0.2], [0.5, 0.2]]) oval(g, x * R, y * R, R * 0.05, R * 0.08, 0, '#ffe27a');
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.55; oval(g, Math.cos(a) * R * 0.28, -R * 0.62 + Math.sin(a) * R * 0.1 + R * 0.05, R * 0.24, R * 0.09, a, '#3fae3a'); }
      g.beginPath(); g.moveTo(0, -R * 0.62); g.lineTo(R * 0.05, -R * 0.95); g.strokeStyle = '#2e7d32'; g.lineWidth = L * 1.3; g.stroke();
      oval(g, -R * 0.45, -R * 0.3, R * 0.14, R * 0.07, -0.7, '#ffffff88');
    } else if (k === 1) { // みかん
      oval(g, 0, R * 0.1, R * 0.88, R * 0.8, 0, FRUIT[1][1], L);
      for (const [x, y] of [[-0.4, 0.1], [0.3, 0.38], [0.05, -0.15], [-0.15, 0.5], [0.5, 0]]) dot(g, x * R, y * R, R * 0.045, '#e06a00');
      oval(g, R * 0.22, -R * 0.68, R * 0.28, R * 0.12, -0.4, '#3fae3a', L * 0.7);
      dot(g, 0, -R * 0.66, R * 0.09, '#6d4c41');
      oval(g, -R * 0.42, -R * 0.2, R * 0.2, R * 0.1, -0.6, '#ffffff88');
    } else if (k === 2) { // ぶどう
      g.beginPath(); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.08, -R * 0.95); g.strokeStyle = '#6d4c41'; g.lineWidth = L * 1.3; g.stroke();
      oval(g, R * 0.36, -R * 0.75, R * 0.28, R * 0.13, -0.3, '#3fae3a', L * 0.7);
      for (const [x, y] of [[-0.46, -0.32], [0, -0.32], [0.46, -0.32], [-0.23, 0.1], [0.23, 0.1], [0, 0.52]]) {
        dot(g, x * R, y * R, R * 0.27, FRUIT[2][1]); g.strokeStyle = INK; g.lineWidth = L * 0.8; g.stroke();
        dot(g, x * R - R * 0.08, y * R - R * 0.09, R * 0.07, '#ffffffaa');
      }
    } else { // メロン
      oval(g, 0, R * 0.12, R * 0.86, R * 0.82, 0, FRUIT[3][1], L);
      g.save(); g.beginPath(); g.ellipse(0, R * 0.12, R * 0.8, R * 0.76, 0, 0, TAU); g.clip();
      g.strokeStyle = '#e9ffd0'; g.lineWidth = L * 0.7;
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * R * 0.32 - R, -R); g.lineTo(i * R * 0.32 + R, R * 1.2); g.stroke(); g.beginPath(); g.moveTo(i * R * 0.32 + R, -R); g.lineTo(i * R * 0.32 - R, R * 1.2); g.stroke(); }
      g.restore();
      g.beginPath(); g.moveTo(-R * 0.25, -R * 0.82); g.lineTo(R * 0.25, -R * 0.82); g.moveTo(0, -R * 0.82); g.lineTo(0, -R * 0.62); g.strokeStyle = '#6d8a2a'; g.lineWidth = L * 1.4; g.stroke();
      oval(g, -R * 0.42, -R * 0.18, R * 0.18, R * 0.09, -0.6, '#ffffff99');
    }
  }
  // ゼリーのブロック1つ（大きさ s。f はフルーツ、-1 でなし）
  const cache = new Map();
  let dpr = 1;
  function cellImg(c, f, s) {
    const k = c + '|' + f + '|' + Math.round(s * 4);
    let cv2 = cache.get(k);
    if (cv2) return cv2;
    cv2 = document.createElement('canvas');
    cv2.width = cv2.height = Math.max(2, Math.ceil(s * dpr));
    const g = cv2.getContext('2d');
    g.scale(dpr, dpr);
    const col = f >= 0 ? '#fff1e4' : JELLY[c % JELLY.length];
    const m = s * 0.04, w = s - m * 2, r = s * 0.24;
    rr(g, m, m + s * 0.03, w, w - s * 0.02, r); g.fillStyle = mix(col, '#2a0a20', 0.45); g.fill();
    const gr = g.createLinearGradient(0, m, 0, m + w);
    gr.addColorStop(0, mix(col, '#ffffff', 0.35)); gr.addColorStop(0.5, col); gr.addColorStop(1, mix(col, '#3a0a2a', 0.22));
    rr(g, m, m, w, w - s * 0.04, r); g.fillStyle = gr; g.fill();
    g.strokeStyle = mix(col, '#3a0a2a', 0.35); g.lineWidth = Math.max(1, s * 0.03); g.stroke();
    // つや
    rr(g, m + s * 0.14, m + s * 0.09, w * 0.56, s * 0.16, s * 0.08); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    dot(g, m + w - s * 0.2, m + w - s * 0.26, s * 0.05, 'rgba(255,255,255,.4)');
    if (f >= 0) { g.save(); g.translate(s / 2, s * 0.52); fruit(g, f, s * 0.32); g.restore(); }
    cache.set(k, cv2);
    return cv2;
  }
  // こおり（ブロックの上にかぶさる）
  function iceImg(s) {
    const k = 'ice|' + Math.round(s * 4);
    let cv2 = cache.get(k);
    if (cv2) return cv2;
    cv2 = document.createElement('canvas');
    cv2.width = cv2.height = Math.max(2, Math.ceil(s * dpr));
    const g = cv2.getContext('2d');
    g.scale(dpr, dpr);
    const m = s * 0.02, w = s - m * 2;
    rr(g, m, m, w, w, s * 0.2);
    const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, 'rgba(225,248,255,.92)'); gr.addColorStop(1, 'rgba(150,210,245,.78)');
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, s * 0.06); g.stroke();
    g.strokeStyle = 'rgba(90,160,210,.9)'; g.lineWidth = Math.max(1, s * 0.03);
    g.beginPath(); g.moveTo(s * 0.18, s * 0.3); g.lineTo(s * 0.42, s * 0.46); g.lineTo(s * 0.36, s * 0.7); g.moveTo(s * 0.42, s * 0.46); g.lineTo(s * 0.72, s * 0.38); g.lineTo(s * 0.84, s * 0.62); g.stroke();
    g.beginPath(); g.moveTo(s * 0.2, s * 0.16); g.lineTo(s * 0.5, s * 0.16); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1.5, s * 0.06); g.stroke();
    cache.set(k, cv2);
    return cv2;
  }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, cs = 40, bx = 0, by = 0, trayY = 0, trayH = 0, ts = 20;
  function layout() {
    const r = $('table').getBoundingClientRect();
    const nd = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    if (r.width === W && r.height === H && nd === dpr && cache.size) return;
    if (nd !== dpr) cache.clear();
    dpr = nd; W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cs = Math.max(10, Math.min((W - 24) / N, (H - 28) / (N + 3.2), 64));
    const total = cs * N + 14 + cs * 3.2;
    bx = (W - cs * N) / 2;
    by = Math.max(12, (H - total) * 0.3);
    trayY = by + cs * N + 14; trayH = Math.max(cs * 3.2, H - trayY - 6);
    ts = cs * 0.62;
    cache.clear();
  }
  const slotX = (i) => W * (i + 0.5) / 3;
  const slotY = () => trayY + trayH / 2;
  // 手もとでのブロックの大きさ（横に長いピースは、すこし小さく）
  const tsOf = (p) => Math.min(ts, (W / 3 - 10) / E.SHAPES[p.s].wd, (trayH - 12) / E.SHAPES[p.s].h);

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
    if (kind === 'pick') tone(520, 700, 0.06, 0, 'triangle', 0.12);
    else if (kind === 'put') { tone(260, 140, 0.12, 0, 'sine', 0.22); tone(520, 380, 0.08, 0.02, 'triangle', 0.08); }
    else if (kind === 'back') tone(330, 220, 0.1, 0, 'triangle', 0.1);
    else if (kind === 'clear') { const b = 520 * Math.pow(1.12, Math.min(n || 0, 10)); [0, 0.05, 0.1, 0.16].forEach((a, i) => tone(b * [1, 1.26, 1.5, 2][i], b * [1, 1.26, 1.5, 2][i] * 1.02, 0.16, a, 'triangle', 0.14)); }
    else if (kind === 'fruit') tone(880, 1320, 0.12, 0, 'sine', 0.14);
    else if (kind === 'ice') { tone(1800, 900, 0.08, 0, 'square', 0.05); tone(1200, 700, 0.1, 0.03, 'triangle', 0.08); }
    else if (kind === 'swap') tone(400, 820, 0.16, 0, 'sine', 0.15);
    else if (kind === 'perfect') [0, 0.08, 0.16, 0.24, 0.32, 0.44].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52, 3][i]; tone(f, f, 0.22, a, 'triangle', 0.15); });
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 動き ----------
  const wob = new Map();       // 置いたばかりのブロック：ぷるんとゆれる
  const dying = [];            // 消えていくブロック
  const parts = [], pops = [], flashes = [];
  const handT = [1, 1, 1];     // 手もとのピースが出てくるアニメーション
  let back = null;             // 置けなかったピースが手もとへもどる
  let drag = null;             // ドラッグ中のピース
  let fitOk = [true, true, true];
  let clock = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function refreshFit() { fitOk = st.hand.map((p) => !!p && E.fitsAny(st.board, p.s)); }
  function dealAnim() { for (let i = 0; i < 3; i++) handT[i] = -i * 0.07; }

  function burst(x, y, col, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = cs * (2 + Math.random() * 5);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - cs * 2.5, life: 0, max: 0.45 + Math.random() * 0.35, c: i % 3 ? col : '#fff', r: cs * (0.05 + Math.random() * 0.07) });
    }
  }
  const cellX = (i) => bx + (i % N) * cs, cellY = (i) => by + Math.floor(i / N) * cs;

  // ---------- 置く ----------
  async function put(slot, r, c) {
    const p = st.hand[slot];
    const res = E.place(st, slot, r, c);
    if (!res) return;
    snd('put');
    const now = clock;
    for (const i of res.placed) wob.set(i, now);
    save.stats.placed++;
    if (res.lines) {
      // 消える列：列の中ほどから外へ、順に消える
      const cr = res.rows.length ? res.rows : [], cc = res.cols.length ? res.cols : [];
      const midR = r + E.SHAPES[p.s].h / 2, midC = c + E.SHAPES[p.s].wd / 2;
      for (const d of res.removed) {
        const rr0 = Math.floor(d.i / N), cc0 = d.i % N;
        const dist = Math.min(cr.includes(rr0) ? Math.abs(cc0 + 0.5 - midC) : 99, cc.includes(cc0) ? Math.abs(rr0 + 0.5 - midR) : 99);
        dying.push({ i: d.i, c: d.c, f: d.f, t: -dist * 0.035 - 0.05, popped: false });
        wob.delete(d.i);
      }
      for (const i of res.cracked) { burst(cellX(i) + cs / 2, cellY(i) + cs / 2, '#d8f4ff', 7); }
      for (const row of res.rows) flashes.push({ row, t: 0 });
      for (const col of res.cols) flashes.push({ col, t: 0 });
      snd('clear', res.combo);
      if (res.cracked.length) setTimeout(() => snd('ice'), 120);
      save.stats.lines += res.lines;
      save.stats.combo = Math.max(save.stats.combo, res.combo);
      const px = bx + midC * cs, py = by + midR * cs;
      pops.push({ text: '+' + res.points, x: px, y: py, life: 0, big: res.lines >= 2 });
      if (res.combo >= 2) pops.push({ text: 'コンボ ×' + res.combo, x: W / 2, y: by + cs * 1.2, life: -0.1, big: true, col: '#ffd23f' });
      if (res.lines >= 3) pops.push({ text: ['', '', '', 'すごい！', 'すばらしい！', 'ぷるるん！'][Math.min(res.lines, 5)] || 'ぷるるん！', x: W / 2, y: by + cs * 2.4, life: -0.2, big: true, col: '#ff9ad0' });
      if (res.perfect) {
        save.stats.perfect++;
        setTimeout(() => snd('perfect'), 200);
        pops.push({ text: 'ぜんぶ消し！ +' + E.PERFECT, x: W / 2, y: by + cs * N / 2, life: -0.3, big: true, col: '#9cf29a' });
      }
      // フルーツは上の目標へ飛んでいく
      res.collected.forEach((cl, j) => setTimeout(() => flyFruit(cl.i, cl.k), 160 + j * 70));
      save.stats.fruits += res.collected.length;
    }
    if (res.swapGain) { setTimeout(() => toast('入れかえ +' + res.swapGain), 400); }
    if (res.dealt) dealAnim();
    refreshFit();
    hud();
    persist();
    if (st.status === 'clear') return win();
    if (st.status === 'over') {
      busy = true;
      await sleep(res.lines ? 900 : 500);
      busy = false;
      over(true);
    }
  }
  // フルーツが盤から目標のところへ飛ぶ（ページの上に重ねた小さな canvas）
  function flyFruit(i, k) {
    const tgt = document.querySelector(`.goal[data-g="${k}"]`);
    const r = cv.getBoundingClientRect();
    const s = Math.round(cs * 0.9);
    const el = document.createElement('canvas');
    el.className = 'fly'; el.width = el.height = Math.ceil(s * dpr); el.style.width = el.style.height = s + 'px';
    const g = el.getContext('2d'); g.scale(dpr, dpr); g.translate(s / 2, s / 2); fruit(g, k, s * 0.42);
    const x0 = r.left + cellX(i) + cs / 2 - s / 2, y0 = r.top + cellY(i) + cs / 2 - s / 2;
    el.style.transform = `translate(${x0}px,${y0}px)`;
    document.body.appendChild(el);
    snd('fruit');
    const done = () => { el.remove(); if (tgt) { tgt.classList.add('bump'); setTimeout(() => tgt.classList.remove('bump'), 160); } };
    if (!tgt) { setTimeout(done, 300); return; }
    const tr = tgt.getBoundingClientRect();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transform = `translate(${tr.left + 14 - s / 2}px,${tr.top + tr.height / 2 - s / 2}px) scale(.6)`;
      el.style.opacity = '.9';
    }));
    el.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 900);
  }

  // ---------- ドラッグ ----------
  function pieceSize(s, size) { const sh = E.SHAPES[s]; return { w: sh.wd * size, h: sh.h * size }; }
  // ドラッグ中のピースの左上（指で隠れないように、指より上に出す）
  function dragPos() {
    const p = st.hand[drag.slot], z = pieceSize(p.s, cs);
    const lift = drag.touch ? cs * 1.3 + z.h / 2 : 0;
    return { x: drag.x - z.w / 2, y: drag.y - z.h / 2 - lift };
  }
  // いちばん近い置ける場所（なければ null）
  function snap() {
    if (!drag) return null;
    const p = st.hand[drag.slot], q = dragPos();
    const fc = (q.x - bx) / cs, fr = (q.y - by) / cs;
    let best = null;
    for (const r of [Math.floor(fr), Math.ceil(fr)]) for (const c of [Math.floor(fc), Math.ceil(fc)]) {
      if (!E.fits(st.board, p.s, r, c)) continue;
      const d = Math.hypot(r - fr, c - fc);
      if (d < 0.9 && (!best || d < best.d)) best = { r, c, d };
    }
    return best;
  }
  function local(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden || !st) return;
    if (st.status === 'over') { if (!busy) over(false); return; }
    if (busy || st.status !== 'play' || drag) return;
    const q = local(e);
    if (q.y < trayY - cs * 0.4) return;
    const slot = Math.max(0, Math.min(2, Math.floor(q.x / (W / 3))));
    if (!st.hand[slot]) return;
    drag = { slot, x: q.x, y: q.y, touch: e.pointerType !== 'mouse', id: e.pointerId, t: 0, sx: q.x, sy: q.y };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* なくても動く */ }
    back = null;
    snd('pick');
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const q = local(e); drag.x = q.x; drag.y = q.y;
  });
  function drop(e, cancel) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const sp = cancel ? null : snap(), d = drag;
    const q = dragPos();
    drag = null;
    if (sp) { put(d.slot, sp.r, sp.c); return; }
    // 置けなかった：手もとへもどす
    back = { slot: d.slot, x: q.x, y: q.y, t: 0 };
    const moved = Math.hypot(d.x - d.sx, d.y - d.sy) > 12;
    if (moved) snd('back');
  }
  cv.addEventListener('pointerup', (e) => drop(e, false));
  cv.addEventListener('pointercancel', (e) => drop(e, true));
  cv.addEventListener('lostpointercapture', (e) => { if (drag && e.pointerId === drag.id) drop(e, false); });

  // ---------- 毎フレーム ----------
  let last = performance.now();
  function update(dt) {
    clock += dt;
    for (let i = 0; i < 3; i++) handT[i] = Math.min(1, handT[i] + dt * 4);
    if (drag) drag.t = Math.min(1, drag.t + dt * 9);
    if (back) { back.t += dt * 6; if (back.t >= 1) back = null; }
    for (let i = dying.length - 1; i >= 0; i--) {
      const d = dying[i]; d.t += dt;
      if (d.t > 0 && !d.popped) { d.popped = true; burst(cellX(d.i) + cs / 2, cellY(d.i) + cs / 2, d.f >= 0 ? FRUIT[d.f][1] : JELLY[d.c], 5); }
      if (d.t > 0.24) dying.splice(i, 1);
    }
    for (const [i, t0] of wob) if (clock - t0 > 0.7) wob.delete(i);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += cs * 24 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 1.1) pops.splice(i, 1); }
    for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].t += dt; if (flashes[i].t > 0.35) flashes.splice(i, 1); }
  }

  function drawCell(x, y, c, f, ice, size, sx, sy) {
    const im = cellImg(c, f, size);
    if (sx === 1 && sy === 1) { ctx.drawImage(im, x, y, size, size); if (ice) ctx.drawImage(iceImg(size), x, y, size, size); return; }
    ctx.save(); ctx.translate(x + size / 2, y + size); ctx.scale(sx, sy);
    ctx.drawImage(im, -size / 2, -size, size, size);
    if (ice) ctx.drawImage(iceImg(size), -size / 2, -size, size, size);
    ctx.restore();
  }
  function drawPiece(p, x, y, size, alpha) {
    if (!(size >= 2)) return;
    ctx.globalAlpha = alpha;
    E.SHAPES[p.s].cells.forEach(([r, c], k) => drawCell(x + c * size, y + r * size, p.c, p.f && p.f[0] === k ? p.f[1] : -1, 0, size, 1, 1));
    ctx.globalAlpha = 1;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!st) return;
    // 盤
    rr(ctx, bx - 8, by - 8 + 3, cs * N + 16, cs * N + 16, 20); ctx.fillStyle = '#12050f'; ctx.fill();
    rr(ctx, bx - 8, by - 8, cs * N + 16, cs * N + 16, 20); ctx.fillStyle = '#1f0b26'; ctx.fill();
    for (let i = 0; i < N * N; i++) { rr(ctx, cellX(i) + cs * 0.06, cellY(i) + cs * 0.06, cs * 0.88, cs * 0.88, cs * 0.2); ctx.fillStyle = ((i % N) + Math.floor(i / N)) % 2 ? '#311439' : '#2c1134'; ctx.fill(); }
    // ドラッグ中：置ける場所の影と、消える列
    const sp = drag && drag.t > 0.3 ? snap() : null;
    let hot = null;
    if (sp) {
      const p = st.hand[drag.slot];
      const tr = E.trial(st.board, p.s, sp.r, sp.c);
      if (tr.lines) {
        const b2 = st.board.slice();
        for (const [dr, dc] of E.SHAPES[p.s].cells) b2[(sp.r + dr) * N + sp.c + dc] = 1;
        const fl = E.fullLines(b2);
        hot = new Set(E.lineCells(fl.rows, fl.cols));
      }
    }
    // ブロック
    for (let i = 0; i < N * N; i++) {
      const cell = st.board[i];
      if (!cell) continue;
      let sx = 1, sy = 1;
      const t0 = wob.get(i);
      if (t0 != null) { const t = clock - t0, a = Math.sin(t * 26) * Math.exp(-t * 7) * 0.14; sx = 1 + a; sy = 1 - a; }
      if (hot && hot.has(i)) { const p = st.hand[drag.slot]; drawCell(cellX(i), cellY(i), cell.f >= 0 ? cell.c : p.c, cell.f, cell.i, cs, 1, 1); }
      else drawCell(cellX(i), cellY(i), cell.c, cell.f, cell.i, cs, sx, sy);
    }
    if (hot) {
      ctx.globalAlpha = 0.25 + Math.sin(clock * 10) * 0.1;
      for (const i of hot) { rr(ctx, cellX(i) + 1, cellY(i) + 1, cs - 2, cs - 2, cs * 0.22); ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (sp) {
      const p = st.hand[drag.slot];
      ctx.globalAlpha = 0.42;
      E.SHAPES[p.s].cells.forEach(([r, c], k) => drawCell(bx + (sp.c + c) * cs, by + (sp.r + r) * cs, p.c, p.f && p.f[0] === k ? p.f[1] : -1, 0, cs, 1, 1));
      ctx.globalAlpha = 1;
    }
    // 消える列の光
    for (const f of flashes) {
      ctx.globalAlpha = Math.max(0, 0.5 * (1 - f.t / 0.35));
      ctx.fillStyle = '#fff';
      if (f.row != null) { rr(ctx, bx, by + f.row * cs, cs * N, cs, cs * 0.2); ctx.fill(); } else { rr(ctx, bx + f.col * cs, by, cs, cs * N, cs * 0.2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (const d of dying) {
      const t = Math.max(0, d.t), sc = t < 0.08 ? 1 + t * 2 : Math.max(0, 1.16 * (1 - (t - 0.08) / 0.16));
      if (sc <= 0) continue;
      const x = cellX(d.i), y = cellY(d.i);
      ctx.save(); ctx.translate(x + cs / 2, y + cs / 2); ctx.scale(sc, sc);
      ctx.drawImage(cellImg(d.c, d.f, cs), -cs / 2, -cs / 2, cs, cs);
      ctx.restore();
    }
    // 手もと
    const sy0 = slotY();
    for (let i = 0; i < 3; i++) {
      const p = st.hand[i];
      if (!p || (drag && drag.slot === i) || (back && back.slot === i)) continue;
      const t = Math.max(0, handT[i]);
      const e2 = t < 1 ? 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) : 1;
      const z = pieceSize(p.s, tsOf(p) * e2);
      drawPiece(p, slotX(i) - z.w / 2, sy0 - z.h / 2, tsOf(p) * e2, fitOk[i] || st.status !== 'play' ? 1 : 0.3);
    }
    if (back) {
      const p = st.hand[back.slot];
      if (p) {
        const z = pieceSize(p.s, tsOf(p)), e2 = 1 - Math.pow(1 - back.t, 3);
        const size = cs + (tsOf(p) - cs) * e2;
        const tx = slotX(back.slot) - z.w / 2, ty = sy0 - z.h / 2;
        drawPiece(p, back.x + (tx - back.x) * e2, back.y + (ty - back.y) * e2, size, 1);
      }
    }
    if (drag) {
      const p = st.hand[drag.slot];
      if (p) {
        const q = dragPos();
        const size = tsOf(p) + (cs - tsOf(p)) * drag.t;
        const z = pieceSize(p.s, cs), zz = pieceSize(p.s, size);
        // 大きくなりながら指の上へ
        const x = q.x + (z.w - zz.w) / 2, y = q.y + (z.h - zz.h) / 2;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8;
        drawPiece(p, x, y, size, 1); ctx.restore();
      }
    }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pops) {
      if (p.life < 0) continue;
      const yy = p.y - p.life * cs * 0.9, sz = Math.round(cs * (p.big ? 0.62 : 0.48));
      ctx.font = `800 ${sz}px "M PLUS Rounded 1c", sans-serif`;
      ctx.globalAlpha = Math.min(1, 2.4 * (1 - p.life / 1.1));
      ctx.lineWidth = Math.max(3, sz * 0.2); ctx.strokeStyle = '#3a0a2a'; ctx.lineJoin = 'round'; ctx.strokeText(p.text, p.x, yy);
      ctx.fillStyle = p.col || '#fff'; ctx.fillText(p.text, p.x, yy);
    }
    ctx.globalAlpha = 1;
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); if (due(now)) draw(); requestAnimationFrame(frame); }

  // ---------- 上の表示 ----------
  let hudMode = '';
  function fruitIcon(k, s) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(s * dpr); c.style.width = c.style.height = s + 'px';
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(s / 2, s / 2); fruit(g, k, s * 0.42);
    return c;
  }
  function buildHud() {
    const h = $('hud');
    hudMode = st.mode + ':' + st.stage + ':' + (st.day || '');
    if (st.mode === 'stage') {
      h.className = 'hud st';
      h.innerHTML = `<div class="stat lv"><span>ステージ</span><b>${st.stage}</b></div>
        <div class="goals" aria-label="あつめるフルーツ">${st.goals.map((g) => `<div class="goal" data-g="${g.k}" aria-label="${FRUIT[g.k][0]}"><i data-f="${g.k}"></i><b>0</b></div>`).join('')}</div>
        <div class="stat"><span>のこり</span><b id="hLeft">0</b></div>`;
      h.querySelectorAll('[data-f]').forEach((el) => el.replaceWith(fruitIcon(+el.dataset.f, 28)));
    } else {
      h.className = 'hud';
      h.innerHTML = `<div class="stat lv"><span>${st.mode === 'daily' ? 'きょう' : 'モード'}</span><b class="${st.mode === 'daily' ? '' : 'sm'}">${st.mode === 'daily' ? dayLabel(st.day) : 'エンドレス'}</b></div>
        <div class="stat"><span>スコア</span><b id="hScore">0</b></div>
        <div class="stat"><span>ベスト</span><b id="hBest">0</b></div>`;
    }
  }
  function hud() {
    if (hudMode !== st.mode + ':' + st.stage + ':' + (st.day || '')) buildHud();
    if (st.mode === 'stage') {
      st.goals.forEach((g) => {
        const el = document.querySelector(`.goal[data-g="${g.k}"]`);
        if (!el) return;
        const rem = Math.max(0, g.need - g.got);
        el.querySelector('b').textContent = rem ? rem : '✓';
        el.classList.toggle('done', !rem);
      });
      $('hLeft').textContent = E.left(st);
    } else {
      const best = st.mode === 'daily' ? (save.daily.day === st.day ? save.daily.best : 0) : save.best;
      $('hScore').textContent = st.score.toLocaleString('ja-JP');
      $('hBest').textContent = Math.max(best, st.score).toLocaleString('ja-JP');
    }
    $('swapN').textContent = st.swaps;
    $('swapBtn').disabled = st.swaps <= 0 || st.status !== 'play';
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1200); }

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
  $('swapBtn').addEventListener('click', () => {
    if (busy || drag || !E.swap(st)) return;
    snd('swap'); dealAnim(); refreshFit(); hud(); persist();
    if (st.status === 'over') over(true);
  });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('pick'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    if (drag) drop(null, true);
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-art]').forEach((el) => el.replaceWith(artCanvas(el.dataset.art)));
    card.querySelectorAll('[data-f]').forEach((el) => el.replaceWith(fruitIcon(+el.dataset.f, +el.dataset.s || 26)));
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  // ダイアログの上の小さな絵（ゼリーのブロックをいくつか並べる）
  function artCanvas(kind) {
    const s = 30, map = kind === 'win' ? ['..0..', '.103.', '24.56'] : kind === 'over' ? ['.....', '35.62', '.4.1.'] : ['0.1..', '02345', '..6.F'];
    const c = document.createElement('canvas'), w = 5 * s, h = map.length * s;
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px';
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    map.forEach((row, r) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const im = ch === 'F' ? cellImg(0, 0, s) : cellImg(+ch, -1, s);
      g.drawImage(im, x * s, r * s, s, s);
    }));
    const box = document.createElement('div'); box.className = 'art'; box.appendChild(c);
    return box;
  }
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const sg = save.games.stage, stN = sg ? sg.stage : save.stage;
    const dg = save.games.daily, dOk = save.daily.day === today();
    const cur = st.mode;
    const playLabel = (m) => (cur === m && st.status === 'play' ? (first ? 'つづきをあそぶ' : 'もどる') : 'あそぶ');
    dialog(`
      <span data-art="menu"></span>
      <h2>ぷるんブロック</h2>
      <p class="sub">ピースを盤に置いて、縦か横の1列をうめると消えます</p>
      <div class="btns">
        <button type="button" class="${cur === 'stage' ? 'main' : ''}" data-a="stage">ステージ ${stN}　${playLabel('stage')}<small>フルーツを集める・星 ${totalStars()}</small></button>
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">エンドレス　${playLabel('endless')}<small>ベスト ${fmtN(save.best)}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうのチャレンジ　${dg && dg.day === today() ? playLabel('daily') : 'あそぶ'}<small>${dOk ? 'きょうのベスト ' + fmtN(save.daily.best) + '・' : 'まだ遊んでいません・'}${save.daily.streak && (save.daily.last === today() || save.daily.last === yesterday()) ? save.daily.streak + '日つづけて遊んでいます' : '毎日おなじピースの順番'}</small></button>
        <div class="row">
          <button type="button" data-a="pick">ステージを<br>えらぶ</button>
          <button type="button" data-a="rec">きろく</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    {
      stage: () => switchMode('stage'),
      endless: () => switchMode('endless'),
      daily: () => switchMode('daily'),
      pick: () => showPick(false),
      rec: () => showRecords(),
      account: () => accountAct(),
      help: () => showHelp()
    });
  }
  // モードを切りかえる（それぞれのモードの途中の盤面は、べつべつにとっておく）
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); if (st.status === 'over') over(false); return; }
    persist();
    let g = save.games[m];
    if (m === 'daily' && (!g || g.day !== today())) g = E.newDaily(today());
    if (m === 'stage' && !g) g = E.newStage(save.stage);
    if (m === 'endless' && !g) g = E.newEndless();
    close();
    begin(E.load(g));
    if (st.status === 'over') over(false);
  }

  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>下の3つのピースを、指で動かして盤に置きます。ピースは回せません。</li>
        <li>縦か横の1列がぜんぶうまると、その列が消えます。何列いっしょでも消えます。</li>
        <li>3つとも置くと、新しい3つが出てきます。どれも置けなくなったら終わりです（置けないピースはうすく表示）。</li>
        <li>続けて列を消すと<b>コンボ</b>になり、点がふえます（3回つづけて消さないと、コンボは終わり）。盤をぜんぶ消すと <b>+${E.PERFECT}</b>。</li>
        <li><b>入れかえ</b>：まだ置いていないピースを新しいものにかえます。</li>
      </ul>
      <h3>モード</h3>
      <ul>
        <li><b>ステージ</b>：フルーツの入ったブロックを列ごと消して、目標の数だけ集めます。使えるピースの数（のこり）が決まっています。残りが多いほど星がふえます。ステージはどこまでも続きます。</li>
        <li><b>こおり</b>（ステージ6から）：列がそろっても1回目はこおりがわれるだけで、ブロックは残ります。</li>
        <li><b>エンドレス</b>：置けなくなるまでスコアをのばします。${fmtN(E.SWAP_EVERY)}点ごとに入れかえが1回ふえます（${E.SWAP_MAX}回まで）。</li>
        <li><b>きょうのチャレンジ</b>：その日はだれでもおなじピースの順番。何回でもやりなおせて、いちばんよい点が残ります。</li>
      </ul>
      <p class="sub">置けなくなったときは、1回だけ「つづける」ができます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }

  function showRecords() {
    const s = save.stats;
    const rows = [
      ['すすんだステージ', fmtN(save.stage - 1)], ['星の合計', fmtN(totalStars())], ['エンドレスのベスト', fmtN(save.best)],
      ['きょうのチャレンジで遊んだ日', fmtN(save.daily.days) + '日'], ['つづけて遊んだ日', fmtN(save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0) + '日'],
      ['消した列', fmtN(s.lines)], ['集めたフルーツ', fmtN(s.fruits)], ['いちばん大きいコンボ', '×' + fmtN(s.combo)], ['ぜんぶ消し', fmtN(s.perfect) + '回'], ['置いたピース', fmtN(s.placed)]
    ];
    dialog(`
      <h2>きろく</h2>
      <table>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }

  // クリアしたステージを、もう一度あそぶ（先の進み具合は変わらない）
  function showPick(under3) {
    const max = save.stage;
    const list = [];
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    const curN = st.mode === 'stage' ? st.stage : 0;
    dialog(`
      <h2>ステージをえらぶ</h2>
      <p class="sub">クリアしたステージは、もう一度あそべます（先の進み具合は変わりません）</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}" style="font-style:normal">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のステージはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    {
      all: () => showPick(false), u3: () => showPick(true),
      go: (b) => {
        const n = +b.dataset.n;
        close();
        if (st.mode === 'stage' && st.stage === n && st.status === 'play') return;
        persist();
        begin(E.newStage(n));
      },
      back: () => showMenu(menuFirst)
    });
  }

  // ---------- 終わり ----------
  function over(fresh2) {
    if (st.mode === 'stage') return stageOver();
    // エンドレス・きょうのチャレンジ：記録を残す（1ゲームに1回）
    let rec = false;
    if (!st.recorded) {
      st.recorded = true;
      if (st.mode === 'endless') { if (st.score > save.best) { save.best = st.score; rec = st.score > 0; } save.stats.endless++; }
      else {
        const d = save.daily;
        if (d.day !== st.day) { d.day = st.day; d.best = 0; }
        if (st.score > d.best) { d.best = st.score; rec = st.score > 0; }
        if (d.last !== st.day) { d.streak = d.last === yesterday() && st.day === today() ? d.streak + 1 : 1; d.last = st.day; d.days++; }
      }
      persist(); cloudNow();
      if (fresh2) snd(rec ? 'win' : 'lose');
    }
    const best = st.mode === 'endless' ? save.best : save.daily.best;
    dialog(`
      <span data-art="over"></span>
      <h2>${st.why === 'stuck' ? 'もう置けません' : 'おしまい'}</h2>
      ${rec ? '<p><span class="new">ベスト記録！</span></p>' : ''}
      <div class="nums"><div><span>スコア</span><b>${fmtN(st.score)}</b></div><div><span>${st.mode === 'daily' ? 'きょうのベスト' : 'ベスト'}</span><b>${fmtN(best)}</b></div><div><span>消した列</span><b>${fmtN(st.lines)}</b></div></div>
      ${st.mode === 'daily' ? `<p class="sub">${save.daily.streak}日つづけて遊んでいます。あしたは新しいピースの順番になります</p>` : ''}
      <div class="btns">
        ${st.cont ? '' : '<button type="button" class="main" data-a="more">つづける（1回だけ）<small>置けるピースに入れかえます</small></button>'}
        <button type="button" class="${st.cont ? 'main' : ''}" data-a="retry">${st.mode === 'daily' ? 'きょうのチャレンジをもう一度' : 'もう一度あそぶ'}</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { close(); if (E.rescue(st)) { snd('swap'); dealAnim(); refreshFit(); hud(); persist(); if (st.status === 'over') over(false); } },
      retry: () => { close(); begin(st.mode === 'daily' ? E.newDaily(today()) : E.newEndless()); },
      menu: () => showMenu(false)
    });
  }
  function stageOver() {
    const limit = st.why === 'limit';
    if (!st.noted) { st.noted = true; snd('lose'); persist(); }
    const rest = st.goals.filter((g) => g.got < g.need);
    dialog(`
      <span data-art="over"></span>
      <h2>${limit ? 'ピースがなくなりました' : 'もう置けません'}</h2>
      <p>あと ${rest.map((g) => `<span data-f="${g.k}" data-s="24"></span>${g.need - g.got}`).join('　')}</p>
      <div class="btns">
        ${st.cont ? '' : `<button type="button" class="main" data-a="more">つづける（1回だけ）<small>${limit ? 'ピースを +5 こ' : '置けるピースに入れかえます'}</small></button>`}
        <button type="button" class="${st.cont ? 'main' : ''}" data-a="retry">ステージ ${st.stage} をやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { close(); if (E.rescue(st)) { snd('swap'); dealAnim(); refreshFit(); hud(); persist(); if (st.status === 'over') over(false); } },
      retry: () => { close(); begin(E.newStage(st.stage)); },
      menu: () => showMenu(false)
    });
  }
  async function win() {
    busy = true;
    const done = st, n = done.stage, stars = E.stars(done), bonus = E.clearBonus(done);
    done.score += bonus;
    const prev = save.stars[n] || 0;
    save.stars[n] = Math.max(prev, stars);
    const advanced = n >= save.stage;
    if (advanced) save.stage = n + 1;
    // 次のステージを用意してから保存する（途中で閉じても、次から始まる）
    st = E.newStage(advanced ? save.stage : Math.min(n + 1, save.stage));
    persist();
    cloudNow();
    st = done;
    await sleep(1000);
    snd('win');
    busy = false;
    dialog(`
      <span data-art="win"></span>
      <h2>ステージ ${n} クリア</h2>
      ${starsHtml(stars)}
      ${stars > prev && prev ? '<p><span class="new">星がふえました</span></p>' : ''}
      <div class="nums"><div><span>のこり</span><b>${E.left(done)}</b></div><div><span>ボーナス</span><b>+${fmtN(bonus)}</b></div><div><span>スコア</span><b>${fmtN(done.score)}</b></div></div>
      <div class="btns">
        <button type="button" class="main" data-a="next">ステージ ${save.games.stage.stage} へ</button>
        ${stars < 3 ? `<button type="button" data-a="again">ステージ ${n} をもう一度（星3つをめざす）</button>` : ''}
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      next: () => { close(); begin(E.load(save.games.stage)); },
      again: () => { close(); begin(E.newStage(n)); },
      menu: () => { st = E.load(save.games.stage); begin(st, true); showMenu(false); }
    });
  }

  // 新しい盤面をはじめる（quiet：アニメーションなし）
  function begin(game, quiet) {
    st = game;
    dying.length = 0; parts.length = 0; pops.length = 0; flashes.length = 0; wob.clear(); drag = null; back = null;
    if (!quiet) { dealAnim(); for (let i = 0; i < N * N; i++) if (st.board[i]) wob.set(i, clock + (Math.floor(i / N) - N) * 0.03); }
    refreshFit();
    hud(); persist();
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
  // すぐにアカウントへ保存する（クリアしたとき・ゲームが終わったとき・画面を閉じたとき）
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
    if (window.SiteCloud) return window.SiteCloud.open('purun');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/purun') : null;
  }
  const progress = (x) => (x.stage || 1) * 1e9 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 1e5 + ((x.stats && x.stats.placed) || 0);
  // login：あとからログインしたとき。進んでいるほうの保存で続ける
  async function cloudInit(login) {
    try {
      const ref = await openCloud();
      if (!ref) return;
      let timer = 0;
      const snap2 = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]);
      clearTimeout(timer);
      if (!snap2.exists && snap2.metadata && snap2.metadata.fromCache) return; // 保存があるか分からないときは、上書きしない
      if (snap2.exists) {
        let remote = null;
        try { remote = JSON.parse(snap2.data().save); } catch (e) { remote = null; }
        // この端末に保存がなかったとき、またはアカウントの保存のほうが新しいときは、そちらで続ける
        const newer = (remote && (remote.at || 0) > (save.at || 0));
        const ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : (bootFresh || newer))) {
          while (busy || drag) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          const g = save.games[save.mode];
          begin(g ? E.load(g) : E.newStage(save.stage), true);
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
    if (s && s.v === 1) save = merge(s);
    else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    let g = save.games[save.mode];
    if (save.mode === 'daily' && g && g.day !== today()) g = null;
    st = g ? E.load(g) : save.mode === 'endless' ? E.newEndless() : save.mode === 'daily' ? E.newDaily(today()) : E.newStage(save.stage);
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
