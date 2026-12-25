# Changelog — default variant

「目に優しいフォント置換」(Chrome / Firefox 拡張、 フォント選択 UI 付き) のリリース履歴。
version の真実の源泉は `variants/default.json` の `version` フィールド。

## [3.2.1] - 2026-12-25

### Added
- 問い合わせフォームの入力中の内容を下書きとして残し、確認コードを見に行って設定画面が閉じても続きから入力できるように（ブラウザのメモリ上だけに保存し、ブラウザの終了や送信の完了で消えます）

### Fix
- 本文の太さで「500」を選んでも、400 の太さで表示されることがある問題を修正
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
- 設定画面のデザインを配色ごとの個性があるものに変更（紙と墨に朱、ダークは銅）。フォントの見本と2タブ構成はそのままです
- M PLUS Rounded 1c を 1.060 に更新（字形と文字幅は変わりません）
- 言語の切り替えを画面下へ移し、除外リストの入力例を説明文にまとめて画面の高さを抑制。タブを切り替えても高さが変わらないように

## [3.1.9] - 2026-12-05

### Added
- 設定タブに本文・等幅フォントの見本を表示し、フォントや太さを変えるとすぐに切り替わるように

### Changed
- 設定画面下部の評価ボタンから星の表示をなくし、ボタンの余白と文字の太さを控えめに
- 設定画面を紙と墨の落ち着いた配色にアクセント1色（朱）を使うデザインに変更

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
- **YouTube のフォント表示を修正**: Chrome の読み込み警告を抑え、説明文とチャンネル名にも選択フォントを適用

## [3.1.1] - 2026-10-21

### Changed
- **ページ更新時の処理を軽量化**: 入れ子の要素がまとめて追加されたとき、Shadow DOM検出の重複走査を削減

### Fix
- **無効時のキーボード操作を整合**: 拡張機能をOFFにした状態では、キーボードでもフォント設定を変更できないよう修正
- **ページ破棄後のCSS注入を停止**: 読み込みや共有スタイルシートの準備を待つ間にページが破棄された場合、注入を中止

## [3.1.0] - 2026-09-22

### Changed
- **同梱フォントを更新**: IBM Plex Sans JP 1.004、LINE Seed JP 1.016、M PLUS 2 1.100、PlemolJP 3.1.0、UDEV Gothic JPDOC 2.2.0へ更新し、各書体の最新の字形・修正を反映

## [3.0.17] - 2026-09-05

### Changed
- **フォントの描画設定を統一**: 同梱フォントの滑らかさ・輪郭補正に関する設定を揃え、表示環境に応じた描画を調整

### Fix
- **closed Shadow内の置換漏れを修正**: ページ部品の初期化で拡張CSSが上書きされ、フォント置換が消える問題を修正
- **後から読み込まれる外部CSSへの対応を改善**: 外部CSSやimport先の規則を読み取れない場合も、本文内への追加を含めて拡張CSSを後から適用し、置換を維持

## [3.0.16] - 2026-09-05

### Changed
- **Firefoxのお問い合わせ権限を整合**: 個人識別情報・認証情報の送信許可をインストール・更新時の必須権限に変更。通信内容は送信前に任意の許可を求め、拒否時もフォント置換は利用可能。実際の送信はお問い合わせ操作時のみ

### Added
- **M PLUS Rounded 1cを追加**: 本文用の丸ゴシックを追加し、7種の本文フォントから選択可能に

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
- **`onedrive.live.com` を `excludeMatches` に追加**: OneDrive 個人版のファイル管理 UI は SharePoint と同じ FabricMDL2Icons アイコンフォントを PUA コードポイントで描画している。 `:root :is(button, li, ...)` の本文強制ルールが巻き込んで Noto Sans JP 等に置換 → PUA がカバレッジ外で豆腐化していた。 OneDrive for Business は `*.sharepoint.com` 経由で既存除外済
- 除外ドメイン総数 17 → 18 に更新 (`CLAUDE.md` の「Microsoft / Google のリッチエディタ / ファイル管理系」グループに記載)
- `manifest.json` (静的登録) と `VARIANT.excludeMatches` (動的登録のプリセット JS) の両経路に反映 (v3.0.7 で確立した二重管理プラクティスを継承)

