// わらわらぴよ：絵（すべて canvas で描く。画像ファイルは使わない）
window.Art = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  // きせかえ：名前・からだの色・かげの色・かざり・ねだん
  const SKINS = [
    ['ひよこ', '#ffd93b', '#e8a800', '', 0], ['しろぴよ', '#fffdf4', '#cfc6ae', '', 200], ['いちごぴよ', '#ff6b81', '#c9304b', 'berry', 400],
    ['リボンぴよ', '#ffc2dc', '#d9789f', 'ribbon', 600], ['むぎわらぴよ', '#ffd93b', '#e8a800', 'straw', 900], ['そらぴよ', '#8fd3ff', '#3d8fc9', 'cloud', 1200],
    ['かえるぴよ', '#8ddc5a', '#4a9a24', 'frog', 1600], ['おはなぴよ', '#ffe88a', '#d9a520', 'flower', 2000], ['ぶどうぴよ', '#b48cf2', '#7146bd', 'leaf', 2600],
    ['おまつりぴよ', '#ffb35c', '#d06f12', 'band', 3300], ['サンタぴよ', '#fff2dc', '#cfb48a', 'santa', 4200], ['おうさまぴよ', '#ffe14d', '#c98a00', 'crown', 6000]
  ];

  // ---------- 絵 ----------
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const oval = (g, x, y, rx, ry, c, rot) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  // ひよこ。原点は足もと、R はからだの半径
  function chick(g, R, skin, front, f, job) {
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
    // 役わりのしるし
    if (job === 'big') { g.strokeStyle = '#e23b3b'; g.lineWidth = R * 0.24; g.beginPath(); g.arc(0, y - R * 0.05, R * 0.88, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); if (!front) for (const q of [-1, 1]) oval(g, R * 0.1 + q * R * 0.2, y - R * 0.72, R * 0.2, R * 0.1, '#e23b3b', q * 0.6); }
    if (job === 'seed') { oval(g, 0, y + R * 0.42, R * 0.42, R * 0.36, '#8a5a2c'); oval(g, 0, y + R * 0.36, R * 0.34, R * 0.26, '#c98f4e'); for (const q of [-1, 0, 1]) oval(g, q * R * 0.16, y + R * 0.3, R * 0.08, R * 0.13, '#3f3320'); }
    if (job === 'wing') for (const q of [-1, 1]) { for (let i = 0; i < 3; i++) oval(g, q * R * (0.95 + i * 0.14), y - R * (0.25 - i * 0.24), R * 0.46, R * 0.18, i % 2 ? '#e4f3ff' : '#fff', q * (-0.7 + i * 0.35) - q * f * 0.2); }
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
  const chickSp = (skin, front, f, job) => sprite(`c${skin}${front ? 'f' : 'b'}${f}${job || ''}`, 112, 112, (g) => { g.translate(56, 104); chick(g, 32, skin, front, f, job); });
  const crowSp = (f) => sprite('k' + f, 96, 112, (g) => { g.translate(48, 104); crow(g, 32, f); });
  const eyes = (g, R, y, gap, col, mad) => { for (const s of [-1, 1]) {
    oval(g, s * R * gap, y, R * 0.2, R * 0.21, '#fff'); oval(g, s * R * (gap - 0.04), y + R * 0.03, R * 0.1, R * 0.13, col);
    if (mad) { g.strokeStyle = '#2a1a10'; g.lineWidth = R * 0.1; g.beginPath(); g.moveTo(s * R * (gap + 0.24), y - R * 0.32); g.lineTo(s * R * (gap - 0.18), y - R * 0.16); g.stroke(); }
  } };
  const tri = (g, a, c) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.lineTo(a[4], a[5]); g.closePath(); g.fillStyle = c; g.fill(); };
  // ボス5種（正面。原点は足もと、R はからだの半径）
  function boss(g, R, kind, f) {
    if (kind === 'king') return crow(g, R, f, true);
    g.lineJoin = g.lineCap = 'round';
    const y = -R * 1.05;
    if (kind === 'owl') {
      for (const s of [-1, 1]) { oval(g, s * R * 0.35, -R * 0.08, R * 0.24, R * 0.12, '#e79a2c'); oval(g, s * R * 0.98, y + R * 0.05, R * 0.28, R * 0.7, '#5b3b22', -s * (0.3 + 0.25 * f)); tri(g, [s * R * 0.85, y - R * 0.45, s * R * 0.8, y - R * 1.25, s * R * 0.25, y - R * 0.85], '#5b3b22'); }
      oval(g, 0, y, R, R * 1.02, '#5b3b22'); oval(g, 0, y - R * 0.03, R * 0.92, R * 0.94, '#8d6138'); oval(g, 0, y + R * 0.45, R * 0.62, R * 0.48, '#e9cfa2');
      for (let i = 0; i < 5; i++) oval(g, ((i % 3) - 1) * R * 0.3 + (i > 2 ? R * 0.15 : 0), y + R * (i > 2 ? 0.62 : 0.4), R * 0.09, R * 0.06, '#a97b48');
      for (const s of [-1, 1]) { oval(g, s * R * 0.38, y - R * 0.25, R * 0.4, R * 0.4, '#f3dfba'); g.strokeStyle = '#ffcf3f'; g.lineWidth = R * 0.08; g.beginPath(); g.arc(s * R * 0.38, y - R * 0.25, R * 0.32, 0, TAU); g.stroke(); }
      eyes(g, R, y - R * 0.24, 0.38, '#2a1a10', true); tri(g, [-R * 0.13, y - R * 0.12, R * 0.13, y - R * 0.12, 0, y + R * 0.2], '#e79a2c');
      g.fillStyle = '#2b2d4e'; g.fillRect(-R * 0.42, y - R * 1.12, R * 0.84, R * 0.2); tri(g, [-R * 0.85, y - R * 1.14, R * 0.85, y - R * 1.14, 0, y - R * 1.42], '#3b3f70'); tri(g, [-R * 0.85, y - R * 1.14, R * 0.85, y - R * 1.14, 0, y - R * 0.92], '#3b3f70');
    } else if (kind === 'boar') {
      for (const s of [-1, 1]) { oval(g, s * R * 0.5, -R * 0.12 - (f * s > 0 ? R * 0.12 : 0), R * 0.22, R * 0.2, '#4a2f20'); tri(g, [s * R * 0.4, y - R * 0.75, s * R * 0.95, y - R * 1.05, s * R * 0.85, y - R * 0.4], '#6d4630'); }
      oval(g, 0, y, R * 1.12, R * 0.98, '#6d4630'); oval(g, 0, y - R * 0.03, R * 1.03, R * 0.9, '#96653f');
      for (let i = -2; i <= 2; i++) tri(g, [i * R * 0.2 - R * 0.12, y - R * 0.78, i * R * 0.2 + R * 0.12, y - R * 0.78, i * R * 0.24, y - R * 1.18], '#4a2f20');
      eyes(g, R, y - R * 0.25, 0.46, '#2a1a10', true);
      oval(g, 0, y + R * 0.28, R * 0.52, R * 0.38, '#f0b79a'); for (const s of [-1, 1]) { oval(g, s * R * 0.18, y + R * 0.26, R * 0.09, R * 0.14, '#a8583f'); g.beginPath(); g.moveTo(s * R * 0.5, y + R * 0.45); g.quadraticCurveTo(s * R * 0.95, y + R * 0.4, s * R * 0.86, y - R * 0.05); g.quadraticCurveTo(s * R * 0.72, y + R * 0.2, s * R * 0.44, y + R * 0.22); g.closePath(); g.fillStyle = '#fffbe8'; g.fill(); }
    } else if (kind === 'cat') {
      g.strokeStyle = '#d97a2a'; g.lineWidth = R * 0.24; g.beginPath(); g.moveTo(R * 0.8, y + R * 0.6); g.quadraticCurveTo(R * 1.5, y + R * 0.3, R * (1.15 + 0.1 * f), y - R * 0.5); g.stroke();
      for (const s of [-1, 1]) { oval(g, s * R * 0.42, -R * 0.12, R * 0.28, R * 0.18, '#fff'); tri(g, [s * R * 0.95, y - R * 0.35, s * R * 0.86, y - R * 1.2, s * R * 0.2, y - R * 0.8], '#d97a2a'); tri(g, [s * R * 0.8, y - R * 0.5, s * R * 0.77, y - R * 1.0, s * R * 0.38, y - R * 0.78], '#ffb9b0'); }
      oval(g, 0, y, R * 1.05, R * 0.98, '#d97a2a'); oval(g, 0, y - R * 0.03, R * 0.97, R * 0.9, '#ffa64f');
      g.strokeStyle = '#d97a2a'; g.lineWidth = R * 0.11; for (const i of [-1, 0, 1]) { g.beginPath(); g.moveTo(i * R * 0.24, y - R * 0.86); g.lineTo(i * R * 0.2, y - R * 0.55); g.stroke(); }
      oval(g, 0, y + R * 0.32, R * 0.5, R * 0.36, '#fff'); eyes(g, R, y - R * 0.16, 0.42, '#2e6b2a', true);
      tri(g, [-R * 0.1, y + R * 0.1, R * 0.1, y + R * 0.1, 0, y + R * 0.22], '#ff7f8f'); g.strokeStyle = '#7a4a2a'; g.lineWidth = R * 0.05;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, y + R * 0.22); g.quadraticCurveTo(s * R * 0.12, y + R * 0.42, s * R * 0.26, y + R * 0.3); g.stroke(); for (const q of [0.2, 0.34]) { g.beginPath(); g.moveTo(s * R * 0.55, y + R * q); g.lineTo(s * R * 1.12, y + R * (q * 1.5 - 0.12)); g.stroke(); } }
      crown(g, 0, y - R * 0.78, R * 0.34);
    } else {
      g.fillStyle = '#e8742c'; for (const s of [-1, 1]) { oval(g, s * R * 1.0, y + R * 0.1, R * 0.34, R * 0.75, '#c95a1c', s * (0.5 + 0.15 * f)); oval(g, s * R * 1.24, y - R * 0.42, R * 0.2, R * 0.26, '#fff', s * 0.5); }
      for (const s of [-1, 1]) { oval(g, s * R * 0.36, -R * 0.1, R * 0.24, R * 0.16, '#3a2a30'); tri(g, [s * R * 0.92, y - R * 0.3, s * R * 0.78, y - R * 1.28, s * R * 0.2, y - R * 0.8], '#c95a1c'); tri(g, [s * R * 0.82, y - R * 0.72, s * R * 0.78, y - R * 1.28, s * R * 0.52, y - R * 0.98], '#3a2a30'); }
      oval(g, 0, y, R, R * 0.98, '#c95a1c'); oval(g, 0, y - R * 0.03, R * 0.92, R * 0.9, '#f28a3c');
      for (const s of [-1, 1]) oval(g, s * R * 0.42, y + R * 0.3, R * 0.44, R * 0.4, '#fff'); oval(g, 0, y + R * 0.4, R * 0.4, R * 0.3, '#fff');
      g.strokeStyle = '#3a2a30'; g.lineWidth = R * 0.11; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * R * 0.4, y - R * 0.02, R * 0.19, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      oval(g, 0, y + R * 0.24, R * 0.12, R * 0.09, '#3a2a30');
      g.save(); g.translate(R * 0.1, y - R * 0.86); g.rotate(0.12); g.fillStyle = '#4a2f7a'; g.fillRect(-R * 0.32, -R * 0.55, R * 0.64, R * 0.55); g.fillStyle = '#ffd447'; g.fillRect(-R * 0.32, -R * 0.18, R * 0.64, R * 0.14); oval(g, 0, 0, R * 0.54, R * 0.11, '#4a2f7a'); g.restore();
    }
  }
  const bossSp = (kind, f) => sprite('B' + kind + f, 360, 400, (g) => { g.translate(180, 384); boss(g, 118, kind, f); });

  // なかま（いっしょに走る鳥）
  function friend(g, R, kind, front, f) {
    const C = { hen: ['#fff', '#d8d2c4'], duck: ['#3fae74', '#27794e'], dove: ['#b9cbe6', '#7f96bd'], owl: ['#a87848', '#6f4a28'], swallow: ['#3a55a8', '#22336e'], ostrich: ['#4a4152', '#2c2633'], peacock: ['#2f8fd0', '#1c5c94'] }[kind];
    g.lineJoin = g.lineCap = 'round';
    const y = -R * 1.12, tall = kind === 'ostrich';
    if (kind === 'peacock') for (let i = -4; i <= 4; i++) { const a = i * 0.32, x = Math.sin(a) * R * 1.65, q = y - Math.cos(a) * R * 1.35; g.strokeStyle = '#2f9a6a'; g.lineWidth = R * 0.26; g.beginPath(); g.moveTo(0, y); g.lineTo(x, q); g.stroke(); oval(g, x, q, R * 0.24, R * 0.28, '#48c48a', a); oval(g, x, q, R * 0.12, R * 0.14, '#ffd447'); }
    g.strokeStyle = '#ff8a1c'; g.lineWidth = R * 0.2;
    for (const s of [-1, 1]) { const u = f * s > 0 ? R * 0.22 : 0; g.beginPath(); g.moveTo(s * R * 0.35, -R * 0.4); g.lineTo(s * R * 0.35, -R * 0.05 - u); g.stroke(); }
    oval(g, 0, y, R * 1.02, R * 0.98, C[1]); oval(g, 0, y - R * 0.04, R * 0.92, R * 0.88, C[0]);
    for (const s of [-1, 1]) oval(g, s * R * 0.92, y + R * 0.05, R * 0.24, R * 0.52, C[1], -s * (0.35 + 0.35 * Math.abs(f)));
    let hy = y - R * 0.05;
    if (tall) { g.strokeStyle = '#f2b8a0'; g.lineWidth = R * 0.3; g.beginPath(); g.moveTo(0, y - R * 0.6); g.lineTo(0, y - R * 1.55); g.stroke(); hy = y - R * 1.7; oval(g, 0, hy, R * 0.46, R * 0.4, '#f2b8a0'); for (const q of [-1, 1]) oval(g, q * R * 0.95, y + R * 0.3, R * 0.24, R * 0.3, '#fff'); }
    if (kind === 'duck') { oval(g, 0, y + R * 0.4, R * 0.75, R * 0.45, '#f1e8d6'); g.strokeStyle = '#fff'; g.lineWidth = R * 0.12; g.beginPath(); g.arc(0, y - R * 0.3, R * 0.84, 0.35, Math.PI - 0.35); g.stroke(); }
    if (kind === 'swallow') oval(g, 0, y + R * 0.42, R * 0.6, R * 0.4, '#fff');
    if (kind === 'hen') for (const i of [-1, 0, 1]) oval(g, i * R * 0.22, y - R * 0.98, R * 0.18, R * 0.24, '#e5383b');
    if (kind === 'owl') for (const s of [-1, 1]) tri(g, [s * R * 0.75, y - R * 0.5, s * R * 0.68, y - R * 1.2, s * R * 0.2, y - R * 0.85], C[1]);
    if (kind === 'peacock') for (const i of [-1, 0, 1]) { g.strokeStyle = C[1]; g.lineWidth = R * 0.07; g.beginPath(); g.moveTo(0, y - R * 0.85); g.lineTo(i * R * 0.22, y - R * 1.2); g.stroke(); oval(g, i * R * 0.22, y - R * 1.22, R * 0.09, R * 0.09, '#ffd447'); }
    if (front) {
      const w = tall ? 0.2 : 0.34;
      for (const s of [-1, 1]) { if (kind === 'owl') oval(g, s * R * 0.36, hy - R * 0.02, R * 0.32, R * 0.32, '#f3dfba'); oval(g, s * R * w, hy, R * 0.12, R * 0.15, '#2a1a10'); oval(g, s * R * w + R * 0.04, hy - R * 0.05, R * 0.045, R * 0.045, '#fff'); }
      if (kind === 'duck') oval(g, 0, hy + R * 0.24, R * 0.32, R * 0.13, '#ffb52e'); else tri(g, [-R * 0.16, hy + R * 0.12, R * 0.16, hy + R * 0.12, 0, hy + R * 0.36], '#ff8a1c');
    } else oval(g, 0, y + R * 0.5, R * 0.3, R * 0.24, C[1]);
  }
  const friendSp = (kind, front, f) => sprite('F' + kind + (front ? 'f' : 'b') + f, 140, 150, (g) => { g.translate(70, 144); friend(g, 34, kind, front, f); });

  // しかけの絵（100×100。原点は左上）
  const THINGS = {
    coin: (g) => { oval(g, 50, 52, 26, 40, '#7a4a10', 0.35); oval(g, 48, 50, 22, 36, '#ffd447', 0.35); g.strokeStyle = '#c98a12'; g.lineWidth = 5; for (const x of [-9, 0, 9]) { g.beginPath(); g.moveTo(48 + x + 9, 24 + Math.abs(x)); g.quadraticCurveTo(48 + x * 1.5, 50, 48 + x - 9, 76 - Math.abs(x)); g.stroke(); } oval(g, 40, 36, 5, 9, '#fff8', 0.35); },
    star: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 20 : 44; g.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#d97a00'; g.stroke(); const q = g.createLinearGradient(10, 10, 90, 90); q.addColorStop(0, '#ff8ab8'); q.addColorStop(0.5, '#ffe14d'); q.addColorStop(1, '#6fd0ff'); g.fillStyle = q; g.fill(); oval(g, 41, 50, 4, 7, '#4a2a10'); oval(g, 59, 50, 4, 7, '#4a2a10'); },
    bub: (g) => { oval(g, 50, 50, 44, 44, 'rgba(150,215,255,.55)'); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(50, 50, 42, 0, TAU); g.stroke(); oval(g, 34, 32, 12, 7, '#fff', -0.7); oval(g, 68, 68, 5, 4, '#fff', -0.7); },
    mag: (g) => { g.lineCap = 'butt'; for (const [c, w] of [['#8f1430', 32], ['#f04a5e', 23]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(24, 88); g.lineTo(24, 46); g.arc(50, 46, 26, Math.PI, 0); g.lineTo(76, 88); g.stroke(); } g.fillStyle = '#eef3f8'; g.fillRect(13, 72, 23, 17); g.fillRect(65, 72, 23, 17); },
    acorn: (g) => { oval(g, 50, 58, 32, 36, '#7a4a1c'); oval(g, 48, 56, 27, 31, '#b97a35'); oval(g, 50, 34, 37, 21, '#5b3a18'); g.fillStyle = '#5b3a18'; g.fillRect(46, 4, 8, 14); oval(g, 38, 60, 6, 10, '#e2ac66'); },
    paw: (g) => { rr(g, 26, -30, 48, 90, 20); g.fillStyle = '#d97a2a'; g.fill(); rr(g, 31, -30, 38, 90, 17); g.fillStyle = '#ffa64f'; g.fill(); oval(g, 50, 66, 40, 31, '#d97a2a'); oval(g, 50, 65, 36, 27, '#fff'); oval(g, 50, 74, 15, 11, '#ff9aa5'); for (const [x, y] of [[24, 60], [40, 50], [60, 50], [76, 60]]) oval(g, x, y, 7, 8, '#ff9aa5'); },
    nest: (g) => { oval(g, 50, 72, 47, 24, '#7a4f22'); oval(g, 50, 64, 40, 15, '#4f3214'); for (const [x, c] of [[30, '#ffe9b0'], [50, '#ffd0dc'], [70, '#c8ecff']]) oval(g, x, 54, 13, 18, c); g.strokeStyle = '#b98445'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(6 + i * 11, 70 + (i % 2) * 8); g.lineTo(26 + i * 9, 84 - (i % 3) * 6); g.stroke(); } },
    cloud: (g) => { for (const [x, y, r] of [[30, 56, 22], [54, 46, 28], [74, 60, 18]]) oval(g, x, y, r, r * 0.85, '#8fb3cc'); for (const [x, y, r] of [[30, 54, 19], [54, 44, 25], [74, 58, 15]]) oval(g, x, y, r, r * 0.85, '#fff'); oval(g, 44, 44, 3, 5, '#345'); oval(g, 62, 44, 3, 5, '#345'); oval(g, 53, 59, 6, 7, '#6a93b0'); oval(g, 37, 54, 5, 3, '#ffb3bd'); oval(g, 69, 54, 5, 3, '#ffb3bd'); }
  };
  const thing = (k) => sprite('t' + k, 100, 100, THINGS[k]);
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
    sakura: (g) => { g.fillStyle = '#8a5a4a'; g.fillRect(44, 78, 12, 42); oval(g, 50, 50, 40, 40, '#f08cb0'); oval(g, 46, 44, 34, 32, '#ffb8d0'); for (const [x, y] of [[30, 40], [56, 30], [66, 54], [40, 62]]) oval(g, x, y, 6, 5, '#fff'); },
    cake: (g) => { tri(g, [22, 78, 78, 78, 70, 120], '#e2a05a'); tri(g, [22, 78, 70, 120, 30, 120], '#e2a05a'); oval(g, 50, 74, 34, 18, '#ff9fc4'); oval(g, 50, 58, 25, 15, '#ffb9d4'); oval(g, 50, 44, 14, 10, '#ffd3e4'); oval(g, 50, 30, 9, 9, '#e8203f'); for (const [x, y] of [[30, 72], [46, 64], [66, 70], [58, 52]]) oval(g, x, y, 3, 2, '#fff7a0'); },
    candy: (g) => { g.fillStyle = '#fff'; g.fillRect(47, 60, 6, 60); oval(g, 50, 44, 30, 30, '#fff'); g.strokeStyle = '#ff6fa3'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 14; a += 0.3) g.lineTo(50 + Math.cos(a) * a * 1.9, 44 + Math.sin(a) * a * 1.9); g.stroke(); },
    lamp: (g) => { g.fillStyle = '#3a3560'; g.fillRect(46, 50, 8, 70); oval(g, 50, 40, 34, 34, '#ffe88a33'); oval(g, 50, 40, 17, 18, '#fff3b0'); }
  };
  const THEMES = [
    { sky: ['#7fd0f7', '#e4f8ff'], hill: '#8fd68a', grass: ['#8ed35f', '#7fc653'], road: ['#f5dba4', '#edce8f'], edge: '#fff7df', deco: ['tree', 'flower', 'tree', 'berry'] },
    { sky: ['#4fc3e8', '#d6f6f4'], hill: '#4aa8d8', grass: ['#fbe7b0', '#f5dc9c'], road: ['#e9b978', '#e0ab66'], edge: '#fff', deco: ['palm', 'shell', 'palm', 'flower'] },
    { sky: ['#ffb36b', '#ffe9c4'], hill: '#d98a4a', grass: ['#d9b04c', '#cfa33e'], road: ['#c98f5e', '#bf8352'], edge: '#ffe6c0', deco: ['maple', 'shroom', 'maple', 'flower'] },
    { sky: ['#9cc9ee', '#f2f9ff'], hill: '#c5dbee', grass: ['#f4f9ff', '#e6f0fa'], road: ['#b9d3ea', '#abc8e2'], edge: '#fff', deco: ['fir', 'snowman', 'fir', 'fir'] },
    { sky: ['#1d2058', '#6b4f9e'], hill: '#2e2a68', grass: ['#3a6b66', '#33605c'], road: ['#8d7fb8', '#8173ad'], edge: '#e6dcff', deco: ['lamp', 'tree', 'shroom', 'lamp'], night: true },
    { sky: ['#ffc7dc', '#fff3f7'], hill: '#c9e6a8', grass: ['#b8e08a', '#abd67c'], road: ['#f7e3d4', '#efd6c4'], edge: '#ff9fc0', deco: ['sakura', 'sakura', 'flower', 'sakura'] },
    { sky: ['#a9e3f5', '#fff0fa'], hill: '#ffc6de', grass: ['#fbd3e6', '#f7c4dc'], road: ['#c98a5c', '#bd7d50'], edge: '#fff', deco: ['cake', 'candy', 'cake', 'candy'] }
  ];

  return { SKINS, THEMES, DECO, rr, oval, tri, chick, crow, crown, boss, friend, sprite, chickSp, crowSp, bossSp, friendSp, thing };
})();
