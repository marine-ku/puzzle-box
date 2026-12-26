// てんてこケーキ屋さん：注文・材料・道具・時間の仕組み（画面に依存しない。Node.js でも動く）
(function (root) {
  'use strict';
  // 材料：[記号, 名前, 出はじめるステージ, 種類, 飾る場所]
  // 種類：base＝生地とクリームのもと / flav＝まぜて味をつける / raw＝そのままのせる / cut＝切ってからのせる
  // 飾る場所：ring＝まわり（2つ分まで） / dots＝あいだ（1つ） / top＝まん中（1つ）
  const ITEMS = [
    ['flour', '小麦粉', 1, 'base'], ['egg', 'たまご', 1, 'base'], ['milk', 'ミルク', 1, 'base'], ['berry', 'いちご', 1, 'raw', 'ring'],
    ['banana', 'バナナ', 2, 'cut', 'ring'], ['cocoa', 'ココア', 3, 'flav'], ['blue', 'ブルーベリー', 5, 'raw', 'dots'], ['kiwi', 'キウイ', 7, 'cut', 'ring'],
    ['matcha', 'まっちゃ', 9, 'flav'], ['cherry', 'さくらんぼ', 11, 'raw', 'top'], ['choco', 'チョコ', 14, 'cut', 'dots'], ['orange', 'みかん', 20, 'cut', 'ring'],
    ['cookie', 'クッキー', 23, 'raw', 'top'], ['cheese', 'チーズ', 30, 'flav'], ['candle', 'ろうそく', 34, 'raw', 'top'], ['caramel', 'キャラメル', 40, 'flav']
  ];
  const item = (k) => ITEMS.find((q) => q[0] === k), CAP = { ring: 2, dots: 1, top: 1 };
  // 味：[記号, 生地の名前, クリームの名前, 出はじめるステージ]
  const FLAVORS = [['plain', 'ふつうの生地', '生クリーム', 1], ['cocoa', 'ココア生地', 'チョコクリーム', 3], ['matcha', 'まっちゃ生地', 'まっちゃクリーム', 9], ['berry', 'いちご生地', 'いちごクリーム', 17], ['cheese', 'チーズ生地', 'チーズクリーム', 30], ['caramel', 'キャラメル生地', 'キャラメルクリーム', 40]];
  const TIER = 26;   // 2だんケーキが出はじめるステージ
  // 新しくなること：[ステージ, 見出し, 説明]
  const NEWS = [
    [2, 'バナナ', 'まないたに置いて、何回か切ってからのせます。'], [3, 'ココア', '生地やミルクにまぜると、味と色が変わります。オーブンと飾り台が2つになりました。'], [4, '3人まで並びます', 'いくつもの注文を、同時に進めましょう。'],
    [5, 'ブルーベリー', 'そのままのせられます。'], [7, 'キウイ', '切ってからのせます。'], [9, 'まっちゃ', '生地やミルクにまぜます。'], [10, '飾り台が3つ', 'お客さんも4人まで並びます。'], [11, 'さくらんぼ', 'ケーキのまん中にのせます。'],
    [13, 'オーブンが3つ', '一度に3つまで焼けます。焼きすぎに気をつけてください。'], [14, 'チョコ', '切ると、けずりチョコになります。'], [16, 'まないたが2つ', '2つの材料を、つづけて切れます。'], [17, 'いちご味', 'いちごは、生地やミルクにまぜることもできます。'], [20, 'みかん', '切ってからのせます。'],
    [23, 'クッキー', 'ケーキのまん中にのせます。'], [26, '2だんケーキ', '焼けた生地を2つ重ねてから、クリームをぬります。'], [30, 'チーズ', '生地やミルクにまぜます。'], [34, 'ろうそく', 'お誕生日のケーキです。まん中に立てます。'], [40, 'キャラメル', '生地やミルクにまぜます。']
  ];
  const BAKE = 9, READY = 10, CUTS = 4, TAPMIX = 7;
  // 道具の強化：[記号, 名前, 説明]（それぞれ5段階）
  const UPS = [['whisk', 'あわだて器', '早くまざる'], ['knife', 'ほうちょう', '切る回数がへる'], ['oven', 'オーブン', '早く焼ける'], ['mitt', 'ミトン', 'こげるまでが長くなる'], ['chair', 'お客さんのいす', '長く待ってくれる'], ['sign', 'かんばん', 'ケーキが高く売れる']];
  const UPCOST = [800, 2000, 4500, 9000, 16000];
  const GUESTS = 12;   // お客さんの種類（絵は ui.js）

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  // ---------- 注文 ----------
  const gear = (n) => ({ bowls: 2, ovens: n < 3 ? 1 : n < 13 ? 2 : 3, stands: n < 3 ? 1 : n < 10 ? 2 : 3, boards: n < 16 ? 1 : 2, seats: n < 4 ? 2 : n < 10 ? 3 : 4 });
  const easy = (n) => n > 5 && n % 5 === 0 && !NEWS.some((q) => q[0] === n);
  const count = (n) => Math.min(10, 3 + Math.floor(n * 0.3)) - (easy(n) ? 1 : 0);
  // 作るのにかかる手間（秒のめやす）
  const work = (o) => 5 + o.base.length * 3.4 + (o.base.some((b) => b !== 'plain') ? 0.8 : 0) + (o.cream !== 'plain' ? 0.8 : 0) + o.tops.reduce((a, k) => a + (item(k)[3] === 'cut' ? 2.6 : 0.9), 0);
  function makeOrder(rnd, n, must, id, prev) {
    const ri = (m) => Math.floor(rnd() * m), pick = (a) => a[ri(a.length)], hard = Math.min(1, n / 40);
    const fl = FLAVORS.filter((f) => f[3] <= n).map((f) => f[0]), taste = () => (rnd() < 0.42 - hard * 0.2 ? 'plain' : pick(fl));
    const o = { id, base: [taste()], cream: taste(), tops: [] };
    if (n >= TIER && rnd() < 0.2) o.base.push(rnd() < 0.5 ? o.base[0] : taste());
    const T = ITEMS.filter((q) => q[4] && q[2] <= n), max = n < 2 ? 1 : n < 6 ? 2 : n < 18 ? 3 : 4, want = Math.max(1, Math.min(max, 1 + ri(max + (hard > 0.5 ? 1 : 0)))), left = { ...CAP };
    const add = (k) => { const z = item(k)[4]; if (left[z] > 0) { left[z]--; o.tops.push(k); } };
    if (must) { const q = item(must); if (q && q[4]) add(must); else if (must === 'tier') { if (o.base.length < 2) o.base.push(o.base[0]); } else if (must === 'sweet') { if (rnd() < 0.5) o.base = ['berry']; else o.cream = 'berry'; } else if (rnd() < 0.5) o.base = [must]; else o.cream = must; }
    for (let t = 0; t < 12 && o.tops.length < want; t++) add(pick(T)[0]);
    if (!o.tops.length) o.tops.push('berry');
    o.tops.sort(); o.who = ri(GUESTS); if (o.who === prev) o.who = (o.who + 1) % GUESTS;
    const r = rnd(); o.kind = n >= 8 && r < 0.1 ? 'hurry' : n >= 6 && r > 0.92 ? 'vip' : 'n';
    const w = work(o); o.price = Math.round((100 + (o.base.length - 1) * 90 + o.base.concat(o.cream).filter((b) => b !== 'plain').length * 30 + o.tops.reduce((a, k) => a + (item(k)[3] === 'cut' ? 40 : 30), 0)) * (o.kind === 'vip' ? 1.5 : 1) / 10) * 10;
    o.pat = Math.round((w * (5.6 - Math.min(2, n * 0.045)) + 24) * (o.kind === 'hurry' ? 0.68 : 1)); o.w = w; return o;
  }
  const paceOf = (n) => Math.max(0.84, n < 40 ? 1.9 - n * 0.022 : 1.02 - (n - 40) * 0.003) * (easy(n) ? 1.2 : 1);
  function orders(n, seed) {
    const rnd = rng(seed), m = count(n), out = [], fresh = ITEMS.find((q) => q[2] === n), must = fresh && fresh[3] !== 'base' ? fresh[0] : n === TIER ? 'tier' : n === 17 ? 'sweet' : null; let gap = 0;
    for (let i = 0; i < m; i++) {
      const o = makeOrder(rnd, n, must && (i === 0 || i === 2) ? must : null, i, i ? out[i - 1].who : -1); o.gap = Math.round(gap * 10) / 10; out.push(o);
      const g = o.w * paceOf(n), pair = n >= 4 && rnd() < 0.3 && i % 2 === 0; gap = pair ? g * 0.25 : g * (0.85 + rnd() * 0.3);
    }
    return out;
  }
  const price = (st, o) => Math.round(o.price * (1 + (st.up.sign || 0) * 0.04) / 10) * 10;
  const lineOf = (st) => { const p = st.q.reduce((a, o) => a + o.price, 0); return [0.5, 0.88, 1.17].map((k) => Math.round(p * k / 10) * 10); };
  function base(mode, n, up, more) {
    const g = gear(n), nul = (m) => Array.from({ length: m }, () => null);
    return { v: 1, mode, level: n, up: { ...(up || {}) }, seats: nul(g.seats), bowls: Array.from({ length: g.bowls }, () => ({ in: [], p: 0, r: null })), boards: nul(g.boards), ovens: nul(g.ovens), stands: nul(g.stands), next: 0, wait: 0.6, t: 0, coins: 0, served: 0, lost: 0, burnt: 0, combo: 0, best: 0, last: -99, status: 'play', ...more };
  }
  function withLine(st) { st.line = lineOf(st); return st; }
  const newLevel = (n, up) => withLine(base('level', n, up, { q: orders(n, hash('cake' + n)) }));
  const newDaily = (day, up) => { const h = hash('kyou-cake' + day), n = 10 + h % 26; return withLine(base('daily', n, up, { day, q: orders(n, h) })); };
  // 行列チャレンジ：3人帰るまで続く。だんだん早くなる
  const newRush = (seed, lv, up) => base('rush', Math.max(10, Math.min(45, lv)), up, { seed, q: [] });
  // のんびりキッチン：時間切れも、こげることもない
  const newFree = (seed, lv, up) => base('free', Math.max(10, Math.min(45, lv)), up, { seed, q: [] });
  function orderAt(st, i) {
    if (st.q[i]) return st.q[i]; if (st.mode === 'level' || st.mode === 'daily') return null;
    const n = st.level, rnd = rng(hash(st.seed + '-' + i)), o = makeOrder(rnd, n, null, i, i && st.q[i - 1] ? st.q[i - 1].who : -1);
    if (st.mode === 'rush') { o.gap = Math.round(o.w * Math.max(0.62, 1.5 - i * 0.022) * 10) / 10; o.pat = Math.round(o.pat * Math.max(0.6, 1.1 - i * 0.008)); } else o.gap = 6;
    st.q[i] = o; return o;
  }

  // ---------- 作業 ----------
  // 置く元 src：{k:'raw', v:材料} {k:'bowl'|'board'|'oven', i}。置く先 dst：{k:'bowl'|'board'|'oven'|'stand', i}
  const sweet = (n) => FLAVORS.filter((f) => f[3] <= n).map((f) => f[0]);
  function bowlTakes(st, b, k) {
    if (b.r || b.p > 0) return false; const c = b.in;
    if (!c.length) return k === 'flour' || k === 'egg' || k === 'milk';
    if (c.includes(k)) return false;
    const fl = c.find((z) => FLAVORS.some((f) => f[0] === z)), isF = sweet(st.level).includes(k) && k !== 'plain';
    if (c.includes('milk')) return isF && !fl;
    if (k === 'flour' || k === 'egg') return true;
    return isF && !fl;
  }
  const mixable = (b) => !b.r && (b.in.includes('milk') || (b.in.includes('flour') && b.in.includes('egg')));
  function hold(st, src) {   // いま手に取れるもの
    if (src.k === 'raw') return { t: 'raw', v: src.v };
    if (src.k === 'bowl') return st.bowls[src.i] && st.bowls[src.i].r;
    if (src.k === 'board') { const b = st.boards[src.i]; return b && b.p >= 1 ? { t: 'top', v: b.k } : null; }
    if (src.k === 'oven') { const o = st.ovens[src.i]; return o && ovenState(st, o) === 'ready' ? { t: 'base', v: o.b, baked: 1 } : null; }
    return null;
  }
  const readyLen = (st) => READY * (1 + (st.up.mitt || 0) * 0.2), bakeLen = (st) => BAKE * (1 - (st.up.oven || 0) * 0.08);
  const ovenState = (st, o) => (o.t < bakeLen(st) ? 'bake' : st.mode === 'free' || o.t < bakeLen(st) + readyLen(st) ? 'ready' : 'burnt');
  const zoneLeft = (c, k) => CAP[item(k)[4]] - c.t.filter((z) => item(z)[4] === item(k)[4]).length;
  const wantTier = (st) => st.seats.some((s) => s && s.o.base.length > 1);
  function targets(st, src) {
    const h = hold(st, src), out = []; if (!h) return out;
    const each = (k, a, f) => a.forEach((z, i) => { if (f(z, i)) out.push({ k, i }); });
    if (h.t === 'raw') {
      const q = item(h.v);
      each('bowl', st.bowls, (b) => bowlTakes(st, b, h.v));
      if (q[3] === 'cut') each('board', st.boards, (b) => !b);
      if (q[3] === 'raw') each('stand', st.stands, (c) => c && c.c && zoneLeft(c, h.v) > 0);
    } else if (h.t === 'top') each('stand', st.stands, (c) => c && c.c && zoneLeft(c, h.v) > 0);
    else if (h.t === 'cream') each('stand', st.stands, (c) => c && !c.c);
    else if (h.baked) each('stand', st.stands, (c) => !c || (!c.c && c.b.length < 2 && wantTier(st)));
    else each('oven', st.ovens, (o) => !o);
    return out;
  }
  // 1つに決められるときはその場所、迷うときは候補を全部返す
  function route(st, src) {
    const all = targets(st, src), full = (d) => (d.k === 'bowl' ? st.bowls[d.i].in.length > 0 : d.k === 'stand' ? !!st.stands[d.i] : false), busy = all.filter(full), rest = all.filter((d) => !full(d));
    if (!all.length) return { list: [] };
    if (!busy.length) return { dst: rest[0], list: [rest[0]] };
    if (src.k === 'oven' && rest.length) return { list: all };
    return busy.length === 1 ? { dst: busy[0], list: busy } : { list: busy };
  }
  function clearSrc(st, src) { if (src.k === 'bowl') st.bowls[src.i] = { in: [], p: 0, r: null }; else if (src.k === 'board') st.boards[src.i] = null; else if (src.k === 'oven') st.ovens[src.i] = null; }
  function move(st, src, dst) {
    if (!targets(st, src).some((d) => d.k === dst.k && d.i === dst.i)) return false;
    const h = hold(st, src);
    if (dst.k === 'bowl') st.bowls[dst.i].in.push(h.v);
    else if (dst.k === 'board') st.boards[dst.i] = { k: h.v, p: 0 };
    else if (dst.k === 'oven') st.ovens[dst.i] = { b: h.v, t: 0 };
    else if (h.t === 'base') { if (!st.stands[dst.i]) st.stands[dst.i] = { b: [], c: null, t: [] }; st.stands[dst.i].b.push(h.v); }
    else if (h.t === 'cream') st.stands[dst.i].c = h.v;
    else st.stands[dst.i].t.push(h.v);
    clearSrc(st, src); return true;
  }
  // まぜる（turn：回した回数）。返り値：できあがったら true
  function mix(st, i, turn) {
    const b = st.bowls[i]; if (!b || !mixable(b)) return false;
    b.p = Math.min(1, b.p + turn / 2.4 * (1 + (st.up.whisk || 0) * 0.18)); if (b.p < 1) return false;
    const f = b.in.find((z) => FLAVORS.some((q) => q[0] === z)) || 'plain'; b.r = { t: b.in.includes('milk') ? 'cream' : 'base', v: f }; return true;
  }
  const mixTap = (st, i) => mix(st, i, 2.4 / TAPMIX);
  function cut(st, i) { const b = st.boards[i]; if (!b || b.p >= 1) return false; b.p = Math.min(1, b.p + (1 + (st.up.knife || 0) * 0.2) / CUTS + 1e-9); if (b.p > 0.999) b.p = 1; return b.p >= 1; }
  function discard(st, d) {
    if (d.k === 'stand') { if (!st.stands[d.i]) return false; st.stands[d.i] = null; return true; }
    const o = d.k === 'bowl' ? st.bowls[d.i].in.length : d.k === 'board' ? st.boards[d.i] : st.ovens[d.i]; if (!o) return false; clearSrc(st, d); return true;
  }
  const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
  const fits = (c, o) => !!c && c.c === o.cream && same(c.b, o.base) && same(c.t, o.tops);
  // その飾り台のケーキを待っている人（いちばん急いでいる人）
  function wanted(st, i) { const c = st.stands[i]; let r = -1; if (c) st.seats.forEach((s, k) => { if (s && fits(c, s.o) && (r < 0 || s.left < st.seats[r].left)) r = k; }); return r; }
  function serve(st, i) {
    const k = wanted(st, i); if (k < 0) return null;
    const s = st.seats[k], o = s.o, p = price(st, o), tip = Math.round(p * 0.5 * Math.max(0, st.mode === 'free' ? 0 : s.left / s.max) / 10) * 10;
    st.combo = st.t - st.last < 9 ? st.combo + 1 : 1; st.last = st.t; st.best = Math.max(st.best, st.combo);
    const plus = Math.min(5, st.combo - 1) * 20, sum = p + tip + plus; st.coins += sum; st.served++; st.seats[k] = null; st.stands[i] = null;
    check(st); return { seat: k, o, price: p, tip, plus, sum, combo: st.combo };
  }
  function check(st) {
    if (st.status !== 'play') return;
    if (st.mode === 'rush') { if (st.lost >= 3) st.status = 'over'; return; } if (st.mode === 'free') return;
    if (st.next >= st.q.length && st.seats.every((s) => !s)) st.status = st.coins >= st.line[0] ? 'clear' : 'over';
  }
  const stars = (st) => (st.line ? st.line.filter((z) => st.coins >= z).length : 0);
  // 時間を進める。返り値：起きたこと
  function tick(st, dt) {
    const ev = []; if (st.status !== 'play') return ev; st.t += dt;
    st.ovens.forEach((o, i) => { if (!o) return; const a = ovenState(st, o); if (st.mode === 'free' && a === 'ready') return; o.t += dt; const b = ovenState(st, o); if (a !== b) { ev.push({ t: b === 'ready' ? 'ding' : 'burn', i }); if (b === 'burnt') st.burnt++; } });
    st.seats.forEach((s, i) => { if (!s || st.mode === 'free') return; s.left -= dt; if (s.left <= 0) { st.seats[i] = null; st.lost++; st.combo = 0; ev.push({ t: 'leave', i, o: s.o }); } });
    const o = orderAt(st, st.next), seat = st.seats.indexOf(null);
    if (o) {
      const none = st.seats.every((s) => !s); st.wait -= dt; if (none && st.wait > 1) st.wait = 1;
      if (st.wait <= 0 && seat >= 0) { const m = Math.round(o.pat * (1 + (st.up.chair || 0) * 0.06)); st.seats[seat] = { o, left: m, max: m }; st.next++; if (!st.line && st.next > 3) st.q[st.next - 4] = 0; const nx = orderAt(st, st.next); st.wait = nx ? nx.gap : 0; ev.push({ t: 'come', i: seat, o }); }
    }
    check(st); return ev;
  }
  // つぎにする作業：o の注文を作るには、どこをさわればよいか。返り値 {z:場所, m:説明}
  function guide(st, o) {
    const sub = (a, b) => { const r = b.slice(); for (const x of a) { const i = r.indexOf(x); if (i < 0) return null; r.splice(i, 1); } return r; };
    let at = -1, bs = -1, need = o.base.slice(), tops = o.tops.slice();
    st.stands.forEach((c, i) => { if (!c || (c.c && (c.c !== o.cream || c.b.length !== o.base.length))) return; const nb = sub(c.b, o.base), nt = sub(c.t, o.tops), v = c.b.length + (c.c ? 5 : 0) + c.t.length; if (nb && nt && v > bs) { bs = v; at = i; need = nb; tops = nt; } });
    const c = at >= 0 ? st.stands[at] : null, Z = (k, i, m) => ({ z: { k, i }, m }), raw = (v, m) => ({ z: { k: 'raw', v }, m }), nm = (k) => item(k)[1];
    const bowl = (t, v, ok) => {
      const list = (t === 'cream' ? ['milk'] : ['flour', 'egg']).concat(v === 'plain' ? [] : v), F = FLAVORS.find((f) => f[0] === v), what = F[t === 'cream' ? 2 : 1];
      let i = st.bowls.findIndex((b) => b.r && b.r.t === t && b.r.v === v); if (i >= 0) return ok ? Z('bowl', i, t === 'cream' ? `${what}ができました。ボウルを押してぬります` : `${what}ができました。ボウルを押して焼きます`) : null;
      i = st.bowls.findIndex((b) => !b.r && b.in.length && b.in.every((z) => list.includes(z)) && b.in.includes('milk') === (t === 'cream'));
      if (i >= 0) { const k = list.find((z) => !st.bowls[i].in.includes(z)); return k ? raw(k, `${nm(k)}を入れます`) : Z('bowl', i, 'ボウルをぐるぐるして、まぜます'); }
      return st.bowls.some((b) => !b.in.length) ? raw(list[0], `${nm(list[0])}をボウルに入れます`) : null;
    };
    if (c && fits(c, o)) return Z('stand', at, 'できました！ ケーキを押してわたします');
    if (c && c.c) for (const k of tops) { if (item(k)[3] === 'raw') return raw(k, `${nm(k)}をのせます`); const b = st.boards.findIndex((z) => z && z.k === k); if (b >= 0) return st.boards[b].p >= 1 ? Z('board', b, `切った${nm(k)}をのせます`) : Z('board', b, 'まないたを何回か押して切ります'); if (st.boards.includes(null)) return raw(k, `${nm(k)}をまないたに置きます`); }
    for (const b of need) {
      const v = st.ovens.findIndex((z) => z && z.b === b && ovenState(st, z) !== 'burnt'); if (v >= 0) { if (ovenState(st, st.ovens[v]) === 'ready' && (c ? !c.c : st.stands.includes(null))) return Z('oven', v, '焼けました！ オーブンを押して出します'); continue; }
      const r = bowl('base', b, st.ovens.includes(null)); if (r) return r;
    }
    if (!c || !c.c) { const r = bowl('cream', o.cream, !!c && !need.length); if (r) return r; }
    if (st.ovens.some((z) => z && ovenState(st, z) === 'bake')) return { z: null, m: '焼けるのを待っています' };
    return null;
  }
  function valid(s) { return !!(s && s.v === 1 && ['level', 'daily', 'rush', 'free'].includes(s.mode) && s.status === 'play' && Array.isArray(s.q) && ['seats', 'bowls', 'boards', 'ovens', 'stands'].every((k) => Array.isArray(s[k])) && Number.isFinite(s.coins) && Number.isFinite(s.next) && s.up && (s.mode === 'rush' || s.mode === 'free' || Array.isArray(s.line))); }

  root.Engine = { ITEMS, item, FLAVORS, NEWS, UPS, UPCOST, GUESTS, TIER, TAPMIX, rng, hash, gear, count, work, price, newLevel, newDaily, newRush, newFree, targets, route, hold, move, mix, mixTap, mixable, cut, discard, fits, wanted, serve, stars, tick, guide, ovenState, bakeLen, readyLen, valid };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
