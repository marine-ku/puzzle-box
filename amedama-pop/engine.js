// あめだまポップ：盤面のルール（画面に依存しない。Node.js でも動く）
(function (root) {
  'use strict';
  const COLS = 8, ROWS = 9;
  const COLORS = ['red', 'yellow', 'blue', 'green', 'purple'];
  const RANK = { rainbow: 3, bomb: 2, rh: 1, rv: 1 };
  let rnd = Math.random;
  let nextId = 1;

  const ri = (n) => Math.floor(rnd() * n);
  const isSpecial = (t) => !!t && t.type in RANK;
  const isNormal = (t) => !!t && t.type === 'n';
  const mk = (color, type, hp) => ({ id: nextId++, color, type: type || 'n', hp: hp || 0 });
  const randColor = (st) => COLORS[ri(st.nColors)];
  const inside = (st, r, c) => r >= 0 && r < st.rows && c >= 0 && c < st.cols;
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function nb(st, r, c) { return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => inside(st, y, x)); }

  // 何個そろえると何ができるか
  function specialFor(n) { return n >= 9 ? 'rainbow' : n >= 7 ? 'bomb' : n >= 5 ? (rnd() < 0.5 ? 'rh' : 'rv') : null; }
  function hintFor(n) { return n >= 9 ? 'rainbow' : n >= 7 ? 'bomb' : n >= 5 ? 'rocket' : null; }

  function newGame(mode, stage) {
    const s = stage || 1;
    const st = { mode, stage: s, cols: COLS, rows: ROWS, nColors: 5, score: 0, moves: null, movesTotal: null, goals: [], status: 'play', extraUsed: false, grid: [] };
    if (mode === 'stage') {
      st.nColors = s <= 2 ? 4 : 5;
      st.moves = st.movesTotal = 24 + ri(7);
    }
    for (let r = 0; r < ROWS; r++) { const row = []; for (let c = 0; c < COLS; c++) row.push(mk(randColor(st))); st.grid.push(row); }
    let crates = 0;
    if (mode === 'stage' && s >= 4) {
      crates = Math.min(4 + Math.floor((s - 4) * 0.4), 11);
      const p2 = s >= 10 ? Math.min(0.1 + (s - 10) * 0.01, 0.35) : 0;
      for (const [r, c] of crateCells(crates)) st.grid[r][c] = mk(null, 'crate', rnd() < p2 ? 2 : 1);
      st.goals.push({ key: 'crate', need: crates, left: crates });
    }
    if (mode === 'stage') {
      const n = s < 2 ? 1 : (s < 6 || crates) ? 2 : 3;
      const total = Math.min(22 + s * 1.5, 46) * (crates ? 0.7 : 1);
      for (const k of shuffle(COLORS.slice(0, st.nColors)).slice(0, n)) {
        const need = Math.max(8, Math.round(total / n * (0.85 + rnd() * 0.3)));
        st.goals.push({ key: k, need, left: need });
      }
    }
    ensureMoves(st);
    return st;
  }

  // チョコの置き方：ステージごとに形を選ぶ（ちらばる・まんなかの帯・左右対称・上・下・両はし・ななめ）
  // どの行も半分ちょっとまでにして、上からのあめの通り道をふさがない
  function crateCells(n) {
    const all = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) all.push([r, c]);
    const shapes = [
      () => true,
      (r) => r >= 3 && r <= 5,
      () => true,
      (r) => r <= 3,
      (r) => r >= ROWS - 4,
      (r, c) => c <= 1 || c >= COLS - 2,
      (r, c) => Math.abs(r - c * (ROWS - 1) / (COLS - 1)) <= 1 || Math.abs(r - (COLS - 1 - c) * (ROWS - 1) / (COLS - 1)) <= 1
    ];
    const kind = ri(shapes.length), mirror = kind === 2 || kind === 6;
    const out = [], perRow = new Array(ROWS).fill(0), taken = new Set();
    const put = (r, c) => {
      if (taken.has(r * COLS + c) || perRow[r] >= 5) return false;
      taken.add(r * COLS + c); perRow[r]++; out.push([r, c]); return true;
    };
    for (const [r, c] of shuffle(all.filter(([r, c]) => shapes[kind](r, c)))) {
      if (out.length >= n) break;
      if (mirror && c !== COLS - 1 - c) {
        if (out.length + 2 > n || perRow[r] > 3 || taken.has(r * COLS + c) || taken.has(r * COLS + COLS - 1 - c)) continue;
        put(r, c); put(r, COLS - 1 - c);
      } else put(r, c);
    }
    for (const [r, c] of shuffle(all)) { if (out.length >= n) break; put(r, c); } // 足りないぶんはどこでも
    return out;
  }

  function load(st) {
    for (const row of st.grid) for (const t of row) if (t && t.id >= nextId) nextId = t.id + 1;
    return st;
  }

  function credit(st, key) { const g = st.goals.find((g) => g.key === key); if (g && g.left > 0) g.left--; }

  function groupAt(st, r, c) {
    const t = st.grid[r][c];
    if (!isNormal(t)) return [];
    const seen = new Set([r * COLS + c]), out = [[r, c, 0]];
    for (let i = 0; i < out.length; i++) {
      const [y, x, d] = out[i];
      for (const [ny, nx] of nb(st, y, x)) {
        const o = st.grid[ny][nx], k = ny * COLS + nx;
        if (!seen.has(k) && isNormal(o) && o.color === t.color) { seen.add(k); out.push([ny, nx, d + 1]); }
      }
    }
    return out;
  }

  const wave = (res) => { const w = { items: [], fx: [] }; res.waves.push(w); return w; };

  function damage(st, y, x, w, d, hit) {
    const t = st.grid[y][x];
    if (!t || t.type !== 'crate' || hit.has(t.id)) return;
    hit.add(t.id);
    t.hp--;
    st.score += 20;
    w.items.push({ k: 'hit', id: t.id, hp: t.hp, d });
    if (t.hp <= 0) { st.grid[y][x] = null; credit(st, 'crate'); }
  }

  function hitCell(st, y, x, w, next, hit, d) {
    const t = st.grid[y][x];
    if (!t) return;
    if (t.type === 'crate') return damage(st, y, x, w, d, hit);
    st.grid[y][x] = null;
    if (isSpecial(t)) { w.items.push({ k: 'arm', id: t.id, d }); next.push({ r: y, c: x, tile: t }); return; }
    w.items.push({ k: 'pop', id: t.id, color: t.color, d });
    credit(st, t.color);
    st.score += 15;
  }

  function mostColor(st) {
    const n = {};
    for (const row of st.grid) for (const t of row) if (isNormal(t)) n[t.color] = (n[t.color] || 0) + 1;
    let best = null;
    for (const k in n) if (!best || n[k] > n[best]) best = k;
    return best;
  }

  // 特別なあめが発動したときに消えるマス
  function areaOf(st, tr, w, next) {
    const { r, c, tile: a, partner: b } = tr;
    const cells = [];
    const add = (y, x) => { if (inside(st, y, x)) cells.push([y, x]); };
    w.items.push({ k: 'fire', id: a.id, d: 0 });
    const ty = b ? [a.type, b.type] : [a.type];
    const rockets = ty.filter((t) => t === 'rh' || t === 'rv').length;
    const bombs = ty.filter((t) => t === 'bomb').length;
    if (ty.includes('rainbow')) {
      const rb = a.type === 'rainbow' ? a : b, other = rb === a ? b : a;
      if (other && other.type === 'rainbow') {
        for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) add(y, x);
        w.fx.push({ k: 'flash', r, c });
        return cells;
      }
      let color = rb.color;
      const pick = (col) => { const out = []; for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) if (isNormal(st.grid[y][x]) && st.grid[y][x].color === col) out.push([y, x]); return out; };
      let targets = pick(color);
      if (!targets.length) { color = mostColor(st); targets = color ? pick(color) : []; }
      w.fx.push({ k: 'zap', r, c, color, to: targets.map(([y, x]) => [y, x]) });
      if (!other) return targets;
      for (const [y, x] of targets) {
        const t = st.grid[y][x];
        t.type = other.type === 'bomb' ? 'bomb' : (rnd() < 0.5 ? 'rh' : 'rv');
        credit(st, t.color);
        st.score += 15;
        st.grid[y][x] = null;
        w.items.push({ k: 'conv', id: t.id, type: t.type, d: (Math.abs(y - r) + Math.abs(x - c)) * 20 });
        next.push({ r: y, c: x, tile: t });
      }
      return [];
    }
    const row = (y) => { if (y < 0 || y >= st.rows) return; for (let x = 0; x < st.cols; x++) add(y, x); w.fx.push({ k: 'row', r: y, c }); };
    const col = (x) => { if (x < 0 || x >= st.cols) return; for (let y = 0; y < st.rows; y++) add(y, x); w.fx.push({ k: 'col', r, c: x }); };
    const blast = (rad) => {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (Math.abs(dy) + Math.abs(dx) <= rad + 1) add(r + dy, c + dx);
      w.fx.push({ k: 'ring', r, c, rad });
    };
    if (bombs && rockets) { for (let d = -1; d <= 1; d++) { row(r + d); col(c + d); } }
    else if (rockets === 2) { row(r); col(c); }
    else if (bombs === 2) blast(3);
    else if (a.type === 'bomb') blast(2);
    else if (a.type === 'rh') row(r);
    else col(c);
    return cells;
  }

  function runWaves(st, triggers, res, w) {
    let cur = triggers;
    while (cur.length) {
      const next = [], hit = new Set();
      for (const tr of cur) {
        const cells = areaOf(st, tr, w, next);
        for (const [y, x] of cells) hitCell(st, y, x, w, next, hit, (Math.abs(y - tr.r) + Math.abs(x - tr.c)) * 26);
      }
      cur = next;
      if (cur.length) w = wave(res);
    }
  }

  // あめを下に詰める。チョコは動かない。チョコの真下には、となりの列からななめにすべり込む
  function settle(st) {
    const R = st.rows, C = st.cols, g = st.grid;
    const fixed = (t) => !!t && t.type === 'crate';
    let flip = false;
    for (let guard = 0; guard < 300; guard++) {
      let moved = false;
      for (let c = 0; c < C; c++) for (let r = R - 1; r >= 0; r--) {
        if (g[r][c]) continue;
        let k = r - 1;
        while (k >= 0 && !g[k][c]) k--;
        if (k < 0) { g[r][c] = mk(randColor(st)); moved = true; }
        else if (!fixed(g[k][c])) { g[r][c] = g[k][c]; g[k][c] = null; moved = true; }
      }
      if (moved) continue;
      // まっすぐ埋まらない穴（上がチョコでふさがっている）を、ななめ上から1つずつ埋める
      flip = !flip;
      for (let r = R - 1; r >= 1 && !moved; r--) for (let c = 0; c < C && !moved; c++) {
        if (g[r][c]) continue;
        for (const dc of flip ? [-1, 1] : [1, -1]) {
          const x = c + dc;
          if (x < 0 || x >= C) continue;
          const t = g[r - 1][x];
          if (t && !fixed(t)) { g[r][c] = t; g[r - 1][x] = null; moved = true; break; }
        }
      }
      if (!moved) break;
    }
  }

  function updateStatus(st) {
    if (st.mode !== 'stage' || st.status !== 'play') return;
    if (st.goals.every((g) => g.left <= 0)) st.status = 'won';
    else if (st.moves <= 0) st.status = 'lost';
  }

  // マスをタップしたとき。盤面を最後まで進め、画面が動きを描くための記録を返す
  function tap(st, r, c) {
    if (st.status !== 'play') return null;
    const t = st.grid[r] && st.grid[r][c];
    if (!t) return null;
    const before = st.score;
    const res = { waves: [], created: null, r, c };
    if (isSpecial(t)) {
      const w = wave(res);
      let p = null;
      for (const [y, x] of nb(st, r, c)) {
        const o = st.grid[y][x];
        if (isSpecial(o) && (!p || RANK[o.type] > RANK[p.t.type])) p = { t: o, r: y, c: x };
      }
      if (p) { st.grid[p.r][p.c] = null; w.items.push({ k: 'gather', id: p.t.id, r, c, d: 0 }); }
      st.grid[r][c] = null;
      runWaves(st, [{ r, c, tile: t, partner: p && p.t }], res, w);
    } else if (isNormal(t)) {
      const g = groupAt(st, r, c);
      if (g.length < 2) return { nope: true, r, c };
      const w = wave(res), sp = specialFor(g.length), hit = new Set();
      for (const [y, x, d] of g) {
        const o = st.grid[y][x];
        w.items.push(sp ? { k: 'gather', id: o.id, r, c, d: 0 } : { k: 'pop', id: o.id, color: o.color, d: d * 22 });
        st.grid[y][x] = null;
        credit(st, o.color);
      }
      for (const [y, x, d] of g) for (const [ny, nx] of nb(st, y, x)) damage(st, ny, nx, w, d * 22, hit);
      st.score += g.length * g.length * 5;
      if (sp) { const s2 = mk(t.color, sp); st.grid[r][c] = s2; res.created = { id: s2.id, type: sp, color: t.color, r, c }; }
    } else return null;
    if (st.mode === 'stage') st.moves--;
    settle(st);
    updateStatus(st);
    res.points = st.score - before;
    return res;
  }

  // クリア後のおまけ：残り手数ぶんのあめをロケットに変える
  function bonus(st) {
    const res = { waves: [], created: null };
    const w = wave(res);
    const cells = [];
    for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) if (isNormal(st.grid[y][x])) cells.push([y, x]);
    shuffle(cells);
    const n = Math.min(st.moves || 0, 15, cells.length);
    for (let i = 0; i < n; i++) {
      const [y, x] = cells[i], t = st.grid[y][x];
      t.type = rnd() < 0.5 ? 'rh' : 'rv';
      w.items.push({ k: 'conv', id: t.id, type: t.type, d: i * 60 });
    }
    st.score += (st.moves || 0) * 50;
    st.moves = 0;
    return res;
  }

  // 盤面にある特別なあめをすべて発動する（手数は使わない）
  function fireAll(st) {
    const before = st.score;
    const res = { waves: [], created: null };
    const tr = [];
    for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) {
      const t = st.grid[y][x];
      if (isSpecial(t)) { tr.push({ r: y, c: x, tile: t }); st.grid[y][x] = null; }
    }
    if (!tr.length) return null;
    runWaves(st, tr, res, wave(res));
    settle(st);
    res.points = st.score - before;
    return res;
  }

  function hasMove(st) {
    for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) {
      const t = st.grid[y][x];
      if (isSpecial(t)) return true;
      if (!isNormal(t)) continue;
      if (x + 1 < st.cols && isNormal(st.grid[y][x + 1]) && st.grid[y][x + 1].color === t.color) return true;
      if (y + 1 < st.rows && isNormal(st.grid[y + 1][x]) && st.grid[y + 1][x].color === t.color) return true;
    }
    return false;
  }

  // 消せる組がないときは、ふつうのあめだけ並べ替える。並べ替えたら true
  function ensureMoves(st) {
    if (hasMove(st)) return false;
    const cells = [];
    for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) if (isNormal(st.grid[y][x])) cells.push([y, x]);
    const tiles = cells.map(([y, x]) => st.grid[y][x]);
    for (let i = 0; i < 30; i++) {
      shuffle(tiles);
      cells.forEach(([y, x], j) => { st.grid[y][x] = tiles[j]; });
      if (hasMove(st)) return true;
    }
    for (const [y, x] of cells) for (const [ny, nx] of nb(st, y, x)) if (isNormal(st.grid[ny][nx])) { st.grid[ny][nx].color = st.grid[y][x].color; return true; }
    return true;
  }

  function addMoves(st, n) { st.moves += n; st.status = 'play'; st.extraUsed = true; }

  function hints(st) {
    const out = new Map(), seen = new Set();
    for (let y = 0; y < st.rows; y++) for (let x = 0; x < st.cols; x++) {
      const t = st.grid[y][x];
      if (!isNormal(t) || seen.has(t.id)) continue;
      const g = groupAt(st, y, x), h = hintFor(g.length);
      for (const [gy, gx] of g) { const o = st.grid[gy][gx]; seen.add(o.id); if (h) out.set(o.id, h); }
    }
    return out;
  }

  const api = { COLS, ROWS, COLORS, newGame, load, tap, bonus, fireAll, hasMove, ensureMoves, addMoves, hints, groupAt, isSpecial, isNormal, setRandom: (f) => { rnd = f; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
