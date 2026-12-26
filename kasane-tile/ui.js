// かさねタイル：画面（canvas への描画・アニメーション・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => parts.length || pops.length || waiters.length || [...sp.values()].some((s) => s.dying || s.clearAt || s.delay > 0 || s.wig > 0 || s.x !== s.tx || s.y !== s.ty || s.w !== s.tw || Math.abs(1 - s.sc) > 0.01);
  // 時間がたっても絵が変わらないとき。このときは、念のための1秒に1回だけにする（トレーがうまりそうなときは、赤く点滅している）
  const still = () => st && st.tray.length < E.TRAY - 2;
  function due(now) {
    const t = performance.now(), quiet = t - touchedAt, moving = inMotion(); if (moving) movedAt = t;
    const gap = quiet < 700 || moving ? 10 : quiet > 1500 && t - movedAt > 1500 && still() ? 1000 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'kasane-tile-v1';
  const validGame = (g) => g && g.tiles && g.status !== 'clear' && [...g.tiles, ...g.tray, ...g.shelf].every((t) => t.kind >= 0 && t.kind < E.KINDS);
  const TAU = Math.PI * 2;

  let save = { v: 1, level: 1, best: 1, total: 0, sound: true, game: null };
  let st = null, busy = false;
  const sp = new Map(), parts = [], pops = [], waiters = [];

  // ---------- 保存 ----------
  function persist() {
    save.game = st;
    if (ready) save.at = Date.now();
    localSave();
    if (ready) cloudQueue();
  }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }

  // ---------- 配置 ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, tw = 40, th = 45, dz = 2, bx = 0, by = 0, sw = 40, sh = 45, trayY = 0, shelfY = 0, trayX = 0;
  const cache = new Map();
  function layout() {
    const r = $('table').getBoundingClientRect();
    const nd = Math.min(window.devicePixelRatio || 1, 2);   // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    if (r.width === W && r.height === H && nd === dpr && cache.size) return;
    dpr = nd; W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    sw = Math.min((W - 28) / E.TRAY, 70); sh = sw * 1.12;
    const trayH = sh + 18, shelfH = sh * 0.8 + 8;
    const boardH = H - trayH - shelfH - 24;
    tw = Math.min((W - 16) / (E.GW / 2 + 0.4), boardH / (E.GH / 2 * 1.12 + 0.6), 74);
    th = tw * 1.12; dz = tw * 0.07;
    bx = (W - tw * E.GW / 2) / 2 + dz * 2;
    by = 10 + dz * 3 + Math.max(0, (boardH - th * E.GH / 2 - dz * 3) / 2);
    trayY = H - trayH + 9; trayX = (W - sw * E.TRAY) / 2;
    shelfY = trayY - shelfH;
    cache.clear();
    if (st) retarget(true);
  }

  // ---------- タイルの絵 ----------
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // ---------- 絵（14種類。絵も色もすべてちがう） ----------
  // [名前, いちばん目立つ色]
  const PICS = [
    ['りんご', '#e53935'], ['みかん', '#fb8c00'], ['ひよこ', '#fbc02d'], ['かえる', '#8bc34a'], ['もみの木', '#2e7d32'],
    ['さかな', '#00a39a'], ['かさ', '#29b6f6'], ['くじら', '#1e56d6'], ['ぶどう', '#8e24aa'], ['さくら', '#f48fb1'],
    ['ちょうちょ', '#d81b88'], ['くま', '#8d5a3b'], ['ぞう', '#90a4ae'], ['おにぎり', '#ffffff']
  ];
  const INK = '#3a2a2a';
  function dot(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); }
  function oval(g, x, y, rx, ry, rot, c, line) {
    g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (c) { g.fillStyle = c; g.fill(); }
    if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
  }
  function shine(g, x, y, rx, ry) { oval(g, x, y, rx, ry, -0.6, 'rgba(255,255,255,.55)'); }
  function eyes(g, dx, y, r) { dot(g, -dx, y, r, INK); dot(g, dx, y, r, INK); dot(g, -dx + r * 0.35, y - r * 0.35, r * 0.35, '#fff'); dot(g, dx + r * 0.35, y - r * 0.35, r * 0.35, '#fff'); }
  function cheeks(g, dx, y, R) { oval(g, -dx, y, R * 0.13, R * 0.08, 0, '#ff8a9a99'); oval(g, dx, y, R * 0.13, R * 0.08, 0, '#ff8a9a99'); }

  function picture(g, kind, R) {
    const L = R * 0.08, col = (PICS[kind] || PICS[0])[1];
    g.lineJoin = 'round'; g.lineCap = 'round';
    const out = () => { g.strokeStyle = INK; g.lineWidth = L; g.stroke(); };
    switch (kind) {
      case 0: { // りんご
        g.beginPath(); g.moveTo(R * 0.05, -R * 0.45); g.quadraticCurveTo(R * 0.12, -R * 0.8, R * 0.3, -R * 0.95); g.strokeStyle = '#6d4c41'; g.lineWidth = L * 1.4; g.stroke();
        g.beginPath(); g.moveTo(0, -R * 0.5);
        g.bezierCurveTo(R * 0.55, -R * 0.85, R * 1.1, -R * 0.3, R * 0.75, R * 0.45);
        g.bezierCurveTo(R * 0.5, R * 1.0, R * 0.1, R * 0.85, 0, R * 0.75);
        g.bezierCurveTo(-R * 0.1, R * 0.85, -R * 0.5, R * 1.0, -R * 0.75, R * 0.45);
        g.bezierCurveTo(-R * 1.1, -R * 0.3, -R * 0.55, -R * 0.85, 0, -R * 0.5);
        g.fillStyle = col; g.fill(); out();
        oval(g, R * 0.38, -R * 0.72, R * 0.3, R * 0.14, -0.5, '#43a047', L * 0.8);
        shine(g, -R * 0.4, -R * 0.15, R * 0.18, R * 0.1);
        break;
      }
      case 1: { // みかん
        oval(g, 0, R * 0.12, R * 0.9, R * 0.78, 0, col, L);
        for (const [x, y] of [[-0.4, 0.1], [0.3, 0.35], [0.05, -0.15], [-0.15, 0.5], [0.5, -0.05]]) dot(g, x * R, y * R, R * 0.04, '#e65100');
        oval(g, -R * 0.22, -R * 0.62, R * 0.24, R * 0.12, 0.4, '#43a047', L * 0.8);
        oval(g, R * 0.2, -R * 0.62, R * 0.24, R * 0.12, -0.4, '#43a047', L * 0.8);
        dot(g, 0, -R * 0.62, R * 0.08, '#6d4c41');
        shine(g, -R * 0.45, -R * 0.15, R * 0.2, R * 0.1);
        break;
      }
      case 2: { // ひよこ
        for (const a of [-0.35, 0, 0.35]) oval(g, Math.sin(a) * R * 0.3, -R * 0.82, R * 0.08, R * 0.2, a, col, L * 0.7);
        oval(g, 0, R * 0.1, R * 0.85, R * 0.8, 0, col, L);
        oval(g, R * 0.62, R * 0.3, R * 0.2, R * 0.3, -0.6, '#f9a825');
        eyes(g, R * 0.3, -R * 0.05, R * 0.1);
        g.beginPath(); g.moveTo(-R * 0.14, R * 0.12); g.lineTo(R * 0.14, R * 0.12); g.lineTo(0, R * 0.34); g.closePath(); g.fillStyle = '#ef6c00'; g.fill();
        cheeks(g, R * 0.5, R * 0.2, R);
        break;
      }
      case 3: { // かえる
        oval(g, -R * 0.42, -R * 0.42, R * 0.3, R * 0.3, 0, col, L);
        oval(g, R * 0.42, -R * 0.42, R * 0.3, R * 0.3, 0, col, L);
        oval(g, 0, R * 0.2, R * 0.92, R * 0.66, 0, col, L);
        dot(g, -R * 0.42, -R * 0.42, R * 0.18, '#fff'); dot(g, R * 0.42, -R * 0.42, R * 0.18, '#fff');
        dot(g, -R * 0.4, -R * 0.4, R * 0.1, INK); dot(g, R * 0.44, -R * 0.4, R * 0.1, INK);
        g.beginPath(); g.arc(0, R * 0.12, R * 0.45, 0.2 * Math.PI, 0.8 * Math.PI); g.strokeStyle = INK; g.lineWidth = L; g.stroke();
        cheeks(g, R * 0.62, R * 0.3, R);
        break;
      }
      case 4: { // もみの木
        g.fillStyle = '#795548'; g.fillRect(-R * 0.14, R * 0.55, R * 0.28, R * 0.42); g.strokeStyle = INK; g.lineWidth = L; g.strokeRect(-R * 0.14, R * 0.55, R * 0.28, R * 0.42);
        for (const [y, w, h] of [[0.62, 0.9, 0.6], [0.15, 0.72, 0.55], [-0.3, 0.52, 0.55]]) {
          g.beginPath(); g.moveTo(0, (y - h) * R - R * 0.2); g.lineTo(w * R, y * R); g.lineTo(-w * R, y * R); g.closePath(); g.fillStyle = col; g.fill(); out();
        }
        dot(g, R * 0.25, R * 0.4, R * 0.08, '#ffeb3b'); dot(g, -R * 0.2, -R * 0.05, R * 0.08, '#e53935');
        break;
      }
      case 5: { // さかな
        g.beginPath(); g.moveTo(R * 0.45, 0); g.lineTo(R * 0.98, -R * 0.45); g.lineTo(R * 0.98, R * 0.45); g.closePath(); g.fillStyle = col; g.fill(); out();
        oval(g, -R * 0.12, 0, R * 0.72, R * 0.5, 0, col, L);
        g.beginPath(); g.arc(-R * 0.05, 0, R * 0.36, -0.5 * Math.PI, 0.5 * Math.PI); g.strokeStyle = '#00695c'; g.lineWidth = L; g.stroke();
        dot(g, -R * 0.48, -R * 0.1, R * 0.1, INK); dot(g, -R * 0.45, -R * 0.13, R * 0.035, '#fff');
        shine(g, -R * 0.25, -R * 0.3, R * 0.18, R * 0.07);
        break;
      }
      case 6: { // かさ
        g.beginPath(); g.moveTo(0, -R * 0.2); g.lineTo(0, R * 0.7); g.arc(R * 0.18, R * 0.7, R * 0.18, Math.PI, 0, true); g.strokeStyle = INK; g.lineWidth = L * 1.4; g.stroke();
        g.beginPath(); g.moveTo(-R * 0.95, R * 0.05);
        g.arc(0, R * 0.05, R * 0.95, Math.PI, 0);
        for (let i = 0; i < 3; i++) { const x1 = R * 0.95 - i * R * 0.633; g.quadraticCurveTo(x1 - R * 0.317, -R * 0.18, x1 - R * 0.633, R * 0.05); }
        g.closePath(); g.fillStyle = col; g.fill(); out();
        g.beginPath(); g.moveTo(0, -R * 0.9); g.lineTo(0, -R * 1.05); g.stroke();
        shine(g, -R * 0.45, -R * 0.45, R * 0.2, R * 0.09);
        break;
      }
      case 7: { // くじら
        for (const x of [-0.12, 0.08]) { g.beginPath(); g.moveTo(-R * 0.15, -R * 0.45); g.quadraticCurveTo(x * R * 3, -R * 0.95, x * R * 4, -R * 0.75); g.strokeStyle = '#4fc3f7'; g.lineWidth = L * 1.2; g.stroke(); }
        g.beginPath(); g.moveTo(-R * 0.95, R * 0.1);
        g.bezierCurveTo(-R * 0.95, -R * 0.55, R * 0.35, -R * 0.55, R * 0.55, R * 0.05);
        g.lineTo(R * 0.95, -R * 0.35); g.lineTo(R * 0.85, R * 0.25);
        g.bezierCurveTo(R * 0.6, R * 0.65, -R * 0.95, R * 0.7, -R * 0.95, R * 0.1);
        g.fillStyle = col; g.fill(); out();
        g.beginPath(); g.moveTo(-R * 0.85, R * 0.3); g.quadraticCurveTo(-R * 0.1, R * 0.62, R * 0.55, R * 0.3); g.strokeStyle = '#bbdefb'; g.lineWidth = L * 1.5; g.stroke();
        dot(g, -R * 0.5, -R * 0.02, R * 0.09, '#fff'); dot(g, -R * 0.49, -R * 0.01, R * 0.05, INK);
        break;
      }
      case 8: { // ぶどう
        g.beginPath(); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.1, -R * 0.95); g.strokeStyle = '#6d4c41'; g.lineWidth = L * 1.4; g.stroke();
        oval(g, R * 0.38, -R * 0.72, R * 0.3, R * 0.15, -0.3, '#43a047', L * 0.8);
        for (const [x, y] of [[-0.48, -0.35], [0, -0.35], [0.48, -0.35], [-0.24, 0.08], [0.24, 0.08], [0, 0.5]]) { dot(g, x * R, y * R, R * 0.27, col); g.strokeStyle = INK; g.lineWidth = L * 0.8; g.stroke(); dot(g, x * R - R * 0.08, y * R - R * 0.09, R * 0.06, '#ffffffaa'); }
        break;
      }
      case 9: { // さくら
        for (let i = 0; i < 5; i++) {
          g.save(); g.rotate(i * TAU / 5);
          g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-R * 0.55, -R * 0.35, -R * 0.4, -R * 0.95, -R * 0.1, -R * 0.95);
          g.lineTo(0, -R * 0.8); g.lineTo(R * 0.1, -R * 0.95); g.bezierCurveTo(R * 0.4, -R * 0.95, R * 0.55, -R * 0.35, 0, 0);
          g.fillStyle = col; g.fill(); out(); g.restore();
        }
        dot(g, 0, 0, R * 0.22, '#ec407a');
        for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.6; dot(g, Math.sin(a) * R * 0.3, -Math.cos(a) * R * 0.3, R * 0.06, '#fff176'); }
        break;
      }
      case 10: { // ちょうちょ
        for (const s of [-1, 1]) {
          oval(g, s * R * 0.45, -R * 0.3, R * 0.45, R * 0.4, s * 0.5, col, L);
          oval(g, s * R * 0.35, R * 0.38, R * 0.3, R * 0.28, -s * 0.4, '#f06292', L);
          dot(g, s * R * 0.5, -R * 0.35, R * 0.12, '#fff59d');
        }
        oval(g, 0, R * 0.05, R * 0.1, R * 0.55, 0, INK);
        g.beginPath(); g.moveTo(-R * 0.04, -R * 0.45); g.quadraticCurveTo(-R * 0.15, -R * 0.85, -R * 0.32, -R * 0.9); g.moveTo(R * 0.04, -R * 0.45); g.quadraticCurveTo(R * 0.15, -R * 0.85, R * 0.32, -R * 0.9); g.strokeStyle = INK; g.lineWidth = L; g.stroke();
        break;
      }
      case 11: { // くま
        oval(g, -R * 0.6, -R * 0.58, R * 0.26, R * 0.26, 0, col, L); oval(g, R * 0.6, -R * 0.58, R * 0.26, R * 0.26, 0, col, L);
        dot(g, -R * 0.6, -R * 0.58, R * 0.12, '#d7a77f'); dot(g, R * 0.6, -R * 0.58, R * 0.12, '#d7a77f');
        oval(g, 0, R * 0.08, R * 0.85, R * 0.78, 0, col, L);
        oval(g, 0, R * 0.32, R * 0.36, R * 0.27, 0, '#d7a77f');
        oval(g, 0, R * 0.22, R * 0.12, R * 0.08, 0, INK);
        eyes(g, R * 0.33, -R * 0.08, R * 0.09);
        break;
      }
      case 12: { // ぞう
        oval(g, -R * 0.62, -R * 0.05, R * 0.38, R * 0.5, 0.2, '#b0bec5', L); oval(g, R * 0.62, -R * 0.05, R * 0.38, R * 0.5, -0.2, '#b0bec5', L);
        oval(g, 0, -R * 0.1, R * 0.6, R * 0.6, 0, col, L);
        g.beginPath(); g.moveTo(-R * 0.15, R * 0.2); g.quadraticCurveTo(-R * 0.2, R * 0.9, R * 0.25, R * 0.85); g.lineTo(R * 0.25, R * 0.65); g.quadraticCurveTo(R * 0.05, R * 0.65, R * 0.15, R * 0.2); g.closePath(); g.fillStyle = col; g.fill(); out();
        eyes(g, R * 0.25, -R * 0.2, R * 0.08);
        cheeks(g, R * 0.38, R * 0.05, R);
        break;
      }
      default: { // おにぎり
        g.beginPath(); g.moveTo(0, -R * 0.85);
        g.quadraticCurveTo(R * 0.25, -R * 0.85, R * 0.85, R * 0.4); g.quadraticCurveTo(R * 0.98, R * 0.8, R * 0.5, R * 0.82);
        g.lineTo(-R * 0.5, R * 0.82); g.quadraticCurveTo(-R * 0.98, R * 0.8, -R * 0.85, R * 0.4); g.quadraticCurveTo(-R * 0.25, -R * 0.85, 0, -R * 0.85);
        g.fillStyle = col; g.fill(); out();
        g.fillStyle = '#263238'; g.fillRect(-R * 0.32, R * 0.25, R * 0.64, R * 0.57); g.strokeStyle = INK; g.lineWidth = L; g.strokeRect(-R * 0.32, R * 0.25, R * 0.64, R * 0.57);
        dot(g, -R * 0.15, -R * 0.2, R * 0.04, '#bdbdbd'); dot(g, R * 0.2, -R * 0.05, R * 0.04, '#bdbdbd');
      }
    }
  }
  function mixHex(a, b, t) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [x, y] = [p(a), p(b)];
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function tileImg(kind, w) {
    const k = kind + '|' + Math.round(w * 10);
    let c = cache.get(k);
    if (c) return c;
    const h = w * 1.12, d = w * 0.09;
    c = document.createElement('canvas');
    c.width = Math.ceil((w + d) * dpr); c.height = Math.ceil((h + d) * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    rr(g, d, d, w - 1, h - 1, w * 0.16); g.fillStyle = '#b49a6c'; g.fill();
    rr(g, d * 0.5, d * 0.5, w - 1, h - 1, w * 0.16); g.fillStyle = '#d9c39a'; g.fill();
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fffdf6'); gr.addColorStop(0.55, '#f8efdc'); gr.addColorStop(1, mixHex('#f1e4c8', (PICS[kind] || PICS[0])[1], 0.28));
    rr(g, 0, 0, w - 1, h - 1, w * 0.16); g.fillStyle = gr; g.fill();
    g.strokeStyle = '#c9b48a'; g.lineWidth = Math.max(1, w * 0.025); g.stroke();
    g.translate(w / 2, h / 2);
    picture(g, kind, w * 0.36);
    cache.set(k, c);
    return c;
  }

  // ---------- タイルの位置 ----------
  function boardRect(t) { return { x: bx + t.x / 2 * tw - t.z * dz, y: by + t.y / 2 * th - t.z * dz * 1.2, w: tw }; }
  function slotRect(i) { return { x: trayX + i * sw + sw * 0.04, y: trayY + 4, w: sw * 0.92 }; }
  function shelfRect(i, n) { const w = sw * 0.72, gap = w * 0.12; const x0 = (W - n * (w + gap) + gap) / 2; return { x: x0 + i * (w + gap), y: shelfY, w }; }
  function mk(id, kind, r) { return { id, kind, x: r.x, y: r.y, w: r.w, tx: r.x, ty: r.y, tw: r.w, k: 'board', z: 0, wig: 0, dying: 0, delay: 0, sc: 1 }; }

  function retarget(snap) {
    const seen = new Set();
    for (const t of st.tiles) {
      if (t.gone) continue;
      seen.add(t.id);
      let s = sp.get(t.id);
      const r = boardRect(t);
      if (!s) { s = mk(t.id, t.kind, r); sp.set(t.id, s); }
      Object.assign(s, { kind: t.kind, k: 'board', z: t.z, tx: r.x, ty: r.y, tw: r.w });
    }
    st.tray.forEach((t, i) => place(t, slotRect(i), 'tray', seen));
    st.shelf.forEach((t, i) => place(t, shelfRect(i, st.shelf.length), 'shelf', seen));
    for (const [id, s] of sp) if (!seen.has(id) && !s.dying && !s.clearAt) sp.delete(id);
    if (snap) for (const s of sp.values()) { s.x = s.tx; s.y = s.ty; s.w = s.tw; }
  }
  function place(t, r, k, seen) {
    seen.add(t.id);
    let s = sp.get(t.id);
    if (!s) { s = mk(t.id, t.kind, r); sp.set(t.id, s); }
    Object.assign(s, { kind: t.kind, k, tx: r.x, ty: r.y, tw: r.w, z: 100 });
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
    if (kind === 'tap') { const f = 620 + (n || 0) * 60; tone(f, f * 1.15, 0.07, 0, 'triangle', 0.16); }
    else if (kind === 'nope') tone(190, 150, 0.1, 0, 'triangle', 0.14);
    else if (kind === 'match') [0, 0.06, 0.12].forEach((a, i) => tone(660 * 1.26 ** i, 700 * 1.26 ** i, 0.14, a, 'triangle', 0.15));
    else if (kind === 'tool') tone(400, 800, 0.15, 0, 'sine', 0.15);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const settled = () => new Promise((res) => waiters.push({ res, until: performance.now() + 1500 }));
  function burst(s, kind) {
    const x = s.x + s.w / 2, y = s.y + s.w * 0.56, col = (PICS[kind] || PICS[0])[1];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * TAU, v = s.w * (2 + Math.random() * 4);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - s.w * 2, life: 0, max: 0.45 + Math.random() * 0.3, c: i % 3 ? col : '#fff', r: s.w * (0.05 + Math.random() * 0.06) });
    }
  }

  let moveNo = 0;
  async function result(res) {
    if (!res) return;
    moveNo++;
    hud();
    if (res.cleared) {
      // そろった3枚は、そろう前の位置で少し待ってから消す。そのあいだも次のタイルをタップできる
      const at = performance.now() + 170;
      res.before.forEach((t, i) => {
        if (!res.cleared.includes(t.id)) return;
        const s = sp.get(t.id), r = slotRect(i);
        if (s) Object.assign(s, { k: 'tray', z: 100, tx: r.x, ty: r.y, tw: r.w, clearAt: at, lead: t.id === res.cleared[1] });
      });
    }
    retarget(false);
    if (res.cleared) {
      // 残りのタイルは、3枚が消えるまで元の位置で待ってから詰める（その前に次をタップしたら、すぐ詰める）
      res.before.forEach((t, i) => { const s = sp.get(t.id); if (s && !s.clearAt) { const r = slotRect(i); s.tx = r.x; s.ty = r.y; } });
      const mark = ++moveNo;
      setTimeout(() => { if (mark === moveNo) retarget(false); }, 180);
    }
    persist();
    if (st.status === 'clear') return win();
    if (st.status === 'lost') { busy = true; await settled(); busy = false; snd('lose'); return showLose(); }
  }

  function hitTest(px, py) {
    const inR = (s) => px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.w * 1.12;
    for (let i = st.shelf.length - 1; i >= 0; i--) { const s = sp.get(st.shelf[i].id); if (s && inR(s)) return { shelf: st.shelf[i] }; }
    const order = st.tiles.filter((t) => !t.gone).sort((a, b) => b.z - a.z || b.y - a.y);
    for (const t of order) { const s = sp.get(t.id); if (s && inR(s)) return { tile: t }; }
    return null;
  }

  cv.addEventListener('pointerdown', (e) => {
    if (busy || !sheet.hidden || !st || st.status !== 'play') { if (st && st.status === 'lost' && sheet.hidden) showLose(); return; }
    const r = cv.getBoundingClientRect();
    const h = hitTest(e.clientX - r.left, e.clientY - r.top);
    if (!h) return;
    if (h.shelf) { snd('tap', st.tray.length); result(E.pickShelf(st, h.shelf.id)); return; }
    if (E.covered(st, h.tile)) { const s = sp.get(h.tile.id); if (s) s.wig = 1; snd('nope'); return; }
    snd('tap', st.tray.length);
    result(E.pick(st, h.tile.id));
  });

  // ---------- 毎フレーム ----------
  let last = performance.now(), clock = 0;
  function update(dt) {
    clock += dt;
    if (st && st.status === 'play' && sheet.hidden && !document.hidden) { st.time += dt; }
    let calm = true;
    for (const [id, s] of sp) {
      if (s.dying) { s.dying += dt; if (s.dying > 0.22) sp.delete(id); calm = false; continue; }
      if (s.clearAt && performance.now() >= s.clearAt) {
        s.dying = 0.001; burst(s, s.kind);
        if (s.lead) { snd('match'); pops.push({ text: '+30', x: s.x + s.w / 2, y: s.y, life: 0 }); }
        continue;
      }
      if (s.delay > 0) { s.delay -= dt; calm = false; continue; }
      const k = 1 - Math.exp(-dt * (s.k === 'board' ? 12 : 20));
      s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; s.w += (s.tw - s.w) * k;
      if (Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) + Math.abs(s.w - s.tw) < 0.6) { s.x = s.tx; s.y = s.ty; s.w = s.tw; } else calm = false;
      s.wig = Math.max(0, s.wig - dt * 3);
      s.sc += (1 - s.sc) * k;
    }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; p.vy += tw * 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 0.8) pops.splice(i, 1); }
    if (waiters.length) { const now = performance.now(); for (let i = waiters.length - 1; i >= 0; i--) if (calm || now > waiters[i].until) { waiters[i].res(); waiters.splice(i, 1); } }
    tick += dt;
    if (tick > 0.25) { tick = 0; $('time').textContent = fmt(st.time); }
  }
  let tick = 0;
  const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // トレー
    const pad = 8;
    rr(ctx, trayX - pad, trayY - pad + 2, sw * E.TRAY + pad * 2, sh + pad * 2, 18); ctx.fillStyle = '#5a3a22'; ctx.fill();
    rr(ctx, trayX - pad, trayY - pad, sw * E.TRAY + pad * 2, sh + pad * 2, 18); ctx.fillStyle = '#8a5a35'; ctx.fill();
    const full = st.tray.length >= E.TRAY - 2;
    for (let i = 0; i < E.TRAY; i++) {
      const r = slotRect(i);
      rr(ctx, r.x, r.y, r.w, r.w * 1.12, r.w * 0.16);
      ctx.fillStyle = full && i >= E.TRAY - 2 ? `rgba(255,90,70,${0.25 + Math.sin(clock * 6) * 0.12})` : '#00000033'; ctx.fill();
    }
    if (st.shelf.length) {
      ctx.fillStyle = '#ffffff99'; ctx.font = `800 13px "M PLUS Rounded 1c", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('たな（タップでトレーへ）', W / 2, shelfY - 2);
    }
    // タイル（下の段から）
    const list = [...sp.values()].sort((a, b) => a.z - b.z || a.ty - b.ty || a.tx - b.tx);
    const flying = [];
    for (const s of list) {
      if (s.k !== 'board' || Math.abs(s.x - s.tx) + Math.abs(s.y - s.ty) > 2) { flying.push(s); continue; }
      drawTile(s);
    }
    for (const s of flying) drawTile(s);
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(sw * 0.4)}px "M PLUS Rounded 1c", sans-serif`;
    for (const p of pops) {
      const yy = p.y - p.life * sw;
      ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / 0.8)); ctx.lineWidth = 5; ctx.strokeStyle = '#3b2412'; ctx.strokeText(p.text, p.x, yy);
      ctx.fillStyle = '#ffe9a0'; ctx.fillText(p.text, p.x, yy);
    }
    ctx.globalAlpha = 1;
  }
  function drawTile(s) {
    if (s.y < -s.w * 2) return;
    const im = tileImg(s.kind, s.w);
    ctx.save();
    let sc = s.sc, a = 1;
    if (s.dying) { sc *= 1 + s.dying * 1.5; a = Math.max(0, 1 - s.dying / 0.22); }
    ctx.globalAlpha = a;
    const cx = s.x + s.w / 2, cy = s.y + s.w * 0.56;
    ctx.translate(cx, cy);
    if (s.wig) ctx.rotate(Math.sin(clock * 45) * s.wig * 0.12);
    ctx.scale(sc, sc);
    ctx.drawImage(im, -s.w / 2, -s.w * 0.56, im.width / dpr, im.height / dpr);
    if (s.k === 'board' && !s.dying) {
      const t = st.tiles.find((x) => x.id === s.id);
      if (t && E.covered(st, t)) { rr(ctx, -s.w / 2, -s.w * 0.56, s.w - 1, s.w * 1.12 - 1, s.w * 0.16); ctx.fillStyle = 'rgba(8,36,40,.5)'; ctx.fill(); }
    }
    ctx.restore();
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); if (due(now)) draw(); requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  function hud() {
    $('lv').textContent = st.level;
    $('left').textContent = st.tiles.filter((t) => !t.gone).length + st.tray.length + st.shelf.length;
    $('score').textContent = (save.total + st.score).toLocaleString('ja-JP');
    $('time').textContent = fmt(st.time);
    $('undoN').textContent = st.undo; $('outN').textContent = st.out; $('mixN').textContent = st.mix;
    $('undoBtn').disabled = st.undo <= 0 || !st.last;
    $('outBtn').disabled = st.out <= 0 || !st.tray.length || st.shelf.length >= E.SHELF;
    $('mixBtn').disabled = st.mix <= 0;
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1100); }

  // ---------- どうぐ ----------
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
  $('undoBtn').addEventListener('click', () => { if (!busy && E.undo(st)) { snd('tool'); retarget(false); hud(); persist(); } });
  $('outBtn').addEventListener('click', () => { if (!busy && E.takeOut(st)) { snd('tool'); retarget(false); hud(); persist(); } });
  $('mixBtn').addEventListener('click', () => {
    if (busy || !E.mix(st)) return;
    snd('tool'); toast('絵をまぜました');
    for (const t of st.tiles) { const s = sp.get(t.id); if (s && !t.gone) { s.kind = t.kind; s.sc = 0.6; } }
    hud(); persist();
  });
  $('menuBtn').addEventListener('click', () => { if (!busy) showMenu(false); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tap'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function dialog(html, actions) {
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-k]').forEach((el) => { const c = document.createElement('canvas'), w = +el.dataset.w || 46; const im = tileImg(+el.dataset.k, w); c.width = im.width; c.height = im.height; c.style.width = im.width / dpr + 'px'; c.style.height = im.height / dpr + 'px'; c.getContext('2d').drawImage(im, 0, 0); el.replaceWith(c); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
  }
  const close = () => { sheet.hidden = true; };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](); });
  const art = (ks) => `<div class="art">${ks.map((k) => `<span data-k="${k}"></span>`).join('')}</div>`;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    dialog(`
      ${art([0, 2, 7, 11, 9])}
      <h2>かさねタイル</h2>
      <p class="sub">上に出ているタイルをタップ。同じ絵を3枚そろえて消します</p>
      <div class="btns">
        <button type="button" class="main" data-a="go">レベル ${st.level} ${first ? 'をあそぶ' : 'にもどる'}</button>
        <button type="button" data-a="fresh">新しい盤面にする</button>
        <button type="button" data-a="help">あそびかた</button>
        ${accountBtn()}
      </div>
      <p class="sub">いちばん進んだレベル ${save.best}　・　合計スコア ${(save.total + st.score).toLocaleString('ja-JP')}</p>`,
    {
      go: () => { close(); if (st.status === 'lost') showLose(); },
      fresh: () => { close(); start2(E.newGame(st.level)); },
      account: () => accountAct(),
      help: () => showHelp(first)
    });
  }

  function showHelp(first) {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>上に何も乗っていない（明るい）タイルをタップすると、下のトレーに入ります。</li>
        <li>トレーに同じ絵が<b>3枚</b>そろうと消えます。</li>
        <li>トレーは<b>7マス</b>。いっぱいになると失敗です。</li>
        <li>盤面のタイルをぜんぶ消せばクリア。レベルは毎回ちがう盤面で、どこまでも続きます。</li>
      </ul>
      <p><b>どうぐ</b>（レベルごとに回数が戻ります）</p>
      <ul>
        <li><b>もどす</b>：さいごに入れた1枚を元の場所へ。</li>
        <li><b>3枚だす</b>：トレーの左から3枚を「たな」に出します。たなのタイルはタップでトレーに戻せます。</li>
        <li><b>まぜる</b>：盤面に残っているタイルの絵を入れかえます。</li>
      </ul>
      <p class="sub">トレーがいっぱいになっても、1レベルに1回だけ「3枚だしてつづける」ができます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(first) });
  }

  function showLose() {
    dialog(`
      <h2>トレーがいっぱい</h2>
      <p>${st.tiles.filter((t) => !t.gone).length} 枚のこっています。</p>
      <div class="btns">
        ${st.extra ? '' : '<button type="button" class="main" data-a="more">3枚だしてつづける</button>'}
        <button type="button" class="${st.extra ? 'main' : ''}" data-a="retry">新しい盤面でやりなおす</button>
        <button type="button" data-a="menu">メニュー</button>
      </div>`,
    {
      more: () => { close(); E.rescue(st); retarget(false); hud(); persist(); },
      retry: () => { close(); start2(E.newGame(st.level)); },
      menu: () => showMenu(false)
    });
  }

  async function win() {
    busy = true;
    snd('win'); toast('クリア！');
    save.total += st.score;
    const done = st;
    save.level = done.level + 1;
    save.best = Math.max(save.best, save.level);
    st = E.newGame(save.level);
    persist();
    cloudNow();
    st = done;
    await sleep(900);
    busy = false;
    dialog(`
      ${art([3, 13, 6])}
      <h2>レベル ${done.level} クリア</h2>
      <div class="nums"><div><span>じかん</span><b>${fmt(done.time)}</b></div><div><span>枚数</span><b>${done.tiles.length}</b></div><div><span>合計スコア</span><b>${save.total.toLocaleString('ja-JP')}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="next">つぎのレベルへ</button></div>`,
    { next: () => { close(); start2(save.game && save.game.level === save.level ? E.load(save.game) : E.newGame(save.level)); } });
  }

  // 新しい盤面を上から落として並べる
  function start2(game) {
    st = game;
    sp.clear(); parts.length = 0; pops.length = 0;
    retarget(true);
    for (const s of sp.values()) { if (s.k === 'board') { s.y = s.ty - H; s.delay = s.z * 0.05 + Math.random() * 0.15; } }
    hud(); persist();
  }


  // ---------- Claude のアカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。クリアしたときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() {
    if (!cloudRef) return;
    cloudDirty = true;
    if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY);
  }
  // すぐにアカウントへ保存する（クリアしたとき・画面を閉じたとき）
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
    try { await cloudRef.set({ save: JSON.stringify((save.game = st, save)), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('kasane');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/kasane') : null;
  }
  const progress = (x) => (x.best || x.level || 1) * 1e9 + (x.total || 0);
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
          while (busy) await sleep(200);
          save = Object.assign({ v: 1, level: 1, best: 1, total: 0, sound: true, game: null }, remote);
          localSave();
          soundLabel();
          start2(validGame(save.game) ? E.load(save.game) : E.newGame(save.level));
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
    if (s && s.v === 1) save = Object.assign(save, s);
    else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { save.game = st; return { save }; });
    st = validGame(save.game) ? E.load(save.game) : E.newGame(save.level);
    soundLabel();
    layout();
    new ResizeObserver(layout).observe($('table'));
    start2(st);
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
