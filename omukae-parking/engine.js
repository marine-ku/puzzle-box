// おむかえパーキング：ルールと問題づくり（画面に依存しない。Node.js でも動く）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // 色（どうぶつ）：名前・色・かげの色
  const KINDS = [
    ['たこ', '#f0445a', '#a81f36'], ['ペンギン', '#3b8bf0', '#1c57ab'], ['ひよこ', '#ffcb1f', '#b98400'], ['かえる', '#46b84e', '#1f7a2c'], ['うさぎ', '#a565e8', '#6a32a8'],
    ['きつね', '#ff8a2a', '#b85605'], ['ぶた', '#ff9cc4', '#c25a88'], ['ぞう', '#3fc7c4', '#1a8583'], ['くま', '#9a6540', '#5f3a20'], ['ひつじ', '#f4f0e6', '#a39c8a']
  ];
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];   // 上・右・下・左
  const SEATS = { 2: 4, 3: 6 };                   // 長さ2の車は4人、長さ3のバスは6人のり
  const SLOTS = 5;
  const TOOLS = { undo: 3, hint: 3 };

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // レベルごとの盤の大きさ・色の数・まざり具合
  function spec(n) {
    const size = Math.min(8, Math.floor((n + 1) / 4));
    const cols = [5, 5, 6, 6, 7, 7, 8, 8, 9][size], rows = [5, 6, 6, 7, 7, 8, 8, 9, 10][size];
    const breath = n > 6 && n % 5 === 0 ? 1 : 0;   // ときどき、すこし楽なレベル
    return {
      cols, rows, colors: Math.min(KINDS.length, 3 + Math.floor((n - 1) / 3)),
      fill: Math.min(0.86, 0.5 + n * 0.018), mix: Math.max(1, Math.min(4, 1 + Math.floor((n + 2) / 6)) - breath),
      hidden: n >= 14 && n % 3 === 2 ? Math.min(0.5, 0.2 + n * 0.004) : 0
    };
  }

  const cellsOf = (c) => { const o = []; for (let i = 0; i < c.len; i++) o.push([c.r + (c.d % 2 ? 0 : i), c.c + (c.d % 2 ? i : 0)]); return o; };
  // 車の前から外までに、ほかの車があれば最初にぶつかる車の番号、なければ -1
  function blocker(st, car) {
    const g = st.grid, dr = DR[car.d], dc = DC[car.d];
    let r = car.r, c = car.c;
    if (car.d === 2) r += car.len - 1; if (car.d === 1) c += car.len - 1;
    for (;;) { r += dr; c += dc; if (r < 0 || c < 0 || r >= st.rows || c >= st.cols) return -1; const v = g[r * st.cols + c]; if (v >= 0) return v; }
  }
  function gap(st, car) {   // ぶつかるまでに進めるマスの数
    const dr = DR[car.d], dc = DC[car.d]; let r = car.r, c = car.c, n = 0;
    if (car.d === 2) r += car.len - 1; if (car.d === 1) c += car.len - 1;
    for (;;) { r += dr; c += dc; if (r < 0 || c < 0 || r >= st.rows || c >= st.cols || st.grid[r * st.cols + c] >= 0) return n; n++; }
  }

  // 車を1台ずつ「いま外へ出られる向き」で置いていく。あとから置いた車を先に出せばよいので、必ずぜんぶ出せる
  function layout(R, sp) {
    const { rows, cols } = sp, grid = new Array(rows * cols).fill(-1), st = { rows, cols, grid }, cars = [];
    const goal = Math.floor(rows * cols * sp.fill); let used = 0;
    const mid = [(rows - 1) / 2, (cols - 1) / 2];
    while (used < goal) {
      const cand = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const len of [2, 3]) for (const hv of [0, 1]) {
        const car = { r, c, len, d: hv };
        const cs = cellsOf(car);
        if (cs.some(([y, x]) => y >= rows || x >= cols || grid[y * cols + x] >= 0)) continue;
        for (const d of [hv, hv + 2]) {
          const k = { r, c, len, d };
          if (blocker(st, k) >= 0) continue;
          // まん中から外へうめる。とちゅうに道をふさぐ車が多いほどおもしろいので、外向きの長さは短めを好む
          const dist = Math.abs(r + (hv ? 0 : (len - 1) / 2) - mid[0]) + Math.abs(c + (hv ? (len - 1) / 2 : 0) - mid[1]);
          cand.push([dist * 0.8 + R() * 2.4 + (len === 3 ? 0.35 : 0), k]);
        }
      }
      if (!cand.length) break;
      cand.sort((a, b) => a[0] - b[0]);
      const k = cand[0][1]; k.i = cars.length;
      for (const [y, x] of cellsOf(k)) grid[y * cols + x] = k.i;
      cars.push(k); used += k.len;
    }
    return { cars, grid };
  }

  function make(seed, sp) {
    for (let v = 0; ; v++) {
      const R = rng(hash(seed + (v ? '#' + v : '')));
      const { cars, grid } = layout(R, sp);
      if (cars.length < sp.colors) continue;
      const ks = KINDS.map((_, i) => i).slice(0, sp.colors);
      const kinds = cars.map((_, i) => ks[i % ks.length]);
      for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
      cars.forEach((c, i) => { c.k = kinds[i]; c.s = 0; c.n = 0; c.cap = SEATS[c.len]; });
      // 出せる順番を1つ決めて、その順に車が来たときに乗れるように、お客さんの列を作る
      const sim = { rows: sp.rows, cols: sp.cols, grid: grid.slice() }, left = new Set(cars), park = [], queue = [], order = [];
      while (left.size || park.length) {
        while (park.length < sp.mix && left.size) {
          const ok = [...left].filter((c) => blocker(sim, c) < 0);
          const c = ok[Math.floor(R() * ok.length)];
          left.delete(c); order.push(c.i); for (const [y, x] of cellsOf(c)) sim.grid[y * sim.cols + x] = -1;
          park.push({ k: c.k, n: c.cap });
        }
        const p = park[Math.floor(R() * park.length)], t = Math.min(p.n, 1 + Math.floor(R() * 3) + (sp.mix === 1 ? 6 : 0));
        for (let i = 0; i < t; i++) queue.push(p.k);
        p.n -= t; if (!p.n) park.splice(park.indexOf(p), 1);
      }
      const hid = sp.hidden ? cars.filter((c) => blocker({ rows: sp.rows, cols: sp.cols, grid }, c) >= 0 && R() < sp.hidden).map((c) => c.i) : [];
      const st = { rows: sp.rows, cols: sp.cols, cars, grid, queue, q: 0, slots: new Array(SLOTS).fill(-1), hid, status: 'play', taps: 0, undo: TOOLS.undo, hint: TOOLS.hint, added: false, used: 0, hist: [] };
      // 決めた順番で本当にクリアできるかを確かめる
      const t = clone(st); let ok = true;
      for (const i of order) if (!tap(t, i)) { ok = false; break; }
      if (ok && t.status === 'clear') { st.plan = order; return st; }
    }
  }
  const newLevel = (n) => Object.assign(make('omukae' + n, spec(n)), { mode: 'level', level: n, day: '' });
  const newDaily = (day) => Object.assign(make('omukae-day' + day, Object.assign(spec(30), { hidden: 0.3 })), { mode: 'daily', level: 0, day });
  const clone = (st) => ({ ...st, cars: st.cars.map((c) => ({ ...c })), grid: st.grid.slice(), slots: st.slots.slice(), hid: st.hid.slice(), hist: [] });

  // 列の先頭の人が、同じ色のとまっている車に乗れるだけ乗る。起きたことを順に返す
  function board(st) {
    const ev = [];
    while (st.q < st.queue.length) {
      const k = st.queue[st.q];
      const i = st.order.find((x) => st.cars[x].k === k);
      if (i === undefined) break;
      const c = st.cars[i];
      c.n++; ev.push({ t: 'on', car: i, q: st.q, k }); st.q++;
      if (c.n >= c.cap) { const s = st.slots.indexOf(i); st.slots[s] = -1; st.order = st.order.filter((x) => x !== i); c.s = 2; ev.push({ t: 'go', car: i, slot: s }); }
    }
    return ev;
  }
  // 車をタップ。出られなければ null
  function tap(st, i) {
    const c = st.cars[i];
    if (!c || c.s !== 0 || st.status !== 'play') return null;
    const slot = st.slots.indexOf(-1);
    if (slot < 0 || blocker(st, c) >= 0) return null;
    if (!st.order) st.order = [];
    st.hist.push({ cars: st.cars.map((x) => [x.s, x.n]), slots: st.slots.slice(), q: st.q, hid: st.hid.slice(), order: st.order.slice() });
    for (const [y, x] of cellsOf(c)) st.grid[y * st.cols + x] = -1;
    c.s = 1; st.slots[slot] = i; st.order.push(i); st.taps++;
    st.hid = st.hid.filter((h) => h !== i && blocker(st, st.cars[h]) >= 0);
    const ev = board(st);
    if (st.q >= st.queue.length) st.status = 'clear';
    else if (st.slots.indexOf(-1) < 0) st.status = 'stuck';
    return { car: i, slot, ev };
  }
  function undo(st) {
    if (!st.hist.length || st.undo <= 0) return false;
    const h = st.hist.pop();
    h.cars.forEach(([s, n], i) => { st.cars[i].s = s; st.cars[i].n = n; });
    st.slots = h.slots; if (st.added && st.slots.length === SLOTS) st.slots.push(-1);
    st.q = h.q; st.hid = h.hid; st.order = h.order; st.status = 'play'; st.undo--; st.used++;
    regrid(st);
    return true;
  }
  function regrid(st) { st.grid = new Array(st.rows * st.cols).fill(-1); for (const c of st.cars) if (c.s === 0) for (const [y, x] of cellsOf(c)) st.grid[y * st.cols + x] = c.i; }
  function addSlot(st) {
    if (st.added || st.status === 'clear') return false;
    st.added = true; st.slots.push(-1); st.used++; st.status = 'play';
    return true;
  }
  // 次に出すとよい車をさがす（ここからクリアできる順番を、列の先頭に近い色から順にためす）。なければ -1
  function solve(st, budget) {
    let n = budget || 4000; const seen = new Set();
    const go = (s) => {
      if (s.status === 'clear') return [];
      if (s.status !== 'play' || n-- <= 0) return null;
      const key = s.cars.map((c) => c.s).join('');
      if (seen.has(key)) return null; seen.add(key);
      // 列で、とまっている車の空きを引いたあと、次に足りなくなる色が来る順
      const room = {}; for (const i of s.order || []) room[s.cars[i].k] = (room[s.cars[i].k] || 0) + s.cars[i].cap - s.cars[i].n;
      const need = {}; for (let q = s.q; q < s.queue.length; q++) { const k = s.queue[q]; if (room[k] > 0) room[k]--; else if (need[k] === undefined) need[k] = q; }
      // その車がどいたら、早く必要な色の車が出られるようになるか
      const can = s.cars.filter((c) => c.s === 0 && blocker(s, c) < 0);
      const val = (c) => (need[c.k] === undefined ? 1e6 : need[c.k]);
      const best = new Map(can.map((c) => [c, val(c) - s.q]));
      for (const c of s.cars) if (c.s === 0) { const b = blocker(s, c); if (b >= 0 && best.has(s.cars[b])) best.set(s.cars[b], Math.min(best.get(s.cars[b]), val(c) - s.q + 6)); }
      can.sort((a, b) => best.get(a) - best.get(b));
      for (const c of can) { const t = clone(s); t.order = (s.order || []).slice(); tap(t, c.i); const r = go(t); if (r) return [c.i, ...r]; if (n <= 0) return null; }
      return null;
    };
    const copy = () => { const s = clone(st); s.order = (st.order || []).slice(); return s; };
    const found = go(copy());
    if (found || !st.plan) return found;
    // さがしきれなかったときは、問題を作ったときの順番（まだ出していない車）でもためす
    const s = copy(), rest = st.plan.filter((i) => st.cars[i].s === 0);
    for (const i of rest) if (!tap(s, i)) return null;
    return s.status === 'clear' ? rest : null;
  }
  const stars = (st) => Math.max(1, 3 - st.used);
  // 保存から読みこむ（もどすの記録は持たない）
  function load(g) {
    const st = Object.assign({}, g, { cars: g.cars.map((c) => ({ ...c })), queue: g.queue.slice(), slots: g.slots.slice(), hid: (g.hid || []).slice(), order: (g.order || []).slice(), hist: (g.hist || []).slice() });
    regrid(st);
    return st;
  }
  return { KINDS, DR, DC, SEATS, SLOTS, TOOLS, spec, newLevel, newDaily, tap, undo, addSlot, solve, stars, load, blocker, gap, cellsOf, clone };
});
