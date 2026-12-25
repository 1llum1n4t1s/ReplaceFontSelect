# フォント注入の二経路とYouTube例外

## 二経路のフォント注入

同期presetは初期表示のちらつきを抑えられる一方、サイト側の競合font-faceへの対処や、動的登録が間に合わない場合の代替経路も必要になる。fallback CSSと競合font-face監視を併用し、初期表示と対応範囲を両立する代わりに、生成物とランタイム監視の複雑さを受け入れている。

preset JSは自分のstyleに「本文/太さ/等幅」の印（`data-rfs-preset`）を付ける。fallback側は、CSSが自拡張のURLを含み、印が現在の設定と一致するstyleだけを有効なpresetとみなす。不一致（設定変更直後で動的登録が古い場合）は、fallbackを注入してから自分の古いpresetを外す。fallbackを取得できないときは古いpresetを残し、適用済みとは報告しない。設定を読み込めないときは既定値と比較せずpresetを残す。

動的に生成されたハッシュ付きfamilyにも本文・等幅の選択フォントを割り当てる。検出したfamilyは競合font-faceの削除対象にも加え、読めるシートを走査し直す。next/fontのアイコンフォント（ハッシュを除いた名前がicon・symbol・material等のもの。`font-config.js`の`isIconFontName()`）は置換しない。

CSSを適用できる文書のtop frameでは、本文と等幅のRegular・Bold計4本を、単一weight（本文は設定値と`bold`、等幅は`400`と`bold`）の`FontFace`として`document.fonts`へ足す。単一weightの指定は、同名のサイトfaceに勝つためのもの。`src`は同梱フォントのURLだけとし、読めないときはCSSの`local()`に任せる。CSSのfaceはstyleを移すたびに作り直されるため、これが無いと競合CSSの追加ごとに文字幅が変わる。linkによるpreloadは本文Regularだけにする。

本文500は、本文Regular側のfaceに`font-variation-settings:"wght" 500`を付ける（可変フォントは要求値400が軸の値になるため）。`src`は`local()`を`url()`より先に置く（`local()`に静的なRegularだけがある環境では500にならない）。`src`と軸指定は`font-config.js`の`fontFaceSource()`に一元化し、preset・fallbackテンプレート・YouTube・動的familyで共有する。

競合font-faceの走査は、グループ規則の内側と読み取り可能な`@import`先も対象とする。`document.adoptedStyleSheets`は初回・BFCache復帰・style/link追加時に確認する。DOM変化を伴わないCSSOMだけの変更は常時監視しない。

読み取り不能なシートは規則を削除できないため、初回走査だけでなくstyle/linkの追加・load完了・BFCache復帰時とstyle/linkの`media`属性の変更時（`media="print"`から`all`への切り替え）、読めないシートがあるページでのフォント読み込み完了時（画面幅で有効になるfaceなど）にも確認する。競合するfaceの有無を見ず、preset / fallback / 動的familyのstyleをサイトの最後のstyle/linkより後ろへ移して後勝ちを利用する（同じ詳細度のサイトの`!important`にも勝つため）。

サイトのスクリプトが`document.fonts`へ足した競合faceは、初回走査・フォントの読み込み完了時・動的familyの検出時・BFCache復帰時に`document.fonts.delete()`で外す（CSS由来のfaceは`delete()`の対象にならない）。選択肢の書体名は、同居する他variantの先読みfaceを消さないよう残す。

置換先と同名のfamily（Google Fontsの標準形など）は競合font-faceの対象にしない。サイトCSSがhead内ならhead末尾、body内ならサイトの部品へ混入しないようdocumentElement直下へ置く。移動要求はmicrotaskで集約し、拡張自身のstyle移動を監視対象から除外することで再帰的な移動を防ぐ。通常の本文DOM更新だけでは再移動しない。

後勝ちだけでは、単一weightのサイトfaceに、範囲指定（`100 599` / `600 900`）の拡張faceが負ける。このため読み取れないシートがあるページに限り、並べ替えのmicrotaskで`document.fonts`を走査し、対象family（置換先と同名のものを除き、動的familyを含む）のfaceと同じdescriptor（weight・style・stretch）の`@font-face`を動的styleへ足す。`src`と軸指定は拡張自身のfaceから流用する。同じdescriptorは1回だけ足し、拡張や他variantのstyleの`cssRules`は読まない。追記は別のstyle要素にし、読み込み済みのfaceを作り直さない。上書きに失敗しても並べ替えは行う。読み取れないシートが無いページには走査を足さない。

### 残る制限

- 対象は`font-style: normal`で、weight範囲が600をまたがないfaceだけ。600をまたぐ範囲とitalicは置換できないことがある（同じ範囲で上書きすると、太字や斜体が失われるため）。
- サイトのスクリプトが、読み込み済みのfaceを拡張の起動後に`document.fonts.add()`で足し、かつサイトのCSSが`!important`でその書体を指定した場合は、weightの組み合わせ（`100 599`・`600 900`・`700`など）によって、次に別のフォントの読み込みが完了するまで置換できない（読み込み済みのfaceの追加は通知されないため）。
- サイトのスクリプトが選択肢の書体名（`Noto Sans JP`など）のfaceを足し、`!important`で指定した場合は置換できない。`FontFace`から`src`を読めず、同居する他variantの先読みfaceと区別できないため。
- 本文500では、読み取れないシートの追加時に文字幅が一瞬変わることがある（styleを動かす条件を絞る方式は、他variantとの同居時などに置換が効かなくなったため採用しない）。同梱のMediumを`local()`より優先する方式も、Noto Sans JPで文字幅の変化が増えるため採用しない。
- 動的familyのfaceを足した直後は、フォントの読み込みが済むまで一時的に別のfaceで描画されることがある。

## YouTubeの例外経路

ChromeのYouTubeドメインでは例外としてpresetを注入せず、Path BだけがCSSを所有する。Service Workerは保存設定を再確認し、レジストリにある選択フォント、通常テンプレート、YouTube用の追加CSSを取得して同一frameへ渡す。追加CSSは確認済みの説明文とチャンネル名だけを対象とし、編集・等幅・アイコンの対象自身と祖先を除外する。frame内でWOFF2をBlob URL化し、全CSS・preload・force loadで共有する。初期設定取得から期限を設け、設定の変更を監視し、注入直前にも再確認する。再確認の時点で除外対象になっていれば、CSSを入れず競合font-faceも消さずに中止し、状態はoffとする。Blobの準備やCSSが受理される前に失敗したときは競合font-faceを除去せず元の表示を維持する。CSS適用後の初期化例外は部分適用としてコンソールへ記録し、使用中のBlob URLは非永続のpagehideまで保持する。通常のページ破棄ではURLを解放し、BFCacheでは維持する。この経路は非同期のため初期表示のちらつきゼロは保証しない。Firefoxと対象外サイトは従来の同期presetを使う。
