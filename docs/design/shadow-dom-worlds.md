# world別Shadow DOM処理

open rootはISOLATED worldで安全に扱えるが、closed rootは`host.shadowRoot`から再取得できない。そのためMAIN worldで返り値を捕捉する責務を分け、共有sheetと`<style>` fallbackで互換性とメモリ効率を両立する。

open rootのhost属性通知はmicrotaskへ遅延し、カスタム要素のコンストラクタと両立させる。ISOLATED worldは属性変更のtargetからhostを取得し、処理後に属性を削除する。未接続hostや既存rootは、接続時の走査と初回TreeWalkerで補完する。

見つけたopen rootは1つの処理でCSS注入・監視登録・root内の走査を行い、入れ子のopen hostもたどる。通常の変化では未登録のrootだけに入り、初回・`DOMContentLoaded`・BFCache復帰の全走査では登録済みrootにも入り直す（分割受信した宣言的rootを拾うため）。rootは弱参照でだけ記録する。closed rootの中のopen hostはISOLATED worldから届かないので、MAIN world側が祖先にclosed rootがあるかをたどり、あればclosedと同じ経路で注入する。

### 残る制限

- closedの宣言的Shadow DOMは`attachShadow`を通らないため非対応。
- 切断中に作ったopen hostを後からclosed rootへ入れた場合は注入されない。
- 2つのvariantが同居すると、open rootは後から採用したsheet、本文は並び順が後のstyleが勝つため、書体が混在することがある。

closed rootへの注入はmicrotaskへ遅延し、`attachShadow`呼び出し元による同期的な`adoptedStyleSheets` / `innerHTML`初期化で拡張CSSが消えることを防ぐ。preset / fallback CSSが未到着ならrootを弱参照で保留し、`document`・`documentElement`・`head`の直下と、必要な空styleの変化だけを監視する。弱参照を使えない環境では従来の保持方式へ戻す。一方のvariantが失敗しても、共有されるMAIN worldのフックは他方の遅延CSSを待てる。open rootの通知属性は他のvariantも受け取れるようmicrotaskで片付ける。BFCacheへ保存しない`pagehide`では保留rootと監視を解放し、予約済みmicrotaskからも注入しない。CSSが現れない場合は、管理用の弱参照と限定された監視がページ破棄まで残り得る。監視は保留中のrootがある間だけ続ける。

CSSは拡張の空でないstyleのうち最後のもの（後勝ち）を使う。片方のvariantが除外や古いpresetの入れ替えでstyleを外すと、残る方のCSSを共有sheetと`<style>`へ入れ直す。残るCSSが無ければ空にして参照を保ち、後からCSSが来たら同じsheet / styleへ入れる。
