// サイト共通：Google でログインして、進み具合を Firebase（Firestore）に保存する仕組み。
// firebase-config.js に設定がないときは何もしない（ゲームはブラウザへの保存だけで動く）。
// 保存場所は users/<ログインした人のID>/games/<ゲーム名>。本人しか読み書きできないよう、Firestore のルールで守る。
(() => {
  'use strict';
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg || !cfg.apiKey) return;
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const load = (src) => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });
  let auth = null, db = null, user = null;
  const subs = [];
  const ready = (async () => {
    for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) await load(SDK + f);
    window.firebase.initializeApp(cfg);
    auth = window.firebase.auth();
    db = window.firebase.firestore();
    try { await auth.getRedirectResult(); } catch (e) { /* ログインのやり直しは、メニューのボタンから */ }
    await new Promise((done) => {
      let first = true;
      auth.onAuthStateChanged((u) => {
        user = u;
        if (first) { first = false; done(); } else subs.forEach((f) => f(!!u));
      });
    });
  })().catch(() => { auth = null; });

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
      await ready;
      if (!auth) throw new Error('unavailable');
      const p = new window.firebase.auth.GoogleAuthProvider();
      try { await auth.signInWithPopup(p); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) await auth.signInWithRedirect(p);
        else if (!(e && e.code === 'auth/popup-closed-by-user')) throw e;
      }
    },
    async signOut() { await ready; if (auth) await auth.signOut(); }
  };
})();
