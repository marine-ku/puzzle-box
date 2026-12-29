# 引き継ぎ：いちごおもちゃ箱（公開サイト）

（以前の名前は「パズルのおもちゃ箱」。アドレスとリポジトリ名の `puzzle-box` は、そのときのまま）

このリポジトリは、ブラウザゲームを公開しているサイトです。新しいゲームを足すときは、このファイルを最初に読んでください。

- 公開先：https://marine-ku.github.io/puzzle-box/ （GitHub Pages。`main` ブランチのルートをそのまま配る。ビルドはない）
- `main` に push すると、数分で公開ページに反映される
- **ゲームの元のファイルは、別のリポジトリ `marine-ku/Claude` の各フォルダにある。** ここにあるゲームのフォルダは、そこから書き出したコピー。ここで直接直さず、元を直して書き出し直す
- ユーザーへの説明は日本語（丁寧語）で。画面の操作をお願いするときは、ボタンの文字をそのまま書き、1つずつ案内する

## 載っているゲーム

| フォルダ | 元（marine-ku/Claude） | 保存名（`SiteCloud.open`） | ブラウザ保存のキー（localStorage） |
|---|---|---|---|
| `amedama-pop/` | `amedama-pop/` | `amedama` | `amedama-pop-v1` |
| `kasane-tile/` | `kasane-tile/` | `kasane` | `kasane-tile-v1` |
| `tsumitsumi-todofuken/` | `tsumitsumi-todofuken/` | `tsumitsumi` | `tsumitsumi-todofuken-v1` |
| `tsumitsumi-sekai/` | `tsumitsumi-sekai/` | `tsumitsumi-sekai` | `tsumitsumi-sekai-v1` |
| `purun-block/` | `purun-block/` | `purun` | `purun-block-v1` |
| `irowake-juice/` | `irowake-juice/` | `irowake` | `irowake-juice-v1` |
| `kuttsuki-hoshi/` | `kuttsuki-hoshi/` | `kuttsuki` | `kuttsuki-hoshi-v1` |
| `nyoro-nyoro/` | `nyoro-nyoro/` | `nyoro` | `nyoro-nyoro-v1` |
| `warawara-piyo/` | `warawara-piyo/` | `warawara` | `warawara-piyo-v1` |
| `omukae-parking/` | `omukae-parking/` | `omukae` | `omukae-parking-v1` |
| `awaawa-suizokukan/` | `awaawa-suizokukan/` | `awaawa` | `awaawa-suizokukan-v1` |
| `hippari-golf/` | `hippari-golf/` | `golf` | `hippari-golf-v1` |
| `ito-tsunagi/` | `ito-tsunagi/` | `ito` | `ito-tsunagi-v1` |
| `pakupaku-hole/` | `pakupaku-hole/` | `hole` | `pakupaku-hole-v1` |
| `tenteko-cake/` | `tenteko-cake/` | `cake` | `tenteko-cake-v1` |
| `kurukuru-tower/` | `kurukuru-tower/` | `tower` | `kurukuru-tower-v1` |
| `nurinuri-jintori/` | `nurinuri-jintori/` | `jintori` | `nurinuri-jintori-v1` |
| `ringo-kororin/` | `ringo-kororin/` | `ringo` | `ringo-kororin-v1` |
| `pyonpyon-hopping/` | `pyonpyon-hopping/` | `hopping` | `pyonpyon-hopping-v1` |
| `burabura-jungle/` | `burabura-jungle/` | `jungle` | `burabura-jungle-v1`（ほかに、この端末だけの `burabura-jungle-v1-kage`） |

新しいゲームを足したら、この表にも1行足す。保存名とキーは、ほかのゲームとかぶらないものにする。

## 新しいゲームを載せる手順

