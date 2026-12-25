// ひっぱりゴルフ：玉の動き・コースづくり・自動で打つ仕組み（画面に依存しない。Node.js でも動く）
// コースは、一辺2の大きなマス（部屋）をつないで作る。長さの単位は、部屋の半分＝1。
(function (root) {
  'use strict';
  const M = 2, R = 0.21, DT = 1 / 90, VMAX = 12.5, CUP = 0.36, REST = 0.84, WT = 0.08;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];     // 上・右・下・左
  // しかけ：[記号, 名前, 出はじめるコース, 説明]
  const GIMMICKS = [
    ['block', 'はこ', 2, '木のはこです。当たるとはね返ります。'],
    ['sand', '砂場', 3, '玉がすぐに止まります。強めに打って抜けましょう。'],
    ['bump', 'バンパー', 5, '当たると、いきおいよくはね返ります。'],
    ['pond', '池', 8, '落ちると、打つ前の場所にもどります（1打は数えます）。'],
    ['ice', 'こおり', 11, 'つるつるすべって、なかなか止まりません。'],
    ['gate', 'うごくかべ', 14, '行ったり来たりします。通れるときをねらって打ちます。'],
    ['slope', 'さかみち', 18, '矢印の向きへ玉が流されます。'],
    ['warp', 'ワープ', 22, '入ると、同じ色のもう1つの輪から出てきます。'],
    ['mill', 'ふうしゃ', 27, 'まわる羽根が玉をはじきます。すきまをねらいます。'],
    ['dash', 'ダッシュ床', 33, 'のると、矢印の向きに一気に加速します。']
  ];
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // ---------- 動くもの ----------
  // うごくかべ：部屋のまん中を、いききする。t は時間（秒）
  const gatePos = (o, t) => { const k = Math.sin(t * o.w + o.ph) * 0.62; return o.v ? [o.x, o.y + k] : [o.x + k, o.y]; };
  const gateSize = (o) => (o.v ? [0.14, 0.42] : [0.42, 0.14]);
  const millAng = (o, t) => o.ph + t * o.w;

  // ---------- 玉の動き ----------
  // b: {x,y,vx,vy,lock(ワープ直後),slow} / 返り値：'roll'（動いている）'stop' 'cup' 'pond'。ev にできごとを入れる
  function hitSeg(b, x1, y1, x2, y2, th, e, ev, kind) {
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    let k = l ? ((b.x - x1) * dx + (b.y - y1) * dy) / l : 0; k = k < 0 ? 0 : k > 1 ? 1 : k;
    const nx = b.x - x1 - dx * k, ny = b.y - y1 - dy * k, d2 = nx * nx + ny * ny, r = R + th;
    if (d2 >= r * r || d2 < 1e-12) return false;
    const d = Math.sqrt(d2), ux = nx / d, uy = ny / d, vn = b.vx * ux + b.vy * uy;
    b.x += ux * (r - d); b.y += uy * (r - d);
    if (vn < 0) { b.vx -= (1 + e) * vn * ux; b.vy -= (1 + e) * vn * uy; if (ev && vn < -0.6) ev.push({ t: kind || 'wall', x: b.x - ux * R, y: b.y - uy * R, v: -vn }); }
    return true;
  }
  function hitBox(b, x, y, hw, hh, e, ev, kind) {
    const cx = Math.max(x - hw, Math.min(x + hw, b.x)), cy = Math.max(y - hh, Math.min(y + hh, b.y)); let nx = b.x - cx, ny = b.y - cy, d2 = nx * nx + ny * ny;
    if (d2 >= R * R) return;
    let d = Math.sqrt(d2), push;
    if (d2 < 1e-12) { const px = hw - Math.abs(b.x - x), py = hh - Math.abs(b.y - y); if (px < py) { nx = b.x < x ? -1 : 1; ny = 0; push = px + R; } else { nx = 0; ny = b.y < y ? -1 : 1; push = py + R; } } else { nx /= d; ny /= d; push = R - d; }
    b.x += nx * push; b.y += ny * push;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; if (ev && vn < -0.6) ev.push({ t: kind || 'wall', x: b.x - nx * R, y: b.y - ny * R, v: -vn }); }
  }
  function step(c, b, t, ev) {
    let ax = 0, ay = 0, fr = 1.25, drag = 0.55, onSlope = false;
    for (const o of c.items) {
      const dx = b.x - o.x, dy = b.y - o.y;
      if (dx > 1.5 || dx < -1.5 || dy > 1.5 || dy < -1.5) continue;
      switch (o.k) {
        case 'sand': if ((dx / o.a) ** 2 + (dy / o.b) ** 2 < 1) { fr = 9; drag = 1.4; } break;
        case 'pond': if ((dx / o.a) ** 2 + (dy / o.b) ** 2 < 0.92) return 'pond'; break;
        case 'ice': if (Math.abs(dx) < 1 && Math.abs(dy) < 1) { fr = 0.3; drag = 0.06; } break;
        case 'slope': if (Math.abs(dx) < 0.95 && Math.abs(dy) < 0.95) { ax += DX[o.d] * 5.2; ay += DY[o.d] * 5.2; onSlope = true; } break;
        case 'dash': if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) { const v = Math.hypot(b.vx, b.vy); if (ev && !(b.dash > t)) ev.push({ t: 'dash', x: b.x, y: b.y }); b.dash = t + 0.3; const n = Math.max(v, 9.5); b.vx += (DX[o.d] * n - b.vx) * 0.35; b.vy += (DY[o.d] * n - b.vy) * 0.35; } break;
        case 'warp': { const d = Math.hypot(dx, dy); if (b.lock === o.id) { if (d > 0.62) b.lock = 0; } else if (d < 0.34) { const q = c.items.find((z) => z.k === 'warp' && z.pair === o.pair && z !== o); if (ev) ev.push({ t: 'warp', x: b.x, y: b.y, x2: q.x, y2: q.y }); b.x = q.x; b.y = q.y; b.lock = q.id; const v = Math.hypot(b.vx, b.vy); if (v < 2.4 && v > 0) { b.vx *= 2.4 / v; b.vy *= 2.4 / v; } return 'roll'; } break; }
        case 'bump': { const d = Math.hypot(dx, dy), r = o.r + R; if (d < r && d > 1e-6) { const ux = dx / d, uy = dy / d, vn = b.vx * ux + b.vy * uy; b.x = o.x + ux * r; b.y = o.y + uy * r; if (vn < 0) { const p = Math.max(5.2, -vn * 1.08); b.vx += (p - vn) * ux; b.vy += (p - vn) * uy; const v = Math.hypot(b.vx, b.vy); if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; } if (ev) ev.push({ t: 'bump', x: o.x, y: o.y, o }); } } break; }
        case 'block': hitBox(b, o.x, o.y, o.a, o.b, REST, ev, 'wood'); break;
        case 'gate': { const [x, y] = gatePos(o, t), [w, h] = gateSize(o); hitBox(b, x, y, w, h, REST, ev, 'wood'); break; }
        case 'mill': { const a = millAng(o, t), cx = Math.cos(a) * 0.72, cy = Math.sin(a) * 0.72; if (hitSeg(b, o.x - cx, o.y - cy, o.x + cx, o.y + cy, 0.07, REST, ev, 'wood')) { const px = -(b.y - o.y) * o.w, py = (b.x - o.x) * o.w; b.vx += px * 0.12; b.vy += py * 0.12; } break; }
      }
    }
    b.vx += ax * DT; b.vy += ay * DT;
    // カップ：ゆっくりなら入る。速いと通りすぎる
    const hx = c.cup[0] - b.x, hy = c.cup[1] - b.y, hd = Math.hypot(hx, hy);
    let v = Math.hypot(b.vx, b.vy);
    if (hd < CUP) { if (v < 6.2 || hd < 0.13 && v < 8) return 'cup'; b.vx += hx / (hd || 1) * 14 * DT; b.vy += hy / (hd || 1) * 14 * DT; }
    else if (hd < 0.62 && v < 2.6) { b.vx += hx / hd * 3.4 * DT; b.vy += hy / hd * 3.4 * DT; }
    v = Math.hypot(b.vx, b.vy);
    const nv = Math.max(0, v - (fr + drag * v) * DT);
    if (v > 0) { b.vx *= nv / v; b.vy *= nv / v; }
    b.x += b.vx * DT; b.y += b.vy * DT;
    for (const s of c.walls) { if (Math.min(s[0], s[2]) - 0.3 > b.x || Math.max(s[0], s[2]) + 0.3 < b.x || Math.min(s[1], s[3]) - 0.3 > b.y || Math.max(s[1], s[3]) + 0.3 < b.y) continue; hitSeg(b, s[0], s[1], s[2], s[3], WT, REST, ev); }
    if (nv < (onSlope ? 0.45 : 0.1)) { b.slow = (b.slow || 0) + DT; if (b.slow > (onSlope ? 0.9 : 0.05) && !(hd < 0.62)) return 'stop'; if (b.slow > 1.2) return 'stop'; } else b.slow = 0;
    return 'roll';
  }
  const ballAt = (p) => ({ x: p[0], y: p[1], vx: 0, vy: 0, lock: 0, slow: 0, dash: 0 });
  function launch(b, a, pow) { const v = 1.2 + (VMAX - 1.2) * pow; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.slow = 0; }
  // 1打を最後まで計算する
  function simulate(c, p, a, pow, t0, max) {
    const b = ballAt(p); launch(b, a, pow); let t = t0 || 0;
    // ワープの上に止まっていたときは、そこを出るまでワープしない
    for (const o of c.items) if (o.k === 'warp' && Math.hypot(o.x - p[0], o.y - p[1]) < 0.62) b.lock = o.id;
    for (let i = 0; i < (max || 900); i++) { const r = step(c, b, t); t += DT; if (r !== 'roll') return { r, p: [b.x, b.y], t }; }
    return { r: 'long', p: [b.x, b.y], t };
  }

  // ---------- 自動で打つ（何打で入るかを確かめる） ----------
  function field(c) {   // カップまでの、部屋の数で数えた遠さ
    const D = c.cells.map(() => 1e9), i0 = c.cells.findIndex((q) => q[0] === c.goal[0] && q[1] === c.goal[1]), q = [i0]; D[i0] = 0;
    while (q.length) { const i = q.shift(); for (let d = 0; d < 4; d++) { const x = c.cells[i][0] + DX[d], y = c.cells[i][1] + DY[d], j = c.cells.findIndex((z) => z[0] === x && z[1] === y); if (j >= 0 && D[j] === 1e9) { D[j] = D[i] + 1; q.push(j); } } }
    return (p) => { const x = Math.floor(p[0] / M), y = Math.floor(p[1] / M), i = c.cells.findIndex((z) => z[0] === x && z[1] === y); return i < 0 ? 99 : D[i] * M + Math.hypot(p[0] - c.cup[0], p[1] - c.cup[1]) * 0.3; };
  }
  function solve(c, limit, from) {
    const far = field(c); let front = [{ p: from || c.start, path: [] }];
    for (let k = 1; k <= limit; k++) {
      const next = [];
      for (const f of front) {
        const n = k === 1 ? 60 : 40;
        for (let i = 0; i < n; i++) for (const pow of [0.3, 0.55, 0.8, 1]) {
          const a = (i + (k % 2) * 0.5) * Math.PI * 2 / n, s = simulate(c, f.p, a, pow, 0, 560);
          if (s.r === 'cup') return { k, path: f.path.concat([[a, pow]]) };
          if (s.r === 'stop') next.push({ p: s.p, path: f.path.concat([[a, pow]]), d: far(s.p) });
        }
      }
      next.sort((a, b) => a.d - b.d);
      front = []; for (const q of next) { if (front.length >= 7) break; if (!front.some((z) => Math.hypot(z.p[0] - q.p[0], z.p[1] - q.p[1]) < 0.7)) front.push(q); }
      if (!front.length) return null;
    }
    return null;
  }

  // ---------- コースづくり ----------
  function spec(n) {
    const easy = n > 5 && n % 5 === 0;
    const len = Math.round(Math.min(13, 2.6 + n * 0.22 + (n > 3 ? 1 : 0)) * (easy ? 0.7 : 1));
    return { cols: n < 4 ? 3 : 4, rows: n < 4 ? 4 : n < 12 ? 5 : 6, len: Math.max(3, len), room: n < 4 ? 0 : Math.min(4, 1 + Math.floor(n / 9)), use: Math.min(8, Math.floor((n + 1) / 3.2) + 1) - (easy ? 1 : 0),
      open: GIMMICKS.filter((g) => g[2] <= n), fresh: GIMMICKS.find((g) => g[2] === n) || null };
  }
  function draft(sp, rnd, lv) {
    const { cols, rows } = sp, ri = (n) => Math.floor(rnd() * n), id = (x, y) => y * cols + x;
    // 道：下から上へ、同じ部屋を通らないように歩く
    let path = null;
    for (let t = 0; t < 60 && !path; t++) {
      const p = [[ri(cols), rows - 1]], seen = new Set([id(p[0][0], p[0][1])]);
      while (p.length < sp.len) {
        const [x, y] = p[p.length - 1], o = [];
        for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= cols || b >= rows || seen.has(id(a, b))) continue; o.push([a, b]); if (d === 0) o.push([a, b]); }
        if (!o.length) break;
        const q = o[ri(o.length)]; seen.add(id(q[0], q[1])); p.push(q);
      }
      if (p.length === sp.len && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) >= Math.min(2.5, sp.len * 0.4)) path = p;
    }
    if (!path) return null;
    const cells = path.map((q) => q.slice()), has = (x, y) => cells.some((q) => q[0] === x && q[1] === y);
    // となりあう部屋のあいだの仕切り。道でつながらない所には壁を立てる
    const link = new Set(), key = (a, b) => [id(a[0], a[1]), id(b[0], b[1])].sort((p, q) => p - q).join('-');
    for (let i = 1; i < path.length; i++) link.add(key(path[i - 1], path[i]));
    for (let k = 0; k < sp.room; k++) { const i = 1 + ri(path.length - 1), [x, y] = path[i], d = ri(4), a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= cols || b >= rows) continue; if (!has(a, b)) { cells.push([a, b]); link.add(key([x, y], [a, b])); } else if (rnd() < 0.3) link.add(key([x, y], [a, b])); }
    const walls = [], corners = [];
    const open = (x, y, d) => link.has(key([x, y], [x + DX[d], y + DY[d]]));
    for (const [x, y] of cells) {
      const X = x * M, Y = y * M, S = [[X, Y, X + M, Y], [X + M, Y, X + M, Y + M], [X, Y + M, X + M, Y + M], [X, Y, X, Y + M]];
      for (let d = 0; d < 4; d++) if (!open(x, y, d)) { if ((d === 1 || d === 2) || !has(x + DX[d], y + DY[d])) walls.push(S[d]); }
      // かどを斜めに切る
      const C = [[0, 1, X + M, Y, -1, 1], [1, 2, X + M, Y + M, -1, -1], [2, 3, X, Y + M, 1, -1], [3, 0, X, Y, 1, 1]];
      for (const [a, b, cx, cy, sx, sy] of C) if (!open(x, y, a) && !open(x, y, b) && rnd() < 0.62) { const s = 0.55 + rnd() * 0.35; walls.push([cx + sx * s, cy, cx, cy + sy * s]); corners.push([cx, cy, sx * s, sy * s]); }
    }
    const mid = (q) => [q[0] * M + 1, q[1] * M + 1], first = path[0], last = path[path.length - 1];
    const start = mid(first), cup = mid(last); cup[0] += (rnd() - 0.5) * 0.7; cup[1] += (rnd() - 0.5) * 0.7;
    // しかけ
    const items = []; let free = cells.filter((q) => !(q[0] === first[0] && q[1] === first[1]) && !(q[0] === last[0] && q[1] === last[1]));
    const straight = (q) => { const o = [0, 1, 2, 3].map((d) => open(q[0], q[1], d)); return o[0] && o[2] && !o[1] && !o[3] ? 'v' : o[1] && o[3] && !o[0] && !o[2] ? 'h' : ''; };
    const flow = (q) => { const i = path.findIndex((z) => z[0] === q[0] && z[1] === q[1]); if (i < 0 || i >= path.length - 1) return ri(4); return [0, 1, 2, 3].find((d) => path[i][0] + DX[d] === path[i + 1][0] && path[i][1] + DY[d] === path[i + 1][1]); };
    let wid = 1, warps = 0;
    const add = (k, q) => {
      const [x, y] = mid(q), j = () => (rnd() - 0.5) * 0.7;
      if (k === 'block') { const s = straight(q); if (s && rnd() < 0.45) { const side = rnd() < 0.5 ? -1 : 1; items.push(s === 'v' ? { k, x: x + side * 0.5, y, a: 0.5, b: 0.16 } : { k, x, y: y + side * 0.5, a: 0.16, b: 0.5 }); } else items.push({ k, x: x + j() * 0.6, y: y + j() * 0.6, a: 0.22 + rnd() * 0.14, b: 0.22 + rnd() * 0.14 }); }
      else if (k === 'sand') items.push({ k, x: x + j() * 0.4, y: y + j() * 0.4, a: 0.6 + rnd() * 0.25, b: 0.55 + rnd() * 0.25 });
      else if (k === 'pond') items.push({ k, x: x + j(), y: y + j(), a: 0.4 + rnd() * 0.14, b: 0.4 + rnd() * 0.14 });
      else if (k === 'bump') { const m = 1 + ri(3), a = rnd() * 6.28; if (m === 1) items.push({ k, x: x + j() * 0.5, y: y + j() * 0.5, r: 0.27 }); else for (let i = 0; i < m; i++) items.push({ k, x: x + Math.cos(a + i * 6.283 / m) * 0.52, y: y + Math.sin(a + i * 6.283 / m) * 0.52, r: 0.2 }); }
      else if (k === 'ice') items.push({ k, x, y });
      else if (k === 'gate') { const s = straight(q); if (!s) return false; items.push({ k, x, y, v: s === 'h', w: 1.5 + rnd() * 1.1, ph: rnd() * 6.28 }); }
      else if (k === 'slope') items.push({ k, x, y, d: rnd() < 0.62 ? flow(q) : ri(4) });
      else if (k === 'dash') items.push({ k, x, y, d: flow(q) });
      else if (k === 'mill') items.push({ k, x, y, w: (rnd() < 0.5 ? -1 : 1) * (1.3 + rnd() * 0.8), ph: rnd() * 6.28 });
      else if (k === 'warp') { if (warps >= 2 || free.length < 2) return false; const z = free.splice(ri(free.length), 1)[0], [x2, y2] = mid(z); warps++; items.push({ k, x, y, pair: warps, id: wid++ }, { k, x: x2, y: y2, pair: warps, id: wid++ }); }
      return true;
    };
    const todo = []; if (sp.fresh) { todo.push(sp.fresh[0]); if (rnd() < 0.7) todo.push(sp.fresh[0]); }
    const pool = sp.open.map((g) => g[0]); while (pool.length > 5) pool.splice(ri(pool.length), 1);
    while (todo.length < sp.use && pool.length) todo.push(pool[ri(pool.length)]);
    for (const k of todo) { if (!free.length) break; const opt = k === 'gate' ? free.filter((q) => straight(q)) : free; if (!opt.length) continue; const q = opt[ri(opt.length)]; free = free.filter((z) => z !== q); add(k, q); }
    const xs = cells.map((q) => q[0]), ys = cells.map((q) => q[1]), box = [Math.min(...xs) * M, Math.min(...ys) * M, (Math.max(...xs) + 1) * M, (Math.max(...ys) + 1) * M];
    return { lv, cells, link: [...link], cols, walls, corners, items, start, cup, goal: last, box };
  }
  function course(n, seed) {
    const sp = spec(n), want = n < 3 ? 1 : n < 9 ? 2 : n < 30 ? 2 : 3; let top = null;
    for (let k = 0; k < 14; k++) {
      const c = draft(sp, rng(seed + k * 7919), n); if (!c) continue;
      const s = solve(c, 6); if (!s) continue;
      c.best = s.k; c.sol = s.path; c.par = Math.max(2, s.k + (c.cells.length >= 10 ? 2 : 1));
      if (!top || Math.abs(c.best - want) < Math.abs(top.best - want)) top = c;
      if (c.best >= want || (k >= 5 && top.best >= 2) || k >= 9) break;
    }
    return top;
  }
  const newLevel = (n) => ({ mode: 'level', level: n, ...play(course(n, hash('golf' + n)) || course(1, 5)) });
  const newDaily = (day) => { const h = hash('kyou-golf' + day), n = 16 + (h % 30); return { mode: 'daily', day, level: n, ...play(course(n, h) || course(1, 5)) }; };
  // ラウンド：9ホールをまわって、合計の打数をきそう
  const roundLevel = (i) => [3, 6, 9, 12, 16, 20, 25, 30, 38][i];
  const newRound = (seed) => ({ mode: 'round', seed, hole: 0, card: [], pars: [], ...play(course(roundLevel(0), hash('r' + seed + '-0'))) });
  function nextHole(st) { const i = st.hole + 1; return { mode: 'round', seed: st.seed, hole: i, card: st.card, pars: st.pars, ...play(course(roundLevel(i), hash('r' + st.seed + '-' + i))) }; }
  const play = (c) => ({ c, p: c.start.slice(), n: 0, status: 'play' });
  const stars = (st) => (st.n <= st.c.par ? 3 : st.n <= st.c.par + 2 ? 2 : 1);
  function valid(s) { const f = Number.isFinite; return !!(s && ['level', 'daily', 'round'].includes(s.mode) && s.c && Array.isArray(s.c.cells) && s.c.cells.length && Array.isArray(s.c.walls) && Array.isArray(s.c.items) && Array.isArray(s.p) && f(s.p[0]) && f(s.p[1]) && f(s.n) && s.status === 'play' && f(s.c.par)); }

  root.Engine = { M, R, WT, DT, VMAX, CUP, DX, DY, GIMMICKS, rng, hash, gatePos, gateSize, millAng, step, ballAt, launch, simulate, solve, spec, course, newLevel, newDaily, newRound, nextHole, stars, valid };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
