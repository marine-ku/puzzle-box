// 公開前の確認：サイトを手元で開き、トップページと各ゲームが動くかを確かめる
// 使い方（このリポジトリのルートで）: node tools/check-site.js
// 必要なもの: Node.js と Playwright（require('playwright') が使えること）
//
// 確かめること
//   - トップページのアイコンの行き先に、ゲームのフォルダ（index.html）があるか
//   - せつめいのページ（guide/）に、どのゲームもあるか。写真が読めるか
//   - メニューを開いている間に、画面を描きすぎていないか。画面の細かさが2倍までか（スマホの電池と発熱。3倍のスマホのつもりで開く）
//   - 各ゲームの index.html が ../firebase-config.js・../cloud.js・../site-nav.js を読み込んでいるか
//   - 画面の上に、トップページへ戻るバーが出ているか
//   - 最終更新の日時が、トップページ・せつめいのページ・ゲームのバーに出ているか
//   - ページを開いたときにエラーが出ないか
//   - 続けてタップしたときに、画面が拡大しないようにしてあるか
//   - ログインした状態で、ゲームが保存場所（SiteCloud.open）を開くか。保存名がゲームどうしでかぶっていないか
// 本物の Firebase にはつながず、cloud.js をにせもの（メモリに保存するだけ）に差しかえて確かめる。
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const FAKE_CLOUD = `(() => {
  const store = {}; const subs = []; window.__opens = []; window.__store = store;
  window.SiteCloud = {
    async open(name) { window.__opens.push(name); return { get: async () => ({ exists: name in store, data: () => store[name], metadata: { fromCache: false } }), set: async (d) => { store[name] = d; } }; },
    signedIn: () => true, name: () => 'テスト', onChange: (f) => subs.push(f),
    async signIn() {}, async signOut() {}
  };
})();`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/cloud.js') { res.writeHead(200, { 'content-type': TYPES['.js'] }); return res.end(FAKE_CLOUD); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, path.normalize(p));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const problems = [];
  const top = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const games = [...top.matchAll(/<a class="tile" href="([^"/]+)\/">/g)].map((m) => m[1]);
  const updates = JSON.parse(fs.readFileSync(path.join(root, 'updates.js'), 'utf8').replace(/^[\s\S]*?window\.SITE_UPDATES = /, '').replace(/;\s*$/, ''));
  if (!games.length) problems.push('トップページにゲームのアイコン（.tile）が見つかりません');

  // ホーム画面に追加するための設定（manifest とアイコン）
  try {
    const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
    for (const ic of man.icons || []) if (!fs.existsSync(path.join(root, ic.src))) problems.push('アイコンがありません: ' + ic.src);
    for (const sc of man.shortcuts || []) if (!fs.existsSync(path.join(root, sc.url, 'index.html'))) problems.push('manifest のショートカットの行き先がありません: ' + sc.url);
    const scs = (man.shortcuts || []).map((s) => s.url.replace(/\/$/, ''));
    for (const g of games) if (!scs.includes(g)) console.log(`  注意: ${g} が manifest.webmanifest の shortcuts にありません（ホーム画面のアイコンを長押ししたときの一覧）`);
  } catch (e) { problems.push('manifest.webmanifest が読めません: ' + e.message); }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  // 外のサイト（フォントなど）には取りに行かない
  await page.route((url) => !url.href.startsWith(base), (r) => r.abort());
  // 続けてタップしたときに画面が拡大しないか（touch-action と、iPhone 向けの touchend の対策）
  const zooms = (name) => page.evaluate(() => {
    const auto = [...document.querySelectorAll('body, body *')].filter((x) => getComputedStyle(x).touchAction === 'auto').length;
    const tap = () => { const e = new Event('touchend', { bubbles: true, cancelable: true }); e.touches = []; document.body.dispatchEvent(e); return e.defaultPrevented; };
    tap(); return { auto, stops: tap() };
  }).then((z) => {
    if (z.auto) problems.push(`${name} に、touch-action のない所が ${z.auto} こあります（続けてタップすると拡大します）`);
    if (!z.stops) problems.push(`${name} に、続けてタップしたときの拡大を止める touchend の対策がありません（marine-ku/Claude の GAMES.md を見てください）`);
  });
  await page.goto(base);
  await page.waitForTimeout(300);
  await zooms('トップページ');
  if (errs.length) problems.push('トップページでエラー: ' + errs.join(' / '));
  for (const img of await page.$$eval('img', (xs) => xs.filter((x) => !x.naturalWidth).map((x) => x.getAttribute('src')))) problems.push('トップページの画像が読めません: ' + img);

  if (!/最終更新：\d+年\d+月\d+日 \d+:\d+/.test(await page.$eval('#upd', (x) => (x.offsetHeight ? x.textContent : '')).catch(() => ''))) problems.push('トップページに、最終更新の日時が出ていません');
  for (const g of await page.$$eval('.tile', (xs) => xs.filter((x) => !x.querySelector('small')).map((x) => x.getAttribute('href')))) problems.push(`トップページの ${g} に、更新の日付が出ていません`);

  // せつめいのページ（guide/）に、どのゲームもあるか。開いて、写真が読めるか
  errs.length = 0;
  await page.goto(base + 'guide/');
  await zooms('せつめいのページ');
  const told = await page.$$eval('.game', (xs) => xs.map((x) => [x.id, x.querySelector('a.play').getAttribute('href')]));
  const listed = await page.$$eval('.list a', (xs) => xs.map((x) => x.getAttribute('href').slice(1)));
  for (const g of games) {
    if (!told.some(([id, to]) => id === g && to === `../${g}/`)) { problems.push(`${g} のせつめいが、guide/index.html にありません`); continue; }
    if (!listed.includes(g)) problems.push(`${g} が、せつめいの一覧（guide/index.html の .list）にありません`);
    await page.goto(base + 'guide/#' + g);
    const ok = await page.waitForFunction((id) => { const s = document.getElementById(id), i = s.querySelector('img'); return s.offsetHeight > 0 && i.complete && i.naturalWidth > 0 && [...document.querySelectorAll('.game')].filter((x) => x.offsetHeight).length === 1; }, g, { timeout: 5000 }).catch(() => null);
    if (!ok) problems.push(`${g} のせつめいが、正しく出ません`);
    if (!(await page.$(`#${g} .upd`)) || !(await page.$(`.list a[href="#${g}"] small`))) problems.push(`${g} のせつめいに、最終更新の日時が出ていません`);
  }
  if (errs.length) problems.push('せつめいのページでエラー: ' + errs.join(' / '));

  // 画面を1秒に何回描いているかを数える（メニューの間も描き続けると、スマホの電池が減って熱くなる）
  await page.addInitScript(() => {
    let d = 0; window.__draws = 0;
    const count = (P, ks) => { for (const k of ks) { const o = P[k]; P[k] = function (...a) { d++; return o.apply(this, a); }; } };
    count(CanvasRenderingContext2D.prototype, ['fill', 'stroke', 'fillRect', 'clearRect', 'drawImage']);
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => raf((t) => { const b = d; f(t); if (d > b) window.__draws++; });
  });

  const names = {};
  for (const g of games) {
    const html = path.join(root, g, 'index.html');
    if (!fs.existsSync(html)) { problems.push(`${g}/index.html がありません（書き出しを忘れていませんか）`); continue; }
    const text = fs.readFileSync(html, 'utf8');
    if (!['../firebase-config.js', '../cloud.js', '../site-nav.js'].every((f) => text.includes(f))) problems.push(`${g}/index.html がサイト共通のファイルを読み込んでいません（tools/export-site.js で書き出し直してください）`);
    errs.length = 0;
    await page.goto(base + g + '/');
    await page.waitForTimeout(1200);
    const n0 = await page.evaluate(() => window.__draws);
    await page.waitForTimeout(1000);
    const rate = await page.evaluate((n) => window.__draws - n, n0);
    if (rate > 25) problems.push(`${g} が、メニューの間も1秒に ${rate} 回描いています（CLAUDE.md の「描く回数」を見てください）`);
    const fine = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('canvas')].filter((c) => c.clientWidth > 250).map((c) => c.width / c.clientWidth)));
    if (fine > 2.1) problems.push(`${g} の画面の細かさが ${fine.toFixed(1)} 倍です。2倍までにしてください（CLAUDE.md の「細かさ」を見てください）`);
    const upd = await page.evaluate(() => [(document.querySelector('meta[name=game-updated]') || {}).content, (document.querySelector('.site-nav .upd') || {}).textContent]);
    if (!updates.games[g] || !updates.games[g].note || upd[0] !== updates.games[g].at || !upd[1]) problems.push(`${g} の最終更新の日時が出ていないか、updates.js と合いません（marine-ku/Claude の tools/export-site.js で書き出してください）`);
    const opens = await page.evaluate(() => window.__opens || []);
    if (errs.length) problems.push(`${g} でエラー: ` + errs.join(' / '));
    const nav = await page.evaluate(() => { const a = document.querySelector('.site-nav a'), app = document.getElementById('app'); return { home: a && a.getAttribute('href'), fits: !app || Math.round(app.getBoundingClientRect().bottom) <= innerHeight }; });
    if (nav.home !== '../') problems.push(`${g} に、トップページへ戻るバーが出ていません`);
    if (!nav.fits) problems.push(`${g} の画面が、トップページへ戻るバーの分だけ下にはみ出しています（#app の高さを確かめてください）`);
    await zooms(g);
    if (!opens.length) console.log(`  注意: ${g} はログインして保存する仕組み（SiteCloud.open）を使っていません`);
    for (const n of new Set(opens)) (names[n] = names[n] || []).push(g);
    console.log(`${g}: 保存名 ${opens.length ? [...new Set(opens)].join(', ') : '（なし）'}`);
  }
  for (const [n, gs] of Object.entries(names)) if (gs.length > 1) problems.push(`保存名「${n}」が ${gs.join(' と ')} でかぶっています`);

  await browser.close();
  server.close();
  if (problems.length) { console.log('\n問題があります:'); for (const p of problems) console.log('  - ' + p); process.exit(1); }
  console.log(`\nOK（ゲーム ${games.length} 本）`);
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
