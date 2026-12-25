# Changelog

## [3.2.1] - 2026-12-25

### Added
- 問い合わせフォームの入力中の内容を下書きとして残し、確認コードを見に行って設定画面が閉じても続きから入力できるように（ブラウザのメモリ上だけに保存し、ブラウザの終了や送信の完了で消えます）

### Fix
- 読み取れない CSS で同じ名前のフォントを読み込むサイトで、一部の文字が置換されないことがある問題を修正
- Next.js などで作られたサイトのアイコンフォントまで置換し、アイコンが文字に化けることがある問題を修正
- 設定の変更や除外の直後に、一部の部品（closed Shadow DOM）で古いフォント指定が残る問題を修正
- 除外リストを読み込めないときに、保存済みの規則を上書きすることがある問題を修正（エラーを表示し、編集を受け付けません）
- 除外リストの保存と編集が重なったときに規則が消えたり戻ったりすることがある問題を修正
- 除外リストが上限の500件に達しているとき、追加できない理由を表示するように
- 保存に失敗した表示が、別の案内で消えることがある問題を修正

## [3.2.0] - 2026-12-17

### Added
- 問い合わせに環境情報（ブラウザと OS の種類とバージョン、CPU アーキテクチャ）を添付。送信前にフォームで内容を確認でき、Firefox では許可した場合だけ添付
- 開いているタブが除外リストに当たるとき、設定画面に「このサイトは除外中」と規則を表示し、そのサイトだけを指す規則はその場で解除できるように
- 変更の反映待ちの案内に「再読み込み」ボタンを追加し、開いているタブを読み直せるように

### Fix
- 拡張機能がもともと置換しないサイト（Discord や Google ドキュメントなど）の設定画面で「動作中」と出る問題を修正
- 除外リストの「*」を重ねた規則でページが固まる問題を修正（一致するサイトの範囲は変わりません）
- 除外リストの編集中に別の画面で追加した規則が消える問題を修正
- 保存した設定を読み込めないときに上書きしないように（設定画面にエラーを表示し、フォント設定の変更を受け付けません）

### Changed
- 設定画面のデザインを配色ごとの個性があるものに変更（方眼の青写真、ダークはネオン）。2タブ構成はそのままです
- 言語の切り替えを画面下へ移し、除外リストの入力例を説明文にまとめて画面の高さを抑制

## [3.1.9] - 2026-12-05

### Changed
- 設定画面下部の評価ボタンから星の表示をなくし、ボタンの余白と文字の太さを控えめに
- 設定画面を紙と墨の落ち着いた配色にアクセント1色（藍）を使うデザインに変更

## [3.1.8] - 2026-11-25

### Fix
- ブラウザの起動時に復元されたタブで、再読み込みするまで置換が適用されないことがある問題への対策を追加

## [3.1.7] - 2026-11-21

### Added
- 置換しないサイトを指定できる「除外リスト」タブを追加（サイト名・ワイルドカード・URL の指定、「現在のサイトを追加」ボタン）

### Fix
- 読み込まれるフォントの数が変わらないまま中身だけが入れ替わるページで、置換が適用されない場合があった問題を修正

### Changed
- 設定や除外リストを続けて変更しても、最新の内容が反映されるよう改善
- 設定タブの装飾用の括弧が読み上げに含まれないよう変更

## [3.1.5] - 2026-11-13

### Changed
- 開発・配布用の依存関係を脆弱性の修正版へ更新し、問い合わせUIの共有部品を最新版へ更新
- Firefox 版のストア提出設定をリポジトリで管理

## [3.1.4] - 2026-11-01

### Changed
- ページ内のフォント適用と設定反映で不要な処理を削減
- 開発・配布用の環境と依存関係を更新

### Fix
- Linux / Mac でのZIP作成時に問い合わせUIの共有資産を確実に同期

## [3.1.3] - 2026-10-29

### Changed
- 開発・配布用の依存関係を更新し、更新と配布の確認手順を改善

## [3.1.2] - 2026-10-28

### Changed
- **ページ部品の処理を改善**: Shadow DOM の待機中の参照と監視を軽量化し、対応ブラウザではフォントの復号を高速化

### Fix
- **YouTube のフォント表示を修正**: Chrome の読み込み警告を抑え、説明文とチャンネル名にも固定フォントを適用

## [3.1.1] - 2026-10-21

