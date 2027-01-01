# 引き継ぎ：いちごおもちゃ箱（公開サイト）

ブラウザゲームを公開しているサイト（以前の名前は「パズルのおもちゃ箱」。アドレスとリポジトリ名の `puzzle-box` は、そのときのまま）。新しいゲームを足すときは、このファイルを最初に読む。

- 公開先：https://marine-ku.github.io/puzzle-box/ （GitHub Pages。`main` に push すると、数分で反映される。ビルドはない）
- **ゲームの元のファイルは、別のリポジトリ `marine-ku/Claude` の各フォルダにある。** ここのゲームのフォルダは書き出したコピーなので、直接直さず、元を直して書き出し直す
- どんなゲームを作るか・気をつけることは、`marine-ku/Claude` の `GAMES.md`
- ログインと保存・Firebase・`sw.js`（電波がないときや更新のされ方）を直すとき、「更新されない」などの相談を受けたときは、`DETAILS.md` を読む。ファイルの一覧は `README.md`
- ユーザーへの説明は日本語（丁寧語）で。画面の操作をお願いするときは、ボタンの文字をそのまま書き、1つずつ案内する

## 保存名の一覧

ブラウザ保存（localStorage）のキーは、どのゲームも `<フォルダ名>-v1`。アカウントの保存名（`SiteCloud.open`）は次のとおり（フォルダ名＝保存名）。**新しいゲームは、かぶらない名前にして、ここに足す。**

`amedama-pop`＝`amedama`、`kasane-tile`＝`kasane`、`tsumitsumi-todofuken`＝`tsumitsumi`、`tsumitsumi-sekai`＝`tsumitsumi-sekai`、`purun-block`＝`purun`、`irowake-juice`＝`irowake`、`kuttsuki-hoshi`＝`kuttsuki`、`nyoro-nyoro`＝`nyoro`、`warawara-piyo`＝`warawara`、`omukae-parking`＝`omukae`、`awaawa-suizokukan`＝`awaawa`、`hippari-golf`＝`golf`、`ito-tsunagi`＝`ito`、`pakupaku-hole`＝`hole`、`tenteko-cake`＝`cake`、`kurukuru-tower`＝`tower`、`nurinuri-jintori`＝`jintori`、`ringo-kororin`＝`ringo`、`pyonpyon-hopping`＝`hopping`、`burabura-jungle`＝`jungle`、`kaban-yusha`＝`kaban`、`kocchi-moai`＝`moai`、`gungun-osakana`＝`gungun`、`suisui-kukou`＝`kukou`、`morimori-toride`＝`toride`、`yurayura-crane`＝`crane`

## 新しいゲームを載せる手順

1. **ゲームを作る**：`marine-ku/Claude` に新しいフォルダを作る（そのリポジトリの `CLAUDE.md` と `GAMES.md`、下の「ゲームの条件」に従う）。
2. **書き出す**：`marine-ku/Claude` のルートで
   `node tools/export-site.js <このリポジトリのフォルダ> <フォルダ名> --note "<直した内容をひとことで>"`
   - `--note` と更新の日時は、遊ぶ人に見える（丁寧語で短く。例：「穴をゆっくり動かせるようにしました」）
   - `index.html`・`style.css`・`*.js` だけがコピーされ、共通の `firebase-config.js`・`cloud.js`・`site-nav.js` を読む行が入る
3. **表紙とアイコン**：表紙は、ゲームの画面を `<フォルダ名>.jpg` としてルートに置く（縦長、幅500px、画質80くらい）。アイコン `<フォルダ名>-icon.jpg` は、`tools/make-game-icons.js` の `ICONS` に描き方を足して `node tools/make-game-icons.js <フォルダ名>` で作る。文字は入れず、小さくても何のゲームか分かるようにする。
4. **トップページ（`index.html`）**：`<nav class="picker">` にアイコンを1つ足す（長い名前は、折り返す所に `<wbr>`）。短くしておきたいという希望なので、説明は書かない。`<meta name="description">` のゲームの数も直す。
5. **せつめい（`guide/index.html`）**：一覧（`<ul class="list">`）に1行と、`<section class="game" id="<フォルダ名>">` を1つ、ほかのゲームをまねて足す。「あそぶ」ボタンの色のクラスも足す（白い文字が読める濃さ）。
6. **そのほか**：`manifest.webmanifest` の `shortcuts`、`README.md` のゲームの表、このファイルの「保存名の一覧」に1つずつ足す。`sw.js` は直さなくてよい。
7. **確かめる**：`node tools/check-site.js` で「OK」と出ること。
8. **公開**：`main` に push する（ユーザーの希望で、確認はしない）。数分後に `node tools/check-live.js` で、公開ページが動くかを見る（ネットワークの設定で届かないときは、ユーザーに見てもらう）。

