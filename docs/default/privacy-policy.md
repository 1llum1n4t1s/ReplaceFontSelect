# プライバシーポリシー / Privacy Policy

最終更新日: 2026年12月25日 / Last Updated: December 25, 2026

---

## 日本語

### 対象製品

このポリシーは、次の 2 つの拡張機能に共通で適用されます（同じ公開ページ `https://privacy.kagayoi.com/replacefont` を共用しています）。以下、単に「本拡張機能」と書くときは両方を指します。

- **目に優しいフォント置換** — 本文用 7 種類・等幅用 3 種類のフォントから選べる版
- **NotoSansへ置換するやつ(改修型)** — 本文を Noto Sans JP、等幅を UDEV Gothic JPDOC に固定した版（フォント選択の画面はありません）

2 つは同じソースから作られ、収集するデータ・外部通信・保存先・権限は同じです。違いはフォントを選べるかどうかだけで、以下のフォント選択に関する記述は「目に優しいフォント置換」の説明です。NotoSansへ置換するやつ(改修型)では、固定のフォント設定が同じ場所に保存されます。

### 概要

「目に優しいフォント置換」は、ウェブページ上の読みづらいフォントをユーザーが選択したフォントに自動置換するブラウザ拡張機能です。本文用 7 種類・等幅用 3 種類のフォントから選択できます。置換はユーザーが選んだフォントが持つグリフ範囲に従い、そのフォントに含まれない文字（アラビア文字・タイ文字など一部言語）は CSS font fallback によって元サイト指定のフォントへ自動的に戻ります。

> **重要:** フォント置換の動作で**個人データを収集・送信することはありません**。フォント置換のために保存するのはフォント選択や表示言語などの拡張機能の設定だけで、置換処理はブラウザ内で完結します。このほか、お問い合わせフォームの入力中の下書き（ブラウザのメモリ上だけ）と認証情報を保存します。外部への送信は、利用者が自分でお問い合わせフォームを操作（確認コードの請求と送信）したときだけ発生します（「お問い合わせフォーム」の項を参照）。

### 収集しないデータ

本拡張機能は、以下を含むユーザーデータを自動的に収集することはありません：

- 個人情報（名前、住所など）
- ブラウジング履歴・訪問したウェブサイトのURL
- 入力されたテキストやフォームデータ
- Cookie情報・IPアドレス・デバイス情報・位置情報

お名前とメールアドレスは、利用者がお問い合わせフォームに入力して送信したときだけ受け取ります。フォームを使わなければ受け取りません。

### データの保存について

本拡張機能は `chrome.storage.local` を使用して以下のデータのみを保存します：

- 拡張機能の有効/無効状態（boolean）
- 選択された本文用フォントキー（例: `noto-sans-jp`）
- 選択された本文用フォントの太さ（`400` または `500`）
- 選択された等幅フォントキー（例: `udev-gothic-jpdoc`）
- 利用者が「除外リスト」に入力した、置換を行わないサイトの規則（サイト名や URL の一覧）
- 登録済みプリセット CSS のフラグ（boolean、内部状態）
- 利用者が選択した表示言語と、その言語の表示文言（言語を選択した場合。作り直しの判定に使う拡張機能の版を含み、言語コードの控えは拡張機能オリジンの `localStorage` にも保存します）

このデータはブラウザ内にのみ保存され、外部サーバーへの送信は一切行いません。

お問い合わせでメール認証に成功した場合は、認証済みメールアドレス、アクセストークン、有効期限を拡張機能オリジンの `localStorage` に保存します。期限切れまたは不正なセッション情報は削除されます。この情報はお問い合わせ API の認証以外には使用しません。

