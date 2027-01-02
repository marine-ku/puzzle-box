// もりもり砦：しくみ（道づくり・砦・合体・敵の波・戦い）。画面なしでも動く
// 広さは 横360 × たて（マス40 × 段の数）。敵は道のり s で動く
(function (root) {
  'use strict';
  const C = 40, COLS = 9, VW = 360, TAU = Math.PI * 2, hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const pickOf = (R, a) => a[Math.floor(R() * a.length)];

  // ---------- 砦 ----------
  // m=うち方：shot 1体に飛ぶ / multi 何体かに / pierce まっすぐ貫く / lob 地面に落ちる / chain 次々に伝わる / aura まわり全部 / rain あちこちに / roll 道を転がる / pull 引きもどす
  // g=1 は、空を飛ぶ敵に当たらない。burn・poi は1秒あたりのダメージ、slow は遅くなる割合
  const T = {
    ya: { n: '弓の砦', s: '弓', el: 'ya', cost: 50, at: 1, r: 100, cd: 0.7, dmg: 11, m: 'shot', d: '1体をすばやくねらいます。空の敵にも当たります。' },
    hi: { n: '火の砦', s: '火', el: 'hi', cost: 70, at: 2, r: 80, cd: 1, dmg: 8, m: 'shot', sp: 28, burn: 7, d: 'まとめて燃やします。火がついた敵は、少しずつ弱ります。' },
    ko: { n: '氷の砦', s: '氷', el: 'ko', cost: 60, at: 4, r: 84, cd: 1, dmg: 6, m: 'shot', sp: 28, slow: 0.4, d: '当たった敵の足をおそくします。' },
    iw: { n: '岩の砦', s: '岩', el: 'iw', cost: 80, at: 7, r: 112, cd: 2, dmg: 30, m: 'lob', sp: 40, g: 1, d: '大きな岩で、まとめてたたきます。空の敵には当たりません。' },
    ka: { n: '雷の砦', s: '雷', el: 'ka', cost: 90, at: 11, r: 90, cd: 1.2, dmg: 14, m: 'chain', k: 3, d: '近くの3体まで、次々に伝わります。' },
    do: { n: '毒の砦', s: '毒', el: 'do', cost: 70, at: 16, r: 88, cd: 1, dmg: 2, m: 'shot', poi: 8, d: '毒は重なるほど強くなります。かたい敵にもよく効きます。' },
    // 合体（ちがう砦どうし）
    hiko: { n: 'ゆげの砦', of: ['hi', 'ko'], el: 'hi', r: 80, cd: 0.5, dmg: 15, m: 'aura', slow: 0.25, d: '熱いゆげで、まわりの敵すべてを弱らせます。' },
    hiya: { n: '火矢の砦', of: ['ya', 'hi'], el: 'hi', r: 108, cd: 0.9, dmg: 17, m: 'multi', k: 3, burn: 8, d: '火の矢を、3体へいっしょに放ちます。' },
    yako: { n: 'つららの砦', of: ['ya', 'ko'], el: 'ko', r: 128, cd: 1.1, dmg: 30, m: 'pierce', slow: 0.35, d: 'つららが、まっすぐ貫いて進みます。' },
    yaiw: { n: '大弓の砦', of: ['ya', 'iw'], el: 'ya', r: 172, cd: 1.9, dmg: 105, m: 'shot', pen: 1, d: 'とても遠くまでとどく、強い一発です。かたさも貫きます。' },
    yaka: { n: '雷弓の砦', of: ['ya', 'ka'], el: 'ka', r: 106, cd: 0.32, dmg: 16, m: 'shot', stun: 0.1, d: '目にもとまらない速さで打ちます。ときどき、しびれさせます。' },
    yado: { n: '毒矢の砦', of: ['ya', 'do'], el: 'do', r: 130, cd: 0.55, dmg: 5, m: 'shot', poi: 12, d: '遠くから、毒をどんどん重ねます。大きな敵が得意です。' },
    hiiw: { n: '火山の砦', of: ['hi', 'iw'], el: 'hi', r: 118, cd: 2.2, dmg: 46, m: 'lob', sp: 44, g: 1, pool: 20, d: 'よう岩を落とします。地面がしばらく燃え続けます。' },
    hika: { n: '花火の砦', of: ['hi', 'ka'], el: 'hi', r: 126, cd: 1.5, dmg: 27, m: 'rain', k: 4, sp: 32, d: 'あちこちで、いっせいに花火がはじけます。' },
    hido: { n: 'ばくだんキノコ', of: ['hi', 'do'], el: 'do', r: 94, cd: 0.9, dmg: 10, m: 'shot', poi: 11, mark: 1, d: 'たおした敵がばくはつして、まわりもまきこみます。' },
    koiw: { n: '雪玉の砦', of: ['ko', 'iw'], el: 'ko', r: 96, cd: 2.5, dmg: 42, m: 'roll', slow: 0.4, g: 1, d: '大きな雪玉が、道をさかのぼって転がります。' },
    koka: { n: 'オーロラの砦', of: ['ko', 'ka'], el: 'ko', r: 98, cd: 1.9, dmg: 20, m: 'chain', k: 5, stun: 1, st: 0.7, d: '5体までを、少しの間こおらせて止めます。' },
    kodo: { n: '霧の砦', of: ['ko', 'do'], el: 'do', r: 94, cd: 0.5, dmg: 5, m: 'aura', slow: 0.3, vuln: 0.4, d: '霧の中の敵は、どの砦からのダメージも4割ふえます。' },
    iwka: { n: 'じしゃくの砦', of: ['iw', 'ka'], el: 'ka', r: 92, cd: 3.2, dmg: 44, m: 'pull', pull: 46, g: 1, d: 'まわりの敵を、道のうしろへ引きもどします。' },
    iwdo: { n: 'とげの砦', of: ['iw', 'do'], el: 'do', r: 72, cd: 0.5, dmg: 24, m: 'aura', g: 1, pen: 1, d: '地面からとげが出ます。近くだけですが、とても強いです。' },
    kado: { n: 'しびれ胞子の砦', of: ['ka', 'do'], el: 'do', r: 108, cd: 2.6, dmg: 12, m: 'lob', sp: 44, cloud: 17, d: 'しびれる胞子の雲を残します。中の敵は、ときどき止まります。' }
  };
  const BASE = Object.keys(T).filter((k) => T[k].cost), COMBO = Object.keys(T).filter((k) => T[k].of);
  const comboOf = (a, b) => COMBO.find((k) => T[k].of.includes(a) && T[k].of.includes(b) && a !== b);
  const MAXLV = 9, POWER = 2.25;
  // 重ねたときにできる物。w=もっている力（ふつう1つ、にじの砦は2つ）
  function fuse(a, b) {
    if (a.lv !== b.lv) return null; const x = a.w, y = b.w;
    if (x.length === y.length && x.every((k) => y.includes(k))) return a.lv < MAXLV ? { w: x.slice(), lv: a.lv + 1, up: 1 } : null;
    if (x.length > 1 || y.length > 1) return null; const p = T[x[0]], q = T[y[0]];
    if (p.cost && q.cost) return { w: [comboOf(x[0], y[0])], lv: a.lv };
    if (p.of && q.of && a.lv >= 2 && !p.of.some((k) => q.of.includes(k))) return { w: [x[0], y[0]].sort(), lv: a.lv, niji: 1 };
    return null;
  }
  const nameOf = (w) => (w.length > 1 ? 'にじの砦' : T[w[0]].n);

  // ---------- 敵 ---------- hp・v=速さ・r=大きさ・ar=かたさ（ダメージを減らす割合）・res=効き方
  const M = {
    puni: { n: 'ぷに', hp: 1, v: 32, r: 11, at: 1, d: 'いちばんふつうの敵です。' },
    hashi: { n: 'かけあしうさ', hp: 0.6, v: 58, r: 10, at: 3, d: 'とても速い敵です。氷で足をおそくしましょう。' },
    futo: { n: 'どっしり', hp: 4, v: 20, r: 16, at: 5, d: 'おそいけれど、とてもじょうぶです。' },
    hane: { n: 'はねぷに', hp: 0.8, v: 36, r: 10, at: 8, fly: 1, d: '空を飛びます。岩・火山・雪玉・じしゃく・とげは当たりません。' },
    kame: { n: 'かたがめ', hp: 1.5, v: 25, r: 13, at: 10, ar: 0.55, d: 'こうらがかたい敵です。毒・大弓・とげなら、かたさに負けません。' },
    futa: { n: 'ふたごぷに', hp: 1.3, v: 30, r: 13, at: 13, split: 1, d: 'たおすと、2体に分かれます。' },
    yuki: { n: 'ゆきんこ', hp: 1.2, v: 32, r: 11, at: 17, res: { ko: 0.3, hi: 1.6 }, cold: 1, d: '氷がほとんど効きません。火によわい敵です。' },
    iyasi: { n: 'いやしだま', hp: 1.4, v: 27, r: 11, at: 20, heal: 1, d: 'まわりの敵のケガをなおします。先にたおしたい敵です。' },
    hino: { n: 'ひのこ', hp: 1.1, v: 38, r: 11, at: 24, res: { hi: 0.2, ko: 1.8 }, hot: 1, d: '火がほとんど効きません。氷によわい敵です。' },
    tate: { n: 'たてもち', hp: 1, v: 30, r: 12, at: 27, sh: 7, d: '7回まで、たてでふせぎます。すばやい砦や、まわり全部に効く砦で、はがしましょう。' },
    mogu: { n: 'もぐもぐら', hp: 1.3, v: 31, r: 12, at: 31, dig: 1, d: 'ときどき土にもぐります。もぐっている間は、ねらえません。' },
    koze: { n: 'こぜにだま', hp: 2.2, v: 50, r: 10, at: 12, rich: 1, d: 'たおすと、コインをたくさん落とします。木まで行っても、りんごは取りません。' }
  };
  // ボス。10ステージごとの場所で変わる
  const B = {
    b0: { n: 'おおぷに', v: 19, r: 27, ab: 'call', d: '弱ると、ぷにを呼びます。' }, b1: { n: 'よろいがめ', v: 16, r: 27, ar: 0.5, ab: 'shell', d: 'ときどき、こうらにこもります。' },
    b2: { n: 'すなあらし大王', v: 20, r: 25, ab: 'rush', d: '半分まで弱ると、走りだします。' }, b3: { n: 'ゆきだま大王', v: 17, r: 27, res: { ko: 0.3, hi: 1.4 }, ab: 'freeze', d: '近くの砦を、こおらせて止めます。' },
    b4: { n: 'よう岩どん', v: 18, r: 27, res: { hi: 0.2, ko: 1.5 }, ab: 'call', d: '火がほとんど効きません。弱ると、ひのこを呼びます。' }, b5: { n: 'よふかし大王', v: 18, r: 26, ab: 'heal', d: '少しずつケガがなおります。毒か火がついている間は、なおりません。' },
    b6: { n: 'かみなり雲', v: 21, r: 26, fly: 1, ab: 'jump', d: '空を飛び、ときどき前へとびます。' }, b7: { n: 'ほしくい', v: 18, r: 27, ab: 'split', d: '半分まで弱ると、2体に分かれます。' }
  };
  const mon = (k) => M[k] || B[k];

  // ---------- しかけ ----------
  const F = {
    iwa: { n: 'こけの岩', at: 6, d: '岩のマスには、砦を置けません。岩をタップすると、コインでどかせます。' }, hika: { n: '力のマス', at: 9, d: '光るマスに砦を置くと、強くなります。赤は攻撃、青はとどく広さ、黄色は速さです。' },
    doro: { n: 'どろ道', at: 14, d: 'どろの上では、敵がおそくなります。近くに砦を集めましょう。' }, saka: { n: '下り坂', at: 19, d: '矢印の道では、敵が速くなります。' }, futa: { n: '2つの入り口', at: 22, d: '敵が、2か所から来ます。道が合わさる所が、ねらい目です。' },
    ame: { n: '雨', at: 26, d: '火のダメージが半分になり、雷のダメージが1.4倍になります。' }, warp: { n: 'ふしぎな穴', at: 29, d: '敵が穴に入ると、はなれた穴から出てきます。' }, yoru: { n: '夜', at: 34, d: '砦のとどく広さが、少しせまくなります。明かりのまわりでは、せまくなりません。' }, hako: { n: 'たからばこ', at: 38, d: 'タップしてコインではらうと、★2の砦が1つ出てきます。' }
  };
  const PLACES = [{ id: 'mori', n: 'はじまりの森', mark: 'hika', boss: 'b0' }, { id: 'kawa', n: '川べりの村', mark: 'doro', boss: 'b1' }, { id: 'suna', n: 'さばくの道', mark: 'saka', boss: 'b2' }, { id: 'yuki', n: '雪の丘', mark: 'futa', boss: 'b3' }, { id: 'yama', n: '火の山のふもと', mark: 'iwa', boss: 'b4' }, { id: 'yoru', n: 'ねむりの森', mark: 'yoru', boss: 'b5' }, { id: 'kumo', n: '雲の上の庭', mark: 'ame', boss: 'b6' }, { id: 'hosi', n: '星くずの原', mark: 'warp', boss: 'b7' }];
  const PER = 10, placeOf = (n) => Math.floor((n - 1) / PER) % PLACES.length;
  const HELP = {
    risu: { n: 'りす', at: 0, d: 'はじめのコインが、50多くなります。' }, kuma: { n: 'くま', at: 9, d: 'りんごが、5つ多くなります。' }, usagi: { n: 'うさぎ', at: 21, d: '砦の打つ速さが、8%上がります。' }, fukuro: { n: 'ふくろう', at: 36, d: 'とどく広さが8%広がり、夜も見えます。' },
    kitsune: { n: 'きつね', at: 54, d: 'もらえるコインが、12%ふえます。' }, hari: { n: 'はりねずみ', at: 75, d: 'ボスへのダメージが、25%ふえます。' }, tanu: { n: 'たぬき', at: 100, d: '合体したとき、ときどき★が1つ多くつきます。' }, kaeru: { n: 'かえる', at: 130, d: '「わざ」が、3割早く使えるようになります。' }
  };
  const SPELL = {
    inseki: { n: 'いんせき', at: 0, cd: 32, d: '先頭の敵のまわりに、大きな星を落とします。' }, fubuki: { n: 'ふぶき', at: 14, cd: 42, d: '敵をみんな、3秒間こおらせます。' }, kaze: { n: 'つむじ風', at: 30, cd: 38, d: '敵をみんな、道のうしろへ押しもどします。' }, ouen: { n: 'おうえん', at: 48, cd: 42, d: '7秒間、すべての砦がとても速く打ちます。' }, minori: { n: 'みのり', at: 70, cd: 45, d: 'コインと、りんご1つをもらえます。' }
  };
  // 森のめぐみ：途中で3つから1つえらぶ
  const BOON = {
    ya: { n: 'するどい矢', d: '弓の力をもつ砦の攻撃 +25%' }, hi: { n: 'もえる心', d: '火の力をもつ砦の攻撃 +25%' }, ko: { n: 'つめたい風', d: '氷の力をもつ砦の攻撃 +35%' }, iw: { n: 'かたい石', d: '岩の力をもつ砦の攻撃 +25%' }, ka: { n: '雷さま', d: '雷の力をもつ砦の攻撃 +25%' }, do: { n: 'こい毒', d: '毒の力をもつ砦の攻撃 +25%' },
    combo: { n: 'なかよし合体', d: '合体した砦の攻撃 +18%' }, spd: { n: 'はや打ち', d: 'すべての砦の速さ +10%' }, rng: { n: '遠めがね', d: 'すべての砦のとどく広さ +8%' }, coin: { n: 'コインの木', d: 'もらえるコイン +18%' }, cheap: { n: '大安売り', d: '砦のねだん -12%' }, crit: { n: '大当たり', d: '10回に1回、ダメージが3倍' }, boss: { n: 'ボスたいじ', d: 'ボスへのダメージ +35%' }, apple: { n: 'りんご +4', d: 'りんごがふえます' }, gift: { n: 'おくりもの', d: '★2の合体した砦が、1つ来ます' }, slow: { n: 'ぬかるみ', d: '敵がみんな、6%おそくなります' }
  };

  // ---------- 道づくり ----------
  function makeRoad(R, rows, f) {
    const runs = []; let x = 1 + Math.floor(R() * 7), y = 1 + Math.floor(R() * 2); const x0 = x, last = rows - 3;
    while (y <= last - 1) { const end = y + 3 > last - 1, lo = end ? 1 : 0, hi = end ? 7 : 8, o = []; for (let q = lo; q <= hi; q++) if (Math.abs(q - x) >= 3) o.push(q); const x1 = pickOf(R, o); runs.push({ y, a: x, b: x1 }); x = x1; y += R() < 0.3 && !end ? 2 : 3; }
    let warp = -1; if (f.includes('warp') && runs.length > 2) { warp = 1 + Math.floor(R() * (runs.length - 2)) - (runs.length > 3 && R() < 0.5 ? 1 : 0); warp = cl(warp, 0, runs.length - 2); const n = runs[warp + 1], o = []; for (let q = 0; q <= 8; q++) if (Math.abs(q - n.b) >= 3 && Math.abs(q - runs[warp].b) >= 3) o.push(q); if (o.length) n.a = pickOf(R, o); else warp = -1; }
    const P = [[x0, -1]]; runs.forEach((r, i) => { P.push([r.a, r.y], [r.b, r.y]); if (i === warp) P.push(null); }); const end = [x, rows - 2]; P.push(end);
    const paths = [P]; if (f.includes('futa') && runs.length > 1) { const o = runs.map((r, i) => i).filter((i) => i > 0 && i < runs.length && i - 1 !== warp && (runs[i].b > runs[i].a ? runs[i].a > 0 : runs[i].a < 8)), i = o.length ? o[Math.floor(R() * Math.min(2, o.length))] : -1; if (i > 0) { const r = runs[i], d = Math.sign(r.b - r.a), k = P.findIndex((q) => q && q[0] === r.b && q[1] === r.y); paths.push([[d > 0 ? -1 : 9, r.y], ...P.slice(k)]); } }
    return { runs, warp, end, paths: paths.map((Q) => { const S = []; let s = 0, a = null; for (const q of Q) { if (!q) { a = null; continue; } const p = [q[0] * C + C / 2, q[1] * C + C / 2]; if (a && (a[0] !== p[0] || a[1] !== p[1])) { const l = hyp(p[0] - a[0], p[1] - a[1]); S.push({ x: a[0], y: a[1], dx: (p[0] - a[0]) / l, dy: (p[1] - a[1]) / l, l, s }); s += l; } a = p; } return { S, len: s }; }) };
  }
  function at(path, s) { const S = path.S; if (s <= 0) return [S[0].x + S[0].dx * s, S[0].y + S[0].dy * s, S[0]]; for (let i = S.length - 1; i >= 0; i--) if (s >= S[i].s) { const q = S[i], u = Math.min(s - q.s, q.l + 20); return [q.x + q.dx * u, q.y + q.dy * u, q]; } return [0, 0, S[0]]; }

  // ---------- ステージの設計 ----------
  const waveN = (n) => Math.min(10, 5 + Math.floor(n / 6));
  function spec(n) {
    const R = rng(n * 131 + 7), fs = Object.keys(F).filter((k) => F[k].at <= n), nf = fs.find((k) => n - F[k].at < 2), f = nf ? [nf] : [], mark = PLACES[placeOf(n)].mark; if (fs.includes(mark) && !f.includes(mark) && R() < 0.8) f.push(mark);
    const max = n < 5 ? 0 : n < 12 ? 1 : n < 30 ? 2 : n < 60 ? 3 : 4, o = fs.filter((k) => !f.includes(k)); while (f.length < max && o.length) f.push(o.splice(Math.floor(R() * o.length), 1)[0]);
    const ks = Object.keys(M).filter((k) => M[k].at <= n), nk = ks.find((k) => n - M[k].at < 2 && k !== 'puni'), kinds = nk ? [nk] : [], rest = ks.filter((k) => k !== nk && k !== 'puni'); while (kinds.length < (n < 12 ? 3 : n < 40 ? 5 : 6) && rest.length) kinds.push(rest.splice(Math.floor(R() * rest.length), 1)[0]); kinds.push('puni');
    return { n, place: placeOf(n), f, kinds, waves: waveN(n), boss: n % 5 === 0 ? (n % 10 === 0 ? PLACES[placeOf(n)].boss : pickOf(R, PLACES.slice(0, Math.min(8, Math.ceil(n / 10))).map((p) => p.boss))) : null, fresh: nk && M[nk].at === n ? nk : null };
  }
  function specRun(place, reach, seed) { const R = rng(seed), n = Math.max(8, reach), f = [PLACES[place].mark].filter((k) => F[k].at <= n), o = Object.keys(F).filter((k) => F[k].at <= n && !f.includes(k)); while (f.length < 3 && o.length) f.push(o.splice(Math.floor(R() * o.length), 1)[0]); return { n, place, f, kinds: Object.keys(M).filter((k) => M[k].at <= Math.max(14, n)), waves: 1e9, run: true }; }
  const TUNE = { a: 1, g: 1.33, rg: 1.32, ra: 3, fg: 6, fs: 12 };
  const diff = (n) => TUNE.a * (2.4 + 3.7 * (1 - Math.exp(-n / 9)) + Math.min(4.5, n * 0.016) + cl((n - 32) / 15, 0, 1) * 0.5);
  // w 番めの波（1から）。何番めでも、いつも同じ内容になる
  function wave(G, w) {
    const S = G.S, R = rng(G.seed * 31 + w * 17), last = !S.run && w === S.waves, boss = S.run ? w % 8 === 0 : last && S.boss, D = (S.run ? TUNE.ra : diff(S.n)) * G.hard, g = S.run ? TUNE.rg : TUNE.g, hp = 300 * D * Math.pow(g, w - 1) * (S.run ? Math.pow(1.006, Math.max(0, w - 10) * Math.max(0, w - 10) / 4) : 1) * (last && !boss ? 1.12 : 1), coin = 62 + 11 * Math.min(w, 24);
    const ok = S.kinds.filter((k) => S.run ? M[k].at <= 4 + w * 2 : true), L = [], N = Math.min(30, 6 + w * 1.2), m = w === 1 ? 1 : 1 + Math.floor(R() * Math.min(3, ok.length)), ks = [];
    if (!S.run && S.fresh && w % 2 === 0) ks.push(S.fresh); while (ks.length < m) { const k = w === 1 && S.n < 9 ? 'puni' : pickOf(R, ok); if (!ks.includes(k)) ks.push(k); else if (R() < 0.3) break; } if (ks.every((k) => k === 'koze')) ks.push('puni');
    const np = G.paths.length; let sumW = 0; const gs = ks.map((k) => { const c = k === 'koze' ? 2 : Math.max(k === 'futo' ? 1 : 3, Math.round(N / ks.length / Math.max(0.8, Math.pow(M[k].hp, 0.8)))); sumW += c * M[k].hp; return { k, c }; });
    const u = hp * (boss ? 0.55 : 1) / sumW; let t = 0.3; gs.forEach((q, i) => { const gap = cl(30 / M[q.k].v, 0.5, 1.5) * (0.75 + R() * 0.5), p = np > 1 ? (R() < 0.35 ? 2 : Math.floor(R() * np)) : 0; for (let j = 0; j < q.c; j++) L.push({ t: t + j * gap, k: q.k, hp: M[q.k].hp * u, p: p === 2 ? j % 2 : p, coin: coin * (boss ? 0.6 : 1) * M[q.k].hp / sumW * (q.k === 'koze' ? 3 : 1) }); t += R() < 0.4 ? q.c * gap * 0.4 + 1 : q.c * gap + 1.4; });
    if (boss) L.push({ t: Math.max(2, t * 0.5), k: S.run ? pickOf(R, PLACES).boss : S.boss, hp: hp * 0.5, p: np > 1 && R() < 0.4 ? 1 : 0, coin: coin * 0.5, boss: 1 }); return L.sort((a, b) => a.t - b.t);
  }
  const bonusOf = (w) => 18 + 2 * Math.min(w, 24);

  // ---------- はじめ ----------
  const key = (i, j) => j * COLS + i;
  function newGame(o) {
    const S = o.run ? specRun(o.place, o.reach, o.seed) : spec(o.n), rows = cl(Math.floor(o.rows || 15), 10, 17), seed = o.seed || S.n * 97 + 11, h = o.help || 'risu', G = { S, seed, rows, vh: rows * C, run: !!o.run, help: h, spell: o.spell || 'inseki', t: 0, w: 0, on: false, foes: [], q: [], tw: [], shots: [], pools: [], rocks: [], tiles: {}, zone: {}, lamps: [], box: null, boon: {}, coin: 0, max: 10 + (h === 'kuma' ? 5 : 0), over: null, id: 1, ver: 1, sc: 0, cheer: 0, made: {}, lost: 0, kills: 0, tr: o.tr || 0, bn: 0 };
    G.apple = G.max; G.coin = (S.run ? 260 : 150 + Math.min(130, S.n * 4) + cl((S.n - 60) * 0.6, 0, 80)) + (h === 'risu' ? 50 : 0);
    const R = rng(seed * 13 + 5 + rows), road = makeRoad(R, rows, S.f); G.paths = road.paths; G.road = road; G.R = rng(seed * 7 + 3 + (o.tr || 0) * 1009); G.end = [road.end[0] * C + C / 2, road.end[1] * C + C / 2];
    const use = new Set(); for (const P of G.paths) for (let s = 0; s <= P.len; s += 10) { const [x, y] = at(P, s), i = Math.floor(x / C), j = Math.floor(y / C); if (i >= 0 && i < COLS && j >= 0) use.add(key(i, j)); } G.way = new Set(use); for (let i = -1; i <= 1; i++) for (let j = 0; j <= 1; j++) use.add(key(cl(road.end[0] + i, 0, 8), road.end[1] + j)); G.use = use;
    const near = []; for (let j = 0; j < rows; j++) for (let i = 0; i < COLS; i++) if (!use.has(key(i, j))) { let c = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (i + a >= 0 && i + a < COLS && G.way.has(key(i + a, j + b))) c++; if (c) near.push([i, j, c]); }
    near.sort((a, b) => b[2] - a[2]); const take = (good) => { const k = Math.floor((good ? R() * 0.45 : R()) * near.length); return near.splice(k, 1)[0]; }, has = (k) => S.f.includes(k);
    if (has('hika')) for (const k of ['aka', 'ao', 'ki'].slice(0, S.n < 12 ? 2 : 3)) { const q = take(true); G.tiles[key(q[0], q[1])] = k; } if (has('iwa')) for (let i = 0; i < 4 + Math.floor(R() * 3); i++) { const q = take(i < 3); G.rocks.push({ i: q[0], j: q[1], cost: 30 }); } if (has('hako')) { const q = take(true); G.box = { i: q[0], j: q[1], cost: 110 }; } if (has('yoru')) for (let i = 0; i < 2; i++) { const q = take(true); G.lamps.push([q[0], q[1]]); use.add(key(q[0], q[1])); }
    const rs = road.runs.slice(); const zone = (k, v) => { const r = rs.splice(Math.floor(R() * rs.length), 1)[0]; if (!r) return; const a = Math.min(r.a, r.b), b = Math.max(r.a, r.b); for (let i = a + (b - a > 3 ? 1 : 0); i <= b - 1; i++) G.zone[key(i, r.y)] = { k, v, d: Math.sign(r.b - r.a) }; }; if (has('doro')) zone('doro', 0.62); if (has('saka')) zone('saka', 1.5);
    const ln = G.paths.map((p) => p.len); G.hard = cl((Math.min(...ln) * 0.7 + Math.max(...ln) * 0.3) / (rows * 62), 0.64, 1.06) * (has('yoru') ? 0.9 : 1) * (has('ame') ? 0.92 : 1) * cl(cover(G) / 20, 0.8, 1) * (S.kinds.includes('hane') && S.kinds.includes('yuki') ? 0.9 : 1) * (1 - 0.07 * Math.min(4, G.tr));   // 道が短い面・砦がとどきにくい面・しかけが重なる面・やり直しの面は、そのぶん敵を弱くする
    G.flow = !!o.flow; G.gap = -1; G.gift = 0; G.next = wave(G, 1); return G;
  }
  const lvb = (G, k) => G.boon[k] || 0;
  const costOf = (G, k) => Math.round(T[k].cost * Math.pow(0.88, lvb(G, 'cheap')) / 5) * 5;
  const towerAt = (G, i, j) => G.tw.find((t) => t.i === i && t.j === j), rockAt = (G, i, j) => G.rocks.find((r) => r.i === i && r.j === j), boxAt = (G, i, j) => G.box && G.box.i === i && G.box.j === j;
  const free = (G, i, j) => i >= 0 && i < COLS && j >= 0 && j < G.rows && !G.use.has(key(i, j)) && !rockAt(G, i, j) && !boxAt(G, i, j) && !towerAt(G, i, j);
  const open = (G, k) => T[k].at <= G.S.n;

  // ---------- 砦の強さ ----------
  function stat(G, t) {
    if (t.ver === G.ver && t.st) return t.st; const tile = G.tiles[key(t.i, t.j)], x = t.i * C + C / 2, y = t.j * C + C / 2; let rm = Math.pow(1.08, lvb(G, 'rng')) * (G.help === 'fukuro' ? 1.08 : 1) * (tile === 'ao' ? 1.3 : 1), sp = Math.pow(1.1, lvb(G, 'spd')) * (G.help === 'usagi' ? 1.08 : 1) * (tile === 'ki' ? 1.35 : 1);
    if (G.S.f.includes('yoru') && G.help !== 'fukuro' && !G.lamps.some(([a, b]) => hyp(a - t.i, b - t.j) < 2.3)) rm *= 0.87;
    t.st = t.w.map((k) => { const q = T[k], els = q.of || [k]; let pw = Math.pow(POWER, t.lv - 1) * (tile === 'aka' ? 1.4 : 1) * (q.of ? 1 + 0.18 * lvb(G, 'combo') : 1); for (const e of els) pw *= 1 + (e === 'ko' ? 0.35 : 0.25) * lvb(G, e); if (G.S.f.includes('ame')) pw *= q.el === 'hi' ? 0.5 : q.el === 'ka' ? 1.4 : 1; return { k, q, x, y, r: (q.r + (t.lv - 1) * 4) * rm, pw, cd: q.cd / sp }; }); t.x = x; t.y = y; t.ver = G.ver; return t.st;
  }
  const rangeOf = (G, t) => Math.max(...stat(G, t).map((s) => s.r));
  // 置いていない砦の、とどく広さ
  const ghost = (G, w, lv, i, j) => { const t = { w, lv, i, j }; return rangeOf(G, t); };
  function add(G, w, lv, i, j) { const t = { id: G.id++, w, lv, i, j, c: w.map(() => 0.3), a: -Math.PI / 2, off: 0 }; G.tw.push(t); stat(G, t); return t; }
  const worth = (t) => t.w.reduce((a, k) => a + (T[k].cost || T[T[k].of[0]].cost + T[T[k].of[1]].cost), 0) * Math.pow(2, t.lv - 1);
  const sellOf = (G, t) => Math.round(worth(t) * (G.on ? 0.6 : 0.8) / 5) * 5;
  function buy(G, k, i, j) {   // 置く。同じマスに重なる砦があれば、そのまま合体
    const c = costOf(G, k); if (!open(G, k) || G.coin < c) return null; const on = towerAt(G, i, j); if (on) { const f = fuse(on, { w: [k], lv: 1 }); if (!f) return null; G.coin -= c; return become(G, on, f); } if (!free(G, i, j)) return null; G.coin -= c; return { t: 'put', tw: add(G, [k], 1, i, j) };
  }
  function become(G, t, f) { let lv = f.lv, lucky = false; if (G.help === 'tanu' && lv < MAXLV && G.R() < 0.1) { lv++; lucky = true; } const first = f.w.filter((k) => !G.made[k]); f.w.forEach((k) => { G.made[k] = 1; }); t.w = f.w; t.lv = lv; t.c = f.w.map(() => 0.2); t.ver = 0; t.pop = 1; stat(G, t); return { t: 'fuse', tw: t, up: !!f.up, niji: !!f.niji, lucky, first }; }
  function moveTo(G, t, i, j) {
    if (t.i === i && t.j === j) return null; const on = towerAt(G, i, j); if (on) { const f = fuse(on, t); if (f) { G.tw.splice(G.tw.indexOf(t), 1); return become(G, on, f); } on.i = t.i; on.j = t.j; t.i = i; t.j = j; for (const q of [on, t]) { q.ver = 0; q.off = G.on ? 1.5 : 0; stat(G, q); } return { t: 'swap', tw: t }; }
    if (!free(G, i, j)) return null; t.i = i; t.j = j; t.ver = 0; t.off = G.on ? 1.5 : 0; stat(G, t); return { t: 'move', tw: t };
  }
  function sell(G, t) { const c = sellOf(G, t); G.coin += c; G.tw.splice(G.tw.indexOf(t), 1); return c; }
  function dig(G, r) { if (G.coin < r.cost) return false; G.coin -= r.cost; G.rocks.splice(G.rocks.indexOf(r), 1); return true; }
  function gift(G, i, j, combo) { const R = G.R, b = BASE.filter((k) => open(G, k)); let w = pickOf(R, b); if (combo) { const c = COMBO.filter((k) => T[k].of.every((e) => b.includes(e))); if (c.length) w = pickOf(R, c); } G.made[w] = 1; return add(G, [w], 2, i, j); }
  function openBox(G) { const b = G.box; if (!b || G.coin < b.cost) return null; G.coin -= b.cost; G.box = null; return gift(G, b.i, b.j, false); }

  // ---------- 波 ----------
  const canCall = (G) => !G.over && !G.pick && (!G.on || !G.q.length && G.w < G.S.waves);
  function call(G, auto) {   // 次の波をはじめる。まだ敵がいるうちに呼ぶと、コインがもらえる
    if (!canCall(G)) return null; G.gap = -1; if (G.flow) bless(G); else if (G.on && boonAt(G)) { G.bn = Math.floor(G.w / 4); G.pick = true; return { pick: true }; }   // 早く呼んでも、森のめぐみをもらいそこねない
    let b = 0; if (G.on) { b = bonusOf(G.w) + (auto ? 0 : 12); G.coin += b; } G.w++; G.on = true; const t0 = G.wt = 0; G.q = G.next.map((e) => ({ ...e, t: e.t + t0 })); G.next = G.w < G.S.waves ? wave(G, G.w + 1) : null; return { b };
  }
  function spawn(G, e, s) {
    const K = mon(e.k), f = { id: G.id++, k: e.k, K, hp: e.hp, max: e.hp, s: s === undefined ? -18 : s, p: e.p, coin: e.coin, v: K.v, r: K.r * (e.small || 1), ar: K.ar || 0, sh: K.sh || 0, slow: 0, slowT: 0, stun: 0, burn: 0, burnT: 0, poi: 0, poiT: 0, vuln: 0, vulnT: 0, mark: 0, boss: !!B[e.k], t: G.R() * 3, ab: 4, hit: 0, small: e.small || 0 }; const q = at(G.paths[f.p], f.s); f.x = q[0]; f.y = q[1]; G.foes.push(f); return f;
  }
  const canHit = (f, q) => f.hp > 0 && !f.under && !f.shell && !(q && q.g && f.K.fly) && f.y > -6 && f.x > -8 && f.x < VW + 8;
  function hurt(G, f, d, q, ev, dot) {
    if (f.hp <= 0 || f.under || f.shell) return; if (f.sh > 0 && !dot) { f.sh--; f.hit = 0.12; if (!f.sh) ev.push({ t: 'shield', x: f.x, y: f.y }); return; }
    if (f.K.res && q.el && f.K.res[q.el] !== undefined) d *= f.K.res[q.el]; if (f.ar && !q.pen && q.el !== 'do') d *= 1 - f.ar; if (f.vulnT > 0) d *= 1 + f.vuln; if (f.boss) d *= (1 + 0.35 * lvb(G, 'boss')) * (G.help === 'hari' ? 1.25 : 1); if (!dot && lvb(G, 'crit') && G.R() < 0.1 * lvb(G, 'crit')) { d *= 3; ev.push({ t: 'crit', x: f.x, y: f.y }); }
    f.hp -= d; if (!dot) f.hit = 0.12; if (f.hp <= 0) die(G, f, ev);
  }
  function die(G, f, ev) {
    G.kills++; const c = f.coin * Math.pow(1.18, lvb(G, 'coin')) * (G.help === 'kitsune' ? 1.12 : 1); G.coin += c; ev.push({ t: 'die', f, c }); if (f.mark) { ev.push({ t: 'boom', x: f.x, y: f.y, r: 46, el: 'do' }); for (const o of G.foes) if (o !== f && o.hp > 0 && hyp(o.x - f.x, o.y - f.y) < 46) hurt(G, o, Math.min(f.mark, f.max * 0.3), { el: 'hi' }, ev, true); }
    if (f.K.split && !f.small) for (const d of [-9, 9]) spawn(G, { k: f.k, hp: f.max * 0.4, p: f.p, coin: 0, small: 0.72 }, Math.max(0, f.s + d));
  }
  const effect = (G, f, s) => { const q = s.q, h = f.boss ? 0.5 : 1; if (q.slow && !f.K.cold) { f.slow = Math.max(f.slowT > 0 ? f.slow : 0, q.slow * h); f.slowT = 2; } if (q.burn && !f.K.hot) { f.burn = Math.max(f.burnT > 0 ? f.burn : 0, q.burn * s.pw); f.burnT = 3; } if (q.poi) { f.poi = Math.min((f.poiT > 0 ? f.poi : 0) + q.poi * s.pw * 0.5, q.poi * s.pw * 5); f.poiT = 3.5; } if (q.vuln) { f.vuln = q.vuln; f.vulnT = 0.8; } if (q.mark) f.mark = Math.max(f.mark, 90 * s.pw); if (q.stun && !(f.stunC > 0) && G.R() < q.stun) { f.stun = Math.max(f.stun, (q.st || 0.4) * h); f.stunC = f.boss ? 3.5 : 1.8; } };
  function blast(G, x, y, r, s, d, ev) { for (const f of G.foes) if (canHit(f, s.q) && hyp(f.x - x, f.y - y) < r + f.r * 0.5) { hurt(G, f, d, s.q, ev); effect(G, f, s); } }
  function aimAt(G, s, n) { const L = []; for (const f of G.foes) if (canHit(f, s.q) && hyp(f.x - s.x, f.y - s.y) < s.r + f.r * 0.5) L.push(f); L.sort((a, b) => (G.paths[a.p].len - a.s) - (G.paths[b.p].len - b.s)); return n ? L.slice(0, n) : L; }
  function fire(G, t, s, ev) {
    const q = s.q, d = q.dmg * s.pw, L = aimAt(G, s); if (!L.length) return false; const f = L[0]; if (q.m !== 'aura') t.a = Math.atan2(f.y - s.y, f.x - s.x); t.kick = 0.16;
    const shot = (o) => G.shots.push({ x: s.x, y: s.y - 14, s, d, ...o }); if (q.m !== 'aura') ev.push({ t: 'fire', k: s.k });
    if (q.m === 'shot') shot({ m: 'shot', f, v: q.pen ? 520 : 330 }); else if (q.m === 'multi') for (let i = 0; i < q.k; i++) shot({ m: 'shot', f: L[i % L.length], v: 300 }); else if (q.m === 'pierce') { const a = Math.atan2(f.y - s.y, f.x - s.x); shot({ m: 'pierce', y: s.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, left: s.r * 1.25, got: [] }); }
    else if (q.m === 'lob') { const T0 = 0.62, [x, y] = at(G.paths[f.p], Math.min(G.paths[f.p].len, f.s + (f.stun > 0 ? 0 : spd(G, f) * T0))); shot({ m: 'lob', x0: s.x, y0: s.y - 14, x1: x, y1: y, u: 0, T: T0 }); }
    else if (q.m === 'chain') { const pts = [[s.x, s.y - 20]], hit = []; let c = f, x = s.x, y = s.y; for (let i = 0; i < q.k && c; i++) { hit.push(c); pts.push([c.x, c.y]); x = c.x; y = c.y; c = G.foes.filter((o) => !hit.includes(o) && canHit(o, q) && hyp(o.x - x, o.y - y) < 62).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]; } ev.push({ t: 'chain', pts, el: q.el }); hit.forEach((o, i) => { hurt(G, o, d * Math.pow(0.88, i), q, ev); effect(G, o, s); }); }
    else if (q.m === 'aura') { ev.push({ t: 'aura', tw: t, k: s.k }); for (const o of L) { hurt(G, o, d, q, ev); effect(G, o, s); } } else if (q.m === 'rain') for (let i = 0; i < q.k; i++) { const o = L[Math.floor(G.R() * L.length)]; shot({ m: 'lob', x0: s.x, y0: s.y - 14, x1: o.x + (G.R() - 0.5) * 22, y1: o.y + (G.R() - 0.5) * 22, u: -i * 0.16, T: 0.42, fw: 1 }); }
    else if (q.m === 'roll') G.shots.push({ m: 'roll', s, d, p: f.p, z: Math.min(f.s + 30, G.paths[f.p].len), left: 250, got: [], x: f.x, y: f.y }); else if (q.m === 'pull') { ev.push({ t: 'pull', x: s.x, y: s.y, r: s.r }); for (const o of L) { hurt(G, o, d, q, ev); if (o.hp > 0) { o.push = Math.max(o.push || 0, q.pull * (o.boss ? 0.2 : 1) * Math.pow(0.72, o.pn || 0)); o.pn = (o.pn || 0) + 1; } } } return true;
  }
  function spd(G, f) { const z = f.K.fly ? null : G.zone[key(Math.floor(f.x / C), Math.floor(f.y / C))]; return f.v * (1 - (f.slowT > 0 ? f.slow : 0)) * (z ? z.v : 1) * Math.pow(0.94, lvb(G, 'slow')) * (f.rush || 1) * (1 + Math.max(0, G.wt - 50) / 60); }
  function step(G, dt) {
    const ev = []; if (G.over || G.pick) return ev; G.t += dt; if (G.sc > 0 && G.on) G.sc = Math.max(0, G.sc - dt); if (G.cheer > 0) G.cheer -= dt; for (const t of G.tw) { if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 2.5); if (t.kick > 0) t.kick -= dt; }
    if (!G.on) { G.shots = []; G.pools = []; return ev; } G.wt += dt; while (G.q.length && G.q[0].t <= G.wt) { const e = G.q.shift(), f = spawn(G, e); if (f.boss) ev.push({ t: 'boss', f }); }
    for (const f of G.foes) { if (f.hp <= 0) continue; move(G, f, dt, ev); }
    for (const t of G.tw) { if (t.off > 0) { t.off -= dt; continue; } const st = stat(G, t); for (let i = 0; i < st.length; i++) { t.c[i] -= dt * (G.cheer > 0 ? 1.8 : 1); if (t.c[i] <= 0) t.c[i] = fire(G, t, st[i], ev) ? t.c[i] + st[i].cd : 0.08; } }
    for (const o of G.shots) fly(G, o, dt, ev); G.shots = G.shots.filter((o) => !o.end);
    for (const p of G.pools) { p.t -= dt; p.c -= dt; if (p.c <= 0) { p.c += 0.5; for (const f of G.foes) if (canHit(f, p.s.q) && hyp(f.x - p.x, f.y - p.y) < p.r + f.r * 0.4) { hurt(G, f, p.d * 0.5, p.s.q, ev, true); if (p.stun && !(f.stunC > 0) && G.R() < 0.22) { f.stun = Math.max(f.stun, f.boss ? 0.25 : 0.5); f.stunC = 2.5; } } } } G.pools = G.pools.filter((p) => p.t > 0);
    for (const f of G.foes) if (f.hp > 0 && f.s >= G.paths[f.p].len) { f.hp = 0; f.gone = 1; if (f.K.rich) { ev.push({ t: 'flee', f }); continue; } const n = f.boss ? 5 : 1; G.apple = Math.max(0, G.apple - n); G.lost += n; ev.push({ t: 'leak', f, n }); if (G.apple <= 0 && !G.over) { G.over = 'lose'; ev.push({ t: 'over' }); return ev; } }
    G.foes = G.foes.filter((f) => f.hp > 0);
    if (G.flow && G.w < G.S.waves) {   // 「つづけて」：敵が出きったら、少しあとに次の波が来る。前の敵が残っていても止まらない
      if (!G.q.length) { if (G.gap < 0) { G.gap = G.run ? TUNE.fg : TUNE.fs; if (bless(G)) ev.push({ t: 'gift' }); } G.gap -= dt; if (!G.foes.length) G.gap = Math.min(G.gap, 2.5); if (G.gap <= 0) { G.gap = 0; if (!G.before || G.before()) { const r = call(G, true); if (r) ev.push({ t: 'flow', w: G.w, b: r.b }); } } } return ev;
    }
    if (!G.q.length && !G.foes.length) { G.on = false; G.shots = []; G.pools = []; const b = bonusOf(G.w); G.coin += b; if (!G.run && G.w >= G.S.waves) { G.over = 'win'; ev.push({ t: 'win' }); } else { ev.push({ t: 'clear', w: G.w, b }); if (boonAt(G)) { G.bn = Math.floor(G.w / 4); G.pick = true; } } } return ev;
  }
  const bless = (G) => { if (!boonAt(G)) return false; G.bn = Math.floor(G.w / 4); G.gift = (G.gift || 0) + 1; return true; };   // 「つづけて」では、森のめぐみをためておける
  const boonAt = (G) => (G.run || G.S.n >= 8) && Math.floor(G.w / 4) > G.bn && G.w < G.S.waves;
  function move(G, f, dt, ev) {
    f.t += dt; if (f.hit > 0) f.hit -= dt; if (f.slowT > 0) f.slowT -= dt; if (f.vulnT > 0) f.vulnT -= dt; if (f.stunC > 0) f.stunC -= dt;
    if (f.burnT > 0) { f.burnT -= dt; hurt(G, f, f.burn * dt, { el: 'hi' }, ev, true); } if (f.poiT > 0 && f.hp > 0) { f.poiT -= dt; hurt(G, f, f.poi * dt, { el: 'do' }, ev, true); } if (f.hp <= 0) return;
    if (f.K.dig) { const c = f.t % 5; f.under = c > 3.2 && f.s > 20; } if (f.K.heal) { f.ab -= dt; if (f.ab <= 0) { f.ab = 1.5; for (const o of G.foes) if (o !== f && o.hp > 0 && !(G.t - (o.hl || -9) < 1.4) && hyp(o.x - f.x, o.y - f.y) < 58) { o.hl = G.t; o.hp = Math.min(o.max, o.hp + o.max * (o.boss ? 0.01 : 0.06)); } ev.push({ t: 'heal', f }); } } if (f.boss) ability(G, f, dt, ev);
    const P = G.paths[f.p]; if (f.push > 0) { const d = Math.min(f.push, dt * 190); f.push -= d; f.s = Math.max(0, f.s - d); } else if (f.stun > 0) f.stun -= dt; else if (!f.shell) f.s += spd(G, f) * dt * (f.under ? 1.1 : 1); const q = at(P, f.s); f.warp = f.x !== undefined && hyp(q[0] - f.x, q[1] - f.y) > 60; if (f.warp) ev.push({ t: 'warp', x: f.x, y: f.y, x1: q[0], y1: q[1] }); f.x = q[0]; f.y = q[1]; f.dx = q[2].dx;
  }
  function ability(G, f, dt, ev) {
    const a = f.K.ab, u = f.hp / f.max; f.ab -= dt;
    if (a === 'call') { const n = Math.floor((1 - u) * 4); if (n > (f.n || 0)) { f.n = n; for (let i = 0; i < 3; i++) spawn(G, { k: f.k === 'b4' ? 'hino' : 'puni', hp: f.max * 0.035, p: f.p, coin: 0 }, Math.max(0, f.s - 20 - i * 16)); ev.push({ t: 'call', f }); } }
    else if (a === 'shell') { if (f.shell > 0) { f.shell -= dt; if (f.shell <= 0) { f.shell = 0; f.ab = 7; } } else if (f.ab <= 0 && f.s > 40) { f.shell = 2; ev.push({ t: 'shell', f }); } } else if (a === 'rush') { if (u < 0.5 && !f.rush) { f.rush = 1.75; ev.push({ t: 'rush', f }); } } else if (a === 'freeze') { if (f.ab <= 0 && f.s > 30) { f.ab = 7; const L = G.tw.slice().sort((p, q) => hyp(p.x - f.x, p.y - f.y) - hyp(q.x - f.x, q.y - f.y)).filter((t) => hyp(t.x - f.x, t.y - f.y) < 130).slice(0, 3); L.forEach((t) => { t.off = Math.max(t.off, 2.6); t.ice = 1; }); if (L.length) ev.push({ t: 'freeze', f, L }); } }
    else if (a === 'heal') { if (!(f.poiT > 0) && !(f.burnT > 0)) f.hp = Math.min(f.max, f.hp + f.max * 0.022 * dt); } else if (a === 'jump') { if (f.ab <= 0 && f.s > 30) { f.ab = 6; f.s = Math.min(G.paths[f.p].len - 30, f.s + 48); ev.push({ t: 'jump', f }); } } else if (a === 'split' && u < 0.5 && !f.small) { const h = f.hp * 0.62; f.small = 0.78; f.r *= 0.78; f.hp = h; f.max = h; const o = spawn(G, { k: f.k, hp: h, p: f.p, coin: f.coin / 2, small: 0.78 }, Math.max(0, f.s - 46)); f.coin /= 2; o.ab = 4; ev.push({ t: 'split', f }); }
  }
  function fly(G, o, dt, ev) {
    const s = o.s, q = s.q; if (o.m === 'shot') { const f = o.f; if (f.hp <= 0 || f.under) { if (!o.tx) { o.end = 1; return; } } else { o.tx = f.x; o.ty = f.y; } const d = hyp(o.tx - o.x, o.ty - o.y), st = o.v * dt; if (d <= st + 4) { o.end = 1; if (q.sp) { ev.push({ t: 'boom', x: o.tx, y: o.ty, r: q.sp, el: q.el }); blast(G, o.tx, o.ty, q.sp, s, o.d, ev); } else if (f.hp > 0) { ev.push({ t: 'tick', x: o.tx, y: o.ty, el: q.el }); hurt(G, f, o.d, q, ev); if (f.hp > 0) effect(G, f, s); } } else { o.a = Math.atan2(o.ty - o.y, o.tx - o.x); o.x += Math.cos(o.a) * st; o.y += Math.sin(o.a) * st; } }
    else if (o.m === 'pierce') { o.x += o.vx * dt; o.y += o.vy * dt; o.a = Math.atan2(o.vy, o.vx); o.left -= 300 * dt; for (const f of G.foes) if (!o.got.includes(f) && canHit(f, q) && hyp(f.x - o.x, f.y - o.y) < f.r + 7) { o.got.push(f); hurt(G, f, o.d, q, ev); effect(G, f, s); } if (o.left <= 0) o.end = 1; }
    else if (o.m === 'lob') { o.u += dt / o.T; const u = Math.max(0, o.u); o.x = o.x0 + (o.x1 - o.x0) * u; o.y = o.y0 + (o.y1 - o.y0) * u - Math.sin(Math.min(1, u) * Math.PI) * 46; if (o.u >= 1) { o.end = 1; ev.push({ t: 'boom', x: o.x1, y: o.y1, r: q.sp, el: q.el, fw: o.fw }); blast(G, o.x1, o.y1, q.sp, s, o.d, ev); if (q.pool || q.cloud) G.pools.push({ x: o.x1, y: o.y1, r: q.sp * 0.9, t: 3.2, c: 0.3, d: (q.pool || q.cloud) * s.pw, s, stun: !!q.cloud, el: q.cloud ? 'do' : 'hi' }); } }
    else { const st = 105 * dt; o.z -= st; o.left -= st; const p = at(G.paths[o.p], o.z); o.x = p[0]; o.y = p[1]; o.a = (o.a || 0) - st / 11; for (const f of G.foes) if (!o.got.includes(f) && canHit(f, q) && hyp(f.x - o.x, f.y - o.y) < f.r + 14) { o.got.push(f); hurt(G, f, o.d, q, ev); effect(G, f, s); } if (o.left <= 0 || o.z < 4) { o.end = 1; ev.push({ t: 'boom', x: o.x, y: o.y, r: 24, el: 'ko' }); } }
  }
  // ---------- わざ ----------
  const spellCd = (G) => SPELL[G.spell].cd * (G.help === 'kaeru' ? 0.7 : 1);
  function cast(G) {
    if (G.sc > 0 || G.over || G.pick || !G.on || !G.foes.length) return null; const k = G.spell, ev = [], L = G.foes.filter((f) => f.y > -4); if (!L.length) return null; G.sc = spellCd(G); let o = null;
    if (k === 'inseki') { const f = L.slice().sort((a, b) => (G.paths[a.p].len - a.s) - (G.paths[b.p].len - b.s))[0]; o = { x: f.x, y: f.y }; for (const e of L) if (hyp(e.x - f.x, e.y - f.y) < 70) { const d = e.boss ? e.max * 0.09 : e.max * 0.7; e.sh = 0; e.under = false; hurt(G, e, d, { pen: 1 }, ev, true); } } else if (k === 'fubuki') for (const e of L) e.stun = Math.max(e.stun, e.boss ? 1.4 : 3); else if (k === 'kaze') for (const e of L) e.push = (e.push || 0) + (e.boss ? 40 : 110); else if (k === 'ouen') G.cheer = 7; else { G.coin += 40 + G.w * 5; G.apple = Math.min(G.max, G.apple + 1); }
    return { k, o, ev };
  }
  // ---------- 森のめぐみ ----------
  function offers(G) { const R = rng(G.seed * 3 + G.w * 41 + (G.gift || 0) * 7), els = BASE.filter((k) => open(G, k)), L = Object.keys(BOON).filter((k) => (T[k] ? els.includes(k) : true) && !(k === 'crit' && lvb(G, k) >= 3) && !(k === 'cheap' && lvb(G, k) >= 3) && !(k === 'rng' && lvb(G, k) >= 4) && !(k === 'slow' && lvb(G, k) >= 4) && !(k === 'coin' && lvb(G, k) >= 5)), o = []; while (o.length < 3) o.push(L.splice(Math.floor(R() * L.length), 1)[0]); return o; }
  function take(G, k) { if (G.pick) G.pick = false; else if (G.gift) G.gift--; if (k === 'apple') { G.apple += 4; G.max = Math.max(G.max, G.apple); } else if (k === 'gift') { const o = best(G, 90); if (o) return gift(G, o[0], o[1], true); G.coin += 150; } else G.boon[k] = lvb(G, k) + 1; G.ver++; return null; }
  // 道がいちばん長くとどくマス（おくりものと、自動プレイで使う）
  function reach(G, i, j, r) { const x = i * C + 20, y = j * C + 20; let n = 0; for (const P of G.paths) for (let s = 10; s < P.len; s += 14) { const q = at(P, s); if (hyp(q[0] - x, q[1] - y) < r) n++; } return n; }
  function cover(G) { const L = []; for (let j = 0; j < G.rows; j++) for (let i = 0; i < COLS; i++) if (free(G, i, j)) L.push(reach(G, i, j, 95) / G.paths.length); return L.sort((a, b) => b - a).slice(0, 10).reduce((a, b) => a + b, 0) / 10; }
  function best(G, r, noise) { let b = null, bs = -1; for (let j = 0; j < G.rows; j++) for (let i = 0; i < COLS; i++) if (free(G, i, j)) { const s = reach(G, i, j, r) * (1 + (noise ? (Math.random() - 0.5) * noise : 0)) + (G.tiles[key(i, j)] ? 5 : 0); if (s > bs) { bs = s; b = [i, j]; } } return b; }
  const starsOf = (G) => (G.over !== 'win' ? 0 : G.lost === 0 ? 3 : G.lost <= 4 ? 2 : 1);
  // 途中の保存。戦っている間は、その波がはじまる前のようすを残す（ui.js が、波の前に呼ぶ）
  const pack = (G) => ({ v: 1, n: G.S.n, run: G.run ? 1 : 0, place: G.S.place, seed: G.seed, rows: G.rows, help: G.help, spell: G.spell, w: G.w, c: Math.round(G.coin), a: G.apple, m: G.max, lo: G.lost, tr: G.tr, k: G.kills, sc: Math.round(G.sc), tw: G.tw.map((t) => [t.w.join('+'), t.lv, t.i, t.j]), rk: G.rocks.map((r) => [r.i, r.j]), bx: G.box ? 1 : 0, bo: G.boon, md: Object.keys(G.made), pk: G.pick ? 1 : 0, fl: G.flow ? 1 : 0, gf: G.gift || 0 });
  const valid = (d) => !!d && d.v === 1 && d.n > 0 && d.a > 0 && !!PLACES[d.place] && !!HELP[d.help] && !!SPELL[d.spell] && Array.isArray(d.tw) && d.tw.every((t) => String(t[0]).split('+').every((k) => T[k]));
  function unpack(d) { const G = newGame({ n: d.n, run: !!d.run, place: d.place, reach: d.n, seed: d.seed, rows: d.rows, help: d.help, spell: d.spell, tr: d.tr }); G.w = d.w; G.coin = d.c; G.apple = d.a; G.max = d.m; G.lost = d.lo || 0; G.kills = d.k || 0; G.sc = d.sc || 0; G.boon = { ...(d.bo || {}) }; G.rocks = G.rocks.filter((r) => d.rk.some((q) => q[0] === r.i && q[1] === r.j)); if (!d.bx) G.box = null; for (const k of d.md || []) G.made[k] = 1; for (const t of d.tw) add(G, t[0].split('+'), t[1], t[2], t[3]); G.pick = !!d.pk; G.flow = !!d.fl; G.gift = +d.gf || 0; G.bn = Math.floor(G.w / 4); G.next = G.w < G.S.waves ? wave(G, G.w + 1) : null; return G; }
  const api = { TUNE, C, COLS, VW, TAU, T, BASE, COMBO, M, B, F, PLACES, PER, HELP, SPELL, BOON, MAXLV, placeOf, spec, newGame, fuse, nameOf, mon, at, key, towerAt, rockAt, boxAt, free, open, costOf, stat, rangeOf, ghost, sellOf, buy, moveTo, sell, dig, openBox, canCall, call, step, spellCd, cast, offers, take, reach, best, starsOf, pack, unpack, valid, wave, rng, cl, hyp };
  root.Fort = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
