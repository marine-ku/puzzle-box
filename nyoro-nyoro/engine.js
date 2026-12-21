// にょろにょろ：ルールと問題づくり（画面に依存しない。Node.js でも動く）
// 盤の上に、細長い「にょろ」がならんでいる。タップすると、頭の向きにまっすぐ進んで、体ごと盤の外へ出ていく。
// 進む先（頭の前のまっすぐな列）にほかのにょろや石があると、ぶつかってもどってくる（ハートが1つへる）。ぜんぶ外へ出したらクリア。
(function (root) {
  'use strict';
  const HEARTS = 3;       // 1レベルのハート
  const HINTS = 3;        // 1レベルのヒント
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];   // 向き：0 上・1 右・2 下・3 左
  // にょろの色：[名前, 色]
  const NYORO = [
    ['いちご', '#ff4d6d'], ['みかん', '#ff9a2e'], ['レモン', '#ffd23a'], ['わかば', '#7ed957'], ['ソーダ', '#3cc4ff'],
    ['ぶどう', '#a066e8'], ['さくら', '#ff9fcb'], ['よぞら', '#4a5ee8'], ['ミント', '#3fd6b0'], ['ココア', '#b07a50']
  ];
  const PATS = ['plain', 'stripe', 'dot'];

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
  // 並べかえ（どのブラウザでも同じ結果になるように、sort は使わない）
  function shuffle(a, R) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function hash(s) { let h = 2166136261 >>> 0; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }

  // ---------- レベルの大きさ ----------
  // 盤はレベル24で 10×13、そのあとは3レベルごとに1列ずつ大きくなり、レベル69で 25×25 になる。
  // にょろはだんだん長くなり（最長28マス）、レベル8からは偶数のレベルに石も出る
  function spec(n) {
    const cols = n <= 24 ? Math.min(10, 4 + Math.floor(n / 4)) : Math.min(25, 10 + Math.floor((n - 24) / 3));
    const rows = n <= 24 ? Math.min(13, cols + 1 + Math.floor(n / 9)) : Math.min(25, cols + 3);
    const maxL = Math.min(28, 3 + Math.floor(n / 3));
    const minL = n < 10 ? 2 : 3;
    const rocks = n < 8 || n % 2 ? 0 : Math.min(Math.max(7, Math.round(cols * rows / 45)), 1 + Math.floor((n - 8) / 6));
    const colors = Math.min(NYORO.length, 3 + Math.floor((n - 1) / 3));
    const pats = n < 5 ? 1 : n < 12 ? 2 : 3;
    const push = Math.min(1, 0.2 + n / 25);   // むずかしさをどれだけ求めるか（はじめのうちはやさしく）
    return { cols, rows, minL, maxL, rocks, colors, pats, push };
  }

  // ---------- 盤 ----------
  // occ[r*cols+c]：-1 空き、-2 石、0以上 にょろの番号
  function occOf(st) {
    const occ = new Array(st.rows * st.cols).fill(-1);
    for (const [r, c] of st.rocks) occ[r * st.cols + c] = -2;
    st.snakes.forEach((s, i) => { if (!st.gone[i]) for (const [r, c] of s.cells) occ[r * st.cols + c] = i; });
    return occ;
  }
  // にょろ i の前を調べる：{ free, dist（ぶつかるまでに進めるマス）, by（ぶつかる相手：番号か -2） }
  function ahead(st, i, occ) {
    occ = occ || occOf(st);
    const s = st.snakes[i], [hr, hc] = s.cells[s.cells.length - 1];
    let r = hr + DR[s.dir], c = hc + DC[s.dir], dist = 0;
    while (r >= 0 && r < st.rows && c >= 0 && c < st.cols) {
      const o = occ[r * st.cols + c];
      if (o !== -1) return { free: false, dist, by: o };
      dist++; r += DR[s.dir]; c += DC[s.dir];
    }
    return { free: true, dist, by: -1 };
  }
  // いま外へ出られるにょろの番号
  function freeList(st) { const occ = occOf(st); const out = []; st.snakes.forEach((s, i) => { if (!st.gone[i] && ahead(st, i, occ).free) out.push(i); }); return out; }
  // 解けるか：出られるにょろを出していくだけで、ぜんぶ出せるか（出すと前があくだけなので、この順で調べれば十分）
  // 返り値：何回に分けて出せたか（むずかしさの目安）。出せないときは -1
  function rounds(st) {
    const cp = { rows: st.rows, cols: st.cols, rocks: st.rocks, snakes: st.snakes, gone: st.gone.slice() };
    let left = cp.gone.filter((x) => !x).length, k = 0;
    while (left) {
      const f = freeList(cp);
      if (!f.length) return -1;
      for (const i of f) cp.gone[i] = true;
      left -= f.length; k++;
    }
    return k;
  }

  // ---------- 問題づくり ----------
  // にょろには「出ていく順番」（ord が大きいほど先に出る）をつける。にょろ X が出るとき、X の前の列にいるにょろは、
  // もう出ていなければならない。つまり、あるマス e にいるにょろ Y は、e を前の列にもつどのにょろよりも ord が大きい。
  // 新しいにょろは、この決まりを守れる順番の「すきま」に差しこんで置く。だから、できあがった盤は必ず解ける
  function build(sp, R) {
    const { rows, cols } = sp, N = rows * cols;
    const occ = new Array(N).fill(-1);
    const rayMax = new Array(N).fill(-Infinity);   // そのマスを前の列にもつにょろの、いちばん大きい ord
    const rocks = [];
    // 石：はしを少しあけて、ばらばらに
    for (let t = 0; rocks.length < sp.rocks && t < 400; t++) {
      const r = 1 + Math.floor(R() * (rows - 2)), c = 1 + Math.floor(R() * (cols - 2));
      if (occ[r * cols + c] !== -1) continue;
      let near = false; for (const [rr, cc] of rocks) if (Math.abs(rr - r) + Math.abs(cc - c) < 3) near = true;
      if (near) continue;
      occ[r * cols + c] = -2; rocks.push([r, c]);
    }
    const snakes = [];
    const inside = (r, c) => r >= 0 && r < rows && c >= 0 && c < cols;
    const maxFail = 300 + N * 2;
    let fails = 0;
    while (fails < maxFail) {
      const empty = []; for (let k = 0; k < N; k++) if (occ[k] === -1) empty.push(k);
      if (!empty.length) break;
      const k = empty[Math.floor(R() * empty.length)], hr = Math.floor(k / cols), hc = k % cols;
      let made = null;
      for (const d of shuffle([0, 1, 2, 3], R)) {
        // 前の列：石があればだめ。にょろがいれば、そのにょろより先に出る（hi より小さい ord）
        const ray = new Set(); let hi = Infinity, rock = false;
        { let r = hr + DR[d], c = hc + DC[d]; while (inside(r, c)) { const kk = r * cols + c; ray.add(kk); if (occ[kk] === -2) rock = true; else if (occ[kk] >= 0) hi = Math.min(hi, snakes[occ[kk]].ord); r += DR[d]; c += DC[d]; } }
        if (rock) continue;
        // 首（頭のうしろ）は頭とまっすぐ
        const nr = hr - DR[d], nc = hc - DC[d], nk = nr * cols + nc;
        if (!inside(nr, nc) || occ[nk] !== -1) continue;
        let lo = Math.max(rayMax[k], rayMax[nk]);
        if (!(lo < hi)) continue;
        const want = sp.minL + Math.floor(Math.pow(R(), 0.8) * (sp.maxL - sp.minL + 1));
        const body = [[hr, hc], [nr, nc]], used = new Set([k, nk]);
        let pd = (d + 2) % 4;   // 体をたどる向き（頭から見てうしろへ）
        while (body.length < want) {
          const [r, c] = body[body.length - 1];
          const opts = [];
          for (let q = 0; q < 4; q++) {
            const r2 = r + DR[q], c2 = c + DC[q], kk = r2 * cols + c2;
            if (!inside(r2, c2) || occ[kk] !== -1 || used.has(kk) || ray.has(kk) || !(rayMax[kk] < hi)) continue;
            // まっすぐより、少し曲がるほうを多めに（にょろっとした形になる）
            opts.push({ q, kk, w: q === pd ? 1 : 1.4 });
          }
          if (!opts.length) break;
          let x = R() * opts.reduce((a, o) => a + o.w, 0), pick = opts[0];
          for (const o of opts) { x -= o.w; if (x <= 0) { pick = o; break; } }
          body.push([r + DR[pick.q], c + DC[pick.q]]); used.add(pick.kk); pd = pick.q;
          lo = Math.max(lo, rayMax[pick.kk]);
        }
        if (body.length < sp.minL) continue;
        const ord = hi === Infinity ? (lo === -Infinity ? 0 : lo + 1) : lo === -Infinity ? hi - 1 : (lo + hi) / 2;
        if (!(ord > lo && ord < hi)) continue;   // 順番のすきまが小さくなりすぎたとき
        made = { cells: body.reverse(), dir: d, ord, ray };   // しっぽ→頭の順
        break;
      }
      if (!made) { fails++; continue; }
      const id = snakes.length;
      for (const [r, c] of made.cells) occ[r * cols + c] = id;
      for (const kk of made.ray) rayMax[kk] = Math.max(rayMax[kk], made.ord);
      snakes.push(made);
    }
    for (const s of snakes) { delete s.ord; delete s.ray; }
    return { rocks, snakes, occ };
  }
  // 色と模様：となりあうにょろが同じ色にならないように
  function paint(snakes, rows, cols, occ, sp, R) {
    const nb = snakes.map(() => new Set());
    snakes.forEach((s, i) => { for (const [r, c] of s.cells) for (let q = 0; q < 4; q++) { const r2 = r + DR[q], c2 = c + DC[q]; if (r2 < 0 || r2 >= rows || c2 < 0 || c2 >= cols) continue; const o = occ[r2 * cols + c2]; if (o >= 0 && o !== i) nb[i].add(o); } });
    snakes.forEach((s, i) => {
      const bad = new Set([...nb[i]].map((j) => snakes[j].color).filter((x) => x != null));
      const ok = []; for (let k = 0; k < sp.colors; k++) if (!bad.has(k)) ok.push(k);
      s.color = ok.length ? ok[Math.floor(R() * ok.length)] : Math.floor(R() * sp.colors);
      s.pat = Math.floor(R() * sp.pats);
    });
  }
  function make(sp, seed) {
    const R = rng(seed);
    const N = sp.rows * sp.cols;
    let best = null;
    // いくつか作って、すきまが少なく、はじめに出られるにょろが少なく、出す回数が多いものをえらぶ
    for (let t = 0; t < 10; t++) {
      const b = build(sp, R);
      const filled = b.snakes.reduce((a, s) => a + s.cells.length, 0) / (N - b.rocks.length);
      const st = { rows: sp.rows, cols: sp.cols, rocks: b.rocks, snakes: b.snakes, gone: b.snakes.map(() => false) };
      const k = rounds(st);
      if (k < 0) continue;   // （起こらないはず）
      const free = freeList(st).length / b.snakes.length;
      const score = filled * 6 + Math.min(k, 8) * sp.push - free * 4 * sp.push;
      if (!best || score > best.score) best = { score, b, k, filled };
    }
    paint(best.b.snakes, sp.rows, sp.cols, best.b.occ, sp, R);
    return best;
  }
  function newLevel(n) {
    const sp = spec(n), seed = hash('nyoro:' + n);
    const m = make(sp, seed);
    return {
      v: 1, mode: 'level', level: n, seed, rows: sp.rows, cols: sp.cols, colors: sp.colors,
      rocks: m.b.rocks, snakes: m.b.snakes, gone: m.b.snakes.map(() => false),
      hearts: HEARTS, hints: HINTS, bumps: 0, revived: false, taps: 0, status: 'play'
    };
  }
  function load(g) { return JSON.parse(JSON.stringify(g)); }
  function valid(g) {
    if (!g || g.status !== 'play' || !Array.isArray(g.snakes) || !Array.isArray(g.gone) || g.gone.length !== g.snakes.length) return false;
    if (!(g.rows > 0 && g.cols > 0 && g.rows <= 30 && g.cols <= 30)) return false;
    const seen = new Set();
    for (const s of g.snakes) {
      if (!Array.isArray(s.cells) || !s.cells.length || !(s.dir >= 0 && s.dir < 4)) return false;
      for (const [r, c] of s.cells) { if (!(r >= 0 && r < g.rows && c >= 0 && c < g.cols)) return false; const k = r * g.cols + c; if (seen.has(k)) return false; seen.add(k); }
    }
    return true;
  }

  // ---------- 操作 ----------
  // にょろ i をタップ。出ていけたら { out:true, dist }、ぶつかったら { out:false, dist, by }
  function tap(st, i) {
    if (st.status !== 'play' || st.gone[i]) return null;
    const a = ahead(st, i);
    st.taps++;
    if (a.free) {
      st.gone[i] = true;
      if (st.gone.every(Boolean)) st.status = 'clear';
      return { out: true, dist: a.dist };
    }
    st.bumps++; st.hearts--;
    if (st.hearts <= 0) st.status = 'over';
    return { out: false, dist: a.dist, by: a.by };
  }
  // ヒント：いま出られるにょろを1匹（いちばん長いもの）
  function hint(st) {
    if (st.status !== 'play' || st.hints <= 0) return -1;
    const f = freeList(st);
    if (!f.length) return -1;
    st.hints--;
    f.sort((a, b) => st.snakes[b].cells.length - st.snakes[a].cells.length);
    return f[0];
  }
  // ハートがなくなったとき、1回だけハートを1つもらって続ける（星は1つになる）
  function revive(st) {
    if (st.status !== 'over' || st.revived) return false;
    st.revived = true; st.hearts = 1; st.status = 'play';
    return true;
  }
  // 星：のこったハートの数（続けたときは1つ）
  const stars = (st) => (st.revived ? 1 : Math.max(1, st.hearts));

  const api = { HEARTS, HINTS, DR, DC, NYORO, PATS, spec, occOf, ahead, freeList, rounds, newLevel, load, valid, tap, hint, revive, stars, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