お問い合わせフォームの入力中の内容は、ポップアップが閉じても続きから入力できるように、下書きとして `chrome.storage.session`（ブラウザのメモリ上だけの保存領域で、ディスクには書きません）に保存します。保存する項目は、お名前、メールアドレス、件名、本文、問い合わせ種別、認証済みアカウントのメールアドレス、確認コードを請求したメールアドレスと時刻、二重の受付を防ぐ識別子（冪等キー）です。確認コードと認証トークンは下書きに含めません。下書きは、送信が完了したとき、お名前・メールアドレス・件名・本文をすべて空にしたとき、下書きと異なるアカウントで認証された状態でフォームを開き直したとき、ブラウザを終了したとき、拡張機能を再読み込み・更新・無効化・削除したときに消えます。下書きそのものが外部へ送られることはありません。入力内容は送信の操作をするまで Kagayoi Support へ送りません（確認コードを請求したときは、メールアドレスだけを送ります）。

### お問い合わせフォーム

設定ポップアップ下部の「お問い合わせ」ボタンからフォームを送信したときだけ、次の情報を Kagayoi Support（`https://support.kagayoi.com`）へ送信します。ボタンを押さない限り、この通信は発生しません。

- 入力されたメールアドレス、お名前（任意）、問い合わせ種別、件名、本文
- 製品ID、拡張機能のバージョン、ロケール
- ブラウザの種類とバージョン、OS の種類とバージョン、CPU アーキテクチャ（不具合の調査と問い合わせ対応に使用。Firefox では許可した場合のみ）

初回はメールで届く6桁の確認コードを Kagayoi Support へ送信して本人確認します。認証後の問い合わせと返信は、利用者本人とサポート担当者が確認できるよう Kagayoi Support に保存します。閲覧中のページの内容やフォント設定は送信しません。

Firefox では、個人識別情報（メールアドレス・お名前）と認証情報の送信許可を、インストール時またはこの権限が追加される更新時に求めます。この許可は拡張機能の利用に必須ですが、実際の送信は利用者がお問い合わせを行った場合だけです。個人的な通信内容の送信許可は、お問い合わせの初回送信前に別途求めます。この任意の許可を拒否した場合、お問い合わせ情報は送信されず、フォント置換は引き続き利用できます。

### 権限について

| 権限 | 理由 |
|---|---|
| `<all_urls>` (host_permissions) | ユーザーが訪問するすべてのウェブページでフォント置換を実行するため。データの収集や送信には使用しません。 |
| `storage` | フォント設定、置換を行わないサイトの除外リスト、プリセット登録済みかを示す内部フラグ、選択した表示言語とその表示文言、およびお問い合わせフォームの入力中の下書き（メモリ上のみ）の保存に使用します。 |
| `scripting` | 有効時に、同梱プリセット CSS と Shadow DOM 検出用スクリプトを `chrome.scripting.registerContentScripts` で登録するため。外部コードの取得や動的コード生成は行いません。 |

### 第三者への情報提供

広告ネットワークや分析ツールは使用しません。外部サービスとの通信は、利用者が問い合わせを送信するときの Kagayoi Support に限られます。

---

## English

### Covered products

This policy applies to both of the following extensions, which share the same public page (`https://privacy.kagayoi.com/replacefont`). "This extension" below means either of them.

- **目に優しいフォント置換** (Eye-Friendly Font Replacer) — lets you choose from 7 body fonts and 3 monospace fonts
- **NotoSansへ置換するやつ(改修型)** (Replace with Noto Sans, improved version) — fixed to Noto Sans JP for body text and UDEV Gothic JPDOC for monospace, with no font-selection screen

Both are built from the same source and have the same data collection, external communication, storage, and permissions. The only difference is whether you can choose fonts; the font-selection statements below describe "目に優しいフォント置換". NotoSansへ置換するやつ(改修型) stores its fixed font settings in the same place.

### Overview

"目に優しいフォント置換" (Eye-Friendly Font Replacer) is a browser extension that automatically replaces hard-to-read fonts on web pages with user-selected fonts. Users can choose from **7 body fonts and 3 monospace fonts**. Replacement follows the glyph coverage of the user-selected font; characters outside that coverage (e.g., Arabic, Thai) automatically fall back to the site's original font via the standard CSS font cascade.

