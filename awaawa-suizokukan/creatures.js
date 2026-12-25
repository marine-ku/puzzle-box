// あわあわ水族館：いきものの絵（canvas で描く）と図鑑のデータ
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, INK = '#1f2440';
  const el = (g, x, y, a, b, c, r) => { g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), r || 0, 0, TAU); g.fillStyle = c; g.fill(); };
  const pa = (g, d, c, w, s) => { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (w) { g.lineWidth = w; g.strokeStyle = s; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
  let dark = false;   // 体が暗い色のときは、目と口を明るくする
  function eye(g, x, y, r, white) { if (white || dark) el(g, x, y, r * 1.6, r * 1.6, '#fff'); el(g, x, y, r, r * 1.12, INK); el(g, x + r * 0.32, y - r * 0.4, r * 0.38, r * 0.38, '#fff'); }
  function smile(g, x, y, w) { g.beginPath(); g.arc(x, y - w * 0.4, w, 0.2 * Math.PI, 0.8 * Math.PI); g.strokeStyle = dark ? '#fff' : INK; g.lineWidth = Math.max(0.05, w * 0.3); g.lineCap = 'round'; g.stroke(); }
  function cheeks(g, x, y, d) { for (const s of [-1, 1]) el(g, x + s * d, y, 0.11, 0.07, 'rgba(255,90,120,.45)'); }
  // もよう：g はすでに体の形で切り抜いてある
  function pattern(g, p, o) {
    if (p === 'stripe') { for (const x of [-0.42, 0.08]) { pa(g, `M${x} -1Q${x + 0.16} 0 ${x} 1`, null, 0.24, o.b); pa(g, `M${x} -1Q${x + 0.16} 0 ${x} 1`, null, 0.17, o.l); } }
    if (p === 'dots') for (const [x, y, r] of [[-0.45, -0.25, 0.1], [-0.15, -0.38, 0.08], [-0.2, 0.02, 0.11], [0.12, -0.2, 0.07], [-0.5, 0.2, 0.08], [0.02, 0.32, 0.08], [0.45, -0.42, 0.06]]) el(g, x, y, r, r, o.b);
    if (p === 'stars') for (const [x, y, r] of [[-0.45, -0.2, 0.09], [-0.1, -0.35, 0.07], [-0.2, 0.08, 0.06], [0.2, -0.25, 0.05], [-0.62, 0.12, 0.05], [0.05, 0.25, 0.06], [0.42, -0.4, 0.05]]) { pa(g, `M${x} ${y - r * 1.6}Q${x} ${y} ${x + r * 1.6} ${y}Q${x} ${y} ${x} ${y + r * 1.6}Q${x} ${y} ${x - r * 1.6} ${y}Q${x} ${y} ${x} ${y - r * 1.6}Z`, '#fff6b0'); }
    if (p === 'rainbow') ['#ff7d8c', '#ffb35c', '#ffe26b', '#8ce38f', '#74c7ff', '#b795ff'].forEach((c, k) => { g.fillStyle = c; g.fillRect(-1.1 + k * 0.36, -1.1, 0.38, 2.2); });
  }
  const clipBody = (g, d, o, p) => { pa(g, d, o.a); if (p || o.p) { g.save(); g.clip(new Path2D(d)); pattern(g, p || o.p, o); g.restore(); } };
  const DRAW = {
    fish(g, o, t) {
      const k = Math.sin(t * 7) * 0.12;
      pa(g, `M-0.5 0L${-1} ${-0.45 + k}Q${-0.82} ${k} ${-1} ${0.45 + k}Z`, o.b);
      pa(g, 'M-0.35 -0.45Q0 -0.95 0.4 -0.45Z', o.b); pa(g, 'M-0.2 0.45Q-0.05 0.8 0.2 0.5Z', o.b);
      clipBody(g, 'M0.95 0.02C0.75 -0.75 -0.3 -0.75 -0.65 0C-0.3 0.75 0.75 0.72 0.95 0.02Z', o);
      el(g, -0.05, 0.14, 0.2, 0.12, o.b, 0.4 + k);
      eye(g, 0.5, -0.1, 0.12, true); smile(g, 0.74, 0.16, 0.1); el(g, 0.42, 0.2, 0.1, 0.06, 'rgba(255,90,120,.45)');
    },
    puffer(g, o, t) {
      const s = 1 + Math.sin(t * 2.5) * 0.04;
      for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + 0.2; pa(g, `M${Math.cos(a - 0.12) * 0.6} ${Math.sin(a - 0.12) * 0.6}L${Math.cos(a) * 0.92 * s} ${Math.sin(a) * 0.92 * s}L${Math.cos(a + 0.12) * 0.6} ${Math.sin(a + 0.12) * 0.6}Z`, o.b); }
      for (const q of [-1, 1]) el(g, q * 0.8, 0.12, 0.2, 0.13, o.b, q * (0.5 + Math.sin(t * 9) * 0.3));
      clipBody(g, 'M-0.72 0A0.72 0.7 0 1 1 0.72 0A0.72 0.7 0 1 1 -0.72 0Z', o);
      el(g, 0, 0.36, 0.5, 0.28, o.l); eye(g, -0.3, -0.12, 0.12, true); eye(g, 0.3, -0.12, 0.12, true); el(g, 0, 0.14, 0.1, 0.08, '#e0566f'); cheeks(g, 0, 0.1, 0.5);
    },
    whale(g, o, t) {
      const k = Math.sin(t * 3) * 0.1;
      pa(g, `M-0.62 0.1Q-0.85 ${-0.05 + k} -0.82 ${-0.3 + k}Q-1.12 ${-0.5 + k} -1.02 ${-0.72 + k}Q-0.8 ${-0.7 + k} -0.72 ${-0.42 + k}Q-0.6 ${-0.72 + k} -0.4 ${-0.7 + k}Q-0.38 ${-0.42 + k} -0.6 ${-0.28 + k}Q-0.55 -0.1 -0.35 -0.1Z`, o.a);
      const d = 'M0.98 0.1C0.98 -0.65 -0.1 -0.68 -0.35 -0.15C-0.45 0 -0.6 0 -0.75 0.05C-0.6 0.75 0.1 0.8 0.45 0.7C0.8 0.62 0.98 0.4 0.98 0.1Z';
      clipBody(g, d, o); g.save(); g.clip(new Path2D(d)); el(g, 0.35, 0.72, 0.85, 0.38, o.l); g.restore();
      el(g, 0.12, 0.5, 0.24, 0.11, o.b, 0.6 + k); eye(g, 0.55, 0.02, 0.1); smile(g, 0.78, 0.18, 0.1); el(g, 0.5, 0.22, 0.1, 0.06, 'rgba(255,90,120,.45)');
      pa(g, 'M0.3 -0.6Q0.3 -0.85 0.12 -0.88M0.3 -0.6Q0.32 -0.88 0.52 -0.88', null, 0.07, '#e4f7ff');
    },
    jelly(g, o, t) {
      for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.28, k = Math.sin(t * 3 + i) * 0.14; pa(g, `M${x} 0.1Q${x + 0.14 + k} 0.4 ${x + k * 0.5} 0.62T${x + k} 0.98`, null, 0.12, i % 2 ? o.b : o.l); }
      clipBody(g, 'M-0.75 0.12C-0.78 -1.05 0.78 -1.05 0.75 0.12Q0.62 0.3 0.5 0.12Q0.37 0.3 0.25 0.12Q0.12 0.3 0 0.12Q-0.12 0.3 -0.25 0.12Q-0.37 0.3 -0.5 0.12Q-0.62 0.3 -0.75 0.12Z', o);
      el(g, -0.32, -0.45, 0.16, 0.09, 'rgba(255,255,255,.65)', -0.6);
      eye(g, -0.22, -0.18, 0.09); eye(g, 0.22, -0.18, 0.09); smile(g, 0, -0.04, 0.09); cheeks(g, 0, -0.03, 0.42);
    },
    crab(g, o, t) {
      const k = Math.sin(t * 5) * 0.08;
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) pa(g, `M${s * 0.5} ${0.25 + i * 0.1}Q${s * 0.85} ${0.2 + i * 0.16} ${s * (0.9 - i * 0.12)} ${0.52 + i * 0.13 + (i % 2 ? k : -k)}`, null, 0.1, o.b);
        pa(g, `M${s * 0.55} 0.05Q${s * 0.85} -0.05 ${s * 0.74} ${-0.35 + k}`, null, 0.14, o.b);
        g.save(); g.translate(s * 0.72, -0.5 + k); g.rotate(s * 0.25); el(g, 0, 0, 0.27, 0.27, o.a); pa(g, `M0 -0.02L${-0.13} -0.36L0.13 -0.36Z`, o.hole || o.b); g.restore();
        pa(g, `M${s * 0.2} -0.2L${s * 0.23} -0.5`, null, 0.08, o.b); eye(g, s * 0.24, -0.54, 0.1, true);
      }
      clipBody(g, 'M-0.68 0.15C-0.65 -0.45 0.65 -0.45 0.68 0.15C0.6 0.75 -0.6 0.75 -0.68 0.15Z', o);
      smile(g, 0, 0.2, 0.14); cheeks(g, 0, 0.14, 0.42);
    },
    star(g, o, t) {
      g.save(); g.rotate(Math.sin(t * 1.5) * 0.12); let d = '';
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, b = a + TAU / 10, c = a - TAU / 10; const P = (q, r) => `${(Math.cos(q) * r).toFixed(3)} ${(Math.sin(q) * r).toFixed(3)}`; d += `${i ? 'L' : 'M'}${P(c, 0.48)}L${P(a - 0.14, 0.9)}Q${P(a, 1.06)} ${P(a + 0.14, 0.9)}L${P(b, 0.48)}`; }
      d += 'Z'; pa(g, d, o.a, 0.16, o.a); clipBody(g, d, o);
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; for (const r of [0.56, 0.78]) el(g, Math.cos(a) * r, Math.sin(a) * r, 0.06, 0.06, o.b); }
      eye(g, -0.18, -0.06, 0.09); eye(g, 0.18, -0.06, 0.09); smile(g, 0, 0.1, 0.1); cheeks(g, 0, 0.1, 0.33); g.restore();
    },
    turtle(g, o, t) {
      const k = Math.sin(t * 4) * 0.22;
      el(g, 0.3, 0.5, 0.32, 0.14, o.l, 1 + k); el(g, -0.42, 0.45, 0.24, 0.11, o.l, 2 - k); pa(g, 'M-0.6 0.2L-0.95 0.3L-0.65 0.38Z', o.l);
      el(g, 0.74, 0.02, 0.27, 0.25, o.l); eye(g, 0.8, -0.04, 0.08); smile(g, 0.88, 0.12, 0.07);
      const d = 'M-0.75 0.28C-0.75 -0.75 0.55 -0.8 0.6 0.28Q0 0.5 -0.75 0.28Z'; clipBody(g, d, o);
      g.save(); g.clip(new Path2D(d)); if (!o.p) pa(g, 'M-0.32 -0.6L-0.4 -0.1L-0.62 0.1M-0.4 -0.1L0.18 -0.1L0.12 -0.6M0.18 -0.1L0.45 0.12M-0.12 -0.1L-0.12 0.4', null, 0.08, o.b); pa(g, 'M-0.8 0.24Q0 0.46 0.7 0.24', null, 0.12, o.b); g.restore();
    },
    octo(g, o, t) {
      for (let i = 0; i < 5; i++) { const x = -0.5 + i * 0.25, k = Math.sin(t * 3 + i * 1.3) * 0.1; pa(g, `M${x * 0.8} 0.2Q${x * 1.1} 0.6 ${x * 1.55 + k} 0.82`, null, 0.24, i % 2 ? o.b : o.a); }
      clipBody(g, 'M-0.62 0.2C-0.95 -1.15 0.95 -1.15 0.62 0.2Q0.4 0.5 0 0.5Q-0.4 0.5 -0.62 0.2Z', o);
      el(g, -0.32, -0.55, 0.15, 0.08, 'rgba(255,255,255,.5)', -0.6);
      eye(g, -0.24, -0.08, 0.1); eye(g, 0.24, -0.08, 0.1); el(g, 0, 0.17, 0.13, 0.11, o.b); el(g, 0, 0.17, 0.065, 0.055, INK); cheeks(g, 0, 0.12, 0.42);
    },
    penguin(g, o, t) {
      const k = Math.sin(t * 5) * 0.2;
      for (const s of [-1, 1]) { el(g, s * 0.62, 0.15, 0.14, 0.38, o.b, -s * (0.35 + k)); el(g, s * 0.24, 0.86, 0.2, 0.1, '#ffae3d'); }
      clipBody(g, 'M-0.62 0.2C-0.72 -1.2 0.72 -1.2 0.62 0.2C0.62 1.05 -0.62 1.05 -0.62 0.2Z', o);
      el(g, 0, 0.38, 0.42, 0.45, o.l); el(g, -0.2, -0.22, 0.27, 0.3, o.l); el(g, 0.2, -0.22, 0.27, 0.3, o.l);
      eye(g, -0.21, -0.24, 0.09); eye(g, 0.21, -0.24, 0.09); pa(g, 'M-0.13 -0.1Q0 -0.18 0.13 -0.1L0 0.08Z', '#ffae3d'); cheeks(g, 0, -0.04, 0.36);
    },
    seal(g, o, t) {
      const k = Math.sin(t * 3) * 0.1;
      pa(g, `M-0.6 0.3Q-0.9 ${0.2 + k} -1 ${-0.12 + k}Q-0.78 ${-0.1 + k} -0.7 ${0.05 + k}Q-0.72 ${-0.15 + k} -0.6 ${-0.22 + k}Q-0.5 0 -0.4 0.1Z`, o.b);
      clipBody(g, 'M-0.75 0.35C-0.6 0 -0.2 -0.1 0 -0.35C0.15 -0.85 0.95 -0.8 0.95 -0.1C0.95 0.5 0.6 0.72 0 0.7C-0.4 0.7 -0.8 0.62 -0.75 0.35Z', o);
      el(g, 0.12, 0.62, 0.27, 0.12, o.b, 0.35 + k); el(g, 0.62, 0, 0.2, 0.14, o.l);
      eye(g, 0.36, -0.2, 0.1); eye(g, 0.8, -0.2, 0.1); el(g, 0.6, -0.06, 0.08, 0.055, INK); smile(g, 0.6, 0.08, 0.08); cheeks(g, 0.58, 0.04, 0.3);
    },
    ray(g, o, t) {
      const k = Math.sin(t * 3) * 0.14;
      pa(g, `M0 0.5Q0.1 0.8 ${k} 1.05`, null, 0.08, o.b);
      clipBody(g, `M0 -0.62Q0.35 -0.55 1 ${0.05 + k}Q0.55 0.25 0.22 0.55Q0 0.68 -0.22 0.55Q-0.55 0.25 -1 ${0.05 + k}Q-0.35 -0.55 0 -0.62Z`, o);
      el(g, 0, 0.1, 0.36, 0.38, o.l); eye(g, -0.17, -0.1, 0.09); eye(g, 0.17, -0.1, 0.09); smile(g, 0, 0.12, 0.13); cheeks(g, 0, 0.06, 0.3);
    },
    horse(g, o, t) {
      const k = Math.sin(t * 4) * 0.08;
      pa(g, `M-0.1 0.1C-0.5 0.3 -0.35 0.9 0.05 0.85C0.35 0.8 0.3 0.45 0.05 0.55`, null, 0.2, o.a);
      pa(g, `M-0.42 -0.05Q${-0.78 + k} 0.1 -0.42 0.32Z`, o.b); for (const [x, y] of [[-0.4, -0.72], [-0.52, -0.5], [-0.5, -0.26]]) el(g, x, y, 0.12, 0.09, o.b, 0.6);
      clipBody(g, 'M-0.42 0.1C-0.6 -0.25 -0.4 -0.3 -0.4 -0.55C-0.4 -1.05 0.3 -1.05 0.36 -0.6C0.16 -0.35 0.3 -0.2 0.28 0.1C0.25 0.55 -0.35 0.5 -0.42 0.1Z', o);
      pa(g, 'M0.2 -0.58L0.62 -0.52', null, 0.2, o.a); el(g, 0.02, 0.05, 0.2, 0.26, o.l); eye(g, 0.06, -0.62, 0.11, true); el(g, 0.18, -0.4, 0.09, 0.06, 'rgba(255,90,120,.45)');
    }
  };
  // 図鑑：いきもの12しゅるい×5いろ＝60。5つめは、めずらしいもの
  const KIND = {
    fish: [['くまのみ', '#ff8a2b', '#b34a00', '#fff', 'stripe'], ['なんようはぎ', '#2f7df0', '#143b94', '#ffe04d'], ['れもんうお', '#ffd831', '#c98a00', '#fff6c2'], ['さくらうお', '#ff8fb8', '#c74479', '#ffe1ec', 'dots'], ['にじうお', '#ffd0e0', '#7a5bd0', '#fff', 'rainbow']],
    crab: [['いそがに', '#f2513f', '#a3231a', '#ffd0c4'], ['あおがに', '#4a90e8', '#1d4c9c', '#cfe4ff'], ['まめがに', '#e8b66a', '#9a6a22', '#fff0d2', 'dots'], ['ももがに', '#ff93a8', '#c44a66', '#ffe3e8'], ['ほしぞらがに', '#3e3a86', '#7f78e0', '#dcd9ff', 'stars']],
    jelly: [['みずくらげ', '#cfe9ff', '#7db2e6', '#fff'], ['むらさきくらげ', '#a96cf2', '#6a2fb8', '#ead6ff'], ['あかくらげ', '#ff7f6e', '#c03c33', '#ffd8d0', 'stripe'], ['はなくらげ', '#ff9ed2', '#cc4f97', '#ffe4f3', 'dots'], ['ひかりくらげ', '#2c4f9e', '#5fe3ff', '#c9f7ff', 'stars']],
    turtle: [['あおうみがめ', '#3fae5e', '#1b6b38', '#bfe8a8'], ['あかうみがめ', '#d2744a', '#85391a', '#f6cfa4'], ['そらいろがめ', '#5cb6ea', '#23719f', '#d6f1ff'], ['きのみがめ', '#c99a3f', '#7d5a16', '#f3e2b0', 'dots'], ['にじいろがめ', '#8fe0c0', '#5a4bb0', '#ffe9b8', 'rainbow']],
    star: [['あかひとで', '#f5604e', '#a82c20', '#ffd2c8'], ['きいろひとで', '#ffcb2e', '#c08600', '#fff2b5'], ['あおひとで', '#4f8ff2', '#2453ab', '#d2e4ff'], ['ももひとで', '#ff97bd', '#cd4c82', '#ffe3ee'], ['ながれぼしひとで', '#34357e', '#ffe27a', '#fff', 'stars']],
    octo: [['まだこ', '#e8574a', '#9d2a22', '#ffd0c8'], ['みずだこ', '#d98a5a', '#8f4c22', '#ffe2cc', 'dots'], ['ぶどうだこ', '#9b63dc', '#5c2c9a', '#e6d2ff'], ['わかめだこ', '#4fb07a', '#1f6c44', '#ccf0d6'], ['ほしだこ', '#23407e', '#6f9bff', '#dbe6ff', 'stars']],
    puffer: [['はりせんぼん', '#e2bd7c', '#94692c', '#fff5e0', 'dots'], ['きいろふぐ', '#ffd43a', '#c78d00', '#fffbe0'], ['みどりふぐ', '#79c065', '#3b7a2d', '#effbe0', 'dots'], ['そらふぐ', '#74bdf0', '#2f78b0', '#f0faff'], ['にじふぐ', '#ffc0dc', '#8f63cf', '#fff', 'rainbow']],
    whale: [['しろながすくじら', '#3f7fd0', '#1d4a8c', '#dcecff'], ['まっこうくじら', '#66738c', '#39445a', '#dfe5ee'], ['しろいるか', '#eef4fa', '#a9bccf', '#ffffff'], ['さくらくじら', '#f59ab8', '#bb4f75', '#ffe9f0'], ['ほしぞらくじら', '#2c2f78', '#6d74e0', '#c9ccff', 'stars']],
    ray: [['あかえい', '#c07a4d', '#7c431f', '#ffe9d2'], ['まんた', '#33425e', '#182238', '#f2f6fb'], ['みずたまえい', '#4d9bd8', '#c5e8ff', '#eefaff', 'dots'], ['もものえい', '#ff9fb5', '#c44e70', '#ffeef2'], ['ほしえい', '#3b2f74', '#8b7be6', '#ded8ff', 'stars']],
    seal: [['ごまあざらし', '#d7dee6', '#8996a5', '#ffffff', 'dots'], ['しろあざらし', '#fbfdff', '#b9c8d6', '#ffffff'], ['はいいろあざらし', '#8f9fb2', '#56657a', '#e6ecf3'], ['ちゃいろあざらし', '#b98d66', '#75502f', '#f4e2cf'], ['あさやけあざらし', '#ffb59a', '#d9668a', '#fff0e2', 'rainbow']],
    penguin: [['こうていペンギン', '#2c3a58', '#1a2338', '#fff'], ['こがたペンギン', '#4c8ed6', '#28589a', '#fff'], ['ひなペンギン', '#a9b4c2', '#77828f', '#fff'], ['さくらペンギン', '#f08cb0', '#b84a75', '#fff'], ['ほしぞらペンギン', '#3a3186', '#6d60d8', '#ece9ff', 'stars']],
    horse: [['きいろうま', '#ffc93a', '#c27f00', '#fff2bd'], ['さんごうま', '#ff7d6e', '#be3a34', '#ffdcd4', 'dots'], ['わかばうま', '#76c36a', '#357a38', '#e2f7d6'], ['あおぞらうま', '#5fb0ee', '#256fae', '#dbf1ff'], ['りゅうぐううま', '#ffd6ec', '#7d58c8', '#fff', 'rainbow']]
  };
  const BOOK = [];
  for (const type of Object.keys(KIND)) KIND[type].forEach(([name, a, b, l, p], k) => BOOK.push({ name, type, a, b, l, p, rare: k === 4 }));
  // 仲間になる順番：ふつうのもの4つごとに、めずらしいものが1つ。同じしゅるいが続かないように並べる
  const types = ['fish', 'jelly', 'turtle', 'penguin', 'crab', 'whale', 'star', 'seal', 'octo', 'ray', 'puffer', 'horse'], ti = Object.keys(KIND), ORDER = [], rares = [];
  const normal = []; for (let k = 0; k < 4; k++) types.forEach((t, j) => normal.push(ti.indexOf(types[(j + k * 5) % 12]) * 5 + k));
  types.forEach((t) => rares.push(ti.indexOf(t) * 5 + 4));
  normal.forEach((n, i) => { ORDER.push(n); if (i % 4 === 3) ORDER.push(rares.shift()); });

  function draw(g, o, x, y, R, t, flip) { g.save(); g.translate(x, y); g.scale(flip ? -R : R, R); dark = o.p === 'stars' && o.type !== 'penguin' && o.type !== 'ray'; DRAW[o.type](g, o, t || 0); g.restore(); }
  root.Sea = { draw, BOOK, ORDER, DRAW };
})(window);