## [3.0.7] - 2026-05-19

SharePoint テナント (`*.sharepoint.com`) でファイル一覧のサブメニューアイコン (Fluent UI / FabricMDL2Icons) が豆腐化していたバグを修正。 v3.0.1 で `excludeMatches` に追加していたはずなのに静的登録分しか効いておらず、 動的登録のプリセット JS (本文強制ルール含む) が全 URL で走っていた。

### Fix
- **動的登録のプリセット JS にも `excludeMatches` を継承させる**: `scripts/build-variant.js` が `VARIANT.excludeMatches` を `src/content/variant.js` に焼き込み、 `src/background/background.js` の `_doEnsureRegistration` が `chrome.scripting.updateContentScripts` / `registerContentScripts` に渡す経路を新設
- **`isRegistrationUpToDate` の比較項目に `excludeMatches` の sorted equality を追加**: 旧登録 (excludeMatches なし) が残った状態で skip 判定されるのを防止
- 教訓: `manifest.json` の `exclude_matches` (宣言的登録) と動的登録の `excludeMatches` は別管理。 除外ドメインを追加するときは両経路に反映する (`systemPatterns.md` の「excludeMatches の二重管理」セクション参照)

## [3.0.6] - 2026-05-17

direct font-family 指定サイト (tohoho-web.com 系) でフォント置換が完全に不発になる重要バグを 2 系統で修正。 CSS 変数を使わず `html { font-family: sans-serif }` / `p { font-family: sans-serif }` のように直接指定し、 `@font-face` も使わないレガシー型サイト全般で置換が効かなかった問題を解消。

### Fix
- **body 本文への直接適用ルール追加 (BODY_FORCE_TARGETS)**: block container (`body, p, h1-h6, li, dt, dd, blockquote, figcaption, caption, th, td, label, button, article, section, main, aside, nav, header, footer, summary, details`) に対して `:root :is(...)` で direct `font-family !important` を当てるルールを生成。 inline 要素 (`span, a, i, b, em, strong`) は意図的に除外して Font Awesome / Material Icons 等のアイコンフォントを保護
- **minifyCSS の正規表現 bug 修正 (致命)**: 旧 `replace(/\s*([{}:;,>])\s*/g, '$1')` が `:` 周辺の空白も消去していたため、 `:root :is(...)` の descendant combinator が `:root:is(...)` (compound selector) に化けて永遠に不発になる dead selector を生成していた。 既存の MONO 強制ルール (`:root :is(pre, code, ...)`) も同じ影響で CSS 変数経由でしか機能していなかった。 `:` を圧縮対象から除外し descendant combinator を保護
- 検証: `https://www.tohoho-web.com/ex/semver.html` を含む direct font-family 指定サイトで置換が機能するようになった

## [3.0.5] - 2026-05-16

v3.0.4 で x.com / Yahoo 等の旧来型サイトでフォント置換が動かなくなる致命的レグレッションを解消。 Two-Path Injection (Path A 同期 + Path B fetch+monitor) 戦略を v3.0.3 ベースで復活させ、 cxcx の純性能改善 10 件を後乗せ。

### Fix
- **x.com / Yahoo 等で置換が効かない問題を解消**: v3.0.4 で削除された `setupStyleSheetMonitor` + `neutralizeCompetingFontFaces` を復活。 サイト固有の `@font-face` (例: x.com の `Chirp`) を `deleteRule` で削除 → ブラウザ fallback chain で拡張機能の Noto Sans JP に到達する戦略を再導入
- **Path B (replacefont-extension.css の fetch + placeholder 解決) を復活**: 旧来型サイト向け置換戦略の核
- **all_frames: true に復元**: iframe 内 (広告 / 埋め込みウィジェット) のフォントも置換対象に復活
- **web_accessible_resources に replacefont-extension.css を再追加**: Path B fetch のため

