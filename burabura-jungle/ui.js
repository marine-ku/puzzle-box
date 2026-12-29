// ぶらぶらジャングル：画面（描画・操作・音・保存）。絵は art.js・art2.js・art3.js、動きとステージ作りは engine.js・boss.js
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, A = window.Art, B = window.Art2, C3 = window.Art3, BOSS = window.JungleBoss.BOSS, $ = (id) => document.getElementById(id), KEY = 'burabura-jungle-v1', GKEY = KEY + '-kage', TAU = Math.PI * 2;
  const fresh = () => ({ v: 1, ctl: 3, sound: true, music: true, line: true, kage: true, level: 1, stars: {}, won: {}, told: {}, met: {}, fail: {}, skip: {}, game: null, run: null, coin: 0, pace: 1, btn: 0, bud: -1, wear: { fur: 0, hat: 0, scarf: 0, trail: 0 }, have: {}, far: 0, stats: { plays: 0, jumps: 0, justs: 0, best: 0, falls: 0, runs: 0 } });
  let save = fresh(), st = null, busy = false;

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (!live(st)) return; if (st.run) save.run = E.pack(st); else { save.game = E.pack(st); save.level = st.level; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1; out.btn = out.btn ? 1 : 0; delete out.cling;
    for (const k of ['stats', 'stars', 'won', 'told', 'met', 'fail', 'skip', 'have', 'wear']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (s.ctl === undefined || s.ctl < 2) { delete out.told.tsuta; delete out.told.climb; out.stats.jumps = 0; } if (out.ctl !== 3) { out.ctl = 3; for (const k of Object.keys(out.told)) if (NEWS[k]) out.met[k] = 1; }
    for (const [k, L] of WEAR) if (!L[out.wear[k]] || !owned(out, k, out.wear[k])) out.wear[k] = 0; if (!(out.bud >= 0 && out.bud < 10 && hasBud(out, out.bud))) out.bud = -1;
    if (!E.valid(out.game) || out.game.u) out.game = null; if (!E.valid(out.run) || !out.run.u) out.run = null; if (!(out.level >= 1 && out.level < 1e5)) out.level = 1; out.level = Math.floor(out.level); return out;
  }
  const opened = (n) => n === 1 || !!save.stars[n - 1] || !!save.skip[n - 1], starSum = () => Object.values(save.stars).reduce((a, c) => a + c, 0);
  const hasBud = (s, i) => !!s.stars[i * E.PER + 6], beat = (i) => !!save.stars[i * E.PER + 12], topN = () => { let n = 1; while (opened(n + 1)) n++; return n; };

  // ---------- きせかえ：[種類, 一覧, ねだん] ----------
  const WEAR = [['fur', B.FURS, (i) => (B.FURS[i][1] === 0 ? 0 : B.FURS[i][1] === 1 ? 100 : 130), '毛の色'], ['hat', B.HATS, (i) => [0, 60, 60, 90, 90, 120, 120, 150, 150, 300][i], 'ぼうし'], ['scarf', B.SCARF, (i) => (i ? 40 : 0), 'マフラー'], ['trail', B.TRAILS, (i) => [0, 60, 60, 60, 90, 90, 90, 150, 150, 300][i], '光のあと']];
  function owned(s, k, i) { return WEAR.find((q) => q[0] === k)[2](i) === 0 || !!s.have[k + i]; }
  let lookC = null, lookK = ''; function look() { const w = save.wear, k = [w.fur, w.hat, w.scarf].join(); if (k !== lookK) { lookK = k; lookC = Object.assign(B.look(w.fur, w.scarf), { hat: w.hat }); } return lookC; }

  // ---------- ステージの名前と、はじめて出る物 ----------
  const GOAL = { reach: 'ゴールの花まで行きましょう', rescue: '迷子の3びきを見つけて、いっしょにゴール', climb: 'いちばん上まで、のぼりましょう', chase: '後ろからくる、あらしから逃げましょう' };
  const WAY = { drop: 'つり下がった実を落として、当てましょう', kick: '実に飛びながらさわって、飛ばしましょう', body: 'ふらふらのときに、飛びこみましょう' };
  const goalText = (g) => (g.boss ? WAY[g.boss.way] : g.lava !== null ? '溶岩より早く、のぼりましょう' : g.run ? 'つぎの花まで行きましょう' : GOAL[g.kind]);
  const KINDS = { reach: '', rescue: 'たすける', climb: 'のぼる', chase: 'おいかけっこ', boss: 'ボス' };
  const VINES = {
    v: ['つた', 'いちばんふつうのつたです。下のほうほど、大きくゆれます'], long: ['長いつた', '白い花が目じるしです。上り下りして、ちがう道へ行けます'], rest: ['ちょうちんのつた', '落ちたときは、ここからやり直せます'], kabuto: ['カブトムシのつた', 'つたごと、左右に動きます。目あての近くに来たら飛びましょう'], gomu: ['ゴムのつた', '<b>とても高く</b>はね上がります。上の道へ行くときに'], take: ['しなる竹', '下から生えています。しなって、もどる勢いで飛びます'], haguruma: ['回る歯車', 'つかまると、ぐるぐる回ります。行きたいほうを向いたら飛びましょう'],
    kire: ['切れるつた', 'つかまると、<b>3秒ほどで切れます</b>。赤くふるえたら、すぐに飛びましょう。少したつと、また生えます'], hikari: ['光るつた', '光っている間だけ、つかまれます。ちかちかしたら、もうすぐ消えます。つかまっていれば落ちません'], tsuna: ['すべり綱', 'つかまると、先まですべります。スピードがついたら飛びましょう'], omoi: ['重い実のつた', 'つかまっていると下がり、<b>石の戸が開きます</b>'], nagare: ['流れ星', 'つかまると、先のほうまで運んでくれます']
  };
  const NEWS = {
    tsuta: ['つたで ぶらぶら', '画面を<b>ポンとタップ</b>すると飛びます。つたの近くに来ると、<b>ひとりでにつかまります</b>。点線は、いま飛んだときの道です。<b>黄色</b>になったら、とどきます。'],
    climb: ['のぼる・おりる', '<b>上下になぞる</b>と、つたを上り下りします。<b>左右になぞる</b>と、ゆれが大きくなって、遠くへ飛べます。なぞった指をはなしても、落ちたり飛んだりしません。'],
    route: ['道をえらぶ', '道は上・まん中・下に分かれています。どのつたへ飛ぶかは自由です。<b>「地図」</b>で、ひかりの実の場所を見て、行く道を決めましょう。'],
    hana: ['ばねの花', '上から落ちると、<b>高くはね上がります</b>。上の道へ行くときに使えます。'],
    hane: ['道具：はね', '空中で、もう一度とべます。道具は<b>1つだけ</b>持てます。右下のボタンで使います。'],
    rescue: ['迷子をたすける', '動物が3びき、かごに入っています。さわると助けられます。<b>3びきそろうと、ゴールの花が開きます。</b>'],
    toge: ['とげとげの実', 'さわると、ハートが1つ減ります。上をこえるか、下をくぐりましょう。'],
    noboru: ['木のてっぺんへ', 'つたの上のほうまで上ってから、となりのつたへ飛びます。<b>高く、高く</b>のぼりましょう。'],
    tane: ['道具：つたのたね', '空中で使うと、その場につたが生えて<b>つかまります</b>。落ちそうなときや、道のない所を通りたいときに。'],
    arashi: ['あらしが来る！', '後ろから、黒いあらしの雲が追いかけてきます。追いつかれると、ハートが1つ減ります。'],
    kasa: ['道具：はっぱのかさ', '空中で使うと3秒間、<b>ゆっくり落ちます</b>。その間は、左右になぞると動けます。'],
    run: ['どこまでもジャングル', '終わりのないジャングルです。花に着くたびに、<b>パワーを1つ</b>えらべます。ハートがなくなるまで、どこまで行けるでしょうか。']
  };
  const BNEWS = {
    ino: 'かべにぶつかって目を回したときが、ねらいどきです。低い所にいると、つき上げられます。', wani: '真下から飛び上がってきます。ねらわれたら、となりへ飛びましょう。3回ねらったあと、口をあけて休みます。', hachi: 'まっすぐ飛んできます。つかれて下りてきたら、近くの実にさわって飛ばしましょう。', panda: '竹を3本なげたあと、ふらふらになります。', kyojin: '赤く光った所に、石の柱が落ちます。ひたいの宝石が光ったら、飛びこみましょう。', kaeru: '長い舌をのばします。低い所と、同じ所にいるのはあぶないです。', kumo: '糸で真下におりてきます。上にいるときは、ねらわれた所からはなれましょう。', washi: '横から、すばやく飛んできます。ねらわれた高さから、はなれましょう。', tokage: '火の玉を3つなげます。どれも、いまいる所をねらってきます。', hebi: '光った所に、かみなりを落とします。2本のときもあります。'
  };
  const newsOf = (k) => { if (NEWS[k]) return NEWS[k]; const [a, b] = k.split(':'); if (a === 'v') return [VINES[b][0], VINES[b][1] + '。']; if (a === 'f') return [B.FOE[b][0], B.FOE[b][1] + '。']; return [BOSS[b].name, `${WAY[BOSS[b].way].replace('、当てましょう', '、<b>4回</b>当てましょう').replace('、飛ばしましょう', '、<b>4回</b>当てましょう').replace('、飛びこみましょう', '、<b>4回</b>飛びこみましょう')}。${BNEWS[b]}`]; };
  const newsKey = (g) => (g.run ? 'run' : g.boss ? 'b:' + g.boss.id : g.sp.news || '');
  const wOf = (n) => Math.floor((n - 1) / E.PER), kOf = (n) => (n - 1) % E.PER + 1, wName = (w) => (E.WORLDS[w] ? E.WORLDS[w].name : `おくのジャングル${w > 10 ? ' ' + (w - 9) : ''}`), nm = (n) => `${wName(wOf(n))} ${kOf(n)}`;
  const kindOf = (n) => E.specOf(n).kind;

  // ---------- 画面の大きさ・景色 ----------
  let W = 0, H = 0, dpr = 1, Z = 1, VW = 470, VH = 800, stamps = {}, back = {}, drawnAt = 0, clock = 0, shake = 0, cx = 0, cy = 0;
  const cv = $('board'), ctx = cv.getContext('2d', { alpha: false }), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);   /* 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる） */
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); stamps = {}; back = {}; zoom(); if (st) aim(1);
  }
  function zoom() { const want = st && st.boss ? 690 : 470; Z = Math.max(W / want, H / (st && st.boss ? 1150 : 1000)); if (st && st.boss) Z = Math.min(W / want, H / 720); VW = W / Z; VH = H / Z; }
  // 同じ絵は1回だけ描いて使い回す
  function stamp(key, w, h, f, oy) { let s = stamps[key]; if (!s) { const ks = Object.keys(stamps); if (ks.length > 110) stamps = {}; const k = Z * dpr; s = document.createElement('canvas'); s.width = Math.ceil(w * k); s.height = Math.ceil(h * k); const g = s.getContext('2d'); g.scale(k, k); g.translate(w / 2, oy === undefined ? h / 2 : oy); f(g); s.W = w; s.H = h; s.oy = oy === undefined ? h / 2 : oy; stamps[key] = s; } return s; }
  const put = (s, x, y, z) => { z = z || 1; ctx.drawImage(s, x - s.W * z / 2, y - s.oy * z, s.W * z, s.H * z); };
  const putR = (s, x, y, a, z) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); put(s, 0, 0, z); ctx.restore(); };
  // 奥の景色は少しあらい絵で足りる（もやの中なので）
  function layer(key, w, h, f, q, alpha) { let s = back[key]; if (!s) { const k = Z * dpr * q; s = document.createElement('canvas'); s.width = Math.round(w * k); s.height = Math.round(h * k); const g = s.getContext('2d', { alpha }); g.scale(s.width / w, s.height / h); f(g); s.W = w; s.H = h; back[key] = s; } return s; }
  const hash = (n) => { let t = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B); t ^= t >>> 13; t = Math.imul(t, 0xC2B2AE35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const palFor = (w, k) => B.palOf(E.WORLDS[w].id, k), pal = () => palFor(st.w, st.run ? (st.level * 5) % 12 + 1 : kOf(st.level));

  // ---------- カメラ：進む向きを広く見せる ----------
  let peek = 0, peekMax = 0;
  function aimAt(x, y, f) { if (st.boss) { x = x * 0.6 + st.boss.x * 0.4; f = 0; } const mx = st.W + 60 - VW, my = st.H + (st.boss ? 34 : 60) - VH; return [mx < -60 ? (st.W - VW) / 2 : Math.max(-60, Math.min(mx, x - VW * (0.5 - 0.14 * f))), Math.max(-190, Math.min(my, y - VH * 0.45))]; }
  function aim(k) { const p = st.p, t = aimAt(p.x, p.y + 20, p.face); if (peek > 0) { const u = 1 - peek / peekMax, e = u < 0.18 ? 0 : (u - 0.18) / 0.82, s = e * e * (3 - 2 * e), g = aimAt(st.goal.x, st.goal.y, 0); cx = g[0] + (t[0] - g[0]) * s; cy = g[1] + (t[1] - g[1]) * s; return; } cx += (t[0] - cx) * k; cy += (t[1] - cy) * Math.min(1, k * 1.5); }

  // ---------- 描く ----------
  let trail = [], fxHang = 1, fxAng = 0, fxMood = 0, spinA = 0, tint = '', deco = null;
  const LOOSE = { take: 1, haguruma: 1, tsuna: 1, nagare: 1, kabuto: 1, tane: 1 };
  function scenery() {   // つたをつるす柱と枝の場所（ステージごとに1回だけ決める）
    const T = [], L = [], C = pal(), bare = C.tr === 'none'; if (!st.boss) for (const v of st.vines) { if (LOOSE[v.k]) continue; let t = T.find((q) => Math.abs(q.x - v.x) < 128 && Math.abs(q.x - v.x) > 34); if (!t) { t = { x: v.x + (hash(v.x) < 0.5 ? -1 : 1) * (70 + hash(v.y0) * 24), w: 40 + hash(v.x * 3) * 20 }; if (st.kind === 'climb') t.x = v.x < 200 ? 24 + hash(v.x) * 12 : v.x > 330 ? 500 : 30; T.push(t); } L.push({ x: v.x0, y: v.y0, t: bare ? v.x0 : t.x, s: Math.floor(hash(v.x + v.y) * 3) }); }
    else for (const x of [22, 733]) T.push({ x, w: 62 }); deco = { T: bare ? [] : T, B: L, bare };
  }
  // 景色は点の数をぴったり合わせて写す（のばしたり重ねたりしないほうが、ずっと軽い）
  function blit(s, x, y) { ctx.drawImage(s, Math.round(x), Math.round(y)); }
  function drawBack(p) {
    const K = Z * dpr, w = 560, h = VH * 1.12, f = layer('far', w, h, (g) => { B.far(g, w, h, p); if (!p.k || p.k === 'taki' || p.k === 'hana' || p.k === 'take' || p.k === 'iseki' || p.k === 'yuyake') rays(g, w, h, p); }, 1, false), m = layer('mid', 640, h, (g) => B.mid(g, 640, h, p), 1, true), v = Math.max(0, Math.min(1, (cy + 190) / Math.max(1, st.H + 250 - VH))), oy = -v * (h - VH) * K;
    ctx.setTransform(1, 0, 0, 1, 0, 0); let x = -Math.round((cx * 0.16 * K) % f.width); if (x > 0) x -= f.width; for (; x < cv.width; x += f.width) blit(f, x, oy);
    x = -Math.round((cx * 0.42 * K) % m.width); if (x > 0) x -= m.width; for (; x < cv.width; x += m.width) blit(m, x, oy); ctx.setTransform(K, 0, 0, K, 0, 0);
  }
  // 木もれ日（奥の景色にいっしょに描いておく）
  function rays(g, w, h, p) { const r = A.rng(4); for (let k = 0; k < 6; k++) { const x = w * (0.32 + r() * 0.62), b = 18 + r() * 40, d = h * 0.3; g.globalAlpha = 0.14 + r() * 0.16; A.P(g, [[x, 0], [x + b * 0.5, 0], [x - d + b * 1.6, h * 0.86], [x - d - b * 0.5, h * 0.86]], A.V(g, 0, 0, 0, h * 0.86, [p.sun, p.sun + '00'])); } g.globalAlpha = 1; }
  const VC = B.VC;
  function vinePic(v, i) {
    const p = st.p, on = p.on === i && !p.dead; if (v.k === 'take') return bamboo(v, on); if (v.k === 'haguruma') { if (on) { if (v.of === undefined) v.of = (v.va || 0) - v.th; v.va = v.th + v.of; } else { v.of = undefined; v.va = (v.va || 0) + v.dir * 1.2 * (clock - (v.vc || clock)); } v.vc = clock; putR(stamp('gear', 230, 230, (g) => B.gear(g, 92)), v.x, v.y, -v.va, v.l / 92); return; } if (v.k === 'tsuna') return rope(v, on);
    let al = 1, jx = 0; if (v.br > 0) { if (v.br > 0.6) { A.L(ctx, [[v.x, v.y - 8], [v.x + 3, v.y + 26]], VC.kire[0], 7); return; } al = 1 - v.br / 0.6; }
    if (v.k === 'kire' && on) { const u = p.hang / (E.BREAK * st.mod.hang); if (u > 0.55 && !p.idle) jx = Math.sin(clock * 60) * 2.4 * u; }
    if (v.k === 'hikari') { const L = E.lit(v, st.t); al = L ? (E.lit(v, st.t + 0.8) ? 1 : 0.55 + 0.45 * Math.sin(clock * 22)) : on ? 0.8 : 0.2; }
    const th = on ? v.th : v.th + (calm ? 0 : Math.sin(clock * 1.1 + v.x0) * 0.022), s = Math.sin(th), k = Math.cos(th), X = v.x + jx; let c = VC[v.k] || VC.v, ex, ey, mx, my, hx = 0, hy = 0; if (jx && Math.sin(clock * 24) > 0) c = ['#7a1c1c', '#f0604a', '#ffd0b0', c[3], c[4]];
    if (v.k === 'omoi') { A.L(ctx, [[v.x0, v.y0 - 8], [v.x, v.y]], '#4a2418', 6); A.L(ctx, [[v.x0, v.y0 - 8], [v.x, v.y]], '#b08040', 3); }
    if (al < 1) ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(X, v.y - (v.k === 'nagare' || v.k === 'kabuto' ? 0 : 8));
    if (on) { hx = X + s * p.r; hy = v.y + k * p.r; const bow = Math.max(-14, Math.min(14, v.w * 4)); ctx.quadraticCurveTo(X + s * p.r / 2 - bow * k, v.y + k * p.r / 2 + bow * s, hx, hy); const rest = v.l - p.r, a2 = th * 0.55 - Math.max(-0.7, Math.min(0.7, v.w * 0.22)); mx = hx + Math.sin(th) * rest * 0.4; my = hy + Math.cos(th) * rest * 0.4; ex = hx + Math.sin(a2) * rest; ey = hy + Math.cos(a2) * rest; ctx.quadraticCurveTo(mx, my, ex, ey); }
    else { ex = X + s * v.l; ey = v.y + k * v.l; const b = Math.max(-26, Math.min(26, v.w * 9)) + Math.sin(clock * 1.3 + v.y0) * 3; mx = X + s * v.l * 0.5 + b * k; my = v.y + k * v.l * 0.5 - b * s; ctx.quadraticCurveTo(mx, my, ex, ey); }
    const w0 = v.k === 'long' ? 10 : v.k === 'gomu' ? 13 : v.k === 'kire' ? 7 : 9; ctx.lineCap = 'round'; if (v.k === 'hikari' && al > 0.5) { ctx.strokeStyle = '#5ff0d055'; ctx.lineWidth = 24; ctx.stroke(); } ctx.strokeStyle = c[0]; ctx.lineWidth = w0; ctx.stroke(); ctx.strokeStyle = c[1]; ctx.lineWidth = w0 * 0.63; ctx.stroke(); ctx.save(); ctx.translate(-1.1, 0); ctx.strokeStyle = c[2]; ctx.lineWidth = v.k === 'gomu' ? 3 : 1.7; ctx.stroke(); ctx.restore();
    const lf = stamp('lf' + v.k, 40, 24, (g) => { if (v.k === 'gomu') { A.E(g, 0, 0, 8, 8, VC.gomu[0]); A.E(g, 0, 0, 5.6, 5.6, VC.gomu[4]); } else if (v.k === 'nagare') A.star(g, 0, 0, 7, VC.nagare[4]); else A.leaf(g, 0, 0, v.k === 'kire' ? 12 : 17, 0.45, c[3], c[4]); }), n = Math.floor(v.l / (v.k === 'kire' ? 48 : v.k === 'gomu' ? 42 : 34));
    for (let q = 1; q < n; q++) { const d = q / n * v.l; let x, y; if (on && d < p.r) { x = X + s * d; y = v.y + k * d; } else if (on) { const u = (d - p.r) / Math.max(1, v.l - p.r); x = (1 - u) * (1 - u) * hx + 2 * u * (1 - u) * mx + u * u * ex; y = (1 - u) * (1 - u) * hy + 2 * u * (1 - u) * my + u * u * ey; } else { const u = d / v.l; x = (1 - u) * (1 - u) * X + 2 * u * (1 - u) * mx + u * u * ex; y = (1 - u) * (1 - u) * v.y + 2 * u * (1 - u) * my + u * u * ey; } if (q % 2) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); put(lf, 0, 0); ctx.restore(); } else put(lf, x, y); }
    if (v.k === 'long') { const f = stamp('hana', 30, 30, (g) => { for (let a = 0; a < 5; a++) A.E(g, Math.cos(a * TAU / 5) * 6, Math.sin(a * TAU / 5) * 6, 5.4, 5.4, '#fff'); A.E(g, 0, 0, 4, 4, '#ffcf3a'); }); put(f, ex, ey); }
    if (v.k === 'rest') putR(stamp(st.rest === i ? 'lanOn' : 'lanOff', 160, 170, (g) => A.lantern(g, st.rest === i), 72), ex, ey, -th * 0.5);
    if (v.k === 'tane') put(stamp('puff', 70, 80, A.puffball, 70), v.x, v.y); if (v.k === 'omoi') put(stamp('omoi', 64, 70, B.heavy), ex, ey + 14); if (al < 1) ctx.globalAlpha = 1;
    if (v.k === 'kabuto') { ctx.save(); ctx.translate(v.x, v.y - 4); ctx.rotate(Math.max(-0.4, Math.min(0.4, (v.vx || 0) * 0.002))); B.beetle(ctx, clock); ctx.restore(); }
    if (v.k === 'nagare') { ctx.save(); ctx.translate(v.x, v.y); if ((v.vx || 0) < -20) ctx.scale(-1, 1); put(stamp(on ? 'star1' : 'star0', 260, 120, (g) => { g.translate(60, 0); B.meteor(g, on); }), -60, 0); ctx.restore(); }
  }
  function bamboo(v, on) {   // 下から生えて、しなる
    const th = v.th + (calm || on ? 0 : Math.sin(clock * 0.9 + v.x) * 0.012), tx = v.x + Math.sin(th) * v.l, ty = v.y - Math.cos(th) * v.l, mx = v.x + Math.sin(th) * v.l * 0.22, my = v.y - v.l * 0.55, at = (u) => [(1 - u) * (1 - u) * v.x + 2 * u * (1 - u) * mx + u * u * tx, (1 - u) * (1 - u) * v.y + 2 * u * (1 - u) * my + u * u * ty];
    for (const [w, c, d] of [[21, '#33601f', 0], [15.5, '#84c24e', 0], [4, '#d0ee9a', -4]]) { ctx.beginPath(); ctx.moveTo(v.x + d, v.y); ctx.quadraticCurveTo(mx + d, my, tx + d, ty); ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
    for (let i = 1; i < 9; i++) { const q = at(i / 9), e = at(i / 9 + 0.01), a = Math.atan2(e[0] - q[0], q[1] - e[1]); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(a); A.R(ctx, -11.5, -3, 23, 6, 3, '#33601f'); A.R(ctx, -9, -2, 18, 2.4, 1, '#e2f8b8'); ctx.restore(); if (i > 3) putR(stamp('ba' + (i & 1), 90, 60, (g) => { const s = i & 1 ? 1 : -1; for (const b of [-0.5, 0, 0.5]) A.leaf(g, 0, 0, 38, (s > 0 ? 0 : Math.PI) + b + 0.3 * s, '#4f9a34', '#a2dc68', 0.16); }), q[0], q[1], a); }
  }
  function rope(v, on) {   // すべり綱
    const x1 = v.x + v.ux * v.l, y1 = v.y + v.uy * v.l; for (const [x, y] of [[v.x - 16, v.y - 8], [x1 + 16, y1 + 8]]) { A.R(ctx, x - 9, y - 26, 18, st.H - y + 30, 6, '#4a2c22'); A.R(ctx, x - 5.5, y - 23, 11, st.H - y + 26, 4, '#a0683f'); A.E(ctx, x, y - 26, 12, 9, '#d8a070'); }
    const q = on ? st.p.r : 0, sag = on ? 10 : 4, hx = v.x + v.ux * q, hy = v.y + v.uy * q + sag * Math.sin(Math.PI * q / v.l); for (const [w, c] of [[7, '#4a2c22'], [3.6, '#f0cfa0']]) { ctx.beginPath(); ctx.moveTo(v.x - 16, v.y - 6); if (on) { ctx.lineTo(hx, hy); ctx.lineTo(x1 + 16, y1 + 8); } else ctx.quadraticCurveTo((v.x + x1) / 2, (v.y + y1) / 2 + 10, x1 + 16, y1 + 8); ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); }
    if (on) { ctx.save(); ctx.translate(st.p.x, st.p.y); B.handle(ctx); ctx.restore(); } else for (const u of [0.05, 0.36, 0.66]) put(stamp('handle', 40, 50, (g) => { g.translate(0, 8); B.handle(g); }), v.x + v.ux * v.l * u, v.y + v.uy * v.l * u + 16);
  }
  function monkey() {
    const p = st.p; if (p.dead) return; if (p.inv > 0 && Math.floor(clock * 14) % 2) return; const on = p.on >= 0, v = on ? st.vines[p.on] : null, x = p.x + p.ox, y = p.y + p.oy, reach = !on && (p.vy > -120 || p.glide > 0), still = v && (v.k === 'haguruma' || v.k === 'tsuna');
    const mood = p.inv > 0.9 ? 'hurt' : fxMood > 0 ? 'happy' : !on && p.vy > 520 ? 'oh' : '';
    const o = { hang: fxHang, cl: on ? Math.sin(p.r * 0.09) * Math.min(1, Math.abs(p.cl) / 60) : 0, leg: on ? (still ? 0.5 : Math.max(-1.6, Math.min(1.6, -v.w * p.face * 0.8))) + Math.sin(clock * 2) * 0.12 : 0, wind: Math.min(1, Math.hypot(p.vx, p.vy) / 420), t: clock, mood, hands: true, look: look() };
    if (p.glide > 0) { ctx.save(); ctx.translate(x, y - 12); ctx.rotate(p.vx * 0.0006); put(stamp('kasaBig', 130, 110, (g) => { g.scale(2.7, 2.7); A.item(g, 'kasa'); }), 0, -26); ctx.restore(); }
    if (st.mod.guard > 0) put(stamp('guard', 120, 140, (g) => { A.glow(g, 0, 0, 56, '#fff6b0ff', 0.6); g.beginPath(); g.ellipse(0, 0, 44, 56, 0, 0, TAU); g.strokeStyle = '#fff2a0cc'; g.lineWidth = 3; g.stroke(); }), x, y + 30, 1 + Math.sin(clock * 3) * 0.03);
    ctx.save(); ctx.translate(x, y);
    if (on) { ctx.rotate(-fxAng); ctx.scale(p.face * 0.62, 0.62); A.moku(ctx, o); }
    else { ctx.translate(0, 34); ctx.rotate(reach && !spinA ? Math.max(-0.5, Math.min(0.5, p.vx * 0.0009)) : spinA * p.face + Math.max(-0.4, Math.min(0.4, p.vx * 0.0007))); ctx.translate(0, -34); ctx.scale(p.face * 0.62, 0.62); A.moku(ctx, o); }
    ctx.restore();
  }
  // 迷子は、1ぴき目がその場所の動物。2ひき目からは、ほかの場所の動物
  const cageOf = (g, q) => (q.k === 0 ? (g.w || 0) : ((g.w || 0) * 3 + q.k * 4) % 10 === (g.w || 0) ? ((g.w || 0) + q.k) % 10 : ((g.w || 0) * 3 + q.k * 4) % 10);
  const NAMED = (k) => stamp('nm' + k, 220, 40, (g) => { const s = k[0] === 'v' ? VINES[k.slice(2)][0] : B.FOE[k.slice(2)][0], w = s.length * 17 + 26; A.R(g, -w / 2, -15, w, 30, 15, '#17332bdd'); A.T(g, s, 0, 6, 16, '#fff2a0'); });
  function render(dt) {
    const p = st.p, C = pal(); if (peek > 0) aim(1); else aim(1 - Math.exp((st.boss ? -7 : -4.2) * dt)); const sx = shake && !calm ? Math.sin(clock * 70) * shake * 9 : 0; if (!deco) scenery();
    const on = p.on >= 0, hv = on && st.vines[p.on], flat = hv && (hv.k === 'take' || hv.k === 'haguruma' || hv.k === 'tsuna'); fxHang += ((on || p.vy > -120 || p.glide > 0 ? 1 : 0) - fxHang) * Math.min(1, dt * 16); const want = on && !flat ? hv.th - hv.w * 0.1 : 0; fxAng += (want - fxAng) * Math.min(1, dt * 12); fxMood = Math.max(0, fxMood - dt); if (spinA > 0) { spinA += dt * 11; if (spinA > TAU || on) spinA = 0; } else if (p.spin && !on) { spinA = 0.01; p.spin = 0; }
    const K = Z * dpr; ctx.setTransform(K, 0, 0, K, 0, 0); drawBack(C); ctx.setTransform(K, 0, 0, K, (-cx + sx) * K, -cy * K);
    const x0 = cx - 60, x1 = cx + VW + 60, y0 = cy - 60, y1 = cy + VH + 60, see = (q, m) => q.x > x0 - (m || 0) && q.x < x1 + (m || 0) && q.y > y0 - (m || 0) && q.y < y1 + (m || 0), tag = st.run || !st.sp ? '' : st.sp.news || '';
    // 柱と枝
    for (const t of deco.T) { if (t.x < x0 - 40 || t.x > x1 + 40) continue; const s = layer('tr' + Math.round(t.w / 7), t.w + 30, 420, (g) => B.pillar(g, t.w / 2 + 15, t.w, 420, C, Math.round(t.w)), 1, true), X = (t.x - s.W / 2 - cx + sx) * K; ctx.setTransform(1, 0, 0, 1, 0, 0); for (let i = Math.floor(cy * K / s.height); i * s.height < Math.min(cy + VH, st.H + 20) * K; i++) blit(s, X, i * s.height - Math.round(cy * K)); ctx.setTransform(K, 0, 0, K, (-cx + sx) * K, -cy * K); }
    if (!deco.bare) for (const b of deco.B) { if (!see(b, 120) && !see({ x: b.t, y: b.y }, 40)) continue; ctx.beginPath(); ctx.moveTo(b.t, b.y + 26); ctx.quadraticCurveTo((b.t + b.x) / 2, b.y - 4, b.x + (b.x > b.t ? 18 : -18), b.y - 12); ctx.lineCap = 'round'; ctx.strokeStyle = C.trunk[1]; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = C.trunk[0]; ctx.lineWidth = 9; ctx.stroke(); }
    if (st.boss) bossBack(C, x0, x1, y0);
    for (const q of st.falls) if (q.x > x0 - 80 && q.x < x1 + 80) fallPic(q, y0, y1);
    for (const v of st.vines) if (v.k === 'haguruma' && v.x > x0 - 120 && v.x < x1 + 120) { A.R(ctx, v.x - 9, y0, 18, v.y - y0, 0, '#5a5038'); A.R(ctx, v.x - 5, y0, 10, v.y - y0, 0, '#9a8c62'); }
    for (const q of st.springs) if (see(q, 120)) { const k = Math.max(0, 1 - (clock - (q.at || -9)) * 3), z = k * Math.sin(k * 14); if (k > 0) { ctx.save(); ctx.translate(q.x, q.y); A.spring(ctx, z); ctx.restore(); } else put(stamp('spring', 100, 170, (g) => A.spring(g, 0), 40), q.x, q.y); }
    st.vines.forEach((v, i) => { if (v.k === 'tsuna' ? v.x < x1 + 40 && v.x + v.ux * v.l > x0 - 40 : v.x > x0 - 170 && v.x < x1 + 170 && (v.k === 'take' || v.k === 'omoi' || v.y - 100 < y1 && v.y + v.l > y0)) vinePic(v, i); });
    if (!st.boss) for (const b of deco.B) if (see(b, 90)) put(stamp('bunch' + b.s, 220, 150, (g) => B.topPic(g, C, b.s)), b.x, b.y - 14);
    if (st.dark && !st.boss) darkPic(x0, y0);
    for (const d of st.doors) if (d.x > x0 && d.x < x1) { const u = d.q * (st.H + 40); if (d.q < 1) for (const [y, s] of [[-200 - u, 0], [st.H / 2 + u, 1]]) { const h = st.H / 2 + 200; if (y < y1 && y + h > y0) { const m = stamp('door', 60, 400, (g) => B.door(g, 400), 0); for (let k = 0; k * 400 < h; k++) if (y + k * 400 < y1 && y + k * 400 + 400 > y0) put(m, d.x, y + k * 400); if (s === 0 && d.q < 0.05) { A.T(ctx, '重い実のつたで', d.x, Math.max(cy + 210, 300), 15, '#fff', '#17332b'); A.T(ctx, 'ひらきます', d.x, Math.max(cy + 230, 320), 15, '#fff', '#17332b'); } } } }
    for (const q of st.coins) if (!q.got && see(q)) { const w = Math.abs(Math.cos(clock * 2.6 + q.x)); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(0.25 + w * 0.75, 1); put(stamp('coin', 26, 26, (g) => A.coin(g, 1)), 0, 0); ctx.restore(); }
    for (const q of st.thorns) if (see(q)) putR(stamp('toge', 72, 72, (g) => A.thorn(g, q.r)), q.x, q.y, Math.sin(clock * 1.5 + q.x) * 0.12);
    for (const f of st.foes) if (f.x > x0 - 320 && f.x < x1 + 320 && f.y > y0 - 520 && f.y < y1 + 160) { const q = E.foeAt(f, st.t * st.mod.calm); foePic(f, q, y1); if (tag === 'f:' + f.k && f.k !== 'hi' && f.k !== 'wani') put(NAMED(tag), q.x, q.y - (f.k === 'maruta' ? 96 : 58)); else if (tag === 'f:' + f.k) put(NAMED(tag), f.x, st.H - 46); }
    for (const q of st.fruits) if (!q.got && see(q)) { const b = Math.sin(clock * 2.4 + q.x) * 3; put(stamp('fruit', 96, 96, (g) => { A.glow(g, 0, 0, 46, '#ffc24aff', 0.8); A.fruit(g, 1.35); }), q.x, q.y + b); }
    for (const q of st.items) if (!q.got && see(q)) { const b = Math.sin(clock * 2 + q.y) * 3; put(stamp('it' + q.k, 66, 66, (g) => { A.E(g, 0, 0, 27, 27, '#ffffff66'); A.E(g, 0, 0, 23, 23, '#ffffff88'); g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.strokeStyle = '#ffffff'; g.lineWidth = 2.6; g.stroke(); A.item(g, q.k); }), q.x, q.y + b); }
    for (const q of st.cages) if (!q.got && see(q)) { ctx.save(); ctx.translate(q.x, q.y - 14); ctx.rotate(Math.sin(clock * 1.6 + q.x) * 0.06); A.cage(ctx, (g) => B.friend(g, cageOf(st, q), clock), clock); ctx.restore(); }
    if (tag[0] === 'v') for (const v of st.vines) if (v.k === tag.slice(2)) { const y = v.k === 'take' ? v.y - v.l - 26 : v.k === 'haguruma' ? v.y - v.l - 34 : v.k === 'tsuna' ? v.y - 58 : v.y - 52; if (see({ x: v.x, y })) put(NAMED(tag), Math.max(cx + 80, Math.min(cx + VW - 80, v.x)), Math.max(y, cy + 150)); }
    if (!st.boss && see(st.goal, 90)) { const left = st.cages.some((q) => !q.got), g = st.goal; ctx.save(); ctx.translate(g.x, g.y); if (!left) put(stamp('ggl', 260, 260, (q) => A.glow(q, 0, 0, 125, '#fff2a0ff', 0.9)), 0, 0, 1 + Math.sin(clock * 2) * 0.05); ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(34, 160, 6, Math.max(200, st.H - g.y)); ctx.stroke(); ctx.rotate(Math.sin(clock * 0.8) * 0.08); if (left) { ctx.rotate(-0.1); ctx.scale(0.62, 0.62); } A.flower(ctx, clock, left ? 0.55 : 1); ctx.restore(); }
    if (st.boss) bossFront(C);
    // 助けた動物と、連れてきたなかまは、うしろをついてくる
    const pets = st.cages.filter((q) => q.got); if (save.bud >= 0) pets.unshift(budP); if (pets.length) { const hx = p.x, hy = p.y + 30, l = trail[0]; if (!p.dead && (!l || Math.hypot(l[0] - hx, l[1] - hy) > 9)) { trail.unshift([hx, hy]); if (trail.length > 46) trail.pop(); } pets.forEach((q, i) => { const t = trail[Math.min(trail.length - 1, 6 + i * 5)]; if (!t) return; if (q.px === undefined && q === budP) { q.px = t[0]; q.py = t[1]; } q.px = q.px === undefined ? q.x : q.px + (t[0] - 8 - q.px) * Math.min(1, dt * 10); q.py = q.py === undefined ? q.y : q.py + (t[1] - q.py) * Math.min(1, dt * 10); ctx.save(); ctx.translate(q.px, q.py + Math.sin(clock * 5 + i) * 3); ctx.scale(0.86 * p.face, 0.86); B.friend(ctx, q === budP ? save.bud : cageOf(st, q), clock); ctx.restore(); }); }
    if (kage && !st.boss) kagePic();
    // ぴったりジャンプの光のあと
    if (glint.length) { for (let i = 0; i < glint.length; i++) { const q = glint[i]; ctx.globalAlpha = Math.max(0, 1 - q.t / 0.55) * 0.5; ctx.beginPath(); ctx.arc(q.x, q.y, 15 * (1 - q.t / 0.7), 0, TAU); ctx.fillStyle = q.c; ctx.fill(); } ctx.globalAlpha = 1; }
    guide(dt); monkey(); if (st.lava !== null) lavaPic(x0, x1, y1); else if (!st.boss) ground(C, x0, x1, y1); if (st.storm !== null) stormPic(y0, y1); if (st.wind) windPic();
    for (const q of parts) { ctx.globalAlpha = Math.max(0, 1 - q.t / q.max); if (q.leaf) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r + q.t * 3); ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.2, 0, 0, TAU); ctx.fillStyle = q.c; ctx.fill(); ctx.restore(); } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.z || 4, 0, TAU); ctx.fillStyle = q.c; ctx.fill(); } } ctx.globalAlpha = 1;
    if (!calm) motes(C); for (const q of pops) { const u = Math.min(1, q.t * 7); ctx.globalAlpha = Math.max(0, Math.min(1, (0.95 - q.t) * 4)); A.T(ctx, q.s, Math.max(cx + 100, Math.min(cx + VW - 100, q.x)), q.y - 26 * q.t - 8, (q.z || 20) * (0.7 + u * 0.3), q.c || '#fff', '#17332b'); } ctx.globalAlpha = 1;
    if (!peek) hint(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); hudPic();
  }
  const budP = {};
  // ただよう物：光・花びら・火の粉・雨・星
  function motes(C) {
    if (C.k === 'numa') { ctx.strokeStyle = '#dff2ff77'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 26; i++) { const x = cx + ((hash(i) * 900 - clock * 70 - cx) % VW + VW) % VW, y = cy + ((hash(i + 40) * 900 + clock * 620 - cy) % VH + VH) % VH; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 24); } ctx.stroke(); return; }
    const k = C.k, up = k === 'hana' || k === 'yuyake' ? -1 : 1; for (let i = 0; i < 12; i++) { const x = cx + ((hash(i) * 900 + clock * (6 + i) - cx * 0.9) % VW + VW) % VW, y = cy + ((hash(i + 40) * 900 - up * clock * (k === 'hi' ? 34 : 9 + i * (up < 0 ? 2 : 0)) - cy * 0.9) % VH + VH) % VH; ctx.globalAlpha = 0.35 + 0.35 * Math.sin(clock * 2 + i); if (up < 0) { ctx.globalAlpha = 0.75; putR(stamp('petal', 18, 14, (g) => A.E(g, 0, 0, 6, 3.6, k === 'hana' ? '#ffd0e0' : '#f0a058')), x, y, clock + i); } else put(stamp('mote', 22, 22, (g) => A.glow(g, 0, 0, 10, k === 'hi' ? '#ffb04aff' : k === 'suisho' ? '#a0f0ffff' : '#fffbd0ff')), x, y); } ctx.globalAlpha = 1;
  }
  function fallPic(q, y0, y1) { const w = q.w + 8, s = stamp('fall', w * 2, 200, (g) => { g.fillStyle = A.V(g, -w, 0, w, 0, ['#e8fbff44', '#d8f6ffcc', '#ffffffdd', '#d8f6ffcc', '#e8fbff44']); g.fillRect(-w, 0, w * 2, 200); for (let i = 0; i < 12; i++) { const x = -w + 8 + i * (w * 2 - 16) / 11, y = (i * 73) % 200; for (const d of [0, -200]) A.L(g, [[x, y + d], [x, y + d + 70]], i % 2 ? '#8fd4ea99' : '#ffffffdd', 3); } }, 0), o = (clock * 520) % 200; for (let y = Math.floor((y0 - o) / 200) * 200 + o; y < Math.min(y1, st.H); y += 200) put(s, q.x, y); for (let i = 0; i < 5; i++) A.E(ctx, q.x + (i - 2) * 24, st.H - 6 + Math.sin(clock * 6 + i) * 5, 22, 13, '#ffffffbb'); }
  function foePic(f, q, y1) {
    ctx.save(); if (f.k === 'pakkun') { A.L(ctx, [[q.x, q.y + 130], [q.x + 4, Math.min(y1, st.H)]], '#2f7a40', 9); } if (f.k === 'wani') { ctx.restore(); if (q.warn) for (let i = 0; i < 5; i++) A.E(ctx, f.x + Math.sin(clock * 9 + i * 2) * 26, st.H - 12 - (clock * 60 + i * 13) % 30, 6 + i % 3, 6 + i % 3, '#ffffffcc'); if (q.y < st.H + 50) { ctx.save(); ctx.beginPath(); ctx.rect(f.x - 160, 0, 320, st.H - 2); ctx.clip(); ctx.translate(q.x, q.y); ctx.scale(1.1, 1.1); B.foe(ctx, 'wani', q, clock); ctx.restore(); } return; }
    if (f.k === 'ishi') { const y = f.y - 190; A.R(ctx, f.x - 44, y - 34, 88, 40, 8, '#4f462f'); A.R(ctx, f.x - 36, y - 24, 72, 32, 6, '#2c2618'); if (q.y > f.y - 140) { A.L(ctx, [[f.x, y], [f.x, q.y - 26]], '#4f462f', 13); A.L(ctx, [[f.x, y], [f.x, q.y - 26]], '#9a8c62', 6); } if (q.warn) ctx.translate(Math.sin(clock * 50) * 3, 0); }
    if (f.k === 'koumori' || f.k === 'tori' || f.k === 'hachi') { ctx.globalAlpha = 0.16; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([4, 10]); ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = E.foeAt(f, f.per * i / 24 - f.ph); ctx.lineTo(a.x, a.y); } ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    ctx.translate(q.x, q.y); B.foe(ctx, f.k, q, clock); ctx.restore();
  }
  function darkPic() {   // くらやみ：モクのまわりだけ明るい。取る物とゴールは、上に描くので見える
    const R = st.mod.light ? 400 : 270, a = st.mod.light ? 0.42 : 0.62, w = VW * 2 + 60, h = VH * 2 + 60; let s = back.dark; if (!s) { s = document.createElement('canvas'); s.width = Math.ceil(w / 5); s.height = Math.ceil(h / 5); const g = s.getContext('2d'); g.scale(s.width / w, s.height / h); const q = g.createRadialGradient(w / 2, h / 2, R * 0.55, w / 2, h / 2, R); q.addColorStop(0, 'rgba(8,8,40,0)'); q.addColorStop(1, `rgba(8,8,40,${a})`); g.fillStyle = q; g.fillRect(0, 0, w, h); back.dark = s; }
    const x = Math.max(cx + VW - w / 2, Math.min(cx + w / 2, st.p.x)), y = Math.max(cy + VH - h / 2, Math.min(cy + h / 2, st.p.y + 24)); ctx.drawImage(s, x - w / 2, y - h / 2, w, h);
  }
  function lavaPic(x0, x1, y1) { const y = st.lava; if (y > y1) { if (y < y1 + 400) { ctx.fillStyle = A.V(ctx, 0, cy + VH - 90, 0, cy + VH, ['#ff7a2a00', '#ff7a2a88']); ctx.fillRect(x0, cy + VH - 90, x1 - x0, 90); } return; } ctx.fillStyle = A.V(ctx, 0, y, 0, y + 260, ['#ffd84a', '#ff7a2a', '#c8301a']); ctx.beginPath(); ctx.moveTo(x0, y1); for (let x = x0; x <= x1; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.03 + clock * 3) * 7); ctx.lineTo(x1, y1); ctx.fill(); for (let i = 0; i < 7; i++) { const u = (clock * 0.6 + hash(i)) % 1; A.E(ctx, cx + hash(i + 3) * VW, y + 26 - u * 40, 7 * (1 - u) + 2, 7 * (1 - u) + 2, '#ffe27a'); } }
  function windPic() { const w = E.windAt(st, st.t), a = Math.min(1, Math.abs(w) / 140); if (a < 0.08) return; ctx.globalAlpha = a * 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 9; i++) { const x = cx + ((hash(i) * 900 + Math.sign(w) * clock * (420 + i * 30)) % (VW + 200) + VW + 200) % (VW + 200) - 100, y = cy + VH * (0.14 + i * 0.09), d = Math.sign(w); ctx.moveTo(x - d * 90, y); ctx.quadraticCurveTo(x - d * 30, y - 10, x, y); } ctx.stroke(); ctx.globalAlpha = 1; }
  function kagePic() { const q = kage.p, i = Math.floor(st.t * 5), u = st.t * 5 - i; if (i + 1 >= q.length / 2) return; const x = q[i * 2] + (q[i * 2 + 2] - q[i * 2]) * u, y = q[i * 2 + 1] + (q[i * 2 + 3] - q[i * 2 + 1]) * u; if (x < cx - 60 || x > cx + VW + 60 || Math.hypot(q[i * 2 + 2] - q[i * 2], q[i * 2 + 3] - q[i * 2 + 1]) > 400) return; ctx.globalAlpha = 0.42; put(stamp('kage', 90, 110, (g) => { g.scale(0.62, 0.62); A.moku(g, { hang: 1, hands: true, leg: 0.4, t: 1, look: { fur: '#5a78b8', line: '#2c3f78', hi: '#8fb0e8', face: '#d8e4ff', scarf: '#ffffff', scarf2: '#c0d0f0' } }); }, 30), x, y); ctx.globalAlpha = 1; }
  function ground(C, x0, x1, y1) {
    const y = st.H; if (y1 < y - 90) return; const s = layer('bush', 420, 110, (g) => { const r = A.rng(9); if (C.cloud) for (let k = 0; k < 9; k++) B.cloudS(g, k * 52, 74 + (k % 3) * 12, 0.9, '#ffffff', '#e0ccf4'); else if (C.lava) for (let k = 0; k < 12; k++) A.P(g, [[k * 38 - 24, 110], [k * 38 - 6, 52 + r() * 30], [k * 38 + 12, 60 + r() * 26], [k * 38 + 34, 110]], k % 2 ? '#4a2c34' : '#5f3a40'); else if (C.k === 'suisho') for (let k = 0; k < 16; k++) B.cryst(g, k * 27 + 8, 112, 40 + r() * 34, (r() - 0.5) * 0.8, k % 2 ? '#8ae0f8' : '#d0a0f8', k % 2 ? '#3a90c8' : '#8a58c8'); else for (let k = 0; k < 70; k++) A.leaf(g, r() * 420, 78 + r() * 34, 26 + r() * 22, -Math.PI / 2 + (r() - 0.5) * 1.9, C.leaf[Math.floor(r() * 2)], C.leaf[1 + Math.floor(r() * 2)]); }, 1, true);
    ctx.fillStyle = A.V(ctx, 0, y - 6, 0, y + 90, C.water); ctx.fillRect(x0, y - 6, x1 - x0, y1 - y + 20); ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2.4; ctx.beginPath(); for (let x = Math.floor(x0 / 20) * 20; x < x1; x += 20) ctx.lineTo(x, y - 6 + Math.sin(x * 0.03 + clock * 2) * 3); ctx.stroke();
    ctx.lineWidth = 2; for (let k = Math.floor(x0 / 90); k * 90 < x1; k++) { const x = k * 90 + hash(k) * 50, q = y + 12 + hash(k + 9) * 46, w = 16 + hash(k + 3) * 26 + Math.sin(clock * 1.6 + k) * 6; ctx.beginPath(); ctx.moveTo(x, q); ctx.lineTo(x + w, q); ctx.stroke(); }
    for (let k = Math.floor((x0 + cx * 0.18) / 400); k * 400 - cx * 0.18 < x1; k++) ctx.drawImage(s, k * 400 - cx * 0.18, y + 6, 420, 110);
  }
  function stormPic(y0, y1) { const x = st.storm; if (x < cx - 130) { if (x > cx - 700) { ctx.fillStyle = A.V(ctx, cx, 0, cx + 90, 0, ['#241a4a99', '#241a4a00']); ctx.fillRect(cx, y0, 90, y1 - y0); } return; } ctx.fillStyle = '#2a2050'; ctx.fillRect(cx - 80, y0, x - cx + 60, y1 - y0); const s = stamp('storm', 150, 150, (g) => { A.E(g, 0, 0, 66, 62, '#2a2050'); A.E(g, 10, -10, 50, 46, '#43357a'); A.E(g, 18, -20, 30, 26, '#5d4c9c'); }); for (let k = Math.floor(y0 / 74); k * 74 < y1; k++) put(s, x - 34 + Math.sin(clock * 2 + k * 1.7) * 14, k * 74, 0.9 + 0.15 * Math.sin(clock * 3 + k)); if (hash(Math.floor(clock * 5)) > 0.75) { const b = cy + VH * hash(Math.floor(clock * 5) + 7); A.L(ctx, [[x - 60, b], [x - 34, b + 26], [x - 48, b + 32], [x - 14, b + 70]], '#ffe98a', 5); } }
  // ---------- ボス ----------
  const GROUND = { ino: 1, wani: 1, kaeru: 1, tokage: 1 };
  function bossPic(b) { const y = GROUND[b.id] ? b.y - 6 : b.y; ctx.save(); ctx.translate(b.x, y); C3.boss(ctx, b.id, { t: clock, s: b.hp <= 0 ? 'walk' : b.s, dir: b.dir, long: 1, flash: b.s === 'hurt' && Math.floor(clock * 14) % 2, calm: b.hp <= 0 && b.t < 0.9 }); ctx.restore(); }
  function bossBack(C, x0, x1, y0) {
    const y = E.FLOOR, id = st.boss.id, G = C.ground || ['#a9c25a', '#6d8a3c'], wet = id === 'wani' || id === 'kaeru' || id === 'tokage'; ctx.fillStyle = C.trunk[1]; ctx.fillRect(x0, 128, x1 - x0, 24); ctx.fillStyle = C.trunk[0]; ctx.fillRect(x0, 128, x1 - x0, 14); for (let k = Math.floor(x0 / 120); k * 120 < x1 + 60; k++) put(stamp('bunchB' + (k & 1), 230, 170, (g) => B.topPic(g, C, k & 1)), k * 120, 118);
    if (id === 'kyojin') bossPic(st.boss);
    if (wet) { ctx.fillStyle = A.V(ctx, 0, y - 10, 0, y + 90, id === 'tokage' ? ['#ff9a3a', '#c8301a'] : C.water); ctx.fillRect(x0, y - 12, x1 - x0, 900); ctx.strokeStyle = id === 'tokage' ? '#ffe27a' : '#ffffff99'; ctx.lineWidth = 2.6; ctx.beginPath(); for (let x = Math.floor(x0 / 20) * 20; x < x1; x += 20) ctx.lineTo(x, y - 12 + Math.sin(x * 0.03 + clock * 2) * 3); ctx.stroke(); if (id === 'tokage') for (const x of [100, 285, 470, 655]) A.E(ctx, x, y + 6, 74, 15, G[1]); return; }
    ctx.fillStyle = A.V(ctx, 0, y - 14, 0, y + 90, G); ctx.fillRect(x0, y - 14, x1 - x0, 900); ctx.fillStyle = B.mixC(G[0], '#ffffff', 0.35); ctx.fillRect(x0, y - 16, x1 - x0, 7); if (C.cloud || C.lava || C.k === 'suisho' || C.k === 'iseki') return; for (let k = Math.floor(x0 / 26); k * 26 < x1; k++) { const x = k * 26 + hash(k) * 14, h = 9 + hash(k + 5) * 9; A.P(ctx, [[x - 4, y - 12], [x + (hash(k + 2) - 0.5) * 8, y - 14 - h], [x + 4, y - 12]], B.mixC(G[0], G[1], 0.4)); }
  }
  // ねらわれている所を、赤く見せる
  function aimPic(b) {
    const y = E.FLOOR; ctx.globalAlpha = 0.25 + 0.2 * Math.sin(clock * 20); ctx.fillStyle = '#ff5a4a'; ctx.strokeStyle = '#ff5a4a'; ctx.lineCap = 'round';
    if (b.id === 'ino') { if (b.next === 'leap') ctx.fillRect(st.p.x - 60, y - 380, 120, 366); else ctx.fillRect(b.dir > 0 ? b.x : 20, y - 100, b.dir > 0 ? st.W - 20 - b.x : b.x - 20, 86); } else if (b.id === 'wani') ctx.fillRect(b.lx - 58, y - 520, 116, 500); else if (b.id === 'washi') ctx.fillRect(0, b.ly - 58, st.W, 116); else if (b.id === 'kumo') ctx.fillRect(b.lx - 50, b.y, 100, 660 - b.y);
    else if (b.id === 'tokage') { ctx.beginPath(); ctx.arc(b.lx, b.ly, 44, 0, TAU); ctx.fill(); } else if (b.id === 'hachi' || b.id === 'panda' || b.id === 'kaeru') { const y0 = b.id === 'kaeru' ? y - 84 : b.y, d = Math.hypot(b.lx - b.x, b.ly - y0) || 1, l = b.id === 'kaeru' ? d : 900; ctx.lineWidth = b.id === 'hachi' ? 92 : 34; ctx.beginPath(); ctx.moveTo(b.x, y0); ctx.lineTo(b.x + (b.lx - b.x) / d * l, y0 + (b.ly - y0) / d * l); ctx.stroke(); }
    ctx.globalAlpha = 1; A.T(ctx, '！', b.x, (GROUND[b.id] ? y - (b.id === 'kaeru' ? 150 : 130) : b.y - 96), 44, '#ffe14a', '#7a1f1f');
  }
  function bossFront() {
    const b = st.boss, y = E.FLOOR; for (const q of st.nuts) { if (q.s === 2) continue; if (q.s === 0) { A.L(ctx, [[q.x, 140], [q.x + Math.sin(clock * 1.4 + q.x) * 2, q.y - 20]], '#7a5a2c', 4); put(stamp('nutgl', 120, 120, (g) => A.glow(g, 0, 0, 56, '#fff2a0ff', 0.75)), q.x, q.y, 1 + Math.sin(clock * 4) * 0.08); } else if (b.way === 'drop') { ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff2b0'; ctx.fillRect(q.x - 12, q.y - 70, 24, 62); ctx.globalAlpha = 1; } putR(stamp('nut', 72, 72, (g) => C3.ball(g, b.id)), q.x, q.y, q.s === 1 && b.way === 'kick' ? clock * 9 : 0); }
    if (GROUND[b.id]) { ctx.globalAlpha = 0.25; A.E(ctx, b.x, y - 2, 62 * Math.max(0.5, 1 + (b.y - y) / 700), 9, '#1d2f10'); ctx.globalAlpha = 1; } if (b.s === 'aim' && b.id !== 'kyojin' && b.id !== 'hebi') aimPic(b);
    for (const q of st.shots) if (q.k === 'col') {
      if (!q.on) { ctx.globalAlpha = 0.28 + 0.2 * Math.sin(clock * 22); ctx.fillStyle = b.id === 'hebi' ? '#ffe14a' : '#ff5a4a'; ctx.fillRect(q.x - q.w, 150, q.w * 2, y - 160); ctx.globalAlpha = 1; A.T(ctx, '！', q.x, Math.max(cy + 170, 250), 34, '#ffe14a', '#7a1f1f'); }
      else if (b.id === 'hebi') { const p = [[q.x, 130]]; for (let i = 1; i < 10; i++) p.push([q.x + (i % 2 ? 26 : -26), 130 + i * (y - 140) / 9]); ctx.globalAlpha = 0.4; ctx.fillStyle = '#fff2a0'; ctx.fillRect(q.x - q.w, 150, q.w * 2, y - 160); ctx.globalAlpha = 1; A.L(ctx, p, '#ffcf2e', 22); A.L(ctx, p, '#fffbe0', 10); }
      else { const u = Math.min(1, -q.t / 0.14), h = (y - 150) * u; ctx.save(); ctx.beginPath(); ctx.rect(q.x - 60, 150, 120, y - 160); ctx.clip(); const m = stamp('hasira', 110, 130, (g) => { A.R(g, -45, 0, 90, 130, 6, '#4f462f'); A.R(g, -40, 4, 80, 122, 4, A.V(g, -40, 0, 40, 0, ['#8f8058', '#cabb8a', '#8f8058'])); A.L(g, [[-20, 30], [0, 44], [-8, 70]], '#6f6346', 4); }, 0); for (let k = 0; k * 130 < y; k++) put(m, q.x, 150 + h - (k + 1) * 130); ctx.restore(); }
    }
    if (b.id === 'kaeru' && b.s === 'atk') { A.L(ctx, [[b.x, y - 72], [b.tx || b.x, b.ty || y - 84]], '#a83048', 24); A.L(ctx, [[b.x, y - 72], [b.tx || b.x, b.ty || y - 84]], '#ff8a9a', 15); A.E(ctx, b.tx || b.x, b.ty || y - 84, 21, 21, '#a83048'); A.E(ctx, b.tx || b.x, b.ty || y - 84, 16, 16, '#ff9aaa'); }
    if (b.id === 'kumo') A.L(ctx, [[b.x, 140], [b.x, b.y - 40]], '#e8f8ff', 3.4); if (b.id !== 'kyojin') bossPic(b);
    if (b.way === 'body' && b.s === 'dizzy') { const r = 74 + Math.sin(clock * 6) * 5; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.lineWidth = 9; ctx.strokeStyle = '#17332b88'; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffe14a'; ctx.stroke(); A.T(ctx, 'とびこもう！', b.x, b.y - 104, 22, '#ffe14a', '#17332b'); }
    for (const q of st.shots) if (q.k !== 'col') { if (q.t > 0) A.T(ctx, '！', q.x, Math.max(cy + 150, 190), 30, '#ffe14a', '#7a1f1f'); else { ctx.save(); ctx.translate(q.x, q.y); if (q.k === 'fall') { ctx.rotate(clock * 5); A.thorn(ctx, 21); } else C3.shot(ctx, b.id, q, clock); ctx.restore(); } }
  }
  // 画面のすみの表示：ハート・実・コイン・進みぐあい
  const dist = () => Math.max(0, Math.floor((st.base || 0) + Math.max(0, st.p.x - 130) / 10));
  function hudPic() {
    const g = ctx, y = 32, n = st.max; A.R(g, 10, 10, 17 + n * 29, 44, 22, '#17332bcc'); for (let i = 0; i < n; i++) { g.save(); g.translate(33 + i * 29, y); const f = i < st.hearts; A.heart(g, 0.92 * (f && st.hearts === 1 ? 1 + Math.sin(clock * 8) * 0.1 : 1), f ? '#ff4f6d' : '#4a6a5e', f ? '#8f1f3a' : '#2a463c'); g.restore(); }
    if (st.boss) { const w = Math.min(230, W - 40), x = (W - w) / 2, m = st.boss.max; A.T(g, BOSS[st.boss.id].name, W / 2, 84, 17, '#fff', '#3a2418'); A.R(g, x, 92, w, 14, 7, '#2a1810cc'); for (let i = 0; i < m; i++) A.R(g, x + 3 + i * (w - 6) / m, 95, (w - 6) / m - 3, 8, 4, i < st.boss.hp ? '#ff5a5a' : '#5a4038'); }
    else {
      const got = st.fruits.filter((q) => q.got).length; if (st.run) { A.R(g, 10, 60, 92, 34, 17, '#17332bcc'); A.T(g, dist() + 'm', 56, 83, 17, '#ffe14a'); } else { A.R(g, 10, 60, 92, 34, 17, '#17332bcc'); g.save(); g.translate(30, 78); A.fruit(g, 0.78); g.restore(); A.T(g, got + ' / ' + st.fruits.length, 46, 83, 16, '#fff', null, 'left'); }
      A.R(g, 108, 60, 76, 34, 17, '#17332bcc'); g.save(); g.translate(127, 77); A.coin(g, 0.85); g.restore(); A.T(g, String(st.coin + (st.coin0 || 0)), 142, 83, 16, '#fff', null, 'left');
      if (st.cages.length) { A.R(g, 190, 60, 96, 34, 17, '#17332bcc'); st.cages.forEach((q, i) => { g.save(); g.translate(212 + i * 27, 77); g.scale(0.72, 0.72); g.globalAlpha = q.got ? 1 : 0.35; B.friend(g, cageOf(st, q), 0); g.restore(); }); }
      if (kage && !st.cages.length) { A.R(g, 190, 60, 96, 34, 17, '#17332bcc'); const d = kage.t - st.t; A.T(g, d > 0 ? 'かげ ' + Math.ceil(d) : 'かげ ゴール', 238, 82, d > 0 ? 15 : 12.5, '#cfe0ff'); }
      const u = st.kind === 'climb' ? 1 - (st.p.y - st.goal.y) / (st.vines[0].y + 200 - st.goal.y) : st.p.x / st.goal.x, k = Math.max(0, Math.min(1, u)), x0 = 14, w = W - 40; A.R(g, x0, 104, w, 7, 4, '#17332b99'); A.R(g, x0, 104, Math.max(7, w * k), 7, 4, '#ffd84a'); for (const v of st.vines) if (v.k === 'rest' && v !== st.vines[0]) { const q = st.kind === 'climb' ? 1 - (v.y + 200 - st.goal.y) / (st.vines[0].y + 200 - st.goal.y) : v.x / st.goal.x; A.E(g, x0 + w * q, 107.5, 4.6, 4.6, '#fff'); } A.E(g, x0 + w * k, 107.5, 9, 9, '#5e331c'); A.E(g, x0 + w * k, 109, 6, 5.6, '#ffe2bb'); for (let i = 0; i < 5; i++) A.E(g, x0 + w + 8 + Math.cos(i * TAU / 5) * 5, 107.5 + Math.sin(i * TAU / 5) * 5, 4.4, 4.4, '#ff7fae'); A.E(g, x0 + w + 8, 107.5, 4, 4, '#ffe27a');
    }
    if (paused) { g.fillStyle = '#0d2a2288'; g.fillRect(0, 0, W, H); A.T(g, 'ひとやすみ中', W / 2, H / 2 - 6, 30, '#fff', '#17332b'); A.T(g, '画面にさわると つづきから', W / 2, H / 2 + 28, 16, '#fff', '#17332b'); }
    if (peek > 0 && !paused) { const s = goalText(st); A.R(g, W / 2 - 150, H - 96, 300, 60, 30, '#17332bd9'); A.T(g, s, W / 2, H - 68, s.length > 18 ? 13.5 : 16, '#fff'); A.T(g, '画面にさわると すぐ始まります', W / 2, H - 48, 12, '#cfe8d8'); }
  }
  // いま飛んだときの道。とどくときは黄色になる
  let lowT = 0, gA = 0, gPts = null, gOk = false, gFw = false;
  function guide(dt) {
    const p = st.p, v = p.on >= 0 ? st.vines[p.on] : null; let on = false;
    if (save.line && v && !p.dead && !paused && peek <= 0 && live(st) && (v.k === 'haguruma' || v.k === 'tsuna' || (v.k === 'take' ? -1 : 1) * v.th * v.w > 0 && Math.abs(v.th) > 0.1)) { const a = E.preview(st); if (a) { on = true; gPts = a.pts; gOk = a.to !== -2; gFw = a.to === -1 || a.to >= 0 && st.vines[a.to].x > v.x; } }
    gA += ((on ? 1 : 0) - gA) * Math.min(1, dt * (on ? 18 : 9)); if (gA < 0.04 || !gPts || !v) return;
    const n = Math.min(gPts.length, gOk ? 100 : 26), dots = (r, c, a) => { ctx.fillStyle = c; for (let i = 2; i < n; i += 3) { ctx.globalAlpha = gA * a * (gOk ? 1 : 1 - i / 30); ctx.beginPath(); ctx.arc(gPts[i][0], gPts[i][1], r, 0, TAU); ctx.fill(); } };
    dots(gOk ? 7.6 : 5, '#17332b', gOk ? 0.8 : 0.35); dots(gOk ? 5.2 : 3.4, gOk ? '#fff04a' : '#ffffff', gOk ? 1 : 0.6);
    if (gOk && gPts.length) { const q = gPts[gPts.length - 1]; ctx.globalAlpha = gA; for (const [w, c] of [[8, '#17332b'], [4.4, '#fff04a']]) { ctx.beginPath(); ctx.arc(q[0], q[1], 15, 0, TAU); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); } } ctx.globalAlpha = 1;
  }
  // はじめのうちだけ、その場の案内を出す
  function hint() {
    const p = st.p, n = st.level, v = st.vines[p.on]; if (paused || busy || p.dead || !sheet.hidden || !v || st.run) return; let t = ''; lowT = v.k !== 'take' && v.k !== 'haguruma' && v.k !== 'tsuna' && p.r < 80 ? lowT + 1 / 60 : 0; if (n <= 4 && lowT > 3) t = '下になぞって 下りると、大きくゆれます';
    if (!t && n === 1 && save.stats.jumps < 10) t = gOk && gFw && gA > 0.5 ? 'いま タップ！' : '点線が 黄色になったら タップ'; else if (!t && n === 2 && !(st.climbed > 260)) t = '上下になぞると、上り下り'; else if (!t && n > 12 && st.sp.news === 'v:' + v.k) t = v.k === 'omoi' ? (v.u < 0.98 ? 'このまま つかまっていると…' : '戸が ひらきました') : v.k === 'nagare' && v.u < 0.9 ? '先まで 運んでくれます' : gOk && gFw && gA > 0.5 ? 'いま タップ！' : '';
    if (!t) return; A.T(ctx, t, Math.max(cx + 175, Math.min(cx + VW - 175, p.x)), Math.max(cy + 175, p.y - 34 > cy + 175 ? p.y - 34 : p.y + 130), 20, '#fff', '#17332b');
  }

  // ---------- 音 ----------
  let ac = null, noise = null;
  function wake() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); return true; } catch (e) { return false; } }
  function tone(f0, f1, d, at, type, vol, abs) { const o = ac.createOscillator(), g = ac.createGain(), t = (abs || ac.currentTime) + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); }
  function hiss(d, at, vol, f, abs) { if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const b = noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), t = (abs || ac.currentTime) + (at || 0); s.buffer = noise; q.type = 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(q).connect(g).connect(ac.destination); s.start(t); s.stop(t + d); }
  function snd(kind, n) {
    if (!save.sound || !wake()) return; const arp = (f, m, g, d, v) => m.forEach((a, i) => tone(f * a, f * a * 1.01, d, i * g, 'triangle', v)), up = Math.pow(2, Math.min(12, n || 0) / 12);
    if (kind === 'grab') { hiss(0.09, 0, 0.16, 1500); tone(330, 250, 0.08, 0, 'triangle', 0.1); } else if (kind === 'jump') { hiss(0.2, 0, 0.09, 900); tone(300, 560, 0.18, 0, 'sine', 0.11); } else if (kind === 'just') { hiss(0.24, 0, 0.1, 1300); tone(660 * up, 670 * up, 0.13, 0, 'triangle', 0.13); tone(990 * up, 1000 * up, 0.16, 0.06, 'sine', 0.1); tone(1320 * up, 1330 * up, 0.2, 0.12, 'sine', 0.07); }
    else if (kind === 'coin') { tone(988, 988, 0.06, 0, 'triangle', 0.08); tone(1319, 1319, 0.13, 0.05, 'triangle', 0.08); } else if (kind === 'fruit') arp(523, [1, 1.26, 1.5, 2, 2.52], 0.07, 0.2, 0.13); else if (kind === 'spring') tone(260, 980, 0.28, 0, 'sine', 0.15); else if (kind === 'hit') { tone(210, 80, 0.28, 0, 'sawtooth', 0.09); tone(150, 60, 0.26, 0.05, 'square', 0.05); } else if (kind === 'splash') { hiss(0.4, 0, 0.25, 600); tone(300, 90, 0.3, 0, 'sine', 0.1); }
    else if (kind === 'item') { tone(620, 940, 0.12, 0, 'triangle', 0.13); tone(940, 1240, 0.12, 0.08, 'triangle', 0.1); } else if (kind === 'rest') arp(659, [1, 1.5, 2], 0.09, 0.3, 0.11); else if (kind === 'cage') arp(784, [1, 1.19, 1.5, 2], 0.07, 0.18, 0.12); else if (kind === 'no') tone(200, 150, 0.12, 0, 'sine', 0.09); else if (kind === 'aim') { tone(180, 260, 0.35, 0, 'sawtooth', 0.06); tone(120, 180, 0.35, 0, 'square', 0.04); } else if (kind === 'thud') { tone(120, 45, 0.3, 0, 'triangle', 0.24); hiss(0.2, 0, 0.18, 300); } else if (kind === 'knock') { tone(700, 300, 0.1, 0, 'square', 0.07); tone(200, 90, 0.2, 0, 'triangle', 0.2); }
    else if (kind === 'door') { tone(90, 60, 0.6, 0, 'sawtooth', 0.09); hiss(0.6, 0, 0.16, 260); } else if (kind === 'break') { hiss(0.12, 0, 0.2, 2200); tone(420, 180, 0.12, 0, 'triangle', 0.1); } else if (kind === 'guard') { tone(880, 1320, 0.18, 0, 'sine', 0.12); hiss(0.1, 0, 0.1, 3000); } else if (kind === 'bolt') { hiss(0.3, 0, 0.26, 1800); tone(500, 60, 0.3, 0, 'sawtooth', 0.09); } else if (kind === 'buy') arp(784, [1, 1.26, 1.5], 0.07, 0.2, 0.12);
    else if (kind === 'over') arp(392, [1, 0.8, 0.63], 0.16, 0.26, 0.14); else if (kind === 'win') arp(523, [1, 1.26, 1.5, 2, 1.5, 2, 2.52], 0.1, 0.28, 0.14);
  }
  // 曲：場所ごとに、高さ・速さ・楽器・音の並びが変わる。ぴったりジャンプが続くと、楽器がふえる
  const TUNES = [
    [[0, -1, 4, -1, 7, -1, 4, 9, -1, 7, -1, 4, 2, -1, 4, -1], [-3, -1, 0, -1, 4, -1, 0, 7, -1, 4, -1, 2, 0, -1, -3, -1], [5, -1, 9, -1, 12, -1, 9, 7, -1, 9, -1, 5, 4, -1, 2, -1], [7, -1, 4, -1, 2, -1, 4, 2, -1, 0, -1, -1, 0, 2, 4, -1]],
    [[0, 4, 7, 12, -1, 7, 4, -1, 2, 7, 11, 14, -1, 11, 7, -1], [-1, 4, 9, 12, -1, 9, 4, -1, 0, 4, 7, 12, -1, 7, 4, -1], [5, -1, 12, 9, -1, 5, -1, 9, 4, -1, 12, 7, -1, 4, -1, 7], [2, -1, 5, 9, -1, 12, 11, -1, 7, -1, -1, 4, 0, -1, -1, -1]],
    [[7, -1, -1, 4, 0, -1, 4, -1, 7, -1, 9, -1, 7, -1, -1, -1], [9, -1, -1, 5, 2, -1, 5, -1, 9, -1, 12, -1, 9, -1, 7, -1], [12, -1, 11, 9, -1, 7, -1, 4, 5, -1, 7, -1, 9, -1, -1, -1], [7, -1, 5, 4, -1, 2, -1, 0, -1, 2, 4, -1, 0, -1, -1, -1]],
    [[0, -1, -1, 3, -1, 5, 7, -1, -1, 10, -1, 7, 5, -1, 3, -1], [0, -1, 3, -1, 5, -1, 3, 0, -1, -1, 7, -1, 5, -1, -1, -1], [12, -1, -1, 10, -1, 7, -1, 5, 7, -1, 10, -1, 7, -1, 5, -1], [3, -1, 5, 3, -1, 0, -1, -1, 0, -1, 3, -1, 0, -1, -1, -1]]
  ], BASS = [[0, -3, 5, 7], [0, -3, 5, 7], [0, 2, 5, 0], [0, -4, 3, -5]];
  // [曲, 高さ, 1つの長さ, 音色, たいこ]
  const SONG = [[0, 262, 0.148, 'sine', 1], [1, 294, 0.15, 'sine', 0], [2, 330, 0.158, 'triangle', 0], [3, 330, 0.16, 'sine', 1], [3, 220, 0.17, 'triangle', 1], [2, 220, 0.18, 'sine', 0], [3, 294, 0.185, 'sine', 0], [0, 330, 0.155, 'triangle', 1], [3, 196, 0.135, 'triangle', 1], [1, 349, 0.17, 'sine', 0]];
  let step16 = 0, nextAt = 0;
  function music() {
    if (!save.music || !ac || ac.state !== 'running') { if (save.music && went && (!ac || ac.state !== 'running')) wake(); nextAt = 0; return; } clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000);
    const hot = st.kind === 'boss' || st.kind === 'chase' || st.lava !== null, [tn, r0, s0, wv, dr] = SONG[st.w || 0], root = r0 * (hot ? 0.84 : 1), sp = s0 * (hot ? 0.85 : 1), f = (n) => root * Math.pow(2, n / 12), T = TUNES[tn], D = BASS[tn];
    if (!nextAt || nextAt < ac.currentTime - 0.3) nextAt = ac.currentTime + 0.06;
    while (nextAt < ac.currentTime + 0.16) { const b = Math.floor(step16 / 16) % 4, i = step16 % 16, n = T[b][i], t = nextAt; if (n >= 0 || n === -3) { tone(f(n) * 2, f(n) * 2, dr ? 0.22 : 0.4, 0, wv, wv === 'sine' ? 0.045 : 0.03, t); tone(f(n) * 6, f(n) * 6, 0.05, 0, 'sine', 0.012, t); } if (i % 8 === 0) tone(f(D[b]) / 2, f(D[b]) / 2, 0.3, 0, 'triangle', 0.06, t); if ((dr || hot) && (i === 0 || i === 6 || i === 10)) tone(120, 60, 0.14, 0, 'sine', 0.09, t); if (i % 4 === 2) hiss(0.05, 0, dr || hot ? 0.03 : 0.014, 5200, t); if (st.just > 1 && i % 2 === 0) hiss(0.03, 0, 0.035, 2600, t); if (st.just > 3 && i % 4 === 0) tone(f(D[b] + 7) * 2, f(D[b] + 7) * 2, 0.3, 0, 'triangle', 0.025, t); step16++; nextAt += sp; }
  }

  // ---------- 横になぞったとき、ブラウザの「前のページに戻る」が動かないようにする ----------
  document.addEventListener('touchstart', (e) => { if (canPlay() && e.cancelable && !e.target.closest('button,a')) e.preventDefault(); }, { passive: false });
  let held = !!(history.state && history.state.jungle);
  function holdBack() { if (held) return; try { history.pushState({ jungle: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (canPlay()) { letGo(); paused = true; drawnAt = 0; persist(); } else if (!sheet.hidden) history.back(); });

  // ---------- 操作：タップで飛ぶ。上下になぞると上り下り、左右になぞるとゆれる（つかまるのは自動） ----------
  const PACES = [['ゆっくり', 0.72], ['ふつう', 0.88], ['はやい', 1.05]];
  let drag = null, idle = 0, paused = false, pops = [], parts = [], glint = [], inp = { jump: false, ax: 0, ay: 0, use: false }, went = false;
  const keys = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  const letGo = () => { drag = null; inp = { jump: false, ax: 0, ay: 0, use: false }; for (const k of Object.keys(keys)) keys[k] = false; };
  const now0 = () => { const p = st.p, v = st.vines[p.on]; return v ? { on: p.on, th: v.th, w: v.w, r: p.r } : st.mod.wing && !p.dead ? { on: -1 } : null; };
  // 遊び始めの合図（見わたすのを省く・ひとやすみから戻る）だったときは true
  function woke() { holdBack(); idle = 0; went = true; if (paused) { paused = false; return true; } if (peek > 0) { peek = 0; return true; } return false; }
  function press(e) { if (!canPlay() || drag || woke()) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), far: false, axis: '', at: now0() }; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } }
  document.addEventListener('pointerdown', (e) => { const b = cv.getBoundingClientRect(); if (e.target === cv || (e.clientY > b.top && e.clientY < b.bottom && !e.target.closest('button,a'))) press(e); });
  cv.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; idle = 0; drag.nx = e.clientX; drag.ny = e.clientY; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, d = Math.hypot(dx, dy), M = 58; if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 16) drag.far = true; if (d > M) { drag.x += dx * (1 - M / d); drag.y += dy * (1 - M / d); } });
  // ポンと短くふれただけなら「飛ぶ」。なぞったあとに指をはなしても、飛ばない
  const up = (e) => { if (!drag || drag.id !== e.pointerId) return; const q = drag; drag = null; if (e.type === 'pointerup' && !save.btn && !q.far && performance.now() - q.t < 320 && q.at && st.p.on === q.at.on) inp.jump = q.at; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function read() {   // 指の位置から、左右・上下の強さを決める（少しなぞるとゆっくり、大きくなぞると速い）。先に大きく動いた向きだけがきく
    let ax = 0, ay = 0; if (drag && drag.far) { const dx = drag.nx - drag.x, dy = drag.ny - drag.y, X = Math.abs(dx), Y = Math.abs(dy), k = (v, q) => Math.max(0, Math.min(1, (v - 9) / 34)) * Math.sign(q); if (!drag.axis) drag.axis = X > Y ? 'x' : 'y'; else if (drag.axis === 'x' ? Y > X * 1.2 && Y > 22 : X > Y * 1.2 && X > 22) drag.axis = drag.axis === 'x' ? 'y' : 'x'; if (drag.axis === 'x') ax = k(X, dx); else ay = k(Y, dy); }
    if (keys.ArrowLeft) ax = -1; if (keys.ArrowRight) ax = 1; if (keys.ArrowUp) ay = -1; if (keys.ArrowDown) ay = 1; inp.ax = ax; inp.ay = ay;
  }
  // キーボード：スペースで飛ぶ、矢印で上り下りとゆれ、Xで道具
  document.addEventListener('keydown', (e) => { if (!canPlay() || (e.target.closest && e.target.closest('button'))) return; if (e.code === 'KeyX') { inp.use = true; return; } if (!['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) return; e.preventDefault(); if (e.repeat || woke()) return; if (e.code === 'Space') inp.jump = now0() || false; else keys[e.code] = true; });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });
  $('itemBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (canPlay() && !paused && peek <= 0) { inp.use = true; idle = 0; } });

  $('jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (canPlay() && !woke()) inp.jump = now0() || false; });

  const say = (s, x, y, c, z) => { for (const q of pops) if (q.t < 0.5 && Math.abs(q.x - x) < 130 && Math.abs(q.y - y) < 26) y = q.y - 28; pops.push({ s, x, y, c, z, t: 0 }); if (pops.length > 8) pops.shift(); };
  function chips(x, y, n, col, leaf) { for (let i = 0; i < (calm ? 3 : n); i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 150; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, max: 0.5 + Math.random() * 0.5, c: Array.isArray(col) ? col[i % col.length] : col, r: Math.random() * 6, leaf, z: 2.4 + Math.random() * 2.6 }); } }
  function onEvents(ev) {
    for (const e of ev) {
      if (e.t === 'grab') { snd('grab'); if (st.sp && st.sp.news === 'v:' + e.k) save.met['v:' + e.k] = 1; chips(e.x, e.y, e.v > 250 ? 7 : 3, pal().leaf, true); if (drag) { drag.x = drag.nx === undefined ? drag.x : drag.nx; drag.y = drag.ny === undefined ? drag.y : drag.ny; drag.far = drag.far && !!drag.axis; drag.at = null; } }
      else if (e.t === 'jump') { save.stats.jumps++; if (e.just) { save.stats.justs++; save.stats.best = Math.max(save.stats.best, e.n); snd('just', e.n * 2); say(e.n > 1 ? `ぴったり ×${e.n}` : 'ぴったり！', e.x, e.y - 26, '#ffe14a', 22); fxMood = 0.9; chips(e.x, e.y, 9, ['#ffe14a', '#fff', '#ffb52e']); } else snd('jump'); }
      else if (e.t === 'coin') snd('coin'); else if (e.t === 'fruit') { snd('fruit'); chips(e.x, e.y, 16, ['#ffc02e', '#fff2a0', '#ff8a1f']); if (st.run) { st.coin += 5; say('コイン +5', e.x, e.y - 20, '#ffe14a'); } else say(e.n === 5 ? '実が ぜんぶそろいました！' : `ひかりの実 ${e.n}/5`, e.x, e.y - 20, '#ffe14a'); fxMood = 1.2; persist(); }
      else if (e.t === 'guard') { snd('guard'); chips(e.x, e.y, 16, ['#fff2a0', '#fff']); say('まもった！', e.x, e.y - 30, '#fff2a0'); } else if (e.t === 'water') { snd('splash'); snd('spring'); chips(e.x, e.y - 6, 20, ['#bff2ff', '#fff']); say('はね返った！', e.x, e.y - 90, '#bff2ff'); } else if (e.t === 'wing') { snd('just', 5); chips(e.x, e.y, 12, ['#fff', '#d9ecff']); } else if (e.t === 'break') { snd('break'); chips(e.x, e.y - 20, 8, ['#a08a4a', '#e0d08a'], true); say('切れた！', e.x, e.y - 30, '#ffd0b0'); } else if (e.t === 'door') { snd('door'); shake = 0.6; say('戸が ひらいた！', st.p.x, st.p.y - 50, '#fff2a0'); } else if (e.t === 'bump') { snd('no'); shake = 0.3; if (!(st.bumpT > clock - 4)) { st.bumpT = clock; toast('重い実のつたにつかまると、戸がひらきます'); } }
      else if (e.t === 'spring') { snd('spring'); const q = st.springs.find((s) => s.x === e.x); if (q) q.at = clock; chips(e.x, e.y, 8, ['#ff9dbd', '#fff']); } else if (e.t === 'splash') { snd('splash'); chips(e.x, e.y - 6, 20, ['#bff2ff', '#fff', '#7fe0d0']); }
      else if (e.t === 'hit') { save.stats.falls++; shake = 1; if (e.why !== 'fall') { snd('hit'); chips(e.x, e.y + 20, 10, ['#ff7a7a', '#fff']); } if (st.hearts > 0 && e.why !== 'fall') say(e.why === 'arashi' ? 'あらしに つかまった！' : e.why === 'yougan' ? 'あつい！' : 'いたい！', e.x, Math.min(e.y, st.H - 120), '#ffb0b0'); if (navigator.vibrate && save.sound) try { navigator.vibrate(30); } catch (q) { /* なくてもよい */ } persist(); }
      else if (e.t === 'rest') { snd('rest'); say('ここから やり直せます', e.x, e.y + 100, '#fff2a0'); chips(e.x, e.y + 230, 12, ['#ffe48a', '#fff']); persist(); } else if (e.t === 'heart') { snd('item'); say('ハート', e.x, e.y - 20, '#ffb0c0'); chips(e.x, e.y, 10, ['#ff7a94', '#fff']); }
      else if (e.t === 'item') { snd('item'); say(E.ITEMS[e.k][0], e.x, e.y - 24, '#fff'); itemBtn(); } else if (e.t === 'full') { say('道具は1つだけ', e.x, e.y - 24, '#fff'); } else if (e.t === 'use') { snd(e.k === 'hane' ? 'just' : 'rest', 5); chips(e.x, e.y, 12, ['#fff', '#d9ecff', '#c8ffd4']); itemBtn(); } else if (e.t === 'no') { snd('no'); toast('はっぱのかさは、空中で使います'); }
      else if (e.t === 'cage') { snd('cage'); chips(e.x, e.y, 14, ['#d9b060', '#fff', '#a9803f']); say(e.n === 3 ? '3びき そろいました！' : `たすけた！ ${e.n}/3`, e.x, e.y - 40, '#fff2a0'); if (e.n === 3) toast('ゴールの花が ひらきました'); trail = []; fxMood = 1.2; persist(); } else if (e.t === 'need') toast(`あと${e.n}ひき、さがしましょう`);
      else if (e.t === 'boss') { if (e.s === 'aim') snd('aim'); if (e.s === 'dizzy') { snd('thud'); shake = 1; chips(st.boss.x, GROUND[st.boss.id] ? E.FLOOR - 40 : st.boss.y, 14, ['#c8a878', '#fff']); if (st.boss.way !== 'body') say('チャンス！', st.boss.x, GROUND[st.boss.id] ? E.FLOOR - 170 : st.boss.y - 90, '#ffe14a', 24); } } else if (e.t === 'kick') { snd('knock'); chips(e.x, e.y, 6, ['#fff2a0', '#fff']); } else if (e.t === 'bosshit') { snd('thud'); snd('knock'); shake = 1; chips(e.x, e.y, 20, ['#d98f50', '#fff', '#ffe14a']); say('あたり！', e.x, e.y - 60, '#ffe14a', 28); persist(); } else if (e.t === 'col') { snd(st.boss && st.boss.id === 'hebi' ? 'bolt' : 'thud'); shake = 0.7; } else if (e.t === 'bsplash') { snd('splash'); chips(e.x, E.FLOOR - 16, 22, ['#bff2ff', '#fff']); } else if (e.t === 'nutmiss') { snd('knock'); chips(e.x, e.y, 6, ['#96502a', '#d98f50']); }
      else if (e.t === 'win') win(); else if (e.t === 'over') over();
    }
  }
  function itemBtn() { const b = $('itemBtn'), k = st.item; b.hidden = !k; if (!k) return; const c = $('itemPic'), g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 112, 112); g.translate(56, 58); g.scale(2.35, 2.35); A.item(g, k); $('itemL').textContent = E.ITEMS[k][0]; b.setAttribute('aria-label', '道具を使う：' + E.ITEMS[k][0]); }

  // ---------- 毎フレーム ----------
  let last = performance.now(), saveT = 0, gl = 0, glintN = 0;
  function update(dt) {
    clock += dt; shake = Math.max(0, shake - dt * 2.4); for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 0.95) pops.splice(i, 1); for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += (p.leaf ? 160 : 420) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); } for (let i = glint.length - 1; i >= 0; i--) if ((glint[i].t += dt) > 0.55) glint.splice(i, 1);
    if (!canPlay() || document.hidden || paused) return; if (peek > 0) { peek = Math.max(0, peek - dt); return; } if ((idle += dt) > 40 && !drag) { paused = true; persist(); return; }
    read(); const r0 = st.p.r, o0 = st.p.on; onEvents(E.step(st, dt * PACES[save.pace][1], inp)); inp.use = false; inp.jump = false; if (!st || !live(st)) return; if (o0 >= 0 && o0 === st.p.on) st.climbed = (st.climbed || 0) + Math.abs(st.p.r - r0);
    if (st.just > 0 && st.p.on < 0 && (gl += dt) > 0.028) { gl = 0; glint.push({ x: st.p.x, y: st.p.y + 32, t: 0, c: B.TRAILS[save.wear.trail][1][glintN++ % B.TRAILS[save.wear.trail][1].length] }); } if (tape && st.t * 5 >= tape.length / 2) tape.push(Math.round(st.p.x), Math.round(st.p.y)); music(); if ((saveT += dt) > 6) { saveT = 0; persist(); }
  }
  // 描き直す回数：遊んでいる間は1秒に約60回、メニューの間は約10回。止まっているときは1秒に1回（スマホの電池と発熱をおさえる）
  let sinceDraw = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (st && W) { update(dt); sinceDraw += dt; const gap = busy ? 10 : !sheet.hidden ? 95 : paused ? 1000 : 10; if (now - drawnAt >= gap) { render(Math.min(0.1, sinceDraw)); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  function hud() { itemBtn(); $('jumpBtn').hidden = !save.btn; $('table').classList.toggle('two', !!save.btn); const c = pal().bg; if (c !== tint) { tint = c; document.documentElement.style.setProperty('--bg', c); } }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  $('menuBtn').addEventListener('click', () => { if (!busy) { persist(); showMenu(false); } });
  $('mapBtn').addEventListener('click', () => { if (!busy) { persist(); showMap(); } });
  function soundLabel() { /* 音のボタンはメニューの中にある */ }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, h, f) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 2); c.width = w * d; c.height = h * d; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(d, d); f(g); return c; }
  const vineS = (g, x, y0, x1, y1, c) => { const q = c || VC.v; g.beginPath(); g.moveTo(x, y0); g.lineTo(x1, y1); g.lineCap = 'round'; for (const [s, w] of [[q[0], 9], [q[1], 5.6]]) { g.strokeStyle = s; g.lineWidth = w; g.stroke(); } const n = Math.floor(Math.hypot(x1 - x, y1 - y0) / 26); for (let i = 1; i < n; i++) A.leaf(g, x + (x1 - x) * i / n, y0 + (y1 - y0) * i / n, 14, i % 2 ? 0.5 : Math.PI - 0.5, q[3], q[4]); };
  const mokuS = (g, x, y, a, s, o) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); A.moku(g, Object.assign({ hang: 1, hands: true, leg: 0.4, t: 1, look: look() }, o)); g.restore(); };
  const arrow = (g, pts, c) => { A.L(g, pts, c || '#fff', 5); const [a, b] = pts.slice(-2), t = Math.atan2(b[1] - a[1], b[0] - a[0]); A.L(g, [[b[0] - Math.cos(t - 0.6) * 13, b[1] - Math.sin(t - 0.6) * 13], b, [b[0] - Math.cos(t + 0.6) * 13, b[1] - Math.sin(t + 0.6) * 13]], c || '#fff', 5); };
  // ---------- 説明の絵（280×150） ----------
  const back0 = (g, w, h, p, r) => { A.R(g, 0, 0, w, h, r || 20, '#fff'); g.save(); g.clip(); g.save(); g.beginPath(); B.far(g, w, h * 1.2, p); g.restore(); };
  function vineIcon(g, k, y1) {   // つかまる物 k を (0,0) からつるす
    if (k === 'take') { A.L(g, [[-26, y1 + 60], [-12, y1 * 0.4], [6, 6]], '#33601f', 17); A.L(g, [[-26, y1 + 60], [-12, y1 * 0.4], [6, 6]], '#84c24e', 12); for (const [x, y] of [[-20, y1 * 0.8], [-12, y1 * 0.42]]) A.R(g, x - 9, y, 18, 5, 2, '#33601f'); for (const a of [-0.4, 0.2, 0.8]) A.leaf(g, 2, 16, 34, a, '#4f9a34', '#a2dc68', 0.16); return; }
    if (k === 'haguruma') { g.save(); g.translate(0, y1 * 0.5); g.scale(0.5, 0.5); B.gear(g, 92); g.restore(); return; } if (k === 'tsuna') { A.L(g, [[-70, 14], [70, y1 * 0.8]], '#4a2c22', 7); A.L(g, [[-70, 14], [70, y1 * 0.8]], '#f0cfa0', 3.6); g.save(); g.translate(-10, y1 * 0.43 + 12); B.handle(g); g.restore(); return; }
    const c = VC[k] || VC.v; if (k === 'hikari') A.L(g, [[0, 0], [0, y1]], '#5ff0d055', 24); vineS(g, 0, 0, 0, y1, c); if (k === 'omoi') { g.save(); g.translate(0, y1 + 10); B.heavy(g); g.restore(); } if (k === 'kabuto') B.beetle(g, 1); if (k === 'nagare') { g.save(); g.scale(0.85, 0.85); B.meteor(g, 1); g.restore(); } if (k === 'rest') { g.save(); g.translate(0, y1); g.scale(0.7, 0.7); A.lantern(g, true); g.restore(); } if (k === 'long') for (let a = 0; a < 5; a++) A.E(g, Math.cos(a * TAU / 5) * 6, y1 + Math.sin(a * TAU / 5) * 6, 5.4, 5.4, '#fff');
  }
  function foeIcon(g, k) {
    if (k === 'taki') { A.R(g, -30, -60, 60, 130, 0, A.V(g, -30, 0, 30, 0, ['#bfeaf8', '#ffffff', '#bfeaf8'])); for (let i = 0; i < 4; i++) A.L(g, [[-20 + i * 13, -40 + i * 9], [-20 + i * 13, 10 + i * 9]], '#7fc8e2', 3); return arrow(g, [[0, 0], [0, 44]], '#2a7aa8'); }
    if (k === 'kaze' || k === 'karui') { for (let i = 0; i < 4; i++) B.Q(g, [[-60, -30 + i * 20], [0, -46 + i * 20], [60, -30 + i * 20]], '#ffffffcc', 4); if (k === 'karui') { arrow(g, [[0, 40], [0, -34]]); } else arrow(g, [[-40, 48], [44, 48]]); return; }
    if (k === 'yami') { A.E(g, 0, 0, 100, 80, '#0a0a30aa'); A.glow(g, 0, 0, 54, '#fff6c0ff', 0.9); g.save(); g.translate(0, 22); g.scale(0.7, 0.7); A.head(g, 0, -20, look(), '', 0); g.restore(); return; } if (k === 'yougan') { A.R(g, -90, 16, 180, 80, 0, A.V(g, 0, 16, 0, 70, ['#ffd84a', '#e8441a'])); for (let i = 0; i < 5; i++) A.E(g, -60 + i * 30, 16, 17, 8, '#ffe27a'); return arrow(g, [[0, 0], [0, -46]]); }
    if (k === 'toge') return A.thorn(g, 28); if (k === 'arashi') { A.E(g, -6, 0, 46, 38, '#2a2050'); A.E(g, 6, -8, 32, 24, '#43357a'); return A.L(g, [[-8, 16], [8, 32], [-4, 36], [14, 58]], '#ffe98a', 5); }
    const q = { x: 0, y: 0, dir: 1, on: 1, u: 0.7, a: 0.5, h: 74, warn: 0 }; if (k === 'hi') g.translate(0, 40); if (k === 'kaminari') g.translate(0, -26); if (k === 'wani') { g.translate(4, 10); g.scale(0.9, 0.9); } B.foe(g, k, q, 1.2);
  }
  function newsPic(g, k) {
    const [ka, kb] = k.split(':'), w = kb ? Math.max(0, E.WORLDS.findIndex((q) => q.vine === kb || q.foes.includes(kb) || q.boss === kb)) : 0, dots = (f) => { for (let i = 1; i < 9; i++) { const q = f(i / 9); A.E(g, q[0], q[1], 3.2, 3.2, '#fff'); } };
    if (kb || k === 'run') {
      const p = palFor(w, 1); back0(g, 280, 150, p); const at = (x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); };
      if (k === 'run') { vineS(g, 60, 0, 88, 60); mokuS(g, 88, 56, -0.4, 0.55, { mood: 'happy' }); dots((t) => [100 + t * 90, 56 - Math.sin(t * 2.8) * 34 + t * 14]); at(220, 70, 0.42, () => A.flower(g, 1, 1)); A.T(g, '∞', 240, 132, 34, '#ffe14a', '#17332b'); }
      else if (ka === 'v') {
        if (kb === 'take') { at(150, 16, 1, () => vineIcon(g, kb, 110)); mokuS(g, 153, 26, 0, 0.55); dots((t) => [176 + t * 84, 34 - Math.sin(t * 2.4) * 26 + t * 40]); } else if (kb === 'haguruma') { at(130, 14, 1.1, () => vineIcon(g, kb, 110)); mokuS(g, 182, 66, 0, 0.5); arrow(g, [[176, 24], [206, 46], [212, 60]]); } else if (kb === 'tsuna') { at(130, 4, 1.4, () => vineIcon(g, kb, 90)); mokuS(g, 118, 74, 0, 0.5); arrow(g, [[178, 60], [230, 84]]); }
        else { at(120, kb === 'nagare' ? 40 : 18, 1, () => vineIcon(g, kb, kb === 'nagare' ? 70 : 96)); if (kb === 'omoi') { arrow(g, [[72, 40], [72, 100]]); at(222, -36, 1, () => B.door(g, 110)); arrow(g, [[222, 112], [222, 86]]); mokuS(g, 120, 46, 0, 0.46); } else { mokuS(g, 120, kb === 'nagare' ? 72 : 54, 0, 0.5, kb === 'gomu' ? { mood: 'happy' } : {}); if (kb === 'kabuto') { arrow(g, [[84, 26], [44, 26]]); arrow(g, [[158, 26], [200, 26]]); } if (kb === 'gomu') arrow(g, [[176, 110], [190, 24]]); if (kb === 'nagare') arrow(g, [[176, 44], [240, 38]]); if (kb === 'kire') { A.T(g, '3びょうで', 212, 66, 19, '#fff', '#17332b'); A.T(g, '切れます', 212, 92, 19, '#ffd0a0', '#17332b'); } if (kb === 'hikari') { g.globalAlpha = 0.25; vineS(g, 216, 0, 216, 96, VC.hikari); g.globalAlpha = 1; } } }
      } else if (ka === 'f') at(140, 76, kb === 'hachi' || kb === 'koumori' ? 1.5 : 1, () => foeIcon(g, kb)); else { const air = !GROUND[kb], y = kb === 'kyojin' ? 60 : air ? 86 : 140; at(kb === 'hebi' ? 190 : kb === 'hachi' ? 150 : 128, y, kb === 'kyojin' ? 0.6 : 0.8, () => C3.boss(g, kb, { t: 0.3, s: 'walk', dir: 1 })); if (BOSS[kb].way !== 'body') { A.L(g, [[250, 0], [250, 26]], '#7a5a2c', 4); at(250, 42, 0.85, () => C3.ball(g, kb)); } }
      g.restore(); return;
    }
    const p = A.PALS[{ toge: 'kiri', noboru: 'kiri', tane: 'kiri', arashi: 'arashi', kasa: 'yuhi' }[k] || 'asa']; back0(g, 280, 150, p); for (let i = 0; i < 8; i++) { g.save(); g.translate(i * 40, -4); A.bunch(g, 70, 26, 10, 26, p.leaf, i); g.restore(); }
    if (k === 'tsuta') { vineS(g, 70, 0, 102, 66); vineS(g, 222, 0, 222, 84); mokuS(g, 102, 62, -0.42, 0.55); dots((t) => [118 + t * 98, 62 - Math.sin(t * 2.6) * 38 + t * 16]); } else if (k === 'climb') { vineS(g, 140, 0, 140, 150); mokuS(g, 140, 46, 0, 0.6, { cl: 1 }); arrow(g, [[196, 92], [196, 34]]); arrow(g, [[86, 58], [86, 116]]); }
    else if (k === 'route') { vineS(g, 52, 0, 52, 62); mokuS(g, 52, 50, 0, 0.5); vineS(g, 220, 0, 220, 40); vineS(g, 240, 88, 240, 150); arrow(g, [[96, 60], [142, 30], [190, 30]]); arrow(g, [[96, 92], [142, 118], [200, 122]]); for (const [x, y] of [[158, 52], [150, 90]]) { g.save(); g.translate(x, y); A.fruit(g, 0.9); g.restore(); } } else if (k === 'hana') { g.save(); g.translate(140, 116); A.spring(g, 0); g.restore(); mokuS(g, 140, 22, 0, 0.55, { mood: 'happy' }); arrow(g, [[206, 108], [206, 32]]); }
    else if (k === 'hane' || k === 'tane' || k === 'kasa') { mokuS(g, 84, 34, 0, 0.58, { hang: k === 'hane' ? 0 : 1 }); if (k === 'tane') { vineS(g, 84, 14, 84, 110, VC.tane); mokuS(g, 84, 34, 0, 0.58); } if (k === 'kasa') { g.save(); g.translate(84, 22); g.scale(2, 2); A.item(g, 'kasa'); g.restore(); } g.save(); g.translate(204, 74); A.E(g, 0, 0, 44, 44, '#ffffffcc'); g.scale(1.9, 1.9); A.item(g, k); g.restore(); if (k === 'hane') arrow(g, [[126, 96], [140, 44]]); }
    else if (k === 'rescue') for (let i = 0; i < 3; i++) { g.save(); g.translate(56 + i * 84, 92); A.cage(g, (q) => B.friend(q, [0, 7, 1][i], 0.2), 0.2); g.restore(); } else if (k === 'toge') { for (const [x, y] of [[96, 84], [190, 100]]) { g.save(); g.translate(x, y); A.thorn(g, 26); g.restore(); } } else if (k === 'noboru') { vineS(g, 92, 60, 92, 150); vineS(g, 190, 0, 190, 92); mokuS(g, 92, 74, 0, 0.5); arrow(g, [[124, 66], [150, 40], [178, 44]]); } else if (k === 'arashi') { for (let i = 0; i < 4; i++) { A.E(g, 20 + (i % 2) * 16, 20 + i * 40, 46, 36, '#2a2050'); A.E(g, 30 + (i % 2) * 16, 14 + i * 40, 30, 22, '#43357a'); } vineS(g, 196, 0, 212, 60); mokuS(g, 212, 54, -0.3, 0.55, { mood: 'oh', wind: 1 }); A.L(g, [[88, 50], [108, 72], [96, 78], [120, 104]], '#ffe98a', 5); } else if (k === 'boss') { A.R(g, 0, 136, 280, 20, 0, '#6d8a3c'); g.save(); g.translate(128, 138); g.scale(0.95, 0.95); A.boar(g, { t: 0, s: 'walk', dir: 1 }); g.restore(); g.save(); g.translate(238, 46); A.nut(g, 19); g.restore(); A.L(g, [[238, 0], [238, 28]], '#7a5a2c', 4); }
    g.restore();
  }
  function titlePic(g) { const p = A.PALS.asa; back0(g, 300, 150, p, 22); for (let i = 0; i < 9; i++) { g.save(); g.translate(i * 38, -2); A.bunch(g, 74, 30, 12, 28, p.leaf, i + 2); g.restore(); } vineS(g, 118, 0, 140, 66); vineS(g, 236, 0, 236, 82); mokuS(g, 140, 58, -0.34, 0.66, { mood: 'happy' }); for (const [x, y] of [[196, 46], [58, 92], [264, 104]]) { g.save(); g.translate(x, y); A.fruit(g, 1.05); g.restore(); } g.restore(); }
  function icon(g, k, s) {   // 図鑑・一覧の小さな絵（中心が原点。s=大きさ）
    const [a, b] = k.split(':'), Q = (z, f, x, y) => { g.save(); g.translate(x || 0, y || 0); g.scale(z, z); f(); g.restore(); }, u = s / 46;
    if (a === 'fruit') Q(s / 34, () => A.fruit(g, 1)); else if (a === 'coin') Q(s / 34, () => A.coin(g, 1.2)); else if (a === 'toge') Q(s / 34, () => A.thorn(g, 10)); else if (a === 'goal') Q(s / 130, () => A.flower(g, 0, 1)); else if (a === 'bud') Q(u * 1.15, () => B.friend(g, +b, 0.4));
    else if (a === 'v') Q(u * (b === 'haguruma' ? 0.42 : b === 'tsuna' ? 0.3 : 0.38), () => { g.translate(0, b === 'haguruma' ? -25 : -42); vineIcon(g, b, b === 'nagare' ? 66 : 84); }); else if (a === 'f') Q(u * ({ maruta: 0.3, hachi: 0.85, koumori: 0.55, tori: 0.4, pakkun: 0.62, ishi: 0.62, wani: 0.36 }[b] || 0.36), () => foeIcon(g, b)); else if (a === 'b') Q(u * ({ hebi: 0.2, wani: 0.24, tokage: 0.25, kyojin: 0.17, hachi: 0.3, washi: 0.28 }[b] || 0.29), () => C3.boss(g, b, { t: 0.3, s: 'calm', dir: 1, calm: 1 }), b === 'hebi' ? 13 * u : b === 'hachi' ? 6 * u : 0, GROUND[b] ? 17 * u : b === 'kyojin' ? -14 * u : 0);
    else if (a === 'fur' || a === 'hat' || a === 'scarf') Q(u * 0.6, () => { const w = save.wear, l = Object.assign(B.look(a === 'fur' ? +b : w.fur, a === 'scarf' ? +b : w.scarf), { hat: a === 'hat' ? +b : 0 }); if (a === 'scarf') { g.translate(8, -46); A.moku(g, { hang: 1, hands: false, leg: 0, t: 1, wind: 0.8, look: l }); } else { g.translate(0, 38); A.head(g, 0, -30, l, '', 0); } }); else if (a === 'trail') { const c = B.TRAILS[+b][1]; for (let i = 0; i < 6; i++) { g.globalAlpha = 0.35 + i * 0.13; A.E(g, (-16 + i * 7) * u, (9 - Math.sin(i * 0.6) * 15) * u, (3 + i * 0.9) * u, (3 + i * 0.9) * u, c[i % c.length]); } g.globalAlpha = 1; }
    else if (a === 'pow') Q(u, () => ({ far: () => Q(1.2, () => A.item(g, 'hane')), reach: () => { vineS(g, 0, -22, 0, 20); A.E(g, 0, 4, 9, 9, '#5e331c'); A.E(g, 0, 4, 6.4, 6.4, '#ffe2bb'); }, heart: () => A.heart(g, 1.5, '#ff4f6d', '#8f1f3a'), guard: () => { A.leaf(g, 0, 16, 36, -Math.PI / 2, '#4faf4a', '#a2e070', 0.5); }, fall: () => Q(1.2, () => A.item(g, 'kasa')), climb: () => { vineS(g, 0, -22, 0, 22); arrow(g, [[13, 14], [13, -12]], '#2a7a4a'); }, coin: () => { A.coin(g, 1.1); A.T(g, '×2', 9, 18, 15, '#fff', '#7a4a10'); }, magnet: () => { g.beginPath(); g.arc(0, -2, 12, Math.PI, 0); g.lineTo(12, 13); g.moveTo(-12, -2); g.lineTo(-12, 13); g.lineWidth = 9; g.strokeStyle = '#e0484a'; g.stroke(); for (const d of [-12, 12]) A.R(g, d - 4.5, 9, 9, 7, 1, '#fff'); }, calm: () => { for (let i = 0; i < 3; i++) B.Q(g, [[-18, -10 + i * 10], [0, -20 + i * 10], [18, -10 + i * 10]], '#4aa8c8', 4); }, thorn: () => A.thorn(g, 13), water: () => { A.E(g, 0, 14, 20, 6, '#4aa8d8'); arrow(g, [[0, 8], [0, -14]], '#2a7aa8'); }, wing: () => { for (const d of [-1, 1]) A.leaf(g, d * 3, 6, 24, d > 0 ? -0.6 : Math.PI + 0.6, '#cfe4ff', '#ffffff', 0.4); } }[b])()); else Q(s / 34, () => A.item(g, k));
  }
  function dialog(html, actions) {
    letGo(); card.innerHTML = html; acts = actions; sheet.hidden = false; idle = 0; paused = false; const each = (k, f) => card.querySelectorAll(`[data-${k}]`).forEach((q) => { const d = q.dataset[k].split('|'); q.replaceWith(f(...d)); });
    each('title', () => mini(300, 150, titlePic)); each('news', (k) => mini(280, 150, (g) => newsPic(g, k))); each('face', (m, w) => mini(+w, +w, (g) => { const z = w / 62; g.scale(z, z); g.translate(-4 + 31, 42 + 32); A.head(g, 4, -42, look(), m, 0); })); each('ic', (k, w) => mini(+w, +w, (g) => { g.translate(w / 2, w / 2); icon(g, k, +w); }));
    each('world', (w) => mini(132, 62, (g) => { back0(g, 132, 62, palFor(+w, 1), 12); g.save(); g.translate(30, 2); g.scale(0.5, 0.5); vineIcon(g, E.WORLDS[w].vine || 'v', E.WORLDS[w].vine === 'nagare' ? 60 : 78); g.restore(); const b = E.WORLDS[w].boss; g.save(); g.translate(b === 'hebi' ? 108 : 92, GROUND[b] ? 58 : b === 'kyojin' ? 26 : 36); const z = b === 'kyojin' ? 0.24 : b === 'hebi' ? 0.3 : 0.36; g.scale(z, z); C3.boss(g, b, { t: 0.3, s: beat(+w) ? 'calm' : 'walk', dir: -1, calm: beat(+w) }); g.restore(); g.restore(); }));
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; if (document.activeElement) document.activeElement.blur(); };
  const close = () => { shut(); hud(); idle = 0; last = performance.now(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const ic = (k, w) => `<span data-ic="${k}|${w || 46}"></span>`, coinHtml = () => `<p class="coin">コイン <b>${save.coin}</b></p>`;

  let menuFirst = true;
  // トップページ（いちごおもちゃ箱）へ。サイトの外（Claude の中など）では、新しいタブで開く
  const homeBtn = () => `<a class="home" ${document.querySelector('.site-nav') ? 'href="../"' : 'href="https://marine-ku.github.io/puzzle-box/" target="_blank" rel="noopener"'}>いちごおもちゃ箱にもどる</a>`;
  // ステージを作って始める（少し時間がかかるので、先に「じゅんび中」を出す）
  // 同じステージで2回失敗するたびに、ハートを1つふやす（2つまで）
  function fresh1(g) { E.setup(g, save.bud); const e = Math.min(2, Math.floor((save.fail[g.level] || 0) / 2)); if (g.t === 0 && e) { g.max += e; g.hearts = g.max; } return g; }
  function go(n, quiet, then) { shut(); busy = true; if (!quiet) toast('じゅんび中…'); setTimeout(() => { const g = fresh1(E.newGame(n)); $('toast').classList.remove('on'); begin(g, quiet); if (then) then(); }, 40); }
  // ほかの遊びに切りかえる前に、いまの遊びをとっておく
  function swap(run) { if (!!st.run === run) return false; persist(); if (run) { if (save.run) { begin(E.unpack(save.run)); return true; } } else if (save.game) { begin(E.unpack(save.game)); return true; } return false; }
  function showMenu(first) {
    menuFirst = first; const s = st.run ? save.game : null, on = !st.run && live(st) && st.t > 0 || !!s, n = save.level, r = st.run ? live(st) : !!save.run, rd = st.run && live(st) ? dist() : save.run ? Math.floor(save.run.z || 0) : 0, k = KINDS[kindOf(n)], can = WEAR.some(([q, L, c]) => L.some((_, i) => c(i) && !save.have[q + i] && c(i) <= save.coin));
    dialog(`
      <div class="art"><span data-title="1"></span></div>
      <h2>ぶらぶら<br>ジャングル</h2>
      <p class="sub">どの道を行くかは、あなたしだい</p>
      <div class="btns">
        <button type="button" class="main" data-a="play">${on ? 'つづきから' : 'はじめる'}<small>${nm(n)}${k ? '　' + k : ''}</small></button>
        ${on && !st.run ? '<button type="button" data-a="again">このステージをはじめから</button>' : ''}
        <button type="button" data-a="worlds">場所をえらぶ<small>星 ${starSum()}こ</small></button>
        ${save.stars[3] || save.far ? `<button type="button" data-a="run">どこまでもジャングル<small>${r ? `つづきから　${rd}m` : save.far ? `さいこう ${save.far}m` : '花に着くたび、パワーがふえます'}</small></button>${r ? '<button type="button" data-a="rerun">どこまでもジャングルを はじめから</button>' : ''}` : ''}
        <div class="row two"><button type="button" data-a="mura">大きな木の村</button><button type="button" data-a="buds">なかま${save.bud >= 0 ? `<small>${B.PALS10[save.bud][0]}</small>` : ''}</button><button type="button" data-a="wear">きせかえ${can ? '<small>買えます</small>' : ''}</button><button type="button" data-a="zukan">いきもの図鑑</button></div>
        <button type="button" data-a="help">あそびかた</button>
        <p class="pace" id="clL">飛び方</p>
        <div class="row two" role="group" aria-labelledby="clL">${['画面をタップ', '「とぶ」ボタン'].map((q, i) => `<button type="button" class="${save.btn === i ? 'main' : ''}" aria-pressed="${save.btn === i}" data-a="btn" data-n="${i}">${q}</button>`).join('')}</div>
        <p class="pace" id="paceL">ゲームの速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        <div class="row two"><button type="button" data-a="line" aria-pressed="${save.line}">飛ぶ道の点線 ${save.line ? 'あり' : 'なし'}</button><button type="button" data-a="kage" aria-pressed="${save.kage}">前の自分のかげ ${save.kage ? 'あり' : 'なし'}</button><button type="button" data-a="music" aria-pressed="${save.music}">曲 ${save.music ? 'あり' : 'なし'}</button><button type="button" data-a="sound" aria-pressed="${save.sound}">効果音 ${save.sound ? 'あり' : 'なし'}</button></div>
        ${accountBtn()}
        ${homeBtn()}
      </div>`,
    { play: () => { if (st.run && swap(false)) return; if (st.run) { persist(); go(save.level); return; } close(); if (!on) intro(); }, again: () => go(st.level), worlds: showWorlds, help: showHelp, mura: showMura, buds: showBuds, wear: () => showWear(0), zukan: () => showZukan(0),
      run: () => { if (st.run && live(st)) { close(); return; } if (swap(true)) return; newRun(); }, rerun: () => dialog('<h2>はじめから？</h2><p>いまの「どこまでもジャングル」は、ここでおしまいになります。取ったコインと、さいこう記録は残ります。</p><div class="btns"><button type="button" class="main" data-a="ok">はじめから</button><button type="button" data-a="no">もどる</button></div>', { ok: () => { bank(); newRun(); }, no: () => showMenu(menuFirst) }),
      btn: (b) => { save.btn = +b.dataset.n; hud(); stay(); }, line: () => { save.line = !save.line; stay(); }, kage: () => { save.kage = !save.kage; kage = save.kage ? ghostOf(st) : null; stay(); }, pace: (b) => { save.pace = +b.dataset.n; stay(); }, music: () => { save.music = !save.music; stay(); }, sound: () => { save.sound = !save.sound; stay(); if (save.sound) snd('item'); }, account: () => accountAct() });
  }
  function stay() { persist(); const y = card.scrollTop; showMenu(menuFirst); card.scrollTop = y; }
  const starHtml = (n) => [1, 2, 3].map((i) => `<i class="${n >= i ? 'on' : ''}">★</i>`).join('');
  const starsOf = (w) => { let a = 0; for (let k = 1; k <= E.PER; k++) a += save.stars[w * E.PER + k] || 0; return a; };
  function showWorlds() {
    const last = Math.max(10, wOf(topN())), cur = wOf(save.level), oku = opened(E.MAIN + 1);
    dialog(`<h2>場所をえらぶ</h2><p class="sub">あつめた星　${starSum()}こ</p><div class="worlds">${E.WORLDS.map((q, w) => { const ok = opened(w * E.PER + 1); return `<button type="button" class="${w === cur ? 'cur' : ''}" data-a="w" data-n="${w}" ${ok ? '' : 'disabled'}><span data-world="${w}"></span><b>${ok ? q.name : '？？？'}</b><small>${ok ? `★ ${starsOf(w)} / 36${beat(w) ? '　クリア' : ''}` : 'まだ行けません'}</small></button>`; }).join('')}</div>
      <div class="btns"><button type="button" data-a="oku" ${oku ? '' : 'disabled'}>おくのジャングル<small>${oku ? `場所としかけがまざります。どこまでも続きます${last > 10 ? `（いま ${last - 9}）` : ''}` : `${E.WORLDS[9].name}をクリアすると行けます。どこまでも続きます`}</small></button><button type="button" class="main" data-a="back">もどる</button></div>`,
    { w: (b) => showStages(+b.dataset.n), oku: () => showStages(Math.max(10, last)), back: () => showMenu(menuFirst) });
  }
  function showStages(w) {
    const n0 = w * E.PER;
    dialog(`<h2>${wName(w)}</h2><p class="sub">あつめた星　${starsOf(w)} / 36</p>${w < 10 ? `<div class="art"><span data-world="${w}"></span></div>` : ''}<div class="stages">${Array.from({ length: E.PER }, (_, i) => n0 + i + 1).map((n) => { const k = kindOf(n); return `<button type="button" class="${save.level === n ? 'cur' : ''}" data-a="go" data-n="${n}" ${opened(n) ? '' : 'disabled'} aria-label="ステージ${kOf(n)} ${KINDS[k]}">${k === 'boss' ? '<span class="bs">ボス</span>' : kOf(n)}<small>${starHtml(save.stars[n] || 0)}</small></button>`; }).join('')}</div>
      ${w >= 10 ? `<div class="row two pg"><button type="button" data-a="pg" data-n="${w - 1}" ${w > 10 ? '' : 'disabled'}>前へ</button><button type="button" data-a="pg" data-n="${w + 1}" ${opened(n0 + E.PER + 1) ? '' : 'disabled'}>次へ</button></div>` : ''}<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { go: (b) => { const n = +b.dataset.n; if (n === st.level && !st.run && live(st) && st.t > 0) { close(); return; } if (st.run) persist(); go(n); }, pg: (b) => showStages(+b.dataset.n), back: showWorlds });
  }
  const wants = (g) => g.boss ? [`${BOSS[g.boss.id].name}に勝つ`, 'ハートを2つ以上残す', 'ハートを減らさない'] : [g.lava !== null ? '溶岩より早く、のぼりきる' : { reach: 'ゴールの花まで行く', rescue: '迷子の3びきと、ゴールする', climb: 'いちばん上まで、のぼる', chase: 'あらしから逃げきる' }[g.kind], 'ひかりの実を5つ取る', 'ハートを減らさない'];
  function showHelp() {
    dialog(`<h2>あそびかた</h2><div class="art"><span data-news="tsuta"></span></div><ul><li><b>ポンとタップ</b>すると、ゆれた勢いで飛びます。つたの近くに来ると、<b>ひとりでにつかまります</b>。</li><li>点線は、いま飛んだときの道です。<b>黄色</b>なら、つたかゴールにとどきます。ななめ上に上がったときに飛ぶと「ぴったり」で、遠くへ飛べます。</li><li><b>上下になぞる</b>と上り下り、<b>左右になぞる</b>とゆれが大きくなります。指をはなしても、つかまったままです。</li><li>どのつたへ飛ぶかは自由です。<b>「地図」</b>で道と実の場所を見られます。後ろへもどることもできます。</li></ul><h3>ハートと、やり直し</h3><p>落ちたり、とげやじゃまに当たったりすると、ハートが1つ減ります。落ちたときは、最後につかまった<b>ちょうちんのつた</b>（金色）から続けます。ハートがなくなると、ステージのはじめからです。同じステージで2回失敗すると、つぎはハートが1つ多く始まります。</p><h3>道具</h3><div class="gims">${Object.keys(E.ITEMS).map((k) => `<div>${ic(k)}<p><b>${E.ITEMS[k][0]}</b>${E.ITEMS[k][1]}</p></div>`).join('')}<div>${ic('heart')}<p><b>ハート</b>減ったハートが1つもどります</p></div></div><h3>星は3つまで</h3><p>ゴールする・ひかりの実を5つ取る・ハートを減らさない。別々の回にそろえても大丈夫です。星がふえると、<b>大きな木の村</b>が育ちます。</p><h3>ステージは、どこまでも</h3><p>10の場所の先に「おくのジャングル」が続きます。新しいステージは自動で作られるので、終わりがありません。クリアしたステージをもう一度遊ぶと、<b>前の自分のかげ</b>と競走できます。</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => showMenu(menuFirst) });
  }

  // ---------- 大きな木の村・なかま・きせかえ・図鑑 ----------
  const buds = () => B.PALS10.map((_, i) => hasBud(save, i));
  function showMura() {
    const s = starSum(), nx = C3.VILLAGE.find((q) => q[0] > s), dn = C3.VILLAGE.filter((q) => q[0] <= s);
    dialog(`<h2>大きな木の村</h2><p class="sub">${nx ? `あと ${nx[0] - s}この星で「${nx[1]}」ができます` : '村が完成しました！'}</p><div class="mura" id="mura"></div><p class="sub">助けた動物と、なかよくなったボスが暮らします。</p><div class="tags">${C3.VILLAGE.map((q) => `<span class="${q[0] <= s ? 'on' : ''}">${q[0] <= s ? q[1] : `★${q[0]}`}</span>`).join('')}</div><div class="btns"><button type="button" class="main" data-a="ok">もどる</button></div>`, { ok: () => showMenu(menuFirst) });
    const c = mini(340, 430, (g) => { g.beginPath(); g.rect(0, 0, 340, 430); g.clip(); C3.village(g, { stars: s, buds: buds(), won: E.WORLDS.map((_, i) => beat(i)), look: look(), t: 0.6 }); }); c.style.width = '100%'; c.style.height = 'auto'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `村の絵。${dn.map((q) => q[1]).join('、') || 'まだ大きな木だけです'}`); $('mura').append(c);
  }
  function showBuds() {
    const L = buds(); dialog(`<h2>なかま</h2><p class="sub">1ぴきだけ、いっしょに行けます。新しいなかまは、それぞれの場所の6番目のステージで助けられます。</p><div class="gims pick"><button type="button" data-a="b" data-n="-1" class="${save.bud < 0 ? 'cur' : ''}"><p><b>ひとりで行く</b></p></button>${B.PALS10.map((q, i) => L[i] ? `<button type="button" data-a="b" data-n="${i}" class="${save.bud === i ? 'cur' : ''}" aria-pressed="${save.bud === i}">${ic('bud:' + i, 52)}<p><b>${q[0]}</b>${q[1]}</p></button>` : `<div class="locked"><span class="q">？</span><p><b>？？？</b>${E.WORLDS[i].name} 6 で会えます</p></div>`).join('')}</div><div class="btns"><button type="button" class="main" data-a="ok">きめる</button></div>`,
      { b: (b) => { const y = card.scrollTop; save.bud = +b.dataset.n; budP.px = undefined; if (st.t === 0) { if (st.run) E.setup(st, save.bud, st.pow); else fresh1(st); } persist(); showBuds(); card.scrollTop = y; if (st.t > 0 && live(st)) toast('つぎのステージから いっしょに行きます'); }, ok: () => showMenu(menuFirst) });
  }
  function showWear(t) {
    const [k, L, cost, name] = WEAR[t], cur = save.wear[k];
    dialog(`<h2>きせかえ</h2><div class="wearNow" id="wn"></div>${coinHtml()}<div class="row four">${WEAR.map((q, i) => `<button type="button" class="${i === t ? 'main' : ''}" aria-pressed="${i === t}" data-a="tab" data-n="${i}">${q[3]}</button>`).join('')}</div><div class="menu" aria-label="${name}">${L.map((q, i) => { const nmx = Array.isArray(q) ? q[0] : q, h = owned(save, k, i); return `<button type="button" data-a="pick" data-n="${i}" class="pickb ${cur === i ? 'cur' : ''}" aria-pressed="${cur === i}" ${!h && save.coin < cost(i) ? 'disabled' : ''}>${ic(k + ':' + i, 58)}<b>${nmx}</b><small>${cur === i ? '使っています' : h ? 'もっています' : cost(i) + 'コイン'}</small></button>`; }).join('')}</div><div class="btns"><button type="button" class="main" data-a="ok">きめる</button></div>`,
      { tab: (b) => showWear(+b.dataset.n), pick: (b) => { const i = +b.dataset.n, y = card.scrollTop; if (!owned(save, k, i)) { if (save.coin < cost(i)) return; save.coin -= cost(i); save.have[k + i] = 1; snd('buy'); } else snd('item'); save.wear[k] = i; stamps = {}; persist(); showWear(t); card.scrollTop = y; }, ok: () => showMenu(menuFirst) });
    $('wn').append(mini(150, 128, (g) => { const c = B.TRAILS[save.wear.trail][1]; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.25 + i * 0.08; A.E(g, 8 + i * 6, 96 - i * 3.4, 4 + i, 4 + i, c[i % c.length]); } g.globalAlpha = 1; mokuS(g, 84, 16, 0, 1, { mood: 'happy', wind: 0.6 }); }));
  }
  function showZukan(t) {
    const T = [['なかま', B.PALS10.map((q, i) => ['bud:' + i, q[0], q[1], hasBud(save, i)])], ['ボス', E.WORLDS.map((w, i) => ['b:' + w.boss, BOSS[w.boss].name, beat(i) ? `${w.name}にいました。いまは、村で暮らしています` : `${w.name}のいちばん奥にいます`, save.met['b:' + w.boss] || beat(i)])], ['じゃま', ['toge', 'arashi', ...E.WORLDS.flatMap((w) => w.foes)].map((k) => ['f:' + k, B.FOE[k][0], B.FOE[k][1], save.met['f:' + k] || save.met[k]])], ['つた', Object.keys(VINES).map((k) => ['v:' + k, VINES[k][0], VINES[k][1].replace(/<\/?b>/g, ''), save.met['v:' + k]])]], n = T.reduce((a, q) => a + q[1].filter((c) => c[3]).length, 0), m = T.reduce((a, q) => a + q[1].length, 0);
    dialog(`<h2>いきもの図鑑</h2><p class="sub">見つけた数　${n} / ${m}</p><div class="row four">${T.map((q, i) => `<button type="button" class="${i === t ? 'main' : ''}" aria-pressed="${i === t}" data-a="tab" data-n="${i}">${q[0]}</button>`).join('')}</div><div class="gims">${T[t][1].map((q) => q[3] ? `<div>${ic(q[0], 64)}<p><b>${q[1]}</b>${q[2]}</p></div>` : '<div class="locked"><span class="q">？</span><p><b>？？？</b>まだ会っていません</p></div>').join('')}</div><div class="btns"><button type="button" class="main" data-a="ok">もどる</button></div>`, { tab: (b) => showZukan(+b.dataset.n), ok: () => showMenu(menuFirst) });
  }
  function meet(g) { const m = save.met; for (const v of g.vines) m['v:' + v.k] = 1; for (const f of g.foes) m['f:' + f.k] = 1; for (const k of Object.keys(g.sp.foes || {})) if (k !== 'yougan' || g.lava !== null) m['f:' + k] = 1; if (g.thorns.length) m['f:toge'] = 1; if (g.storm !== null) m['f:arashi'] = 1; if (g.boss) m['b:' + g.boss.id] = 1; }

  // 地図：ステージ全体と、取り残した物。指でなぞって動かせる
  function showMap() {
    const up1 = st.kind === 'climb', top = up1 ? -60 : 20, h0 = st.H - top + 20, s = up1 ? Math.min(300, W - 90) / st.W : 270 / h0, w = Math.round(st.W * s), h = Math.round(h0 * s), foes = [...new Set(st.foes.map((q) => q.k))];
    dialog(`<h2>地図</h2><p class="sub">${goalText(st)}</p><div class="map" id="map"></div><div class="legend"><span><i data-ic="fruit|24"></i>ひかりの実</span>${st.cages.length ? `<span><i data-ic="bud:${cageOf(st, st.cages[0])}|26"></i>迷子</span>` : ''}${st.thorns.length ? '<span><i data-ic="toge|26"></i>とげ</span>' : ''}${foes.map((k) => `<span><i data-ic="f:${k}|30"></i>${B.FOE[k][0]}</span>`).join('')}<span><i data-ic="goal|28"></i>ゴール</span></div><p class="sub">絵は、指でなぞると動きます</p><div class="btns"><button type="button" class="main" data-a="ok">もどる</button></div>`, { ok: close });
    const c = mini(w, h, (g) => {
      const p = pal(); g.fillStyle = A.V(g, 0, 0, 0, h, [p.sky[1], p.sky[2]]); g.fillRect(0, 0, w, h); g.scale(s, s); g.translate(0, -top); g.fillStyle = st.boss ? (p.ground || ['', '#6d8a3c'])[1] : p.water[1]; g.fillRect(0, st.boss ? E.FLOOR - 10 : st.H - 10, st.W, 60);
      const at = (q, z, f) => { g.save(); g.translate(q.x, q.y); g.scale(z, z); f(); g.restore(); }, k = 1 / s; for (const q of st.falls) { g.fillStyle = '#d8f6ffcc'; g.fillRect(q.x - q.w, top, q.w * 2, h0); } for (const d of st.doors) if (!d.open) { g.fillStyle = '#7a686c'; g.fillRect(d.x - 24, top, 48, h0); A.T(g, '石の戸', d.x, 130, 46, '#fff', '#3a2c34'); }
      for (const v of st.vines) { const q = VC[v.k] || VC.v; if (v.k === 'haguruma') { at(v, 1, () => B.gear(g, v.l)); continue; } if (v.k === 'tsuna') { const e = [[v.x, v.y], [v.x + v.ux * v.l, v.y + v.uy * v.l]]; A.L(g, e, '#4a2c22', 15); A.L(g, e, '#f0cfa0', 8); continue; } if (v.k === 'take') { A.L(g, [[v.x, v.y], [v.x, v.y - v.l]], '#33601f', 24); A.L(g, [[v.x, v.y], [v.x, v.y - v.l]], '#84c24e', 16); continue; } if (v.m) { g.globalAlpha = 0.3; A.L(g, [[v.x0 - v.m.ax, v.y0], [v.x0 + v.m.ax, v.y0]], '#fff', 10); g.globalAlpha = 1; } if (v.go) { g.globalAlpha = 0.45; A.L(g, [[v.x0, v.y0], [v.x0 + v.go.dx, v.y0 + v.go.dy]], '#fff2a0', 10); g.globalAlpha = 1; } A.E(g, v.x, v.y - 8, 40, 20, p.leaf[1]); A.L(g, [[v.x, v.y], [v.x, v.y + v.l]], q[0], 15); A.L(g, [[v.x, v.y], [v.x, v.y + v.l]], q[1], 9); if (v.k === 'rest') at({ x: v.x, y: v.y + v.l }, 1.5, () => A.lantern(g, st.vines[st.rest] === v)); if (v.k === 'kabuto') at(v, 1.3, () => B.beetle(g, 1)); if (v.k === 'nagare') at(v, 1.3, () => B.meteor(g)); if (v.k === 'omoi') at({ x: v.x, y: v.y + v.l }, 1.3, () => B.heavy(g)); }
      for (const q of st.springs) at(q, 1, () => A.spring(g, 0)); for (const q of st.thorns) at(q, 1.35, () => A.thorn(g, q.r)); for (const f of st.foes) at({ x: f.x, y: f.k === 'wani' || f.k === 'hi' ? st.H - 60 : f.y }, f.k === 'hachi' ? 1.7 : 1.2, () => B.foe(g, f.k, { dir: 1, on: 1, u: 0.6, a: 0.5, h: f.k === 'hi' ? 150 : 90 }, 1.2)); for (const q of st.items) if (!q.got) at(q, 1.7, () => A.item(g, q.k)); for (const q of st.cages) if (!q.got) at(q, 1.6, () => B.friend(g, cageOf(st, q), 0)); for (const q of st.fruits) if (!q.got) at(q, 2.2, () => { A.E(g, 0, 0, 18, 18, '#ffffffaa'); A.fruit(g, 1); });
      if (st.boss) { const b = st.boss; for (const q of st.nuts) if (q.s === 0) at(q, 1.2, () => C3.ball(g, b.id)); at({ x: b.x, y: GROUND[b.id] ? E.FLOOR - 8 : b.y }, 1, () => C3.boss(g, b.id, { t: 0, s: 'walk', dir: b.dir })); } else at(st.goal, 1.5, () => A.flower(g, 0, 1));
      at({ x: st.p.x, y: st.p.y + 30 }, 0.62 * k * 0.42, () => { g.translate(-4, 42); A.E(g, 4, -42, 44, 44, '#ffffffdd'); A.head(g, 4, -42, look(), '', 0); });
    }); const m = $('map'); m.append(c); m.scrollLeft = st.p.x * s - m.clientWidth * 0.35; m.scrollTop = (st.p.y - top) * s - m.clientHeight * 0.6;
  }
  function intro() {
    const k = !st.run && !save.told.tsuta ? 'tsuta' : newsKey(st); if (!k || save.told[k]) return false; const M = newsOf(k);
    dialog(`<p><span class="new">${st.run ? 'どこまでも' : nm(st.level)}</span></p><div class="art"><span data-news="${k}"></span></div><h2 class="${M[0].length > 8 ? 'long' : ''}">${M[0]}</h2><p>${M[1]}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { save.told[k] = 1; persist(); if (!intro()) close(); } }); return true;
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 260; parts.push({ x: st.p.x, y: st.p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190, t: 0, max: 1 + Math.random() * 0.6, c: ['#ff5d6e', '#ffd23f', '#6fd3f2', '#8fdc6a', '#c58af0', '#fff'][i % 6], r: Math.random() * 6, leaf: i % 2, z: 4 }); } }

  // ---------- 前の自分のかげ（この端末だけに、60ステージ分とっておく） ----------
  let kage = null, tape = null, ghosts = null;
  function ghostAll() { if (!ghosts) { try { ghosts = JSON.parse(localStorage.getItem(GKEY)) || {}; } catch (e) { ghosts = {}; } } return ghosts; }
  function ghostOf(g) { const q = g && !g.run && !g.boss && ghostAll()[g.level]; return q && q.v === 2 && Array.isArray(q.p) && q.p.length > 4 ? q : null; }
  function ghostSave(n, t) { const G = ghostAll(), o = G[n]; if (!tape || tape.length > 3000 || o && o.v === 2 && o.t <= t) return; delete G[n]; G[n] = { v: 2, t: Math.round(t * 10) / 10, p: tape }; const ks = Object.keys(G); if (ks.length > 60) delete G[ks[0] === String(n) ? ks[1] : ks[0]]; try { localStorage.setItem(GKEY, JSON.stringify(G)); } catch (e) { ghosts = {}; try { localStorage.removeItem(GKEY); } catch (q) { /* なくてもよい */ } } }

  // ---------- 勝ち・負け ----------
  async function win() {
    if (st.run) return segment(); const g = st, n = g.level, w = wOf(n), old = save.stars[n] || 0, s0 = starSum(), had0 = hasBud(save, w), ok = [true, g.boss ? g.hits < 2 : g.fruits.every((q) => q.got), g.hits === 0], race = kage; busy = true; letGo(); snd('win'); burst(60); fxMood = 9; const m = save.won, had = m[n] || [0, 0, 0]; m[n] = had.map((q, i) => (q || ok[i] ? 1 : 0)); save.stars[n] = m[n].reduce((a, c) => a + c, 0); const s = 1 + ok[1] + ok[2], add = g.coin + s * 5; save.coin += add; save.stats.plays++; save.game = null; delete save.fail[n]; save.level = n + 1; ghostSave(n, g.t); localSave(); persist2(); await sleep(1300); busy = false; fxMood = 0;
    const news = [], s1 = starSum(), vil = C3.VILLAGE.filter((q) => q[0] > s0 && q[0] <= s1); if (w < 10 && !had0 && hasBud(save, w)) news.push(`<div class="got">${ic('bud:' + w, 56)}<div><b>${B.PALS10[w][0]}</b>が、なかまになりました。メニューの「なかま」で、いっしょに行けます。</div></div>`); for (const q of vil) news.push(`<div class="got"><div>大きな木の村に「<b>${q[1]}</b>」ができました。</div></div>`); if (n === E.PER * (w + 1) && !old) news.push(`<div class="got"><div>${w < 9 ? `つぎは「<b>${E.WORLDS[w + 1].name}</b>」です。` : w === 9 ? '10の場所を、ぜんぶクリアしました！この先の「<b>おくのジャングル</b>」は、どこまでも続きます。' : '「おくのジャングル」は、まだまだ続きます。'}</div></div>`);
    dialog(`<p><span class="new">${nm(n)}</span></p><h2 class="${g.boss ? BOSS[g.boss.id].name.length > 8 ? 'long2' : 'long' : ''}">${g.boss ? BOSS[g.boss.id].name + 'と<br>なかよし！' : 'ゴール！'}</h2>${g.boss ? `<div class="art">${ic('b:' + g.boss.id, 104)}</div>` : ''}<div class="stars" aria-label="星${save.stars[n]}つ">${starHtml(save.stars[n])}</div><ul class="want">${wants(g).map((q, i) => `<li class="${m[n][i] ? 'on' : ''}">${m[n][i] ? '★' : '☆'} ${q}${ok[i] ? '' : m[n][i] ? '（前にできました）' : ''}</li>`).join('')}</ul>
      <div class="nums"><div><span>時間</span><b>${Math.floor(g.t / 60) ? Math.floor(g.t / 60) + '分' : ''}${Math.floor(g.t % 60)}<small>秒</small></b></div><div><span>ぴったり</span><b>${g.justs}</b></div><div><span>コイン</span><b>+${add}</b></div></div>${race ? `<p class="sub">${Math.abs(g.t - race.t) < 0.1 ? 'かげと、ほとんど同時に着きました！' : g.t < race.t ? `かげより ${(race.t - g.t).toFixed(1)}秒 はやく着きました！` : `かげのほうが ${(g.t - race.t).toFixed(1)}秒 はやく着きました`}</p>` : ''}${save.stars[n] > old && old ? '<p class="sub">星がふえました</p>' : ''}${news.join('')}
      <div class="btns"><button type="button" class="main" data-a="next">つぎのステージ</button><button type="button" data-a="again">もう一度あそぶ</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => go(n + 1), again: () => go(n), menu: () => go(n + 1, true, () => showMenu(false)) });
    setTimeout(() => { if (st === g) E.newGame(n + 1); }, 500);   // つぎのステージを先に作っておく
  }
  function persist2() { if (ready) { save.at = Date.now(); localSave(); cloudQueue(); cloudNow(); } }
  async function over() {
    if (st.run) return runOver(); const g = st, n = g.level; busy = true; letGo(); snd('over'); save.game = null; save.coin += g.coin; save.stats.plays++; save.fail[n] = (save.fail[n] || 0) + 1; persist2(); await sleep(900); busy = false; const got = g.fruits.filter((q) => q.got).length, skip = save.fail[n] >= 4 && !opened(n + 1), bud = buds().some((q) => q) && save.bud < 0;
    dialog(`<p><span class="new">${nm(n)}</span></p><h2>ハートが<br>なくなりました</h2><div class="art"><span data-face="hurt|110"></span></div><p class="sub">${g.boss ? `${BOSS[g.boss.id].name}の体力　のこり${g.boss.hp}` : `ひかりの実　${got} / 5`}</p><p>はじめから、もう一度挑戦しましょう。${save.fail[n] === 2 || save.fail[n] === 4 ? '<b>つぎは、ハートが1つ多く始まります。</b>' : ''}${bud ? 'メニューの「なかま」を連れていくと、助けてくれます。' : g.boss ? BNEWS[g.boss.id] : '「地図」で、別の道をさがすのもおすすめです。'}</p><div class="btns"><button type="button" class="main" data-a="again">もう一度</button>${skip ? '<button type="button" data-a="skip">つぎのステージへ進む<small>ここは、あとでもう一度遊べます</small></button>' : ''}<button type="button" data-a="stages">ステージをえらぶ</button><button type="button" data-a="menu">メニュー</button>${homeBtn()}</div>`,
      { again: () => go(n), skip: () => { save.skip[n] = 1; go(n + 1); }, stages: () => go(n, true, () => showStages(wOf(n))), menu: () => go(n, true, () => showMenu(false)) });
  }

  // ---------- どこまでもジャングル：花に着くたびに、パワーを1つえらぶ ----------
  function newRun() { const seed = (1 + Math.floor(Math.random() * 99999)) * 10 + Math.max(0, E.WORLDS.reduce((a, _, i) => (opened(i * E.PER + 1) ? i : a), 0)); save.run = null; shut(); busy = true; toast('じゅんび中…'); setTimeout(() => { $('toast').classList.remove('on'); begin(E.setup(E.newGame(1, seed), save.bud, [])); }, 40); }
  function bank() { const g = st.run ? st : save.run; if (!g) return; if (st.run) { save.coin += st.coin; save.far = Math.max(save.far, dist()); } else { save.coin += save.run.c || 0; save.far = Math.max(save.far, Math.floor(save.run.z || 0)); } save.run = null; if (st.run) st.status = 'end'; }
  async function segment() {
    const g = st, base = dist(), O = E.offers(g.run, g.level, g.pow); busy = true; letGo(); snd('win'); burst(40); fxMood = 9; save.far = Math.max(save.far, base); await sleep(900); busy = false; fxMood = 0;
    const next = (k) => { shut(); busy = true; toast('じゅんび中…'); setTimeout(() => { $('toast').classList.remove('on'); const pow = [...g.pow, k], q = E.setup(E.newGame(g.level + 1, g.run), g.bud, pow); q.hearts = Math.min(q.max, g.hearts + 1); q.mod.guard = g.mod.guard + (k === 'guard' ? 1 : 0); q.mod.water = g.mod.water + (k === 'water' ? 1 : 0); q.item = g.item; q.coin = g.coin; q.base = base; q.justs = g.justs; begin(q); }, 40); };
    dialog(`<p><span class="new">${base}m</span></p><h2>パワーを<br>1つえらぶ</h2><div class="gims pick">${O.map((k) => `<button type="button" data-a="p" data-k="${k}">${ic('pow:' + k, 54)}<p><b>${E.POWERS[k][0]}</b>${E.POWERS[k][1]}</p></button>`).join('')}</div><p class="sub">つぎは「${E.WORLDS[E.specOf(g.level + 1, g.run).w].name}」です。${g.hearts < g.max ? 'ハートも1つもどります。' : ''}</p>`, { p: (b) => { snd('buy'); next(b.dataset.k); } }); setTimeout(() => { if (st === g) E.newGame(g.level + 1, g.run); }, 300);
  }
  async function runOver() {
    const g = st, d = dist(), old = save.far; busy = true; letGo(); snd('over'); save.run = null; save.coin += g.coin; save.stats.runs++; save.far = Math.max(old, d); persist2(); await sleep(900); busy = false; const cnt = {}; g.pow.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
    dialog(`<p><span class="new">どこまでもジャングル</span></p><h2>おつかれさま！</h2><p class="score">${d}<small>m</small></p>${d > old && old ? '<p><span class="new">さいこう記録！</span></p>' : `<p class="sub">さいこう ${save.far}m</p>`}<div class="nums"><div><span>花</span><b>${g.level - 1}</b></div><div><span>ぴったり</span><b>${g.justs}</b></div><div><span>コイン</span><b>+${g.coin}</b></div></div>${g.pow.length ? `<div class="pows">${Object.keys(cnt).map((k) => `<span>${ic('pow:' + k, 34)}${cnt[k] > 1 ? '×' + cnt[k] : ''}</span>`).join('')}</div>` : ''}<div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button>${homeBtn()}</div>`, { again: newRun, menu: () => { if (save.game) begin(E.unpack(save.game), true); else { go(save.level, true, () => showMenu(false)); return; } showMenu(false); } });
  }

  // 新しくはじめる
  function begin(game, quiet) {
    st = game; meet(st); if (!sheet.hidden && !quiet) shut(); deco = null; back = {}; stamps = {}; letGo(); busy = false; pops = []; parts = []; glint = []; trail = []; budP.px = undefined; idle = 0; paused = false; saveT = 0; shake = 0; fxMood = 0; spinA = 0; if (!st.run) save.level = st.level; kage = save.kage ? ghostOf(st) : null; if (st.t > 0) kage = null; tape = st.t === 0 && !st.run && !st.boss ? [] : null; if (W) { zoom(); } hud(); peek = 0; if (st.t === 0 && !st.boss) { peek = peekMax = Math.min(4.2, 1.8 + st.W / 1600 + (st.kind === 'climb' ? 1.4 : 0)); } if (W) aim(1); persist(); if (quiet) return; last = performance.now(); intro();
  }

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // アカウントへの保存は、遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。クリアしたときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() {
    if (!cloudRef) return;
    cloudDirty = true;
    if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY);
  }
  function cloudNow() {
    if (!cloudRef || !cloudDirty) return;
    cloudRush = true; // 保存の途中なら、それが終わってすぐにもう1回
    if (cloudBusy) return;
    clearTimeout(cloudTimer); cloudTimer = 0;
    cloudSave();
  }
  async function cloudSave() {
    cloudTimer = 0;
    if (!cloudRef || cloudBusy || !cloudDirty) return;
    cloudBusy = true; cloudDirty = false; cloudRush = false;
    let ok = true;
    try { syncCur(); await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('jungle');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/jungle') : null;
  }
  const progress = (x) => Object.values(x.stars || {}).reduce((a, c) => a + c, 0) * 1000 + ((x.stats && x.stats.jumps) || 0) + (x.coin || 0);
  async function cloudInit(login) {
    try {
      const ref = await openCloud();
      if (!ref) return;
      let timer = 0;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]);
      clearTimeout(timer);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return; // 保存があるか分からないときは、上書きしない
      if (snap.exists) {
        let remote = null;
        try { remote = JSON.parse(snap.data().save); } catch (e) { remote = null; }
        const newer = (remote && (remote.at || 0) > (save.at || 0));
        const ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : (bootFresh || newer))) {
          while (busy || (went && canPlay())) await sleep(200);
          save = merge(remote);
          localSave();
          soundLabel();
          begin(resume());
          if (!sheet.hidden) showMenu(true);
          toast('続きを読み込みました');
        }
      }
      cloudRef = ref;
      if (save.at) { cloudDirty = true; cloudSave(); }
      if (login) toast('ログインしました');
    } catch (e) { /* アカウントに保存できないときは、この端末だけで続ける */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cloudNow(); });
  window.addEventListener('pagehide', cloudNow);
  if (window.SiteCloud) window.SiteCloud.onChange((signed) => {
    cloudRef = null;
    if (signed && ready) cloudInit(true);
    if (!sheet.hidden && card.querySelector('[data-a=account]')) showMenu(menuFirst);
  });
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch2) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch2]);
  function accountBtn() {
    const c = window.SiteCloud;
    if (!c) return '';
    return `<button type="button" data-a="account">${c.signedIn() ? 'ログアウト（' + esc(c.name() || 'ログイン中') + '）' : 'Googleでログインして保存'}</button>`;
  }
  async function accountAct() {
    const c = window.SiteCloud;
    try { if (c.signedIn()) { await c.signOut(); toast('ログアウトしました'); } else await c.signIn(); } catch (e) { toast('ログインできませんでした'); }
  }

  // ---------- はじまり ----------
  function resume() { return save.game ? E.unpack(save.game) : fresh1(E.newGame(save.level)); }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    st = resume(); soundLabel(); layout();
    new ResizeObserver(layout).observe($('table'));
    begin(st, true); requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