1. **ゲームを作る**：`marine-ku/Claude` に新しいフォルダを作って作る（そのリポジトリの `CLAUDE.md` の決まりに従う）。下の「ゲームの条件」を満たすようにする。
2. **書き出す**：`marine-ku/Claude` のルートで
   ```sh
   node tools/export-site.js <このリポジトリのフォルダ> <ゲームのフォルダ名>
   ```
   中身が変わったゲーム（新しいゲームも）には、`--note "<直した内容をひとことで>"` が要る。最終更新の日時と一緒に、遊ぶ人に見える（丁寧語で短く。例：`--note "穴をゆっくり動かせるようにしました"`）。
   `index.html`・`style.css`・`*.js` だけがコピーされ、`index.html` の最初の `<script src=...>` の前に、共通の `../firebase-config.js`・`../cloud.js`・`../site-nav.js` を読む行が入る。
3. **表紙の画像とアイコン**：ゲームの画面のスクリーンショットを `<フォルダ名>.jpg` としてルートに置く（縦長、幅 500px 前後、JPEG の画質 80 くらい）。Playwright で撮って、Pillow などで JPEG にすればよい。
   トップページのアイコン `<フォルダ名>-icon.jpg`（256×256）は、表紙の切り抜きではなく、`tools/make-game-icons.js` の `ICONS` にそのゲームの絵柄（色・キャラクター・形）をまねた描き方を1つ足して、`node tools/make-game-icons.js <フォルダ名>` で作る。文字は入れない（下に名前が出る）。作ったら、ほかのアイコンと並べて見て、角を丸めて小さく出しても何のゲームか分かるかを確かめる。
4. **トップページ（`index.html`）と、せつめいのページ（`guide/index.html`）に1つずつ足す**（トップページは短くしておきたいという希望なので、トップページにはアイコンだけを置き、説明は書かない）：
   - トップページのアイコンの並び（`<nav class="picker">`）に `<a class="tile" href="<フォルダ名>/"><img src="<フォルダ名>-icon.jpg" …><span>名前</span></a>` を1つ足す。名前が長いときは、折り返したい所に `<wbr>` を入れる
   - `guide/index.html` の一覧（`<ul class="list">`）に、アイコン・名前・ひとことの1行を足す
   - `guide/index.html` の既存の `<section class="game" id="<フォルダ名>" style="background:#…">…</section>` を1つコピーして、`id`・背景色（暗めの色）・画像・`alt`・名前・説明・箇条書き・リンク（`href="../<フォルダ名>/"`）を書きかえる。1本ずつ `guide/#<フォルダ名>` で開く。「前へ・次へ」は自動で付く
   - 「あそぶ」ボタンの色は `.pink` `.orange` のようなクラス。新しい色ならクラスを足す（白い文字が読める濃さにする）
   - `<meta name="description">` の「ゲーム3つ」などの数と、紹介文を合わせる
5. **ホーム画面のアプリ（`manifest.webmanifest`）**：`shortcuts` に `{ "name": "<ゲーム名>", "url": "<フォルダ名>/", ... }` を1つ足す（アイコンを長押ししたときの一覧）。`sw.js` は、トップページのアイコン（`class="tile"`）のリンクから自動でゲームを見つけるので、直さなくてよい
6. **README.md**：ゲームの表と「ファイル構成」に1行ずつ足す。「ゲームを更新するとき」のコマンドにもフォルダ名を足す。
7. **確かめる**：このリポジトリのルートで `node tools/check-site.js`（Node.js と Playwright が要る）。「OK」と出ればよい。
8. **公開**：コミットして `main` に push する。ユーザーの希望で、push の前に確認はしない（ゲームの修正・`marine-ku/Claude` へのプルリクエスト・ここへの反映・Claude のアーティファクトの更新まで、まとめて行う）。数分後、ユーザーに公開ページを開いて遊べるか見てもらう。

既存のゲームを直したときは、`marine-ku/Claude` で直してから、手順2・7・8だけ行う。

## 最終更新の日時

トップページ（全体と、アイコンの下）・せつめいのページ（日時と内容）・ゲームの上のバー（いま開いている版の日時）に出る。日本時間。

