// ぶらぶらジャングル：ボス10体の動き（画面に依存しない）
// 倒し方は3つ。drop=つり下がった実を真下のボスに落とす / kick=けった実がボスへ飛ぶ / body=すきを見せたボスに飛びこむ
(function (root) {
  'use strict';
  const FLOOR = 930, SPOT = [192, 378, 562], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  const BOSS = {
    ino: { name: 'いのしし大将', way: 'drop' }, wani: { name: '大ワニ', way: 'drop' }, hachi: { name: '女王バチ', way: 'kick' }, panda: { name: 'いたずらレッサーパンダ', way: 'body' }, kyojin: { name: '石の巨人', way: 'body' },
    kaeru: { name: '大ガエル', way: 'drop' }, kumo: { name: '水晶グモ', way: 'body' }, washi: { name: '大ワシ', way: 'kick' }, tokage: { name: '溶岩トカゲ', way: 'drop' }, hebi: { name: '夜空の大蛇', way: 'kick' }
  };
  const HOME = { hachi: 300, panda: 190, kyojin: 420, kumo: 150, washi: 250, hebi: 300 };   // 空中にいるボスの、ふだんの高さ
  function stage(n, sp, base) {
    const id = sp.boss, w = BOSS[id].way, xs = [100, 285, 470, 655], up = id === 'washi' || id === 'hebi' ? 30 : 0;
    const V = xs.map((x, i) => ({ x, y: 170 + (i % 2) * 20 - up, x0: x, y0: 170 + (i % 2) * 20 - up, l: 400, lane: 1, k: i ? 'v' : 'rest', th: 0, w: 0 }));
    const st = base(n, sp, { V, W: 755, H: FLOOR, goal: { x: -999, y: 0 } }); st.g = 1;
    st.nuts = w === 'body' ? [] : SPOT.map((x, i) => ({ x, y0: 330 + (i % 2) * 26, x0: x, y: 330 + (i % 2) * 26, s: 0, t: 0, vx: 0, vy: 0 }));
    const y = HOME[id] || FLOOR; st.boss = { id, way: w, x: 562, y, hy: y, h: 0, hp: sp.oku ? 5 : 4, s: 'walk', t: 1.8, dir: -1, vy: 0, inv: 0, n: 0, left: 0, k: 1 }; st.boss.max = st.boss.hp;
    st.shots = []; st.items = [{ x: 378, y: 235, k: 'heart' }]; if (sp.oku) st.items.push({ x: 562, y: 240, k: 'hane' }); return st;
  }
  // いちばん近い実の真下・すきを見せる場所
  const spot = (st, x, far) => SPOT.slice().sort((a, b) => (Math.abs(a - x) - Math.abs(b - x)) * (far ? -1 : 1))[0];
  function step(st, dt, ev, hurt) {
    const b = st.boss, p = st.p, fast = 1 + (b.max - b.hp) * 0.12, body = [p.x, p.y + 30]; b.inv = Math.max(0, b.inv - dt); b.t -= dt * fast;
    const go = (s, t) => { b.s = s; b.t = t; ev.push({ t: 'boss', s, x: b.x }); }, open = (t) => { b.k = 1; go('dizzy', t || 3.2); }, near = (r) => hyp(p.x - b.x, body[1] - b.y) < r;
    if (b.s === 'walk') {
      if (b.id === 'ino' || b.id === 'wani') { const d = p.x - b.x; if (Math.abs(d) > 12) { b.dir = Math.sign(d); b.x += b.dir * 88 * fast * dt; } }
      else if (b.y === FLOOR || HOME[b.id] === undefined) { b.dir = p.x < b.x ? -1 : 1; b.x += clamp((b.gx || 378) - b.x, -1, 1) * 120 * dt; }
      else { const gx = b.id === 'kumo' ? p.x : b.id === 'panda' ? spot(st, p.x, 1) : b.id === 'kyojin' ? 378 : p.x < 378 ? 610 : 146; b.dir = p.x < b.x ? -1 : 1; b.x += clamp((gx - b.x) * 2, -230, 230) * dt; b.y += (b.hy + Math.sin(st.t * 2.2) * 14 - b.y) * Math.min(1, dt * 3); }
      if (b.t <= 0) { b.n++; b.left = b.id === 'ino' || b.id === 'wani' ? 1 : b.id === 'panda' || b.id === 'tokage' ? 3 : b.hp <= 2 ? 3 : 2; b.next = b.id === 'ino' ? (p.y > 470 && b.n % 2 ? 'leap' : 'dash') : 'atk'; aim(); }
    } else if (b.s === 'aim') { if (b.t <= 0) fire(); }
    else if (b.s === 'atk') attack();
    else if (b.s === 'dizzy') { if (b.gx !== undefined) b.x += clamp((b.gx - b.x) * 6, -330, 330) * dt; if (b.gy !== undefined) b.y += clamp((b.gy - b.y) * 6, -460, 460) * dt; if (b.way === 'body' && b.t > 0.1 && p.on < 0 && !p.dead && near(66)) { hit(p.x, p.y); p.vy = -430; p.vx *= -0.35; p.last = -1; p.air = 0.1; } else if (b.t <= 0) { b.gy = undefined; go('walk', 1.6); } }
    else if (b.s === 'hurt' && b.t <= 0) { if (b.hp <= 0) { st.status = 'win'; ev.push({ t: 'win' }); } else { b.gy = undefined; go('walk', 1.2); } }

    function hit(x, y) { b.hp--; b.inv = 1.4; b.vy = 0; if (b.way === 'drop') b.y = FLOOR; st.shots = []; if (b.hp === 2) st.items[0].got = 0; ev.push({ t: 'bosshit', x, y }); go('hurt', b.hp <= 0 ? 1.8 : 1.3); }
    function aim() {
      go('aim', b.left > 1 && b.n > 1 ? 0.85 : 1); b.lx = clamp(p.x, 60, st.W - 60); b.ly = clamp(body[1], 180, 640);
      if (b.id === 'ino' && b.next === 'dash') b.dir = p.x < b.x ? -1 : 1;
      if (b.id === 'kyojin' || b.id === 'hebi') { st.shots.push({ k: 'col', x: b.lx, w: 46, t: b.t / fast, a: 0.4 }); if (b.id === 'hebi' && b.hp <= 3) st.shots.push({ k: 'col', x: b.lx < 378 ? b.lx + 185 * (1 + b.n % 2) : b.lx - 185 * (1 + b.n % 2), w: 50, t: b.t / fast, a: 0.45 }); }
    }
    function fire() {
      const dx = b.lx - b.x, dy = b.ly - b.y, d = hyp(dx, dy) || 1; b.go = 0;
      if (b.id === 'ino') { if (b.next === 'leap') { b.vy = -960; go('atk', 9); } else go('atk', 9); return; }
      if (b.id === 'wani') { b.x = b.lx; b.vy = -1130; go('atk', 9); return; }
      if (b.id === 'hachi') { b.vx = dx / d * 560; b.vyy = dy / d * 560; go('atk', 1.5); return; }
      if (b.id === 'washi') { b.side = b.x < 378 ? 1 : -1; go('atk', 9); return; }
      if (b.id === 'panda') { st.shots.push({ k: 'ball', x: b.x, y: b.y + 20, vx: dx / d * 330, vy: dy / d * 330, g: 0, r: 17, t: 0 }); go('atk', 0.35); return; }
      if (b.id === 'tokage') { const T = 1.5, vy = -Math.sqrt(2 * 900 * Math.max(120, 800 - b.ly + 60)); st.shots.push({ k: 'ball', x: b.x + b.dir * 40, y: 830, vx: (b.lx - b.x - b.dir * 40) / T, vy, g: 900, r: 19, t: 0 }); go('atk', 0.4); return; }
      go('atk', b.id === 'kaeru' ? 0.55 : b.id === 'kumo' ? 9 : 0.5); b.vy = 520;
    }
    function next() { if (--b.left > 0) return aim(); const f = b.way === 'drop'; b.gx = spot(st, b.x, b.id === 'kumo'); b.gy = f ? undefined : b.way === 'kick' ? 640 : 400; if (b.id === 'kyojin') b.gx = SPOT[(b.n * 2 + 1) % 3]; open(b.way === 'body' ? 3.8 : 3.4); }
    function attack() {
      if (b.id === 'ino') {
        if (b.next === 'leap') { b.vy += 1700 * dt; b.y += b.vy * dt; b.x += clamp(b.lx - b.x, -1, 1) * 190 * dt; if (b.y >= FLOOR) { b.y = FLOOR; b.gx = undefined; open(1.5); } return; }
        b.x += b.dir * 520 * fast * dt; if (b.x < 70 || b.x > st.W - 70) { b.x = clamp(b.x, 70, st.W - 70); b.gx = b.x < 378 ? 182 : 573; open(3); if (p.on >= 0) p.slip = 0.45; if (b.hp <= 2) for (let i = 0; i < 2; i++) st.shots.push({ k: 'fall', x: i ? clamp(p.x, 40, st.W - 40) : 80 + ((b.n * 173) % (st.W - 160)), y: 60, vx: 0, vy: 0, g: 700, r: 21, t: 1.1 }); }
      } else if (b.id === 'wani') { b.vy += 1450 * dt; b.y += b.vy * dt; if (b.y >= FLOOR) { b.y = FLOOR; ev.push({ t: 'bsplash', x: b.x }); next(); } }
      else if (b.id === 'hachi') { b.x += b.vx * dt; b.y += b.vyy * dt; b.dir = Math.sign(b.vx) || 1; if (b.t <= 0 || b.x < 20 || b.x > st.W - 20 || b.y > 760 || b.y < 120) { b.x = clamp(b.x, 20, st.W - 20); next(); } }
      else if (b.id === 'washi') { b.dir = b.side; b.x += b.side * 620 * fast * dt; b.y += (b.ly - b.y) * Math.min(1, dt * 9); if (b.x < -10 || b.x > st.W + 10) next(); }
      else if (b.id === 'kumo') { if (!b.go) { b.x += clamp(b.lx - b.x, -1, 1) * 260 * dt; b.y += b.vy * dt; if (b.y > 640) b.go = 1; } else { b.y -= 420 * dt; if (b.y < 190) next(); } }
      else if (b.t <= 0) next();
    }
    // 当たるとハートが減るとき
    if (b.id === 'ino' || b.id === 'wani') { const top = b.y - 96; if (b.s !== 'hurt' && b.s !== 'dizzy' && Math.abs(p.x - b.x) < 62 && body[1] > top - 6 && body[1] < b.y + 40) hurt(st, ev, 'boss'); }
    else if (b.s === 'atk' && (b.id === 'hachi' || b.id === 'washi' || b.id === 'kumo') && near(b.id === 'washi' ? 62 : 52)) hurt(st, ev, 'boss');
    if (b.id === 'kaeru' && b.s === 'atk') { const u = Math.sin(clamp(1 - b.t / 0.55, 0, 1) * Math.PI), x0 = b.x, y0 = FLOOR - 84, x1 = x0 + (b.lx - x0) * u * 1.05, y1 = y0 + (b.ly - y0) * u * 1.05, d = hyp(x1 - x0, y1 - y0) || 1, q = clamp(((p.x - x0) * (x1 - x0) + (body[1] - y0) * (y1 - y0)) / d / d, 0, 1); b.tx = x1; b.ty = y1; if (u > 0.15 && hyp(x0 + (x1 - x0) * q - p.x, y0 + (y1 - y0) * q - body[1]) < 30) hurt(st, ev, 'boss'); }
    // 実
    for (const q of st.nuts) {
      if (q.s === 0 && !p.dead && Math.min(hyp(q.x - p.x, q.y - p.y), hyp(q.x - p.x, q.y - p.y - 30)) < 42) { q.s = 1; q.vx = 0; q.vy = 60; if (b.way === 'kick') { const dx = b.x - q.x, dy = b.y - q.y, d = hyp(dx, dy) || 1; q.vx = dx / d * 760; q.vy = dy / d * 760; } ev.push({ t: 'kick', x: q.x, y: q.y }); }
      else if (q.s === 1) {
        if (b.way === 'drop') q.vy += 1500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; const on = b.way === 'drop' ? Math.abs(q.x - b.x) < 78 && q.y > b.y - 96 : hyp(q.x - b.x, q.y - b.y) < 74;
        if (on && b.inv <= 0 && b.s !== 'hurt') { q.s = 2; q.t = 3.2; hit(q.x, q.y); } else if (q.y > FLOOR - 16 || q.x < -20 || q.x > st.W + 20 || q.y < 60) { q.s = 2; q.t = 2.6; ev.push({ t: 'nutmiss', x: q.x, y: Math.min(q.y, FLOOR - 16) }); }
      } else if (q.s === 2 && (q.t -= dt) <= 0) { q.s = 0; q.x = q.x0; q.y = q.y0; ev.push({ t: 'nut', x: q.x, y: q.y }); }
    }
    // 飛んでくる物・柱
    for (let i = st.shots.length - 1; i >= 0; i--) {
      const q = st.shots[i]; if ((q.t -= dt) > 0) continue;
      if (q.k === 'col') { if (!q.on) { q.on = 1; ev.push({ t: 'col', x: q.x }); } if (-q.t > q.a) { st.shots.splice(i, 1); continue; } if (Math.abs(p.x - q.x) < q.w - 8 && b.s !== 'hurt') hurt(st, ev, 'boss'); continue; }
      q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (hyp(q.x - p.x, q.y - body[1]) < q.r + 13) { hurt(st, ev, 'boss'); st.shots.splice(i, 1); } else if (q.y > FLOOR || q.x < -40 || q.x > st.W + 40 || q.y < -200) st.shots.splice(i, 1);
    }
  }
  const api = { BOSS, SPOT, stage, step }; root.JungleBoss = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
