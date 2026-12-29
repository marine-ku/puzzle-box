// こっちむいてモアイ：画面（描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Moai, A = window.MoaiArt, G3 = window.MoaiGL, $ = (id) => document.getElementById(id), KEY = 'kocchi-moai-v1', TAU = Math.PI * 2;
  const cv = $('board'), cx = cv.getContext('2d'), bk = $('back'), sheet = $('sheet'), card = $('card'), panel = $('panel'), gl = G3.open($('stone'));
  const blank = () => ({ v: 1, sound: true, cur: 1, stars: '', best: 0, runs: 0, skin: 0, mix: false, seen: {}, danced: {}, told: {}, game: null, at: 0 });
  let save = blank(), S = null, st = null, mode = 'stage', sec = 0, started = false, hint = 0, phase = 'play', went = false, menuFirst = true;
  // mode: stage=ステージ / run=れんぞく。phase: play=さがしている / show=おどり / done=結果 / over=れんぞくの終わり
  let run = null, show = null, lit = [], pop = [], parts = [], flash = 0, order = [];
  const FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans CJK JP",sans-serif', cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const starOf = (n) => +save.stars[n - 1] || 0, total = () => [...save.stars].reduce((a, c) => a + +c, 0), cleared = () => save.stars.length;

  // ---------- 描き直す回数（スマホの電池と発熱をおさえる） ----------
  let touchedAt = 0, movedAt = 0, drawnAt = 0;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'resize']) addEventListener(t, () => { touchedAt = performance.now(); }, { capture: true, passive: true });
  const turning = () => S && S.ms.some((m, i) => Math.abs(E.wrap(E.want(S, i, st.p, st.t) - st.a[i])) > 0.01 || Math.abs(lit[i] - (st.ok[i] ? 1 : 0)) > 0.02 || pop[i] > 0);
  const inMotion = () => sheet.hidden && (phase === 'show' || parts.length > 0 || flash > 0 || (phase === 'play' && (Math.abs(aim[0] - st.p[0]) + Math.abs(aim[1] - st.p[1]) > 0.0005 || turning() || (S.ms.some((m) => m.t === 'kima') && performance.now() - touchedAt < 20000))));
  function due(now) {
    const quiet = now - touchedAt, m = inMotion(); if (m) movedAt = now;
    const gap = m || (quiet < 300 && sheet.hidden) ? 10 : !sheet.hidden || quiet > 12000 ? 1000 : 95;
    if (now - drawnAt < gap) return false; drawnAt = now; return true;
  }

  // ---------- 保存 ----------
  function persist() { save.game = mode === 'stage' && S && phase === 'play' ? { n: S.n, p: st.p, sec, hint } : null; if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) { const o = blank(), r = { ...o, ...s }; r.stars = String(r.stars || '').replace(/[^1-3]/g, ''); r.cur = cl(Math.floor(+r.cur) || 1, 1, r.stars.length + 1); if (r.game && !(r.game.n >= 1 && Array.isArray(r.game.p))) r.game = null; return r; }

  // ---------- 音 ----------
  let ac = null, lastS = {};
  const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];
  function snd(k, n) {
    if (!save.sound) return; const now = performance.now(); if (now - (lastS[k] || 0) < 45) return; lastS[k] = now;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime, tone = (f0, f1, d, at, type, vol) => { const o = ac.createOscillator(), v = ac.createGain(), t = t0 + (at || 0); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d + 0.03); };
    const beat = (b, notes) => notes.forEach(([at, f, d, type, vol]) => tone(f, f, d, at * b, type || 'triangle', vol || 0.1));
    if (k === 'face') { const f = SCALE[n % SCALE.length]; tone(f, f * 1.01, 0.22, 0, 'triangle', 0.13); tone(f * 2, f * 2, 0.1, 0.01, 'sine', 0.04); }
    else if (k === 'away') tone(210, 165, 0.07, 0, 'sine', 0.045); else if (k === 'tap') tone(420, 620, 0.07, 0, 'triangle', 0.08); else if (k === 'hint') { tone(660, 990, 0.2, 0, 'sine', 0.08); tone(990, 1320, 0.24, 0.12, 'sine', 0.07); }
    else if (k === 'all') beat(0.055, [[0, 523, 0.3], [1, 659, 0.3], [2, 784, 0.3], [3, 1047, 0.5]]); else if (k === 'star') tone(880 + n * 180, 1100 + n * 180, 0.2, 0, 'triangle', 0.1); else if (k === 'over') beat(0.15, [[0, 392, 0.3], [1, 330, 0.3], [2, 262, 0.5]]);
    else if (k === 'warn') tone(520, 520, 0.08, 0, 'square', 0.03);
    else if (k === 'dance') { const m = [[0, 392], [1, 392], [2, 523], [3, 440], [4, 392], [6, 587], [7, 523], [8, 659], [10, 523], [12, 784]]; beat(0.155, m.map(([a, f]) => [a, f, 0.2, 'triangle', 0.09])); beat(0.155, [0, 2, 4, 6, 8, 10, 12].map((a, i) => [a, i % 2 ? 98 : 131, 0.13, 'sine', 0.16])); }
    else if (k === 'choir') { [[0, [262, 330, 392]], [0.7, [294, 349, 440]], [1.4, [330, 392, 523]]].forEach(([at, c]) => c.forEach((f) => { tone(f / 2, f / 2, 0.75, at, 'triangle', 0.09); tone(f, f * 1.004, 0.7, at, 'sine', 0.05); })); }
    else if (k === 'fly') { tone(90, 700, 1.1, 0.2, 'sawtooth', 0.045); tone(900, 200, 0.6, 1.5, 'sine', 0.06); tone(120, 50, 0.25, 2.15, 'square', 0.08); }
  }

  // ---------- そろったときのおどり ----------
  // f(i, t, n): i 番目（左から）のモアイの、t 秒後のようす
  const bump = (t) => (t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0), ease = (t) => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, back = (t) => { t = cl(t, 0, 1) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
  const DANCE = {
    hop: { n: 'ぴょんぴょん', at: 1, f: (i, t) => { const q = Math.abs(Math.sin(t * 5 + i % 2 * 1.57)); return { up: q * 0.22, sy: 1 + (q - 0.5) * 0.12, sx: 1 - (q - 0.5) * 0.1 }; } },
    sway: { n: 'ゆらゆら', at: 1, f: (i, t) => ({ roll: Math.sin(t * 5) * 0.2, up: Math.abs(Math.cos(t * 5)) * 0.03 }) },
    spin: { n: 'くるくる', at: 2, f: (i, t) => ({ a: ease((t - 0.2 - i * 0.06) / 1.7) * TAU * 3 * (i % 2 ? 1 : -1), up: bump((t - 0.2) / 2) * 0.12 }) },
    choir: { n: 'がっしょう', at: 3, s: 'choir', f: (i, t) => { const o = t < 2.1 && t % 0.7 < 0.55; return { mouth: o, sy: o ? 1.06 : 1, roll: Math.sin(t * 4.5) * 0.06 }; } },
    wave: { n: 'ウェーブ', at: 5, f: (i, t, n) => { const c = (t * 1.15) % 1.15 * (n + 2) - 1 - i; return { up: bump(c / 1.6 + 0.4) * 0.42 }; } },
    shades: { n: 'サングラス', at: 7, f: (i, t) => { const q = ease((t - 0.15) / 0.5); return { bare: true, keep: true, extra: [['shades', (1 - q) * 0.7]], a: t > 0.9 ? Math.sin((t - 0.9) * 5) * 0.35 : 0 }; } },
    jelly: { n: 'のびちぢみ', at: 10, f: (i, t) => { const q = Math.sin(t * 7 + i * 1.6) * 0.24; return { sy: 1 + q, sx: 1 - q * 0.7 }; } },
    afro: { n: 'アフロ', at: 14, f: (i, t) => { const q = back((t - 0.2 - i * 0.07) / 0.4); return { bare: true, extra: q > 0.05 ? [['afro', (1 - q) * -0.3]] : [], roll: t > 0.9 ? Math.sin(t * 7) * 0.13 : 0, mouth: t > 0.9 && Math.sin(t * 7) > 0 }; } },
    stand: { n: 'たちあがる', at: 18, f: (i, t) => { const q = ease((t - 0.2) / 0.7) - ease((t - 2.3) / 0.4), w = q > 0.98 ? Math.sin(t * 9 + i) : 0; return { body: q > 0.01, sx: 1 - 0.3 * q, sy: 1 - 0.3 * q, up: q * 0.585 + Math.abs(w) * 0.03, roll: w * 0.09 }; } },
    fall: { n: 'ドミノ', at: 23, f: (i, t) => { const q = ease((t - 0.2 - i * 0.12) / 0.3) - back((t - 1.75) / 0.45); return { roll: 1.25 * Math.max(-0.1, t < 1.75 ? ease((t - 0.2 - i * 0.12) / 0.3) : 1 - back((t - 1.75) / 0.45)) + q * 0 }; } },
    flower: { n: '花がさく', at: 28, f: (i, t) => { const q = back((t - 0.2 - i * 0.09) / 0.45); return { bare: true, extra: q > 0.05 ? [['flower', (1 - q) * -0.25]] : [], roll: Math.sin(t * 4 + i) * 0.1 }; } },
    fly: { n: 'ロケット', at: 34, s: 'fly', f: (i, t) => { const q = t - 0.25 - i * 0.05; return { roll: q < 0 ? Math.sin(t * 60) * 0.02 : 0, up: q < 0 ? 0 : t < 1.5 ? q * q * 5 : Math.max(0, (2.2 - t) * 8), smoke: q > 0 && t < 1.1 }; } },
    beam: { n: '目からビーム', at: 41, f: (i, t) => ({ a: Math.sin(t * 2.6 + i) * 0.5 * ease(t * 2), beam: t > 0.35 && t < 2.4 }) },
    march: { n: 'こうしん', at: 48, f: (i, t) => { const q = ease((t - 0.15) / 0.5) - ease((t - 2.3) / 0.4); return { body: q > 0.01, sx: 1 - 0.36 * q, sy: 1 - 0.36 * q, up: q * 0.535 + Math.abs(Math.sin(t * 10)) * 0.04 * q, a: Math.sin(t * 2.7) * 1.2 * q, dx: Math.sin(t * 2.7) * 0.15 * q, roll: Math.sin(t * 10) * 0.07 * q }; } }
  };
  const LONG = 2.75;
  function pickDance() { const o = Object.keys(DANCE).filter((k) => DANCE[k].at <= Math.max(S.n, cleared())), f = o.filter((k) => !save.danced[k]), last = show ? show.k : ''; const q = f.length ? f : o.filter((k) => k !== last); return q[Math.floor(Math.random() * q.length)] || 'hop'; }

  // ---------- 配置 ----------
  let W = 0, H = 0, dpr = 1, PADX = 20, PADY = 24, bgKey = '';
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [cv, bk]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } if (gl) gl.size(W, H, Math.min(dpr, 1.75)); bgKey = ''; drawnAt = 0;
  }
  const px = (p) => PADX + p * (W - PADX * 2), py = (p) => PADY + p * (H - PADY * 2);
  function seat(m) {   // モアイの大きさと足もと
    const w = W - PADX * 2, few = m.rows === 1 ? 0.5 : m.rows === 2 ? 0.34 : 0.285; let h = Math.min(H * few, w / Math.max(m.of, S.big ? 3 : 1) * 1.14, w * 0.62); if (S.big) h = m.big ? Math.min(H * (m.rows === 3 ? 0.38 : 0.42), w * 0.75) : Math.min(H * (m.rows === 3 ? 0.19 : 0.27), w / m.of * 1.14);
    return { x: px(m.x), y: py(m.y) + h * 0.46, h };
  }
  function drawBack() {
    const k = S ? S.place : 0, turn = S ? Math.floor((S.n - 1) / 80) : 0, key = k + '|' + turn; if (key === bgKey) return; bgKey = key; const c = bk.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); A.back(c, W, H, k, turn);
  }

  // ---------- 面のはじまりと終わり ----------
  function begin(n, o) {
    o = o || {}; mode = o.run ? 'run' : 'stage'; S = E.make(n, o.seed); st = E.begin(S); lit = S.ms.map((m, i) => (st.ok[i] ? 1 : 0)); pop = S.ms.map(() => 0); order = S.ms.map((m, i) => i).sort((a, b) => S.ms[a].x - S.ms[b].x || a - b); sec = 0; hint = 0; started = false; phase = 'play'; show = null; panel.hidden = true; parts = []; went = true; aim = [...st.p];
    if (o.keep) { st.p = o.keep.p.map((q) => cl(+q || 0, 0, 1)); aim = [...st.p]; sec = +o.keep.sec || 0; hint = o.keep.hint || 0; started = sec > 0; S.ms.forEach((m, i) => { st.a[i] = E.want(S, i, st.p, 0); st.ok[i] = E.hit(S, i, st.a[i]); }); }
    if (mode === 'stage') { save.cur = n; persist(); } hud(); drawnAt = 0; if (sheet.hidden) news();
  }
  function news() {   // はじめて出たモアイや札を、1つずつ知らせる
    if (!S || phase !== 'play') return false; const t = S.ms.map((m) => m.t).find((k) => !save.seen[k] && k !== 'yoko'); if (mode === 'run') return false;
    if (t) { save.seen[t] = 1; persist(); ask(`<h2>あたらしいモアイ</h2><span data-p="${t}|130"></span><h3>${E.T[t].n}</h3><p>${E.T[t].d}</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { shut(); news(); } }); return true; }
    if (S.arrow && !save.told.arrow) { save.told.arrow = 1; persist(); ask(`<h2>矢印の札</h2><p>矢印の札があるモアイは、正面ではなく、<b>矢印の方向</b>に向けてください。</p><p>「うしろ」の札なら、うしろ向きです。</p><div class="btns"><button type="button" class="main" data-a="ok">わかった</button></div>`, { ok: () => { shut(); news(); } }); return true; }
    return false;
  }
  function clear() {
    snd('all'); flash = 1; for (let i = 0; i < 46; i++) parts.push({ x: W * (0.1 + Math.random() * 0.8), y: H * 0.25 + Math.random() * H * 0.3, vx: (Math.random() - 0.5) * 260, vy: -190 - Math.random() * 230, t: 0, l: 1.3 + Math.random() * 0.7, r: 3 + Math.random() * 4, c: ['#ffd23f', '#ff6a8a', '#5ac8fa', '#7ed957', '#ffffff'][i % 5] });
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) { /* なくてもよい */ }
    if (mode === 'run') { run.k++; run.left += E.RUN.bonus(run.k); if (run.k > save.best) { save.best = run.k; run.rec = true; persist(); } phase = 'show'; show = { k: 'hop', t: 0, l: 0.75 }; hud(); return; }
    phase = 'show'; const k = pickDance(); show = { k, t: 0, l: LONG, fresh: !save.danced[k] }; save.danced[k] = 1; const s = E.stars(S, sec, hint), n = S.n, was = total(); show.stars = s; show.sec = sec; show.was = was;
    if (n > save.stars.length) save.stars += s; else if (s > starOf(n)) save.stars = save.stars.slice(0, n - 1) + s + save.stars.slice(n); save.cur = n + 1; persist(); cloudNow(); setTimeout(() => { if (show && show.k === k && phase === 'show') snd(DANCE[k].s || 'dance'); }, 330); hud();
  }
  function result() {
    phase = 'done'; const s = show.stars, now = total(), skins = []; for (let i = 0; G3.skin(i)[4] <= now; i++) if (G3.skin(i)[4] > show.was) skins.push(i); const [a, b] = E.par(S), more = s < 3 ? `${s === 2 || hint ? a : b}秒以内なら ★${hint ? 3 : s + 1}${hint ? '（ヒントなし）' : ''}` : 'かんぺきです！';
    panel.innerHTML = `<div class="stars" aria-label="星${s}つ">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></div><p><b>${show.sec.toFixed(1)}秒</b>　${more}</p>${show.fresh ? `<p>あたらしいおどり「${DANCE[show.k].n}」</p>` : ''}${skins.map((i) => `<p>着せかえ「${G3.skin(i)[0]}」が使えます</p>`).join('')}${S.n === 8 && show.was < now ? '<p>「れんぞくチャレンジ」が遊べます（メニュー）</p>' : ''}<div class="btns"><button type="button" data-a="again">もう一度</button><button type="button" class="main" data-a="next">つぎへ</button></div>`;
    panel.hidden = false; for (let i = 0; i < s; i++) setTimeout(() => snd('star', i), 60 + i * 130); drawnAt = 0;
  }
  // iPhone：同じところを続けてタップしても、画面が拡大しないようにする（2回目のタップはボタンを押したことにする）
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = e.timeStamp, quick = now - lastTouchEnd < 400; lastTouchEnd = now; if (!quick || !e.cancelable || e.touches.length || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); if (e.target !== cv && !e.target.closest('button:disabled')) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }, { passive: false });
  panel.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (!q) return; snd('tap'); if (q.dataset.a === 'next') begin(S.n + 1); else if (q.dataset.a === 'again') begin(S.n); });
  function startRun() { run = { k: 0, left: E.RUN.first, rec: false, warn: 9 }; save.runs++; shut(); begin(E.RUN.level(0), { run: true, seed: 1 + Math.floor(Math.random() * 1e6) }); toast('時間がなくなるまで、どんどんそろえましょう'); }
  function endRun() { phase = 'over'; snd('over'); persist(); cloudNow(); aim = [...S.g]; st.p = [...S.g]; ask(`<h2>${run.k}回 そろいました</h2>${run.rec ? '<p><b>新記録です！</b></p>' : ''}<p class="sub">いちばんの記録　${save.best}回</p><div class="btns"><button type="button" class="main" data-a="re">もう一度</button><button type="button" data-a="st">ステージにもどる</button><button type="button" data-a="menu">メニュー</button></div>`, { re: startRun, st: () => { shut(); begin(save.cur); }, menu: () => { shut(); begin(save.cur); showMenu(false); } }); }
  let hk = '';
  function hud() {
    if (!S) return; const r = mode === 'run', c = st.ok.filter(Boolean).length, t = r ? Math.max(0, run.left) : sec, k = [mode, S.n, r && run.k, c, r ? t.toFixed(1) : Math.floor(t), hint].join('|'); if (k === hk) return; hk = k;
    $('lvL').textContent = r ? 'れんぞく' : 'ステージ'; $('lv').textContent = r ? run.k + '回' : S.n; $('cnt').textContent = `${phase === 'play' ? c : S.ms.length} / ${S.ms.length}`; $('timeL').textContent = r ? 'のこり時間' : '時間'; $('time').textContent = r ? t.toFixed(1) : Math.floor(t) + '秒'; $('timeBox').classList.toggle('hot', r && t < 6); $('hintBtn').disabled = r || hint > 2;
    $('hintBtn').textContent = r ? 'ヒントなし' : hint ? 'もっとヒント' : 'ヒント';
  }
  $('hintBtn').onclick = () => { if (!S || phase !== 'play' || mode === 'run') return; const go = () => { hint++; started = true; snd('hint'); hud(); persist(); drawnAt = 0; }; if (hint) go(); else ask('<h2>ヒントを見ますか？</h2><p>そろう場所が入っている、丸いしるしを出します。もう一度使うと、丸が小さくなります。</p><p class="sub">使うと、この回の星は1つになります。</p><div class="btns"><button type="button" class="main" data-a="ok">見る</button><button type="button" data-a="no">自分でさがす</button></div>', { ok: () => { shut(); go(); }, no: shut }); };
  const HR = [0, 0.27, 0.17, 0.09];
  const hintAt = () => { const r = HR[hint], a = S.seed * 2.3 + S.n; return [cl(S.g[0] + Math.cos(a) * r * 0.55, 0, 1), cl(S.g[1] + Math.sin(a) * r * 0.55, 0, 1), r]; };

  // ---------- 操作：指やマウスの場所が、そのままモアイの向きになる ----------
  let aim = [0.5, 0.9], grab = null; const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const goTo = (x, y) => { aim = [cl(x, 0, 1), cl(y, 0, 1)]; started = true; }, toP = (e) => { const [x, y] = pos(e); goTo((x - PADX) / (W - PADX * 2), (y - PADY) / (H - PADY * 2)); };
  cv.addEventListener('pointerdown', (e) => { if (!S || !sheet.hidden) return; if (phase === 'show' && mode === 'stage' && show.t > 0.5) { show.t = show.l; return; } if (phase !== 'play' || grab !== null) return; grab = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } toP(e); });
  cv.addEventListener('pointermove', (e) => { if (!S || !sheet.hidden || phase !== 'play') return; if (e.pointerType === 'mouse' || grab === e.pointerId) toP(e); });
  const drop = (e) => { if (grab !== e.pointerId) return; grab = null; persistSoon(); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  let psT = 0; const persistSoon = () => { clearTimeout(psT); psT = setTimeout(() => { if (phase === 'play') persist(); }, 700); };
  addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && S && sheet.hidden && phase === 'play') { e.preventDefault(); const k = e.shiftKey ? 0.006 : 0.02; goTo(aim[0] + d[0] * k, aim[1] + d[1] * k); } if (e.key === 'Enter' && !panel.hidden && document.activeElement === document.body) begin(S.n + 1); });

  // ---------- 毎回の計算 ----------
  let last = 0;
  function update(dt) {
    flash = Math.max(0, flash - dt * 3); for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g === undefined ? 520 : p.g) * dt; } parts = parts.filter((p) => p.t < p.l); if (!sheet.hidden) return;
    if (phase === 'play') {
      const q = 1 - Math.exp(-dt * 26), dx = (aim[0] - st.p[0]) * q, dy = (aim[1] - st.p[1]) * q; st.p = [st.p[0] + dx, st.p[1] + dy];
      const was = [...st.ok]; if (E.step(S, st, dt)) { st.ok.fill(true); clear(); return; }
      st.ok.forEach((o, i) => { if (o && !was[i]) { snd('face', order.indexOf(i)); pop[i] = 1; } else if (!o && was[i]) snd('away'); pop[i] = Math.max(0, pop[i] - dt * 3.2); lit[i] += ((o ? 1 : 0) - lit[i]) * Math.min(1, dt * 14); });
      if (started) { if (mode === 'run') { run.left -= dt; const w = Math.ceil(run.left); if (w < 6 && w < run.warn) snd('warn'); run.warn = w; if (run.left <= 0) { hud(); endRun(); return; } } else sec = Math.min(5999, sec + dt); } hud();
    } else if (phase === 'show') {
      show.t += dt; lit = lit.map((v) => v + (1 - v) * Math.min(1, dt * 14)); S.ms.forEach((m, i) => { const w = m.to + E.wrap(st.a[i] - m.to) * Math.exp(-dt * 9); st.a[i] = show.t > 0.25 && show.l > 1 ? w + E.wrap(0 - w) * Math.min(1, dt * 9) : w; m.to = show.t > 0.25 && show.l > 1 ? w : m.to; });
      if (show.t >= show.l) { if (mode === 'run') begin(E.RUN.level(run.k), { run: true, seed: 1 + Math.floor(Math.random() * 1e6) }), started = true; else result(); }
    }
  }

  // ---------- 描く ----------
  const rr = (x, y, w, h, r, f, s, lw) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); if (f) { cx.fillStyle = f; cx.fill(); } if (s) { cx.strokeStyle = s; cx.lineWidth = lw || 2; cx.stroke(); } };
  const text = (t, x, y, z, f, s) => { cx.font = `800 ${z}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (s) { cx.strokeStyle = s; cx.lineWidth = z * 0.28; cx.lineJoin = 'round'; cx.strokeText(t, x, y); } cx.fillStyle = f; cx.fillText(t, x, y); };
  const skinAt = (i) => { if (!save.mix) return save.skin; let n = 0; while (G3.skin(n)[4] <= total()) n++; return (i * 5 + S.n * 3) % n; };
  function drawGL() {
    if (!gl) return; const turn = Math.floor((S.n - 1) / 80); gl.clear(A.amb(S.place, turn)); const base = A.P[S.place].base, t = show ? Math.max(0, show.t - 0.3) : 0, d = show && phase === 'show' && show.t > 0.3 ? DANCE[show.k] : null;
    S.ms.forEach((m, i) => {
      const s = seat(m), q = d ? d.f(order.indexOf(i), show.l < 1 ? t * 1.6 : t, S.ms.length) : {}, on = lit[i] > 0.5, b = phase === 'play' ? Math.sin(pop[i] * 9) * pop[i] * 0.09 : 0;
      const o = { x: s.x + (q.dx || 0) * s.h, y: s.y, h: s.h, a: st.a[i] + (q.a || 0), z: 0.55 - m.r * 0.4, t: q.bare && !(q.keep && m.t !== 'tsure') ? null : m.t, skin: skinAt(i), lit: lit[i] * (0.85 + flash * 0.15), base, smile: on, mouth: q.mouth, extra: q.extra, body: q.body, roll: q.roll, up: q.up, sx: (q.sx || 1) * (1 + b), sy: (q.sy || 1) * (1 - b) };
      gl.draw(o); if (q.smoke && Math.random() < 0.6) parts.push({ x: s.x + (Math.random() - 0.5) * s.h * 0.4, y: s.y - (q.up || 0) * s.h, vx: (Math.random() - 0.5) * 90, vy: 40, g: 0, t: 0, l: 0.7, r: 9, c: '#ffffffb0', puff: 1 }); if (q.beam) beams.push([o, i]);
    });
  }
  let beams = [];
  function drawTop(now) {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); const play = phase === 'play';
    for (const [o, i] of beams) { for (const e of [-1, 1]) { const x = o.x + (Math.sin(o.a) * 0.18 + e * 0.1 * Math.cos(o.a)) * o.h, y = o.y - 0.63 * o.h, l = H * 1.2, a = Math.PI / 2 - Math.sin(o.a) * 1.1 + e * 0.05; cx.strokeStyle = `hsl(${(i * 60 + now * 0.4) % 360} 95% 62%)`; cx.lineCap = 'round'; cx.lineWidth = o.h * 0.06; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); cx.stroke(); cx.strokeStyle = '#fff'; cx.lineWidth = o.h * 0.025; cx.stroke(); } } beams = [];
    if (play && S.whirl) { const x = px(S.whirl[0]), y = py(S.whirl[1]); cx.lineCap = 'round'; for (const [c, w] of [['#fff', 6.5], ['#e8334a', 3.2]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (let a = 0; a < 15; a += 0.3) cx.lineTo(x + Math.cos(a) * a * 1.8, y + Math.sin(a) * a * 1.8); cx.stroke(); } }
    if (play && S.ring) { const x = px(S.ring[0]), y = py(S.ring[1]); for (const r of [6, 14, 22]) for (const [c, w] of [['#fff', 5.5], ['#2f7fe0', 2.6]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.stroke(); } }
    if (play) S.ms.forEach((m, i) => {   // 台の前の札。向く方向
      if (!m.to) return; const s = seat(m), w = Math.max(40, s.h * 0.34), h = w * 0.58, x = s.x, y = s.y + s.h * 0.05; rr(x - w / 2, y - h / 2, w, h, 6, st.ok[i] ? '#ffe04a' : '#fff6df', '#5a3a26', 2.5);
      if (Math.abs(m.to) > 3) text('うしろ', x, y + 1, Math.min(14, w * 0.3), '#5a3a26'); else { const g = m.to > 0 ? 1 : -1, z = h * 0.3; cx.fillStyle = '#c23a2c'; cx.beginPath(); cx.moveTo(x + g * w * 0.32, y); cx.lineTo(x, y - z); cx.lineTo(x, y - z * 0.4); cx.lineTo(x - g * w * 0.3, y - z * 0.4); cx.lineTo(x - g * w * 0.3, y + z * 0.4); cx.lineTo(x, y + z * 0.4); cx.lineTo(x, y + z); cx.closePath(); cx.fill(); }
    });
    if (play && hint) { const [x, y, r] = hintAt(); cx.beginPath(); cx.ellipse(px(x), py(y), r * (W - PADX * 2), r * (H - PADY * 2), 0, 0, TAU); cx.fillStyle = '#ffe04a38'; cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 6; cx.stroke(); cx.strokeStyle = '#f0a800'; cx.lineWidth = 3; cx.setLineDash([9, 7]); cx.stroke(); cx.setLineDash([]); }
    for (const p of parts) { cx.globalAlpha = Math.min(1, (p.l - p.t) * 2.2); if (p.puff) A.oval(cx, p.x, p.y, p.r * (1 + p.t * 2), p.r * (1 + p.t * 2), p.c); else { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.t * 7 + p.r); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); cx.restore(); } } cx.globalAlpha = 1;
    if (play) { const x = px(st.p[0]), y = py(st.p[1]), r = grab !== null ? 32 : 13; cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fillStyle = '#ffffff40'; cx.fill(); cx.strokeStyle = '#2b3a40a0'; cx.lineWidth = 5; cx.stroke(); cx.strokeStyle = '#fff'; cx.lineWidth = 2.6; cx.stroke(); A.oval(cx, x, y, 3, 3, '#fff'); }   // 指の場所のしるし
    if (show && phase === 'show' && show.l > 1 && show.t < 1.3) { const q = back(show.t / 0.3); text('そろった！', W / 2, H * 0.13, cl(W * 0.115, 30, 54) * Math.max(0.01, q), '#ffd23f', '#5a2f1c'); }
    if (play && mode === 'stage' && !started && S.n <= 2) coach(now);
  }
  function coach(now) {
    const t = S.n === 1 ? '画面をなぞると、モアイが回ります' : 'モアイ全員を、こっちに向けましょう'; cx.font = `800 15px ${FONT}`; const w = cx.measureText(t).width + 30, y = H * 0.13; rr(W / 2 - w / 2, y - 18, w, 36, 18, '#b5432b', '#fff', 3); text(t, W / 2, y + 1, 15, '#fff');
    const k = Math.sin(now / 520) * 0.24, x = px(0.5 + k), q = py(0.93); cx.strokeStyle = '#ffffffc0'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(px(0.24), q + 4); cx.lineTo(px(0.76), q + 4); cx.stroke(); A.oval(cx, x, q + 4, 13, 13, '#ffffffe8'); A.oval(cx, x, q + 4, 8, 8, '#b5432b');
  }
  function drawLinks() {   // まねっこモアイの線。モアイのうしろ（背景の上）に描く
    const c = bk.getContext('2d'), key = S.n + '|' + S.seed; if (bgKey.endsWith('#' + key)) return; bgKey = ''; drawBack(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.ms.forEach((m) => { const s = seat(m); A.oval(c, s.x + s.h * 0.05, s.y + s.h * 0.11, s.h * 0.4, s.h * 0.075, '#00000030'); }); c.lineCap = 'round';
    S.ms.forEach((m) => { if (m.on === undefined) return; const a = seat(m), b = seat(S.ms[m.on]); for (const [f, w, l] of [['#fff', 7, []], ['#26262e', 3.5, [9, 7]]]) { c.strokeStyle = f; c.lineWidth = w; c.setLineDash(l); c.beginPath(); c.moveTo(a.x, a.y + a.h * 0.07); c.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 34, b.x, b.y + b.h * 0.07); c.stroke(); } c.setLineDash([]); }); bgKey += '#' + key;
  }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (!S || !W) return; update(dt); if (!due(now)) return; drawLinks(); drawGL(); drawTop(now);
  }
  // 説明やメニューに出す、モアイの絵（立体の画面で1回描いて写す）
  const pics = new Map();
  function pic(t, z, skin) {
    const k = `${t}|${z}|${skin}`; let c = pics.get(k); if (!c) { c = document.createElement('canvas'); c.width = c.height = z * 2; if (gl && !gl.lost) { const w = $('stone'); gl.size(z, z, 2); gl.clear(); gl.draw({ x: z / 2, y: z * 0.89, h: z * (t === 'yoko' ? 0.76 : 0.63), a: -0.35, z: 0, t, skin, lit: 0.25, base: '#d3bd8d' }); c.getContext('2d').drawImage(w, 0, 0); gl.size(W || 10, H || 10, Math.min(dpr, 1.75)); drawnAt = 0; } pics.set(k, c); }
    const o = document.createElement('canvas'); o.width = o.height = z * 2; o.style.cssText = `width:${z}px;height:${z}px;display:block;margin:0 auto`; o.getContext('2d').drawImage(c, 0, 0); return o;
  }

  // ---------- ダイアログ ----------
  let acts = {};
  function ask(html, a) { card.innerHTML = html; acts = a; card.querySelectorAll('[data-p]').forEach((e) => { const [t, z, s] = e.dataset.p.split('|'); e.replaceWith(pic(t, +z, s === undefined ? save.skin : +s)); }); sheet.hidden = false; card.scrollTop = 0; grab = null; drawnAt = 0; }
  function shut() { sheet.hidden = true; drawnAt = 0; }
  card.addEventListener('click', (e) => { const q = e.target.closest('[data-a]'); if (!q || q.disabled) return; const f = acts[q.dataset.a]; if (f) { snd('tap'); holdBack(); f(q.dataset.v, q); } });
  let toastT = 0; function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1300 + t.length * 55); }
  const backBtn = '<div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>';
  function resume() { shut(); went = true; if (phase === 'over' || (phase === 'done' && panel.hidden)) begin(save.cur); else if (phase === 'play') news(); }
  function showMenu(first) {
    menuFirst = first; const n = cleared(), open = n >= 8; if (phase === 'play') persist();
    ask(`<div class="title"><span data-p="tate|74"></span><span data-p="yoko|96"></span><span data-p="naname|74"></span></div><h2>${first ? 'こっちむいてモアイ' : 'メニュー'}</h2>${n ? `<p class="sub">★ ${total()}こ　／　クリアしたステージ ${n}</p>` : '<p>画面をなぞって、モアイ全員をこっちに向けましょう。</p>'}<div class="btns"><button type="button" class="main" data-a="go">${n || started ? 'つづきから' : 'はじめる'}${n ? `<small>${mode === 'run' && phase === 'play' ? 'れんぞくチャレンジ' : 'ステージ ' + (S ? S.n : save.cur)}</small>` : ''}</button><button type="button" data-a="run" ${open ? '' : 'disabled'}>れんぞくチャレンジ<small>${open ? `いちばんの記録　${save.best}回` : 'ステージ8をクリアすると遊べます'}</small></button><div class="two">${n ? '<button type="button" data-a="list">ステージをえらぶ</button><button type="button" data-a="first">はじめから</button>' : ''}<button type="button" data-a="skin">着せかえ</button><button type="button" data-a="book">モアイずかん</button><button type="button" data-a="help">あそびかた</button><button type="button" data-a="sound">音　${save.sound ? 'あり' : 'なし'}</button></div>${accountBtn()}</div>`, {
      go: resume, run: startRun, list: () => showList(0, true), skin: () => showSkin(0), book: showBook, help: showHelp, account: accountAct,
      first: () => ask('<h2>はじめから遊びますか？</h2><p>ステージ1から始めます。集めた星・着せかえ・記録は、そのまま残ります。</p><div class="btns"><button type="button" class="main" data-a="ok">ステージ1から始める</button><button type="button" data-a="no">やめる</button></div>', { ok: () => { shut(); begin(1); }, no: () => showMenu(first) }),
      sound: () => { save.sound = !save.sound; persist(); snd('tap'); showMenu(first); }
    });
  }
  function showHelp() { ask(`<h2>あそびかた</h2><ul class="help"><li>画面をなぞると、モアイたちが回ります。指の場所によって、向きが変わります。</li><li><b>全員がこっちを向く場所</b>が、どこかに必ずあります。ゆっくり動かしてさがしましょう。</li><li>こっちを向くと、モアイと台が明るくなります。</li><li>回り方は、モアイによってちがいます。くせは「モアイずかん」で見られます。</li><li>早くそろえるほど、星がふえます。時間切れはありません。</li><li>星がたまると、着せかえがふえます。</li></ul><h3>こつ</h3><p class="sub" style="text-align:left">まず1体がこっちを向く場所を見つけて、その向きを保ったまま動ける方向をさがすと、次のモアイもそろえやすくなります。</p>${backBtn}`, { back: () => showMenu(menuFirst) }); }
  function showBook() { const far = Math.max(cleared() + 1, save.cur); ask(`<h2>モアイずかん</h2><div class="kinds">${Object.entries(E.T).map(([k, t]) => (k === 'yoko' || save.seen[k] ? `<div><span data-p="${k}|64"></span><span><b>${t.n}</b>${t.d}</span></div>` : `<div><span class="q">？</span><span><b>？？？</b>${far < t.at ? `ステージ${t.at}から出てきます。` : 'もうすぐ出てきます。'}</span></div>`)).join('')}</div><h3>おどり　${Object.keys(save.danced).length} / ${Object.keys(DANCE).length}</h3><p class="sub">${Object.entries(DANCE).map(([k, d]) => (save.danced[k] ? d.n : '？？？')).join('・')}</p>${backBtn}`, { back: () => showMenu(menuFirst) }); }
  function showSkin(top) {
    const have = total(); let n = 0; while (G3.skin(n)[4] <= have) n++; const m = n + 4;
    ask(`<h2>着せかえ</h2><p class="sub">★ ${have}こ　星がたまると、終わりなくふえます。</p><div class="grid">${Array.from({ length: m }, (_, i) => { const s = G3.skin(i), ok = i < n; return `<button type="button" data-a="set" data-v="${i}" ${ok ? '' : 'disabled'} class="${ok && !save.mix && save.skin === i ? 'cur' : ''}">${ok ? `<span data-p="yoko|62|${i}"></span>${s[0]}` : `<span class="q">？</span>★ ${s[4]}こ`}</button>`; }).join('')}</div>${n > 1 ? `<div class="btns"><button type="button" data-a="mix">${save.mix ? '全員おなじにする' : 'まぜこぜにする'}</button></div>` : ''}${backBtn}`, { set: (v) => { save.skin = +v; save.mix = false; persist(); showSkin(card.scrollTop); }, mix: () => { save.mix = !save.mix; persist(); showSkin(card.scrollTop); }, back: () => showMenu(menuFirst) }); card.scrollTop = top || 0;
  }
  let listMenu = false;
  function showList(pg, menu) {
    if (menu !== undefined) listMenu = menu; const n = cleared(), here = Math.floor((Math.min(save.cur, n + 1) - 1) / 20), q = pg || here + 1, f = (q - 1) * 20 + 1;
    ask(`<h2>ステージをえらぶ</h2><div class="pager"><button type="button" data-a="pg" data-v="${q - 1}" ${q < 2 ? 'disabled' : ''}>まえ</button><span>${f}〜${f + 19}</span><button type="button" data-a="pg" data-v="${q + 1}">つぎ</button></div><div class="stages">${Array.from({ length: 20 }, (_, i) => { const k = f + i, s = starOf(k); return `<button type="button" data-a="st" data-v="${k}" ${k > n + 1 ? 'disabled' : ''} class="${k === (S && S.n) && mode === 'stage' ? 'cur' : ''}">${k}<small>${s ? '★'.repeat(s) : k === n + 1 ? 'つぎ' : '―'}</small></button>`; }).join('')}</div><p class="sub">ステージは、この先もずっと続きます。</p>${backBtn}`, { pg: (v) => showList(+v), st: (v) => { shut(); begin(+v); }, back: () => (listMenu ? showMenu(menuFirst) : shut()) });
  }
  $('menuBtn').onclick = () => { snd('tap'); showMenu(false); }; $('listBtn').onclick = () => { snd('tap'); showList(0, false); };

  // ---------- 「戻る」で、まちがえて閉じないようにする ----------
  let held = false;
  function holdBack() { if (held) return; try { history.pushState({ moai: 1 }, ''); held = true; } catch (e) { /* なくてもよい */ } }
  window.addEventListener('popstate', () => { if (!held) return; held = false; if (sheet.hidden) { grab = null; showMenu(false); } else history.back(); });

  // ---------- アカウントへの保存（端末やアプリをまたいでも続きから遊べる。使えないときはこの端末だけ） ----------
  // 遊んでいる間は30秒に1回まで（無料の範囲で長く使えるように）。そろったときと、画面を閉じたときは、すぐに保存する
  const CLOUD_EVERY = 30000;
  let ready = false, bootFresh = false, cloudRef = null, cloudBusy = false, cloudDirty = false, cloudTimer = 0, cloudRush = false;
  function cloudQueue() { if (!cloudRef) return; cloudDirty = true; if (!cloudTimer) cloudTimer = setTimeout(cloudSave, CLOUD_EVERY); }
  function cloudNow() { if (!cloudRef || !cloudDirty) return; cloudRush = true; if (cloudBusy) return; clearTimeout(cloudTimer); cloudTimer = 0; cloudSave(); }
  async function cloudSave() {
    cloudTimer = 0; if (!cloudRef || cloudBusy || !cloudDirty) return; cloudBusy = true; cloudDirty = false; cloudRush = false; let ok = true;
    try { await cloudRef.set({ save: JSON.stringify(save), at: save.at || Date.now() }); } catch (e) { cloudDirty = true; ok = false; }
    cloudBusy = false; if (cloudDirty && !cloudTimer) cloudTimer = setTimeout(cloudSave, ok && cloudRush ? 0 : CLOUD_EVERY);
  }
  async function openCloud() {
    if (window.SiteCloud) return window.SiteCloud.open('moai'); if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return null; const id = await user.id(); return id ? db.doc('data/users/' + id + '/moai') : null;
  }
  const progress = (x) => String(x.stars || '').length * 100 + [...String(x.stars || '')].reduce((a, c) => a + +c, 0) + (x.best || 0);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function cloudInit(login) {
    try {
      const ref = await openCloud(); if (!ref) return; let timer = 0;
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), 10000); })]); clearTimeout(timer);
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return;   // 保存があるか分からないときは、上書きしない
      if (snap.exists) {
        let remote = null; try { remote = JSON.parse(snap.data().save); } catch (e) { remote = null; }
        const newer = remote && (remote.at || 0) > (save.at || 0), ahead = remote && (progress(remote) > progress(save) || (progress(remote) === progress(save) && newer));
        if (remote && remote.v === 1 && (login ? ahead : bootFresh || newer)) { while (went && sheet.hidden) await sleep(200); save = merge(remote); localSave(); open(); showMenu(true); toast('続きを読み込みました'); }
      }
      cloudRef = ref; if (save.at) { cloudDirty = true; cloudSave(); } if (login) toast('ログインしました');
    } catch (e) { /* アカウントに保存できないときは、この端末だけで続ける */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cloudNow(); }); window.addEventListener('pagehide', cloudNow);
  if (window.SiteCloud) window.SiteCloud.onChange((signed) => { cloudRef = null; if (signed && ready) cloudInit(true); if (!sheet.hidden && card.querySelector('[data-a=account]')) showMenu(menuFirst); });
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function accountBtn() { const c = window.SiteCloud; return c ? `<button type="button" data-a="account">${c.signedIn() ? 'ログアウト（' + esc(c.name() || 'ログイン中') + '）' : 'Googleでログインして保存'}</button>` : ''; }
  async function accountAct() { const c = window.SiteCloud; try { if (c.signedIn()) { await c.signOut(); toast('ログアウトしました'); } else await c.signIn(); } catch (e) { toast('ログインできませんでした'); } }

  // ---------- はじまり ----------
  function open() { const k = save.game; begin(k ? k.n : save.cur, { keep: k }); went = false; }
  function start(data) {
    let s = data && data.save; if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true; const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
    layout(); open(); new ResizeObserver(layout).observe($('table')); if (gl) gl.onback = () => { pics.clear(); drawnAt = 0; }; if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { drawnAt = 0; });
    if (!gl) { ask('<h2>表示できませんでした</h2><p>このブラウザでは、立体の絵を出せないようです。別のブラウザでお試しください。</p>', {}); return; }
    requestAnimationFrame(frame); showMenu(true); ready = true; cloudInit(); setTimeout(() => gl.warm(), 400);
  }
  const hot = window.claude && window.claude.hot; if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
