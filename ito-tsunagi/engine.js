// いとつなぎ：問題づくりとルール（画面に依存しない。Node.js でも動く）
// マス番号は y*cols+x。はしのマスは、横に通る点（i）と縦に通る点（i+N）の2つに分けて考える。
(function (root) {
  'use strict';
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];     // 上・右・下・左
  // [記号, 名前, 出はじめるステージ, 説明]
  const GIMMICKS = [
    ['hole', 'あな', 5, '布がないマスです。糸は通れません。'],
    ['wall', 'しきり', 9, '太い線をまたいで糸を通すことはできません。'],
    ['cross', 'はし', 15, '2本の糸が、上下と左右に重なって通ります。はしの上では曲がれません。両方の糸が通ると、うまります。'],
    ['mark', 'わっか', 21, 'わっかと同じ色の糸を、そのマスに通します。'],
    ['tunnel', 'トンネル', 28, '同じ形のトンネルは、布のはしとはしでつながっています。外に向かって糸をのばすと、反対がわから出てきます。']
  ];
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const wkey = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  // 点どうしのつながり。adj[点] = [[となりの点, 向き, トンネルか], …]
  function graph(b) {
    const N = b.cols * b.rows, hole = new Set(b.holes), cross = new Set(b.cross), walls = new Set(b.walls), adj = {}, nodes = [];
    const at = (i, d) => (cross.has(i) && d % 2 === 0 ? i + N : i);   // 縦に動くときの、はしの点
    for (let i = 0; i < N; i++) if (!hole.has(i)) { nodes.push(i); adj[i] = []; if (cross.has(i)) { nodes.push(i + N); adj[i + N] = []; } }
    for (let i = 0; i < N; i++) {
      if (hole.has(i)) continue; const x = i % b.cols, y = (i / b.cols) | 0;
      for (let d = 0; d < 4; d++) {
        let u = x + DX[d], v = y + DY[d], t = false;
        if (u < 0 || v < 0 || u >= b.cols || v >= b.rows) { if (!b.tunnels.some(([k, n]) => (k === 'h' ? d % 2 === 1 && y === n : d % 2 === 0 && x === n))) continue; t = true; u = (u + b.cols) % b.cols; v = (v + b.rows) % b.rows; }
        const j = v * b.cols + u; if (hole.has(j) || (!t && walls.has(wkey(i, j)))) continue;
        adj[at(i, d)].push([at(j, d), d, t]);
      }
    }
    return { N, nodes, adj };
  }

  // 全部のマスを糸でうめた答えを先に作る：1マスずつの糸を、くっつけたり取り合ったりして育てる
  function weave(b, g, target, rnd, iters) {
    const own = {}, P = new Map(); let id = 1; for (const n of g.nodes) { own[n] = id; P.set(id++, [n]); }
    const near = {}; for (const n of g.nodes) near[n] = g.adj[n].map((q) => q[0]);
    const cross = (n) => n >= g.N || b.cross.includes(n), max = Math.ceil(g.nodes.length / target * 2.1);
    const good = () => { if (P.size > target + 1) return false; for (const p of P.values()) { if (p.length < 3 || cross(p[0]) || cross(p[p.length - 1])) return false; } for (const c of b.cross) if (own[c] === own[c + g.N]) return false; return true; };
    for (let k = 0; k < iters; k++) {
      if (P.size <= target + 1 && k % 8 === 0 && good()) return [...P.values()];
      const e0 = g.nodes[Math.floor(rnd() * g.nodes.length)], a = own[e0], A = P.get(a); if (e0 !== A[0] && e0 !== A[A.length - 1]) continue;
      const v = near[e0][Math.floor(rnd() * near[e0].length)]; if (v === undefined) continue; const q = own[v]; if (q === a) continue; const Q = P.get(q); if (v !== Q[0] && v !== Q[Q.length - 1]) continue;
      if (e0 === A[0]) A.reverse(); if (v !== Q[0]) Q.reverse();
      if (P.size > target && A.length + Q.length <= max && !Q.some((n) => near[n].some((m) => own[m] === a && !(n === v && m === e0)))) { for (const n of Q) { own[n] = a; A.push(n); } P.delete(q); continue; }
      if (A.length >= max || (P.size <= target && Q.length <= 3) || (Q.length <= A.length && rnd() < 0.45)) continue;
      if (near[v].some((m) => own[m] === a && m !== e0)) continue;
      Q.shift(); A.push(v); own[v] = a; if (!Q.length) P.delete(q);
    }
    return null;
  }

  function spec(n) {
    const easy = n > 6 && n % 5 === 0, m = easy ? Math.max(1, n - 12) : n;
    const S = [[5, 5, 1], [5, 6, 4], [6, 6, 7], [6, 7, 12], [6, 8, 18], [7, 8, 25], [7, 9, 34], [8, 9, 46], [8, 10, 60], [9, 11, 80]].filter((s) => s[2] <= m).pop();
    return { cols: S[0], rows: S[1], colors: Math.min(12, Math.round(S[0] * S[1] / (n < 4 ? 6.2 : 7.4))), open: GIMMICKS.filter((g) => g[2] <= n).map((g) => g[0]), fresh: (GIMMICKS.find((g) => g[2] === n) || [])[0], easy };
  }
  function make(sp, seed) {
    const rnd = rng(seed), ri = (n) => Math.floor(rnd() * n), { cols, rows } = sp, N = cols * rows;
    const use = new Set(sp.open.filter((g) => g === sp.fresh || rnd() < (sp.easy ? 0.25 : 0.5)));
    for (let t = 0; t < 60; t++) {
      const b = { cols, rows, holes: [], walls: [], cross: [], tunnels: [], marks: [], ends: [], sol: [] };
      if (use.has('hole')) {   // あなは、左右か上下が対称になるように
        const m = ri(3), k = 1 + ri(1 + Math.floor(N / 22)), s = new Set();
        for (let i = 0; i < k; i++) { const x = ri(cols), y = ri(rows); s.add(y * cols + x); if (m !== 1) s.add(y * cols + cols - 1 - x); if (m !== 0) s.add((rows - 1 - y) * cols + x); if (m === 2) s.add((rows - 1 - y) * cols + cols - 1 - x); }
        if (s.size > N * 0.2) continue; b.holes = [...s];
      }
      if (use.has('cross')) for (let i = 0, k = 1 + ri(1 + Math.floor(N / 30)); i < k; i++) { const c = (1 + ri(rows - 2)) * cols + 1 + ri(cols - 2), q = [c - 1, c + 1, c - cols, c + cols]; if (b.cross.includes(c) || b.holes.includes(c) || q.some((z) => b.holes.includes(z) || b.cross.includes(z))) continue; b.cross.push(c); }
      if (use.has('tunnel')) for (let i = 0, k = 1 + ri(2); i < k; i++) { const h = rnd() < 0.6, n = ri(h ? rows : cols), e = h ? [n * cols, n * cols + cols - 1] : [n, (rows - 1) * cols + n]; if (e.some((z) => b.holes.includes(z)) || b.tunnels.some((z) => z[0] === (h ? 'h' : 'v') && z[1] === n)) continue; b.tunnels.push([h ? 'h' : 'v', n]); }
      const g = graph(b); if (g.nodes.some((n) => g.adj[n].length < (n >= N || b.cross.includes(n) ? 2 : 1))) continue;
      // ひとつながりか
      const seen = new Set([g.nodes[0]]), st = [g.nodes[0]]; while (st.length) for (const [m] of g.adj[st.pop()]) if (!seen.has(m)) { seen.add(m); st.push(m); } if (!b.cross.length && seen.size < g.nodes.length) continue;
      const w = weave(b, g, Math.max(3, Math.min(11, Math.round(sp.colors * g.nodes.length / N))), rnd, 60000); if (!w || w.length > 12) continue;
      // トンネルは、答えの糸が通るものだけ残す
      const link = new Set(); w.forEach((p) => p.forEach((n, i) => { if (i) link.add(wkey(p[i - 1], n)); }));
      const used = (z) => { const e = z[0] === 'h' ? [z[1] * cols, z[1] * cols + cols - 1] : [z[1], (rows - 1) * cols + z[1]]; return link.has(wkey(e[0], e[1])); };
      if (b.tunnels.length) { b.tunnels = b.tunnels.filter(used); if (!b.tunnels.length && t < 50) continue; }
      if (sp.fresh === 'cross' && !b.cross.length) continue;
      for (let i = w.length - 1; i > 0; i--) { const j = ri(i + 1); [w[i], w[j]] = [w[j], w[i]]; }
      b.sol = w; b.ends = w.map((p) => [p[0], p[p.length - 1]]);
      const between = []; for (const n of g.nodes) for (const [m, , tn] of g.adj[n]) if (!tn && n < m && !link.has(wkey(n, m)) && n < N && m < N && !b.cross.includes(n) && !b.cross.includes(m)) between.push(wkey(n, m));
      if (use.has('wall')) for (let i = 0, k = 2 + ri(2 + Math.floor(N / 14)); i < k && between.length; i++) b.walls.push(between.splice(ri(between.length), 1)[0]);
      if (use.has('mark')) { const c = w.map((p, i) => i).filter((i) => w[i].length >= 5); for (let i = 0, k = 1 + ri(3); i < k && c.length; i++) { const q = c.splice(ri(c.length), 1)[0], z = w[q].slice(1, -1).filter((n) => n < N && !b.cross.includes(n)); if (z.length) b.marks.push([z[ri(z.length)], q]); } }
      return b;
    }
    return null;
  }

  // ---------- 糸を動かす ----------
  const start = (b) => ({ b, lines: b.ends.map(() => []), n: 0, lastC: -1, status: 'play' });
  const done = (b, c, L) => L.length > 1 && L[0] !== L[L.length - 1] && b.ends[c].includes(L[0]) && b.ends[c].includes(L[L.length - 1]);
  // cur の色の糸が通ったところで、ほかの糸を切る
  const cut = (lines, c, cur) => { const s = new Set(cur); return lines.map((L, i) => { if (i === c) return cur; const k = L.findIndex((n) => s.has(n)); return k < 0 ? L : k < 2 ? [] : L.slice(0, k); }); };
  // 糸の先を、点 v へのばせるか（返り値は新しい糸。だめなら null）
  function extend(st, g, c, L, v) {
    const k = L.indexOf(v); if (k >= 0) return L.slice(0, k + 1);
    const tip = L[L.length - 1]; if (done(st.b, c, L) || !g.adj[tip].some((q) => q[0] === v)) return null;
    if (st.b.ends.some((e, i) => i !== c && e.includes(v)) || st.b.marks.some((m) => m[0] === v && m[1] !== c)) return null;
    return L.concat(v);
  }
  const filled = (st) => { const s = new Set(); st.lines.forEach((L) => { if (L.length > 1) L.forEach((n) => s.add(n)); }); return s.size; };
  const joined = (st) => st.lines.filter((L, c) => done(st.b, c, L)).length;
  const total = (b) => b.cols * b.rows - b.holes.length + b.cross.length;
  const isClear = (st) => joined(st) === st.b.ends.length && filled(st) === total(st.b);
  const stars = (st) => (st.hints ? (st.hints > 1 ? 1 : 2) : st.n <= st.b.ends.length + 2 ? 3 : st.n <= st.b.ends.length * 2 + 1 ? 2 : 1);

  function board(n, h) { for (let k = 0; k < 20; k++) { const b = make(spec(n), h + k * 7919); if (b) return b; } return make(spec(1), h); }
  const newLevel = (n) => ({ mode: 'level', level: n, ...start(board(n, hash('ito' + n))) });
  const newDaily = (day) => { const h = hash('kyou-ito' + day), n = 22 + (h % 40); return { mode: 'daily', day, level: n, ...start(board(n, h)) }; };
  const newTime = (seed, k, left) => ({ mode: 'time', level: 1, seed, k, left, ...start(board([1, 2, 4, 5, 6, 8, 9, 11, 13, 16, 17, 19][Math.min(k, 11)], hash('t' + seed + '-' + k))) });
  function valid(s) {
    try {
      const b = s.b, g = graph(b), T = b.ends.length;
      return ['level', 'daily', 'time'].includes(s.mode) && s.status === 'play' && Number.isFinite(s.n) && T > 1 && T < 13 && b.sol.length === T && s.lines.length === T && s.lines.every((L, c) => Array.isArray(L) && L.every((n, i) => g.adj[n] && (i ? g.adj[L[i - 1]].some((q) => q[0] === n) : b.ends[c].includes(n)))) && (s.mode !== 'time' || Number.isFinite(s.left));
    } catch (e) { return false; }
  }
  root.Engine = { DX, DY, GIMMICKS, rng, hash, graph, spec, start, done, cut, extend, filled, joined, total, isClear, stars, newLevel, newDaily, newTime, valid };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
