// サイト共通：ゲームの画面のいちばん上に、トップページへ戻るバーを出す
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
  nav.innerHTML = `<div class="in"><a href="../" aria-label="トップページ（パズルのおもちゃ箱）にもどる">
<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 10v9.5h4.5v-5.5h4v5.5h4.5V10" fill="#ffffff33" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>
<span>パズルのおもちゃ箱</span></a></div>`;
  document.documentElement.classList.add('site-nav-on');
  document.body.insertBefore(nav, document.body.firstChild);
})();
