# 保存設定とpopup

`chrome.storage.local.fontSettings`は次の形式で保存する。

```json
{
  "enabled": true,
  "bodyFont": "ibm-plex-sans-jp",
  "monoFont": "udev-gothic-jpdoc",
  "bodyFontWeight": "400"
}
```

`mergeFontSettings()`は不正な値を既定値へ戻し、最後に`VARIANT.lockedFonts`を適用する。固定版ではフォント選択UIも非表示になる。`prebuiltCSSRegistered`は動的preset登録の成否を示すbooleanであり、そのページへの注入成功を保証しないためDOMも確認する。popupは設定を自動保存し、開いているページへの反映には再読み込みが必要となる。

popupは「設定」（ステータスとフォント設定）と「除外リスト」の2タブで構成し、WAI-ARIAのタブパターン（左右・Home/Endキー）に従う。固定版でも除外リストは利用できる。通常版は2つのペインを同じマスに重ね、タブで高さを変えない。言語の切り替えはフッターに置く。

ステータス欄は、説明文と入れ替えて2つの状態を出す。(1) アクティブタブが variant の組込み除外（`variantExcludeMatches()`）に当たるときは「このサイトは除外中」とその match pattern を示し、ボタンも再読み込みの案内も出さない。アクティブタブが保存済みの除外規則に当たるときは「このサイトは除外中」と規則を示す。当たる規則がそのホスト名だけなら解除ボタン、ワイルドカードやURLの規則を含むなら除外リストを開くボタンを出す。(2) 設定の保存や除外の有無の変化は、再読み込みするまで案内を出し続ける。http(s)のタブでは再読み込みボタンを添え、押すと未保存の除外リストを先に保存する。保存失敗の文言も同じ場所に出し、ボタンは付けない。設定の読み込みに失敗した場合は、既定値で上書きしないようフォント設定の操作を無効にし、同じ場所にエラーを出す。

案内の要否は、ページに適用した状態との差で決める。top frame の `preload-fonts.js` は読み込み時に適用した状態（`pageFontSignature()`。無効・除外は `off`、それ以外は本文・太さ・等幅の組）を保持し、popup の `tabs.sendMessage` に返す。保存済みの設定と違えば開き直した直後でも案内し、同じ状態へ戻せば消す。応答がないページ（content script が動かないページ、読込中、適用に失敗した場合）では、その popup での変更だけを案内する。

`chrome.storage.local.siteExclusions`は置換除外規則の文字列配列で、`fontSettings`とは別キーに保存する（フォント設定の保存・YouTube経路の設定変更監視へ影響させないため）。規則と判定はReplaceTranslatorの自動翻訳ブラックリストと同じで、`font-config.js`の`SiteExclusions`を正本にする。

- 1行1規則。前後の空白を除き、重複・1000文字超を捨て、最大500件。
- `*`は任意の文字列。`://`を含むURL規則は同一オリジンの指定パス以下（`*`を含む場合はURL全体へのglob）、ホスト規則はホスト名全体（大文字小文字を区別しない）、`host/path`はそのホストの指定パス以下に一致する。
- 判定は各frame自身のURLで行う（content scriptはabout:blank等のframeでは動かない）。タブ全体のURLで判定するReplaceTranslatorとは異なり、除外サイトに埋め込まれた別オリジンのiframeは、そのiframeのURLで判定する。
- default / notosansが同居する場合、除外時に外すpresetとclosed Shadow rootのCSSは、自身の拡張URLを含むものに限る。共有されるMAIN worldフックは、他方のCSSが残っていればそれを使い続ける。
- popupは入力を450msのdebounceとblurで自動保存し、前回保存値との差分を最新の保存値へ適用する。「現在のサイトを追加」はアクティブタブのhttp(s)ホスト名を追加する。開いているページへの反映には再読み込みが必要になる。

popupは`body[data-variant]`と`prefers-color-scheme`でテーマを切り替える。variant×配色の4テーマを持つ（default lightは紙と墨に朱、darkは革表紙に銅、notosans lightは方眼の青写真に深いシアン、darkは夜空にネオンシアン）。defaultは見出しにZen Kaku Gothic New Bold・二重枠の印・背表紙の帯、notosansは等幅書体・角の鉤括弧・角形トグルを使い、点滅などの常時アニメーションは持たない。defaultの設定タブは選択中の本文・等幅フォントの見本を表示し、同梱WOFF2を`FontFace`で読み込んで選択の変更に追従させる（読み込み失敗時はfallback書体で表示）。フォントは同梱WOFF2から読み込み、外部CDNへ依存しない。`prefers-reduced-motion`でアニメーションを停止し、`:focus-visible`でキーボード操作を示す。
