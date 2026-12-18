// 公開前の確認：サイトを手元で開き、トップページと各ゲームが動くかを確かめる
// 使い方（このリポジトリのルートで）: node tools/check-site.js
// 必要なもの: Node.js と Playwright（require('playwright') が使えること）
//
// 確かめること
//   - トップページの「あそぶ」のリンク先に、ゲームのフォルダ（index.html）があるか
//   - トップページのアイコンの並びに、どのゲームもあるか
//   - 各ゲームの index.html が ../firebase-config.js・../cloud.js・../site-nav.js を読み込んでいるか
//   - 画面の上に、トップページへ戻るバーが出ているか
//   - ページを開いたときにエラーが出ないか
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
  const games = [...top.matchAll(/<a class="play[^"]*" href="([^"/]+)\/">/g)].map((m) => m[1]);
  if (!games.length) problems.push('トップページに「あそぶ」のリンクが見つかりません');

  // ホーム画面に追加するための設定（manifest とアイコン）
  try {
    const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
    for (const ic of man.icons || []) if (!fs.existsSync(path.join(root, ic.src))) problems.push('アイコンがありません: ' + ic.src);
    for (const sc of man.shortcuts || []) if (!fs.existsSync(path.join(root, sc.url, 'index.html'))) problems.push('manifest のショートカットの行き先がありません: ' + sc.url);
    const scs = (man.shortcuts || []).map((s) => s.url.replace(/\/$/, ''));
    for (const g of games) if (!scs.includes(g)) console.log(`  注意: ${g} が manifest.webmanifest の shortcuts にありません（ホーム画面のアイコンを長押ししたときの一覧）`);
  } catch (e) { problems.push('manifest.webmanifest が読めません: ' + e.message); }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  // 外のサイト（フォントなど）には取りに行かない
  await page.route((url) => !url.href.startsWith(base), (r) => r.abort());
  await page.goto(base);
  await page.waitForTimeout(300);
  if (errs.length) problems.push('トップページでエラー: ' + errs.join(' / '));
  // トップページのアイコンの並び（.tile）に、どのゲームもあるか
  const tiles = await page.$$eval('a.tile', (xs) => xs.map((x) => x.getAttribute('href').replace(/\/$/, '')));
  for (const g of games) if (!tiles.includes(g)) problems.push(`${g} のアイコンが、トップページの並び（<nav class="picker">）にありません`);
  for (const img of await page.$$eval('img', (xs) => xs.filter((x) => !x.naturalWidth).map((x) => x.getAttribute('src')))) problems.push('トップページの画像が読めません: ' + img);

  const names = {};
  for (const g of games) {
    const html = path.join(root, g, 'index.html');
    if (!fs.existsSync(html)) { problems.push(`${g}/index.html がありません（書き出しを忘れていませんか）`); continue; }
    const text = fs.readFileSync(html, 'utf8');
    if (!['../firebase-config.js', '../cloud.js', '../site-nav.js'].every((f) => text.includes(f))) problems.push(`${g}/index.html がサイト共通のファイルを読み込んでいません（tools/export-site.js で書き出し直してください）`);
    errs.length = 0;
    await page.goto(base + g + '/');
    await page.waitForTimeout(1500);
    const opens = await page.evaluate(() => window.__opens || []);
    if (errs.length) problems.push(`${g} でエラー: ` + errs.join(' / '));
    const nav = await page.evaluate(() => { const a = document.querySelector('.site-nav a'), app = document.getElementById('app'); return { home: a && a.getAttribute('href'), fits: !app || Math.round(app.getBoundingClientRect().bottom) <= innerHeight }; });
    if (nav.home !== '../') problems.push(`${g} に、トップページへ戻るバーが出ていません`);
    if (!nav.fits) problems.push(`${g} の画面が、トップページへ戻るバーの分だけ下にはみ出しています（#app の高さを確かめてください）`);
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
