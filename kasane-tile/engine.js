// かさねタイル：盤面のルール（画面に依存しない。Node.js でも動く）
// 重なったタイルのうち、上に何も乗っていないものをタップすると下の「トレー」（7マス）に入る。
// トレーに同じ絵が3枚そろうと消える。盤面とトレーを空にすればクリア、トレーが7枚で埋まると失敗。
(function (root) {
  'use strict';
  const KINDS = 14; // 絵の種類（絵も色もすべてちがう）
  const TRAY = 7, SHELF = 6;
  const GW = 14, GH = 16; // 盤面の大きさ（半マス単位。タイル1枚は 2×2）
  let rnd = Math.random;
  let nextId = 1;
  const ri = (n) => Math.floor(rnd() * n);
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function spec(level) {
    const L = level;
    return {
      n: Math.min(18 + (L - 1) * 9, 117),          // タイルの枚数（3の倍数）
      layers: Math.min(2 + Math.floor((L - 1) / 2), 7),
      kinds: Math.min(4 + Math.floor(L * 0.8), KINDS),
      window: L <= 2 ? 3 : L <= 5 ? 6 : 9           // そろえる順の混ざり具合（9まではトレー7マスで必ず解ける）
    };
  }

  const overlap = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

  // 重なりの形をつくる：左右対称に、下の段ほど広く
  function layout(sp) {
    const pos = [];
    // 段ごとに置ける数の目安（下の段ほど広い）に合わせて配る
    const cap = [];
    for (let z = 0; z < sp.layers; z++) { const sh = Math.floor(z / 2) * 2, o = z % 2; cap.push(Math.max(0, Math.floor((GW - o * 2 - sh * 2) / 2) * Math.floor((GH - o * 2 - sh * 2) / 2))); }
    const capSum = cap.reduce((a, b) => a + b, 0);
    let rest = sp.n;
    for (let z = 0; z < sp.layers; z++) {
      const want = z === sp.layers - 1 ? rest : Math.max(1, Math.min(cap[z], Math.round(sp.n * cap[z] / capSum * (1 + 0.15 * (sp.layers / 2 - z) / sp.layers))));
      const odd = z % 2;
      const shrink = Math.floor(z / 2) * 2;
      const cand = [];
      for (let y = odd + shrink; y + 2 <= GH - shrink; y += 2) for (let x = odd + shrink; x + 2 <= GW - shrink; x += 2) {
        const p = { x, y, z };
        if (pos.some((q) => q.x === x && q.y === y && q.z === z)) continue;
        if (z > 0 && !pos.some((q) => q.z === z - 1 && overlap(p, q))) continue;
        cand.push(p);
      }
      // 左右の組にして、まんなかに近いものから少しランダムに
      const key = (p) => Math.abs(p.x + 1 - GW / 2) + Math.abs(p.y + 1 - GH / 2) * 0.8 + rnd() * 4;
      cand.sort((a, b) => key(a) - key(b));
      let got = 0;
      for (const p of cand) {
        if (got >= want || got >= rest) break;
        if (pos.some((q) => q.x === p.x && q.y === p.y && q.z === p.z)) continue;
        const mx = GW - 2 - p.x;
        if (mx !== p.x && got + 2 <= want && got + 2 <= rest) { pos.push(p, { x: mx, y: p.y, z }); got += 2; }
        else if (mx === p.x) { pos.push(p); got++; }
      }
      rest -= got;
    }
    // 足りないぶんは、下の段のすき間から順に置けるところへ
    for (let z = 0; rest > 0 && z < 14; z++) {
      for (let y = z % 2; y + 2 <= GH && rest > 0; y += 2) for (let x = z % 2; x + 2 <= GW && rest > 0; x += 2) {
        const p = { x, y, z };
        if (pos.some((q) => q.z === z && overlap(p, q))) continue;
        if (z > 0 && !pos.some((q) => q.z === z - 1 && overlap(p, q))) continue;
        pos.push(p); rest--;
      }
    }
    return pos.slice(0, Math.floor(Math.min(pos.length, sp.n) / 3) * 3);
  }

  function newGame(level) {
    const L = level || 1;
    const sp = spec(L);
    const pos = layout(sp);
    const tiles = pos.map((p) => ({ id: nextId++, kind: -1, x: p.x, y: p.y, z: p.z, gone: false }));
    const st = { level: L, tiles, tray: [], shelf: [], status: 'play', score: 0, time: 0, undo: 2, out: 1, mix: 2, extra: false, last: null };
    // ほんとうに取れる順番を1つ作り、その順で3枚ずつ同じ絵になるよう絵を決める（少しだけ順番を混ぜる）
    const order = [];
    while (order.length < tiles.length) {
      const free = tiles.filter((t) => !t.gone && !covered(st, t));
      const t = free[ri(free.length)];
      t.gone = true; order.push(t);
    }
    for (const t of tiles) t.gone = false;
    const kinds = pickKinds(sp.kinds);
    const seq = [];
    for (let i = 0; i < tiles.length / 3; i++) { const k = kinds[i % kinds.length]; seq.push(k, k, k); }
    const ks = shuffle(seq.reduce((a, k, i) => { (a[Math.floor(i / 3)] = a[Math.floor(i / 3)] || []).push(k); return a; }, [])).flat();
    for (let i = 0; i < ks.length; i += sp.window) {
      const part = shuffle(ks.slice(i, i + sp.window));
      part.forEach((k, j) => { order[i + j].kind = k; });
    }
    return st;
  }

  function pickKinds(k) { return shuffle([...Array(KINDS).keys()]).slice(0, Math.min(k, KINDS)); }

  function load(st) {
    for (const t of [...st.tiles, ...st.tray, ...st.shelf]) if (t.id >= nextId) nextId = t.id + 1;
    return st;
  }

  function covered(st, t) {
    for (const u of st.tiles) if (!u.gone && u.z > t.z && overlap(u, t)) return true;
    return false;
  }

  // トレーに入れる（同じ絵のとなりに並べる）。3枚そろったら消す
  function toTray(st, item) {
    let at = st.tray.length;
    for (let i = st.tray.length - 1; i >= 0; i--) if (st.tray[i].kind === item.kind) { at = i + 1; break; }
    st.tray.splice(at, 0, item);
    const before = st.tray.slice();
    let cleared = null;
    const same = st.tray.filter((t) => t.kind === item.kind);
    if (same.length >= 3) {
      cleared = same.slice(0, 3).map((t) => t.id);
      st.tray = st.tray.filter((t) => !cleared.includes(t.id));
      st.score += 30;
      st.last = null;
    }
    if (st.tiles.every((t) => t.gone) && !st.tray.length && !st.shelf.length) st.status = 'clear';
    else if (st.tray.length >= TRAY) st.status = 'lost';
    return { before, cleared, at };
  }

  function pick(st, id) {
    if (st.status !== 'play') return null;
    const t = st.tiles.find((x) => x.id === id);
    if (!t || t.gone || covered(st, t)) return null;
    t.gone = true;
    st.last = { id, from: 'board' };
    return toTray(st, { id: t.id, kind: t.kind });
  }

  function pickShelf(st, id) {
    if (st.status !== 'play') return null;
    const i = st.shelf.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [item] = st.shelf.splice(i, 1);
    st.last = { id, from: 'shelf' };
    return toTray(st, item);
  }

  // どうぐ：1つもどす
  function undo(st) {
    if (st.status !== 'play' || st.undo <= 0 || !st.last) return false;
    const i = st.tray.findIndex((x) => x.id === st.last.id);
    if (i < 0) return false;
    const [item] = st.tray.splice(i, 1);
    if (st.last.from === 'board') st.tiles.find((x) => x.id === item.id).gone = false;
    else st.shelf.push(item);
    st.last = null; st.undo--;
    return true;
  }

  // どうぐ：トレーの左から3枚を、たなに出す
  function takeOut(st, free) {
    if (!free && st.out <= 0) return false;
    const room = SHELF - st.shelf.length;
    const n = Math.min(3, st.tray.length, room);
    if (n <= 0) return false;
    st.shelf.push(...st.tray.splice(0, n));
    if (!free) st.out--;
    st.last = null;
    if (st.status === 'lost') st.status = 'play';
    return true;
  }

  // 失敗したとき1回だけ：3枚出してつづける
  function rescue(st) {
    if (st.extra || st.status !== 'lost') return false;
    st.extra = true;
    return takeOut(st, true);
  }

  // どうぐ：盤面のタイルの絵をまぜる
  function mix(st) {
    if (st.status !== 'play' || st.mix <= 0) return false;
    const rest = st.tiles.filter((t) => !t.gone);
    const ks = shuffle(rest.map((t) => t.kind));
    rest.forEach((t, i) => { t.kind = ks[i]; });
    st.mix--; st.last = null;
    return true;
  }

  const api = { KINDS, TRAY, SHELF, GW, GH, newGame, load, covered, pick, pickShelf, undo, takeOut, rescue, mix, spec, setRandom: (f) => { rnd = f; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