- `updates.js` と、各ゲームの `index.html` の `<meta name="game-updated">` に入っている。どちらも `tools/export-site.js`（`marine-ku/Claude`）が、**中身が変わったゲームにだけ**付ける。手で直さない
- このリポジトリだけを直したとき（トップページ・`cloud.js`・`site-nav.js` など、遊ぶ人に関わるもの）は、`marine-ku/Claude` で `node tools/export-site.js <このリポジトリのフォルダ> --note "<直した内容>"`（ゲーム名なし）。説明の文書や道具だけを直したときは要らない

## ゲームの条件

- **フォルダの中だけで動く**：`index.html` から `<script src="…">` で JS を読み、ファイルは `index.html`・`style.css`・`*.js` だけ。画像や音のファイルは書き出しでコピーされないので、絵は canvas や SVG で描き、音は WebAudio で鳴らす（どうしても要るなら `tools/export-site.js` を直す）。
- **画面全体を `<div id="app">` に入れ、高さは `100dvh` にする**：`site-nav.js` が画面の上に「トップページへ戻るバー」（高さ 42px＋ノッチの分）を出し、`#app` をその分だけ低くする。ダイアログの背景を `.sheet`（`position:fixed; inset:0`）にしていれば、バーの下から始まるように直される。ほかの作りのときは `site-nav.js` の CSS をそのゲームに合わせて足す
- **描く回数をおさえる**（スマホの電池と発熱のため）：`requestAnimationFrame` のたびに描かない。計算（`update`）は毎回でよいが、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間や20秒さわらないときは約10回にする。見本は各ゲームの `ui.js` の先頭の `inMotion()` と `due()`（動いているかどうかの条件 `inMotion()` は、ゲームごとに書く。書きもらすと、動きがカクカクする）。音の装置（AudioContext）も、12秒鳴らなければ休ませる（`restT`）。`tools/check-site.js` が、メニューの間の描く回数（1秒に25回まで）を確かめる
  - 時間がたっても絵が変わらない場面（止まっているパズル、お店が止まっているメニューなど）では、念のための1秒に1回だけにする。見本は `kasane-tile/ui.js` の `still()`。点滅やお手本の動きがあるときは `still()` を false にする
- **画面の細かさは2倍まで**：`Math.min(window.devicePixelRatio || 1, 2)`。3倍にしても見分けがつかず、塗る点が2倍以上になって発熱のもとになる（`tools/check-site.js` が確かめる）
- **部品の多い絵はとっておく**：毎回部品から描かず、1回描いた canvas を使い回す（見本は `tenteko-cake/ui.js` の `stamp()`。枚数の上限を決め、画面の大きさが変わったら捨てる）
- **ブラウザ保存のキーはゲームごとに別にする**：同じドメイン（`marine-ku.github.io`）のゲームは localStorage を共有する。`<フォルダ名>-v1` のようにする。
- **ログインして保存（任意だが、付けるのがおすすめ）**：公開ページでは `window.SiteCloud` がある（`cloud.js`）。ゲームのスクリプトより先に読まれるので、起動時にあるかどうかで分かる。
  - `await SiteCloud.open('<保存名>')` → ログインしていれば保存場所 `{ get(), set(d) }`、していなければ `null`
    - `get()` → `{ exists, data(), metadata }`、`set({ save: '<JSON文字列>', at: <数値> })`
    - 1件の大きさは 1MiB まで（Firestore の上限）。盤面とスコア程度なら問題ない
  - `SiteCloud.signedIn()`、`SiteCloud.name()`（表示名）、`SiteCloud.signIn()`、`SiteCloud.signOut()`、`SiteCloud.onChange(f)`（ログイン状態が変わると `f(true/false)`）
  - Firebase のプログラム（約510KB）は、ログインしている端末でだけ最初に読み込む。ログインしているかは localStorage の `puzzle-box-login`（'1'／'0'）におぼえる。していない端末では `signIn()` のときに読み込み、小さな窓でもう一度押してもらう（読み込みを待ってからログイン画面を開くと、ブラウザに止められるため）。ゲーム側は気にしなくてよい
  - `SiteCloud` がない場所（ファイルを直接開いたとき、Claude の共有ページ）でも、ブラウザ保存だけで遊べるようにする
