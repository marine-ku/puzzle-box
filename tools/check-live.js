// 公開ページを実際に開いて、トップページに並ぶゲームが全部エラーなく始まるかを確かめる（push して数分たってから）
// 使い方: node tools/check-live.js
const { chromium } = require('playwright');
const SITE = 'https://marine-ku.github.io/puzzle-box/', proxy = process.env.HTTPS_PROXY;
(async () => {
  const b = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const top = await b.newPage(); await top.goto(SITE, { waitUntil: 'domcontentloaded' }); const games = await top.$$eval('a.tile', (a) => a.map((x) => x.getAttribute('href'))); await top.close(); let ok = 0;
  const one = async (g) => {
    const c = await b.newContext({ viewport: { width: 390, height: 802 }, deviceScaleFactor: 3, serviceWorkers: 'block' }), p = await c.newPage(), bad = []; p.on('pageerror', (e) => bad.push('エラー：' + e.message)); p.on('request', (r) => { if (r.url().includes('firebasejs')) bad.push('ログインしていないのに Firebase を読んでいます'); });
    await p.goto(SITE + g, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500); if (!await p.$('[data-a=account]')) bad.push('ログインのボタンがありません');
    await p.evaluate(() => { const s = document.querySelector('.sheet'); (s.querySelector('button.main') || s.querySelector('button')).click(); }); await p.waitForTimeout(1500);
    const fine = await p.evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].filter((q) => q.clientWidth > 250).map((q) => q.width / q.clientWidth))); if (fine > 2.1) bad.push('画面の細かさが2倍をこえています');
    if (bad.length) console.log(g, bad.join(' / ')); else ok++; await c.close();
  };
  for (let i = 0; i < games.length; i += 4) await Promise.all(games.slice(i, i + 4).map((g) => one(g).catch((e) => console.log(g, e.message.slice(0, 160)))));
  console.log(`問題なし ${ok} / ${games.length}`); await b.close(); if (ok < games.length || !games.length) process.exit(1);
})();
