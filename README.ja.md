# 404 Games（404ゲームズ）

404ページに置ける単一ファイルのcanvasミニゲーム20本。有名エラーページとアーケードクラシックへのオマージュ10本、定規を使ったオリジナル3本、紙とペンのオリジナル6本（うち3本はAIっぽい文章が題材）、PCを組み立てるゲーム1本です。Vanilla JS・依存ゼロ・ビルド不要、1ゲーム10〜32KB。404ページに`<script>`タグを1つ置くだけで、離脱するはずだった訪問者が遊んでいきます。

[English README](README.md) · **20本を遊べる紹介ページ: [kenimoto.dev/ja/products/404-games](https://kenimoto.dev/ja/products/404-games/)**

![同じ404 Gamesを2つのサイトの404に置いたところ。kenimoto.dev（紺、アーケード）と臭み取り（生成りと緑、紙飛行機）](docs/in-use.png)

導入例: [kenimoto.dev/ja/notexist](https://kenimoto.dev/ja/notexist)（アーケード）と [kusamitori.com/no-such-page/](https://kusamitori.com/no-such-page/)（紙飛行機1本だけ）。どちらもサイトの色に合わせて表示されます。

## 収録ゲーム

![20本を遊んでいる途中の画面](docs/games.png)

| ゲーム | オマージュ元 | ファイル |
|--------|-------------|---------|
| 🦖 RUNNER | Chromeのオフライン恐竜ランナー。404ブロックを飛び越える | `games/runner.js` |
| 👾 INVADERS | [KualoのSpace Invaders 404](https://www.kualo.com/404)。編隊が「404」の形 | `games/invaders.js` |
| 🧱 BREAKOUT | Atari Breakout。ブロックが「404」の形 | `games/breakout.js` |
| 🐍 SNAKE | Nokia / Google Snake。ゼロを食べて伸びる | `games/snake.js` |
| 🏓 PONG | Pong（Atari、1972）。7点先取でマシンに勝つ | `games/pong.js` |
| 🐤 FLAPPY | Flappy Bird。4-0-4の土管の隙間を飛ぶ | `games/flappy.js` |
| 👻 MAZE | クラシックなドットイーター。ドットを食べ尽くしゴーストをかわす | `games/maze.js` |
| ☄️ ASTEROIDS | Asteroids（Atari、1979）。漂う4と0を撃ち砕く | `games/asteroids.js` |
| 🔨 WHACK | モグラ叩きHTTP版。404を叩き、200 OKは見逃す | `games/whack.js` |
| 🔢 2048 | [2048（Gabriele Cirulli作）](https://github.com/gabrielecirulli/2048)。スライドしてマージ | `games/2048.js` |
| 📏 RULER | 理科の反応時間の実験。落ちる定規をつかむと、つかんだ目盛りがミリ秒に変わる（d = ½gt²） | `games/ruler.js` |
| 🎯 NEEDLE | 300〜500の目盛りを往復する針を404で止める。5ラウンド、回を追うごとに速くなる | `games/needle.js` |
| 👁️ EYEBALL | 両端の数字しかない定規で、聞かれた数の位置をタップ。目盛りが戻ってずれが分かる。最終ラウンドは必ず404 | `games/eyeball.js` |
| 🖍️ MARK | 短いメモの中のAIっぽい語だけに、30秒で印を付ける。普通の語に付けると減点 | `games/mark.js` |
| ✒️ STRIKE | 罫線の紙を落ちてくる語のうち、AIっぽい語だけを線で消す。3つ見逃すと紙が臭う | `games/strike.js` |
| ✂️ TRIM | くどいビジネス文の上でペンを下ろして上げ、取り消し線をくどい部分にぴったり重ねる。5ラウンド | `games/trim.js` |
| 💮 STAMP | コンベアで流れてくる書類の捺印欄に、揺れるはんこをまっすぐ押す | `games/stamp.js` |
| ✈️ PLANE | 紙飛行機を404に着地させる。AIっぽい語の吹き出しに当たると語の意味どおりに飛び方が変わり、着地のたびに大げさな講評が付く | `games/plane.js` |
| 🗂️ STACK | 左右に動く書類を山に落として積む。はみ出しは破れて落ちる。404枚目に何かがある | `games/stack.js` |
| 🖥️ BUILD | コンベアでPCを組み立てる。CPU・メモリ・グラボ・SSD・ファン・電源はケースへ入れ、ステーキやにんじんははじく。2台目からはSSDそっくりの板チョコやメモリそっくりのガムが混ざる | `games/build.js` |

紙の6本とBUILDは日本語と英語の語を持っています。コンテナの `data-lang`、なければページの `<html lang>` を見て、`ja` で始まれば日本語、それ以外は英語で出します。

実装はすべてオリジナルのオマージュです。図形とコード描画のピクセルアートのみで、アセットや商標のコピーは含みません。

## 使っているサイト

| | サイト | 404 に置いているもの | |
|---|--------|----------------------|---|
| <a href="https://kenimoto.dev/ja/notexist"><img src="docs/used-on/kenimoto-dev.jpg" width="240" alt="kenimoto.dev"></a> | [kenimoto.dev](https://kenimoto.dev/ja/notexist) | アーケード（20本） | 作者のサイト |
| <a href="https://kusamitori.com/no-such-page/"><img src="docs/used-on/kusamitori.jpg" width="240" alt="kusamitori.com"></a> | [kusamitori.com](https://kusamitori.com/no-such-page/) | PLANE | 作者のサイト |
| <a href="https://mypcrig.com/no-such-page/"><img src="docs/used-on/mypcrig.jpg" width="240" alt="mypcrig.com"></a> | [mypcrig.com](https://mypcrig.com/no-such-page/) | BUILD | 作者のサイト |

自分のサイトに置いたら、この表に1行足すPRか、issueで教えてください。

> 教えていただいたサイトを、すべて載せられるとは限りません。あらかじめご了承ください。

## クイックスタート

### 方法A: アーケード（20本のメニュー、推奨）

`games/` ディレクトリをサイトにコピーして:

```html
<div data-404-arcade></div>
<script src="/404-games/arcade.js"></script>
```

`arcade.js` がゲームメニューを描画し、選ばれたゲームを自分の配信元ディレクトリから遅延ロードします（`data-base="/some/path/"` で上書き可能）。URLに `?g404=runner` を付けると直接そのゲームが開きます（`?g404=menu` は `data-default` 指定より優先してメニューを表示します）。ページ側に独自の見出しがある場合は、コンテナに `data-no-title` を付けると内蔵の「404 ARCADE」見出しを非表示にできます。`data-default="runner"` を付けると最初からそのゲームを開いた状態になります（メニューには戻るボタンで移動）。

サイト固有の自作ゲームをメニューに足すこともできます。他のゲームと同じマウント規約の `<id>.js` を同じディレクトリに置き、`arcade.js` の読み込み前にメタデータを登録するとメニューの先頭に並びます（idは小文字英数字にするとディープリンク可能なままです）:

```html
<script>
  window.Games404 = window.Games404 || {};
  window.Games404.extraGames = [{ id: 'ship', icon: '⛵', label: 'SHIP' }];
</script>
<script src="/404-games/arcade.js"></script>
```

### 方法B: 1ゲームだけ

ファイルを1つコピーするだけ。各ゲームは完全に自己完結しています:

```html
<div data-404-game="runner"></div>
<script src="/404-games/runner.js"></script>
```

### 方法C: プログラムから

```js
const instance = Games404.runner.mount(document.querySelector('#stage'));
// 後で:
instance.destroy();
```

## テーマ設定

各ゲームはコンテナのCSSカスタムプロパティ3つを1秒ごとに読み直すので、サイトのライト/ダーク切替にライブで追従します:

```html
<div data-404-game="snake"
     style="--g404-fg: #1f2937; --g404-bg: transparent; --g404-accent: #1e3a5f;">
</div>
```

| 変数 | 用途 | デフォルト |
|------|------|-----------|
| `--g404-fg` | テキスト・プレイヤー・HUD・壁 | コンテナの `color` |
| `--g404-bg` | canvasの背景 | `transparent` |
| `--g404-accent` | 障害物・ブロック・インベーダー・タイル | `--g404-fg` と同じ |

## 操作方法

どのゲームもクリック / タップ / `Space`（フォーカス時）で開始し、ゲームオーバー後も同じ操作で再開します。キーボード入力はcanvasにフォーカスがあるときだけ拾うので、ページのスクロールを乗っ取りません。

| ゲーム | キーボード | タッチ / マウス |
|--------|-----------|----------------|
| RUNNER | `Space` / `↑` ジャンプ | タップでジャンプ |
| INVADERS | `←` `→` 移動、`Space` 発射 | ドラッグで移動、タップで発射 |
| BREAKOUT | `←` `→` 移動、`Space` 発射 | ポインタで移動、タップで発射 |
| SNAKE | 矢印 / WASD | スワイプ |
| PONG | `↑` `↓` | ポインタ移動 |
| FLAPPY | `Space` / `↑` 羽ばたき | タップ |
| MAZE | 矢印 / WASD | スワイプ |
| ASTEROIDS | `←` `→` 回転、`↑` 推進、`Space` 発射 | ドラッグで操縦、タップで発射 |
| WHACK | `1`〜`9` で9つの穴を叩く | 404をクリック / タップ |
| 2048 | 矢印 / WASD | スワイプ |
| RULER | `Space` / `↓` でつかむ | タップでつかむ |
| NEEDLE | `Space` で止める | タップで止める |
| EYEBALL | `←` `→` で狙う（`Shift` で大きく）、`Space` で答える | 位置をタップ |

## 挙動の補足

- **ハイスコア**はゲームごとに `localStorage`（`g404:hi:<game>`）へ保存。ストレージが使えない環境では黙って無効になります。
- **レスポンシブ**: canvasはコンテナ幅（ゲームのネイティブ幅まで）に追従し、HiDPI画面でも滲みません。
- **言語非依存**: 数字・ハート・最小限のアーケード英語（`GAME OVER`、`HI`）のみ。多言語404ページでそのまま使えます。
- **404ページの良き市民**: 外部リクエストなし・Cookieなし。開始されるまでゲームは約4fpsの軽い待機描画だけです。404ステータスと `noindex` はそのままどうぞ。
- **ブラウザサポート**: evergreenブラウザとSafari/iOS 13+（Pointer Eventsが下限。それ以外の機能はグレースフルに退化します）。

## 開発

ビルドはありません。`games/` 配下のファイルを編集して `demo/index.html` をブラウザで開くだけ（`file://` でも動きます）。demoページにはテーマ確認用のライト/ダークトグルがあります。

### テスト

`test/smoke.mjs` がheadless Chromeで全ゲーム+アーケードをマウントし、起動・操作・ページエラー0件を検証します。必要なのはpuppeteerだけです（同梱していません）:

```bash
npm install --no-save --no-package-lock puppeteer
node test/smoke.mjs
```

`scripts/check-health.sh` はメンテナ用の任意のlint/複雑度ゲートです。内部のcode-healthハーネスがローカルにある場合だけ動き、無ければそのままskipするので、コントリビュータは無視して構いません。

## ライセンス

[MIT](LICENSE) © ken imoto