### Changed
- **配布サイズを削減**: 固定フォントとpopupの表示に必要なフォント・プリセットだけを同梱
- **ページ更新時の処理を軽量化**: 入れ子の要素がまとめて追加されたとき、Shadow DOM検出の重複走査を削減

### Fix
- **保存通知を表示**: ON/OFF切り替え時の再読み込み案内と保存エラーを、非表示のフォント設定欄の外へ表示
- **ページ破棄後のCSS注入を停止**: 読み込みや共有スタイルシートの準備を待つ間にページが破棄された場合、注入を中止

## [3.1.0] - 2026-09-22

### Changed
- **等幅フォントを更新**: UDEV Gothic JPDOCを2.2.0へ更新し、最新の字形・修正を反映

## [3.0.17] - 2026-09-05

### Fix
- **closed Shadow内の置換漏れを修正**: ページ部品の初期化で拡張CSSが上書きされ、フォント置換が消える問題を修正
- **後から読み込まれる外部CSSへの対応を改善**: 外部CSSやimport先の規則を読み取れない場合も、本文内への追加を含めて拡張CSSを後から適用し、置換を維持

## [3.0.16] - 2026-09-05

### Changed
- **Firefoxのお問い合わせ権限を整合**: 個人識別情報・認証情報の送信許可をインストール・更新時の必須権限に変更。通信内容は送信前に任意の許可を求め、拒否時もフォント置換は利用可能。実際の送信はお問い合わせ操作時のみ

### Fix
- **言語切替UIの表示を修正**: コード以外の言語切替ボタンなどが等幅フォントになる問題を修正
- **競合フォントの検出を改善**: 入れ子のCSS規則・読み取り可能なimport先・採用済みスタイルシートも走査し、ページ復帰時にも再確認

## [3.0.15] - 2026-08-30

設定ポップアップのお問い合わせダイアログについて、表示・スクロール・ストア配布時の同梱を安定化。

### Fix
- **お問い合わせダイアログのスクロールを修正**: ダイアログ表示中は設定ポップアップ本体を固定し、二重スクロールバーを防止。閉じた後は元の表示位置とフォーカスを復元
- **ライト／ダークテーマ表示を改善**: 共通フォームの配色と選択肢背景をテーマへ追従させ、狭いポップアップでも読みやすく表示
- **問い合わせ用CSSの同梱を保証**: 共通部品をビルド前に同期し、CIとストア用ZIPで必須CSSの欠落を検出して、スタイル無しのフォームが配布される問題を防止

## [3.0.14] - 2026-08-27

設定ポップアップから Kagayoi Support へ問い合わせできるようにし、Google AdSense・X・Shadow DOM を含むモダンサイトでの置換精度と安定性を改善。

### Added
- **お問い合わせフォームを追加**: 設定ポップアップからメール認証付きで Kagayoi Support へ問い合わせを送信可能
- **Firefox のデータ送信許可に対応**: 問い合わせ情報を送る直前にブラウザの許可を取得し、拒否時は送信しない

### Fix
- **Google AdSense のページ見出しを保護**: 「ホーム」の横に上下のトグル風グリフが表示される問題を修正
- **X のフォント置換を改善**: `TwitterChirp` 系 alias と競合 `@font-face` の検出を強化
- **closed Shadow DOM に対応**: 閉じた ShadowRoot にも共有 stylesheet を直接適用し、採用できない環境では `<style>` へフォールバック
- **CSS の二重注入と取りこぼしを修正**: `documentElement` 直下の preset を正しく検出し、`body` 配下や遅延読み込みの stylesheet も監視対象に追加
- **無効時のページフックを停止**: 拡張機能を無効にした状態では Shadow DOM 検出スクリプトを登録しないよう変更

## [3.0.8] - 2026-05-27

OneDrive 個人版 (`onedrive.live.com`) でファイルマウスオーバー時の Fluent UI / FabricMDL2Icons アイコンが本文置換の巻き添えで豆腐化していた問題を修正。

### Fix
- **`onedrive.live.com` を `excludeMatches` に追加**: OneDrive 個人版のファイル管理 UI は SharePoint と同じ FabricMDL2Icons アイコンフォントを PUA コードポイントで描画している。 本文強制ルールが巻き込んで Noto Sans JP に置換 → PUA がカバレッジ外で豆腐化していた。 OneDrive for Business は `*.sharepoint.com` 経由で既存除外済
- 除外ドメイン総数 17 → 18 に更新
- `manifest.json` (静的登録) と `VARIANT.excludeMatches` (動的登録のプリセット JS) の両経路に反映

