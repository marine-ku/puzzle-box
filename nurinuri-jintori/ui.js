// ぬりぬりじんとり：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, $ = (id) => document.getElementById(id), KEY = 'nurinuri-jintori-v1', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, games: { level: null, endless: null }, coin: 0, ups: { speed: 0, base: 0, heart: 0, tool: 0 }, have: { 0: 1 }, skin: 0, pace: 1, endless: { best: 0, plays: 0 }, stats: { cleared: 0, cells: 0, kills: 0, chest: 0, boss: 0, big: 0 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = E.pack(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1;
    for (const k of ['endless', 'stats', 'games', 'stars', 'told', 'have', 'ups']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!out.have[out.skin] || !SKINS[out.skin]) out.skin = 0;
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- どうぶつ：[名前, ねだん, 形, 体の色, もようの色, 陣地の色] ----------
  const SKINS = [['うさぎ', 0, 'rabbit', '#fff4f6', '#ffb0c4', '#ff6f91'], ['くま', 40, 'bear', '#c98a52', '#f0cfa0', '#f0963c'], ['ひよこ', 40, 'chick', '#ffe04a', '#ff9427', '#f7c325'], ['ぺんぎん', 60, 'penguin', '#4a5f94', '#ffffff', '#4f86e8'], ['かえる', 60, 'frog', '#7ccf55', '#e9f7c8', '#58bb48'], ['こぶた', 80, 'pig', '#ffb9c9', '#f2839c', '#f783ac'], ['ぱんだ', 80, 'panda', '#ffffff', '#3b3b46', '#5fb48a'], ['いぬ', 100, 'dog', '#f3d3a2', '#a8683a', '#c98a52'], ['こあら', 100, 'koala', '#a9b4c4', '#5b6474', '#8a9bb5'], ['さる', 120, 'monkey', '#a56a40', '#f7d2a6', '#b5653a'],
    ['ひつじ', 120, 'sheep', '#fffaf0', '#d8b69a', '#9ccbe8'], ['ぞう', 150, 'elephant', '#9db8de', '#c9d9f2', '#6f9fe0'], ['ハムスター', 150, 'bear', '#f7c98a', '#fffaf0', '#f5b04a'], ['かめ', 180, 'turtle', '#8fce6a', '#4a8f4a', '#3fa06a'], ['たこ', 180, 'octo', '#ff6f5e', '#ffc0b0', '#f0523f'], ['おばけ', 220, 'ghost', '#f2edff', '#b9a5f0', '#a287ee'], ['ロボット', 260, 'robot', '#c6d2de', '#4fc3f0', '#36a9d8'], ['ゆきだるま', 260, 'snow', '#ffffff', '#ff8a3c', '#7cc6f0'], ['いちご', 300, 'berry', '#f8435c', '#4fb14a', '#ec3a54'], ['すいか', 300, 'melon', '#4fb457', '#1f7034', '#2f9a48'], ['うちゅうじん', 400, 'alien', '#9be36a', '#4a2f7a', '#8f5fe0'], ['きんのくま', 700, 'bear', '#ffd23f', '#fff3b0', '#e8ae1c'], ['にじうさぎ', 1000, 'rabbit', 'rainbow', '#ffffff', '#d65fd0']];
  const FOES = [['bear', '#c98a52', '#f0cfa0'], ['penguin', '#4a5f94', '#ffffff'], ['frog', '#7ccf55', '#e9f7c8'], ['pig', '#ffb9c9', '#f2839c'], ['panda', '#ffffff', '#3b3b46'], ['dog', '#f3d3a2', '#a8683a'], ['koala', '#a9b4c4', '#5b6474'], ['monkey', '#a56a40', '#f7d2a6'], ['sheep', '#fffaf0', '#d8b69a'], ['elephant', '#9db8de', '#c9d9f2'], ['turtle', '#8fce6a', '#4a8f4a'], ['octo', '#ff6f5e', '#ffc0b0'], ['chick', '#ffe04a', '#ff9427'], ['robot', '#c6d2de', '#4fc3f0']];
  const NAMES = ['もこ', 'ぽぽ', 'ここあ', 'るる', 'すず', 'ころん', 'まる', 'ゆず', 'たろ', 'もも', 'ふく', 'そら', 'むぎ', 'こはる', 'だいず', 'きなこ', 'りく', 'はな', 'ごま', 'らむ'];
  const COLORS = ['#3f8ff5', '#f58b2e', '#46b857', '#a060e8', '#f2c21f', '#20b5b0', '#e84a5f', '#e066b8', '#8a7a5c'];
  const hsl = (c) => { const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, a = Math.max(r, g, b), i = Math.min(r, g, b), d = a - i; let h = 0; if (d) h = a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4; return h * 60; };
  const mix = (c, t, k) => { const a = parseInt(c.slice(1), 16), b = parseInt(t.slice(1), 16), f = (s) => Math.round((a >> s & 255) * (1 - k) + (b >> s & 255) * k); return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1); };
  let cols = [];
  function setCols() { const me = SKINS[save.skin][5], h = hsl(me), rest = COLORS.map((c) => { let d = Math.abs(hsl(c) - h); d = Math.min(d, 360 - d); return [c, d]; }).filter((q) => q[1] > 24).map((q) => q[0]); while (rest.length < 6) rest.push('#6f7a8f'); cols = [null, me, ...rest].map((c) => c && { c, d: mix(c, '#2a1840', 0.36), l: mix(c, '#ffffff', 0.45), p: mix(c, '#ffffff', 0.14) }); }
  const lookOf = (p) => { if (p.id === 1) { const s = SKINS[save.skin]; return [s[2], s[3], s[4]]; } return FOES[(p.face + p.id * 3) % FOES.length]; };
  const nameOf = (p) => (p.id === 1 ? 'あなた' : NAMES[(p.face * 7 + p.id * 5) % NAMES.length]);
  const O = (g, x, y, rx, ry, c, a) => { g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, a || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  function animal(g, x, y, r, [k, a, b], look, off) {
    g.save(); g.translate(x, y); g.scale(r, r); if (a === 'rainbow') { const q = g.createLinearGradient(-1, -1, 1, 1); ['#ff7f9f', '#ffc05c', '#fff07a', '#8fe08a', '#7cc6f7', '#c79af5'].forEach((c, i) => q.addColorStop(i / 5, c)); a = q; } if (off) a = b = '#c9cfdd';
    const ink = '#33233f', o = (X, Y, w, h, c, z) => O(g, X, Y, w, h, c, z), lx = look ? Math.cos(look[0]) * 0.07 : 0, ly = look ? Math.sin(look[0]) * 0.05 : 0; let ey = 0.02, ex = 0.34, blush = 1, mouth = 1;
    if (k === 'rabbit') for (const s of [-1, 1]) { o(s * 0.38, -1.12, 0.23, 0.56, a, s * 0.12); o(s * 0.38, -1.08, 0.11, 0.38, off ? a : b, s * 0.12); }
    if (['bear', 'panda', 'koala', 'monkey'].includes(k)) for (const s of [-1, 1]) { const z = k === 'koala' ? 0.44 : 0.33; o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z, z, k === 'panda' ? b : a); if (k !== 'panda') o(s * (k === 'monkey' ? 0.98 : 0.72), k === 'monkey' ? 0 : -0.7, z * 0.55, z * 0.55, b); }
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
    if (k === 'frog') { ey = -0.76; ex = 0.5; for (const s of [-1, 1]) o(s * 0.5, -0.78, 0.23, 0.23, '#fff'); }
    if (k === 'snow') { g.fillStyle = off ? a : '#3f5f9f'; g.fillRect(-0.62, -0.95, 1.24, 0.14); g.fillRect(-0.42, -1.42, 0.84, 0.5); }
    if (k === 'alien') for (const s of [-1, 1]) o(s * 0.38 + lx, 0.02 + ly, 0.24, 0.32, '#2a1840', s * -0.35);
    const w = k === 'panda' && !off ? '#fff' : ink; for (const s of [-1, 1]) { if (k !== 'alien') o(s * ex + lx, ey + ly, 0.12, 0.17, w); o(s * ex + lx + 0.04, ey + ly - 0.06, 0.045, 0.06, w === ink ? '#fff' : ink); if (blush && !off) o(s * 0.62, 0.27, 0.14, 0.09, 'rgba(255,110,140,.5)'); }
    if (k === 'chick' || k === 'penguin') { g.fillStyle = k === 'chick' ? b : '#ffa62e'; g.beginPath(); g.moveTo(-0.2 + lx, 0.18); g.lineTo(0.2 + lx, 0.18); g.lineTo(lx, 0.42); g.fill(); mouth = 0; }
    if (k === 'pig') { o(lx, 0.27, 0.27, 0.19, b); for (const s of [-1, 1]) o(s * 0.09 + lx, 0.27, 0.05, 0.08, '#a8405c'); mouth = 0; }
    if (k === 'koala') { o(lx, 0.12, 0.15, 0.24, b); }
    if (k === 'elephant') { g.strokeStyle = b; g.lineCap = 'round'; g.lineWidth = 0.26; g.beginPath(); g.moveTo(lx, 0.2); g.quadraticCurveTo(lx, 0.72, 0.3, 0.74); g.stroke(); mouth = 0; }
    if (k === 'snow') { g.fillStyle = b; g.beginPath(); g.moveTo(-0.05, 0.1); g.lineTo(0.42, 0.24); g.lineTo(-0.05, 0.3); g.fill(); mouth = 0; }
    if (['bear', 'dog', 'panda'].includes(k)) o(lx, 0.2, 0.11, 0.08, k === 'panda' && !off ? b : ink);
    if (mouth) { g.strokeStyle = ink; g.lineWidth = 0.08; g.lineCap = 'round'; g.beginPath(); g.arc(lx, k === 'frog' ? 0.05 : 0.3, k === 'frog' ? 0.36 : 0.15, 0.3, Math.PI - 0.3); g.stroke(); }
    g.restore();
  }
  function star(g, x, y, r, c, o) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = r * 0.34; g.stroke(); } g.fillStyle = c; g.fill(); }

  // ---------- ワールドの見た目：海（島の外）・海のもよう・地面・地面のもよう・島のふち・岩・画面の地の色 ----------
  const LOOK = [
    { sea: '#7fd0ee', wave: '#a6e2f7', land: '#f3efd6', dot: '#e6e0bd', side: '#b9a878', rock: '#9aa58f', kind: 'wave', bg: '#2f8a4e', boss: ['#8a6242', '#f7a6b0', 'mole'] },
    { sea: '#36b6e0', wave: '#72d3f0', land: '#fff0cc', dot: '#f5dfa8', side: '#cfa868', rock: '#5fb9d8', kind: 'wave', bg: '#13749f', boss: ['#f0583f', '#ffb09c', 'crab'] },
    { sea: '#7fa9dc', wave: '#a5c6ee', land: '#f6fbff', dot: '#dfeaf7', side: '#9cb6d8', rock: '#8faed6', kind: 'snow', bg: '#3c6299', boss: ['#ffffff', '#8fc3f0', 'snow'] },
    { sea: '#3f7a62', wave: '#569a7c', land: '#e6edcf', dot: '#d3deb2', side: '#94a066', rock: '#6f7f5a', kind: 'wave', bg: '#23543f', boss: ['#6fc04a', '#d9f2a8', 'frog'] },
    { sea: '#ffb3d1', wave: '#ffcfe2', land: '#fff7ec', dot: '#fde3d2', side: '#d99a7a', rock: '#c07a52', kind: 'dot', bg: '#b8497c', boss: ['#fff0dc', '#ff7f9f', 'cake'] },
    { sea: '#d99a5a', wave: '#e6b378', land: '#fbe9c0', dot: '#efd596', side: '#b0803f', rock: '#a8814f', kind: 'dune', bg: '#8a5524', boss: ['#a8683f', '#ffcf6a', 'scorp'] },
    { sea: '#4a5568', wave: '#5d6a80', land: '#e6eaf0', dot: '#d2d8e2', side: '#8b95a6', rock: '#77839a', kind: 'gear', bg: '#2f3a4c', boss: ['#b9c6d6', '#ff7a4a', 'robot'] },
    { sea: '#6f8fe8', wave: '#93aef5', land: '#f4f2ff', dot: '#e0dbfa', side: '#a99bd8', rock: '#b6a8e8', kind: 'cloud', bg: '#3f4fa8', boss: ['#5fc0a8', '#ffe08a', 'dragon'] }
  ];
  let look = LOOK[0], W = 0, H = 0, dpr = 1, base = null, bx = null, PX = 14, seaPat = null, mini0 = null, miniT = 0;
  const cv = $('board'); let ctx = cv.getContext('2d');
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  function dress(w) {
    look = LOOK[w]; document.documentElement.style.setProperty('--bg', look.bg); const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); g.fillStyle = look.sea; g.fillRect(0, 0, 160, 160); g.strokeStyle = g.fillStyle = look.wave; g.lineWidth = 5; g.lineCap = 'round';
    for (const [x, y] of [[36, 34], [112, 74], [40, 122]]) { if (look.kind === 'wave' || look.kind === 'dune') { g.beginPath(); g.moveTo(x - 18, y); g.quadraticCurveTo(x - 9, y - 12, x, y); g.quadraticCurveTo(x + 9, y + 12, x + 18, y); g.stroke(); } else if (look.kind === 'snow' || look.kind === 'dot') { O(g, x, y, 9, 9, look.wave); O(g, x + 34, y + 12, 5, 5, look.wave); } else if (look.kind === 'gear') { g.beginPath(); g.arc(x, y, 13, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) O(g, x + Math.cos(i * TAU / 6) * 18, y + Math.sin(i * TAU / 6) * 18, 4, 4, look.wave); } else { O(g, x, y, 16, 10, look.wave); O(g, x + 13, y + 5, 14, 8, look.wave); O(g, x - 13, y + 5, 12, 7, look.wave); } }
    seaPat = ctx.createPattern(c, 'repeat');
  }

  // ---------- 島と陣地の絵：1枚の大きな絵にかいておき、変わった所だけ描き直す ----------
  // となりあう4ますの中心を結んで角を落とす（ななめがなめらかに見える）
  function blob(g, f, x0, y0, x1, y1, dy) {
    const M = st.M, P = PX; g.beginPath(); const at = (x, y) => x >= 0 && y >= 0 && x < M && y < M && f(y * M + x);
    for (let y = y0; y <= y1; y++) { let run = -1; for (let x = x0; x <= x1 + 1; x++) {
      const k = x > x1 ? 0 : (at(x, y) ? 1 : 0) | (at(x + 1, y) ? 2 : 0) | (at(x + 1, y + 1) ? 4 : 0) | (at(x, y + 1) ? 8 : 0), X = (x + 0.5) * P, Y = (y + 0.5) * P + dy, h = P / 2;
      if (k === 15) { if (run < 0) run = x; continue; } if (run >= 0) { g.rect((run + 0.5) * P, Y, (x - run) * P, P); run = -1; } if (!k) continue;
      const c = [[X, Y], [X + h, Y], [X + P, Y], [X + P, Y + h], [X + P, Y + P], [X + h, Y + P], [X, Y + P], [X, Y + h]], poly = (a) => { a.forEach((q, i) => (i ? g.lineTo(c[q][0], c[q][1]) : g.moveTo(c[q][0], c[q][1]))); g.closePath(); };
      poly([null, [0, 1, 7], [1, 2, 3], [0, 2, 3, 7], [3, 4, 5], [0, 1, 3, 4, 5, 7], [1, 2, 4, 5], [0, 2, 4, 5, 7], [5, 6, 7], [0, 1, 5, 6], [1, 2, 3, 5, 6, 7], [0, 2, 3, 5, 6], [3, 4, 6, 7], [0, 1, 3, 4, 6], [1, 2, 4, 6, 7]][k]);
    } } g.fill();
  }
  // 地面の小さな飾り
  function deco(g, x, y, z, w, h) {
    const o = (a, b, c, d, k, t) => O(g, x + a * z, y + b * z, c * z, d * z, k, t); g.lineCap = 'round';
    if (w === 0 || w === 3) { if (h === 1 && w === 3) { o(0, 0.35, 0.16, 0.3, '#fff3dc'); o(0, 0, 0.45, 0.32, '#e8604c'); o(-0.15, -0.05, 0.09, 0.08, '#fff'); o(0.18, 0.02, 0.07, 0.06, '#fff'); } else if (h === 2) { for (let i = 0; i < 5; i++) o(Math.cos(i * 1.257) * 0.24, Math.sin(i * 1.257) * 0.24, 0.17, 0.17, w ? '#b79af0' : '#ffb0c8'); o(0, 0, 0.13, 0.13, '#ffd23f'); } else { g.strokeStyle = '#8cc46a'; g.lineWidth = z * 0.16; g.beginPath(); for (const q of [-0.3, 0, 0.3]) { g.moveTo(x + q * z * 0.5, y + z * 0.3); g.lineTo(x + q * z, y - z * (0.3 - Math.abs(q) * 0.4)); } g.stroke(); } }
    else if (w === 1) { if (h) star(g, x, y, z * 0.42, h === 1 ? '#ff9a7a' : '#ffc46a'); else { o(0, 0, 0.4, 0.34, '#ffd9e0'); g.strokeStyle = '#eaa0b0'; g.lineWidth = z * 0.09; g.beginPath(); for (const q of [-0.2, 0, 0.2]) { g.moveTo(x, y + z * 0.28); g.lineTo(x + q * z, y - z * 0.24); } g.stroke(); } }
    else if (w === 2) { if (h) { for (const q of [0.25, -0.1, -0.4]) { g.beginPath(); g.moveTo(x - z * (0.5 + q * 0.4), y + z * q + z * 0.25); g.lineTo(x + z * (0.5 + q * 0.4), y + z * q + z * 0.25); g.lineTo(x, y + z * q - z * 0.35); g.fillStyle = '#8fc6c0'; g.fill(); } } else o(0, 0, 0.5, 0.28, '#d3e4f5'); }
    else if (w === 4) { const c = ['#ff9ac0', '#9fdcc8', '#ffd76a'][h]; o(-0.42, 0, 0.17, 0.2, c); o(0.42, 0, 0.17, 0.2, c); o(0, 0, 0.32, 0.3, c); o(-0.08, -0.08, 0.1, 0.09, '#ffffffc0'); }
    else if (w === 5) { if (h) { rr(g, x - z * 0.14, y - z * 0.55, z * 0.28, z * 1, z * 0.14, '#7fb56a'); rr(g, x - z * 0.42, y - z * 0.25, z * 0.2, z * 0.4, z * 0.1, '#7fb56a'); rr(g, x + z * 0.22, y - z * 0.38, z * 0.2, z * 0.4, z * 0.1, '#7fb56a'); } else o(0, 0, 0.4, 0.26, '#d9b878'); }
    else if (w === 6) { o(0, 0, 0.36, 0.36, '#c3cbd8'); g.fillStyle = '#a3adbd'; g.fillRect(x - z * 0.24, y - z * 0.06, z * 0.48, z * 0.12); if (h) g.fillRect(x - z * 0.06, y - z * 0.24, z * 0.12, z * 0.48); }
    else if (h) star(g, x, y, z * 0.36, h === 1 ? '#ffe28a' : '#c9b8ff'); else { o(-0.2, 0, 0.3, 0.2, '#fff'); o(0.18, 0.02, 0.32, 0.2, '#fff'); }
  }
  function paint(a, b, c, d) {
    const M = st.M, P = PX, g = bx, x0 = Math.max(-1, a - 2), y0 = Math.max(-1, b - 3), x1 = Math.min(M, c + 2), y1 = Math.min(M, d + 4); g.save(); g.beginPath(); g.rect((a - 1) * P, (b - 1) * P, (c - a + 3) * P, (d - b + 4) * P); g.clip(); g.clearRect((a - 1) * P, (b - 1) * P, (c - a + 3) * P, (d - b + 4) * P);
    const land = (i) => st.block[i] !== 1; g.fillStyle = look.side; blob(g, land, x0, y0, x1, y1, P * 0.75); g.fillStyle = look.land; blob(g, land, x0, y0, x1, y1, 0);
    g.fillStyle = look.dot; for (let y = Math.max(0, y0); y <= Math.min(M - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x1); x++) if ((x + y * 2) % 5 === 0 && !st.block[y * M + x]) { g.beginPath(); g.arc((x + 0.5) * P, (y + 0.5) * P, P * 0.13, 0, TAU); g.fill(); }
    for (let y = Math.max(0, y0 - 1); y <= Math.min(M - 1, y1 + 1); y++) for (let x = Math.max(0, x0 - 1); x <= Math.min(M - 1, x1 + 1); x++) { const i = y * M + x, h = (x * 7349 + y * 9151 + st.sp.seed % 997) % 101; if (h < 3 && !st.own[i] && !st.floor[i] && !st.block[i] && !st.block[i + 1] && !st.block[i + M]) deco(g, (x + 0.5) * P, (y + 0.5) * P, P, st.world, h); }
    const ids = new Set(); for (let y = Math.max(0, y0); y <= Math.min(M - 1, y1 + 1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x1 + 1); x++) if (st.own[y * M + x]) ids.add(st.own[y * M + x]);
    for (const i of ids) { g.fillStyle = cols[i].d; blob(g, (z) => st.own[z] === i, x0, y0, x1, y1, P * 0.42); } for (const i of ids) { g.fillStyle = cols[i].c; blob(g, (z) => st.own[z] === i, x0, y0, x1, y1, 0); }
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let y = Math.max(0, y0); y <= Math.min(M - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x1); x++) if (st.own[y * M + x] && ((x >> 2) + (y >> 2)) % 2 === 0) g.fillRect(x * P, y * P, P + 0.5, P + 0.5);
    g.fillStyle = 'rgba(150,215,255,.62)'; blob(g, (i) => st.floor[i] === E.ICE && !st.block[i], x0, y0, x1, y1, 0); g.fillStyle = 'rgba(122,82,48,.62)'; blob(g, (i) => st.floor[i] === E.MUD && !st.block[i], x0, y0, x1, y1, 0); g.fillStyle = 'rgba(120,220,215,.42)'; blob(g, (i) => st.floor[i] >= E.WIND && !st.block[i], x0, y0, x1, y1, 0);
    for (let y = Math.max(0, y0); y <= Math.min(M - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x1); x++) { const f = st.floor[y * M + x]; if (f === E.ICE && (x * 3 + y) % 7 === 0) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = P * 0.16; g.beginPath(); g.moveTo((x + 0.1) * P, (y + 0.8) * P); g.lineTo((x + 0.8) * P, (y + 0.1) * P); g.stroke(); } else if (f === E.MUD && (x * 5 + y * 3) % 8 === 0) O(g, (x + 0.5) * P, (y + 0.5) * P, P * 0.36, P * 0.24, 'rgba(80,48,24,.5)'); else if (f >= E.WIND && (x + y * 2) % 4 === 0) arrow(g, (x + 0.5) * P, (y + 0.5) * P, P * 0.55, (f - E.WIND) * Math.PI / 2, 'rgba(255,255,255,.9)'); }
    for (const o of st.objs) if (o.t === 'boost') { rr(g, (o.x - 1.7) * P, (o.y - 1.7) * P, P * 3.4, P * 3.4, P * 0.8, '#ffb01f'); for (const q of [-0.7, 0.4]) arrow(g, o.x * P, (o.y - q) * P, P * 1.1, -Math.PI / 2, '#fff'); }
    // 岩・水たまりと、とじたとびら
    const wet = look.kind === 'wave'; g.fillStyle = wet ? look.side : mix(look.rock, '#20182e', 0.4); blob(g, (i) => st.block[i] === 3, x0, y0, x1, y1, wet ? -P * 0.3 : P * 0.3); g.fillStyle = wet ? look.sea : look.rock; blob(g, (i) => st.block[i] === 3, x0, y0, x1, y1, wet ? 0 : -P * 0.35); g.fillStyle = '#6a4326'; blob(g, (i) => st.block[i] === 2, x0, y0, x1, y1, P * 0.5); g.fillStyle = '#d9974e'; blob(g, (i) => st.block[i] === 2, x0, y0, x1, y1, -P * 0.4);
    for (const D of st.doors) if (!D.open) for (const c2 of D.cells) { const x = c2 % M, y = (c2 / M) | 0; if ((x + y) % 2 === 0) O(g, (x + 0.5) * P, (y + 0.1) * P, P * 0.2, P * 0.2, '#8a5a30'); }
    g.restore();
  }
  function arrow(g, x, y, r, a, c) { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c; g.lineWidth = r * 0.42; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-r * 0.4, -r * 0.7); g.lineTo(r * 0.4, 0); g.lineTo(-r * 0.4, r * 0.7); g.stroke(); g.restore(); }
  function buildMap() { dress(st.world); setCols(); PX = st.M > 78 ? 12 : 14; if (!base) { base = document.createElement('canvas'); bx = base.getContext('2d'); } base.width = base.height = (st.M + 1) * PX; st.dirty = []; paint(0, 0, st.M - 1, st.M - 1); flash = []; cam = null; mini0 = document.createElement('canvas'); mini0.width = mini0.height = st.M; miniT = 0; }
  function redraw() { if (!st.dirty.length) return; const q = st.dirty; st.dirty = []; if (q.length > 6) { let a = [1e9, 1e9, 0, 0]; for (const z of q) a = [Math.min(a[0], z[0]), Math.min(a[1], z[1]), Math.max(a[2], z[2]), Math.max(a[3], z[3])]; paint(...a); } else for (const z of q) paint(...z); }

  // ---------- 毎回の描画 ----------
  let cam = null, zoom = 1, flash = [], shake = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function layout() { const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);   /* 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる） */ drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const sx = (x) => (x - cam.x) * zoom + W / 2, sy = (y) => (y - cam.y) * zoom + H / 2, seen2 = (x, y, r) => { const X = sx(x), Y = sy(y), R = r * zoom; return X > -R && Y > -R && X < W + R && Y < H + R; };
  function text(m, x, y, z, c, o) { ctx.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = o || '#33205c'; ctx.lineWidth = z * 0.28; ctx.strokeText(m, x, y); ctx.fillStyle = c || '#fff'; ctx.fillText(m, x, y); }
  function drawTrail(p) {
    if (!p.pts.length) return; const c = cols[p.id], hot = p.dead > 0; for (const [k, col, dy] of [[1, c.d, 0.22], [1, c.l, 0]]) for (const br of [0, 1]) { ctx.beginPath(); let pen = false, any = false; for (const q of p.pts) { if (!q || !!q[2] !== !!br) { pen = false; continue; } const X = sx(q[0]), Y = sy(q[1] + dy); if (pen) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); pen = true; any = true; } if (!any) continue; const l = p.pts[p.pts.length - 1]; if (l && !!l[2] === !!br && !hot) ctx.lineTo(sx(p.x), sy(p.y + dy)); ctx.strokeStyle = col; ctx.lineWidth = zoom * (br ? 3.5 : 1.45) * k; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function drawObj(o) {
    if (o.done || o.t === 'boost' || !seen2(o.x, o.y, 4)) return; const x = sx(o.x), y = sy(o.y), z = zoom, b = calm ? 0 : Math.sin(clock * 3 + o.x) * z * 0.12; O(ctx, x, y + z * 0.8, z * 1.1, z * 0.4, 'rgba(40,20,60,.22)');
    if (o.t === 'chest') { rr(ctx, x - z * 1.2, y - z * 0.75 + b, z * 2.4, z * 1.6, z * 0.3, '#8a4a1c'); rr(ctx, x - z * 1.2, y - z * 1.1 + b, z * 2.4, z * 1, z * 0.45, '#c9742c'); ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - z * 1.2, y - z * 0.3 + b, z * 2.4, z * 0.24); rr(ctx, x - z * 0.3, y - z * 0.45 + b, z * 0.6, z * 0.62, z * 0.15, '#fff0a0'); }
    else if (o.t === 'bomb') { ctx.beginPath(); ctx.arc(x, y, o.r * z, 0, TAU); ctx.setLineDash([z * 0.5, z * 0.6]); ctx.strokeStyle = 'rgba(80,50,110,.35)'; ctx.lineWidth = z * 0.16; ctx.stroke(); ctx.setLineDash([]); O(ctx, x, y + b, z * 0.95, z * 0.95, '#5b4a8a'); O(ctx, x - z * 0.3, y - z * 0.35 + b, z * 0.26, z * 0.2, '#ffffffa0'); for (const [q, c] of [[0, '#ff6f91'], [2.1, '#ffd23f'], [4.2, '#5fd0a0']]) O(ctx, x + Math.cos(q) * z * 0.42, y + z * 0.18 + Math.sin(q) * z * 0.38 + b, z * 0.2, z * 0.2, c); ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = z * 0.2; ctx.beginPath(); ctx.moveTo(x, y - z * 0.9 + b); ctx.quadraticCurveTo(x + z * 0.2, y - z * 1.5 + b, x + z * 0.6, y - z * 1.4 + b); ctx.stroke(); star(ctx, x + z * 0.7, y - z * 1.45 + b, z * (0.4 + 0.1 * Math.sin(clock * 12)), '#ffb01f'); }
    else if (o.t === 'fount') { const c = o.o ? cols[o.o] : { c: '#b8c0d0', d: '#7c869c', l: '#e4e9f2' }; O(ctx, x, y + z * 0.3, z * 1.5, z * 0.95, c.d); O(ctx, x, y, z * 1.5, z * 0.95, '#f2f4fa'); O(ctx, x, y, z * 1.15, z * 0.68, c.c); if (o.o && !calm) for (let i = 0; i < 6; i++) { const k = (clock * 1.4 + i / 6) % 1, a = i * TAU / 6; O(ctx, x + Math.cos(a) * k * z * 1.5, y - z * 1.6 * Math.sin(k * Math.PI) + Math.sin(a) * k * z * 0.7, z * 0.2, z * 0.2, c.l); } rr(ctx, x - z * 0.22, y - z * 1.1, z * 0.44, z * 1.2, z * 0.2, '#d8deea'); }
    else if (o.t === 'key') { ctx.strokeStyle = '#ffc21f'; ctx.lineWidth = z * 0.3; ctx.beginPath(); ctx.arc(x - z * 0.5, y + b, z * 0.45, 0, TAU); ctx.moveTo(x, y + b); ctx.lineTo(x + z * 1.1, y + b); ctx.moveTo(x + z * 0.7, y + b); ctx.lineTo(x + z * 0.7, y + z * 0.45 + b); ctx.moveTo(x + z * 1.05, y + b); ctx.lineTo(x + z * 1.05, y + z * 0.4 + b); ctx.stroke(); }
  }
  const ITEMC = { shield: '#3fa8f5', speed: '#ff8a2e', freeze: '#6fd8f0', brush: '#d65fd0' };
  function itemPic(g, x, y, r, k) { O(g, x, y, r, r, '#fff'); O(g, x, y, r * 0.84, r * 0.84, ITEMC[k]); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = r * 0.2; g.lineCap = g.lineJoin = 'round'; if (k === 'shield') { g.beginPath(); g.moveTo(x, y - r * 0.55); g.lineTo(x + r * 0.45, y - r * 0.35); g.quadraticCurveTo(x + r * 0.45, y + r * 0.3, x, y + r * 0.55); g.quadraticCurveTo(x - r * 0.45, y + r * 0.3, x - r * 0.45, y - r * 0.35); g.fill(); } else if (k === 'speed') { for (const q of [-0.3, 0.25]) arrow(g, x + q * r, y, r * 0.55, 0, '#fff'); } else if (k === 'freeze') for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5); g.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); g.stroke(); } else { g.beginPath(); g.moveTo(x + r * 0.45, y - r * 0.45); g.lineTo(x, y); g.stroke(); O(g, x - r * 0.2, y + r * 0.22, r * 0.32, r * 0.24, '#fff', -0.7); } }
  function drawSaw(x, y, r) { ctx.save(); ctx.translate(x, y); O(ctx, 0, r * 0.35, r, r * 0.9, 'rgba(40,20,60,.22)'); ctx.rotate(clock * 7); ctx.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20, q = i % 2 ? r * 0.8 : r * 1.12; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = '#6f7a90'; ctx.fill(); O(ctx, 0, 0, r * 0.66, r * 0.66, '#c9d2e0'); O(ctx, 0, 0, r * 0.26, r * 0.26, '#e8445c'); ctx.fillStyle = '#e8445c'; for (let i = 0; i < 3; i++) O(ctx, Math.cos(i * 2.1) * r * 0.46, Math.sin(i * 2.1) * r * 0.46, r * 0.1, r * 0.1, '#e8445c'); ctx.restore(); }
  function drawSlime(x, y, r, t) { const k = 1 + Math.sin(t * 6) * 0.1; O(ctx, x, y + r * 0.7, r * 1.1, r * 0.4, 'rgba(40,20,60,.22)'); ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 1.1 / k, r * 0.95 * k, 0, Math.PI, 0); ctx.quadraticCurveTo(x + r * 1.2, y + r * 0.8, x, y + r * 0.8); ctx.quadraticCurveTo(x - r * 1.2, y + r * 0.8, x - r * 1.1 / k, y + r * 0.1); ctx.fillStyle = 'rgba(150,205,225,.92)'; ctx.fill(); O(ctx, x - r * 0.4, y - r * 0.4, r * 0.22, r * 0.15, '#ffffffd0'); for (const s of [-1, 1]) O(ctx, x + s * r * 0.32, y + r * 0.12, r * 0.11, r * 0.17, '#33233f'); O(ctx, x, y + r * 0.42, r * 0.13, r * 0.08, '#33233f'); }
  function drawBoss(g, x, y, r, w, B, t) {
    const [a, b, k] = LOOK[w].boss, o = (X, Y, p, q, c, z) => O(g, X, Y, p, q, c, z), diz = B && B.stun > 0, ink = '#33233f'; g.save(); g.translate(x, y); g.scale(r, r); o(0, 0.95, 1.05, 0.34, 'rgba(40,20,60,.26)'); if (B && B.wait > 0) g.translate(Math.sin(t * 60) * 0.05, 0); const br = 1 + Math.sin(t * 4) * 0.03; g.scale(2 - br, br);
    if (k === 'crab') for (const s of [-1, 1]) { g.strokeStyle = a; g.lineWidth = 0.24; g.beginPath(); g.moveTo(s * 0.8, 0); g.lineTo(s * 1.25, -0.4); g.stroke(); o(s * 1.35, -0.72, 0.42, 0.4, a); g.fillStyle = b; g.beginPath(); g.moveTo(s * 1.35, -0.7); g.lineTo(s * 1.15, -1.2); g.lineTo(s * 1.55, -1.2); g.fill(); }
    if (k === 'scorp') { g.strokeStyle = a; g.lineWidth = 0.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.5, -0.6); g.quadraticCurveTo(1.5, -1.5, 0.4, -1.65); g.stroke(); g.fillStyle = b; g.beginPath(); g.moveTo(0.5, -1.9); g.lineTo(0.5, -1.4); g.lineTo(-0.05, -1.5); g.fill(); for (const s of [-1, 1]) o(s * 1.15, 0.2, 0.36, 0.3, b); }
    if (k === 'dragon' || k === 'mole') for (const s of [-1, 1]) { if (k === 'dragon') { g.fillStyle = b; g.beginPath(); g.moveTo(s * 0.35, -0.8); g.lineTo(s * 0.75, -1.5); g.lineTo(s * 0.85, -0.6); g.fill(); g.fillStyle = mix(a, '#ffffff', 0.35); g.beginPath(); g.moveTo(s * 0.8, 0); g.quadraticCurveTo(s * 1.9, -1.1, s * 1.75, 0.35); g.quadraticCurveTo(s * 1.4, 0.1, s * 0.8, 0.5); g.fill(); } else { o(s * 1, 0.3, 0.34, 0.26, b); for (let i = 0; i < 3; i++) o(s * (1.12 + i * 0.08), 0.12 + i * 0.16, 0.1, 0.06, '#fff'); } }
    if (k === 'frog') for (const s of [-1, 1]) { o(s * 0.55, -0.85, 0.38, 0.38, a); o(s * 0.55, -0.85, 0.25, 0.25, '#fff'); o(s * 0.55, -0.82, 0.12, 0.14, ink); }
    if (k === 'robot') { rr(g, -1.05, -0.95, 2.1, 1.9, 0.35, a); rr(g, -0.8, -0.6, 1.6, 0.75, 0.2, '#33405a'); g.fillStyle = b; g.fillRect(-0.07, -1.45, 0.14, 0.5); o(0, -1.5, 0.18, 0.18, '#ffe14a'); } else o(0, 0, 1.1, 1, a);
    if (k === 'cake') { g.fillStyle = b; g.beginPath(); g.arc(0, 0, 1.1, Math.PI * 1.02, -0.02); for (let i = 0; i < 6; i++) g.quadraticCurveTo(1.1 - i * 0.36 - 0.02, 0.34, 1.1 - (i + 1) * 0.36, -0.12); g.fill(); o(0, -1.05, 0.3, 0.32, '#f0304c'); }
    if (k === 'snow') { o(0, 0.45, 0.8, 0.45, b + '60'); g.fillStyle = b; for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(s * 0.45 - 0.2, -0.82); g.lineTo(s * 0.45, -1.4); g.lineTo(s * 0.45 + 0.2, -0.82); g.fill(); } }
    if (k === 'mole') o(0, 0.22, 0.5, 0.36, b); if (k === 'dragon' || k === 'frog') o(0, 0.45, 0.62, 0.42, b);
    const E2 = k === 'robot' ? '#7ff0ff' : ink; if (k !== 'frog') for (const s of [-1, 1]) { if (diz) { g.strokeStyle = E2; g.lineWidth = 0.09; g.beginPath(); for (let q = 0; q < 9; q += 0.4) g.lineTo(s * 0.42 + Math.cos(q + t * 5) * q * 0.024, -0.2 + Math.sin(q + t * 5) * q * 0.024); g.stroke(); } else { if (k !== 'robot') o(s * 0.42, -0.2, 0.25, 0.27, '#fff'); o(s * 0.4, -0.17, 0.13, 0.16, E2); g.strokeStyle = E2; g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 0.18, -0.4); g.lineTo(s * 0.68, -0.62); g.stroke(); } }
    g.strokeStyle = ink; g.lineWidth = 0.1; g.beginPath(); if (diz) g.ellipse(0, 0.42, 0.18, 0.14, 0, 0, TAU); else g.arc(0, 0.62, 0.3, Math.PI + 0.3, -0.3); g.stroke(); g.restore(); if (diz) for (let i = 0; i < 3; i++) star(g, x + Math.cos(t * 4 + i * 2.1) * r * 0.9, y - r * 1.45 + Math.sin(t * 4 + i * 2.1) * r * 0.25, r * 0.2, '#ffe14a', '#8a5a00');
  }
  function drawPlayer(p) {
    const c = cols[p.id]; if (p.dead > 0 || !seen2(p.x, p.y, 4)) return; const hop = p.stop > 0 || calm || !went ? 0 : Math.abs(Math.sin(clock * 11 + p.id)) * 0.22, x = sx(p.x), y = sy(p.y), r = zoom * 1.12; if (p.safe > 0 && Math.sin(clock * 26) > 0.45) return; O(ctx, x, y + r * 0.72, r * 0.95, r * 0.4, 'rgba(40,20,60,.28)'); O(ctx, x, y - hop * zoom + r * 0.06, r * 1.12, r * 1.08, c.d); animal(ctx, x, y - hop * zoom - r * 0.04, r * 0.98, lookOf(p), [p.a]);
    if (p.shield) { ctx.beginPath(); ctx.arc(x, y - r * 0.1, r * 1.55, 0, TAU); ctx.fillStyle = 'rgba(120,210,255,.26)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke(); } if (p.stop > 0) { rr(ctx, x - r * 1.25, y - r * 1.35, r * 2.5, r * 2.5, r * 0.4, 'rgba(150,225,250,.55)'); }
    if (p.id === rk[0] && st.players.length > 1) { ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.5; const Y = y - r * (['rabbit', 'robot', 'alien', 'snow'].includes(lookOf(p)[0]) ? 2.05 : 1.65) - hop * zoom, q = r * 0.55; ctx.beginPath(); ctx.moveTo(x - q, Y + q * 0.7); ctx.lineTo(x - q, Y - q * 0.4); ctx.lineTo(x - q * 0.4, Y + q * 0.1); ctx.lineTo(x, Y - q * 0.7); ctx.lineTo(x + q * 0.4, Y + q * 0.1); ctx.lineTo(x + q, Y - q * 0.4); ctx.lineTo(x + q, Y + q * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (p.id > 1) text(nameOf(p), x, y + r * 1.75, 11, '#fff', c.d);
  }
  let rk = [1];
  function render(dt) {
    const me = st.me, z1 = Math.sqrt(W * H) / (29 + Math.min(9, E.pct(st, 1) * 0.16) + (st.boss ? 4 : 0)); if (!cam) { cam = { x: me.x, y: me.y }; zoom = z1; } if (!me.dead) { const k = Math.hypot(me.x - cam.x, me.y - cam.y) > 14 ? 14 : 8; cam.x += (me.x - cam.x) * Math.min(1, dt * k); cam.y += (me.y - cam.y) * Math.min(1, dt * k); } zoom += (z1 - zoom) * Math.min(1, dt * 2); redraw();
    const ox = shake && !calm ? (Math.random() - 0.5) * shake * 14 : 0, oy = shake && !calm ? (Math.random() - 0.5) * shake * 14 : 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const px = sx(0), py = sy(0); ctx.save(); ctx.translate(px * 1 % 160, py % 160); ctx.fillStyle = seaPat; ctx.fillRect(-160, -160, W + 320, H + 320); ctx.restore(); ctx.save(); ctx.translate(ox, oy);
    const k = zoom / PX, X0 = Math.max(0, -px / k), Y0 = Math.max(0, -py / k), X1 = Math.min(base.width, (W - px) / k), Y1 = Math.min(base.height, (H - py) / k); if (X1 > X0 && Y1 > Y0) ctx.drawImage(base, X0, Y0, X1 - X0, Y1 - Y0, px + X0 * k, py + Y0 * k, (X1 - X0) * k, (Y1 - Y0) * k);
    for (let i = flash.length - 1; i >= 0; i--) { const f = flash[i]; f.t += dt; if (f.t > 0.45) { flash.splice(i, 1); continue; } ctx.save(); ctx.translate(px, py); ctx.scale(zoom, zoom); ctx.globalAlpha = 0.7 * (1 - f.t / 0.45); ctx.fillStyle = '#fff'; ctx.fill(f.p); ctx.restore(); }
    for (const w of st.warps) w.forEach((q, i) => { if (!seen2(q[0], q[1], 3)) return; const c = ['#a05cf0', '#1fb5a8', '#f0803a'][st.warps.indexOf(w)], x = sx(q[0]), y = sy(q[1]); O(ctx, x, y, zoom * 1.5, zoom * 1.5, c); O(ctx, x, y, zoom * 1.1, zoom * 1.1, mix(c, '#ffffff', 0.55)); ctx.strokeStyle = c; ctx.lineWidth = zoom * 0.22; ctx.beginPath(); for (let a = 0; a < 9; a += 0.4) ctx.lineTo(x + Math.cos(a - clock * 4) * a * zoom * 0.1, y + Math.sin(a - clock * 4) * a * zoom * 0.1); ctx.stroke(); });
    for (const c of st.coins) if (!c.got && seen2(c.x, c.y, 1) && st.block[E.cellOf(st, c.x, c.y)] !== 1) { const w = calm ? 1 : Math.abs(Math.cos(clock * 3 + c.x)) * 0.7 + 0.3; O(ctx, sx(c.x), sy(c.y) + zoom * 0.12, zoom * 0.52 * w, zoom * 0.55, '#c98a10'); O(ctx, sx(c.x), sy(c.y), zoom * 0.52 * w, zoom * 0.55, '#ffd23f'); }
    for (const p of st.players) if (p.id > 1) drawTrail(p); drawTrail(me); st.objs.forEach(drawObj); for (const o of st.items) if (seen2(o.x, o.y, 2) && (o.life > 4 || Math.sin(clock * 14) > -0.3)) itemPic(ctx, sx(o.x), sy(o.y) + (calm ? 0 : Math.sin(clock * 4) * 2), zoom * 1.25, o.t);
    for (const s of st.saws) { if (s.ln) { ctx.strokeStyle = 'rgba(70,60,90,.3)'; ctx.lineWidth = zoom * 0.3; ctx.beginPath(); ctx.moveTo(sx(s.x - Math.cos(s.a) * s.r), sy(s.y - Math.sin(s.a) * s.r)); ctx.lineTo(sx(s.x + Math.cos(s.a) * s.r), sy(s.y + Math.sin(s.a) * s.r)); ctx.stroke(); } else { ctx.strokeStyle = 'rgba(70,60,90,.3)'; ctx.lineWidth = zoom * 0.3; ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), s.r * zoom, 0, TAU); ctx.stroke(); } const [x, y] = E.sawAt(s, st.t); if (seen2(x, y, 2)) drawSaw(sx(x), sy(y), zoom * 1.35); }
    for (const s of st.slimes) if (!s.dead && seen2(s.x, s.y, 2)) drawSlime(sx(s.x), sy(s.y), zoom * 1.4, clock + s.x);
    [...st.players].sort((a, b) => a.y - b.y).forEach(drawPlayer); const B = st.boss; if (B && (B.hp > 0 || busy)) { if (B.wait > 0) { ctx.save(); ctx.translate(sx(B.x), sy(B.y)); ctx.rotate(B.a); ctx.fillStyle = 'rgba(232,60,90,.35)'; ctx.fillRect(0, -zoom * 1.7, zoom * 11, zoom * 3.4); ctx.restore(); } if (B.hp > 0) drawBoss(ctx, sx(B.x), sy(B.y), zoom * 2.1, st.world, B, clock); }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.max); ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(p.r + p.t * 6); rr(ctx, -4.5, -4, 9, 8, 2.5, p.c); ctx.restore(); } ctx.globalAlpha = 1;
    if (st.sp.dark) { const g = ctx.createRadialGradient(sx(me.x), sy(me.y), zoom * 6, sx(me.x), sy(me.y), zoom * 14); g.addColorStop(0, 'rgba(236,240,255,0)'); g.addColorStop(1, 'rgba(226,232,250,.96)'); ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40); } ctx.restore();
    for (const p of pops) { const q = p.t / 1; ctx.globalAlpha = Math.min(1, 2 - q * 2); text(p.s, Math.max(80, Math.min(W - 80, sx(p.x))), Math.max(110, Math.min(H - 20, sy(p.y) - 26 - q * 34)), 17 * p.k * (calm ? 1 : Math.min(1, 0.6 + p.t * 5)), p.c || '#fff'); } ctx.globalAlpha = 1; front();
  }
  // 画面の上にのせる物：順位・地図・目あての方向・ボスの体力
  function front() {
    const me = st.me, B = st.boss; const S = Math.min(92, W * 0.24), mx = W - S - 8, my = 8; if ((miniT -= 1) <= 0) { miniT = 14; rk = E.rank(st); const g = mini0.getContext('2d'), im = g.createImageData(st.M, st.M), rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, pal = cols.map((c) => c && rgb(c.c)), L = rgb(look.land), R = rgb(look.rock); for (let i = 0; i < st.own.length; i++) { const b = st.block[i]; if (b === 1) continue; const c = b ? R : st.own[i] ? pal[st.own[i]] : L; im.data.set([c[0], c[1], c[2], 255], i * 4); } g.putImageData(im, 0, 0); }
    rr(ctx, mx - 4, my - 4, S + 8, S + 8, 12, 'rgba(30,20,60,.42)'); ctx.imageSmoothingEnabled = false; ctx.drawImage(mini0, mx, my, S, S); ctx.imageSmoothingEnabled = true; const q = (x, y, r, c, o) => { if (o) O(ctx, mx + x / st.M * S, my + y / st.M * S, r + 1.4, r + 1.4, o); O(ctx, mx + x / st.M * S, my + y / st.M * S, r, r, c); };
    if (!st.sp.dark) for (const p of st.players) if (p.id > 1 && !p.dead) q(p.x, p.y, 2.2, cols[p.id].d); for (const o of st.objs) if (!o.done && (o.t === 'chest' || o.t === 'key')) q(o.x, o.y, 2.6, o.t === 'chest' ? '#ffd23f' : '#fff', '#8a4a1c'); if (B && B.hp > 0) q(B.x, B.y, 4, '#e8344a', '#fff'); q(me.x, me.y, 3, '#fff', cols[1].d);
    if (st.players.length > 1) { const top = rk.slice(0, 3); if (!top.includes(1)) top[2] = 1; top.forEach((id, i) => { const y = 10 + i * 21, p = st.players[id - 1], n = rk.indexOf(id) + 1; rr(ctx, 8, y, 104, 19, 10, id === 1 ? 'rgba(255,255,255,.94)' : 'rgba(30,20,60,.45)'); O(ctx, 19, y + 9.5, 6, 6, cols[id].c); ctx.font = '800 12px "M PLUS Rounded 1c",sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = id === 1 ? '#33205c' : '#fff'; ctx.fillText(`${n} ${nameOf(p)}`, 29, y + 10); ctx.textAlign = 'right'; ctx.fillText(Math.round(E.pct(st, id)) + '%', 106, y + 10); }); }
    if (B && B.hp > 0) { const w = Math.min(170, W - S - 40), x = 12, n = B.max; ctx.textAlign = 'left'; text(E.WORLDS[st.world][3], x + w / 2, 20, 15); rr(ctx, x - 3, 32, w + 6, 17, 9, '#33205c'); for (let i = 0; i < n; i++) rr(ctx, x + i * w / n + 1.5, 35, w / n - 3, 11, 5, i < B.hp ? '#ff5a6e' : '#6a5a8a'); }
    // 画面の外の目あて
    const T = []; for (const o of st.objs) if (!o.done && (o.t === 'chest' || o.t === 'key')) T.push([o.x, o.y, o.t === 'chest' ? '#ffd23f' : '#fff']); T.sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y)); T.length = Math.min(2, T.length); if (B && B.hp > 0) T.push([B.x, B.y, '#ff5a6e']);
    for (const [x, y, c] of T) { const X = sx(x), Y = sy(y); if (X > 10 && Y > 10 && X < W - 10 && Y < H - 10) continue; const a = Math.atan2(Y - H / 2, X - W / 2), k = Math.min((W / 2 - 26) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 26) / Math.abs(Math.sin(a) || 1e-6)), ax = W / 2 + Math.cos(a) * k, ay = Math.max(H / 2 + Math.sin(a) * k, W / 2 + Math.cos(a) * k > mx - 26 ? S + 38 : W / 2 + Math.cos(a) * k < 134 ? 94 : 26); O(ctx, ax, ay, 16, 16, 'rgba(51,32,92,.85)'); arrow(ctx, ax + Math.cos(a) * 1, ay + Math.sin(a) * 1, 9, a, c); }
    let ty = H - 20; for (const [k, n, m] of [['speed', me.fast, 5], ['brush', me.brush, 7]]) if (n > 0) { itemPic(ctx, 24, ty, 13, k); rr(ctx, 42, ty - 4, 64, 8, 4, 'rgba(30,20,60,.5)'); rr(ctx, 42, ty - 4, 64 * Math.min(1, n / m), 8, 4, ITEMC[k]); ty -= 32; }
    if (stick && stick.d > 3) { const { x, y, a, d } = stick; O(ctx, x, y, 34, 34, 'rgba(255,255,255,.22)'); O(ctx, x + Math.cos(a) * Math.min(26, d), y + Math.sin(a) * Math.min(26, d), 15, 15, 'rgba(255,255,255,.6)'); }
    if (me.dead > 0 && st.status === 'play') text('もどってきます…', W / 2, H * 0.42, 20);
    if (!went && canPlay()) { const t = clock * 2, x = W / 2 + (calm ? 0 : Math.cos(t) * 40), y = H * 0.76 + (calm ? 0 : Math.sin(t) * 22); O(ctx, x, y, 19, 19, '#33205c'); O(ctx, x, y, 16, 16, 'rgba(255,255,255,.95)'); text('行きたい方向へなぞると走ります', W / 2, H * 0.76 + 62, Math.min(17, W / 21)); if (st.level < 3 && st.mode === 'level') text('外へ出て、ぐるっと囲んで帰ると陣地がふえます', W / 2, H * 0.76 + 86, Math.min(14, W / 26)); }
    if (paused && canPlay()) { ctx.fillStyle = 'rgba(30,20,60,.45)'; ctx.fillRect(0, 0, W, H); text('とまっています', W / 2, H * 0.44, 24); text('なぞると、つづきから動きます', W / 2, H * 0.44 + 32, 16); }
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'cap') { const k = Math.min(5, 1 + Math.floor(n / 60)); for (let i = 0; i <= k; i++) tone(440 * Math.pow(2, [0, 4, 7, 12, 16, 19][i] / 12), 450 * Math.pow(2, [0, 4, 7, 12, 16, 19][i] / 12), 0.14, i * 0.05, 'triangle', 0.13); }
    else if (kind === 'coin') tone(1180, 1560, 0.09, 0, 'triangle', 0.09);
    else if (kind === 'kill') { tone(700, 1200, 0.1, 0, 'square', 0.05); tone(300, 90, 0.2, 0.03, 'triangle', 0.18); }
    else if (kind === 'die') { tone(400, 90, 0.4, 0, 'sawtooth', 0.09); tone(200, 60, 0.4, 0, 'triangle', 0.18); }
    else if (kind === 'item' || kind === 'tool') tone(520, 1040, 0.14, 0, 'sine', 0.14);
    else if (kind === 'boost') tone(300, 900, 0.2, 0, 'sine', 0.1);
    else if (kind === 'warp') { tone(900, 300, 0.14, 0, 'sine', 0.12); tone(300, 1100, 0.16, 0.1, 'sine', 0.12); }
    else if (kind === 'boom') { tone(140, 36, 0.4, 0, 'sawtooth', 0.12); tone(600, 1200, 0.2, 0.05, 'triangle', 0.1); }
    else if (kind === 'star') [0, 0.08, 0.16].forEach((a, i) => tone(784 * [1, 1.26, 1.5][i], 790 * [1, 1.26, 1.5][i], 0.18, a, 'triangle', 0.15));
    else if (kind === 'ready') tone(180, 240, 0.5, 0, 'square', 0.05);
    else if (kind === 'tick') tone(880, 880, 0.07, 0, 'square', 0.05);
    else if (kind === 'over') [0, 0.14, 0.28].forEach((a, i) => tone(392 / (1 + i * 0.25), 350 / (1 + i * 0.25), 0.2, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 操作：なぞった方向へ走る ----------
  const PACES = [['ゆっくり', 0.74], ['ふつう', 0.87], ['はやい', 1]];
  let clock = 0, stick = null, keys = {}, went = false, idle = 0, paused = false, pops = [], parts = [], aim = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  cv.addEventListener('pointerdown', (e) => { if (!canPlay() || stick) return; const r = cv.getBoundingClientRect(); stick = { id: e.pointerId, ox: r.left, oy: r.top, x: e.clientX - r.left, y: e.clientY - r.top, a: 0, d: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } });
  cv.addEventListener('pointermove', (e) => { if (!stick || stick.id !== e.pointerId) return; const X = e.clientX - stick.ox, Y = e.clientY - stick.oy; let dx = X - stick.x, dy = Y - stick.y, d = Math.hypot(dx, dy); stick.d = d; if (d < 7) return; stick.a = Math.atan2(dy, dx); if (d > 34) { stick.x += dx * (1 - 34 / d); stick.y += dy * (1 - 34 / d); stick.d = 34; } aim = stick.a; went = true; idle = 0; paused = false; });
  const off = (e) => { if (stick && stick.id === e.pointerId) stick = null; };
  cv.addEventListener('pointerup', off); cv.addEventListener('pointercancel', off);
  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  document.addEventListener('keydown', (e) => { if (!KEYS[e.key] || !canPlay()) return; keys[e.key] = 1; idle = 0; paused = false; went = true; e.preventDefault(); });
  document.addEventListener('keyup', (e) => { delete keys[e.key]; }); window.addEventListener('blur', () => { keys = {}; });

  const say = (s, x, y, k, c) => { pops.push({ s, x, y, k: k || 1, c, t: 0 }); if (pops.length > 8) pops.shift(); };
  function chips(x, y, n, col) { for (let i = 0; i < (calm ? 4 : n); i++) { const a = Math.random() * TAU, v = 4 + Math.random() * 12; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, t: 0, max: 0.45 + Math.random() * 0.35, c: Array.isArray(col) ? col[i % col.length] : col, r: Math.random() * 6 }); } if (parts.length > 130) parts.splice(0, parts.length - 130); }
  function lit(cells) { if (!cells || !cells.length || calm) return; const s = cells.slice().sort((a, b) => a - b), p = new Path2D(), M = st.M; let a = s[0], b = a; const put = () => p.rect(a % M, (a / M) | 0, b - a + 1, 1); for (let i = 1; i < s.length; i++) if (s[i] === b + 1 && s[i] % M) b = s[i]; else { put(); a = b = s[i]; } put(); flash.push({ p, t: 0 }); if (flash.length > 5) flash.shift(); }
  const WHY = { trail: 'に線を切られました', saw: 'とげぐるまにあたりました', boss: 'ボスにぶつかりました', land: '陣地がなくなりました' };
  function onEvents(ev) {
    for (const e of ev) {
      if (e.t === 'cap') { if (e.id === 1) { lit(e.cells); snd('cap', e.n); save.stats.cells += e.n; save.stats.big = Math.max(save.stats.big, e.n); const p = e.n / st.free * 100; if (p >= 1) say('+' + (p >= 10 ? Math.round(p) : p.toFixed(1)) + '%', e.x, e.y, p > 8 ? 1.8 : p > 3 ? 1.35 : 1.1, p > 8 ? '#ffe14a' : '#fff'); if (p > 8) { say('大きくぬった！', e.x, e.y - 2.2, 1.3, '#ffe14a'); chips(e.x, e.y, 26, [cols[1].c, cols[1].l, '#fff']); } hud(); } else if (e.n > 30 && seen2(e.x, e.y, 6)) lit(e.cells); }
      else if (e.t === 'kill') { const p = st.players[e.id - 1]; chips(e.x, e.y, 24, [cols[e.id].c, cols[e.id].l, '#fff']); if (e.id === 1) { snd('die'); shake = 0.7; if (navigator.vibrate) try { navigator.vibrate(60); } catch (q) { /* なくてもよい */ } if (st.status === 'play') toast((e.why === 'trail' && e.by ? nameOf(st.players[e.by - 1]) : '') + (WHY[e.why] || '')); st.killer = e.by; hud(); } else if (e.by === 1) { snd('kill'); shake = 0.25; save.stats.kills++; say(nameOf(p) + 'をたおした！', e.x, e.y, 1.3, '#ffe14a'); hud(); } }
      else if (e.t === 'coin') { snd('coin'); chips(e.x, e.y, 3, '#ffd23f'); } else if (e.t === 'chest') { snd('star'); save.stats.chest++; chips(e.x, e.y, 24, ['#ffd23f', '#fff']); say('宝を見つけた！', e.x, e.y, 1.4, '#ffe14a'); hud(); }
      else if (e.t === 'bomb') { lit(e.cells); if (e.id === 1 || seen2(e.x, e.y, 6)) { snd('boom'); shake = 0.4; chips(e.x, e.y, 34, [cols[e.id].c, cols[e.id].l, '#ffd23f']); } hud(); }
      else if (e.t === 'door') { snd('star'); say('とびらがひらいた！', st.me.x, st.me.y, 1.2, '#8fe0ff'); chips(e.x, e.y, 24, '#d9974e'); } else if (e.t === 'slime') { chips(e.x, e.y, 18, '#96cde1'); if (e.id === 1) { snd('kill'); say('スライムをたおした！', e.x, e.y, 1.2, '#8fe0ff'); } }
      else if (e.t === 'item') { if (e.id === 1) { snd('item'); say(E.ITEMS[e.k] + '！', e.x, e.y, 1.3, '#fff'); } chips(e.x, e.y, 10, ITEMC[e.k]); if (e.k === 'freeze' && e.id > 1) toast(nameOf(st.players[e.id - 1]) + 'に、こおらされました'); }
      else if (e.t === 'shield') { if (e.id === 1) { snd('tool'); say('シールドで守った！', e.x, e.y, 1.3, '#8fe0ff'); } } else if (e.t === 'boost') snd('boost'); else if (e.t === 'warp') { snd('warp'); chips(e.x, e.y, 12, '#a05cf0'); }
      else if (e.t === 'ready') snd('ready'); else if (e.t === 'crash') { snd('boom'); shake = 0.45; chips(e.x, e.y, 16, [cols[1].c, '#fff']); say('いまのうちに囲もう！', e.x, e.y - 2, 1.2, '#ffe14a'); } else if (e.t === 'hit') { snd('boom'); snd('star'); shake = 0.7; chips(e.x, e.y, 40, ['#ffd23f', '#fff', LOOK[st.world].boss[0]]); say(e.hp > 0 ? 'こうげき！' : 'たおした！', e.x, e.y, 1.8, '#ffe14a'); }
      else if (e.t === 'clear') win(); else if (e.t === 'over') fail(e.why);
    }
  }

  // ---------- 毎フレーム ----------
  let last = performance.now(), saveT = 0, tick = 0;
  function update(dt) {
    clock += dt; shake = Math.max(0, shake - dt * 1.8);
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1) pops.splice(i, 1);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (!canPlay() || document.hidden || paused) return; if ((idle += dt) > 25 && !stick) paused = true; if (!went) return;
    let kx = 0, ky = 0; for (const q in keys) { kx += KEYS[q][0]; ky += KEYS[q][1]; } if (kx || ky) { aim = Math.atan2(ky, kx); idle = 0; }
    const q = dt * PACES[save.pace][1]; onEvents(E.step(st, q, aim)); if ((saveT += dt) > 5) { saveT = 0; persist(); } if ((tick += dt) > 0.25) { tick = 0; hud(); }
  }
  // 描き直す回数：遊んでいる間は1秒に約60回、待っている間は約20回、メニューの間は約10回。止まっているときは1秒に1回（スマホの電池と発熱をおさえる）
  let drawnAt = 0, sinceDraw = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (st && W) { update(dt); sinceDraw += dt; const gap = busy || parts.length || pops.length ? 10 : !sheet.hidden ? 95 : paused ? 1000 : went ? 10 : 48; if (now - drawnAt >= gap) { render(Math.min(0.1, sinceDraw)); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP'), sum = (a) => a.reduce((x, y) => x + y, 0), bits = (a) => a.filter(Boolean).length;
  let hudKey = '', tickS = 0;
  function hud() {
    const L = st.mode === 'level', s = st.sp, p = Math.floor(E.pct(st, 1) * 10) / 10, k = s.kind, left = Math.max(0, Math.ceil(s.goal - st.t)), v = k === 'area' ? `${p.toFixed(p < 10 ? 1 : 0)}<small> / ${s.goal}%</small>` : k === 'treasure' ? `${st.got}<small> / ${s.goal}</small>` : k === 'hunt' ? `${st.kills}<small> / ${s.goal}</small>` : k === 'time' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}<small>　${E.rank(st).indexOf(1) + 1}位</small>` : `${s.goal - st.boss.hp}<small> / ${s.goal}</small>`;
    if (k === 'time' && left <= 10 && left !== tickS && canPlay() && went) { tickS = left; snd('tick'); } const key = v + st.lives + st.level + st.round + st.mode; if (key === hudKey) return; hudKey = key;
    $('lvLabel').textContent = L ? 'ステージ' : '島めぐり'; $('lv').textContent = L ? st.level : st.round + 1 + 'こめ'; $('goalL').textContent = { area: 'ぬった広さ', treasure: '見つけた宝', hunt: 'たおした数', time: 'のこり時間', boss: 'こうげき' }[k]; $('goal').innerHTML = v; $('goal').classList.toggle('hot', k === 'time' && left <= 10); $('hearts').innerHTML = Array.from({ length: Math.max(st.maxLives, st.lives) }, (_, i) => `<i class="${i < st.lives ? 'on' : ''}">♥</i>`).join('');
    $('bar').style.width = Math.min(100, k === 'area' ? p / s.goal * 100 : k === 'treasure' ? st.got / s.goal * 100 : k === 'hunt' ? st.kills / s.goal * 100 : k === 'time' ? st.t / s.goal * 100 : (s.goal - st.boss.hp) / s.goal * 100) + '%';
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
  const seed = () => (Math.random() * 1e9) | 0, newL = (n) => E.newLevel(n, { ...save.ups }), newE = () => E.newEndless(seed(), { ...save.ups });
  const again = () => begin(st.mode === 'level' ? newL(st.level) : newE());

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, paint2) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint2(g); return c; }
  function gimPic(g, w, k) {
    const c = w / 2, L = LOOK[Math.max(0, E.WORLDS.findIndex((q) => q[1].includes(k) || q[2].includes(k)))], me = SKINS[0][5]; rr(g, 1, 1, w - 2, w - 2, w * 0.2); g.save(); g.clip(); g.fillStyle = L.land; g.fillRect(0, 0, w, w); g.fillStyle = L.dot; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) O(g, (x + (y % 2) / 2) * w / 4.4, y * w / 4.4 + 4, w * 0.018, w * 0.018, L.dot);
    const z = w / 5.2; if (k === 'boost') { rr(g, c - z * 1.6, c - z * 1.6, z * 3.2, z * 3.2, z * 0.7, '#ffb01f'); for (const q of [-0.6, 0.5]) arrow(g, c, c - q * z, z, -Math.PI / 2, '#fff'); }
    else if (k === 'rock') { O(g, c * 0.8, c + z * 0.4, z * 1.4, z * 1.1, L.side); O(g, c * 0.8, c + z * 0.55, z * 1.4, z * 1, L.sea); O(g, c * 1.45, c * 0.62, z * 0.9, z * 0.7, '#6d7480'); O(g, c * 1.45, c * 0.55, z * 0.85, z * 0.62, '#a3acba'); }
    else if (k === 'ice') { O(g, c, c, z * 2, z * 1.6, '#a9dcfa'); g.strokeStyle = '#fff'; g.lineWidth = z * 0.2; for (const q of [-0.8, 0, 0.8]) { g.beginPath(); g.moveTo(c + (q - 0.3) * z, c + z * 0.5); g.lineTo(c + (q + 0.3) * z, c - z * 0.4); g.stroke(); } } else if (k === 'mud') { O(g, c, c, z * 2, z * 1.5, '#9a7048'); for (const [x, y] of [[-0.8, 0.3], [0.5, -0.5], [0.9, 0.6]]) O(g, c + x * z, c + y * z, z * 0.35, z * 0.22, '#6e4a2a'); }
    else if (k === 'wind') { g.fillStyle = '#b5ece8'; g.fillRect(0, c - z * 1.2, w, z * 2.4); for (const q of [-1.5, 0, 1.5]) arrow(g, c + q * z, c, z, 0, '#fff'); } else if (k === 'dark') { O(g, c, c + z * 0.2, z * 0.9, z * 0.9, me); const q = g.createRadialGradient(c, c, z * 0.8, c, c, z * 2.6); q.addColorStop(0, 'rgba(226,232,250,0)'); q.addColorStop(1, 'rgba(206,214,240,1)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }
    else if (k === 'warp') for (const [x, y] of [[0.55, 0.6], [1.45, 1.4]]) { O(g, c * x, c * y, z * 0.95, z * 0.95, '#a05cf0'); O(g, c * x, c * y, z * 0.65, z * 0.65, '#dcc6fa'); O(g, c * x, c * y, z * 0.28, z * 0.28, '#a05cf0'); } else swap(g, () => { if (k === 'saw') drawSaw(c, c, z * 1.5); else if (k === 'slime') drawSlime(c, c, z * 1.5, 0); else if (k === 'gate') { rr(ctx, c - z * 1.8, c - z * 1.7, z * 3.6, z * 1.5, z * 0.3, '#d9974e'); for (const q of [-1.2, -0.4, 0.4, 1.2]) O(ctx, c + q * z, c - z, z * 0.18, z * 0.18, '#8a5a30'); one({ t: 'key', x: 0, y: 1 / z * z }, c - z * 0.2, c + z * 1.1, z); } else one({ t: k, o: k === 'fount' ? 1 : 0, r: 2.2 }, c, c, z); }); g.restore();
  }
  // 遊んでいるときと同じ描き方を、小さな絵にも使う
  function swap(g, f) { const s = ctx; ctx = g; try { f(); } finally { ctx = s; } } function one(o, x, y, z) { const c0 = cam, z0 = zoom, w0 = W, h0 = H; cam = { x: 0, y: 0 }; zoom = z; W = x * 2; H = y * 2; const p = { ...o, x: 0, y: 0 }; try { drawObj(p); } finally { cam = c0; zoom = z0; W = w0; H = h0; } }
  function worldPic(g, w, h, i, lock) { const L = LOOK[i]; rr(g, 0, 0, w, h, 12); g.save(); g.clip(); g.fillStyle = L.sea; g.fillRect(0, 0, w, h); for (const [x, y] of [[0.12, 0.2], [0.86, 0.3], [0.16, 0.85], [0.8, 0.9]]) O(g, w * x, h * y, w * 0.07, h * 0.04, L.wave); O(g, w / 2, h * 0.6, w * 0.38, h * 0.33, L.side); O(g, w / 2, h * 0.52, w * 0.38, h * 0.33, L.land); g.save(); g.beginPath(); g.ellipse(w / 2, h * 0.52, w * 0.38, h * 0.33, 0, 0, TAU); g.clip(); O(g, w * 0.36, h * 0.6, w * 0.17, h * 0.2, SKINS[0][5]); O(g, w * 0.64, h * 0.36, w * 0.14, h * 0.15, COLORS[i % 4 === 1 ? 2 : i % 4]); g.restore(); drawBoss(g, w * 0.58, h * 0.6, h * 0.15, i, null, 0); if (lock) { g.fillStyle = 'rgba(210,214,228,.88)'; g.fillRect(0, 0, w, h); } g.restore(); }
  function dialog(html, actions) {
    stick = null; keys = {}; card.innerHTML = html; acts = actions; sheet.hidden = false; idle = 0; paused = false;
    card.querySelectorAll('[data-ani]').forEach((q) => { const [i, w, o] = q.dataset.ani.split(':').map(Number); q.replaceWith(mini(w, w, (g) => { const s = SKINS[i]; animal(g, w / 2, w * 0.58, w * 0.29, [s[2], s[3], s[4]], null, o); })); });
    card.querySelectorAll('[data-gim]').forEach((q) => { const [k, w] = q.dataset.gim.split(':'); q.replaceWith(mini(+w, +w, (g) => gimPic(g, +w, k))); });
    card.querySelectorAll('[data-boss]').forEach((q) => { const [i, w] = q.dataset.boss.split(':').map(Number); q.replaceWith(mini(w, w, (g) => drawBoss(g, w / 2, w * 0.58, w * 0.25, i, null, 0))); });
    card.querySelectorAll('[data-item]').forEach((q) => { q.replaceWith(mini(30, 30, (g) => itemPic(g, 15, 15, 14, q.dataset.item))); });
    card.querySelectorAll('[data-world]').forEach((q) => { const [i, w, h, l] = q.dataset.world.split(':').map(Number); q.replaceWith(mini(w, h, (g) => worldPic(g, w, h, i, l))); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars).map((q) => bits([q & 1, q & 2, q & 4])));
  const cnt = (q) => bits([q & 1, q & 2, q & 4]);
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => `<div class="art"><span data-ani="${(save.skin + 4) % SKINS.length}:62"></span><span data-ani="${save.skin}:96"></span><span data-ani="${(save.skin + 3) % SKINS.length}:62"></span></div>`;
  const coinHtml = () => `<p class="coin">コイン <b>${fmtN(save.coin)}</b></p>`;
  const wName = (sp) => sp.name + (sp.lap ? '・' + (sp.lap + 1) + 'しゅうめ' : '');
  const goalText = (sp) => ({ area: `島の${sp.goal}%をぬろう`, treasure: `宝箱を${sp.goal}こ囲もう`, time: `${sp.goal}秒後に、いちばん広ければ勝ち`, hunt: `ライバルを${sp.goal}回たおそう`, boss: `ボスを${sp.goal}回囲もう` })[sp.kind];

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, sp = E.spec(lvN), on = st.t > 0, go = first ? 'つづきをあそぶ' : 'もどる', can = SKINS.some((s, i) => !save.have[i] && s[1] <= save.coin), canUp = UPS.some(([k, , , cost]) => cost[save.ups[k]] <= save.coin);
    dialog(`
      ${art()}
      <h2>ぬりぬりじんとり</h2>
      <p class="sub">ぐるっと囲んで、陣地を広げよう</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">ステージ ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${wName(sp)}・${E.KINDS[sp.kind]}<br>ステージはどこまでも続きます</small></button>
        <button type="button" class="${cur === 'endless' ? 'main' : ''}" data-a="endless">かちぬき島めぐり　${cur === 'endless' && on ? (first ? 'つづき' : go) : save.games.endless ? 'つづき' : 'あそぶ'}<small>${save.endless.plays ? 'さいこう ' + save.endless.best + 'こ' : 'ハート3つで、いくつの島をぬれるか'}</small></button>
        <div class="row two"><button type="button" data-a="worlds">ワールドをえらぶ<small>星 ${fmtN(totalStars())}</small></button><button type="button" data-a="ups">パワーアップ<small>コイン ${fmtN(save.coin)}${canUp ? '・買えます' : ''}</small></button><button type="button" data-a="skins">きせかえ<small>${Object.keys(save.have).length} / ${SKINS.length}${can ? '・買えます' : ''}</small></button><button type="button" data-a="gims">しかけ図鑑</button></div>
        <button type="button" data-a="help">あそびかた</button>
        <p class="pace" id="paceL">ゲームの速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), endless: () => switchMode('endless'), pace: (b) => { save.pace = +b.dataset.n; persist(); const y = card.scrollTop; showMenu(menuFirst); card.scrollTop = y; }, worlds: () => showWorlds(), ups: showUps, skins: showSkins, gims: showGims, help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) { if (st.mode === m) { if (m === 'level' && intro()) return; close(); return; } persist(); const g = save.games[m]; shut(); begin(g ? E.unpack(g) : m === 'endless' ? newE() : newL(save.level)); }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li><b>行きたい方向へなぞる</b>と走ります。指をはなしても、そのまま走り続けます。パソコンでは矢印キーです。</li>
        <li>陣地の外に出ると<b>線</b>が引かれます。ぐるっと回って<b>陣地に帰る</b>と、囲んだ所が自分の色になります。海や岩も、かべとして使えます。</li>
        <li>帰る前に線をだれかに切られると、ハートが1つへります。<b>自分の陣地の中にいれば安全</b>です。自分の線は、ふんでも平気です。</li>
        <li>ライバルの線を切ると、たおせます。相手の陣地も囲んでうばえます。</li>
        <li>ボスは、突進のあとに目を回します。その間に囲みましょう。</li>
        <li>速くて動かしにくいときは、メニューの<b>ゲームの速さ</b>を「ゆっくり」にしてください。</li>
      </ul>
      <h3>道具</h3>
      <div class="gims">${[['shield', '1回だけ、線を切られても平気'], ['speed', '少しの間、はやく走れる'], ['freeze', 'ほかのみんなが止まる'], ['brush', '太い線が引ける']].map(([k, d]) => `<div><span data-item="${k}"></span><p><b>${E.ITEMS[k]}</b>${d}</p></div>`).join('')}</div>
      <h3>ステージの星</h3>
      <table><tr><td>★</td><td>クリアする</td></tr><tr><td>★</td><td>1回もやられない</td></tr><tr><td>★</td><td>早くクリア（広さくらべは大差で勝つ）</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showGims() { dialog(`<h2>しかけ図鑑</h2><div class="gims">${E.GIMMICKS.map(([k, n, d]) => (save.told[k] ? `<div><span data-gim="${k}:64"></span><p><b>${n}</b>${d}</p></div>` : `<div class="locked"><span class="q">？</span><p><b>？</b>先のワールドで出てきます</p></div>`)).join('')}</div>
      <h3>きろく</h3><table><tr><td>クリアした数</td><td>${fmtN(save.stats.cleared)}</td></tr><tr><td>たおしたライバル</td><td>${fmtN(save.stats.kills)}</td></tr><tr><td>見つけた宝</td><td>${fmtN(save.stats.chest)}</td></tr><tr><td>たおしたボス</td><td>${fmtN(save.stats.boss)}</td></tr><tr><td>1回でいちばん広くぬった</td><td>${fmtN(save.stats.big)}ます</td></tr><tr><td>島めぐり さいこう</td><td>${save.endless.best}こ</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) }); }
  const UPS = [['speed', 'はやい足', '走る速さが少し上がる', [50, 100, 180, 280, 420]], ['base', '大きな陣地', 'はじめの陣地が広くなる', [40, 80, 150, 250, 380]], ['tool', '長もち道具', '道具のききめが長くなる', [40, 90, 160, 260, 400]], ['heart', 'ハート', 'やられてもよい回数がふえる', [250, 600]]];
  function showUps() {
    dialog(`<h2>パワーアップ</h2>${coinHtml()}<p class="sub">つぎに始めるステージから、ききます</p><div class="ups">${UPS.map(([k, n, d, cost]) => { const l = save.ups[k], c = cost[l]; return `<button type="button" data-a="buy" data-k="${k}" ${c === undefined || c > save.coin ? 'disabled' : ''}><span><b>${n}</b><small>${d}</small><i>${cost.map((_, i) => (i < l ? '●' : '○')).join('')}</i></span><em>${c === undefined ? 'さいだい' : fmtN(c)}</em></button>`; }).join('')}</div><div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
      { back: () => showMenu(menuFirst), buy: (b) => { const u = UPS.find((q) => q[0] === b.dataset.k), c = u[3][save.ups[u[0]]]; if (c === undefined || c > save.coin) return; save.coin -= c; save.ups[u[0]]++; snd('star'); persist(); showUps(); if (st.t === 0 && live(st)) again0(); } });
  }
  const again0 = () => { const y = st.mode === 'level' ? newL(st.level) : newE(); begin(y, true); };
  function showSkins() {
    const redo = () => { setCols(); st.dirty = []; paint(0, 0, st.M - 1, st.M - 1); miniT = 0; persist(); const y = card.scrollTop; showSkins(); card.scrollTop = y; };
    dialog(`<h2>きせかえ</h2>${coinHtml()}<p class="sub">陣地の色もかわります</p>
      <div class="menu">${SKINS.map((k, i) => (save.have[i] ? `<button type="button" data-a="use" data-i="${i}" class="pickb ${save.skin === i ? 'cur' : ''}" aria-pressed="${save.skin === i}"><span data-ani="${i}:72"></span><b>${k[0]}</b><small>${save.skin === i ? '使っています' : 'もっています'}</small></button>` : `<button type="button" data-a="buy" data-i="${i}" class="pickb" ${save.coin < k[1] ? 'disabled' : ''}><span data-ani="${i}:72"></span><b>${k[0]}</b><small>${fmtN(k[1])}コイン</small></button>`)).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst), use: (b) => { save.skin = +b.dataset.i; snd('tool'); redo(); }, buy: (b) => { const i = +b.dataset.i; if (save.have[i] || save.coin < SKINS[i][1]) return; save.coin -= SKINS[i][1]; save.have[i] = 1; save.skin = i; snd('star'); redo(); } });
  }
  function showWorlds() {
    const max = Math.floor((save.level - 1) / 10), n = Math.max(12, max + 4);
    dialog(`<h2>ワールド</h2><p class="sub">ステージはどこまでも続きます。81からは2しゅうめ。景色はもどっても、形は新しくなります。<br>星 ${fmtN(totalStars())}</p><div class="worlds">${Array.from({ length: n }, (_, w) => { const sp = E.spec(w * 10 + 1), lock = w > max, s = sum(Array.from({ length: 10 }, (_2, i) => cnt(save.stars[w * 10 + i + 1] || 0))); return `<button type="button" data-a="go" data-w="${w}" ${lock ? 'disabled' : ''}><span data-world="${sp.world}:112:72:${lock ? 1 : 0}"></span><b>${w + 1}　${sp.name}${sp.lap ? `<br>${sp.lap + 1}しゅうめ` : ''}</b><small>${lock ? 'まだ行けません' : '★ ' + s + ' / 30'}</small></button>`; }).join('')}</div><p class="sub">このあとも、ずっと続きます</p><div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
      { back: () => showMenu(menuFirst), go: (b) => showPick(+b.dataset.w) });
  }
  function showPick(w) {
    const sp = E.spec(w * 10 + 1), gs = E.WORLDS[sp.world], cur = st.mode === 'level' ? st.level : 0, all = [...new Set(gs[1].concat(gs[2]))], SH = { area: '広く', treasure: '宝', time: '時間', hunt: 'たおす', boss: 'ボス' };
    dialog(`<h2>${wName(sp)}</h2><div class="art">${all.map((g) => `<span data-gim="${g}:62"></span>`).join('')}</div><p class="sub">${all.map((g) => E.GIMMICKS[E.GI[g]][1]).join('・')}</p>
      <div class="grid">${Array.from({ length: 10 }, (_, i) => { const n = w * 10 + i + 1, s = cnt(save.stars[n] || 0); return `<button type="button" data-a="go" data-n="${n}" class="${n === cur ? 'cur' : ''}" ${n > save.level ? 'disabled' : ''}><b>${n}</b><span>${[1, 2, 3].map((q) => `<i class="${q <= s ? 'on' : ''}">★</i>`).join('')}</span><em>${SH[E.spec(n).kind]}</em></button>`; }).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">ワールドへもどる</button></div>`,
    { back: showWorlds, go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { if (!intro()) close(); return; } shut(); persist(); begin(newL(n)); } });
  }
  const levelGame = () => (save.games.level ? E.unpack(save.games.level) : newL(save.level));
  // はじめての遊び方・はじめて出るしかけは、始める前に1つずつ紹介する
  function intro() {
    const sp = st.sp, kk = 'k_' + sp.kind; if (st.mode === 'level' && !save.told[kk]) {
      const M = { area: ['陣地を広げよう', `外へ出て、ぐるっと囲んで帰ると、中が自分の色になります。<b>島の${sp.goal}%</b>をぬればクリアです。`], treasure: ['宝さがし', '島にある<b>宝箱を囲む</b>と手に入ります。場所は、右上の地図の黄色い点です。'], time: ['広さくらべ', `<b>${sp.goal}秒</b>たったときに、いちばん広い人が勝ちです。`], hunt: ['おいかけっこ', `ライバルの<b>線を横切る</b>と、たおせます。${sp.goal}回たおせばクリアです。`], boss: [E.WORLDS[sp.world][3], 'ボスは陣地の中へ入れません。<b>突進して目を回したら</b>、ぐるっと囲んでこうげきしましょう。'] }[sp.kind];
      dialog(`<p><span class="new">${E.KINDS[sp.kind]}</span></p><div class="art">${sp.kind === 'boss' ? `<span data-boss="${sp.world}:130"></span>` : `<span data-ani="${save.skin}:96"></span>`}</div><h2>${M[0]}</h2><p>${M[1]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[kk] = 1; persist(); if (!intro()) { close(); toast(goalText(sp)); } } }); return true; }
    const k = sp.gims.concat(sp.dark ? ['dark'] : []).find((g) => !save.told[g]); if (!k) return false; const g = E.GIMMICKS[E.GI[k]];
    dialog(`<p><span class="new">新しいしかけ</span></p><div class="art"><span data-gim="${k}:120"></span></div><h2>${g[1]}</h2><p>${g[2]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[k] = 1; persist(); if (!intro()) { close(); toast(goalText(sp)); } } }); return true;
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 5 + Math.random() * 18; parts.push({ x: st.me.x, y: st.me.y - 3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, t: 0, max: 1 + Math.random() * 0.6, c: ['#ff5d6e', '#ffd23f', '#6fd3f2', '#8fdc6a', '#c58af0', '#fff'][i % 6], r: Math.random() * 6 }); } }
  const mapPic = (g) => { const c = mini0; miniT = 0; front(); const o = document.createElement('canvas'); o.width = o.height = g.M; o.getContext('2d').drawImage(c, 0, 0); return o; };
  const showMap = (m) => { const q = card.querySelector('.shot'); if (q) { m.className = 'shot'; q.replaceWith(m); } };
  async function win() {
    const g = st, sp = g.sp; busy = true; stick = null; hudKey = ''; hud(); snd('win'); burst(sp.kind === 'boss' ? 80 : 50); save.stats.cleared++; if (sp.kind === 'boss') save.stats.boss++; const map = mapPic(g);
    if (g.mode === 'endless') { const c = g.coin + 10 + g.round * 2, r = g.round + 1, rec = r > save.endless.best; save.endless.best = Math.max(save.endless.best, r); save.coin += c; const nx = E.newEndless(g.seed, g.ups, r, Math.min(3 + g.ups.heart, g.lives + 1)); nx.ext = g.ext; save.games.endless = E.pack(nx); save.mode = 'endless'; localSave(); cloudNow(); await sleep(1200); busy = false;
      dialog(`<h2>${r}こめの島を<br>ぬりました</h2><canvas class="shot"></canvas>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<div class="nums"><div><span>広さ</span><b>${Math.round(E.pct(g, 1))}%</b></div><div><span>コイン</span><b>+${c}</b></div><div><span>ハート</span><b>${nx.lives}</b></div></div><div class="btns"><button type="button" class="main" data-a="next">つぎの島へ<small>${nx.sp.name}・${E.SHAPES[nx.sp.shape]}</small></button><button type="button" data-a="menu">メニュー</button></div>`, { next: () => { shut(); begin(nx); }, menu: () => { begin(nx, true); showMenu(false); } }); showMap(map); return; }
    const s = E.starsOf(g), prev = save.stars[g.level] || 0, now = s[0] | s[1] << 1 | s[2] << 2, plus = cnt(prev | now) - cnt(prev), c = g.coin + 10 + plus * 10 + (sp.kind === 'boss' ? 40 : 0), firstT = g.level >= save.level; save.stars[g.level] = prev | now; save.coin += c; if (firstT) save.level = g.level + 1; save.games.level = null; localSave(); persist(); cloudNow();
    await sleep(sp.kind === 'boss' ? 1700 : 1200); busy = false; const next = Math.min(g.level + 1, save.level), nw = firstT && g.level % 10 === 0, L = ['クリア', '1回もやられない', sp.kind === 'time' ? '2位に1.3倍の差をつける' : `${Math.round(E.par(sp))}秒より早い（${Math.round(g.t)}秒）`];
    dialog(`
      <h2>${sp.kind === 'boss' ? `${E.WORLDS[sp.world][3]}を<br>たおしました` : `ステージ ${g.level} クリア`}</h2>
      ${starsHtml(cnt(now))}
      <canvas class="shot"></canvas>
      <div class="checks">${L.map((m, i) => `<span class="${s[i] ? 'on' : ''}">${s[i] ? '★' : '☆'} ${m}</span>`).join('')}</div>
      ${nw ? `<div class="got"><span data-world="${E.spec(next).world}:88:60"></span><span>次のワールドへ行けます<br><b style="font-size:19px">${wName(E.spec(next))}</b></span></div>` : ''}
      <div class="nums"><div><span>広さ</span><b>${Math.round(E.pct(g, 1))}%</b></div><div><span>コイン</span><b>+${c}</b></div><div><span>もっている</span><b>${fmtN(save.coin)}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="next">ステージ ${next} へ<small>${E.KINDS[E.spec(next).kind]}・${E.SHAPES[E.spec(next).shape]}</small></button><button type="button" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { shut(); begin(newL(next)); }, again: () => { shut(); again(); }, menu: () => { begin(newL(next), true); showMenu(false); } }); showMap(map);
  }
  const COST = 20;
  async function fail(why) {
    const g = st; busy = true; stick = null; hud(); snd('over'); const map = mapPic(g), who = why === 'trail' && g.killer ? nameOf(g.players[g.killer - 1]) : why === 'trail' ? 'ライバル' : '', msg = why === 'rank' ? `${E.rank(g).indexOf(1) + 1}位でした` : who + (WHY[why] || ''), free = !g.ext, can = free || save.coin >= COST, end = g.mode === 'endless'; let rec = false;
    if (end) { rec = g.round >= 1 && g.round >= save.endless.best; } save.games[g.mode] = null; localSave(); persist(); await sleep(900); busy = false; const p = Math.round(E.pct(g, 1));
    const quit = () => { if (end) { save.endless.plays++; save.coin += g.coin; persist(); cloudNow(); } };
    dialog(`<h2>${msg}</h2><canvas class="shot"></canvas>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<p class="sub">${end ? `ぬった島 ${g.round}こ　（いまの島 ${p} / ${g.sp.goal}%）` : `ステージ ${g.level}　${goalText(g.sp)}`}</p>
      <div class="btns">${can ? `<button type="button" class="main" data-a="more">ここからつづける<small>${why === 'rank' ? '30秒のびます・' : 'ハート2つ・'}${free ? '1回は無料' : `コイン ${COST}まい（いま ${fmtN(save.coin)}）`}</small></button>` : ''}<button type="button" class="${can ? '' : 'main'}" data-a="again">${end ? 'はじめの島から' : 'もう一度'}</button><button type="button" data-a="menu">メニュー</button></div>`,
    { more: () => { if (!free) save.coin -= COST; E.revive(g); shut(); hudKey = ''; hud(); persist(); }, again: () => { quit(); shut(); again(); }, menu: () => { quit(); if (end) begin(levelGame(), true); else begin(newL(g.level), true); showMenu(false); } }); showMap(map);
  }

  // 新しいステージをはじめる
  function begin(game, quiet) {
    st = game; stick = null; keys = {}; busy = false; pops = []; if (!quiet) parts = []; went = false; idle = 0; paused = false; saveT = 0; aim = null; shake = 0; hudKey = ''; tickS = 0; rk = E.rank(st); buildMap(); hud(); persist(); if (!quiet) { if (!intro()) toast(st.mode === 'level' ? goalText(st.sp) : `${st.round + 1}こめ　${goalText(st.sp)}`); }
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
    if (window.SiteCloud) return window.SiteCloud.open('jintori');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/jintori') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 100 + Object.values(x.ups || {}).reduce((a, b) => a + b, 0) * 10 + Object.keys(x.have || {}).length + ((x.endless && x.endless.best) || 0) * 0.01;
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
  function resume() { const g = save.games[save.mode]; return g ? E.unpack(g) : save.mode === 'endless' ? newE() : newL(save.level); }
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
