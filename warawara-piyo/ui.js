// わらわらぴよ：画面（canvas への描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  // 計算（update）は毎回行い、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間やしばらくさわらないときは約10回にする
  let touchedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const inMotion = () => (st && st.status === 'play' && sheet.hidden) || endT > 0 || shakeT > 0 || bigMsg || shotsUI.length || parts.length || pops.length || (st && Math.abs(st.count - dispN) > 0.6);
  function due(now) {
    const quiet = performance.now() - touchedAt, gap = quiet < 700 || inMotion() ? 10 : !sheet.hidden || quiet > 20000 ? 95 : 45;
    if (now - drawnAt < gap) return false;
    drawnAt = now; return true;
  }
  const E = window.Engine;
  const $ = (id) => document.getElementById(id);
  const KEY = 'warawara-piyo-v1';
  const TAU = Math.PI * 2;
  const { SKINS, THEMES, DECO, rr, oval, tri, chick, boss, friend, sprite, chickSp, crowSp, bossSp, friendSp, thing } = window.Art;
  const UP = { start: { max: 40, cost: (n) => 40 + 30 * n + 2 * n * n }, income: { max: 30, cost: (n) => 50 + 40 * n + 3 * n * n } };
  // なかま：ほしを集めると会える。1羽だけ、いっしょに走れる
  const LEADS = [
    ['hen', 'おやどり', 3, (n) => `しかけで減る数を ${20 + n * 5}% へらす`], ['dove', 'はと', 9, () => 'はなれた「たね」も集める'],
    ['duck', 'あひる', 18, (n) => `池と川で減る数を ${50 + n * 7}% へらす`], ['swallow', 'つばめ', 30, (n) => `はじめの ${6 + n * 1.5}秒、シャボンで守る`],
    ['ostrich', 'だちょう', 45, (n) => `カラスやボスに ${10 + n * 4}% 強くなる`], ['owl', 'ふくろう先生', 62, (n) => `ふしぎゲートの中が見え、そだつゲートが ${15 + n * 8}% 早い`],
    ['peacock', 'くじゃく', 80, (n) => `もらえるたねが ${20 + n * 6}% ふえる`]
  ];
  const leadCost = (n) => 300 * n * n;      // なかまを育てる（最大5）
  // おまもり：コースの途中の「たまごの巣」で、3つから1つえらぶ
  const CARDS = {
    atk: ['するどいくちばし', 'カラスやボスに、1.4倍強くなる'], guard: ['じょうぶな羽', 'しかけで減る数が半分になる'], egg: ['たまごをうむ', '走っているあいだ、少しずつ増える'], gate: ['ゲート名人', '＋のゲートが1.4倍になる'],
    coin: ['たねぶくろ', 'ひろうたねが2倍になる'], mag: ['じしゃくの羽', 'はなれたたねも集まる'], calm: ['こわい顔', 'この先のカラスが3割にげていく'], revive: ['ふしぎなたまご', '全滅しても、1回だけ生きかえる']
  };
  // 変身：名前・くわしい効きめ・ゲートに書く短い効きめ
  const JOB = {
    big: ['ちからもち', 'カラスやボスと戦うとき、1.5倍強くなります。', 'カラスに強い'],
    seed: ['たねまき', '正面のカラスに、ぶつかる前からたねを飛ばして数を減らします。ボスにも少し強くなります。', '遠くから攻撃'],
    wing: ['はねつき', '池・川・トゲの上を通っても減りません。', '池やトゲが平気']
  };
  const TOOL = { bub: ['シャボン', '8秒間、しかけに当たっても減りません。'], star: ['にじの星', '4秒間、速く走って無敵になり、カラスもはじきとばします。'], mag: ['じしゃく', '12秒間、はなれたところのたねも集まります。'] };
  // しかけの説明（図鑑と、はじめて出るときのお知らせ）
  const INFO = {
    pond: ['池', '入ったひよこは、いなくなります。よけて通ります。'], ball: ['ころがる木の実', '左右にころがります。はなれた側を通ります。'], spin: ['風車', 'まわる棒にふれないように、はしを通ります。'],
    stray: ['まいごのひよこ', 'ふれると、群れに加わります。'], pad: ['ジャンプ台', '赤い台にのると、川をとびこえます。のれないときは、はしの細い道へ。'], grow: ['そだつゲート', '正面に立っているあいだ、数字が育ちます。−も＋に変わります。'],
    quiz: ['ふしぎゲート', '中身は、くぐるまでひみつ。増えることのほうが多いです。'], slide: ['うごくゲート', '左右に動きます。くぐれるように合わせます。'], job: ['やくわりゲート', 'ちからもち・たねまき・はねつき。くぐると、群れの力が変わります。'],
    nest: ['たまごの巣', '3つのおまもりから1つえらびます。効きめは、そのコースのあいだ続きます。'], item: ['ひろうどうぐ', 'シャボンは守り、にじの星は無敵、じしゃくはたねを集めます。'],
    side: ['よけられるカラス', '道の片側だけにいます。'], walk: ['うろうろガラス', '左右に歩きまわる群れです。'], rush: ['とっしんガラス', 'こちらへ走ってきます。反対側へよけます。'], cage: ['とりかごの仲間', 'カラスを少したおすと、中のひよこがたくさん加わります。'],
    hammer: ['ふりこハンマー', '大きくゆれています。反対側へいったときに通ります。'], spike: ['とび出すトゲ', '3つの列が順番に出ます。赤くない列を通ります。'], fork: ['分かれ道', '「きけん」はカラスがいますが、大きく増えます。'],
    dash: ['ダッシュ床', '速く走り、カラスに3倍強くなります。'], paw: ['パンダの手', 'かげが止まったら、すぐに横へにげます。'], log: ['ころがる丸太', '向こうからころがってきます。あいている側へよけます。'],
    cannon: ['どんぐり大砲', '飛んでくるどんぐりをよけて近づき、ふれるとこわせます。'], wind: ['かぜ雲', '横に流されます。風と反対側へ動かします。']
  };
  const BOSS = { king: ['カラスの王さま', '道の半分をふみつけます'], owl: ['ふくろう博士', '3つの列のうち、2つをねらいます'], boar: ['いのしし大将', 'いまいる場所へ、とっしんします'], panda: ['パンダの女王', 'すばやく3回、手をのばします'], fox: ['きつねの手品師', 'まん中か、両はしをねらいます'] };
  const ENDS = { stairs: '階段', jump: '大ジャンプ', tug: 'つなひき', boss: 'ボス', goal: 'ゴール' };
  const KINDS = { bonus: 'たねひろいコース', maigo: 'まいごさがしコース', hard: 'しかけだらけコース' };
  // おだい：いつも3つ。達成すると、つぎのおだいに変わる
  const MS = { coin: ['たねを {n} ひろう', 40], crow: ['カラスを {n} 羽やっつける', 120], stray: ['まいごを {n} 羽むかえる', 50], item: ['どうぐを {n} こひろう', 3], jump: ['ジャンプを {n} 回する', 3], gate: ['ゲートを {n} 回くぐる', 25], clear: ['コースを {n} 回クリアする', 3], boss: ['ボスを {n} 回たおす', 1], star: ['ほし3つを {n} 回とる', 2] };
  const fresh = () => ({ v: 1, sound: true, level: 1, coins: 0, up: { start: 0, income: 0 }, skin: 0, skins: { 0: 1 }, mode: 'level', stars: '', lead: '', leads: {}, seen: {}, ms: [], msDone: 0,
    daily: { day: '', best: 0, streak: 0, last: '', days: 0, top: 0 }, stats: { runs: 0, clear: 0, coins: 0, max: 0, boss: 0 }, at: 0 });
  let save = fresh(), st = null;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  function persist() { if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const f = fresh(), out = Object.assign(f, s);
    for (const k of ['up', 'daily', 'stats', 'skins', 'leads', 'seen']) out[k] = Object.assign(fresh()[k], s[k] || {});
    if (!SKINS[out.skin] || !out.skins[out.skin]) out.skin = 0;
    out.stars = String(out.stars || '');
    out.ms = Array.isArray(out.ms) ? out.ms.filter((m) => m && MS[m.k]) : [];
    if (!out.leads[out.lead]) out.lead = '';
    return out;
  }

  const theme = () => THEMES[(st.mode === 'daily' ? new Date(st.day).getDate() : Math.floor((st.level - 1) / 5)) % THEMES.length];

  // ---------- ほし・おだい・なかま ----------
  const bitsOf = (lv) => +save.stars[lv - 1] || 0, bitN = (b) => (b & 1) + (b >> 1 & 1) + (b >> 2 & 1);
  const starSum = () => [...save.stars].reduce((a, c) => a + bitN(+c || 0), 0);
  function setBits(lv, b) { const a = save.stars.padEnd(lv, '0').split(''); a[lv - 1] = String((+a[lv - 1] || 0) | b); save.stars = a.join(''); }
  function fillMs() {
    while (save.ms.length < 3) {
      const open = Object.keys(MS).filter((k) => !save.ms.some((m) => m.k === k) && (k !== 'item' && k !== 'boss' || save.level > 5) && k !== save.msLast);
      const k = open[Math.floor(Math.random() * open.length)]; save.ms.push({ k, n: Math.round(MS[k][1] * (1 + Math.min(save.msDone, 40) * 0.06)), p: 0 });
    }
  }
  const msPay = () => 80 + Math.min(save.msDone, 40) * 8;
  function countMs(t) {
    const done = [];
    for (const m of save.ms) { m.p = Math.min(m.n, m.p + (t[m.k] || 0)); if (m.p >= m.n) done.push(m); }
    let pay = 0;
    for (const m of done) { pay += msPay(); save.msDone++; save.msLast = m.k; save.ms.splice(save.ms.indexOf(m), 1); }
    fillMs();
    return { done, pay };
  }

  // ---------- カメラ（奥ゆき） ----------
  const cv = $('board'); let ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, F = 0, HOR = 0, CH = 9, camY = 0;
  const CD = 9;                     // カメラから群れまでのきょり
  const SZ = 1.15, SH = 0.6;        // 階段の1段の奥ゆきと高さ
  function layout() {
    const r = $('stage').getBoundingClientRect();
    // 細かさは2倍まで（それ以上は見分けがつかず、発熱のもとになる）
    dpr = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height;
    drawnAt = 0; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    F = Math.min(W * 0.98, H * 0.72); HOR = H * 0.13;
    CH = (H * 0.68 - HOR) * CD / F;
  }
  const cz = () => (st.phase === 'climb' ? st.len + 1.4 + st.climb * SZ : st.phase === 'fly' ? st.z + (st.far || 0) : st.phase === 'tug' ? st.z - st.rope * 2.5 : st.z);   // 群れの位置
  const cy = () => (st.phase === 'climb' ? Math.min(st.climb, st.goal) * SH : st.phase === 'fly' ? st.y * 0.75 : st.y * 0.35);
  const sc = (z) => F / (z - cz() + CD);
  const PX = (x, s) => W / 2 + (x - st.x * 0.25) * s;
  const PY = (y, s) => HOR + (CH + camY - y) * s;

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'up') for (let i = 0; i < 5; i++) tone(900 + i * 160, 1500 + i * 160, 0.07, i * 0.045, 'triangle', 0.12);
    else if (kind === 'down') tone(420, 160, 0.28, 0, 'triangle', 0.18);
    else if (kind === 'clash') tone(260 + Math.random() * 160, 140, 0.05, 0, 'square', 0.04);
    else if (kind === 'hit') tone(1300, 700, 0.09, 0, 'triangle', 0.1);
    else if (kind === 'beat') [0, 0.08].forEach((a, i) => tone(700 + i * 260, 760 + i * 260, 0.14, a, 'triangle', 0.15));
    else if (kind === 'step') tone(440 * 1.0595 ** (n * 1.2), 450 * 1.0595 ** (n * 1.2), 0.12, 0, 'triangle', 0.14);
    else if (kind === 'buy') [0, 0.07, 0.14].forEach((a, i) => tone(700 * 1.26 ** i, 720 * 1.26 ** i, 0.12, a, 'triangle', 0.13));
    else if (kind === 'coin') tone(1500 + (n % 8) * 90, 1900 + (n % 8) * 90, 0.06, 0, 'triangle', 0.07);
    else if (kind === 'hop') tone(320, 1200, 0.32, 0, 'triangle', 0.17);
    else if (kind === 'warn') [0, 0.12].forEach((a) => tone(620, 600, 0.07, a, 'square', 0.05));
    else if (kind === 'slam') { tone(170, 50, 0.28, 0, 'triangle', 0.3); tone(90, 45, 0.2, 0, 'square', 0.08); }
    else if (kind === 'dash') tone(300, 1600, 0.4, 0, 'sawtooth', 0.06);
    else if (kind === 'item') [0, 0.06, 0.12, 0.18].forEach((a, i) => tone(660 * 1.19 ** (i * 2), 670 * 1.19 ** (i * 2), 0.1, a, 'triangle', 0.13));
    else if (kind === 'shoot') tone(1000, 500, 0.05, 0, 'triangle', 0.05);
    else if (kind === 'pull') tone(240 + Math.random() * 60, 380, 0.07, 0, 'triangle', 0.13);
    else if (kind === 'tap') tone(1100, 1500, 0.06, 0, 'triangle', 0.1);
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
    else if (kind === 'lose') [0, 0.15, 0.3].forEach((a, i) => tone(440 / 1.19 ** i, 430 / 1.19 ** i, 0.3, a, 'triangle', 0.14));
  }

  // ---------- 操作 ----------
  let tx = 0, drag = null, keyDir = 0;
  function go() {
    if (!st || st.status !== 'ready' || !sheet.hidden) return;
    st.status = 'play'; save.stats.runs++; $('ready').hidden = true; for (const k of newTips) save.seen[k] = 1; if (st.items.some((o) => kindKey(o) === 'job')) save.seen.job = 1; snd('tap'); persist();
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!sheet.hidden) return;
    drag = { id: e.pointerId, x: e.clientX }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* なくてもよい */ }
    if (st.status === 'ready') tx = st.x;
    if (st.phase === 'jump' || st.phase === 'tug') { E.tap(st); return; }
    go();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    tx += (e.clientX - drag.x) * CD / F * 1.35; drag.x = e.clientX;
    tx = Math.max(-E.HALF + 0.6, Math.min(E.HALF - 0.6, tx));
  });
  const dragEnd = () => { drag = null; };
  cv.addEventListener('pointerup', dragEnd); cv.addEventListener('pointercancel', dragEnd);
  addEventListener('keydown', (e) => {
    if (!sheet.hidden) return;
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && st && (st.phase === 'jump' || st.phase === 'tug')) { E.tap(st); e.preventDefault(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { keyDir = e.key === 'ArrowLeft' ? -1 : 1; go(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' && keyDir < 0 || e.key === 'ArrowRight' && keyDir > 0) keyDir = 0; });
  addEventListener('blur', () => { keyDir = 0; });

  // ---------- 毎フレーム ----------
  const parts = [], pops = [], shotsUI = [];
  let coinT = 0, coinN = 0, bigMsg = null;
  const big = (text, c, sub) => { bigMsg = { text, c, sub, life: 0, max: sub ? 2.4 : 1.3 }; };
  // ひろったたね1つは、先のコースほど多くなる
  const seedWorth = () => (st.mode === 'daily' ? 2 : 1 + Math.floor(Math.min(st.level, 100) / 10)), runCoins = () => st.coins * seedWorth();
  let last = performance.now(), acc = 0, clock = 0, clashT = 0, hitT = 0, shakeT = 0, endT = 0, dispN = 0;
  function feather(x, y, z, col, n, v) {
    for (let i = 0; i < n && parts.length < 260; i++) { const a = Math.random() * TAU, s = (v || 2) * (0.4 + Math.random()); parts.push({ x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * 3.5, vz: Math.sin(a) * s, a: Math.random() * TAU, life: 0, max: 0.6 + Math.random() * 0.5, c: col }); }
  }
  function confetti() { for (let i = 0; i < 90; i++) parts.push({ x: (Math.random() - 0.5) * 7, y: cy() + 4 + Math.random() * 4, z: cz() + Math.random() * 5 - 1, vx: Math.random() * 2 - 1, vy: 1 + Math.random() * 2, vz: 0, a: Math.random() * TAU, life: -Math.random() * 0.4, max: 2, c: ['#ff5d8f', '#ffe14d', '#5cc8ff', '#7be06a', '#b48cf2'][i % 5], slow: true }); }
  function events() {
    const col = SKINS[save.skin][1];
    for (const e of st.ev) {
      if (e.t === 'gate') { if (e.q) pops.push({ text: e.good ? 'あたり！' : 'はずれ…', c: e.good ? '#7a3fd0' : '#e0334d', life: -0.2, dy: -44 }); snd(e.good ? 'up' : 'down'); pops.push({ text: (e.d >= 0 ? '+' : '−') + Math.abs(e.d), c: e.good ? '#1d7fe0' : '#e0334d', life: 0 }); if (e.good) feather(st.x, 1, st.z, '#fff', 10, 3); else feather(st.x, 0.6, st.z, col, Math.min(20, -e.d), 3); }
      else if (e.t === 'clash') { feather(e.x + (Math.random() - 0.5) * 2, 0.5, e.z + 0.4, Math.random() < 0.5 ? '#4b3a78' : col, Math.min(3, e.k), 2.5); if (clock - clashT > 0.05) { snd('clash'); clashT = clock; } shakeT = 0.12; }
      else if (e.t === 'hit') { feather(e.x, 0.4, e.z, e.by === 'pond' ? '#bfeaff' : col, 3, 2); if (clock - hitT > 0.05) { snd('hit'); hitT = clock; } }
      else if (e.t === 'beat') { snd('beat'); }
      else if (e.t === 'boss') { snd('win'); save.stats.boss++; save.seen['B' + e.k] = 1; feather(0, 1.5, st.z + 3, '#fff', 50, 5); big(BOSS[e.k][0] + 'をたおした！', '#c25a00'); }
      else if (e.t === 'coin') { if (clock - coinT > 0.03) { snd('coin', ++coinN); coinT = clock; } if (parts.length < 200) parts.push({ x: e.x, y: 0.8 + (e.y || 0), z: e.z, vx: 0, vy: 4, vz: 3, a: 0, life: 0, max: 0.35, c: '#ffd447' }); $('coins').textContent = fmtN(save.coins + runCoins()); }
      else if (e.t === 'stray') { snd('up'); pops.push({ text: '+' + e.n, c: '#1d8f4a', life: 0 }); feather(e.x, 0.8, e.z, '#fff', e.cage ? 24 : 8, 3); }
      else if (e.t === 'item') { snd('item'); big({ star: 'にじの星！ 無敵', bub: 'シャボンで守る', mag: 'じしゃくで集める' }[e.k], { star: '#d0408a', bub: '#1d7fc0', mag: '#c0203e' }[e.k], { star: '何に当たっても減らない', bub: 'しかけに当たっても減らない', mag: 'はなれたたねも集まる' }[e.k]); chips(); }
      else if (e.t === 'job') { snd('item'); big(JOB[e.k][0] + 'に変身', '#7a3fd0', { big: 'カラスやボスに1.5倍強い', seed: '正面のカラスを、遠くから減らす', wing: '池・川・トゲの上も平気' }[e.k]); feather(st.x, 1, st.z, '#ffe88a', 20, 3); chips(); }
      else if (e.t === 'card') chips();
      else if (e.t === 'nest') { snd('item'); showCards(); }
      else if (e.t === 'revive') { snd('win'); big('たまごから生きかえった！', '#c25a00'); chips(); }
      else if (e.t === 'hop') { snd('hop'); if (e.big) big(e.ok > 0.85 ? 'ぴったり！' : e.ok > 0.5 ? 'いいジャンプ' : 'とんだ！', '#1d7fe0'); }
      else if (e.t === 'dash') { snd('dash'); big('ダッシュ！', '#d95a00'); }
      else if (e.t === 'warn') snd('warn');
      else if (e.t === 'slam') { snd('slam'); shakeT = 0.25; feather(e.x, 0.3, e.z, '#e8dcc0', 14, 4); }
      else if (e.t === 'blow') { snd('beat'); feather(e.x, 0.8, e.z, '#4b3a78', Math.min(40, 10 + e.n), 6); shakeT = 0.12; }
      else if (e.t === 'shoot') { if (clock - hitT > 0.05) { snd('shoot'); hitT = clock; } shotsUI.push({ x0: st.x + (Math.random() - 0.5) * 1.2, x1: e.x + (Math.random() - 0.5) * 1.2, z1: e.z, life: 0 }); }
      else if (e.t === 'pull') { snd('pull'); feather(0, 0.2, cz() + 0.5, '#e8dcc0', 2, 2); }
      else if (e.t === 'land') { snd('slam'); shakeT = 0.2; feather(0, 0.3, cz(), '#fff', 20, 4); }
      else if (e.t === 'jump') big('まん中でタップ！', '#1d7fe0');
      else if (e.t === 'tug') big('連打でひっぱれ！', '#d0408a');
      else if (e.t === 'fight' && e.boss) big(BOSS[e.boss][0], '#4b3a78');
      else if (e.t === 'step') snd('step', e.n);
      else if (e.t === 'clear') { snd('win'); confetti(); endT = 1.5; }
      else if (e.t === 'lose') { snd('lose'); endT = 0.9; }
    }
    st.ev.length = 0;
    save.stats.max = Math.max(save.stats.max, st.max);
  }
  function update(dt) {
    clock += dt;
    if (st.status === 'play') {
      if (keyDir) tx = Math.max(-E.HALF + 0.6, Math.min(E.HALF - 0.6, tx + keyDir * dt * 8));
      acc = Math.min(acc + dt, 0.1);
      while (acc >= 1 / 60) { acc -= 1 / 60; E.step(st, 1 / 60, tx); }
      events();
      $('bar').style.width = Math.min(100, st.z / st.len * 100) + '%'; chips();
    } else if (endT > 0) { endT -= dt; if (endT <= 0) finish(); }
    camY += (cy() - camY) * Math.min(1, dt * 7);
    dispN += (st.count - dispN) * Math.min(1, dt * 18); if (Math.abs(st.count - dispN) < 0.6) dispN = st.count;
    shakeT = Math.max(0, shakeT - dt);
    if (bigMsg) { bigMsg.life += dt; if (bigMsg.life > bigMsg.max) bigMsg = null; }
    for (let i = shotsUI.length - 1; i >= 0; i--) { shotsUI[i].life += dt * 5; if (shotsUI[i].life > 1) shotsUI.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life += dt; if (p.life < 0) continue; p.vy -= (p.slow ? 2.4 : 9) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += dt * 5; if (p.life > p.max) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > 1) pops.splice(i, 1); }
  }

  // ---------- 描く ----------
  const quad = (x1, x2, s1, x3, x4, s2, y, c) => { ctx.beginPath(); ctx.moveTo(PX(x1, s1), PY(y, s1)); ctx.lineTo(PX(x2, s1), PY(y, s1)); ctx.lineTo(PX(x4, s2), PY(y, s2)); ctx.lineTo(PX(x3, s2), PY(y, s2)); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
  function band(x1, x2, za, zb, y, c) { const n = cz() - CD + 2.2; za = Math.max(n, za); if (zb <= za) return; quad(x1, x2, sc(za), x1, x2, sc(zb), y, c); }
  function text(t, x, y, size, fill, line, lw) {
    ctx.font = `800 ${Math.round(size)}px "M PLUS Rounded 1c",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw || size * 0.22; ctx.strokeText(t, x, y); } ctx.fillStyle = fill; ctx.fillText(t, x, y);
  }
  function bubble(t, x, y, c, k, up) {
    if (k && k < 1) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); bubble(t, 0, 0, c); ctx.restore(); return; }
    ctx.font = '800 22px "M PLUS Rounded 1c",sans-serif'; const w = Math.max(46, ctx.measureText(t).width + 24);
    const d = up ? -1 : 1; ctx.beginPath(); ctx.moveTo(x - 7, y + 14 * d); ctx.lineTo(x + 7, y + 14 * d); ctx.lineTo(x, y + 24 * d); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    rr(ctx, x - w / 2, y - 16, w, 32, 16); ctx.fill(); text(t, x, y + 1.5, 22, '#fff');
  }
  function stand(img, x, y, z, w, flip) {     // 立っている絵（下のまん中が (x,y,z)、w は横はば）
    const s = sc(z), pw = w * s, ph = pw * img.height / img.width, sx = PX(x, s), sy = PY(y, s);
    if (sx < -pw || sx > W + pw || sy - ph > H || sy < -10) return;
    if (flip) { ctx.save(); ctx.translate(sx, 0); ctx.scale(-1, 1); ctx.drawImage(img, -pw / 2, sy - ph, pw, ph); ctx.restore(); } else ctx.drawImage(img, sx - pw / 2, sy - ph * 0.95, pw, ph);
  }
  const shadow = (x, y, z, r) => { const s = sc(z); oval(ctx, PX(x, s), PY(y, s), r * s, r * s * 0.42, 'rgba(40,30,20,.2)'); };

  function drawGate(o) {
    if (o.z < cz() - 3) return;
    for (const p of o.ps) {
      const s = sc(o.z), x = E.panelX(p, st.t), good = p.op === '+' || p.op === 'x', odd = p.op === '?' || p.op === 'job', hot = p.hot != null && st.t - p.hot < 0.1;
      let al = 1; if (o.done) al = p.used != null ? Math.max(0, 1 - (st.t - p.used) * 5) : 0.35;
      if (al <= 0) continue;
      const x1 = PX(x - p.w / 2 + 0.06, s), x2 = PX(x + p.w / 2 - 0.06, s), y1 = PY(2.5, s), y2 = PY(0, s);
      ctx.globalAlpha = al;
      ctx.fillStyle = odd ? 'rgba(150,84,230,.66)' : good ? 'rgba(48,146,255,.62)' : 'rgba(240,62,92,.62)'; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.fillStyle = odd ? '#6a34b8' : good ? '#1667cc' : '#b81f3e'; ctx.fillRect(x1, y1, x2 - x1, s * 0.16);
      ctx.fillStyle = '#fff'; for (const xx of [x1, x2]) { rr(ctx, xx - s * 0.08, y1 - s * 0.12, s * 0.16, y2 - y1 + s * 0.16, s * 0.08); ctx.fill(); }
      const sign = (q) => ({ '+': '+', '-': '−', x: '×', '/': '÷' }[q[0]] + q[1]), mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + s * 0.08, wide = Math.min(1, p.w / 3.4);
      if (p.op === 'job') { ctx.drawImage(chickSp(save.skin, true, 0, p.v), mx - s * 0.65, y1 + s * 0.12, s * 1.3, s * 1.3); text(JOB[p.v][0], mx, y1 + s * 1.62, s * 0.58, '#fff', '#4d2390'); text(JOB[p.v][2], mx, y2 - s * 0.32, s * 0.48, '#ffe14d', '#4d2390'); }
      else if (p.op === '?') { text('？', mx, my, Math.min(s * 1.4, 80), '#ffe14d', '#4d2390'); if (st.lead === 'owl') text(sign(p.h), mx, y1 - s * 0.45, s * 0.6, '#fff', '#4d2390'); }
      else text(sign([p.op, p.v]), mx, my + (p.grow ? -s * 0.12 : 0), Math.min(s * 1.15, 70) * (hot ? 1.18 : 1) * (wide < 1 ? 0.85 : 1), hot ? '#ffe14d' : '#fff', good ? '#1257ad' : '#9c1631');
      if (p.grow) { text('そだつ', mx, y2 - s * 0.32, s * 0.46, '#fff', good ? '#1257ad' : '#9c1631'); if (hot && Math.random() < 0.5) shotsUI.push({ x0: st.x + (Math.random() - 0.5), x1: x + (Math.random() - 0.5) * 2, z1: o.z, y1: 1.3, life: 0 }); }
      ctx.globalAlpha = 1;
    }
  }
  function drawEnemy(o) {
    if (o.n <= 0) return;
    const f = Math.floor(clock * 8) % 2 ? 1 : -1, oz = E.zOf(o, st.t), ox = E.foeX(o, st.t);
    if (o.boss) {
      // ボスは、攻撃のときにねらった場所へとびかかる
      const a = st.foe === o && st.atk, goal = a && a.t < 0.12 ? a.zones[Math.floor(clock * 3) % a.zones.length][0] : 0;
      bossX += (goal - bossX) * 0.3;
      const jump = a ? (a.t > 0 ? Math.sin(Math.min(1, a.t / a.T) * Math.PI) * 1.6 : 0) : Math.abs(Math.sin(clock * 3)) * 0.12, lz = oz - (a && a.t < 0.12 ? 1.6 : 0);
      shadow(bossX, 0, lz, 1.7); stand(bossSp(o.boss, f), bossX, jump, lz, 4.6);
      const s = sc(oz), w = Math.min(W * 0.62, 260), y = Math.max(20, PY(5.1, s) - 14);
      if (s > F / 26) { rr(ctx, W / 2 - w / 2 - 4, y - 13, w + 8, 26, 13); ctx.fillStyle = '#33264fdd'; ctx.fill(); if (o.n / o.n0 > 0.03) { rr(ctx, W / 2 - w / 2, y - 9, w * o.n / o.n0, 18, 9); ctx.fillStyle = o.n < o.n0 * 0.4 ? '#ff5d5d' : '#ffb52e'; ctx.fill(); } text(String(o.n), W / 2, y + 1, 16, '#fff', '#33264f', 4); }
      return;
    }
    const n = Math.min(90, o.n), all = [], c = Math.min(0.3, 1.9 / Math.sqrt(n));
    for (let i = 0; i < n; i++) { const r = c * Math.sqrt(i), a = i * 2.39996; all.push([ox + Math.cos(a) * r * (o.wide ? 1.35 : 0.95), oz + Math.sin(a) * r, i]); }
    if (st.foe === o) for (const q of all) q[1] -= 0.35;
    if (o.cage) { // とりかご：カラスの見張りの後ろに、つかまった仲間
      const s = sc(oz + 1.3), x1 = PX(ox - 1.1, s), x2 = PX(ox + 1.1, s), y1 = PY(2, s), y2 = PY(0, s);
      for (let i = 0; i < 5; i++) stand(chickSp(save.skin, true, 0), ox - 0.7 + i * 0.35, Math.abs(Math.sin(clock * 6 + i)) * 0.2 + 0.1, oz + 1.4, 0.95);
      ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = s * 0.09; for (let i = 0; i <= 6; i++) { const x = x1 + (x2 - x1) * i / 6; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke(); }
      ctx.lineWidth = s * 0.16; for (const y of [y1, y2]) { ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); }
      text('+' + o.get, (x1 + x2) / 2, y1 - s * 0.4, s * 0.75, '#fff', '#1d8f4a');
    }
    all.sort((a, b) => b[1] - a[1]);
    for (const [x, z, i] of all) { if (z < cz() - 4) continue; stand(crowSp((Math.floor(clock * (o.t0 != null ? 14 : 8) + i) % 2) ? 1 : -1), x, Math.abs(Math.sin(clock * (o.t0 != null ? 15 : 9) + i)) * 0.09, z, 0.86); }
    if (st.thumb) return;
    const s = sc(oz); bubble(String(o.n), PX(ox, s), PY(o.cage ? 1.0 : 1.7, s) - 12, '#4b3a78', Math.max(0.5, Math.min(1, s / (F / CD) * 1.7)));
    if (o.t0 != null) text('！', PX(ox, s), PY(2.5, s) - 24, Math.max(18, s * 0.8), '#ffe14d', '#b81f3e');
  }
  let bossX = 0;
  // 道にはりついたもの（ほかの絵より先に描く）
  function drawFlat(o) {
    const w = o.w / 2, H4 = E.HALF, z0 = cz() - CD + 3;
    if (o.t === 'pond') return drawTrap(o);
    if (o.t === 'pad') { const p = o.used != null ? 0.1 : 0.22; band(o.x - w, o.x + w, o.z - 1.1, o.z + 1.1, 0, '#8f1430'); band(o.x - w, o.x + w, o.z - 1.1, o.z + 1.1, p, '#ff5d7a'); for (let i = 0; i < 2; i++) chevron(o.x, o.z - 0.75 + i * 0.8, w * 0.6, p, '#fff'); }
    else if (o.t === 'dash') { band(o.x - w, o.x + w, o.z, o.z + o.len, 0, '#e07800'); band(o.x - w + 0.1, o.x + w - 0.1, o.z + 0.1, o.z + o.len - 0.1, 0, '#ffb52e'); for (let i = 0; i < 3; i++) chevron(o.x, o.z + ((i * 0.8 + clock * 2) % 2.4) * 0.8, w * 0.62, 0, '#fff'); }
    else if (o.t === 'spike') for (let i = 0; i < 3; i++) { const cw = H4 * 2 / 3, x = -H4 + i * cw, soon = E.spikeHit(st, o, i); band(x + 0.08, x + cw - 0.08, o.z, o.z + o.len, 0, soon ? '#e8546a' : '#a9a5b5'); band(x + 0.2, x + cw - 0.2, o.z + 0.15, o.z + o.len - 0.15, 0, soon ? '#c13a50' : '#8b8799'); }
    else if (o.t === 'wind') { ctx.globalAlpha = 0.35; band(-H4, H4, o.z, o.z + o.len, 0, '#d7f2ff'); ctx.globalAlpha = 0.9; for (let i = 0; i < 14; i++) { const z = o.z + (i + 0.5) * o.len / 14, x = ((i * 2.7 + clock * 7 * o.dir) % 8 + 8) % 8 - 4; if (z > z0) band(Math.max(-H4, x - 0.7), Math.min(H4, x + 0.7), z, z + 0.09, 0.2, '#fff'); } ctx.globalAlpha = 1; }
    else if (o.t === 'fork') { for (const s of [-1, 1]) band(s < 0 ? -H4 : 0.15, s < 0 ? -0.15 : H4, o.z, o.z + o.len, 0, s === o.risk ? 'rgba(230,60,80,.16)' : 'rgba(60,150,230,.16)'); }
    else if (o.t === 'paw' && o.lx != null && !o.hit) { const k = Math.min(1, (st.t - o.lt) / 0.8), s = sc(o.z); oval(ctx, PX(o.lx, s), PY(0, s), w * s, w * s * 0.55, `rgba(200,20,50,${0.25 + k * 0.35})`); }
    else if (o.boss && st.foe === o && st.atk && st.atk.t > -0.2) { const a = st.atk, k = 1 - Math.max(0, a.t) / a.T; for (const [x, zw] of a.zones) { ctx.globalAlpha = a.t <= 0 ? 0.75 : 0.28 + 0.3 * Math.abs(Math.sin(k * 14)); band(x - zw / 2 + 0.06, x + zw / 2 - 0.06, st.z - 3.6, st.z + 2.6, 0, '#e3203f'); ctx.globalAlpha = 0.5; band(x - zw / 2 * k, x + zw / 2 * k, st.z - 3.6, st.z + 2.6, 0, '#ff8a5c'); ctx.globalAlpha = 1; } }
  }
  function chevron(x, z, w, y, c) {
    if (z < cz() - CD + 3) return; const a = sc(z), b = sc(z + 0.5), d = sc(z + 0.25), e = sc(z + 0.75);
    ctx.beginPath(); ctx.moveTo(PX(x - w, a), PY(y, a)); ctx.lineTo(PX(x, b), PY(y, b)); ctx.lineTo(PX(x + w, a), PY(y, a)); ctx.lineTo(PX(x + w, d), PY(y, d)); ctx.lineTo(PX(x, e), PY(y, e)); ctx.lineTo(PX(x - w, d), PY(y, d)); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  }
  function drawLog(o) {
    const z = E.zOf(o, st.t), s = sc(z), x1 = PX(o.x - o.w / 2, s), x2 = PX(o.x + o.w / 2, s), y1 = PY(1, s), y2 = PY(0, s), h = y2 - y1;
    ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.fillRect(x1, y2 - h * 0.1, x2 - x1, h * 0.22);
    rr(ctx, x1, y1, x2 - x1, h, h * 0.4); ctx.fillStyle = '#6b3f1c'; ctx.fill(); rr(ctx, x1 + h * 0.06, y1 + h * 0.07, x2 - x1 - h * 0.12, h * 0.84, h * 0.36); ctx.fillStyle = '#b0713a'; ctx.fill();
    ctx.fillStyle = '#8a5226'; for (let i = 0; i < 5; i++) { const u = ((i / 5 + clock * 1.6) % 1); ctx.fillRect(x1 + (x2 - x1) * (0.08 + ((i * 0.37) % 0.6)), y1 + h * (0.08 + u * 0.8), (x2 - x1) * 0.26, h * 0.06); }
    for (const x of [x1, x2]) { oval(ctx, x, (y1 + y2) / 2, h * 0.24, h * 0.5, '#6b3f1c'); oval(ctx, x, (y1 + y2) / 2, h * 0.17, h * 0.4, '#e9b981'); oval(ctx, x, (y1 + y2) / 2, h * 0.07, h * 0.18, '#b0713a'); }
  }
  function drawHammer(o) {
    const s = sc(o.z), x = E.ballX(o, st.t), py = PY(5.2, s), hx = PX(x, s), hy = PY(0.95 + x * x * 0.05, s), w = s * 1.9, h = s * 1.25;
    shadow(x, 0, o.z, 1);
    ctx.fillStyle = '#7a5230'; for (const q of [-4.25, 4.25]) ctx.fillRect(PX(q, s) - s * 0.12, py, s * 0.24, PY(0, s) - py); ctx.fillRect(PX(-4.4, s), py - s * 0.14, s * 8.8, s * 0.28);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5c3a20'; ctx.lineWidth = s * 0.22; ctx.beginPath(); ctx.moveTo(PX(0, s), py); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(hy - py, hx - PX(0, s)) - Math.PI / 2);
    rr(ctx, -w / 2, -h / 2, w, h, h * 0.2); ctx.fillStyle = '#7d3f16'; ctx.fill(); rr(ctx, -w / 2 + s * 0.08, -h / 2 + s * 0.08, w - s * 0.16, h - s * 0.2, h * 0.16); ctx.fillStyle = '#d98a3f'; ctx.fill();
    ctx.fillStyle = '#ffd447'; for (const q of [-1, 1]) ctx.fillRect(q * w * 0.32 - s * 0.09, -h / 2 + s * 0.02, s * 0.18, h - s * 0.04); ctx.restore();
  }
  function drawSpike(o) {
    const s = sc(o.z + o.len / 2), cw = E.HALF * 2 / 3;
    for (let i = 0; i < 3; i++) { const up = E.spikeUp(o, i, st.t); if (up < 0.05) continue;
      for (let j = 0; j < 4; j++) { const x = -E.HALF + (i + (j + 0.5) / 4) * cw, a = PX(x - 0.24, s), b = PX(x + 0.24, s), y = PY(0, s), t = PY(up * 1.05, s); tri(ctx, [a, y, b, y, (a + b) / 2, t], '#5c5870'); tri(ctx, [a + (b - a) * 0.12, y, (a + b) / 2, y, (a + b) / 2, t], '#e9e7f2'); } }
  }
  function drawFork(o) {
    // まん中のさくと、入口のかんばん
    ctx.strokeStyle = '#fff'; ctx.lineCap = 'butt';
    for (let q = o.z + o.len; q >= o.z; q -= 1.5) { if (q < cz() - 5) break; const s = sc(q), n = sc(Math.max(o.z, q - 1.5)); ctx.lineWidth = s * 0.1; for (const y of [0.35, 0.75]) { ctx.beginPath(); ctx.moveTo(PX(0, s), PY(y, s)); ctx.lineTo(PX(0, n), PY(y, n)); ctx.stroke(); } rr(ctx, PX(0, s) - s * 0.1, PY(1, s), s * 0.2, s, s * 0.08); ctx.fillStyle = '#ffe9c0'; ctx.fill(); }
    if (o.z < cz() - 3) return;
    const s = sc(o.z);
    for (const q of [-1, 1]) { const risk = q === o.risk, x = PX(q * 2.1, s), w = s * 3.3, h = s * 0.95, y = PY(3.3, s); rr(ctx, x - w / 2, y, w, h, h * 0.25); ctx.fillStyle = risk ? '#d8304c' : '#2b86d9'; ctx.fill(); text(risk ? 'きけん' : 'あんしん', x, y + h * 0.55, h * 0.64, '#fff'); }
  }
  function drawCannon(o) {
    const s = sc(o.z), x = PX(o.x, s), y = PY(0, s);
    if (!o.got) { shadow(o.x, 0, o.z, 0.9); stand(crowSp(1), o.x + 0.75, 0, o.z + 0.3, 1.3); rr(ctx, x - s * 0.55, y - s * 1.25, s * 1.1, s * 1.1, s * 0.3); ctx.fillStyle = '#3f3a55'; ctx.fill(); oval(ctx, x, y - s * 0.95, s * 0.5, s * 0.42, '#5d567c'); oval(ctx, x, y - s * 0.95, s * 0.34, s * 0.28, '#1d1a2a'); for (const q of [-1, 1]) { oval(ctx, x + q * s * 0.55, y - s * 0.25, s * 0.2, s * 0.32, '#8a5226'); oval(ctx, x + q * s * 0.55, y - s * 0.25, s * 0.08, s * 0.12, '#ffd447'); } }
    if (!o.done) for (const q of E.shots(o, st.t)) if (q.z > cz() - 6) { const n = sc(q.z); oval(ctx, PX(q.x, n), PY(0, n), n * 0.62, n * 0.3, 'rgba(190,20,40,.3)'); stand(thing('acorn'), q.x, 0.15 + Math.abs(Math.sin(q.z)) * 0.25, q.z, 1.25); }
  }
  function drawPaw(o) {
    if (o.lx == null) return;
    const u = o.hit ? (st.t - o.hit) : -(Math.max(0, o.z - 0.2 - st.z) / E.SPEED), y = u < 0 ? Math.min(9, -u * 22) : u > 0.45 ? (u - 0.45) * 14 : 0;
    if (y < 9) stand(thing('paw'), o.lx, y, o.z, o.w * 1.15);
  }
  function drawTrap(o) {
    if (o.t === 'pond') {
      band(o.x - o.w / 2, o.x + o.w / 2, o.z, o.z + o.len, 0, '#2f8fc4'); band(o.x - o.w / 2 + 0.12, o.x + o.w / 2 - 0.12, o.z + 0.12, o.z + o.len - 0.3, 0, '#5cc3ee');
      if (o.z + o.len > cz() - 5) { ctx.globalAlpha = 0.7; for (let i = 0; i < 3; i++) { const z = o.z + 0.8 + i * 1.2 + Math.sin(clock * 2 + i) * 0.15, x = o.x + (i - 1) * o.w * 0.22; if (z > cz() - CD + 3) band(x - o.w * 0.12, x + o.w * 0.12, z, z + 0.12, 0, '#fff'); } ctx.globalAlpha = 1; }
      return;
    }
    if (o.z < cz() - 5) return;
    if (o.t === 'hammer') return drawHammer(o); if (o.t === 'spike') return drawSpike(o); if (o.t === 'paw') return drawPaw(o);
    if (o.t === 'coin') { if (!o.got) { const y = 0.25 + (o.y || 0) + Math.sin(clock * 4 + o.z) * 0.08; if (!o.y) shadow(o.x, 0, o.z, 0.25); stand(thing('coin'), o.x, y, o.z, 0.85); } return; }
    if (o.t === 'item') { if (!o.got) { shadow(o.x, 0, o.z, 0.5); stand(thing(o.k), o.x, 0.45 + Math.sin(clock * 4) * 0.15, o.z, 1.7); } return; }
    if (o.t === 'stray') { if (!o.got) { const n = Math.min(9, o.n); for (let i = n - 1; i >= 0; i--) stand(chickSp(save.skin, true, 0), o.x + Math.cos(i * 2.4) * 0.3 * Math.sqrt(i), Math.abs(Math.sin(clock * 7 + i)) * 0.22, o.z + Math.sin(i * 2.4) * 0.3 * Math.sqrt(i), 0.9); const s = sc(o.z); text('+' + o.n, PX(o.x, s), PY(1.75, s), s * 0.72, '#fff', '#1d8f4a'); } return; }
    if (o.t === 'nest') { const s = sc(o.z); ctx.globalAlpha = o.done ? 0 : 1; for (const q of [-1, 1]) { ctx.fillStyle = '#8a5a2c'; ctx.fillRect(PX(q * 4.1, s) - s * 0.12, PY(3.4, s), s * 0.24, 3.4 * s); } rr(ctx, PX(-4.3, s), PY(4.2, s), 8.6 * s, s * 0.95, s * 0.3); ctx.fillStyle = '#8a5a2c'; ctx.fill(); text('たまごの巣', PX(0, s), PY(3.72, s), s * 0.6, '#fff'); stand(thing('nest'), 0, 0, o.z, 2.6); ctx.globalAlpha = 1; return; }
    if (o.t === 'wind') { stand(thing('cloud'), -o.dir * 4.9, 1.2 + Math.sin(clock * 3) * 0.15, o.z + 3, 3); stand(thing('cloud'), -o.dir * 4.9, 1.2 + Math.sin(clock * 3 + 1) * 0.15, o.z + 11, 3); return; }
    if (o.t === 'ball') {
      const x = E.ballX(o, st.t), s = sc(o.z); band(-E.HALF, E.HALF, o.z - 0.1, o.z + 0.1, 0.01, 'rgba(90,60,30,.35)'); shadow(x, 0, o.z, 0.9);
      const sx = PX(x, s), sy = PY(o.r, s), R = o.r * s;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(x / o.r); oval(ctx, 0, 0, R, R, '#6b3f1c'); oval(ctx, 0, 0, R * 0.9, R * 0.9, '#a8662e');
      ctx.strokeStyle = '#6b3f1c'; ctx.lineWidth = R * 0.09; for (const a of [0, 1, 2]) { ctx.beginPath(); ctx.ellipse(0, 0, R * 0.9, R * 0.32, a * Math.PI / 3, 0, TAU); ctx.stroke(); }
      ctx.restore(); oval(ctx, sx - R * 0.35, sy - R * 0.4, R * 0.2, R * 0.12, 'rgba(255,255,255,.5)', -0.6);
      return;
    }
    // 風車（まわる棒）
    const a = st.t * o.sp + o.ph; shadow(o.x, 0, o.z, 0.7);
    const y = 0.45, tip = (d) => { const z = o.z + Math.sin(a) * d, s = sc(z); return [PX(o.x + Math.cos(a) * d, s), PY(y, s), s]; };
    const p = tip(-o.arm), q = tip(o.arm), s0 = sc(o.z);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p[0], p[1] + s0 * 0.35); ctx.lineTo(q[0], q[1] + s0 * 0.35); ctx.strokeStyle = 'rgba(40,30,20,.2)'; ctx.lineWidth = s0 * 0.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.strokeStyle = '#a81f3e'; ctx.lineWidth = s0 * 0.42; ctx.stroke(); ctx.strokeStyle = '#ff5d7a'; ctx.lineWidth = s0 * 0.3; ctx.stroke();
    ctx.setLineDash([s0 * 0.35, s0 * 0.5]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]);
    oval(ctx, PX(o.x, s0), PY(y + 0.1, s0), s0 * 0.36, s0 * 0.36, '#a81f3e'); oval(ctx, PX(o.x, s0), PY(y + 0.16, s0), s0 * 0.26, s0 * 0.26, '#ffe14d');
  }
  function drawStairs() {
    const z0 = st.len + 1.4;
    for (let i = E.STEPS; i >= 1; i--) {
      const za = z0 + (i - 1) * SZ + 0.55, top = i * SH; if (za < cz() - 4) continue;
      const hue = (i * 24 + 330) % 360, s = sc(za), s2 = sc(za + SZ);
      quad(-2.9, 2.9, s, -2.9, 2.9, s2, top, `hsl(${hue} 85% 78%)`);
      ctx.fillStyle = `hsl(${hue} 70% 60%)`; ctx.fillRect(PX(-2.9, s), PY(top, s), 5.8 * s, SH * s + 1);
      text('×' + (1 + i * 0.2).toFixed(1), PX(2.25, s), PY(top - SH / 2, s), SH * s * 0.68, '#fff', `hsl(${hue} 70% 38%)`);
      for (const k of st.left) if (k.s === i) stand(chickSp(save.skin, true, 0, st.job), k.x, top + Math.abs(Math.sin(clock * 7 + k.x * 5)) * 0.15, za + 0.5, 0.93);
      if (st.phase === 'climb' && Math.floor(Math.min(st.climb, st.goal) + 0.5) === i) drawKids(top);
    }
    if (st.phase === 'climb' && st.climb < 0.5) drawKids(0);
  }
  let leadX = 0;
  function drawKids(base) {
    const ks = st.kids.slice().sort((a, b) => b.z - a.z), front = st.status === 'ready' || st.status === 'clear', z = cz();
    const size = st.job === 'big' ? 1.16 : 1, R0 = E.radius(st.count);
    const air = st.phase === 'climb' ? 0 : st.y;
    for (const k of ks) shadow(k.x, base - air, z + k.z, 0.26);
    if (st.star > 0) { const s = sc(z); for (let i = 0; i < 4; i++) oval(ctx, PX(st.x, s), PY(0, s), (R0 + 0.9 - i * 0.2) * s, (R0 + 0.9 - i * 0.2) * s * 0.62, `hsla(${(clock * 260 + i * 60) % 360},95%,68%,.45)`); }
    if (st.lead) { const s = st.side ? st.side * -1 : 1, x = Math.max(-3.7, Math.min(3.7, st.x + s * (R0 + 0.55))); leadX += (x - leadX) * 0.2; const m = st.status === 'play'; shadow(leadX, base - air, z - 0.5, 0.35); stand(friendSp(st.lead, front, m ? (Math.floor(clock * 10) % 2 ? 1 : -1) : 0), leadX, base + (m ? Math.abs(Math.sin(clock * 13)) * 0.15 : 0), z - 0.5, 1.45); }
    for (const k of ks) {
      const moving = st.status === 'play', f = moving ? (Math.floor(clock * 11 + k.i * 0.7) % 2 ? 1 : -1) : 0;
      const hop = moving ? Math.abs(Math.sin(clock * 15 + k.i * 1.7)) * 0.13 : front ? Math.abs(Math.sin(clock * (st.status === 'clear' ? 9 : 4) + k.i)) * (st.status === 'clear' ? 0.35 : 0.08) : 0;
      const grow = k.born != null ? Math.min(1, 0.3 + (st.t - k.born) * 4) : 1;
      stand(chickSp(save.skin, front, f, st.job), k.x, base + hop, z + k.z, 0.98 * grow * size);
    }
    if (st.bub > 0 && (st.bub > 1.5 || Math.floor(clock * 8) % 2)) { const s = sc(z), rx = (R0 + 0.7) * s, y = PY(base + 0.5, s); oval(ctx, PX(st.x, s), y, rx, rx * 0.78, 'rgba(150,215,255,.3)'); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(PX(st.x, s), y, rx, rx * 0.78, 0, 0, TAU); ctx.stroke(); oval(ctx, PX(st.x, s) - rx * 0.45, y - rx * 0.4, rx * 0.16, rx * 0.07, 'rgba(255,255,255,.8)', -0.5); }
  }
  // 1つのしかけを、描く順番の列に入れる
  function put(o, z, list) {
    const oz = E.zOf(o, st.t);
    if (oz > z + 62 || oz + (o.len || 0) < z - CD + 2) return;
    drawFlat(o);
    if (o.t === 'pond' || o.t === 'dash' || o.t === 'pad') return;
    list.push({ z: o.t === 'spike' ? oz + 0.7 : oz, d: () => ({ gate: drawGate, enemy: drawEnemy, log: drawLog, cannon: drawCannon, fork: drawFork }[o.t] || drawTrap)(o) });
  }
  // 大ジャンプの着地する道
  function drawRunway() {
    const z0 = st.len;
    for (let i = 3; i >= 0; i--) { const a = z0 + 1 + i * 10; band(-E.HALF, E.HALF, a, a + 10, 0, `hsl(${200 + i * 45} 80% ${i % 2 ? 80 : 74}%)`); for (let j = 1; j <= 2; j++) { const s = sc(a + j * 5 - 0.6); if (s > 0 && s < F / 3) text('×' + (1 + i + j * 0.5).toFixed(1), PX(0, s), PY(0, s) - s * 0.2, s * 0.95, '#fff', `hsl(${200 + i * 45} 60% 42%)`); } }
    band(-3, 3, z0 - 1.2, z0 + 1, 0, '#8f1430'); band(-3, 3, z0 - 1.2, z0 + 1, 0.3, '#ff5d7a'); for (let i = 0; i < 2; i++) chevron(0, z0 - 1 + i * 0.8, 1.4, 0.3, '#fff');
  }
  // つなひき：まん中のどろの池に、カラスを引きこむ
  function drawTug(far) {
    const z0 = st.len, pull = st.phase === 'tug' ? st.rope * 2.5 : 0, a = z0 + 0.8 - pull, b = z0 + 9 - pull;
    if (far) {
      band(-E.HALF, E.HALF, z0 + 3.6, z0 + 6.4, 0, '#6b4a2a'); band(-E.HALF + 0.3, E.HALF - 0.3, z0 + 3.9, z0 + 6.1, 0, '#8d6438');
      for (let i = 14; i >= 0; i--) stand(crowSp((Math.floor(clock * 8 + i) % 2) ? 1 : -1), ((i * 7) % 5 - 2) * 0.55, Math.abs(Math.sin(clock * 9 + i)) * 0.1, b + (i % 3) * 0.7, 1.1);
      return;
    }
    const p = sc(Math.max(cz() - 1, a)), q = sc(b), x = Math.sin(clock * 30) * 0.02;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = p * 0.2; ctx.beginPath(); ctx.moveTo(PX(x, p), PY(0.55, p)); ctx.lineTo(PX(0, q), PY(0.6, q)); ctx.stroke(); ctx.strokeStyle = '#e8c07a'; ctx.lineWidth = p * 0.12; ctx.stroke();
    const m = sc(z0 + 5 - pull); tri(ctx, [PX(0, m), PY(0.6, m), PX(0, m), PY(1.8, m), PX(1.1, m), PY(1.2, m)], '#e8386f');
  }
  function drawEnding() {
    if (st.status !== 'play') return;
    const w = Math.min(W * 0.8, 320), x = W / 2 - w / 2, y = H * 0.3;
    if (st.phase === 'jump') {
      const g = ctx.createLinearGradient(x, 0, x + w, 0); for (const [p, c] of [[0, '#ff5d5d'], [0.3, '#ffd447'], [0.45, '#4fd07a'], [0.55, '#4fd07a'], [0.7, '#ffd447'], [1, '#ff5d5d']]) g.addColorStop(p, c);
      rr(ctx, x - 6, y - 21, w + 12, 42, 21); ctx.fillStyle = '#2b2147dd'; ctx.fill(); rr(ctx, x, y - 15, w, 30, 15); ctx.fillStyle = g; ctx.fill();
      const q = W / 2 + E.meter(st) * (w / 2 - 12); rr(ctx, q - 6, y - 27, 12, 54, 6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#2b2147'; ctx.lineWidth = 3; ctx.stroke();
    } else if (st.phase === 'fly') text('×' + (1 + (st.far || 0) / 10).toFixed(1), W / 2, H * 0.24, 54, '#fff', '#1d5fc0', 12);
    else if (st.phase === 'tug') {
      rr(ctx, x - 6, y - 21, w + 12, 42, 21); ctx.fillStyle = '#2b2147dd'; ctx.fill(); const k = Math.max(0.05, (st.rope + 0.35) / 1.35); rr(ctx, x, y - 15, w * k, 30, 15); ctx.fillStyle = '#ff8ab8'; ctx.fill();
      text('×' + (1.4 + Math.max(0, st.rope) * 3.6).toFixed(1), W / 2, y + 1, 22, '#fff', '#2b2147', 5); text(st.pt < 1 ? 'よーい…' : 'のこり ' + Math.max(0, 1 + E.TUG - st.pt).toFixed(1), W / 2, y + 40, 20, '#fff', '#2b2147', 5);
    }
  }
  // 図鑑の小さな絵：本物の描きかたを、小さなカメラでそのまま使う
  const thumbs = new Map();
  function thumb(k) {
    const key = k + (k === 'stray' || k === 'job' || k === 'cage' ? save.skin : ''); if (thumbs.has(key)) return thumbs.get(key);
    const keep = [W, H, F, HOR, CH, camY, ctx, st, clock, bossX], c = document.createElement('canvas'), g2 = (a, b) => [Object.assign({ x: -2, w: 4 }, a), Object.assign({ x: 2, w: 4 }, b)];
    c.width = 208; c.height = 176; ctx = c.getContext('2d'); ctx.scale(2, 2); W = 104; H = 88; F = 150; HOR = 12; CH = 3.3; camY = 0; clock = 0.4; bossX = 0;
    const one = { pond: { x: -1.6, w: 4.4, len: 4, z: -3 }, ball: { amp: 0, r: 1, sp: 1, ph: 0 }, spin: { x: 0, arm: 2.4, sp: 0, ph: 0.3 }, stray: { x: 0, n: 8 }, pad: { x: 0, w: 4 }, hammer: { amp: 1.4, r: 1, sp: 0, ph: 1 }, spike: { len: 1.5, per: 2, ph: 0.4 }, paw: { lx: 0, hit: 0.35, w: 4, lt: 0 }, log: { x: 0, w: 5 }, cannon: { x: 0, xs: [], v: 1, gap: 1 }, wind: { len: 8, dir: 1, z: -5 }, dash: { x: 0, w: 4, len: 3 }, fork: { len: 9, risk: -1 }, nest: {}, item: { k: 'star', x: 0 }, side: { t: 'enemy', x: 0, n: 7, n0: 7 }, walk: { t: 'enemy', x: 0, n: 12, n0: 12 }, rush: { t: 'enemy', x: 0, n: 6, n0: 6, rush: 0, t0: 0 }, cage: { t: 'enemy', x: 0, n: 3, n0: 3, cage: true, get: 20 },
      grow: { t: 'gate', ps: g2({ x: 0, op: '+', v: 12, grow: 1 }, { op: 'none' }).slice(0, 1) }, quiz: { t: 'gate', ps: [{ x: 0, w: 4, op: '?', h: ['+', 9] }] }, slide: { t: 'gate', ps: [{ x: 0, w: 4, op: 'x', v: 2 }] }, job: { t: 'gate', ps: [{ x: 0, w: 4, op: 'job', v: 'big' }] } }[k] || { t: 'enemy', boss: k.slice(1), n: 0 };
    st = { t: 0.4, z: 0, x: 0, y: 0, phase: 'run', status: 'ready', level: 1, mode: 'level', items: [], foe: null, atk: null, lead: '', thumb: true };
    const o = Object.assign({ t: k, z: -1.3 }, one), list = [];
    ctx.fillStyle = '#a6dd7c'; ctx.fillRect(0, 0, W, H); band(-E.HALF, E.HALF, -6, 30, 0, '#f5dba4');
    if (o.boss) stand(bossSp(o.boss, 0), 0, 0, -0.5, 5); else { put(o, 0, list); list.forEach((q) => q.d()); }
    [W, H, F, HOR, CH, camY, ctx, st, clock, bossX] = keep;
    thumbs.set(key, c); return c;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!st) return;
    const T = theme(), z = cz();
    if (shakeT > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    const hy = PY(0, F / 90);
    let g = ctx.createLinearGradient(0, 0, 0, Math.max(10, hy)); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]); ctx.fillStyle = g; ctx.fillRect(-5, -5, W + 10, H + 10);
    if (T.night) { ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97.3) % W, (i * 53.7) % Math.max(20, hy), 2, 2); oval(ctx, W * 0.8, H * 0.06, 16, 16, '#fff3b0'); }
    else for (let i = 0; i < 3; i++) { const x = ((i * 0.41 + clock * 0.004) % 1.3 - 0.15) * W, y = H * (0.035 + i * 0.025); ctx.globalAlpha = 0.85; oval(ctx, x, y, 26, 9, '#fff'); oval(ctx, x + 12, y - 6, 14, 10, '#fff'); ctx.globalAlpha = 1; }
    for (let i = -1; i < 6; i++) oval(ctx, i * W * 0.24 + W * 0.05 - st.x * 5, hy + 6, W * 0.2, H * 0.045, T.hill);
    ctx.fillStyle = T.grass[0]; ctx.fillRect(-5, hy, W + 10, H - hy + 10);
    // 地面と道
    const q = 3.2, z0 = Math.floor((z - CD) / q);
    for (let i = z0 + 26; i >= z0; i--) { const a = i * q, b = a + q + 0.02; if (i % 2 === 0) band(-60, 60, a, b, 0, T.grass[1]); band(-E.HALF - 0.28, E.HALF + 0.28, a, b, 0, T.edge); band(-E.HALF, E.HALF, a, b, 0, T.road[((i % 2) + 2) % 2]); }
    // 奥から手前へ
    const list = [];
    for (let i = Math.ceil((z + 62) / 3.4); i * 3.4 > z - CD + 2.5; i--) for (const sd of [-1, 1]) { const h = Math.abs(Math.sin(i * 12.9898 + sd * 78.233) * 43758.5453) % 1; if (h < 0.75) list.push({ z: i * 3.4, d: () => { const kind = T.deco[Math.floor(h * 97) % 4]; stand(sprite('d' + kind, 100, 120, DECO[kind]), sd * (5.6 + h * 5), 0, i * 3.4, kind === 'flower' || kind === 'shell' ? 1.3 : 2.4); } }); }
    for (const o of st.items) {
      put(o, z, list);
    }
    const stairs = st.end === 'stairs';
    if (st.end === 'jump' && st.len < z + 62) drawRunway();
    if (st.end === 'tug' && st.len < z + 62) list.push({ z: st.len + 9, d: () => drawTug(true) }, { z: st.len + 0.5, d: () => drawTug(false) });
    if (stairs) { if (st.len < z + 62) list.push({ z: st.len + 1.5, d: drawStairs }); }
    else if ((st.end === 'goal' || (st.boss && !st.items.some((o) => o.boss && !o.done))) && st.len < z + 62 && st.len > z - 5) list.push({ z: st.len, d: () => { const s = sc(st.len), x1 = PX(-E.HALF, s), x2 = PX(E.HALF, s), y = PY(3.6, s), h = 0.8 * s; ctx.fillStyle = '#fff'; for (const x of [x1, x2]) ctx.fillRect(x - s * 0.1, y, s * 0.2, PY(0, s) - y); rr(ctx, x1, y, x2 - x1, h, h * 0.3); ctx.fillStyle = '#e8386f'; ctx.fill(); text('ゴール', W / 2 + (x1 + x2 - W) / 2, y + h * 0.54, h * 0.72, '#fff'); } });
    if (st.phase !== 'climb') list.push({ z, d: () => drawKids(st.y) });
    list.sort((a, b) => b.z - a.z); for (const o of list) o.d();
    for (const p of parts) { if (p.life < 0) continue; const s = sc(p.z); if (s < 0 || s > F) continue; ctx.globalAlpha = Math.min(1, 2 * (1 - p.life / p.max)); ctx.save(); ctx.translate(PX(p.x, s), PY(Math.max(0, p.y), s)); ctx.rotate(p.a); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.13, s * 0.06, 0, 0, TAU); ctx.fillStyle = p.c; ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = 1;
    // 数は、ゲートの文字にかさならないように、群れの手前に出す
    if (st.count > 0 && st.phase !== 'climb' && st.phase !== 'fly' && st.status !== 'ready') { const s = sc(cz() - E.radius(st.count) * 1.1); bubble(String(Math.round(dispN)), PX(st.x, s), Math.min(H - 26, PY(0, s) + 34), '#e87a00', 1, true); }
    for (const p of pops) { const k = Math.max(0, p.life); ctx.globalAlpha = Math.min(1, 3 * (1 - k)); text(p.text, Math.max(70, Math.min(W - 70, p.text.length > 6 ? W / 2 : PX(st.x, F / CD) + 62)), H * 0.5 - k * 46 + (p.dy || 0), p.text.length > 6 ? 26 : 32, '#fff', p.c, 8); }
    ctx.globalAlpha = 1;
    for (const q of shotsUI) { const zz = st.z + 0.5 + (q.z1 - st.z - 0.5) * q.life, s = sc(zz); oval(ctx, PX(q.x0 + (q.x1 - q.x0) * q.life, s), PY(0.5 + Math.sin(q.life * 3.1) * 0.6 + (q.y1 || 0) * q.life, s), s * 0.1, s * 0.14, '#7a4a10'); }
    drawEnding();
    if (st.dash > 0 || st.star > 0) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * 0.53 + Math.floor(clock * 14) * 1.7, u = Math.cos(a), v = Math.sin(a), q = H * (0.3 + (i % 3) * 0.06); ctx.beginPath(); ctx.moveTo(W / 2 + u * q, H * 0.4 + v * q); ctx.lineTo(W / 2 + u * (q + 60), H * 0.4 + v * (q + 60)); ctx.stroke(); } }
    if (bigMsg) { const k = Math.min(1, bigMsg.life * 7), size = Math.min(32, W * 0.9 / bigMsg.text.length), by = st.phase === 'jump' || st.phase === 'tug' ? H * 0.47 : st.phase === 'fly' ? H * 0.34 : H * 0.19; ctx.globalAlpha = Math.min(1, (bigMsg.max - bigMsg.life) * 4); text(bigMsg.text, W / 2, by, size * (1.4 - 0.4 * k), '#fff', bigMsg.c, 9); if (bigMsg.sub) text(bigMsg.sub, W / 2, by + size * 1.05, Math.min(20, W * 0.92 / bigMsg.sub.length), '#fff', bigMsg.c, 6); ctx.globalAlpha = 1; }
    if (st.phase === 'climb') text('×' + st.mult.toFixed(1), W / 2, H * 0.24, 54 + Math.sin(clock * 10) * 3, '#fff', '#c25a00', 12);
  }
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (st) { if (sheet.hidden || st.status !== 'play') update(dt); if (due(now)) draw(); } requestAnimationFrame(frame); }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  function hud() {
    $('lvLabel').textContent = st.mode === 'daily' ? 'きょう' : 'コース';
    $('lv').textContent = st.mode === 'daily' ? dayLabel(st.day) : st.level;
    $('coins').textContent = fmtN(save.coins + (st.status === 'ready' || st.status === 'play' || st.status === 'card' ? runCoins() : 0));
    $('ready').hidden = st.status !== 'ready'; chips(); tips();
    $('ups').hidden = st.mode === 'daily'; $('ups').style.display = st.mode === 'daily' ? 'none' : '';
    const btn = (id, k, name, now) => {
      const b = $(id), n = save.up[k], full = n >= UP[k].max, c = UP[k].cost(n);
      b.innerHTML = `${name}<b>${now}</b><small>${full ? 'さいだい' : 'たね ' + fmtN(c)}</small>`; b.classList.toggle('no', full || save.coins < c); b.disabled = full;
    };
    btn('upStart', 'start', 'はじめの数', 1 + save.up.start + '羽');
    btn('upIncome', 'income', 'もらえるたね', '＋' + save.up.income * 10 + '%');
  }
  // いま効いているもの
  let chipKey = '';
  function chips() {
    const a = []; const t = (v) => (v > 0 ? ' ' + Math.ceil(v) : '');
    if (st.star > 0) a.push(['fx', '無敵' + t(st.star)]); if (st.bub > 0) a.push(['fx', 'シャボン' + t(st.bub)]); if (st.mag > 0) a.push(['fx', 'じしゃく' + t(st.mag)]); if (st.dash > 0) a.push(['fx', 'ダッシュ' + t(st.dash)]);
    if (st.job) a.push(['job', JOB[st.job][0]]);
    for (const k of E.CARDS) if (st.cards[k]) a.push(['om', CARDS[k][0]]);
    const h = st.status === 'ready' ? '' : a.map(([c, n]) => `<span class="${c}">${n}</span>`).join('');
    if (h !== chipKey) { chipKey = h; $('chips').innerHTML = h; }
  }
  // スタートの前：コースの種類・ゴール・はじめて出るしかけ
  let newTips = [];
  const kindKey = (o) => (o.t === 'gate' ? (o.ps.some((p) => p.grow) ? 'grow' : o.ps.some((p) => p.op === '?') ? 'quiz' : o.ps.some((p) => p.op === 'job') ? 'job' : o.ps.some((p) => p.amp) ? 'slide' : '') : o.t === 'enemy' ? (o.boss || o.wide ? '' : o.cage ? 'cage' : o.rush ? 'rush' : o.amp ? 'walk' : 'side') : o.t === 'coin' ? '' : o.t);
  function tips() {
    if (st.status !== 'ready') return;
    newTips = [...new Set(st.items.map(kindKey))].filter((k) => k && !save.seen[k]).slice(0, H < 520 ? 1 : 2);
    const jobs = [...new Set(st.items.filter((o) => o.t === 'gate').flatMap((o) => o.ps.filter((q) => q.op === 'job').map((q) => q.v)))], room = H < 520 ? 1 : 2;
    if (jobs.length) newTips = newTips.filter((k) => k !== 'job').slice(0, room - 1);
    const bossKey = st.boss && st.items.find((o) => o.boss).boss;
    $('goalTip').textContent = st.mode === 'daily' ? 'だれでも同じ道・はじめの数は' + E.DAILY_START + '羽' : (st.kind ? KINDS[st.kind] + '・' : '') + 'ゴールは ' + (bossKey ? BOSS[bossKey][0] : ENDS[st.end]);
    $('tips').innerHTML = (jobs.length ? `<div class="jobs"><p><b>このコースで変身できるもの</b>${jobs.map((k) => `<span><i data-pic="j${k}:26"></i>${JOB[k][0]}：${JOB[k][2]}</span>`).join('')}</p></div>` : '') + newTips.map((k) => `<div><i data-th="${k}"></i><p><b>${INFO[k][0]}</b>${INFO[k][1]}</p></div>`).join('') + (bossKey && newTips.length + (jobs.length ? 1 : 0) < room ? `<div><i data-th="B${bossKey}"></i><p><b>${BOSS[bossKey][0]}</b>${BOSS[bossKey][1]}。赤い場所からにげます。</p></div>` : '');
    putPics($('tips')); putThumbs($('tips'));
  }
  function putThumbs(root) { root.querySelectorAll('[data-th]').forEach((el) => { const t = thumb(el.dataset.th), c = document.createElement('canvas'); c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); c.className = 'th'; el.replaceWith(c); }); }
  function buy(k) {
    const c = UP[k].cost(save.up[k]);
    if (st.status !== 'ready' || save.up[k] >= UP[k].max) return;
    if (save.coins < c) { toast('たねが足りません'); snd('down'); return; }
    save.coins -= c; save.up[k]++; snd('buy'); persist();
    if (k === 'start') begin('level', st.level); else hud();
  }
  $('upStart').addEventListener('click', () => buy('start'));
  $('upIncome').addEventListener('click', () => buy('income'));
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300); }

  // ---------- ボタン ----------
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400;
    lastTouchEnd = now;
    if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault();
    if (e.target !== cv) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  const idle = () => st.status === 'ready' || st.status === 'play';
  $('menuBtn').addEventListener('click', () => { if (idle()) showMenu(false); });
  $('skinBtn').addEventListener('click', () => { if (idle()) showSkins(close); });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tap'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function pic(skin, w, front) {
    const c = document.createElement('canvas'), d = 2; c.width = w * d; c.height = w * 1.15 * d; c.style.width = w + 'px'; c.style.height = w * 1.15 + 'px';
    const g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2, w * 1.08); if (skin[0] === 'j') chick(g, w * 0.34, save.skin, true, 0, skin.slice(1)); else if (skin[0] === 't') g.drawImage(thing(skin.slice(1)), -w * 0.4, -w * 0.88, w * 0.8, w * 0.8); else if (skin[0] === 'b') boss(g, w * 0.34, skin.slice(1), 0); else if (skin[0] === 'f') friend(g, w * (skin === 'fpeacock' ? 0.24 : skin === 'fostrich' ? 0.26 : 0.34), skin.slice(1), true, 0); else chick(g, w * 0.34, skin, front !== false, 0);
    return c;
  }
  function putPics(root) { root.querySelectorAll('[data-pic]').forEach((el) => { const [k, w] = el.dataset.pic.split(':'); el.replaceWith(pic(/\d/.test(k) ? +k : k, +w)); }); }
  function dialog(html, actions) {
    drag = null; keyDir = 0;
    card.innerHTML = html; acts = actions; sheet.hidden = false;
    putPics(card);
    putThumbs(card);
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true });
    card.scrollTop = 0;
  }
  const close = () => { sheet.hidden = true; last = performance.now(); hud(); };
  // 連打やドラッグの勢いで、出てきたばかりのボタンを押してしまわないようにする
  let holdUntil = 0;
  card.addEventListener('click', (e) => { if (performance.now() < holdUntil) return; const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const badPic = () => (st.boss && st.foe && st.foe.boss ? 'b' + st.foe.boss : 'bking');
  const art = () => `<div class="art">${[52, 62, 76, 62, 52].map((w) => `<span data-pic="${save.skin}:${w}"></span>`).join('')}</div>`;
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);

  const starLine = (b, n) => `<span class="stars" aria-label="ほし${bitN(b)}つ">${[1, 2, 4].map((v) => `<i class="${b & v ? 'on' : ''}${n && n & v ? ' fresh' : ''}">★</i>`).join('')}</span>`;
  const nextLead = () => LEADS.find((l) => !save.leads[l[0]]);
  const msHtml = () => `<div class="ms">${save.ms.map((m) => `<div><span>${MS[m.k][0].replace('{n}', m.n)}</span><b>${m.p}/${m.n}</b><i style="width:${m.p / m.n * 100}%"></i></div>`).join('')}</div>`;
  // たまごの巣：3つから1つ
  function showCards() {
    holdUntil = performance.now() + 350;
    dialog(`<h2>たまごの巣</h2><p class="sub">おまもりを1つえらびます。このコースのあいだ、ずっと効きます</p>
      <div class="cards">${st.cardOpts.map((k, i) => `<button type="button" data-a="pick" data-i="${i}" class="c${i}"><b>${CARDS[k][0]}</b><span>${CARDS[k][1]}</span></button>`).join('')}</div>`,
    { pick: (b) => { if (st.status !== 'card') return; E.choose(st, +b.dataset.i); snd('buy'); acc = 0; tx = st.x; close(); } });
  }
  function showMap(page) {
    const N = 25, last = Math.floor((save.level - 1) / N); page = Math.max(0, Math.min(last, page == null ? last : page));
    let h = '';
    for (let lv = page * N + 1; lv <= page * N + N; lv++) h += `<button type="button" data-a="go" data-lv="${lv}" ${lv > save.level ? 'disabled' : ''} class="${lv === save.level ? 'cur' : ''} ${lv % 5 === 0 ? 'boss' : ''}"><b>${lv}</b>${lv < save.level ? starLine(bitsOf(lv)) : `<small>${lv === save.level ? 'いまここ' : lv % 5 === 0 ? 'ボス' : ''}</small>`}</button>`;
    dialog(`<h2>コースをえらぶ</h2><p class="sub">クリアしたコースは、何回でも走れます。のこりのほしをねらえます</p>
      <p>集めたほし <b>★ ${starSum()}</b></p><div class="map">${h}</div>
      <div class="pager"><button type="button" data-a="prev" ${page ? '' : 'disabled'}>前へ</button><span>${page * N + 1}〜${page * N + N}</span><button type="button" data-a="next" ${page < last ? '' : 'disabled'}>次へ</button></div>
      <p class="sub">ほし：ゴールする／しかけであまり減らさない／たくさんのこす</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst), prev: () => showMap(page - 1), next: () => showMap(page + 1), go: (b) => { close(); begin('level', +b.dataset.lv); } });
  }
  function showLeads() {
    const sum = starSum();
    dialog(`<h2>なかま</h2><p class="sub">ほしを集めると会えます。1羽だけ、いっしょに走れます</p><p>ほし <b>★ ${sum}</b>　たね <b>${fmtN(save.coins)}</b></p>
      <div class="leads">${LEADS.map(([k, n, need, say]) => { const lv = save.leads[k], on = save.lead === k; return `<div class="${on ? 'cur' : ''}${lv ? '' : ' off'}"><i data-pic="f${k}:62"></i><p><b>${n}${lv ? `<small>レベル ${lv}</small>` : ''}</b>${lv ? say(lv) : `ほし ${need} で会えます（あと ${need - sum}）`}</p>${lv ? `<span><button type="button" data-a="use" data-k="${k}">${on ? 'いっしょ' : 'つれていく'}</button>${lv < 5 ? `<button type="button" data-a="up" data-k="${k}" class="${save.coins < leadCost(lv) ? 'no' : ''}">育てる<small>たね ${fmtN(leadCost(lv))}</small></button>` : ''}</span>` : ''}</div>`; }).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst),
      use: (b) => { const k = b.dataset.k, top = card.scrollTop; save.lead = save.lead === k ? '' : k; snd('tap'); persist(); if (st.status === 'ready') begin(st.mode, st.level); showLeads(); card.scrollTop = top; },
      up: (b) => { const k = b.dataset.k, c = leadCost(save.leads[k]), top = card.scrollTop; if (save.coins < c) { toast('たねが足りません'); snd('down'); return; } save.coins -= c; save.leads[k]++; snd('buy'); persist(); if (st.status === 'ready') begin(st.mode, st.level); showLeads(); card.scrollTop = top; } });
  }
  function showBook() {
    const row = (k, n, d, ok) => `<div class="${ok ? '' : 'off'}">${ok ? `<i data-th="${k}"></i>` : '<i class="q">？</i>'}<p><b>${ok ? n : '？？？'}</b>${ok ? d : 'まだ会っていません'}</p></div>`;
    const ks = Object.keys(INFO), bs = E.BOSSES;
    dialog(`<h2>しかけ図鑑</h2><p class="sub">見つけた数 ${bookN()} / ${ks.length + bs.length}</p>
      <h3>変身（やくわりゲート）</h3><div class="book">${E.JOBS.map((k) => `<div><i data-pic="j${k}:58"></i><p><b>${JOB[k][0]}</b>${JOB[k][1]}</p></div>`).join('')}</div>
      <p class="sub">コースの終わりか、つぎの変身まで続きます</p>
      <h3>どうぐ</h3><div class="book">${Object.keys(TOOL).map((k) => `<div><i data-pic="t${k}:58"></i><p><b>${TOOL[k][0]}</b>${TOOL[k][1]}</p></div>`).join('')}</div>
      <h3>おまもり（たまごの巣）</h3><div class="book plain">${E.CARDS.map((k) => `<div><p><b>${CARDS[k][0]}</b>${CARDS[k][1]}</p></div>`).join('')}</div>
      <h3>しかけ</h3><div class="book">${ks.map((k) => row(k, INFO[k][0], INFO[k][1], save.seen[k])).join('')}</div><h3>ボス</h3><div class="book">${bs.map((k) => row('B' + k, BOSS[k][0], BOSS[k][1] + '。', save.seen['B' + k])).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }

  const bookN = () => Object.keys(INFO).filter((k) => save.seen[k]).length + E.BOSSES.filter((k) => save.seen['B' + k]).length;
  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first;
    const run = st.status === 'play', dOk = save.daily.day === today() && save.daily.best > 0, isD = st.mode === 'daily';
    dialog(`
      ${art()}
      <h2>わらわらぴよ</h2>
      <p class="sub">ひよこの群れをふやして、しかけとボスをこえてゴールへ</p>
      <div class="btns">
        ${run ? '<button type="button" class="main" data-a="back">つづける</button><button type="button" data-a="again">このコースをはじめから</button>' : ''}
        ${run && !isD ? '' : `<button type="button" class="${run ? '' : 'main'}" data-a="level">コース ${save.level}　あそぶ${KINDS[E.kindOf(save.level)] ? `<small>${KINDS[E.kindOf(save.level)]}</small>` : ''}</button>`}
        ${run && isD ? '' : `<button type="button" data-a="daily">きょうのコース　あそぶ<small>${dOk ? 'きょうの最高 ' + fmtN(save.daily.best) + '羽' : 'はじめの数は、だれでも' + E.DAILY_START + '羽'}${streakNow() ? '・' + streakNow() + '日つづけてゴール' : ''}</small></button>`}
        <h3>おだい<small>達成すると たね ${msPay()}</small></h3>
        ${msHtml()}
        <div class="row">
          <button type="button" data-a="map">コース<small>★ ${starSum()}</small></button>
          <button type="button" data-a="leads">なかま<small>${LEADS.filter((l) => save.leads[l[0]]).length} / ${LEADS.length}</small></button>
          <button type="button" data-a="book">図鑑<small>${bookN()} / ${Object.keys(INFO).length + 5}</small></button>
          <button type="button" data-a="skins">きせかえ</button>
          <button type="button" data-a="rec">きろく</button>
          <button type="button" data-a="help">あそびかた</button>
        </div>
        ${accountBtn()}
      </div>`,
    {
      back: close, again: () => { close(); begin(st.mode, st.level); }, map: () => showMap(), leads: showLeads, book: showBook,
      level: () => { close(); begin('level'); }, daily: () => { close(); begin('daily'); },
      skins: () => showSkins(() => showMenu(menuFirst)), rec: showRec, help: showHelp, account: () => accountAct()
    });
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面を<b>左右にドラッグ</b>すると、ひよこの群れが動きます（パソコンは ← → キーでも）。</li>
        <li><b>青いゲート</b>（＋ ×）で増え、<b>赤いゲート</b>（− ÷）で減ります。むらさきのゲートは、変身や、ふしぎゲートです。</li>
        <li><b>カラスの群れ</b>とぶつかると、同じ数ずついなくなります。よけられる群れもいます。</li>
        <li>道の<b>しかけ</b>は、進むほど新しいものが出てきます。くわしくは「図鑑」で見られます。変身・どうぐ・おまもりの効きめも、図鑑にあります。</li>
        <li>途中の<b>たまごの巣</b>で、3つのおまもりから1つえらびます。</li>
        <li>ゴールは4種類。<b>階段</b>（のこった数）・<b>大ジャンプ</b>（まん中でタップ）・<b>つなひき</b>（連打）・5コースごとの<b>ボス</b>（赤くなった場所からにげる）。</li>
        <li>1羽もいなくなったら失敗。失敗しても、進んだ分のたねがもらえます。</li>
      </ul>
      <h3>たねの使いみち</h3>
      <ul><li><b>はじめの数</b>を増やす、<b>もらえるたね</b>を増やす（コースの前の画面）。</li><li><b>なかま</b>を育てる。</li><li>ひよこの<b>きせかえ</b>（見た目だけが変わります）。</li></ul>
      <h3>ほしとなかま</h3>
      <ul><li>1つのコースで、ほしが3つまでとれます（ゴールする・しかけであまり減らさない・たくさんのこす）。</li><li>ほしが集まると、いっしょに走る<b>なかま</b>に会えます。</li></ul>
      <p class="sub">きょうのコースは、その日はだれでも同じ道です。何回でも走れます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showRec() {
    const s = save.stats;
    dialog(`
      <h2>きろく</h2>
      <table>
        <tr><td>クリアしたコース</td><td>${fmtN(save.level - 1)}</td></tr>
        <tr><td>群れのいちばん多かった数</td><td>${fmtN(s.max)}羽</td></tr>
        <tr><td>たおしたボス</td><td>${fmtN(s.boss)}</td></tr>
        <tr><td>集めたほし</td><td>${fmtN(starSum())}</td></tr>
        <tr><td>達成したおだい</td><td>${fmtN(save.msDone)}</td></tr>
        <tr><td>集めたたね</td><td>${fmtN(s.coins)}</td></tr>
        <tr><td>走った回数</td><td>${fmtN(s.runs)}</td></tr>
        <tr><td>きょうのコースの最高（これまで）</td><td>${fmtN(save.daily.top)}羽</td></tr>
        <tr><td>きょうのコースをゴールした日</td><td>${fmtN(save.daily.days)}日</td></tr>
        <tr><td>つづけてゴールした日</td><td>${fmtN(streakNow())}日</td></tr>
      </table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst) });
  }
  function showSkins(back) {
    dialog(`
      <h2>きせかえ</h2>
      <p class="sub">もっているたね <b>${fmtN(save.coins)}</b></p>
      <div class="skins">${SKINS.map((s, i) => `<button type="button" data-a="pick" data-i="${i}" class="${save.skin === i ? 'cur' : ''}"><i data-pic="${i}:58"></i>${s[0]}<span>${save.skin === i ? 'きている' : save.skins[i] ? 'きる' : 'たね ' + fmtN(s[4])}</span></button>`).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    {
      back,
      pick: (b) => {
        const i = +b.dataset.i, top = card.scrollTop;
        if (!save.skins[i]) { if (save.coins < SKINS[i][4]) { toast('たねが足りません'); snd('down'); return; } save.coins -= SKINS[i][4]; save.skins[i] = 1; snd('buy'); } else snd('tap');
        save.skin = i; persist(); hud(); showSkins(back); card.scrollTop = top;
      }
    });
  }
  // コースが終わったとき
  function finish() {
    setTimeout(() => E.author({ level: save.level }), 500); // つぎのコースを、結果を見ているあいだに作っておく
    holdUntil = performance.now() + 500;
    const win = st.status === 'clear', d = save.daily;
    const inc = (1 + save.up.income * 0.1) * (st.lead === 'peacock' ? 1.2 + st.leadLv * 0.06 : 1);
    const bits = E.starsOf(st).reduce((a, v, i) => a | (v ? 1 << i : 0), 0), picked = Math.round(runCoins() * inc);
    const ms = countMs(Object.assign({}, st.tally, { clear: win ? 1 : 0, boss: win && st.boss ? 1 : 0, star: bits === 7 ? 1 : 0 }));
    save.coins += ms.pay; save.stats.coins += ms.pay;
    const msNote = ms.done.map((m) => `<p><span class="new">おだい達成</span> ${MS[m.k][0].replace('{n}', m.n)}</p>`).join('') + (ms.pay ? `<p>おだいのごほうび たね <b>＋${fmtN(ms.pay)}</b></p>` : '');
    if (st.mode === 'daily') {
      let got = 0, rec = false;
      if (d.day !== st.day) { d.day = st.day; d.best = 0; }
      if (win) {
        if (d.last !== st.day) { d.streak = d.last === yesterday() && st.day === today() ? d.streak + 1 : 1; d.last = st.day; d.days++; got = 100 + Math.min(d.streak, 10) * 20; }
        rec = st.count > d.best; d.best = Math.max(d.best, st.count); d.top = Math.max(d.top, st.count);
      }
      got += picked;
      save.coins += got; save.stats.coins += got; persist(); cloudNow(); hud();
      dialog(`${win ? art() : '<div class="art"><span data-pic="${badPic()}:90"></span></div>'}
        <h2>${win ? 'きょうのコース<br>ゴール' : 'ざんねん'}</h2>
        ${win && rec ? '<p><span class="new">きょうの最高です</span></p>' : ''}
        <div class="nums"><div><span>のこった数</span><b>${fmtN(st.count)}</b></div><div><span>きょうの最高</span><b>${fmtN(d.best)}</b></div><div><span>つづけて</span><b>${streakNow()}日</b></div></div>
        ${got ? `<p>たねを <b>${fmtN(got)}</b> もらいました</p>` : ''}${msNote}
        <div class="btns"><button type="button" class="main" data-a="again">もう一度はしる</button><button type="button" data-a="lv">コース ${save.level} にもどる</button></div>`,
      { again: () => { close(); begin('daily'); }, lv: () => { close(); begin('level'); } });
      return;
    }
    const lv = st.level, again = lv < save.level, old = bitsOf(lv), fresh2 = bits & ~old;
    const got = picked + bitN(fresh2) * 20 + Math.max(1, Math.round((win ? E.reward(lv, st.mult) : E.reward(lv, 0.8 * Math.min(1, st.z / st.len))) * inc * (again ? 0.4 : 1)));
    save.coins += got; save.stats.coins += got;
    let met = null;
    if (win) {
      if (!again) save.level = lv + 1;
      save.stats.clear++; setBits(lv, bits);
      const sum = starSum(); for (const l of LEADS) if (sum >= l[2] && !save.leads[l[0]]) { save.leads[l[0]] = 1; if (!save.lead) save.lead = l[0]; met = l; }
    }
    const toNext = nextLead();
    persist(); cloudNow(); hud();
    if (win) dialog(`${art()}
      <h2>コース ${lv} クリア</h2>
      <div class="got">${starLine(bits | old, fresh2)}<small>${bits & 2 ? '' : 'しかけで減らしすぎました'}${!(bits & 2) && !(bits & 4) ? '・' : ''}${bits & 4 ? '' : 'もう少し多くのこせます'}${bits === 7 ? 'かんぺきです' : ''}</small></div>
      ${met ? `<div class="met"><i data-pic="f${met[0]}:70"></i><p><b>${met[1]}</b>がなかまになりました<br>${met[3](1)}</p></div>` : ''}
      <div class="nums"><div><span>のこった数</span><b>${fmtN(st.final || st.count)}</b></div><div><span>${st.boss ? 'ボス' : ENDS[st.end]}</span><b>×${st.mult.toFixed(1)}</b></div><div><span>たね</span><b>＋${fmtN(got)}</b></div></div>
      ${msNote}${toNext && !met ? `<p class="sub">あと ★${toNext[2] - starSum()} で、つぎのなかまに会えます</p>` : ''}
      <div class="btns"><button type="button" class="main" data-a="next">${again ? 'コース ' + save.level + ' へ' : 'つぎのコースへ'}</button><div class="row two"><button type="button" data-a="again">もう一度</button><button type="button" data-a="menu">メニュー</button></div></div>`,
    { next: () => { close(); begin('level'); }, again: () => { close(); begin('level', lv); }, menu: () => { begin('level'); showMenu(false); } });
    else dialog(`<div class="art"><span data-pic="${badPic()}:90"></span></div>
      <h2>ざんねん</h2>
      <p>${Math.floor(Math.min(1, st.z / st.len) * 100)}% まで進みました。たねを <b>${fmtN(got)}</b> もらいました。</p>
      ${msNote}<p class="sub">たねで「はじめの数」を増やしたり、なかまをつれていくと、楽になります</p>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度はしる</button><button type="button" data-a="menu">メニュー</button></div>`,
    { again: () => { close(); begin('level', lv); }, menu: () => { begin('level'); showMenu(false); } });
  }

  // 新しいコースのスタートの前に立つ
  function begin(mode, lv) {
    // きょうのコースは、だれでも同じ条件（なかま・強化なし）
    st = mode === 'daily' ? E.newRun({ day: today(), start: E.DAILY_START }) : E.newRun({ level: Math.min(save.level, lv || save.level), start: 1 + save.up.start, lead: save.lead, leadLv: save.leads[save.lead] || 1 });
    bigMsg = null; bossX = 0; leadX = 1; shotsUI.length = 0; fillMs();
    save.mode = mode; tx = 0; drag = null; camY = 0; endT = 0; acc = 0; dispN = st.count; parts.length = pops.length = 0;
    $('bar').style.width = '0'; hud();
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
    try { await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false;
    if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  // 保存先：Claude で開いたときは Claude のアカウント。公開ページでは、ログインしたアカウント（SiteCloud があるとき）
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('warawara');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/warawara') : null;
  }
  const progress = (x) => (x.level || 1) * 1e7 + Math.min(9e6, (x.stats && x.stats.coins) || 0) + ((x.daily && x.daily.days) || 0) * 0.001;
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
          while (st.status !== 'ready') await sleep(300);
          save = merge(remote);
          localSave();
          soundLabel();
          begin('level');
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
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    soundLabel(); layout();
    new ResizeObserver(layout).observe($('stage'));
    begin('level');
    requestAnimationFrame(frame);
    showMenu(true);
    ready = true;
    cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