### Performance (cxcx report の純性能改善 10 件、 機能削除なし)
- **scanDynamicFontFamilies の連続発火抑制**: document.fonts.size キャッシュ + '__' charCode 早期 reject + requestIdleCallback debounce (Next.js next/font 系で大幅高速化)
- **Shadow DOM observer microtask coalescing**: 連続 mutation を 1 microtask に集約
- **@font-face ASCII case-insensitive dedupe**: replacefont-extension.css 約 -2.6%
- **preload tag を top frame + Regular のみに絞り**: iframe 重複 + Bold/Mono は font-display:swap 任せで起動コスト削減
- **getFontFamilyName WeakMap キャッシュ**: hot path 高速化
- **updateContentScripts 移行**: unregister + register の 2 round-trip を 1 atomic API call に統合 (race 解消)
- **setupStyleSheetMonitor 初回 document.styleSheets 走査を DOMContentLoaded まで遅延**: 起動 CPU 削減 (targetFamilies 構築 + headObserver は document_start のまま 2-tier 戦略)
- **earlyStyleBuffer に cap 50 を導入**: 長尺ページのメモリ膨張防止 (cap 超過分は headObserver で捕捉)
- **lockedFonts variant (notosans) は必要な 1 preset のみ ZIP 同梱**: 配布サイズ約 -2.43 MB

## [3.0.4] - 2026-05-16

v3.0.3 以降の継続改善 (パフォーマンス + アーキテクチャ + ドキュメント整合性)。 notosans variant も同 version で並行リリース継続。

### Performance / Architecture
- **Single-Path Injection (Path A 一本化)**: 旧 Two-Path Injection の Path B (fetch + replaceFontPlaceholders) を削除し、 preset JS による同期注入のみに統合。 コードを簡潔化しつつちらつきゼロを維持
- **Cascade 後勝ち戦略**: 旧 `setupStyleSheetMonitor()` (サイト同名 `@font-face` の `deleteRule` 連発) を撤廃し、 拡張 `<style>` を head 末尾に維持する MutationObserver に置換。 アイコンフォント破壊リスク + invalidation 連鎖を解消
- **scanDynamicFontFamilies の最適化**: `document.fonts.size` キャッシュ + `'__' startsWith` 早期 reject + `requestIdleCallback` debounce で、 動的フォント検出のオーバーヘッドを最大 80% 削減
- **Shadow DOM 観測の microtask coalescing**: MutationObserver callback の連続発火を 1 microtask にまとめて、 大規模 SPA での CPU 占有を抑制
- **`@font-face` の ASCII case-insensitive dedupe**: 337 個 → 302 個に削減 (`MS PGothic` / `ms pgothic` 等の重複を排除)
- **CSS cascade 戦略**: `:not(:where([contenteditable=true] *, ...))` の巨大 negation セレクタを廃止し、 編集領域に `font-family: revert !important` を直接当てる cascade 後勝ち戦略へ。 Style recalc per-event のコストを大幅削減
- **preset JS テンプレートリテラル化**: `__REPLACE_FONT_BASE__ × 337 回 String.replace` の旧方式から、 ビルド時の `${B}` 補間に切り替え (V8 最適化に乗る)
- **all_frames: false への変更**: iframe (広告 / 埋め込み) への注入を停止して long_tasks 増加の主要因を解消。 top frame のみで動作
- **preload tag の最小化**: top frame + Regular weight のみを `<link rel=preload>`、 Bold / Mono は `font-display: swap` 任せ