## [3.0.7] - 2026-05-19

SharePoint テナント (`*.sharepoint.com`) でファイル一覧のサブメニューアイコン (Fluent UI / FabricMDL2Icons) が豆腐化していたバグを修正。 動的登録のプリセット JS (本文強制ルール含む) が `excludeMatches` を継承しておらず、 全 URL で走っていた。

### Fix
- **動的登録のプリセット JS にも `excludeMatches` を継承させる**: `scripts/build-variant.js` が `VARIANT.excludeMatches` を `src/content/variant.js` に焼き込み、 `src/background/background.js` が `chrome.scripting.updateContentScripts` / `registerContentScripts` に渡す経路を新設
- `isRegistrationUpToDate` の比較項目に `excludeMatches` の sorted equality を追加 (旧登録残存時の skip 判定防止)

## [3.0.6] - 2026-05-17

direct font-family 指定サイト (tohoho-web.com 系) でフォント置換が完全に不発になる重要バグを 2 系統で修正。 CSS 変数を使わず `html { font-family: sans-serif }` / `p { font-family: sans-serif }` のように直接指定し、 `@font-face` も使わないレガシー型サイト全般で置換が効かなかった問題を解消。

### Fix
- **body 本文への直接適用ルール追加 (BODY_FORCE_TARGETS)**: block container (`body, p, h1-h6, li, dt, dd, blockquote, figcaption, caption, th, td, label, button, article, section, main, aside, nav, header, footer, summary, details`) に対して `:root :is(...)` で direct `font-family !important` を当てるルールを生成。 inline 要素 (`span, a, i, b, em, strong`) は意図的に除外して Font Awesome / Material Icons 等のアイコンフォントを保護
- **minifyCSS の正規表現 bug 修正 (致命)**: 旧 `replace(/\s*([{}:;,>])\s*/g, '$1')` が `:` 周辺の空白も消去していたため、 `:root :is(...)` の descendant combinator が `:root:is(...)` (compound selector) に化けて永遠に不発になる dead selector を生成していた。 既存の MONO 強制ルール (`:root :is(pre, code, ...)`) も同じ影響で CSS 変数経由でしか機能していなかった。 `:` を圧縮対象から除外し descendant combinator を保護
- 検証: `https://www.tohoho-web.com/ex/semver.html` を含む direct font-family 指定サイトで置換が機能するようになった

## [3.0.5] - 2026-05-16

default variant と同じ Two-Path Injection 戦略の復活 + cxcx 純性能改善 10 件適用。 notosans は lockedFonts=on の挙動が core 機能で、 v3.0.4 改修によるレグレッション (旧来型サイトでの置換失敗) を解消。

### Fix
- **旧来型サイト (x.com / Yahoo 等) で置換が効かない問題を解消**: `setupStyleSheetMonitor` + Path B fetch を v3.0.3 ベースで復活
- **all_frames: true に復元**: iframe 内のフォントも置換対象

### Performance (cxcx report の純性能改善 10 件)
- scanDynamicFontFamilies size cache + early reject + idle debounce
- Shadow DOM observer microtask coalescing
- @font-face ASCII case-insensitive dedupe
- preload tag top frame + Regular のみ
- getFontFamilyName WeakMap キャッシュ
- updateContentScripts 移行 (atomic 1 API)
- setupStyleSheetMonitor 初回走査を DOMContentLoaded まで遅延 (2-tier)
- earlyStyleBuffer cap 50
- **lockedFonts variant 用 ZIP 最小化**: notosans は preset-noto-sans-jp-udev-gothic-jpdoc-w400.js のみ同梱 (-2.43 MB)

## [3.0.4] - 2026-05-16

default variant と同じ大規模リファクタを notosans にも適用 (preload-fonts.js / generate-css.js / font-config.js は variant 非依存で共有)。 加えて exclude_matches を default と同じ 17 ドメインに同期。

### 🚨 致命的 bug 修正
- **MARKER 不可視文字バグ**: `scripts/generate-css.js:431` の `const MARKER = '\x01'` (ASCII 制御文字 SOH) を split/join 区切りに使っていた時限爆弾を escape → `${B}` 直接置換 + sanity check に書き換え。 エディタ自動正規化で剥がれたら 36 preset 全壊するリスクを根絶