ゲームを直したときは、`marine-ku/Claude` で直してから、手順2・7・8だけ行う。このリポジトリだけを直したとき（トップページ・`cloud.js` など、遊ぶ人に関わるもの）は、手順2をゲーム名なしで行う（全体の更新の日時が付く）。日時は手で直さない。

## ゲームの条件

- **フォルダの中だけで動く**：`index.html` から `<script src="…">` で JS を読み、ファイルは `index.html`・`style.css`・`*.js` だけ。画像や音のファイルは書き出しでコピーされないので、絵は canvas や SVG で描き、音は WebAudio で鳴らす（どうしても要るなら `tools/export-site.js` を直す）。
- **画面全体を `<div id="app">` に入れ、高さは `100dvh` にする**：`site-nav.js` が画面の上に「トップページへ戻るバー」（高さ 42px＋ノッチの分）を出し、`#app` をその分だけ低くする。ダイアログの背景を `.sheet`（`position:fixed; inset:0`）にしていれば、バーの下から始まるように直される。ほかの作りのときは `site-nav.js` の CSS をそのゲームに合わせて足す
- **描く回数をおさえる**（スマホの電池と発熱のため）：`requestAnimationFrame` のたびに描かない。計算（`update`）は毎回でよいが、描くのは、動いている間は1秒に約60回、止まっているときは約20回、メニューの間や20秒さわらないときは約10回にする。見本は各ゲームの `ui.js` の先頭の `inMotion()` と `due()`（動いているかどうかの条件 `inMotion()` は、ゲームごとに書く。書きもらすと、動きがカクカクする）。音の装置（AudioContext）も、12秒鳴らなければ休ませる（`restT`）。`tools/check-site.js` が、メニューの間の描く回数（1秒に25回まで）を確かめる
  - 時間がたっても絵が変わらない場面（止まっているパズル、お店が止まっているメニューなど）では、念のための1秒に1回だけにする。見本は `kasane-tile/ui.js` の `still()`。点滅やお手本の動きがあるときは `still()` を false にする
- **画面の細かさは2倍まで**：`Math.min(window.devicePixelRatio || 1, 2)`。3倍にしても見分けがつかず、塗る点が2倍以上になって発熱のもとになる（`tools/check-site.js` が確かめる）
- **部品の多い絵はとっておく**：毎回部品から描かず、1回描いた canvas を使い回す（見本は `tenteko-cake/ui.js` の `stamp()`。枚数の上限を決め、画面の大きさが変わったら捨てる）
- **ブラウザ保存のキーはゲームごとに別にする**：同じドメイン（`marine-ku.github.io`）のゲームは localStorage を共有する。`<フォルダ名>-v1` のようにする。
- **読むファイルは `index.html` にじかに書く**：`.js`・`.css` は、`src="…"`・`href="…"` で読む（プログラムの中から後で読むと、ホーム画面のアプリで更新されなくなる）。
- **ログインして保存**：ブラウザ保存に加えて付ける。`marine-ku/Claude` の `kasane-tile/ui.js` の「Claude のアカウントへの保存」の部分（`cloudQueue`・`cloudSave`・`openCloud`・`cloudInit`・`accountBtn`・`accountAct`）と、`persist()`・`start()` の中の `ready`・`bootFresh` をコピーし、保存名・`progress`（どちらが進んでいるかの比べ方）・読み込んだあとの再開のしかたを、そのゲームに合わせる。
  - 遊んでいる間の保存は30秒に1回まで。クリアしたときと画面を閉じたときは、すぐ保存する（無料枠のため、操作のたびには書かない）。1件は1MiBまで
  - ログインの仕組み（`window.SiteCloud`）がない場所や、保存に失敗したときも、ブラウザ保存だけで遊べるようにする
  - メニューに `accountBtn()` のボタンを置く

## 作業の注意

- Firebase は無料の Spark プラン。**有料プラン（Blaze）への切りかえは勧めない。** ゲームを足しても、ルールは変えなくてよい
- このリポジトリの設定（公開・非公開、GitHub Pages）は、Claude からは変えられない。必要なら、ユーザーに画面の手順を案内する
- セッションに足すときは、`add_repo` で `marine-ku/puzzle-box` を push 権限で追加してから clone する
