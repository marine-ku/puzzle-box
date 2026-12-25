// ぱくぱくホール：画面（three.js での3D描画・操作・音・保存）
(() => {
  'use strict';
  let restT = 0;   // 音がしばらく鳴らないときは、音の装置を休ませる
  const E = window.Engine, Models = window.Models, T = window.THREE;
  const $ = (id) => document.getElementById(id);
  const KEY = 'pakupaku-hole-v1', TAU = Math.PI * 2, PER = 6;   // PER：星いくつで、穴のきせかえが1つ増えるか
  const up0 = () => ({ size: 0, speed: 0, magnet: 0, time: 0 });
  const fresh = () => ({ v: 1, sound: true, mode: 'level', level: 1, stars: {}, told: {}, games: { level: null, daily: null, free: null, battle: null }, coin: 0, ups: up0(), skin: 0, pace: 1, book: {},
    daily: { stars: 0, streak: 0, last: '', days: 0, total: 0 }, battle: { wins: 0, plays: 0, best: 0 }, stats: { cleared: 0, eaten: 0, whole: 0, big: 1 }, at: 0 });
  let save = fresh(), st = null, busy = false;

  // ---------- 日づけ ----------
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const today = () => dayOf(new Date());
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayOf(d); };
  const dayLabel = (s) => { const [, m, d] = s.split('-'); return +m + '/' + +d; };

  // ---------- 保存 ----------
  const live = (g) => g && g.status === 'play';
  function syncCur() { if (live(st)) { save.games[st.mode] = E.pack(st); save.mode = st.mode; } }
  function persist() { syncCur(); if (ready) save.at = Date.now(); localSave(); if (ready) cloudQueue(); }
  function localSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても遊べる */ } }
  function merge(s) {
    const out = Object.assign(fresh(), s); if (!PACES[out.pace]) out.pace = 1;
    for (const k of ['daily', 'battle', 'stats', 'games', 'stars', 'told', 'ups', 'book']) out[k] = Object.assign(fresh()[k], s[k] || {});
    for (const k of Object.keys(out.games)) if (!E.valid(out.games[k]) || out.games[k].mode !== k) out.games[k] = null;
    return out;
  }

  // ---------- 穴のきせかえ：[名前, ふちの色1, ふちの色2, 模様の数, 中の色] ----------
  const SKINS = [['むらさき', '#8a5cf0', '#8a5cf0', 0, '#4a2c9c'], ['いちご', '#ff4f6d', '#ffd9df', 12, '#a01a38'], ['そら', '#3f9bf5', '#3f9bf5', 0, '#174c98'], ['しましま', '#ffffff', '#ff5d6e', 16, '#8a2038'], ['レモン', '#ffd83f', '#fff6b8', 12, '#a87a00'], ['わかば', '#58c862', '#58c862', 0, '#1f6a30'], ['みつばち', '#ffc926', '#33302a', 14, '#5a4200'], ['さくら', '#ffb0cd', '#ffe6f0', 10, '#b04a74'],
    ['うみ', '#2fc4cf', '#d8fbff', 16, '#0c5f70'], ['ドーナツ', '#ff96bb', '#8a5a34', 20, '#5a3318'], ['みかん', '#ff9636', '#ffe0b8', 10, '#a34a08'], ['すいか', '#3fa24a', '#1f5f2c', 18, '#c02f45'], ['チェッカー', '#ffffff', '#2a2d35', 20, '#20222a'], ['ぶどう', '#7a3fc4', '#c9a0f5', 14, '#3a1470'], ['よぞら', '#26306e', '#ffe05a', 24, '#0d1238'], ['ミント', '#8fead0', '#ffffff', 12, '#1c7a62'],
    ['マグマ', '#ff5a1f', '#ffd23f', 18, '#8a1a00'], ['こおり', '#bfeeff', '#ffffff', 10, '#3a7fae'], ['チョコ', '#6d4127', '#c98d55', 12, '#331a0c'], ['キャンディ', '#ff6fb0', '#7fe0ff', 16, '#7a2a7a'], ['きん', '#f5bd2a', '#fff3a8', 24, '#8a5c00'], ['ぎん', '#c3cbd8', '#ffffff', 24, '#4a5568'], ['うちゅう', '#1b1a42', '#b57af0', 20, '#05041a'], ['にじ', 'rainbow', '', 24, '#3a2a6a']];
  const RIVAL = ['#ff5a66', '#3f97f0', '#ffb52e', '#46b85a', '#ff7fb8'];

  // ---------- 3Dの準備 ----------
  const cv = $('board'), fx = $('fx'), ctx = fx.getContext('2d');
  let W = 0, H = 0, dpr = 1, R3 = null, scene, cam, sun, ground, outer, quality = 0;
  const uH = { value: Array.from({ length: 6 }, () => new T.Vector3(0, 0, 0)) };
  const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (c) { g.fillStyle = c; g.fill(); } };
  // 地面：穴の所だけ描かない
  function holed(m) { m.onBeforeCompile = (s) => { s.uniforms.uH = uH; s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;'); s.fragmentShader = 'uniform vec3 uH[6];\nvarying vec2 vW;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nfor (int i = 0; i < 6; i++) { if (distance(vW, uH[i].xy) < uH[i].z) discard; }'); }; return m; }
  // 物：'*' の所だけ物ごとの色をかけ、穴の中へ落ちるほど暗くする
  const objMat = new T.MeshLambertMaterial({ vertexColors: true });
  objMat.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float tint;\nvarying float vY;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nvColor *= mix(vec3(1.0), instanceColor, tint);\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;\n#else\nvY = 1.0;\n#endif');
    s.fragmentShader = 'varying float vY;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= clamp(1.0 + vY * 0.16, 0.12, 1.0);');
  };
  const geo = {}, meshes = {}, tintC = Models.TINT.map((c) => new T.Color(c));
  const geoOf = (k) => geo[k] || (geo[k] = Models.build(E.KINDS[k][0]));
  function boot3() {
    R3 = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(42, 1, 1, 600);
    scene.add(new T.HemisphereLight('#ffffff', '#b9a68c', 2.1)); sun = new T.DirectionalLight('#fff3dc', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target);
    outer = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), holed(new T.MeshLambertMaterial({ color: '#7cc96a' }))); outer.position.y = -0.06; scene.add(outer);
    ground = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), holed(new T.MeshLambertMaterial({ color: '#fff' }))); ground.receiveShadow = true; scene.add(ground);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('画面を作りなおしています'); });
  }
  // 地面の色：[まわり, 区画, 区画のもよう, 歩道, 道, 線]
  const LAND = [['#8ccf74', '#9edb84', '#8fd074', '#e6ddcf', '#7b8494', '#fff'], ['#8cc65f', '#c9b06a', '#b89a54', '#dccba0', '#a98a5c', '#e8d3a4'], ['#3fb2e0', '#f6e0a6', '#ecd08c', '#fff0cc', '#c9b592', '#fff'], ['#dcecf6', '#f7fbff', '#e2eff8', '#c9d9e6', '#94a5b8', '#fff'], ['#3f8f6a', '#79c98a', '#68ba7a', '#ffdca8', '#a8707e', '#ffe9a0'], ['#4a4a74', '#a7a6c4', '#918fb2', '#c9c8e0', '#5c5c86', '#ffd86a']];
  function paintGround() {
    const w = st.w, L = LAND[st.theme], S = w.half * 2, px = Math.min(2048, Math.round(S * 16)), k = px / S, c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), rnd = E.rng(st.seed + 9);
    g.scale(k, k); g.translate(w.half, w.half); g.fillStyle = L[4]; g.fillRect(-w.half, -w.half, S, S);
    const B = E.PITCH - E.ROAD;
    g.strokeStyle = L[5]; g.lineWidth = 0.22; g.setLineDash([1.5, 1.5]); for (let i = 0; i <= w.n; i++) { const p = (i - w.n / 2) * E.PITCH; g.beginPath(); g.moveTo(p, -w.half); g.lineTo(p, w.half); g.moveTo(-w.half, p); g.lineTo(w.half, p); g.stroke(); } g.setLineDash([]);
    for (const b of w.blocks) {
      rr(g, b.x - B / 2 - 0.7, b.z - B / 2 - 0.7, B + 1.4, B + 1.4, 1.6, L[3]); rr(g, b.x - B / 2 + 0.5, b.z - B / 2 + 0.5, B - 1, B - 1, 1.1, b.type === 'lot' ? L[4] : L[1]);
      g.save(); g.clip(); g.fillStyle = L[2];
      if (b.type === 'lot') { g.strokeStyle = L[5]; g.lineWidth = 0.16; for (let q = 0; q <= 4; q++) { g.beginPath(); g.moveTo(b.x - 8 + q * 4, b.z - 6); g.lineTo(b.x - 8 + q * 4, b.z - 2); g.moveTo(b.x - 8 + q * 4, b.z + 1.4); g.lineTo(b.x - 8 + q * 4, b.z + 5.4); g.stroke(); } }
      else if (st.theme === 1 && b.type !== 'homes') for (let q = -10; q < 10; q += 1.6) g.fillRect(b.x - 10, b.z + q, 20, 0.7);
      else for (let q = 0; q < 16; q++) { g.beginPath(); g.ellipse(b.x + (rnd() - 0.5) * B, b.z + (rnd() - 0.5) * B, 0.6 + rnd() * 2, 0.4 + rnd() * 1.2, 0, 0, TAU); g.fill(); }
      if (b.type === 'park' || b.type === 'big') { g.beginPath(); g.arc(b.x, b.z, 4.2, 0, TAU); g.fillStyle = L[3]; g.fill(); g.fillRect(b.x - 1.1, b.z - 12, 2.2, 24); g.fillRect(b.x - 12, b.z - 1.1, 24, 2.2); }
      g.restore();
    }
    // 横断歩道
    g.fillStyle = L[5]; for (let i = 1; i < w.n; i++) for (let j = 1; j < w.n; j++) { const x = (i - w.n / 2) * E.PITCH, z = (j - w.n / 2) * E.PITCH; for (let q = -2; q <= 2; q++) { g.fillRect(x + q * 1.05 - 0.3, z + 3.5, 0.6, 1.8); g.fillRect(x + q * 1.05 - 0.3, z - 5.3, 0.6, 1.8); g.fillRect(x + 3.5, z + q * 1.05 - 0.3, 1.8, 0.6); g.fillRect(x - 5.3, z + q * 1.05 - 0.3, 1.8, 0.6); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, R3.capabilities.getMaxAnisotropy()); const m = ground.material; if (m.map) m.map.dispose(); const first = !m.map; m.map = t; if (first) m.needsUpdate = true;
    ground.scale.set(S, 1, S); outer.material.color.set(L[0]); scene.background = new T.Color(L[0]); document.documentElement.style.setProperty('--bg', ['#35506e', '#5d4a26', '#1f6d92', '#4c6a88', '#6a3350', '#26244c'][st.theme]);
  }
  // 穴の見た目
  let holes3 = [];
  function hole3(skin) {
    const [, a, b, n, inn] = skin, grp = new T.Group(), N = 72, rim = new T.RingGeometry(0.985, 1.1, N, 1).rotateX(-Math.PI / 2).toNonIndexed(), cs = [], c1 = new T.Color(a === 'rainbow' ? '#fff' : a), c2 = new T.Color(b || '#fff'), cc = new T.Color(), cnt = rim.attributes.position.count;
    for (let i = 0; i < cnt; i++) { const f = Math.floor(i / 6) / N; if (a === 'rainbow') cc.setHSL(f, 0.95, 0.6); else cc.copy(n && Math.floor(f * n) % 2 ? c2 : c1); cs.push(cc.r, cc.g, cc.b); }
    rim.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); const m1 = new T.Mesh(rim, new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m1.position.y = 0.03;
    const cy = new T.CylinderGeometry(1, 0.94, 1, 40, 5, true); cy.translate(0, -0.5, 0); const q = [], top = new T.Color(inn), P = cy.attributes.position; for (let i = 0; i < P.count; i++) { const d = Math.pow(1 + P.getY(i), 1.5); q.push(top.r * d + 0.004, top.g * d + 0.003, top.b * d + 0.008); } cy.setAttribute('color', new T.Float32BufferAttribute(q, 3));
    const m2 = new T.Mesh(cy, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })), m3 = new T.Mesh(new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#050308' })); m3.position.y = -1;
    // 建物のかげに入っても、穴の場所が分かるように
    const m4 = new T.Mesh(rim, new T.MeshBasicMaterial({ color: a === 'rainbow' ? '#fff' : a, transparent: true, opacity: 0.4, depthTest: false })); m4.renderOrder = 5; m4.position.y = 0.03;
    grp.add(m1, m2, m3, m4); grp.userData.dig = [m2, m3]; return grp;
  }
  function dropHoles() { for (const h of holes3) { scene.remove(h); h.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); } holes3 = []; }
  function build3() {
    for (const k in meshes) { scene.remove(meshes[k]); meshes[k].dispose(); delete meshes[k]; } dropHoles();
    const cnt = {}; for (const o of st.w.objs) if (o.s < 2 || st.mode === 'battle') cnt[o.k] = (cnt[o.k] || 0) + 1;
    for (const k in cnt) { const m = new T.InstancedMesh(geoOf(+k), objMat, cnt[k]); m.userData.k = +k; m.setColorAt(0, tintC[0]); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); meshes[k] = m; }
    for (const o of st.w.objs) o.m = null; skinHoles(); paintGround(); camD = 0;
  }
  function skinHoles() { dropHoles(); st.holes.forEach((h, i) => { const g = hole3(i ? ['', RIVAL[i - 1], '#ffffff', 0, '#33333f'] : SKINS[save.skin]); holes3.push(g); scene.add(g); }); }
  const M4 = new T.Matrix4(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), V1 = new T.Vector3(), V2 = new T.Vector3(1, 1, 1), YA = new T.Vector3(0, 1, 0);
  function matOf(o) {
    const a = o.s ? o.a : o.w || 0; Q1.setFromAxisAngle(YA, o.rot); V1.set(o.x, o.y || 0, o.z);
    if (a) { const r = E.KINDS[o.k][3] * 0.7, k = o.s ? Math.max(0, 1 - (o.a || 0)) : 1; V2.set(o.az, 0, -o.ax).normalize(); Q2.setFromAxisAngle(V2, a); Q1.premultiply(Q2); const s = Math.sin(a), c = Math.cos(a); V1.x += o.ax * r * (1 - c) * k; V1.z += o.az * r * (1 - c) * k; V1.y += r * s * k * 0.6; }
    V2.set(1, 1, 1); M4.compose(V1, Q1, V2); if (!o.m) o.m = new Float32Array(16); o.m.set(M4.elements);
  }
  let camD = 0, camX = 0, camZ = 0, shake = 0;
  const wantD = () => { const h = st.holes[0], base = 15 + h.r * 8.2; return base * Math.max(1, Math.min(1.25, 0.62 / (W / H))) * (W > H ? 0.85 : 1); };
  function render(dt) {
    const h = st.holes[0], D = wantD(); if (!camD) { camD = D; camX = h.x; camZ = h.z; } const k = Math.min(1, dt * 6); camD += (D - camD) * Math.min(1, dt * 2.2); camX += (h.x - camX) * k; camZ += (h.z - camZ) * k;
    cam.position.set(camX, camD * 0.8, camZ + camD * 0.62); cam.lookAt(camX, 0, camZ - camD * 0.02); cam.updateMatrixWorld();
    sun.target.position.set(camX, 0, camZ); sun.position.set(camX - camD * 0.45, camD * 1.1, camZ + camD * 0.3); const sc = sun.shadow.camera, q = camD * 0.62; if (Math.abs(sc.right - q) > 0.4) { sc.left = -q; sc.right = q; sc.top = q; sc.bottom = -q; sc.near = 1; sc.far = camD * 3; sc.updateProjectionMatrix(); }
    st.holes.forEach((z, i) => { const g = holes3[i], on = !(z.dead > 0) && !(z.safe > st.t && i && Math.sin(clock * 20) > 0.3); g.visible = on; uH.value[i].set(z.x, z.z, z.dead > 0 ? 0 : z.r); const s = z.r * (1 + (bump[i] || 0) * 0.12); g.position.set(z.x, 0, z.z); g.scale.set(s, 1, s); const d = E.depth(z); g.userData.dig[0].scale.y = d; g.userData.dig[1].position.y = -d; });
    for (let i = st.holes.length; i < 6; i++) uH.value[i].z = 0;
    // 画面に入る物だけを並べる
    for (const k in meshes) meshes[k].count = 0;
    const hw = camD * 0.8 * Math.max(0.55, W / H), zN = camZ + camD * 0.5, zF = camZ - camD * 1.05;
    for (const o of st.w.objs) {
      if (o.s === 2) continue; const m = meshes[o.k], r = E.KINDS[o.k][3] + E.KINDS[o.k][4] * 0.6; if (o.x < camX - hw - r || o.x > camX + hw + r || o.z > zN + r * 1.3 || o.z < zF - r) { if (o.mv || o.done) o.m = null; continue; }
      if (!o.m || o.s || o.w || o.mv || o.done) { matOf(o); o.mv = 0; o.done = 0; }
      const i = m.count++; m.instanceMatrix.array.set(o.m, i * 16); const c = tintC[o.v]; m.instanceColor.array[i * 3] = c.r; m.instanceColor.array[i * 3 + 1] = c.g; m.instanceColor.array[i * 3 + 2] = c.b;
    }
    for (const k in meshes) { const m = meshes[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    R3.render(scene, cam);
  }
  // 小さな絵（お題・図鑑用）
  const pics = {};
  let pScene = null;
  function picOf(k) {
    if (pics[k]) return pics[k];
    if (!pScene) { pScene = new T.Scene(); pScene.add(new T.HemisphereLight('#ffffff', '#cbb79c', 2.4)); const l = new T.DirectionalLight('#fff3dc', 2.4); l.position.set(-2, 4, 3); pScene.add(l); }
    const K = E.KINDS[k], g = geoOf(k), m = new T.InstancedMesh(g, objMat, 1), c = document.createElement('canvas'); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, tintC[k % 6]); m.frustumCulled = false; pScene.add(m); g.computeBoundingSphere();
    const s = g.boundingSphere, pc = new T.PerspectiveCamera(30, 1, 0.1, 200), d = s.radius * 4.1; pc.position.set(s.center.x + d * 0.42, s.center.y + d * 0.42, s.center.z + d * 0.8); pc.lookAt(s.center); c.width = c.height = 144;
    const pr = R3.getPixelRatio(); R3.setPixelRatio(1); R3.setSize(144, 144, false); R3.setClearAlpha(0); pc.updateMatrixWorld(); const bg = pScene.background; R3.setClearColor('#f4ecff', 1); R3.render(pScene, pc); c.getContext('2d').drawImage(cv, 0, 0, 144, 144); pScene.background = bg; pScene.remove(m); m.dispose(); R3.setPixelRatio(pr); R3.setSize(W, H, false);
    return (pics[k] = c);
  }
  function layout() {
    const r = $('table').getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 3);
    drawnAt = 0; fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr); if (!R3) return; R3.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1.5, 1.1, 0.8][quality])); R3.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
  }

  // ---------- 音 ----------
  let ac = null;
  function snd(kind, n) {
    if (!save.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); clearTimeout(restT); restT = setTimeout(() => { if (ac.state === 'running') ac.suspend(); }, 12000); } catch (e) { return; }
    const t0 = ac.currentTime;
    const tone = (f, f2, dur, at, type, vol) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
    };
    if (kind === 'eat') { const f = [520, 430, 340, 250, 190, 140, 105][n] * (0.94 + Math.random() * 0.12); tone(f * 1.5, f * 0.6, 0.09 + n * 0.03, 0, 'sine', 0.13 + n * 0.02); if (n > 2) tone(90, 45, 0.2 + n * 0.04, 0, 'triangle', 0.2); }
    else if (kind === 'grow') [0, 0.06, 0.12].forEach((a, i) => tone(440 * [1, 1.26, 1.5][i], 460 * [1, 1.26, 1.5][i], 0.14, a, 'triangle', 0.14));
    else if (kind === 'gulp') { tone(500, 90, 0.35, 0, 'sawtooth', 0.09); tone(180, 60, 0.35, 0, 'sine', 0.2); }
    else if (kind === 'goal') { tone(784, 784, 0.12, 0, 'triangle', 0.15); tone(1175, 1175, 0.2, 0.09, 'triangle', 0.15); }
    else if (kind === 'tick') tone(880, 880, 0.05, 0, 'square', 0.04);
    else if (kind === 'tool') tone(520, 1040, 0.14, 0, 'sine', 0.14);
    else if (kind === 'over') [0, 0.16, 0.32].forEach((a, i) => tone(392 / (1 + i * 0.2), 370 / (1 + i * 0.2), 0.2, a, 'triangle', 0.14));
    else if (kind === 'win') [0, 0.1, 0.2, 0.3, 0.45].forEach((a, i) => { const f = 523 * [1, 1.26, 1.5, 2, 2.52][i]; tone(f, f, 0.25, a, 'triangle', 0.16); });
  }

  // ---------- 操作 ----------
  let clock = 0, stick = null, keys = {}, went = false, pops = [], parts = [], bump = [], combo = 0, comboT = 0, sec = -1, winT = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const canPlay = () => st && live(st) && !busy && sheet.hidden;
  const pos = (e) => { const r = fx.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  fx.addEventListener('pointerdown', (e) => { if (!canPlay() || stick) return; const [x, y] = pos(e); stick = { id: e.pointerId, x0: x, y0: y, x, y }; try { fx.setPointerCapture(e.pointerId); } catch (q) { /* なくてもよい */ } });
  fx.addEventListener('pointermove', (e) => { if (!stick || stick.id !== e.pointerId) return; const [x, y] = pos(e); stick.x = x; stick.y = y; const dx = x - stick.x0, dy = y - stick.y0, d = Math.hypot(dx, dy); if (d > FULL + 6) { stick.x0 = x - dx / d * (FULL + 6); stick.y0 = y - dy / d * (FULL + 6); } });
  const off = (e) => { if (stick && stick.id === e.pointerId) stick = null; };
  fx.addEventListener('pointerup', off); fx.addEventListener('pointercancel', off);
  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  document.addEventListener('keydown', (e) => { if (!KEYS[e.key] || !canPlay()) return; keys[e.key] = 1; e.preventDefault(); });
  document.addEventListener('keyup', (e) => { delete keys[e.key]; }); window.addEventListener('blur', () => { keys = {}; });
  // 指：はじめに触れた所から遠いほど速い。少しだけ動かせば、ゆっくり動く（FULL まではなすと最高速）
  const FULL = 64, PACES = [['ゆっくり', 0.52], ['ふつう', 0.72], ['はやい', 1]];
  function steer(dt) {
    const h = st.holes[0]; let x = 0, y = 0; for (const k in keys) { x += KEYS[k][0]; y += KEYS[k][1]; } const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, l = Math.hypot(dx, dy); if (l > 6) { const v = Math.max(0.05, Math.pow(Math.min(1, (l - 6) / (FULL - 6)), 1.5)); x = dx / l * v; y = dy / l * v; } }
    // 急に動きださないよう、なめらかに近づける。止まるときは早め
    const go = x || y, q = 1 - Math.exp(-dt * (go ? 11 : 20)); h.dx += (x - h.dx) * q; h.dz += (y - h.dz) * q; if (!go && Math.hypot(h.dx, h.dz) < 0.02) h.dx = h.dz = 0; if (go) went = true;
  }
  function onEvents(ev) {
    for (const e of ev) {
      if (e.t === 'eat') {
        const K = E.KINDS[e.k]; if (e.h) continue;
        save.stats.eaten++; save.book[K[0]] = (save.book[K[0]] || 0) + 1; bump[0] = Math.min(1, 0.4 + K[2] * 0.15); combo = comboT > 0 ? combo + 1 : 1; comboT = 0.7; snd('eat', K[2]); if (K[2] > 3) shake = 0.3;
        const h = st.holes[0]; pops.push({ x: h.x, z: h.z, r: h.r, t: 0, s: '+' + K[5], k: Math.min(2, 1 + K[2] * 0.14), j: (Math.random() - 0.5) * 50 }); if (pops.length > 14) pops.shift();
        const q = st.goals.find((z) => z[0] === e.k); if (q && q[2] < q[1]) { q[2]++; goalHud(); if (q[2] === q[1]) { snd('goal'); toast(`「${K[1]}」そろいました`); } }
      } else if (e.t === 'grow' && !e.h) { snd('grow'); bump[0] = 1; save.stats.big = Math.max(save.stats.big, e.lv); pops.push({ x: st.holes[0].x, z: st.holes[0].z, r: st.holes[0].r, t: 0, s: '大きくなった！', k: 1.5, j: 0, c: '#ffe14a' }); }
      else if (e.t === 'gulp') { const a = st.holes[e.h], b = st.holes[e.b]; if (!e.h || !e.b) snd('gulp'); if (!e.h) { bump[0] = 1; pops.push({ x: a.x, z: a.z, r: a.r, t: 0, s: b.name + 'を飲んだ！', k: 1.4, j: 0, c: '#ffe14a' }); } else if (!e.b) { stick = null; toast(a.name + 'に飲まれました。すぐ戻れます'); } }
    }
  }

  // ---------- 毎フレーム ----------
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let last = performance.now(), slow = 0, seen = 0, saveT = 0;
  function update(dt) {
    clock += dt; for (let i = 0; i < 6; i++) if (bump[i]) bump[i] = Math.max(0, bump[i] - dt * 5); comboT -= dt; shake = Math.max(0, shake - dt);
    for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 0.9) pops.splice(i, 1);
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t > p.max) parts.splice(i, 1); }
    if (busy && live(st) === false && st.status === 'clear') { st.holes[0].dx = st.holes[0].dz = 0; E.step(st, dt); return; }
    if (!canPlay() || document.hidden) return;
    steer(dt); if (!went) return;
    for (let i = 1; i < st.holes.length; i++) E.think(st, i, dt);
    const n = dt > 0.025 ? 2 : 1; for (let i = 0; i < n; i++) onEvents(E.step(st, dt / n));
    if ((saveT += dt) > 5) { saveT = 0; persist(); }
    const s = st.limit ? Math.ceil(st.limit - st.t) : -2; if (s !== sec) { sec = s; hud(); if (st.limit && s <= 5 && s > 0) snd('tick'); } sizeHud();
    if (E.isClear(st)) { win(); return; }
    if (st.mode === 'free' && st.w.objs.every((o) => o.s === 2 || E.KINDS[o.k][3] >= E.radiusOf(E.MAXLV, st.holes[0].up) * 0.97)) { win(); return; }
    if (st.limit && st.t >= st.limit) { if (st.mode === 'battle') battleEnd(); else timeUp(); }
  }
  const proj = (x, y, z) => { V1.set(x, y, z).project(cam); return [(V1.x + 1) / 2 * W, (1 - V1.y) / 2 * H]; };
  function text(m, x, y, z, c, o) { ctx.font = `800 ${z}px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = o || '#33205c'; ctx.lineWidth = z * 0.28; ctx.strokeText(m, x, y); ctx.fillStyle = c || '#fff'; ctx.fillText(m, x, y); }
  function overlay() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const h = st.holes[0];
    // まだのお題のうち、いま入る近い物へ矢印
    if (live(st) && st.goals.length && sheet.hidden) { let b = null, bd = 1e9; for (const q of st.goals) if (q[2] < q[1] && E.KINDS[q[0]][3] < h.r * 0.95) for (const o of st.w.objs) if (!o.s && o.k === q[0]) { const d = (o.x - h.x) ** 2 + (o.z - h.z) ** 2; if (d < bd) { bd = d; b = o; } } if (b && Math.sqrt(bd) > h.r * 2) { const [ax, ay] = proj(h.x, 0, h.z), [bx, by] = proj(b.x, 0, b.z), a = Math.atan2(by - ay, bx - ax), [ex] = proj(h.x + h.r, 0, h.z), r = ex - ax + 24 + Math.sin(clock * 6) * 3; ctx.save(); ctx.translate(ax + Math.cos(a) * r, ay + Math.sin(a) * r * 0.85); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#33205c'; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#ffe14a'; ctx.fill(); ctx.restore(); } }
    if (st.mode === 'battle') { const top = E.rank(st)[0][0]; st.holes.forEach((z, i) => { if (z.dead > 0) return; const [x, y] = proj(z.x, 0, z.z - z.r - 0.4); if (x < -40 || y < -20 || x > W + 40 || y > H + 20) return; text((i === top ? '★' : '') + z.name, x, y - 8, 14, i ? '#fff' : '#ffe14a', i ? '#33205c' : '#33205c'); }); if (h.dead > 0) text('もうすぐ戻ります', W / 2, H * 0.4, 22); }
    for (const p of pops) { const [x, y] = proj(p.x, 0, p.z - p.r), k = p.t / 0.9; ctx.globalAlpha = Math.min(1, 2 - k * 2); text(p.s, Math.max(60, Math.min(W - 60, x + p.j)), y - 14 - k * 46, 17 * p.k * (calm ? 1 : Math.min(1, 0.6 + p.t * 5)), p.c || '#fff'); } ctx.globalAlpha = 1;
    if (comboT > 0 && combo >= 5) text(combo + 'れんぞく', W / 2, st.mode === 'battle' ? 30 : 78, Math.min(30, 17 + combo * 0.4), '#ffe14a');
    if (stick) { ctx.beginPath(); ctx.arc(stick.x0, stick.y0, FULL, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.stroke(); const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy) || 1, r = Math.min(FULL - 10, d); ctx.beginPath(); ctx.arc(stick.x0 + dx / d * r, stick.y0 + dy / d * r, 19, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); }
    if (!went && canPlay()) { const y = H * 0.74, x = W / 2 + (calm ? 0 : Math.sin(clock * 2.6) * 42); ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); ctx.strokeStyle = '#33205c'; ctx.lineWidth = 3; ctx.stroke(); text('画面をなぞると、穴が動きます', W / 2, y + 42, Math.min(18, W / 20)); if (st.limit) text('動かすと、時間がすすみます', W / 2, y + 68, Math.min(14, W / 26)); }
    if (st.limit && live(st) && went && st.limit - st.t <= 10) text(String(Math.max(0, Math.ceil(st.limit - st.t))), W / 2, H * 0.17, 54, '#ff6b6b', '#fff');
    for (const p of parts) { ctx.globalAlpha = Math.max(0, 1 - p.t / p.max); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 5); rr(ctx, -5, -3, 10, 6, 2, p.c); ctx.restore(); } ctx.globalAlpha = 1;
  }
  function burst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 80 + Math.random() * 260; parts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.4, y: H * 0.42, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180, t: 0, max: 1 + Math.random() * 0.6, c: Models.TINT[i % 6], r: Math.random() * 6 }); } }
  // 重いときは、画質を少しずつ下げる
  function pace(raw) { if (document.hidden || raw > 0.5 || !sheet.hidden) return; seen++; slow += raw; if (seen < 70) return; const a = slow / seen; seen = 0; slow = 0; if (a > 0.027 && quality < 3) { quality++; if (quality === 2) { sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } if (quality === 3) sun.castShadow = false; layout(); } }
  // 描き直す回数：動いている間は1秒に約60回、穴も物も止まっているときは約20回、メニューの間は約10回（スマホの電池と発熱をおさえる）
  let rest = 0, drawnAt = 0, sinceDraw = 0;
  const inMotion = () => stick || busy || st.mode === 'battle' || st.fall.size || parts.length || pops.length || comboT > 0 || st.holes[0].dx || st.holes[0].dz;
  function frame(now) {
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw); last = now;
    if (st && R3) { pace(raw); update(dt); rest = inMotion() ? 0 : rest + dt; sinceDraw += dt; const gap = !sheet.hidden && !busy ? 95 : rest > 2 ? 45 : 10; if (now - drawnAt >= gap) { render(sinceDraw); overlay(); drawnAt = now; sinceDraw = 0; } }
    requestAnimationFrame(frame);
  }

  // ---------- 表示 ----------
  const fmtN = (n) => (n || 0).toLocaleString('ja-JP');
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const mmss = (s) => { const t = Math.max(0, Math.ceil(s)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const TIERS = ['小物', 'ちいさめ', 'くるまくらい', '大きめ', '家くらい', 'ビルくらい', 'タワーくらい'];
  function hud() {
    const m = st.mode, left = m === 'free' ? st.w.objs.filter((o) => o.s === 2).length : 0;
    $('lvLabel').textContent = m === 'battle' ? '順位' : m === 'daily' ? 'きょう' : m === 'free' ? '飲んだ物' : 'ステージ'; $('lv').textContent = m === 'battle' ? E.rank(st).findIndex((q) => q[0] === 0) + 1 + '位' : m === 'daily' ? dayLabel(st.day) : m === 'free' ? Math.floor(left / st.w.objs.length * 100) + '%' : st.level;
    $('time').textContent = st.limit ? mmss(st.limit - st.t) : 'なし'; $('time').classList.toggle('hot', !!st.limit && st.limit - st.t <= 10); sizeHud(); if (m === 'battle') goalHud();
  }
  function sizeHud() { const h = st.holes[0], a = E.NEED[h.lv - 1], b = E.NEED[h.lv]; $('size').textContent = h.lv; $('bar').style.width = (b ? Math.min(100, (h.xp - a) / (b - a) * 100) : 100) + '%'; }
  const chip = (k, inner) => { const d = document.createElement('div'), c = document.createElement('canvas'); c.width = c.height = 88; if (R3) c.getContext('2d').drawImage(picOf(k), 0, 0, 88, 88); d.append(c); const b = document.createElement('b'); b.textContent = inner; d.append(b); return d; };
  function goalHud() {
    const g = $('goals'); if (st.mode === 'battle') { const r = E.rank(st).slice(0, 3); g.className = 'goals rank'; g.innerHTML = r.map(([i, x], k) => `<div class="${i ? '' : 'me'}"><i style="background:${i ? RIVAL[i - 1] : '#ffe14a'}"></i>${k + 1} ${st.holes[i].name}<b>${x}</b></div>`).join(''); return; }
    g.className = 'goals'; g.hidden = !st.goals.length; if (g.dataset.key !== st.seed + st.mode || g.children.length !== st.goals.length) { g.dataset.key = st.seed + st.mode; g.replaceChildren(...st.goals.map((q) => { const d = chip(q[0], ''); d.setAttribute('aria-label', E.KINDS[q[0]][1]); return d; })); }
    st.goals.forEach((q, i) => { const d = g.children[i], n = q[1] - q[2]; d.querySelector('b').textContent = n > 0 ? n : 'OK'; d.classList.toggle('ok', n <= 0); });
  }
  let toastT = 0;
  function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1700); }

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
  $('menuBtn').addEventListener('click', () => { if (!busy) { persist(); showMenu(false); }; });
  $('soundBtn').addEventListener('click', () => { save.sound = !save.sound; soundLabel(); persist(); if (save.sound) snd('tool'); });
  function soundLabel() { const b = $('soundBtn'); b.textContent = save.sound ? '音 あり' : '音 なし'; b.setAttribute('aria-pressed', String(save.sound)); }
  const seed = () => (Math.random() * 1e9) | 0;
  function restart() { const m = st.mode; begin(m === 'level' ? E.newLevel(st.level, save.ups) : m === 'daily' ? E.newDaily(st.day, save.ups) : m === 'battle' ? E.newBattle(seed(), save.battle.wins) : E.newFree(seed(), save.ups)); }

  // ---------- ダイアログ ----------
  const sheet = $('sheet'), card = $('card');
  let acts = {};
  function mini(w, paint) { const c = document.createElement('canvas'), d = Math.min(window.devicePixelRatio || 1, 3); c.width = c.height = w * d; c.style.width = c.style.height = w + 'px'; const g = c.getContext('2d'); g.scale(d, d); paint(g); return c; }
  function dialog(html, actions) {
    stick = null; keys = {}; card.innerHTML = html; acts = actions; sheet.hidden = false;
    card.querySelectorAll('[data-pic]').forEach((q) => { const [k, w, off] = q.dataset.pic.split(':').map(Number); q.replaceWith(mini(w, (g) => { rr(g, 0, 0, w, w, w * 0.16); g.clip(); if (off) { g.fillStyle = '#e6dcf6'; g.fillRect(0, 0, w, w); g.font = `800 ${w * 0.4}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b3a2d2'; g.fillText('？', w / 2, w / 2); } else g.drawImage(picOf(k), 0, 0, w, w); })); });
    card.querySelectorAll('[data-skin]').forEach((q) => { const [k, w, off] = q.dataset.skin.split(':').map(Number); q.replaceWith(mini(w, (g) => skinPic(g, w, SKINS[k], off))); });
    const b = card.querySelector('button.main') || card.querySelector('button'); if (b) b.focus({ preventScroll: true }); card.scrollTop = 0;
  }
  const shut = () => { sheet.hidden = true; };
  const close = () => { shut(); hud(); };
  card.addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b && acts[b.dataset.a]) acts[b.dataset.a](b); });
  const totalStars = () => sum(Object.values(save.stars)) + save.daily.total;
  const ALL = SKINS.length, owned = () => Math.min(ALL, 1 + Math.floor(totalStars() / PER));
  function skinPic(g, w, [, a, b, n, inn], off) { const c = w / 2, r = w * 0.42; if (off) { g.beginPath(); g.ellipse(c, c, r, r * 0.8, 0, 0, TAU); g.fillStyle = '#cfc3e6'; g.fill(); return; } g.save(); g.translate(c, c); g.scale(1, 0.8); const N = 48; for (let i = 0; i < N; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, i / N * TAU, (i + 1.1) / N * TAU); g.fillStyle = a === 'rainbow' ? `hsl(${i / N * 360} 95% 60%)` : n && Math.floor(i / N * n) % 2 ? b : a; g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.8, 0, TAU); g.fillStyle = '#08050f'; g.fill(); g.clip(); const q = g.createLinearGradient(0, -r * 0.8, 0, r * 0.3); q.addColorStop(0, inn); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  const starsHtml = (n) => `<div class="stars" aria-label="星${n}つ">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
  const art = () => `<div class="art"><span data-pic="${E.ID.house}:58"></span><span data-skin="${save.skin}:84"></span><span data-pic="${E.ID.car}:58"></span></div>`;
  const streakNow = () => (save.daily.last === today() || save.daily.last === yesterday() ? save.daily.streak : 0);
  const nextSkin = () => (owned() < ALL ? `<p class="sub">あと星${PER - totalStars() % PER}つで、新しい穴のきせかえがもらえます</p>` : '<p class="sub">きせかえは、ぜんぶそろいました</p>');
  const coinHtml = () => `<p class="coin">コイン <b>${fmtN(save.coin)}</b></p>`;

  let menuFirst = true;
  function showMenu(first) {
    menuFirst = first; const cur = st.mode, lg = cur === 'level' ? st : save.games.level, lvN = lg ? lg.level : save.level, th = E.THEMES[E.spec(lvN).theme].name, on = st.t > 0, go = first ? 'つづきをあそぶ' : 'もどる';
    const isToday = cur === 'daily' && st.day === today(), dOk = save.daily.last === today(), canUp = E.UPS.some((u) => save.ups[u[0]] < u[2] && save.coin >= E.upCost(save.ups[u[0]]));
    dialog(`
      ${art()}
      <h2>ぱくぱくホール</h2>
      <p class="sub">穴を動かして、町の物をぜんぶ飲みこもう</p>
      <div class="btns">
        <button type="button" class="${cur === 'level' ? 'main' : ''}" data-a="level">ステージ ${lvN}　${cur === 'level' && on ? go : 'あそぶ'}<small>${th}・星 ${fmtN(totalStars())}</small></button>
        <button type="button" class="${cur === 'battle' ? 'main' : ''}" data-a="battle">ライバル戦　${cur === 'battle' && on ? go : save.games.battle ? 'つづきから' : 'あそぶ'}<small>${save.battle.plays ? '1位 ' + save.battle.wins + '回・さいこう ' + fmtN(save.battle.best) + '点' : '5つの穴と、2分間の大きさくらべ'}</small></button>
        <button type="button" class="${cur === 'daily' ? 'main' : ''}" data-a="daily">きょうの町　${isToday && on ? go : 'あそぶ'}<small>${dOk ? 'きょうはクリア（星' + save.daily.stars + '）' : 'まだクリアしていません'}${streakNow() ? '・' + streakNow() + '日つづけてクリア' : ''}</small></button>
        <button type="button" class="${cur === 'free' ? 'main' : ''}" data-a="free">のんびり　${cur === 'free' && on ? go : save.games.free ? 'つづきから' : 'あそぶ'}<small>時間なし。町をまるごと飲みこむ</small></button>
        <button type="button" data-a="ups">強化する<small>コイン ${fmtN(save.coin)}${canUp ? '・強化できます' : ''}</small></button>
        <p class="pace" id="paceL">穴の動く速さ</p>
        <div class="row" role="group" aria-labelledby="paceL">${PACES.map((q, i) => `<button type="button" class="${save.pace === i ? 'main' : ''}" aria-pressed="${save.pace === i}" data-a="pace" data-n="${i}">${q[0]}</button>`).join('')}</div>
        <div class="row" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-a="skins">穴のきせかえ</button><button type="button" data-a="book">飲みこみ図鑑</button><button type="button" data-a="pick">ステージをえらぶ</button><button type="button" data-a="help">あそびかた</button></div>
        ${accountBtn()}
      </div>`,
    { level: () => switchMode('level'), daily: () => switchMode('daily'), battle: () => switchMode('battle'), free: () => switchMode('free'), pace: (b) => { save.pace = +b.dataset.n; E.setPace(st, PACES[save.pace][1]); persist(); hud(); const y = card.scrollTop, y2 = sheet.scrollTop; showMenu(menuFirst); card.scrollTop = y; sheet.scrollTop = y2; }, ups: () => showUps(() => showMenu(menuFirst)), skins: showSkins, book: showBook, pick: () => showPick(false), help: showHelp, account: () => accountAct() });
  }
  function switchMode(m) {
    if (st.mode === m && (m !== 'daily' || st.day === today())) { close(); return; }
    persist(); let g = save.games[m]; if (m === 'daily' && g && g.day !== today()) g = null;
    shut(); begin(g ? E.unpack(g) : m === 'daily' ? E.newDaily(today(), save.ups) : m === 'battle' ? E.newBattle(seed(), save.battle.wins) : m === 'free' ? E.newFree(seed(), save.ups) : E.newLevel(save.level, save.ups));
  }
  function showHelp() {
    dialog(`
      <h2>あそびかた</h2>
      <ul>
        <li>画面のどこでも<b>なぞる</b>と、その向きに穴が動きます。<b>少しだけ</b>なぞるとゆっくり、大きくなぞると速く動きます。パソコンでは矢印キーでも動かせます。</li>
        <li>速すぎる・遅すぎると感じたら、メニューの<b>穴の動く速さ</b>で変えられます。ゆっくりにすると、ステージの時間も長くなります。</li>
        <li>穴より<b>小さい物</b>は落ちます。大きすぎる物は、ふちで少しかたむくだけです。</li>
        <li>飲みこむと穴が育ち、車・家・ビルと、だんだん大きな物が入るようになります。</li>
        <li><b>ステージ</b>は、画面の上のお題を時間内に集めるとクリアです。黄色い矢印が、いま入るお題の場所を教えます。</li>
        <li><b>ライバル戦</b>では、自分より小さい穴を飲みこめます。大きい穴からは逃げてください。飲まれても、3秒で戻れます。</li>
        <li>コインで穴を強化できます（ライバル戦は、強化なしの同じ条件です）。星${PER}つごとに、きせかえがもらえます。</li>
      </ul>
      <h3>大きさのめやす</h3>
      <table>${TIERS.map((t, i) => { const r = Math.max(...E.KINDS.filter((k) => k[2] === i).map((k) => k[3])); let lv = 1; while (lv < E.MAXLV && E.radiusOf(lv, 0) * 0.98 <= r) lv++; return `<tr><td>${t}</td><td>大きさ ${lv} から</td></tr>`; }).join('')}</table>
      <p class="sub">制限時間は、自動で遊ぶプログラムがお題を集めるのにかかった時間に、余裕を足して決めています。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showUps(back) {
    const NOTE = { size: (n) => `はじめから ${Math.round(n * 3.5)}% 大きい`, speed: (n) => `${n * 3}% はやい`, magnet: (n) => (n ? `穴の外 ${5 + n * 7}% まで引きよせる` : 'まだ引きよせません'), time: (n) => `+${n * 3}秒` };
    dialog(`<h2>強化する</h2>${coinHtml()}<div class="ups">${E.UPS.map(([k, name, max]) => { const n = save.ups[k], c = E.upCost(n), full = n >= max; return `<div><div><b>${name}</b> <span>${n} / ${max}</span><p>${NOTE[k](n)}</p></div><button type="button" data-a="buy" data-k="${k}" ${full || save.coin < c ? 'disabled' : ''}>${full ? 'さいごまで' : fmtN(c) + 'コイン'}</button></div>`; }).join('')}</div>
      <p class="sub">コインは、遊んだあとにもらえます。強化は、次にはじめるステージから効きます。</p>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back, buy: (b) => { const k = b.dataset.k, c = E.upCost(save.ups[k]); if (save.coin < c || save.ups[k] >= 10) return; save.coin -= c; save.ups[k]++; snd('grow'); persist(); showUps(back); } });
  }
  function showSkins() {
    const n = owned();
    dialog(`<h2>穴のきせかえ</h2>${nextSkin()}
      <div class="menu">${SKINS.map((k, i) => (i < n ? `<button type="button" data-a="use" data-i="${i}" class="pickb ${save.skin === i ? 'cur' : ''}" aria-pressed="${save.skin === i}"><span data-skin="${i}:64"></span><b>${k[0]}</b></button>` : `<div class="locked"><span data-skin="0:64:1"></span><b>？</b></div>`)).join('')}</div>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`,
    { back: () => showMenu(menuFirst), use: (b) => { save.skin = +b.dataset.i; if (R3) skinHoles(); snd('tool'); persist(); card.querySelectorAll('.pickb').forEach((q) => { const on = +q.dataset.i === save.skin; q.classList.toggle('cur', on); q.setAttribute('aria-pressed', String(on)); }); } });
  }
  function showBook() {
    const have = E.KINDS.filter((k) => save.book[k[0]]).length;
    dialog(`<h2>飲みこみ図鑑</h2><p class="sub">${have} / ${E.KINDS.length} しゅるい</p>
      <div class="menu">${E.KINDS.map((k, i) => { const n = save.book[k[0]] || 0; return `<div class="pic"><span data-pic="${i}:78:${n ? 0 : 1}"></span><b>${n ? k[1] : '？'}</b><small>${n ? fmtN(n) + 'こ' : 'まだ'}</small></div>`; }).join('')}</div>
      <h3>きろく</h3>
      <table><tr><td>飲みこんだ物</td><td>${fmtN(save.stats.eaten)}こ</td></tr><tr><td>いちばん大きくなった</td><td>大きさ ${save.stats.big}</td></tr><tr><td>クリアした数</td><td>${fmtN(save.stats.cleared)}</td></tr><tr><td>集めた星</td><td>${fmtN(totalStars())}</td></tr><tr><td>まるごと飲んだ町</td><td>${fmtN(save.stats.whole)}</td></tr><tr><td>ライバル戦で1位</td><td>${fmtN(save.battle.wins)} / ${fmtN(save.battle.plays)}回</td></tr><tr><td>きょうの町をクリアした日</td><td>${fmtN(save.daily.days)}日</td></tr></table>
      <div class="btns"><button type="button" class="main" data-a="back">もどる</button></div>`, { back: () => showMenu(menuFirst) });
  }
  function showPick(under3) {
    const max = save.level, list = [], curN = st.mode === 'level' ? st.level : 0;
    for (let n = max; n >= 1; n--) { const s = save.stars[n] || 0; if (!under3 || (n < max && s < 3)) list.push(n); }
    dialog(`
      <h2>ステージをえらぶ</h2>
      <p class="sub">クリアしたステージは、もう一度あそべます</p>
      <div class="filter"><button type="button" data-a="all" aria-pressed="${!under3}">ぜんぶ</button><button type="button" data-a="u3" aria-pressed="${under3}">星3つ未満</button></div>
      <div class="grid">${list.map((n) => { const s = save.stars[n] || 0; return `<button type="button" data-a="go" data-n="${n}" class="${n === curN ? 'cur' : ''}"><b>${n}</b><span>${n === max ? 'つぎ' : [1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}">★</i>`).join('')}</span></button>`; }).join('') || '<p class="sub" style="grid-column:1/-1">星3つ未満のステージはありません</p>'}</div>
      <div class="btns"><button type="button" data-a="back">もどる</button></div>`,
    { all: () => showPick(false), u3: () => showPick(true), go: (b) => { const n = +b.dataset.n; if (st.mode === 'level' && st.level === n) { close(); return; } shut(); persist(); begin(E.newLevel(n, save.ups)); }, back: () => showMenu(menuFirst) });
  }
  const levelGame = () => (save.games.level ? E.unpack(save.games.level) : E.newLevel(save.level, save.ups));
  async function win() {
    const done = st, before = owned(), xp = done.holes[0].xp; done.status = 'clear'; busy = true; stick = null; hud(); snd('win'); burst(40); save.stats.cleared++;
    if (done.mode === 'free') { save.stats.whole++; const c = 80 + Math.round(xp / 12); save.coin += c; save.games.free = null; persist(); cloudNow(); await sleep(1100); busy = false;
      dialog(`<h2>町をまるごと<br>飲みこみました</h2><div class="nums"><div><span>飲んだ物</span><b>${done.w.objs.filter((o) => o.s).length}</b></div><div><span>かかった時間</span><b>${mmss(done.t)}</b></div><div><span>コイン</span><b>+${c}</b></div></div><div class="btns"><button type="button" class="main" data-a="again">次の町へ</button><button type="button" data-a="menu">ステージにもどる</button></div>`, { again: () => { shut(); restart(); }, menu: () => { shut(); begin(levelGame()); } }); return; }
    const s = E.stars(done), L = done.mode === 'level', left = Math.max(0, done.limit - done.t), c = 30 + s * 15 + Math.min(60, done.level * 2) + Math.round(xp / 20); let rec = false; save.coin += c;
    if (L) { const prev = save.stars[done.level] || 0; save.stars[done.level] = Math.max(prev, s); rec = prev > 0 && s > prev; if (done.level >= save.level) save.level = done.level + 1; save.games.level = null; }
    else { const d = save.daily; if (d.last !== done.day) { d.streak = d.last === yesterday() && done.day === today() ? d.streak + 1 : 1; d.last = done.day; d.days++; d.stars = s; d.total += s; } else if (s > d.stars) { d.total += s - d.stars; d.stars = s; rec = true; } save.games.daily = null; }
    persist(); cloudNow(); await sleep(1100); busy = false;
    const got = owned() > before ? owned() - 1 : -1, nextN = Math.min(done.level + 1, save.level);
    dialog(`
      <h2>${L ? `ステージ ${done.level} クリア` : 'きょうの町<br>クリア'}</h2>
      ${starsHtml(s)}
      ${rec ? '<p><span class="new">星がふえました</span></p>' : ''}
      ${got >= 0 ? `<div class="got"><span data-skin="${got}:76"></span><span>穴のきせかえをもらいました<br><b style="font-size:19px">${SKINS[got][0]}</b></span></div>` : nextSkin()}
      <div class="nums"><div><span>のこり時間</span><b>${mmss(left)}</b></div><div><span>穴の大きさ</span><b>${done.holes[0].lv}</b></div><div><span>コイン</span><b>+${c}</b></div></div>
      <div class="btns"><button type="button" class="main" data-a="next">${L ? `ステージ ${nextN} へ` : 'ステージにもどる'}</button>${got >= 0 ? '<button type="button" data-a="use">この穴を使う</button>' : ''}<button type="button" data-a="ups">強化する<small>コイン ${fmtN(save.coin)}</small></button><button type="button" data-a="again">もう一度${s < 3 ? '（星3つをめざす）' : ''}</button><button type="button" data-a="menu">メニュー</button></div>`,
    { next: () => { shut(); begin(L ? E.newLevel(nextN, save.ups) : levelGame()); }, use: () => { save.skin = got; persist(); toast(SKINS[got][0] + 'にかえました'); }, again: () => { shut(); restart(); }, ups: () => { begin(L ? E.newLevel(nextN, save.ups) : levelGame(), true); showUps(() => showMenu(false)); }, menu: () => { begin(L ? E.newLevel(nextN, save.ups) : levelGame(), true); showMenu(false); } });
  }
  function timeUp() {
    const c = 5 + Math.round(st.holes[0].xp / 30), lack = st.goals.filter((q) => q[2] < q[1]).map((q) => `<div><span data-pic="${q[0]}:54"></span><b>あと${q[1] - q[2]}</b></div>`).join(' '); st.status = 'over'; save.games[st.mode] = null; save.coin += c; snd('over'); stick = null; persist(); hud(); const ext = !st.ext, g = st;
    dialog(`<h2>時間になりました</h2><div class="art lack">${lack}</div><p class="sub">コインを${c}もらいました（いま ${fmtN(save.coin)}）</p>
      <div class="btns">${ext ? '<button type="button" class="main" data-a="more">20秒ふやしてつづける<small>1ステージに1回だけ</small></button>' : ''}<button type="button" class="${ext ? '' : 'main'}" data-a="again">もう一度</button><button type="button" data-a="ups">強化する</button><button type="button" data-a="menu">メニュー</button></div>`,
    { more: () => { g.status = 'play'; g.ext = 1; g.limit = g.t + 20; shut(); hud(); persist(); }, again: () => { shut(); restart(); }, ups: () => showUps(() => { restart(); showMenu(false); }), menu: () => { restart(); showMenu(false); } });
  }
  function battleEnd() {
    const r = E.rank(st), me = r.findIndex((q) => q[0] === 0) + 1, xp = st.holes[0].xp, c = [120, 80, 60, 40, 30, 20][me - 1] + Math.round(xp / 25), rec = xp > save.battle.best; st.status = 'over'; save.games.battle = null; save.coin += c; save.battle.plays++; if (me === 1) save.battle.wins++; save.battle.best = Math.max(save.battle.best, xp); stick = null; snd(me === 1 ? 'win' : 'over'); if (me === 1) burst(40); persist(); cloudNow(); hud();
    dialog(`<h2>${me === 1 ? '1位です！' : me + '位でした'}</h2>${rec ? '<p><span class="new">さいこう記録です</span></p>' : ''}<table class="rk">${r.map(([i, x], k) => `<tr class="${i ? '' : 'me'}"><td>${k + 1}位　<i style="background:${i ? RIVAL[i - 1] : '#8a5cf0'}"></i>${st.holes[i].name}</td><td>${fmtN(x)}点</td></tr>`).join('')}</table>
      <p class="sub">飲みこんだライバル ${st.holes[0].kill || 0}・コイン +${c}</p>
      <div class="btns"><button type="button" class="main" data-a="again">もう一度</button><button type="button" data-a="menu">ステージにもどる</button></div>`,
    { again: () => { shut(); restart(); }, menu: () => { shut(); begin(levelGame()); } });
  }

  // 新しいステージをはじめる
  function begin(game, quiet) {
    st = game; E.setPace(st, PACES[save.pace][1]); stick = null; keys = {}; busy = false; pops = []; if (!quiet) parts = []; bump = []; combo = 0; went = false; sec = -1; saveT = 0;
    if (W && R3) build3(); hud(); $('goals').hidden = false; goalHud(); persist();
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
    if (window.SiteCloud) return window.SiteCloud.open('hole');
    if (!window.claude || !window.claude.use) return null;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    return id ? db.doc('data/users/' + id + '/hole') : null;
  }
  const progress = (x) => (x.level || 1) * 1e6 + Object.values(x.stars || {}).reduce((a, b) => a + b, 0) * 10 + ((x.daily && x.daily.total) || 0) + ((x.battle && x.battle.plays) || 0) * 0.001;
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
  function resume() {
    let g = save.games[save.mode]; if (save.mode === 'daily' && g && g.day !== today()) g = null;
    return g ? E.unpack(g) : save.mode === 'daily' ? E.newDaily(today(), save.ups) : save.mode === 'free' ? E.newFree(seed(), save.ups) : save.mode === 'battle' ? E.newBattle(seed(), save.battle.wins) : E.newLevel(save.level, save.ups);
  }
  function start(data) {
    let s = data && data.save;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; } }
    if (s && s.v === 1) save = merge(s); else bootFresh = true;
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) hot.snapshot(() => { syncCur(); return { save }; });
    try { boot3(); } catch (e) { R3 = null; }
    st = resume(); soundLabel(); layout();
    new ResizeObserver(layout).observe($('table'));
    begin(st, true); requestAnimationFrame(frame); if (!R3) { dialog('<h2>3Dの画面を<br>出せませんでした</h2><p>このブラウザでは、3D（WebGL）が使えないようです。ほかのブラウザか、ほかの端末でためしてください。</p>', {}); return; } showMenu(true); ready = true; cloudInit();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
