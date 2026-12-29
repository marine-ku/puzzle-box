// ぴょんぴょんホッピング：ジャンプの動き・落ちてくる物・しかけ・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
// 高さ y は上が大きい。10 で 1m
(function (root) {
  'use strict';
  const W = 360, VIEW = 600, SEE = 290, ZONE = 2500, HARD = 30000, G = 900, R = 13, TIME = 60, WINGS = 3, TAU = Math.PI * 2;
  // 乗れる物：[名前, 説明, はば, 落ちる速さの倍率]
  const RIDES = {
    maruta: ['まるた', 'まっすぐ落ちます。', 80, 1, 'まっすぐ'], tissue: ['ティッシュの箱', '乗ると、ずんずん沈みます。早めにとびましょう。', 76, 0.8, '乗ると沈む'], kasa: ['かさ', 'ゆらゆら、ゆれながら落ちます。', 80, 0.55, 'ゆれる'], happa: ['大きなはっぱ', '左右に大きく流れながら落ちます。', 80, 0.9, '大きくゆれる'], kinoko: ['はねるきのこ', '乗ると、ためなくても大きくはねます。', 62, 0.9, 'はねる'],
    kumo: ['くも', '横に動きます。画面のはしで向きを変えます。', 88, 0.55, '横に動く'], zabuton: ['ざぶとん', 'ふかふかで、力が2ばい早くたまります。', 80, 1, '早くたまる'], awa: ['シャボン玉', '乗ると、すぐにわれます。', 66, 0.6, 'すぐわれる'], fusen: ['ふうせん', '乗ると上へのぼり、しばらくするとわれます。', 66, 0.7, '上へのぼる'], fune: ['プロペラ船', '上へ下へ、ふわふわ動きます。', 82, 0.35, '上へ下へ'],
    iwa: ['おもい岩', '速く落ちます。乗ったら急ぎましょう。', 78, 2, '速く落ちる'], koori: ['こおり', 'つるつるすべって、はしから落ちそうになります。', 90, 1, 'すべる'], hoshi: ['ながれ星', 'ななめに速く流れていきます。', 70, 1.1, 'ななめに流れる'], kujira: ['空とぶくじら', '乗って待つと、しおをふいて高くとばしてくれます。', 118, 0.45, '待つと とばす'], ufo: ['ユーフォー', 'くるくると、円をえがいて動きます。', 78, 0.5, '円をえがく'], rocket: ['ロケット', '乗ると、ぐーんと空へ運んでくれます。', 60, 0.6, '空へ運ぶ'], donut: ['ドーナツ', '回って、細くなったり太くなったりします。', 88, 0.8, '細くなる']
  };
  // じゃまをする物・天気
  const FOES = { toge: ['とげとげの実', '当たると、はじかれます。'], karasu: ['カラス', '横から飛んできます。当たると、はじかれます。'], kaminari: ['かみなり雲', 'ぴかっと光ったあと、下にかみなりを落とします。'], inseki: ['いんせき', 'ななめに速く落ちてきます。'], kaze: ['つよい風', '矢印の向きへ流されます。'], karui: ['うちゅう', '体が軽くなり、高く長くとべます。'] };
  // 250m ごとの場所：[名前, 乗れる物, じゃまをする物, 景色の番号]。何が何だか分からなくならないように、
  // 新しく出る乗れる物は、1つの場所に1つだけ（いつも先頭）。一度に出るのは3種まで。じゃまをする物の新しい顔は、場所のまん中から出る。
  // 下はやさしい物だけで、高くなるほど、むずかしい物に入れかわる
  const ZONES = [
    ['のはら', ['maruta', 'zabuton', 'kasa'], [], 0], ['森の上', ['kinoko', 'maruta', 'kasa'], [], 1], ['あおい空', ['kumo', 'kinoko', 'zabuton'], ['toge'], 2], ['にじの空', ['tissue', 'kumo', 'kasa'], ['toge'], 8], ['ゆうやけ空', ['fusen', 'tissue', 'kumo'], ['karasu'], 3], ['あらし', ['happa', 'fusen', 'kinoko'], ['kaminari'], 4],
    ['ゆきの空', ['koori', 'happa', 'tissue'], ['toge', 'kaze'], 5], ['ほしぞら', ['hoshi', 'koori', 'kumo'], ['karasu'], 6], ['オーロラ', ['kujira', 'hoshi', 'happa'], ['toge', 'kaze'], 9], ['月のそば', ['ufo', 'kujira', 'fusen'], ['inseki'], 10], ['うちゅう', ['rocket', 'ufo', 'koori'], ['inseki', 'karui'], 7], ['おかしの国', ['donut', 'hoshi', 'kinoko'], ['karasu', 'toge'], 11]
  ];
  const LATER = ['fune', 'awa', 'iwa'];   // 13こ目からの場所で、1つずつ新しく出る物
  const TOUGH = ['awa', 'koori', 'hoshi', 'ufo', 'iwa', 'donut'];   // むずかしい物。そのあとの場所は、おもにこの中から出る
  // その先の場所：空の色と景色を組み合わせて、名前も自動でつける
  const TINTS = ['ももいろ', 'みずいろ', 'わかばいろ', 'レモンいろ', 'ふじいろ', 'あかねいろ', 'こんいろ', 'エメラルド', 'ぶどういろ', 'みかんいろ'], LANDS = { 1: '森', 2: '雲', 8: 'にじ', 5: '雪', 6: '星', 9: 'オーロラ', 10: '月', 7: 'わく星', 11: 'おかし' };
  // 休けいの島でえらべるパワー：[名前, 説明, いくつまで]
  const POWERS = {
    spring: ['つよいバネ', '高くとべる', 3], quick: ['はやためバネ', '早くためられる', 2], wide: ['大きな足場', '乗れる物が大きくなる', 2], soft: ['ふわふわ空気', '物の落ち方がゆっくりになる', 2], wing: ['天使のはね', '落ちても1回もどってこられる（3つまで持てる）', 2], magnet: ['じしゃく', 'コインといちごが近よってくる', 2],
    chute: ['パラシュート', '自分の落ち方がゆっくりになる', 2], berry: ['いちごびより', 'いちごがふえる', 2], coin: ['コイン2ばい', 'コインが2ばいもらえる', 1], just: ['ぴったり名人', '「ぴったり」が出やすくなる', 2], guard: ['バリア', 'じゃまをする物を3回ふせぐ', 2], twice: ['もう1回ジャンプ', '空中で軽くタップすると、1回だけとべる', 1]
  };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rand = (st) => { st.rs = (st.rs + 0x6D2B79F5) | 0; let a = st.rs, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pw = (st, k) => st.powers[k] || 0, zoneOf = (y) => Math.max(0, Math.floor(y / ZONE));
  // z 番目の場所。12こ目のあとも、景色・空の色・乗れる物の組み合わせを毎回変えて、どこまでも続ける（むずかしさには上限をつける）
  function zone(st, z) {
    const N = ZONES.length, d = Math.min(1, z * ZONE / HARD); if (z < N) return { look: ZONES[z][3], tint: -1, name: ZONES[z][0], rides: ZONES[z][1], foes: ZONES[z][2], fresh: z > 0, d };
    const r = rng(st.seed + z * 977), L = Object.keys(LANDS), look = +L[(z * 2 + st.seed) % L.length], tint = (z * 3 + Math.floor(st.seed / 9)) % 10, wait = LATER.slice(z - N + 1), A = Object.keys(RIDES).filter((k) => !wait.includes(k)), T = TOUGH.filter((k) => !wait.includes(k)), rides = LATER[z - N] ? [LATER[z - N]] : [], F = ['toge', 'karasu', 'kaminari', 'inseki', 'kaze'], foes = []; while (rides.length < 4) { const B = rides.length < 3 ? T : A, k = B[Math.floor(r() * B.length)]; if (!rides.includes(k)) rides.push(k); } while (foes.length < 2) { const k = F[Math.floor(r() * F.length)]; if (!foes.includes(k)) foes.push(k); } if (look === 7 || look === 10) foes.push('karui');
    return { look, tint, name: TINTS[tint] + 'の' + LANDS[look] + 'の国', rides, foes, fresh: z - N < LATER.length, d };
  }
  const zoneAt = (st, y) => { const z = zoneOf(y); if (!st.zc || st.zc.z !== z) { const q = zone(st, z), old = z ? zone(st, z - 1).foes : []; st.zc = Object.assign({ z, old: q.foes.filter((k) => old.includes(k)) }, q); } return st.zc; };
  // いま出てくる、じゃまをする物・天気。はじめての物は、場所のまん中をすぎてから
  const foesAt = (st, y) => { const q = zoneAt(st, y); return y - q.z * ZONE > ZONE / 2 ? q.foes : q.old; };

  // ---------- はじまり ----------
  function make(mode, seed, start) {
    const y = start * ZONE, st = { v: 1, mode, seed, rs: seed + 17, start, t: 0, left: mode === 'time' ? TIME : 0, status: 'play', base: y, high: y, cam: y - 130, p: { x: 180, y, vy: 0, on: 0, want: 180, hold: false, charge: 0, stun: 0, warp: 0, safe: 0, dj: 0, dir: 1, boost: 0 }, objs: [], items: [], foes: [], id: 0, top: y, lastX: 180, n: 0, coin: 0, berry: 0, lands: 0, just: 0, justs: 0, powers: {}, wing: mode === 'climb' ? 1 : 0, guard: 0, zone: start, pend: 0, ext: 0, foeT: 4, falls: 0 };
    st.objs.push({ id: ++st.id, k: start ? 'shima' : 'jimen', x: 180, y, w: 420, f: 0, t: 0, ride: 0, ph: 0 }); st.p.on = st.id; st.top = y + 30; fill(st); return st;
  }
  const newGame = (mode, seed, start) => make(mode, seed, start || 0);
  const topV = (st) => 690 * (1 + 0.09 * pw(st, 'spring')), chargeT = (st) => 0.62 * (1 - 0.22 * pw(st, 'quick')), grav = (st) => G * (foesAt(st, st.p.y).includes('karui') ? 0.72 : 1);
  // 3,000mから先（over：1,000mごとに1）は、落ちる速さなどが少しずつ上がり続ける。どんなに上手でも、いつかは終わるように
  const over = (y) => Math.max(0, y - HARD) / 10000;
  const fallOf = (st, y) => lerp(21, 54, zoneAt2(st, y)) * (1 + 0.2 * over(y)) * (1 - 0.18 * pw(st, 'soft'));
  const zoneAt2 = (st, y) => { return Math.min(1, Math.max(0, y) / HARD); };

  // 上のほうに、乗れる物・コイン・いちごをならべておく
  function fill(st) {
    while (st.top < st.cam + VIEW + 330) {
      const d = zoneAt2(st, st.top), gap = lerp(74, 102, d) * (0.85 + rand(st) * 0.3); st.top += gap; st.n++; const zi = zoneOf(st.top), z = zone(st, zi), first = z.fresh && zi !== st.lz; st.lz = zi; let x = 0; for (let q = 0; q < 12; q++) { x = 46 + rand(st) * (W - 92); const a = Math.abs(x - st.lastX); if (a > 50 && a < 210) break; } st.lastX = x;
      let k = 'maruta'; for (let q = 0; q < 4; q++) { k = z.rides[Math.floor(rand(st) * z.rides.length)]; if (k !== st.lastK && !(k === 'rocket' && rand(st) < 0.5)) break; } if (first) k = z.rides[0]; st.lastK = k; const s = rand(st) < 0.5 ? 1 : -1; if (k === 'kujira') x = clamp(x, 66, W - 66); const B = RIDES[k], w = B[2] * lerp(1.12, 0.8, d) * Math.max(0.7, 1 - 0.05 * over(st.top)) * (1 + 0.18 * pw(st, 'wide'));
      st.objs.push({ id: ++st.id, k, x, x0: x, y: st.top, w, w0: w, vx: s * lerp(0.75, 1.3, d) * (k === 'kumo' ? 38 + rand(st) * 26 : k === 'hoshi' ? 72 : 0), f: B[3] * (0.8 + rand(st) * 0.45), t: 0, ride: 0, ph: rand(st) * 6 });
      const q = rand(st), ix = clamp(x + (rand(st) - 0.5) * 60, 24, W - 24); const rare = Math.max(0.12, 1 - Math.max(0, st.top - 10000) / 40000);   // いちごとはねは、高い所ほど少ない
      if (q < (0.035 + 0.015 * pw(st, 'berry')) * rare) st.items.push({ k: 'berry', x: ix, y: st.top + 62 }); else if (q < 0.4) { const n = q < 0.12 ? 3 : 1; for (let i = 0; i < n; i++) st.items.push({ k: 'coin', x: clamp(ix + (i - (n - 1) / 2) * 26, 16, W - 16), y: st.top + 54 }); } else if (q < 0.4 + 0.015 * rare && st.wing < WINGS) st.items.push({ k: 'wing', x: ix, y: st.top + 58 });
    }
  }
  // 物の動き
  function moveObj(st, o, h) {
    o.t += h; if (o.k === 'jimen' || o.k === 'shima') return; const v = fallOf(st, o.y) * o.f;
    if (o.ride) o.ride += h; const on = o.ride > 0; let vy = -v;
    if (o.k === 'tissue' && on) vy = -v - Math.min(95, o.ride * 130); else if (o.k === 'iwa' && on) vy = -v * 1.25; else if (o.k === 'fusen' && on) vy = 95; else if (o.k === 'rocket' && o.ride > 0.35) vy = Math.min(460, (o.ride - 0.35) * 900); else if (o.k === 'fune') vy = -v + Math.cos(o.t * 1.9 + o.ph) * 64; else if (o.k === 'ufo') vy = -v + Math.cos(o.t * 2 + o.ph) * 76; o.v = vy; o.y += vy * h;
    if (o.k === 'kasa') o.x = clamp(o.x0 + Math.sin(o.t * 1.7 + o.ph) * 30, o.w / 2, W - o.w / 2); else if (o.k === 'happa') o.x = clamp(o.x0 + Math.sin(o.t * 1.15 + o.ph) * 74, o.w / 2, W - o.w / 2); else if (o.k === 'ufo') o.x = clamp(o.x0 + Math.sin(o.t * 2 + o.ph) * 38, o.w / 2, W - o.w / 2); else if (o.vx) { o.x += o.vx * h; if (o.x < o.w / 2 + 4) o.vx = Math.abs(o.vx); else if (o.x > W - o.w / 2 - 4) o.vx = -Math.abs(o.vx); } else if (o.k === 'donut') o.w = o.w0 * (0.74 + 0.26 * Math.cos(o.t * 1.7 + o.ph));
    if ((o.k === 'awa' && o.ride > 1.2) || (o.k === 'fusen' && o.ride > 2.8) || (o.k === 'rocket' && o.ride > 1.9)) o.gone = 1;
  }
  const windAt = (st) => { if (!foesAt(st, st.p.y).includes('kaze')) return 0; const p = st.t % 8, dir = Math.floor(st.t / 8 + st.seed) % 2 ? 1 : -1; return p > 4 && p < 7 ? dir * 75 * Math.min(1, (p - 4) * 3, (7 - p) * 3) : 0; };
  const windSoon = (st) => { const p = st.t % 8; return foesAt(st, st.p.y).includes('kaze') && p > 2.7 && p <= 4 ? (Math.floor(st.t / 8 + st.seed) % 2 ? 1 : -1) : 0; };

  // ---------- 1こま進める。inp：{ hold: 押しているか, dx: 左右に動いた量, tap: 空中で軽くタップしたか } ----------
  function step(st, dt, inp) {
    const ev = []; if (st.status !== 'play') return ev; const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n, p = st.p; if (!inp.hold) p.need = 0; else if (p.need && p.on) p.need += dt; if (inp.dx) p.want = clamp(p.want + inp.dx, 10, W - 10); if (inp.tap && !p.on && pw(st, 'twice') && !p.dj && p.warp <= 0 && p.stun <= 0) { p.dj = 1; p.vy = topV(st) * 0.72; ev.push({ t: 'twice', x: p.x, y: p.y }); }
    for (let q = 0; q < n; q++) {
      st.t += h; if (st.mode === 'time' && (st.left -= h) <= 0) { st.left = 0; st.status = 'over'; ev.push({ t: 'over', why: 'time' }); return ev; }
      for (const o of st.objs) moveObj(st, o, h); const fz = fallOf(st, st.cam + 300); st.top -= fz * h; for (const i of st.items) i.y -= fz * 0.9 * h; foes(st, h, ev);
      p.safe = Math.max(0, p.safe - h); p.stun = Math.max(0, p.stun - h); const wind = windAt(st), x0 = p.x;
      if (p.on) {
        const o = st.objs.find((a) => a.id === p.on); if (!o || o.gone) { p.on = 0; p.vy = o && o.k === 'rocket' ? 560 : 60; p.charge = 0; if (o) ev.push({ t: 'gone', k: o.k, x: o.x, y: o.y }); }
        else {
          const ox = o.px === undefined ? o.x : o.px; o.px = o.x; p.want += o.x - ox; p.x += o.x - ox; if (o.k === 'koori') { const s = (p.x >= o.x ? 1 : -1) * 34 * h; p.x += s; p.want += s; if (Math.abs(p.x - o.x) > o.w / 2 + 2) { p.on = 0; p.charge = 0; p.vy = 0; ev.push({ t: 'slip', x: p.x, y: p.y }); } } const m = Math.max(4, o.w / 2 - 4); if (p.on && o.k !== 'koori') p.want = clamp(p.want, Math.max(10, o.x - m), Math.min(W - 10, o.x + m)); p.y = o.y;
          if (p.on && o.k === 'kujira' && o.ride > 1.5) { p.on = 0; p.charge = 0; p.dj = 0; o.ride = 0; p.vy = topV(st) * 1.35; ev.push({ t: 'spout', x: o.x, y: o.y }); }
          if (p.on) { if (inp.hold && !p.need) { const c0 = p.charge; p.charge = Math.min(1, p.charge + h * (o.k === 'zabuton' ? 2 : 1) / chargeT(st)); if (p.charge >= 1 && c0 < 1) ev.push({ t: 'full' }); } else if (p.charge > 0) { const s = p.boost ? 1.22 : 1; p.vy = lerp(300, topV(st), Math.min(1, p.charge)) * s; ev.push({ t: 'jump', x: p.x, y: p.y, c: p.charge, s: p.boost }); p.boost = 0; p.charge = 0; p.on = 0; p.dj = 0; } }
        }
      }
      const far = p.want - p.x, sp = p.stun > 0 ? 0 : (p.on ? 260 : 460) * h; p.x += clamp(far, -sp, sp); if (Math.abs(p.x - x0) > 0.4) p.dir = p.x > x0 ? 1 : -1;
      if (!p.on) {
        if (wind) { p.x = clamp(p.x + wind * h, 10, W - 10); p.want = clamp(p.want + wind * h, 10, W - 10); }
        if (p.warp > 0) { p.warp -= h; p.vy = 640; p.y += p.vy * h; if (p.warp <= 0) p.vy = 420; }
        else { const y0 = p.y; p.vy -= grav(st) * h; const lim = -520 * (1 - 0.24 * pw(st, 'chute')); if (p.vy < lim) p.vy = lim; p.y += p.vy * h; if (p.vy < 0 && p.stun <= 0.25) { land(st, y0, h, ev); if (p.on && inp.hold) p.need = 1e-4; } }   // さわったまま着地したら、いちどはなすまで、力はためない
      }
      pickUp(st, h, ev); if (p.y > st.high) st.high = p.y; const z = zoneOf(st.high + 1); if (z > st.zone) { st.zone = z; st.pend++; ev.push({ t: 'zone', z }); if (st.mode === 'time') st.pend = 0; } if (st.fz !== st.zone && st.high - st.zone * ZONE > ZONE / 2) { st.fz = st.zone; const q = zoneAt(st, st.high); for (const k of q.foes) if (!q.old.includes(k)) ev.push({ t: 'foe', k }); }
      const want = p.y - SEE; if (want > st.cam) st.cam += (want - st.cam) * Math.min(1, 7 * h);
      if (p.y < st.cam - 45) { if (st.wing > 0) { st.wing--; back(st); ev.push({ t: 'wing' }); } else if (st.mode === 'time') { st.falls++; st.left = Math.max(0.01, st.left - 5); back(st); ev.push({ t: 'fell' }); } else { st.status = 'over'; ev.push({ t: 'over', why: 'fall' }); return ev; } }
    }
    const b = st.cam - 90; st.objs = st.objs.filter((o) => !o.gone && o.y > b); st.items = st.items.filter((i) => i.y > b); fill(st); return ev;
  }
  function back(st) { const p = st.p; p.y = st.cam - 20; p.vy = 860; p.on = 0; p.charge = 0; p.stun = 0; p.safe = 2; p.dj = 0; }
  function revive(st) { st.ext = 1; st.status = 'play'; back(st); }
  function land(st, y0, h, ev) {
    const p = st.p; let hit = null; for (const o of st.objs) { const oy = o.y; if (y0 >= Math.min(oy, oy - (o.v || 0) * h) - 1.5 && p.y <= oy && Math.abs(p.x - o.x) < o.w / 2 + 5 && (!hit || oy > hit.y)) hit = o; } if (!hit) return;
    const o = hit, off = Math.abs(p.x - o.x), just = off < o.w * (0.13 + 0.05 * pw(st, 'just')) && o.k !== 'jimen' && o.k !== 'shima', again = o.ride > 0; p.y = o.y; p.on = o.id; p.vy = 0; p.dj = 0; o.px = o.x; if (!o.ride) o.ride = 1e-4; p.stun = 0;
    if (!again) { st.lands++; if (just) { st.just++; st.justs++; if (st.just % 3 === 0) p.boost = 1; } else if (o.k !== 'jimen' && o.k !== 'shima') st.just = 0; } ev.push({ t: 'land', x: p.x, y: p.y, k: o.k, just: just && !again, n: st.just, boost: p.boost });
    if (o.k === 'kinoko') { p.on = 0; p.vy = topV(st) * 1.16; ev.push({ t: 'spring', x: o.x, y: o.y, id: o.id }); }
  }
  function pickUp(st, h, ev) {
    const p = st.p, m = pw(st, 'magnet'); for (let i = st.items.length - 1; i >= 0; i--) { const a = st.items[i], dx = p.x - a.x, dy = p.y + 30 - a.y, d = hyp(dx, dy); if (m && d < 70 + 45 * m) { a.x += dx / d * 260 * h; a.y += dy / d * 260 * h; } if (d < 30) { st.items.splice(i, 1); if (a.k === 'coin') st.coin += pw(st, 'coin') ? 2 : 1; else if (a.k === 'berry') { st.berry++; p.warp = 0.85; p.on = 0; p.charge = 0; p.stun = 0; p.dj = 0; } else st.wing = Math.min(WINGS, st.wing + 1); ev.push({ t: a.k, x: a.x, y: a.y }); } }
  }
  function foes(st, h, ev) {
    const z = zoneAt(st, st.cam + 300), list = foesAt(st, st.cam + 300).filter((k) => k !== 'kaze' && k !== 'karui'); if (list.length && (st.foeT -= h) <= 0) { const k = list[Math.floor(rand(st) * list.length)], d = rand(st) < 0.5 ? 1 : -1, y = st.cam + VIEW; st.foes.push(k === 'karasu' ? { k, x: d > 0 ? -30 : W + 30, y: st.p.y + 60 + rand(st) * 190, d, r: 15 } : k === 'toge' ? { k, x: 30 + rand(st) * (W - 60), y: y + 40, r: 14 } : k === 'inseki' ? { k, x: rand(st) * W, y: y + 40, d, r: 16 } : { k, x: 50 + rand(st) * (W - 100), y: st.cam + 440 + rand(st) * 90, r: 24, z: 0 }); st.foeT = lerp(4.6, 2.9, z.d) * Math.max(0.6, 1 - 0.05 * over(st.cam)) * (0.7 + rand(st) * 0.6); if (k === 'karasu') ev.push({ t: 'karasu' }); }
    const p = st.p; for (let i = st.foes.length - 1; i >= 0; i--) {
      const f = st.foes[i]; f.t = (f.t || 0) + h; if (f.k === 'karasu') { f.x += f.d * 95 * h; f.y += Math.sin(f.t * 3) * 14 * h; } else if (f.k === 'toge') f.y -= 105 * h; else if (f.k === 'inseki') { f.y -= 170 * h; f.x += f.d * 60 * h; } else { f.y -= 18 * h; const q = f.t % 3.4; f.z = q > 2.7 && q < 3.05 ? 2 : q > 1.7 && q <= 2.7 ? 1 : 0; if (f.z === 2 && !f.b) { f.b = 1; ev.push({ t: 'zap', x: f.x, y: f.y }); } if (!f.z) f.b = 0; }
      if (f.y < st.cam - 60 || f.x < -60 || f.x > W + 60) { st.foes.splice(i, 1); continue; }
      const cy = p.y + 30, hit = hyp(p.x - f.x, cy - f.y) < f.r + R - 3 || (f.k === 'kaminari' && f.z === 2 && Math.abs(p.x - f.x) < 17 && cy < f.y && cy > f.y - 210); if (hit && p.safe <= 0 && p.warp <= 0) { if (f.k !== 'kaminari') st.foes.splice(i, 1); p.safe = 1.4; if (st.guard > 0) { st.guard--; ev.push({ t: 'guard', x: p.x, y: cy }); } else { st.just = 0; p.stun = 0.55; p.charge = 0; if (p.on) { p.vy = 230; p.on = 0; } else p.vy = Math.min(p.vy, 40); ev.push({ t: 'hit', x: p.x, y: cy, k: f.k }); } }
    }
  }
  // 休けいの島でえらぶパワー
  function offers(st) { const all = Object.keys(POWERS).filter((k) => pw(st, k) < POWERS[k][2] && !(k === 'wing' && st.wing >= WINGS)), out = [], r = rng(st.seed + st.zone * 613 + st.pend * 97); while (out.length < 3 && all.length) out.push(all.splice(Math.floor(r() * all.length), 1)[0]); return out; }
  function give(st, k) { st.powers[k] = pw(st, k) + 1; if (k === 'guard') st.guard += 3; if (k === 'wing') st.wing = Math.min(WINGS, st.wing + 1); st.pend = Math.max(0, st.pend - 1); }
  const meters = (st) => Math.floor((st.high - st.base) / 10);

  // ---------- 保存。つづきは、小さな島の上から始める ----------
  const KEEP = ['t', 'left', 'high', 'base', 'coin', 'berry', 'lands', 'justs', 'wing', 'guard', 'zone', 'pend', 'falls', 'ext', 'start', 'seed', 'rs'];
  function pack(st) { const g = { v: 1, mode: st.mode, powers: st.powers, cam: Math.round(st.cam) }; for (const k of KEEP) g[k] = Math.round((st[k] || 0) * 100) / 100; return g; }
  const valid = (g) => !!(g && g.v === 1 && (g.mode === 'climb' || (g.mode === 'time' && g.left > 0)) && g.high >= g.base && g.start >= 0);
  function unpack(g) { const st = newGame(g.mode, g.seed, g.start); for (const k of KEEP) if (typeof g[k] === 'number') st[k] = g[k]; st.powers = Object.assign({}, g.powers); st.wing = Math.min(WINGS, st.wing); for (const k of Object.keys(st.powers)) st.powers[k] = POWERS[k] ? Math.min(POWERS[k][2], st.powers[k]) : 0; st.zone = zoneOf(st.high + 1); if (g.t <= 0) return st; st.cam = g.cam; const y = g.cam + 210; st.objs = [{ id: ++st.id, k: 'shima', x: 180, y, w: 190, f: 0, t: 0, ride: 1, ph: 0 }]; st.items = []; st.p.y = y; st.p.on = st.id; st.top = y + 20; fill(st); return st; }

  // ---------- 自動で遊ぶ（確かめる用） ----------
  function bot(st, dt, o) {
    o = o || {}; const p = st.p, b = st.bot || (st.bot = { goal: 0, c: 0, wait: 0 }), inp = { hold: false, dx: 0, tap: false }, g = grav(st);
    if (p.on) {
      if (!b.c) { b.wait -= dt; if (b.wait > 0) return inp; let best = null, bv = -1e9; const cur = st.objs.find((a) => a.id === p.on); for (const a of st.objs) { if (a.id === p.on || a.y < p.y - 10) continue; for (const c of [0.35, 0.55, 0.75, 1]) { const tc = c * chargeT(st), v = lerp(300, topV(st), c), fa = fallOf(st, a.y) * a.f, y0 = p.y - (cur && cur.f ? fallOf(st, p.y) * cur.f * tc : 0), ay = a.y - fa * tc, D = (v + fa) * (v + fa) - 2 * g * (ay - y0); if (D < 0) continue; const T = (v + fa + Math.sqrt(D)) / g, y = ay - fa * T; if (Math.abs(a.x - p.x) > 400 * (T - 0.15)) continue; const s = y - p.y - (a.k === 'iwa' || a.k === 'tissue' ? 30 : 0) + (a.k === 'rocket' ? 200 : 0); if (s > bv) { bv = s; best = { id: a.id, c }; } } }
        if (best) { b.goal = best.id; b.c = clamp(best.c + (rand(st) - 0.5) * (o.miss || 0), 0.1, 1); } else { b.wait = 0.1; return inp; } }
      if (p.charge < b.c) inp.hold = true; else { b.c = 0; b.wait = o.wait === undefined ? 0.12 : o.wait; }
      return inp;
    }
    b.c = 0; let a = st.objs.find((q) => q.id === b.goal); if (!a || (p.vy < 0 && a.y > p.y + 4)) { a = null; let bv = 1e9; for (const q of st.objs) if (q.y < p.y - 6 && q.y > st.cam + 20) { const T = (p.y - q.y) / Math.max(120, -p.vy + 150), r = Math.abs(q.x - p.x); if (r < 430 * T + 30 && p.y - q.y + r * 0.3 < bv) { bv = p.y - q.y + r * 0.3; a = q; } } if (a) b.goal = a.id; else if (pw(st, 'twice') && p.vy < -300) inp.tap = true; }
    if (a) { const e = a.x + Math.sin(a.id * 7.7) * (o.aim || 0) - p.want; inp.dx = clamp(e, -460 * dt, 460 * dt) * (o.lag || 1); } return inp;
  }

  root.Engine = { TAU, W, VIEW, ZONE, R, TIME, RIDES, FOES, ZONES, POWERS, rng, lerp, clamp, zone, zoneOf, zoneAt, foesAt, newGame, step, windAt, windSoon, offers, give, revive, meters, topV, pack, unpack, valid, bot };
})(typeof window === 'undefined' ? module.exports : window);
