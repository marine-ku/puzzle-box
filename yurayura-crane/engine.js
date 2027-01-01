// ゆらゆらクレーン：景品・クレーン・しかけ・台づくり・遊びのしくみ（画面なしでも動く）
// 台の大きさは横360。ゆかが y=0 で、上がマイナス。とり出し口は y>0 へ落ちた所
(function (root) {
  'use strict';
  const P = root.CranePhys || require('./phys.js'), { cl, GR } = P, VW = 360, H = 1 / 120, REST = 34, PIL = 12, SZ = 0.88, TAU = Math.PI * 2;
  const o1 = (x, y, r) => [x, y, x, y, r], bx = (w, h, r) => { const a = w / 2 - r, b = h / 2 - r, c = Math.min(a, b) - 1, l = [[-a, -b, a, -b, r], [a, -b, a, b, r], [a, b, -a, b, r], [-a, b, -a, -b, r]]; if (c > 2) l.push(w > h ? [-(a - c), 0, a - c, 0, c] : [0, -(b - c), 0, b - c, c]); return l; };
  const loop = (n, R, r) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, b = (i + 1) / n * TAU; return [Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R, r]; });
  // 景品。g=種類（nui ぬいぐるみ / hako はこ / maru まるい物 / kin 金ぞく）、m=重さ、at=出はじめるステージ、fr=すべりにくさ
  const K = {
    kuma: { n: 'くま', g: 'nui', m: 1, at: 1, s: [o1(0, 0, 23), o1(-15, -17, 8), o1(15, -17, 8)], d: 'まるくて、つかみやすいぬいぐるみです。' },
    buta: { n: 'ぶた', g: 'nui', m: 1.1, at: 1, s: [o1(0, 0, 23), o1(-16, -15, 6), o1(16, -15, 6)], d: 'ころんとした、ぶたのぬいぐるみです。' },
    hiyoko: { n: 'ひよこ', g: 'nui', m: 0.4, at: 1, s: [o1(0, 0, 17)], d: '小さくて軽いです。つめのまん中で、そっとつかみましょう。' },
    usagi: { n: 'うさぎ', g: 'nui', m: 0.9, at: 2, s: [o1(0, 0, 21), [-8, -18, -10, -38, 5.5], [8, -18, 10, -38, 5.5]], d: '長い耳に、つめがひっかかることもあります。' },
    kaeru: { n: 'かえる', g: 'nui', m: 0.9, at: 3, s: [[-7, 2, 7, 2, 19], o1(-12, -17, 8), o1(12, -17, 8)], d: '横に広いぬいぐるみです。' },
    hako: { n: 'おかしの箱', g: 'hako', m: 1, at: 4, fr: 0.5, s: bx(50, 38, 5), d: '角があって、つるつるです。かたむけて、角にひっかけるのがこつです。' },
    peng: { n: 'ぺんぎん', g: 'nui', m: 1.1, at: 5, s: [[0, -13, 0, 13, 18]], d: 'たてに長いぬいぐるみです。ねているときは、横はばに気をつけましょう。' },
    ball: { n: 'ボール', g: 'maru', m: 0.7, at: 10, fr: 0.5, re: 0.5, rd: 0.6, s: [o1(0, 0, 20)], d: 'ころがって、よくはずみます。' },
    zou: { n: 'ぞう', g: 'nui', m: 2.2, at: 8, s: [o1(0, 0, 23), o1(-25, -3, 12), o1(25, -3, 12), [0, 12, 5, 27, 6]], d: '重たいぬいぐるみです。つかむ力が弱くなる前に、急いで運びましょう。' },
    hitsuji: { n: 'ひつじ', g: 'nui', m: 0.8, at: 6, fr: 0.95, s: [o1(-8, 0, 19), o1(10, -3, 18), o1(-2, -12, 15)], d: 'もこもこで、すべりにくいです。' },
    uki: { n: 'うきわ', g: 'maru', m: 0.7, at: 11, fr: 0.6, s: loop(10, 20, 7), d: 'まん中の穴に、つめをひっかけられます。' },
    kirin: { n: 'きりん', g: 'nui', m: 1.1, at: 12, s: [[-11, 15, 11, 15, 10], [10, 10, 14, -28, 6.5], [13, -33, 24, -30, 7.5]], d: '長い首が目じるしです。首をはさむと、ぶらさがります。' },
    kan: { n: 'かんづめ', g: 'kin', m: 1.5, at: 14, fr: 0.4, s: bx(36, 42, 6), d: '小さいのに重い、金ぞくの景品です。' },
    kame: { n: 'かめ', g: 'nui', m: 1.2, at: 15, s: [[-10, 1, 10, 1, 17], o1(30, 3, 8.5)], d: 'ひらたいので、つめを下まで入れましょう。' },
    caps: { n: 'カプセル', g: 'maru', m: 0.5, at: 17, fr: 0.35, re: 0.2, rd: 0.6, s: [o1(0, 0, 18)], d: '中に、ほかの景品が1つ入っています。つるつるで、ころがります。' },
    daruma: { n: 'だるま', g: 'maru', m: 1.6, at: 18, fr: 0.6, com: [0, 11], s: [o1(0, 0, 24)], d: 'たおれても、かならず起き上がります。' },
    tako: { n: 'たこ', g: 'nui', m: 0.9, at: 20, s: [o1(0, -6, 20), o1(-19, 13, 6.5), o1(-7, 18, 6.5), o1(7, 18, 6.5), o1(19, 13, 6.5)], d: '足が、つめにからみます。' },
    naga: { n: 'ながい箱', g: 'hako', m: 1.5, at: 21, fr: 0.45, s: bx(34, 74, 5), d: 'たてに長い箱です。はしをつかむと、大きくかたむきます。' },
    hoshi: { n: 'ほしクッション', g: 'nui', m: 0.7, at: 23, s: [o1(0, 0, 14), ...[0, 1, 2, 3, 4].map((i) => { const a = -TAU / 4 + i * TAU / 5; return [Math.cos(a) * 9, Math.sin(a) * 9, Math.cos(a) * 21, Math.sin(a) * 21, 7]; })], d: 'とがった先に、つめがひっかかります。' },
    robo: { n: 'ロボット', g: 'kin', m: 2, at: 25, fr: 0.45, s: [...bx(38, 36, 5).map((c) => [c[0], c[1] + 10, c[2], c[3] + 10, c[4]]), [-7, -19, 7, -19, 11]], d: '重たい金ぞくのロボットです。' },
    kujira: { n: 'くじら', g: 'nui', m: 1.8, at: 28, s: [[-10, 2, 12, 2, 21], [-28, -4, -38, -13, 7]], d: '大きくて重たいです。' },
    hari: { n: 'はりねずみ', g: 'nui', m: 0.9, at: 32, fr: 1.1, s: [[-6, 0, 8, 2, 18], o1(25, 6, 7)], d: 'とげとげで、ほかの景品にもひっかかります。' },
    taru: { n: 'たる', g: 'hako', m: 1.8, at: 36, fr: 0.5, rd: 0.7, s: [[-13, 0, 13, 0, 19]], d: '重くて、よくころがります。' },
    // とくべつな物（おだいには出ない）
    okan: { n: '金のおうかん', g: 'kin', m: 0.9, at: 7, sp: 1, fr: 0.6, s: [[-16, 12, 16, 12, 6], [-18, 8, -20, -9, 5], [0, 8, 0, -12, 5], [18, 8, 20, -9, 5]], d: '落とすと、のこり回数が1回ふえます！' },
    obako: { n: '大きな箱', g: 'hako', m: 3.7, at: 10, sp: 1, fr: 0.55, s: bx(150, 46, 6), d: '2本のぼうの上にのっています。' },
    zen: { n: 'ぜんまいカー', g: 'kin', m: 1, at: 26, sp: 1, fr: 0.8, s: [[-16, 2, 16, 2, 10], [-8, -8, 7, -8, 9], o1(-14, 10, 8), o1(14, 10, 8)], d: '台の上を、走りまわります。' },
    baku: { n: 'ばくだん', g: 'maru', m: 0.9, at: 38, sp: 1, fr: 0.6, s: [o1(0, 0, 19)], d: 'さわると火がつきます。' },
    kagi: { n: 'かぎ', g: 'kin', m: 0.6, at: 42, sp: 1, fr: 0.6, s: [...loop(8, 11, 4.5).map((c) => [c[0], c[1] - 14, c[2], c[3] - 14, c[4]]), [0, 0, 0, 24, 4.5], [0, 22, 10, 22, 4]], d: 'とり出し口に落とすと、おりが開きます。' }
  };
  for (const k in K) { const c = K[k]; c.k = k; c.q = P.massOf(c.s, 1, c.com); }
  const KINDS = Object.keys(K).filter((k) => !K[k].sp), G4 = { nui: 'ぬいぐるみ', hako: 'はこ', maru: 'まるい物', kin: '金ぞく' };
  // クレーン。z=つめの大きさ、T=つかむ力、sw=ゆれやすさ、at=もらえるステージ
  const CR = {
    futsu: { n: 'ふつうのクレーン', s: 'ふつう', at: 1, z: 1, T: 1, sw: 1, d: 'くせがなく、使いやすいクレーンです。' },
    oo: { n: 'おおきなクレーン', s: 'おおきな', at: 7, z: 1.2, T: 2.2, sw: 1.2, d: '大きくて重い景品が得意です。ゆれやすく、小さい物はこぼれます。' },
    kyuu: { n: 'きゅうばん', s: 'きゅうばん', at: 10, z: 1, T: 1, sw: 1, one: 1, d: '上からぺたっとくっつきます。箱・まるい物・金ぞくに強く、ぬいぐるみは苦手です。' },
    hoso: { n: 'ほそいクレーン', s: 'ほそい', at: 18, z: 0.94, T: 0.92, sw: 0.45, d: '細いつめが、すき間に入ります。ゆれにくいですが、つかむ力は少し弱めです。' },
    jisha: { n: 'じしゃく', s: 'じしゃく', at: 27, z: 1, T: 1, sw: 1, one: 1, d: '金ぞくの景品を引きよせて、2つまでくっつけます。ほかの物は持てません。' }
  };
  const PLACES = ['いちごの台', 'うみべの台', 'もりの台', 'ゆきの台', 'おまつりの台', 'おかしの台', 'おばけの台', 'うちゅうの台'].map((n, i) => ({ n, id: ['ichigo', 'umi', 'mori', 'yuki', 'matsuri', 'okashi', 'obake', 'uchu'][i] }));
  const F = {
    dan: { n: 'だん', at: 5, d: '台のおくが、高くなっています。つめを入れる高さが、場所でちがいます。' },
    belt: { n: 'うごくゆか', at: 9, d: 'ゆかが、ときどき左右に動きます。動きを見て、つめを下ろしましょう。' },
    hashi: { n: 'はしわたし', at: 11, d: '2本のぼうの上に、大きな箱がのっています。はしを持ち上げたり、ずらしたりして、下へ落としましょう。' },
    koori: { n: 'こおりの台', at: 14, d: '景品もゆかも、つるつるすべります。' },
    see: { n: 'シーソー', at: 17, d: '景品がのると、板がかたむきます。つめで、はしを押すこともできます。' },
    yoru: { n: 'まっくら', at: 20, d: 'クレーンのまわりだけが、明るく見えます。' },
    futa: { n: 'うごくふた', at: 23, d: 'とり出し口のふたが、開いたり閉まったりします。ふたの上に落としても、開けば入ります。' },
    zen: { n: 'ぜんまいカー', at: 26, d: '車が走りまわって、景品を押します。車をつかんで、とり出すこともできます。' },
    ugoku: { n: 'うごくたな', at: 30, d: '景品をのせたたなが、左右に動きます。両はしで、少しのあいだ止まります。' },
    kaze: { n: 'せんぷうき', at: 34, d: 'ときどき風がふいて、クレーンがゆれます。風がやむのを待つのも手です。' },
    baku: { n: 'ばくだん', at: 38, d: 'つめがさわると火がつき、3秒でばくはつして、まわりの景品をとばします。うまく使いましょう。' },
    ori: { n: 'おりとかぎ', at: 42, d: 'おりの中の景品は、かぎをとり出すまでつかめません。' },
    bane: { n: 'ばねのゆか', at: 46, d: 'とり出し口の手前のゆかが、ばねになっています。落とすと、大きくはねます。' }
  };
  const CLASH = [['dan', 'see'], ['dan', 'ori'], ['see', 'ori'], ['belt', 'see'], ['belt', 'koori'], ['ugoku', 'dan'], ['ugoku', 'see'], ['ugoku', 'ori'], ['zen', 'see'], ['zen', 'dan'], ['zen', 'ori'], ['belt', 'zen'], ['bane', 'belt']];
  const BOON = {
    chikara: { n: 'つかむ力アップ', d: 'つめの力が、2わり強くなります。', max: 5 }, naga: { n: 'ながもち', d: '運んでいる間、つかむ力が弱くなりにくくなります。', max: 4 }, yure: { n: 'ゆれ止め', d: 'クレーンのゆれが、3わり小さくなります。', max: 3 }, kaisu: { n: 'もう2回', d: 'のこり回数が、2回ふえます。', max: 99 }, ten: { n: '店員さんの応えん', d: '店員さんを、あと2回よべます。', max: 99 }, suberi: { n: 'すべりどめ', d: '景品が、すべりにくくなります。', max: 3 }, karui: { n: '軽い景品', d: '景品が、1わり軽くなります。', max: 4 }, hiro: { n: 'ひろい出口', d: 'とり出し口が、少し広くなります。', max: 3 }, ue: { n: 'ならべかえ', d: 'おだいの景品が、いつも山の上のほうに置かれます。', max: 1 }, kin: { n: 'おうかんの台', d: '回数がふえる「金のおうかん」が、出やすくなります。', max: 2 }
  };
  function rng(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const placeOf = (n) => Math.floor((n - 1) / 10) % PLACES.length, NEW = {}; for (const k in F) NEW[F[k].at] = k;
  const clash = (a, k) => a.some((q) => q === k || CLASH.some((c) => c.includes(q) && c.includes(k)));
  const TUNE = { play: 1, grip: 1, hug: 0.65, clo: 2 };
  // ステージの中身（番号から自動で決まる）
  function spec(n, o) {
    o = o || {}; const R = rng(n * 97 + (o.seed || 0) * 13 + 5), pick = (a) => a[Math.floor(R() * a.length)], lv = n, f = [];
    if (NEW[n] && !o.run) f.push(NEW[n]); else { const c = Object.keys(F).filter((k) => F[k].at < n), m = lv < 9 ? (R() < 0.5 ? 1 : 0) : lv < 30 ? (R() < 0.75 ? 1 : 0) + (R() < 0.3 ? 1 : 0) : 1 + (R() < 0.55 ? 1 : 0) + (lv > 60 && R() < 0.4 ? 1 : 0); for (let i = 0; i < m * 3 && f.length < m && c.length; i++) { const k = pick(c); if (!clash(f, k) && !(k === 'hashi' && f.length) && !(f.includes('hashi'))) f.push(k); } }
    const S = { n, place: o.place !== undefined ? o.place : placeOf(n), f, side: n > 6 && R() < 0.42 ? 'L' : 'R', cw: 100 - Math.min(18, lv * 0.3), dh: 56 + Math.min(56, lv * 1.1), need: [], stock: [] };
    const pool = KINDS.filter((k) => K[k].at <= lv), fresh = pool.filter((k) => K[k].at > lv - 9), pk = () => (R() < 0.5 && fresh.length ? pick(fresh) : pick(pool)), add = (k, c, big) => { for (let i = 0; i < c; i++) S.stock.push({ k, z: big ? 1.5 : 1 }); };
    if (f.includes('hashi')) { S.side = 'C'; const c = lv < 20 ? 1 : lv < 60 ? 2 : 3; S.need.push({ k: 'obako', n: c, got: 0 }); add('obako', c); for (let i = 0; i < 1 + (lv > 30 ? 1 : 0); i++) add(pick(pool.filter((k) => K[k].g === 'nui')), 1); if (lv > 24) { const k = S.stock[c].k; S.need.push({ k, n: 1, got: 0 }); } }
    else {
      const now = KINDS.find((k) => K[k].at === n), total = lv < 3 ? 2 : lv < 8 ? 3 : Math.min(6, 3 + Math.floor(R() * 2) + (lv > 25 ? 1 : 0) + (lv > 70 && R() < 0.5 ? 1 : 0)) - (f.length && NEW[n] === f[0] && lv > 12 && !o.run || f.length > 2 ? 1 : 0), types = lv < 4 ? 1 : Math.min(total, 1 + (R() < 0.75 ? 1 : 0) + (lv > 16 && R() < 0.6 ? 1 : 0)); let left = total;
      if (lv === 1 || (lv > 3 && !now && R() < 0.14)) { const c = lv === 1 ? 2 : total + 1; S.need.push({ k: 'any', n: c, got: 0 }); left = 0; }
      for (let i = 0; i < types && left > 0; i++) { let k = i === 0 && now ? now : pk(); for (let t = 0; t < 9 && S.need.some((q) => q.k === k); t++) k = pk(); const c = i === types - 1 ? Math.min(left, (RATE[k] || 1) < 0.41 ? 2 : 3) : 1 + Math.floor(R() * Math.max(1, left - (types - 1 - i))), big = lv > 8 && !i && R() < 0.24 && K[k].g === 'nui' && K[k].m < 1.3; const q = { k, n: big ? 1 : cl(c, 1, 3), got: 0 }; if (big) q.big = 1; S.need.push(q); left -= q.n; add(k, q.n + (big ? 0 : 1), big); }
      const tot = 8 + Math.min(5, Math.floor(lv / 7)) - (f.includes('ugoku') || f.includes('see') ? 2 : 0); while (S.stock.length < tot) add(pick(pool), 1);
    }
    if (f.includes('zen')) add('zen', 1); if (f.includes('baku')) add('baku', 1 + (lv > 60 ? 1 : 0)); if (f.includes('ori')) add('kagi', 1); if (lv >= 7 && (R() < (o.kin || 0) * 0.3 + 0.16 || n === 7)) add('okan', 1);
    const w = S.need.reduce((a, q) => a + q.n / (q.k === 'any' ? 0.62 : q.big ? 0.32 : RATE[q.k] || 0.48), 0); S.plays = Math.max(4, Math.round(w * TUNE.play * 1.12 + 1 + (f.includes('ori') ? 2 : 0) + (f.includes('dan') || f.includes('ugoku') ? 1 : 0) + (lv > 24 ? 1 : 0) + f.filter((k) => k !== 'hashi' && k !== 'yoru').length * (lv > 24 ? 1 : 0.6) + 3.2 * Math.exp(-lv / 9))); S.hard = 1 - 0.16 * (1 - Math.exp(-lv / 45)); return S;
  }
  const RATE = { hiyoko: 0.38, kame: 0.36, tako: 0.4, hoshi: 0.4, hari: 0.31, buta: 0.44, kuma: 0.46, zou: 0.42, kujira: 0.31, kan: 0.42, hako: 0.5, uki: 0.6, caps: 0.6, obako: 0.34, hitsuji: 0.38, taru: 0.42, robo: 0.42 };   // だいたいのつかみやすさ（回数を決めるのに使う）
  const big = (b) => b.z > 1.2;
  // ---------- 台をつくる ----------
  const st = (W, s, o) => { const b = P.body({ s, fr: 0.75, ...o }); W.bs.push(b); return b; };
  function newGame(o) {
    const S = o.S || spec(o.n, o), G = { S, n: S.n, run: o.run || null, H: cl(o.H || 560, 430, 620), W: P.world(), t: 0, acc: 0, phase: 'move', tp: 0, cx: 180, cv: 0, tx: 180, th: 0, thv: 0, len: REST, hold: 0, load: 0, plays: S.plays + (o.extra || 0), need: S.need.map((q) => ({ ...q })), got: [], ten: o.ten === undefined ? 1 : o.ten, boon: o.boon || {}, crane: CR[o.crane] ? o.crane : 'futsu', ev: [], over: null, used: 0, wind: 0, lit: [], open: false, calm: 0, rest: false };
    G.rail = -(G.H - 26); layout(G); rig(G); if (!o.bare) stock(G); G.tx = G.cx = 180; return G;
  }
  function layout(G) {
    const S = G.S, W = G.W, f = S.f, L = S.side === 'L', m = (x) => (L ? VW - x : x), hl = (x0, x1, y, r, o) => st(W, [[m(x0), y, m(x1), y, r]], o), cw = S.cw + (G.boon.hiro || 0) * 9, fx = VW - PIL - cw - 10; G.cw = cw; G.fx = fx; G.m = m; const ice = f.includes('koori'); G.ice = ice ? 0.3 : 1;
    st(W, [[PIL - 20, -900, PIL - 20, 200, 20]], { fr: 0.3, side: 1 }); st(W, [[VW - PIL + 20, -900, VW - PIL + 20, 200, 20]], { fr: 0.3, side: 1 });   // 左右のかべ。つめは、柱のうしろを通れる
    if (S.side === 'N') { st(W, [[-20, 20, VW + 20, 20, 20]]); return; }
    if (S.side === 'C') { G.bars = [112, 248]; for (const x of G.bars) st(W, [o1(x, -78, 6)], { fr: 0.7 }); return; }
    const bane = f.includes('bane'); G.floor = hl(-20, bane ? fx - 74 : fx - 12, 20, 20); if (bane) { st(W, [[m(fx - 66), 18, m(fx - 12), 18, 20]], { re: 0.93, fr: 0.5 }); }
    st(W, [[m(fx + 5), -S.dh + 5, m(fx + 5), 120, 5]], { fr: 0.35 });
    if (f.includes('dan')) st(W, [[m(-20), -62, m(104), -62, 18], [m(104), -62, m(104), 10, 18]]);
    if (f.includes('see')) { G.see = st(W, [[-74, 0, 74, 0, 6]], { x: m(118), y: -44, ii: 1 / 9000 }); st(W, [[m(118), -30, m(118), 0, 5]]); }
    if (f.includes('ugoku')) G.tana = st(W, [[-42, 0, 42, 0, 6]], { x: m(95), y: -128, moved: true });
    if (f.includes('futa')) G.futa = st(W, [[-cw / 2, 0, cw / 2, 0, 4]], { x: m(VW - PIL - cw / 2), y: -S.dh - 1, moved: true, fr: 0.4 });
    if (f.includes('ori') && !G.open) G.ori = st(W, [[m(-10), -124, m(122), -124, 5], [m(122), -124, m(122), 0, 5]]);
  }
  function put(G, k, x, y, a, z) { const c = K[k], zz = z || 1, s = zz * (k === 'obako' ? 1 : SZ), q = c.q, kr = 1 - 0.1 * (G.boon.karui || 0), M = c.m * (zz > 1 ? zz * 1.25 : 1) * (c.sp ? 1 : kr), b = P.body({ s: c.s.map((p) => [(p[0] - q.cx) * s, (p[1] - q.cy) * s, (p[2] - q.cx) * s, (p[3] - q.cy) * s, p[4] * s]), x, y, a: a || 0, im: 1 / M, ii: 1 / (q.I * M * s * s), fr: (c.fr || 0.75) * (1 + 0.2 * (G.boon.suberi || 0)), re: c.re || 0, rd: (c.rd || 2.2) * (c.com ? 0.5 : 1), k, z: zz, m: M, tc: -9, dir: 1 }); G.W.bs.push(b); return b; }
  const things = (G) => G.W.bs.filter((b) => b.k);
  function stock(G) {
    const S = G.S, R = Math.random, W = G.W, list = S.stock.slice();
    if (S.side === 'C') { let y = -84; for (const q of list) { if (q.k === 'obako') { y -= 24; put(G, 'obako', 180 + (R() - 0.5) * 14, y, 0); y -= 23; } else { y -= 30; put(G, q.k, 150 + R() * 60, y, 0); y -= 24; } } for (let i = 0; i < 260; i++) P.step(W, H); W.old.clear(); return; }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } if (G.boon.ue) list.sort((a, b) => wants(S.need, a) - wants(S.need, b));
    const wall = st(W, [[G.m(G.fx + 4), -900, G.m(G.fx + 4), -S.dh, 5]], { fr: 0.1 }), cage = G.ori, W0 = cage ? 128 : PIL; let inside = [];
    if (cage) { const c = list.filter((q) => wants(S.need, q)); inside = c.slice(0, Math.min(3, Math.max(1, Math.ceil(c.length / 2)))); inside.forEach((q, i) => { list.splice(list.indexOf(q), 1); put(G, q.k, G.m(36 + i * 36), -32 - (i % 2) * 8, 0, q.z); }); const i = list.findIndex((q) => q.k === 'kagi'); list.push(list.splice(i, 1)[0]); }
    const sw = G.fx - W0, cols = Math.max(2, Math.floor(sw / 54)); let hi = new Array(cols).fill(G.S.f.includes('dan') ? -150 : -40);
    if (G.tana) { for (let i = 0; i < 2 && list.length; i++) { const q = list.pop(); put(G, q.k, G.tana.x - 20 + i * 42, -128 - 34 - i * 30, 0, q.z); } hi = hi.map(() => -30); }
    list.forEach((q, i) => { const c = i % cols, w = sw / cols; let x = W0 + w * (c + 0.5) + (R() - 0.5) * 12; if (G.tana) x = cl(x, 28, sw - 28); hi[c] -= q.z > 1 ? 40 : 24; const under = G.tana && Math.abs(G.m(x) - G.tana.x) < 74; put(G, q.k, G.m(cl(x, W0 + 26, G.fx - 26)), under && hi[c] < -70 ? hi[c] - 190 : hi[c], (R() - 0.5) * 1.2, q.z); hi[c] -= q.z > 1 ? 40 : 30; });
    for (let i = 0; i < 420; i++) { P.step(W, H); if (G.see) tip(G, H); for (const b of W.bs) if (b.im) { b.vx *= 0.99; b.vy = Math.min(b.vy, 420); } }
    W.bs.splice(W.bs.indexOf(wall), 1);   // しきりを外したら落ちた物は、山の上にのせ直す（始めたとたんに落ちないように）
    for (let t = 0; t < 6; t++) { let n = 0; for (let i = 0; i < 200; i++) { P.step(W, H); if (G.see) tip(G, H); for (const b of W.bs) if (b.im && G.m(b.x) > G.fx - 6) { const x = W0 + 30 + R() * (sw - 90); b.x = G.m(x); b.y = Math.min(-150, ...things(G).filter((q) => q !== b && Math.abs(q.x - b.x) < 60).map((q) => q.y - 60)); b.vx = b.vy = b.w = 0; n++; } } if (!n) break; }
    W.old.clear(); for (const b of W.bs) if (b.im) { b.vx = b.vy = b.w = 0; }
  }
  const tip = (G, h) => { const b = G.see; b.w += (-b.a * 5 - b.w * 0.8) * h; const l = 0.3; if (b.a > l) { b.a = l; if (b.w > 0) b.w = 0; } if (b.a < -l) { b.a = -l; if (b.w < 0) b.w = 0; } };
  const match = (q, b) => q.k === 'any' || (q.k === b.k && (!q.big || b.z > 1.2)), wants = (need, b) => (!K[b.k].sp || b.k === 'obako') && need.some((q) => q.got < q.n && match(q, b)) ? 1 : 0;
  // ---------- クレーン ----------
  function rig(G) {
    const W = G.W, c = CR[G.crane], z = c.z; for (const b of [G.head, G.R, G.L]) if (b) W.bs.splice(W.bs.indexOf(b), 1); W.ms = []; W.js = []; G.R = G.L = null; const x = G.cx, y = G.rail + G.len; G.head = st(W, c.one ? [[-10, 6, 10, 6, 8]] : [o1(0, 0, 12 * z)], { x, y, moved: true, arm: 1, grp: 1, fr: 0.6 });
    if (!c.one) { const th = G.crane === 'hoso' ? 3 : 4.4, pts = G.crane === 'hoso' ? [[0, 0], [25, 17], [31, 48], [17, 72], [-3, 80]] : [[0, 0], [29, 15], [37, 44], [20, 66], [-3, 72]], sh = (d) => pts.slice(1).map((p, i) => [pts[i][0] * d * z, pts[i][1] * z, p[0] * d * z, p[1] * z, th * (i > 1 ? 0.85 : 1)]), mk = (d) => { const b = st(W, sh(d), { x: x + d * 7 * z, y: y + 7 * z, ii: 1 / (1500 * z * z), moved: true, arm: 1, grp: 1, fr: 0.3, a: -d * 0.55, d }); b.im = 0; const m = { b, h: G.head, T: 0, wt: 0, j: 0 }; W.ms.push(m); b.mo = m; return b; }; G.R = mk(1); G.L = mk(-1); }
    G.reach = (c.one ? 16 : (G.crane === 'hoso' ? 90 : 82)) * z; G.wide = 0.6;
  }
  const swing = (G) => CR[G.crane].sw * Math.pow(0.7, G.boon.yure || 0);
  const power = (G) => { const t = Math.max(0, G.hold - 1.2), b = G.boon; return Math.max(0.3, 1 - t * 0.085 / (1 + 0.45 * (b.naga || 0))) * (1 + 0.2 * (b.chikara || 0)) * G.S.hard; };
  const canMove = (G) => !G.over && (G.phase === 'move' || G.phase === 'carry');
  function setCrane(G, k) { if (G.phase !== 'move' || G.over || !CR[k]) return false; G.crane = k; rig(G); return true; }
  function move(G, x) { G.tx = cl(x, 30, VW - 30); G.rest = false; }
  function drop(G) { if (G.phase !== 'move' || G.over || G.plays < 1) return false; G.plays--; G.used++; go(G, 'down'); G.hold = 0; G.cnt = G.got.length; G.ev.push({ t: 'down' }); return true; }
  const go = (G, p) => { G.phase = p; G.tp = 0; G.rest = false; if (p === 'close') { const x = G.head.x, z = CR[G.crane].z; for (const b of things(G)) b.ig = Math.abs(b.x - x) > 27 * z * Math.min(1.3, b.z) && !(b.k === 'obako'); } else if (p !== 'up') for (const b of things(G)) b.ig = false; };   // 閉じるとき、かごの外の景品は、つめがすりぬける（本物のつめは、手前と奥から入るので）
  function stop(G) { if (G.phase !== 'down') return false; go(G, 'close'); G.ev.push({ t: 'close' }); return true; }
  function release(G) { if (G.phase !== 'carry') return false; go(G, 'open'); G.W.js = []; G.ev.push({ t: 'open' }); return true; }
  const held = (G) => things(G).filter((b) => G.W.js.some((j) => j.b === b) || G.t - b.tc < 0.12 && b.y < G.head.y + 130);
  // 店員さん：おだいの景品を1つ、とり出し口の近くへ置き直す
  function clerk(G) { if (G.ten < 1 || G.phase !== 'move' || G.over) return null; const a = things(G).filter((b) => wants(G.need, b) && !(G.ori && inOri(G, b))); if (!a.length || G.S.side === 'C') return null; const far = (b) => Math.abs(G.m(b.x) - G.fx), b = a.sort((p, q) => far(q) - far(p) + (p.y - q.y) * -1.5)[0]; G.ten--; b.x = G.m(G.fx - 34 * b.z); b.y = Math.min(-170, ...things(G).filter((q) => q !== b && Math.abs(q.x - b.x) < 60).map((q) => q.y0 - 40)); b.a = 0; b.vx = b.vy = b.w = 0; G.rest = false; G.calm = 0; return b; }
  const inOri = (G, b) => G.ori && G.m(b.x) < 122;
  function joint(G, b, x, y) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, g = K[b.k].g, f = G.crane === 'jisha' ? 4.2 : { hako: 3.4, maru: 2.7, kin: 3.3, nui: 1.35 }[g]; G.W.js.push({ b, h: G.head, hx: x - G.head.x, hy: y - G.head.y, lx: dx * c + dy * s, ly: -dx * s + dy * c, jx: 0, jy: 0, f: f * GR, max: f * GR }); b.tc = G.t; G.ev.push({ t: 'stick', b }); }
  // ---------- 1歩 ----------
  function sub(G, h) {
    const W = G.W, c = CR[G.crane], S = G.S, f = S.f; G.t += h; G.tp += h; const mv = canMove(G), vm = 250, want = mv ? cl((G.tx - G.cx) * 7, -vm, vm) : 0, v0 = G.cv; G.cv += cl(want - G.cv, -1150 * h, 1150 * h); G.cx += G.cv * h; const acc = (G.cv - v0) / h;
    if (f.includes('kaze')) { const u = G.t % 9; G.wind = u > 5.2 ? Math.sin((u - 5.2) / 3.8 * Math.PI) * (S.side === 'L' ? 1 : -1) : 0; }
    const Lf = 74 + G.len * 0.4; G.thv += (-(GR * 0.6 / Lf) * Math.sin(G.th) - acc * 0.34 * swing(G) / Lf + G.wind * 620 * Math.min(1, swing(G)) / Lf - 1.25 * G.thv) * h; G.th = cl(G.th + G.thv * h, -0.6, 0.6);
    const one = c.one, ph = G.phase, press = G.load < -1500, bottom = -G.rail - G.reach;
    if (ph === 'down') { G.len += 185 * cl(1 + G.load / 2600, 0.22, 1) * h; G.pr = Math.max(0, (G.tp < 0.05 ? 0 : G.pr || 0) + (press ? h : -h * 0.7)); if (G.len >= bottom || G.pr > 0.3) { G.len = Math.min(G.len, bottom); stop(G); } }
    else if (ph === 'close') { if (G.load < -3600) G.len -= 100 * h; else if (G.load > -500 && G.len < bottom && !one) G.len += 55 * h; if (G.tp > (one ? 0.3 : 0.85)) go(G, 'up'); }
    else if (ph === 'up') { const u = G.len - REST; G.len -= Math.min(150, 60 + G.tp * 200, 30 + u * 5) * h; if (G.len <= REST + 0.5) { G.len = REST; if (held(G).length) go(G, 'carry'); else { go(G, 'open'); G.ev.push({ t: 'empty' }); } } }
    else if (ph === 'carry') { G.hold += h; if (G.tp > 0.3 && !held(G).length) { go(G, 'open'); G.W.js = []; G.ev.push({ t: 'lost' }); } }
    else if (ph === 'open') { if (G.tp > 0.7) go(G, 'move'); }
    const hd = G.head, tx = G.cx + Math.sin(G.th) * (30 + 0.35 * G.len), ty = G.rail + G.len, ta = -G.th * 0.75; hd.vx = (tx - hd.x) / h; hd.vy = (ty - hd.y) / h; hd.w = (ta - hd.a) / h;
    if (!one) { const z = c.z, cs = Math.cos(ta), sn = Math.sin(ta), shut = ph === 'close' || ph === 'up' || ph === 'carry'; for (const b of [G.R, G.L]) { const px = tx + b.d * 7 * z * cs - 7 * z * sn, py = ty + b.d * 7 * z * sn + 7 * z * cs, rel = (b.a - hd.a) * b.d, m = b.mo; b.vx = (px - b.x) / h; b.vy = (py - b.y) / h; b.fr = ph === 'up' || ph === 'carry' ? 1.1 : 0.2; m.T = shut ? 33000 * TUNE.grip * c.T * z * (ph === 'close' ? TUNE.clo : power(G)) : ph === 'down' ? 5000 : 50000; const goal = shut ? 0 : -G.wide; m.wt = b.d * cl((goal - rel) * 18, -3.4, 3.4); } }
    else { const p = power(G); for (const j of W.js) j.max = j.f * p; if (G.crane === 'jisha' && (ph === 'down' || ph === 'close')) for (const b of W.bs) if (b.k && K[b.k].g === 'kin') { const dx = hd.x - b.x, dy = hd.y + 12 - b.y, d = Math.hypot(dx, dy); if (d < 120 && d > 1) { const q = 2600 * (1 - d / 120); b.vx += dx / d * q * h; b.vy += dy / d * q * h; G.rest = false; } } }
    // しかけ
    if (G.tana) { const q = cl(-Math.cos(G.t * 0.5) * 1.7, -1, 1), u = Math.sin(q * Math.PI / 2); G.tana.vx = cl((G.m(95 + 44 * (1 + u)) - G.tana.x) / h, -90, 90); }
    if (G.futa) { const u = G.t % 7, o = cl(u < 3.5 ? u / 0.6 : (3.5 + 0.6 - u) / 0.6, 0, 1), x = G.m(VW - PIL - G.cw / 2 + o * (G.cw - 4)); G.futa.vx = (x - G.futa.x) / h; G.futa.hid = o; }
    if (f.includes('belt')) { const u = G.t % 12, v = u > 3 && u < 5.4 ? 26 : u > 9 && u < 11.4 ? -26 : 0; if (v && !G.floor.vx) { G.rest = false; G.calm = 0; } G.floor.vx = v * (S.side === 'L' ? -1 : 1); }
    let hot = false; if (G.rest) { for (const a of W.bs) if (a.moved) { for (const b of W.bs) if (b.im && P.lap(a, b, 5)) { hot = true; break; } } if (hot) G.rest = false; }
    if (G.rest) { for (const b of W.bs) if (b.moved) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; } for (const m of W.ms) m.b.w = m.wt + hd.w; G.load = 0; W.cs = []; }
    else {
      for (const b of W.bs) if (b.k === 'zen' && G.t - b.tc > 0.2) { if (Math.abs(Math.sin(b.a)) < 0.5 && Math.cos(b.a) > 0) { b.vx += cl(b.dir * 46 - b.vx, -260 * h, 260 * h); b.tb = Math.abs(b.vx) < 9 ? (b.tb || 0) + h : 0; if (b.tb > 0.5) { b.dir *= -1; b.tb = 0; } } else if (Math.abs(b.w) < 0.4 && Math.abs(b.vy) < 8) { b.tb = (b.tb || 0) + h; if (b.tb > 1.2) { b.w += Math.sin(b.a) > 0 ? -5 : 5; b.vy -= 120; b.tb = 0; } } }
      if (G.wind) for (const b of W.bs) if (b.im && b.m < 0.75) b.vx += G.wind * 60 * h;
      P.step(W, h, G.ice); if (G.see) tip(G, h);
    }
    if (!one) for (const b of [G.R, G.L]) { const r = (b.a - hd.a) * b.d; if (r > 0.03) { b.a = hd.a + b.d * 0.03; b.w = hd.w; } else if (r < -G.wide - 0.25) { b.a = hd.a - b.d * (G.wide + 0.25); b.w = hd.w; } }
    // つめにかかる力（マイナスは、下から押されている）
    const hug = new Map(); let ld = 0; for (const k of W.cs) { const a = k.A.arm ? k.A : k.B.arm ? k.B : null; if (!a || !k.jn) continue; const o = a === k.A ? k.B : k.A, fy = (k.ny * k.jn + k.nx * k.jt) * (a === k.A ? 1 : -1); ld += fy / h; if (o.k) { if (a.d) hug.set(o, (hug.get(o) || 0) | (a.d > 0 ? 1 : 2)); if (G.t - o.tc > 0.6) G.ev.push({ t: 'touch', b: o }); o.tc = G.t; if (o.k === 'baku' && !o.fuse && k.jn > 2) { o.fuse = 3; G.ev.push({ t: 'fuse', b: o }); } if (one && ph === 'down' && o.im && W.js.length < (G.crane === 'jisha' ? 2 : 1) && (G.crane !== 'jisha' || K[o.k].g === 'kin') && !W.js.some((j) => j.b === o)) { joint(G, o, k.x, k.y); } } } G.load += (ld - G.load) * 0.22;
    if (ph === 'close' || ph === 'up' || ph === 'carry') for (const [b, q] of hug) if (q === 3 && b.im) { const p = power(G), k = TUNE.hug * Math.min(1, p) * Math.min(1, 1.5 * c.T / b.m); b.vy -= GR * k * h; const d = Math.min(1, 7 * p * h); b.vx += (hd.vx - b.vx) * d; b.w += (hd.w - b.w) * d; if (ph !== 'close') b.vx += (hd.x - b.x) * 9 * p * h; }   // 両方のつめではさんだ景品は、少しだけ支える（軽くふれただけでこぼれないように）
    if (one && ph === 'down' && W.js.length && G.tp > 0.05) stop(G); if (one && G.crane === 'jisha' && ph === 'close') for (const b of W.bs) if (b.k && K[b.k].g === 'kin' && W.js.length < 2 && !W.js.some((j) => j.b === b) && P.lap(b, hd, 1)) joint(G, b, cl(hd.x, b.x0, b.x1), hd.y + 14);
    for (const j of W.js.slice()) if (Math.hypot(j.ex || 0, j.ey || 0) > 13) { W.js.splice(W.js.indexOf(j), 1); G.ev.push({ t: 'slip', b: j.b }); }
    // ばくだん・とり出し口
    let sp = 0; for (const b of W.bs.slice()) {
      if (!b.im) continue; if (b.fuse > 0) { b.fuse -= h; if (b.fuse <= 0) { boom(G, b); continue; } } if (b.y0 > 46) { take(G, b); continue; } const v = Math.hypot(b.vx, b.vy) + Math.abs(b.w) * 14; if (v > sp) sp = v;
    }
    G.calm = sp < 7 ? G.calm + h : 0; if (G.calm > 0.5 && !G.rest && ph !== 'down' && ph !== 'close' && !things(G).some((b) => b.k === 'zen' || b.fuse > 0 || G.t - b.tc < 0.3) && !(G.floor && G.floor.vx) && !G.tana) { G.rest = true; for (const b of W.bs) if (b.im) b.vx = b.vy = b.w = 0; W.cs = []; W.old.clear(); }
    if (!G.over && G.phase === 'move' && G.tp > 0 && G.plays < 1 && (G.calm > 0.4 || G.tp > (G.futa ? 7.5 : 4))) { G.over = 'lose'; G.ev.push({ t: 'lose' }); }
  }
  function boom(G, b) { const W = G.W; W.bs.splice(W.bs.indexOf(b), 1); W.js = W.js.filter((j) => j.b !== b); W.old.clear(); for (const o of W.bs) if (o.im) { const dx = o.x - b.x, dy = o.y - b.y - 14, d = Math.hypot(dx, dy) || 1; if (d < 170) { const q = 620 * (1 - d / 190) / Math.sqrt(o.m); o.vx += dx / d * q; o.vy += dy / d * q - 90; o.w += (Math.random() - 0.5) * 8; } } G.calm = 0; G.ev.push({ t: 'boom', x: b.x, y: b.y }); }
  function take(G, b) {
    const W = G.W; W.bs.splice(W.bs.indexOf(b), 1); W.js = W.js.filter((j) => j.b !== b); W.old.clear(); G.got.push({ k: b.k, z: b.z }); const e = { t: 'got', b, k: b.k, x: b.x }; const q = !K[b.k].sp || b.k === 'obako' ? G.need.find((a) => a.got < a.n && a.k !== 'any' && match(a, b)) || G.need.find((a) => a.got < a.n && match(a, b)) : null; if (q) { q.got++; e.need = q; }
    if (b.k === 'caps') { const a = KINDS.filter((k) => k !== 'caps' && K[k].at <= Math.max(12, G.n + 6)); e.in = a[Math.floor(Math.random() * a.length)]; G.got.push({ k: e.in, z: 1 }); const r = G.need.find((c) => c.got < c.n && c.k === e.in && !c.big); if (r) { r.got++; e.need = r; } }
    if (b.k === 'okan') { G.plays++; } if (b.k === 'kagi' && G.ori) { W.bs.splice(W.bs.indexOf(G.ori), 1); G.ori = null; G.open = true; G.rest = false; G.calm = 0; e.key = 1; } G.ev.push(e);
    if (!G.over && G.need.every((a) => a.got >= a.n)) { G.over = 'win'; G.ev.push({ t: 'win' }); }
  }
  function step(G, dt) { G.acc += Math.min(dt, 0.06); while (G.acc >= H) { G.acc -= H; sub(G, H); } const e = G.ev; G.ev = []; return e; }
  // ---------- かざりべや：とった景品を、指でつまんで遊ぶ ----------
  function room(list, H2, place) { const G = newGame({ S: { n: 1, place, f: [], side: 'N', cw: 0, dh: 0, need: [], stock: [], plays: 0, hard: 1 }, H: H2, bare: 1 }); for (const b of [G.head, G.R, G.L]) G.W.bs.splice(G.W.bs.indexOf(b), 1); G.W.ms = []; list.forEach((q, i) => put(G, q[0], 44 + (i % 6) * 54, -40 - Math.floor(i / 6) * 62, (Math.random() - 0.5), q[1])); return G; }
  function pinch(G, b, x, y) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, j = { b, h: { x, y, vx: 0, vy: 0 }, lx: dx * c + dy * s, ly: -dx * s + dy * c, jx: 0, jy: 0, max: 9000 * b.m }; G.W.js = [j]; G.rest = false; G.calm = 0; return j; }
  function roomStep(G, dt) { G.acc += Math.min(dt, 0.06); while (G.acc >= H) { G.acc -= H; if (G.rest && !G.W.js.length) continue; P.step(G.W, H); let sp = 0; for (const b of G.W.bs) if (b.im) { const v = Math.hypot(b.vx, b.vy), m = 900; if (v > m) { b.vx *= m / v; b.vy *= m / v; } sp = Math.max(sp, v + Math.abs(b.w) * 14); if (b.x < 0 || b.x > VW || b.y > 30) { b.x = cl(b.x, 40, VW - 40); b.y = -200; b.vx = b.vy = 0; } } G.calm = sp < 7 ? G.calm + H : 0; if (G.calm > 0.5) G.rest = true; } }
  const starsOf = (G) => { const t = G.S.plays; return G.plays >= Math.max(1, Math.round(t * 0.3)) ? 3 : G.plays >= 1 ? 2 : 1; };
  // ---------- どこまでも：おだいをこなすたびに、回数が足されて、強化を1つえらぶ ----------
  const newRun = () => ({ lv: 1, plays: 4, ten: 1, boon: {}, prizes: 0, base: Math.floor(Math.random() * 1e6) });
  function runGame(r, H2, crane) { const n = Math.round(6 + r.lv * 3.4), S = spec(n, { run: 1, seed: r.base + r.lv, place: (r.base + Math.floor((r.lv - 1) / 2)) % 8, kin: r.boon.kin || 0 }); const give = Math.max(2, Math.round(S.plays * Math.max(0.42, 0.86 - r.lv * 0.035))); S.plays = r.plays + give; S.give = give; return newGame({ S, H: H2, run: r, boon: r.boon, ten: r.ten, crane }); }
  function offers(r) { const c = Object.keys(BOON).filter((k) => (r.boon[k] || 0) < BOON[k].max), o = []; while (o.length < 3 && c.length) o.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]); return o; }
  function nextRun(G, k) { const r = G.run, b = { ...r.boon }; b[k] = (b[k] || 0) + 1; return { ...r, lv: r.lv + 1, plays: Math.min(12, G.plays) + (k === 'kaisu' ? 2 : 0), ten: Math.min(5, G.ten + (k === 'ten' ? 2 : 0)), boon: b, prizes: r.prizes + G.got.length }; }
  // ---------- 途中の保存（クレーンが止まっているとき） ----------
  const r1 = (v) => Math.round(v * 100) / 100;
  const pack = (G) => ({ v: 1, S: { ...G.S, stock: undefined }, run: G.run, plays: G.plays, used: G.used, need: G.need, got: G.got.slice(-60), ten: G.ten, boon: G.boon, crane: G.crane, open: G.open, cx: r1(G.cx), bs: things(G).map((b) => [b.k, r1(b.x), r1(b.y), r1(b.a), b.z]) });
  const valid = (d) => { try { return !!(d && d.v === 1 && d.S && d.S.n > 0 && Array.isArray(d.S.f) && d.S.f.every((k) => F[k]) && Array.isArray(d.need) && d.need.length && d.need.every((q) => q.k === 'any' || K[q.k]) && Array.isArray(d.bs) && d.bs.every((b) => K[b[0]] && isFinite(b[1] + b[2] + b[3])) && CR[d.crane] && d.plays >= 0); } catch (e) { return false; } };
  function unpack(d, H2) { const G = newGame({ S: { ...d.S, stock: [] }, H: H2, run: d.run, boon: d.boon || {}, ten: d.ten, crane: d.crane, bare: 1 }); G.plays = d.plays; G.used = d.used || 0; G.need = d.need.map((q) => ({ ...q })); G.got = d.got || []; if (d.open && G.ori) { G.W.bs.splice(G.W.bs.indexOf(G.ori), 1); G.ori = null; G.open = true; } for (const b of d.bs) put(G, b[0], b[1], b[2], b[3], b[4]); G.tx = G.cx = d.cx || 180; return G; }
  const api = { VW, PIL, SZ, chute: (G) => (G.S.side === 'C' ? 180 : G.m(VW - PIL - G.cw / 2)), K, KINDS, G4, CR, F, PLACES, BOON, TUNE, NEW, spec, placeOf, newGame, step, sub, move, drop, stop, release, setCrane, clerk, held, things, wants, match, power, canMove, starsOf, newRun, runGame, offers, room, pinch, roomStep, nextRun, pack, unpack, valid, big, put, cl, inOri, H, REST, P };
  root.Crane = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
