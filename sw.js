// ホーム画面に追加したアプリ用：開いたページやファイルを端末にとっておき、電波がないときも遊べるようにする。
// ネットにつながるときは、いつも最新のファイルを取りに行く（ゲームを更新したら、次に開いたときに新しくなる）。
// GitHub Pages はファイルを10分間使い回してよいとして配るので、ブラウザのキャッシュを使わず、毎回サーバーに新しい版があるかを確かめる（変わっていなければ短い返事だけで済む）。
// Firebase（ログイン・保存）やフォントなど、ほかのサイトへの通信には手を出さない。
const CACHE = 'puzzle-box-v1';
const CORE = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './amedama-pop.jpg', './kasane-tile.jpg'];

// トップページの「あそぶ」のリンクから、ゲームのページと、そのページが読むファイルも先にとっておく
// （まだ開いていないゲームも、電波がないところで遊べるように。ゲームを足しても、ここを直す必要はない）
async function precacheGames(c) {
  try {
    const top = await (await fetch('./', { cache: 'no-cache' })).text();
    const games = [...top.matchAll(/<a class="play[^"]*" href="([^"/]+)\/">/g)].map((m) => m[1]);
    for (const g of games) {
      const res = await fetch(g + '/', { cache: 'no-cache' });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await c.put(g + '/', res);
      const files = [...html.matchAll(/(?:src|href)="([^":?#]+\.(?:js|css))"/g)].map((m) => new URL(m[1], new URL(g + '/', self.registration.scope)).href);
      await Promise.all(files.map((f) => c.add(f).catch(() => {})));
    }
  } catch (e) { /* とれなかった分は、開いたときにとっておく */ }
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => { await c.addAll(CORE); await precacheGames(c); }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      // 端末にとっておくのは裏で行い、届いた分からすぐページに渡す（とっておき終わるのを待たない）
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})); }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') { const top = await caches.match('./'); if (top) return top; }
      throw err;
    }
  })());
});
