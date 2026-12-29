// ぴょんぴょんホッピング：ジャンプの動き・落ちてくる物・しかけ・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
// 高さ y は上が大きい。10 で 1m
(function (root) {
  'use strict';
  const W = 360, VIEW = 600, SEE = 290, ZONE = 2000, G = 900, R = 13, TIME = 60, TAU = Math.PI * 2;
  // 乗れる物：[名前, 説明, はば, 落ちる速さの倍率]
  const RIDES = {
    maruta: ['まるた', 'まっすぐ、ゆっくり落ちます。', 82, 1], happa: ['大きなはっぱ', 'ゆらゆら左右にゆれながら落ちます。', 78, 0.8], kinoko: ['はねるきのこ', '乗ると、ためなくても大きくはねます。', 60, 0.9],
    kumo: ['うすい雲', '乗ると、1.3秒ほどで消えます。', 86, 0.7], fusen: ['ふうせん', '乗ると上へのぼり、しばらくするとわれます。', 66, 0.7], kasa: ['かさ', 'とてもゆっくり落ちます。', 74, 0.4],
    iwa: ['おもい岩', '速く落ちます。乗ったら急ぎましょう。', 76, 2], koori: ['こおり', 'つるつるすべって、はしから落ちそうになります。', 88, 1], fune: ['プロペラ船', '左右に行ったり来たりします。', 80, 0.5], rocket: ['ロケット', '乗ると、ぐーんと空へ運んでくれます。', 58, 0.6]
  };
  // じゃまをする物・天気
  const FOES = { toge: ['とげとげの実', '当たると、はじかれます。'], karasu: ['カラス', '横から飛んできます。当たると、はじかれます。'], kaminari: ['かみなり雲', 'ぴかっと光ったあと、下にかみなりを落とします。'], inseki: ['いんせき', 'ななめに速く落ちてきます。'], kaze: ['つよい風', '矢印の向きへ流されます。'], karui: ['うちゅう', '体が軽くなり、高く長くとべます。'] };
  // 200m ごとの場所：[名前, 乗れる物, じゃまをする物]
  const ZONES = [
    ['のはら', ['maruta', 'happa'], []], ['ふかい森', ['maruta', 'happa', 'kinoko'], ['toge']], ['雲の上', ['maruta', 'kumo', 'kinoko'], ['karasu']], ['ゆうやけ空', ['maruta', 'fusen', 'kasa', 'happa'], ['karasu']],
    ['あらし', ['maruta', 'iwa', 'kasa', 'kinoko'], ['kaminari', 'kaze']], ['ゆきの空', ['maruta', 'koori', 'fusen', 'kumo'], ['toge']], ['ほしぞら', ['maruta', 'fune', 'happa', 'kinoko'], ['karasu', 'toge']], ['うちゅう', ['fune', 'rocket', 'koori', 'maruta'], ['inseki', 'karui']]
  ];
  // 休けいの島でえらべるパワー：[名前, 説明, いくつまで]
  const POWERS = {
    spring: ['つよいバネ', '高くとべる', 3], quick: ['はやためバネ', '早くためられる', 2], wide: ['大きな足場', '乗れる物が大きくなる', 2], soft: ['ふわふわ空気', '物の落ち方がゆっくりになる', 2], wing: ['天使のはね', '落ちても1回もどってこられる', 9], magnet: ['じしゃく', 'コインといちごが近よってくる', 2],
    chute: ['パラシュート', '自分の落ち方がゆっくりになる', 2], berry: ['いちごびより', 'いちごがふえる', 3], coin: ['コイン2ばい', 'コインが2ばいもらえる', 1], just: ['ぴったり名人', '「ぴったり」が出やすくなる', 2], guard: ['バリア', 'じゃまをする物を3回ふせぐ', 9], twice: ['もう1回ジャンプ', '空中で軽くタップすると、1回だけとべる', 1]
  };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = (st) => { st.rs = (st.rs + 0x6D2B79F5) | 0; let a = st.rs, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pw = (st, k) => st.powers[k] || 0, zoneOf = (y) => Math.max(0, Math.floor(y / ZONE));
  // z 番目の場所。8つ目のあとは、景色と乗れる物の組み合わせを毎回変える（むずかしさには上限をつける）
  function zone(st, z) {
    if (z < 8) return { look: z, name: ZONES[z][0], rides: ZONES[z][1], foes: ZONES[z][2], d: z / 9 };
    const r = rng(st.seed + z * 977), look = (z * 3 + Math.floor(r() * 2) + 1) % 8, A = Object.keys(RIDES), rides = ['maruta'], F = ['toge', 'karasu', 'kaminari', 'inseki', 'kaze'], foes = []; while (rides.length < 5) { const k = A[Math.floor(r() * A.length)]; if (!rides.includes(k)) rides.push(k); } while (foes.length < 2) { const k = F[Math.floor(r() * F.length)]; if (!foes.includes(k)) foes.push(k); } if (look === 7) foes.push('karui');
    return { look, name: ZONES[look][0], rides, foes, d: 0.85 };
  }
  const zoneAt = (st, y) => { const z = zoneOf(y); if (!st.zc || st.zc.z !== z) st.zc = Object.assign({ z }, zone(st, z)); return st.zc; };

  // ---------- はじまり ----------
  function make(mode, seed, start) {
    const y = start * ZONE, st = { v: 1, mode, seed, rs: seed + 17, start, t: 0, left: mode === 'time' ? TIME : 0, status: 'play', base: y, high: y, cam: y - 130, p: { x: 180, y, vy: 0, on: 0, want: 180, hold: false, charge: 0, stun: 0, warp: 0, safe: 0, dj: 0, dir: 1, boost: 0 }, objs: [], items: [], foes: [], id: 0, top: y, lastX: 180, n: 0, coin: 0, berry: 0, lands: 0, just: 0, justs: 0, powers: {}, wing: mode === 'climb' ? 1 : 0, guard: 0, zone: start, pend: mode === 'climb' ? Math.min(3, start) : 0, ext: 0, foeT: 4, falls: 0 };
    st.objs.push({ id: ++st.id, k: start ? 'shima' : 'jimen', x: 180, y, w: 420, f: 0, t: 0, ride: 0, ph: 0 }); st.p.on = st.id; st.top = y + 30; fill(st); return st;
  }
  const newGame = (mode, seed, start) => make(mode, seed, start || 0);
  const topV = (st) => 690 * (1 + 0.09 * pw(st, 'spring')), chargeT = (st) => 0.62 * (1 - 0.22 * pw(st, 'quick')), grav = (st) => G * (zoneAt(st, st.p.y).foes.includes('karui') ? 0.72 : 1);
  const fallOf = (st, y) => lerp(21, 54, zoneAt2(st, y)) * (1 - 0.18 * pw(st, 'soft'));
  const zoneAt2 = (st, y) => { const q = y / ZONE; return Math.min(0.85, q / 9); };

  // 上のほうに、乗れる物・コイン・いちごをならべておく
  function fill(st) {
    while (st.top < st.cam + VIEW + 330) {
      const d = zoneAt2(st, st.top), gap = lerp(62, 100, d) * (0.8 + rand(st) * 0.4); st.top += gap; st.n++; const z = zone(st, zoneOf(st.top)); let x = 0; for (let q = 0; q < 12; q++) { x = 46 + rand(st) * (W - 92); const a = Math.abs(x - st.lastX); if (a > 50 && a < 210) break; } st.lastX = x;
      let k = st.n % 5 % 2 ? 'maruta' : z.rides[Math.floor(rand(st) * z.rides.length)]; if (k === 'rocket' && rand(st) < 0.5) k = z.rides[0]; const B = RIDES[k], w = B[2] * lerp(1.12, 0.8, d) * (1 + 0.18 * pw(st, 'wide'));
      st.objs.push({ id: ++st.id, k, x, x0: x, y: st.top, w, f: B[3] * (0.8 + rand(st) * 0.45), t: 0, ride: 0, ph: rand(st) * 6 });
      const q = rand(st), ix = clamp(x + (rand(st) - 0.5) * 60, 24, W - 24); if (q < 0.035 + 0.02 * pw(st, 'berry')) st.items.push({ k: 'berry', x: ix, y: st.top + 62 }); else if (q < 0.4) { const n = q < 0.12 ? 3 : 1; for (let i = 0; i < n; i++) st.items.push({ k: 'coin', x: clamp(ix + (i - (n - 1) / 2) * 26, 16, W - 16), y: st.top + 54 }); } else if (q < 0.415) st.items.push({ k: 'wing', x: ix, y: st.top + 58 });
    }
  }
  // 物の動き
  function moveObj(st, o, h) {
    o.t += h; if (o.k === 'jimen' || o.k === 'shima') return; const v = fallOf(st, o.y) * o.f;
    if (o.ride) o.ride += h; let vy = -v; if (o.k === 'fusen' && o.ride) vy = 95; if (o.k === 'rocket' && o.ride > 0.35) vy = Math.min(460, (o.ride - 0.35) * 900); if (o.k === 'iwa' && o.ride) vy = -v * 1.25; o.y += vy * h;
    if (o.k === 'happa') o.x = clamp(o.x0 + Math.sin(o.t * 1.5 + o.ph) * 44, o.w / 2, W - o.w / 2); else if (o.k === 'fune') o.x = W / 2 + Math.sin(o.t * lerp(0.7, 1, zoneAt2(st, o.y)) + o.ph) * (W / 2 - o.w / 2 - 6);
    if (o.k === 'kumo' && o.ride > 1.3) o.gone = 1; if (o.k === 'fusen' && o.ride > 2.8) o.gone = 1; if (o.k === 'rocket' && o.ride > 1.9) o.gone = 1;
  }
  const windAt = (st) => { const z = zoneAt(st, st.p.y); if (!z.foes.includes('kaze')) return 0; const p = st.t % 8, dir = Math.floor(st.t / 8 + st.seed) % 2 ? 1 : -1; return p > 4 && p < 7 ? dir * 75 * Math.min(1, (p - 4) * 3, (7 - p) * 3) : 0; };
  const windSoon = (st) => { const z = zoneAt(st, st.p.y), p = st.t % 8; return z.foes.includes('kaze') && p > 2.7 && p <= 4 ? (Math.floor(st.t / 8 + st.seed) % 2 ? 1 : -1) : 0; };

  // ---------- 1こま進める。inp：{ hold: 押しているか, dx: 左右に動いた量, tap: 空中で軽くタップしたか } ----------
  function step(st, dt, inp) {
    const ev = []; if (st.status !== 'play') return ev; const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n, p = st.p; if (inp.dx) p.want = clamp(p.want + inp.dx, 10, W - 10); if (inp.tap && !p.on && pw(st, 'twice') && !p.dj && p.warp <= 0 && p.stun <= 0) { p.dj = 1; p.vy = topV(st) * 0.72; ev.push({ t: 'twice', x: p.x, y: p.y }); }
    for (let q = 0; q < n; q++) {
      st.t += h; if (st.mode === 'time' && (st.left -= h) <= 0) { st.left = 0; st.status = 'over'; ev.push({ t: 'over', why: 'time' }); return ev; }
      for (const o of st.objs) moveObj(st, o, h); const fz = fallOf(st, st.cam + 300); st.top -= fz * h; for (const i of st.items) i.y -= fz * 0.9 * h; foes(st, h, ev);
      p.safe = Math.max(0, p.safe - h); p.stun = Math.max(0, p.stun - h); const wind = windAt(st), x0 = p.x;
      if (p.on) {
        const o = st.objs.find((a) => a.id === p.on); if (!o || o.gone) { p.on = 0; p.vy = o && o.k === 'rocket' ? 560 : 60; p.charge = 0; if (o) ev.push({ t: 'gone', k: o.k, x: o.x, y: o.y }); }
        else {
          const ox = o.px === undefined ? o.x : o.px; o.px = o.x; p.want += o.x - ox; p.x += o.x - ox; if (o.k === 'koori') { const s = (p.x >= o.x ? 1 : -1) * 34 * h; p.x += s; p.want += s; if (Math.abs(p.x - o.x) > o.w / 2 + 2) { p.on = 0; p.charge = 0; p.vy = 0; ev.push({ t: 'slip', x: p.x, y: p.y }); } } const m = Math.max(4, o.w / 2 - 4); if (p.on && o.k !== 'koori') p.want = clamp(p.want, Math.max(10, o.x - m), Math.min(W - 10, o.x + m)); p.y = o.y;
          if (p.on) { if (inp.hold) { const c0 = p.charge; p.charge = Math.min(1, p.charge + h / chargeT(st)); if (p.charge >= 1 && c0 < 1) ev.push({ t: 'full' }); } else if (p.charge > 0) { const s = p.boost ? 1.22 : 1; p.vy = lerp(300, topV(st), Math.min(1, p.charge)) * s; ev.push({ t: 'jump', x: p.x, y: p.y, c: p.charge, s: p.boost }); p.boost = 0; p.charge = 0; p.on = 0; p.dj = 0; } }
        }
      }
      const far = p.want - p.x, sp = p.stun > 0 ? 0 : (p.on ? 260 : 460) * h; p.x += clamp(far, -sp, sp); if (Math.abs(p.x - x0) > 0.4) p.dir = p.x > x0 ? 1 : -1;
      if (!p.on) {
        if (wind) { p.x = clamp(p.x + wind * h, 10, W - 10); p.want = clamp(p.want + wind * h, 10, W - 10); }
        if (p.warp > 0) { p.warp -= h; p.vy = 640; p.y += p.vy * h; if (p.warp <= 0) p.vy = 420; }
        else { const y0 = p.y; p.vy -= grav(st) * h; const lim = -520 * (1 - 0.24 * pw(st, 'chute')); if (p.vy < lim) p.vy = lim; p.y += p.vy * h; if (p.vy < 0 && p.stun <= 0.25) land(st, y0, h, ev); }
      }
      pickUp(st, h, ev); if (p.y > st.high) st.high = p.y; const z = zoneOf(st.high + 1); if (z > st.zone) { st.zone = z; st.pend++; ev.push({ t: 'zone', z }); if (st.mode === 'time') st.pend = 0; }
      const want = p.y - SEE; if (want > st.cam) st.cam += (want - st.cam) * Math.min(1, 7 * h);
      if (p.y < st.cam - 45) { if (st.wing > 0) { st.wing--; back(st); ev.push({ t: 'wing' }); } else if (st.mode === 'time') { st.falls++; st.left = Math.max(0.01, st.left - 5); back(st); ev.push({ t: 'fell' }); } else { st.status = 'over'; ev.push({ t: 'over', why: 'fall' }); return ev; } }
    }
    const b = st.cam - 90; st.objs = st.objs.filter((o) => !o.gone && o.y > b); st.items = st.items.filter((i) => i.y > b); fill(st); return ev;
  }
  function back(st) { const p = st.p; p.y = st.cam - 20; p.vy = 860; p.on = 0; p.charge = 0; p.stun = 0; p.safe = 2; p.dj = 0; }
  function revive(st) { st.ext = 1; st.status = 'play'; back(st); }
  function land(st, y0, h, ev) {
    const p = st.p; let hit = null; for (const o of st.objs) { const oy = o.y; if (y0 >= oy - 1 - Math.max(0, fallOf(st, oy) * 3 * h) && p.y <= oy && Math.abs(p.x - o.x) < o.w / 2 + 5 && (!hit || oy > hit.y)) hit = o; } if (!hit) return;
    const o = hit, off = Math.abs(p.x - o.x), just = off < o.w * (0.13 + 0.05 * pw(st, 'just')) && o.k !== 'jimen' && o.k !== 'shima', again = o.ride > 0; p.y = o.y; p.on = o.id; p.vy = 0; p.dj = 0; o.px = o.x; if (!o.ride) o.ride = 1e-4; p.stun = 0;
    if (!again) { st.lands++; if (just) { st.just++; st.justs++; if (st.just % 3 === 0) p.boost = 1; } else if (o.k !== 'jimen' && o.k !== 'shima') st.just = 0; } ev.push({ t: 'land', x: p.x, y: p.y, k: o.k, just: just && !again, n: st.just, boost: p.boost });
    if (o.k === 'kinoko') { p.on = 0; p.vy = topV(st) * 1.16; ev.push({ t: 'spring', x: o.x, y: o.y, id: o.id }); }
  }
  function pickUp(st, h, ev) {
    const p = st.p, m = pw(st, 'magnet'); for (let i = st.items.length - 1; i >= 0; i--) { const a = st.items[i], dx = p.x - a.x, dy = p.y + 30 - a.y, d = hyp(dx, dy); if (m && d < 70 + 45 * m) { a.x += dx / d * 260 * h; a.y += dy / d * 260 * h; } if (d < 30) { st.items.splice(i, 1); if (a.k === 'coin') st.coin += pw(st, 'coin') ? 2 : 1; else if (a.k === 'berry') { st.berry++; p.warp = 0.85; p.on = 0; p.charge = 0; p.stun = 0; p.dj = 0; } else st.wing++; ev.push({ t: a.k, x: a.x, y: a.y }); } }
  }
  function foes(st, h, ev) {
    const z = zoneAt(st, st.cam + 300), list = z.foes.filter((k) => k !== 'kaze' && k !== 'karui'); if (list.length && (st.foeT -= h) <= 0) { const k = list[Math.floor(rand(st) * list.length)], d = rand(st) < 0.5 ? 1 : -1, y = st.cam + VIEW; st.foes.push(k === 'karasu' ? { k, x: d > 0 ? -30 : W + 30, y: st.p.y + 60 + rand(st) * 190, d, r: 15 } : k === 'toge' ? { k, x: 30 + rand(st) * (W - 60), y: y + 40, r: 14 } : k === 'inseki' ? { k, x: rand(st) * W, y: y + 40, d, r: 16 } : { k, x: 50 + rand(st) * (W - 100), y: st.cam + 440 + rand(st) * 90, r: 24, z: 0 }); st.foeT = lerp(4.6, 2.9, z.d) * (0.7 + rand(st) * 0.6); if (k === 'karasu') ev.push({ t: 'karasu' }); }
    const p = st.p; for (let i = st.foes.length - 1; i >= 0; i--) {
      const f = st.foes[i]; f.t = (f.t || 0) + h; if (f.k === 'karasu') { f.x += f.d * 95 * h; f.y += Math.sin(f.t * 3) * 14 * h; } else if (f.k === 'toge') f.y -= 105 * h; else if (f.k === 'inseki') { f.y -= 170 * h; f.x += f.d * 60 * h; } else { f.y -= 18 * h; const q = f.t % 3.4; f.z = q > 2.7 && q < 3.05 ? 2 : q > 1.7 && q <= 2.7 ? 1 : 0; if (f.z === 2 && !f.b) { f.b = 1; ev.push({ t: 'zap', x: f.x, y: f.y }); } if (!f.z) f.b = 0; }
      if (f.y < st.cam - 60 || f.x < -60 || f.x > W + 60) { st.foes.splice(i, 1); continue; }
      const cy = p.y + 30, hit = hyp(p.x - f.x, cy - f.y) < f.r + R - 3 || (f.k === 'kaminari' && f.z === 2 && Math.abs(p.x - f.x) < 17 && cy < f.y && cy > f.y - 210); if (hit && p.safe <= 0 && p.warp <= 0) { if (f.k !== 'kaminari') st.foes.splice(i, 1); p.safe = 1.4; if (st.guard > 0) { st.guard--; ev.push({ t: 'guard', x: p.x, y: cy }); } else { st.just = 0; p.stun = 0.55; p.charge = 0; if (p.on) { p.vy = 230; p.on = 0; } else p.vy = Math.min(p.vy, 40); ev.push({ t: 'hit', x: p.x, y: cy, k: f.k }); } }
    }
  }
  // 休けいの島でえらぶパワー
  function offers(st) { const all = Object.keys(POWERS).filter((k) => pw(st, k) < POWERS[k][2]), out = [], r = rng(st.seed + st.zone * 613 + st.pend * 97); while (out.length < 3 && all.length) out.push(all.splice(Math.floor(r() * all.length), 1)[0]); return out; }
  function give(st, k) { st.powers[k] = pw(st, k) + 1; if (k === 'guard') st.guard += 3; if (k === 'wing') st.wing++; st.pend = Math.max(0, st.pend - 1); }
  // ここから新しく出る物（前の場所までに無かったもの）
  const newIn = (st, z) => { const a = zone(st, z), seen = new Set(); for (let i = Math.min(st.start, z); i < z; i++) { const b = zone(st, i); b.rides.concat(b.foes).forEach((k) => seen.add(k)); } return a.rides.concat(a.foes).filter((k) => !seen.has(k)); };
  const meters = (st) => Math.floor((st.high - st.base) / 10);

  // ---------- 保存。つづきは、小さな島の上から始める ----------
  const KEEP = ['t', 'left', 'high', 'base', 'coin', 'berry', 'lands', 'justs', 'wing', 'guard', 'zone', 'pend', 'falls', 'ext', 'start', 'seed', 'rs'];
  function pack(st) { const g = { v: 1, mode: st.mode, powers: st.powers, cam: Math.round(st.cam) }; for (const k of KEEP) g[k] = Math.round((st[k] || 0) * 100) / 100; return g; }
  const valid = (g) => !!(g && g.v === 1 && (g.mode === 'climb' || (g.mode === 'time' && g.left > 0)) && g.high >= g.base && g.start >= 0);
  function unpack(g) { const st = newGame(g.mode, g.seed, g.start); for (const k of KEEP) if (typeof g[k] === 'number') st[k] = g[k]; st.powers = Object.assign({}, g.powers); if (g.t <= 0) return st; st.cam = g.cam; const y = g.cam + 210; st.objs = [{ id: ++st.id, k: 'shima', x: 180, y, w: 190, f: 0, t: 0, ride: 1, ph: 0 }]; st.items = []; st.p.y = y; st.p.on = st.id; st.top = y + 20; fill(st); return st; }

  // ---------- 自動で遊ぶ（確かめる用） ----------
  function bot(st, dt, o) {
    o = o || {}; const p = st.p, b = st.bot || (st.bot = { goal: 0, c: 0, wait: 0 }), inp = { hold: false, dx: 0, tap: false }, g = grav(st);
    if (p.on) {
      if (!b.c) { b.wait -= dt; if (b.wait > 0) return inp; let best = null, bv = -1e9; const cur = st.objs.find((a) => a.id === p.on); for (const a of st.objs) { if (a.id === p.on || a.y < p.y - 10) continue; for (const c of [0.35, 0.55, 0.75, 1]) { const tc = c * chargeT(st), v = lerp(300, topV(st), c), fa = fallOf(st, a.y) * a.f, y0 = p.y - (cur && cur.f ? fallOf(st, p.y) * cur.f * tc : 0), ay = a.y - fa * tc, D = (v + fa) * (v + fa) - 2 * g * (ay - y0); if (D < 0) continue; const T = (v + fa + Math.sqrt(D)) / g, y = ay - fa * T; if (Math.abs(a.x - p.x) > 400 * (T - 0.15)) continue; const s = y - p.y - (a.k === 'iwa' ? 40 : 0) + (a.k === 'rocket' ? 200 : 0); if (s > bv) { bv = s; best = { id: a.id, c }; } } }
        if (best) { b.goal = best.id; b.c = clamp(best.c + (rand(st) - 0.5) * (o.miss || 0), 0.1, 1); } else { b.wait = 0.1; return inp; } }
      if (p.charge < b.c) inp.hold = true; else { b.c = 0; b.wait = o.wait === undefined ? 0.12 : o.wait; }
      return inp;
    }
    b.c = 0; let a = st.objs.find((q) => q.id === b.goal); if (!a || (p.vy < 0 && a.y > p.y + 4)) { a = null; let bv = 1e9; for (const q of st.objs) if (q.y < p.y - 6 && q.y > st.cam + 20) { const T = (p.y - q.y) / Math.max(120, -p.vy + 150), r = Math.abs(q.x - p.x); if (r < 430 * T + 30 && p.y - q.y + r * 0.3 < bv) { bv = p.y - q.y + r * 0.3; a = q; } } if (a) b.goal = a.id; else if (pw(st, 'twice') && p.vy < -300) inp.tap = true; }
    if (a) { const e = a.x + Math.sin(a.id * 7.7) * (o.aim || 0) - p.want; inp.dx = clamp(e, -460 * dt, 460 * dt) * (o.lag || 1); } return inp;
  }

  root.Engine = { TAU, W, VIEW, ZONE, R, TIME, RIDES, FOES, ZONES, POWERS, rng, lerp, clamp, zone, zoneOf, zoneAt, newGame, step, windAt, windSoon, offers, give, revive, newIn, meters, topV, pack, unpack, valid, bot };
})(typeof window === 'undefined' ? module.exports : window);