- **実装の見本**：`marine-ku/Claude` の `kasane-tile/ui.js` の「Claude のアカウントへの保存」の部分（`cloudQueue`・`cloudSave`・`openCloud`・`cloudInit`・`accountBtn`・`accountAct`）と、`persist()`・`start()` の中の `ready`・`bootFresh` の使い方。コピーして、保存名・`progress`（進み具合の比べ方）・読み込んだあとの再開のしかたを、そのゲームに合わせて変える。考え方は次のとおり。
  - 起動したら `cloudInit()`。この端末にブラウザ保存がないとき（`bootFresh`）や、アカウントの保存のほうが新しいときは、アカウントの保存で続ける
  - あとからログインしたときは、進んでいるほうの保存で続ける（`progress` で比べる）
  - アカウントへの保存は、遊んでいる間は30秒に1回まで（`CLOUD_EVERY`）。クリアしたときと、画面を閉じたとき（`visibilitychange`・`pagehide`）は `cloudNow()` ですぐ保存する。操作のたびに書き込まない（無料枠のため。1人が1時間遊んで書き込みは120回ほど）
  - 保存に失敗しても、ブラウザ保存だけで遊び続けられるようにする
  - メニューに `accountBtn()` のボタン（「Googleでログインして保存」／「ログアウト（名前）」）を置く。名前は `esc()` でエスケープする

## Firebase（ログインと保存）

- プロジェクト ID：`game-a3b30`（持ち主はユーザーの Google アカウント）。料金は無料の Spark プランで、クレジットカードは登録していない。**有料プラン（Blaze）への切りかえは勧めない**
- 設定の値は `firebase-config.js`（公開してよい値。守りはルールで行う）
- ログイン：Google。承認済みドメインに `marine-ku.github.io` を登録済み
- 保存場所：Firestore の `users/{ログインした人のID}/games/{保存名}`。ルールは `firestore.rules`（ユーザーが Firebase の画面に貼ったもの）。保存名は何でも通るので、**ゲームを足してもルールを変える必要はない**
- 無料枠の目安（1日）：書き込み2万回、読み込み5万回、容量1GB。超えた日は、その日の残りだけアカウントへの保存が止まる（ブラウザ保存は続く）
- Firebase の画面はメニューの名前や場所がよく変わる。案内するときは直接のリンクを使う
  - ログイン：https://console.firebase.google.com/project/game-a3b30/authentication
  - 保存場所：https://console.firebase.google.com/project/game-a3b30/firestore
  - ルール：https://console.firebase.google.com/project/game-a3b30/firestore/rules

## Claude（クラウドの作業環境）で作業するときの注意

