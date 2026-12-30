// こっちむいてモアイ：立体のモアイ（WebGL）。形は計算で作る（画像なし）。高さ1、正面は +z
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  // ---------- 形づくり ----------
  // f(u,v)→[x,y,z] の面を網にする。色は col(u,v) か [r,g,b]、m=1 は石（着せかえで色が変わる）
  function surf(M, nu, nv, f, col, m) {
    const base = M.p.length / 3, e = 0.004; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), a = f(u + e, v), b = f(u - e, v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e)), s = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]; const l = Math.hypot(...n); n = l < 1e-9 ? [0, v > 0.5 ? 1 : -1, 0] : n.map((q) => q / l); const k = typeof col === 'function' ? col(u, v, p) : col; M.p.push(...p); M.n.push(...n); M.c.push(...k); M.m.push(m || 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; M.i.push(a, b, c, b, d, c); }
  }
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), mesh = () => ({ p: [], n: [], c: [], m: [], i: [] });
  const ball = (M, x, y, z, a, b, c, col, m, nu, nv) => surf(M, nu || 18, nv || 10, (u, v) => { const t = v * Math.PI, r = Math.sin(t); return [x + a * r * Math.sin(u * TAU), y - b * Math.cos(t), z + c * r * Math.cos(u * TAU)]; }, typeof col === 'string' ? hex(col) : col, m);
  const lathe = (M, prof, col, m, x, z, nu, sq) => { const f = (k) => { const q = k * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(q)), t = q - i; return [prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t]; }; surf(M, nu || 28, (prof.length - 1) * 3, (u, v) => { const [r, y] = f(v); return [(x || 0) + r * Math.sin(u * TAU), y, (z || 0) + r * (sq || 1) * Math.cos(u * TAU)]; }, typeof col === 'string' ? hex(col) : col, m); };
  const tube = (M, path, r, col, n) => surf(M, 10, n || 16, (u, v) => { const p = path(v), q = path(v + 0.01), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, t = d.map((k) => k / l), a = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let s = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; const sl = Math.hypot(...s); s = s.map((k) => k / sl); const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], c = Math.cos(u * TAU) * r, e = Math.sin(u * TAU) * r; return [p[0] + s[0] * c + w[0] * e, p[1] + s[1] * c + w[1] * e, p[2] + s[2] * c + w[2] * e]; }, hex(col));
  const box = (M, x, y, z, a, b, c, col) => surf(M, 16, 8, (u, v) => { const t = v * Math.PI, r = Math.sin(t), q = [r * Math.sin(u * TAU), -Math.cos(t), r * Math.cos(u * TAU)], k = Math.pow(Math.abs(q[0]) ** 8 + Math.abs(q[1]) ** 8 + Math.abs(q[2]) ** 8, -1 / 8); return [x + q[0] * k * a, y + q[1] * k * b, z + q[2] * k * c]; }, hex(col));

  // ---------- モアイの形 ----------
  // 粘土のように、まるいかたまりをなめらかにつなげて作る。sdf(x,y,z)＝表面までの距離（中はマイナス）
  const len = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v)), smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
  const rbox = (x, y, z, a, b, c, r) => { const p = Math.abs(x) - a + r, q = Math.abs(y) - b + r, s = Math.abs(z) - c + r; return len(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; };
  const egg = (x, y, z, a, b, c) => { const k = len(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c); };
  const stick = (x, y, z, A, B, r, s) => { const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], t = cl(((x - A[0]) * bx + (y - A[1]) * by + (z - A[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(x - A[0] - bx * t, y - A[1] - by * t, z - A[2] - bz * t) - r - (s - r) * t; };
  // 目も口も描き足さず、石を彫った形だけで表す。look: 0=しずかな顔 1=そろったときの、ほほえみ 2=歌っている口
  let look = 0;
  function sdf(x0, y, z) {
    const x = Math.abs(x0), w = 1 + 0.2 * (y - 0.4), k = [0.4, 2, 0][look]; let d = rbox(x * w, y - 0.5, z + 0.015, 0.29, 0.5, 0.25, 0.14);   // 頭
    if (z > -0.05) {
      d = smin(d, egg(x, y - 0.19, z - 0.13, 0.215, 0.12, 0.17), 0.12);                                                               // あご
      d = smax(d, -egg(x - 0.145, y - 0.606, z - 0.285, 0.125, 0.07, 0.085), 0.05);                                                   // 目のくぼみ
      d = smin(d, egg(x - 0.14, y - 0.594, z - 0.185, 0.08, 0.05, 0.04), 0.035);                                                      // ふっくらした、まぶた
      d = smin(d, rbox(x, y - 0.725 + 0.16 * x * x, z - 0.17, 0.232, 0.046, 0.105, 0.044), 0.035);                                    // まゆ（まっすぐな1本）
      d = smin(d, stick(x, y, z, [0, 0.72, 0.21], [0, 0.505, 0.312], 0.044, 0.074), 0.05); d = smin(d, len(x - 0.052, y - 0.486, z - 0.272) - 0.044, 0.03);   // 鼻
      d = smin(d, egg(x, y - 0.325, z - 0.2, 0.15, 0.068, 0.1), 0.04); const c = 0.322 + k * x * x;                                   // 口もと
      if (look < 2) d = smax(d, -(len(y - c, Math.max(0, x - 0.09), z - 0.292 + 2.4 * x * x) - 0.019), 0.026); else d = smax(d, -egg(x, y - 0.325, z - 0.3, 0.08, 0.048, 0.075), 0.025);
    }
    return smin(d, rbox(x - 0.285, y - 0.545, z + 0.01, 0.045, 0.175, 0.07, 0.04), 0.025);                                            // 耳
  }
  const grad = (x, y, z, d) => { const e = 0.002, a = sdf(x + e, y, z) - d, b = sdf(x, y + e, z) - d, c = sdf(x, y, z + e) - d, l = len(a, b, c) || 1; return [a / l, b / l, c / l]; };
  // 目盛り。顔のこまかい所（lo〜hi）だけ、f の細かさにする
  const ticks = (a, b, s, lo, hi, f) => { const o = [a]; while (o[o.length - 1] < b) { const v = o[o.length - 1]; o.push(v + (v >= lo - s && v < hi ? f : s)); } return o; };
  function moai(s, f) {   // 格子に切って、表面の点をつないだ網にする
    f = f || s; const M = mesh(), gx = ticks(-0.38, 0.38, s, -0.235, 0.235, f), gy = ticks(-0.03, 1.04, s, 0.28, 0.42, f), gz = ticks(-0.32, 0.42, s, 9, 9, f), nx = gx.length - 1, ny = gy.length - 1, nz = gz.length - 1, X = nx + 1, Y = ny + 1, F = new Float32Array(X * Y * (nz + 1)), at = (i, j, k) => i + X * (j + Y * k), id = new Int32Array(F.length).fill(-1);
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx;) { const d = sdf(gx[i], gy[j], gz[k]), e = gx[i] + Math.abs(d) * 0.6; do F[at(i++, j, k)] = d; while (i <= nx && gx[i] < e); }   // 表面から遠い所は、とばす
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let n = 0; for (let q = 0; q < 8; q++) if (F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))] < 0) n++; if (!n || n === 8) continue;
      let p = [(gx[i] + gx[i + 1]) / 2, (gy[j] + gy[j + 1]) / 2, (gz[k] + gz[k + 1]) / 2], g; for (let t = 0; t < 3; t++) { const d = sdf(...p); g = grad(...p, d); if (t < 2) p = p.map((v, a) => v - g[a] * d); } id[at(i, j, k)] = M.p.length / 3;
      let ao = 1; for (const [r, w] of [[0.022, 0.46], [0.05, 0.36], [0.1, 0.2]]) ao -= w * cl(1 - sdf(p[0] + g[0] * r, p[1] + g[1] * r, p[2] + g[2] * r) / r, 0, 1); ao = cl(ao, 0.34, 1); M.p.push(...p); M.n.push(...g); M.c.push(ao, ao, ao); M.m.push(1);
    }
    const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) M.i.push(a, b, c, a, c, d); else M.i.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const o = F[at(i, j, k)] < 0; if (o !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], o); if (o !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], o); if (o !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], o); }
    return M;
  }
  const head = (k, lite) => { look = k; const M = lite ? moai(0.036, 0.017) : moai(0.024, 0.0105); look = 0; return M; };   // lite=小さく写るとき用の、あらい網（体数が多い面で使う）

  // ---------- 種類ごとの、身につける物 ----------
  const SQ = 0.88, sides = [-1, 1];
  const specs = (col, bar, w, h, c) => { const M = mesh(), z = 0.29; for (const s of sides) { box(M, s * 0.125, 0.605, z, w, h, 0.018, col); ball(M, s * 0.125 - w * 0.4, 0.605 + h * 0.45, z + 0.019, 0.026, 0.01, 0.003, '#e4f4ff', 0, 8, 5); box(M, s * 0.3, 0.63, 0.13, 0.012, 0.013, 0.17, bar); } box(M, 0, 0.635, z + 0.012, 0.05, 0.013, 0.013, bar); return M; };
  const WEAR = {
    yoko: () => mesh(),
    tate: () => { const M = mesh(); lathe(M, [[0.02, 0.955], [0.255, 0.955], [0.285, 0.99], [0.285, 1.09], [0.255, 1.13], [0.13, 1.14], [0.12, 1.19], [0.1, 1.205], [0.005, 1.21]], '#d9553d', 0, 0, 0, 30, SQ); return M; },
    naname: () => { const M = mesh(); lathe(M, [[0.02, 0.915], [0.42, 0.89], [0.44, 0.91], [0.41, 0.93], [0.27, 0.955], [0.25, 1.08], [0.19, 1.14], [0.005, 1.155]], '#f5d068', 0, 0, 0, 32, SQ); lathe(M, [[0.262, 0.95], [0.28, 0.96], [0.272, 1.01], [0.25, 1.02]], '#e2574a', 0, 0, 0, 32, SQ); return M; },
    kaku: () => { const M = mesh(); lathe(M, [[0.3, 0.8], [0.335, 0.805], [0.335, 0.86], [0.3, 0.96], [0.19, 1.03], [0.005, 1.05]], '#8fb0cc', 0, 0, 0, 30, 0.93); tube(M, (t) => [0, 1.02 + t * 0.13, 0], 0.014, '#5f7388', 2); ball(M, 0, 1.18, 0, 0.05, 0.05, 0.05, '#ff6a5a', 0, 14, 8); for (const s of sides) { ball(M, s * 0.34, 0.58, 0, 0.035, 0.075, 0.075, '#5f7388', 0, 14, 8); ball(M, s * 0.37, 0.58, 0, 0.022, 0.04, 0.04, '#ffd95a', 0, 12, 6); } return M; },
    omoi: () => { const M = mesh(); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.055 + 0.0135 * i; ball(M, Math.sin(a) * r, 1.0 - r * r * 0.9, Math.cos(a) * r * 0.86, 0.09, 0.055, 0.085, i % 3 ? '#7fbf58' : '#a0d670', 0, 10, 6); } for (const [x, y, z] of [[-0.3, 0.83, -0.02], [0.27, 0.27, 0.08], [-0.24, 0.2, 0.12]]) ball(M, x, y, z, 0.05, 0.05, 0.055, '#8cca62', 0, 10, 6); tube(M, (t) => [0.03 * t, 1.03 + 0.12 * t, 0], 0.012, '#5a9a3e', 3); for (const s of sides) ball(M, 0.03 + s * 0.06, 1.165, 0, 0.065, 0.02, 0.038, '#a0dd70', 0, 10, 6); return M; },
    uzu: () => { const M = mesh(); surf(M, 26, 34, (u, v) => { const r = (0.25 - 0.235 * v) * (0.93 + 0.13 * Math.abs(Math.sin((v * 3.2 + u) * Math.PI))), a = u * TAU; return [r * Math.sin(a) + 0.03 * v * v, 0.93 + 0.36 * v, r * Math.cos(a) * 0.9]; }, (u, v) => { const k = Math.abs(Math.sin((v * 3.2 + u) * Math.PI)); return k < 0.42 ? hex('#ffa3bf') : hex('#fff5f7'); }); ball(M, 0.035, 1.31, 0, 0.045, 0.045, 0.045, '#ee4a55', 0, 12, 8); return M; },
    wa: () => { const M = mesh(); tube(M, (t) => { const a = -Math.PI * 0.5 + t * Math.PI; return [Math.sin(a) * 0.355, 0.62 + Math.cos(a) * 0.43, 0]; }, 0.028, '#4a8be0', 28); for (const s of sides) { ball(M, s * 0.345, 0.57, 0, 0.055, 0.125, 0.11, '#3a6fc0', 0, 16, 10); ball(M, s * 0.39, 0.57, 0, 0.03, 0.07, 0.06, '#a0d8ff', 0, 14, 8); } return M; },
    hazu: () => { const M = mesh(); for (const s of sides) { ball(M, 0.13 + s * 0.1, 1.01, 0.08, 0.1, 0.072, 0.045, '#ff8fb4', 0, 16, 10); } ball(M, 0.13, 1.01, 0.1, 0.038, 0.04, 0.042, '#ffd0de', 0, 12, 8); return M; },
    tsure: () => specs('#34343e', '#34343e', 0.1, 0.055),
    kima: () => { const M = mesh(); surf(M, 26, 18, (u, v) => { const r = 0.21 * (1 - v) + 0.003, a = u * TAU; return [r * Math.sin(a) + 0.02 * v, 0.945 + 0.33 * v, r * Math.cos(a)]; }, (u, v) => (Math.floor(v * 6 + u * 2) % 2 ? hex('#a585ea') : hex('#ffe56a'))); ball(M, 0.02, 1.29, 0, 0.05, 0.05, 0.05, '#ff7f9a', 0, 12, 8); return M; }
  };
  const EXTRA = {
    shades: () => specs('#1f1f28', '#f5bf3a', 0.108, 0.062),
    afro: () => { const M = mesh(); for (let i = 0; i < 34; i++) { const t = i / 33, a = i * 2.4, y = 1 - t * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * r; if (z > 0.3 && y < 0.3) continue; ball(M, Math.sin(a) * r * 0.31, 0.95 + y * 0.25, z * 0.27 - 0.03, 0.14, 0.13, 0.135, i % 4 ? '#5e3a28' : '#74492f', 0, 10, 6); } return M; },
    flower: () => { const M = mesh(); tube(M, (t) => [0.03 * Math.sin(t * 3), 0.98 + 0.17 * t, 0], 0.013, '#5aa543', 6); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ball(M, Math.cos(a) * 0.075, 1.21 + Math.sin(a) * 0.075, 0.01, 0.05, 0.05, 0.02, '#ff9ac0', 0, 10, 6); } ball(M, 0, 1.21, 0.02, 0.044, 0.044, 0.03, '#ffe56a', 0, 12, 8); return M; },
    body: () => { const M = mesh(); lathe(M, [[0.02, -0.62], [0.2, -0.61], [0.27, -0.47], [0.265, -0.2], [0.28, 0.03], [0.22, 0.07]], [1, 1, 1], 1, 0, 0, 28, 0.86); for (const s of sides) { tube(M, (t) => [s * (0.25 + 0.1 * Math.sin(t * Math.PI)), -0.08 - t * 0.31, 0.03 + 0.12 * t], 0.056, '#b8aea0', 10); ball(M, s * 0.25, -0.41, 0.17, 0.07, 0.065, 0.06, '#c8beb0', 0, 12, 8); tube(M, (t) => [s * 0.12, -0.56 - t * 0.2, 0], 0.074, '#b8aea0', 6); ball(M, s * 0.12, -0.78, 0.05, 0.1, 0.055, 0.14, '#c8beb0', 0, 14, 8); } return M; },
    base: () => { const M = mesh(); lathe(M, [[0.01, -0.12], [0.39, -0.12], [0.415, -0.1], [0.415, -0.03], [0.39, 0.0], [0.01, 0.002]], [1, 1, 1], 2, 0, 0, 34); return M; }
  };

  // 石の色と、もよう（0=つぶつぶ 1=大理石 2=木 3=すいか 4=金ぴか 5=氷 6=星空 7=あみめ）
  const SKIN = [
    ['ふつうの石', '#c4baa8', '#a59c8b', 0, 0], ['あかい岩', '#d08a66', '#a8604a', 0, 6], ['大理石', '#f4f1ec', '#a9adb8', 1, 15], ['チョコレート', '#8a5438', '#6a3b26', 0, 30], ['まっ茶', '#a9c46c', '#7f9c48', 0, 45], ['木ぼり', '#cf9a5c', '#9a6430', 2, 65],
    ['すいか', '#5cb55a', '#1f6a34', 3, 90], ['さくらもち', '#ffc0d0', '#f090ac', 0, 120], ['ひすい', '#7fd8b0', '#d8fff0', 1, 150], ['メロンパン', '#f6d98a', '#d8a848', 7, 185], ['こおり', '#a8e2fa', '#ffffff', 5, 225], ['星空', '#3a3f8a', '#ffe9a0', 6, 270], ['黄金', '#f6c02f', '#fff2a8', 4, 330]
  ];

  // 13番から先は、番号から色ともようを作る「ふしぎな石」。終わりなくふえる（星60こごと）
  const hsl = (h, l, a) => { const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - a * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const skin = (i) => { if (i < SKIN.length) return SKIN[i]; const j = i - SKIN.length, h = (j * 0.382 + 0.02) % 1; return [`ふしぎな石 ${j + 1}`, hsl(h, 0.6, 0.62), hsl((h + 0.12 + (j % 5) * 0.17) % 1, j % 2 ? 0.8 : 0.4, 0.7), [1, 2, 3, 7, 6, 5, 0][j % 7], 390 + j * 60]; };
  // ---------- 描く ----------
  const VS = `attribute vec3 p;attribute vec3 n;attribute vec3 c;attribute float m;uniform mat3 R;uniform vec3 T;uniform vec3 S;uniform vec2 V;uniform float o;varying vec3 vn,vc,vp;varying float vm,vy;
void main(){vec3 q=vec3(p.x*S.x,(p.y+S.z)*S.y,p.z*S.x);vec3 w=R*q;vec3 k=normalize(R*n);vec2 x=T.xy+vec2(w.x,-w.y);if(o>0.)x+=o*normalize(vec2(k.x,-k.y)+vec2(1e-5));gl_Position=vec4(x.x/V.x*2.-1.,1.-x.y/V.y*2.,T.z-w.z/6000.+(o>0.?.004:0.),1.);vn=k;vc=c;vp=p;vm=m;vy=x.y;}`;
  const FS = `precision highp float;varying vec3 vn,vc,vp;varying float vm,vy;uniform vec3 a,b,amb,bc;uniform float sk,lit,o,cl,al;
float h(vec3 q){return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.5);}
float ns(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){if(vy>cl)discard;if(o>0.){gl_FragColor=vec4(vec3(.23,.15,.12)*mix(vec3(1.),amb,.5)*al,al);return;}
vec3 N=normalize(vn),k=vc;float sp=0.,e=0.;
if(vm>1.5)k=bc;else if(vm>.5){float t=0.;
if(sk<.5)t=smoothstep(.56,.72,ns(vp*vec3(26.,30.,26.)))*.55+ns(vp*7.)*.3;
else if(sk<1.5)t=pow(1.-abs(sin(vp.x*9.+vp.y*13.+ns(vp*9.)*6.)),5.);
else if(sk<2.5)t=smoothstep(.2,.9,.5+.5*sin(vp.y*62.+ns(vp*vec3(9.,5.,9.))*7.));
else if(sk<3.5)t=smoothstep(.35,.6,.5+.5*sin(atan(vp.x,vp.z)*9.+ns(vp*vec3(4.,16.,4.))*3.));
else if(sk<4.5){t=smoothstep(.1,.9,N.y*.5+.5)*.6;sp=1.;}
else if(sk<5.5){t=pow(1.-abs(N.z),2.)*.9+smoothstep(.62,.7,ns(vp*13.))*.4;sp=.7;}
else if(sk<6.5){vec3 g=vp*24.;vec3 i=floor(g);t=step(.955,h(i))*smoothstep(.45,.1,length(fract(g)-.5));e=t;}
else{vec2 g=fract(vec2(vp.x*8.+vp.y*8.,vp.x*8.-vp.y*8.));t=1.-smoothstep(.04,.13,min(min(g.x,1.-g.x),min(g.y,1.-g.y)));}
k=mix(a,b,clamp(t,0.,1.))*vc;}
float d=dot(N,normalize(vec3(-.42,.62,.66)));float s=mix(.7,1.,smoothstep(-.4,.45,d));s+=.1*smoothstep(.72,.86,d);k*=s;float r=max(0.,dot(reflect(vec3(0.,0.,-1.),N),normalize(vec3(-.42,.62,.66))));k+=sp*.55*smoothstep(.8,.95,r);
k*=mix(amb,vec3(1.),max(e,lit*.6));k+=lit*vec3(.13,.1,.0)*(vm>1.5?1.6:.7);gl_FragColor=vec4(k*al,al);}`;
  function open(cv) {
    const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!gl) return null;
    let P, U, A, B, lost = false, dpr = 1, W = 1, H = 1;
    const up = (M) => { const b = { n: M.i.length, v: gl.createBuffer(), i: gl.createBuffer() }, k = M.p.length / 3, d = new Float32Array(k * 10); for (let j = 0; j < k; j++) { d.set(M.p.slice(j * 3, j * 3 + 3), j * 10); d.set(M.n.slice(j * 3, j * 3 + 3), j * 10 + 3); d.set(M.c.slice(j * 3, j * 3 + 3), j * 10 + 6); d[j * 10 + 9] = M.m[j]; } gl.bindBuffer(gl.ARRAY_BUFFER, b.v); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(M.i), gl.STATIC_DRAW); return b; };
    let raw = null;
    function init() {
      const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; };
      P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
      U = {}; for (const k of ['R', 'T', 'S', 'V', 'o', 'a', 'b', 'amb', 'bc', 'sk', 'lit', 'cl', 'al']) U[k] = gl.getUniformLocation(P, k); A = ['p', 'n', 'c', 'm'].map((k) => gl.getAttribLocation(P, k)); A.forEach((q) => gl.enableVertexAttribArray(q));
      raw = raw || { head: head(0), hull: moai(0.04), ...Object.fromEntries(Object.entries(WEAR).map(([k, f]) => [k, f()])), ...Object.fromEntries(Object.entries(EXTRA).map(([k, f]) => [k, f()])) }; B = {}; for (const k in raw) B[k] = raw[k].i.length ? up(raw[k]) : null;
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
    }
    init(); cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { lost = false; init(); if (api.onback) api.onback(); });
    const tris = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.i); [[3, 0], [3, 12], [3, 24], [1, 36]].forEach(([n, o], i) => gl.vertexAttribPointer(A[i], n, gl.FLOAT, false, 40, o)); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); };
    const face = (n, k, lite) => { if (lite) { n += '_l'; if (!raw[n]) raw[n] = head(k, true); if (!B[n]) B[n] = up(raw[n]); return n; } if (!raw[n]) raw[n] = head(k); if (!B[n]) B[n] = up(raw[n]); return n; };   // 使うときに作る
    const PIT = 0.13, cp = Math.cos(PIT), sp = Math.sin(PIT);
    const rot = (y, z) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(z || 0), d = Math.sin(z || 0), m = [a, 0, b, sp * b, cp, -sp * a, -cp * b, sp, cp * a]; const r = [c * m[0] + d * m[3], c * m[1] + d * m[4], c * m[2] + d * m[5], -d * m[0] + c * m[3], -d * m[1] + c * m[4], -d * m[2] + c * m[5], m[6], m[7], m[8]]; return [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]]; };
    const api = {
      onback: null, get lost() { return lost; },
      warm(lite) { if (lite) face('head', 0, true); face('smile', 1, lite); face('sing', 2, lite); },
      size(w, h, d) { W = w; H = h; dpr = d; const a = Math.round(w * d), b = Math.round(h * d); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } },
      clear(amb) { gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform2f(U.V, W, H); gl.uniform3fv(U.amb, amb || [1, 1, 1]); },
      // m: { x, y=足もと, h=高さ, a=向き, roll, sx, sy, up=浮く高さ, z=奥ゆき(-0.9〜0.9。小さいほど手前), t=種類, skin, lit, smile=ほほえむ, mouth=歌う, extra:[[名前, 高さのずれ]], base=台の色 or null, body, line }
      draw(m) {
        if (lost) return; const s = skin(m.skin || 0), R = rot(m.a, m.roll), sx = m.h * (m.sx || 1), sy = m.h * (m.sy || 1), lw = Math.max(1.1, Math.min(2.4, m.h * 0.013)), y = m.y - (m.up || 0) * m.h;
        gl.uniform3fv(U.a, hex(s[1])); gl.uniform3fv(U.b, hex(s[2])); gl.uniform1f(U.sk, s[3]); gl.uniform1f(U.lit, m.lit || 0); gl.uniform1f(U.al, 1);
        const part = (k, oy, R2, Y, SX, SY, hull) => { const b = B[k]; if (!b) return; gl.uniformMatrix3fv(U.R, false, R2); gl.uniform3f(U.T, m.x, Y, m.z); gl.uniform3f(U.S, SX, SY, oy || 0); gl.cullFace(gl.FRONT); gl.uniform1f(U.o, lw); tris(hull ? B[hull] : b); gl.cullFace(gl.BACK); gl.uniform1f(U.o, 0); tris(b); };
        gl.uniform1f(U.cl, 1e5); if (m.base) { gl.uniform3fv(U.bc, hex(m.base)); part('base', 0, rot(0, 0), m.y, m.h, m.h); }
        gl.uniform1f(U.cl, m.body || m.sink ? m.y + m.h * 0.02 : 1e5); if (m.body) part('body', 0, R, y, sx, sy);
        part(m.mouth ? face('sing', 2, m.lite) : m.smile ? face('smile', 1, m.lite) : m.lite ? face('head', 0, true) : 'head', 0, R, y, sx, sy, 'hull'); if (m.t) part(m.t, 0, R, y, sx, sy); for (const [k, oy] of m.extra || []) part(k, oy, R, y, sx, sy);
      }
    };
    return api;
  }
  root.MoaiGL = { open, SKIN, skin };
})(typeof window === 'undefined' ? globalThis : window);
