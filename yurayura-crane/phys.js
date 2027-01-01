// ゆらゆらクレーン：物理（重さ・まさつ・回転・つりあい）。物の形は、ぜんぶ「太さのある線」[x1,y1,x2,y2,太さ] の集まり（点なら円）
(function (root) {
  'use strict';
  const GR = 900, cl = (v, a, b) => (v < a ? a : v > b ? b : v), PI = Math.PI;
  let uid = 1;
  // 重さのまん中と、回りにくさを形から求める
  function massOf(s, m, com) {
    let A = 0, X = 0, Y = 0; for (const c of s) { const L = Math.hypot(c[2] - c[0], c[3] - c[1]), a = 2 * c[4] * L + PI * c[4] * c[4]; A += a; X += a * (c[0] + c[2]) / 2; Y += a * (c[1] + c[3]) / 2; }
    X /= A; Y /= A; if (com) { X = com[0]; Y = com[1]; } let I = 0; for (const c of s) { const L = Math.hypot(c[2] - c[0], c[3] - c[1]), a = 2 * c[4] * L + PI * c[4] * c[4], dx = (c[0] + c[2]) / 2 - X, dy = (c[1] + c[3]) / 2 - Y; I += a * (c[4] * c[4] / 2 + L * L / 12 + dx * dx + dy * dy); }
    return { cx: X, cy: Y, I: I / A * m };
  }
  // im=1/重さ、ii=1/回りにくさ。0 なら動かない（つめは im=0・ii>0 で、じくのまわりだけ回る）
  function body(o) { const s = o.s, n = s.length, b = { id: uid++, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, fr: 0.6, re: 0, gs: 1, grp: 0, moved: false, ...o, n, q: new Float64Array(n * 5), x0: 0, y0: 0, x1: 0, y1: 0, R: 0 }; for (const c of s) b.R = Math.max(b.R, Math.hypot(c[0], c[1]) + c[4], Math.hypot(c[2], c[3]) + c[4]); sync(b); return b; }
  function sync(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a), q = b.q; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0, j = 0; i < b.n; i++, j += 5) { const k = b.s[i], r = k[4], ax = b.x + k[0] * c - k[1] * s, ay = b.y + k[0] * s + k[1] * c, bx = b.x + k[2] * c - k[3] * s, by = b.y + k[2] * s + k[3] * c; q[j] = ax; q[j + 1] = ay; q[j + 2] = bx; q[j + 3] = by; q[j + 4] = r; if (ax - r < x0) x0 = ax - r; if (bx - r < x0) x0 = bx - r; if (ay - r < y0) y0 = ay - r; if (by - r < y0) y0 = by - r; if (ax + r > x1) x1 = ax + r; if (bx + r > x1) x1 = bx + r; if (ay + r > y1) y1 = ay + r; if (by + r > y1) y1 = by + r; }
    b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1;
  }
  const lap = (a, b, m) => a.x0 < b.x1 + m && b.x0 < a.x1 + m && a.y0 < b.y1 + m && b.y0 < a.y1 + m;
  function world() { return { bs: [], cs: [], old: new Map(), js: [], ms: [], still: 0 }; }
  function touch(W, A, B) {
    const p = A.q, q = B.q;
    for (let i = 0, a = 0; i < A.n; i++, a += 5) {
      const ra = p[a + 4], dotA = p[a] === p[a + 2] && p[a + 1] === p[a + 3]; const ax0 = Math.min(p[a], p[a + 2]) - ra, ax1 = Math.max(p[a], p[a + 2]) + ra, ay0 = Math.min(p[a + 1], p[a + 3]) - ra, ay1 = Math.max(p[a + 1], p[a + 3]) + ra;
      for (let j = 0, b = 0; j < B.n; j++, b += 5) {
        const rb = q[b + 4], R = ra + rb; if (Math.min(q[b], q[b + 2]) - rb > ax1 || Math.max(q[b], q[b + 2]) + rb < ax0 || Math.min(q[b + 1], q[b + 3]) - rb > ay1 || Math.max(q[b + 1], q[b + 3]) + rb < ay0) continue;
        const dotB = q[b] === q[b + 2] && q[b + 1] === q[b + 3], key = (((A.id * 4096 + B.id) * 32 + i) * 32 + j) * 4;
if (dotB && !dotA) { end(W, A, B, q[b], q[b + 1], p, a, rb, ra, R, key + 2, -1, true); continue; }
        end(W, A, B, p[a], p[a + 1], q, b, ra, rb, R, key, 1); if (dotA) continue; end(W, A, B, p[a + 2], p[a + 3], q, b, ra, rb, R, key + 1, 1); end(W, A, B, q[b], q[b + 1], p, a, rb, ra, R, key + 2, -1); end(W, A, B, q[b + 2], q[b + 3], p, a, rb, ra, R, key + 3, -1);
      }
    }
  }
  // 線のはし (px,py) と、もう片方の線のいちばん近い所。向き(nx,ny)は B から A
  function end(W, A, B, px, py, q, b, rp, rs, R, key, sg, all) {
    const dx = q[b + 2] - q[b], dy = q[b + 3] - q[b + 1], L = dx * dx + dy * dy, t = L ? cl(((px - q[b]) * dx + (py - q[b + 1]) * dy) / L, 0, 1) : 0; if (sg < 0 && !all && (t === 0 || t === 1)) return;   // はしどうしは、1回だけ
    const cx = q[b] + dx * t, cy = q[b + 1] + dy * t; let nx = px - cx, ny = py - cy; const d2 = nx * nx + ny * ny; if (d2 >= R * R) return; const d = Math.sqrt(d2) || 1e-6; nx /= d; ny /= d; const pen = R - d, x = cx + nx * (rs - pen / 2), y = cy + ny * (rs - pen / 2); nx *= sg; ny *= sg;
    const ax = x - A.x, ay = y - A.y, bx = x - B.x, by = y - B.y, an = ax * ny - ay * nx, bn = bx * ny - by * nx, at = ax * nx + ay * ny, bt = bx * nx + by * ny, kn = A.im + B.im + an * an * A.ii + bn * bn * B.ii, kt = A.im + B.im + at * at * A.ii + bt * bt * B.ii; if (!kn) return;
    const o = W.old.get(key), vn = (A.vx - A.w * ay - B.vx + B.w * by) * nx + (A.vy + A.w * ax - B.vy - B.w * bx) * ny, re = Math.max(A.re, B.re); W.cs.push({ A, B, nx, ny, ax, ay, bx, by, pen, mn: 1 / kn, mt: kt ? 1 / kt : 0, fr: Math.sqrt(A.fr * B.fr), jn: o ? o.jn : 0, jt: o ? o.jt : 0, key, x, y, bo: vn < -70 ? -vn * re : 0 });
  }
  const push = (c, jx, jy) => { const A = c.A, B = c.B; A.vx += jx * A.im; A.vy += jy * A.im; A.w += (c.ax * jy - c.ay * jx) * A.ii; B.vx -= jx * B.im; B.vy -= jy * B.im; B.w -= (c.bx * jy - c.by * jx) * B.ii; };
  function solve(W, dt, bias) {
    for (const m of W.ms) {   // つめを動かす力。出せる力は m.T まで（重すぎると、つめが開いてしまう）
      const b = m.b, e = (m.wt + m.h.w - b.w) / b.ii, o = m.j; m.j = cl(o + e, -m.T * dt, m.T * dt); b.w += (m.j - o) * b.ii;
    }
    for (const j of W.js) {   // きゅうばん・じしゃく・指でつまむときの、つなぎ目
      const b = j.b, h = j.h, rx = j.rx, ry = j.ry, ex = cl(j.ex * 8, -260, 260), ey = cl(j.ey * 8, -260, 260), vx = b.vx - b.w * ry - h.vx - ex, vy = b.vy + b.w * rx - h.vy - ey, a = b.im + ry * ry * b.ii, d = b.im + rx * rx * b.ii, k = -rx * ry * b.ii, D = a * d - k * k; let ix = -(d * vx - k * vy) / D, iy = -(a * vy - k * vx) / D; const ox = j.jx, oy = j.jy; j.jx += ix; j.jy += iy; const M = (j.max || 1e9) * dt, q = Math.hypot(j.jx, j.jy); if (q > M) { j.jx *= M / q; j.jy *= M / q; } ix = j.jx - ox; iy = j.jy - oy; b.vx += ix * b.im; b.vy += iy * b.im; b.w += (rx * iy - ry * ix) * b.ii;
    }
    for (const c of W.cs) {
      const A = c.A, B = c.B, nx = c.nx, ny = c.ny; let vx = A.vx - A.w * c.ay - B.vx + B.w * c.by, vy = A.vy + A.w * c.ax - B.vy - B.w * c.bx;
      const mx = c.fr * c.jn, o = c.jt, vt = vx * -ny + vy * nx; c.jt = cl(o - vt * c.mt, -mx, mx); const t = c.jt - o; push(c, -ny * t, nx * t);
      vx = A.vx - A.w * c.ay - B.vx + B.w * c.by; vy = A.vy + A.w * c.ax - B.vy - B.w * c.bx; const vn = vx * nx + vy * ny, tgt = Math.max(c.bo, bias ? Math.min(150, Math.max(0, c.pen - 0.6) * 0.18 / dt) : 0), p = c.jn; c.jn = Math.max(0, p + (tgt - vn) * c.mn); const d = c.jn - p; push(c, nx * d, ny * d);
    }
  }
  function step(W, dt, fr) {
    const bs = W.bs, mv = []; W.cs = [];
    for (const b of bs) { if (b.im) { b.vy += GR * b.gs * dt; const k = 1 - 0.25 * dt; b.vx *= k; b.vy *= k; b.w *= 1 - (b.rd || 1.2) * dt; } if (b.im || b.ii || b.moved) mv.push(b); sync(b); }
    for (let i = 0; i < bs.length; i++) { const A = bs[i]; for (let j = i + 1; j < bs.length; j++) { const B = bs[j]; if ((!A.im && !B.im && !(A.ii && !B.arm || B.ii && !A.arm)) || (A.grp && A.grp === B.grp) || (A.arm && (B.side || B.ig) || B.arm && (A.side || A.ig)) || !lap(A, B, 0)) continue; touch(W, A, B); } }
    if (fr !== undefined && fr !== 1) for (const c of W.cs) c.fr *= fr;
    for (const j of W.js) { const b = j.b, c = Math.cos(b.a), s = Math.sin(b.a); j.rx = j.lx * c - j.ly * s; j.ry = j.lx * s + j.ly * c; j.ex = j.h.x + (j.hx || 0) - b.x - j.rx; j.ey = j.h.y + (j.hy || 0) - b.y - j.ry; j.jx = j.jy = 0; }
    for (const m of W.ms) { m.j *= 0.9; m.b.w += m.j * m.b.ii; }
    for (const c of W.cs) push(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
    for (let i = 0; i < 7; i++) solve(W, dt, true);
    for (const b of mv) { b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; }
    for (let i = 0; i < 2; i++) solve(W, dt, false);
    W.old.clear(); for (const c of W.cs) W.old.set(c.key, c);
  }
  const api = { GR, cl, massOf, body, sync, lap, world, step }; root.CranePhys = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