- **このリポジトリの設定（公開・非公開、GitHub Pages）は Claude からは変えられない**（API が拒否される）。必要ならユーザーに画面の手順を案内する
- 作業環境のネットワークから `marine-ku.github.io` や `www.gstatic.com`（Firebase の読み込み元）に届かないことがある。公開ページやログインの確認はユーザーにお願いし、手元では `tools/check-site.js` で確かめる（本物の Firebase の代わりに、メモリに保存するにせものを使う）
- iPhone・iPad では、ホーム画面に追加したアプリと Safari とで、ブラウザ保存（localStorage）が別々になる。両方で続きを遊ぶには Google でログインする
- ホーム画面のアプリの更新：`sw.js` はブラウザのキャッシュを使わず、ページを開くたびにサーバーに新しい版があるかを確かめる（GitHub Pages は10分間の使い回しを許して配るため）。トップページは、1分より長く裏にいたあと戻ってきたら、サーバーのトップページの更新時刻（`Last-Modified`、なければ `ETag`）を HEAD で確かめ、開いたときから変わっていたときだけ読み込み直す（以前は毎回読み込み直していて、戻るたびに重く、読み込み直しの途中でアイコンを押してもきかないことがあった）。ゲームの画面は遊んでいる途中かもしれないので読み込み直さず、次に開いたときに新しくなる。「更新されない」と言われたら、アプリを完全に閉じて（アプリの切りかえ画面で上にはらう）から開き直してもらう
- つながりが弱いとき（電波はあるのに返事が来ないとき）：`sw.js` は、ページと、ページが読む `.js`・`.css` を**ひとそろいで**確かめ、2.5秒でそろわなければあきらめて、端末にとっておいたものを出す（そのあと1分は待たずにすぐ出す。裏で最新がそろったら、次に開いたときから使う）。ひとそろいにしているのは、新しいページと古いプログラムがまざって動かなくなるのを防ぐため。画像はとっておいたものを先に出して裏で新しくする。Google Fonts も `sw.js` がとっておく（返事を待つ間、画面が真っ白になるため）
- そのため、ゲームが読む `.js`・`.css` は、`index.html` に `src="…"`・`href="…"` でじかに書く（プログラムの中から後で読みこむと、ひとそろいに入らず、更新されなくなる）
- このリポジトリをセッションに足すときは、`add_repo` で `marine-ku/puzzle-box` を push 権限で追加してから clone する

## ファイル構成

| ファイル | 内容 |
|---|---|
| `index.html`, `*.jpg` | トップページ（アイコンを並べてゲームを選ぶ）と、表紙の画像（`<フォルダ名>.jpg`）・アイコン（`<フォルダ名>-icon.jpg`） |
| `amedama-pop/`, `kasane-tile/`, `tsumitsumi-todofuken/`, `tsumitsumi-sekai/`, `purun-block/`, `irowake-juice/`, `kuttsuki-hoshi/`, `nyoro-nyoro/`, `warawara-piyo/`, `omukae-parking/`, `awaawa-suizokukan/`, `hippari-golf/`, `ito-tsunagi/`, `pakupaku-hole/`, `tenteko-cake/`, `kurukuru-tower/`, `nurinuri-jintori/`, `ringo-kororin/`, `pyonpyon-hopping/`, `burabura-jungle/` | 各ゲーム（`marine-ku/Claude` から書き出したもの。直接直さない） |
| `guide/index.html` | ゲームのせつめい。一覧から選ぶと、1本ずつ見せる（`guide/#<フォルダ名>`） |
| `updates.js` | 最終更新の日時と内容（`tools/export-site.js` が書く） |
| `cloud.js` | Google でログインして保存する仕組み（`window.SiteCloud`）。設定がなければ何もしない |
| `site-nav.js` | ゲームの画面の上に出す、トップページへ戻るバー。ゲームの画面でも、ホーム画面に追加できるようにする設定を足す |
| `manifest.webmanifest` | ホーム画面に追加したときのアプリの名前・アイコン・色・ショートカット |
| `sw.js` | ホーム画面のアプリ用。ファイルを端末にとっておき、電波がなくても、つながりが弱くても遊べるようにする（ふつうにつながるときは最新を出す） |
| `icon-*.png`, `apple-touch-icon.png` | アプリのアイコン。元の絵は `tools/icon.svg`、作り直しは `node tools/make-icons.js` |
| `firebase-config.js` | Firebase の設定の値 |
| `firestore.rules` | 保存を本人だけが読み書きできるようにするルール（Firebase に貼ったものの控え） |
| `tools/check-site.js` | 公開前の確認スクリプト |
| `tools/icon.svg`, `tools/make-icons.js` | アプリのアイコンの元の絵と、PNG を作るスクリプト |
| `tools/make-game-icons.js` | トップページに並べるゲームのアイコン（`<フォルダ名>-icon.jpg`）を描くスクリプト |
| `.nojekyll` | GitHub Pages でファイルをそのまま配るための目印 |
| `CLAUDE.md` | この引き継ぎ |
