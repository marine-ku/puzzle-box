// サイト共通（ゲームの画面）：いちばん上に、トップページへ戻るバーを出す。
// あわせて、ホーム画面に追加したアプリとして開けるように、アイコンなどの設定と sw.js の登録をする。
// ゲームの index.html に、書き出し（tools/export-site.js）のときに読み込む行が入る。
// ゲームの画面全体の入れ物（#app、高さ 100dvh）を、バーの高さの分だけ低くする。
(() => {
  'use strict';
  if (document.querySelector('.site-nav')) return;
  const css = `
:root{--site-nav-h:calc(42px + env(safe-area-inset-top))}
.site-nav{position:fixed;top:0;left:0;right:0;z-index:100;height:var(--site-nav-h);padding:env(safe-area-inset-top) max(10px,env(safe-area-inset-right)) 0 max(10px,env(safe-area-inset-left));display:flex;align-items:center;background:#00000040;box-shadow:0 1px 0 #ffffff14}
.site-nav .in{width:100%;max-width:600px;margin:0 auto;display:flex;align-items:center}
.site-nav a{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px 0 8px;border-radius:999px;background:#ffffff1f;color:#fff;text-decoration:none;font:800 14px/1 "M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif;white-space:nowrap}
.site-nav a:hover{background:#ffffff33}
.site-nav a:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}
.site-nav .upd{margin-left:auto;padding-left:10px;color:#fff;font:500 12px/1 "M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif;white-space:nowrap}
.site-nav svg{width:22px;height:22px;flex:none}
html.site-nav-on body{padding-top:var(--site-nav-h)}
html.site-nav-on #app{height:calc(100dvh - var(--site-nav-h));padding-top:8px}
html.site-nav-on .sheet{top:var(--site-nav-h)}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const nav = document.createElement('nav');
  nav.className = 'site-nav';
  nav.setAttribute('aria-label', 'サイト');
  nav.innerHTML = `<div class="in"><a href="../" aria-label="トップページ（いちごおもちゃ箱）にもどる">
<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 10v9.5h4.5v-5.5h4v5.5h4.5V10" fill="#ffffff33" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>
<span>いちごおもちゃ箱</span></a></div>`;
  // いま開いている版の、最終更新の日時（書き出しのときに index.html に入る）。古い版が端末に残っていないかも、これで分かる
  const at = ((document.querySelector('meta[name=game-updated]') || {}).content || '').match(/^(\d+)-(\d+)-(\d+)T(\d+:\d+)/);
  if (at) { const s = document.createElement('span'); s.className = 'upd'; s.textContent = `更新 ${+at[1] === new Date().getFullYear() ? '' : at[1] + '/'}${+at[2]}/${+at[3]} ${at[4]}`; nav.firstChild.append(s); }
  document.documentElement.classList.add('site-nav-on');

  // ホーム画面に追加（アプリとして使う）ための設定。トップページと同じアプリになる
  const add = (tag, attrs) => { const el = document.createElement(tag); for (const k in attrs) el.setAttribute(k, attrs[k]); document.head.appendChild(el); };
  add('link', { rel: 'manifest', href: '../manifest.webmanifest' });
  add('link', { rel: 'icon', type: 'image/png', href: '../icon-192.png' });
  add('link', { rel: 'apple-touch-icon', href: '../apple-touch-icon.png' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'いちごおもちゃ箱' });
  add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black' });
  if (!document.querySelector('meta[name=theme-color]')) add('meta', { name: 'theme-color', content: getComputedStyle(document.body).backgroundColor || '#1d1233' });
  // sw.js 自体も、ブラウザのキャッシュを使わずに新しい版があるかを確かめる。ゲームの画面は遊んでいる途中かもしれないので、読み込み直しはしない（次に開いたときに新しくなる）
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('../sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
  document.body.insertBefore(nav, document.body.firstChild);
})();
