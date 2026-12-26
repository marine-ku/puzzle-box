// サイト共通：Google でログインして、進み具合を Firebase（Firestore）に保存する仕組み。
// firebase-config.js に設定がないときは何もしない（ゲームはブラウザへの保存だけで動く）。
// 保存場所は users/<ログインした人のID>/games/<ゲーム名>。本人しか読み書きできないよう、Firestore のルールで守る。
//
// Firebase のプログラムは大きい（約510KB。ゲーム本体の多くは数十KB）ので、ログインしている端末でだけ、最初に読み込む。
// ログインしているかどうかは、この端末の localStorage（FLAG）におぼえておく：'1' している、'0' していない、なし まだ分からない。
// していない端末では、ログインのボタンを押したときに読み込む。
(() => {
  'use strict';
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) return;
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/', FLAG = 'puzzle-box-login';
  const flag = () => { try { return localStorage.getItem(FLAG); } catch (e) { return null; } };
  const mark = (v) => { try { localStorage.setItem(FLAG, v); } catch (e) { /* おぼえられないときは、毎回たしかめる */ } };
  const load = (src) => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error(src)); }; document.head.appendChild(s); });
  let auth = null, db = null, user = null, starting = null;
  const subs = [];

  // 読み込みを待つ間に出ていたメニューのボタンを、「ログアウト」に直す（「ログインして保存」のつもりで押して、ログアウトしてしまわないように）
  const relabel = () => document.querySelectorAll('[data-a=account]').forEach((b) => { b.textContent = 'ログアウト（' + (user.displayName || user.email || 'ログイン中') + '）'; });

  // Firebase を読み込んで、ログインの状態が分かるまで待つ。読み込めなかったときは、次に呼ばれたときにやり直す
  function start() {
    if (!starting) starting = begin().catch(() => { auth = null; starting = null; });
    return starting;
  }
  async function begin() {
    for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) await load(SDK + f);
    if (!window.firebase.apps.length) window.firebase.initializeApp(cfg);
    const a = window.firebase.auth();
    db = window.firebase.firestore();
    try { await a.getRedirectResult(); } catch (e) { /* ログインのやり直しは、メニューのボタンから */ }
    await new Promise((done) => {
      let first = true;
      a.onAuthStateChanged((u) => {
        user = u; mark(u ? '1' : '0');
        if (first) { first = false; if (u) relabel(); done(); } else subs.forEach((f) => f(!!u));
      });
    });
    auth = a;
  }
  // この仕組みになる前からログインしている端末を見落とさないよう、おぼえがないときは、Firebase の保存場所がこの端末にあるかを見る。
  // 調べられないブラウザでは、1回だけ読み込んでたしかめる（その結果をおぼえる）
  async function mayBeSignedIn() {
    const f = flag();
    if (f) return f === '1';
    try {
      if (Object.keys(localStorage).some((k) => k.startsWith('firebase:authUser:'))) return true;
      const names = (await indexedDB.databases()).map((d) => d.name);
      if (!names.includes('firebaseLocalStorageDb')) { mark('0'); return false; }
    } catch (e) { /* 調べられない */ }
    return true;
  }
  const ready = mayBeSignedIn().then((yes) => (yes ? start() : null));

  // 読み込んだあとに、もう一度押してもらう小さな窓。
  // ログインの画面（別の窓）は、押した直後でないとブラウザに止められるため、読み込みを待ってからは開けない
  function askAgain(wait) {
    return new Promise((ok, ng) => {
      const box = document.createElement('div');
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Googleでログイン');
      box.style.cssText = 'position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;background:#000000a6;font:800 16px/1.6 "M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif';
      const btn = 'display:block;width:100%;min-height:52px;margin-top:10px;border:0;border-radius:999px;font:inherit;cursor:pointer;';
      box.innerHTML = `<div style="width:min(340px,100%);padding:22px 20px;border-radius:24px;background:#fffaf0;color:#3b2b36;text-align:center"><p style="margin:0" aria-live="polite">ログインの準備をしています…</p><button type="button" disabled style="${btn}background:#ffcf3f;color:#3b2b00;opacity:.45">Googleのログイン画面をひらく</button><button type="button" style="${btn}background:#eee4dc;color:#3b2b36">やめる</button></div>`;
      const say = box.querySelector('p'), [go, no] = box.querySelectorAll('button');
      const close = (f) => { box.remove(); f(); };
      box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(() => ok(false)); });
      no.onclick = () => close(() => ok(false));
      go.onclick = () => close(() => ok(true));
      document.body.appendChild(box); no.focus();
      wait.then(() => {
        if (!box.isConnected) return;
        if (!auth) { close(() => ng(new Error('unavailable'))); return; }
        say.textContent = '準備ができました'; go.disabled = false; go.style.opacity = 1; go.focus();
      });
    });
  }

  window.SiteCloud = {
    // ゲームから呼ばれる：ログインしていれば保存場所を返す（いなければ null）
    async open(name) {
      await ready;
      if (!auth || !user) return null;
      const ref = db.collection('users').doc(user.uid).collection('games').doc(name);
      return {
        get: async () => { const s = await ref.get(); return { exists: s.exists, data: () => s.data(), metadata: s.metadata }; },
        set: (d) => ref.set(d)
      };
    },
    signedIn: () => !!user,
    name: () => (user && (user.displayName || user.email)) || '',
    onChange: (f) => { subs.push(f); },
    async signIn() {
      if (!auth && !(await askAgain(start()))) return;
      if (user) { subs.forEach((f) => f(true)); return; }   // 読み込んだら、もうログインしていた
      const p = new window.firebase.auth.GoogleAuthProvider();
      try { await auth.signInWithPopup(p); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { mark('1'); await auth.signInWithRedirect(p); }   // 戻ってきたときに、最初に読み込むように
        else if (!(e && e.code === 'auth/popup-closed-by-user')) throw e;
      }
    },
    async signOut() { await ready; if (auth) await auth.signOut(); }
  };
})();
