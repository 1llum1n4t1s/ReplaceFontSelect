# 目に優しいフォント置換

[![Version](https://img.shields.io/badge/version-3.2.0-blue.svg)](https://github.com/1llum1n4t1s/ReplaceFontSelect)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

ウェブサイト上の読みづらいフォントを、好みのフォントに自動で置き換える Chrome / Firefox 拡張機能です。
**10種類のフォント**（本文用7種 + 等幅用3種）から選択でき、設定はポップアップから簡単に変更できます。
読みづらい指定フォントだけを狙い撃ちで置換するため、サイトのデザインを極力崩さずに視認性を大幅に向上させます。
置換フォントが持つグリフの範囲で文字が置き換わり、カバーされない文字（アラビア文字やタイ文字など一部言語）はブラウザが元サイト指定のフォントへ自動フォールバックします。

## 📥 インストール

| 版 | Chrome | Firefox |
|---|---|---|
| **通常版**（フォント選択対応） | [Chrome Web Store](https://chromewebstore.google.com/detail/faghcoiecciapdokelomjgeknadokgeg) | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/replacefontselect/) |
| **Noto Sans JP 固定版** | [Chrome Web Store](https://chromewebstore.google.com/detail/ipfbjlmjgfobhnncbggaaiknhdgkcdfe) | [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/replacefontselectnotosans/) |

> Firefox desktop 140 以降、Firefox Android 142 以降に対応しています。

## 使い方

1. インストール後、ブラウザの拡張機能メニューからポップアップを開きます。
2. 通常版では本文・等幅フォントと本文の太さを選びます。Noto Sans JP固定版はNoto Sans JP + UDEV Gothic JPDOC、本文Regular固定で、フォント選択欄はありません。
3. 設定は自動保存されます。変更やオン/オフ切り替え後は、ポップアップに出る「再読み込み」ボタンなどで対象ページを再読み込みしてください。

ブラウザの設定画面や拡張機能を実行できないページ、一部の編集・デザインサービスは置換対象外です。フォントが変わらない場合は、有効になっていることを確認して対象ページを再読み込みしてください。

## ✨ 特徴

- 🎨 **フォント選択**: 本文用7種類・等幅用3種類から好みのフォントをポップアップで選択。設定は自動保存されます。
- 🔘 **オン/オフ切り替え**: ポップアップのトグルボタンで、拡張機能の有効/無効を簡単に切り替えられます。
- 🚫 **除外リスト**: 置換しないサイトやページのURLを、ポップアップの「除外リスト」タブで指定できます。
- ⚡ **高速 & 軽量**: ページの表示速度に影響を与えないよう、徹底的に最適化されています。
- 🔄 **完全自動**: インストールするだけで、対応サイトのフォントが自動的に置換されます。編集・デザイン体験やアイコン表示を保護する必要がある一部サービスは対象外です。
- 📦 **モダンなWeb対応**: 一般的な拡張機能では対応が難しい open / closed **Shadow DOM** 内のフォントにも対応します。
- 🎯 **デザインを尊重**: フォントの種類（ゴシック/明朝/等幅）を判別し、元のデザイン意図を維持したまま最適なフォントへ置き換えます。
- 🛠️ **広範なサポート**: OS 標準のフォントから主要な Web フォントまで幅広くカバーしています。
- 🌐 **多言語対応**: 置換フォントが持つ文字範囲で自然に置き換わり、カバーされない文字は CSS font fallback で元の指定へ戻ります。
- 💬 **お問い合わせ**: 設定ポップアップから Kagayoi Support へ問い合わせできます。Firefoxでは個人識別情報・認証情報の送信許可がインストール・更新時に必要です。通信内容と、不具合の調査に使う環境情報（ブラウザ・OS・CPU アーキテクチャ）は送信前に別途許可を求めます。環境情報はフォームで確認できます。

## 🔤 フォントと置換の仕組み

### 選択可能フォント

#### 本文フォント（7種類）

| フォント | 特徴 |
|---|---|
| **IBM Plex Sans JP**（デフォルト） | IBM のデザインシステム用フォント。可読性と現代的な印象を両立。 |
| **Noto Sans JP** | Google 製。幅広いウェイトに対応し、あらゆるサイズで美しく表示されます。 |
| **M PLUS 2** | やや幅広で丸みのあるデザイン。柔らかく親しみやすい印象です。 |
| **M PLUS Rounded 1c** | 丸い線端が特徴の丸ゴシック。柔らかく親しみやすい表情です。 |
| **Murecho** | 直線的でスッキリしたデザイン。UI やダッシュボードとの相性が良好です。 |
| **Zen Kaku Gothic New** | 伝統的なゴシック体の雰囲気を残しつつ、モダンに仕上げたフォント。 |
| **LINE Seed JP** | LINE が開発したフォント。丸みがあり、親しみやすく読みやすいデザイン。 |

#### 等幅フォント（3種類）

| フォント | 特徴 |
|---|---|
| **UDEV Gothic JPDOC**（デフォルト） | BIZ UDゴシック + JetBrains Mono ベース。濁点・半濁点の判別がしやすく、コードの可読性に優れます。 |
| **PlemolJP** | IBM Plex Mono + IBM Plex Sans JP ベース。プログラミングと日本語の両方に最適化されています。 |
| **Moralerspace Neon JPDOC** | JetBrains Mono + IBM Plex Sans JP ベースの合成フォント。コーディング向けにデザインされた等幅フォントです。 |

> 本文フォントは **Regular (400)** と **Medium (500)** から太さを選択できます（デフォルト: Regular）。等幅フォントは Regular (400) 固定です。Bold はそのまま維持されます。

### 置換の仕組み

#### 一般的なフォント（ゴシック体・明朝体）→ 選択した本文フォント

サイトが指定した日本語のゴシック体・明朝体と、欧文やシステム既定のフォントを、選択した本文フォントに置換します。読みづらい明朝体も視認性の高い書体に置き換わるため、長文の閲覧も快適になります。

#### 等幅フォント・コード → 選択した等幅フォント

サイトが指定した等幅フォントを、選択した等幅フォントに置換します。
GitHub のコード表示や、技術ブログのコードブロック、入力フォームなども圧倒的に読みやすくなります。

## 🌐 English

Replaces hard-to-read fonts on websites with your chosen fonts (7 body + 3 monospace; body weight Regular/Medium) in Chrome and Firefox (desktop 140+, Android 142+). Install from the links above (the Noto Sans JP fixed edition has no font selector). Open the popup to choose fonts, toggle replacement, or add sites to the **Exclusions** tab; settings save automatically, so reload the page afterwards. Shadow DOM is supported, and uncovered scripts fall back to the site's original font.

## 🔧 開発情報

このリポジトリからローカルビルドや派生版の開発を行う場合は、必須コマンドと検証手順を [AGENTS.md](AGENTS.md)、システムの構造と設計判断を [DESIGN.md](DESIGN.md) で確認してください。

## 📄 ライセンス

- **プロジェクト本体**: [MIT License](LICENSE)
- **搭載フォント**（すべて [SIL Open Font License 1.1](https://scripts.sil.org/OFL)）:
  - Noto Sans JP / IBM Plex Sans JP / M PLUS 2 / M PLUS Rounded 1c / Murecho / Zen Kaku Gothic New / LINE Seed JP
  - UDEV Gothic JPDOC / PlemolJP / Moralerspace Neon JPDOC
