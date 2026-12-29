// りんごころりん：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, $ = (id) => document.getElementById(id), KEY = 'ringo-kororin-v1', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, rule: E.TIME, sound: true, mode: 'time', place: 0, best: {}, told: {}, games: { time: null, endless: null }, coin: 0, have: { 0: 1 }, skin: 0, haveL: { 0: 1 }, pen: 0, pace: 1, endless: { best: 0, plays: 0, lv: 0, count: 0 }, stats: { plays: 0, catches: 0, gold: 0, chain: 0, boss: 0, lines: 0, crow: 0, bads: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = E.pack(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    if (s.rule !== E.TIME) s = Object.assign({}, s, { rule: E.TIME, best: {}, games: Object.assign({}, s.games, { time: null }) });   /* 1回の時間が変わったら、場所ごとの記録は新しく取り直す */
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1;
    for (const k of ['endless', 'stats', 'games', 'best', 'told', 'have', 'haveL']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!out.have[out.skin] || !SKINS[out.skin]) out.skin = 0; if (!out.haveL[out.pen] || !PENS[out.pen]) out.pen = 0;
    if (!(out.place >= 0 && out.place <= E.TOUR) || !isOpen(out.place, out)) out.place = 0; if (out.mode !== 'endless') out.mode = 'time';
    for (const k of ['time', 'endless']) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // 場所は、集めた実の数でひらく。おまかせツアーは3つ目の場所といっしょにひらく
  const openN = (s) => E.openOf((s || save).stats.catches), isOpen = (p, s) => (p === E.TOUR ? openN(s) >= 3 : p < openN(s)), needOf = (p) => E.OPEN[p === E.TOUR ? 2 : p] - save.stats.catches, placeName = (p) => (p === E.TOUR ? 'おまかせツアー' : E.WORLDS[p][0]);

  // ---------- キャラクター：[名前, ねだん, 形, 体の色, もようの色, 服の色] ----------
  const SKINS = [['はりねずみ', 0, 'hedge', '#ffe6c4', '#8a5a3c', '#5aa9e6'], ['うさぎ', 40, 'rabbit', '#fff4f6', '#ffb0c4', '#ff8fae'], ['くま', 40, 'bear', '#c98a52', '#f0cfa0', '#e8574e'], ['ひよこ', 60, 'chick', '#ffe04a', '#ff9427', '#6cc06a'], ['ぺんぎん', 60, 'penguin', '#4a5f94', '#ffffff', '#ffb83f'], ['かえる', 80, 'frog', '#7ccf55', '#e9f7c8', '#f5a13a'], ['こぶた', 80, 'pig', '#ffb9c9', '#f2839c', '#6aa8e8'], ['ぱんだ', 100, 'panda', '#ffffff', '#3b3b46', '#4fb58a'], ['いぬ', 100, 'dog', '#f3d3a2', '#a8683a', '#e2566b'], ['こあら', 120, 'koala', '#a9b4c4', '#5b6474', '#f2c23a'], ['さる', 120, 'monkey', '#a56a40', '#f7d2a6', '#ffd23f'], ['ひつじ', 150, 'sheep', '#fffaf0', '#d8b69a', '#8f7fe0'], ['ぞう', 150, 'elephant', '#9db8de', '#c9d9f2', '#f58fa8'], ['ゆきだるま', 200, 'snow', '#ffffff', '#ff8a3c', '#4a7fc8'], ['おばけ', 250, 'ghost', '#f2edff', '#b9a5f0', '#7a5fc0'], ['きんのくま', 500, 'bear', '#ffd23f', '#fff3b0', '#c8315a']];
  // 線のきせかえ：[名前, ねだん, もよう, 色, ふち, もう1色]
  const PENS = [['木の板', 0, 'wood', '#d79a58', '#8a5528', '#b87838'], ['クレヨン', 30, 'plain', '#ff5d6e', '#b52a42'], ['竹', 40, 'bamboo', '#8ccf5a', '#4a8a34', '#d5f0a8'], ['キャンディ', 60, 'twist', '#ffffff', '#c23a66', '#ff6f9c'], ['チョコレート', 60, 'choco', '#8a5234', '#4a2715', '#a86c48'], ['リボン', 80, 'dash', '#ff8fb8', '#c84a7c', '#ffffff'], ['こおり', 80, 'shine', '#a8e2fb', '#4a9fd0', '#ffffff'], ['葉っぱのつる', 100, 'leaf', '#58a848', '#2f6f30', '#a4dc6a'], ['夜空', 120, 'star', '#34408c', '#1a2050', '#ffe05a'], ['パステル', 120, 'multi', '#ffffff', '#8a7fc0', 'p'], ['にじ', 200, 'multi', '#ffffff', '#5a4a8a', 'r'], ['きんの板', 400, 'shine', '#ffcf38', '#b87c10', '#fff6c0']];
  const O = (g, x, y, rx, ry, c, a) => { g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, a || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  function animal(g, x, y, r, [k, a, b], look, off) {
    g.save(); g.translate(x, y); g.scale(r, r); if (a === 'rainbow') { const q = g.createLinearGradient(-1, -1, 1, 1); ['#ff7f9f', '#ffc05c', '#fff07a', '#8fe08a', '#7cc6f7', '#c79af5'].forEach((c, i) => q.addColorStop(i / 5, c)); a = q; } if (off) a = b = '#c9cfdd';
    const ink = '#33233f', o = (X, Y, w, h, c, z) => O(g, X, Y, w, h, c, z), lx = look ? Math.cos(look[0]) * 0.07 : 0, ly = look ? Math.sin(look[0]) * 0.05 : 0; let ey = 0.02, ex = 0.34, blush = 1, mouth = 1;
    if (k === 'rabbit') for (const s of [-1, 1]) { o(s * 0.38, -1.12, 0.23, 0.56, a, s * 0.12); o(s * 0.38, -1.08, 0.11, 0.38, off ? a : b, s * 0.12); }
    if (['bear', 'panda', 'koala', 'monkey'].includes(k)) for (const s of [-1, 1]) { const z = k === 'koala' ? 0.44 : 0.33; o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z, z, k === 'panda' ? b : a); if (k !== 'panda') o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z * 0.55, z * 0.55, b); }
    if (k === 'hedge') { g.fillStyle = b; g.beginPath(); for (let i = 0; i <= 30; i++) { const z = Math.PI * 0.8 + i / 30 * Math.PI * 1.4, R = i % 2 ? 1.12 : 1.46; g.lineTo(Math.cos(z) * R, 0.06 + Math.sin(z) * R); } g.fill(); for (const s of [-1, 1]) { o(s * 0.8, -0.5, 0.27, 0.27, a); o(s * 0.8, -0.48, 0.15, 0.15, '#f2a08c'); } }
    if (k === 'elephant') for (const s of [-1, 1]) { o(s * 1, -0.12, 0.52, 0.62, a); o(s * 1, -0.12, 0.33, 0.42, b); }
    if (k === 'frog') for (const s of [-1, 1]) o(s * 0.5, -0.78, 0.33, 0.33, a);
    if (k === 'pig') for (const s of [-1, 1]) { g.fillStyle = b; g.beginPath(); g.moveTo(s * 0.35, -0.85); g.lineTo(s * 0.88, -1.1); g.lineTo(s * 0.86, -0.45); g.fill(); }
    if (k === 'sheep') for (let i = 0; i < 10; i++) o(Math.cos(i * TAU / 10) * 0.86, Math.sin(i * TAU / 10) * 0.82, 0.36, 0.36, a);
    if (k === 'octo') for (let i = -2; i < 3; i++) o(i * 0.38, 0.82, 0.24, 0.3, a);
    if (k === 'turtle') { o(0, 0.1, 1.12, 1, b); for (const s of [-1, 1]) o(s * 0.88, 0.7, 0.28, 0.26, a); }
    if (k === 'robot') { g.fillStyle = b; g.fillRect(-0.06, -1.32, 0.12, 0.4); o(0, -1.34, 0.15, 0.15, '#ff6a7e'); }
    if (k === 'alien') for (const s of [-1, 1]) { g.strokeStyle = a; g.lineWidth = 0.1; g.beginPath(); g.moveTo(s * 0.3, -0.8); g.lineTo(s * 0.55, -1.28); g.stroke(); o(s * 0.55, -1.32, 0.15, 0.15, '#ffe14a'); }
    if (k === 'robot') { g.fillStyle = a; g.beginPath(); g.roundRect ? g.roundRect(-0.94, -0.92, 1.88, 1.84, 0.36) : g.rect(-0.94, -0.92, 1.88, 1.84); g.fill(); } else if (k === 'ghost') { g.fillStyle = a; g.beginPath(); g.arc(0, -0.08, 0.92, Math.PI, 0); g.lineTo(0.92, 0.86); for (let i = 0; i < 4; i++) g.quadraticCurveTo(0.92 - i * 0.46 - 0.12, 1.12, 0.92 - i * 0.46 - 0.23, 0.82), g.lineTo(0.92 - (i + 1) * 0.46, 0.9); g.fill(); } else o(0, 0, k === 'sheep' ? 0.76 : 0.96, k === 'sheep' ? 0.74 : 0.92, k === 'sheep' ? '#f7dcc4' : a);
    if (k === 'berry' && !off) { for (const [X, Y] of [[-0.6, 0.3], [0.6, 0.3], [0, 0.66], [-0.35, 0.62], [0.35, 0.62], [-0.7, -0.15], [0.7, -0.15]]) o(X, Y, 0.05, 0.08, '#ffe08a'); g.fillStyle = b; g.beginPath(); for (let i = 0; i < 11; i++) { const z = i * TAU / 10, R = i % 2 ? 0.26 : 0.62; g.lineTo(Math.cos(z) * R, -0.8 + Math.sin(z) * R * 0.5); } g.fill(); }
    if (k === 'melon' && !off) { g.strokeStyle = b; g.lineWidth = 0.15; for (const s of [-0.72, -0.3, 0.3, 0.72]) { g.beginPath(); g.ellipse(0, 0, Math.abs(s), 0.9, 0, s < 0 ? 2.1 : -1.05, s < 0 ? 4.2 : 1.05); g.stroke(); } }
    if (k === 'dog') for (const s of [-1, 1]) o(s * 0.88, -0.2, 0.25, 0.55, b, s * -0.25);
    if (k === 'penguin') { for (const s of [-1, 1]) o(s * 0.3, 0.02, 0.44, 0.5, b); o(0, 0.35, 0.62, 0.46, b); }
    if (k === 'panda') for (const s of [-1, 1]) o(s * 0.36, 0.02, 0.25, 0.3, b, s * 0.4);
    if (k === 'monkey') { for (const s of [-1, 1]) o(s * 0.28, -0.08, 0.4, 0.42, b); o(0, 0.34, 0.6, 0.42, b); }
    if (k === 'bear') o(0, 0.34, 0.38, 0.28, b);
    if (k === 'hedge') { g.fillStyle = b; g.beginPath(); g.moveTo(-0.86, -0.3); g.quadraticCurveTo(-0.5, -0.52, -0.3, -0.36); g.quadraticCurveTo(-0.14, -0.24, 0, -0.1); g.quadraticCurveTo(0.14, -0.24, 0.3, -0.36); g.quadraticCurveTo(0.5, -0.52, 0.86, -0.3); g.quadraticCurveTo(0.7, -1.02, 0, -1.02); g.quadraticCurveTo(-0.7, -1.02, -0.86, -0.3); g.fill(); ey = 0.06; ex = 0.42; o(lx, 0.34, 0.34, 0.26, '#fff6e8'); }
    if (k === 'frog') { ey = -0.76; ex = 0.5; for (const s of [-1, 1]) o(s * 0.5, -0.78, 0.23, 0.23, '#fff'); }
    if (k === 'snow') { g.fillStyle = off ? a : '#3f5f9f'; g.fillRect(-0.62, -0.95, 1.24, 0.14); g.fillRect(-0.42, -1.42, 0.84, 0.5); }
    if (k === 'alien') for (const s of [-1, 1]) o(s * 0.38 + lx, 0.02 + ly, 0.24, 0.32, '#2a1840', s * -0.35);
    const w = k === 'panda' && !off ? '#fff' : ink; for (const s of [-1, 1]) { if (k !== 'alien') o(s * ex + lx, ey + ly, 0.12, 0.17, w); o(s * ex + lx + 0.04, ey + ly - 0.06, 0.045, 0.06, w === ink ? '#fff' : ink); if (blush && !off) o(s * 0.62, 0.27, 0.14, 0.09, 'rgba(255,110,140,.5)'); }
    if (k === 'chick' || k === 'penguin') { g.fillStyle = k === 'chick' ? b : '#ffa62e'; g.beginPath(); g.moveTo(-0.2 + lx, 0.18); g.lineTo(0.2 + lx, 0.18); g.lineTo(lx, 0.42); g.fill(); mouth = 0; }
    if (k === 'pig') { o(lx, 0.27, 0.27, 0.19, b); for (const s of [-1, 1]) o(s * 0.09 + lx, 0.27, 0.05, 0.08, '#a8405c'); mouth = 0; }
    if (k === 'koala') { o(lx, 0.12, 0.15, 0.24, b); }
    if (k === 'elephant') { g.strokeStyle = b; g.lineCap = 'round'; g.lineWidth = 0.26; g.beginPath(); g.moveTo(lx, 0.2); g.quadraticCurveTo(lx, 0.72, 0.3, 0.74); g.stroke(); mouth = 0; }
    if (k === 'snow') { g.fillStyle = b; g.beginPath(); g.moveTo(-0.05, 0.1); g.lineTo(0.42, 0.24); g.lineTo(-0.05, 0.3); g.fill(); mouth = 0; }
    if (k === 'hedge') { o(lx, 0.22, 0.17, 0.13, ink); o(lx - 0.05, 0.18, 0.05, 0.035, '#fff'); }
    if (['bear', 'dog', 'panda'].includes(k)) o(lx, 0.2, 0.11, 0.08, k === 'panda' && !off ? b : ink);
    if (mouth) { g.strokeStyle = ink; g.lineWidth = 0.08; g.lineCap = 'round'; g.beginPath(); g.arc(lx, k === 'frog' ? 0.05 : 0.3, k === 'frog' ? 0.36 : 0.15, 0.3, Math.PI - 0.3); g.stroke(); }
    g.restore();
  }
  function star(g, x, y, r, c, o) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = r * 0.34; g.stroke(); } g.fillStyle = c; g.fill(); }
  function rr(g, x, y, w, h, r, c) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } }
  function path(g, pts, c, w) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function label(g, m, x, y, z, c, o) { g.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o !== null) { g.strokeStyle = o || '#3a2348'; g.lineWidth = z * 0.28; g.strokeText(m, x, y); } g.fillStyle = c || '#fff'; g.fillText(m, x, y); }

  // ---------- 実の絵（中心が 0,0、半径 r） ----------
  const APPLE = { red: ['#f2414f', '#b81f37', '#ff8f8a'], green: ['#97d64b', '#5a9f28', '#d2f29a'], gold: ['#ffcf33', '#d1890f', '#fff5b8'] };
  function fruitPic(g, k, r) {
    const o = (x, y, a, b, c, t) => O(g, x * r, y * r, a * r, b * r, c, t);
    const leaf = (x, y, a) => { g.save(); g.translate(x * r, y * r); g.rotate(a); g.fillStyle = '#5cb544'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.3, -r * 0.42, r * 0.72, -r * 0.08); g.quadraticCurveTo(r * 0.34, r * 0.24, 0, 0); g.fill(); g.restore(); };
    if (APPLE[k]) {
      const [a, b, c] = APPLE[k]; g.fillStyle = b; const body = (s, dy) => { g.beginPath(); g.moveTo(0, (-0.62 + dy) * r); g.bezierCurveTo(0.5 * r * s, (-1.12 + dy) * r, 1.16 * r * s, (-0.74 + dy) * r, 1.02 * r * s, (0.1 + dy) * r); g.bezierCurveTo(0.9 * r * s, (0.86 + dy) * r, 0.42 * r * s, (1.08 + dy) * r, 0, (0.84 + dy) * r); g.bezierCurveTo(-0.42 * r * s, (1.08 + dy) * r, -0.9 * r * s, (0.86 + dy) * r, -1.02 * r * s, (0.1 + dy) * r); g.bezierCurveTo(-1.16 * r * s, (-0.74 + dy) * r, -0.5 * r * s, (-1.12 + dy) * r, 0, (-0.62 + dy) * r); g.fill(); }; body(1.04, 0.05); g.fillStyle = a; body(0.95, 0);
      o(-0.46, -0.3, 0.2, 0.32, c, 0.5); path(g, [[0, -0.6 * r], [0.1 * r, -1.08 * r]], '#7a4a24', r * 0.17); leaf(0.1, -0.86, -0.25);
      if (k === 'gold') { star(g, 0.45 * r, 0.32 * r, r * 0.24, '#fff'); star(g, -0.2 * r, 0.52 * r, r * 0.14, '#fff'); }
    } else if (k === 'mikan') { o(0, 0.04, 1.02, 0.96, '#d9721a'); o(0, 0, 0.95, 0.88, '#ff9c2f'); for (const [x, y] of [[0.4, 0.3], [0.1, 0.5], [0.55, -0.1], [-0.3, 0.42]]) o(x, y, 0.05, 0.05, '#e67f1c'); o(-0.4, -0.3, 0.24, 0.16, '#ffd08a', -0.5); o(0, -0.76, 0.2, 0.1, '#4f9a3a'); leaf(0.05, -0.8, -0.2); }
    else if (k === 'momo') { o(0, 0.05, 1.02, 0.98, '#e2718c'); o(0, 0, 0.96, 0.92, '#ffb3bd'); o(0.3, 0.12, 0.6, 0.68, '#ff95a8'); g.strokeStyle = '#e2718c'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(0.06 * r, -0.9 * r); g.quadraticCurveTo(-0.34 * r, -0.1 * r, 0.02 * r, 0.6 * r); g.stroke(); o(-0.52, -0.32, 0.17, 0.24, '#ffe0e2', 0.4); leaf(0, -0.84, -0.5); leaf(0, -0.84, 2.6); }
    else if (k === 'iga') { g.fillStyle = '#6f4a22'; g.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, q = i % 2 ? 0.8 : 1.24; g.lineTo(Math.cos(a) * q * r, Math.sin(a) * q * r); } g.fill(); g.fillStyle = '#a8c04a'; g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + 0.1, q = i % 2 ? 0.56 : 0.98; g.lineTo(Math.cos(a) * q * r, Math.sin(a) * q * r); } g.fill(); o(0, 0.06, 0.52, 0.46, '#8a4a20'); o(-0.12, -0.06, 0.16, 0.12, '#c98048'); for (const s of [-1, 1]) path(g, [[s * 0.4 * r, -0.04 * r], [s * 0.14 * r, 0.08 * r]], '#2c1608', r * 0.1); }
    else if (k === 'mushi') { for (const [x, y, z] of [[-0.86, 0.36, 0.44], [-0.4, 0.06, 0.48], [0.08, 0.26, 0.5]]) { o(x, y + 0.05, z, z, '#5a7a1e'); o(x, y, z * 0.9, z * 0.9, '#b5cf3a'); o(x, y - 0.12, z * 0.32, z * 0.2, '#7a4fb0'); } for (const s of [-1, 1]) { path(g, [[(0.62 + s * 0.12) * r, -0.5 * r], [(0.62 + s * 0.34) * r, -1 * r]], '#5a3a78', r * 0.11); o(0.62 + s * 0.36, -1.02, 0.13, 0.13, '#7a4fb0'); } o(0.62, -0.02, 0.62, 0.6, '#5a7a1e'); o(0.62, -0.06, 0.55, 0.53, '#cfe257'); for (const s of [-1, 1]) { o(0.62 + s * 0.2, -0.06, 0.15, 0.18, '#fff'); o(0.64 + s * 0.17, -0.03, 0.08, 0.1, '#33233f'); path(g, [[(0.62 + s * 0.38) * r, -0.4 * r], [(0.62 + s * 0.1) * r, -0.26 * r]], '#5a7a1e', r * 0.1); } path(g, [[0.44 * r, 0.32 * r], [0.62 * r, 0.24 * r], [0.8 * r, 0.32 * r]], '#33233f', r * 0.08); }
    else { o(0, 0, 1.26, 1.26, 'rgba(255,255,255,.55)'); g.strokeStyle = '#fff'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, 0, r * 1.22, 0, TAU); g.stroke(); o(-0.6, -0.66, 0.24, 0.14, '#fff', -0.7);
      if (k === 'big') { rr(g, -0.68 * r, -0.12 * r, 1.36 * r, 0.72 * r, r * 0.24, '#c98544'); rr(g, -0.82 * r, -0.26 * r, 1.64 * r, 0.26 * r, r * 0.13, '#8a5528'); path(g, [[-0.5 * r, -0.62 * r], [-0.82 * r, -0.62 * r]], '#e2566b', r * 0.13); path(g, [[0.5 * r, -0.62 * r], [0.82 * r, -0.62 * r]], '#e2566b', r * 0.13); }
      else if (k === 'clock') { o(0, 0.02, 0.76, 0.76, '#3f7fd8'); o(0, 0.02, 0.58, 0.58, '#fff'); path(g, [[0, -0.34 * r], [0, 0.04 * r], [0.26 * r, 0.16 * r]], '#33233f', r * 0.13); o(0, -0.84, 0.14, 0.12, '#3f7fd8'); }
      else { o(-0.24, -0.26, 0.36, 0.3, '#fff'); o(0.24, -0.3, 0.42, 0.36, '#fff'); rr(g, -0.66 * r, -0.3 * r, 1.3 * r, 0.34 * r, r * 0.17, '#fff'); for (const [x, y] of [[-0.36, 0.36], [0.06, 0.56], [0.42, 0.34]]) o(x, y, 0.17, 0.17, '#f2414f'); } }
  }

  // ---------- 景色：空の上・下・遠くの山・近くの丘・葉・葉の明るい所・幹・地面・地面の濃い色・画面の地の色・飾り ----------
  const LOOK = [
    { sky: ['#8fd6fb', '#e9fbe0'], far: '#bfe6b4', near: '#98d482', leaf: ['#4fa548', '#6cc25a', '#8edb74'], trunk: '#8f6238', ground: ['#7cc957', '#579f3e'], bg: '#2f7a4a', deco: 'petal' },
    { sky: ['#a8dccb', '#f6f3cf'], far: '#a9cfa2', near: '#7fb57f', leaf: ['#3c8a5a', '#55a56c', '#7cc487'], trunk: '#75543a', ground: ['#9fc46a', '#6f9444'], bg: '#3a6b50', deco: 'spore' },
    { sky: ['#6fc4f5', '#d9f4ff'], far: '#b5dff0', near: '#8fd0a0', leaf: ['#4aa86a', '#68c784', '#98e2a2'], trunk: '#957048', ground: ['#8ad27a', '#5aa857'], bg: '#2a7f9a', deco: 'cloud' },
    { sky: ['#ffc98a', '#fff0cc'], far: '#f0bd8a', near: '#e09a5a', leaf: ['#d0632a', '#e88a38', '#f7b552'], trunk: '#6f4328', ground: ['#d9a858', '#a87434'], bg: '#a04f24', deco: 'maple' },
    { sky: ['#a9b8dc', '#ece2f2'], far: '#b9b4d4', near: '#9a94bc', leaf: ['#50617c', '#6a7f98', '#8ea4b4'], trunk: '#54465a', ground: ['#96a07c', '#6a7456'], bg: '#4a4a70', deco: 'spore' },
    { sky: ['#7fcdf2', '#fff2c8'], far: '#f6d98a', near: '#f0b7a0', leaf: ['#5aa04a', '#7cbc58', '#a8da74'], trunk: '#8a5a3a', ground: ['#c5d568', '#92a53c'], bg: '#b0503f', deco: 'cloud' },
    { sky: ['#b5d3f2', '#f4fbff'], far: '#dbe9f7', near: '#c5daee', leaf: ['#e4f0fa', '#f4faff', '#ffffff'], trunk: '#7d6a62', ground: ['#f6fbff', '#c2d6ea'], bg: '#4676a8', deco: 'snow' },
    { sky: ['#1d2558', '#5a5fa8'], far: '#39437f', near: '#2d3a6a', leaf: ['#2a5560', '#38707a', '#4f8f94'], trunk: '#40344e', ground: ['#4a7a72', '#2f5452'], bg: '#1b2048', deco: 'glow' }
  ];
  let W = 0, H = 0, dpr = 1, Z = 1, OX = 0, OY = 0, back = null, stamps = {}, drawnAt = 0;
  const cv = $('board'), ctx = cv.getContext('2d', { alpha: false }), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);   /* 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる） */
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); Z = Math.min(W / E.W, H / E.H); OX = (W - E.W * Z) / 2; OY = (H - E.H * Z) * 0.62; stamps = {}; back = null;
  }
  // 同じ絵は1回だけ描いて使い回す
  function stamp(key, w, h, f) { let s = stamps[key]; if (!s) { if (Object.keys(stamps).length > 80) stamps = {}; const k = Z * dpr; s = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k); const g = s.getContext('2d'); g.scale(k, k); g.translate(w / 2, h / 2); f(g); s.W = w; s.H = h; stamps[key] = s; } return s; }
  const put = (s, x, y) => ctx.drawImage(s, x - s.W / 2, y - s.H / 2, s.W, s.H);
  function scenery(g, L, x0, x1, y0, i, y1) {
    const w = x1 - x0, r = E.rng(i * 77 + 5), q = g.createLinearGradient(0, 0, 0, 520); q.addColorStop(0, L.sky[0]); q.addColorStop(1, L.sky[1]); g.fillStyle = q; g.fillRect(x0, y0, w, 620 - y0);
    if (i === 7) { O(g, 282, 158, 34, 34, '#fff4c0'); O(g, 270, 150, 6, 5, '#f0dfa0'); O(g, 292, 168, 8, 7, '#f0dfa0'); for (let z = 0; z < 34; z++) O(g, x0 + r() * w, 90 + r() * 260, 0.8 + r(), 0.8 + r(), '#fff8d8'); } else if (i !== 4 && i !== 1) { O(g, 78, 168, 46, 46, 'rgba(255,255,255,.28)'); O(g, 78, 168, 30, 30, i === 3 ? '#fff0b0' : '#fffbe0'); }
    if (L.deco === 'cloud' || i === 0) for (const [x, y, z] of [[250, 170, 1], [130, 250, 0.7], [310, 300, 0.8]]) for (const [a, b, c] of [[-22, 5, 15], [0, -5, 21], [24, 4, 16], [2, 8, 20]]) O(g, x + a * z, y + b * z, c * z, c * z * 0.78, 'rgba(255,255,255,.75)');
    const hill = (y, a, n, p, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x0, 620); for (let x = x0; x <= x1 + 6; x += 6) g.lineTo(x, y + Math.sin(x / 360 * TAU * n + p) * a + Math.sin(x / 360 * TAU * n * 2.3 + p) * a * 0.35); g.lineTo(x1, 620); g.fill(); };
    hill(430, 22, 0.9, i, L.far); if (i === 5) { for (const [x, y, z] of [[64, 418, 1], [300, 410, 0.8]]) { g.fillStyle = '#fff3e0'; g.beginPath(); g.moveTo(x - 15 * z, y + 40 * z); g.lineTo(x - 10 * z, y - 18 * z); g.lineTo(x + 10 * z, y - 18 * z); g.lineTo(x + 15 * z, y + 40 * z); g.fill(); g.fillStyle = '#d0604a'; g.beginPath(); g.moveTo(x - 14 * z, y - 16 * z); g.lineTo(x, y - 36 * z); g.lineTo(x + 14 * z, y - 16 * z); g.fill(); for (let a = 0; a < 4; a++) { g.save(); g.translate(x, y - 14 * z); g.rotate(a * Math.PI / 2 + 0.5); g.fillStyle = '#fffaf0'; g.fillRect(-3 * z, 4 * z, 8 * z, 30 * z); g.restore(); } } }
    hill(474, 15, 1.4, i * 2 + 1, L.near);
    for (let z = 0; z < 9; z++) { const x = x0 + (z + r()) * w / 9, y = 498 + r() * 18, s = 0.7 + r() * 0.5; if (i === 1) { rr(g, x - 4 * s, y - 14 * s, 8 * s, 18 * s, 3, '#f7ead0'); g.fillStyle = ['#e8604a', '#f0a040', '#a878c8'][z % 3]; g.beginPath(); g.ellipse(x, y - 13 * s, 15 * s, 13 * s, 0, Math.PI, 0); g.fill(); } else { O(g, x, y - 10 * s, 15 * s, 17 * s, L.leaf[0]); O(g, x - 4 * s, y - 15 * s, 8 * s, 8 * s, L.leaf[1]); g.fillStyle = L.trunk; g.fillRect(x - 2 * s, y + 5 * s, 4 * s, 10 * s); } }
    // 地面
    g.fillStyle = L.ground[1]; g.fillRect(x0, E.GROUND - 34, w, 90 + (y1 || 0)); O(g, 180, E.GROUND - 28, w, 20, L.ground[0]); g.fillStyle = L.ground[0]; g.fillRect(x0, E.GROUND - 30, w, 34); g.fillStyle = L.ground[1]; for (let x = x0; x < x1; x += 14) { const h = 5 + r() * 5; g.beginPath(); g.moveTo(x, E.GROUND + 5); g.lineTo(x + 4, E.GROUND + 5 - h); g.lineTo(x + 8, E.GROUND + 5); g.fill(); }
    if (y1 > 626) for (let q = 0; q < 2; q++) { const y = 616 + q * 34; if (y > y1) break; g.fillStyle = q ? L.ground[1] : L.ground[0]; g.globalAlpha = 0.5; for (let x = x0 + q * 7; x < x1; x += 21) { g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + 3, y - 2); g.lineTo(x + 6, y + 6); g.lineTo(x + 10, y); g.lineTo(x + 11, y + 8); g.fill(); } g.globalAlpha = 1; }
    if (i === 0 || i === 2 || i === 5) for (let z = 0; z < 16; z++) { const x = x0 + r() * w, y = E.GROUND - 24 + r() * 46, c = ['#fff', '#ffb3cf', '#fff07a'][z % 3]; for (let a = 0; a < 5; a++) O(g, x + Math.cos(a * TAU / 5) * 2.4, y + Math.sin(a * TAU / 5) * 2.4, 1.9, 1.9, c); O(g, x, y, 1.4, 1.4, '#f5a524'); }
    if (i === 3) for (let z = 0; z < 22; z++) O(g, x0 + r() * w, E.GROUND - 22 + r() * 44, 5, 2.6, ['#e8602c', '#f7b03a', '#c04526'][z % 3], r() * 3);
    // 木の幹と枝と葉。実はここから落ちる
    if (x0 < -8) { for (const s of [-1, 1]) { const e = s < 0 ? 0 : 360, X = s < 0 ? x0 : x1; g.fillStyle = L.trunk; g.fillRect(Math.min(e, X), y0, Math.abs(X - e), 640 - y0); g.fillStyle = 'rgba(0,0,0,.13)'; for (let z = 0; z < 26; z++) rr(g, Math.min(e, X) + r() * Math.abs(X - e), y0 + r() * (600 - y0), 3, 16 + r() * 26, 1.5, 'rgba(0,0,0,.14)'); g.fillRect(s < 0 ? e - 5 : e, y0, 5, 640 - y0); } }
    if (y0 < -40) for (const [a, b, c] of [[60, -30, 1], [210, -58, -1], [320, -20, 1], [130, -96, 1], [280, -112, -1]]) if (b > y0 + 20) { path(g, [[a - 34 * c, b + 12], [a, b], [a + 40 * c, b - 14]], L.trunk, 7); path(g, [[a, b], [a + 14 * c, b + 14]], L.trunk, 4); }
    path(g, [[x0 - 10, 52], [90, 66], [180, 58], [270, 68], [x1 + 10, 50]], L.trunk, 15); for (const [x, y] of [[58, 84], [140, 88], [226, 86], [308, 86]]) path(g, [[x + 14, 62], [x, y - 8]], L.trunk, 6);
    for (let k = 0; k < 3; k++) for (let x = x0 - 10; x < x1 + 20; x += 25) { const y = (k === 0 ? 58 : k === 1 ? 40 : 16) + r() * 12, z = 21 - k * 2 + r() * 5; O(g, x + k * 9, y, z, z * 0.8, L.leaf[k]); } if (y0 < 0) { g.fillStyle = L.leaf[2]; g.fillRect(x0, y0, w, 14 - y0); for (let k = 0; k < 30; k++) O(g, x0 + r() * w, y0 + r() * (30 - y0), 16, 11, L.leaf[k % 2 + 1]); }
    for (let k = 0; k < 40; k++) { g.save(); g.translate(x0 + r() * w, 14 + r() * 54); g.rotate(r() * 6); g.fillStyle = L.leaf[k % 3]; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(7, -7, 15, 0); g.quadraticCurveTo(7, 7, 0, 0); g.fill(); g.restore(); }
  }
  let back0 = -1;
  function dress() { back0 = st.world; document.documentElement.style.setProperty('--bg', LOOK[st.world].bg); back = null; }
  function background() { if (!back) { back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; const g = back.getContext('2d'); g.setTransform(dpr * Z, 0, 0, dpr * Z, OX * dpr, OY * dpr); scenery(g, LOOK[st.world], -OX / Z, E.W + OX / Z, -OY / Z, st.world, (H - OY) / Z); } ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(back, 0, 0); }

  // ---------- 線 ----------
  function drawLine(g, s, pen, o) {
    const [, , p, a, b, c] = PENS[pen], x = s[0], y = s[1], l = Math.hypot(s[2] - x, s[3] - y), w = 9; g.save(); g.globalAlpha *= o === undefined ? 1 : o; g.translate(x, y); g.rotate(Math.atan2(s[3] - y, s[2] - x)); path(g, [[0, 0], [l, 0]], b, w + 4); path(g, [[0, 0], [l, 0]], a, w);
    if (p !== 'plain') { g.beginPath(); rr(g, -w / 2, -w / 2, l + w, w, w / 2); g.clip(); }
    if (p === 'wood') { path(g, [[2, 1.6], [l - 6, 1.6]], c, 1.4); path(g, [[8, -1.8], [l * 0.6, -1.8]], c, 1.2); for (const q of [3, l - 3]) O(g, q, 0, 1.7, 1.7, b); }
    else if (p === 'bamboo') for (let q = 0; q < l; q += 24) { path(g, [[q, -5], [q, 5]], b, 1.8); path(g, [[q + 4, -2], [q + 19, -2]], c, 1.6); }
    else if (p === 'twist') { g.fillStyle = c; for (let q = -10; q < l + 10; q += 14) { g.beginPath(); g.moveTo(q, 6); g.lineTo(q + 7, 6); g.lineTo(q + 13, -6); g.lineTo(q + 6, -6); g.fill(); } }
    else if (p === 'choco') for (let q = -2; q < l + 4; q += 13) rr(g, q, -3, 10, 6, 1.6, c);
    else if (p === 'dash') for (let q = 2; q < l; q += 11) path(g, [[q, 0], [q + 4, 0]], c, 2.2);
    else if (p === 'shine') { path(g, [[2, -2], [l - 4, -2]], c, 1.8); for (let q = 18; q < l; q += 34) path(g, [[q, 4], [q + 6, -4]], c, 2.4); }
    else if (p === 'leaf') for (let q = 2, i = 0; q < l; q += 12, i++) O(g, q + 4, i % 2 ? 1.8 : -1.8, 5, 2.3, c, i % 2 ? 0.5 : -0.5);
    else if (p === 'star') for (let q = 5; q < l; q += 16) star(g, q, 0, 3.4, c);
    else if (p === 'multi') { const k = c === 'r' ? ['#ff5a66', '#ff9f38', '#ffe044', '#5cd068', '#4aa4f5', '#a06ae8'] : ['#ffb3cf', '#ffe3a0', '#b5ecc8', '#b4d6ff', '#d9bcff']; for (let q = -5, i = 0; q < l + 5; q += 14, i++) { g.fillStyle = k[i % k.length]; g.fillRect(q, -5, 14.5, 10); } }
    g.restore();
  }

  // ---------- しかけ・キャラクター ----------
  function kinoko(g, x, y, r, hit) { const k = 1 + hit * 0.18; g.save(); g.translate(x, y); g.scale(k, 2 - k); rr(g, -r * 0.36, r * 0.1, r * 0.72, r * 0.98, r * 0.28, '#e8d3ae'); rr(g, -r * 0.36, r * 0.1, r * 0.5, r * 0.98, r * 0.25, '#fbeed2'); g.fillStyle = '#b8263e'; g.beginPath(); g.ellipse(0, r * 0.22, r * 1.06, r * 1.16, 0, Math.PI, 0); g.quadraticCurveTo(0, r * 0.62, -r * 1.06, r * 0.22); g.fill(); g.fillStyle = '#f0475a'; g.beginPath(); g.ellipse(0, r * 0.12, r * 0.98, r * 1.04, 0, Math.PI, 0); g.quadraticCurveTo(0, r * 0.42, -r * 0.98, r * 0.12); g.fill(); O(g, -r * 0.42, -r * 0.22, r * 0.23, r * 0.2, '#fff'); O(g, r * 0.24, -r * 0.5, r * 0.25, r * 0.2, '#fff'); O(g, r * 0.62, -r * 0.02, r * 0.16, r * 0.15, '#fff'); for (const s of [-1, 1]) O(g, s * r * 0.15, r * 0.6, r * 0.06, r * 0.1, '#33233f'); g.restore(); }
  function ana(g, x, y, r) { O(g, x, y, r * 1.42, r * 1.34, '#6a4426'); O(g, x, y, r * 1.28, r * 1.2, '#a06c3e'); O(g, x, y, r * 1.08, r, '#6a4426'); O(g, x, y + 1, r * 0.92, r * 0.86, '#2c1a30'); O(g, x, y + r * 0.34, r * 0.6, r * 0.34, '#5a3f78'); }
  function web(g, x, y, r) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; path(g, [[x, y], [x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35]], 'rgba(255,255,255,.8)', 1.4); } for (const q of [0.35, 0.68, 1.04]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * TAU / 8 + 0.2, m = a - TAU / 16; if (!i) g.moveTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); else g.quadraticCurveTo(x + Math.cos(m) * r * q * 0.84, y + Math.sin(m) * r * q * 0.84, x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); } g.stroke(); } }
  function plank(g, s) { path(g, [[s[0], s[1]], [s[2], s[3]]], '#3f5f9f', 14); path(g, [[s[0], s[1]], [s[2], s[3]]], '#6f9fe0', 10); const mx = (s[0] + s[2]) / 2, my = (s[1] + s[3]) / 2; path(g, [[s[0] + 4, s[1] - 1], [s[2] - 4, s[3] - 1]], '#b9d5fa', 2); O(g, mx, my, 4.5, 4.5, '#ffd23f'); }
  function mill(g, ss, x, y) { for (const s of ss) { path(g, [[s[0], s[1]], [s[2], s[3]]], '#a8443a', 14); path(g, [[s[0], s[1]], [s[2], s[3]]], '#fff3dc', 9); for (const [a, b] of [[0, 1], [2, 3]]) O(g, s[a], s[b], 6, 6, '#f0705c'); } O(g, x, y, 10, 10, '#a8443a'); O(g, x, y, 6, 6, '#ffd23f'); }
  function crowPic(g, x, y, d, t, has, k) { k = k || 1; const f = Math.sin(t * 13) * 0.75; g.save(); g.translate(x, y); g.scale(d * k, k); for (const s of [1, 0]) { g.save(); g.translate(-2, -4); g.rotate(s ? f - 0.35 : f + 0.1); g.fillStyle = s ? '#2b2740' : '#4c466e'; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-24, -26, -30, -20); g.quadraticCurveTo(-20, -2, 8, 4); g.fill(); g.restore(); } g.fillStyle = '#35304e'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-30, 4); g.lineTo(-27, 11); g.lineTo(-10, 9); g.fill(); O(g, 0, 3, 17, 12, '#35304e'); O(g, 14, -4, 11, 10.5, '#35304e'); g.fillStyle = '#f5a524'; g.beginPath(); g.moveTo(22, -8); g.lineTo(36, -2); g.lineTo(22, 2); g.fill(); O(g, 17, -7, 4, 4.6, '#fff'); O(g, 18.4, -6.6, 2, 2.5, '#1a1628'); g.restore(); if (has) { g.save(); g.translate(x + d * 2, y + 21); fruitPic(g, has, 11); g.restore(); } }
  function bossPic(g, x, y, r, i, B, t) {
    const hurt = B && B.hurt > 0, flap = Math.sin(t * 6) * 0.22, acc = ['#ff6f8f', '#f0475a', '#7fd0f5', '#c98a3a', '#a88fe0', '#f0705c', '#e8f5ff', '#ffe05a'][i]; g.save(); g.translate(x, y); g.scale(r, r); if (hurt) g.rotate(Math.sin(t * 40) * 0.12); const o = (X, Y, w, h, c, a) => O(g, X, Y, w, h, c, a);
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(0.7, 0); g.rotate(-flap); g.fillStyle = '#28233d'; g.beginPath(); g.moveTo(0, -0.42); g.quadraticCurveTo(1.05, -0.95, 1.4, -0.3); g.lineTo(1.12, -0.18); g.lineTo(1.2, 0.12); g.lineTo(0.9, 0.12); g.lineTo(0.9, 0.42); g.quadraticCurveTo(0.4, 0.55, 0, 0.42); g.fill(); g.restore(); }
    for (const s of [-1, 1]) path(g, [[s * 0.3, 0.86], [s * 0.34, 1.12], [s * 0.52, 1.16]], '#f5a524', 0.12); o(0, 0, 1, 0.98, '#3b3557'); o(0, 0.36, 0.66, 0.54, '#5a5280'); path(g, [[0, -0.9], [-0.08, -1.22]], '#3b3557', 0.13); path(g, [[0.12, -0.9], [0.24, -1.16]], '#3b3557', 0.12);
    if (i === 1) { g.fillStyle = acc; g.beginPath(); g.ellipse(0, -0.78, 0.68, 0.5, 0, Math.PI, 0); g.fill(); o(-0.25, -0.98, 0.12, 0.1, '#fff'); o(0.24, -1.02, 0.12, 0.1, '#fff'); } else if (i === 3) { g.save(); g.translate(0, -1.02); g.scale(0.4, 0.4); fruitPic(g, 'iga', 1); g.restore(); } else if (i === 7) star(g, 0, -1.02, 0.34, acc, '#b8860b'); else if (i === 6) { g.fillStyle = '#4a9fd0'; g.beginPath(); g.moveTo(-0.56, -0.72); g.lineTo(0.12, -1.55); g.lineTo(0.56, -0.72); g.fill(); path(g, [[-0.58, -0.74], [0.58, -0.74]], '#fff', 0.2); o(0.12, -1.55, 0.14, 0.14, '#fff'); } else { g.fillStyle = acc; g.beginPath(); g.moveTo(0, 0.66); g.lineTo(-0.44, 0.48); g.lineTo(-0.44, 0.88); g.lineTo(0, 0.7); g.lineTo(0.44, 0.88); g.lineTo(0.44, 0.48); g.fill(); o(0, 0.68, 0.1, 0.1, '#fff'); }
    for (const s of [-1, 1]) { if (hurt) { path(g, [[s * 0.38 - 0.14, -0.32], [s * 0.38 + 0.14, -0.08]], '#fff', 0.09); path(g, [[s * 0.38 + 0.14, -0.32], [s * 0.38 - 0.14, -0.08]], '#fff', 0.09); } else { o(s * 0.38, -0.2, 0.25, 0.28, '#fff'); o(s * 0.33, -0.16, 0.12, 0.15, '#1a1628'); path(g, [[s * 0.64, -0.58], [s * 0.18, -0.4]], '#1a1628', 0.11); } }
    const op = B && B.eat > 0 ? 0.2 : 0.05; g.fillStyle = '#d98a14'; g.beginPath(); g.moveTo(-0.24, 0.1); g.lineTo(0.24, 0.1); g.lineTo(0, 0.4 + op); g.fill(); g.fillStyle = '#ffb83a'; g.beginPath(); g.moveTo(-0.28, 0.06); g.quadraticCurveTo(0, -0.12, 0.28, 0.06); g.lineTo(0, 0.36 - op * 0.4); g.fill(); g.restore();
  }
  const WANTC = { red: ['#f2606a', '#b8303f'], green: ['#8ccf4a', '#4f8f2a'] };
  function chara(g, x, y, i, half, o) {
    // y は足もと。頭の上にカゴを持ち上げる
    const s = SKINS[i], by = E.RIM - E.GROUND, step = o.walk ? Math.sin(o.t * 13) : 0, bob = o.walk ? Math.abs(step) * 2.4 : Math.sin(o.t * 2.6) * 0.8, joy = o.joy || 0; g.save(); g.translate(x, y); O(g, 0, 2, 25, 6, 'rgba(30,20,50,.22)');
    for (const q of [-1, 1]) O(g, q * 7.5, -2 - Math.max(0, q * step) * 5, 6.6, 4.4, s[2] === 'chick' || s[2] === 'penguin' ? '#ff9427' : s[4]); g.translate(0, -bob - joy * 5); if (s[2] === 'hedge') { g.fillStyle = s[4]; g.beginPath(); for (let q = 0; q < 36; q++) { const a = q / 36 * TAU, R = q % 2 ? 19 : 25; g.lineTo(Math.cos(a) * R, -21 + Math.sin(a) * R * 0.86); } g.fill(); rr(g, -12, -23, 24, 22, 11, s[3]); O(g, 0, -9, 8, 7, '#fff6e8'); rr(g, -12, -22, 24, 6, 3, s[5]); rr(g, 4, -20, 6, 12, 3, s[5]); } else { rr(g, -12, -22, 24, 21, 10, s[5]); path(g, [[-6, -15], [6, -15]], 'rgba(255,255,255,.55)', 2); }
    const cy = by + 25 + bob; for (const q of [-1, 1]) { path(g, [[q * 11, -17], [q * 23, -30], [q * 21, cy - 4]], s[4], 8.5); path(g, [[q * 11, -17], [q * 23, -30], [q * 21, cy - 4]], s[3], 6); }
    animal(g, 0, -34, 15, [s[2], s[3], s[4]], o.walk ? [o.d > 0 ? 0 : Math.PI] : null);
    // カゴ
    const w = half, c = o.want ? WANTC[o.want] : ['#d99a54', '#8f5a2a'], Y = by + bob; for (const [k, n] of [[0, 0], [1, 1]]) { g.fillStyle = k ? c[0] : c[1]; g.beginPath(); g.moveTo(-w + n * 2, Y); g.lineTo(w - n * 2, Y); g.lineTo(w * 0.74 - n, Y + 23 - n * 2); g.quadraticCurveTo(0, Y + 30 - n * 2, -w * 0.74 + n, Y + 23 - n * 2); g.fill(); }
    for (let q = -3; q <= 3; q++) path(g, [[q * w / 4, Y + 5], [q * w / 5.3, Y + 23]], 'rgba(0,0,0,.14)', 2.4); path(g, [[-w * 0.82, Y + 13], [w * 0.82, Y + 13]], 'rgba(255,255,255,.28)', 3); const fill = Math.min(6, o.fill || 0); O(g, 0, Y, w, 5.4, '#5a3a1c'); for (let q = 0; q < fill; q++) { g.save(); g.translate((q - (fill - 1) / 2) * w * 0.29, Y - 1 + (q % 2) * 1.6); fruitPic(g, o.want || ['red', 'red', 'green', 'red', 'mikan', 'red'][q], 7); g.restore(); } g.beginPath(); g.ellipse(0, Y, w, 5.4, 0, 0, Math.PI); g.strokeStyle = c[1]; g.lineWidth = 4.6; g.stroke(); g.strokeStyle = c[0]; g.lineWidth = 2.6; g.stroke();
    if (o.want) { O(g, 0, Y + 14, 8.5, 8.5, '#fff'); g.save(); g.translate(0, Y + 15); fruitPic(g, o.want, 5.6); g.restore(); } g.restore();
  }
  function bubble(g, x, y, d) { rr(g, x - 19, y - 15, 38, 27, 11, '#fff'); g.beginPath(); g.moveTo(x - 6, y + 10); g.lineTo(x + 6, y + 10); g.lineTo(x, y + 19); g.fill(); arrowPic(g, x, y - 1, 9, d > 0 ? 0 : Math.PI, '#e8574e'); }
  function arrowPic(g, x, y, r, a, c) { g.save(); g.translate(x, y); g.rotate(a); path(g, [[-r, 0], [r, 0]], c, r * 0.42); path(g, [[r * 0.3, -r * 0.7], [r, 0], [r * 0.3, r * 0.7]], c, r * 0.42); g.restore(); }

  // ---------- 毎回の描画 ----------
  let clock = 0, dots = null, shake = 0, wind = 0, dark = null, melts = [], joys = [0, 0];
  function drift(dt) {
    const L = LOOK[st.world]; if (!dots) dots = Array.from({ length: 16 }, () => ({ x: Math.random() * 360, y: 90 + Math.random() * 470, v: 10 + Math.random() * 16, p: Math.random() * 6, s: 0.7 + Math.random() * 0.7 }));
    if (L.deco === 'cloud' && !wind) return; for (const q of dots) { if (!calm) { q.y += q.v * (L.deco === 'spore' || L.deco === 'glow' ? -0.4 : 1) * dt; q.x += (Math.sin(clock + q.p) * 8 + wind * 1.2) * dt; } if (q.y > 566) q.y = 90; if (q.y < 88) q.y = 560; q.x = (q.x + 720) % 360; const c = L.deco; if (c === 'petal') O(ctx, q.x, q.y, 3.4 * q.s, 2 * q.s, 'rgba(255,190,214,.9)', clock + q.p); else if (c === 'maple') O(ctx, q.x, q.y, 4.4 * q.s, 2.4 * q.s, q.p > 3 ? 'rgba(232,96,44,.85)' : 'rgba(247,176,58,.9)', clock + q.p); else if (c === 'snow') O(ctx, q.x, q.y, 2.4 * q.s, 2.4 * q.s, 'rgba(255,255,255,.95)'); else if (c === 'glow') O(ctx, q.x, q.y, 2 * q.s, 2 * q.s, `rgba(240,255,140,${0.45 + 0.4 * Math.sin(clock * 2 + q.p)})`); else if (c === 'spore') O(ctx, q.x, q.y, 2 * q.s, 2 * q.s, 'rgba(255,255,240,.7)'); if (Math.abs(wind) > 20) path(ctx, [[q.x, q.y], [q.x - Math.sign(wind) * 26 * q.s, q.y]], 'rgba(255,255,255,.65)', 2); }
  }
  function drawItem(p) { const k = p.k, s = stamp('i' + k, 46, 46, (g) => fruitPic(g, k, k === 'gold' ? 13.5 : 12.5)), hang = p.hang > 0, grow = hang ? Math.min(1, (1.15 - p.hang) * 3 + 0.25) : 1; ctx.save(); ctx.translate(p.x, p.y); if (hang) { ctx.translate(0, -10); ctx.rotate(p.hang < 0.6 && !calm ? Math.sin(clock * 26) * 0.2 : Math.sin(clock * 3 + p.id) * 0.06); ctx.translate(0, 10); ctx.scale(grow, grow); } else ctx.rotate(E.HELP[k] ? 0 : p.a * 0.8); if (k === 'gold') { ctx.globalAlpha = 0.35 + 0.15 * Math.sin(clock * 5); O(ctx, 0, 0, 21, 21, '#fff3a0'); ctx.globalAlpha = 1; } if (p.still > 2.8) ctx.globalAlpha = Math.max(0.15, 1 - (p.still - 2.8) / 1.3); put(s, 0, 0); ctx.restore(); }
  function render(dt) {
    background(); const k = dpr * Z, qx = shake > 0 && !calm ? Math.sin(clock * 70) * shake * 7 : 0; ctx.setTransform(k, 0, 0, k, (OX + qx * Z) * dpr, OY * dpr); wind = E.windAt(st, st.t); drift(dt); const B = st.boss;
    for (const o of st.objs) { if (o.t === 'kumo') put(stamp('web', 84, 84, (g) => web(g, 0, 0, o.r)), o.x, o.y); else if (o.t === 'ana') put(stamp('ana', 66, 66, (g) => ana(g, 0, 0, o.r)), o.x, o.y); else if (o.t === 'itab') plank(ctx, E.segsAt(o, st.t)[0]); else if (o.t === 'fusha') mill(ctx, E.segsAt(o, st.t), o.x, o.y); else if (o.t === 'kinoko') { o.hit = Math.max(0, (o.hit || 0) - dt * 4); kinoko(ctx, o.x, o.y, o.r, o.hit); } }
    // 線。次に消える線は、うすくして点線をつける
    for (let i = melts.length - 1; i >= 0; i--) { const m = melts[i]; m.t += dt * 3.2; if (m.t >= 1) { melts.splice(i, 1); continue; } ctx.save(); ctx.translate(0, m.t * m.t * 26); drawLine(ctx, m.s, save.pen, 1 - m.t); ctx.restore(); }
    const full = st.lines.length >= E.maxLines(st); st.lines.forEach((l, i) => { const q = l.t < 0.14 && !calm ? 0.6 + l.t / 0.14 * 0.4 : 1, a = st.sp.gims.includes('yuki') && l.t > 4 ? 0.45 + 0.4 * Math.abs(Math.cos(l.t * 5)) : 1, s = l.s, mx = (s[0] + s[2]) / 2, my = (s[1] + s[3]) / 2; drawLine(ctx, q < 1 ? [mx + (s[0] - mx) * q, my + (s[1] - my) * q, mx + (s[2] - mx) * q, my + (s[3] - my) * q] : s, save.pen, (full && i === 0 ? 0.55 : 1) * a); if (full && i === 0) { ctx.setLineDash([5, 7]); path(ctx, [[s[0], s[1]], [s[2], s[3]]], '#fff', 2); ctx.setLineDash([]); } if (B && B.warn > 0 && i === 0) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 18); path(ctx, [[mx - 12, my - 12], [mx + 12, my + 12]], '#ff3f55', 5); path(ctx, [[mx + 12, my - 12], [mx - 12, my + 12]], '#ff3f55', 5); ctx.globalAlpha = 1; } });
    if (B) { bossPic(ctx, B.x, B.y, B.r, st.world, B, clock); if (B.warn > 0) label(ctx, '線をねらっています', B.x < 180 ? Math.max(82, B.x) : Math.min(278, B.x), B.y - 54, 13, '#ffd23f'); }
    st.chars.forEach((c, i) => { joys[i] = Math.max(0, joys[i] - dt * 3.5); chara(ctx, c.x, E.GROUND, save.skin === 0 && i ? 1 : i ? 0 : save.skin, E.half(st), { t: clock, walk: c.walk, d: c.dir, want: c.want, joy: Math.sin(joys[i] * Math.PI), fill: Math.ceil(st.mode === 'endless' ? (st.catches % E.RUN_UP) / 2.5 : st.catches / 3) }); if (c.warn > 0) bubble(ctx, E.clamp(c.x + 47, 24, 336), E.GROUND - 52, c.dir); });
    for (const p of st.items) drawItem(p); if (st.crow) crowPic(ctx, st.crow.x, st.crow.y, st.crow.d, clock, st.crow.has);
    if (st.sp.gims.includes('yoru')) night(); if (drag && drag.s) { const s = drag.s, ok = Math.hypot(s[2] - s[0], s[3] - s[1]) >= 24; drawLine(ctx, s, save.pen, ok ? 0.72 : 0.35); for (const [a, b] of [[0, 1], [2, 3]]) { O(ctx, s[a], s[b], 7, 7, '#fff'); O(ctx, s[a], s[b], 4, 4, '#e8574e'); } }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.max); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 6); rr(ctx, -3.4, -2.6, 6.8, 5.2, 1.6, p.c); ctx.restore(); } ctx.globalAlpha = 1; front();
  }
  function night() {
    const q = 4; if (!dark) { dark = document.createElement('canvas'); } const w = Math.ceil(W / q), h = Math.ceil(H / q); if (dark.width !== w || dark.height !== h) { dark.width = w; dark.height = h; } const g = dark.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(10,12,44,.86)'; g.fillRect(0, 0, w, h); g.setTransform(Z / q, 0, 0, Z / q, OX / q, OY / q); g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => { const a = g.createRadialGradient(x, y, r * 0.3, x, y, r); a.addColorStop(0, 'rgba(0,0,0,1)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }; for (const p of st.items) hole(p.x, p.y, p.k === 'gold' ? 78 : 54); for (const l of st.lines) hole((l.s[0] + l.s[2]) / 2, (l.s[1] + l.s[3]) / 2, 96); for (const c of st.chars) hole(c.x, E.RIM + 32, 92); if (drag && drag.s) hole(drag.s[2], drag.s[3], 60);
    ctx.drawImage(dark, -OX / Z, -OY / Z, w * q / Z, h * q / Z);
  }
  // 手前の文字など
  function front() {
    if (st.boss) { const w = 230, x = 65, n = st.boss.max; rr(ctx, x - 4, 14, w + 8, 34, 13, '#3a2348'); label(ctx, E.WORLDS[st.world][3] + '　いがぐりをぶつけよう', 180, 23, 12, '#fff', null); for (let i = 0; i < n; i++) rr(ctx, x + 4 + i * (w - 8) / n + 1.5, 33, (w - 8) / n - 3, 10, 4, i < st.boss.hp ? '#ff5a6e' : '#6a5a8a'); }
    let ty = 122; const bar = (k, v) => { put(stamp('i' + k, 46, 46, (g) => fruitPic(g, k, 12.5)), 20, ty); rr(ctx, 37, ty - 4, 56, 8, 4, 'rgba(40,20,60,.5)'); rr(ctx, 37, ty - 4, 56 * Math.min(1, v), 8, 4, '#ffd23f'); ty += 30; }; if (st.big > 0) bar('big', st.big / 12); if (st.fever > 0) bar('rain', st.fever / 4.5); if (st.guard > 0) { rr(ctx, 6, ty - 13, 74, 25, 12, 'rgba(40,20,60,.55)'); label(ctx, '虫よけ ' + st.guard, 43, ty, 13, '#d5f5a0', null); }
    const mul = Math.min(3, 1 + Math.floor(st.chain / 8)) * (st.last ? 2 : 1); if (live(st) && (st.chain >= 3 || mul > 1)) label(ctx, (st.chain >= 3 ? st.chain + 'れんぞく　' : '') + (mul > 1 ? '点数' + mul + 'ばい' : ''), 180, 108, 15, st.last ? '#ff9f6a' : '#ffe14a');
    const ws = E.windSoon(st); if (ws && live(st)) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 9); for (const q of [-46, 0, 46]) arrowPic(ctx, 180 + q, 150, 15, ws > 0 ? 0 : Math.PI, '#fff'); ctx.globalAlpha = 1; label(ctx, '風がふきます', 180, 178, 14); }
    for (const p of pops) { const q = p.t / 1; ctx.globalAlpha = Math.min(1, 2.4 - q * 2.4); label(ctx, p.s, E.clamp(p.x, 24 + p.s.length * p.k * 6.5, 336 - p.s.length * p.k * 6.5), p.y - q * 34, 16 * p.k * (calm ? 1 : Math.min(1, 0.6 + p.t * 5)), p.c || '#fff'); } ctx.globalAlpha = 1;
    if (canPlay() && st.first && !st.lines.length && st.t < 15 && !(drag && drag.s)) { const t = calm ? 0.7 : (clock * 0.55) % 1.25, q = Math.min(1, t), c = st.chars[0].x, a = [c > 180 ? 90 : 270, 270], b = [c > 180 ? 205 : 155, 335]; ctx.setLineDash([7, 8]); path(ctx, [a, [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]], '#fff', 5); ctx.setLineDash([]); const X = a[0] + (b[0] - a[0]) * q, Y = a[1] + (b[1] - a[1]) * q; O(ctx, X, Y, 15, 15, '#3a2348'); O(ctx, X, Y, 12, 12, '#fff'); label(ctx, 'なぞると、線が引けます', 180, 400, 18); label(ctx, 'りんごをカゴまで転がしましょう', 180, 426, 15); }
    if (paused && canPlay()) { ctx.fillStyle = 'rgba(30,20,60,.5)'; ctx.fillRect(-OX / Z, -OY / Z, W / Z, H / Z); label(ctx, 'とまっています', 180, 270, 26); label(ctx, 'さわると、つづきから動きます', 180, 304, 16); }
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); };
    const up = Math.pow(2, Math.min(12, n || 0) / 12);
    if (kind === 'catch') { tone(523 * up, 660 * up, 0.12, 0, 'triangle', 0.15); tone(784 * up, 790 * up, 0.12, 0.05, 'sine', 0.09); } else if (kind === 'gold') [0, 0.07, 0.14, 0.21].forEach((a, i) => tone(784 * [1, 1.26, 1.5, 2][i], 790 * [1, 1.26, 1.5, 2][i], 0.18, a, 'triangle', 0.13));
    else if (kind === 'line') tone(300, 520, 0.09, 0, 'triangle', 0.09); else if (kind === 'tap') tone(210 + (n || 0) * 0.4, 130, 0.06, 0, 'triangle', Math.min(0.08, 0.02 + (n || 0) * 0.0003)); else if (kind === 'kinoko') tone(260, 620, 0.16, 0, 'sine', 0.12); else if (kind === 'bad') { tone(210, 90, 0.28, 0, 'sawtooth', 0.09); tone(160, 70, 0.28, 0.06, 'square', 0.05); } else if (kind === 'miss') tone(150, 70, 0.1, 0, 'sine', 0.08);
    else if (kind === 'tool') { tone(620, 940, 0.12, 0, 'triangle', 0.13); tone(940, 1240, 0.12, 0.08, 'triangle', 0.1); } else if (kind === 'warp') tone(700, 240, 0.2, 0, 'sine', 0.1); else if (kind === 'crow') { tone(520, 380, 0.13, 0, 'sawtooth', 0.05); tone(500, 360, 0.16, 0.18, 'sawtooth', 0.05); } else if (kind === 'hit') { tone(140, 40, 0.35, 0, 'sawtooth', 0.12); tone(700, 1300, 0.18, 0.05, 'triangle', 0.1); }
    else if (kind === 'wind') tone(320, 180, 0.6, 0, 'sine', 0.05); else if (kind === 'tick') tone(880, 880, 0.07, 0, 'square', 0.04); else if (kind === 'fever') [0, 0.08, 0.16, 0.24, 0.32].forEach((a, i) => tone(523 * [1, 1.26, 1.5, 1.68, 2][i], 530 * [1, 1.26, 1.5, 1.68, 2][i], 0.16, a, 'triangle', 0.12)); else if (kind === 'over') [0, 0.14, 0.28].forEach((a, i) => tone(392 / (1 + i * 0.25), 350 / (1 + i * 0.25), 0.2, a, 'triangle', 0.14)); else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 横になぞったとき、ブラウザの「前のページに戻る」が動かないようにする ----------
  // 1. 遊んでいる間は、指をふれた時のブラウザの動きを止める（iPhone の、画面の端からなぞって戻る操作）
  document.addEventListener('touchstart', (e) => { if (canPlay() && e.cancelable && !e.target.closest('button,a')) e.preventDefault(); }, { passive: false });
  // 2. それでも戻ったとき（Android の戻る操作など）は、1回目はページを出ずに、ゲームを止めるだけにする。続けてもう1回で、ほんとうに戻る
  let held = !!(history.state && history.state.ringo);
  function holdBack() { if (held) return; try { history.pushState({ ringo: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (canPlay()) { drag = null; paused = true; persist(); } else if (!sheet.hidden) history.back(); });

  // ---------- 操作：なぞって線を引く。線を軽くさわると消せる ----------
  const PACES = [['ゆっくり', 0.78], ['ふつう', 1], ['はやい', 1.25]];
  let drag = null, idle = 0, paused = false, pops = [], parts = [], went = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - OX) / Z, (e.clientY - r.top - OY) / Z]; };
  function press(e) { if (!canPlay() || drag) return; holdBack(); idle = 0; went = true; if (paused) { paused = false; return; } const [x, y] = at(e); drag = { id: e.pointerId, x, y, s: null }; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } }
  // 画面の外がわの細いふちから引き始めても、線が引ける
  document.addEventListener('pointerdown', (e) => { const b = cv.getBoundingClientRect(); if (e.target === cv || (e.clientY > b.top && e.clientY < b.bottom && !e.target.closest('button,a'))) press(e); });
  cv.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; idle = 0; const [x, y] = at(e); if (drag.s || Math.hypot(x - drag.x, y - drag.y) > 9) drag.s = E.fitLine(st, drag.x, drag.y, x, y); });
  cv.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (!canPlay()) return; if (!d.s) { const l = E.rubLine(st, d.x, d.y); if (l) { melts.push({ s: l.s, t: 0 }); snd('miss'); } return; }
    const r = E.addLine(st, d.s); if (r) { if (r.old) melts.push({ s: r.old.s, t: 0 }); save.stats.lines++; snd('line'); hud(); }
  });
  cv.addEventListener('pointercancel', (e) => { if (drag && drag.id === e.pointerId) drag = null; });

  const say = (s, x, y, k, c) => { for (const q of pops) if (q.t < 0.35 && Math.abs(q.x - x) < 60 && Math.abs(q.y - y) < 60) y = Math.min(y, q.y - 20); pops.push({ s, x, y, k: k || 1, c, t: 0 }); if (pops.length > 9) pops.shift(); };
  function chips(x, y, n, col) { for (let i = 0; i < (calm ? 3 : n); i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, t: 0, max: 0.4 + Math.random() * 0.35, c: Array.isArray(col) ? col[i % col.length] : col, r: Math.random() * 6 }); } if (parts.length > 130) parts.splice(0, parts.length - 130); }
  const JUICE = { red: '#f2414f', green: '#97d64b', mikan: '#ff9c2f', momo: '#ffb3bd', gold: '#ffcf33', mushi: '#b5cf3a', iga: '#a8803a' };
  const HELPS = { big: 'カゴが大きくなった！', clock: '時間がのびた！', rain: '実の雨だ！' };
  let tapT = 0;
  function onEvents(ev) {
    for (const e of ev) {
      if (e.t === 'catch') { joys[e.c] = 1; { const q = openN(); save.stats.catches++; if (openN() > q) toast('新しい場所へ行けるようになりました'); } save.stats.chain = Math.max(save.stats.chain, st.chain); chips(e.x, e.y, e.k === 'gold' ? 18 : 7, [JUICE[e.k], '#fff']); if (e.k === 'gold') { save.stats.gold++; snd('gold'); } else snd('catch', st.chain); say('+' + e.n, e.x, e.y - 16, e.k === 'gold' ? 1.4 : 1.1, e.k === 'gold' ? '#ffe14a' : '#fff'); hud(); }
      else if (e.t === 'bad') { save.stats.bads++; snd('bad'); shake = 0.5; chips(e.x, e.y, 14, [JUICE[e.k], '#5a3a20']); say(e.s, e.x, e.y - 16, 1.4, '#ff8f9a'); if (navigator.vibrate) try { navigator.vibrate(50); } catch (q) { /* なくてもよい */ } hud(); }
      else if (e.t === 'wrong') { snd('miss'); say('色ちがい', e.x, e.y - 16, 1.1, '#d5dcf0'); hud(); } else if (e.t === 'guard') { snd('tool'); say('虫よけで守った！', e.x, e.y - 16, 1.1, '#d5f5a0'); }
      else if (e.t === 'help') { joys[e.c] = 1; snd('tool'); chips(e.x, e.y, 14, ['#fff', '#8fe0ff']); say(HELPS[e.k], e.x, e.y - 18, 1.15, '#aef0ff'); hud(); } else if (e.t === 'fever') { snd('fever'); if (!ev.some((q) => q.t === 'beat')) toast('実の雨がふってきた！'); }
      else if (e.t === 'miss') { chips(e.x, e.y - 4, 5, JUICE[e.k] || '#fff'); if (!E.BAD[e.k]) snd('miss'); } 
      else if (e.t === 'tap') { if (clock - tapT > 0.07) { tapT = clock; snd('tap', e.v); } } else if (e.t === 'kinoko') { if (e.o) e.o.hit = 1; snd('kinoko'); } else if (e.t === 'ana') { snd('warp'); chips(e.x, e.y, 6, '#8a6fc0'); } else if (e.t === 'kumo') snd('miss'); else if (e.t === 'melt' || e.t === 'cutline') { melts.push({ s: e.l.s, t: 0 }); if (e.t === 'cutline') { snd('bad'); say('線をこわされた！', (e.l.s[0] + e.l.s[2]) / 2, (e.l.s[1] + e.l.s[3]) / 2, 1.1, '#ffc0c8'); chips((e.l.s[0] + e.l.s[2]) / 2, (e.l.s[1] + e.l.s[3]) / 2, 12, PENS[save.pen][3]); } }
      else if (e.t === 'crow') snd('crow'); else if (e.t === 'steal') { snd('crow'); say('とられた！', e.x, e.y - 20, 1.1, '#ffc0c8'); } else if (e.t === 'shoo') { snd('kinoko'); say('おいはらった！', e.x, e.y - 20, 1.2, '#aef0ff'); chips(e.x, e.y, 10, '#35304e'); } else if (e.t === 'eat') { snd('miss'); chips(e.x, e.y, 6, JUICE[e.k] || '#fff'); say('もぐもぐ', e.x, e.y - 24, 1, '#ffe9b0'); } else if (e.t === 'hit') { snd('hit'); shake = 0.7; chips(e.x, e.y, 26, ['#35304e', '#ffd23f', '#fff']); say('こうげき！', e.x, e.y - 26, 1.7, '#ffe14a'); hud(); }
      else if (e.t === 'beat') { snd('win'); shake = 0.8; save.stats.boss++; chips(e.x, e.y, 40, ['#35304e', '#ffd23f', '#fff', '#ff5d6e']); say('+' + e.n, e.x, e.y, 2, '#ffe14a'); toast('おいはらった！　実の雨だ！'); hud(); }
      else if (e.t === 'part') part(e); else if (e.t === 'last') { snd('fever'); toast('ラストスパート！　点数2ばい'); } else if (e.t === 'level') levelUp(); else if (e.t === 'over') fail();
    }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), saveT = 0, tick = 0, blew = 0;
  function update(dt) {
    clock += dt; shake = Math.max(0, shake - dt * 1.8); for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1) pops.splice(i, 1); for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (!canPlay() || document.hidden || paused) return; if ((idle += dt) > 25 && !drag) { paused = true; persist(); return; }
    onEvents(E.step(st, dt * PACES[save.pace][1])); const w = E.windSoon(st); if (w && !blew) snd('wind'); blew = w; if ((saveT += dt) > 5) { saveT = 0; persist(); } if ((tick += dt) > 0.2) { tick = 0; hud(); }
  }
  // 描き直す回数：遊んでいる間は1秒に約60回、メニューの間は約10回。止まっているときは1秒に1回（スマホの電池と発熱をおさえる）
  let sinceDraw = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (st && W) { update(dt); sinceDraw += dt; const gap = busy || parts.length || pops.length ? 10 : !sheet.hidden ? 95 : paused ? 1000 : 10; if (now - drawnAt >= gap) { render(Math.min(0.1, sinceDraw)); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP'), sum = (a) => a.reduce((x, y) => x + y, 0);
  let hudKey = '', tickS = 0;
  function hud() {
    const T = st.mode === 'time', left = Math.ceil(st.left);
    if (left <= 10 && left !== tickS && canPlay()) { tickS = left; snd('tick'); } const key = [st.score, left, st.chain, st.lv, st.catches].join(); if (key === hudKey) return; hudKey = key;
    $('lvLabel').textContent = T ? 'れんぞく' : 'レベル'; $('lv').textContent = T ? st.chain : st.lv; $('goalL').textContent = '点数'; $('goal').textContent = fmtN(st.score); $('time').textContent = left + '秒'; $('time').classList.toggle('hot', left <= 10);
    $('bar').style.width = Math.min(100, T ? left / E.TIME * 100 : (st.catches % E.RUN_UP) / E.RUN_UP * 100) + '%';
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { if (!busy) { persist(); showMenu(false); } });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0, newE = () => E.newEndless(seed()), newT = (p) => { save.place = p; return E.newTime(p, seed(), openN(), !save.stats.plays); };
  const again = () => begin(st.mode === 'time' ? newT(st.place) : newE());

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, f) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); f(g); return c; }
  function gimPic(g, w, k) {
    const i = Math.max(0, E.WORLDS.findIndex((q) => q[1].includes(k))), L = LOOK[i], c = w / 2; rr(g, 1, 1, w - 2, w - 2, w * 0.2); g.save(); g.clip(); const q = g.createLinearGradient(0, 0, 0, w); q.addColorStop(0, L.sky[0]); q.addColorStop(1, L.sky[1]); g.fillStyle = q; g.fillRect(0, 0, w, w); O(g, c, w * 1.12, w * 0.8, w * 0.32, L.near); g.translate(c, c); const z = w / 74; g.scale(z, z);
    if (k === 'mushi' || k === 'iga') fruitPic(g, k, 21); else if (k === 'kinoko') kinoko(g, 0, -2, 23, 0); else if (k === 'itab') { plank(g, [-22, -4, 22, 6]); arrowPic(g, -20, 22, 7, Math.PI, '#fff'); arrowPic(g, 20, 22, 7, 0, '#fff'); } else if (k === 'kaze') for (const [x, y] of [[-8, -16], [8, 0], [-8, 16]]) arrowPic(g, x, y, 15, 0, '#fff'); else if (k === 'karasu') crowPic(g, 0, -6, 1, 0.1, 'red', 0.95); else if (k === 'kumo') { web(g, 0, 0, 24); g.save(); g.translate(5, 4); fruitPic(g, 'red', 10); g.restore(); } else if (k === 'ana') ana(g, 0, 0, 20); else if (k === 'fusha') mill(g, [[-20, -14, 20, 14], [-14, 20, 14, -20]], 0, 0); else if (k === 'futari') for (const [x, a] of [[-17, 'red'], [17, 'green']]) { rr(g, x - 14, 2, 28, 18, 6, WANTC[a][1]); rr(g, x - 13, 2, 26, 15, 6, WANTC[a][0]); g.save(); g.translate(x, -12); fruitPic(g, a, 9); g.restore(); } else if (k === 'yuki') { drawLine(g, [-22, 10, 22, -4], 0, 0.5); for (const [x, y] of [[-20, -18], [4, -22], [22, -20], [-6, 24], [18, 20]]) O(g, x, y, 3.4, 3.4, '#fff'); } else { O(g, 0, 0, 25, 25, 'rgba(255,248,190,.35)'); O(g, 14, -18, 9, 9, '#fff4c0'); fruitPic(g, 'red', 13); }
    g.restore();
  }
  function worldPic(g, w, h, i, lock) { if (i !== i) { for (let k = 0; k < 3; k++) { g.save(); g.beginPath(); g.rect(w / 3 * k, 0, w / 3 + 0.5, h); g.clip(); worldPic(g, w, h, [0, 3, 6][k], lock); g.restore(); } return; } rr(g, 0, 0, w, h, 12); g.save(); g.clip(); const z = w / 360; g.save(); g.scale(z, z); g.translate(0, -8); scenery(g, LOOK[i], 0, 360, 0, i); g.restore(); g.save(); g.translate(0, h - 600 * z); g.scale(z, z); g.beginPath(); g.rect(0, 600 - h / z * 0.62, 360, 400); g.clip(); scenery(g, LOOK[i], 0, 360, 0, i); g.restore(); for (const [x, y, k] of [[0.3, 0.36, 'red'], [0.68, 0.44, 'gold']]) { g.save(); g.translate(w * x, h * y); fruitPic(g, k, h * 0.09); g.restore(); } if (lock) { g.fillStyle = 'rgba(214,214,228,.86)'; g.fillRect(0, 0, w, h); } g.restore(); }
  const charPic = (g, w, i) => { const z = w / 92; g.scale(z, z); chara(g, 46, 88, i, 34, { t: 0, fill: 4 }); };
  function dialog(html, actions) {
    drag = null; card.innerHTML = html; acts = actions; sheet.hidden = false; idle = 0; paused = false; const each = (k, f) => card.querySelectorAll(`[data-${k}]`).forEach((q) => q.replaceWith(f(...q.dataset[k].split(':'))));
    each('ani', (i, w) => mini(+w, +w, (g) => charPic(g, +w, +i))); each('pen', (i, w) => mini(+w, 30, (g) => drawLine(g, [10, 20, +w - 10, 10], +i))); each('fruit', (k, w) => mini(+w, +w, (g) => { g.translate(w / 2, w / 2 + 1); fruitPic(g, k, w * 0.36); })); each('gim', (k, w) => mini(+w, +w, (g) => gimPic(g, +w, k))); each('boss', (i, w) => mini(+w, +w, (g) => bossPic(g, w / 2, w * 0.56, w * 0.27, +i, null, 0))); each('world', (i, w, h, l) => mini(+w, +h, (g) => worldPic(g, +w, +h, +i, +l)));
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hudKey = ''; hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const coinHtml = () => `<p class="coin">コイン <b>${fmtN(save.coin)}</b></p>`;
  const starSum = () => sum(Object.keys(save.best).map((p) => E.starsOf(+p, save.best[p]))), stars3 = (n) => [1, 2, 3].map((q) => `<i class="${q <= n ? 'on' : ''}">★</i>`).join('');

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, tg = cur === 'time' ? (live(st) ? st : null) : save.games.time, pl = tg ? tg.place : save.place, on = tg && tg.t > 0, can = SKINS.some((s, i) => !save.have[i] && s[1] <= save.coin) || PENS.some((s, i) => !save.haveL[i] && s[1] <= save.coin), eg = cur === 'endless' ? live(st) && st.t > 0 : save.games.endless;
    dialog(`
      <div class="art"><span data-fruit="green:40"></span><span data-ani="${save.skin}:104"></span><span data-fruit="gold:40"></span></div>
      <h2>りんごころりん</h2>
      <p class="sub">線を引いて、実をカゴまで転がそう</p>
      <div class="btns">
        <button type="button" class="${cur === 'time' ? 'main' : ''}" data-a="time">${on ? 'つづきから' : `${E.TIME}秒であそぶ`}<small>${placeName(pl)}${on ? `・のこり${Math.ceil(tg.left)}秒` : save.best[pl] ? '・さいこう ' + fmtN(save.best[pl]) + '点' : ''}</small></button>
        ${on ? '<div class="row two"><button type="button" data-a="retime">はじめから</button><button type="button" data-a="places">場所をえらぶ</button></div>' : `<button type="button" data-a="places">場所をえらぶ<small>${openN()}か所へ行けます・星 ${starSum()}</small></button>`}
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">とまらない収穫祭${eg ? '　つづきから' : ''}<small>${save.endless.plays ? 'さいこう ' + fmtN(save.endless.best) + '点' : '集めるほど時間がのびます'}</small></button>
        ${eg ? '<button type="button" data-a="rerun">収穫祭をはじめから</button>' : ''}
        <div class="row"><button type="button" data-a="skins">きせかえ${can ? '<small>買えます</small>' : ''}</button><button type="button" data-a="gims">しかけ</button><button type="button" data-a="help">あそびかた</button></div>
        <p class="pace" id="paceL">実の落ちる速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        ${accountBtn()}
      </div>`,
    { time: () => switchMode('time'), retime: () => { shut(); persist(); begin(newT(pl)); }, rerun: askRerun, endless: () => switchMode('endless'), pace: (b) => { save.pace = +b.dataset.n; persist(); const y = card.scrollTop; showMenu(menuFirst); card.scrollTop = y; }, places: showPlaces, skins: showSkins, gims: showGims, help: showHelp, account: () => accountAct() });
  }
  // 収穫祭は長く続くので、やめる前に1度たしかめる。そこまでの点数とコインは残す
  function askRerun() {
    const g = st.mode === 'endless' ? st : E.unpack(save.games.endless);
    dialog(`<h2>はじめからに<br>しますか？</h2><p class="sub">いまの収穫祭は、ここで終わりになります。<br>点数 ${fmtN(g.score)}点とコイン ${g.coin}まいは残ります。</p><div class="btns"><button type="button" class="main" data-a="yes">はじめから</button><button type="button" data-a="back">やめておく</button></div>`,
      { back: () => showMenu(menuFirst), yes: () => { save.endless.best = Math.max(save.endless.best, g.score); save.endless.lv = Math.max(save.endless.lv, g.lv); save.endless.count = Math.max(save.endless.count, g.catches); save.endless.plays++; save.coin += g.coin; persist(); shut(); begin(newE()); cloudNow(); } });
  }
  function switchMode(m) { if (st.mode === m && live(st)) { if (!intro()) close(); return; } persist(); const g = save.games[m]; shut(); begin(g ? E.unpack(g) : m === 'endless' ? newE() : newT(save.place)); }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>なぞると、線が引けます</b>。木から落ちてくる実が線の上を転がるので、カゴまで運びましょう。</li>
        <li>途中でやり直したいときは、メニューの<b>「はじめから」</b>を押してください。</li>
        <li>時間は<b>${E.TIME}秒</b>です。たくさん集めて、点数をのばしましょう。途中で2回、しかけや天気が変わります。</li>
        <li>線は<b>3本まで</b>です。新しく引くと、いちばん古い線（うすい線）が消えます。</li>
        <li>線は、なぞった長さだけ引けます。短い線も、画面のはばの半分をこえる長い線も引けます。</li>
        <li>線を<b>軽くさわる</b>と、その線だけ消せます。</li>
        <li>キャラクターは、ときどき歩きます。歩く前に、向きの矢印が出ます。</li>
        <li><b>毛虫といがぐり</b>がカゴに入ると<b>50点の減点</b>です。線でよそへ流しましょう。</li>
        <li>ハズレを入れずに続けると、点数が3ばいまでふえます。8こごとに<b>実の雨</b>もふります。</li>
        <li>さいごの${E.LAST}秒は<b>点数2ばい</b>です。</li>
      </ul>
      <h3>落ちてくるもの</h3>
      <div class="menu">${[['red', '実', '10点'], ['gold', '金りんご', '50点'], ['mushi', '毛虫', '減点'], ['iga', 'いがぐり', '減点'], ['big', '大きなカゴ', '12秒'], ['clock', '時計', '時間がのびる'], ['rain', '実の雨', 'たくさんふる']].map(([k, a, b]) => `<div><span data-fruit="${k}:44"></span><b>${a}</b>${b}</div>`).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showGims() { dialog(`<h2>しかけ図鑑</h2><div class="gims">${E.GIMMICKS.map(([k, n, d]) => (save.told[k] ? `<div><span data-gim="${k}:64"></span><p><b>${n}</b>${d}</p></div>` : `<div class="locked"><span class="q">？</span><p><b>？</b>先の場所で出てきます</p></div>`)).join('')}</div>
      <h3>きろく</h3><table><tr><td>遊んだ回数</td><td>${fmtN(save.stats.plays)}回</td></tr><tr><td>キャッチした実</td><td>${fmtN(save.stats.catches)}こ</td></tr><tr><td>金りんご</td><td>${fmtN(save.stats.gold)}こ</td></tr><tr><td>いちばん長い、れんぞく</td><td>${save.stats.chain}こ</td></tr><tr><td>引いた線</td><td>${fmtN(save.stats.lines)}本</td></tr><tr><td>おいはらった、カラスのおやぶん</td><td>${fmtN(save.stats.boss)}回</td></tr><tr><td>収穫祭 さいこう</td><td>${fmtN(save.endless.best)}点</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) }); }
  function showSkins() {
    const grid = (A, have, cur, kind, pic) => `<div class="menu">${A.map((k, i) => `<button type="button" data-a="${kind}" data-i="${i}" class="pickb ${cur === i ? 'cur' : ''}" aria-pressed="${cur === i}" ${!have[i] && save.coin < k[1] ? 'disabled' : ''}>${pic(i)}<b>${k[0]}</b><small>${cur === i ? '使っています' : have[i] ? 'もっています' : fmtN(k[1]) + 'コイン'}</small></button>`).join('')}</div>`, redo = () => { persist(); const y = card.scrollTop; showSkins(); card.scrollTop = y; };
    const act = (A, have, cur) => (b) => { const i = +b.dataset.i; if (!save[have][i]) { if (save.coin < A[i][1]) return; save.coin -= A[i][1]; save[have][i] = 1; snd('gold'); } else snd('tool'); save[cur] = i; redo(); };
    dialog(`<h2>きせかえ</h2>${coinHtml()}<h3>キャラクター</h3>${grid(SKINS, save.have, save.skin, 'char', (i) => `<span data-ani="${i}:66"></span>`)}<h3>線</h3>${grid(PENS, save.haveL, save.pen, 'pen', (i) => `<span data-pen="${i}:86"></span>`)}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst), char: act(SKINS, 'have', 'skin'), pen: act(PENS, 'haveL', 'pen') });
  }
  function showPlaces() {
    const one = (p) => { const ok = isOpen(p), b = save.best[p] || 0; return `<button type="button" data-a="go" data-p="${p}" class="${p === save.place ? 'cur' : ''}" ${ok ? '' : 'disabled'}><span data-world="${p === E.TOUR ? 'tour' : p}:116:76:${ok ? 0 : 1}"></span><b>${placeName(p)}</b><small>${ok ? `<span class="st3">${stars3(b ? E.starsOf(p, b) : 0)}</span><br>${b ? 'さいこう ' + fmtN(b) + '点' : 'まだ遊んでいません'}` : `あと${fmtN(needOf(p))}こ集めると<br>行けます`}</small></button>`; };
    dialog(`<h2>場所をえらぶ</h2><p class="sub">実の落ち方やしかけは、遊ぶたびに変わります。<br>これまでに集めた実 ${fmtN(save.stats.catches)}こ</p><div class="worlds">${E.WORLDS.map((_, i) => one(i)).join('')}${one(E.TOUR)}</div><p class="sub">おまかせツアーは、途中で2回場所が変わります</p><div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
      { back: () => showMenu(menuFirst), go: (b) => { const p = +b.dataset.p; shut(); persist(); begin(newT(p)); } });
  }
  // はじめての遊び方・はじめて出るしかけは、始める前に1つずつ紹介する
  function intro() {
    const sp = st.sp, kk = st.boss ? 'k_boss' : 'k_' + sp.kind, ok = (key) => ({ ok: () => { save.told[key] = 1; persist(); if (!intro()) { close(); if (st.t < 1) toast(startText()); } } }), btn = '<div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>';
    if (!save.told[kk]) {
      const M = { k_time: [E.TIME + '秒でたくさん<br>集めよう', '画面をなぞると線が引けます。落ちてくる実を転がして、<b>カゴに入れましょう</b>。線は3本までで、新しく引くと古い線が消えます。', 'red'], k_boss: [E.WORLDS[sp.world][3], '実を食べる、カラスのおやぶんです。<b>いがぐりを線で転がして</b>ぶつけると、おいはらえます。ときどき線をこわしに来ます。', ''], k_run: ['とまらない収穫祭', `実をカゴに入れると、<b>時間が少しのびます</b>。${E.RUN_UP}こ集めるごとに、おまもりを1つ選べます。`, 'gold'] }[kk];
      dialog(`<p><span class="new">${kk === 'k_boss' ? 'あらわれました' : 'あそびかた'}</span></p><div class="art">${kk === 'k_boss' ? `<span data-boss="${sp.world}:130"></span>` : `<span data-fruit="${M[2]}:84"></span>`}</div><h2>${M[0]}</h2><p>${M[1]}</p>${btn}`, ok(kk)); return true; }
    const k = sp.gims.find((g) => !save.told[g]); if (!k) return false; const g = E.GIMMICKS[E.GI[k]]; dialog(`<p><span class="new">新しいしかけ</span></p><div class="art"><span data-gim="${k}:120"></span></div><h2>${g[1]}</h2><p>${g[2]}</p>${btn}`, ok(k)); return true;
  }
  const startText = () => (st.mode === 'time' ? placeName(st.place) + '　' + E.TIME + '秒！' : '時間がなくなるまで集めよう');
  // 途中の切りかわり
  function part(e) {
    drag = null; melts = []; const sp = st.sp; if (back0 !== st.world) dress(); snd(e.fled ? 'crow' : 'tool'); persist(); if (intro()) return;
    toast(e.fled ? 'おやぶんは帰りました' : (sp.ev === 'gold' ? '金りんごタイム！' : sp.ev === 'futari' ? 'ふたりでキャッチ！' : sp.ev === 'boss' ? 'カラスのおやぶんが来た！' : sp.ev === 'sky' ? '天気がかわった！' : st.place === E.TOUR ? sp.name : 'しかけが変わりました'));
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 240; parts.push({ x: 180, y: 300, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190, t: 0, max: 1 + Math.random() * 0.6, c: ['#ff5d6e', '#ffd23f', '#6fd3f2', '#8fdc6a', '#c58af0', '#fff'][i % 6], r: Math.random() * 6 }); } }
  async function levelUp() {
    const g = st; busy = true; drag = null; snd('win'); await sleep(450); busy = false; if (st !== g || !live(g)) return; const of = E.offers(g), nx = E.specRun(g.seed, g.lv), nw = nx.zone !== g.sp.zone;
    dialog(`<p><span class="new">レベル ${g.lv}</span></p><h2>おまもりを1つ<br>選びましょう</h2>${nw ? `<div class="got"><span data-world="${nx.world}:88:58"></span><span>次の場所へ進みます<br><b style="font-size:18px">${nx.name}</b></span></div>` : ''}<div class="btns charms">${of.map((k) => { const c = E.CHARMS[k], n = g.charms[k] || 0; return `<button type="button" data-a="pick" data-k="${k}">${c[0]}${n && k !== 'guard' ? `（${n + 1}こめ）` : ''}<small>${c[1]}</small></button>`; }).join('')}</div>`, { pick: (b) => { if (E.levelUp(g, b.dataset.k)) { dress(); melts = []; } snd('tool'); if (!intro()) { close(); toast(E.CHARMS[b.dataset.k][0]); } persist(); } });
  }
  async function fail() {
    const g = st, end = g.mode === 'endless', can = end && !g.ext; busy = true; drag = null; hudKey = ''; hud(); snd('win'); if (end) snd('over'); const old = end ? save.endless.best : save.best[g.place] || 0, rec = g.score > old, n = end ? 0 : E.starsOf(g.place, g.score), n0 = end || !old ? 0 : E.starsOf(g.place, old), nx = openN(), op = !end && nx > g.open;
    let coin = g.coin; if (end) { save.endless.best = Math.max(old, g.score); save.endless.lv = Math.max(save.endless.lv, g.lv); save.endless.count = Math.max(save.endless.count, g.catches); } else { coin += Math.max(0, n - n0) * 10 + 5; if (g.score > 0) save.best[g.place] = Math.max(old, g.score); save.stats.plays++; save.coin += coin; joys = [1, 1]; burst(rec ? 60 : 30); }
    save.games[g.mode] = null; localSave(); persist(); if (!end) cloudNow(); await sleep(1100); busy = false; const quit = () => { if (end) { save.endless.plays++; save.coin += g.coin; persist(); cloudNow(); } }, ch = Object.keys(g.charms).map((k) => E.CHARMS[k][0] + (g.charms[k] > 1 ? '×' + g.charms[k] : '')).join('・'), gl = end ? [] : E.goalsOf(g.place), nextS = gl.find((q) => q > g.score);
    dialog(`<h2>${end ? 'おしまい' : 'そこまで！'}</h2>${end ? '' : starsHtml(n)}<p class="score">${fmtN(g.score)}<small>点</small></p>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<p class="sub">${rec ? '' : `さいこう ${fmtN(Math.max(old, g.score))}点`}${nextS && !end ? `${rec ? '' : '<br>'}次の星まで あと${fmtN(nextS - g.score)}点` : ''}${ch ? (rec ? '' : '<br>') + 'おまもり：' + ch : ''}</p>
      <div class="tally">${Object.keys(g.tally).map((k) => `<span><span data-fruit="${k}:32"></span>${g.tally[k]}</span>`).join('')}${g.bads ? `<span class="b"><span data-fruit="mushi:32"></span>${g.bads}</span>` : ''}</div>
      <div class="nums"><div><span>集めた実</span><b>${g.catches}</b></div><div><span>れんぞく</span><b>${g.best}</b></div><div><span>コイン</span><b>+${coin}</b></div></div>
      ${op ? `<div class="got"><span data-world="${nx - 1}:88:58"></span><span>新しい場所へ行けます<br><b style="font-size:18px">${placeName(nx - 1)}</b></span></div>` : ''}
      <div class="btns">${can ? '<button type="button" class="main" data-a="more">ここからつづける<small>25秒のびます・1回だけ</small></button>' : ''}${op ? `<button type="button" class="main" data-a="new">${placeName(nx - 1)}へ行く</button>` : ''}<button type="button" class="${can || op ? '' : 'main'}" data-a="again">${end ? 'はじめから' : 'もう一度'}</button>${end ? '' : '<button type="button" data-a="places">ほかの場所</button>'}<button type="button" data-a="menu">メニュー</button></div>`,
    { more: () => { E.revive(g); close(); persist(); }, new: () => { shut(); begin(newT(nx - 1)); }, again: () => { quit(); shut(); again(); }, places: () => { begin(newT(g.place), true); showPlaces(); }, menu: () => { quit(); begin(save.games.time ? E.unpack(save.games.time) : newT(save.place), true); showMenu(false); } });
  }

  // 新しくはじめる
  function begin(game, quiet) {
    st = game; drag = null; busy = false; pops = []; if (!quiet) parts = []; melts = []; went = false; idle = 0; paused = false; saveT = 0; shake = 0; hudKey = ''; tickS = 0; blew = 0; joys = [0, 0]; dress(); hud(); persist(); if (!quiet && !intro()) toast(startText());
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
    if (window.SiteCloud) return window.SiteCloud.open('ringo');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/ringo') : null;
  }
  const progress = (x) => ((x.stats && x.stats.catches) || 0) * 100 + Object.keys(x.have || {}).length + Object.keys(x.haveL || {}).length + Object.values(x.best || {}).reduce((a, c) => a + c, (x.endless && x.endless.best) || 0) * 1e-6;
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
          while (busy || (went && canPlay())) await sleep(200);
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
  function resume() { const g = save.games[save.mode]; return g ? E.unpack(g) : save.mode === 'endless' ? newE() : newT(save.place); }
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
