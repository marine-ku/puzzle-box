// ぷるんブロック：盤面のルール（画面に依存しない。Node.js でも動く）
// 8×8 の盤に、手もとの3つのピースを置く。縦か横の1列がうまると消える。
(function (root) {
  'use strict';
  const N = 8;
  const COLORS = 7;   // ゼリーの色の数
  const FRUITS = 4;   // フルーツの種類（いちご・みかん・ぶどう・メロン）
  const LINE_PTS = [0, 10, 30, 60, 100, 150, 210, 280, 360, 450, 550, 660, 780, 910, 1050, 1200, 1360];
  const PERFECT = 300;       // 盤をぜんぶ消したとき
  const SWAP_EVERY = 1500;   // エンドレス：この点ごとに「入れかえ」が1回ふえる
  const SWAP_MAX = 3;

  // ---------- 乱数（状態を保存できるように、自分で持つ） ----------
  function rand(st) {
    let t = (st.seed = (st.seed + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (st, n) => Math.floor(rand(st) * n);
  function hash(s) { let h = 2166136261 >>> 0; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }

  // ---------- ピースのかたち ----------
  // [かたち, 出やすさ, 回すか（0:そのまま 2:縦横 4:4方向 8:裏がえしも）]
  const BASE = [
    ['x', 3, 0],
    ['xx', 6, 2], ['xxx', 6, 2], ['xxxx', 4, 2], ['xxxxx', 2.4, 2],
    ['xx/xx', 6, 0], ['xxx/xxx/xxx', 2, 0], ['xxx/xxx', 3, 2],
    ['xx/x.', 6, 4], ['x./x./xx', 4, 8], ['xxx/.x.', 3, 4], ['xx./.xx', 2.5, 8], ['xxx/x../x..', 2.4, 4]
  ];
  function parse(s) { const out = []; s.split('/').forEach((row, r) => [...row].forEach((ch, c) => { if (ch === 'x') out.push([r, c]); })); return out; }
  function norm(cells) {
    const r0 = Math.min(...cells.map((p) => p[0])), c0 = Math.min(...cells.map((p) => p[1]));
    return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  const key = (cells) => cells.map((p) => p.join(',')).join(';');
  const SHAPES = [];
  for (const [s, w, rot] of BASE) {
    let forms = [parse(s)];
    const turn = (cs) => cs.map(([r, c]) => [c, -r]);
    if (rot >= 2) forms.push(turn(forms[0]));
    if (rot >= 4) { forms.push(turn(forms[1])); forms.push(turn(forms[2])); }
    if (rot >= 8) forms = forms.concat(forms.map((cs) => cs.map(([r, c]) => [r, -c])));
    const seen = new Set();
    forms = forms.map(norm).filter((cs) => { const k = key(cs); if (seen.has(k)) return false; seen.add(k); return true; });
    for (const cs of forms) {
      SHAPES.push({ cells: cs, w: w / forms.length, h: Math.max(...cs.map((p) => p[0])) + 1, wd: Math.max(...cs.map((p) => p[1])) + 1, n: cs.length });
    }
  }

  // ---------- 盤 ----------
  const idx = (r, c) => r * N + c;
  function fits(board, s, r, c) {
    const sh = SHAPES[s];
    if (r < 0 || c < 0 || r + sh.h > N || c + sh.wd > N) return false;
    for (const [dr, dc] of sh.cells) if (board[idx(r + dr, c + dc)]) return false;
    return true;
  }
  function fitsAny(board, s) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(board, s, r, c)) return true;
    return false;
  }
  // うまった列（行と列）を調べる
  function fullLines(board) {
    const rows = [], cols = [];
    for (let r = 0; r < N; r++) { let ok = true; for (let c = 0; c < N; c++) if (!board[idx(r, c)]) { ok = false; break; } if (ok) rows.push(r); }
    for (let c = 0; c < N; c++) { let ok = true; for (let r = 0; r < N; r++) if (!board[idx(r, c)]) { ok = false; break; } if (ok) cols.push(c); }
    return { rows, cols };
  }
  function lineCells(rows, cols) {
    const set = new Set();
    for (const r of rows) for (let c = 0; c < N; c++) set.add(idx(r, c));
    for (const c of cols) for (let r = 0; r < N; r++) set.add(idx(r, c));
    return [...set];
  }
  // ためしに置いて、消えたあとの盤を返す（先読み用。こおりは消えずに残るとみなす）
  function trial(board, s, r, c) {
    const b = board.slice();
    for (const [dr, dc] of SHAPES[s].cells) b[idx(r + dr, c + dc)] = 1;
    const { rows, cols } = fullLines(b);
    for (const i of lineCells(rows, cols)) if (!(b[i] && b[i].i)) b[i] = null;
    return { b, lines: rows.length + cols.length };
  }
  // 手もとのピースを、何かの順番でぜんぶ置けるか（上限つきで調べる）
  function solvable(board, shapes) {
    let budget = 6000;
    const go = (b, rest) => {
      if (!rest.length) return true;
      for (let k = 0; k < rest.length; k++) {
        const s = rest[k], others = rest.filter((_, j) => j !== k);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          if (!fits(b, s, r, c)) continue;
          if (--budget < 0) return true; // 調べきれないときは、置けるものとする
          if (go(trial(b, s, r, c).b, others)) return true;
        }
      }
      return false;
    };
    return go(board, shapes);
  }

  // ---------- ピースを配る ----------
  function pickShape(st, big) {
    let total = 0;
    const ws = SHAPES.map((sh) => { const w = sh.w * (sh.n >= 5 ? 1 + big : 1); total += w; return w; });
    let x = rand(st) * total;
    for (let i = 0; i < ws.length; i++) { x -= ws[i]; if (x <= 0) return i; }
    return ws.length - 1;
  }
  function makePiece(st, s) {
    const p = { s, c: ri(st, COLORS), f: null };
    // ステージでは、まだ足りないフルーツを、ときどきピースに乗せて配る
    if (st.mode === 'stage') {
      const want = needFruits(st);
      if (want.length && rand(st) < st.fruitRate) p.f = [ri(st, SHAPES[s].n), want[ri(st, want.length)]];
    }
    return p;
  }
  // 盤とピースに出ている分を引いて、まだ足りないフルーツの種類
  function needFruits(st) {
    const out = [];
    for (const g of st.goals) {
      let have = 0;
      for (const cell of st.board) if (cell && cell.f === g.k) have++;
      for (const p of st.hand) if (p && p.f && p.f[1] === g.k) have++;
      if (g.got + have < g.need + 1) out.push(g.k);
    }
    return out;
  }
  function deal(st) {
    const big = st.mode === 'stage' ? 0 : Math.min(1, st.score / 20000);
    let best = null;
    for (let t = 0; t < 12; t++) {
      const ss = [pickShape(st, big), pickShape(st, big), pickShape(st, big)];
      if (solvable(st.board, ss)) { best = ss; break; }
      if (!best && ss.some((s) => fitsAny(st.board, s))) best = ss;
    }
    if (!best) best = [pickShape(st, big), pickShape(st, big), pickShape(st, big)];
    st.hand = [null, null, null];
    st.hand = best.map((s) => makePiece(st, s));
  }

  // ---------- ステージ ----------
  // ステージ n の決まり（毎回同じものになる）。難しさはステージ30前後で頭打ち
  function stageSpec(n) {
    const g = { seed: hash('stage:' + n) };
    const lv = Math.min(n, 30);
    const kinds = n < 3 ? 1 : n < 9 ? 2 : 3;
    const need = Math.round(5 + lv * 0.75);
    const ice = n < 6 ? 0 : Math.min(3 + Math.floor((lv - 6) / 2), 14);
    const fill = Math.min(0.14 + lv * 0.009, 0.4);
    const limit = Math.round(14 + need * 1.15 + ice * 0.5 - lv * 0.12);
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) { const j = ri(g, i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const ks = order.slice(0, kinds).sort((a, b) => a - b);
    const per = ks.map(() => Math.floor(need / kinds));
    for (let i = 0; i < need - per.reduce((a, b) => a + b, 0); i++) per[i]++;
    return { n, seed: g.seed, goals: ks.map((k, i) => ({ k, need: per[i], got: 0 })), ice, fill, limit, fruitRate: 0.38 + Math.min(lv, 20) * 0.006 };
  }
  // 最初から盤にあるブロック・フルーツ・こおりを置く。うまった列は作らない
  // 下から段のように積む（1段に1〜3か所のすき間）。置ける場所が十分ある盤になるまで作りなおす
  function stageFill(st, spec) {
    const target = Math.round(N * N * spec.fill);
    let b = null;
    for (let t = 0; t < 40; t++) {
      b = new Array(N * N).fill(null);
      let placed = 0;
      for (let r = N - 1; r >= 0 && placed < target; r--) {
        const gaps = new Set(), ng = 1 + ri(st, 3) + (r < N - 4 ? 1 + ri(st, 3) : 0);
        let c = ri(st, N);
        for (let k = 0; k < ng; k++) { gaps.add(c); c = rand(st) < 0.6 ? (c + 1) % N : ri(st, N); }
        for (let c2 = 0; c2 < N && placed < target; c2++) {
          if (gaps.has(c2)) continue;
          const i = idx(r, c2);
          b[i] = { c: ri(st, COLORS), f: -1, i: 0 };
          placed++;
        }
      }
      const { rows, cols } = fullLines(b);
      for (const i of lineCells(rows, cols)) if (rand(st) < 0.5) b[i] = null;
      if (fullLines(b).rows.length || fullLines(b).cols.length) continue;
      const room = SHAPES.filter((sh, s) => fitsAny(b, s)).length / SHAPES.length;
      if (room >= 0.75) break;
    }
    return b;
  }
  function stageBoard(st, spec) {
    const b = stageFill(st, spec);
    const filled = b.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    for (let i = filled.length - 1; i > 0; i--) { const j = ri(st, i + 1); [filled[i], filled[j]] = [filled[j], filled[i]]; }
    let p = 0;
    // 最初に盤に出しておくフルーツは、目標の半分ほど
    for (const g of spec.goals) for (let k = 0; k < Math.ceil(g.need / 2) && p < filled.length; k++) b[filled[p++]].f = g.k;
    for (let k = 0; k < spec.ice && p < filled.length; k++) b[filled[p++]].i = 1;
    // こおりの下にフルーツがあることも（ステージ10から）
    if (spec.n >= 10) for (let k = 0; k < Math.min(3, Math.floor(spec.ice / 3)); k++) { const i = filled[ri(st, Math.min(p, filled.length))]; if (b[i] && b[i].f >= 0) b[i].i = 1; }
    return b;
  }

  // ---------- 新しいゲーム ----------
  function base(mode, seed) {
    return { v: 1, mode, seed: seed >>> 0, board: new Array(N * N).fill(null), hand: [null, null, null], score: 0, combo: 0, miss: 0, moves: 0, lines: 0, bestCombo: 0, perfects: 0, status: 'play', why: '', swaps: 1, swapGot: 0, cont: false, goals: [], limit: 0, stage: 0, fruitRate: 0 };
  }
  function newEndless(seed) { const st = base('endless', seed == null ? (Math.random() * 4294967296) >>> 0 : seed); deal(st); return st; }
  function newDaily(day) { const st = base('daily', hash('daily:' + day)); st.day = day; deal(st); return st; }
  function newStage(n) {
    const spec = stageSpec(n);
    const st = base('stage', spec.seed);
    Object.assign(st, { stage: n, goals: spec.goals.map((g) => ({ ...g })), limit: spec.limit, fruitRate: spec.fruitRate });
    st.board = stageBoard(st, spec);
    deal(st);
    return st;
  }
  function load(g) { return JSON.parse(JSON.stringify(g)); }

  // ---------- 置く ----------
  function canPlace(st, slot, r, c) { const p = st.hand[slot]; return !!p && st.status === 'play' && fits(st.board, p.s, r, c); }
  function place(st, slot, r, c) {
    if (!canPlace(st, slot, r, c)) return null;
    const p = st.hand[slot], sh = SHAPES[p.s];
    const placed = [];
    sh.cells.forEach(([dr, dc], k) => {
      const i = idx(r + dr, c + dc);
      st.board[i] = { c: p.c, f: p.f && p.f[0] === k ? p.f[1] : -1, i: 0 };
      placed.push(i);
    });
    st.hand[slot] = null;
    st.moves++;
    let points = sh.n;
    const { rows, cols } = fullLines(st.board);
    const lines = rows.length + cols.length;
    const removed = [], cracked = [], collected = [];
    if (lines) {
      st.combo++; st.miss = 0;
      for (const i of lineCells(rows, cols)) {
        const cell = st.board[i];
        if (cell.i) { cell.i = 0; cracked.push(i); continue; }
        removed.push({ i, c: cell.c, f: cell.f });
        if (cell.f >= 0) {
          const g = st.goals.find((x) => x.k === cell.f);
          if (g) { g.got++; collected.push({ i, k: cell.f }); }
        }
        st.board[i] = null;
      }
      points += LINE_PTS[Math.min(lines, LINE_PTS.length - 1)] * st.combo;
      st.lines += lines;
      st.bestCombo = Math.max(st.bestCombo, st.combo);
    } else if (++st.miss >= 3) { st.combo = 0; st.miss = 0; }
    const perfect = lines > 0 && st.board.every((x) => !x);
    if (perfect) { points += PERFECT; st.perfects++; }
    const before = st.score;
    st.score += points;
    let swapGain = 0;
    if (st.mode !== 'stage') {
      const got = Math.floor(st.score / SWAP_EVERY) - Math.floor(before / SWAP_EVERY);
      for (let k = 0; k < got; k++) if (st.swaps < SWAP_MAX) { st.swaps++; swapGain++; }
    }
    let dealt = false;
    if (st.hand.every((x) => !x)) { deal(st); dealt = true; }
    judge(st);
    return { placed, removed, cracked, collected, rows, cols, lines, points, combo: lines ? st.combo : 0, perfect, dealt, swapGain };
  }
  // ステージの目標・手数・置けるかどうかを見て、終わりを決める
  function judge(st) {
    if (st.mode === 'stage' && st.goals.every((g) => g.got >= g.need)) { st.status = 'clear'; return; }
    if (st.mode === 'stage' && st.moves >= st.limit) { st.status = 'over'; st.why = 'limit'; return; }
    if (!st.hand.some((p) => p && fitsAny(st.board, p.s))) { st.status = 'over'; st.why = 'stuck'; return; }
    st.status = 'play'; st.why = '';
  }
  const left = (st) => Math.max(0, st.limit - st.moves);
  // ステージの星：残ったピースの数で1〜3
  function stars(st) { const f = left(st) / st.limit; return f >= 0.4 ? 3 : f >= 0.18 ? 2 : 1; }
  const clearBonus = (st) => left(st) * 20;

  // ---------- どうぐ・つづける ----------
  // 入れかえ：まだ置いていないピースを、新しいピースにかえる
  function swap(st) {
    if (st.swaps <= 0 || st.status !== 'play') return false;
    const slots = st.hand.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    if (!slots.length) return false;
    const keepF = st.hand.filter((p) => p && p.f).map((p) => p.f[1]);
    for (let t = 0; t < 12; t++) {
      const ss = slots.map(() => pickShape(st, 0));
      if (solvable(st.board, ss) || t === 11) { slots.forEach((sl, j) => { st.hand[sl] = makePiece(st, ss[j]); }); break; }
    }
    // 乗っていたフルーツは、入れかえても消さない
    keepF.forEach((k, j) => { const p = st.hand[slots[j % slots.length]]; if (p && !p.f) p.f = [0, k]; });
    st.swaps--;
    judge(st);
    return true;
  }
  // つづける（1ゲームに1回）。置けないとき：置けるピースを3つ配る。ステージの手数切れ：+5こ
  function rescue(st) {
    if (st.cont || st.status !== 'over') return false;
    st.cont = true;
    if (st.why === 'limit') st.limit += 5;
    if (!st.hand.some((p) => p && fitsAny(st.board, p.s))) {
      const ok = SHAPES.map((_, s) => s).filter((s) => fitsAny(st.board, s)).sort((a, b) => SHAPES[a].n - SHAPES[b].n);
      if (!ok.length) { st.board = st.board.map((x, i) => (Math.floor(i / N) < N / 2 ? null : x)); return rescueDeal(st); }
      return rescueDeal(st, ok);
    }
    judge(st);
    return true;
  }
  function rescueDeal(st, ok) {
    const fl = st.hand.filter((p) => p && p.f).map((p) => p.f[1]);
    ok = ok || SHAPES.map((_, s) => s).filter((s) => fitsAny(st.board, s)).sort((a, b) => SHAPES[a].n - SHAPES[b].n);
    const small = ok.slice(0, Math.max(3, Math.ceil(ok.length / 2)));
    st.hand = [0, 1, 2].map(() => makePiece(st, small[ri(st, small.length)]));
    fl.forEach((k, j) => { const p = st.hand[j % 3]; if (p && !p.f) p.f = [0, k]; });
    judge(st);
    return true;
  }

  const api = { N, COLORS, FRUITS, SHAPES, LINE_PTS, PERFECT, SWAP_EVERY, SWAP_MAX, fits, fitsAny, fullLines, lineCells, trial, solvable, newEndless, newDaily, newStage, stageSpec, load, canPlace, place, swap, rescue, stars, left, clearBonus, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
