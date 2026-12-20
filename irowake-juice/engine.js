// いろわけジュース：ルールと問題づくり（画面に依存しない。Node.js でも動く）
// コップの中で色の層がまざっている。いちばん上の色を、空のコップか、上が同じ色のコップに注いで、1つのコップを1色にそろえる。
(function (root) {
  'use strict';
  const CAP = 4;          // コップに入る層の数
  const MAX_COLORS = 12;
  const UNDO = 5;         // 1レベルで使える「もどす」の回数
  // ジュース：[名前, 色, しるし]
  const JUICES = [
    ['いちご', '#ff3b5c', 'heart'], ['みかん', '#ff9420', 'circle'], ['レモン', '#ffe13a', 'tri'], ['メロン', '#86dc50', 'diamond'],
    ['ソーダ', '#33c0ff', 'drop'], ['ぶどう', '#9547de', 'star'], ['もも', '#ffa6c9', 'flower'], ['ブルーベリー', '#3346c8', 'moon'],
    ['ミルク', '#f6f1e7', 'ring'], ['キウイ', '#2f9a48', 'square'], ['チョコ', '#7b4a2c', 'cross'], ['ごま', '#8d8d98', 'hex']
  ];

  // ---------- 乱数 ----------
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      let t = (s = (s + 0x6D2B79F5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) { let h = 2166136261 >>> 0; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }

  // ---------- コップ ----------
  const top = (c) => c[c.length - 1];
  function run(c) { let n = 0; for (let i = c.length - 1; i >= 0 && c[i] === top(c); i--) n++; return n; }
  const done = (c) => c.length === CAP && run(c) === CAP;
  function canPour(cups, a, b) {
    if (a === b) return false;
    const A = cups[a], B = cups[b];
    if (!A || !B || !A.length || B.length >= CAP) return false;
    return !B.length || top(B) === top(A);
  }
  const amount = (cups, a, b) => Math.min(run(cups[a]), CAP - cups[b].length);
  const solved = (cups) => cups.every((c) => !c.length || done(c));
  // 意味のある注ぎ方（そろったコップから出す・1色だけのコップを空のコップへ移す、は数えない）
  function useful(cups, a, b) {
    if (!canPour(cups, a, b)) return false;
    const A = cups[a];
    if (done(A)) return false;
    if (!cups[b].length && run(A) === A.length) return false;
    return true;
  }
  function anyMove(cups) {
    for (let a = 0; a < cups.length; a++) for (let b = 0; b < cups.length; b++) if (useful(cups, a, b)) return true;
    return false;
  }

  // ---------- 解く（重みつき A*。手数の目安と、解けるかどうかに使う） ----------
  function heur(cups) {
    let h = 0;
    const seen = new Map();
    for (const c of cups) {
      for (let i = 1; i < c.length; i++) if (c[i] !== c[i - 1]) h++;
      if (c.length) for (const x of new Set(c)) seen.set(x, (seen.get(x) || 0) + 1);
    }
    for (const n of seen.values()) h += n - 1;
    return h;
  }
  const keyOf = (cups) => cups.map((c) => c.join(',')).sort().join('|');
  function solve(cups0, budget) {
    budget = budget || 60000;
    const start = cups0.map((c) => c.slice());
    const open = [{ cups: start, g: 0, f: heur(start), path: null }];
    const seen = new Set([keyOf(start)]);
    const push = (n) => { open.push(n); let i = open.length - 1; while (i) { const p = (i - 1) >> 1; if (open[p].f <= open[i].f) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => {
      const r = open[0], l = open.pop();
      if (open.length) { open[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < open.length && open[a].f < open[m].f) m = a; if (b < open.length && open[b].f < open[m].f) m = b; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } }
      return r;
    };
    let n = 0;
    while (open.length) {
      const cur = pop();
      if (solved(cur.cups)) { const out = []; for (let p = cur.path; p; p = p.prev) out.push(p.mv); return out.reverse(); }
      if (++n > budget) return null;
      const firstEmpty = cur.cups.findIndex((c) => !c.length); // 空のコップはどれも同じなので、1つだけ試す
      for (let a = 0; a < cur.cups.length; a++) for (let b = 0; b < cur.cups.length; b++) {
        if (!useful(cur.cups, a, b)) continue;
        if (!cur.cups[b].length && b !== firstEmpty) continue;
        const nx = cur.cups.map((c) => c.slice());
        const k = amount(nx, a, b);
        for (let i = 0; i < k; i++) nx[b].push(nx[a].pop());
        const key = keyOf(nx);
        if (seen.has(key)) continue;
        seen.add(key);
        push({ cups: nx, g: cur.g + 1, f: cur.g + 1 + heur(nx) * 1.6, path: { mv: [a, b], prev: cur.path } });
      }
    }
    return null;
  }

  // ---------- 問題づくり ----------
  // レベル n の決まり。色の数はレベル28で12色まで増え、そこからは同じくらいの難しさで続く
  function spec(n) {
    // レベル25から10ごとに：色は7つだが、空のコップが1つだけの手ごわいレベル
    if (n >= 25 && n % 10 === 5) return { n, colors: 7, empty: 1, hidden: false, hard: true };
    const colors = Math.min(MAX_COLORS, 3 + Math.floor((n - 1) / 3));
    const hidden = n >= 40 ? n % 2 === 0 : n >= 12 && n % 3 === 0; // 下の層が見えないレベル
    return { n, colors, empty: 2, hidden };
  }
  function makePuzzle(sp, seed) {
    const r = rng(seed);
    for (let t = 0; t < 400; t++) {
      const all = [];
      for (let c = 0; c < sp.colors; c++) for (let i = 0; i < CAP; i++) all.push(c);
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      const cups = [];
      for (let c = 0; c < sp.colors; c++) cups.push(all.slice(c * CAP, c * CAP + CAP));
      // はじめからそろっているコップや、上の2層が同じ色のコップが多すぎるものはやめる
      if (cups.some((c) => run(c) >= 3)) continue;
      for (let e = 0; e < sp.empty; e++) cups.push([]);
      const sol = solve(cups, sp.colors >= 10 ? 120000 : 60000);
      if (!sol) continue;
      if (sol.length < Math.min(sp.colors * 1.6, sp.colors + 6)) continue; // かんたんすぎるものはやめる
      // コップの並びをまぜる（空のコップは右に）
      return { cups, par: sol.length };
    }
    // 見つからなかったとき（まずない）：やさしい並び
    const cups = [];
    for (let c = 0; c < sp.colors; c++) cups.push([c, (c + 1) % sp.colors, c, (c + 1) % sp.colors]);
    for (let e = 0; e < sp.empty; e++) cups.push([]);
    return { cups, par: solve(cups, 200000) ? solve(cups, 200000).length : sp.colors * 3 };
  }
  function build(sp, seed, extra) {
    const pz = makePuzzle(sp, seed);
    return Object.assign({ v: 1, seed, cups: pz.cups, hid: pz.cups.map((c) => (sp.hidden ? Math.max(0, c.length - 1) : 0)), par: pz.par, moves: 0, undo: UNDO, hist: [], added: false, status: 'play', colors: sp.colors, hidden: sp.hidden, hard: !!sp.hard }, extra);
  }
  const newLevel = (n) => build(spec(n), hash('juice:' + n), { mode: 'level', level: n });
  // きょうの1杯：12色・下が見えない、のいちばん難しい形
  const newDaily = (day) => build({ n: 0, colors: MAX_COLORS, empty: 2, hidden: true }, hash('juice-daily:' + day), { mode: 'daily', level: 0, day });
  const load = (g) => JSON.parse(JSON.stringify(g));

  // ---------- 操作 ----------
  function pour(st, a, b) {
    if (st.status !== 'play' || !canPour(st.cups, a, b)) return null;
    const k = amount(st.cups, a, b), color = top(st.cups[a]);
    st.hist.push({ cups: st.cups.map((c) => c.slice()), hid: st.hid.slice(), moves: st.moves });
    if (st.hist.length > 30) st.hist.shift();
    for (let i = 0; i < k; i++) st.cups[b].push(st.cups[a].pop());
    // 注いだあと、いちばん上に出た層は見えるようになる
    const reveal = st.hid[a] > Math.max(0, st.cups[a].length - 1);
    st.hid[a] = Math.min(st.hid[a], Math.max(0, st.cups[a].length - 1));
    st.moves++;
    const complete = done(st.cups[b]);
    if (solved(st.cups)) st.status = 'clear';
    return { a, b, k, color, complete, reveal, stuck: st.status === 'play' && !anyMove(st.cups) };
  }
  function undo(st) {
    if (st.status !== 'play' || st.undo <= 0 || !st.hist.length) return false;
    const h = st.hist.pop();
    // 見えるようになった層は、もどしても見えたまま（下から数えた「見えない層」の数は、今のまま）
    st.cups = h.cups; st.moves = h.moves; st.undo--;
    st.hid = st.hid.map((x, i) => Math.min(x, Math.max(0, st.cups[i].length - 1)));
    return true;
  }
  // 空のコップを1つ足す（1レベルに1回）
  function addCup(st) {
    if (st.status !== 'play' || st.added) return false;
    st.added = true; st.cups.push([]); st.hid.push(0);
    for (const h of st.hist) { h.cups.push([]); h.hid.push(0); }
    return true;
  }
  // 星：目安の手数（自動で解いた手数）と、使った道具で1〜3
  function stars(st) {
    let s = st.moves <= st.par + 1 ? 3 : st.moves <= st.par + Math.ceil(st.par * 0.25) + 2 ? 2 : 1;
    if (st.added) s = Math.min(s, 2);
    return s;
  }

  const api = { CAP, MAX_COLORS, UNDO, JUICES, top, run, done, canPour, amount, solved, useful, anyMove, solve, spec, newLevel, newDaily, load, pour, undo, addCup, stars, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