### ⚡ パフォーマンス改善 (rere 統合レビュー 26 件全件適用)
- **Single-Path Injection** (Path A 一本化、 旧 Path B 削除): preload-fonts.js を 795 → 約 470 行に短縮
- **Cascade 後勝ち戦略** (`ensureExtensionStyleAtEnd`): 旧 `setupStyleSheetMonitor` の deleteRule 連発を廃止、 head 末尾配置 + `font-display:swap` で勝つ
- **chrome.alarms 移行**: setTimeout debounce + retry を chrome.alarms に置換 (SW evict 耐性)、 manifest に `alarms` permission 追加
- **scanDynamicFontFamilies**: size キャッシュ + LRU 200 上限 + microtask debounce
- **MutationObserver coalescing**: drop → 蓄積方式に変更、 取りこぼし防止
- **idleScan chained schedule**: deadline 切れ後の中断再開対応
- **extStyleEndObserver 振動防止**: throttle + disconnect/observe で自己発火サイクル切断
- **bfcache 復帰対応**: pagehide で `event.persisted=true` ガード、 observer 群を維持
- **`@font-face` ASCII case-insensitive dedupe**: 337 → 302 個
- **CSS cascade 戦略**: `:not(:where(...))` 巨大 negation 廃止 → 編集領域に `revert` リセット
- **`use_dynamic_url: true`**: web_accessible_resources に追加 (fingerprinting 防御)
- **`updateContentScripts` 移行**: unregister + register の 2 API call を 1 回に統合

### 🎨 CSS / Bootstrap 対応
- **Bootstrap 5 用 `--bs-*` 変数追加**: `--bs-font-sans-serif` / `--bs-body-font-family` / `--bs-font-monospace` を CSS 変数オーバーライドに追加
- **all_frames: false**: iframe (広告 / 埋め込み) 注入を廃止、 long_tasks 削減

### 🎯 exclude_matches 拡張
default と同じ 17 ドメインに同期。 v2.0.53 までの 4 ドメイン (Office / SharePoint / Google Docs 等) に加えて以下 13 ドメインを追加:
`*.figma.com` / `www.canva.com` / `express.adobe.com` / `www.notion.so` / `app.slack.com` / `linear.app` / `*.github.dev` / `vscode.dev` / `replit.com` / `codesandbox.io` / `stackblitz.com` / `www.overleaf.com` / `discord.com/app`

### 🗑️ 削除
- **STEALTH (`chrome.storage.session.rfs_failure_<origin>` ステルス検知)**: write-only で誰も読まないコードを削除 (popup UI 復活時に再実装予定)
- **設定ファイルの整合性**: notosans variant ファイル群 (`variants/notosans.json` / `icons/notosans/` / `docs/notosans/` / `changelog/notosans.md`) は v3.0.4 で **一旦削除 → 復活**。 内容は v3.0.3 ベースで継続

## [2.0.53] - 2026-05-10

### 🛡️ 機能バグ修正

- **SHADOW_BATCH_MAX 飽和時の Shadow DOM 永続未処理を解消**: DoS 緩和無効化・属性永続残留・永続スキップの 3 問題を 1 修正で同時解決 (`processed` カウント位置 + `removeAttribute` 順序 + 上限超過時 `queueMicrotask` 持ち越し)
- **bfcache 重複注入の根絶**: `pagehide` での `documentApplied` / `sharedStyleSheetPromise` / `dynamicFontStyleNode` 等の過剰リセットを撤回し、保持された DOM・`adoptedStyleSheets`・`<style>`・`FontFaceSet` を再利用する形に統一
- **`scanDynamicFontFamilies` の size-only ガード削除**: SPA が同サイズで family を差し替えるケースの新規分を見逃すバグを解消

### 🏗️ 内部改善

