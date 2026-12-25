// ホーム画面に追加したアプリ用：ページやファイルを端末にとっておき、電波がないとき・つながりが弱いときも遊べるようにする。
//
// ・ページを開いたら、そのページと、ページが読む .js・.css を、ひとそろいで最新か確かめる（変わっていなければ短い返事だけで済む）。
//   WAIT ミリ秒のうちにそろえば最新のものを、そろわなければあきらめて、端末にとっておいたものを出す。
//   ひとそろいで入れかえるのは、新しいページと古いプログラムがまざって動かなくなるのを防ぐため
// ・一度あきらめたら、しばらく（WEAK ミリ秒）は待たずにすぐ、とっておいたものを出す。裏で最新がそろったら、次に開いたときから使う
// ・画像は、とっておいたものをすぐ出して、裏で新しくする
// ・文字（Google Fonts）も同じようにとっておく。返事を待つ間は画面が描かれないので、ここでも待ちすぎない
// ・Firebase（ログイン・保存）には手を出さない
// GitHub Pages はファイルを10分間使い回してよいとして配るので、ブラウザのキャッシュは使わず（no-cache）、毎回サーバーに確かめる。
const CACHE = 'puzzle-box-v1';
const WAIT = 2500;
const WEAK = 60 * 1000;
const GIVE_UP = 30 * 1000;   // 裏での取得も、これだけたったらやめる
const TOP = new URL('./', self.registration.scope).href;
const CORE = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];
const ANY = { ignoreSearch: true, ignoreVary: true };

let weakUntil = 0;
const waitMs = () => (Date.now() < weakUntil ? 0 : WAIT);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const abs = (u, base) => new URL(u, base || TOP).href;

// 中身がぜんぶ届いてから返す（途中で止まったものを、とっておかないように）
async function get(url, opt) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), GIVE_UP);
  try {
    const res = await fetch(url, Object.assign({ cache: 'no-cache', signal: ac.signal }, opt));
    if (!res.ok) throw new Error(url + ' ' + res.status);
    const headers = {};
    for (const k of ['content-type', 'last-modified', 'etag']) if (res.headers.get(k)) headers[k] = res.headers.get(k);
    return new Response(await res.blob(), { headers });
  } finally { clearTimeout(timer); }
}
// ページと、そのページが読む .js・.css をひとそろいで取る：[[アドレス, 中身], ...]（先頭がページ）
async function getPage(url) {
  const page = await get(url);
  const html = await page.clone().text();
  const files = [...new Set([...html.matchAll(/(?:src|href)="([^":?#]+\.(?:js|css))"/g)].map((m) => abs(m[1], url)))];
  return [[url, page], ...await Promise.all(files.map(async (f) => [f, await get(f)]))];
}
async function store(set) {
  const c = await caches.open(CACHE);
  await Promise.all(set.map(([u, res]) => c.put(u, res.clone())));
}

// トップページにあるもの（ゲーム・せつめいのページ・画像・文字）を先にとっておく。せつめいの写真は大きいので、見たときにとっておく。まだ開いていないゲームも、電波がないところで遊べるように。
// ゲームを足しても、ここを直す必要はない。all が false のときは、まだとっていないものだけ
async function prepare(html, all) {
  const c = await caches.open(CACHE);
  const need = async (u) => all || !(await c.match(u, { ignoreVary: true }));
  const quiet = (p) => p.catch(() => {});   // とれなかった分は、次の機会に
  const games = [...new Set([...html.matchAll(/<a (?:class="tile" )?href="([a-z0-9-]+)\/">/g)].map((m) => abs(m[1] + '/')))];   // アイコンの行き先と、せつめいのページ
  const images = [...html.matchAll(/<img src="([^":?#]+)"/g)].map((m) => abs(m[1]));
  const fonts = [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  await Promise.all([
    ...games.map((u) => quiet((async () => { if (await need(u)) await store(await getPage(u)); })())),
    ...images.concat(fonts).map((u) => quiet((async () => { if (await need(u)) await store([[u, await get(u)]]); })()))
  ]);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const top = await getPage(TOP);
    await store(top.concat(await Promise.all(CORE.map(async (u) => [abs(u), await get(abs(u))]))));
    await prepare(await top[0][1].clone().text(), true);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ページを開いたとき
async function openPage(e, url) {
  const c = await caches.open(CACHE);
  const kept = await c.match(url, ANY);
  const latest = getPage(url);
  latest.catch(() => {});
  const after = async (set) => { weakUntil = 0; if (url === TOP) await prepare(await set[0][1].clone().text(), false); };
  if (!kept) {
    // はじめて開くページは待つしかない。だめならトップページへ
    try { const set = await latest; await store(set); return set[0][1].clone(); }
    catch (err) { const top = await c.match(TOP, ANY); if (top && url !== TOP) return Response.redirect(TOP); return fetch(e.request); }
  }
  const set = await Promise.race([latest.catch(() => null), sleep(waitMs()).then(() => null)]);
  if (set) {
    await store(set);
    e.waitUntil(after(set).catch(() => {}));
    return set[0][1].clone();
  }
  weakUntil = Date.now() + WEAK;
  // あとからそろったら、いま開いているページが古いファイルを読み終わるのを待って入れかえる
  e.waitUntil(latest.then(async (s) => { await sleep(5000); await store(s); await after(s); }).catch(() => {}));
  return kept;
}
// 画像など：とっておいたものをすぐ出して、裏で新しくする
async function keepFirst(e, url) {
  const kept = await (await caches.open(CACHE)).match(url, ANY);
  const latest = get(url).then(async (res) => { await store([[url, res]]); return res; });
  if (!kept) return latest;
  e.waitUntil(latest.catch(() => {}));
  return kept;
}
// 変わらないもの（ページと一緒に確かめ済みの .js・.css、文字のファイル）：あればそれ、なければ取りに行く
async function keptOrGet(url) {
  const kept = await (await caches.open(CACHE)).match(url, { ignoreVary: true });
  if (kept) return kept;
  const res = await get(url);
  await store([[url, res]]);
  return res;
}
// 文字の一覧（CSS）：なければ少しだけ待つ。だめなら端末の文字で描く
async function fontCss(e, url) {
  if (await (await caches.open(CACHE)).match(url, { ignoreVary: true })) return keptOrGet(url);
  const latest = keptOrGet(url).catch(() => null);
  e.waitUntil(latest);
  const res = await Promise.race([latest, sleep(waitMs()).then(() => null)]);
  return res || new Response('', { headers: { 'content-type': 'text/css' } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.host === 'fonts.googleapis.com') { e.respondWith(fontCss(e, req.url)); return; }
  if (u.host === 'fonts.gstatic.com') { e.respondWith(keptOrGet(req.url)); return; }
  if (u.origin !== self.location.origin) return;
  const url = u.origin + u.pathname;
  if (req.mode === 'navigate') {
    if (/\/[^/.]+$/.test(u.pathname)) e.respondWith(Response.redirect(url + '/' + u.search));   // 「/」がないアドレス
    else e.respondWith(openPage(e, url.replace(/\/index\.html$/, '/')));
  } else if (/\.(js|css)$/.test(u.pathname)) e.respondWith(keptOrGet(url));
  else e.respondWith(keepFirst(e, url));
});