### Architecture
- **notosans variant は引き続き運用**: 独立ブランドとして `{ee49eeb2-93a9-4062-ba75-06610054323e}` で Chrome Web Store / Firefox AMO 公開を継続。 v3.0.4 では default と同じ exclude_matches 17 ドメイン + Bootstrap 5 対応 + 全 hot path 最適化 を反映
- **`chrome.scripting.updateContentScripts` への移行**: `unregister` + `register` の 2 API call を 1 回の update に統合。 設定変更時の race condition を解消
- **`use_dynamic_url: true` の追加**: web_accessible_resources に追加し、 固定拡張機能 ID ベースのフィンガープリンティングを防止

### CSP / Security
- `extension_pages` CSP に `base-uri 'self'; form-action 'none'` を追加 (defense-in-depth)
- `web_accessible_resources` から `src/css/replacefont-extension.css` を除外 (Path B 削除で fetch 不要)

### exclude_matches 拡充
新たに 10 ドメインを除外 (合計 17 ドメイン)。 Notion / Slack / Linear / GitHub Codespaces / VS Code Web / Replit / CodeSandbox / StackBlitz / Overleaf / Discord — リッチエディタ / IDE 系での誤動作によるユーザー作品破壊リスクを回避。

### Bootstrap 5 対応
`--bs-font-sans-serif` / `--bs-body-font-family` / `--bs-font-monospace` を CSS 変数オーバーライドリストに追加。 Bootstrap ベースのサイトで body のフォントが置換されない問題を解消。

---

## [3.0.3] - 2026-05-15

- Firefox AMO の `--use-submission-api` 廃止対応 (web-ext 10+ で submission API がデフォルト動作)
- `background.service_worker` + `background.scripts` 併記 (Firefox MV3 互換性、 AMO validator 対応)
- publish.yml の Firefox AMO step に `if: ${{ success() || failure() }}` 追加 (Chrome 失敗時も Firefox 独立続行)
- default variant が AMO 上で v3.0.3 即時公開達成

## [3.0.2] - 2026-05-14

- Firefox AMO 自動公開を CI に追加 (`web-ext sign --channel=listed`)
- `web-ext@10.1.0` exact pin

## [3.0.1] - 2026-05-13

- SharePoint Online (`*.sharepoint.com`) を `excludeMatches` に追加 (Excel/Word Online のホストオリジン保護)

## [3.0.0] - 2026-05-13

- **バリアント方式の導入**: 1 ソースから複数の派生版 (variant) をビルドできる仕組み。 旧 `replace-font` リポジトリの notosans 固定版を統合
- `variants/<name>.json` + `manifest.template.json` + `scripts/build-variant.js` の 3 点セット
- 全 variant が同じ version を共有する単一 version 体制

## [1.0.27] - 2026-04-19

- 動的フォント検出を追加 (任意のサイトが要求するフォントを自動的に置換対象に組み込む)
- プリセット JS のサイズを 37% 削減
- インストール時の初期描画フラッシュを解消

## [1.0.26] - 2026-04-15

- 多言語対応の改善 (`unicode-range` 指定を撤廃し、 フォントのカバレッジに任せる方針へ)
- セキュリティ強化 (CSP 厳格化、 `web_accessible_resources` の最小化)
- アイコン生成を環境非依存化 (puppeteer + 埋め込み woff2 によるグリフ確実化)

## [1.0.x 系より前]

詳細な履歴は git ログ参照: `git log --oneline -- variants/default.json src/`

---

## 退役済み

- **Two-Path Injection の Path B** (fetch + replaceFontPlaceholders): v3.x で削除。 Path A 一本化
- **`setupStyleSheetMonitor`**: v3.x で削除。 cascade 後勝ち戦略 (`ensureExtensionStyleAtEnd`) へ
- **chrome.storage.session の `rfs_failure_<origin>`** (STEALTH ステルス検知): v3.0.4 で削除。 popup UI 復活時に再実装予定
- **旧 `replace-font` リポジトリ** (notosans 専用): v3.x のバリアント方式統合で archive 候補 (リポジトリ別々、 機能は本リポに統合)