- **ShadowRoot expando → WeakMap 化** (`shadowState`): ShadowRoot 自体への状態プロパティ汚染を回避
- **`DYNAMIC_FONT_PATTERN` / `MONO_KEYWORD_PATTERN` を `font-config.js` に集約** (FontFaceSet 移行 Phase 1)
- **`earlyStyleBuffer` cap 到達時の処理を `splice` 一括ドロップ化** (`shift` O(n) → amortized O(1))
- **動的フォント注入を `textContent` + 専用バッファ** に変更 (CSSOM 部分再評価のオーバーヘッド削減)
- **`getCSSText` の `clearTimeout` を `finally` 保証** (タイマーリーク防止)
- **`setupStyleSheetMonitor` 早期 return 時に再試行可能化**
- **`flushMutationQueue` の先祖フィルタ撤回**: フラット sibling burst での O(N²) overhead を削除し、`shadowState` による `injectCSS` skip で重複走査コストを許容する判断に
- **`stopEarlyHeadMonitor.__skipBuffer` デッドコード除去**

### 🎯 exclude_matches 拡張

- WYSIWYG ドキュメントエディタ系を完全除外: `*.onenote.com`, `*.officeapps.live.com`, `docs.google.com` (フォントが原稿の一部となる用途のため、`EDITABLE_SELECTORS` ではなくドメインレベルで除外)

### 📚 ドキュメント・ライセンス

- `src/fonts/LICENSE` に UDEV Gothic JPDOC コピーライト追記
- `docs/privacy.html` 英語版 Last Updated を `April 18, 2026` に修正
- `CLAUDE.md` 整合化: 行数表記 `~660` → `~775`、`exclude_matches` 運用方針セクション追加、フォント切替時の手動修正リスト追加、bfcache 復帰挙動の記述更新

## [2.0.52] - 2026-04-19

### 🎯 大改修: アーキテクチャ刷新・品質改善一括適用

Shadow DOM 処理・動的フォント検出・競合 @font-face 中和など、ランタイムの主要経路を全面的に再設計。

### 🛡️ セキュリティ

- `data-rfs-shadow` 属性と `replace-font-shadow-created` イベントによるスプーフィング耐性強化: 1 マイクロタスクあたり `SHADOW_BATCH_MAX = 512` で DoS 抑制
- `escapeFamilyName()`: `DYNAMIC_FONT_PATTERN` による主防壁に加えて `\` / `"` エスケープを追加（防御深化）
- `inject.js` の `console.debug` を `DEBUG = false` ガード（MAIN world でページ側から丸見えだった問題）
- `getCSSText()` / `getSharedStyleSheet()` に **self-identity チェック** を導入して、bfcache 突入時の非同期 race で新 Promise を踏み潰すバグを修正
- `fetchFailureAt` (`FAILURE_TTL_MS = 5000`) による fetch ストーム throttle を復活
- `processStyleNode()` の LINK ノード処理で `isConnected` チェック追加（detached link の load リスナー leak 防止）

### 🏗️ 内部改善

- **`src/content/font-config.js` を新設**: `BODY_FONT` / `MONO_FONT` 定義を単一の真実の源泉に集約。content_scripts と `scripts/generate-css.js` (Node require) の両方から参照され、手動同期が不要に
- `injectCSS()` の `catch` 内でも retry カウンタをインクリメント（以前は `null cssText` 分岐でしか増えず、ShadowRoot detach 時に無限再試行する経路があった）
- `injectToDocument()` を分離: メインドキュメントへの CSS 適用に `document.adoptedStyleSheets` を使用（~10ms CSSOM パースコスト削減）。フォールバックは `<style>` タグ
- `setupStyleSheetMonitor(ownSheet?)` が共有シートを引数で受け取って `querySelectorAll` introspection を省略する高速パスを持つ
- `onPagehideDispose(e)` が `e.persisted` チェック: bfcache 突入時はリスナー保持、最終アンロード時のみ dispose
- bfcache 突入時の状態フラグ (`initialized` 除く `documentApplied`, `styleSheetMonitorActive`, `preloadInjected` 等) を `onPagehideCacheClear` でリセットし、pageshow 復帰時に再適用
- MutationObserver コールバックが `pendingMutationNodes` Set に蓄積 → `queueMicrotask` でバッチ flush（以前は同期 TreeWalker で YouTube 等 10k 要素ページがブロックされる懸念）
- `earlyStyleBuffer` を `EARLY_STYLE_BUFFER_CAP = 1024` で FIFO 上限化（CSS fetch が永続失敗する環境でのメモリリーク防止）
- `runFontHealthCheck()`: 初期化 1.5 秒後に `document.fonts.check()` でロード確認。CSP `font-src` ブロック等の silent failure を `console.info` で可視化
- `validateConsistency()` 強化: `BODY_FONT.name` だけでなく `localFontsRegular` / `localFontsBold` の全エイリアスが `GOTHIC_FAMILIES` と衝突しないかチェック、衝突時は `process.exit(1)`
- `GOTHIC_FONT_FAMILIES` から `Noto Sans CJK JP` を削除（`BODY_FONT.localFontsRegular` に含まれるため自己参照だった）
- `exclude_matches` の運用を再構成: 決済/CAPTCHA 系の旧エントリを整理し、後続コミットで WYSIWYG エディタ系（OneNote / Office Online / Google Docs）に対象を絞った再導入を実施

