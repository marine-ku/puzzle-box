// アプリのアイコン（ホーム画面に出る絵）を tools/icon.svg から作る
// 使い方（このリポジトリのルートで）: node tools/make-icons.js  → ルートに icon-192.png などができる（Playwright が要る）
const { chromium } = require('playwright');
const fs = require('fs');
const svg = fs.readFileSync(__dirname + '/icon.svg', 'utf8');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  // [ファイル名, 大きさ, 中身の縮小率（maskable は安全な範囲に収める）]
  for (const [name, size, scale] of [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78], ['apple-touch-icon.png', 180, 1]]) {
    await p.setViewportSize({ width: size, height: size });
    const inner = svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" ').replace('SCALE', String(0.92 * scale));
    await p.setContent(`<html><body style="margin:0;overflow:hidden">${inner}</body></html>`);
    await p.screenshot({ path: __dirname + '/../' + name });
  }
  await b.close();
})();
