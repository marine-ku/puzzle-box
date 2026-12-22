// わらわらぴよ：コースづくりと進行のルール（画面に依存しない。Node.js でも動く）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HALF = 4;          // 道の半分の幅
  const SPEED = 8.5;       // 進む速さ（1秒あたり）
  const SHOW = 160;        // 画面に出すひよこの数の上限（それより多いときは、1羽が何羽分かを受けもつ）
  const STEPS = 20;        // ゴールの階段の段数
  const MAX = 9999;
  const DAILY_START = 5;   // きょうのコースのはじめの数（だれでも同じ）

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const apply = (n, op, v) => Math.max(0, Math.min(MAX, op === '+' ? n + v : op === '-' ? n - v : op === 'x' ? n * v : Math.ceil(n / v)));
  const idealStart = (level) => 1 + Math.floor(Math.min(level, 80) * 0.25);
  const radius = (n) => Math.min(2.1, 0.27 * Math.sqrt(Math.min(n, SHOW)) + 0.1);

  // コースを作る。ideal は「よいほうのゲートをえらび続けた場合の数」のめやす
  function course(opt, v) {
    const lv = opt.day ? 24 : opt.level;
    const R = rng(hash((opt.day ? 'day' + opt.day : 'piyo' + opt.level) + (v ? '#' + v : '')));
    const ri = (a, b) => a + Math.floor(R() * (b - a + 1));
    const diff = Math.min(1, lv / 80);
    const items = [];
    let c = opt.day ? 5 : idealStart(lv), z = 17;
    const good = () => {
      if (c < 10) return R() < 0.45 ? ['x', ri(2, 4)] : ['+', ri(6, 15)];
      if (c < 50) return R() < 0.45 ? ['x', ri(2, 3)] : ['+', ri(2, 7) * 5];
      if (c < 150) return R() < 0.35 ? ['x', 2] : ['+', ri(4, 10) * 5];
      return ['+', ri(4, 12) * 5];
    };
    const bad = () => (c >= 12 && R() < 0.4 ? ['/', ri(2, 3)] : ['-', Math.max(2, Math.round(c * (0.2 + R() * 0.4)))]);
    const gate = () => {
      let a = good(), b;
      if (lv > 9 && R() < 0.2) {
        // 左右に動くゲートが1枚だけ
        items.push({ t: 'gate', z, ps: [{ x: 0, w: 3, op: a[0], v: a[1], amp: 2.3, sp: 1 + R() * 0.8, ph: R() * 6 }] });
        c = apply(c, a[0], a[1]);
        return;
      }
      if (R() < 0.35 + diff * 0.15) b = bad();
      else for (let i = 0; i < 20; i++) { b = good(); if (b[0] !== a[0] && apply(c, b[0], b[1]) !== apply(c, a[0], a[1])) break; }
      if (R() < 0.5) [a, b] = [b, a];
      items.push({ t: 'gate', z, ps: [{ x: -2, w: 4, op: a[0], v: a[1] }, { x: 2, w: 4, op: b[0], v: b[1] }] });
      c = Math.max(apply(c, a[0], a[1]), apply(c, b[0], b[1]));
    };
    const enemy = (side) => {
      const n = Math.max(1, Math.round(c * (0.1 + diff * 0.32 + R() * 0.1)));
      if (side) items.push({ t: 'enemy', z, x: (R() < 0.5 ? -1 : 1) * 2.3, n, n0: n });
      else { items.push({ t: 'enemy', z, x: 0, n, n0: n, wide: true }); c = Math.max(1, c - n); }
    };
    const trap = () => {
      const k = lv < 5 ? 0 : lv < 8 ? ri(0, 1) : ri(0, 3);
      if (k === 0) { const left = R() < 0.5, w = 3.2 + R() * 0.9; items.push({ t: 'pond', z, len: 4, x: left ? -HALF + w / 2 : HALF - w / 2, w }); }
      else if (k === 1) items.push({ t: 'spin', z, x: (R() < 0.5 ? -1 : 1) * (1 + R()), arm: 1.9, sp: (R() < 0.5 ? -1 : 1) * (2 + diff * 1.6), ph: R() * 6 });
      else if (k === 2) items.push({ t: 'ball', z, amp: 2.9, r: 0.8, sp: 1.4 + diff * 0.9 + R() * 0.4, ph: R() * 6 });
      else { const bx = (R() - 0.5) * 3, g = 1.8; items.push({ t: 'pond', z, len: 5, x: (-HALF + bx - g) / 2, w: bx - g + HALF }, { t: 'pond', z, len: 5, x: (HALF + bx + g) / 2, w: HALF - bx - g }); }
      c = Math.max(1, Math.floor(c * 0.93));
    };
    const n = 3 + Math.min(6, Math.floor((lv + 1) / 3));
    for (let i = 0; i < n; i++) {
      gate(); z += 13;
      if (i === 0 && lv < 12 && lv > 1) { gate(); z += 13; }
      const roll = R();
      if (lv > 2 && roll < 0.42) { trap(); z += 14; }
      else if (lv > 6 && roll < 0.55) { enemy(true); z += 14; }
      else if (lv > 1 || i > 0) { enemy(false); z += 14; }
    }
    if (R() < 0.7) { gate(); z += 13; }
    const boss = !opt.day && lv % 5 === 0;
    if (boss) { const hp = Math.max(3, Math.round(c * (0.35 + diff * 0.27))); items.push({ t: 'enemy', z: z + 3, x: 0, n: hp, n0: hp, wide: true, boss: true }); }
    return { items, len: z + (boss ? 12 : 3), boss, ideal: c };
  }

  const reward = (level, mult) => Math.round((10 + Math.min(level, 100) * 2) * mult);

  // 自動で走らせてクリアできたコースだけを使う（よいゲートをえらんで、わなをよければ、必ずクリアできる）
  const chosen = new Map();
  function variant(opt) {
    const key = opt.day || opt.level;
    if (!chosen.has(key)) {
      let v = 0;
      for (; v < 12; v++) if (autoplay(make({ day: opt.day, level: opt.level, start: opt.day ? DAILY_START : idealStart(opt.level) }, v)).status === 'clear') break;
      chosen.set(key, v % 12);
    }
    return chosen.get(key);
  }
  const newRun = (opt) => make(opt, variant(opt));
  // 上手な人のまね：数がいちばん増えるゲートをえらび、わなをよける。次に向かう x を返す
  function aim(st) {
    const o = st.items.find((i) => !i.done && i.z + (i.len || 0) + 1 > st.z);
    if (!o || o.z - st.z > 13) return st.x;
    const at = st.t + (o.z - st.z) / SPEED;
    if (o.t === 'gate') return panelX(o.ps.reduce((a, b) => (apply(st.count, b.op, b.v) > apply(st.count, a.op, a.v) ? b : a)), at);
    if (o.t === 'pond') {
      let a = -HALF, b = HALF;
      for (const p of st.items) if (p.t === 'pond' && p.z === o.z) { if (p.x - p.w / 2 <= -HALF + 0.01) a = p.x + p.w / 2; else b = p.x - p.w / 2; }
      return (a + b) / 2;
    }
    if (o.t === 'spin') return o.x > 0 ? -3 : 3;
    if (o.t === 'ball') return ballX(o, at) > 0 ? -2.8 : 2.8;
    return o.wide ? st.x : o.x > 0 ? -3 : 3;
  }
  function autoplay(st) {
    st.status = 'play';
    while (st.status === 'play' && st.phase !== 'climb' && st.t < 200) { step(st, 1 / 60, aim(st)); st.ev.length = 0; }
    if (st.phase === 'climb') st.status = 'clear';
    return st;
  }

  function make(opt, v) {
    const co = course(opt, v);
    const st = { mode: opt.day ? 'daily' : 'level', level: opt.level || 0, day: opt.day || '', status: 'ready', phase: 'run', t: 0, z: 0, x: 0,
      count: opt.start, max: opt.start, kids: [], items: co.items, len: co.len, boss: co.boss, ideal: co.ideal, foe: null, acc: 0, step: 0, climb: 0, goal: 0, left: [], mult: 1, ev: [], R: rng(7) };
    fit(st);
    for (const k of st.kids) { const s = slot(k.i, st.kids.length); k.x = s[0]; k.z = s[1]; }
    return st;
  }
  // ひよこの並ぶ場所（ひまわりの種の並び。少したて長）
  function slot(i, n) {
    const c = Math.min(0.27, 2.0 / Math.sqrt(n)), r = c * Math.sqrt(i), a = i * 2.39996;
    return [Math.cos(a) * r * 0.85, Math.sin(a) * r * 1.2];
  }
  // 数に合わせて、画面に出すひよこを増やしたり減らしたりする
  function fit(st) {
    const want = Math.min(SHOW, Math.max(0, Math.round(st.count)));
    while (st.kids.length > want) st.kids.pop();
    while (st.kids.length < want) {
      const from = st.kids.length ? st.kids[Math.floor(st.R() * st.kids.length)] : { x: st.x, z: 0 };
      st.kids.push({ x: from.x, z: from.z, born: st.t || null });
    }
    st.kids.forEach((k, i) => { k.i = i; });
  }
  function lose(st, k) {
    // 画面のひよこ k 羽分がいなくなる
    const w = st.count / Math.max(1, st.kids.length + k);
    st.count = st.kids.length ? Math.max(st.kids.length, Math.round(st.count - k * w)) : 0;
  }
  const panelX = (p, t) => (p.amp ? p.amp * Math.sin(t * p.sp + p.ph) : p.x);
  const ballX = (o, t) => o.amp * Math.sin(t * o.sp + o.ph);

  function step(st, dt, tx) {
    if (st.status !== 'play') return;
    st.t += dt;
    if (st.phase === 'climb') return climb(st, dt);
    tx = Math.max(-HALF + 0.6, Math.min(HALF - 0.6, tx));
    const vx = 13 * dt;
    st.x += Math.max(-vx, Math.min(vx, (tx - st.x) * Math.min(1, dt * 16)));
    if (st.phase === 'fight') fight(st, dt); else st.z += SPEED * dt;
    const n = st.kids.length, k1 = 1 - Math.exp(-dt * 9);
    for (const k of st.kids) {
      const s = slot(k.i, n);
      let gx = st.x + s[0], gz = s[1];
      if (st.phase === 'fight') { gz += 0.5; }
      gx = Math.max(-HALF + 0.2, Math.min(HALF - 0.2, gx));
      k.x += (gx - k.x) * k1; k.z += (gz - k.z) * k1;
    }
    if (st.phase === 'run') hazards(st);
    if (st.count <= 0) { st.count = 0; st.kids.length = 0; st.status = 'lose'; st.ev.push({ t: 'lose' }); return; }
    if (st.phase === 'run' && st.z >= st.len) {
      if (st.boss || st.mode === 'daily') { st.mult = st.boss ? 3 : 1; st.status = 'clear'; st.ev.push({ t: 'clear' }); }
      else { st.phase = 'climb'; st.goal = Math.max(1, Math.min(STEPS, Math.floor(st.count / (st.ideal * 1.05) * STEPS))); st.final = st.count; st.per = st.kids.length / st.goal; st.ev.push({ t: 'climb' }); }
    }
  }
  function hazards(st) {
    const r = radius(st.count);
    for (const o of st.items) {
      if (o.done || o.z > st.z + 12) continue;
      if (o.t === 'gate') {
        if (st.z >= o.z) {
          o.done = true;
          const p = o.ps.find((q) => Math.abs(st.x - panelX(q, st.t)) <= q.w / 2 + 0.05);
          if (p) {
            const was = st.count;
            st.count = apply(st.count, p.op, p.v); p.used = st.t; st.max = Math.max(st.max, st.count);
            fit(st);
            st.ev.push({ t: 'gate', good: st.count >= was, d: st.count - was, x: panelX(p, st.t) });
          }
        }
      } else if (o.t === 'enemy') {
        const er = o.boss ? 1.3 : radius(o.n);
        if (o.z - er - st.z - r * 1.1 < 0.3) {
          if (st.z > o.z + er + r) { o.done = true; continue; }
          if (o.wide || Math.abs(st.x - o.x) < er + r * 0.8) { st.phase = 'fight'; st.foe = o; st.acc = 0; st.ev.push({ t: 'fight', boss: !!o.boss }); return; }
        }
      } else {
        if (st.z - 4 > o.z + (o.len || 0) + 2) { o.done = true; continue; }
        let hit = 0;
        for (let i = st.kids.length - 1; i >= 0; i--) {
          const k = st.kids[i], kz = st.z + k.z;
          let h = false;
          if (o.t === 'pond') h = kz > o.z && kz < o.z + o.len && Math.abs(k.x - o.x) < o.w / 2 - 0.08;
          else if (o.t === 'ball') { const dx = k.x - ballX(o, st.t), dz = kz - o.z; h = dx * dx + dz * dz < (o.r + 0.12) ** 2; }
          else {
            const a = st.t * o.sp + o.ph, ca = Math.cos(a), sa = Math.sin(a), dx = k.x - o.x, dz = kz - o.z;
            const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
            h = Math.abs(u) < o.arm + 0.1 && Math.abs(v) < 0.3;
          }
          if (h) { st.ev.push({ t: 'hit', x: k.x, z: kz, by: o.t }); st.kids.splice(i, 1); hit++; }
        }
        if (hit) { lose(st, hit); st.kids.forEach((k, i) => { k.i = i; }); }
      }
    }
  }
  function fight(st, dt) {
    const o = st.foe;
    st.acc += dt * Math.max(14, Math.min(o.n0, 400) * 1.1);
    const k = Math.min(Math.floor(st.acc), o.n, st.count);
    if (k <= 0) return;
    st.acc -= k; o.n -= k; st.count -= k;
    st.ev.push({ t: 'clash', k, x: o.x * 0.5 + st.x * 0.5, z: st.z + radius(st.count) });
    // 前のほうのひよこからいなくなる
    const want = Math.min(SHOW, st.count);
    while (st.kids.length > want) { let b = 0; for (let i = 1; i < st.kids.length; i++) if (st.kids[i].z > st.kids[b].z) b = i; st.kids.splice(b, 1); }
    st.kids.forEach((q, i) => { q.i = i; });
    if (o.n <= 0) { o.done = true; st.foe = null; st.phase = 'run'; st.ev.push({ t: o.boss ? 'boss' : 'beat' }); }
  }
  // ゴールの階段：1段ごとに何羽かずつのこして、上まで登る
  function climb(st, dt) {
    st.climb += dt * 5.5;
    const n = st.kids.length;
    st.x += (0 - st.x) * Math.min(1, dt * 6);
    for (const k of st.kids) { const s = slot(k.i, n); k.x += (st.x + s[0] - k.x) * Math.min(1, dt * 9); k.z += (s[1] * 0.6 - k.z) * Math.min(1, dt * 9); }
    while (st.step < st.goal && st.climb >= st.step + 1) {
      st.step++; st.mult = 1 + st.step * 0.2;
      const keep = Math.round(st.per * (st.goal - st.step));
      let i = 0;
      while (st.kids.length > keep && st.kids.length > 1) { st.kids.pop(); if (i < 9) st.left.push({ s: st.step, x: ((i * 5) % 9 - 4) * 0.42 }); i++; }
      st.ev.push({ t: 'step', n: st.step });
    }
    if (st.step >= st.goal && st.climb >= st.goal + 0.8) { st.climb = st.goal + 0.8; st.status = 'clear'; st.ev.push({ t: 'clear' }); }
  }

  return { HALF, SPEED, DAILY_START, aim, STEPS, SHOW, newRun, step, apply, radius, panelX, ballX, reward, idealStart, course };
});