### 🎨 UI

- popup を明示的な Light / Dark テーマ対応に刷新（`prefers-color-scheme`）。`Aa` アイコン、ステータスドット、フォントタグ一覧のクリーンなデザインに
- ライトテーマを基本に、視認性と情報密度のバランスを再設計

### 📚 ドキュメント

- `CLAUDE.md` を現実装に合わせて全面改訂（postMessage / isAcceptableCSS / APPLIED_FLAG / pendingClosedRoots / fetchFailureCache 等、削除済みの参照を一掃。行数・定数名も実際の値に修正）
- `sync-version.js` のバージョン同期対象に `docs/privacy.html` を追加

### 🗑️ 削除

- `manifest.json` の `minimum_chrome_version: "102"` 記述（declarative world: "MAIN" サポートの要件として CLAUDE.md に参考記述のみ）
- closed Shadow DOM 対応（`postMessage` / `isAcceptableCSS` / `pendingClosedRoots` / `APPLIED_FLAG` / `PAYLOAD_TYPE`）: 実世界での closed Shadow DOM 使用は稀で、複雑なクロスワールド通信に見合う価値がないため削除。影響は限定的

## [2.0.50] - 2026-04-18

> ⚠️ 注: このエントリの "exclude_matches (Stripe/PayPal/reCAPTCHA...) を追加" は v2.0.50 時点で実装済みだったが、
> v2.0.52 のアーキテクチャ刷新で一旦 **整理** された（決済/CAPTCHA 系の旧エントリを撤去）。
> その後、WYSIWYG エディタ系（OneNote / Office Online / Google Docs）に対象を絞った `exclude_matches` を再導入している（最新の状態は manifest.json を参照）。

### 🛡️ セキュリティ

- `inject.js` を `world: "MAIN"` 宣言式 content_scripts に移行し、`web_accessible_resources` からの露出を解消
- `postMessage` で受信する CSS を構造検証 (`@import` / 外部 `url()` / `expression()` / `behavior:` / `javascript:` / `<script` 排除、長さ上限 1MB)
- `manifest.json` に明示的 CSP と `exclude_matches` (Stripe/PayPal/reCAPTCHA/hCaptcha/Cloudflare/Google/Microsoft/Auth0) を追加
- `.github/workflows/publish.yml` を SHA pin 化、`|| npm install` フォールバック撤廃、`chrome-webstore-upload-cli` を `devDependencies` に固定

### ⚡ パフォーマンス

- MutationObserver を `queueMicrotask` でバッチ化して O(M×N) → O(M+N) に改善
- `pagehide` で MutationObserver を disconnect してリスナー永続発火を防止
- `createPreloadTag()` をトップフレーム限定にして iframe 重複注入を解消
- `FontFace.load()` を削除して二重フォント取得を撤廃
- fetch 失敗時の負キャッシュ + リトライ永久ロック撤廃 (30s 後に自動リセット)

### 🏗️ 内部改善

- `scripts/sync-version.js` を新設してバージョン同期処理を一本化 (zip.sh / zip.ps1 / publish.yml の 3 重実装解消)
- `APPLIED_FLAG` を inject.js / preload-fonts.js で統一、`adoptedStyleSheets.includes()` ガード追加
- `pendingClosedRoots` Set を 256 件 FIFO 上限化でメモリリーク緩和
- `GOTHIC_FONT_FAMILIES` から `Noto Sans JP` / `Noto Sans CJK JP` の自己参照削除
- フォント名 CSS エスケープ + `local()` を `webFontUrl` の後ろに移動 (fingerprint 緩和)
- マジック値を `MAX_RETRY_COUNT` / `CHUNK_SIZE` / `IDLE_TIMEOUT_MS` 等で定数化

### 📚 ドキュメント

