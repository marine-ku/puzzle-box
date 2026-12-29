// かばんの勇者：しくみ（かばん・お店・道・戦いの計算）。画面なしでも動く
(function (root) {
  'use strict';
  if (typeof require === 'function' && !root.Data) require('./data.js');
  const { TAGS, I, C, H, L, E: FOES, R: ROADS } = root.Data;
  const W = 9, HH = 7, SHINE = 3, DT = 0.1, BENCH = 6, LAST = 16, PRICE = [0, 3, 5, 8, 12], HEARTS = 3;
  const ORDER = ['field', 'ice', 'fire', 'bog', 'sea', 'castle'];

  // ---------- 乱数（続きから遊んでも同じになるよう、数を旅にしまう） ----------
  function rnd(g) { g.seed = (g.seed + 0x6D2B79F5) | 0; let t = g.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const pick = (g, a) => a[Math.floor(rnd(g) * a.length)];
  function some(g, a, n) { const b = [...a], o = []; while (b.length && o.length < n) o.push(b.splice(Math.floor(rnd(g) * b.length), 1)[0]); return o; }

  // ---------- 形 ----------
  const memo = {};
  function shape(id, r) {
    const k = id + r; if (memo[k]) return memo[k];
    let c = []; I[id].s.forEach((row, y) => [...row].forEach((q, x) => { if (q === 'X') c.push([x, y]); }));
    for (let i = 0; i < r; i++) { const h = Math.max(...c.map((q) => q[1])); c = c.map(([x, y]) => [h - y, x]); }
    return (memo[k] = c);
  }
  const size = (id, r) => { const c = shape(id, r || 0); return [Math.max(...c.map((q) => q[0])) + 1, Math.max(...c.map((q) => q[1])) + 1]; };
  const cells = (it) => shape(it.id, it.r).map(([x, y]) => [it.x + x, it.y + y]);
  const open = (g, x, y) => x >= 0 && y >= 0 && x < W && y < HH && g.open[y * W + x];
  function grid(g, skip) { const o = new Array(W * HH).fill(null); for (const it of g.bag) if (it !== skip) for (const [x, y] of cells(it)) o[y * W + x] = it; return o; }
  // 置けるか。じゃまになる品のならびを返す（かばんの外なら null）
  function blockers(g, it, x, y) {
    const o = grid(g, it), s = new Set();
    for (const [a, b] of shape(it.id, it.r)) { if (!open(g, x + a, y + b)) return null; const q = o[(y + b) * W + x + a]; if (q) s.add(q); }
    return [...s];
  }
  function findSpot(g, it, turn) {
    for (let k = 0; k < (turn ? 4 : 1); k++) { const r = (it.r + k) % 4, t = { id: it.id, r }; for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const b = blockers(g, t, x, y); if (b && !b.length) return { x, y, r }; } }
    return null;
  }
  const drop = (g, it) => { let i = g.bag.indexOf(it); if (i >= 0) g.bag.splice(i, 1); i = g.bench.indexOf(it); if (i >= 0) g.bench.splice(i, 1); };
  // かばんに置くと n 個の品が荷物おき場に出るとき、入りきるか。おき場の数がふえないなら、あふれていても動かせる
  const fits = (g, it, n) => { const from = g.bench.includes(it) ? 1 : 0; return n <= from || g.bench.length - from + n <= BENCH; };
  function place(g, it, x, y) {
    const b = blockers(g, it, x, y); if (!b || !fits(g, it, b.length)) return false;
    drop(g, it); for (const q of b) { drop(g, q); g.bench.push(q); }
    it.x = x; it.y = y; g.bag.push(it); return true;
  }
  function toBench(g, it) { if (g.bench.includes(it)) return true; if (g.bench.length >= BENCH) return false; drop(g, it); g.bench.push(it); return true; }
  const make = (g, id, s) => ({ u: ++g.uid, id, s: s || 1, x: 0, y: 0, r: 0 });
  function gain(g, it) { const p = findSpot(g, it, true); if (p) { it.r = p.r; place(g, it, p.x, p.y); return true; } return toBench(g, it); }
  function turn(g, it) {
    const r0 = it.r, r = (r0 + 1) % 4; if (!g.bag.includes(it)) { it.r = r; return true; }
    it.r = r; for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [0, -2], [-1, -1]]) { const b = blockers(g, it, it.x + dx, it.y + dy); if (b && !b.length) { it.x += dx; it.y += dy; return true; } }
    if (g.bench.length < BENCH) { drop(g, it); g.bench.push(it); return true; } it.r = r0; return false;
  }
  // かばんの大きさ。はじめは 7×6（x は 1〜7、y は 0〜5）。すべて開くと g.big になり、9×7 まで広がる
  const zone = (g) => (g.big ? [0, 0, W, HH] : [1, 0, 8, 6]);
  const inZone = (g, x, y) => { const [a, b, c, d] = zone(g); return x >= a && y >= b && x < c && y < d; };
  const room = (g) => W * HH - g.open.reduce((n, q) => n + (q ? 1 : 0), 0);
  function grow(g) { if (g.big) return false; for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) if (inZone(g, x, y) && !g.open[y * W + x]) return false; g.big = 1; return true; }
  // 広げられるマスをふやす。もう広げる所がない分は、マスをみがく回数になる
  function addCells(g, n) { const a = Math.max(0, Math.min(n, room(g) - g.cells)); g.cells += a; g.pol += n - a; return n - a; }
  // マスをみがく（1マス3段まで）。上の品の効きめが、1段につき10%ふえる
  const canShine = (g, x, y) => g.pol > 0 && open(g, x, y) && (g.shine[y * W + x] || 0) < SHINE;
  function polish(g, x, y) { if (!canShine(g, x, y)) return false; g.shine[y * W + x] = (g.shine[y * W + x] || 0) + 1; g.pol--; return true; }
  const shineOf = (g, it) => (g.shine ? cells(it).reduce((n, [x, y]) => n + (g.shine[y * W + x] || 0), 0) : 0);
  // 前の版（7×6 だけ）の旅を、いまの形に直す
  function migrate(g) {
    if (g.v >= 2) return g; const o = new Array(W * HH).fill(0); g.open.forEach((q, i) => { if (q) o[Math.floor(i / 7) * W + (i % 7) + 1] = 1; });
    g.open = o; for (const it of g.bag) it.x++; g.shine = {}; g.pol = 0; g.big = 0; g.v = 2; if (grow(g)) g.cells = Math.max(g.cells, 4); return g;
  }
  // 広げられるマス（開いているマスのとなり）
  const canOpen = (g, x, y) => g.cells > 0 && inZone(g, x, y) && !g.open[y * W + x] && (open(g, x - 1, y) || open(g, x + 1, y) || open(g, x, y - 1) || open(g, x, y + 1));
  function openCell(g, x, y) { if (!canOpen(g, x, y)) return false; g.open[y * W + x] = 1; g.cells--; grow(g); return true; }

  // ---------- となり・列 ----------
  function rel(g, a, at) {
    const o = grid(g), s = new Set(); let empty = 0; const seen = {};
    if (at === 'bag') { g.bag.forEach((q) => q !== a && s.add(q)); return { s, empty: g.open.reduce((n, q, i) => n + (q && !o[i] ? 1 : 0), 0) }; }
    const c = cells(a), add = (x, y) => { if (!open(g, x, y) || seen[y * W + x]) return; seen[y * W + x] = 1; const q = o[y * W + x]; if (!q) empty++; else if (q !== a) s.add(q); };
    for (const [x, y] of c) {
      if (at === 'near') { add(x - 1, y); add(x + 1, y); add(x, y - 1); add(x, y + 1); }
      if (at === 'row') for (let i = 0; i < W; i++) add(i, y);
      if (at === 'col') for (let i = 0; i < HH; i++) add(x, i);
    }
    return { s, empty };
  }
  const has = (it, tag) => tag === 'any' || I[it.id].t.includes(tag);
  // かばんの中の「効きめのつながり」（画面で線を引く）
  function links(g) {
    const o = [];
    for (const it of g.bag) { const d = I[it.id];
      if (d.aura) for (const q of rel(g, it, d.aura.at).s) if (has(q, d.aura.tag)) o.push([it, q]);
      if (d.per && d.per.tag !== 'empty') for (const q of rel(g, it, d.per.at).s) if (has(q, d.per.tag)) o.push([q, it]); }
    return o;
  }

  // ---------- 合体 ----------
  const MIX = Object.keys(I).filter((k) => I[k].mix);
  function mixOf(a, b) {
    if (a.id === b.id && a.s === b.s && a.s < 3 && a.id !== 'egg') return { id: a.id, s: a.s + 1 };
    const k = MIX.find((q) => { const [x, y] = I[q].mix; return (a.id === x && b.id === y) || (a.id === y && b.id === x); });
    return k ? { id: k, s: Math.min(a.s, b.s) } : null;
  }
  // it と合体できる、となりの品
  function mixes(g, it) { if (!g.bag.includes(it)) return []; return [...rel(g, it, 'near').s].map((q) => ({ q, to: mixOf(it, q) })).filter((m) => m.to); }
  function fuse(g, a, b) {
    const to = mixOf(a, b); if (!to) return null; const ai = { x: a.x, y: a.y, r: a.r }, bi = { x: b.x, y: b.y, r: b.r };
    drop(g, a); drop(g, b); const it = make(g, to.id, to.s);
    for (const p of [ai, bi]) for (const r of [p.r, 0, 1, 2, 3]) { it.r = r; const q = blockers(g, it, p.x, p.y); if (q && !q.length) { place(g, it, p.x, p.y); return it; } }
    it.r = 0; if (!gain(g, it)) g.bench.push(it); return it;
  }

  // a と b の相性：合体できるか（mix）、近くに置くと強くなるか（help）。かばん全体に効く品は、置き場所に関係ないので数えない
  function pair(a, b) {
    const f = (e, q) => !!e && e.at !== 'bag' && has(q, e.tag) && (e.tag !== 'any' || !!I[q.id].cd), A = I[a.id], B = I[b.id];
    return { mix: mixOf(a, b), help: f(A.aura, b) || f(A.per, b) || f(B.aura, a) || f(B.per, a) };
  }
  // 品 it（お店の品なら null）を x,y に置いたとしたら、どの品とつながるか
  function trial(g, it, q, x, y) {
    const no = blockers(g, it || q, x, y); if (!no) return { mix: [], help: [] };
    const p = { id: q.id, s: q.s, r: q.r, x, y }, t = { open: g.open, bag: g.bag.filter((k) => k !== it && !no.includes(k)).concat(p) }, h = new Set();
    for (const [a, c] of links(t)) { const o = a === p ? c : c === p ? a : null; if (o && pair(p, o).help) h.add(o); }
    return { mix: mixes(t, p), help: [...h] };
  }

  // ---------- お店 ----------
  const price = (g, id, s) => { const p = PRICE[I[id].r] * (s > 1 ? s * 1.5 : 1); return Math.max(1, Math.round(g.half ? p / 2 : p)); };
  const sellPrice = (g, it) => { const p = PRICE[I[it.id].r] * Math.pow(2, it.s - 1); return Math.max(1, Math.floor(g.charms.includes('sale') ? p : p / 2)); };
  function rarity(g, up) {
    const d = g.day + (up || 0) * 5, w = [Math.max(12, 100 - d * 7), 12 + Math.min(60, d * 8), d < 4 ? 0 : Math.min(45, (d - 3) * 5), d < 9 ? 0 : Math.min(16, (d - 8) * 2)];
    let r = rnd(g) * w.reduce((a, b) => a + b); for (let i = 0; i < 4; i++) { r -= w[i]; if (r < 0) return i + 1; } return 1;
  }
  const POOL = [0, 1, 2, 3, 4].map((r) => Object.keys(I).filter((k) => I[k].r === r && !I[k].mix && !I[k].only)); POOL[4].push('ssword', 'crys', 'bigbang');
  function roll(g, up) {
    const r = rarity(g, up), all = POOL[r];
    if (rnd(g) < 0.4) {   // ときどき、持っている品と相性のよい種類を出す
      const own = {}; for (const it of g.bag) for (const t of I[it.id].t) own[t] = (own[t] || 0) + 1;
      const ks = Object.keys(own); if (ks.length) { const t = pick(g, ks), q = all.filter((k) => I[k].t.includes(t) || (I[k].aura && I[k].aura.tag === t)); if (q.length) return pick(g, q); }
    }
    return pick(g, all);
  }
  function stock(g) { const no = (g.shop || []).filter((o) => o.lock && !o.sold).map((o) => o.id); g.shop = [0, 1, 2, 3, 4].map((i) => { const o = g.shop && g.shop[i]; if (o && o.lock && !o.sold) return o; let id = roll(g); for (let k = 0; k < 4 && no.includes(id); k++) id = roll(g); no.push(id); return { id, r: 0 }; }); }
  const rerollCost = (g) => (g.charms.includes('reroll') && g.rolls < 2 ? 0 : 1);
  function reroll(g) { const c = rerollCost(g); if (g.coin < c) return false; g.coin -= c; g.rolls++; stock(g); return true; }
  function buy(g, i, x, y) {   // x,y があれば、そこに置く。なければ空いている所へ
    const o = g.shop[i], p = price(g, o.id); if (o.sold || g.coin < p) return null; const it = make(g, o.id); it.r = o.r || 0;
    const ok = x === undefined ? gain(g, it) : x === 'bench' ? toBench(g, it) : place(g, it, x, y); if (!ok) return null; g.coin -= p; o.sold = 1; o.lock = 0; return it;
  }
  function sell(g, it) { const p = sellPrice(g, it); drop(g, it); g.coin += p; return p; }

  // ---------- 旅 ----------
  function newRun(hero, hard, seed) {
    const h = H[hero], g = { v: 2, big: 0, pol: 0, shine: {}, hero, hard: hard || 1, seed: seed || Math.floor(Math.random() * 2e9), uid: 0, day: 1, hearts: HEARTS, coin: 11, cells: 0, hp: 50, charms: [], open: [...h.bag.map((r) => `.${r}.`), '.'.repeat(W)].join('').split('').map((c) => (c === 'X' ? 1 : 0)), bag: [], bench: [], shop: null, phase: 'shop', wins: 0, tries: 0, rolls: 0, half: 0, elite: 0, gone: [] };
    const mid = some(g, ['ice', 'fire', 'bog', 'sea'], 2); g.lands = ['field', ...mid, 'castle'];
    for (const id of h.items) gain(g, make(g, id));
    g.foe = 'slime'; g.gone = ['slime']; stock(g); return g;
  }
  const landOf = (g, day) => { const k = Math.floor(((day || g.day) - 1) / 4); while (g.lands.length <= k) g.lands.push(pick(g, ORDER.filter((q) => q !== g.lands[g.lands.length - 1]))); return g.lands[k]; };
  const isBoss = (day) => day % 4 === 0;
  const foesIn = (land, kind) => Object.keys(FOES).filter((k) => FOES[k][1] === land && FOES[k][8] === kind);
  // つぎの日の道を3本つくる
  function makeRoads(g) {
    const land = landOf(g), boss = isBoss(g.day);
    if (boss) { const b = foesIn(land, 'b'); g.roads = some(g, ['spring', 'smith', 'market', 'cloth', 'chest', 'shine', 'master'], 2).map((ev) => ({ foe: b[0], ev })); const f = pick(g, b); g.roads.forEach((r) => { r.foe = f; }); return; }
    let ns = foesIn(land, 'n').filter((k) => !g.gone.includes(k)); if (ns.length < 2) { g.gone = []; ns = foesIn(land, 'n'); }
    const evs = ['chest', 'spring', 'smith', 'market', 'cloth', 'purse', 'shine']; if (g.day > 4) evs.push('trade', 'master'); if (g.hearts < HEARTS) evs.push('camp');
    const e = some(g, evs, 3), f = some(g, ns, 3); g.roads = [0, 1, 2].map((i) => ({ foe: f[i % f.length], ev: e[i] }));
    if (g.day > 2 && rnd(g) < 0.75) g.roads[2] = { foe: pick(g, foesIn(land, 'e')), ev: 'charm' };
  }
  function choose(g, i) { const r = g.roads[i]; g.foe = r.foe; g.elite = r.ev === 'charm' ? 1 : 0; g.gone.push(r.foe); g.half = r.ev === 'market' ? 1 : 0; g.roads = null; g.rolls = 0; g.phase = 'shop'; g.tries = 0; stock(g); g.ev = null;
    if (r.ev === 'spring') g.hp += 12; if (r.ev === 'cloth') addCells(g, 3); if (r.ev === 'shine') g.pol += 3; if (r.ev === 'camp') { if (g.hearts < HEARTS) g.hearts++; else g.hp += 15; } if (r.ev === 'master') partners(g); if (r.ev === 'purse') g.coin += 9;
    if (r.ev === 'chest') { const s = []; while (s.length < 3) { const k = roll(g, 1); if (!s.includes(k)) s.push(k); } g.ev = { k: 'chest', ids: s }; }
    if (r.ev === 'smith' || r.ev === 'trade') g.ev = { k: r.ev }; return r.ev; }
  // お店の3つを、いまの品と合体できる品にする
  function partners(g) {
    const own = [...g.bag, ...g.bench], s = new Set(); for (const a of own) for (const k of MIX) { const [p, q] = I[k].mix, z = a.id === p ? q : a.id === q ? p : null; if (z && !I[z].mix && !I[z].only) s.add(z); }
    const ids = some(g, [...s], 3); for (const it of some(g, own.filter((q) => q.s === 1 && q.id !== 'egg' && !I[q.id].mix && !I[q.id].only && !ids.includes(q.id)), 3)) if (ids.length < 3) ids.push(it.id);
    let i = 0; g.shop.forEach((o) => { if (!o.lock && i < ids.length) { o.id = ids[i++]; o.r = 0; } });
  }
  function smith(g, it) { if (it.s >= 3 || it.id === 'egg') return false; it.s++; g.ev = null; return true; }
  function trade(g, it) { const r = Math.min(4, I[it.id].r + 1), id = pick(g, POOL[r].filter((k) => k !== it.id)), s = it.s; drop(g, it); const q = make(g, id, s); if (!gain(g, q)) g.bench.push(q); g.ev = null; return q; }
  const income = (g) => 9 + Math.floor(g.day / 3);
  function offerCharms(g) { g.offer = some(g, Object.keys(C).filter((k) => !g.charms.includes(k)), 3); if (!g.offer.length) g.offer = null; }
  function charm(g, k) { if (!g.offer || !g.offer.includes(k)) return; g.charms.push(k); if (k === 'kira') g.pol += 4; g.offer = null; if (g.roads === null) makeRoads(g); }
  // 戦いのあと。返す物: 結果の画面に出す内容
  function settle(g, b) {
    const win = b.win, o = { win, coin: 0, cells: 0, hatch: [] };
    const extra = g.bag.reduce((n, it) => n + (I[it.id].coin ? I[it.id].coin + it.s - 1 : 0), 0) + (g.charms.includes('zeni') ? 2 : 0) + (g.charms.includes('risoku') ? Math.min(5, Math.floor(g.coin / 5)) : 0);
    if (!win) { g.hearts--; g.tries++; if (g.hearts <= 0) { g.phase = 'over'; return o; } o.coin = 6; g.coin += 6; g.rolls = 0; stock(g); return o; }
    o.coin = income(g) + extra + (isBoss(g.day) ? 4 : 0); o.cells = 2 + (g.charms.includes('sew') ? 1 : 0); g.coin += o.coin; o.pol = addCells(g, o.cells); o.cells -= o.pol; if (g.charms.includes('kira')) { g.pol++; o.pol++; } g.hp += 7; g.wins++; g.half = 0;
    for (const it of [...g.bag]) if (I[it.id].hatch) { it.k = (it.k || 0) + 1; if (it.k >= I[it.id].hatch) { const q = { x: it.x, y: it.y }; drop(g, it); const n = make(g, I[it.id].to, it.s), bl = blockers(g, n, q.x, q.y); if (bl && !bl.length) place(g, n, q.x, q.y); else if (!gain(g, n)) g.bench.push(n); o.hatch.push(n); } }
    const boss = isBoss(g.day), clear = g.day === LAST; g.day++; g.phase = 'road'; g.roads = null; if (boss && g.hearts < HEARTS) { g.hearts++; o.heart = 1; }
    if (g.elite || boss) offerCharms(g); if (!g.offer) makeRoads(g); g.elite = 0; o.clear = clear; return o;
  }

  // ---------- 品物の効きめを、まわりの品もふくめて計算する ----------
  const up1 = (v, s) => (s === 1 ? v : Math.max(v + s - 1, Math.round(v * Math.pow(1.65, s - 1))));
  function unit(g, it) {
    const d = I[it.id], s = it.s, m = { dmg: 0, amt: 0, spd: 0, mul: 0, sta: 0, crit: d.crit || 0, add: [] };
    const mix = (q, k, st) => { if (q.dmg) m.dmg += up1(q.dmg, st) * k; if (q.amt) m.amt += up1(q.amt, st) * k; for (const z of ['spd', 'mul', 'sta', 'crit']) if (q[z]) m[z] += q[z] * (1 + (st - 1) * 0.5) * k; if (q.add) m.add.push([q.add[0], up1(q.add[1], st)]); };
    for (const o of g.bag) { const a = I[o.id].aura; if (o !== it && a && has(it, a.tag) && rel(g, o, a.at).s.has(it)) mix(a.m, 1, o.s); }
    if (d.per) { const q = rel(g, it, d.per.at), n = d.per.tag === 'empty' ? q.empty : [...q.s].filter((z) => has(z, d.per.tag)).length; if (n) mix(d.per.m, n, s); }
    const ch = g.charms, wp = d.t.includes('weapon'), food = d.t.includes('food'), pet = d.t.includes('pet'), n = shape(it.id, 0).length;
    if (food && ch.includes('gourmet')) m.amt += 2; if (food && g.hero === 'kuma') m.mul += 0.35; if (pet && ch.includes('zoo')) { m.dmg += 5; m.spd += 0.1; }
    if (n === 1 && ch.includes('small')) m.spd += 0.25; if (n >= 4 && ch.includes('big')) m.mul += 0.3; if (ch.includes('lucky')) m.crit += 0.12;
    if (ch.includes('edge') && cells(it).some(([x, y]) => { const [p, q, r, t] = zone(g); return x === p || y === q || x === r - 1 || y === t - 1; })) m.spd += 0.15;
    if (wp && ch.includes('solo') && g.bag.filter((q) => has(q, 'weapon')).length === 1) m.mul += 1.2;
    if (pet && g.hero === 'inu') m.mul += 0.35; if (d.t.includes('potion') && ch.includes('kusuri')) m.mul += 0.5; if (d.mix) m.mul += (ch.includes('gattai') ? 0.25 : 0) + (g.hero === 'hitsuji' ? 0.2 : 0);
    m.shine = shineOf(g, it); m.mul += m.shine * 0.1;
    const cal = (ops) => (ops || []).map(([k, v]) => { if (k === 'stop') return [k, v + (s - 1) * 0.5]; let x = up1(v, s); x += k === 'dmg' ? m.dmg : (k === 'block' || k === 'heal' || k === 'crack' ? m.amt : m.amt ? Math.ceil(m.amt / 3) : 0); return [k, Math.max(1, Math.round(x * (1 + m.mul)))]; });
    const fx = cal(d.fx); if (fx.length) for (const a of m.add) { const q = fx.find((z) => z[0] === a[0]); if (q) q[1] += a[1]; else fx.push([...a]); }
    return { it, id: it.id, tags: d.t, wp, cd: d.cd || 0, spd: 1 + m.spd, st: (d.st || 0) * Math.max(0.2, 1 - m.sta), mp: d.mp || 0, fx, start: cal(d.start), half: cal(d.half), on: d.on ? [d.on[0], cal(d.on[1])] : null, crit: m.crit, p: 0, stop: 0, m };
  }

  // ---------- 敵 ----------
  function foeStats(g, id, day) {
    const f = FOES[id], d = day || g.day, x = d - 1, late = Math.max(0, d - LAST), hd = 1 + (g.hard - 1) * 0.14;
    const hp = Math.round(38 * Math.pow(1.235, Math.min(x, 15)) * Math.pow(1.22, late) * f[2] * hd * (f[8] === 'n' ? 1.6 : id === 'maou' ? 1.05 : f[8] === 'b' ? 1.28 : 1.35)), dm = (f[8] === 'n' ? 1.25 : 1.05) * Math.pow(1.128, Math.min(x, 15)) * Math.pow(1.17, late) * (1 + (g.hard - 1) * 0.08), sm = Math.pow(1.085, Math.min(x, 15)) * Math.pow(1.13, late);
    const sc = (ops) => (ops || []).map(([k, v]) => (k === 'stop' ? [k, v] : k === 'heal' && v < 1 ? ['heal', Math.round(hp * v)] : [k, Math.max(1, Math.round(v * (k === 'dmg' || k === 'block' || k === 'heal' || k === 'crack' ? dm : sm)))]));
    return { id, name: f[0], hp, art: f[3], col: f[4], tip: f[7], kind: f[8], dodge: f[6].dodge || 0, start: sc(f[6].start), half: sc(f[6].half), skills: f[5].map(([n, cd, ops, big]) => ({ n, cd, fx: sc(ops), big: !!big })) };
  }

  // ---------- 戦い ----------
  function battle(g) {
    const f = foeStats(g, g.foe), land = landOf(g), units = g.bag.map((it) => unit(g, it));
    const empty = rel(g, null, 'bag').empty, max = Math.round((g.hp + (g.charms.includes('sora') ? empty * 4 : 0)) * (g.charms.includes('jobu') ? 1.15 : 1));
    const side = (hp) => ({ hp, max: hp, block: 0, st: 6, sm: 6, mana: 0, poison: 0, burn: 0, cold: 0, thorns: 0, power: 0, regen: 0 });
    const b = { t: 0, n: 0, g, land, rule: L[land].rule, P: side(max), E: side(f.hp), f, units, eu: f.skills.map((s) => ({ ...s, foe: 1, p: 0, spd: 1, st: 0, mp: 0, crit: 0, stop: 0, tags: [] })), ev: [], done: false, win: false, sp: 0, fast: 0, rs: { seed: (g.seed ^ (g.day * 7919 + g.tries * 104729)) | 0 }, sum: {}, vc: 0, lh: -1, took: 0 };
    const P = b.P, X = b.E, ch = g.charms;
    if (g.hero === 'kame') P.block += 12; if (g.hero === 'kitsu') P.mana += 3; if (ch.includes('thorn')) P.thorns += 4; if (ch.includes('guard')) P.block += 25; if (ch.includes('moon')) P.mana += 5;
    if (b.rule === 'ice') { P.cold += 4; X.cold += 4; }
    apply(b, X, P, f.start, { foe: 1, crit: 0, tags: [] });
    for (const u of units) { const k = g.hero === 'hari' && u.tags.includes('potion') ? 2 : 1; for (let i = 0; i < k; i++) if (u.start.length) { b.ev.push({ k: 'fire', u }); apply(b, P, X, u.start, u); } }
    return b;
  }
  const FOE_OPS = { dmg: 1, crack: 1, poison: 1, burn: 1, cold: 1, stop: 1 };
  const note = (b, u, k, n) => { const key = u.id || u.n || k, s = b.sum[key] || (b.sum[key] = { id: u.id, dmg: 0, heal: 0, block: 0, n: 0 }); if (u.foe) return; s[k] = (s[k] || 0) + n; };
  function heal(b, S, n, u) { if (b.rule === 'bog') n = Math.max(1, Math.round(n / 2)); const h = Math.min(n, S.max - S.hp); if (h <= 0) return; S.hp += h; b.ev.push({ k: 'heal', to: S === b.P ? 'P' : 'E', n: h }); if (u && S === b.P) note(b, u, 'heal', h); }
  function raw(b, S, n, kind) { n = Math.max(0, Math.round(n)); S.hp -= n; b.ev.push({ k: 'dmg', to: S === b.P ? 'P' : 'E', n, kind }); if (S === b.P) b.took += n; }
  function hurt(b, A, T, n, u) {
    const toFoe = T === b.E, g = b.g;
    if (rnd(b.rs) < (toFoe ? b.f.dodge : g.hero === 'usa' ? 0.1 : 0)) { b.ev.push({ k: 'dodge', to: toFoe ? 'E' : 'P' }); return; }
    if (u.wp || u.foe) n += A.power; else n += Math.floor(A.power / 2); if (toFoe && g.charms.includes('frost') && T.cold > 0) n *= 1.25;
    const cr = u.crit && rnd(b.rs) < u.crit; if (cr) n *= 2; n = Math.round(n);
    const bl = Math.min(T.block, n); T.block -= bl; const hp = n - bl; T.hp -= hp;
    b.ev.push({ k: 'dmg', to: toFoe ? 'E' : 'P', n: hp, bl, crit: cr, u }); if (toFoe) { note(b, u, 'dmg', n); if (u.wp && g.charms.includes('vamp')) heal(b, A, 2, { id: 'vamp' }); } else b.took += hp;
    if (T.thorns > 0 && (u.wp || u.foe) && !u.th) { const q = Math.min(A.block, T.thorns); A.block -= q; A.hp -= T.thorns - q; b.ev.push({ k: 'dmg', to: toFoe ? 'P' : 'E', n: T.thorns - q, bl: q, kind: 'thorns' }); if (!toFoe) note(b, { n: 'thorns' }, 'dmg', T.thorns); else b.took += T.thorns - q; }
    if (!toFoe && b.t - b.lh > 0.45) { b.lh = b.t; ring(b, 'hit'); }
  }
  function ring(b, k, from) { for (const u of b.units) if (u.on && u.on[0] === k && u !== from && u.stop <= 0) { b.ev.push({ k: 'fire', u, soft: 1 }); apply(b, b.P, b.E, u.on[1], u, 1); } }
  function apply(b, A, T, ops, u) {
    for (let [k, n] of ops) {
      const mine = A === b.P, ch = b.g.charms;
      if (k === 'dmg') { hurt(b, A, T, n, u); continue; } if (k === 'heal') { heal(b, A, n, u); continue; }
      if (k === 'crack') { const q = Math.min(T.block, n); T.block -= q; if (q) b.ev.push({ k: 'st', s: k, n: q, to: mine ? 'E' : 'P' }); continue; }
      if (k === 'stop') { const us = (mine ? b.eu : b.units).filter((q) => q.cd && q.stop <= 0); if (us.length) { const q = us[Math.floor(rnd(b.rs) * us.length)]; q.stop = n; b.ev.push({ k: 'stop', u: q, n }); } continue; }
      if (k === 'sta') { A.st = Math.min(A.sm, A.st + n); b.ev.push({ k: 'st', s: k, n, to: mine ? 'P' : 'E' }); continue; }
      if (mine && k === 'burn' && ch.includes('flame')) n++; if (mine && k === 'poison' && ch.includes('venom') && ++b.vc % 3 === 0) n *= 2;
      const S = FOE_OPS[k] ? T : A; S[k] += n; if (k === 'cold') S.cold = Math.min(S.cold, 25); b.ev.push({ k: 'st', s: k, n, to: S === b.P ? 'P' : 'E' }); if (k === 'block' && mine) note(b, u, 'block', n);
    }
  }
  function fire(b, u, free) {
    const A = u.foe ? b.E : b.P, T = u.foe ? b.P : b.E; if (!free) { A.st -= u.st; if (u.mp) { A.mana -= u.mp; if (!u.foe && b.g.charms.includes('moon')) heal(b, A, u.mp, { id: 'moon' }); } }
    b.ev.push({ k: 'fire', u }); if (!u.foe) note(b, u, 'n', 1); apply(b, A, T, u.fx, u);
    if (!u.foe) for (const k of ['food', 'magic']) if (u.tags.includes(k)) ring(b, k, u);
  }
  const SPT = 9;   // とっておきがたまるまでの秒数
  function special(b) {
    if (b.sp < 1 || b.done) return false; b.sp = 0; const P = b.P, X = b.E, h = b.g.hero, q = { n: 'special', crit: 0, tags: [], th: 1 }, scale = Math.pow(1.13, b.g.day - 1); b.ev.push({ k: 'special' });
    if (h === 'usa') b.fast = 3; else if (h === 'kuma') { for (const u of b.units) if (u.cd && u.tags.includes('food')) fire(b, u, true); heal(b, P, Math.round(P.max * 0.08), q); }
    else if (h === 'kame') hurt(b, P, X, Math.max(6, P.block), q); else if (h === 'kitsu') { const m = P.mana; P.mana = 0; hurt(b, P, X, Math.round((5 + m * 3.5) * scale), q); } else if (h === 'hari') hurt(b, P, X, Math.max(5, X.poison * 4), q);
    else if (h === 'inu') { for (const u of b.units) if (u.cd && u.tags.includes('pet')) { fire(b, u, true); fire(b, u, true); } }
    else if (h === 'hitsuji') { for (const u of b.eu) { u.stop = Math.max(u.stop, 3); b.ev.push({ k: 'stop', u, n: 3 }); } heal(b, P, Math.round(P.max * 0.15), q); }
    check(b); return true;
  }
  function check(b) {
    const P = b.P, X = b.E;
    if (!b.eh && X.hp > 0 && X.hp <= X.max / 2) { b.eh = 1; if (b.f.half.length) { b.ev.push({ k: 'half' }); apply(b, X, P, b.f.half, { foe: 1, crit: 0, tags: [] }); } }
    if (P.hp <= 0 && b.g.charms.includes('second') && !b.used && X.hp > 0) { b.used = 1; P.hp = Math.round(P.max * 0.3); b.ev.push({ k: 'revive' }); }
    if (!b.ph && P.hp > 0 && P.hp <= P.max / 2) { b.ph = 1; for (const u of b.units) if (u.half.length) { const k = b.g.hero === 'hari' && u.tags.includes('potion') ? 2 : 1; for (let i = 0; i < k; i++) { b.ev.push({ k: 'fire', u }); apply(b, P, X, u.half, u); } } }
    if (X.hp <= 0 || P.hp <= 0) { b.done = true; b.win = X.hp <= 0 && (P.hp > 0 || P.hp >= X.hp); X.hp = Math.max(0, X.hp); P.hp = Math.max(b.win ? 1 : 0, P.hp); }
  }
  function step(b) {
    if (b.done) return; b.n++; b.t = b.n * DT; const P = b.P, X = b.E;
    P.st = Math.min(P.sm, P.st + DT * 1.15 * (b.g.charms.includes('breath') ? 1.5 : 1)); b.sp = Math.min(1, b.sp + DT / SPT); if (b.fast > 0) b.fast -= DT;
    if (b.n % 10 === 0) {
      const s = b.n / 10;
      for (const [S, k] of [[P, 'P'], [X, 'E']]) {
        if (S.poison > 0) { raw(b, S, S.poison, 'poison'); if (k === 'E') note(b, { n: 'poison' }, 'dmg', S.poison); }
        if (S.burn > 0) { const n = S.burn, bl = Math.min(S.block, n); S.block -= bl; raw(b, S, n - bl, 'burn'); if (k === 'E') note(b, { n: 'burn' }, 'dmg', n); S.burn = Math.max(0, S.burn - Math.max(1, Math.round(S.burn * 0.2))); }
        if (S.regen > 0) heal(b, S, S.regen, { n: 'regen' }); if (S.cold > 0 && s % 2 === 0) S.cold--;
      }
      if (b.rule === 'fire' && s % 5 === 0) { apply(b, X, P, [['burn', 2]], { foe: 1 }); X.burn += 2; }
      if (b.rule === 'castle' && s % 4 === 0) apply(b, X, P, [['stop', 1.5]], { foe: 1 });
      if (b.rule === 'sea' && s % 6 === 0) { b.ev.push({ k: 'wave' }); for (const S of [P, X]) { const n = Math.ceil(S.block / 2); if (n) { S.block -= n; b.ev.push({ k: 'st', s: 'crack', n, to: S === P ? 'P' : 'E' }); } } }
      if (s >= 25) { if (s === 25) b.ev.push({ k: 'tired' }); const n = Math.round((s - 24) * (1 + b.g.day * 0.25)); raw(b, P, n, 'tired'); raw(b, X, n, 'tired'); }
      check(b); if (b.done) return;
    }
    for (const u of [...b.units, ...b.eu]) {
      if (!u.cd) continue; if (u.stop > 0) { u.stop -= DT; continue; }
      const S = u.foe ? X : P; u.p += (DT / u.cd) * u.spd * (1 - Math.min(0.5, S.cold * 0.03)) * (!u.foe && b.fast > 0 ? 2.5 : 1) * (!u.foe && b.t <= 5 && b.g.charms.includes('sente') ? 1.4 : 1); u.wait = '';
      if (u.p < 1) continue; if (u.st > S.st) { u.p = 1; u.wait = 'st'; continue; } if (u.mp > S.mana) { u.p = 1; u.wait = 'mp'; continue; }
      u.p = Math.min(0.9, u.p - 1); fire(b, u); check(b); if (b.done) return;
    }
  }

  // ---------- 説明の文 ----------
  const WORD = { dmg: (n) => `${n}ダメージ`, crack: (n) => `よろいを${n}こわす`, heal: (n) => `${n}回復`, block: (n) => `よろい+${n}`, poison: (n) => `どく+${n}`, burn: (n) => `もえる+${n}`, cold: (n) => `こおり+${n}`, thorns: (n) => `とげ+${n}`, power: (n) => `ちから+${n}`, regen: (n) => `いやし+${n}`, mana: (n) => `まりょく+${n}`, sta: (n) => `げんき+${n}`, stop: (n) => `相手の技を${n}秒止める` };
  const opText = (ops, foe) => ops.map(([k, n]) => (foe && k === 'stop' ? `品を1つ、${n}秒止める` : WORD[k](n))).join('・');
  const TAGN = (t) => (t === 'any' ? '品' : t === 'empty' ? '空きマス' : TAGS[t]);
  const AT = { near: 'となりの', row: '同じ横の列の', col: '同じたての列の', bag: 'かばんの中の' };
  function modText(m, s) { const o = [], k = 1 + (s - 1) * 0.5, pc = (v) => Math.round(v * k * 100) + '%'; if (m.dmg) o.push(`ダメージ+${up1(m.dmg, s)}`); if (m.amt) o.push(`効きめ+${up1(m.amt, s)}`); if (m.spd) o.push(`速さ+${pc(m.spd)}`); if (m.mul) o.push(`効きめ+${pc(m.mul)}`); if (m.sta) o.push(`使うげんき−${pc(m.sta)}`); if (m.crit) o.push(`会心+${pc(m.crit)}`); if (m.add) o.push(`当たるたびに${WORD[m.add[0]](up1(m.add[1], s))}`); return o.join('・'); }
  const EV = { hit: '攻撃を受けると', food: '食べ物がはたらくたびに', magic: 'ほかの魔法がはたらくたびに' };
  // u があれば、まわりの効きめをふくめた今の数を書く
  function describe(id, s, u) {
    const d = I[id], o = []; s = s || 1; const base = u || unit({ bag: [], charms: [], open: [], hero: '' }, { id, s, x: 0, y: 0, r: 0 });
    if (base.start.length) o.push(`はじめに ${opText(base.start)}`);
    if (d.cd) o.push(`${(d.cd / base.spd).toFixed(1)}秒ごとに ${opText(base.fx)}`);
    if (base.st || base.mp) o.push(base.mp ? `まりょくを${base.mp}使う` : `げんきを${base.st.toFixed(1)}使う`);
    if (base.half.length) o.push(`体力が半分になったら ${opText(base.half)}`); if (base.on) o.push(`${EV[base.on[0]]} ${opText(base.on[1])}`);
    if (d.aura) o.push(`${AT[d.aura.at]}${TAGN(d.aura.tag)}：${modText(d.aura.m, s)}`); if (d.per) o.push(`${AT[d.per.at]}${TAGN(d.per.tag)}1つにつき、自分の${modText(d.per.m, s)}`);
    if (base.crit) o.push(`会心${Math.round(base.crit * 100)}%（ダメージ2ばい）`); if (d.coin) o.push(`戦いに勝つと、コイン+${d.coin + s - 1}`); if (d.hatch) o.push(`${d.hatch}回勝つと、たまごがかえります`);
    return o;
  }

  root.Engine = { W, H: HH, DT, BENCH, LAST, HEARTS, SPT, TAGS, I, C, HEROES: H, LANDS: L, FOES, ROADS, MIX, rnd, shape, size, cells, open, grid, blockers, fits, findSpot, place, toBench, drop, make, gain, turn, canOpen, openCell, zone, room, addCells, canShine, polish, shineOf, migrate, SHINE, rel, links, mixOf, mixes, pair, trial, fuse, price, sellPrice, stock, reroll, rerollCost, buy, sell, newRun, landOf, isBoss, foesIn, makeRoads, choose, smith, trade, charm, settle, unit, foeStats, battle, step, special, fire, describe, opText, TAGN };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window === 'undefined' ? globalThis : window);