> **Important:** Font replacement **collects and transmits no personal data**. For font replacement, only extension settings such as font selection and display language are saved. In addition, the draft of what you type into the contact form (in browser memory only) and authentication data are stored. Outbound transmission happens only when you use the contact form yourself (requesting a verification code or submitting; see "Contact form").

### Data We Do NOT Collect

This extension never collects the following automatically:

- Personal information (name, address, etc.)
- Browsing history or visited URLs
- Entered text or form data
- Cookies, IP addresses, device information, or location data

Your name and email address are received only when you type them into the contact form and submit it.

### Data Storage

This extension uses `chrome.storage.local` to store only:

- Extension enabled/disabled flag (boolean)
- Selected body font key (e.g. `noto-sans-jp`)
- Selected body font weight (`400` or `500`)
- Selected monospace font key (e.g. `udev-gothic-jpdoc`)
- Site exclusion list: the site names or URL rules you enter to skip font replacement
- A boolean flag indicating whether preset CSS was registered (internal state)
- The display language you select and its UI strings (only if you choose a language; includes the extension version used to decide when to rebuild them, and a copy of the language code is also kept in the extension origin's `localStorage`)

This data is stored only within the browser and is never transmitted to external servers.

After successful email verification, the verified email address, access token, and expiration time are stored in the extension origin's `localStorage`. Expired or invalid session data is removed. This data is used only to authenticate requests to the support API.

So that you can continue after the popup closes, what you are typing into the contact form is saved as a draft in `chrome.storage.session` (a storage area held only in browser memory and never written to disk). The saved items are your name, email address, subject, message, inquiry category, the email address of the verified account, the email address and time of the verification-code request, and an identifier that prevents duplicate submissions (idempotency key). The draft does not include the verification code or the authentication token. It is erased when the submission completes, when you empty the name, email address, subject, and message fields, when you reopen the form while verified as an account that differs from the draft, when you close the browser, and when the extension is reloaded, updated, disabled, or removed. The draft itself is never sent anywhere. What you typed is not sent to Kagayoi Support until you submit it (requesting a verification code sends only your email address).

### Contact form

Only when you press "Contact support" at the bottom of the settings popup and submit the form does the extension send the following to Kagayoi Support (`https://support.kagayoi.com`). No such request happens unless you press the button.

- The email address, optional name, inquiry category, subject, and message you entered
- Product ID, extension version, and locale
- Browser type and version, OS type and version, and CPU architecture (used to investigate issues and respond to inquiries; on Firefox, only if you allow it)

On first use, the six-digit code delivered by email is sent to Kagayoi Support to verify you. After verification, Kagayoi Support stores the inquiry and replies so that you and support staff can access them. The content of pages you browse and your font settings are never sent.

Firefox requests permission to transmit personally identifying information (email address and name) and authentication information during installation, or when an update adds these permissions. These permissions are required to use the extension, but data is only sent when you submit a support inquiry. Permission to transmit personal communications is requested separately before the first inquiry transmission. If you decline this optional permission, inquiry data is not sent and font replacement remains available.

### Permissions

| Permission | Reason |
|---|---|
| `<all_urls>` (host_permissions) | Required to run font replacement on every page the user visits. Never used for data collection. |
| `storage` | Used to persist font settings, the site exclusion list, an internal flag indicating preset-registration status, the selected display language with its UI strings, and the draft of the contact form (in memory only). |
| `scripting` | Used while enabled to register the bundled preset CSS and Shadow DOM detector via `chrome.scripting.registerContentScripts`. No remote code is fetched or evaluated. |

### Third-Party Data Sharing

No advertising networks or analytics tools are used. The only external-service communication is with Kagayoi Support when you choose to submit an inquiry.
