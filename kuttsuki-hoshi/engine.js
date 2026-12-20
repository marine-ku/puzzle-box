// くっつき星：ゲームのしくみ（物理・合体・おわりの判定）。画面には依存せず、Node.js でも動く
// 上から星を落とす。同じ大きさの星どうしがふれると、くっついて1段大きな星になる。箱の上の線をこえたまま止まると、おしまい。
(function (root) {
  'use strict';
  const pl = root.planck || (typeof require === 'function' ? require('./planck.min.js') : null);

  // 物理の単位：箱の中の幅が 6
  const BW = 6, BH = 8.2;          // 箱の幅と高さ
  const LINE = BH - 1.15;          // この線より上にはみ出したまま止まると、おしまい
  const DROP_Y = BH + 0.55;        // 落とす高さ
  const GRAV = 14;
  const DT = 1 / 60;
  const OVER_TIME = 2.2;           // 線をこえたまま、この秒数たつとおしまい
  const COOL = 0.45;               // 落としてから次を落とせるまで
  const SWEEP_EVERY = 1000;        // この点ごとに「はらう」が1回ふえる
  const SWEEP_MAX = 3;
  // 星：[名前, 半径, 色, 点（できたとき）]
  const TIERS = [
    ['ほしくず', 0.25, '#ffe27a', 0], ['こんぺいとう', 0.34, '#ff9fd0', 1], ['あおぼし', 0.44, '#6cc6ff', 3], ['ながれぼし', 0.56, '#b9a2ff', 6],
    ['つき', 0.69, '#fff0bf', 10], ['すいせい', 0.84, '#7eeed4', 15], ['かせい', 1.0, '#ff7452', 21], ['ちきゅう', 1.18, '#4aa3ff', 28],
    ['もくせい', 1.38, '#e8b98a', 36], ['どせい', 1.6, '#f3d57a', 45], ['たいよう', 1.86, '#ffb22e', 55]
  ];
  const SUPER = 200;               // たいようどうしがくっついたとき（ちょうしんせい）
  const DROP_W = [30, 27, 21, 13, 9]; // 落とす星（小さい5つ）の出やすさ

  function rng(seed) {
    let s = seed >>> 0;
    return { next() { let t = (s = (s + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, get s() { return s; }, set s(v) { s = v >>> 0; } };
  }
  function hash(str) { let h = 2166136261 >>> 0; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }

  class Game {
    // opt: { mode: 'endless'|'daily', seed, day } または、保存した内容 { saved }
    constructor(opt) {
      opt = opt || {};
      const sv = opt.saved;
      this.mode = sv ? sv.mode : opt.mode || 'endless';
      this.day = sv ? sv.day : opt.day || '';
      this.r = rng(sv ? sv.seed : opt.seed != null ? opt.seed : (Math.random() * 4294967296) >>> 0);
      this.world = new pl.World({ gravity: pl.Vec2(0, -GRAV) });
      const wall = this.world.createBody({ type: 'static' });
      const fx = { friction: 0.4, restitution: 0.05 };
      wall.createFixture(pl.Edge(pl.Vec2(-BW / 2, 0), pl.Vec2(BW / 2, 0)), fx);
      wall.createFixture(pl.Edge(pl.Vec2(-BW / 2, 0), pl.Vec2(-BW / 2, BH + 6)), fx);
      wall.createFixture(pl.Edge(pl.Vec2(BW / 2, 0), pl.Vec2(BW / 2, BH + 6)), fx);
      this.stars = [];        // { t, b, age, over, id }
      this.nid = 1;
      this.pending = [];
      this.events = [];
      this.score = sv ? sv.score : 0;
      this.drops = sv ? sv.drops : 0;
      this.merges = sv ? sv.merges : 0;
      this.maxTier = sv ? sv.maxTier : 0;
      this.made = sv ? Object.assign({}, sv.made) : {};
      this.sweeps = sv ? sv.sweeps : 1;
      this.status = sv ? sv.status : 'play';
      this.cont = sv ? !!sv.cont : false;
      this.recorded = sv ? !!sv.recorded : false;
      this.cool = 0; this.acc = 0; this.overT = 0; this.danger = 0;
      this.aimX = sv ? sv.aimX : 0;
      this.cur = sv ? sv.cur : this.pick();
      this.next = sv ? sv.next : this.pick();
      if (sv) for (const s of sv.stars) this.add(s.t, s.x, s.y, s.a, s.vx, s.vy, 2);
      this.world.on('begin-contact', (c) => {
        const a = c.getFixtureA().getBody().getUserData(), b = c.getFixtureB().getBody().getUserData();
        if (a && b && a.t === b.t && !a.dead && !b.dead) { a.dead = b.dead = true; this.pending.push([a, b]); }
      });
    }
    pick() { let tot = 0; for (const w of DROP_W) tot += w; let x = this.r.next() * tot; for (let i = 0; i < DROP_W.length; i++) { x -= DROP_W[i]; if (x <= 0) return i; } return 0; }
    add(t, x, y, a, vx, vy, age) {
      const b = this.world.createBody({ type: 'dynamic', position: pl.Vec2(x, y), angle: a || 0, angularDamping: 0.4, linearDamping: 0.05, bullet: t <= 1 });
      b.createFixture(pl.Circle(TIERS[t][1]), { density: 1, friction: 0.35, restitution: 0.12 });
      if (vx || vy) b.setLinearVelocity(pl.Vec2(vx || 0, vy || 0));
      const s = { t, b, age: age || 0, over: 0, id: this.nid++ };
      b.setUserData(s);
      this.stars.push(s);
      return s;
    }
    clampX(x, t) { const r = TIERS[t == null ? this.cur : t][1]; return Math.max(-BW / 2 + r + 0.01, Math.min(BW / 2 - r - 0.01, x)); }
    aim(x) { this.aimX = this.clampX(x); }
    canDrop() { return this.status === 'play' && this.cool <= 0; }
    drop() {
      if (!this.canDrop()) return false;
      const x = this.clampX(this.aimX);
      this.add(this.cur, x, DROP_Y, (this.r.next() - 0.5) * 0.5, 0, -1);
      this.drops++;
      this.cur = this.next; this.next = this.pick();
      this.aimX = this.clampX(this.aimX);
      this.cool = COOL;
      this.events.push({ type: 'drop' });
      return true;
    }
    // はらう：小さい2つ（ほしくず・こんぺいとう）を、ぜんぶ消す
    sweep() {
      if (this.status !== 'play' || this.sweeps <= 0) return null;
      const gone = this.stars.filter((s) => s.t <= 1 && !s.dead);
      if (!gone.length) return null;
      for (const s of gone) { s.dead = true; this.world.destroyBody(s.b); }
      this.stars = this.stars.filter((s) => !s.dead);
      this.sweeps--;
      return gone.map((s) => ({ t: s.t, x: s.b.getPosition().x, y: s.b.getPosition().y }));
    }
    // つづける（1ゲームに1回）：線より上にある星と、小さい星を消す
    rescue() {
      if (this.status !== 'over' || this.cont) return null;
      this.cont = true; this.status = 'play'; this.overT = 0;
      const gone = this.stars.filter((s) => s.t <= 2 || s.b.getPosition().y + TIERS[s.t][1] > LINE - 0.6);
      for (const s of gone) { s.dead = true; this.world.destroyBody(s.b); }
      this.stars = this.stars.filter((s) => !s.dead);
      for (const s of this.stars) s.over = 0;
      return gone.map((s) => ({ t: s.t, x: s.b.getPosition().x, y: s.b.getPosition().y }));
    }
    step(dt) {
      if (this.status !== 'play') return this.flush();
      this.acc = Math.min(this.acc + dt, DT * 5);
      while (this.acc >= DT) { this.acc -= DT; this.tick(); if (this.status !== 'play') break; }
      return this.flush();
    }
    flush() { const e = this.events; this.events = []; return e; }
    tick() {
      this.world.step(DT, 8, 3);
      this.cool = Math.max(0, this.cool - DT);
      // くっつく
      for (const [a, b] of this.pending) {
        const pa = a.b.getPosition(), pb = b.b.getPosition(), va = a.b.getLinearVelocity(), vb = b.b.getLinearVelocity();
        const x = (pa.x + pb.x) / 2, y = (pa.y + pb.y) / 2;
        this.world.destroyBody(a.b); this.world.destroyBody(b.b);
        this.merges++;
        if (a.t === TIERS.length - 1) {
          this.score += SUPER;
          this.made.super = (this.made.super || 0) + 1;
          this.events.push({ type: 'super', x, y, t: a.t });
        } else {
          const t = a.t + 1, r = TIERS[t][1];
          const nx = Math.max(-BW / 2 + r, Math.min(BW / 2 - r, x)), ny = Math.max(r, y);
          this.add(t, nx, ny, (a.b.getAngle() + b.b.getAngle()) / 2, (va.x + vb.x) / 4, (va.y + vb.y) / 4 + 1.2, 0.6);
          this.score += TIERS[t][3];
          this.made[t] = (this.made[t] || 0) + 1;
          const first = t > this.maxTier;
          this.maxTier = Math.max(this.maxTier, t);
          this.events.push({ type: 'merge', t, x: nx, y: ny, first, pts: TIERS[t][3] });
        }
        const got = Math.floor(this.score / SWEEP_EVERY) - Math.floor((this.score - (a.t === TIERS.length - 1 ? SUPER : TIERS[a.t + 1][3])) / SWEEP_EVERY);
        for (let k = 0; k < got; k++) if (this.sweeps < SWEEP_MAX) { this.sweeps++; this.events.push({ type: 'sweep+' }); }
      }
      if (this.pending.length) { this.stars = this.stars.filter((s) => !s.dead); this.pending = []; }
      // 線をこえたまま止まっていないか
      let worst = 0;
      for (const s of this.stars) {
        s.age += DT;
        const p = s.b.getPosition(), r = TIERS[s.t][1];
        if (s.age > 1.2 && p.y + r > LINE) { s.over += DT; } else s.over = 0;
        worst = Math.max(worst, s.over);
        // 箱の外に出てしまったもの（まずない）は消す
        if (p.y < -2 || Math.abs(p.x) > BW) { s.dead = true; this.world.destroyBody(s.b); }
      }
      this.stars = this.stars.filter((s) => !s.dead);
      this.danger = Math.min(1, worst / OVER_TIME);
      if (worst >= OVER_TIME) { this.status = 'over'; this.events.push({ type: 'over' }); }
    }
    toJSON() {
      return {
        v: 1, mode: this.mode, day: this.day, seed: this.r.s, score: this.score, drops: this.drops, merges: this.merges, maxTier: this.maxTier, made: this.made,
        sweeps: this.sweeps, status: this.status, cont: this.cont, recorded: this.recorded, aimX: this.aimX, cur: this.cur, next: this.next,
        stars: this.stars.map((s) => { const p = s.b.getPosition(), v = s.b.getLinearVelocity(); return { t: s.t, x: +p.x.toFixed(4), y: +p.y.toFixed(4), a: +s.b.getAngle().toFixed(3), vx: +v.x.toFixed(3), vy: +v.y.toFixed(3) }; })
      };
    }
  }
  const newDaily = (day) => new Game({ mode: 'daily', day, seed: hash('hoshi-daily:' + day) });

  const api = { BW, BH, LINE, DROP_Y, TIERS, SUPER, OVER_TIME, SWEEP_EVERY, SWEEP_MAX, Game, newDaily, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
