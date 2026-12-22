// わらわらぴよ：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'warawara-piyo-v1';
  const TAU = Math.PI * 2;
  // きせかえ：名前・からだの色・かげの色・かざり・ねだん
  const SKINS = [
    ['ひよこ', '#ffd93b', '#e8a800', '', 0], ['しろぴよ', '#fffdf4', '#cfc6ae', '', 200], ['いちごぴよ', '#ff6b81', '#c9304b', 'berry', 400],
    ['リボンぴよ', '#ffc2dc', '#d9789f', 'ribbon', 600], ['むぎわらぴよ', '#ffd93b', '#e8a800', 'straw', 900], ['そらぴよ', '#8fd3ff', '#3d8fc9', 'cloud', 1200],
    ['かえるぴよ', '#8ddc5a', '#4a9a24', 'frog', 1600], ['おはなぴよ', '#ffe88a', '#d9a520', 'flower', 2000], ['ぶどうぴよ', '#b48cf2', '#7146bd', 'leaf', 2600],
    ['おまつりぴよ', '#ffb35c', '#d06f12', 'band', 3300], ['サンタぴよ', '#fff2dc', '#cfb48a', 'santa', 4200], ['おうさまぴよ', '#ffe14d', '#c98a00', 'crown', 6000]
  ];
  const UP = { start: { max: 40, cost: (n) => 40 + 30 * n + 2 * n * n }, income: { max: 30, cost: (n) => 50 + 40 * n + 3 * n * n } };
  const fresh = () => ({ v: 1, sound: true, level: 1, coins: 0, up: { start: 0, income: 0 }, skin: 0, skins: { 0: 1 }, mode: 'level',
    daily: { day: '', best: 0, streak: 0, last: '', days: 0, top: 0 }, stats: { runs: 0, clear: 0, coins: 0, max: 0, boss: 0 }, at: 0 });
  let save = fresh(), st = null;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function persist() { if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const f = fresh(), out = Object.assign(f, s);
    for (const k of ['up', 'daily', 'stats', 'skins']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!SKINS[out.skin] || !out.skins[out.skin]) out.skin = 0;
    return out;
  }

  // ---------- 絵 ----------
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  // ひよこ。原点は足もと、R はからだの半径
  function chick(g, R, skin, front, f) {
    const [, col, dark, hat] = SKINS[skin];
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#ff8a1c'; g.lineWidth = R * 0.2;
    for (const s of [-1, 1]) { const up = f * s > 0 ? R * 0.22 : 0; g.beginPath(); g.moveTo(s * R * 0.35, -R * 0.4); g.lineTo(s * R * 0.35, -R * 0.08 - up); g.lineTo(s * R * 0.58, -R * 0.02 - up); g.stroke(); }
    const y = -R * 1.12;
    oval(g, 0, y, R * 1.02, R * 0.98, dark); oval(g, 0, y - R * 0.05, R * 0.92, R * 0.88, col);
    for (const s of [-1, 1]) { oval(g, s * R * 0.9, y + R * 0.12, R * 0.24, R * 0.44, dark, -s * (0.35 + 0.3 * Math.abs(f))); oval(g, s * R * 0.87, y + R * 0.08, R * 0.17, R * 0.36, col, -s * (0.35 + 0.3 * Math.abs(f))); }
    oval(g, -R * 0.32, y - R * 0.45, R * 0.26, R * 0.14, 'rgba(255,255,255,.5)', -0.5);
    if (front) {
      g.fillStyle = '#ff7f9f77'; oval(g, -R * 0.55, y + R * 0.18, R * 0.17, R * 0.11, '#ff7f8f88'); oval(g, R * 0.55, y + R * 0.18, R * 0.17, R * 0.11, '#ff7f8f88');
      for (const s of [-1, 1]) { oval(g, s * R * 0.34, y - R * 0.06, R * 0.12, R * 0.15, '#3a2410'); oval(g, s * R * 0.34 + R * 0.04, y - R * 0.11, R * 0.045, R * 0.045, '#fff'); }
      g.beginPath(); g.moveTo(-R * 0.17, y + R * 0.08); g.lineTo(R * 0.17, y + R * 0.08); g.lineTo(0, y + R * 0.32); g.closePath(); g.fillStyle = '#ff8a1c'; g.fill();
    } else { g.beginPath(); g.moveTo(-R * 0.2, y + R * 0.4); g.lineTo(0, y + R * 0.72); g.lineTo(R * 0.2, y + R * 0.4); g.closePath(); g.fillStyle = dark; g.fill(); }
    const t = y - R * 0.85;
    if (!hat || hat === 'cloud') { g.strokeStyle = dark; g.lineWidth = R * 0.13; g.beginPath(); g.moveTo(0, t); g.quadraticCurveTo(-R * 0.05, t - R * 0.25, R * 0.16, t - R * 0.32); g.moveTo(0, t); g.quadraticCurveTo(-R * 0.18, t - R * 0.1, -R * 0.22, t - R * 0.25); g.stroke(); }
    if (hat === 'berry' || hat === 'leaf') { g.fillStyle = '#3d9a3a'; for (let i = -2; i <= 2; i++) oval(g, i * R * 0.24, t + R * 0.1 + Math.abs(i) * R * 0.07, R * 0.13, R * 0.3, '#3d9a3a', i * 0.5); if (hat === 'berry') for (const [a, b] of [[-0.62, 0.5], [0.6, 0.55], [-0.3, 0.68], [0.3, 0.7], [-0.7, 0.05], [0.7, 0.05]]) if (!front || Math.abs(a) > 0.5 || b > 0.6) oval(g, a * R, y + b * R * 0.9, R * 0.05, R * 0.08, '#ffe88a'); }
    if (hat === 'ribbon') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(R * 0.35, t + R * 0.1); g.lineTo(R * 0.35 + s * R * 0.42, t - R * 0.18); g.lineTo(R * 0.35 + s * R * 0.42, t + R * 0.32); g.closePath(); g.fillStyle = '#e8386f'; g.fill(); } oval(g, R * 0.35, t + R * 0.08, R * 0.13, R * 0.13, '#ff8ab0'); }
    if (hat === 'straw') { oval(g, 0, t + R * 0.18, R * 0.95, R * 0.24, '#d9a441'); oval(g, 0, t + R * 0.02, R * 0.52, R * 0.36, '#f2c766'); g.fillStyle = '#d8433a'; g.fillRect(-R * 0.5, t + R * 0.04, R, R * 0.13); }
    if (hat === 'cloud') { oval(g, -R * 0.45, y + R * 0.62, R * 0.24, R * 0.15, '#fff'); oval(g, R * 0.4, y + R * 0.66, R * 0.28, R * 0.16, '#fff'); }
    if (hat === 'frog') for (const s of [-1, 1]) { oval(g, s * R * 0.42, t + R * 0.04, R * 0.26, R * 0.26, col); if (front) { oval(g, s * R * 0.42, t, R * 0.16, R * 0.17, '#fff'); oval(g, s * R * 0.42, t, R * 0.08, R * 0.1, '#223'); } }
    if (hat === 'flower') { for (let i = 0; i < 5; i++) oval(g, R * 0.3 + Math.cos(i * TAU / 5) * R * 0.2, t + R * 0.05 + Math.sin(i * TAU / 5) * R * 0.2, R * 0.15, R * 0.15, '#ff7fae'); oval(g, R * 0.3, t + R * 0.05, R * 0.12, R * 0.12, '#fff3a0'); }
    if (hat === 'band') { g.strokeStyle = '#fff'; g.lineWidth = R * 0.2; g.beginPath(); g.arc(0, y - R * 0.05, R * 0.9, Math.PI * 1.17, Math.PI * 1.83); g.stroke(); oval(g, 0, y - R * 0.95, R * 0.1, R * 0.1, '#e23b3b'); }
    if (hat === 'santa') { g.beginPath(); g.moveTo(-R * 0.62, t + R * 0.22); g.quadraticCurveTo(-R * 0.2, t - R * 0.75, R * 0.62, t - R * 0.35); g.lineTo(R * 0.6, t + R * 0.22); g.closePath(); g.fillStyle = '#e23b3b'; g.fill(); rr(g, -R * 0.72, t + R * 0.1, R * 1.44, R * 0.26, R * 0.13); g.fillStyle = '#fff'; g.fill(); oval(g, R * 0.68, t - R * 0.3, R * 0.17, R * 0.17, '#fff'); }
    if (hat === 'crown') crown(g, 0, t + R * 0.22, R * 0.6);
  }
  function crown(g, x, y, r) {
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 1.1, y - r * 0.95); g.lineTo(x - r * 0.5, y - r * 0.45); g.lineTo(x, y - r * 1.15); g.lineTo(x + r * 0.5, y - r * 0.45); g.lineTo(x + r * 1.1, y - r * 0.95); g.lineTo(x + r, y); g.closePath();
    g.fillStyle = '#ffb700'; g.fill(); g.strokeStyle = '#a86a00'; g.lineWidth = r * 0.12; g.stroke(); oval(g, x, y - r * 0.32, r * 0.17, r * 0.17, '#e8386f');
  }
  function crow(g, R, f, boss) {
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#d98a1c'; g.lineWidth = R * 0.16;
    for (const s of [-1, 1]) { const up = f * s > 0 ? R * 0.2 : 0; g.beginPath(); g.moveTo(s * R * 0.32, -R * 0.4); g.lineTo(s * R * 0.32, -R * 0.05 - up); g.stroke(); }
    const y = -R * 1.12;
    for (const s of [-1, 1]) oval(g, s * R * 0.92, y - R * 0.05 * f, R * 0.26, R * 0.62, '#2b2147', -s * (0.45 + 0.25 * f));
    oval(g, 0, y, R, R * 0.98, '#2b2147'); oval(g, 0, y - R * 0.04, R * 0.9, R * 0.88, '#4b3a78'); oval(g, 0, y + R * 0.45, R * 0.5, R * 0.34, '#6b58a0');
    g.fillStyle = '#4b3a78'; for (const a of [-0.35, 0, 0.35]) oval(g, a * R, y - R * 0.9, R * 0.1, R * 0.28, '#2b2147', a);
    for (const s of [-1, 1]) {
      oval(g, s * R * 0.36, y - R * 0.12, R * 0.24, R * 0.24, '#fff'); oval(g, s * R * 0.31, y - R * 0.06, R * 0.11, R * 0.13, '#1a1230');
      g.strokeStyle = '#1a1230'; g.lineWidth = R * 0.13; g.beginPath(); g.moveTo(s * R * 0.66, y - R * 0.44); g.lineTo(s * R * 0.14, y - R * 0.24); g.stroke();
    }
    g.beginPath(); g.moveTo(-R * 0.24, y + R * 0.08); g.lineTo(R * 0.24, y + R * 0.08); g.lineTo(0, y + R * 0.5); g.closePath(); g.fillStyle = '#ffb52e'; g.fill();
    if (boss) crown(g, 0, y - R * 0.72, R * 0.55);
  }
  // 絵を一度だけ描いて、とっておく
  const cache = new Map();
  function sprite(key, w, h, draw) {
    let c = cache.get(key);
    if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); cache.set(key, c); }
    return c;
  }
  const chickSp = (skin, front, f) => sprite(`c${skin}${front ? 'f' : 'b'}${f}`, 96, 112, (g) => { g.translate(48, 104); chick(g, 32, skin, front, f); });
  const crowSp = (f, boss) => (boss ? sprite('B' + f, 320, 360, (g) => { g.translate(160, 344); crow(g, 110, f, true); }) : sprite('k' + f, 96, 112, (g) => { g.translate(48, 104); crow(g, 32, f); }));
  // 道ばたの絵（原点は下のまん中、100×120）
  const DECO = {
    tree: (g) => { g.fillStyle = '#9a6a3c'; g.fillRect(44, 80, 12, 40); oval(g, 50, 52, 38, 40, '#2f8f4a'); oval(g, 46, 46, 32, 33, '#4fb562'); oval(g, 36, 34, 12, 8, '#8fdc8a', -0.5); },
    berry: (g) => { oval(g, 50, 92, 42, 28, '#2f8f4a'); oval(g, 46, 86, 36, 22, '#4fb562'); for (const [x, y] of [[26, 92], [52, 100], [72, 86], [48, 78]]) { g.beginPath(); g.moveTo(x - 10, y - 6); g.quadraticCurveTo(x, y - 14, x + 10, y - 6); g.quadraticCurveTo(x + 8, y + 8, x, y + 13); g.quadraticCurveTo(x - 8, y + 8, x - 10, y - 6); g.fillStyle = '#f0344f'; g.fill(); oval(g, x, y - 9, 8, 3, '#c5f08a'); oval(g, x - 3, y, 1.5, 2, '#ffe88a'); oval(g, x + 4, y + 2, 1.5, 2, '#ffe88a'); } },
    flower: (g) => { for (const [x, h, c] of [[25, 46, '#ff7fae'], [52, 62, '#fff'], [76, 40, '#ffd93b']]) { g.fillStyle = '#3d9a3a'; g.fillRect(x - 2, 120 - h, 4, h); for (let i = 0; i < 5; i++) oval(g, x + Math.cos(i * TAU / 5) * 10, 120 - h + Math.sin(i * TAU / 5) * 10, 8, 8, c); oval(g, x, 120 - h, 6, 6, '#f29a1c'); } },
    palm: (g) => { g.strokeStyle = '#a8743c'; g.lineWidth = 10; g.beginPath(); g.moveTo(46, 120); g.quadraticCurveTo(42, 80, 54, 44); g.stroke(); for (const a of [-2.9, -2.3, -1.2, -0.5, 0.1, 3.4]) oval(g, 54 + Math.cos(a) * 22, 44 + Math.sin(a) * 14, 26, 8, a > -1.5 && a < 0 ? '#5cc46a' : '#36a05a', a); oval(g, 50, 50, 6, 6, '#7a4a22'); },
    shell: (g) => { for (let i = -2; i <= 2; i++) oval(g, 50 + i * 9, 102 - (2 - Math.abs(i)) * 3, 8, 17, i % 2 ? '#ffb0b8' : '#ffd0c8', i * 0.35); },
    fir: (g) => { g.fillStyle = '#8a6040'; g.fillRect(44, 100, 12, 20); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(50, 8 + i * 26); g.lineTo(18 - i * 3, 52 + i * 26); g.lineTo(82 + i * 3, 52 + i * 26); g.closePath(); g.fillStyle = '#3d8f7a'; g.fill(); g.beginPath(); g.moveTo(50, 8 + i * 26); g.lineTo(34 - i * 2, 30 + i * 26); g.lineTo(66 + i * 2, 30 + i * 26); g.closePath(); g.fillStyle = '#fff'; g.fill(); } },
    snowman: (g) => { oval(g, 50, 96, 24, 23, '#dfeaf5'); oval(g, 48, 94, 21, 20, '#fff'); oval(g, 49, 62, 17, 16, '#fff'); oval(g, 43, 60, 2.5, 3, '#334'); oval(g, 55, 60, 2.5, 3, '#334'); g.fillStyle = '#ff8a1c'; g.beginPath(); g.moveTo(47, 65); g.lineTo(62, 68); g.lineTo(47, 70); g.fill(); g.fillStyle = '#e23b3b'; g.fillRect(34, 74, 31, 7); },
    maple: (g) => { g.fillStyle = '#8a5a34'; g.fillRect(44, 80, 12, 40); oval(g, 50, 52, 38, 40, '#d0561c'); oval(g, 46, 46, 32, 33, '#f58a2c'); oval(g, 36, 34, 12, 8, '#ffc46a', -0.5); },
    shroom: (g) => { rr(g, 40, 86, 20, 34, 8); g.fillStyle = '#fff3dc'; g.fill(); g.beginPath(); g.arc(50, 90, 30, Math.PI, 0); g.closePath(); g.fillStyle = '#e2433c'; g.fill(); for (const [x, y] of [[36, 80], [52, 70], [66, 82]]) oval(g, x, y, 5, 4, '#fff'); },
    lamp: (g) => { g.fillStyle = '#3a3560'; g.fillRect(46, 50, 8, 70); oval(g, 50, 40, 34, 34, '#ffe88a33'); oval(g, 50, 40, 17, 18, '#fff3b0'); }
  };
  const THEMES = [
    { sky: ['#7fd0f7', '#e4f8ff'], hill: '#8fd68a', grass: ['#8ed35f', '#7fc653'], road: ['#f5dba4', '#edce8f'], edge: '#fff7df', deco: ['tree', 'flower', 'tree', 'berry'] },
    { sky: ['#4fc3e8', '#d6f6f4'], hill: '#4aa8d8', grass: ['#fbe7b0', '#f5dc9c'], road: ['#e9b978', '#e0ab66'], edge: '#fff', deco: ['palm', 'shell', 'palm', 'flower'] },
    { sky: ['#ffb36b', '#ffe9c4'], hill: '#d98a4a', grass: ['#d9b04c', '#cfa33e'], road: ['#c98f5e', '#bf8352'], edge: '#ffe6c0', deco: ['maple', 'shroom', 'maple', 'flower'] },
    { sky: ['#9cc9ee', '#f2f9ff'], hill: '#c5dbee', grass: ['#f4f9ff', '#e6f0fa'], road: ['#b9d3ea', '#abc8e2'], edge: '#fff', deco: ['fir', 'snowman', 'fir', 'fir'] },
    { sky: ['#1d2058', '#6b4f9e'], hill: '#2e2a68', grass: ['#3a6b66', '#33605c'], road: ['#8d7fb8', '#8173ad'], edge: '#e6dcff', deco: ['lamp', 'tree', 'shroom', 'lamp'], night: true }
  ];
  const theme = () => THEMES[st.mode === 'daily' ? new Date(st.day).getDate() % 5 : Math.floor((st.level - 1) / 5) % 5];

  // ---------- カメラ（奥ゆき） ----------
  const cv = $('board'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, F = 0, HOR = 0, CH = 9, camY = 0;
  const CD = 9;                     // カメラから群れまでのきょり
  const SZ = 1.15, SH = 0.6;        // 階段の1段の奥ゆきと高さ
  function layout() {
    const r = $('stage').getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    F = Math.min(W * 0.98, H * 0.72); HOR = H * 0.13;
    CH = (H * 0.68 - HOR) * CD / F;
  }
  const cz = () => (st.phase === 'climb' ? st.len + 1.4 + st.climb * SZ : st.z);   // 群れの位置
  const cy = () => (st.phase === 'climb' ? Math.min(st.climb, st.goal) * SH : 0);
  const sc = (z) => F / (z - cz() + CD);
  const PX = (x, s) => W / 2 + (x - st.x * 0.25) * s;
  const PY = (y, s) => HOR + (CH + camY - y) * s;

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'up') for (let i = 0; i < 5; i++) tone(900 + i * 160, 1500 + i * 160, 0.07, i * 0.045, 'triangle', 0.12);
    else if (kind === 'down') tone(420, 160, 0.28, 0, 'triangle', 0.18);
    else if (kind === 'clash') tone(260 + Math.random() * 160, 140, 0.05, 0, 'square', 0.04);
    else if (kind === 'hit') tone(1300, 700, 0.09, 0, 'triangle', 0.1);
    else if (kind === 'beat') [0, 0.08].forEach((a, i) => tone(700 + i * 260, 760 + i * 260, 0.14, a, 'triangle', 0.15));
    else if (kind === 'step') tone(440 * 1.0595 ** (n * 1.2), 450 * 1.0595 ** (n * 1.2), 0.12, 0, 'triangle', 0.14);
    else if (kind === 'buy') [0, 0.07, 0.14].forEach((a, i) => tone(700 * 1.26 ** i, 720 * 1.26 ** i, 0.12, a, 'triangle', 0.13));
    else if (kind === 'tap') tone(1100, 1500, 0.06, 0, 'triangle', 0.1);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  let tx = 0, drag = null, keyDir = 0;
  function go() {
    if (!st || st.status !== 'ready' || !sheet.hidden) return;
    st.status = 'play'; save.stats.runs++; $('ready').hidden = true; snd('tap'); persist();
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden) return;
    drag = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* なくてもよい */ }
    if (st.status === 'ready') tx = st.x;
    go();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    tx += (e.clientX - drag.x) * CD / F * 1.35; drag.x = e.clientX;
    tx = Math.max(-E.HALF + 0.6, Math.min(E.HALF - 0.6, tx));
  });
  const dragEnd = () => { drag = null; };
  cv.addEventListener('pointerup', dragEnd); cv.addEventListener('pointercancel', dragEnd);
  addEventListener('keydown', (e) => {
    if (!sheet.hidden) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { keyDir = e.key === 'ArrowLeft' ? -1 : 1; go(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' && keyDir < 0 || e.key === 'ArrowRight' && keyDir > 0) keyDir = 0; });
  addEventListener('blur', () => { keyDir = 0; });

  // ---------- 毎フレーム ----------
  const parts = [], pops = [];
  let last = performance.now(), acc = 0, clock = 0, clashT = 0, hitT = 0, shakeT = 0, endT = 0, dispN = 0;
  function feather(x, y, z, col, n, v) {
    for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * TAU, s = (v || 2) * (0.4 + Math.random()); parts.push({ x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * 3.5, vz: Math.sin(a) * s, a: Math.random() * TAU, life: 0, max: 0.6 + Math.random() * 0.5, c: col }); }
  }
  function confetti() { for (let i = 0; i < 90; i++) parts.push({ x: (Math.random() - 0.5) * 7, y: cy() + 4 + Math.random() * 4, z: cz() + Math.random() * 5 - 1, vx: Math.random() * 2 - 1, vy: 1 + Math.random() * 2, vz: 0, a: Math.random() * TAU, life: -Math.random() * 0.4, max: 2, c: ['#ff5d8f', '#ffe14d', '#5cc8ff', '#7be06a', '#b48cf2'][i % 5], slow: true }); }
  function events() {
    const col = SKINS[save.skin][1];
    for (const e of st.ev) {
      if (e.t === 'gate') { snd(e.good ? 'up' : 'down'); pops.push({ text: (e.d >= 0 ? '+' : '−') + Math.abs(e.d), c: e.good ? '#1d7fe0' : '#e0334d', life: 0 }); if (e.good) feather(st.x, 1, st.z, '#fff', 10, 3); else feather(st.x, 0.6, st.z, col, Math.min(20, -e.d), 3); }
      else if (e.t === 'clash') { feather(e.x + (Math.random() - 0.5) * 2, 0.5, e.z + 0.4, Math.random() < 0.5 ? '#4b3a78' : col, Math.min(3, e.k), 2.5); if (clock - clashT > 0.05) { snd('clash'); clashT = clock; } shakeT = 0.12; }
      else if (e.t === 'hit') { feather(e.x, 0.4, e.z, e.by === 'pond' ? '#bfeaff' : col, 3, 2); if (clock - hitT > 0.05) { snd('hit'); hitT = clock; } }
      else if (e.t === 'beat') { snd('beat'); }
      else if (e.t === 'boss') { snd('win'); save.stats.boss++; feather(0, 1.5, st.z + 3, '#4b3a78', 50, 5); pops.push({ text: '王さまをやっつけた！', c: '#c25a00', life: -0.5 }); }
      else if (e.t === 'step') snd('step', e.n);
      else if (e.t === 'clear') { snd('win'); confetti(); endT = 1.5; }
      else if (e.t === 'lose') { snd('lose'); endT = 0.9; }
    }
    st.ev.length = 0;
    save.stats.max = Math.max(save.stats.max, st.max);
  }
  function update(dt) {
    clock += dt;
    if (st.status === 'play') {
      if (keyDir) tx = Math.max(-E.HALF + 0.6, Math.min(E.HALF - 0.6, tx + keyDir * dt * 8));
      acc = Math.min(acc + dt, 0.1);
      while (acc >= 1 / 60) { acc -= 1 / 60; E.step(st, 1 / 60, tx); }
      events();
      $('bar').style.width = Math.min(100, st.z / st.len * 100) + '%';
    } else if (endT > 0) { endT -= dt; if (endT <= 0) finish(); }
    camY += (cy() - camY) * Math.min(1, dt * 7);
    dispN += (st.count - dispN) * Math.min(1, dt * 18); if (Math.abs(st.count - dispN) < 0.6) dispN = st.count;
    shakeT = Math.max(0, shakeT - dt);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; if (p.life < 0) continue; p.vy -= (p.slow ? 2.4 : 9) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += dt * 5; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 1) pops.splice(i, 1); }
  }

  // ---------- 描く ----------
  const quad = (x1, x2, s1, x3, x4, s2, y, c) => { ctx.beginPath(); ctx.moveTo(PX(x1, s1), PY(y, s1)); ctx.lineTo(PX(x2, s1), PY(y, s1)); ctx.lineTo(PX(x4, s2), PY(y, s2)); ctx.lineTo(PX(x3, s2), PY(y, s2)); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
  function band(x1, x2, za, zb, y, c) { const n = cz() - CD + 2.2; za = Math.max(n, za); if (zb <= za) return; quad(x1, x2, sc(za), x1, x2, sc(zb), y, c); }
  function text(t, x, y, size, fill, line, lw) {
    ctx.font = `800 ${Math.round(size)}px "M PLUS Rounded 1c",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw || size * 0.22; ctx.strokeText(t, x, y); } ctx.fillStyle = fill; ctx.fillText(t, x, y);
  }
  function bubble(t, x, y, c, k, up) {
    if (k && k < 1) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); bubble(t, 0, 0, c); ctx.restore(); return; }
    ctx.font = '800 22px "M PLUS Rounded 1c",sans-serif'; const w = Math.max(46, ctx.measureText(t).width + 24);
    const d = up ? -1 : 1; ctx.beginPath(); ctx.moveTo(x - 7, y + 14 * d); ctx.lineTo(x + 7, y + 14 * d); ctx.lineTo(x, y + 24 * d); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    rr(ctx, x - w / 2, y - 16, w, 32, 16); ctx.fill(); text(t, x, y + 1.5, 22, '#fff');
  }
  function stand(img, x, y, z, w, flip) {     // 立っている絵（下のまん中が (x,y,z)、w は横はば）
    const s = sc(z), pw = w * s, ph = pw * img.height / img.width, sx = PX(x, s), sy = PY(y, s);
    if (sx < -pw || sx > W + pw || sy - ph > H || sy < -10) return;
    if (flip) { ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(img, -pw / 2, sy - ph, pw, ph); ctx.restore(); } else ctx.drawImage(img, sx - pw / 2, sy - ph * 0.95, pw, ph);
  }
  const shadow = (x, y, z, r) => { const s = sc(z); oval(ctx, PX(x, s), PY(y, s), r * s, r * s * 0.42, 'rgba(40,30,20,.2)'); };

  function drawGate(o) {
    if (o.z < cz() - 3) return;
    for (const p of o.ps) {
      const s = sc(o.z), x = E.panelX(p, st.t), good = p.op === '+' || p.op === 'x';
      let al = 1; if (o.done) al = p.used != null ? Math.max(0, 1 - (st.t - p.used) * 5) : 0.35;
      if (al <= 0) continue;
      const x1 = PX(x - p.w / 2 + 0.06, s), x2 = PX(x + p.w / 2 - 0.06, s), y1 = PY(2.5, s), y2 = PY(0, s);
      ctx.globalAlpha = al;
      ctx.fillStyle = good ? 'rgba(48,146,255,.62)' : 'rgba(240,62,92,.62)'; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.fillStyle = good ? '#1667cc' : '#b81f3e'; ctx.fillRect(x1, y1, x2 - x1, s * 0.16);
      ctx.fillStyle = '#fff'; for (const xx of [x1, x2]) { rr(ctx, xx - s * 0.08, y1 - s * 0.12, s * 0.16, y2 - y1 + s * 0.16, s * 0.08); ctx.fill(); }
      text({ '+': '+', '-': '−', x: '×', '/': '÷' }[p.op] + p.v, (x1 + x2) / 2, (y1 + y2) / 2 + s * 0.08, Math.min(s * 1.15, 70), '#fff', good ? '#1257ad' : '#9c1631');
      ctx.globalAlpha = 1;
    }
  }
  function drawEnemy(o) {
    if (o.n <= 0) return;
    const f = Math.floor(clock * 8) % 2 ? 1 : -1;
    if (o.boss) {
      const jump = st.foe === o ? Math.abs(Math.sin(clock * 12)) * 0.2 : Math.abs(Math.sin(clock * 3)) * 0.1;
      shadow(0, 0, o.z, 1.7); stand(crowSp(f, true), 0, jump, o.z, 4.2);
    } else {
      const n = Math.min(90, o.n), all = [];
      const c = Math.min(0.3, 1.9 / Math.sqrt(n));
      for (let i = 0; i < n; i++) { const r = c * Math.sqrt(i), a = i * 2.39996; all.push([o.x + Math.cos(a) * r * (o.wide ? 1.35 : 0.95), o.z + Math.sin(a) * r, i]); }
      if (st.foe === o) for (const q of all) q[1] -= 0.35;
      all.sort((a, b) => b[1] - a[1]);
      for (const [x, z, i] of all) { if (z < cz() - 4) continue; stand(crowSp((Math.floor(clock * 8 + i) % 2) ? 1 : -1), x, Math.abs(Math.sin(clock * 9 + i)) * 0.09, z, 0.86); }
    }
    const s = sc(o.z); bubble(String(o.n), PX(o.x, s), PY(o.boss ? 4.6 : 1.7, s) - 12, '#4b3a78', Math.max(0.55, Math.min(1, s / (F / CD) * 1.7)));
  }
  function drawTrap(o) {
    if (o.t === 'pond') {
      band(o.x - o.w / 2, o.x + o.w / 2, o.z, o.z + o.len, 0, '#2f8fc4'); band(o.x - o.w / 2 + 0.12, o.x + o.w / 2 - 0.12, o.z + 0.12, o.z + o.len - 0.3, 0, '#5cc3ee');
      if (o.z + o.len > cz() - 5) { ctx.globalAlpha = 0.7; for (let i = 0; i < 3; i++) { const z = o.z + 0.8 + i * 1.2 + Math.sin(clock * 2 + i) * 0.15, x = o.x + (i - 1) * o.w * 0.22; if (z > cz() - CD + 3) band(x - o.w * 0.12, x + o.w * 0.12, z, z + 0.12, 0, '#fff'); } ctx.globalAlpha = 1; }
      return;
    }
    if (o.z < cz() - 5) return;
    if (o.t === 'ball') {
      const x = E.ballX(o, st.t), s = sc(o.z); band(-E.HALF, E.HALF, o.z - 0.1, o.z + 0.1, 0.01, 'rgba(90,60,30,.35)'); shadow(x, 0, o.z, 0.9);
      const sx = PX(x, s), sy = PY(o.r, s), R = o.r * s;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(x / o.r); oval(ctx, 0, 0, R, R, '#6b3f1c'); oval(ctx, 0, 0, R * 0.9, R * 0.9, '#a8662e');
      ctx.strokeStyle = '#6b3f1c'; ctx.lineWidth = R * 0.09; for (const a of [0, 1, 2]) { ctx.beginPath(); ctx.ellipse(0, 0, R * 0.9, R * 0.32, a * Math.PI / 3, 0, TAU); ctx.stroke(); }
      ctx.restore(); oval(ctx, sx - R * 0.35, sy - R * 0.4, R * 0.2, R * 0.12, 'rgba(255,255,255,.5)', -0.6);
      return;
    }
    // 風車（まわる棒）
    const a = st.t * o.sp + o.ph; shadow(o.x, 0, o.z, 0.7);
    const y = 0.45, tip = (d) => { const z = o.z + Math.sin(a) * d, s = sc(z); return [PX(o.x + Math.cos(a) * d, s), PY(y, s), s]; };
    const p = tip(-o.arm), q = tip(o.arm), s0 = sc(o.z);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p[0], p[1] + s0 * 0.35); ctx.lineTo(q[0], q[1] + s0 * 0.35); ctx.strokeStyle = 'rgba(40,30,20,.2)'; ctx.lineWidth = s0 * 0.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.strokeStyle = '#a81f3e'; ctx.lineWidth = s0 * 0.42; ctx.stroke(); ctx.strokeStyle = '#ff5d7a'; ctx.lineWidth = s0 * 0.3; ctx.stroke();
    ctx.setLineDash([s0 * 0.35, s0 * 0.5]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]);
    oval(ctx, PX(o.x, s0), PY(y + 0.1, s0), s0 * 0.36, s0 * 0.36, '#a81f3e'); oval(ctx, PX(o.x, s0), PY(y + 0.16, s0), s0 * 0.26, s0 * 0.26, '#ffe14d');
  }
  function drawStairs() {
    const z0 = st.len + 1.4;
    for (let i = E.STEPS; i >= 1; i--) {
      const za = z0 + (i - 1) * SZ + 0.55, top = i * SH; if (za < cz() - 4) continue;
      const hue = (i * 24 + 330) % 360, s = sc(za), s2 = sc(za + SZ);
      quad(-2.9, 2.9, s, -2.9, 2.9, s2, top, `hsl(${hue} 85% 78%)`);
      ctx.fillStyle = `hsl(${hue} 70% 60%)`; ctx.fillRect(PX(-2.9, s), PY(top, s), 5.8 * s, SH * s + 1);
      text('×' + (1 + i * 0.2).toFixed(1), PX(2.25, s), PY(top - SH / 2, s), SH * s * 0.68, '#fff', `hsl(${hue} 70% 38%)`);
      for (const k of st.left) if (k.s === i) stand(chickSp(save.skin, true, 0), k.x, top + Math.abs(Math.sin(clock * 7 + k.x * 5)) * 0.15, za + 0.5, 0.8);
      if (st.phase === 'climb' && Math.floor(Math.min(st.climb, st.goal) + 0.5) === i) drawKids(top);
    }
    if (st.phase === 'climb' && st.climb < 0.5) drawKids(0);
  }
  function drawKids(base) {
    const ks = st.kids.slice().sort((a, b) => b.z - a.z), front = st.status === 'ready' || st.status === 'clear', z = cz();
    for (const k of ks) shadow(k.x, base, z + k.z, 0.26);
    for (const k of ks) {
      const moving = st.status === 'play', f = moving ? (Math.floor(clock * 11 + k.i * 0.7) % 2 ? 1 : -1) : 0;
      const hop = moving ? Math.abs(Math.sin(clock * 15 + k.i * 1.7)) * 0.13 : front ? Math.abs(Math.sin(clock * (st.status === 'clear' ? 9 : 4) + k.i)) * (st.status === 'clear' ? 0.35 : 0.08) : 0;
      const grow = k.born != null ? Math.min(1, 0.3 + (st.t - k.born) * 4) : 1;
      stand(chickSp(save.skin, front, f), k.x, base + hop, z + k.z, 0.84 * grow);
    }
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!st) return;
    const T = theme(), z = cz();
    if (shakeT > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    const hy = PY(0, F / 90);
    let g = ctx.createLinearGradient(0, 0, 0, Math.max(10, hy)); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]); ctx.fillStyle = g; ctx.fillRect(-5, -5, W + 10, H + 10);
    if (T.night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97.3) % W, (i * 53.7) % Math.max(20, hy), 2, 2); oval(ctx, W * 0.8, H * 0.06, 16, 16, '#fff3b0'); }
    else for (let i = 0; i < 3; i++) { const x = ((i * 0.41 + clock * 0.004) % 1.3 - 0.15) * W, y = H * (0.035 + i * 0.025); ctx.globalAlpha = 0.85; oval(ctx, x, y, 26, 9, '#fff'); oval(ctx, x + 12, y - 6, 14, 10, '#fff'); ctx.globalAlpha = 1; }
    for (let i = -1; i < 6; i++) oval(ctx, i * W * 0.24 + W * 0.05 - st.x * 5, hy + 6, W * 0.2, H * 0.045, T.hill);
    ctx.fillStyle = T.grass[0]; ctx.fillRect(-5, hy, W + 10, H - hy + 10);
    // 地面と道
    const q = 3.2, z0 = Math.floor((z - CD) / q);
    for (let i = z0 + 26; i >= z0; i--) { const a = i * q, b = a + q + 0.02; if (i % 2 === 0) band(-60, 60, a, b, 0, T.grass[1]); band(-E.HALF - 0.28, E.HALF + 0.28, a, b, 0, T.edge); band(-E.HALF, E.HALF, a, b, 0, T.road[((i % 2) + 2) % 2]); }
    // 奥から手前へ
    const list = [];
    for (let i = Math.ceil((z + 62) / 3.4); i * 3.4 > z - CD + 2.5; i--) for (const sd of [-1, 1]) { const h = Math.abs(Math.sin(i * 12.9898 + sd * 78.233) * 43758.5453) % 1; if (h < 0.75) list.push({ z: i * 3.4, d: () => { const kind = T.deco[Math.floor(h * 97) % 4]; stand(sprite('d' + kind, 100, 120, DECO[kind]), sd * (5.6 + h * 5), 0, i * 3.4, kind === 'flower' || kind === 'shell' ? 1.3 : 2.4); } }); }
    for (const o of st.items) {
      if (o.z > z + 62 || o.z + (o.len || 0) < z - CD + 2) continue;
      if (o.t === 'pond') drawTrap(o); else list.push({ z: o.z, d: () => (o.t === 'gate' ? drawGate(o) : o.t === 'enemy' ? drawEnemy(o) : drawTrap(o)) });
    }
    const stairs = !st.boss && st.mode === 'level';
    if (stairs) { if (st.len < z + 62) list.push({ z: st.len + 1.5, d: drawStairs }); }
    else if (st.len < z + 62 && st.len > z - 5) list.push({ z: st.len, d: () => { const s = sc(st.len), x1 = PX(-E.HALF, s), x2 = PX(E.HALF, s), y = PY(3.6, s), h = 0.8 * s; ctx.fillStyle = '#fff'; for (const x of [x1, x2]) ctx.fillRect(x - s * 0.1, y, s * 0.2, PY(0, s) - y); rr(ctx, x1, y, x2 - x1, h, h * 0.3); ctx.fillStyle = '#e8386f'; ctx.fill(); text('ゴール', W / 2 + (x1 + x2 - W) / 2, y + h * 0.54, h * 0.72, '#fff'); } });
    if (st.phase !== 'climb') list.push({ z, d: () => drawKids(0) });
    list.sort((a, b) => b.z - a.z); for (const o of list) o.d();
    for (const p of parts) { if (p.life < 0) continue; const s = sc(p.z); if (s < 0 || s > F) continue; ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / p.max)); ctx.save(); ctx.translate(PX(p.x, s), PY(Math.max(0, p.y), s)); ctx.rotate(p.a); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.13, s * 0.06, 0, 0, TAU); ctx.fillStyle = p.c; ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = 1;
    // 数は、ゲートの文字にかさならないように、群れの手前に出す
    if (st.count > 0 && st.phase !== 'climb' && st.status !== 'ready') { const s = sc(cz() - E.radius(st.count) * 1.1); bubble(String(Math.round(dispN)), PX(st.x, s), Math.min(H - 26, PY(0, s) + 34), '#e87a00', 1, true); }
    for (const p of pops) { const k = Math.max(0, p.life); ctx.globalAlpha = Math.min(1, 3 * (1 - k)); text(p.text, Math.max(70, Math.min(W - 70, p.text.length > 6 ? W / 2 : PX(st.x, F / CD) + 62)), H * 0.5 - k * 46, p.text.length > 6 ? 26 : 32, '#fff', p.c, 8); }
    ctx.globalAlpha = 1;
    if (st.phase === 'climb') text('×' + st.mult.toFixed(1), W / 2, H * 0.24, 54 + Math.sin(clock * 10) * 3, '#fff', '#c25a00', 12);
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (st) { if (sheet.hidden || st.status !== 'play') update(dt); draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  function hud() {
    $('lvLabel').textContent = st.mode === 'daily' ? 'きょう' : 'コース';
    $('lv').textContent = st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('coins').textContent = fmtN(save.coins);
    $('ready').hidden = st.status !== 'ready';
    $('ups').hidden = st.mode === 'daily'; $('ups').style.display = st.mode === 'daily' ? 'none' : '';
    const btn = (id, k, name, now) => {
      const b = $(id), n = save.up[k], full = n >= UP[k].max, c = UP[k].cost(n);
      b.innerHTML = `${name}<b>${now}</b><small>${full ? 'さいだい' : 'たね ' + fmtN(c)}</small>`; b.classList.toggle('no', full || save.coins < c); b.disabled = full;
    };
    btn('upStart', 'start', 'はじめの数', 1 + save.up.start + '羽');
    btn('upIncome', 'income', 'もらえるたね', '＋' + save.up.income * 10 + '%');
  }
  function buy(k) {
    const c = UP[k].cost(save.up[k]);
    if (st.status !== 'ready' || save.up[k] >= UP[k].max) return;
    if (save.coins < c) { toast('たねが足りません'); snd('down'); return; }
    save.coins -= c; save.up[k]++; snd('buy'); persist();
    if (k === 'start') begin('level'); else hud();
  }
  $('upStart').addEventListener('click', () => buy('start'));
  $('upIncome').addEventListener('click', () => buy('income'));
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300); }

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
  const idle = () => st.status === 'ready' || st.status === 'play';
  $('menuBtn').addEventListener('click', () => { if (idle()) showMenu(false); });
  $('skinBtn').addEventListener('click', () => { if (idle()) showSkins(close); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tap'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function pic(skin, w, front) {
    const c = document.createElement('canvas'), d = 2; c.width = w * d; c.height = w * 1.15 * d; c.style.width = w + 'px'; c.style.height = w * 1.15 + 'px';
    const g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2, w * 1.08); if (skin === 'crow') crow(g, w * 0.34, 0, true); else chick(g, w * 0.34, skin, front !== false, 0);
    return c;
  }
  function dialog(html, actions) {
    drag = null; keyDir = 0;
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-pic]').forEach((el) => { const [k, w] = el.dataset.pic.split(':'); el.replaceWith(pic(k === 'crow' ? k : +k, +w)); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; last = performance.now(); hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const art = () => `<div class="art">${[52, 62, 76, 62, 52].map((w) => `<span data-pic="${save.skin}:${w}"></span>`).join('')}</div>`;
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const run = st.status === 'play', dOk = save.daily.day === today() && save.daily.best > 0, isD = st.mode === 'daily';
    dialog(`
      ${art()}
      <h2>わらわらぴよ</h2>
      <p class="sub">ひよこの群れを左右に動かし、ゲートで数を増やしてゴールをめざします</p>
      <div class="btns">
        ${run ? '<button type="button" class="main" data-a="back">つづける</button><button type="button" data-a="again">このコースをはじめから</button>' : ''}
        ${run && !isD ? '' : `<button type="button" class="${run ? '' : 'main'}" data-a="level">コース ${save.level}　あそぶ</button>`}
        ${run && isD ? '' : `<button type="button" data-a="daily">きょうのコース　あそぶ<small>${dOk ? 'きょうの最高 ' + fmtN(save.daily.best) + '羽' : 'はじめの数は、だれでも' + E.DAILY_START + '羽'}${streakNow() ? '・' + streakNow() + '日つづけてゴール' : ''}</small></button>`}
        <div class="row">
          <button type="button" data-a="skins">きせかえ</button>
          <button type="button" data-a="rec">きろく</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    {
      back: close, again: () => { close(); begin(st.mode); },
      level: () => { close(); begin('level'); }, daily: () => { close(); begin('daily'); },
      skins: () => showSkins(() => showMenu(menuFirst)), rec: showRec, help: showHelp, account: () => accountAct()
    });
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>左右にドラッグ</b>すると、ひよこの群れが動きます（パソコンは ← → キーでも）。</li>
        <li><b>青いゲート</b>（＋ ×）で数が増え、<b>赤いゲート</b>（− ÷）で減ります。いまの数で、どちらが多く増えるかを考えてえらびます。</li>
        <li><b>カラスの群れ</b>とぶつかると、同じ数ずついなくなります。道の片側だけにいる群れは、よけられます。</li>
        <li><b>池・風車・ころがる玉</b>にふれたひよこは、いなくなります。</li>
        <li>ゴールの<b>階段</b>は、のこった数が多いほど上まで登れて、もらえるたねが最大5倍になります。5コースごとに<b>カラスの王さま</b>が待っています。</li>
        <li>1羽もいなくなったら失敗。失敗しても、進んだ分のたねがもらえます。</li>
      </ul>
      <h3>たねの使いみち</h3>
      <ul><li><b>はじめの数</b>を増やす、<b>もらえるたね</b>を増やす（コースの前の画面）。</li><li>ひよこの<b>きせかえ</b>（見た目だけが変わります）。</li></ul>
      <p class="sub">きょうのコースは、その日はだれでも同じ道です。何回でも走れます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showRec() {
    const s = save.stats;
    dialog(`
      <h2>きろく</h2>
      <table>
        <tr><td>クリアしたコース</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>群れのいちばん多かった数</td><td>${fmtN(s.max)}羽</td></tr>
        <tr><td>やっつけたカラスの王さま</td><td>${fmtN(s.boss)}</td></tr>
        <tr><td>集めたたね</td><td>${fmtN(s.coins)}</td></tr>
        <tr><td>走った回数</td><td>${fmtN(s.runs)}</td></tr>
        <tr><td>きょうのコースの最高（これまで）</td><td>${fmtN(save.daily.top)}羽</td></tr>
        <tr><td>きょうのコースをゴールした日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>つづけてゴールした日</td><td>${fmtN(streakNow())}日</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showSkins(back) {
    dialog(`
      <h2>きせかえ</h2>
      <p class="sub">もっているたね <b>${fmtN(save.coins)}</b></p>
      <div class="skins">${SKINS.map((s, i) => `<button type="button" data-a="pick" data-i="${i}" class="${save.skin === i ? 'cur' : ''}"><i data-pic="${i}:58"></i>${s[0]}<span>${save.skin === i ? 'きている' : save.skins[i] ? 'きる' : 'たね ' + fmtN(s[4])}</span></button>`).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    {
      back,
      pick: (b) => {
        const i = +b.dataset.i, top = card.scrollTop;
        if (!save.skins[i]) { if (save.coins < SKINS[i][4]) { toast('たねが足りません'); snd('down'); return; } save.coins -= SKINS[i][4]; save.skins[i] = 1; snd('buy'); } else snd('tap');
        save.skin = i; persist(); hud(); showSkins(back); card.scrollTop = top;
      }
    });
  }
  // コースが終わったとき
  function finish() {
    const win = st.status === 'clear', d = save.daily;
    const inc = 1 + save.up.income * 0.1;
    if (st.mode === 'daily') {
      let got = 0, rec = false;
      if (d.day !== st.day) { d.day = st.day; d.best = 0; }
      if (win) {
        if (d.last !== st.day) { d.streak = d.last === yesterday() && st.day === today() ? d.streak + 1 : 1; d.last = st.day; d.days++; got = 100 + Math.min(d.streak, 10) * 20; }
        rec = st.count > d.best; d.best = Math.max(d.best, st.count); d.top = Math.max(d.top, st.count);
      }
      save.coins += got; save.stats.coins += got; persist(); cloudNow(); hud();
      dialog(`${win ? art() : '<div class="art"><span data-pic="crow:90"></span></div>'}
        <h2>${win ? 'きょうのコース<br>ゴール' : 'ざんねん'}</h2>
        ${win && rec ? '<p><span class="new">きょうの最高です</span></p>' : ''}
        <div class="nums"><div><span>のこった数</span><b>${fmtN(st.count)}</b></div><div><span>きょうの最高</span><b>${fmtN(d.best)}</b></div><div><span>つづけて</span><b>${streakNow()}日</b></div></div>
        ${got ? `<p>たねを <b>${got}</b> もらいました</p>` : ''}
        <div class="btns"><button type="button" class="main" data-a="again">もう一度はしる</button><button type="button" data-a="lv">コース ${save.level} にもどる</button></div>`,
      { again: () => { close(); begin('daily'); }, lv: () => { close(); begin('level'); } });
      return;
    }
    const lv = st.level, got = Math.max(1, Math.round((win ? E.reward(lv, st.mult) : E.reward(lv, 0.8 * st.z / st.len)) * inc));
    save.coins += got; save.stats.coins += got;
    if (win) { save.level = lv + 1; save.stats.clear++; }
    persist(); cloudNow(); hud();
    if (win) dialog(`${art()}
      <h2>コース ${lv} クリア</h2>
      <div class="nums"><div><span>のこった数</span><b>${fmtN(st.final || st.count)}</b></div><div><span>${st.boss ? '王さま' : '階段'}</span><b>×${st.mult.toFixed(1)}</b></div><div><span>たね</span><b>＋${fmtN(got)}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="next">つぎのコースへ</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { close(); begin('level'); }, menu: () => { begin('level'); showMenu(false); } });
    else dialog(`<div class="art"><span data-pic="crow:90"></span></div>
      <h2>ざんねん</h2>
      <p>${Math.floor(Math.min(1, st.z / st.len) * 100)}% まで進みました。たねを <b>${fmtN(got)}</b> もらいました。</p>
      <p class="sub">たねで「はじめの数」を増やすと、楽になります</p>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度はしる</button><button type="button" data-a="menu">メニュー</button></div>`,
    { again: () => { close(); begin('level'); }, menu: () => { begin('level'); showMenu(false); } });
  }

  // 新しいコースのスタートの前に立つ
  function begin(mode) {
    st = mode === 'daily' ? E.newRun({ day: today(), start: E.DAILY_START }) : E.newRun({ level: save.level, start: 1 + save.up.start });
    save.mode = mode; tx = 0; drag = null; camY = 0; endT = 0; acc = 0; dispN = st.count; parts.length = pops.length = 0;
    $('bar').style.width = '0'; hud();
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
    try { await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('warawara');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/warawara') : null;
  }
  const progress = (x) => (x.level || 1) * 1e7 + Math.min(9e6, (x.stats && x.stats.coins) || 0) + ((x.daily && x.daily.days) || 0) * 0.001;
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
          while (st.status !== 'ready') await sleep(300);
          save = merge(remote);
          localSave();
          soundLabel();
          begin('level');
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
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    soundLabel(); layout();
    new ResizeObserver(layout).observe($('stage'));
    begin('level');
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
