// あわあわ水族館：ルール・ステージづくり・自動で遊ぶ仕組み（画面に依存しない。Node.js でも動く）
// 長さの単位は「あわ玉の直径＝1」。よこは 10。となりの段は半分ずれる（長い段は10こ、短い段は9こ）。
(function (root) {
  'use strict';
  const COLS = 10, RH = Math.sqrt(3) / 2, HIT = 0.88, BASE = 1.7, GAP = 5.4, MINV = 14;
  const DEAD = 12;            // エンドレスで、この段まで玉がきたらおわり
  const GAUGE = 28;           // この数だけ消すと道具が1つ
  const PLUS = 5;             // 1ステージに1回だけもらえる玉の数
  const COLORS = [
    ['あか', '#f2435a', '#a3142f', '#ffc3c4'], ['きいろ', '#ffc928', '#b57400', '#fff2ad'], ['あお', '#2f8df5', '#124a9e', '#bfe0ff'],
    ['みどり', '#35b85a', '#0f6a34', '#c3f3c4'], ['むらさき', '#a45cf0', '#5a21a3', '#e6ccff'], ['だいだい', '#ff8a2b', '#b24a00', '#ffdcb0'],
    ['しろ', '#eef3f8', '#7f93a8', '#ffffff']
  ];
  // マスの中身：0=空。それ以外は 色+1 + 種類*16
  const T = { NORMAL: 0, BOMB: 1, BOLT: 2, STONE: 3, ICE: 4, HIDE: 5, URCHIN: 6, CHANGE: 7, PEN: 8 };
  // しかけ：[種類, 名前, 出はじめるレベル, 説明]
  const GIMMICKS = [
    [T.PEN, 'まいごのペンギン', 4, 'となりの玉を消すか、下に落とすと助けられます。ぜんぶ助けるとクリアです。'],
    [T.BOMB, 'ばくだん玉', 6, '玉を当てるか、となりで玉を消すと、まわりをまとめて消します。'],
    [T.BOLT, 'でんき玉', 9, '玉を当てるか、となりで玉を消すと、よこ1段をまとめて消します。'],
    [T.STONE, 'いわ', 13, '色をそろえても消えません。ささえている玉を消して、下に落とします。'],
    [T.ICE, 'こおり玉', 18, 'となりで玉を消すと、氷がとけてふつうの玉にもどります。'],
    [T.HIDE, 'もやもや玉', 24, '色が見えません。となりで玉を消すと、色がわかります。'],
    [T.URCHIN, 'うに', 31, 'じかに当てると、打った玉がわれてしまいます。ささえを消して落とします。'],
    [T.CHANGE, 'きまぐれ玉', 39, '1つ打つごとに色が変わります。いまの色でそろえられます。']
  ];
  const TOOLS = ['rain', 'bomb', 'beam'];

  const val = (c, t) => c + 1 + (t || 0) * 16;
  const colOf = (v) => (v & 15) - 1;
  const typeOf = (v) => v >> 4;

  // ---------- 乱数（種が同じなら同じ並び） ----------
  function rand(st) {
    st.rs = (st.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(st.rs ^ (st.rs >>> 15), 1 | st.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h | 0; };

  // ---------- マス ----------
  const rows = (st) => st.g.length / COLS;
  const short = (st, r) => (r + st.par) & 1;
  const len = (st, r) => COLS - short(st, r);
  const pos = (st, i) => { const r = Math.floor(i / COLS); return [(i % COLS) + 0.5 + short(st, r) * 0.5, 0.5 + r * RH]; };
  function near(st, i, f) {
    const r = Math.floor(i / COLS), c = i % COLS, R = rows(st), o = short(st, r) ? 0 : -1, L = len(st, r);
    if (c > 0) f(i - 1);
    if (c < L - 1) f(i + 1);
    for (const q of [r - 1, r + 1]) if (q >= 0 && q < R) { const M = len(st, q); for (const d of [c + o, c + o + 1]) if (d >= 0 && d < M) f(q * COLS + d); }
  }
  function lowRow(st) { for (let i = st.g.length - 1; i >= 0; i--) if (st.g[i]) return Math.floor(i / COLS); return -1; }
  function trim(st) { st.g.length = (lowRow(st) + 1) * COLS; }
  // 打ち出す場所の高さ。view は画面に入る高さ。玉が長くたれているときは、画面が下へずれる
  function shooterY(st, view) {
    const v = view || MINV;
    return st.mode === 'endless' ? v - BASE : Math.max(v - BASE, 0.5 + lowRow(st) * RH + GAP);
  }

  // ---------- 玉の道すじ ----------
  function trace(st, a, sy, beam) {
    let x = COLS / 2, y = sy, dx = Math.sin(a), dy = -Math.cos(a), hit = -1;
    const pts = [[x, y]], cs = [];
    for (let i = 0; i < st.g.length; i++) if (st.g[i]) { const p = pos(st, i); cs.push(i, p[0], p[1]); }
    const through = [];
    for (let n = 0; n < 12; n++) {
      const wall = dx > 1e-9 ? (COLS - 0.5 - x) / dx : dx < -1e-9 ? (0.5 - x) / dx : 1e9;
      const top = dy < 0 ? (0.5 - y) / dy : 1e9;
      let t = Math.min(wall, top), h = -1;
      for (let k = 0; k < cs.length; k += 3) {
        const px = cs[k + 1] - x, py = cs[k + 2] - y, b = px * dx + py * dy, d2 = px * px + py * py - b * b;
        if (b <= 0 || d2 >= HIT * HIT) continue;
        const q = b - Math.sqrt(HIT * HIT - d2);
        if (beam) { if (b <= t + 0.5 && d2 < 0.72 && !through.includes(cs[k])) through.push(cs[k]); } else if (q < t) { t = Math.max(0, q); h = cs[k]; }
      }
      x += dx * t; y += dy * t; pts.push([x, y]);
      if (h >= 0) { hit = h; break; }
      if (top <= wall) break;
      dx = -dx;
    }
    if (beam) return { pts, through, cell: -1, hit: -1 };
    return { pts, cell: landing(st, x, y, hit), hit };
  }
  function landing(st, x, y, hit) {
    const r0 = Math.max(0, Math.round((y - 0.5) / RH));
    let best = -1, bd = 1e9;
    for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) for (let c = 0; c < len(st, r); c++) {
      const i = r * COLS + c;
      if (st.g[i]) continue;
      const px = c + 0.5 + short(st, r) * 0.5 - x, py = 0.5 + r * RH - y, d = px * px + py * py;
      if (d >= bd) continue;
      let ok = r === 0;
      if (!ok) nearAny(st, i, (j) => { if (st.g[j]) ok = true; });
      if (ok) { bd = d; best = i; }
    }
    return best;
  }
  // まだ段がないところ（いちばん下の次の段）でも、となりを調べられるようにする
  function nearAny(st, i, f) {
    const r = Math.floor(i / COLS), R = rows(st);
    if (r < R) return near(st, i, f);
    const c = i % COLS, o = short(st, r) ? 0 : -1;
    if (r - 1 < R) for (const d of [c + o, c + o + 1]) if (d >= 0 && d < len(st, r - 1)) f((r - 1) * COLS + d);
  }

  // ---------- 消える玉をもとめる ----------
  const matchable = (v, c) => { const t = typeOf(v); return (t === T.NORMAL || t === T.CHANGE) && colOf(v) === c; };
  function cluster(st, i, c) {
    const seen = new Set([i]), q = [i];
    while (q.length) near(st, q.pop(), (j) => { if (!seen.has(j) && st.g[j] && matchable(st.g[j], c)) { seen.add(j); q.push(j); } });
    return seen;
  }
  function floating(st) {
    const seen = new Uint8Array(st.g.length), q = [], out = [];
    for (let c = 0; c < COLS && c < st.g.length; c++) if (st.g[c]) { seen[c] = 1; q.push(c); }
    while (q.length) near(st, q.pop(), (j) => { if (!seen[j] && st.g[j]) { seen[j] = 1; q.push(j); } });
    for (let i = 0; i < st.g.length; i++) if (st.g[i] && !seen[i]) out.push(i);
    return out;
  }
  // 玉を1つ打ったときに起きることを計算して、盤を変える。
  // 返り値：path（道すじ）, cell（止まった場所）, pops[{i,v,d}]（d は消える順）, thaw（とけた・見えた）, drops[{i,v}], blast（ばくはつ・でんきの場所）, lost（うにでわれた）
  function apply(st, a, sy, ball, tool) {
    const tr = trace(st, a, sy, tool === 'beam'), g = st.g;
    const ev = { path: tr.pts, cell: tr.cell, pops: [], thaw: [], drops: [], blast: [], lost: false, ball, tool };
    const gone = new Set(), q = [];
    const take = (i, d, force) => {
      const v = g[i];
      if (!v || gone.has(i)) return;
      const t = typeOf(v);
      if (!force && (t === T.STONE || t === T.URCHIN || t === T.ICE || t === T.HIDE)) return;
      gone.add(i); ev.pops.push({ i, v, d }); q.push([i, d, t]);
    };
    const spread = () => {
      while (q.length) {
        const [i, d, t] = q.shift();
        if (t === T.BOMB) { blast(i, 1.95, d + 1); ev.blast.push({ i, d, t }); }
        if (t === T.BOLT) { const r = Math.floor(i / COLS), c = i % COLS; for (let k = 0; k < len(st, r); k++) if (r * COLS + k < g.length) take(r * COLS + k, d + 1 + Math.abs(k - c) * 0.4, true); ev.blast.push({ i, d, t }); }
        near(st, i, (j) => {
          const v = g[j];
          if (!v || gone.has(j)) return;
          const u = typeOf(v);
          if (u === T.ICE || u === T.HIDE) { g[j] = val(colOf(v)); ev.thaw.push({ i: j, v, d: d + 1 }); }
          else if (u === T.PEN || u === T.BOMB || u === T.BOLT) take(j, d + 1);
        });
      }
    };
    const blast = (i, R, d) => {
      const [x, y] = pos(st, i);
      for (let j = 0; j < g.length; j++) if (g[j]) { const p = pos(st, j), e = Math.hypot(p[0] - x, p[1] - y); if (e <= R) take(j, d + e * 0.5, true); }
    };
    if (tool === 'beam') tr.through.forEach((i, k) => take(i, k * 0.7, true));
    else {
      const ht = tr.hit >= 0 ? typeOf(g[tr.hit]) : 0, i = tr.cell;
      if (tr.hit >= 0 && ht === T.URCHIN && tool !== 'bomb') { ev.lost = true; ev.cell = -1; }
      else if (i < 0) { ev.lost = true; }
      else {
        while (g.length < (Math.floor(i / COLS) + 1) * COLS) g.push(0);
        if (tool === 'bomb') { ev.cell = i; blast(i, 2.05, 0); ev.blast.push({ i, d: 0, t: T.BOMB }); }
        else if (tr.hit >= 0 && (ht === T.BOMB || ht === T.BOLT)) { ev.eaten = true; take(tr.hit, 0); }
        else if (tool === 'rain') {
          const cs = new Set(); near(st, i, (j) => { if (g[j] && (typeOf(g[j]) === T.NORMAL || typeOf(g[j]) === T.CHANGE)) cs.add(colOf(g[j])); });
          let any = false;
          for (const c of cs) { const s = cluster(st, i, c); if (s.size >= 3) { any = true; for (const j of s) if (j !== i) take(j, dist(st, i, j)); } }
          const c = cs.size ? [...cs][0] : ball >= 0 ? ball : 0;
          if (any) { gone.add(i); ev.pops.push({ i, v: val(c), d: 0 }); g[i] = val(c); q.push([i, 0, 0]); } else { g[i] = val(c); ev.ball = c; }
        } else {
          g[i] = val(ball);
          const s = cluster(st, i, ball);
          if (s.size >= 3) for (const j of s) take(j, dist(st, i, j));
        }
      }
    }
    spread();
    for (const i of gone) g[i] = 0;
    for (const i of floating(st)) { ev.drops.push({ i, v: g[i] }); g[i] = 0; }
    trim(st);
    return ev;
  }
  const dist = (st, i, j) => { const a = pos(st, i), b = pos(st, j); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const pens = (st) => st.g.reduce((a, v) => a + (v && typeOf(v) === T.PEN ? 1 : 0), 0);

  // ---------- 次の玉 ----------
  const hasColor = (v) => { const t = typeOf(v); return t === T.NORMAL || t === T.ICE || t === T.CHANGE; };
  function present(st, from) { const s = new Set(); for (let i = Math.max(0, from || 0); i < st.g.length; i++) if (st.g[i] && hasColor(st.g[i])) s.add(colOf(st.g[i])); return [...s].sort(); }
  // 盤にある色だけが出る。半分くらいは、下のほうにある色から選ぶ（打つところがない玉ばかりにならないように）
  function pick(st) {
    let cs = rand(st) < 0.55 ? present(st, (lowRow(st) - 3) * COLS) : present(st);
    if (!cs.length) cs = present(st);
    return cs.length ? cs[Math.floor(rand(st) * cs.length)] : Math.floor(rand(st) * st.colors);
  }
  function refill(st) {
    const cs = present(st), bad = (c) => c < 0 || (cs.length && !cs.includes(c));
    if (st.mode !== 'endless' && st.shots <= 0) { st.cur = st.nxt = -1; return; }
    if (bad(st.cur)) st.cur = pick(st);
    if (st.mode !== 'endless' && st.shots <= 1) st.nxt = -1;
    else if (bad(st.nxt)) st.nxt = pick(st);
  }
  function swap(st) { if (st.nxt < 0 || st.cur < 0) return false; [st.cur, st.nxt] = [st.nxt, st.cur]; return true; }

  // ---------- 打つ ----------
  const toolsLeft = (st) => TOOLS.reduce((a, k) => a + st.tools[k], 0);
  function settle(st) {
    if (st.mode === 'endless') { if (lowRow(st) >= DEAD) st.status = 'over'; return; }
    if (st.goal === 'pen' ? pens(st) === 0 : lowRow(st) < 0) st.status = 'clear';
    else if (st.shots <= 0 && toolsLeft(st) <= 0) st.status = 'out';
  }
  function fire(st, a, view, tool) {
    if (st.status !== 'play') return null;
    if (tool ? !(st.tools[tool] > 0) : st.cur < 0) return null;
    const ev = apply(st, a, shooterY(st, view), st.cur, tool);
    const n = ev.pops.length, m = ev.drops.length;
    if (tool) { st.tools[tool]--; st.used++; }
    else { st.fired++; st.cur = st.nxt; st.nxt = -1; if (st.mode !== 'endless') st.shots--; }
    st.combo = n ? st.combo + 1 : 0;
    ev.combo = st.combo;
    const mul = 1 + Math.min(2, Math.max(0, st.combo - 1) * 0.2);
    ev.points = Math.round((n * 10 + m * 20 + Math.max(0, m - 4) * 10) * mul);
    st.score += ev.points;
    st.removed += n + m;
    ev.saved = ev.pops.concat(ev.drops).filter((p) => typeOf(p.v) === T.PEN).length;
    st.gauge += n + m;
    ev.gift = [];
    while (st.gauge >= GAUGE) { st.gauge -= GAUGE; const k = TOOLS[Math.floor(rand(st) * 3)]; st.tools[k]++; ev.gift.push(k); }
    // きまぐれ玉の色が変わる
    ev.change = [];
    for (let i = 0; i < st.g.length; i++) if (typeOf(st.g[i]) === T.CHANGE) { const c = (colOf(st.g[i]) + 1 + Math.floor(rand(st) * (st.colors - 1))) % st.colors; st.g[i] = val(c, T.CHANGE); ev.change.push(i); }
    // エンドレス：何発かごとに、上から段がふえる
    ev.push = 0;
    if (st.mode === 'endless') {
      if (!tool && st.status === 'play') st.tick--;
      const low = lowRow(st);
      if (low < 0) { ev.sweep = true; st.score += 1000; }
      let k = st.tick <= 0 ? 1 : 0;
      if (k) st.tick = every(st);
      while (low + k < 4) k++;
      if (low < DEAD) { for (let j = 0; j < k; j++) pushRow(st); ev.push = k; }
      st.colors = endlessColors(st);
    }
    refill(st);
    settle(st);
    if (st.status === 'clear') { ev.rest = []; for (let i = 0; i < st.g.length; i++) if (st.g[i]) ev.rest.push({ i, v: st.g[i] }); st.g = []; }
    return ev;
  }
  function plus(st) { if (st.plus || st.status !== 'out') return false; st.plus = true; st.shots += PLUS; st.status = 'play'; refill(st); return true; }
  // 星：のこりの玉で決まる
  const starLine = (st) => [Math.ceil(st.max * 0.12), Math.ceil(st.max * 0.25)];
  function stars(st) { if (st.plus) return 1; const [b, a] = starLine(st); return st.shots >= a ? 3 : st.shots >= b ? 2 : 1; }

  // ---------- ステージづくり ----------
  function spec(n) {
    const easy = n > 5 && n % 5 === 0;
    let colors = n <= 2 ? 3 : n <= 9 ? 4 : n <= 28 ? 5 : n <= 59 ? 6 : 7;
    if (easy || (n > 28 && n % 4 === 2)) colors--;
    const rows = Math.round(Math.min(19, 5.6 + n * 0.28) * (easy ? 0.75 : 1));
    const goal = n >= 4 && n % 3 === 1 ? 'pen' : 'all';
    const open = GIMMICKS.slice(1).filter((k) => k[2] <= n);
    return { colors, rows, goal, open, fresh: open.find((k) => k[2] === n) || null, same: Math.max(0.4, 0.66 - n * 0.004) };
  }
  // 形：左右がほぼ対称。u は左右の位置（まん中0〜はし1）、w は上下の位置（上0〜下1）。true のところに玉を置く
  const SHAPES = [
    () => () => true,
    (R) => { const k = 0.35 + R() * 0.4; return (u, w) => w < 1 - u * k; },                                  // まん中が長い
    (R) => { const k = 0.35 + R() * 0.4; return (u, w) => w < 1 - (1 - u) * k; },                            // はしが長い
    (R) => { const f = 2 + Math.floor(R() * 2), p = R() * 6; return (u, w) => w < 0.68 + 0.32 * Math.cos(u * Math.PI * f + p); },   // つらら
    (R) => { const h = 0.3 + R() * 0.4, s = 0.2 + R() * 0.12; return (u, w) => Math.hypot(u, (w - h) * 1.5) > s || w < 0.08; },    // まん中に穴
    (R) => { const p = 3 + Math.floor(R() * 2); return (u, w, r) => r % (p + 1) !== p || u > 0.72; },          // すきまのある段
    (R) => { const p = 3 + Math.floor(R() * 2); return (u, w, r) => r % (p + 1) !== p || u < 0.3; },
    (R) => { const c = 0.3 + R() * 0.3; return (u, w, r) => r < 2 || Math.abs(u - c) > 0.16 || w > 0.85; },   // 2本のみぞ
    (R) => { const f = 5 + R() * 4, p = R() * 6; return (u, w, r) => r < 2 || Math.sin(u * f + p) + Math.sin(w * f * 1.7 + p * 2) > -0.75; }  // でこぼこ
  ];
  const PAINTS = ['noise', 'noise', 'noise', 'band', 'diag', 'mirror', 'mirror', 'ring'];
  function build(st, sp) {
    const R = () => rand(st), rs = sp.rows, L = (r) => len(st, r);
    st.g = new Array(rs * COLS).fill(0);
    const shape = SHAPES[Math.floor(R() * (st.level <= 3 ? 3 : SHAPES.length))](R), paint = PAINTS[Math.floor(R() * PAINTS.length)];
    const shift = Math.floor(R() * sp.colors), wide = 1 + Math.floor(R() * 2);
    for (let r = 0; r < rs; r++) for (let c = 0; c < L(r); c++) {
      const u = Math.abs(c - (L(r) - 1) / 2) / (COLS / 2 - 0.5), w = r / Math.max(1, rs - 1);
      if (!shape(u, w, r)) continue;
      const i = r * COLS + c, m = r * COLS + L(r) - 1 - c;
      let k = -1;
      if (paint === 'mirror' && r > 0 && m < i && st.g[m]) k = colOf(st.g[m]);
      else if (paint === 'band') k = R() < 0.72 ? (Math.floor(r / wide) + shift) % sp.colors : -1;
      else if (paint === 'diag') k = R() < 0.72 ? (Math.floor((c + r * (st.par ? 0.5 : -0.5) + 40) / 2) + shift) % sp.colors : -1;
      else if (paint === 'ring') k = R() < 0.72 ? (Math.floor(Math.hypot((u * 5), (r - rs / 2) * RH) / 1.5) + shift) % sp.colors : -1;
      if (k < 0 && R() < (r < 2 ? sp.same * 0.55 : sp.same)) { const ns = []; near(st, i, (j) => { if (st.g[j]) ns.push(colOf(st.g[j])); }); if (ns.length) k = ns[Math.floor(R() * ns.length)]; }
      if (k < 0) k = Math.floor(R() * sp.colors);
      st.g[i] = val(k);
    }
    for (const i of floating(st)) st.g[i] = 0;
    // しかけ
    const cells = () => { const a = []; for (let i = COLS; i < st.g.length; i++) if (st.g[i] && typeOf(st.g[i]) === 0) a.push(i); return a; };
    const put = (t, n, from, to) => { for (let k = 0; k < n; k++) { const a = cells().filter((i) => { const w = Math.floor(i / COLS) / rs; return w >= from && w <= to; }); if (!a.length) return; const i = a[Math.floor(R() * a.length)]; st.g[i] = val(colOf(st.g[i]), t); } };
    const size = st.g.filter((v) => v).length;
    if (sp.goal === 'pen') put(T.PEN, Math.min(9, 3 + Math.floor(st.level / 9)), 0.08, 0.72);
    let use = sp.open.slice();
    if (sp.fresh) use = [sp.fresh]; else { while (use.length > 3 || (use.length > 1 && R() < 0.25)) use.splice(Math.floor(R() * use.length), 1); }
    const rate = { [T.BOMB]: 0.03, [T.BOLT]: 0.022, [T.STONE]: 0.06, [T.ICE]: 0.1, [T.HIDE]: 0.1, [T.URCHIN]: 0.045, [T.CHANGE]: 0.07 };
    for (const k of use) put(k[0], Math.max(k[0] === T.BOMB || k[0] === T.BOLT ? 1 : 2, Math.round(size * rate[k[0]] * (0.7 + R() * 0.7))), 0.1, 1);
    trim(st);
  }
  function blank(mode, level, seed) {
    return { mode, level, rs: seed | 0, par: 0, g: [], colors: 3, goal: 'all', shots: 0, max: 0, fired: 0, cur: -1, nxt: -1,
      tools: { rain: 1, bomb: 1, beam: 1 }, gauge: 0, used: 0, combo: 0, score: 0, removed: 0, plus: false, pens: 0, tick: 0, status: 'play' };
  }
  // 自動で3回遊んで（1回ごとに次の玉の出かたを変える）、道具なしでクリアできた回数のまん中の値を返す
  function measure(st) {
    const a = [];
    for (let k = 0; k < 3; k++) { const b = clone(st); b.rs = (b.rs + k * 7919) | 0; b.shots = b.max = 999; b.tools = { rain: 0, bomb: 0, beam: 0 }; refill(b); a.push(autoplay(b, 120)); }
    return a.sort((x, y) => x - y)[1];
  }
  function make(mode, level, seed, day) {
    const sp = spec(level), want = level <= 3 ? 4 + level : Math.min(24, 8 + level * 0.3) * (sp.rows < 9 && level > 9 ? 0.75 : 1);
    let top = null, work = 0;
    // あっさり終わりすぎる盤は作り直す（種から順に決まるので、だれが開いても同じ盤になる）
    for (let k = 0; k < 9 && work < 260; k++) {
      const st = blank(mode, level, (seed + k * 104729) | 0);
      if (day) st.day = day;
      st.colors = sp.colors; st.goal = sp.goal; st.par = rand(st) < 0.5 ? 1 : 0;
      build(st, sp);
      if (st.goal === 'pen') { st.pens = pens(st); if (!st.pens) st.goal = 'all'; }
      st.bot = measure(st); work += st.bot * 3;
      if (!top || Math.abs(st.bot - want * 1.4) < Math.abs(top.bot - want * 1.4)) top = st;
      if (st.bot >= want && st.bot <= want * 2.2 + 6) { top = st; break; }
    }
    const slack = level <= 5 ? 1.6 : 1.5 - Math.min(0.12, level * 0.002);
    top.shots = top.max = Math.ceil(top.bot * slack) + 4;
    refill(top);
    return top;
  }
  const newLevel = (n) => make('level', n, hash('awa' + n));
  const newDaily = (day) => { const h = Math.abs(hash('kyou' + day)); return make('daily', 14 + (h % 34), h, day); };

  // ---------- エンドレス ----------
  const endlessColors = (st) => Math.min(7, 4 + Math.floor(st.fired / 45));
  const every = (st) => Math.max(3, 7 - Math.floor(st.fired / 45));
  function pushRow(st) {
    st.par ^= 1;
    st.g = new Array(COLS).fill(0).concat(st.g);
    for (let c = 0; c < len(st, 0); c++) {
      let k = -1;
      if (rand(st) < 0.56) { const ns = []; near(st, c, (j) => { if (st.g[j] && hasColor(st.g[j])) ns.push(colOf(st.g[j])); }); if (ns.length) k = ns[Math.floor(rand(st) * ns.length)]; }
      if (k < 0) k = Math.floor(rand(st) * st.colors);
      const p = rand(st), f = st.fired;
      const t = f < 12 ? 0 : p < 0.03 ? T.BOMB : p < 0.05 ? T.BOLT : f > 60 && p < 0.08 ? T.STONE : f > 100 && p < 0.12 ? T.ICE : 0;
      st.g[c] = val(k, t);
    }
  }
  function newEndless(seed) {
    const st = blank('endless', 0, seed);
    st.colors = 4;
    for (let i = 0; i < 6; i++) pushRow(st);
    st.tick = every(st);
    refill(st);
    return st;
  }

  // ---------- 自動で遊ぶ（玉の数を決めるため・ヒントのため） ----------
  const clone = (st) => ({ ...st, g: st.g.slice(), tools: { ...st.tools } });
  const ANG = []; for (let k = -34; k <= 34; k++) ANG.push(k * 0.0375);
  function best(st, view) {
    const sy = shooterY(st, view); let top = null;
    const traces = [], seen = new Set();
    for (const a of ANG) { const t = trace(st, a, sy); if (t.cell < 0 || seen.has(t.cell + '/' + t.hit)) continue; seen.add(t.cell + '/' + t.hit); traces.push([a, t]); }
    for (const sw of st.nxt >= 0 && st.nxt !== st.cur ? [0, 1] : [0]) {
      const c = sw ? st.nxt : st.cur;
      for (const [a, t] of traces) {
        const q = { g: st.g.slice(), par: st.par, mode: st.mode }, e = apply(q, a, sy, c);
        let s = e.pops.length + e.drops.length * 1.6 + 6 * e.pops.concat(e.drops).filter((p) => typeOf(p.v) === T.PEN).length;
        if (e.lost) s = -5;
        else if (!e.pops.length) { const n = cluster(q, t.cell, c).size; s = (n > 1 ? 0.6 : -1) - Math.floor(t.cell / COLS) * 0.03; } else s -= Math.floor(t.cell / COLS) * 0.05;
        if (!top || s > top.s) top = { s, a, sw };
      }
    }
    return top;
  }
  function autoplay(st, max) {
    let n = 0;
    while (st.status === 'play' && n < max) { const b = best(st); if (!b) break; if (b.sw) swap(st); fire(st, b.a); n++; }
    return n;
  }

  const okInt = (x) => Number.isInteger(x);
  function valid(s) {
    return !!(s && ['level', 'daily', 'endless'].includes(s.mode) && Array.isArray(s.g) && s.g.length % COLS === 0 && s.g.length < 900 && s.g.every((v) => okInt(v) && v >= 0 && v < 144 && (v === 0 || colOf(v) < 7 && colOf(v) >= 0)) &&
      okInt(s.par) && okInt(s.rs) && s.tools && TOOLS.every((k) => okInt(s.tools[k])) && okInt(s.shots) && ['play', 'out', 'over'].includes(s.status) && (s.mode !== 'daily' || typeof s.day === 'string'));
  }

  root.Engine = { COLS, RH, BASE, GAP, MINV, DEAD, GAUGE, PLUS, COLORS, T, GIMMICKS, TOOLS, val, colOf, typeOf, rows, pos, near, lowRow, shooterY, trace, fire, swap, plus, pens, stars, starLine, spec, newLevel, newDaily, newEndless, best, autoplay, clone, valid, floating };
  if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
