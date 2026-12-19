// つみつみ世界の国：ゲームのしくみ（物理・順番・勝ち負け・CPU）。画面には依存せず、Node.js でも動く
(function (root) {
  'use strict';
  const pl = root.planck || (typeof require === 'function' ? require('./planck.min.js') : null);
  const COUNTRIES = root.COUNTRIES || (typeof require === 'function' ? (root.window = root.window || root, require('./countries.js'), root.COUNTRIES) : null);

  // 物理の世界の 1 = 600km。国はすべて同じ縮尺（面積の比は実物どおり）
  const KM = 600;
  const ISLAND_A = 0;      // 台のロシアの傾き（北が上のまま）
  const SEA_RATIO = 0.8;   // ロシアの高さのうち、海の上に出ている割合
  const GAP = 0.8;         // 落とす前に、いちばん上からどれだけ上につるすか
  const FRICTION = 2.0;    // すべりにくさ（約60度の坂でもすべらない）
  const GRAV = 12;
  const DT = 1 / 60;
  const ROT = Math.PI / 4; // 1回で45度まわす

  // 形：rings は輪郭（1つめが本島、2つめからは島。島の国は、島どうしがつながった1つの形として動く）。pts はすべての点
  const toShape = (p) => {
    const rings = p.rings.map((r) => r.map((q) => [q[0] / KM, q[1] / KM]));
    return {
      n: p.n, code: p.code, name: p.name, short: p.short, region: p.region, area: p.area, rings, pts: [].concat(...rings),
      parts: p.parts.map(([r, ...ix]) => ix.map((k) => rings[r][k])),
      label: [p.label[0] / KM, p.label[1] / KM, p.label[2] / KM]
    };
  };
  const BASE = toShape(COUNTRIES[0]);           // 台にする国（ロシア）
  const SHAPES = COUNTRIES.slice(1).map(toShape); // 落とす国（n は 1 から）
  const REGIONS = ['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア'];
  const shapeOf = (n) => (n === 0 ? BASE : SHAPES[n - 1]);

  // 回したときの形の上下左右のはし（つるす高さを決める）
  function extent(n, a) {
    const s = shapeOf(n), c = Math.cos(a), si = Math.sin(a);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of s.pts) {
      const x = q[0] * c - q[1] * si, y = q[0] * si + q[1] * c;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, x1, y0, y1 };
  }
  function bounds(p) {
    const pos = p.b.getPosition();
    const e = extent(p.n, p.b.getAngle());
    return { x0: pos.x + e.x0, x1: pos.x + e.x1, y0: pos.y + e.y0, y1: pos.y + e.y1 };
  }

  // 台のロシア：いちばん高いところが y=0、左右のまん中が x=0 になるように置く。海面は SEA
  const ISLAND = (() => {
    const e = extent(0, ISLAND_A);
    const x = -(e.x0 + e.x1) / 2, y = -e.y1;
    const c = Math.cos(ISLAND_A), si = Math.sin(ISLAND_A);
    const pts = BASE.pts.map((q) => [x + q[0] * c - q[1] * si, y + q[0] * si + q[1] * c]);
    // 上から見た地面の高さ（x ごと）
    const topAt = (px) => {
      let t = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const A = pts[i], B = pts[(i + 1) % pts.length];
        if ((A[0] - px) * (B[0] - px) <= 0 && A[0] !== B[0]) t = Math.max(t, A[1] + (px - A[0]) / (B[0] - A[0]) * (B[1] - A[1]));
      }
      return t;
    };
    const peakX = pts.reduce((m, q) => (q[1] > m[1] ? q : m))[0]; // てっぺんの x
    return { n: 0, x, y, a: ISLAND_A, pts, w: e.x1 - e.x0, h: e.y1 - e.y0, x0: e.x0 + x, x1: e.x1 + x, topAt, peakX };
  })();
  const SEA = -ISLAND.h * SEA_RATIO;
  const XMAX = ISLAND.w / 2 + 0.6;   // つるした国を動かせる範囲
  const START_X = 0;                // はじめにつるす位置（ロシアの左右のまん中）

  function newWorld() {
    const w = new pl.World({ gravity: pl.Vec2(0, -GRAV) });
    const g = w.createBody({ type: 'static', position: pl.Vec2(ISLAND.x, ISLAND.y), angle: ISLAND.a });
    for (const part of BASE.parts) g.createFixture(new pl.Polygon(part.map((q) => pl.Vec2(q[0], q[1]))), { friction: FRICTION });
    return w;
  }
  function addPiece(w, n, x, y, a) {
    const b = w.createBody({ type: 'dynamic', position: pl.Vec2(x, y), angle: a, angularDamping: 0.6, linearDamping: 0.1 });
    for (const part of shapeOf(n).parts) {
      b.createFixture(new pl.Polygon(part.map((q) => pl.Vec2(q[0], q[1]))), { density: 1, friction: FRICTION, restitution: 0 });
    }
    return b;
  }
  const slow = (b) => { const v = b.getLinearVelocity(); return !b.isAwake() || (v.x * v.x + v.y * v.y < 0.0016 && Math.abs(b.getAngularVelocity()) < 0.04); };
  // 落ちた：海についた、または横に遠く離れた
  const fallen = (bd) => bd.y0 < SEA - 0.05 || bd.x1 < -ISLAND.w / 2 - 3 || bd.x0 > ISLAND.w / 2 + 3;

  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // mode: 'solo'（ひとり）, 'duo'（ふたりで交代）, 'cpu'（CPUと対戦。CPUは2ばんめ＝turn 1）
  class Game {
    constructor(mode, opt) {
      opt = opt || {};
      this.mode = mode;
      this.level = opt.level || 2;
      this.rnd = opt.rnd || Math.random;
      this.world = newWorld();
      this.pieces = [];         // { n, b, by（置いた人）, gone（海にしずんだ） }
      this.bag = [];
      this.turn = 0;
      this.count = 0;
      this.top = 0;             // 積んだもののいちばん上（物理の単位）
      this.best = 0;            // このゲームでいちばん高かったとき
      this.cur = this.draw();
      this.next = this.draw();
      this.hx = START_X; this.ha = 0; // はじめは、ロシアのまん中の真上
      this.phase = 'aim';       // aim（ねらう）→ fall（落ちている）→ aim … / over（おわり）
      this.loser = -1;
      this.t = 0; this.rest = 0; this.overT = 0;
      this.events = [];
      this.lastBy = 0;
      this.drops = 0;
    }
    draw() { if (!this.bag.length) this.bag = shuffle(SHAPES.map((s) => s.n), this.rnd); return this.bag.pop(); }
    hangY(n, a) { return this.top + GAP - extent(n == null ? this.cur : n, a == null ? this.ha : a).y0; }
    clampX(x) { return Math.max(-XMAX, Math.min(XMAX, x)); }
    move(x) { if (this.phase === 'aim') this.hx = this.clampX(x); }
    rotate(dir) { if (this.phase === 'aim') this.ha += (dir || -1) * ROT; }
    drop() {
      if (this.phase !== 'aim') return false;
      const y = this.hangY();
      const b = addPiece(this.world, this.cur, this.hx, y, this.ha);
      this.pieces.push({ n: this.cur, b, by: this.turn });
      this.lastBy = this.turn;
      this.phase = 'fall'; this.t = 0; this.rest = 0; this.drops++;
      this.events.push({ type: 'drop', n: this.cur, x: this.hx, y, a: this.ha, by: this.turn });
      return true;
    }
    computeTop() {
      let t = 0;
      for (const p of this.pieces) if (!p.gone && !p.fell) t = Math.max(t, bounds(p).y1);
      return t;
    }
    step() {
      if (this.phase === 'aim' && this.pieces.every((p) => p.gone || slow(p.b))) return; // 止まっているときは計算しない
      this.world.step(DT, 8, 3);
      for (const p of this.pieces) {
        if (p.gone) continue;
        const bd = bounds(p);
        if (!p.fell && fallen(bd)) {
          p.fell = true;
          this.events.push({ type: 'fall', n: p.n });
          if (this.phase !== 'over') { this.phase = 'over'; this.loser = this.lastBy; this.overT = 0; this.events.push({ type: 'over', loser: this.loser }); }
        }
        if (bd.y1 < SEA - 4) { p.gone = true; this.world.destroyBody(p.b); }
      }
      if (this.phase === 'over') { this.overT += DT; return; }
      if (this.phase === 'fall') {
        this.t += DT;
        const still = this.pieces.every((p) => p.gone || slow(p.b));
        this.rest = still ? this.rest + DT : 0;
        if ((this.t > 0.7 && this.rest > 0.45) || this.t > 8) this.settle();
      }
    }
    settle() {
      this.count++;
      this.top = this.computeTop();
      this.best = Math.max(this.best, this.top);
      if (this.mode !== 'solo') this.turn = 1 - this.turn;
      this.cur = this.next; this.next = this.draw();
      this.ha = 0;
      this.hx = this.clampX(this.hx);
      this.phase = 'aim';
      this.events.push({ type: 'next' });
    }
    cpuTurn() { return this.mode === 'cpu' && this.turn === 1 && this.phase === 'aim'; }
    snapshot() {
      return this.pieces.filter((p) => !p.gone && !p.fell).map((p) => { const q = p.b.getPosition(); return { n: p.n, x: q.x, y: q.y, a: p.b.getAngle() }; });
    }
  }

  // ---------- CPU：候補の置き方を、べつの世界でためしに落としてみて、いちばんゆれないものを選ぶ ----------
  // ジェネレーターなので、少しずつ進めて画面を止めないようにできる。さいごに { x, a } を返す
  const LEVELS = { 1: { angles: 8, xs: 0, tries: 6, err: 0.3, check: 0 }, 2: { angles: 3, xs: 4, tries: 2, err: 0.04, check: 3 }, 3: { angles: 3, xs: 6, tries: 4, err: 0, check: 4 } };
  // 1つの置き方をためす。少しずつ進めるために、ときどき null を返す
  function* trial(snap, n, x, a, top0) {
    const w = newWorld();
    const bodies = snap.map((s) => ({ s, p: { n: s.n, b: addPiece(w, s.n, s.x, s.y, s.a) } }));
    const nb = { n, b: addPiece(w, n, x, top0 + GAP - extent(n, a).y0, a) };
    const all = bodies.map((o) => o.p).concat([nb]);
    let t = 0, rest = 0, fell = false;
    while (t < 5) {
      w.step(DT, 8, 3); t += DT;
      if (all.some((p) => fallen(bounds(p)))) { fell = true; break; }
      rest = all.every((p) => slow(p.b)) ? rest + DT : 0;
      if (t > 0.7 && rest > 0.45) break;
      if (Math.round(t / DT) % 6 === 0) yield null;
    }
    let disp = 0;
    for (const o of bodies) { const p = o.p.b.getPosition(); disp += Math.hypot(p.x - o.s.x, p.y - o.s.y) + Math.abs(o.p.b.getAngle() - o.s.a) * 0.5; }
    const np = nb.b.getPosition(), ne = extent(n, nb.b.getAngle());
    const edge = Math.max(0, SEA + 1.5 - (np.y + ne.y0)); // 海に近いほど、あとで落ちやすい
    let top = 0;
    for (const p of all) top = Math.max(top, bounds(p).y1);
    return (fell ? -1000 : 0) - disp * 4 - Math.max(0, top - top0) * 0.6 - (np.y + ne.y0 - top0) * 0.3 - edge * 1.2 - (t >= 5 ? 2 : 0);
  }
  // 考える時間は、だいたい maxMs まで（それをこえたら、残りの候補はためさない）
  function* planCPU(game, level, maxMs) {
    const t0 = Date.now(), late = () => Date.now() - t0 > (maxMs || 3500);
    const L = LEVELS[level] || LEVELS[2];
    const rnd = game.rnd;
    const snap = game.snapshot();
    const n = game.cur, top0 = game.top;
    // ねらう範囲：ロシアの上の面（海から十分に高いところ）
    let lo = Infinity, hi = -Infinity;
    for (let x = ISLAND.x0; x <= ISLAND.x1; x += 0.1) if (ISLAND.topAt(x) > SEA * 0.55) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    lo += 0.3; hi -= 0.3;
    // 平たくなる向き（回したときの高さが低い順）を優先してためす
    const angles = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const e = extent(n, k * ROT); return { a: k * ROT, h: e.y1 - e.y0 }; }).sort((p, q) => p.h - q.h);
    const cands = [];
    for (const g of angles.slice(0, L.xs ? L.angles : 0)) {
      for (let i = 0; i < L.xs; i++) cands.push({ x: lo + (hi - lo) * (i + 0.2 + 0.6 * rnd()) / L.xs, a: g.a });
    }
    for (let i = 0; i < L.tries; i++) cands.push({ x: lo + (hi - lo) * rnd(), a: angles[Math.floor(rnd() * L.angles)].a });
    for (const c of cands) c.score = late() ? -2000 : yield* trial(snap, n, c.x, c.a, top0);
    cands.sort((p, q) => q.score - p.score);
    // よさそうなものは、少しずれても大丈夫かをたしかめる（いちばん悪い結果で比べる）
    let best = cands[0];
    if (L.check) {
      const checked = [];
      for (const c of cands.slice(0, L.check)) {
        if (c.score < -500 || late()) break;
        for (const d of [-0.12, 0.12]) c.score = Math.min(c.score, (yield* trial(snap, n, c.x + d, c.a, top0)) - 0.5);
        checked.push(c);
      }
      // たしかめた中でいちばんよいもの（どれもだめなら、はじめのいちばん）
      checked.sort((p, q) => q.score - p.score);
      if (checked.length && checked[0].score > -500) best = checked[0];
    }
    const err = L.err * (rnd() * 2 - 1);
    return { x: game.clampX(best.x + err), a: best.a, score: best.score };
  }

  const api = { SHAPES, BASE, REGIONS, KM, shapeOf, ISLAND, SEA, GAP, ROT, XMAX, DT, Game, planCPU, extent, bounds, newWorld, addPiece, LEVELS };
  root.Engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