- `docs/privacy.html` の最終更新日を `privacy-policy.md` と同期
- `CLAUDE.md` を新アーキテクチャに追従

## [2.0.49] - 2026-04-18

- fix: フォントパス追従・Closed Shadow DOM対応・エディタ除外CSS (#16)
- ci: Chrome Web Store 自動公開ワークフローを追加

## [2.1.0-archived] - 2026-01-17

> 注: このエントリは当時の実験系統（`*` ユニバーサルセレクタ方式）の記録で、現行 2.0.x 系列（`@font-face` 再定義方式）とはアプローチが異なる。歴史的記録としてのみ保持。本プロジェクトのバージョンは 2.0.x を patch `+1` で進める。

### 🎯 重大な変更

#### フォント置換方式の変更
- **変更前**: `@font-face` でフォント名を再定義する方式
- **変更後**: ユニバーサルセレクタ (`*`) で `!important` を使って強制置換

**理由**: 最新のChromeでは、`@font-face` で定義されたフォントよりもシステムフォントが優先されるため、`@font-face` による置換が機能しなくなりました。

### ✅ 改善点

#### パフォーマンス最適化（Geminiの提案を統合）
- ✅ **iframe処理の重複排除**: `all_frames: true` に完全委任し、親ページからのiframe走査を削除
- ✅ **CSS注入の堅牢性向上**: ID存在チェックとWeakSetの二重チェック
- ✅ **MutationObserverの最適化**: Shadow DOM検出のみに集中
- ✅ **初期化タイミングの改善**: `<head>` 待機ロジックを追加

#### コード削減
- **CSSファイル**: 1,249行 → 81行（93.5%削減）
- **JSファイル**: 296行 → 182行（38.5%削減）
- **合計**: 約1,400行削減

#### 新機能
- ✅ **UDEV Gothic JPDOC**: コードブロック専用フォントを追加
  - プログラミング向けの等幅フォント
  - BIZ UDゴシック + JetBrains Mono の合成
  - 日本語文書頻出記号が全角表示
  - 0（ゼロ）がスラッシュゼロで読みやすい
- ✅ **フォント変換スクリプト**: TTF→WOFF2自動変換機能を追加
  - `npm run convert-fonts` で実行
  - ファイルサイズを約50%削減

### 🔧 技術的な変更

#### 新しいファイル
- `css/universal-override.css` を追加（81行）
  - すべての要素に対して `!important` でフォントを強制適用
  - コードブロック用に UDEV Gothic JPDOC を指定
  - GitHub専用セレクタを追加
- `scripts/convert-fonts.js` を追加
  - TTF→WOFF2変換機能
- `fonts/UDEVGothicJPDOC-Regular.woff2` を追加（1.76MB）
- `fonts/UDEVGothicJPDOC-Bold.woff2` を追加（1.80MB）

#### 削除されたファイル
- `css/replacefont-extension-regular.css`（588行）
- `css/replacefont-extension-bold.css`（661行）
- `scripts/generate-css.js`（170行）

#### 削除された機能
- `processIframe()` 関数（iframe処理は `all_frames` に委任）
- `processPendingIframes()` 関数
- `createPreloadTag()` 関数（フォントpreloadは不要）
- `setupFontForceLoad()` 関数（CSS Font Loading APIは不要）
- デバウンス処理（`pendingIframes`, `debounceTimer`）
- イベントリスナー管理配列

#### 追加された機能
- `<head>` 要素の作成を待機する MutationObserver
- タイムアウト保険（100ms後に再チェック）
- コードブロック専用のフォント指定
- GitHub専用のセレクタ（`.blob-code`, `.blob-code-inner`, `.react-code-text`）

### 🐛 修正されたバグ

1. **iframe処理の重複**: 同一オリジンiframeでCSS二重注入が発生していた問題を解消
2. **初期化タイミング**: `document.head` が存在しない状態でCSS注入していた問題を解消
3. **`@font-face` が機能しない**: システムフォントが優先される問題を、ユニバーサルセレクタで解決

### 📝 既知の制限

- **`srcdoc` 属性を使った iframe**: 動作しません（実際のWebサイトでは問題なし）
- **インラインスタイル**: `!important` で上書きされます

### 🙏 謝辞

このバージョンは、Gemini AIによる詳細なコードレビューに基づいて改善されました。

---

## [2.0.24] - 以前

以前のバージョン履歴...
